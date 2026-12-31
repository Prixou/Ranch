import { householdTitle } from '../../centre/families';
import { ACES_FRAME, FEAST_FRAME, isFriend, levelIn, memoryIn, nameOf, placeOf, replyIn, signatureIn, type Friend } from '../../centre/letters';
import { plural } from '../../core/text';
import type { DecorDef, LetterRecord } from '../../core/types';
import { photoFile } from '../../data/photos';
import type { Game } from '../../game';
import { ACES, type Ace } from '../../secrets/folk';
import { CADOIZO, FRIENDS } from '../../story/cast';
import { amount } from '../coins';
import { button, h, longDate } from '../dom';
import { bills } from '../fair';
import { menuIcon } from '../iconButton';
import { decorIcon, imageIcon, sheetIcon, sheetPicture } from '../images';
import { writingDesk } from './cards';
import { familyPortrait, friendPortrait } from './family';
import { newspaper, printed } from './gazette';
import { Postcards, type Subject } from './postcard';

/** Lettres déjà lues que l'on peut relire. */
const KEPT = 20;
const ICON_SIZE = 48;

/** De qui vient une lettre, et qui l'on voit sur sa photo. */
interface Sender {
  name: string;
  portrait: () => HTMLElement;
  /** Absent : c'est le journal, qui a ses propres photos. */
  subject?: Subject;
}

/** Le Pokémon de papi et celui du facteur posent sur leurs photos. */
const COMPANIONS: Record<Friend, Subject> = {
  papi: { speciesId: FRIENDS.evoli, nickname: 'papi et Évoli', variant: false },
  postman: { speciesId: CADOIZO, nickname: 'Cadoizo et du facteur', variant: false },
  lucette: { speciesId: FRIENDS.evoli, nickname: 'Évoli et de Lucette', variant: false },
};
const SIGNATURES: Record<Friend, string> = { papi: 'Papi', postman: 'Votre facteur, et Cadoizo', lucette: 'Lucette' };
/** Ce que l'on comprend en lisant certaines réponses. */
const UNDERSTOOD = { thanks: 'postman.letter', salt: 'granny.pinch', aces: null } as const;
const [ACE_ITEM, ACE_SCALE] = ['lucette_aces', 2] as const;

/** Où retrouver un meuble glissé dans une enveloppe. */
const whereIs = ({ room }: DecorDef, hasHouse: boolean): string => (room !== 'house' ? 'Il vous attend dans « Décorer », au ranch.' : hasHouse ? 'Il vous attend dans « Décorer », à la maison.' : 'Il vous attendra dans votre maison, dès que vous l’aurez.');

/** Une lettre se date en jours du ranch ; celles d'avant les journées gardent leur vraie date. */
const dateOf = ({ day, sentAt }: LetterRecord): string => (day ? `Jour ${day}` : longDate(new Date(sentAt)));

/** Le courrier, ouvert en touchant la boîte aux lettres : les enveloppes fermées, puis celles que l'on a déjà lues. */
export function openMailbox(game: Game): void {
  if (document.querySelector('dialog[open]')) return;
  const { agenda, carnet, centre } = game;
  const postcards = new Postcards(game);
  const body = h('div', { class: 'mail__body' });
  const dialog = h('dialog', { class: 'dialog mail', attrs: { 'aria-label': 'Boîte aux lettres' } }, body);
  const senderOf = ({ uid, page }: LetterRecord): Sender | null => {
    if (page !== undefined) return { name: 'La Gazette', portrait: () => friendPortrait(game, 'reporter', 'faces') };
    if (isFriend(uid)) return { name: nameOf(uid), portrait: () => friendPortrait(game, uid, 'faces'), subject: COMPANIONS[uid] };
    const family = centre.album.find((entry) => entry.uid === uid);
    return family ? { name: householdTitle(family), portrait: () => familyPortrait(game, family, 'faces'), subject: family } : null;
  };
  const nameOn = (letter: LetterRecord): string => senderOf(letter)?.name ?? 'Famille inconnue';
  const show = (...content: (Node | false | null | undefined)[]): void => {
    body.replaceChildren(...content.filter((node): node is Node => node instanceof Node));
    body.scrollTop = 0;
  };
  const close = (): HTMLElement => button('Fermer', () => dialog.close());
  const folded = game.content.items.decorations.get('gazette_folded');
  const iconOf = ({ page }: LetterRecord): HTMLElement => (page !== undefined && folded ? sheetIcon(game.sprites.item(folded), ICON_SIZE) : menuIcon(game, 'mail'));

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
          ...closed.map((letter) => h('li', {}, h('button', { type: 'button', class: 'envelope', on: { click: () => (game.openLetter(letter.id), openOne(letter, true)) } }, iconOf(letter), h('strong', {}, nameOn(letter)), h('span', {}, dateOf(letter))))),
        ),
      read.length > 0 && h('h3', { class: 'mail__title' }, 'Déjà lues'),
      read.length > 0 && h('ul', { class: 'mail__kept' }, ...read.map((letter) => h('li', {}, kept(letter)))),
      closed.length + read.length === 0 && h('p', { class: 'dialog__details' }, 'Le facteur passe tous les matins. Les familles écrivent peu après chaque adoption, puis de loin en loin.'),
      h('div', { class: 'dialog__actions' }, closed.length + read.length > 0 && button('Écrire', () => writingDesk(game, show, pile)), close()),
    );
  };

  const kept = (letter: LetterRecord): HTMLElement => {
    const sender = senderOf(letter);
    const about = letter.page !== undefined ? `${dateOf(letter)} : ${letter.text}` : sender?.subject && !isFriend(letter.uid) ? `${sender.subject.nickname}, ${letter.day ? `jour ${letter.day}` : `le ${dateOf(letter)}`}` : dateOf(letter);
    return h('button', { type: 'button', class: 'kept', on: { click: () => openOne(letter, false) } }, sender?.portrait(), h('span', {}, h('strong', {}, nameOn(letter)), h('span', {}, about)), letter.gift && h('span', { class: 'kept__gift' }, 'Cadeau'));
  };

  const present = (letter: LetterRecord, isNew: boolean): HTMLElement | null => {
    const { gift } = letter;
    if (!gift) return null;
    const def = gift.kind === 'decor' ? game.content.items.decorations.get(gift.item) : undefined;
    if (gift.kind === 'decor' && !def) return null;
    const name = def ? def.name : gift.kind === 'coins' ? `${amount(gift.amount)} pièces` : '';
    const isPage = letter.page !== undefined;
    const about = isPage ? 'La une dans un beau cadre, à accrocher au mur.' : def?.id === FEAST_FRAME ? 'Tout le monde est dessus, dans un beau cadre à accrocher au mur.' : def?.id === ACES_FRAME ? 'Ses quatre as, bien à l’abri de ses manches.' : 'Un meuble que l’on ne trouve nulle part ailleurs.';
    const where = def ? `${about} ${whereIs(def, centre.hasHouse)}` : 'Elles sont déjà dans votre caisse.';
    return h(
      'div',
      { class: `present${isNew ? ' is-new' : ''}` },
      def ? decorIcon(game, def, 96) : imageIcon(game.sprites.icon('coin'), 64),
      h('div', {}, h('p', { class: 'centre__next' }, isPage ? 'Avec ce numéro' : isNew ? 'Un cadeau dans l’enveloppe !' : 'Le cadeau de cette lettre'), h('strong', {}, name), isNew && h('p', { class: 'centre__next' }, where)),
    );
  };

  /** Le vieil objet de l'auberge dont papi parle : il ne tient qu'au joueur de le racheter. */
  const forSale = ({ text, gift }: LetterRecord): HTMLElement | null => {
    const { biomes, fair, items } = game.content;
    const ware = fair.shop.find(({ item }) => item === memoryIn(text));
    const def = ware && items.decorations.get(ware.item);
    // Dans les toutes premières lettres, il était dans l'enveloppe.
    if (!def || gift) return null;
    const opensAt = biomes.find(({ shop }) => shop)?.levels[0]?.reputation ?? 1;
    return h(
      'div',
      { class: 'present' },
      decorIcon(game, def, 96),
      h(
        'div',
        {},
        h('p', { class: 'centre__next' }, 'À la boutique de la fête foraine'),
        h('strong', {}, def.name),
        game.fair.isSoldOut(def) ? h('p', { class: 'centre__next' }, 'Il est revenu chez vous.') : bills(game, ware.price),
        centre.level < opensAt && h('p', { class: 'centre__next' }, `La fête foraine ouvre au niveau ${opensAt}.`),
      ),
    );
  };

  /** Papi et le facteur signent à la main ; une famille, au bas de son mot. */
  const words = (letter: LetterRecord): HTMLElement => {
    const { uid, text } = letter;
    if (!isFriend(uid)) return h('p', { class: 'letter__text' }, text);
    // Sa léchouille a séché sur le papier.
    const lick = placeOf(text) === 'armchair' && imageIcon(game.sprites.picture(photoFile('lechouille')), 116);
    if (lick) lick.classList.add('letter__lick');
    return h('div', { class: 'letter__text papi__text' }, ...text.split('\n').map((line) => h('p', {}, line)), h('p', { class: 'papi__name' }, lick, signatureIn(text) ?? SIGNATURES[uid]), aceIn(letter));
  };

  /** Une carte dépasse du bas de la lettre : l'as de ce niveau. Si sa lettre n'est plus dans la pile, il s'est glissé dans une autre. */
  const aceIn = ({ uid, text }: LetterRecord): HTMLElement | null => {
    const def = game.content.items.decorations.get(ACE_ITEM);
    if (uid !== 'papi' || !def) return null;
    const ranks = Object.keys(ACES) as Ace[];
    const missing = ranks.filter((ace) => !carnet.has(`lucette.${ace}`) && agenda.papi >= ACES[ace]);
    const pileLevels = new Set(centre.letters.filter((one) => !one.isRead).concat(centre.letters.filter(({ isRead }) => isRead).reverse().slice(0, KEPT)).map((one) => levelIn(one.text)));
    const ace = missing.find((one) => ACES[one] === levelIn(text)) ?? missing.find((one) => !pileLevels.has(ACES[one]));
    if (!ace) return null;
    const card: HTMLElement = h(
      'button',
      {
        type: 'button',
        class: 'letter__ace',
        attrs: { 'aria-label': 'Quelque chose dépasse de la lettre' },
        on: {
          click: () => {
            if (card.classList.contains('is-out')) return;
            card.classList.add('is-out');
            game.world.playSound('pickup', 1.5);
            carnet.find(`lucette.${ace}`);
            setTimeout(() => card.replaceWith(h('p', { class: 'letter__found' }, 'Un as de Lucette ! À la fête foraine, il paiera votre prochaine partie.')), 1300);
          },
        },
      },
      sheetPicture(game.sprites.item(def), ACE_SCALE, ranks.indexOf(ace)),
    );
    return card;
  };

  /** La photo jointe à une lettre ; celle de la fête est la vraie. */
  const photoOf = (letter: LetterRecord, subject: Subject): HTMLElement => {
    const { photo } = game.agenda;
    return photo && placeOf(letter.text) === 'feast' ? h('figure', { class: 'snapshot snapshot--feast' }, printed(photo, 'Tout le monde autour de la table, le soir des retrouvailles')) : postcards.create(subject, letter);
  };

  function openOne(letter: LetterRecord, isNew: boolean): void {
    postcards.clear();
    const understood = UNDERSTOOD[replyIn(letter.text) ?? 'aces'];
    if (understood) carnet.find(understood);
    const sender = senderOf(letter);
    const next = centre.letters.find(({ isRead }) => !isRead);
    const page = centre.pages.find(({ issue }) => issue === letter.page);
    show(
      page ? newspaper(game, page) : h('header', { class: 'mail__head' }, sender?.portrait(), h('div', {}, h('h2', {}, nameOn(letter)), h('p', { class: 'centre__next' }, dateOf(letter)))),
      sender?.subject && photoOf(letter, sender.subject),
      !page && words(letter),
      present(letter, isNew) ?? forSale(letter),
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
