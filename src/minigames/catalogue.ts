import type { MinigameId } from '../core/types';
import { BerryCatch } from './berries';
import type { Minigame, MinigameSetup } from './minigame';
import { Race } from './race';

/** Le cache-cache n'est pas ici : il se joue sur la carte du biome (voir outing/search.ts). */
export type StageGameId = Exclude<MinigameId, 'hide'>;

const GAMES: Record<StageGameId, new (setup: MinigameSetup) => Minigame> = { race: Race, berries: BerryCatch };

export const startMinigame = (id: StageGameId, setup: MinigameSetup): Minigame => new GAMES[id](setup);
