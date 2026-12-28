import { plural } from '../core/text';
import type { Game } from '../game';
import { amount } from './coins';
import { confirmDialog } from './dialogs';
import { h } from './dom';

/** Propose le terrain suivant du ranch, depuis la carte. */
export async function offerExpansion(game: Game): Promise<void> {
  const { nextExpansion: expansion } = game;
  if (!expansion) return;
  const price = game.priceOf(expansion);
  const missing = price - game.centre.money;
  const canBuy = game.isOpen(expansion) && missing <= 0;
  const places = expansion.activeCreatures > 0 ? ` et ${plural(expansion.activeCreatures, 'place')} de plus pour vos Pokémon` : '';
  const confirmed = await confirmDialog({
    title: `${expansion.name} ?`,
    details: [
      h('p', {}, `Un nouveau terrain${places}. Vos Pokémon et vos décorations restent où elles sont.`),
      h('p', {}, price === 0 ? 'C’est offert.' : `Il coûte ${amount(price)} pièces${missing > 0 ? ` : il en manque ${amount(missing)}` : ''}.`),
    ],
    confirmLabel: canBuy ? 'Agrandir' : 'D’accord',
    cancelLabel: 'Plus tard',
  });
  if (confirmed && canBuy) game.expand();
}
