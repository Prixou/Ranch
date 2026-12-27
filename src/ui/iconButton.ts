import type { MenuIcon } from '../core/types';
import type { Game } from '../game';
import { h } from './dom';
import { imageIcon } from './images';

/** Taille native des dessins de menu. */
const SIDE = 48;

interface Options {
  /** Nom complet, quand l'étiquette est abrégée. */
  name?: string;
  /** Infobulle : à quoi sert le bouton, et sa touche. */
  title?: string;
  /** Pastille posée au coin de l'icône. */
  badge?: HTMLElement;
}

/** Bouton des menus : un dessin et son étiquette, posés à même le décor. */
export function iconButton(picture: HTMLElement, label: string, onClick: () => void, { name, title = '', badge }: Options = {}): HTMLButtonElement {
  const button = h('button', { type: 'button', class: 'pick', title, on: { click: onClick } }, h('span', { class: 'pick__icon' }, picture), h('span', { class: 'pick__label' }, label), badge);
  if (name) button.setAttribute('aria-label', name);
  return button;
}

export const menuIcon = (game: Game, icon: MenuIcon, side = SIDE): HTMLElement => imageIcon(game.sprites.icon(`menu_${icon}`), side);
