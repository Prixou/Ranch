import type { Happening } from './agenda';
import { guestArrives, guestLeaves } from './boarder';
import { familyReturns } from './family';
import { firstBall, nextBall } from './neighbour';
import { postman } from './postman';
import { reporter } from './press/reporter';
import { balloon } from './worries/balloon';
import { pail } from './worries/pail';
import { quarrel } from './worries/quarrel';
import { roof } from './worries/roof';
import { sleepless } from './worries/sleepless';

/** Tout ce qui peut arriver dans une journée au ranch ; entre deux choses jamais vues, la première de la liste l'emporte. */
export const HAPPENINGS: readonly Happening[] = [postman, firstBall, guestArrives, reporter, familyReturns, nextBall, guestLeaves, pail, balloon, quarrel, sleepless, roof];
