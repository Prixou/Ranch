import { steer, WINDING } from '../assets/pmd';
import { clamp, distance, lerp } from '../core/math';
import type { Point } from '../core/types';
import type { Actor } from './actor';
import type { Walker } from './partings';
import type { World } from './world';

/** Dans les virages, elles se tournent peu à peu : la seconde personne ne court pas d'un côté à l'autre. */
const STEERING = 7;
/** Écart entre deux personnes, de front et l'une derrière l'autre. */
export const BESIDE = 21;
const BEHIND = 7;
const ELBOWS = 15;
/** On s'écarte de l'autre à cette allure, au plus : un pas de côté, pas un bond. */
const SIDESTEP = 60;
/** Quand le chemin est étroit, ou que d'autres arrivent en face, on se met à la file, et chacun tient sa droite. */
const RANGE = { ahead: 18, aside: 9, seconds: 0.35, again: 0.9 } as const;
/** Pour ne pas se laisser distancer, chacun marche un peu plus vite que le groupe, la seconde personne surtout. */
const CATCH_UP = [1.25, 1.5] as const;
/** En dessous de cette allure, on ne marche plus : on est arrivé. */
const SLOWEST = 5;
/** Pour un pas ou deux, on ne se retourne pas. */
const NEARLY = 6;

/** Où elles en sont : leur trajet, ce qu'en a déjà fait la première personne, et leur allure. */
export interface Course {
  route: readonly Point[];
  at: number;
  pace: number;
  /** Elles reprennent le trajet à l'envers. */
  isBack?: boolean;
  /** De quel côté marche la seconde personne ; sinon, toujours du même côté du chemin, à l'aller comme au retour : de l'autre, il y a un buisson. */
  side?: number;
  /** D'autres arrivent en face. */
  isMeeting?: boolean;
  /** Sur la route, hors du ranch, on marche où l'on veut. */
  isOnRoad?: boolean;
}

/** Deux personnes qui marchent ensemble : côte à côte, ou à la file quand le passage est étroit. */
export class Duo {
  readonly people: readonly [Walker, Walker];
  /** Où elles vont, lissé d'un virage à l'autre. */
  private readonly heading: Point = { x: 0, y: -1 };
  /** De front, 1 ; à la file, 0. Et combien elles s'écartent pour laisser passer quelqu'un. */
  private abreast = 1;
  private aside = 0;
  /** Secondes avant de se remettre côte à côte, une fois le passage étroit franchi. */
  private narrow = 0;

  constructor(
    private readonly world: World,
    people: readonly Walker[],
  ) {
    this.people = people as [Walker, Walker];
  }

  /** Un pas de plus sur leur trajet. */
  advance({ route, at, pace, isBack = false, side = isBack ? -1 : 1, isMeeting = false, isOnRoad = false }: Course, dt: number): void {
    const { people, heading } = this;
    const { terrain } = this.world;
    const here = pointAt(route, at);
    const ahead = pointAt(route, at + (isBack ? -8 : 8));
    const norm = distance(here, ahead) || 1;
    const turn = Math.min(1, STEERING * dt);
    heading.x += ((ahead.x - here.x) / norm - heading.x) * turn;
    heading.y += ((ahead.y - here.y) / norm - heading.y) * turn;
    const beside = { x: here.x - heading.y * BESIDE * side - heading.x * BEHIND, y: here.y + heading.x * BESIDE * side * 0.8 - heading.y * BEHIND };
    const hasRoom = isOnRoad || [0, RANGE.ahead].every((far) => terrain.isWalkable(beside.x + heading.x * far, beside.y + heading.y * far));
    this.narrow = hasRoom && !isMeeting ? this.narrow - dt : RANGE.again;
    this.abreast = approach(this.abreast, this.narrow > 0 ? 0 : 1, dt / RANGE.seconds);
    this.aside = approach(this.aside, isMeeting ? 1 : 0, dt / RANGE.seconds);
    const { shift } = this;
    for (const [i, person] of people.entries()) {
      // La seconde personne marche à côté de la première, un rien en retrait ; s'il n'y a pas la place, derrière.
      const file = i === 0 ? here : pointAt(route, at + (isBack ? 1 : -1) * BESIDE);
      const spot = i === 0 ? here : { x: lerp(file.x, beside.x, this.abreast), y: lerp(file.y, beside.y, this.abreast) };
      step(person, { x: spot.x + shift.x, y: spot.y + shift.y }, pace * CATCH_UP[i === 0 ? 0 : 1], dt, heading);
    }
    this.keepApart(dt);
  }

  /** Arrivées, chacune va à sa place. */
  gather(places: readonly Point[], pace: number, dt: number): void {
    for (const [i, person] of this.people.entries()) step(person, places[i] ?? person, pace * CATCH_UP[i === 0 ? 0 : 1], dt);
    this.keepApart(dt);
  }

  /** De combien elles se sont écartées pour laisser passer quelqu'un. */
  get shift(): Point {
    return { x: -this.heading.y * RANGE.aside * this.aside, y: this.heading.x * RANGE.aside * this.aside };
  }

  /** Longueur de leur petite file : qui les suit laisse cette place à la seconde personne. */
  get tail(): number {
    return BESIDE * (1 - this.abreast);
  }

  /** Le côté où se tient déjà la seconde personne quand on part par là : elle n'a pas à passer derrière la première. */
  sideFor(route: readonly Point[]): 1 | -1 {
    const [first, second] = this.people;
    const [from, to] = [pointAt(route, 0), pointAt(route, 12)];
    return -(to.y - from.y) * (second.x - first.x) + (to.x - from.x) * (second.y - first.y) >= 0 ? 1 : -1;
  }

  /** Personne ne marche sur les pieds de l'autre. */
  private keepApart(dt: number): void {
    const [first, second] = this.people;
    const gap = distance(first, second);
    if (gap >= ELBOWS) return;
    const push = Math.min((ELBOWS - gap) * Math.min(1, dt * 9), SIDESTEP * dt) / Math.max(gap, 0.1);
    const [ax, ay] = gap > 0.1 ? [second.x - first.x, second.y - first.y] : [0.1, 0];
    Object.assign(second, { x: second.x + ax * push, y: second.y + ay * push });
  }
}

const approach = (from: number, to: number, by: number): number => from + clamp(to - from, -by, by);

/** Fait un pas vers ce point ; `heading` : où va le groupe, pour que chacun regarde devant lui. */
function step(person: Walker, target: Point, speed: number, dt: number, heading?: Point): void {
  const gap = distance(person, target);
  const move = Math.min(gap, speed * dt);
  person.isWalking = move > SLOWEST * dt;
  if (gap < 0.01) return;
  const [dx, dy] = [((target.x - person.x) / gap) * move, ((target.y - person.y) / gap) * move];
  // À tout petits pas, on regarde toujours du même côté.
  if (move > speed * dt * 0.25 && (heading || gap > NEARLY)) person.direction8 = steer(person.direction8, dx / move + (heading?.x ?? 0), dy / move + (heading?.y ?? 0), WINDING);
  person.stride = person.isWalking ? person.stride + move : 0;
  person.x += dx;
  person.y += dy;
}

/** Leur Pokémon, qui marche avec elles sans rien décider : un pas vers ce point, et il regarde où il va. */
export function trot(actor: Actor, target: Point | null, speed: number, dt: number): void {
  const gap = target ? distance(actor, target) : 0;
  const move = Math.min(gap, speed * dt);
  const [dx, dy] = target && gap > 0.01 ? [((target.x - actor.x) / gap) * move, ((target.y - actor.y) / gap) * move] : [0, 0];
  Object.assign(actor, { x: actor.x + dx, y: actor.y + dy, vx: dx / dt, vy: dy / dt });
  if (actor.speed > SLOWEST) actor.faceMovement();
}

export const lengthOf = (route: readonly Point[]): number => route.slice(1).reduce((sum, point, i) => sum + distance(route[i]!, point), 0);

/** Le point du trajet à cette distance de son début. */
export function pointAt(route: readonly Point[], at: number): Point {
  let left = Math.max(0, at);
  for (let i = 1; i < route.length; i++) {
    const [from, to] = [route[i - 1]!, route[i]!];
    const gap = distance(from, to);
    if (left <= gap && gap > 0) return { x: from.x + ((to.x - from.x) * left) / gap, y: from.y + ((to.y - from.y) * left) / gap };
    left -= gap;
  }
  return route.at(-1)!;
}
