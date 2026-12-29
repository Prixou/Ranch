import { clamp, distance } from '../core/math';
import type { Point } from '../core/types';
import type { Acting, Action } from '../story/acting';
import type { Actor } from '../world/actor';
import { GATEWAY, lengthOf, pointAt, trot, type Duo } from '../world/duo';
import type { Walker } from '../world/partings';
import type { World } from '../world/world';
import type { Live } from './live';

/** Le premier pas à l'intérieur ; et l'allure d'une famille en visite, en pixels par seconde. */
export const DOORSTEP = 40;
const PACE = 76;
/** Son Pokémon trotte sans jamais se laisser distancer. */
const RUN = 150;
/** Une épaule contre l'autre, et la hauteur de ce qui s'envole au-dessus des têtes. */
export const SHOULDER = 22;
export const HEAD = 44;
/** On part par où va ce premier bout de chemin. */
const STEP = 12;
/** D'autres gens approchent : on se met à la file. */
const MEETING = 90;

/** Les deux personnes marchent ensemble jusqu'au bout de ce trajet ; `pet` : leur Pokémon marche devant, et s'arrête au bout avant elles. */
export function* march(live: Live, duo: Duo, route: readonly Point[], { pet, lead = 0, isGoing = () => true }: { pet?: Actor; lead?: number; isGoing?: () => boolean } = {}): Action {
  const { partings } = live.world;
  const end = lengthOf(route) - lead;
  const [from, to] = [pointAt(route, 0), pointAt(route, STEP)];
  duo.setOff(from, to);
  const [first] = duo.people;
  // Qui ouvre la marche a parfois un pas d'avance.
  const ahead = ((first.x - from.x) * (to.x - from.x) + (first.y - from.y) * (to.y - from.y)) / (distance(from, to) || 1);
  for (let at = clamp(ahead, 0, end); at < end && isGoing(); ) {
    at = Math.min(end, at + PACE * live.dt);
    const isMeeting = partings.people.some((other) => !duo.people.includes(other) && other.isWalking && distance(other, first) < MEETING);
    const isOnRoad = [at, at + GATEWAY].some((far) => !partings.isInside(pointAt(route, far)));
    duo.advance({ route, at, pace: PACE, isMeeting, isOnRoad }, live.dt);
    if (pet) trot(pet, pointAt(route, at + lead), RUN, live.dt);
    yield;
  }
  for (const person of duo.people) Object.assign(person, { isWalking: false, stride: 0 });
}

/** Chacun rejoint sa place, puis regarde par là. */
export function* gather(live: Live, duo: Duo, places: readonly Point[], focus: () => Point): Action {
  // Qui est à gauche va à gauche : personne ne se croise. Qui vient sans personne prend la place la plus proche.
  const [first, second] = duo.people;
  const [left, right] = [...places].sort((a, b) => a.x - b.x) as [Point, Point];
  const isLeft = second ? first.x <= second.x : distance(first, left) <= distance(first, right);
  const own = isLeft ? [left, right] : [right, left];
  for (let time = 0; time < 1.6 && duo.people.some((person, i) => distance(person, own[i]!) > 0.5); time += live.dt) {
    duo.gather(own, PACE, live.dt);
    yield;
  }
  for (const person of duo.people) {
    Object.assign(person, { isWalking: false, stride: 0 });
    live.look(person, focus());
  }
}

export const halt = (actor: Actor): void => void Object.assign(actor, { vx: 0, vy: 0 });

/** Le chemin le plus court, en contournant ce qui gêne. */
export const pathTo = (world: World, from: Point, to: Point): Point[] => [{ x: from.x, y: from.y }, ...(world.terrain.findPath(from, to) ?? []), to];

/** La porte de l'enfant d'à côté, à partir du pied de sa maison ; et la route, juste devant. */
const HOME = { door: { x: -30, y: -5 }, lane: 27, seconds: 0.3 } as const;

/** De chez l'enfant d'à côté jusque devant le portail. */
function fromHome({ decor, partings: { gate, road } }: World): Point[] {
  const house = decor.find(({ def }) => def.id === 'hamlet_child');
  const x = (gate?.x ?? road.x) - 2;
  if (!house) return [{ x, y: road.y }];
  const [door, lane] = [{ x: house.x + HOME.door.x, y: house.y + HOME.door.y }, house.y + HOME.lane];
  return [door, { x: door.x + 14, y: lane }, { x: x - 16, y: lane }, { x, y: lane - 28 }];
}

/** L'enfant d'à côté sort de chez lui ; `way` : son chemin jusque devant le portail. */
export function leaveHome(live: Live, row: number, pace: number): { child: Walker; way: Action } {
  const [door, ...rest] = fromHome(live.world) as [Point, ...Point[]];
  const child = live.person(row, door, rest.length > 0 ? 0 : 4);
  if (rest.length > 0) {
    child.opacity = 0;
    live.aside(cross(live, child, 0, 1));
  }
  return { child, way: live.walk(child, pace, rest, true) };
}

/** Il rentre chez lui, et referme derrière lui. */
export function* goHome(live: Live, child: Walker, pace: number): Action {
  const [door, ...rest] = fromHome(live.world) as [Point, ...Point[]];
  yield* live.walk(child, pace, [...rest.reverse(), door], true);
  if (rest.length > 0) yield* cross(live, child, 1, 0);
}

/** Passer une porte : on apparaît sur le seuil, ou l'on y disparaît. */
export function* cross(acting: Acting, who: Walker | Actor, from: number, to: number): Action {
  yield* acting.during(HOME.seconds, (t) => (who.opacity = from + (to - from) * t));
  if (to === 1) who.opacity = undefined;
}
