import type { Game } from '../game';
import { button, h } from './dom';
import { menuIcon } from './iconButton';

/** Après son départ, il raconte ce que les scènes ont montré sans un mot, et passe la main. */
const TEXT = [
  'Coucou,',
  'Si tu lis ces mots, c’est que j’ai pris ma retraite. Évoli est avec moi, bien sûr : nous avons trouvé un petit coin tranquille, loin de tout.',
  'Tu te souviens de l’auberge pleine de rires ? Avec les années, je n’arrivais plus à m’en occuper seul, et plus personne ne venait. Alors j’ai cherché une bonne famille pour chacun de mes Pokémon. Ils sont heureux, et c’est tout ce qui compte.',
  'La Clairière est à toi, maintenant. Je connais ton rêve : rendre heureux les humains et les Pokémon, en trouvant à chacun la famille qui lui va. Je n’ai jamais connu de plus belle idée.',
  'Commence par la forêt : ton premier ami t’y attend sûrement. Et prends soin de la vieille maison.',
];

/** La lettre du grand-père : une enveloppe à ouvrir la première fois, puis `next` ; ensuite, on la relit depuis les Réglages. */
export function openPapiLetter(game: Game, { isSealed = false, next = () => {} }: { isSealed?: boolean; next?: () => void } = {}): void {
  const body = h('div', { class: 'mail__body' });
  const dialog = h('dialog', { class: 'dialog mail papi', attrs: { 'aria-label': 'Lettre de papi' } }, body);
  const open = (): void => {
    const photo = h('img', { src: new URL(`${import.meta.env.BASE_URL}assets/ui/letter_photo.webp`, document.baseURI).href, alt: 'Papi, Évoli et tous ses Pokémon devant l’auberge', draggable: false });
    const done = button(isSealed ? 'Garder la lettre' : 'Fermer', () => dialog.close(), 'button button--primary');
    body.replaceChildren(
      h('figure', { class: 'snapshot' }, photo, h('figcaption', {}, 'Nos beaux jours')),
      h('div', { class: 'letter__text papi__text' }, ...TEXT.map((line) => h('p', {}, line)), h('p', { class: 'papi__name' }, 'Papi')),
      h('div', { class: 'dialog__actions' }, done),
    );
    dialog.scrollTop = 0;
    done.focus({ preventScroll: true });
  };
  if (isSealed) body.append(h('button', { type: 'button', class: 'envelope papi__envelope', on: { click: open } }, menuIcon(game, 'mail'), h('strong', {}, 'Une lettre de papi'), h('span', {}, 'Touchez-la pour l’ouvrir')));
  else open();
  dialog.addEventListener('close', () => {
    dialog.remove();
    next();
  });
  document.body.append(dialog);
  dialog.showModal();
}
