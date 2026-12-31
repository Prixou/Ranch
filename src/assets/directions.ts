import type { Direction } from '../core/types';

/** Les huit directions d'un animal ou d'un marcheur, dans l'ordre des lignes de sa planche : 0 de face, puis un huitième de tour à chaque fois, par sa gauche à lui : 2 tourné vers la droite, 4 de dos, 6 vers la gauche. */
const ROW_OF: Record<Direction, number> = { down: 0, right: 2, up: 4, left: 6 };

export const rowOf = (direction: Direction): number => ROW_OF[direction];

/** La direction (de 0 à 7) la plus proche d'un mouvement. */
export const directionOf = (dx: number, dy: number): number => (Math.round(Math.atan2(dx, dy) / (Math.PI / 4)) + 8) % 8;

/** Cosinus de l'écart sous lequel on garde sa direction : un peu plus que le demi-secteur, pour ne pas hésiter entre deux. */
const SAME_WAY = Math.cos((Math.PI / 180) * 31);

/** Le même, pour qui suit un chemin sinueux : il ne tourne pas la tête à chaque petit coude. */
export const WINDING = Math.cos((Math.PI / 180) * 42);

/** La direction de qui va par là ; à peu de chose près, il garde la sienne. */
export function steer(direction8: number, dx: number, dy: number, sameWay = SAME_WAY): number {
  const angle = (direction8 * Math.PI) / 4;
  return dx * Math.sin(angle) + dy * Math.cos(angle) > Math.hypot(dx, dy) * sameWay ? direction8 : directionOf(dx, dy);
}

/** Un huitième de tour vers cette orientation, par le plus court. */
export const twist = (from: number, to: number): number => (from + Math.sign(((to - from + 12) % 8) - 4) + 8) % 8;

/** Secondes entre deux huitièmes de tour, pour qui se retourne sans se presser. */
export const TWIST = 0.09;
