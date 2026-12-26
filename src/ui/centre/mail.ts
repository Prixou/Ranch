import { plural } from '../../core/text';
import type { LetterRecord } from '../../core/types';
import type { Game } from '../../game';
import { amount } from '../coins';
import { button, h, longDate } from '../dom';
import { menuIcon } from '../iconButton';
import { decorIcon, imageIcon } from '../images';
import { familyPortrait } from './family';
import { Postcards } from './postcard';

/** Lettres déjà lues que l'on peut relire. */
const KEPT = 20;

/** Le courrier, ouvert en touchant la boîte aux lettres : les enveloppes fermées, puis celles que l'on a déjà lues. */
export function openMailbox(game: Game): void {
  if (document.querySelector('dialog[open]')) return;
  const { centre } = game;
  const postcards = new Postcards(game);
  const body = h('div', { class: 'mail__body' });
  const dialog = h('dialog', { class: 'dialog mail', attrs: { 'aria-label': 'Boîte aux lettres' } }, body);
  const senderOf = ({ uid }: LetterRecord) => centre.album.find((entry) => entry.uid === uid);
  const familyOf = (letter: LetterRecord): string => senderOf(letter)?.family ?? 'inconnue';
  const portrait = (letter: LetterRecord, size: number): HTMLElement | undefined => {
    const sender = senderOf(letter);
    return sender && familyPortrait(game, sender.look, sender.wealth, size);
  };
  const show = (...content: (Node | false | undefined)[]): void => {
    body.replaceChildren(...content.filter((node): node is Node => node instanceof Node));
    body.scrollTop = 0;
  };
  const close = (): HTMLElement => button('Fermer', () => dialog.close());

  const pile = (): void => {
    postcards.clear();
    const closed = centre.letters.filter(({ isRead }) => !isRead);
    const read = centre.letters.filter(({ isRead }) => isRead).reverse().slice(0, KEPT);
    const { box } = game.content.ranch.mail;
    show(
      h('header', { class: 'mail__head' }, menuIcon(game, 'mail'), h('div', {}, h('h2', {}, 'Le courrier'), h('p', { class: 'centre__next' }, closed.length === 0 ? 'Rien de neuf dans la boîte.' : centre.isBoxFull ? 'La boîte est pleine : le facteur attend que vous ouvriez une lettre.' : `${plural(closed.length, 'lettre')} à ouvrir, la boîte en contient ${box}.`))),
      closed.length > 0 &&
        h(
          'ul',
          { class: 'mail__pile' },
          ...closed.map((letter) => h('li', {}, h('button', { type: 'button', class: 'envelope', on: { click: () => (game.openLetter(letter.id), openOne(letter, true)) } }, menuIcon(game, 'mail'), h('strong', {}, `Famille ${familyOf(letter)}`), h('span', {}, longDate(new Date(letter.sentAt)))))),
        ),
      read.length > 0 && h('h3', { class: 'mail__title' }, 'Déjà lues'),
      read.length > 0 &&
        h('ul', { class: 'mail__kept' }, ...read.map((letter) => h('li', {}, h('button', { type: 'button', class: 'kept', on: { click: () => openOne(letter, false) } }, portrait(letter, 56), h('span', {}, h('strong', {}, `Famille ${familyOf(letter)}`), h('span', {}, `${senderOf(letter)?.nickname ?? ''}, le ${longDate(new Date(letter.sentAt))}`)), letter.gift && h('span', { class: 'kept__gift' }, 'Cadeau'))))),
      closed.length + read.length === 0 && h('p', { class: 'dialog__details' }, 'Les familles écrivent peu après chaque adoption, puis de loin en loin.'),
      h('div', { class: 'dialog__actions' }, close()),
    );
  };

  const present = (letter: LetterRecord, isNew: boolean): HTMLElement | null => {
    const { gift } = letter;
    if (!gift) return null;
    const def = gift.kind === 'decor' ? game.content.items.decorations.get(gift.item) : undefined;
    if (gift.kind === 'decor' && !def) return null;
    const name = def ? def.name : gift.kind === 'coins' ? `${amount(gift.amount)} pièces` : '';
    const where = def ? `Un meuble que l’on ne trouve nulle part ailleurs. Il vous attend dans « Décorer », ${def.room === 'house' ? 'à la maison' : 'au ranch'}.` : 'Elles sont déjà dans votre caisse.';
    return h(
      'div',
      { class: `present${isNew ? ' is-new' : ''}` },
      def ? decorIcon(game, def, 96) : imageIcon(game.sprites.icon('coin'), 64),
      h('div', {}, h('p', { class: 'centre__next' }, isNew ? 'Un cadeau dans l’enveloppe !' : 'Le cadeau de cette lettre'), h('strong', {}, name), isNew && h('p', { class: 'centre__next' }, where)),
    );
  };

  function openOne(letter: LetterRecord, isNew: boolean): void {
    postcards.clear();
    const sender = senderOf(letter);
    const next = centre.letters.find(({ isRead }) => !isRead);
    show(
      h('header', { class: 'mail__head' }, portrait(letter, 56), h('div', {}, h('h2', {}, `Famille ${familyOf(letter)}`), h('p', { class: 'centre__next' }, longDate(new Date(letter.sentAt))))),
      sender && postcards.create(sender, letter),
      h('p', { class: 'letter__text' }, letter.text),
      present(letter, isNew) ?? undefined,
      h('div', { class: 'dialog__actions' }, button('Tout le courrier', pile), next ? button('Lettre suivante', () => (game.openLetter(next.id), openOne(next, true)), 'button button--primary') : close()),
    );
  }

  let frame = 0;
  const animate = (): void => {
    postcards.update();
    frame = requestAnimationFrame(animate);
  };
  dialog.addEventListener('close', () => {
    cancelAnimationFrame(frame);
    dialog.remove();
  });
  document.body.append(dialog);
  pile();
  dialog.showModal();
  animate();
}
