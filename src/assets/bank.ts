import {
  ANIM_KEYS,
  EMOTES,
  TILE_KINDS,
  type AnimKey,
  type AnimState,
  type DecorDef,
  type Direction,
  type EmoteKind,
  type GameContent,
  type ItemDef,
  type Rect,
  type SpeciesDef,
  type SpriteDef,
  type TileKind,
  type UiIcon,
} from '../core/types';
import type { Diagnostics } from '../data/diagnostics';
import { fetchRemoteSprite } from './remoteSprites';
import { pmdSpriteBaseUrl, pokemonSpriteUrl, speciesFolder } from '../data/species';
import { wholeImage } from '../data/sprites';
import { PHOTO_IMAGES, PHOTO_SHADOWS, photoFile, photoShadowFile } from '../data/photos';
import type { AssetLoader, LoadedImage } from './loader';
import { coatHue, framedPhoto, plushImage, recolorVariant, shiftDominantHue, type ImageSource } from './pixels';
import { parsePmdAnimData, type PmdAnimData } from './pmd';
import { SpriteSheet } from './sheet';

const SPRITE_PATIENCE_MS = 6000;

/** Mouvement ajouté par le code quand l'image seule ne raconte pas l'état. */
export type ProceduralMotion = 'breathe' | 'bounce' | 'doze' | 'joy';

export interface AnimationChoice {
  sheet: SpriteSheet;
  motion: ProceduralMotion | null;
  /** Vrai quand l'image prévue manque et qu'une autre la remplace. */
  fallback: boolean;
}

export interface Portrait {
  image: ImageSource;
  area: Rect;
}

/** Rotation de teinte des variantes rares sans variant.png. */
const VARIANT_HUE_SHIFT = 165;

const FALLBACK_MOTION: Record<AnimState, ProceduralMotion | null> = { idle: null, walk: 'bounce', sleep: 'doze', happy: 'joy' };
/** Mouvement ajouté à une image fixe (single_png), même quand elle est dédiée à l'état. */
const STILL_MOTION: Record<AnimState, ProceduralMotion> = { idle: 'breathe', walk: 'bounce', sleep: 'doze', happy: 'joy' };

const FALLBACK_NOTES: Partial<Record<AnimKey, string>> = {
  walk: 'idle.png est utilisé avec un rebond de marche',
  sleep: 'idle.png est utilisé avec l’émote Zzz',
  happy: 'idle.png est utilisé avec un saut de joie et des cœurs',
  variant: 'la variante est obtenue en changeant la teinte',
};

const PMD_STATE_PRIORITY: readonly { state: AnimState; names: readonly string[] }[] = [
  { state: 'idle', names: ['Idle'] },
  { state: 'walk', names: ['Walk'] },
  { state: 'sleep', names: ['Sleep', 'EventSleep'] },
  { state: 'happy', names: ['Hop'] },
];

interface PmdBundle {
  status: 'loading' | 'ready' | 'failed';
  sheets: Partial<Record<AnimState, SpriteSheet>>;
  shadowSize: number;
}

/**
 * Toutes les images du jeu, prêtes à dessiner, avec la chaîne de repli.
 * Pour les Pokémon (1025 espèces), les planches animées 8 directions PMDCollab (normales et shiny)
 * sont chargées à la demande avec repli automatique vers les sprites pixel-art 96×96 PokeAPI.
 */
/** Le dessin de face, sans le vide autour. */
function frontOf(sheet: SpriteSheet): Rect {
  const frame = sheet.frameRect(0, 'down');
  const { x, y, width, height } = sheet.visibleArea;
  return { x: frame.x + x, y: frame.y + y, width, height };
}

const keyOf = ({ id, hueShift }: ItemDef, file: string): string => `item/${file}/${hueShift}/${id}`;

export class SpriteBank {
  private readonly images = new Map<string, LoadedImage>();
  private readonly sheets = new Map<string, SpriteSheet>();
  private readonly choices = new Map<string, AnimationChoice>();
  private readonly recolored = new Map<string, SpriteSheet>();
  /** Teinte du pelage de chaque espèce, relevée une seule fois : toutes ses images changent ainsi de la même façon. */
  private readonly coats = new Map<string, number | null>();
  private readonly pmdBundles = new Map<string, PmdBundle>();
  private readonly pmdPending = new Map<string, Promise<PmdBundle>>();
  private readonly remoteSheets = new Map<string, SpriteSheet>();
  private readonly remotePending = new Map<string, Promise<SpriteSheet | null>>();
  private readonly remoteFailed = new Set<string>();
  private pokeballSheet: SpriteSheet | null = null;
  /** Saison dont les décors et le sol portent les couleurs ; `null` = images de toute l'année. */
  season: string | null = null;

  private constructor(
    private readonly content: GameContent,
    private readonly diagnostics: Diagnostics,
  ) {}

  static async load(
    content: GameContent,
    loader: AssetLoader,
    diagnostics: Diagnostics,
    onProgress: (done: number, total: number) => void = () => {},
  ): Promise<SpriteBank> {
    const bank = new SpriteBank(content, diagnostics);
    const paths = bank.allPaths();
    const startersToWarm = content.ranch.starters
      .map((id) => content.species.get(id))
      .filter((def): def is SpeciesDef => Boolean(def && def.dex !== null));
    const total = paths.size + startersToWarm.length;
    let done = 0;

    await Promise.all([
      ...[...paths].map(async (path) => {
        const image = await loader.image(path);
        if (image) bank.images.set(path, image);
        onProgress(++done, total);
      }),
      ...startersToWarm.map(async (species) => {
        await bank.preloadPokemon(species.dex!, false);
        onProgress(++done, total);
      }),
    ]);

    for (const folder of ['creatures/', 'environment/', 'items/', 'photos/', 'ui/', 'weather/']) diagnostics.forget(folder);
    for (const path of paths) {
      if (!bank.images.has(path)) diagnostics.error(path, loader.problemWith(path));
    }
    for (const species of content.species.values()) {
      if (species.dex === null) bank.buildSpecies(species);
    }
    // Dès maintenant, pour que l'inspecteur signale tout de suite une planche mal décrite.
    for (const item of bank.allItems()) bank.item(item);
    return bank;
  }

  /** Précharge les planches animées PMDCollab d'un Pokémon (normal ou shiny), avec repli PokeAPI. */
  preloadPokemon(dex: number, shiny: boolean): Promise<SpriteSheet | null> {
    return this.loadPmdBundle(dex, shiny).then((bundle) => {
      if (bundle.status === 'ready') return bundle.sheets.idle ?? bundle.sheets.walk ?? null;
      return this.loadPokeApiSprite(dex, shiny, false);
    });
  }

  /** Attend les images d'une espèce, mais jamais longtemps : une image qui tarde ne bloque pas le jeu. */
  async whenReady({ dex }: SpeciesDef, shiny: boolean): Promise<void> {
    if (dex === null) return;
    await Promise.race([this.preloadPokemon(dex, shiny), new Promise((resolve) => setTimeout(resolve, SPRITE_PATIENCE_MS))]);
  }

  private loadPmdBundle(dex: number, shiny: boolean): Promise<PmdBundle> {
    const key = `${dex}/${shiny ? 's' : 'n'}`;
    const existing = this.pmdBundles.get(key);
    if (existing && existing.status !== 'loading') return Promise.resolve(existing);
    const inFlight = this.pmdPending.get(key);
    if (inFlight) return inFlight;

    const bundle: PmdBundle = { status: 'loading', sheets: {}, shadowSize: 1 };
    this.pmdBundles.set(key, bundle);

    const baseUrl = pmdSpriteBaseUrl(dex, shiny);
    const promise = (async (): Promise<PmdBundle> => {
      let animData: PmdAnimData | null = await this.fetchPmdAnimData(`${baseUrl}/AnimData.xml`);
      if (!animData && shiny) {
        animData = await this.fetchPmdAnimData(`${pmdSpriteBaseUrl(dex, false)}/AnimData.xml`);
      }
      if (!animData) {
        bundle.status = 'failed';
        void this.loadPokeApiSprite(dex, shiny, false);
        return bundle;
      }

      bundle.shadowSize = animData.shadowSize;
      const imageCache = new Map<string, Promise<ImageBitmap | null>>();
      const fetchSheetImage = (fileName: string): Promise<ImageBitmap | null> => {
        let pending = imageCache.get(fileName);
        if (!pending) {
          const url = `${baseUrl}/${fileName}`;
          pending = fetchRemoteSprite(url)
            .then(async (response) => {
              if (!response.ok) return null;
              return createImageBitmap(await response.blob());
            })
            .catch(() => null);
          imageCache.set(fileName, pending);
        }
        return pending;
      };

      await Promise.all(
        PMD_STATE_PRIORITY.map(async ({ state, names }) => {
          for (const name of names) {
            const entry = animData.anims.get(name);
            if (!entry) continue;
            const bitmap = await fetchSheetImage(entry.fileName);
            if (!bitmap) continue;
            const url = `${baseUrl}/${entry.fileName}`;
            const def: SpriteDef = {
              file: url,
              mode: 'grid_4dir',
              frameWidth: entry.frameWidth,
              frameHeight: entry.frameHeight,
              frameCount: entry.durationsSec.length,
              fps: 0,
              rowOrder: ['down', 'left', 'right', 'up'],
            };
            bundle.sheets[state] = new SpriteSheet(url, bitmap, def, false, () => {}, {
              frameDurations: entry.durationsSec,
              isPmd: true,
            });
            break;
          }
        }),
      );

      if (bundle.sheets.idle || bundle.sheets.walk) {
        bundle.status = 'ready';
      } else {
        bundle.status = 'failed';
        void this.loadPokeApiSprite(dex, shiny, false);
      }
      return bundle;
    })()
      .catch(() => {
        bundle.status = 'failed';
        void this.loadPokeApiSprite(dex, shiny, false);
        return bundle;
      })
      .finally(() => {
        this.pmdPending.delete(key);
      });

    this.pmdPending.set(key, promise);
    return promise;
  }

  private async fetchPmdAnimData(url: string): Promise<PmdAnimData | null> {
    try {
      const response = await fetchRemoteSprite(url);
      if (!response.ok) return null;
      return parsePmdAnimData(await response.text());
    } catch {
      return null;
    }
  }

  /** Charge un sprite Pokémon pixel-art 96×96 depuis PokeAPI en repli (ou pour les ~5 % absents de PMDCollab). */
  private loadPokeApiSprite(dex: number, shiny: boolean, back: boolean): Promise<SpriteSheet | null> {
    const key = `${dex}/${shiny ? 's' : 'n'}/${back ? 'b' : 'f'}`;
    const cached = this.remoteSheets.get(key);
    if (cached) return Promise.resolve(cached);
    if (this.remoteFailed.has(key)) return Promise.resolve(null);
    let pending = this.remotePending.get(key);
    if (!pending) {
      const url = pokemonSpriteUrl(dex, shiny, back);
      pending = fetchRemoteSprite(url)
        .then(async (response) => {
          if (!response.ok) throw new Error(`HTTP ${response.status}`);
          const blob = await response.blob();
          const bitmap = await createImageBitmap(blob);
          const sheet = new SpriteSheet(url, bitmap, wholeImage(url), false);
          this.remoteSheets.set(key, sheet);
          return sheet;
        })
        .catch(() => {
          this.remoteFailed.add(key);
          return null;
        })
        .finally(() => {
          this.remotePending.delete(key);
        });
      this.remotePending.set(key, pending);
    }
    return pending;
  }

  /** (Re)découpe les planches d'une espèce ; appelé aussi quand l'inspecteur change ses dimensions. */
  buildSpecies(species: SpeciesDef): void {
    if (species.dex !== null) return;
    const folder = speciesFolder(species.id);
    this.coats.delete(species.id);
    for (const key of this.choices.keys()) if (key.startsWith(`${species.id}/`)) this.choices.delete(key);
    for (const key of this.recolored.keys()) if (key.startsWith(folder)) this.recolored.delete(key);
    for (const key of ANIM_KEYS) {
      this.sheets.delete(folder + key);
      const def = species.animations[key];
      if (!def) continue;
      const path = folder + def.file;
      const image = this.images.get(path);
      if (image) {
        const source = `${path} (${key})`;
        this.diagnostics.forget(source);
        this.sheets.set(folder + key, new SpriteSheet(path, image.bitmap, def, false, (message) => this.diagnostics.warn(source, message)));
      } else if (FALLBACK_NOTES[key]) {
        this.diagnostics.warn(path, FALLBACK_NOTES[key]);
      }
    }
  }

  /**
   * Choisit quoi dessiner pour une créature (planches animées PMD 8 directions, repli PokeAPI pixel-art ou planche locale).
   */
  animation(species: SpeciesDef, state: AnimState, variant: boolean, direction: Direction = 'down'): AnimationChoice {
    if (species.dex !== null) {
      return this.choosePokemon(species.dex, state, variant, direction === 'up');
    }
    const key = `${species.id}/${state}/${variant}`;
    let choice = this.choices.get(key);
    if (!choice) {
      choice = variant ? this.chooseVariant(species, state) : this.chooseNormal(species, state);
      this.choices.set(key, choice);
    }
    return choice;
  }

  /** Image d'un objet ou d'un décor ; damier si le fichier manque. */
  item(item: ItemDef): SpriteSheet {
    const dressed = this.season === null ? undefined : item.seasonal[this.season];
    // Image de saison absente du dossier : celle de toute l'année la remplace.
    const file = dressed && this.images.has(dressed) ? dressed : item.sprite.file;
    const key = keyOf(item, file);
    let sheet = this.sheets.get(key);
    if (!sheet && item.plush) return this.stitch(item.plush, key);
    if (!sheet) {
      sheet = this.buildSheet(file, item.sprite);
      if (item.hueShift !== 0 && !sheet.isMissing) sheet = sheet.withImage(shiftDominantHue(sheet.image, item.hueShift));
      this.sheets.set(key, sheet);
    }
    return sheet;
  }

  /** Peluche d'un Pokémon : lui, de face, un peu écrasé, avec son étiquette et ses coutures. Une Poké Ball en attendant ses images. */
  private stitch(speciesId: string, key: string): SpriteSheet {
    const species = this.content.species.get(speciesId);
    const source = species && this.animation(species, 'idle', false).sheet;
    if (!source || !source.isPmd) return (this.pokeballSheet ??= SpriteSheet.pokeball(speciesId));
    const sheet = new SpriteSheet(key, plushImage(source.image, frontOf(source)), wholeImage(key));
    this.sheets.set(key, sheet);
    return sheet;
  }

  /** Glisse une photo dans un cadre, à cette `place` ; `area` : ce que l'on en garde, aux mêmes proportions. */
  hang(item: ItemDef, photo: ImageSource, area: Rect, place: Rect): void {
    const sheet = this.buildSheet(item.sprite.file, item.sprite);
    if (!sheet.isMissing) this.sheets.set(keyOf(item, item.sprite.file), sheet.withImage(framedPhoto(sheet.image, photo, area, place)));
  }

  /** Ombre au sol d'un objet, une case par dessin de sa planche ; `null` s'il n'en a pas à lui. */
  shadow({ shadow, seasonalShadow }: Pick<ItemDef, 'shadow' | 'seasonalShadow'>): LoadedImage | null {
    return this.optional((this.season && seasonalShadow[this.season]) || shadow);
  }

  /** Combien d'ombres tient cette image : un décor animé, qui se balance ou qui change d'aspect n'en a qu'une, un décor en plusieurs dessins a la sienne pour chacun. */
  shadowCount(def: ItemDef & Partial<Pick<DecorDef, 'use'>>): number {
    const sheet = this.item(def);
    const isShared = sheet.def.fps > 0 || def.use?.sway || (this.shadow(def)?.width ?? 0) < sheet.frameWidth * sheet.frameCount * 0.8;
    return isShared ? 1 : sheet.frameCount;
  }

  emote(kind: EmoteKind): LoadedImage | null {
    return this.optional(this.content.ranch.emotes[kind]);
  }

  icon(name: UiIcon): LoadedImage | null {
    return this.optional(this.content.ranch.icons[name]);
  }

  /** Image quelconque citée par ranch_config.json (icône de saison ou de temps). */
  picture(path: string | null): LoadedImage | null {
    return this.optional(path);
  }

  /** Tuile de sol, aux couleurs de la saison : celle du ranch, sauf pour un biome qui a les siennes. */
  tile(kind: TileKind, files = this.content.ranch.tileFiles): LoadedImage | null {
    const file = files[kind];
    const season = this.content.ranch.seasons.list.find(({ id }) => id === this.season);
    const dressed = season?.repaint[file] ?? (file === this.content.ranch.tileFiles[kind] ? season?.tileFiles[kind] : null);
    return this.optional(dressed ?? null) ?? this.optional(file);
  }

  /** Portrait pour l'interface : icon.png, sinon la première frame de idle.png. */
  portrait(species: SpeciesDef, variant: boolean): Portrait {
    if (species.dex === null) {
      const ownVariant = variant && this.sheets.has(`${speciesFolder(species.id)}variant`);
      const icon = species.icon ? this.images.get(speciesFolder(species.id) + species.icon) : undefined;
      if (icon && !ownVariant) {
        const image = variant ? this.recolor(species, `${icon.path}#icon`, icon.bitmap) : icon.bitmap;
        return { image, area: { x: 0, y: 0, width: icon.width, height: icon.height } };
      }
    }
    const { sheet } = this.animation(species, 'idle', variant);
    return { image: sheet.image, area: frontOf(sheet) };
  }

  private choosePokemon(dex: number, state: AnimState, shiny: boolean, wantBack: boolean): AnimationChoice {
    const pmdKey = `${dex}/${shiny ? 's' : 'n'}`;
    const bundle = this.pmdBundles.get(pmdKey);

    if (bundle?.status === 'ready') {
      const exact = bundle.sheets[state];
      if (exact) return { sheet: exact, motion: null, fallback: false };
      const base = bundle.sheets.idle ?? bundle.sheets.walk;
      if (base) return { sheet: base, motion: FALLBACK_MOTION[state], fallback: true };
    }

    if (!bundle) {
      void this.loadPmdBundle(dex, shiny);
    }

    if (bundle?.status === 'failed') {
      const frontKey = `${dex}/${shiny ? 's' : 'n'}/f`;
      const backKey = `${dex}/${shiny ? 's' : 'n'}/b`;
      if (wantBack) {
        const back = this.remoteSheets.get(backKey);
        if (back) return { sheet: back, motion: STILL_MOTION[state], fallback: false };
        void this.loadPokeApiSprite(dex, shiny, true);
      }
      const front = this.remoteSheets.get(frontKey);
      if (front) return { sheet: front, motion: STILL_MOTION[state], fallback: wantBack };
      void this.loadPokeApiSprite(dex, shiny, false);
    }

    this.pokeballSheet ??= SpriteSheet.pokeball(`pokemon_${dex}`);
    return { sheet: this.pokeballSheet, motion: STILL_MOTION[state], fallback: true };
  }

  private chooseNormal(species: SpeciesDef, state: AnimState): AnimationChoice {
    const folder = speciesFolder(species.id);
    const exact = this.sheets.get(folder + state);
    if (exact) return { sheet: exact, motion: exact.mode === 'single_png' ? STILL_MOTION[state] : null, fallback: false };
    if (state === 'idle') {
      const file = species.animations.idle?.file ?? 'idle.png';
      return { sheet: SpriteSheet.missing(folder + file), motion: null, fallback: true };
    }
    const idle = this.animation(species, 'idle', false);
    return { sheet: idle.sheet, motion: idle.sheet.isMissing ? null : FALLBACK_MOTION[state], fallback: true };
  }

  private chooseVariant(species: SpeciesDef, state: AnimState): AnimationChoice {
    const folder = speciesFolder(species.id);
    const exact = this.sheets.get(folder + (state === 'idle' ? 'variant' : `variant_${state}`));
    if (exact) return { sheet: exact, motion: exact.mode === 'single_png' ? STILL_MOTION[state] : null, fallback: false };
    const base = this.sheets.get(`${folder}variant`);
    if (base) return { sheet: base, motion: FALLBACK_MOTION[state], fallback: true };
    const normal = this.animation(species, state, false);
    if (normal.sheet.isMissing) return normal;
    let sheet = this.recolored.get(normal.sheet.path + normal.sheet.def.mode);
    if (!sheet || sheet.def !== normal.sheet.def) {
      sheet = normal.sheet.withImage(this.dye(species, normal.sheet.image));
      this.recolored.set(normal.sheet.path + normal.sheet.def.mode, sheet);
    }
    return { ...normal, sheet };
  }

  private dye(species: SpeciesDef, image: ImageSource): ImageSource {
    let coat = this.coats.get(species.id);
    if (coat === undefined) {
      const { sheet } = this.animation(species, 'idle', false);
      coat = coatHue(sheet.isMissing ? image : sheet.image, VARIANT_HUE_SHIFT);
      this.coats.set(species.id, coat);
    }
    return recolorVariant(image, coat, VARIANT_HUE_SHIFT);
  }

  private recolor(species: SpeciesDef, key: string, image: ImageSource): ImageSource {
    let sheet = this.recolored.get(key);
    if (!sheet) {
      const def: SpriteDef = { file: key, mode: 'single_png', frameWidth: null, frameHeight: null, frameCount: 1, fps: 0, rowOrder: ['down', 'left', 'right', 'up'] };
      sheet = new SpriteSheet(key, this.dye(species, image), def);
      this.recolored.set(key, sheet);
    }
    return sheet.image;
  }

  private buildSheet(path: string, def: SpriteDef): SpriteSheet {
    const image = this.images.get(path);
    if (!image) return SpriteSheet.missing(path);
    return new SpriteSheet(path, image.bitmap, def, false, (message) => this.diagnostics.warn(path, message));
  }

  private optional(path: string | null): LoadedImage | null {
    return (path && this.images.get(path)) || null;
  }

  private allItems(): ItemDef[] {
    const { foods, toys, eggs, gifts, decorations } = this.content.items;
    return [...foods, ...toys, ...eggs, ...gifts, ...[...decorations.values()].flatMap((def) => [def, ...def.turns]), ...this.particles()];
  }

  private particles(): ItemDef[] {
    const { seasons, weather } = this.content.ranch;
    const all = [...this.content.biomes.map(({ place }) => place.climate?.drift ?? null), ...seasons.list.flatMap(({ drift, gust }) => [drift, gust]), ...weather.list.map(({ particles }) => particles)];
    return all.flatMap((particles) => (particles ? [particles, ...(particles.splash ? [particles.splash] : [])] : []));
  }

  /** Liste sans doublon de tous les fichiers locaux cités par les registres. */
  private allPaths(): Set<string> {
    const { species, ranch, biomes } = this.content;
    const paths = new Set<string>();
    for (const { tileFiles } of [ranch, ...biomes.flatMap(({ place, scenery }) => [place, scenery])]) for (const kind of TILE_KINDS) paths.add(tileFiles[kind]);
    for (const kind of EMOTES) if (ranch.emotes[kind]) paths.add(ranch.emotes[kind]);
    for (const path of Object.values(ranch.icons)) if (path) paths.add(path);
    for (const { sprite, plush, seasonal, shadow, seasonalShadow } of this.allItems()) for (const file of [plush ? null : sprite.file, shadow, ...Object.values(seasonal), ...Object.values(seasonalShadow)]) if (file) paths.add(file);
    for (const { icon, tileFiles, repaint } of ranch.seasons.list) for (const file of [icon, ...Object.values(tileFiles), ...Object.values(repaint)]) if (file) paths.add(file);
    for (const { icon, nightIcon } of ranch.weather.list) for (const file of [icon, nightIcon]) if (file) paths.add(file);
    for (const def of species.values()) {
      if (def.dex !== null) continue;
      const folder = speciesFolder(def.id);
      if (def.icon) paths.add(folder + def.icon);
      for (const animation of Object.values(def.animations)) paths.add(folder + animation.file);
    }
    for (const name of PHOTO_IMAGES) paths.add(photoFile(name));
    for (const name of PHOTO_SHADOWS) paths.add(photoShadowFile(name));
    return paths;
  }
}
