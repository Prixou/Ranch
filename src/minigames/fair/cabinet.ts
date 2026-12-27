import { clamp } from '../../core/math';
import type { Rect } from '../../core/types';
import type { Stage } from '../stage';

export const BRASS = ['#5f3a1c', '#a5692a', '#dda13a', '#f7c955', '#ffe48d', '#fff6cd'];
export const FELT = ['#0d2f28', '#123f33', '#195441', '#23704f', '#339163'];
export const NIGHT = ['#10122a', '#171a38', '#1f234a', '#5d6699', '#c2cdf0'];
export const RED = ['#3c1018', '#5c1822', '#d9545c', '#f08a78'];
const INK = '#2a1520';

export const brass = (light: number): string => BRASS[clamp(Math.round(light), 0, 5)]!;

/** Peint point par point, d'un trait par colonne de même couleur : à ne faire qu'une fois. */
export function plot(stage: Stage, { x, y, width, height }: Rect, color: (x: number, y: number) => string | null): void {
  for (let column = 0; column < width; column++) {
    let [from, last] = [0, null as string | null];
    for (let row = 0; row <= height; row++) {
      const now = row < height ? color(x + column, y + row) : null;
      if (now === last) continue;
      if (last) stage.fill(last, { x: x + column, y: y + from, width: 1, height: row - from });
      [from, last] = [row, now];
    }
  }
}

/** Capiton losangé, un clou d'or à chaque croisement : `u` et `v` comptent en losanges. */
export function quilt(u: number, v: number, colors: readonly string[], light = 0): string {
  const [a, b] = [(((u + v) % 1) + 1) % 1, (((u - v) % 1) + 1) % 1];
  if ((a < 0.13 || a > 0.93) && (b < 0.13 || b > 0.93)) return brass(4);
  if (a < 0.08 || b < 0.08) return colors[0]!;
  return colors[clamp(Math.round(1.7 + (1 - a) * 0.9 + (1 - b) * 0.7 + light), 1, colors.length - 1)]!;
}

/** Plaque bombée à coins ronds : un dessus éclairé, une tranche plus sombre en bas. */
export function plaque(stage: Stage, { x, y, width, height }: Rect, colors: readonly [string, string, string, string], rim = '#dda13a'): void {
  const [dark, body, light, shine] = colors;
  const round = (inset: number, color: string, from = 0, tall = height): void => {
    for (let row = Math.max(inset, from); row < Math.min(height - inset, from + tall); row++) {
      const k = Math.min(row - inset, height - inset - 1 - row);
      const cut = inset + Math.max(0, 3 - k);
      stage.fill(color, { x: x + cut, y: y + row, width: width - cut * 2, height: 1 });
    }
  };
  round(0, INK);
  round(1, rim);
  round(2, INK);
  round(3, dark);
  round(3, body, 0, height - 6);
  round(3, light, 0, Math.round(height * 0.42));
  stage.fill(shine, { x: x + 7, y: y + 4, width: width - 14, height: 1 });
}
