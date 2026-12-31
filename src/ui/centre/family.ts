import type { FamilySheet, Household, Wealth } from '../../core/types';
import type { Game } from '../../game';
import { PORTRAITS } from '../../story/cast';
import { h } from '../dom';

const SHEETS: Record<Wealth, FamilySheet> = { modest: 'familyModest', average: 'familyAverage', wealthy: 'familyWealthy', patron: 'familyPatron' };
/** Une famille chez elle, côte à côte sur la planche. */
const WIDTH = 176;
/** Ce que l'on en montre : toute la scène, la famille seule, ou, dans une liste, les visages. */
const VIEWS = { scene: [0, 0, WIDTH, 88], pair: [36, 0, 104, 88], faces: [42, 8, 92, 52] } as const;
export type FamilyView = keyof typeof VIEWS;

/** Portrait d'une famille, toujours le même pour un même `look`. Chaque train de vie a sa planche, et ceux que l'on connaît gardent leur visage. */
export const familyPortrait = (game: Game, { look, wealth, who }: Household, view: FamilyView = 'scene'): HTMLCanvasElement => (who ? friendPortrait(game, who, view) : portrait(game, SHEETS[wealth], look, view));

/** Portrait de quelqu'un de l'histoire. */
export const friendPortrait = (game: Game, friend: keyof typeof PORTRAITS | number, view: FamilyView = 'scene'): HTMLCanvasElement => portrait(game, 'friends', typeof friend === 'number' ? friend : PORTRAITS[friend], view);

function portrait(game: Game, name: FamilySheet | 'friends', look: number, view: FamilyView): HTMLCanvasElement {
  const sheet = game.sprites.icon(name);
  const [left, top, width, height] = VIEWS[view];
  const canvas = h('canvas', { class: `family__portrait is-${view}`, width, height, attrs: { 'aria-hidden': 'true' } });
  const count = sheet ? Math.max(1, Math.floor(sheet.width / WIDTH)) : 1;
  if (sheet) canvas.getContext('2d')?.drawImage(sheet.bitmap, (Math.abs(Math.floor(look)) % count) * WIDTH + left, top, width, height, 0, 0, width, height);
  return canvas;
}
