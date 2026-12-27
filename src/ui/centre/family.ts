import type { FamilySheet, Wealth } from '../../core/types';
import type { Game } from '../../game';
import { h } from '../dom';

const SHEETS: Record<Wealth, FamilySheet> = { modest: 'familyModest', average: 'familyAverage', wealthy: 'familyWealthy', patron: 'familyPatron' };
/** Une famille en pied, côte à côte sur la planche ; dans une liste, on ne garde que les visages. */
const WIDTH = 64;
const FACES = { top: 8, height: 48 } as const;

/** Portrait d'une famille, toujours le même pour un même `look`. Chaque train de vie a sa planche. */
export function familyPortrait(game: Game, look: number, wealth: Wealth, isSmall = false): HTMLCanvasElement {
  const sheet = game.sprites.icon(SHEETS[wealth]);
  const { top, height } = isSmall ? FACES : { top: 0, height: sheet?.height ?? 92 };
  const canvas = h('canvas', { class: `family__portrait${isSmall ? ' is-small' : ''}`, width: WIDTH, height, attrs: { 'aria-hidden': 'true' } });
  const count = sheet ? Math.max(1, Math.floor(sheet.width / WIDTH)) : 1;
  if (sheet) canvas.getContext('2d')?.drawImage(sheet.bitmap, (Math.abs(Math.floor(look)) % count) * WIDTH, top, WIDTH, height, 0, 0, WIDTH, height);
  return canvas;
}
