import type { MinigameId } from '../core/types';
import { BallRally } from './ball';
import { BerryCatch } from './berries';
import { Chase } from './chase';
import { Fishing } from './fishing';
import type { Minigame, MinigameSetup } from './minigame';
import { SurfRide } from './surf';
import { TreasureHunt } from './treasure';
import { VineSwing } from './vine';

/** Le cache-cache n'est pas ici : il se joue sur la carte du biome (voir outing/search.ts). */
export type StageGameId = Exclude<MinigameId, 'hide'>;

const GAMES: Record<StageGameId, new (setup: MinigameSetup) => Minigame> = { race: Chase, berries: BerryCatch, ball: BallRally, treasure: TreasureHunt, surf: SurfRide, fishing: Fishing, vine: VineSwing };

export const STAGE_GAMES = Object.keys(GAMES) as StageGameId[];

export const startMinigame = (id: StageGameId, setup: MinigameSetup): Minigame => new GAMES[id](setup);
