import { createCanvas } from '../assets/pixels';
import { clamp, valueNoise } from '../core/math';
import { GROOMED, hash, POWDER, stones, type Rgb } from './slideScene';

/** Hauteur du mur de pierre qui porte la terrasse du fond. */
export const LEDGE = 26;

/** La clairière : où se tient chacun, en pixels de jeu. */
export interface Glade {
  width: number;
  height: number;
  /** Le milieu, la terrasse du fond, puis les remparts : la neige est tassée tout autour. */
  center: number;
  ledge: number;
  spots: readonly { x: number; y: number }[];
  /** Allées où l'on court d'un bord à l'autre. */
  lanes: readonly number[];
}

/** Le bord de la terrasse ondule d'un côté à l'autre. */
export const ledgeAt = ({ ledge }: Pick<Glade, 'ledge'>, x: number): number => ledge + valueNoise(x / 46, 31) * 8 + valueNoise(x / 15, 12) * 2.5;

/** Une clairière enneigée vue d'un peu au-dessus, peinte point par point : la poudreuse, la neige tassée par les pas, et une terrasse au fond. */
export function paintGlade(glade: Glade): HTMLCanvasElement {
  const { width, height, center, spots, lanes } = glade;
  const [canvas, context] = createCanvas(width, height);
  const image = context.createImageData(width, height);
  for (let x = 0; x < width; x++) {
    const edge = ledgeAt(glade, x);
    for (let y = 0; y < height; y++) {
      const color = toneOf(x, y, y - edge);
      const i = (y * width + x) * 4;
      image.data[i] = color[0];
      image.data[i + 1] = color[1];
      image.data[i + 2] = color[2];
      image.data[i + 3] = 255;
    }
  }
  context.putImageData(image, 0, 0);
  return canvas;

  function toneOf(x: number, y: number, down: number): Rgb {
    const fine = valueNoise(x / 2.3, y / 2.1);
    const wall = down > -4 ? stones(x, down, LEDGE, 5, fine) : null;
    if (wall) return wall;
    // Tassée autour des remparts, dans les allées, et de l'un à l'autre camp.
    let worn = Math.max(0, 0.95 - Math.abs(x - center - valueNoise(y / 58, 7) * 26) / (58 + valueNoise(y / 37, 19) * 26));
    for (const spot of spots) worn = Math.max(worn, 1.5 - Math.hypot((x - spot.x) / 52, (y - spot.y - 2) / 21));
    for (const lane of lanes) worn = Math.max(worn, 1.25 - Math.abs(y - lane - valueNoise(x / 40, lane) * 5) / 11);
    const bite = worn + valueNoise(x / 9, y / 6 + 30) * 0.24;
    if (bite > 0.42) {
      if (bite < 0.5) return GROOMED[1]!;
      // Des traces de pas, un peu partout.
      const [cx, cy] = [Math.floor(x / 9), Math.floor(y / 7)];
      const [seed, turn] = [hash(cx, cy), hash(cy, cx + 9)];
      if (seed > 0.62) {
        const [u, v] = [((x % 9) - 3 - turn * 3) / 2.1, ((y % 7) - 2.6 - seed) / 1.7];
        const r = u * u + v * v;
        if (r < 1) return GROOMED[v < -0.1 ? 1 : 2]!;
        if (r < 2 && v > 0.4) return GROOMED[6]!;
      }
      return GROOMED[clamp(Math.round(3.8 + valueNoise(x / 24, y / 15) * 1.2 + fine * 0.4), 2, 6)]!;
    }
    if (bite > 0.32) return POWDER[6]!;
    const soft = valueNoise(x / 34, y / 22) * 1.1 + valueNoise(x / 12, y / 8 + 50) * 0.7;
    const glint = hash(Math.floor(x / 2), Math.floor(y / 2)) > 0.994 ? 3 : 0;
    return POWDER[clamp(Math.round(3.2 + soft + fine * 0.45 + glint), 1, 6)]!;
  }
}
