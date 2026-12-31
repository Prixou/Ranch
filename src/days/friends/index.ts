import type { Friend } from './friend';
import { ploc } from './ploc';
import { lazuli } from './lazuli';
import { nimbo } from './nimbo';
import { grenat } from './grenat';

/** Les quatre amis de papi : un par lieu, dans l'ordre où l'on découvre les lieux. */
export const OLD_FRIENDS: readonly Friend[] = [lazuli, ploc, nimbo, grenat];
