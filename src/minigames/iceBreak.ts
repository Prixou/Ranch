import { createCanvas } from '../assets/pixels';
import { clamp, valueNoise } from '../core/math';
import type { Point } from '../core/types';
import { hash, type Rgb } from './slideScene';

const WATER: readonly Rgb[] = [[18, 44, 92], [25, 60, 116], [34, 78, 140], [52, 104, 168], [96, 154, 206]];
/** La tranche de la glace, du dessus vers l'eau. */
const EDGE: readonly Rgb[] = [[236, 249, 255], [190, 228, 248], [150, 206, 240], [112, 176, 222], [78, 142, 198], [22, 50, 100]];
const [FROST, PALE, CREVICE, FISSURE]: readonly [Rgb, Rgb, Rgb, Rgb] = [[248, 253, 255], [206, 236, 252], [30, 72, 130], [74, 136, 194]];
/** Jusqu'où partent les fissures, autour du trou. */
const SPREAD = 50;

/** Une cassure de la glace, prête à poser à (x, y). */
export interface Break extends Point {
  image: HTMLCanvasElement;
  points: Point[];
}

/** Un contour cassé net : des pans droits, des pointes, jamais un rond. */
export function shatter(points: readonly Point[], seed: number, side = 13, rough = 3): Point[] {
  const kept: Point[] = [];
  let since = side;
  points.forEach((point, i) => {
    const last = points[i - 1] ?? points.at(-1)!;
    since += Math.hypot(point.x - last.x, point.y - last.y);
    if (since < side * (0.6 + hash(i + seed, 3) * 0.9)) return;
    since = 0;
    kept.push({ x: point.x + (hash(i, seed) - 0.5) * rough * 2, y: point.y + (hash(seed, i + 40) - 0.5) * rough * 1.5 });
  });
  return kept.length > 4 ? kept : [...points];
}

/** Le contour d'un trou isolé. */
export const holeAt = ({ x, y }: Point, rx: number, ry: number, seed: number): Point[] => Array.from({ length: 11 }, (_, i) => {
  const angle = ((i + (hash(i, seed) - 0.5) * 0.7) / 11) * Math.PI * 2;
  const far = 0.8 + hash(seed, i + 7) * 0.38;
  return { x: x + Math.cos(angle) * rx * far, y: y + Math.sin(angle) * ry * far };
});

/** La glace rompue : l'épaisseur de la glace côté nord, l'eau noire, des plaques qui flottent et des fissures qui filent tout autour. */
export function paintBreak(points: Point[], seed: number, reach = 1): Break {
  const [left, top] = [Math.floor(Math.min(...points.map(({ x }) => x))) - SPREAD, Math.floor(Math.min(...points.map(({ y }) => y))) - SPREAD];
  const [width, height] = [Math.ceil(Math.max(...points.map(({ x }) => x))) + SPREAD - left, Math.ceil(Math.max(...points.map(({ y }) => y))) + SPREAD - top];
  const [image, context] = createCanvas(width, height);
  const data = context.createImageData(width, height);
  const put = (x: number, y: number, [r, g, b]: Rgb, alpha = 255): void => {
    if (x < 0 || y < 0 || x >= width || y >= height) return;
    data.data.set([r, g, b, alpha], (Math.round(y) * width + Math.round(x)) * 4);
  };
  const local = points.map(({ x, y }) => ({ x: x - left, y: y - top }));
  const inside = maskOf(local, width, height);
  const isIn = (x: number, y: number): boolean => x >= 0 && y >= 0 && x < width && y < height && inside[y * width + x] === 1;
  const middle = { x: local.reduce((sum, { x }) => sum + x, 0) / local.length, y: local.reduce((sum, { y }) => sum + y, 0) / local.length };

  // Les fissures : une ligne sombre qui zigzague et s'affine, son bord éclairé dessous.
  const crack = (from: Point, heading: number, long: number, wide: number, id: number): void => {
    let { x, y } = from;
    let way = heading;
    for (let gone = 0; gone < long; gone++) {
      if (gone % 6 === 0) way = heading + (hash(id * 31 + gone, seed) - 0.5) * 1.5;
      x += Math.cos(way);
      y += Math.sin(way) * 0.78;
      const thick = Math.max(1, Math.round(wide * (1 - gone / long)));
      const [px, py] = [Math.round(x), Math.round(y)];
      for (let k = 0; k < thick; k++) put(px, py + k, k === 0 && thick > 1 ? FISSURE : CREVICE);
      if (thick === 1) put(px, py, gone > long * 0.7 ? FISSURE : CREVICE);
      put(px, py + thick, FROST, gone > long * 0.8 ? 150 : 255);
      if (gone === Math.floor(long * 0.42) && wide > 1.6) for (const side of [-1, 1]) if (hash(id, side + seed) > 0.35) crack({ x, y }, way + side * (0.7 + hash(id, 5) * 0.4), long * 0.42, 1, id + 13 * side + 50);
    }
  };
  local.forEach((corner, i) => {
    if (hash(i + 3, seed + 1) < (local.length > 14 ? 0.55 : 0.2)) return;
    const heading = Math.atan2(corner.y - middle.y, corner.x - middle.x) + (hash(i, seed + 5) - 0.5) * 0.7;
    crack(corner, heading, (16 + hash(i, seed + 8) * 26) * reach, i % 2 ? 2 : 3, i);
  });

  for (let x = 0; x < width; x++) {
    let since = 0;
    const slab = 5 + Math.round(valueNoise(x / 4, seed) * 1.6);
    for (let y = 0; y < height; y++) {
      if (!isIn(x, y)) {
        since = 0;
        // Le bord blanchi, où la glace s'est effritée.
        const near = isIn(x, y + 1) || isIn(x, y - 1) || isIn(x + 1, y) || isIn(x - 1, y);
        const close = near || isIn(x, y + 2) || isIn(x, y - 3) || isIn(x + 2, y) || isIn(x - 2, y);
        if (near) put(x, y, FROST);
        else if (close) put(x, y, hash(x, y + seed) > 0.3 ? PALE : FROST);
        continue;
      }
      const depth = since++;
      const facet = hash(Math.floor((x + valueNoise(x / 3, 2) * 2) / 5), seed) > 0.5 ? 1 : 0;
      if (depth <= slab) put(x, y, EDGE[clamp(depth === 0 ? 0 : Math.round((depth / slab) * 4) + facet, 0, 4)]!);
      else if (depth <= slab + 2) put(x, y, EDGE[5]!);
      else {
        const wave = valueNoise(x / 13, y / 4 + seed) + valueNoise(x / 5, y / 2.4 + seed) * 0.5;
        put(x, y, WATER[wave > 0.86 ? 4 : clamp(Math.round(1.1 + wave * 1.3), 0, 3)]!);
      }
    }
  }
  // Des plaques détachées, qui flottent de guingois.
  const span = Math.min(width, height) - SPREAD * 2;
  for (let i = 0, laid = 0; i < 40 && laid < clamp(Math.round(span / 9), 2, 6); i++) {
    const size = 3.4 + hash(i, seed + 21) * Math.min(5, span / 7);
    const at = { x: SPREAD + hash(i, seed + 22) * (width - SPREAD * 2), y: SPREAD + hash(i, seed + 23) * (height - SPREAD * 2) };
    if (![[-size, 0], [size, 0], [0, -size - 6], [0, size]].every(([dx, dy]) => isIn(Math.round(at.x + dx!), Math.round(at.y + dy!)))) continue;
    laid++;
    const plate = maskOf(holeAt(at, size, size * 0.62, i + seed), width, height);
    for (let y = height - 3; y > 0; y--) for (let x = 0; x < width; x++) if (plate[y * width + x]) {
      if (!plate[(y + 1) * width + x]) [EDGE[3]!, EDGE[4]!].forEach((tone, k) => put(x, y + 1 + k, tone));
      put(x, y, !plate[(y - 1) * width + x] || !plate[y * width + x - 1] ? FROST : hash(x, y) > 0.8 ? EDGE[2]! : PALE);
    }
  }
  context.putImageData(data, 0, 0);
  return { image, x: left, y: top, points };
}

function maskOf(points: readonly Point[], width: number, height: number): Uint8Array {
  const mask = new Uint8Array(width * height);
  for (let y = 0; y < height; y++) {
    const cuts = points.flatMap((a, i) => {
      const b = points[(i + 1) % points.length]!;
      return a.y > y !== b.y > y ? [a.x + ((y - a.y) / (b.y - a.y)) * (b.x - a.x)] : [];
    }).sort((a, b) => a - b);
    for (let i = 0; i + 1 < cuts.length; i += 2) for (let x = Math.max(0, Math.round(cuts[i]!)); x < Math.min(width, cuts[i + 1]!); x++) mask[y * width + x] = 1;
  }
  return mask;
}
