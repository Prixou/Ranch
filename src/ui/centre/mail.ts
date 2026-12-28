import { isFriend, nameOf, placeOf, type Friend } from '../../centre/letters';
import { plural } from '../../core/text';
import type { LetterRecord } from '../../core/types';
import { photoFile } from '../../data/photos';
import type { Game } from '../../game';
import { CADOIZO, FRIENDS } from '../../story/cast';
import { amount } from '../coins';
import { button, h, longDate } from '../dom';
import { menuIcon } from '../iconButton';
import { decorIcon, imageIcon } from '../images';
import { familyPortrait, friendPortrait } from './family';
import { Postcards, type Subject } from './postcard';

/** Lettres déjà lues que l'on peut relire. */
const KEPT = 20;

/** De qui vient une lettre, et qui l'on voit sur sa photo. */
interface Sender {
  name: string;
  portrait: () => HTMLElement;
  subject: Subject;
}

/** Le Pokémon de papi et celui du facteur posent sur leurs photos. */
const COMPANIONS: Record<Friend, Subject> = {
  papi: { speciesId: FRIENDS.evoli, nickname: 'papi et Évoli', variant: false },
  postman: { speciesId: CADOIZO, nickname: 'Cadoizo et du facteur', variant: false },
};
const SIGNATURES: Record<Friend, string> = { papi: 'Papi', postman: 'Votre facteur, et Cadoizo' };

/** Une lettre se date en jours du ranch ; celles d'avant les journées gardent leur vraie date. */
const dateOf = ({ day, sentAt }: LetterRecord): string => (day ? `Jour ${day}` : longDate(new Date(sentAt)));

/** Le courrier, ouvert en touchant la boîte aux lettres : les enveloppes fermées, puis celles que l'on a déjà lues. */
export function openMailbox(game: Game): void {
  if (document.querySelector('dialog[open]')) return;
  const { centre } = game;
  const postcards = new Postcards(game);
  const body = h('div', { class: 'mail__body' });
  const dialog = h('dialog', { class: 'dialog mail', attrs: { 'aria-label': 'Boîte aux lettres' } }, body);
  const senderOf = ({ uid }: LetterRecord): Sender | null => {
    if (isFriend(uid)) return { name: nameOf(uid), portrait: () => friendPortrait(game, uid, true), subject: COMPANIONS[uid] };
    const family = centre.album.find((entry) => entry.uid === uid);
    return family ? { name: `Famille ${family.family}`, portrait: () => familyPortrait(game, family.look, family.wealth, true), subject: family } : null;
  };
  const nameOn = (letter: LetterRecord): string => senderOf(letter)?.name ?? 'Famille inconnue';
  const show = (...content: (Node | false | null | undefined)[]): void => {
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
          ...closed.map((letter) => h('li', {}, h('button', { type: 'button', class: 'envelope', on: { click: () => (game.openLetter(letter.id), openOne(letter, true)) } }, menuIcon(game, 'mail'), h('strong', {}, nameOn(letter)), h('span', {}, dateOf(letter))))),
        ),
      read.length > 0 && h('h3', { class: 'mail__title' }, 'Déjà lues'),
      read.length > 0 && h('ul', { class: 'mail__kept' }, ...read.map((letter) => h('li', {}, kept(letter)))),
      closed.length + read.length === 0 && h('p', { class: 'dialog__details' }, 'Le facteur passe tous les matins. Les familles écrivent peu après chaque adoption, puis de loin en loin.'),
      h('div', { class: 'dialog__actions' }, close()),
    );
  };

  const kept = (letter: LetterRecord): HTMLElement => {
    const sender = senderOf(letter);
    const about = sender && !isFriend(letter.uid) ? `${sender.subject.nickname}, ${letter.day ? `jour ${letter.day}` : `le ${dateOf(letter)}`}` : dateOf(letter);
    return h('button', { type: 'button', class: 'kept', on: { click: () => openOne(letter, false) } }, sender?.portrait(), h('span', {}, h('strong', {}, nameOn(letter)), h('span', {}, about)), letter.gift && h('span', { class: 'kept__gift' }, 'Cadeau'));
  };

  const present = (letter: LetterRecord, isNew: boolean): HTMLElement | null => {
    const { gift } = letter;
    if (!gift) return null;
    const def = gift.kind === 'decor' ? game.content.items.decorations.get(gift.item) : undefined;
    if (gift.kind === 'decor' && !def) return null;
    const name = def ? def.name : gift.kind === 'coins' ? `${amount(gift.amount)} pièces` : '';
    const where = def ? `Un meuble que l’on ne trouve nulle part ailleurs. Il vous attend dans « Décorer », ${def.room === 'house' ? 'à la maison' : 'au ranch'}.` : 'Elles sont déjà dans votre caisse.';
    return h(
      'div',
      { class: `present${isNew ? ' is-new' : ''}` },
      def ? decorIcon(game, def, 96) : imageIcon(game.sprites.icon('coin'), 64),
      h('div', {}, h('p', { class: 'centre__next' }, isNew ? 'Un cadeau dans l’enveloppe !' : 'Le cadeau de cette lettre'), h('strong', {}, name), isNew && h('p', { class: 'centre__next' }, where)),
    );
  };

  /** Papi et le facteur signent à la main ; une famille, au bas de son mot. */
  const words = ({ uid, text }: LetterRecord): HTMLElement => {
    if (!isFriend(uid)) return h('p', { class: 'letter__text' }, text);
    // Sa léchouille a séché sur le papier.
    const lick = placeOf(text) === 'armchair' && imageIcon(game.sprites.picture(photoFile('lechouille')), 116);
    if (lick) lick.classList.add('letter__lick');
    return h('div', { class: 'letter__text papi__text' }, ...text.split('\n').map((line) => h('p', {}, line)), h('p', { class: 'papi__name' }, lick, SIGNATURES[uid]));
  };

  function openOne(letter: LetterRecord, isNew: boolean): void {
    postcards.clear();
    const sender = senderOf(letter);
    const next = centre.letters.find(({ isRead }) => !isRead);
    show(
      h('header', { class: 'mail__head' }, sender?.portrait(), h('div', {}, h('h2', {}, nameOn(letter)), h('p', { class: 'centre__next' }, dateOf(letter)))),
      sender && postcards.create(sender.subject, letter),
      words(letter),
      present(letter, isNew),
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
