import type { Game } from '../game';
import { amount } from './coins';
import { confirmDialog } from './dialogs';
import { h } from './dom';

/** La maison, que l'on achète sur la carte une fois l'auberge assez connue. `onBought` : une fois l'achat fait. */
export async function offerHouse(game: Game, onBought: () => void): Promise<void> {
  const price = game.priceOf(game.content.ranch.house);
  const missing = price - game.centre.money;
  const confirmed = await confirmDialog({
    title: 'Acheter la maison ?',
    details: [
      h('p', {}, 'Vous aurez enfin un chez-vous. Et son ordinateur trouve une place chez les voisins à tous les animaux que vous voulez garder.'),
      h('p', {}, 'L’auberge deviendra un vrai centre d’adoption, et les familles vous enverront des lettres et des photos : une boîte aux lettres vous attendra devant le portail.'),
      h('p', {}, price === 0 ? 'C’est offert.' : `Elle coûte ${amount(price)} pièces${missing > 0 ? ` : il en manque ${amount(missing)}` : ''}.`),
    ],
    confirmLabel: missing > 0 ? 'D’accord' : 'Acheter',
    cancelLabel: 'Plus tard',
  });
  if (confirmed && missing <= 0 && game.buyHouse()) onBought();
}
