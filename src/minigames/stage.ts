import type { SpriteBank } from '../assets/bank';
import type { LoadedImage } from '../assets/loader';
import { createCanvas } from '../assets/pixels';
import type { SpriteSheet } from '../assets/sheet';
import type { AnimState, Direction, EmoteKind, ItemDef, Land, RanchConfig, Rect, SpeciesDef, TileKind } from '../core/types';
import { FRINGE, lookOf, paintClearing, paintFringe, paintVerge, VERGE, type Look } from '../render/land';
import { ShadeInk } from '../render/shade';
import { proceduralLift } from './pose';

/** Place minimale à montrer, en pixels de jeu : le zoom entier le plus grand qui la respecte est retenu. */
const MIN_WIDTH = 220;
const MIN_HEIGHT = 230;
const DIRECTIONS: readonly Direction[] = ['down', 'right', 'right', 'right', 'up', 'left', 'left', 'left'];

/** Sens des planches PMD : 0 = bas, 2 = droite, 4 = haut, 6 = gauche. */
export const FACING = { down: 0, right: 2, up: 4, left: 6 } as const;

export interface CreaturePose {
  species: SpeciesDef;
  variant: boolean;
  /** Point de contact avec le sol. */
  x: number;
  y: number;
  z?: number;
  state?: AnimState;
  facing?: number;
  time: number;
  alpha?: number;
  /** Inclinaison autour du sommet de la tête, en radians : il pend à quelque chose. */
  angle?: number;
  /** Ne montre que ce qui dépasse de ce cadre. */
  clip?: Rect;
}

/** Façon de poser une image. */
export interface Placement {
  scale?: number;
  angle?: number;
  /** Point autour duquel elle tourne : 0 = sa base, 1 = son sommet. */
  pivot?: number;
  /** Écrasement : positif, elle s'aplatit ; négatif, elle s'étire. */
  squash?: number;
  /** Lignes de l'image masquées, à partir du haut. */
  crop?: number;
  /** Opacité, de 0 à 1. */
  alpha?: number;
}

/** Un décor à sa place dans la scène. */
export interface Prop extends Placement {
  def: ItemDef | undefined;
  /** Milieu de sa base. */
  x: number;
  y: number;
  /** Case de sa planche. */
  cell?: number;
  /** Son ombre, si ce n'est pas un objet du jeu. */
  mask?: LoadedImage | null;
}

/** Ombre d'un décor : le morceau d'image où elle se trouve, et la place qu'elle prend dans la scène. */
interface Shadow extends Rect {
  shape: HTMLCanvasElement;
  from: Rect;
}

/** Scène d'un mini-jeu : un petit écran en pixels entiers, dessiné avec les images du ranch. */
export class Stage {
  /** Taille visible, en pixels de jeu. */
  width = MIN_WIDTH;
  height = MIN_HEIGHT;
  private zoom = 1;
  private readonly context: CanvasRenderingContext2D;
  private readonly patterns = new Map<TileKind, CanvasPattern>();
  /** Couleurs du lieu, à la saison du moment. */
  private readonly look: Look;
  private readonly ink: ShadeInk;
  /** Les ombres portées s'y réunissent avant d'assombrir la scène d'un seul coup. */
  private readonly shade: CanvasRenderingContext2D;
  /** Celles qui y sont, et les cadres où l'on en trouve, sans recouvrement et en pixels d'écran. */
  private gathered: { shadows: readonly Shadow[]; tiles: readonly Rect[] } | null = null;
  private verges: readonly HTMLCanvasElement[] | null = null;
  private blades: HTMLCanvasElement | null = null;

  /** `season` : celle dont le lieu porte les couleurs. */
  constructor(
    readonly canvas: HTMLCanvasElement,
    readonly sprites: SpriteBank,
    private readonly tiles: RanchConfig['tileFiles'],
    land: Land,
    season = sprites.season,
  ) {
    this.look = lookOf(land, season);
    this.ink = new ShadeInk(this.look.shade);
    this.shade = createCanvas(1, 1)[1];
    const context = canvas.getContext('2d', { alpha: false });
    if (!context) throw new Error('Canvas 2D indisponible dans ce navigateur');
    this.context = context;
  }

  /** À appeler à chaque image : suit la taille de la fenêtre. */
  fit(): void {
    const { canvas } = this;
    const width = Math.max(1, Math.round(canvas.clientWidth * window.devicePixelRatio));
    const height = Math.max(1, Math.round(canvas.clientHeight * window.devicePixelRatio));
    this.resize(width, height, Math.max(1, Math.floor(Math.min(width / MIN_WIDTH, height / MIN_HEIGHT))));
  }

  /** Impose la taille de l'image, en pixels d'écran, et le zoom. */
  resize(width: number, height: number, zoom: number): void {
    const { canvas } = this;
    if (canvas.width !== width || canvas.height !== height || this.zoom !== zoom) this.gathered = null;
    if (canvas.width !== width) canvas.width = width;
    if (canvas.height !== height) canvas.height = height;
    this.zoom = zoom;
    this.width = width / this.zoom;
    this.height = height / this.zoom;
    this.context.setTransform(this.zoom, 0, 0, this.zoom, 0, 0);
    this.context.imageSmoothingEnabled = false;
    this.context.globalAlpha = 1;
  }

  /** Point du jeu sous une position de la page. */
  locate(clientX: number, clientY: number): { x: number; y: number } {
    const bounds = this.canvas.getBoundingClientRect();
    const ratio = this.canvas.width / Math.max(1, bounds.width) / this.zoom;
    return { x: (clientX - bounds.left) * ratio, y: (clientY - bounds.top) * ratio };
  }

  /** Herbe sur toute la scène, décalée de `left` pixels vers la gauche et de `down` vers le bas. */
  ground(left = 0, down = 0): void {
    const { context, width, height } = this;
    const { pattern, side } = this.tiling('ground');
    const shift = this.snap(((left % side) + side) % side);
    const drop = this.snap(down % side);
    context.save();
    context.translate(-shift, drop);
    context.fillStyle = pattern ?? '#73a76d';
    context.fillRect(0, -drop, width + shift + 1, height + 1);
    context.restore();
  }

  /** Un autre sol, découpé selon une forme donnée à sa place à l'écran, et décalé de `left` pixels vers la gauche. */
  carpet(kind: TileKind, shape: Path2D, left = 0): void {
    const { context } = this;
    const { pattern, side } = this.tiling(kind);
    pattern?.setTransform(new DOMMatrix().translate(-this.snap(((left % side) + side) % side), 0));
    context.fillStyle = pattern ?? '#3a9ccb';
    context.fill(shape);
    pattern?.setTransform(new DOMMatrix());
  }

  private tiling(kind: TileKind): { pattern: CanvasPattern | undefined; side: number } {
    const tile = this.sprites.tile(kind, this.tiles);
    let pattern = this.patterns.get(kind);
    if (!pattern && tile) {
      pattern = this.context.createPattern(tile.bitmap, 'repeat') ?? undefined;
      if (pattern) this.patterns.set(kind, pattern);
    }
    return { pattern, side: tile?.width ?? 1 };
  }

  /** Sentier de haut en bas de la scène, centré en `x`, qui défile vers le bas : l'herbe mord sur la terre, une promenade en planches a le bord net. */
  road(x: number, width: number, scroll: number): void {
    const { pattern, side } = this.tiling('path');
    const { context, look } = this;
    const drop = this.snap(scroll % side);
    context.save();
    context.translate(this.snap(x - width / 2), drop);
    context.fillStyle = pattern ?? '#e6cb9d';
    context.fillRect(0, -drop, width, this.height + 1);
    if (look.isSandy) {
      context.fillStyle = 'rgb(90 60 50 / 28%)';
      for (const edge of [0, width - 2]) context.fillRect(edge, -drop, 2, this.height + 1);
    } else {
      const [left, right] = (this.verges ??= [paintVerge(look, -1, side), paintVerge(look, 1, side)]);
      for (let y = -side; y < this.height; y += side) {
        context.drawImage(left!, 0, y);
        context.drawImage(right!, width - VERGE, y);
      }
    }
    context.restore();
  }

  /** Brins d'herbe dressés le long d'une ligne : ils cachent le pied de ce qui se trouve derrière la pelouse. */
  fringe(y: number, left = 0): void {
    const { side } = this.tiling('ground');
    const blades = (this.blades ??= paintFringe(this.look, side));
    for (let x = -this.snap(((left % side) + side) % side); x < this.width; x += side) this.context.drawImage(blades, x, this.snap(y) - FRINGE + 1);
  }

  /** Clairière de terre bordée d'herbe, à poser avec `image`. */
  clearing(width: number, height: number): HTMLCanvasElement {
    return paintClearing(this.look, this.sprites.tile('path', this.tiles)?.bitmap ?? null, width, height);
  }

  fill(color: string, shape: Rect | Path2D = { x: 0, y: 0, width: this.width + 1, height: this.height + 1 }): void {
    this.context.fillStyle = color;
    if (shape instanceof Path2D) this.context.fill(shape);
    else this.context.fillRect(shape.x, shape.y, shape.width, shape.height);
  }

  /** Ombre ovale de ce qui bouge ou flotte, comme au ranch : un peu décalée du côté opposé au soleil. */
  shadow(x: number, y: number, radius: number): void {
    const { context } = this;
    const tall = Math.max(1, Math.round(radius * 0.42));
    const [left, top] = [this.snap(x + radius * 0.2), this.snap(y)];
    context.fillStyle = 'rgb(29 20 51 / 27%)';
    for (let row = -tall; row < tall; row++) {
      const half = Math.round(radius * Math.sqrt(1 - ((row + 0.5) / tall) ** 2));
      context.fillRect(left - half, top + row, half * 2, 1);
    }
  }

  /** Ombres portées d'un ensemble de décors, à poser après le sol et avant eux. Deux ombres qui se couvrent ne s'additionnent pas. */
  cast(props: readonly Prop[]): void {
    const { context, shade, zoom } = this;
    const shadows = props.flatMap((prop) => this.shadowOf(prop) ?? []);
    // Dans un décor immobile, elles sont encore réunies depuis la dernière image.
    if (this.gathered?.shadows.length !== shadows.length || !shadows.every((shadow, i) => isSame(shadow, this.gathered!.shadows[i]!))) this.gather(shadows);
    // Seul le sol à l'ombre est assombri, et une seule fois.
    context.globalCompositeOperation = 'multiply';
    for (const { x, y, width, height } of this.gathered!.tiles) context.drawImage(shade.canvas, x, y, width, height, x / zoom, y / zoom, width / zoom, height / zoom);
    context.globalCompositeOperation = 'source-over';
  }

  /** Réunit des ombres sur du blanc : là où elles se couvrent, la plus sombre l'emporte. */
  private gather(shadows: readonly Shadow[]): void {
    const { canvas, shade, zoom } = this;
    const tiles = tile(shadows.map((shadow) => this.screenBox(shadow)));
    this.gathered = { shadows, tiles };
    if (shade.canvas.width !== canvas.width) shade.canvas.width = canvas.width;
    if (shade.canvas.height !== canvas.height) shade.canvas.height = canvas.height;
    shade.setTransform(1, 0, 0, 1, 0, 0);
    shade.globalCompositeOperation = 'source-over';
    shade.fillStyle = '#fff';
    shade.fillRect(0, 0, canvas.width, canvas.height);
    shade.globalCompositeOperation = 'darken';
    shade.setTransform(zoom, 0, 0, zoom, 0, 0);
    shade.imageSmoothingEnabled = false;
    for (const { shape, from, x, y, width, height } of shadows) shade.drawImage(shape, from.x, from.y, from.width, from.height, x, y, width, height);
  }

  /** Ce que l'on voit d'un cadre, en pixels d'écran. */
  private screenBox({ x, y, width, height }: Rect): Rect {
    const { canvas, zoom } = this;
    const [left, top] = [Math.max(0, Math.floor(x * zoom)), Math.max(0, Math.floor(y * zoom))];
    return { x: left, y: top, width: Math.min(canvas.width, Math.ceil((x + width) * zoom)) - left, height: Math.min(canvas.height, Math.ceil((y + height) * zoom)) - top };
  }

  private shadowOf({ def, mask, x, y, cell = 0, scale = 1 }: Prop): Shadow | null {
    const { sprites, ink, zoom } = this;
    const image = mask ?? (def && sprites.shadow(def));
    if (!image) return null;
    const shape = ink.mask(image.bitmap);
    const frames = def ? sprites.item(def).frameCount : 1;
    const width = shape.width / frames;
    const size = (def?.scale ?? 1) * scale;
    // Rien à assombrir autour de l'ombre. Agrandie d'une fraction de pixel, elle garde ses bords.
    const spot = Number.isInteger(size * zoom) ? ink.spot(image.bitmap, frames, cell) : { x: 0, y: 0, width, height: shape.height };
    const [left, top] = [this.snap(x - (width * size) / 2), this.snap(y - (shape.height * size) / 2)];
    return { shape, from: { ...spot, x: width * cell + spot.x }, x: left + spot.x * size, y: top + spot.y * size, width: spot.width * size, height: spot.height * size };
  }

  /** Un ensemble de décors : toutes leurs ombres d'abord, puis eux, dans l'ordre donné. */
  dress(props: readonly Prop[]): void {
    this.cast(props);
    for (const { def, x, y, ...placement } of props) this.item(def, x, y, placement);
  }

  /** Taille visible d'un Pokémon à l'arrêt, en pixels de jeu. */
  sizeOf(species: SpeciesDef, variant: boolean): { width: number; height: number } {
    const { sheet } = this.sprites.animation(species, 'idle', variant);
    const scale = this.scaleOf(sheet, species);
    return { width: sheet.visibleArea.width * scale, height: sheet.visibleArea.height * scale };
  }

  creature({ species, variant, x, y, z = 0, state = 'idle', facing = FACING.down, time, alpha = 1, angle = 0, clip }: CreaturePose): void {
    const { context } = this;
    const direction = DIRECTIONS[facing] ?? 'down';
    const { sheet, motion } = this.sprites.animation(species, state, variant, direction);
    const frame = sheet.frameAt(time);
    const source = sheet.isPmd ? sheet.frameRectAtRow(frame, facing) : sheet.frameRect(frame, direction);
    const scale = this.scaleOf(sheet, species);
    const width = source.width * scale;
    const height = source.height * scale;
    const left = this.snap(x - width / 2);
    const top = this.snap(y - z - proceduralLift(motion, time) - height + sheet.bottomMargin * scale);
    // Un sprite sans planche de directions regarde toujours du même côté : on le retourne au besoin.
    const isFlipped = !sheet.isPmd && sheet.mode !== 'grid_4dir' && !sheet.isMissing && direction !== 'up' && direction !== 'down' && (direction === 'right') !== (species.facing === 'right');
    context.save();
    context.globalAlpha = alpha;
    if (clip) {
      context.beginPath();
      context.rect(clip.x, clip.y, clip.width, clip.height);
      context.clip();
    }
    if (angle !== 0) {
      const head = this.snap(y - z - sheet.visibleArea.height * scale);
      context.translate(this.snap(x), head);
      context.rotate(angle);
      context.translate(-this.snap(x), -head);
    }
    if (isFlipped) {
      context.translate(left * 2 + width, 0);
      context.scale(-1, 1);
    }
    context.drawImage(sheet.image, source.x, source.y, source.width, source.height, left, top, width, height);
    context.restore();
  }

  /** Décor ou objet posé en (x, y), au milieu de sa base. `sink` : pixels du bas de l'image enfoncés dans le sol ; `cell` : case de sa planche. */
  item(def: ItemDef | undefined, x: number, y: number, { sink = 0, cell = 0, ...placement }: Placement & { sink?: number; cell?: number } = {}): Rect {
    if (!def) return { x, y, width: 0, height: 0 };
    const sheet = this.sprites.item(def);
    const frame = sheet.frameRect(cell, 'down');
    return this.stamp(sheet.image, { ...frame, height: Math.max(1, frame.height - Math.round(sink)) }, x, y, { ...placement, scale: def.scale * (placement.scale ?? 1) });
  }

  widthOf(def: ItemDef | undefined): number {
    return def ? this.sprites.item(def).frameWidth * def.scale : 0;
  }

  image(image: LoadedImage | HTMLCanvasElement | null, x: number, y: number, placement: Placement = {}): Rect {
    if (!image) return { x, y, width: 0, height: 0 };
    return this.stamp('bitmap' in image ? image.bitmap : image, { x: 0, y: 0, width: image.width, height: image.height }, x, y, placement);
  }

  /** Morceau d'image posé par son coin haut gauche, sans mise à l'échelle. */
  slice(image: HTMLCanvasElement, source: Rect, x: number, y: number): void {
    this.context.drawImage(image, source.x, source.y, source.width, source.height, this.snap(x), this.snap(y), source.width, source.height);
  }

  /** Petit carré de couleur : feuille, éclat, poussière. */
  speck(color: string, x: number, y: number, size: number): void {
    this.context.fillStyle = color;
    this.context.fillRect(this.snap(x - size / 2), this.snap(y - size / 2), size, size);
  }

  emote(kind: EmoteKind, x: number, y: number, alpha = 1): void {
    this.image(this.sprites.emote(kind), x, y, { alpha });
  }

  /** Texte à liseré, lisible sur n'importe quel fond. */
  text(text: string, x: number, y: number, { size = 10, color = '#fffdf5', align = 'center', alpha = 1 }: { size?: number; color?: string; align?: CanvasTextAlign; alpha?: number } = {}): void {
    const { context } = this;
    context.save();
    context.globalAlpha = alpha;
    context.font = `400 ${size}px "Jersey 10", sans-serif`;
    context.textAlign = align;
    context.textBaseline = 'middle';
    context.lineWidth = Math.max(2, size / 6);
    context.lineJoin = 'round';
    context.strokeStyle = '#3b2742';
    context.strokeText(text, x, y);
    context.fillStyle = color;
    context.fillText(text, x, y);
    context.restore();
  }

  private stamp(image: CanvasImageSource, source: Rect, x: number, y: number, { scale = 1, angle = 0, pivot = 0, squash = 0, crop = 0, alpha = 1 }: Placement): Rect {
    const { context } = this;
    context.globalAlpha = alpha;
    const [width, height] = [source.width * scale * (1 + squash), (source.height - crop) * scale * (1 - squash)];
    const [from, rows] = [source.y + crop, source.height - crop];
    const box = { x: this.snap(x - width / 2), y: this.snap(y - height), width, height };
    if (angle === 0) {
      context.drawImage(image, source.x, from, source.width, rows, box.x, box.y, width, height);
    } else {
      context.save();
      context.translate(this.snap(x), this.snap(y - height * pivot));
      context.rotate(angle);
      context.drawImage(image, source.x, from, source.width, rows, -width / 2, -height * (1 - pivot), width, height);
      context.restore();
    }
    context.globalAlpha = 1;
    return box;
  }

  private scaleOf(sheet: SpriteSheet, species: SpeciesDef): number {
    return sheet.isPmd ? 1 : species.scale;
  }

  /** Aligne sur les pixels de l'écran, pour que rien ne scintille en se déplaçant. */
  private snap(value: number): number {
    return Math.round(value * this.zoom) / this.zoom;
  }
}

const isSame = (a: Shadow, b: Shadow): boolean => a.shape === b.shape && a.from.x === b.from.x && a.x === b.x && a.y === b.y && a.width === b.width;

/** Le même terrain, en cadres qui ne se recouvrent pas. */
function tile(frames: readonly Rect[]): Rect[] {
  const tiles: Rect[] = [];
  for (const frame of frames) {
    // Hors de l'écran, il n'y a rien à montrer.
    let rest = frame.width > 0 && frame.height > 0 ? [frame] : [];
    for (const other of tiles) rest = rest.flatMap((piece) => around(piece, other));
    tiles.push(...rest);
  }
  return tiles;
}

/** Ce qui reste d'un cadre autour d'un trou. */
function around(frame: Rect, hole: Rect): Rect[] {
  const { x, y, width, height } = frame;
  const [left, top] = [Math.max(x, hole.x), Math.max(y, hole.y)];
  const [right, bottom] = [Math.min(x + width, hole.x + hole.width), Math.min(y + height, hole.y + hole.height)];
  if (left >= right || top >= bottom) return [frame];
  return [
    { x, y, width, height: top - y },
    { x, y: top, width: left - x, height: bottom - top },
    { x: right, y: top, width: x + width - right, height: bottom - top },
    { x, y: bottom, width, height: y + height - bottom },
  ].filter((piece) => piece.width > 0 && piece.height > 0);
}
