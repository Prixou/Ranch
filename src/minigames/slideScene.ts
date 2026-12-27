import { createCanvas } from '../assets/pixels';
import { clamp, valueNoise } from '../core/math';
import type { Stage } from './stage';

export type Rgb = readonly [number, number, number];
const ramp = (colors: string): readonly Rgb[] => colors.split(' ').map((hex) => [parseInt(hex.slice(1, 3), 16), parseInt(hex.slice(3, 5), 16), parseInt(hex.slice(5, 7), 16)]);
/** Les mêmes tons que sur la carte : la poudreuse, la neige damée, les pentes, la roche et la glace vive. */
export const POWDER = ramp('#92a9d8 #aabfe3 #bcceea #c8d8f0 #d5e2f5 #e6eefa #f8fbff');
export const GROOMED = ramp('#93a6d3 #a5b6dc #b1c0e2 #bac8e7 #c4d1ec #d5dff3 #eef3fb');
const STEEP = ramp('#6d81b8 #7b8fc4 #8a9ccd #98a9d6 #a8b7de #bccaea #e4ecf9');
const STONE = ramp('#323c60 #4c5a84 #667699 #8394b6 #a3b2cd #c5d2e4 #eaf1fa');
const ICE = ramp('#5b9fd6 #78b9e6 #97cff0 #b5e1f7 #d6f1fc #f4fcff');

/** Hauteur d'une bande de terrain, peinte une fois pour toutes. */
const BAND = 32;
/** Hauteur d'une pente, et du mur de pierre qui la borde. */
export const DROP = 74;
const WALL = 46;
const ROW = 12;

/** Le tracé : le milieu de la piste et sa demi-largeur à chaque distance, ses pentes et ses plaques de glace. */
export interface Course {
  middle: (d: number) => number;
  half: (d: number) => number;
  drops: readonly number[];
  ice: readonly { x: number; d: number; rx: number; rd: number }[];
}

/** Jusqu'où la vue peut glisser sur le côté. */
export const PAN = 96;

export const hash = (a: number, b: number): number => {
  const seed = Math.sin(a * 127.1 + b * 311.7) * 43758.5453;
  return seed - Math.floor(seed);
};

/** Un talus retenu par des pierres rondes, rangée par rangée, sous un ourlet de neige : `down` se compte depuis son sommet ; rien au-delà de son ombre. */
export function stones(x: number, down: number, tall: number, drop: number, fine: number): Rgb | null {
  if (down < -4) return null;
  if (down < 0) return POWDER[6]!;
  if (down < 4 + fine * 1.6) return POWDER[down < 2 ? 5 : 2]!;
  if (down > tall) return down < tall + 11 + valueNoise(x / 9, 4) * 4 ? POWDER[0]! : null;
  // Des pierres rondes, rangée par rangée.
  const row = Math.floor(down / ROW);
  const size = 17;
  const shift = hash(row, drop) * size;
  const [column, at] = [Math.floor((x + shift) / size), ((((x + shift) % size) + size) % size) / size];
  const seed = hash(column, row + drop);
  const [u, v] = [(at - 0.5) * 2 + (seed - 0.5) * 0.25, ((down % ROW) / ROW - 0.5) * 2];
  const r = u ** 4 + v ** 4 + fine * 0.12;
  if (r > 0.8) return STONE[r > 1.05 ? 0 : 1]!;
  if (v < -0.42 && seed > 0.45) return POWDER[seed > 0.7 ? 6 : 4]!;
  return STONE[clamp(Math.round(3.1 - v * 1.3 - u * 0.8 + (seed - 0.5) * 1.6 + fine * 0.7), 1, 5)]!;
}

/** Le versant, vu d'un peu au-dessus et peint point par point : la piste y descend de pente en pente entre deux murs de pierre. */
export class SlideScene {
  private readonly bands = new Map<number, HTMLCanvasElement>();
  private width = 0;

  constructor(
    private readonly stage: Stage,
    private readonly course: Course,
  ) {}

  /** `pan` : de combien la vue glisse vers la droite ; `top` : distance en haut de l'écran. */
  draw(pan: number, top: number): void {
    const { stage, bands } = this;
    const width = Math.ceil(stage.width) + PAN * 2 + 2;
    if (width !== this.width) {
      this.width = width;
      bands.clear();
    }
    const [first, last] = [Math.floor(top / BAND), Math.floor((top + stage.height) / BAND)];
    for (const key of bands.keys()) if (key < first - 1) bands.delete(key);
    for (let band = first; band <= last; band++) stage.image(this.band(band), stage.width / 2 - pan, (band + 1) * BAND - top);
    // La suivante se prépare d'avance, une à la fois.
    this.band(last + 1);
  }

  private band(index: number): HTMLCanvasElement {
    let made = this.bands.get(index);
    if (!made) this.bands.set(index, (made = this.paint(index * BAND)));
    return made;
  }

  private paint(from: number): HTMLCanvasElement {
    const { width, course } = this;
    const [canvas, context] = createCanvas(width, BAND);
    const image = context.createImageData(width, BAND);
    const drop = course.drops.find((d) => from + BAND > d - 40 && from < d + DROP + 60);
    const ice = course.ice.filter(({ d, rd }) => from + BAND > d - rd - 6 && from < d + rd + 6);
    for (let row = 0; row < BAND; row++) {
      const d = from + row;
      const [middle, half] = [course.middle(d), course.half(d)];
      for (let column = 0; column < width; column++) {
        const x = column - width / 2;
        const color = this.tone(x, d, x - middle, half, drop, ice);
        const i = (row * width + column) * 4;
        image.data[i] = color[0];
        image.data[i + 1] = color[1];
        image.data[i + 2] = color[2];
        image.data[i + 3] = 255;
      }
    }
    context.putImageData(image, 0, 0);
    return canvas;
  }

  private tone(x: number, d: number, off: number, half: number, drop: number | undefined, ice: Course['ice']): Rgb {
    const fine = valueNoise(x / 2.3, d / 2.1);
    const side = Math.abs(off) - half - valueNoise(x / 9 + 40, d / 11) * 4 - valueNoise(d / 4, off > 0 ? 3 : 9) * 2;
    if (drop !== undefined) {
      const slope = this.steep(x, d, off, side, drop, fine);
      if (slope) return slope;
    }
    if (side > 0) {
      // La poudreuse : des creux, des bosses, et un bourrelet au bord de la piste.
      if (side < 5) return POWDER[side < 1.6 ? 0 : off < 0 ? 5 : 6]!;
      const soft = valueNoise(x / 34, d / 22) * 1.1 + valueNoise(x / 12, d / 8 + 50) * 0.7;
      const glint = hash(Math.floor(x / 2), Math.floor(d / 2)) > 0.994 ? 3 : 0;
      return POWDER[clamp(Math.round(3.1 + soft + fine * 0.45 + glint), 1, 6)]!;
    }
    for (const patch of ice) {
      const r = Math.hypot((x - patch.x) / patch.rx, (d - patch.d) / patch.rd) + valueNoise(x / 8, d / 6 + 20) * 0.1;
      if (r > 1) continue;
      if (r > 0.93) return ICE[5]!;
      if (r > 0.86) return ICE[0]!;
      const shine = ((x + d * 0.7) / 46) % 1;
      const streak = Math.abs(((shine + 1) % 1) - 0.5) < 0.09 + valueNoise(x / 20, d / 20) * 0.04;
      return ICE[streak ? 4 : clamp(Math.round(2 + valueNoise(x / 15, d / 9) * 1.4), 1, 3)]!;
    }
    // Les stries de la dameuse suivent les courbes ; l'ombre du bourrelet mord sur la gauche.
    const groove = (((off + 400) % 7) + 7) % 7;
    const soft = valueNoise(x / 26, d / 40) * 1.2;
    const edge = side > -5 ? (off < 0 ? -1.6 : 0.6) : 0;
    return GROOMED[clamp(Math.round(3.2 + soft + edge + (groove < 1.1 ? -0.7 : groove < 2.2 ? 0.45 : 0) + fine * 0.35), 0, 6)]!;
  }

  /** Une rupture de pente : la piste plonge entre deux congères, et de chaque côté un mur de pierre retient le versant. */
  private steep(x: number, d: number, off: number, side: number, drop: number, fine: number): Rgb | null {
    const spill = 7 + valueNoise(d / 7, off > 0 ? 21 : 33) * 5;
    const wave = valueNoise(x / 38, drop) * 9 + valueNoise(x / 13, drop + 3) * 2.4;
    if (side < spill) {
      const down = d - drop - wave * 0.5;
      const end = DROP + valueNoise(x / 17, drop + 8) * 9;
      if (down < -5 || down > end + 7) return null;
      if (side > 0) return POWDER[side < spill * 0.35 ? 2 : off < 0 ? 5 : 6]!;
      // La lèvre accroche la lumière, puis la neige s'assombrit par paliers ondulés et se rouvre en bas.
      if (down < 1) return STEEP[6]!;
      if (down < 4) return STEEP[5]!;
      const share = down / end;
      const steps = Math.sin(share * Math.PI) * 3.1 + valueNoise(x / 16, d / 12 + 7) * 0.9;
      const lines = valueNoise(x / 1.7, d / 26) > 0.52 ? 0.9 : 0;
      if (share > 1) return GROOMED[5]!;
      return STEEP[clamp(Math.round(4.5 - steps + lines + (side > -5 && off < 0 ? -0.8 : 0)), 0, 5)]!;
    }
    const down = d - drop - wave;
    if (down < -4 || down > WALL + 16) return null;
    return stones(x, down, WALL, drop, fine);
  }
}
