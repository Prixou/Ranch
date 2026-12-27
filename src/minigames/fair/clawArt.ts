import { clamp } from '../../core/math';
import type { Point, Rect } from '../../core/types';
import type { Stage } from '../stage';
import { brass, plaque, plot, quilt, RED } from './cabinet';

/** Épaisseur des montants, et de combien le fond de la vitrine se resserre et remonte. */
export const FRAME = 12;
const [DEEP, RISE] = [20, 30];
const LACQUER = ['#5a1526', '#8f2236', '#c23a48', '#e25c5a', '#f58a78', '#ffc2ae'];
const VELVET = ['#231a4a', '#30256a', '#43358c', '#5c4bb0', '#7e6fd0'];
const TILES = ['#c98aa8', '#e6b3c4', '#fbe3e6', '#fff6f2'];
const INK = '#2a1520';

/** La machine laquée de rouge : une vraie boîte, son fond capitonné, ses parois, son sol carrelé, et son tableau de commande. */
export function paintClaw(still: Stage, glass: Rect, roof: number, foot: number, trap: number): void {
  const middle = glass.x + glass.width / 2;
  const [half, floor] = [glass.width / 2, glass.y + glass.height];
  const lacquer = (light: number): string => LACQUER[clamp(Math.round(light), 0, 5)]!;
  plot(still, { x: Math.round(glass.x - FRAME), y: roof, width: glass.width + FRAME * 2, height: foot - roof }, (x, y) => {
    const dx = x + 0.5 - middle;
    const side = Math.abs(dx);
    const edge = half + FRAME - side;
    // Coins arrondis du fronton.
    if (edge < 5 && y - roof < 5 && Math.hypot(5 - edge, 5 - (y - roof)) > 5) return null;
    if (edge < 1 || y === roof || y === foot - 1) return INK;
    if (side > half || y < glass.y || y >= floor) {
      const k = Math.min(edge, y - roof, foot - y);
      if (k < 2.6) return brass(dx < 0 ? 4.4 : 3);
      // Le liseré d'or de la vitre.
      const [ox, oy] = [side - half, Math.max(glass.y - y, y - floor + 1)];
      if (Math.max(ox, oy) < 3) return brass(oy > ox ? (y < glass.y ? 3 : 5) : dx < 0 ? 4 : 2.4);
      if (y >= floor) return lacquer(y < floor + 12 ? 4 - (y - floor) * 0.08 : 2.6 - (y - floor) * 0.02 - (dx / half) * 0.4);
      return lacquer(2.9 - (dx / half) * 0.9 + (side > half ? (ox < 6 ? 0.8 : 0) : (roof + 8 - y) * 0.12));
    }
    // L'intérieur : chaque paroi fuit vers le fond.
    const p = clamp((half - side) / DEEP, 0, 1);
    const [top, low] = [glass.y + 14 * p, floor - RISE * p];
    if (y < top) return y < glass.y + 3 ? '#0f0c26' : '#191338';
    if (y >= low) {
      const t = (floor - y) / RISE;
      const spread = 1 - (DEEP / half) * t;
      if (side > half * spread) return VELVET[0]!;
      const [u, v] = [Math.floor(dx / spread / 17 + 40), Math.floor((1 - (1 - t) ** 1.5) * 3.4)];
      const shade = y < low + 3 || side > half * spread - 4 ? -1 : 0;
      return TILES[clamp(((u + v) % 2 ? 2 : 1) + shade, 0, 3)]!;
    }
    if (p < 1) return p > 0.92 ? brass(1.4) : quilt(p * 1.1, (y - top) / 30, VELVET, dx < 0 ? -1.2 : -0.4);
    if (y > low - 3) return brass(2);
    return quilt(dx / 26, (y - glass.y) / 30, VELVET, (y < glass.y + 26 ? -1.1 : 0) - (side > half - DEEP - 5 ? 0.8 : 0));
  });
  // Le rail du chariot.
  still.fill('#0f0c26', { x: glass.x, y: glass.y + 5, width: glass.width, height: 8 });
  still.fill('#6d6c88', { x: glass.x, y: glass.y + 6, width: glass.width, height: 6 });
  still.fill('#cdd2da', { x: glass.x, y: glass.y + 7, width: glass.width, height: 2 });
  // La trappe, creusée dans le sol, puis son conduit jusqu'au tiroir.
  const hole = { x: glass.x + 7, y: floor - 21, width: trap - 13, height: 17 };
  still.fill(brass(3), { x: hole.x - 2, y: hole.y - 2, width: hole.width + 4, height: hole.height + 4 });
  still.fill('#140d24', hole);
  still.fill('#2a1f4a', { ...hole, height: 5 });
  const panel = floor + 6;
  const tall = foot - panel - 7;
  const drawer = { x: glass.x + 2, y: panel, width: trap - 6, height: tall };
  still.fill(INK, drawer);
  still.fill(brass(3), { x: drawer.x + 1, y: drawer.y + 1, width: drawer.width - 2, height: tall - 2 });
  still.fill('#140d24', { x: drawer.x + 4, y: drawer.y + 4, width: drawer.width - 8, height: tall - 8 });
  still.fill(RED[1]!, { x: drawer.x + 5, y: drawer.y + 5, width: drawer.width - 10, height: Math.round(tall * 0.45) });
  still.fill(RED[2]!, { x: drawer.x + 5, y: drawer.y + 5, width: drawer.width - 10, height: 2 });
  plaque(still, { x: Math.round(glass.x + trap + 4), y: panel, width: glass.width - trap - 6, height: tall }, ['#1c1440', '#2b2060', '#3a2e7c', '#8a7ddc']);
}

/** Le devant de la trappe : deux vitres épaisses à rebord d'or. `x` : son bord droit. */
export function paintTrap(stage: Stage, glass: Rect, trap: number, rim: number): void {
  const [left, right, top, bottom] = [glass.x + 3, glass.x + trap - 5, glass.y + glass.height - rim, glass.y + glass.height - 2];
  stage.fill('rgb(190 225 255 / 20%)', { x: left, y: top, width: right - left, height: bottom - top });
  stage.fill('rgb(255 255 255 / 26%)', { x: left + 6, y: top + 6, width: 4, height: bottom - top - 12 });
  stage.fill('rgb(255 255 255 / 16%)', { x: left + 13, y: top + 6, width: 2, height: bottom - top - 12 });
  // La paroi qui retient le tas, vue par la tranche.
  for (const [color, x, width] of [[INK, right - 1, 8], ['#8fc0dc', right, 6], ['#d7f0f8', right, 2]] as const) stage.fill(color, { x, y: top - 6, width, height: bottom - top + 6 });
  stage.fill(INK, { x: left - 1, y: top - 7, width: right - left + 9, height: 7 });
  stage.fill(brass(3), { x: left, y: top - 6, width: right - left + 7, height: 5 });
  stage.fill(brass(5), { x: left, y: top - 6, width: right - left + 7, height: 2 });
}

/** Manette à boule et gros bouton ; `lean` : de combien la manette penche. */
export function drawControls(stage: Stage, { x, y }: Point, lean: number, isPressed: boolean): void {
  stage.fill(INK, { x: x - 11, y: y + 1, width: 22, height: 7 });
  stage.fill(brass(2), { x: x - 10, y: y + 2, width: 20, height: 5 });
  stage.fill(brass(4), { x: x - 10, y: y + 2, width: 20, height: 2 });
  const tip = { x: x + lean * 6, y: y - 13 };
  for (let i = 0; i <= 8; i++) stage.speck(i % 2 ? '#cdd2da' : '#9d9fb4', x + (tip.x - x) * (i / 8), y + 2 + (tip.y - y) * (i / 8), 3);
  for (const [color, size, dx, dy] of [[INK, 12, 0, 0], ['#a02c3c', 10, 0, 0], ['#d9545c', 8, -1, -1], ['#ffd0c4', 3, -2, -2]] as const) {
    stage.fill(color, { x: Math.round(tip.x - size / 2 + dx), y: Math.round(tip.y - size / 2 + dy + 1), width: size, height: size - 2 });
    stage.fill(color, { x: Math.round(tip.x - size / 2 + dx + 1), y: Math.round(tip.y - size / 2 + dy), width: size - 2, height: size });
  }
  const sunk = isPressed ? 3 : 0;
  plaque(stage, { x: x + 24, y: y - 9 + sunk, width: 26, height: 17 - sunk }, ['#1a6b78', '#2c9c9c', '#58c6b8', '#d3f7e7']);
}
