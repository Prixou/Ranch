import { createCanvas } from '../assets/pixels';
import { clamp, valueNoise } from '../core/math';
import { hash, type Rgb } from './slideScene';
import type { Stage } from './stage';

const ramp = (colors: string): readonly Rgb[] => colors.split(' ').map((hex) => [parseInt(hex.slice(1, 3), 16), parseInt(hex.slice(3, 5), 16), parseInt(hex.slice(5, 7), 16)]);
const LAVA = ramp('#8c1c1c #b83218 #da5216 #f07820 #fba23c #ffc85c #fff0a8');
const PLATE = ramp('#2c1a20 #40262a #553336 #6b4442');
export const ASH = ramp('#3e3238 #524349 #67565a #7c6a6b #92807d #a99891 #c4b5a9');
const ROCK = ramp('#22181e #34282e #493a3f #614f50 #7b6765 #97827c #b5a096');

interface Ground {
  width: number;
  height: number;
  /** Distance à la lave : positive sur la terre ferme. */
  land: (x: number, y: number) => number;
  /** Ce qui est tracé au sol par-dessus la cendre. */
  marks?: (x: number, y: number) => Rgb | null;
}
/** Hauteur des berges au-dessus de la lave. */
const BANK = 13;

/** Le volcan vu d'un peu au-dessus, peint point par point : la cendre, ses berges de roche, et la lave sous sa croûte. */
export function paintVolcano({ width, height, land, marks }: Ground): HTMLCanvasElement {
  const [canvas, context] = createCanvas(width, height);
  const image = context.createImageData(width, height);
  const shore = (x: number, y: number): number => land(x, y) + valueNoise(x / 19, y / 15) * 7 + valueNoise(x / 6, y / 5 + 20) * 2.2;
  for (let x = 0; x < width; x++) {
    let fall = 99;
    for (let y = -BANK; y < height; y++) {
      const firm = shore(x, y);
      fall = firm > 0 ? 0 : fall + 1;
      if (y < 0) continue;
      const color = firm > 0 ? (marks?.(x, y) ?? ash(x, y, firm)) : fall <= BANK ? bank(x, y, fall) : lava(x, y, fall);
      const i = (y * width + x) * 4;
      image.data[i] = color[0];
      image.data[i + 1] = color[1];
      image.data[i + 2] = color[2];
      image.data[i + 3] = 255;
    }
  }
  context.putImageData(image, 0, 0);
  return canvas;
}

export function ash(x: number, y: number, firm = 40): Rgb {
  if (firm < 2) return ASH[5]!;
  const fine = valueNoise(x / 2.4, y / 2);
  // Quelques fissures, et des graviers semés sans ordre.
  const crack = Math.abs(valueNoise(x / 37 + 60, y / 27 + 8));
  if (crack < 0.012 && valueNoise(x / 60, y / 50 + 90) > 0.16) return ASH[0]!;
  const row = Math.floor(y / 15);
  const slide = x + hash(row, 77) * 50;
  const cell = Math.floor(slide / 21);
  const seed = hash(cell, row + 5);
  if (seed > 0.74) {
    const wide = 1.4 + hash(cell + 3, row) * 2.1;
    const [u, v] = [(slide - cell * 21 - 5 - hash(cell, row) * 11) / wide, (y - row * 15 - 4 - hash(cell + 9, row) * 7) / (wide * 0.74)];
    const r = u * u + v * v;
    if (r < 1) return ROCK[v < -0.1 ? 6 : 4]!;
    if (r < 2.1 && v > 0.1) return ASH[0]!;
  }
  const soft = valueNoise(x / 40, y / 26) * 1.2 + valueNoise(x / 13, y / 9 + 40) * 0.6;
  return ASH[clamp(Math.round(2.6 + soft + fine * 0.42 + (firm < 7 ? 0.7 : 0)), 1, 5)]!;
}

function bank(x: number, y: number, fall: number): Rgb {
  // La lueur de la lave remonte le long de la roche.
  if (fall > BANK - 2) return LAVA[5]!;
  if (fall > BANK - 4) return LAVA[1]!;
  const fold = valueNoise(x / 5, y / 24) * 1.6 + valueNoise(x / 2.4, y / 6) * 0.7;
  return ROCK[clamp(Math.round(2.9 + fold - fall / 6), 0, 5)]!;
}

/** Des plaques de croûte flottent, serrées, et la lave brille entre elles. */
function lava(x: number, y: number, fall: number): Rgb {
  if (fall < BANK + 7 + valueNoise(x / 9, 5) * 3) return LAVA[fall < BANK + 3 ? 1 : 2]!;
  const [gx, gy] = [x / 27 + valueNoise(x / 15, y / 15) * 0.32, y / 19 + valueNoise(x / 15, y / 15 + 30) * 0.32];
  let [first, second, who] = [9, 9, 0];
  for (let cy = Math.floor(gy) - 1; cy <= Math.floor(gy) + 1; cy++) for (let cx = Math.floor(gx) - 1; cx <= Math.floor(gx) + 1; cx++) {
    const d = Math.hypot(gx - cx - hash(cx, cy), gy - cy - hash(cy + 41, cx));
    if (d < first) [second, first, who] = [first, d, hash(cx + 5, cy + 17)];
    else if (d < second) second = d;
  }
  const seam = second - first;
  const heat = valueNoise(x / 56, y / 40 + 12);
  const crust = who + heat * -0.9;
  if (crust > 0.62 && seam > 0.2) return seam < 0.28 ? PLATE[3]! : PLATE[clamp(Math.round(1.2 + valueNoise(x / 5, y / 4) * 1.4 + (seam > 0.5 ? 0.4 : 0)), 0, 2)]!;
  const glow = crust > 0.62 ? 0.8 : 0;
  return LAVA[clamp(Math.round(2.4 + heat * 1.5 + glow + (seam < 0.07 ? 1.8 : seam < 0.15 ? 0.8 : 0) + valueNoise(x / 6, y / 4) * 0.6), 0, 6)]!;
}

/** Bulles et braises, pour que la lave vive. `isLava` dit où elles peuvent naître. */
export function drawEmbers(stage: Stage, time: number, isLava: (x: number, y: number) => boolean, count = 26): void {
  const { width, height } = stage;
  for (let i = 0; i < count; i++) {
    const life = 1.6 + hash(i, 3) * 1.8;
    const turn = Math.floor(time / life + hash(i, 9));
    const age = (time / life + hash(i, 9)) % 1;
    const [x, y] = [hash(i, turn) * width, 50 + hash(turn, i + 40) * (height - 50)];
    if (!isLava(x, y)) continue;
    if (age < 0.62) {
      const size = 2 + Math.round(age * 5);
      stage.speck('#8c1c1c', x, y + 1, size + 2);
      stage.speck('#fba23c', x, y, size);
      stage.speck('#fff0a8', x - 1, y - 1, Math.max(1, size - 3));
    } else for (const side of [-1, 0, 1]) stage.speck(side ? '#ffc85c' : '#fff0a8', x + side * (age - 0.6) * 18, y - Math.sin(((age - 0.62) / 0.38) * Math.PI) * (7 + side * 2), 2);
  }
  for (let i = 0; i < 18; i++) stage.speck(i % 3 ? '#ff9a2e' : '#ffe98c', (i * 83 + Math.sin(time * 1.3 + i) * 9 + time * 5) % width, height - ((i * 57 + time * (16 + (i % 4) * 9)) % (height - 40)), i % 4 ? 1 : 2);
}
