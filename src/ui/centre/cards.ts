import { householdTitle } from '../../centre/families';
import { ofName } from '../../core/text';
import type { ConfidedRecord } from '../../core/types';
import { canReturn, CARD, POSTMAN_CARD, SALT_CARD } from '../../days/post';
import type { Game } from '../../game';
import { coins } from '../coins';
import { button, h } from '../dom';
import { menuIcon } from '../iconButton';
import { familyPortrait, friendPortrait } from './family';

/** Un timbre ; le facteur n'en demande plus à qui lui a écrit. */
const STAMP = 5;
/** Familles proposées : les dernières que l'on n'a pas vues, d'abord. */
const LISTED = 24;

interface Card {
  key: string;
  to: string;
  portrait: HTMLElement;
  about: string;
  /** Ce que l'on écrit. */
  text: string;
  sent: string;
}

/** À qui l'on peut écrire aujourd'hui. */
function cardsOf(game: Game): Card[] {
  const { carnet, centre } = game;
  const family = (entry: ConfidedRecord): Card => ({
    key: CARD + entry.uid,
    to: householdTitle(entry),
    portrait: familyPortrait(game, entry, 'faces'),
    about: `${entry.nickname} vit chez eux.`,
    text: `Bonjour,\nIci, tout le monde demande des nouvelles ${ofName(entry.nickname)}. Passez nous voir quand vous voulez : demain, par exemple !`,
    sent: `La carte est dans la boîte. ${householdTitle(entry)} passera sans doute demain, avec ${entry.nickname}.`,
  });
  return [
    ...(carnet.nextOf('postman') === 'postman.letter' && carnet.count(POSTMAN_CARD) === 0
      ? [{ key: POSTMAN_CARD, to: 'Au facteur', portrait: friendPortrait(game, 'postman', 'faces'), about: 'Il porte les lettres de tout le monde.', text: 'Bonjour,\nCette fois, c’est pour vous. Merci pour tout le courrier, les jours de pluie aussi.\nEt vous, qui vous écrit ?', sent: 'La lettre est dans la boîte, avec son nom dessus. Il la trouvera demain matin.' }]
      : []),
    ...(carnet.nextOf('granny') === 'granny.pinch' && carnet.count(SALT_CARD) === 0
      ? [{ key: SALT_CARD, to: 'À papi', portrait: friendPortrait(game, 'papi', 'faces'), about: 'On a retrouvé onze paquets de sel dans sa réserve.', text: 'Coucou,\nVoici une pincée de sel, au cas où il t’en manquerait.\nOn en a retrouvé onze paquets, à l’auberge. Jamais ouverts. Tu as une explication ?', sent: 'La pincée de sel est partie. La réponse ne devrait pas tarder.' }]
      : []),
    ...centre.album.filter((entry) => canReturn(game, entry)).reverse().slice(0, LISTED).map(family),
  ];
}

/** La table à écrire, dans la fenêtre du courrier : on choisit à qui, on relit, on envoie. Une carte par jour. */
export function writingDesk(game: Game, show: (...content: (Node | false)[]) => void, leave: () => void): void {
  const { carnet, centre } = game;
  const isFree = game.settings.sandbox || carnet.has('postman.letter');
  const head = (about: string): HTMLElement => h('header', { class: 'mail__head' }, menuIcon(game, 'mail'), h('div', {}, h('h2', {}, 'Écrire'), h('p', { class: 'centre__next' }, about)));
  const back = (label = 'Le courrier'): HTMLElement => button(label, leave);

  const list = (): void => {
    if (carnet.isDone(CARD)) return show(head('Une carte par jour'), h('p', { class: 'dialog__details' }, 'Celle d’aujourd’hui est déjà dans la boîte : le facteur la prendra demain matin.'), h('div', { class: 'dialog__actions' }, back()));
    const cards = cardsOf(game);
    show(
      head(isFree ? 'Une carte par jour, et le facteur ne veut plus de timbre.' : `Une carte par jour. Le timbre coûte ${STAMP} pièces.`),
      cards.length > 0
        ? h('ul', { class: 'mail__kept' }, ...cards.map((card) => h('li', {}, h('button', { type: 'button', class: 'kept', on: { click: () => read(card) } }, card.portrait, h('span', {}, h('strong', {}, card.to), h('span', {}, card.about))))))
        : h('p', { class: 'dialog__details' }, 'Personne à qui écrire pour le moment. Une fois un animal confié à une famille, vous pourrez l’inviter à repasser.'),
      h('div', { class: 'dialog__actions' }, back()),
    );
  };

  const read = ({ key, to, portrait, text, sent }: Card): void => {
    const send = button(
      'Envoyer',
      () => {
        if (!isFree && !centre.spend(STAMP)) return game.toast(`Il manque de quoi payer le timbre : ${STAMP} pièces.`);
        carnet.tick(key);
        carnet.tick(CARD);
        game.world.playSound('pickup', 1.2);
        game.save();
        show(head(to), h('p', { class: 'dialog__details' }, sent), h('div', { class: 'dialog__actions' }, back()));
      },
      'button button--primary',
    );
    if (!isFree) send.append(coins(game, STAMP));
    show(h('header', { class: 'mail__head' }, portrait, h('div', {}, h('h2', {}, to), h('p', { class: 'centre__next' }, 'Votre carte'))), h('div', { class: 'letter__text papi__text' }, ...text.split('\n').map((line) => h('p', {}, line))), h('div', { class: 'dialog__actions' }, button('Retour', list), send));
  };

  list();
}
