import type { Happening } from './agenda';
import { guestArrives, guestLeaves } from './boarder';
import { firstBall, nextBall } from './neighbour';
import { postman } from './postman';

/** Tout ce qui peut arriver dans une journée au ranch ; entre deux choses jamais vues, la première de la liste l'emporte. */
export const HAPPENINGS: readonly Happening[] = [postman, firstBall, guestArrives, nextBall, guestLeaves];
