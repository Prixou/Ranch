import type { Game } from '../game';
import { amount } from './coins';
import { confirmDialog } from './dialogs';
import { button, h } from './dom';

/** Le but du premier chapitre : la maison, que l'on achète une fois l'auberge assez connue. `onBought` : une fois l'achat fait. */
export function houseGoal(game: Game, onBought: () => void): HTMLElement {
  const { house } = game.content.ranch;
  const price = game.priceOf(house);
  const missing = Math.max(0, price - game.centre.money);
  const canBuy = game.isOpen(house) && missing === 0;
  const text = !game.isOpen(house) ? `Votre maison : au niveau ${house.reputation}, pour ${amount(price)} pièces.` : missing > 0 ? `Encore ${amount(missing)} pièces pour la maison.` : 'Vous avez de quoi acheter la maison !';
  return h('div', { class: 'centre__goal' }, h('span', { class: 'centre__next' }, text), canBuy && button('Acheter la maison', () => void offerHouse(game, onBought), 'button button--primary button--small'));
}

async function offerHouse(game: Game, onBought: () => void): Promise<void> {
  const price = game.priceOf(game.content.ranch.house);
  const confirmed = await confirmDialog({
    title: 'Acheter la maison ?',
    details: [
      h('p', {}, 'Vous aurez enfin un chez-vous, avec un PC pour garder tous les Pokémon que vous voulez.'),
      h('p', {}, 'L’auberge deviendra un vrai centre d’adoption, et les familles vous enverront des lettres et des photos : une boîte aux lettres vous attendra devant le portail.'),
      h('p', {}, price === 0 ? 'C’est offert.' : `Elle coûte ${amount(price)} pièces.`),
    ],
    confirmLabel: 'Acheter',
    cancelLabel: 'Plus tard',
  });
  if (confirmed && game.buyHouse()) onBought();
}
