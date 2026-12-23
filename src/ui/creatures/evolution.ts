import type { CreatureRecord, SpeciesDef } from '../../core/types';
import type { Game } from '../../game';
import { h } from '../dom';
import { speciesPortrait } from '../images';

const PORTRAIT_SIZE = 72;

/** Demande vers quelle forme évoluer ; `null` si le joueur préfère attendre. Une forme jamais vue reste une silhouette. */
export function chooseEvolution(game: Game, record: CreatureRecord, options: readonly SpeciesDef[]): Promise<string | null> {
  return new Promise((resolve) => {
    const cards = options.map((species) => {
      const isKnown = game.settings.sandbox || game.pokedex.hasSeen(species.id);
      return h(
        'button',
        { class: `evolution${isKnown ? '' : ' is-unknown'}`, value: species.id },
        speciesPortrait(game, species, record.variant && isKnown, PORTRAIT_SIZE),
        h('strong', {}, isKnown ? species.name : '???'),
        h('span', {}, species.types.length > 0 ? species.types.join(' / ') : species.category),
      );
    });
    const dialog = h(
      'dialog',
      { class: 'dialog', attrs: { 'aria-labelledby': 'evolution-title' } },
      h('h2', { id: 'evolution-title' }, `Faire évoluer ${record.nickname} ?`),
      h(
        'form',
        { method: 'dialog' },
        h('p', { class: 'dialog__details' }, options.length > 1 ? 'Choisissez sa prochaine forme : ce choix est définitif.' : 'Sa forme changera pour de bon. Son amitié et son surnom, eux, restent.'),
        h('div', { class: 'evolutions' }, ...cards),
        h('div', { class: 'dialog__actions' }, h('button', { class: 'button', value: '' }, 'Plus tard')),
      ),
    );
    dialog.addEventListener('close', () => {
      resolve(dialog.returnValue || null);
      dialog.remove();
    });
    document.body.append(dialog);
    dialog.showModal();
  });
}
