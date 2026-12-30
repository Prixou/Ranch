import type { MinigameId } from '../core/types';
import { BallRally } from './ball';
import { BerryCatch } from './berries';
import { Chase } from './chase';
import { WallClimb } from './climb';
import { SandDance } from './dance';
import { CollapseDuel } from './champions/collapse';
import { HarvestDuel } from './champions/harvest';
import { BuriedDuel } from './champions/hunt';
import { SiegeDuel } from './champions/siege';
import { SongDuel } from './champions/song';
import { SummitDuel } from './champions/summit';
import { BalloonPop } from './fair/balloons';
import { BumperCars } from './fair/bumper';
import { CanKnock } from './fair/cans';
import { PlushClaw } from './fair/claw';
import { CupShuffle } from './fair/cups';
import { GuessWho } from './fair/guess';
import { HoopShots } from './fair/hoops';
import { PinballTable } from './fair/pinball';
import { CoinPusher } from './fair/pusher';
import { HighStriker } from './fair/striker';
import { WhackMole } from './fair/whack';
import { Fishing } from './fishing';
import { RopeBridge } from './bridge';
import { MineCart } from './cart';
import { SnowballFight } from './fight';
import { LakeSkate } from './skate';
import { LanternWalk } from './lamp';
import { CrystalEcho } from './echo';
import { HeadPush } from './arm';
import { LavaFloor } from './floor';
import { BlockBreaker } from './bricks';
import { FlockDrive } from './herd';
import type { Minigame, MinigameSetup } from './minigame';
import { RingFlight } from './rings';
import { SnowSlide } from './slide';
import { RockSmash } from './smash';
import { SurfRide } from './surf';
import { TreasureHunt } from './treasure';
import { VineSwing } from './vine';

/** Le cache-cache n'est pas ici : il se joue sur la carte du biome (voir outing/search.ts). */
export type StageGameId = Exclude<MinigameId, 'hide'>;

const GAMES: Record<StageGameId, new (setup: MinigameSetup) => Minigame> = {
  race: Chase,
  berries: BerryCatch,
  ball: BallRally,
  treasure: TreasureHunt,
  surf: SurfRide,
  fishing: Fishing,
  vine: VineSwing,
  rings: RingFlight,
  dance: SandDance,
  smash: RockSmash,
  climb: WallClimb,
  bridge: RopeBridge,
  slide: SnowSlide,
  cart: MineCart,
  fight: SnowballFight,
  bricks: BlockBreaker,
  floor: LavaFloor,
  arm: HeadPush,
  echo: CrystalEcho,
  lamp: LanternWalk,
  skate: LakeSkate,
  herd: FlockDrive,
  guess: GuessWho,
  claw: PlushClaw,
  whack: WhackMole,
  bumper: BumperCars,
  cans: CanKnock,
  balloons: BalloonPop,
  striker: HighStriker,
  cups: CupShuffle,
  pinball: PinballTable,
  pusher: CoinPusher,
  hoops: HoopShots,
  harvest: HarvestDuel,
  hunt: BuriedDuel,
  summit: SummitDuel,
  song: SongDuel,
  siege: SiegeDuel,
  collapse: CollapseDuel,
};

export const STAGE_GAMES = Object.keys(GAMES) as StageGameId[];

export const startMinigame = (id: StageGameId, setup: MinigameSetup): Minigame => new GAMES[id](setup);
