import type { MinigameId } from '../core/types';
import { BerryCatch } from './berries';
import { HideAndSeek } from './hide';
import type { Minigame, MinigameSetup } from './minigame';
import { Race } from './race';

const GAMES: Record<MinigameId, new (setup: MinigameSetup) => Minigame> = { race: Race, hide: HideAndSeek, berries: BerryCatch };

export const startMinigame = (id: MinigameId, setup: MinigameSetup): Minigame => new GAMES[id](setup);
