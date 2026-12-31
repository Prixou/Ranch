import { steer, WINDING } from '../assets/directions';
import { clamp, distance, lerp } from '../core/math';
import type { Point } from '../core/types';
import type { Actor } from './actor';
import type { Walker } from './partings';
import type { World } from './world';

/** Dans les virages, elles se tournent peu à peu : la seconde personne ne court pas d'un côté à l'autre. */
const STEERING = 7;
/** Écart entre deux personnes, de front et l'une derrière l'autre. */
const BESIDE = 21;
const BEHIND = 7;
export const ELBOWS = 15;
/** En partant, on voit de loin que le portail est ouvert : on y passe côte à côte. */
export const GATEWAY = 44;
/** Quand le chemin est étroit, ou que d'autres arrivent en face, on se met à la file, et chacun tient sa droite. */
const RANGE = { ahead: 18, aside: 9, seconds: 0.35, again: 0.9 } as const;
/** Pour ne pas se laisser distancer, chacun marche un peu plus vite que le groupe, la seconde personne surtout. */
const CATCH_UP = [1.25, 1.5] as const;
/** En dessous de cette allure, on ne marche plus : on est arrivé. */
const SLOWEST = 5;
/** Pour un pas ou deux, on ne se retourne pas ; ni on ne change qui ouvre la marche. */
const NEARLY = 6;
/** On se tourne une fois sûr de soi, au bout d'autant de secondes. */
const SURE = 0.04;
/** L'autre est juste en face : on penche un peu d'un côté, pour ne pas rester nez à nez. */
const LEAN = 0.1;

/** Où elles en sont : leur trajet, ce qu'en a déjà fait la première personne, et leur allure. */
export interface Course {
  route: readonly Point[];
  at: number;
  pace: number;
  /** Le prochain arrêt, sur ce trajet : on ne se tourne pas déjà vers la suite. */
  end?: number;
  /** Elles reprennent le trajet à l'envers. */
  isBack?: boolean;
  /** D'autres arrivent en face. */
  isMeeting?: boolean;
  /** Au portail et sur la route, on marche où l'on veut, chacun de son côté du chemin. */
  isOnRoad?: boolean;
  /** Elles se sont arrêtées pour regarder : chacune reste à sa place. */
  isStopped?: boolean;
}

/** Deux personnes qui marchent ensemble : côte à côte, ou à la file quand le passage est étroit. Quelqu'un peut aussi venir sans personne. */
export class Duo {
  /** Qui ouvre la marche, puis qui l'accompagne. */
  people: readonly [Walker, ...Walker[]];
  /** Où elles vont, lissé d'un virage à l'autre ; et de quel côté marche la seconde personne. */
  private readonly heading: Point = { x: 0, y: -1 };
  private side: 1 | -1 = 1;
  /** De front, 1 ; à la file, 0. Et combien elles s'écartent pour laisser passer quelqu'un. */
  private abreast = 1;
  private aside = 0;
  /** Sur la route, le milieu du chemin passe entre les deux. */
  private centred = 0;
  /** Secondes avant de se remettre côte à côte, une fois le passage étroit franchi. */
  private narrow = 0;

  constructor(
    private readonly world: World,
    people: readonly Walker[],
  ) {
    this.people = people as [Walker, ...Walker[]];
  }

  /** Un pas de plus sur leur trajet. */
  advance({ route, at, pace, end = Infinity, isBack = false, isMeeting = false, isOnRoad = false, isStopped = false }: Course, dt: number): void {
    const { people, heading } = this;
    const { terrain } = this.world;
    const here = pointAt(route, at);
    const ahead = pointAt(route, isBack ? at - 8 : Math.min(end, at + 8));
    const norm = distance(here, ahead);
    if (norm > 0.5) {
      const [x, y] = [(ahead.x - here.x) / norm, (ahead.y - here.y) / norm];
      const turn = Math.min(1, STEERING * dt);
      if (x * heading.x + y * heading.y < 0) this.setOff(here, ahead);
      else Object.assign(heading, { x: lerp(heading.x, x, turn), y: lerp(heading.y, y, turn) });
    }
    const { side } = this;
    const beside = { x: here.x - heading.y * BESIDE * side - heading.x * BEHIND, y: here.y + heading.x * BESIDE * side * 0.8 - heading.y * BEHIND };
    const hasRoom = isOnRoad || [0, RANGE.ahead].every((far) => terrain.isWalkable(beside.x + heading.x * far, beside.y + heading.y * far));
    this.narrow = hasRoom && !isMeeting ? this.narrow - dt : RANGE.again;
    const by = isStopped ? 0 : dt / RANGE.seconds;
    this.abreast = approach(this.abreast, this.narrow > 0 ? 0 : 1, by);
    this.aside = approach(this.aside, isMeeting ? 1 : 0, by);
    this.centred = approach(this.centred, isOnRoad && people.length > 1 ? 1 : 0, by);
    const { shift } = this;
    const middle = (BESIDE / 2) * side * this.centred * this.abreast;
    for (const [i, person] of people.entries()) {
      // La seconde personne marche à côté de la première, un rien en retrait ; s'il n'y a pas la place, derrière.
      const file = i === 0 ? here : pointAt(route, at + (isBack ? 1 : -1) * BESIDE);
      const place = i === 0 ? here : { x: lerp(file.x, beside.x, this.abreast), y: lerp(file.y, beside.y, this.abreast) };
      const spot = { x: place.x + shift.x + heading.y * middle, y: place.y + shift.y - heading.x * middle };
      step(person, spot, pace * CATCH_UP[i === 0 ? 0 : 1], dt, { heading, other: i === 0 ? undefined : people[0] });
    }
  }

  /** On s'arrête net, sans piétiner. */
  stand(): void {
    for (const person of this.people) Object.assign(person, { isWalking: false, stride: 0 });
  }

  /** Arrivées, chacune va à sa place. */
  gather(places: readonly Point[], pace: number, dt: number): void {
    for (const [i, person] of this.people.entries()) step(person, places[i] ?? person, pace * CATCH_UP[i === 0 ? 0 : 1], dt, { other: i === 0 ? undefined : this.people[0] });
  }

  /** De combien elles se sont écartées pour laisser passer quelqu'un. */
  get shift(): Point {
    return { x: -this.heading.y * RANGE.aside * this.aside, y: this.heading.x * RANGE.aside * this.aside };
  }

  /** Quelqu'un se trouve juste devant, à cette distance de l'une des deux. */
  hasInFront(someone: Point, reach: number): boolean {
    const { x, y } = this.heading;
    return this.people.some((person) => distance(person, someone) < reach && (someone.x - person.x) * x + (someone.y - person.y) * y > 0);
  }

  /** Elles marchent du même côté que ces deux-là, plutôt que de les croiser. */
  isAlong({ heading: { x, y } }: Duo): boolean {
    return this.heading.x * x + this.heading.y * y > 0;
  }

  /** Longueur de leur petite file : qui les suit laisse cette place à la seconde personne. */
  get tail(): number {
    return BESIDE * (1 - this.abreast);
  }

  /** Qui est le plus près de l'endroit où l'on va ouvre la marche. */
  leaderTo(goal: Point): Walker {
    const [first, second] = this.people;
    if (second && distance(second, goal) < distance(first, goal) - NEARLY) this.people = [second, first];
    return this.people[0];
  }

  /** Elles se remettent en route, ou font demi-tour, et se tournent d'emblée par là ; la seconde personne reste du côté où elle se tient déjà, sans faire le tour de la première. */
  setOff(from: Point, to: Point): void {
    const [first, second = first] = this.people;
    const gap = distance(from, to) || 1;
    Object.assign(this.heading, { x: (to.x - from.x) / gap, y: (to.y - from.y) / gap });
    this.side = (to.x - from.x) * (second.y - first.y) - (to.y - from.y) * (second.x - first.x) >= 0 ? 1 : -1;
  }
}

/** Ces gens arrivent côte à côte, au milieu du chemin. */
export const abreast = (rows: readonly number[], { x, y }: Point): (Point & { row: number })[] => rows.map((row, i) => ({ row, x: x + (i - (rows.length - 1) / 2) * BESIDE, y }));

const approach = (from: number, to: number, by: number): number => from + clamp(to - from, -by, by);

/** Fait un pas vers ce point ; `heading` : où va le groupe, pour que chacun regarde devant lui ; `other` : qui l'on contourne au passage. */
function step(person: Walker, target: Point, speed: number, dt: number, { heading, other }: { heading?: Point; other?: Point }): void {
  let [gapX, gapY] = [target.x - person.x, target.y - person.y];
  if (heading) {
    // Trop en avance, on attend : personne ne marche à reculons.
    const early = Math.min(0, gapX * heading.x + gapY * heading.y) / (heading.x ** 2 + heading.y ** 2 || 1);
    [gapX, gapY] = [gapX - heading.x * early, gapY - heading.y * early];
  }
  const gap = Math.hypot(gapX, gapY);
  const near = Math.min(1, (speed * dt) / Math.max(gap, 0.01));
  const [dx, dy] = around(person, [gapX * near, gapY * near], other, speed * dt);
  const move = Math.hypot(dx, dy);
  person.isWalking = move > SLOWEST * dt;
  // À tout petits pas, on regarde toujours du même côté.
  const wanted = move > speed * dt * 0.25 && (heading || gap > NEARLY) ? steer(person.direction8, dx / move + (heading?.x ?? 0), dy / move + (heading?.y ?? 0), WINDING) : person.direction8;
  person.doubt = wanted === person.direction8 ? 0 : (person.doubt ?? 0) + dt;
  if (person.doubt > SURE) Object.assign(person, { direction8: wanted, doubt: 0 });
  person.stride = person.isWalking ? person.stride + move : 0;
  person.x += dx;
  person.y += dy;
}

/** Personne ne marche sur les pieds de l'autre : trop près, ce pas longe le sien ; `most` : la longueur d'un pas. */
function around(person: Point, [dx, dy]: readonly [number, number], other: Point | undefined, most: number): readonly [number, number] {
  if (!other) return [dx, dy];
  const [x, y] = [person.x + dx - other.x, person.y + dy - other.y];
  if (Math.hypot(x, y) >= ELBOWS) return [dx, dy];
  const [ux, uy] = [x - y * LEAN || 1, y + x * LEAN];
  const norm = Math.hypot(ux, uy);
  const [awayX, awayY] = [other.x + (ux / norm) * ELBOWS - person.x, other.y + (uy / norm) * ELBOWS - person.y];
  const short = Math.min(1, most / Math.max(Math.hypot(awayX, awayY), 0.01));
  return [awayX * short, awayY * short];
}

/** Leur animal, qui marche avec elles sans rien décider : un pas vers ce point, et il regarde où il va. */
export function trot(actor: Actor, target: Point | null, speed: number, dt: number): void {
  const gap = target ? distance(actor, target) : 0;
  const move = Math.min(gap, speed * dt);
  const [dx, dy] = target && gap > 0.01 ? [((target.x - actor.x) / gap) * move, ((target.y - actor.y) / gap) * move] : [0, 0];
  Object.assign(actor, { x: actor.x + dx, y: actor.y + dy, vx: dx / dt, vy: dy / dt });
  if (actor.speed > SLOWEST) actor.faceMovement();
}

export const lengthOf = (route: readonly Point[]): number => route.slice(1).reduce((sum, point, i) => sum + distance(route[i]!, point), 0);

/** Ce bout de trajet, entre deux distances de son début. */
export function stretch(route: readonly Point[], from: number, to: number): Point[] {
  const corners = route.filter((_, i) => {
    const at = lengthOf(route.slice(0, i + 1));
    return at > from && at < to;
  });
  return [pointAt(route, from), ...corners, pointAt(route, to)];
}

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
