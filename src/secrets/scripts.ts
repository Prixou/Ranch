import type { Script } from './backstage';
import { HAMLET } from './hamlet';
import { HOME } from './home';
import { BEACH } from './places/beach';
import { CAVE } from './places/cave';
import { FAIR } from './places/fair';
import { FOREST } from './places/forest';
import { MOUNTAIN } from './places/mountain';
import { SNOW } from './places/snow';
import { VOLCANO } from './places/volcano';
import { RANCH } from './ranch';
import { ROAD } from './road';

export const RANCH_SECRETS: readonly Script[] = [...RANCH, ...HAMLET, ...ROAD];
export const HOME_SECRETS: readonly Script[] = HOME;
/** Ce qui se cache dans chaque lieu de promenade. */
export const PLACE_SECRETS: Readonly<Record<string, readonly Script[]>> = { forest: FOREST, beach: BEACH, fair: FAIR, mountain: MOUNTAIN, cave: CAVE, snow: SNOW, volcano: VOLCANO };
