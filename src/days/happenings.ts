import { inseparable } from './adoptions/inseparable';
import { neighbourAsks } from './adoptions/neighbour';
import { undecided } from './adoptions/undecided';
import type { Happening } from './agenda';
import { guestArrives, guestLeaves, guestSleeps, guestWakes } from './boarder';
import { familyReturns } from './family';
import { firstBall, nextBall } from './neighbour';
import { postman } from './postman';
import { reporter } from './press/reporter';
import { fireflies } from './seasons/fireflies';
import { leaves } from './seasons/leaves';
import { petals } from './seasons/petals';
import { snowpal } from './seasons/snowpal';
import { balloon } from './worries/balloon';
import { pail } from './worries/pail';
import { quarrel } from './worries/quarrel';
import { roof } from './worries/roof';
import { sleepless } from './worries/sleepless';

/** Tout ce qui peut arriver dans une journée au ranch ; entre deux choses jamais vues, la première de la liste l'emporte. */
export const HAPPENINGS: readonly Happening[] = [postman, petals, fireflies, leaves, snowpal, firstBall, neighbourAsks, guestArrives, reporter, familyReturns, undecided, nextBall, guestWakes, guestLeaves, guestSleeps, inseparable, pail, balloon, quarrel, sleepless, roof];
