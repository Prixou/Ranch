import type { Game } from '../game';
import { amount, coins } from './coins';
import { confirmDialog } from './dialogs';
import { button, h } from './dom';

/** Le but du premier chapitre : les économies de l'auberge, et la maison qu'elles paieront. `onBought` : la place est à la maison, qui vient d'apparaître. */
export function houseGoal(game: Game, onBought: () => void): HTMLElement[] {
  const price = game.priceOf(game.content.ranch.house);
  const { money } = game.centre;
  const missing = Math.max(0, price - money);
  const fill = h('span', { class: 'gauge__fill' });
  fill.style.width = `${missing === 0 ? 100 : (money / price) * 100}%`;
  return [
    h('div', { class: 'centre__head' }, h('strong', {}, 'L’auberge'), coins(game, money)),
    h('p', { class: 'centre__next' }, 'Vous logez ici, avec les Pokémon de passage, en attendant d’avoir votre maison.'),
    h('span', { class: 'gauge__bar', attrs: { role: 'img', 'aria-label': `${amount(money)} pièces sur ${amount(price)}` } }, fill),
    h('div', { class: 'centre__goal' }, h('span', { class: 'centre__next' }, missing > 0 ? `Encore ${amount(missing)} pièces pour la maison.` : 'Vous avez de quoi acheter la maison !'), missing === 0 && button('Acheter la maison', () => void offerHouse(game, onBought), 'button button--primary button--small')),
  ];
}

async function offerHouse(game: Game, onBought: () => void): Promise<void> {
  const price = game.priceOf(game.content.ranch.house);
  const confirmed = await confirmDialog({
    title: 'Acheter la maison ?',
    details: [
      h('p', {}, 'Vous aurez enfin un chez-vous, avec un PC pour garder tous les Pokémon que vous voulez.'),
      h('p', {}, 'L’auberge deviendra un vrai centre d’adoption : votre réputation grandira, et les familles enverront des lettres et des photos.'),
      h('p', {}, price === 0 ? 'C’est offert.' : `Elle coûte ${amount(price)} pièces.`),
    ],
    confirmLabel: 'Acheter',
    cancelLabel: 'Plus tard',
  });
  if (confirmed && game.buyHouse()) onBought();
}
