import type { ToastTone } from '../core/gameEvents';
import type { Game } from '../game';
import { h, typeset } from './dom';

const DURATION_MS: Record<ToastTone, number> = { info: 3200, rare: 5200, warning: 6000 };
const MAX_VISIBLE = 3;

/** Messages brefs au-dessus de la barre d'outils, lus aussi par les lecteurs d'écran. */
export class Toasts {
  readonly element = h('div', { class: 'toasts', attrs: { role: 'status', 'aria-live': 'polite' } });

  constructor(game: Game) {
    game.events.on('toast', ({ message, tone }) => this.show(message, tone));
  }

  private show(message: string, tone: ToastTone): void {
    // Là où un message peut recouvrir un panneau (hud.css), le toucher le ferme au lieu d'actionner ce qu'il cache.
    const toast = h('p', { class: `toast toast--${tone}`, on: { click: () => toast.remove() } }, message);
    // Le même message, encore affiché, ne se répète pas : il repart pour un tour.
    [...this.element.children].find(({ textContent }) => textContent === typeset(message))?.remove();
    this.element.append(toast);
    while (this.element.childElementCount > MAX_VISIBLE) this.element.firstElementChild?.remove();
    setTimeout(() => {
      toast.classList.add('is-leaving');
      setTimeout(() => toast.remove(), 250);
    }, DURATION_MS[tone]);
  }
}
