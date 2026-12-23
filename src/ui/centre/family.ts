import type { FamilySheet, Wealth } from '../../core/types';
import type { Game } from '../../game';
import { h } from '../dom';

const SHEETS: Record<Wealth, FamilySheet> = { modest: 'familyModest', average: 'familyAverage', wealthy: 'familyWealthy', patron: 'familyPatron' };

/** Portrait d'une famille, toujours le même pour un même `look`. Chaque train de vie a sa planche de visages carrés, posés côte à côte. */
export function familyPortrait(game: Game, look: number, wealth: Wealth, size: number): HTMLCanvasElement {
  const sheet = game.sprites.icon(SHEETS[wealth]);
  const side = sheet?.height ?? 1;
  const canvas = h('canvas', { class: 'family__portrait', width: side, height: side, attrs: { 'aria-hidden': 'true' } });
  canvas.style.width = canvas.style.height = `${size}px`;
  const count = sheet ? Math.max(1, Math.floor(sheet.width / side)) : 1;
  if (sheet) canvas.getContext('2d')?.drawImage(sheet.bitmap, (Math.abs(Math.floor(look)) % count) * side, 0, side, side, 0, 0, side, side);
  return canvas;
}
