import type { MenuIcon } from '../core/types';
import type { Game } from '../game';
import { button, h, type Child } from './dom';
import { menuIcon } from './iconButton';

/** Haut d'un panneau : son icône, son titre, ce qu'il faut garder sous les yeux, et la croix. */
export function panelHead(game: Game, icon: MenuIcon, title: Child, onClose: () => void, ...aside: Child[]): HTMLElement {
  const close = button('×', onClose, 'button button--close');
  close.setAttribute('aria-label', 'Fermer le panneau');
  return h('header', { class: 'panel-head' }, menuIcon(game, icon), h('h2', {}, title), h('div', { class: 'panel-head__aside' }, ...aside), close);
}
