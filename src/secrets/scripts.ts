import type { Script } from './backstage';
import { HAMLET } from './hamlet';
import { HOME } from './home';
import { RANCH } from './ranch';
import { ROAD } from './road';

export const RANCH_SECRETS: readonly Script[] = [...RANCH, ...HAMLET, ...ROAD];
export const HOME_SECRETS: readonly Script[] = HOME;
/** Ce qui se cache dans chaque lieu de promenade. */
export const PLACE_SECRETS: Readonly<Record<string, readonly Script[]>> = {};
