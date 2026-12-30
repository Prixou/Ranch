import { cupOf } from '../centre/champions';
import { MEDALS, type DecorDef, type Habitat, type MinigameId } from '../core/types';
import type { Game } from '../game';
import { MEDAL_LABEL, MINIGAME_INFO } from '../minigames/minigame';
import { h } from './dom';
import { menuIcon } from './iconButton';
import { decorIcon, sheetPicture } from './images';

/** Les trois trophées d'un champion : ceux que l'on a gagnés, et l'ombre des autres. */
export function cupRow(game: Game, { id }: Habitat, wins: number): HTMLElement {
  const { decorations } = game.content.items;
  return h(
    'div',
    { class: 'cups', attrs: { role: 'img', 'aria-label': `${wins} trophée${wins > 1 ? 's' : ''} sur ${MEDALS.length}` } },
    ...MEDALS.map((medal, i) => {
      const def = decorations.get(cupOf(id, medal));
      return h('span', { class: `cup${i < wins ? ' is-won' : ''}` }, def && decorIcon(game, def, 48));
    }),
  );
}

/** Ce qu'il faut avoir réussi pour qu'il accepte : l'or, jeu par jeu. */
export function conditions(game: Game, games: readonly MinigameId[]): HTMLElement {
  const { medals } = game.centre;
  return h(
    'ul',
    { class: 'exploits exploits--medals' },
    ...games.map((id) => {
      const best = medals[id];
      return h('li', { class: best === 'gold' ? 'is-done' : '' }, h('span', {}, MINIGAME_INFO[id].title), h('span', { class: 'cups__medal' }, best && menuIcon(game, best, 28), best === 'gold' ? 'C’est fait' : best ? 'Il manque l’or' : 'À gagner'));
    }),
  );
}

/** Le trophée que l'on vient de gagner, en grand. */
export function cupCard(game: Game, def: DecorDef): HTMLElement {
  return h('div', { class: 'cup-won' }, h('span', { class: 'cup-won__light', attrs: { 'aria-hidden': 'true' } }), sheetPicture(game.sprites.item(def), 2));
}

/** « le trophée de bronze » : ce qu'il reste à lui prendre. */
export const metalOf = (rank: number): string => MEDAL_LABEL[MEDALS[rank]!].replace(/^Médaille /, '');
