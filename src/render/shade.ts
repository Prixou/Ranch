import type { SpriteBank } from '../assets/bank';
import { createCanvas, type ImageSource } from '../assets/pixels';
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
 * couvrent ne s'additionnent pas : la plus sombre l'emporte. L'image n'est refaite que si le décor change.
 */
export class ShadeLayer {
  private readonly canvas: HTMLCanvasElement;
  private readonly context: CanvasRenderingContext2D;
  private readonly ink: ShadeInk;
  /** Au-delà de la carte : l'ombre de la falaise, qui se prolonge en miroir, et celle des arbres plantés là. */
  private outside: HTMLCanvasElement | null = null;
  private woods: { canvas: HTMLCanvasElement; x: number; y: number } | null = null;
  private decor: readonly DecorInstance[] | null = null;
  private count = 0;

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
    if (decor !== this.decor || decor.length !== this.count) this.build(decor);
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

  private build(decor: readonly DecorInstance[]): void {
    const { context, canvas, terrain } = this;
    this.woods = null;
    this.decor = decor;
    this.count = decor.length;
    context.setTransform(1, 0, 0, 1, 0, 0);
    context.globalCompositeOperation = 'source-over';
    context.fillStyle = '#fff';
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.globalCompositeOperation = 'darken';
    context.translate(terrain.margin, terrain.margin);
    if (terrain.relief) this.castCliff(context, terrain.relief);
    this.castDecor(context, decor);
  }

  /** Les ombres du décor planté hors de la carte ; le milieu reste blanc, l'image principale s'en charge. */
  private castWoods(decor: readonly DecorInstance[]): { canvas: HTMLCanvasElement; x: number; y: number } {
    const { width, height, margin } = this.terrain;
    const [xs, ys] = [decor.map(({ x }) => x), decor.map(({ y }) => y)];
    const [left, top] = [Math.floor(Math.min(-margin, ...xs)) - LONGEST, Math.floor(Math.min(-margin, ...ys)) - LONGEST];
    const [right, bottom] = [Math.ceil(Math.max(width + margin, ...xs)) + LONGEST, Math.ceil(Math.max(height + margin, ...ys)) + LONGEST];
    const [canvas, context] = createCanvas(right - left, bottom - top);
    context.fillStyle = '#fff';
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.globalCompositeOperation = 'darken';
    context.translate(-left, -top);
    const isNearEdge = ({ x, y }: DecorInstance): boolean => x < LONGEST || y < LONGEST || x > width - LONGEST || y > height - LONGEST;
    this.castDecor(context, decor.filter(isNearEdge));
    context.globalCompositeOperation = 'source-over';
    context.fillStyle = '#fff';
    context.fillRect(-margin, -margin, width + margin * 2, height + margin * 2);
    return { canvas, x: left, y: top };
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
    this.castCliff(context, relief);
    return canvas;
  }

  /** La paroi donne sur nous : son ombre glisse à son pied, et s'allonge à droite de chaque avancée. */
  private castCliff(context: CanvasRenderingContext2D, relief: Relief): void {
    const { terrain, ink } = this;
    const [shade, edge, seam] = [ink.color(1), ink.color(EDGE), ink.color(CONTACT)];
    const stroke = (color: string, x: number, from: number, to: number): void => {
      context.fillStyle = color;
      if (to > from) context.fillRect(x, from, 1, to - from);
    };
    for (let x = -terrain.margin; x < terrain.width + terrain.margin; x++) {
      const foot = relief.edgeAt(x) + CLIFF;
      // Au pied d'une cascade, il n'y a que de l'écume.
      if (relief.isStream(x, foot)) continue;
      let reach = foot;
      let lit = CLIFF;
      for (let h = 1; h <= CLIFF; h++) {
        const nearby = relief.edgeAt(x - h * SUN.x) + CLIFF;
        reach = Math.max(reach, Math.round(nearby + h * SUN.y));
        if (lit === CLIFF && nearby > foot + JUT) lit = h;
      }
      stroke(shade, x, foot - CLIFF + lit, foot);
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
