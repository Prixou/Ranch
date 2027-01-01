import {
  ANIM_STATES,
  EMOTES,
  TILE_KINDS,
  type AnimState,
  type DecorDef,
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
import { animalFile, isUnknown, PORTRAIT_SIZE, PORTRAITS_PER_ROW, portraitsFile, reachOf } from '../data/species';
import { wholeImage } from '../data/sprites';
import { PHOTO_IMAGES, PHOTO_SHADOWS, photoFile, photoShadowFile } from '../data/photos';
import type { AssetLoader, LoadedImage } from './loader';
import { framedPhoto, plushImage, shiftDominantHue, type ImageSource } from './pixels';
import { SpriteSheet } from './sheet';

const SPRITE_PATIENCE_MS = 6000;
/** Une image qui n'est pas arrivée est redemandée au bout de ce temps. */
const RETRY_MS = 8000;

export interface Portrait {
  image: ImageSource;
  area: Rect;
}

/** Les quatre planches d'un animal, sous ses couleurs de tous les jours ou chromatiques ; `null` tant qu'elles ne sont pas là. */
interface Coat {
  sheets: Readonly<Record<AnimState, SpriteSheet>> | null;
  arrival: Promise<void>;
}

/** Le dessin de face, sans le vide autour. */
function frontOf(sheet: SpriteSheet): Rect {
  const frame = sheet.frameRect(0, 'down');
  const { x, y, width, height } = sheet.visibleArea;
  return { x: frame.x + x, y: frame.y + y, width, height };
}

const keyOf = ({ id, hueShift }: ItemDef, file: string): string => `item/${file}/${hueShift}/${id}`;

/**
 * Toutes les images du jeu, prêtes à dessiner. Celles des animaux (une pour ses couleurs de tous les jours,
 * une pour les chromatiques) ne se chargent qu'au besoin : en attendant, une empreinte de patte.
 */
export class SpriteBank {
  private readonly images = new Map<string, LoadedImage>();
  private readonly sheets = new Map<string, SpriteSheet>();
  private readonly coats = new Map<string, Coat>();
  private readonly paw = SpriteSheet.paw('animals/');
  private readonly missing = SpriteSheet.missing('animals/');
  /** Saison dont les décors et le sol portent les couleurs ; `null` = images de toute l'année. */
  season: string | null = null;

  private constructor(
    private readonly content: GameContent,
    private readonly loader: AssetLoader,
    private readonly diagnostics: Diagnostics,
  ) {}

  static async load(
    content: GameContent,
    loader: AssetLoader,
    diagnostics: Diagnostics,
    onProgress: (done: number, total: number) => void = () => {},
  ): Promise<SpriteBank> {
    const bank = new SpriteBank(content, loader, diagnostics);
    const paths = bank.allPaths();
    let done = 0;
    await Promise.all(
      [...paths].map(async (path) => {
        const image = await loader.image(path);
        if (image) bank.images.set(path, image);
        onProgress(++done, paths.size);
      }),
    );

    for (const folder of ['animals/', 'environment/', 'items/', 'photos/', 'ui/', 'weather/']) diagnostics.forget(folder);
    for (const path of paths) {
      if (!bank.images.has(path)) diagnostics.error(path, loader.problemWith(path));
    }
    // Dès maintenant, pour que l'inspecteur signale tout de suite une planche mal décrite.
    for (const item of bank.allItems()) bank.item(item);
    return bank;
  }

  /** Demande les images d'un animal, si ce n'est pas déjà fait. */
  prepare(species: SpeciesDef, isChroma: boolean): void {
    this.coatOf(species, isChroma);
  }

  /** Attend les images d'un animal, mais jamais longtemps : une image qui tarde ne bloque pas le jeu. */
  async whenReady(species: SpeciesDef, isChroma: boolean): Promise<void> {
    if (isUnknown(species)) return;
    await Promise.race([this.coatOf(species, isChroma).arrival, new Promise((resolve) => setTimeout(resolve, SPRITE_PATIENCE_MS))]);
  }

  /** La planche d'un animal dans cet état : son empreinte tant que ses images ne sont pas là, un damier s'il n'est plus au registre. */
  animation(species: SpeciesDef, state: AnimState, isChroma: boolean): SpriteSheet {
    if (isUnknown(species)) return this.missing;
    return this.coatOf(species, isChroma).sheets?.[state] ?? this.paw;
  }

  /** (Re)découpe les planches d'un animal, quand l'inspecteur vient de changer sa fiche. */
  rebuild({ id }: SpeciesDef): void {
    for (const isChroma of [false, true]) this.coats.delete(coatKey(id, isChroma));
  }

  private coatOf(species: SpeciesDef, isChroma: boolean): Coat {
    const key = coatKey(species.id, isChroma);
    let coat = this.coats.get(key);
    if (!coat) {
      coat = { sheets: null, arrival: Promise.resolve() };
      this.coats.set(key, coat);
      coat.arrival = this.dress(coat, species, isChroma).then((isDressed) => {
        if (!isDressed) setTimeout(() => this.coats.delete(key), RETRY_MS);
      });
    }
    return coat;
  }

  /** Une image réunit ses planches, l'une sous l'autre, dans l'ordre d'ANIM_STATES. */
  private async dress(coat: Coat, species: SpeciesDef, isChroma: boolean): Promise<boolean> {
    const path = animalFile(species.id, isChroma);
    const image = await this.loader.image(path);
    if (!image) {
      this.diagnostics.error(path, this.loader.problemWith(path));
      return false;
    }
    this.diagnostics.forget(path);
    const def = wholeImage(path);
    const reach = reachOf(species);
    let top = 0;
    const sheets = {} as Record<AnimState, SpriteSheet>;
    for (const state of ANIM_STATES) {
      const frames = species.frames[state];
      if (state === 'fly' && frames === species.frames.walk) {
        sheets.fly = sheets.walk;
        continue;
      }
      sheets[state] = new SpriteSheet(path, image.bitmap, def, false, () => {}, { frames, top, reach });
      top += sheets[state].height;
    }
    if (top !== image.height) this.diagnostics.warn(path, `l’image fait ${image.height} px de haut, mais « frames » en décrit ${top} : relancez scripts/animals/build.py`);
    coat.sheets = sheets;
    return true;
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

  /** Peluche d'un animal : lui, de face, un peu écrasé, avec son étiquette et ses coutures. Son empreinte en attendant ses images. */
  private stitch(speciesId: string, key: string): SpriteSheet {
    const species = this.content.species.get(speciesId);
    const source = species && this.animation(species, 'idle', false);
    if (!source?.isAnimal) return this.paw;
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

  /** Portrait pour l'interface, tiré des deux planches chargées avec le jeu. */
  portrait(species: SpeciesDef, isChroma: boolean): Portrait {
    const image = this.images.get(portraitsFile(isChroma));
    if (isUnknown(species) || !image) return { image: this.paw.image, area: this.paw.frameRect(0, 'down') };
    const at = species.number - 1;
    return { image: image.bitmap, area: { x: (at % PORTRAITS_PER_ROW) * PORTRAIT_SIZE, y: Math.floor(at / PORTRAITS_PER_ROW) * PORTRAIT_SIZE, width: PORTRAIT_SIZE, height: PORTRAIT_SIZE } };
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
    const { ranch, biomes } = this.content;
    const paths = new Set<string>([portraitsFile(false), portraitsFile(true)]);
    for (const { tileFiles } of [ranch, ...biomes.flatMap(({ place, scenery }) => [place, scenery])]) for (const kind of TILE_KINDS) paths.add(tileFiles[kind]);
    for (const kind of EMOTES) if (ranch.emotes[kind]) paths.add(ranch.emotes[kind]);
    for (const path of Object.values(ranch.icons)) if (path) paths.add(path);
    for (const { sprite, plush, seasonal, shadow, seasonalShadow } of this.allItems()) for (const file of [plush ? null : sprite.file, shadow, ...Object.values(seasonal), ...Object.values(seasonalShadow)]) if (file) paths.add(file);
    for (const { icon, tileFiles, repaint } of ranch.seasons.list) for (const file of [icon, ...Object.values(tileFiles), ...Object.values(repaint)]) if (file) paths.add(file);
    for (const { icon, nightIcon } of ranch.weather.list) for (const file of [icon, nightIcon]) if (file) paths.add(file);
    for (const name of PHOTO_IMAGES) paths.add(photoFile(name));
    for (const name of PHOTO_SHADOWS) paths.add(photoShadowFile(name));
    return paths;
  }
}

const coatKey = (id: string, isChroma: boolean): string => `${id}/${isChroma}`;
