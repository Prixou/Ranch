import { clamp } from '../../core/math';
import type { Rect } from '../../core/types';
import type { Stage } from '../stage';
import { BRASS, brass, FELT, NIGHT, plaque, plot, quilt, RED } from './cabinet';

/** Largeur du fond, en part de celle du bord : tout se rapproche en venant vers nous. */
export const FAR = 0.74;
/** De combien les parois s'écartent du bord, et l'épaisseur du bâti. */
const FLARE = 9;
export const FRAME = 10;
/** Hauteurs du fronton, des casiers et du pupitre. */
export const [CROWN, POCKET, DESK] = [27, 38, 40];
/** Cloisons d'or entre les casiers, en part de la demi-largeur ; elles avancent sur la tablette. */
export const FINS = [-0.34, 0.34] as const;
export const FIN = 22;
/** Au bout des parois, une barre inclinée ramène ce qui longe le bord. */
export const BAR = { long: 26, wide: 13 };
const YES = ['......aa', '.....aa.', 'a...aa..', 'aa.aa...', '.aaa....', '..a.....'];
const NO = ['aa..aa', '.aaaa.', '..aa..', '..aa..', '.aaaa.', 'aa..aa'];
const INK = '#2a1520';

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

/** Le bâti laqué vert et or : fronton, feutrine capitonnée, fond clouté, tablette sombre, casiers, pupitre. */
export function paintCabinet(still: Stage, table: Rect, roof: number, gutter: number): void {
  const middle = table.x + table.width / 2;
  const edge = table.y + table.height;
  const open = table.width / 2 + FLARE;
  const back = (table.width / 2) * FAR;
  const outer = open + FRAME;
  const pit = seen(table, 0, gutter).y;
  const [glass, sill] = [roof + CROWN, edge + POCKET];
  const foot = sill + DESK;

  plot(still, { x: Math.round(middle - outer), y: roof, width: Math.round(outer * 2), height: foot - roof }, (x, y) => {
    const dx = x + 0.5 - middle;
    const side = Math.abs(dx);
    const lit = dx < 0 ? 1 : 0;
    const rim = outer - side;
    if (rim < 4 && y - roof < 4 && Math.hypot(4 - rim, 4 - (y - roof)) > 4) return null;
    if (rim < 1 || y === roof || y === foot - 1) return INK;
    // Le bâti : montants laqués cerclés d'or, fronton et pupitre de feutrine piquée.
    if (side > open || y < glass || y >= sill) {
      const k = Math.min(rim, y - roof, foot - y);
      if (k < 2.6) return brass(3 + lit);
      const inner = Math.max(side - open, glass - y, y - sill + 1);
      if (inner < 3) return brass(inner < 2 ? 4 : 1.6);
      // Des bagues d'or autour des montants.
      const ring = (y - roof) % 44;
      if (side > open - 1 && y > glass && y < sill && ring > 32) return brass(4.6 - (ring - 33) * 0.4);
      return FELT[(y - roof) % 2 && (x + y) % 4 === 0 ? 4 : y < glass ? 2 : side > open ? 1 + lit : 3]!;
    }
    // Les casiers : on y tombe de haut, le fond s'assombrit sous la tablette.
    if (y >= edge + 7) {
      if (y < edge + 11) return '#07130f';
      const isLost = side > open - 14;
      const deep = y < edge + 17 ? 0 : 1;
      if (isLost) return RED[side > open - 2 ? 0 : deep]!;
      return y > sill - 5 ? FELT[4]! : FELT[(x + y) % 2 ? deep : deep + 1]!;
    }
    if (y >= edge) return y === edge + 6 ? BRASS[0]! : y < edge + 2 ? '#8ff0b0' : brass(4.6 - (y - edge) * 0.6);
    const half = halfAt(table, y);
    if (y >= table.y && side <= half) {
      // La tablette : des dalles bleu nuit, l'ombre des parois sur ses bords.
      const scale = half / (table.width / 2);
      const isSeam = Math.abs(((dx / scale + 600) % 30) - 15) < 0.6 || (y - table.y) % 22 === 0;
      return NIGHT[isSeam ? 0 : half - side < 7 ? 1 : 2]!;
    }
    if (y < table.y && side <= back) {
      // Le fond clouté, sous l'ombre du fronton ; un listel d'or au pied.
      if (y < glass + 7) return NIGHT[0]!;
      if (y > table.y - 9) return y > table.y - 3 ? brass(1.4) : y < table.y - 7 ? brass(4.6) : (Math.floor(dx / 6) + 100) % 2 ? brass(3) : brass(2.2);
      const row = Math.floor((y - roof) / 11);
      const [u, v] = [(((dx + (row % 2) * 7 + 700) % 14) + 14) % 14, (y - roof) % 11];
      return u < 2 && v < 3 ? NIGHT[u < 1 && v < 1 ? 4 : 3]! : v === 3 && u < 2 ? NIGHT[0]! : NIGHT[side > back - 6 ? 1 : 2]!;
    }
    // Les parois : du capiton vu en fuite, ouvertes tout devant.
    const p = clamp((side - back) / (open - back), 0, 1);
    const top = glass + 13 - 13 * p;
    if (y < top) return NIGHT[0]!;
    if (y > pit && side > half) return RED[side > open - 2 || y < pit + 5 ? 0 : 1]!;
    const low = table.y + (edge - table.y) * p;
    if (side - half < 2.6 && y >= table.y) return brass(4);
    if (y > pit - 3) return brass(2);
    if (side - back < 4) return brass(side - back < 1.4 ? 1 : 3.4 + lit * 0.6);
    return quilt(p * 1.9, ((y - top) / (low - top)) * 4.4, FELT, lit * 1.2 - (y < top + 8 ? 1.4 : 0));
  });
  // Devant, on gagne ; sur les côtés, c'est perdu.
  const mark = (rows: readonly string[], x: number, y: number, color: string): void => rows.forEach((row, dy) => [...row].forEach((one, i) => one === 'a' && still.fill(color, { x: Math.round(x) + i, y: y + dy, width: 1, height: 1 })));
  const low = Math.round((edge + 11 + sill) / 2) - 1;
  const half = open - 14;
  for (const x of [-0.67, 0, 0.67]) mark(YES, middle + x * half - 4, low, '#8fe0a4');
  for (const x of [middle - open + 4, middle + open - 10]) mark(NO, x, low, RED[2]!);
  // Des vitrines d'or accrochées au fond, où brillent les lots.
  const count = Math.max(3, Math.min(5, Math.floor((back * 2 - 8) / 38)));
  for (let i = 0; i < count; i++) {
    const [x, y] = [Math.round(middle + (i - (count - 1) / 2) * 38), table.y - 15];
    still.fill(INK, { x: x - 17, y: y - 27, width: 34, height: 32 });
    still.fill('#2c3570', { x: x - 16, y: y - 26, width: 32, height: 26 });
    still.fill('#46529a', { x: x - 16, y: y - 26, width: 32, height: 5 });
    still.fill(brass(3), { x: x - 17, y: y - 1, width: 34, height: 5 });
    still.fill(brass(5), { x: x - 17, y: y - 1, width: 34, height: 2 });
  }
}

/** Place des vitrines du fond, par le milieu de leur socle. */
export function showcases(table: Rect): { x: number; y: number }[] {
  const back = (table.width / 2) * FAR;
  const count = Math.max(3, Math.min(5, Math.floor((back * 2 - 8) / 38)));
  return Array.from({ length: count }, (_, i) => ({ x: Math.round(table.x + table.width / 2 + (i - (count - 1) / 2) * 38), y: table.y - 15 }));
}

/** Leur vitre et ses montants, devant les lots. */
export function paintPanes(still: Stage, table: Rect): void {
  for (const { x, y } of showcases(table)) {
    for (const dx of [-17, 14]) {
      still.fill(brass(2), { x: x + dx, y: y - 27, width: 3, height: 27 });
      still.fill(brass(4), { x: x + dx, y: y - 27, width: 1, height: 27 });
    }
    still.fill('rgb(255 255 255 / 20%)', { x: x - 11, y: y - 25, width: 3, height: 22 });
  }
}

/** Ce qui se dresse devant les pièces : les cloisons d'or, de la tablette au fond des casiers, et les barres des parois. */
export function paintFins(stage: Stage, table: Rect, gutter: number): void {
  const edge = table.y + table.height;
  const middle = table.x + table.width / 2;
  const half = table.width / 2 + FLARE - 14;
  for (const share of [-1, ...FINS, 1]) {
    const x = middle + share * half;
    const isOuter = Math.abs(share) === 1;
    const [top, tall] = [edge - (isOuter ? 2 : FIN), POCKET + (isOuter ? 0 : FIN) - 1];
    const far = isOuter ? 0 : (middle - x) * 0.05;
    for (let row = 0; row < tall; row++) {
      const lean = far * Math.max(0, 1 - row / FIN);
      const left = Math.round(x + lean) - 4;
      if (row < 5) {
        stage.fill(INK, { x: left, y: top + row, width: 9, height: 1 });
        stage.fill(brass(5 - (row > 3 ? 1.4 : 0)), { x: left + 1, y: top + row, width: 7, height: 1 });
        continue;
      }
      stage.fill(INK, { x: left, y: top + row, width: 9, height: 1 });
      stage.fill(brass(3.4 - row * 0.02), { x: left + 1, y: top + row, width: 4, height: 1 });
      stage.fill(brass(1.6), { x: left + 5, y: top + row, width: 3, height: 1 });
    }
  }
  for (const isInk of [true, false]) for (const side of [-1, 1])
    for (let i = 0; i <= BAR.long; i++) {
      const at = seen(table, side < 0 ? table.x + (i / BAR.long) * BAR.wide : table.x + table.width - (i / BAR.long) * BAR.wide, gutter - BAR.long + i);
      const x = Math.round(at.x) - (side < 0 ? 5 : 3);
      const y = Math.round(at.y);
      if (isInk) {
        stage.fill(INK, { x: x - 1, y: y - 7, width: 10, height: 9 });
        continue;
      }
      stage.fill(brass(1.8), { x, y: y - 3, width: 8, height: 4 });
      stage.fill(brass(4.6), { x, y: y - 6, width: 8, height: 3 });
    }
}

/** Le poussoir d'or : son dessus file vers le fond, sa tranche avance et recule. */
export function drawPlate(stage: Stage, table: Rect, front: number): void {
  const middle = table.x + table.width / 2;
  const bottom = Math.round(front);
  const lip = bottom - 11;
  for (let y = Math.round(table.y); y < lip; y++) {
    const half = halfAt(table, y);
    const band = (lip - y) % 12;
    stage.fill(y === lip - 1 ? BRASS[5]! : band === 0 ? BRASS[1]! : band < 6 ? BRASS[3]! : BRASS[2]!, { x: Math.round(middle - half), y, width: Math.round(half * 2), height: 1 });
  }
  const half = halfAt(table, bottom);
  const [x, width] = [Math.round(middle - half), Math.round(half * 2)];
  stage.fill(BRASS[1]!, { x, y: lip, width, height: 11 });
  stage.fill(BRASS[2]!, { x, y: lip, width, height: 7 });
  stage.fill(BRASS[3]!, { x, y: lip, width, height: 2 });
  for (let n = 0; n < 9; n++) {
    const at = Math.round(x + ((n + 0.5) * width) / 9) - 2;
    stage.fill(BRASS[0]!, { x: at, y: lip + 4, width: 4, height: 4 });
    stage.fill(BRASS[4]!, { x: at, y: lip + 4, width: 3, height: 3 });
  }
  stage.fill('rgb(6 8 24 / 55%)', { x, y: bottom, width, height: 4 });
  stage.fill('rgb(6 8 24 / 30%)', { x: Math.round(middle - halfAt(table, table.y)), y: table.y, width: Math.round(halfAt(table, table.y) * 2), height: 4 });
}

/** Le fronton et son compteur ; le pupitre et son gros bouton. */
export function drawPanels(stage: Stage, table: Rect, roof: number, purse: number, capsules: number, isPressed: boolean): void {
  const middle = Math.round(table.x + table.width / 2);
  const left = Math.round(table.x - FLARE + 1);
  const right = Math.round(table.x + table.width + FLARE - 1);
  stage.fill(brass(2), { x: left, y: roof + 5, width: 46, height: 18 });
  stage.fill('#0a1c18', { x: left + 1, y: roof + 6, width: 44, height: 16 });
  stage.text(`${purse}`, left + 24, roof + 14, { size: 16, color: purse > 10 ? '#ffe48d' : '#ff9a8c' });
  stage.text('POUSSE-PIÈCES', (left + 46 + right) / 2 + 1, roof + 14, { size: right - left > 220 ? 22 : 18, color: '#f7c955' });
  const top = table.y + table.height + POCKET + 5;
  const sunk = isPressed ? 3 : 0;
  plaque(stage, { x: middle - 45, y: top + sunk, width: 90, height: 29 - sunk }, ['#b97a10', '#f2b81c', '#ffd24a', '#fff6cd'], '#fff6cd');
  stage.text('LANCER', middle, top + 12 + sunk, { size: 18, color: '#fffdf5' });
  plaque(stage, { x: right - 42, y: top + 3, width: 40, height: 23 }, ['#7a1f30', '#c23a48', '#e25c5a', '#ffc2ae']);
  stage.text(`★ ${capsules}`, right - 22, top + 12, { size: 15 });
  plaque(stage, { x: left + 2, y: top + 3, width: 40, height: 23 }, ['#141636', '#262b5c', '#363d7c', '#8496d8']);
}
