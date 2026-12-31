import type { Game } from '../game';
import { amount } from './coins';
import { confirmDialog } from './dialogs';
import { button, h } from './dom';
import { sheetIcon } from './images';

const ICON_SIZE = 56;

const picture = (game: Game): HTMLElement | false => {
  const def = game.content.items.decorations.get('play_prism');
  return def ? sheetIcon(game.sprites.item(def), ICON_SIZE) : false;
};

/** Le dernier grand achat : un second prisme, proposé avec les niveaux. `null` tant qu'il n'est pas en vente, ou une fois acheté. */
export function prismGoal(game: Game, onBought: () => void): HTMLElement | null {
  const { prism } = game.content.ranch;
  if (game.centre.hasPrism || !game.isOpen(prism)) return null;
  const price = game.priceOf(prism);
  const missing = Math.max(0, price - game.centre.money);
  const text = missing > 0 ? `Encore ${amount(missing)} pièces pour un second prisme.` : 'Vous avez de quoi acheter un second prisme !';
  return h('div', { class: 'centre__goal' }, picture(game), h('span', { class: 'centre__next' }, text), missing === 0 && button('Acheter le prisme', () => void offerPrism(game, onBought), 'button button--primary button--small'));
}

async function offerPrism(game: Game, onBought: () => void): Promise<void> {
  const price = game.priceOf(game.content.ranch.prism);
  const confirmed = await confirmDialog({
    title: 'Acheter le prisme ?',
    details: [
      h('p', {}, picture(game)),
      h('p', {}, 'Avec lui, les animaux chromatiques sont encore deux fois plus fréquents, partout et pour toujours.'),
      h('p', {}, price === 0 ? 'C’est offert.' : `Il coûte ${amount(price)} pièces.`),
    ],
    confirmLabel: 'Acheter',
    cancelLabel: 'Plus tard',
  });
  if (confirmed && game.buyPrism()) onBought();
}
