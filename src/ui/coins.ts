import type { Game } from '../game';
import { h, setText } from './dom';
import { imageIcon } from './images';

export const amount = (value: number): string => value.toLocaleString('fr-FR');

/** Une somme, précédée de la pièce du centre. */
export function coins(game: Game, value: number): HTMLElement {
  return h('span', { class: 'berries coins', attrs: { role: 'img', 'aria-label': `${amount(value)} pièces` } }, imageIcon(game.sprites.icon('coin'), 16), h('span', {}, amount(value)));
}

/** Petite jauge avec son nom. */
export class Gauge {
  private readonly value = h('span', { class: 'gauge__fill' });
  private readonly bar = h('span', { class: 'gauge__bar' }, this.value);
  private readonly label = h('span', { class: 'gauge__label' });
  readonly element = h('div', { class: 'gauge', attrs: { role: 'img' } }, this.label, this.bar);

  set(label: string, percent: number, isReady: boolean): void {
    setText(this.label, label);
    this.value.style.width = `${percent}%`;
    this.element.classList.toggle('is-ready', isReady);
    this.element.setAttribute('aria-label', `${label} : ${Math.round(percent)} sur 100${isReady ? ', prêt pour l’adoption' : ''}`);
  }
}
