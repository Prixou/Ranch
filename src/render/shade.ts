import type { SpriteBank } from '../assets/bank';
import { createCanvas, type ImageSource } from '../assets/pixels';
import type { Rect } from '../core/types';
import type { DecorInstance } from '../world/things';
import { CLIFF, type Relief } from '../world/relief';
import type { Terrain } from '../world/terrain';
import type { Camera } from './camera';
import type { Rgb } from './land';
import { drawMirrored } from './mirror';

/**
 * Le soleil du jeu, en haut à gauche : de combien l'ombre s'écarte vers la droite et vers nous, pour chaque pixel de hauteur.
 * Les images de environment/shadows/ sont dessinées avec le même (scripts/decors/shade.mjs).
 */
export const SUN = { x: 0.45, y: 0.14 };
/** Opacité, dans ces images, d'un sol pleinement à l'ombre ; plus claire au bord, plus sombre là où l'objet le touche. */
const SHADE_ALPHA = 190 / 255;
const EDGE = 0.6;
const CONTACT = 1.22;
/** Bande sombre au ras d'une falaise. */
const SEAM = 3;
/** Longueur maximale d'une ombre portée, en pixels. */
const LONGEST = 96;
/** Une avancée de la falaise ne porte ombre sur la paroi voisine que si elle dépasse d'autant de pixels. */
const JUT = 3;

/** Au-delà de tant d'objets changés d'un coup, on refait toute l'image. */
const FEW_CHANGES = 60;

/** Teinte des ombres d'un lieu. Tout y est posé sur du blanc : multiplié avec le sol, il l'assombrit d'autant. */
export class ShadeInk {
  private readonly masks = new Map<ImageSource, HTMLCanvasElement>();

  /** `tone` : ce qu'il reste de la lumière à l'ombre, sur 255. */
  constructor(private readonly tone: Rgb) {}

  /** Couleur de l'ombre, plus ou moins forte : 1 pour la pleine ombre. */
  color(depth: number): string {
    return `rgb(${this.tone.map((channel) => Math.max(0, Math.round(255 - (255 - channel) * depth))).join(' ')})`;
  }

  /** L'image d'une ombre, à cette teinte. */
  mask(image: ImageSource): HTMLCanvasElement {
    let mask = this.masks.get(image);
    if (!mask) {
      const [canvas, context] = createCanvas(image.width, image.height);
      context.drawImage(image, 0, 0);
      context.globalCompositeOperation = 'source-in';
      context.fillStyle = this.color(1 / SHADE_ALPHA);
      context.fillRect(0, 0, canvas.width, canvas.height);
      context.globalCompositeOperation = 'destination-over';
      context.fillStyle = '#fff';
      context.fillRect(0, 0, canvas.width, canvas.height);
      this.masks.set(image, (mask = canvas));
    }
    return mask;
  }
}

/**
 * Ombres portées du décor et des falaises, réunies sur une seule image de la taille du sol. Deux ombres qui se
 * couvrent ne s'additionnent pas : la plus sombre l'emporte. Quand le décor change, seul le carré de sol
 * concerné est repeint : couper l'herbe d'un geste en change plusieurs fois par seconde.
 */
export class ShadeLayer {
  private readonly canvas: HTMLCanvasElement;
  private readonly context: CanvasRenderingContext2D;
  private readonly ink: ShadeInk;
  /** Au-delà de la carte : l'ombre de la falaise, qui se prolonge en miroir, et celle des arbres plantés là. */
  private outside: HTMLCanvasElement | null = null;
  /** L'ombre des parois d'une grotte. */
  private rock: HTMLCanvasElement | null = null;
  private woods: { canvas: HTMLCanvasElement; context: CanvasRenderingContext2D; x: number; y: number } | null = null;
  private decor: readonly DecorInstance[] | null = null;
  /** Les objets dont l'ombre est sur l'image. */
  private cast = new Set<DecorInstance>();

  constructor(
    private readonly terrain: Terrain,
    private readonly bank: SpriteBank,
    tone: Rgb,
  ) {
    const { width, height, margin } = terrain;
    this.ink = new ShadeInk(tone);
    [this.canvas, this.context] = createCanvas(width + margin * 2, height + margin * 2);
  }

  /** `strength` : 1 en plein soleil, moins quand le ciel est couvert ou qu'il fait nuit. */
  draw(target: CanvasRenderingContext2D, camera: Camera, decor: readonly DecorInstance[], strength: number): void {
    if (decor !== this.decor || decor.length !== this.cast.size) this.refresh(decor);
    const { originX, originY, zoom } = camera;
    const { margin, relief, width, height } = this.terrain;
    target.globalCompositeOperation = 'multiply';
    target.globalAlpha = strength;
    target.drawImage(this.canvas, originX - margin * zoom, originY - margin * zoom, this.canvas.width * zoom, this.canvas.height * zoom);
    const view = camera.visibleArea();
    if (relief && (view.x < -margin || view.x + view.width > width + margin)) drawMirrored(target, camera, (this.outside ??= this.cliffAlone(relief)), -margin, -margin, { isWide: true, isOutside: true });
    if (view.x < -margin || view.y < -margin || view.x + view.width > width + margin || view.y + view.height > height + margin) {
      const { canvas, x, y } = (this.woods ??= this.castWoods(decor));
      target.drawImage(canvas, originX + x * zoom, originY + y * zoom, canvas.width * zoom, canvas.height * zoom);
    }
    target.globalAlpha = 1;
    target.globalCompositeOperation = 'source-over';
  }

  private refresh(decor: readonly DecorInstance[]): void {
    const now = new Set(decor);
    const changed = [...decor.filter((item) => !this.cast.has(item)), ...[...this.cast].filter((item) => !now.has(item))];
    this.cast = now;
    const isFirst = this.decor === null;
    this.decor = decor;
    if (isFirst || changed.length > FEW_CHANGES) {
      this.woods = null;
      this.paint(decor);
      return;
    }
    for (const item of changed) {
      const spot = this.boxOf(item);
      const around = decor.filter((other) => overlaps(this.boxOf(other), spot));
      this.paint(around, spot);
      if (this.woods && this.isNearEdge(item)) this.paintWoods(this.woods, around, spot);
    }
  }

  /** Peint l'image principale, tout entière ou dans ce seul rectangle du monde. */
  private paint(decor: readonly DecorInstance[], spot?: Rect): void {
    const { context, canvas, terrain } = this;
    const { margin, relief } = terrain;
    const area = spot ?? { x: -margin, y: -margin, width: canvas.width, height: canvas.height };
    inside(context, { x: -margin, y: -margin }, area, () => {
      if (relief) this.castCliff(context, relief, area);
      if (terrain.rock) context.drawImage((this.rock ??= this.castRock(terrain.rock)), -margin, -margin);
      this.castDecor(context, decor);
    });
  }

  /** Les ombres du décor planté hors de la carte ; le milieu reste blanc, l'image principale s'en charge. */
  private castWoods(decor: readonly DecorInstance[]): { canvas: HTMLCanvasElement; context: CanvasRenderingContext2D; x: number; y: number } {
    const { width, height, margin } = this.terrain;
    const [xs, ys] = [decor.map(({ x }) => x), decor.map(({ y }) => y)];
    const [left, top] = [Math.floor(Math.min(-margin, ...xs)) - LONGEST, Math.floor(Math.min(-margin, ...ys)) - LONGEST];
    const [right, bottom] = [Math.ceil(Math.max(width + margin, ...xs)) + LONGEST, Math.ceil(Math.max(height + margin, ...ys)) + LONGEST];
    const [canvas, context] = createCanvas(right - left, bottom - top);
    const woods = { canvas, context, x: left, y: top };
    this.paintWoods(woods, decor, { x: left, y: top, width: canvas.width, height: canvas.height });
    return woods;
  }

  private paintWoods({ context, x, y }: { context: CanvasRenderingContext2D; x: number; y: number }, decor: readonly DecorInstance[], spot: Rect): void {
    const { width, height, margin } = this.terrain;
    inside(context, { x, y }, spot, () => {
      this.castDecor(context, decor.filter((item) => this.isNearEdge(item)));
      context.globalCompositeOperation = 'source-over';
      context.fillStyle = '#fff';
      context.fillRect(-margin, -margin, width + margin * 2, height + margin * 2);
    });
  }

  private isNearEdge({ x, y }: DecorInstance): boolean {
    const { width, height } = this.terrain;
    return x < LONGEST || y < LONGEST || x > width - LONGEST || y > height - LONGEST;
  }

  /** Rectangle du monde que couvre l'ombre d'un objet. */
  private boxOf({ def, x, y }: DecorInstance): Rect {
    const foot = Math.round(y + def.offsetY * def.scale);
    const image = this.bank.shadow(def);
    const radius = def.shadowRadius * def.scale;
    const frames = image && this.bank.item(def).def.fps <= 0 ? this.bank.item(def).frameCount : 1;
    const [width, height] = image ? [(image.width / frames) * def.scale, image.height * def.scale] : [radius * 2.5, radius];
    return { x: Math.floor(Math.round(x) - width / 2) - 1, y: Math.floor(foot - height / 2) - 1, width: Math.ceil(width) + 3, height: Math.ceil(height) + 3 };
  }

  private castDecor(context: CanvasRenderingContext2D, decor: readonly DecorInstance[]): void {
    const { bank } = this;
    for (const item of decor) {
      const { def, x, y } = item;
      const foot = Math.round(y + def.offsetY * def.scale);
      const image = bank.shadow(def);
      if (!image) {
        this.castOval(context, Math.round(x), foot, def.shadowRadius * def.scale);
        continue;
      }
      const sheet = bank.item(def);
      const mask = this.ink.mask(image.bitmap);
      // Un décor animé n'a qu'une ombre ; un décor en plusieurs dessins a la sienne pour chacun.
      const width = mask.width / (sheet.def.fps > 0 ? 1 : sheet.frameCount);
      const size = { width: width * def.scale, height: mask.height * def.scale };
      context.drawImage(mask, width * sheet.variantOf(item), 0, width, mask.height, Math.round(x) - size.width / 2, foot - size.height / 2, size.width, size.height);
    }
  }

  private cliffAlone(relief: Relief): HTMLCanvasElement {
    const { margin } = this.terrain;
    const [canvas, context] = createCanvas(this.canvas.width, this.canvas.height);
    context.fillStyle = '#fff';
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.translate(margin, margin);
    this.castCliff(context, relief, { x: -margin, width: canvas.width });
    return canvas;
  }

  /** La paroi donne sur nous : son ombre glisse à son pied, et s'allonge à droite de chaque avancée. */
  private castCliff(context: CanvasRenderingContext2D, relief: Relief, area: Pick<Rect, 'x' | 'width'>): void {
    for (let wall = 0; wall < relief.total; wall++) this.castWall(context, relief, wall, area);
  }

  /** La roche d'une grotte dépasse du sol de toute la hauteur de ses parois : son ombre glisse dans les salles, vers la droite et vers nous. */
  private castRock(mask: Uint8Array): HTMLCanvasElement {
    const { width, height } = this.canvas;
    const [solid, solidContext] = createCanvas(width, height);
    const image = solidContext.createImageData(width, height);
    const pixels = new Uint32Array(image.data.buffer);
    mask.forEach((isRock, i) => { if (isRock) pixels[i] = 0xff000000; });
    solidContext.putImageData(image, 0, 0);
    const [canvas, context] = createCanvas(width, height);
    /** La roche glissée d'un bout à l'autre d'un segment : chaque passage double la longueur déjà peinte. */
    const smear = (from: readonly [number, number], by: readonly [number, number]): HTMLCanvasElement => {
      const [layer, brush] = createCanvas(width, height);
      brush.drawImage(solid, ...from);
      const long = Math.max(...by);
      for (let done = 1; done <= long; done *= 2) {
        const part = Math.min(done, long + 1 - done) / long;
        brush.drawImage(layer, Math.round(by[0] * part), Math.round(by[1] * part));
      }
      return layer;
    };
    const lay = (color: string, layer: HTMLCanvasElement): void => {
      const brush = layer.getContext('2d')!;
      brush.globalCompositeOperation = 'source-in';
      brush.fillStyle = color;
      brush.fillRect(0, 0, width, height);
      context.drawImage(layer, 0, 0);
    };
    const reach = [Math.round(CLIFF * SUN.x), Math.round(CLIFF * SUN.y)] as const;
    lay(this.ink.color(EDGE), smear([2, CLIFF + 2], reach));
    lay(this.ink.color(1), smear([0, CLIFF], reach));
    lay(this.ink.color(CONTACT), smear([0, CLIFF], [0, SEAM]));
    // Ni la roche ni sa paroi ne sont à l'ombre.
    context.globalCompositeOperation = 'destination-out';
    context.drawImage(smear([0, 0], [0, CLIFF]), 0, 0);
    return canvas;
  }

  private castWall(context: CanvasRenderingContext2D, relief: Relief, wall: number, { x: from, width }: Pick<Rect, 'x' | 'width'>): void {
    const { terrain, ink } = this;
    const [shade, edge, seam] = [ink.color(1), ink.color(EDGE), ink.color(CONTACT)];
    const stroke = (color: string, x: number, from: number, to: number): void => {
      context.fillStyle = color;
      if (to > from) context.fillRect(x, from, 1, to - from);
    };
    for (let x = Math.max(-terrain.margin, from); x < Math.min(terrain.width + terrain.margin, from + width); x++) {
      if (wall > 0 && relief.isStair(x, wall)) continue;
      const cliff = relief.heightOf(wall, x);
      const foot = relief.edgeAt(x, wall) + cliff;
      // Là où une paroi n'a pas commencé, son bord est loin au nord de la carte.
      if (foot < -terrain.margin) continue;
      // Au pied d'une cascade, il n'y a que de l'écume.
      if (relief.isStream(x, foot)) continue;
      let reach = foot;
      let lit = cliff;
      for (let h = 1; h <= CLIFF; h++) {
        const tall = relief.heightOf(wall, x - h * SUN.x);
        const nearby = relief.edgeAt(x - h * SUN.x, wall) + tall;
        if (h <= tall) reach = Math.max(reach, Math.round(nearby + h * SUN.y));
        if (h < cliff && lit === cliff && nearby > foot + JUT) lit = h;
      }
      stroke(shade, x, foot - cliff + lit, foot);
      stroke(seam, x, foot - 1, foot + SEAM);
      stroke(shade, x, foot + SEAM, reach);
      stroke(edge, x, reach, reach + 2);
    }
  }

  private castOval(context: CanvasRenderingContext2D, x: number, y: number, radius: number): void {
    const [rx, ry] = [radius, radius * 0.42];
    context.fillStyle = this.ink.color(1);
    for (let row = -Math.round(ry); row < Math.round(ry); row++) {
      const half = Math.round(rx * Math.sqrt(Math.max(0, 1 - ((row + 0.5) / ry) ** 2)));
      context.fillRect(x - half + Math.round(rx * 0.2), y + row, half * 2, 1);
    }
  }
}

const overlaps = (one: Rect, other: Rect): boolean => one.x < other.x + other.width && other.x < one.x + one.width && one.y < other.y + other.height && other.y < one.y + one.height;

/** Remet au blanc un rectangle du monde sur une image qui commence en `origin`, puis y dessine des ombres sans en déborder. */
function inside(context: CanvasRenderingContext2D, origin: { x: number; y: number }, { x, y, width, height }: Rect, draw: () => void): void {
  context.save();
  context.translate(-origin.x, -origin.y);
  context.beginPath();
  context.rect(x, y, width, height);
  context.clip();
  context.fillStyle = '#fff';
  context.fillRect(x, y, width, height);
  context.globalCompositeOperation = 'darken';
  draw();
  context.restore();
}
