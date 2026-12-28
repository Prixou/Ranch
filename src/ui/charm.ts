import type { Game } from '../game';
import { amount } from './coins';
import { confirmDialog } from './dialogs';
import { button, h } from './dom';
import { sheetIcon } from './images';

const ICON_SIZE = 56;

const picture = (game: Game): HTMLElement | false => {
  const def = game.content.items.decorations.get('play_charm');
  return def ? sheetIcon(game.sprites.item(def), ICON_SIZE) : false;
};

/** Le dernier grand achat : un Charme Chroma, proposé avec les niveaux. `null` tant qu'il n'est pas en vente, ou une fois acheté. */
export function charmGoal(game: Game, onBought: () => void): HTMLElement | null {
  const { charm } = game.content.ranch;
  if (game.centre.hasCharm || !game.isOpen(charm)) return null;
  const price = game.priceOf(charm);
  const missing = Math.max(0, price - game.centre.money);
  const text = missing > 0 ? `Encore ${amount(missing)} pièces pour un second Charme Chroma.` : 'Vous avez de quoi acheter un second Charme Chroma !';
  return h('div', { class: 'centre__goal' }, picture(game), h('span', { class: 'centre__next' }, text), missing === 0 && button('Acheter le charme', () => void offerCharm(game, onBought), 'button button--primary button--small'));
}

async function offerCharm(game: Game, onBought: () => void): Promise<void> {
  const price = game.priceOf(game.content.ranch.charm);
  const confirmed = await confirmDialog({
    title: 'Acheter le Charme Chroma ?',
    details: [
      h('p', {}, picture(game)),
      h('p', {}, 'Avec lui, les shiny sont encore deux fois plus fréquents, partout et pour toujours.'),
      h('p', {}, price === 0 ? 'C’est offert.' : `Il coûte ${amount(price)} pièces.`),
    ],
    confirmLabel: 'Acheter',
    cancelLabel: 'Plus tard',
  });
  if (confirmed && game.buyCharm()) onBought();
}
