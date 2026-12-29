import { isAvailable } from '../../ai/brain';
import { widthOf } from '../../ai/leisure';
import { distance } from '../../core/math';
import type { Point } from '../../core/types';
import type { Action } from '../../story/acting';
import type { Actor } from '../../world/actor';
import { GRASS } from '../../world/garden';
import type { World } from '../../world/world';
import type { Happening, Slot } from '../agenda';
import type { Live } from '../live';
import { awake, isClear } from '../worries/worry';

/** La saison est bien installée ; et le même rendez-vous ne revient que l'année suivante. */
const FROM = 3;
const EVERY = 8;
/** Il faut être au moins deux pour bien s'amuser ; et un géant cacherait tout. */
const LEAST = 2;
const LARGEST = 58;
/** La lumière d'une scène que l'on revoit à n'importe quelle heure. */
const LIGHT = { day: [255, 255, 255], night: [166, 178, 230] } as const;
/** On cherche une pelouse de proche en proche, jusqu'à cette distance, en pixels. */
const STEP = 16;
const REACH = 480;
const RIPPLE: readonly Point[] = Array.from({ length: (2 * REACH) / STEP + 1 }, (_, i) => i * STEP - REACH)
  .flatMap((x, _, row) => row.map((y) => ({ x, y })))
  .sort((a, b) => Math.hypot(a.x, a.y) - Math.hypot(b.x, b.y));

interface Rendezvous {
  id: string;
  season: string;
  slot: Slot;
  hours: Happening['hours'];
  /** Ce que font les Pokémon qui y sont. */
  pastime: string;
  /** Où il a lieu, et où il laissera sa trace ; toujours au même endroit tant que rien ne change au ranch. */
  place(world: World): Point | null;
  play(live: Live, place: Point): Action;
}

/** Une fois par an et par saison, tout le ranch s'amuse ; ce qui en reste ne s'en va qu'avec elle. */
export function rendezvous({ id, season, slot, hours, pastime, place: seek, play }: Rendezvous): Happening {
  const place = remembered(seek);
  return {
    id,
    slot,
    hours,
    pastime,
    every: EVERY,
    isBrief: true,
    hasSomeone: ({ world }) => world.actors.some((actor) => isPlayful(world, actor) && canWake(actor)),
    canHappen: (game) => {
      const { sky } = game.world;
      return sky.season?.id === season && sky.dayOfSeason >= FROM && awake(game).filter((actor) => isPlayful(game.world, actor)).length >= LEAST && place(game.world) !== null;
    },
    *play(live) {
      const { game, world, isTrial } = live;
      if (isTrial) {
        const [r, g, b] = LIGHT[slot === 'evening' ? 'night' : 'day'];
        live.disguise(season, [r, g, b]);
        yield* live.wait(1.2);
      }
      const spot = place(world);
      if (!spot) return;
      // Dès maintenant : si l'on part avant la fin, on la retrouvera là.
      if (!isTrial) game.agenda.trace = { season, ...spot };
      yield* play(live, spot);
      // La scène a pu tourner court : ce qu'elle devait laisser est là quand même.
      if (!isTrial && !world.hasTrace) game.showTrace();
    },
    settle: (game) => {
      const { agenda, world } = game;
      const spot = !agenda.trace && world.sky.season?.id === season ? place(world) : null;
      if (spot) agenda.trace = { season, ...spot };
      game.showTrace();
    },
  };
}

/** Chercher une pelouse prend du temps : on garde la réponse tant que rien ne change au ranch. */
function remembered(seek: Rendezvous['place']): Rendezvous['place'] {
  let [seen, count, spot]: [World['decor'] | null, number, Point | null] = [null, 0, null];
  return (world) => {
    const { decor } = world;
    if (decor !== seen || decor.length !== count) [seen, count, spot] = [decor, decor.length, seek(world)];
    return spot;
  };
}

const canWake = (actor: Actor): boolean => isAvailable(actor) || actor.mind.state === 'sleep';
const isPlayful = (world: World, actor: Actor): boolean => actor.isResident && !actor.evolvesInto && actor.species.speed > 0 && widthOf(world, actor) <= LARGEST;

/** Ceux qui viennent s'amuser, les plus proches d'abord ; pour revoir la scène, on réveille aussi ceux qui dorment. */
export function crewOf({ world, isTrial }: Live, place: Point, most: number): Actor[] {
  return world.actors
    .filter((actor) => isPlayful(world, actor) && (isTrial ? canWake(actor) : isAvailable(actor)))
    .sort((a, b) => distance(a, place) - distance(b, place))
    .slice(0, most);
}

/** `isLow` : ce que l'on y pose reste au ras du sol, les fleurs peuvent en sortir. */
interface Lawn {
  width: number;
  height: number;
  isLow?: boolean;
}

/** La pelouse dégagée la plus proche de là ; `suits` : ce qu'il lui faut encore ; `reach` : jusqu'où chercher. */
export function clearing(world: World, size: Lawn, near: Point, suits: (at: Point) => boolean = () => true, reach = REACH): Point | null {
  for (const { x, y } of RIPPLE) {
    if (Math.hypot(x, y) > reach) break;
    const at = { x: Math.round(near.x + x), y: Math.round(near.y + y) };
    if (isLawn(world, at, size) && suits(at)) return at;
  }
  return null;
}

/** De l'herbe sans rien dessus ni devant : ni chemin, ni fleurs, ni meuble. */
export function isLawn(world: World, { x, y }: Point, { width, height, isLow = false }: Lawn): boolean {
  const { terrain } = world;
  const half = width / 2;
  for (let up = 0; up <= height; up += Math.max(4, height / 4)) for (let side = -half; side <= half; side += half / 3) if (!terrain.isWalkable(x + side, y - up) || terrain.coverage('path', x + side, y - up) > 0.2) return false;
  if (world.decor.some((decor) => Math.abs(decor.x - x) < half + 10 && decor.y > y - height - 6 && decor.y < y + 14 && !(isLow && !decor.def.collider && decor.def.id !== GRASS))) return false;
  return [-half, 0, half].every((side) => isClear(world, { x: x + side, y }));
}
