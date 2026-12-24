import { plural } from '../core/text';
import type { Game } from '../game';
import { amount, coins } from './coins';
import { confirmDialog } from './dialogs';
import { h } from './dom';

/** Bouton « Agrandir », avec le prix ou le niveau demandé ; `null` quand le ranch a atteint sa taille finale. */
export function expansionButton(game: Game): HTMLElement | null {
  const { nextExpansion: expansion } = game;
  if (!expansion) return null;
  const price = game.priceOf(expansion);
  return h(
    'button',
    { type: 'button', class: 'choice choice--expand', title: `Agrandir le ranch : ${expansion.name}`, on: { click: () => void offerExpansion(game) } },
    'Agrandir',
    game.isOpen(expansion) ? price > 0 && coins(game, price) : h('span', { class: 'choice__price' }, `Niveau ${expansion.reputation}`),
  );
}

async function offerExpansion(game: Game): Promise<void> {
  const { nextExpansion: expansion } = game;
  if (!expansion) return;
  const price = game.priceOf(expansion);
  const missing = price - game.centre.money;
  const isOpen = game.isOpen(expansion);
  const canBuy = isOpen && missing <= 0;
  const places = expansion.activeCreatures > 0 ? ` et ${plural(expansion.activeCreatures, 'place')} de plus pour vos Pokémon` : '';
  const confirmed = await confirmDialog({
    title: `${expansion.name} ?`,
    details: [
      h('p', {}, `Un nouveau terrain${places}. Vos Pokémon et vos décorations restent où elles sont.`),
      h('p', {}, !isOpen ? `Il faut d’abord une réputation de niveau ${expansion.reputation} : faites adopter vos Pokémon pour que l’on parle du centre.` : price === 0 ? 'C’est offert.' : `Il coûte ${amount(price)} pièces${missing > 0 ? ` : il en manque ${amount(missing)}` : ''}.`),
    ],
    confirmLabel: canBuy ? 'Agrandir' : 'D’accord',
    cancelLabel: 'Plus tard',
  });
  if (confirmed && canBuy) game.expand();
}
