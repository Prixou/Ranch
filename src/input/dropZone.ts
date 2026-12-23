import type { Point } from '../core/types';

/** Vrai si une créature lâchée à cet endroit de la page part en réserve (panneau ou bouton « Créatures »). */
export const isOverReserve = ({ x, y }: Point): boolean => document.elementFromPoint(x, y)?.closest('[data-accepts="creature"]') != null;
