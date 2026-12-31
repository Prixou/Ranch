import type { Point } from '../core/types';

/** Vrai si une créature lâchée à cet endroit de la page part en réserve (panneau ou bouton « Créatures »). */
export const isOverReserve = ({ x, y }: Point): boolean => document.elementFromPoint(x, y)?.closest('[data-accepts="creature"]') != null;

/** Fait d'un élément un endroit où lâcher une créature pour l'envoyer chez les voisins, ou non. */
export function acceptCreatures(element: HTMLElement, isAccepting: boolean): void {
  if (isAccepting) element.dataset.accepts = 'creature';
  else delete element.dataset.accepts;
}
