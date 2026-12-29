import type { FamilySheet, Household, Wealth } from '../../core/types';
import type { Game } from '../../game';
import { PORTRAITS } from '../../story/cast';
import { h } from '../dom';

const SHEETS: Record<Wealth, FamilySheet> = { modest: 'familyModest', average: 'familyAverage', wealthy: 'familyWealthy', patron: 'familyPatron' };
/** Une famille en pied, côte à côte sur la planche ; dans une liste, on ne garde que les visages. */
const WIDTH = 64;
const FACES = { top: 8, height: 48 } as const;

/** Portrait d'une famille, toujours le même pour un même `look`. Chaque train de vie a sa planche, et ceux que l'on connaît gardent leur visage. */
export const familyPortrait = (game: Game, { look, wealth, who }: Household, isSmall = false): HTMLCanvasElement => (who ? friendPortrait(game, who, isSmall) : portrait(game, SHEETS[wealth], look, isSmall));

/** Portrait de quelqu'un de l'histoire. */
export const friendPortrait = (game: Game, friend: keyof typeof PORTRAITS, isSmall = false): HTMLCanvasElement => portrait(game, 'friends', PORTRAITS[friend], isSmall);

function portrait(game: Game, name: FamilySheet | 'friends', look: number, isSmall: boolean): HTMLCanvasElement {
  const sheet = game.sprites.icon(name);
  const { top, height } = isSmall ? FACES : { top: 0, height: sheet?.height ?? 92 };
  const canvas = h('canvas', { class: `family__portrait${isSmall ? ' is-small' : ''}`, width: WIDTH, height, attrs: { 'aria-hidden': 'true' } });
  const count = sheet ? Math.max(1, Math.floor(sheet.width / WIDTH)) : 1;
  if (sheet) canvas.getContext('2d')?.drawImage(sheet.bitmap, (Math.abs(Math.floor(look)) % count) * WIDTH, top, WIDTH, height, 0, 0, WIDTH, height);
  return canvas;
}
