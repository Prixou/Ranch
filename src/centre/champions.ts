import { MEDALS } from '../core/types';
import type { Medal, MinigameId } from '../core/types';

/** Le trophée d'une victoire sur le champion d'un lieu : un par métal, sculptés dans scripts/decors/champions.mjs. */
export const cupOf = (place: string, medal: Medal): string => `cup_${place}_${medal}`;

type Medals = Partial<Record<MinigameId, Medal>>;

/** Un champion n'affronte que ceux qui ont l'or dans tous les jeux de chez lui. */
export const isWorthy = (medals: Medals, games: readonly MinigameId[]): boolean => games.every((game) => medals[game] === 'gold');

/** Combien de fois on l'a battu : une victoire par métal, du bronze à l'or. */
export const winsOver = (medals: Medals, duel: MinigameId): number => MEDALS.indexOf(medals[duel]!) + 1;
