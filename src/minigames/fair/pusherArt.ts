import { clamp } from '../../core/math';
import type { Rect } from '../../core/types';
import type { Stage } from '../stage';

/** Largeur du fond, en part de celle du bord : tout se rapproche en venant vers nous. */
const FAR = 0.78;
/** De combien les parois s'écartent du bord, et l'épaisseur du bâti. */
const FLARE = 9;
const FRAME = 11;

const FELT = ['#0d2f28', '#123f33', '#195441', '#23704f', '#339163'];
const BRASS = ['#5f3a1c', '#a5692a', '#dda13a', '#f7c955', '#ffe48d', '#fff6cd'];
const NIGHT = ['#10122a', '#171a38', '#1f234a', '#5d6699', '#c2cdf0'];
const RED = ['#3c1018', '#5c1822', '#d9545c'];
const YES = ['......aa', '.....aa.', 'a...aa..', 'aa.aa...', '.aaa....', '..a.....'];
const NO = ['aa..aa', '.aaaa.', '..aa..', '..aa..', '.aaaa.', 'aa..aa'];

/** Le plateau vu en perspective : où tombe un point de la tablette, et l'échelle de ce qui y est posé. */
export function seen({ x, y, width, height }: Rect, px: number, py: number): { x: number; y: number; scale: number } {
  const t = clamp((py - y) / height, 0, 1);
  const scale = FAR + (1 - FAR) * t;
  const middle = x + width / 2;
  return { x: middle + (px - middle) * scale, y: y + (py < y || py > y + height ? py - y : height * t * (0.82 + 0.18 * t)), scale };
}

/** Demi-largeur de la tablette à cette hauteur de l'écran. */
export function halfAt({ y, width, height }: Rect, screenY: number): number {
  const share = clamp((screenY - y) / height, 0, 1);
  const t = (Math.sqrt(0.6724 + 0.72 * share) - 0.82) / 0.36;
  return (width / 2) * (FAR + (1 - FAR) * t);
}

/** Peint point par point, d'un trait par colonne de même couleur : à ne faire qu'une fois. */
function plot(stage: Stage, { x, y, width, height }: Rect, color: (x: number, y: number) => string | null): void {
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

/** Le bâti laqué vert et or : feutrine capitonnée, fond clouté, tablette sombre, casiers devant. */
export function paintCabinet(still: Stage, table: Rect, roof: number, foot: number, gutter: number): void {
  const middle = table.x + table.width / 2;
  const edge = table.y + table.height;
  const open = table.width / 2 + FLARE;
  const back = (table.width / 2) * FAR;
  const outer = open + FRAME;
  const pit = seen(table, 0, gutter).y;
  const slot = Math.floor((open * 2 - 28) / 4);
  const brass = (light: number): string => BRASS[clamp(Math.round(light), 0, 5)]!;

  plot(still, { x: Math.round(middle - outer), y: roof, width: Math.round(outer * 2), height: foot - roof }, (x, y) => {
    const dx = x + 0.5 - middle;
    const side = Math.abs(dx);
    const lit = dx < 0 ? 1 : 0;
    if (x === Math.round(middle - outer) || x === Math.round(middle + outer) - 1 || y === roof || y === foot - 1) return '#2a1520';
    // Le bâti : montants laqués, filets d'or, fronton et socle.
    if (side > open || y < roof + 12 || y > foot - 11) {
      const k = side > open ? side - open : y < roof + 12 ? roof + 12 - y : y - foot + 12;
      if (k < 1.6 || k > (side > open ? FRAME : 12) - 2.4) return brass(3 + lit);
      if (side > open && (y - roof) % 38 > 28) return brass(4.4 - ((y - roof) % 38 - 28) * 0.35 + (side - open < 5 ? 0.6 : 0));
      return FELT[(y - roof) % 2 && (x + y) % 4 === 0 ? 3 : 2]!;
    }
    // Les casiers, séparés par des cloisons d'or.
    if (y >= edge + 7) {
      if (y < edge + 10) return '#0a1c18';
      if (side > open - 14) return RED[side > open - 2 || y < edge + 13 ? 0 : 1]!;
      const along = dx + open - 14;
      const wall = Math.min(...[0, 1, 2, 3, 4].map((n) => Math.abs(along - n * slot)));
      if (wall < 3) return brass(wall < 1 ? 5 : along % slot < 3 ? 2 : 3.4);
      return FELT[y < edge + 15 ? 0 : (x + y) % 2 ? 1 : 2]!;
    }
    if (y >= edge) return y === edge + 6 ? BRASS[0]! : brass(5 - (y - edge) * 0.6);
    const half = halfAt(table, y);
    if (y >= table.y && side <= half) {
      // La tablette : des dalles bleu nuit, l'ombre des parois sur ses bords.
      const { scale } = { scale: half / (table.width / 2) };
      const isSeam = Math.abs(((dx / scale + 600) % 30) - 15) < 0.6 || (y - table.y) % 22 === 0;
      return NIGHT[isSeam ? 0 : half - side < 7 ? 1 : 2]!;
    }
    if (y < table.y && side <= back) {
      // Le fond clouté, sous l'ombre du fronton.
      if (y < roof + 20) return NIGHT[0]!;
      if (y > table.y - 3) return brass(2);
      const row = Math.floor((y - roof) / 11);
      const [u, v] = [(((dx + (row % 2) * 7 + 700) % 14) + 14) % 14, (y - roof) % 11];
      return u < 2 && v < 3 ? NIGHT[u < 1 && v < 1 ? 4 : 3]! : v === 3 && u < 2 ? NIGHT[0]! : NIGHT[side > back - 6 ? 1 : 2]!;
    }
    // Les parois : du capiton vu en fuite, ouvertes tout devant.
    const p = clamp((side - back) / (open - back), 0, 1);
    const top = roof + 26 - 14 * p;
    if (y < top) return NIGHT[0]!;
    if (y > pit && side > half) return RED[side > open - 2 ? 0 : 1]!;
    const low = table.y + (edge - table.y) * p;
    if (side - half < 2.4 && y >= table.y) return brass(3.4);
    if (side - back < 2) return brass(1.6);
    const q = (y - top) / (low - top);
    const [a, b] = [(p * 2 + q * 5) % 1, (p * 2 - q * 5 + 10) % 1];
    if ((a < 0.12 || a > 0.94) && (b < 0.12 || b > 0.94)) return brass(4);
    return FELT[a < 0.07 || b < 0.07 ? 0 : clamp(Math.round(2.2 + (a > 0.5 ? 0.6 : 0) + lit * 0.6 - (y < top + 8 ? 1.4 : 0)), 1, 4)]!;
  });
  // Devant, on gagne ; sur les côtés, c'est perdu.
  const mark = (rows: readonly string[], x: number, y: number, color: string): void => rows.forEach((row, dy) => [...row].forEach((one, i) => one === 'a' && still.fill(color, { x: Math.round(x) + i, y: y + dy, width: 1, height: 1 })));
  const middleRow = Math.round((edge + 15 + foot - 12) / 2) - 3;
  if (foot - edge > 34) for (let n = 0; n < 4; n++) mark(YES, middle - open + 14 + (n + 0.5) * slot - 4, middleRow, '#8fd6a0');
  for (const x of [middle - open + 4, middle + open - 10]) mark(NO, x, middleRow, RED[2]!);
}

/** Le poussoir d'or : son dessus file vers le fond, sa tranche avance et recule. */
export function drawPlate(stage: Stage, table: Rect, front: number): void {
  const middle = table.x + table.width / 2;
  const bottom = Math.round(front);
  const lip = bottom - 9;
  for (let y = Math.round(table.y); y < lip; y++) {
    const half = halfAt(table, y);
    const band = (lip - y) % 12;
    stage.fill(y === lip - 1 ? BRASS[5]! : band === 0 ? BRASS[1]! : band < 6 ? BRASS[3]! : BRASS[2]!, { x: Math.round(middle - half), y, width: Math.round(half * 2), height: 1 });
  }
  const half = halfAt(table, bottom);
  const [x, width] = [Math.round(middle - half), Math.round(half * 2)];
  stage.fill(BRASS[1]!, { x, y: lip, width, height: 9 });
  stage.fill(BRASS[2]!, { x, y: lip, width, height: 3 });
  for (let n = 0; n < 9; n++) stage.fill(BRASS[4]!, { x: Math.round(x + ((n + 0.5) * width) / 9) - 1, y: lip + 4, width: 3, height: 2 });
  stage.fill('rgb(6 8 24 / 55%)', { x, y: bottom, width, height: 4 });
  stage.fill('rgb(6 8 24 / 30%)', { x: Math.round(middle - halfAt(table, table.y)), y: table.y, width: Math.round(halfAt(table, table.y) * 2), height: 4 });
}
