import {
  ANIM_KEYS,
  EMOTES,
  TILE_KINDS,
  type AnimKey,
  type AnimState,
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
import { speciesFolder } from '../data/species';
import type { AssetLoader, LoadedImage } from './loader';
import { coatHue, recolorVariant, shiftDominantHue, type ImageSource } from './pixels';
import { SpriteSheet } from './sheet';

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
const STILL_MOTION: Record<AnimState, ProceduralMotion> = { idle: 'breathe', walk: 'bounce', sleep: 'breathe', happy: 'joy' };

const FALLBACK_NOTES: Partial<Record<AnimKey, string>> = {
  walk: 'idle.png est utilisé avec un rebond de marche',
  sleep: 'idle.png est utilisé avec l’émote Zzz',
  happy: 'idle.png est utilisé avec un saut de joie et des cœurs',
  variant: 'la variante est obtenue en changeant la teinte',
};

/**
 * Toutes les images du jeu, prêtes à dessiner, avec la chaîne de repli.
 * Une banque est immuable vis-à-vis des fichiers : « Recharger les assets » en construit une neuve
 * puis remplace l'ancienne d'un bloc, la partie en cours n'est jamais dans un état intermédiaire.
 */
export class SpriteBank {
  private readonly images = new Map<string, LoadedImage>();
  private readonly sheets = new Map<string, SpriteSheet>();
  private readonly choices = new Map<string, AnimationChoice>();
  private readonly recolored = new Map<string, SpriteSheet>();
  /** Teinte du pelage de chaque espèce, relevée une seule fois : toutes ses images changent ainsi de la même façon. */
  private readonly coats = new Map<string, number | null>();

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
    let done = 0;
    await Promise.all(
      [...paths].map(async (path) => {
        const image = await loader.image(path);
        if (image) bank.images.set(path, image);
        onProgress(++done, paths.size);
      }),
    );
    for (const folder of ['creatures/', 'environment/', 'items/', 'ui/']) diagnostics.forget(folder);
    for (const path of paths) {
      if (!bank.images.has(path)) diagnostics.error(path, loader.problemWith(path));
    }
    for (const species of content.species.values()) bank.buildSpecies(species);
    // Dès maintenant, pour que l'inspecteur signale tout de suite une planche mal décrite.
    for (const item of bank.allItems()) bank.item(item);
    return bank;
  }

  /** (Re)découpe les planches d'une espèce ; appelé aussi quand l'inspecteur change ses dimensions. */
  buildSpecies(species: SpeciesDef): void {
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
   * Choisit quoi dessiner pour une créature, avec la chaîne de repli :
   * image de l'état → idle.png animé par le code → damier magenta portant le chemin manquant.
   */
  animation(species: SpeciesDef, state: AnimState, variant: boolean): AnimationChoice {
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
    const key = `item/${item.sprite.file}/${item.hueShift}/${item.id}`;
    let sheet = this.sheets.get(key);
    if (!sheet) {
      sheet = this.buildSheet(item.sprite.file, item.sprite);
      if (item.hueShift !== 0 && !sheet.isMissing) sheet = sheet.withImage(shiftDominantHue(sheet.image, item.hueShift));
      this.sheets.set(key, sheet);
    }
    return sheet;
  }

  emote(kind: EmoteKind): LoadedImage | null {
    return this.optional(this.content.ranch.emotes[kind]);
  }

  icon(name: UiIcon): LoadedImage | null {
    return this.optional(this.content.ranch.icons[name]);
  }

  tile(kind: TileKind): LoadedImage | null {
    return this.optional(this.content.ranch.tileFiles[kind]);
  }

  /** Portrait pour l'interface : icon.png, sinon la première frame de idle.png. */
  portrait(species: SpeciesDef, variant: boolean): Portrait {
    const ownVariant = variant && this.sheets.has(`${speciesFolder(species.id)}variant`);
    const icon = species.icon ? this.images.get(speciesFolder(species.id) + species.icon) : undefined;
    if (icon && !ownVariant) {
      const image = variant ? this.recolor(species, `${icon.path}#icon`, icon.bitmap) : icon.bitmap;
      return { image, area: { x: 0, y: 0, width: icon.width, height: icon.height } };
    }
    const { sheet } = this.animation(species, 'idle', variant);
    const frame = sheet.frameRect(0, 'down');
    const visible = sheet.visibleArea;
    return { image: sheet.image, area: { x: frame.x + visible.x, y: frame.y + visible.y, width: visible.width, height: visible.height } };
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
    // Garder les bonnes couleurs prime sur l'animation : mieux vaut variant.png animé par le code
    // que le walk.png de la forme ordinaire.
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
    const { foods, toys, decorations } = this.content.items;
    return [...foods, ...toys, ...decorations.values()];
  }

  /** Liste sans doublon de tous les fichiers cités par les registres. */
  private allPaths(): Set<string> {
    const { species, ranch } = this.content;
    const paths = new Set<string>();
    for (const kind of TILE_KINDS) paths.add(ranch.tileFiles[kind]);
    for (const kind of EMOTES) if (ranch.emotes[kind]) paths.add(ranch.emotes[kind]);
    for (const path of Object.values(ranch.icons)) if (path) paths.add(path);
    for (const item of this.allItems()) paths.add(item.sprite.file);
    for (const def of species.values()) {
      const folder = speciesFolder(def.id);
      if (def.icon) paths.add(folder + def.icon);
      for (const animation of Object.values(def.animations)) paths.add(folder + animation.file);
    }
    return paths;
  }
}
