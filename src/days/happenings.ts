import type { Happening } from './agenda';
import { firstBall, nextBall } from './neighbour';
import { postman } from './postman';

/** Tout ce qui peut arriver dans une journée au ranch ; pour un même moment, le premier possible l'emporte. */
export const HAPPENINGS: readonly Happening[] = [postman, firstBall, nextBall];
