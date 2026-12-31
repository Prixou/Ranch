import type { Game } from '../game';
import { button, h } from './dom';
import { menuIcon } from './iconButton';

/** Il part en maison de retraite et offre l'auberge : une lettre de grand-père, pas un résumé du jeu. */
const TEXT = [
  'Coucou,',
  'Ça y est, je prends ma retraite. Je me fais vieux, tu sais : tenir l’auberge et m’occuper de moi, tout seul, je n’y arrivais plus.',
  'Alors je suis parti en maison de retraite. Ne t’inquiète pas : on y est bien, et ils ont accepté Nuance. Elle dort déjà au pied de mon lit.',
  'Fermer l’auberge pour toujours, je n’ai pas pu. Elle est à toi, maintenant : je te l’offre. J’espère que tu en feras bon usage.',
  'Prends bien soin de toi. Je t’embrasse fort.',
];

/** La lettre du grand-père : une enveloppe à ouvrir la première fois, puis `next` ; ensuite, on la relit depuis les Réglages. */
export function openPapiLetter(game: Game, { isSealed = false, next = () => {} }: { isSealed?: boolean; next?: () => void } = {}): void {
  const body = h('div', { class: 'mail__body' });
  const dialog = h('dialog', { class: 'dialog mail papi', attrs: { 'aria-label': 'Lettre de papi' } }, body);
  const open = (): void => {
    const photo = h('img', { src: new URL(`${import.meta.env.BASE_URL}assets/ui/letter_photo.webp`, document.baseURI).href, alt: 'Papi, Nuance et tous ses animaux devant l’auberge', draggable: false });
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
