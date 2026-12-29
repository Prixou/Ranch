import { widthOf } from '../ai/leisure';
import { steer, twist, TWIST } from '../assets/pmd';
import { chance, clamp, distance, randomBetween } from '../core/math';
import type { Point } from '../core/types';
import type { Actor } from './actor';
import { ELBOWS, GATEWAY, lengthOf, pointAt, stretch, trot, type Duo } from './duo';
import type { Hideout } from './hideout';
import type { DecorInstance } from './things';
import type { World } from './world';

/** Allure d'une famille, en pixels par seconde ; elle presse le pas si le ranch est grand. */
const PACE = 72;
const LONGEST_WALK = 13;
/** Une famille s'arrête à cette distance de son Pokémon. */
export const REACH = 32;
/** Et de chaque côté de lui, aux retrouvailles ; sans la place, un peu plus en arrière. */
const STANDS = [{ far: 25, up: 3 }, { far: 20, up: 17 }, { far: 12, up: 25 }] as const;
const HELLO = 2.6;
/** Au départ, le Pokémon attend au plus autant de secondes que sa famille passe devant ; qui se tient de l'autre côté passe derrière lui, à cette distance. */
const PATIENCE = 1.4;
const BACK = 13;
/** On cherche au plus près sur un trajet, tous les tant de pixels. */
const FINE = 4;
/** En chemin, la famille s'arrête voir d'autres Pokémon : à quelle distance, et combien de temps. Parti trop loin entre-temps, on ne s'arrête plus pour lui. */
const GLANCE = { reach: 40, time: 1.7, gone: 110 } as const;
/** Il court rejoindre son inséparable, ou sa cachette. */
const RUN = 150;
/** Un pas entre deux inséparables, en plus de leur carrure. */
const SIDE_BY_SIDE = 6;
/** Derrière une autre famille, on s'arrête chaque fois ce temps-là, et pas plus longtemps que ça en tout, en secondes. */
const MANNERS = { pause: 0.5, patience: 5 } as const;
/** Caché, il ne tient pas en place : ce qui le couvre remue, toutes les tant de secondes. Au bout d'un moment, un « ! » dit où ; puis il se montre tout seul. */
const HIDING = { delay: 0.7, rustle: [1.7, 3], hint: 14, most: 45, joy: 0.55 } as const;
/** On fait quelques pas de son côté, on regarde partout, et l'on se tait. */
const SEARCH = { every: 4.4, near: 24, far: 66, deep: 22, pace: 58 } as const;
const GAZE = [6, 7, 0, 1, 2, 3, 0, 5] as const;
const TURN = 1.1;
const DOT = 0.4;
/** Au-dessus de leurs têtes. */
const HEAD = 44;

/** Un Pokémon qui s'en va, et le bout de chemin qu'il fait de son côté : jusqu'à son inséparable, ou jusqu'à sa cachette. */
interface Pet {
  readonly actor: Actor;
  way: readonly Point[];
  at: number;
  /** Au départ, il se glisse derrière sa famille quand elle a dépassé cet endroit du trajet, le plus proche de lui ; ensuite, il la suit. */
  join: number;
  isFollowing: boolean;
}

/** Sa dernière partie de cache-cache. */
interface Hiding extends Hideout {
  isIn: boolean;
  isFound: boolean;
  /** Secondes passées à le chercher ; avant de partir ou de revenir ; et avant que ça remue. */
  time: number;
  pause: number;
  next: number;
}

/** Une famille et le Pokémon qu'on lui confie : elle vient, le retrouve, et ils s'en vont. */
export class Party {
  phase: 'waiting' | 'coming' | 'looking' | 'searching' | 'greeting' | 'leaving' = 'waiting';
  route: readonly Point[];
  length: number;
  /** Ceux que l'on va voir en chemin, et à quelle distance du départ. */
  visits: { at: number; friend: Actor }[] = [];
  /** Chemin parcouru par la première personne, depuis le bout du chemin. */
  at = 0;
  /** Secondes dans cette phase ; négatif : son tour n'est pas encore venu. */
  time = 0;
  private hiding: Hiding | null = null;
  /** Secondes d'arrêt qui restent derrière une autre famille, et depuis combien de temps elle nous retient. */
  private pause = 0;
  private held = 0;
  /** Où chacun se tient pour les retrouvailles. */
  private around: readonly Point[] = [];
  /** Où chacun va regarder ensuite. */
  private corners: Point[] = [];
  /** Où ils se tiennent déjà, s'ils sont là. */
  private readonly places: readonly Point[];
  private readonly pets: readonly Pet[];

  constructor(
    private readonly world: World,
    /** Celui que l'on a choisi, et son inséparable s'il en a un. */
    readonly actors: readonly Actor[],
    readonly duo: Duo,
    /** Du bout du chemin jusqu'au Pokémon, par le plus court. */
    readonly direct: readonly Point[],
    /** Elle est déjà là : elle a choisi sur place. */
    readonly isHere: boolean,
  ) {
    this.route = direct;
    this.length = lengthOf(direct);
    this.places = duo.people.map(({ x, y }) => ({ x, y }));
    this.pets = actors.map((actor, i) => ({ actor, way: i > 0 ? this.wayBeside(actor) : isHere ? this.wayTo(actor, this.meeting) : [{ x: actor.x, y: actor.y }], at: 0, join: 0, isFollowing: false }));
  }

  /** Où il attend sa famille. */
  get meeting(): Point {
    return this.direct.at(-1)!;
  }

  /** On la voit : elle est en chemin, ou déjà au ranch. */
  get isShown(): boolean {
    return this.isHere || this.phase !== 'waiting';
  }

  /** Elle est en chemin, même si elle attend un instant que la voie soit libre. */
  get isMoving(): boolean {
    return this.phase === 'coming' || this.phase === 'leaving';
  }

  /** Elle marche vers le portail, et non vers son Pokémon. */
  get isLeaving(): boolean {
    return this.phase === 'leaving';
  }

  get isGone(): boolean {
    return this.isLeaving && this.at <= -this.queue;
  }

  /** Les au revoir sont dits : elle se met en route dans autant de secondes ; si elle est déjà là, c'est lui qui accourt. */
  begin(delay: number, hideout: Hideout | null): void {
    Object.assign(this, { phase: 'coming', time: this.isHere ? 0 : -delay });
    const [actor] = this.actors as [Actor];
    if (this.isHere) {
      this.world.emote(actor, 'surprise');
      actor.hop(130);
    }
    if (!hideout) return;
    this.hiding = { ...hideout, isIn: false, isFound: false, time: 0, pause: HIDING.delay, next: randomBetween(...HIDING.rustle) };
    this.pets[0]!.way = hideout.way;
    this.world.emote(actor, 'music', 2);
  }

  /** `isMeeting` : d'autres gens arrivent en face ; `isTailing` : une autre famille marche juste devant. */
  update(dt: number, isMeeting: boolean, isTailing: boolean): void {
    this.time += dt;
    if (this.time < 0) return this.lead(null, dt);
    const { duo, visits } = this;
    const pace = this.pace;
    if (this.phase === 'coming' && visits[0] && !this.isAround(visits[0])) this.skip();
    const isHeld = this.isHeld(isTailing, dt);
    const step = isHeld ? 0 : pace * dt;
    const goal = Math.max(0, this.length - REACH);
    if (this.isHere && this.phase === 'coming') {
      if (this.isThere) this.greet();
    } else if (this.phase === 'coming') {
      const next = visits[0];
      this.at = Math.min(goal, next?.at ?? goal, this.at + step);
      if (next && this.at === next.at) this.look(next.friend);
      else if (this.at === goal) {
        if (this.isThere) this.greet();
        else this.search();
      }
    } else if (this.phase === 'looking' && this.time > GLANCE.time) {
      visits.shift();
      this.phase = 'coming';
      duo.setOff(pointAt(this.route, this.at), pointAt(this.route, this.at + 12));
    } else if (this.phase === 'searching' && this.isThere) this.greet();
    else if (this.phase === 'greeting' && this.time > HELLO) this.leave();
    else if (this.phase === 'leaving') this.at = Math.max(-this.queue, this.at - step);

    const { route, at, phase } = this;
    const { partings } = this.world;
    const [actor] = this.actors as [Actor];
    const isWaiting = this.isHere && phase !== 'leaving';
    // Au moment des retrouvailles, on l'entoure sans le cacher ; s'ils l'attendaient sur place, ils ne bougent pas.
    if (isWaiting) duo.gather(this.places, pace, dt);
    else if (phase === 'greeting') duo.gather(this.around, pace, dt);
    else if (phase === 'searching') this.wonder(dt);
    // Derrière quelqu'un, on s'arrête net ; face à quelqu'un, on se range pour le laisser passer.
    else if (isHeld && !isMeeting) duo.stand();
    else {
      const isOnRoad = !partings.isInside(pointAt(route, this.isLeaving ? at - GATEWAY : at));
      duo.advance({ route, at, pace, end: visits[0]?.at ?? goal, isBack: this.isLeaving, isMeeting, isOnRoad, isStopped: phase === 'looking' }, dt);
    }
    const seen = isWaiting || phase === 'greeting' ? actor : phase === 'looking' ? visits[0]!.friend : null;
    if (seen) this.face(seen, dt);
    // Il les laisse passer devant, tous les deux, avant de les suivre.
    const [leader] = duo.people;
    const gap = distance(leader, actor);
    const isBehind = this.isLeaving && (this.time > PATIENCE || duo.people.every((person) => distance(person, leader) < gap));
    this.lead(isBehind ? at + REACH + duo.tail : null, dt);
  }

  // ── La famille ─────────────────────────────────────────────────────────────

  private get pace(): number {
    return Math.max(PACE, lengthOf(this.direct) / LONGEST_WALK);
  }

  /** Une autre famille est juste devant : on s'arrête un instant pour la laisser filer, mais on ne l'attend pas indéfiniment. */
  private isHeld(isTailing: boolean, dt: number): boolean {
    if (!isTailing) this.held = 0;
    else if (this.held < MANNERS.patience) this.pause = MANNERS.pause;
    this.pause -= dt;
    if (this.pause > 0) this.held += dt;
    return this.pause > 0;
  }

  /** Celui qu'elle va voir est encore par là. */
  private isAround({ friend, at }: Party['visits'][number]): boolean {
    return this.world.actors.includes(friend) && distance(friend, pointAt(this.route, at)) < GLANCE.gone;
  }

  /** Il est parti plus loin : d'ici, elle va droit à la suite, sans passer par sa place vide. */
  private skip(): void {
    const { route, at, visits, length, world } = this;
    const here = pointAt(route, at);
    if (!world.partings.isInside(here)) return;
    visits.shift();
    const to = visits[0]?.at ?? length;
    const path = world.terrain.findPath(here, pointAt(route, to));
    if (!path) return;
    const more = lengthOf([here, ...path]) - (to - at);
    this.route = [...stretch(route, 0, at), ...path, ...stretch(route, to, length).slice(1)];
    this.length += more;
    for (const visit of visits) visit.at += more;
  }

  /** Elle s'arrête voir un autre Pokémon ; s'il dort, on le regarde sans le réveiller. */
  private look(friend: Actor): void {
    Object.assign(this, { phase: 'looking', time: 0 });
    if (friend.mood !== 'sleep') {
      friend.hop(90);
      this.world.emote(friend, 'music', 2);
    }
    this.world.emoteAt(this.duo.people.at(-1)!, HEAD, 'heart', 1);
  }

  private greet(): void {
    Object.assign(this, { phase: 'greeting', time: 0, around: this.spotsAround() });
    for (const [i, actor] of this.actors.entries()) {
      actor.mood = 'happy';
      actor.hop(120 - i * 25);
      this.world.emote(actor, 'heart', 5);
    }
    for (const person of this.duo.people) {
      person.dots = undefined;
      if (this.isHere) this.world.emoteAt(person, HEAD, 'heart', 2);
    }
    this.world.playSound('pet');
  }

  /** Qui arrive par la gauche se tient à gauche : personne ne se croise. Contre une clôture, ou près d'une autre famille, on se met un peu derrière lui, jamais sur quelqu'un. */
  private spotsAround(): Point[] {
    const { people } = this.duo;
    const { terrain, partings } = this.world;
    const xs = this.actors.map(({ x }) => x);
    const { y } = this.actors[0]!;
    const [first, second = this.actors[0]!] = people;
    const beside = (side: number): Point[] => STANDS.map(({ far, up }) => ({ x: (side < 0 ? Math.min(...xs) : Math.max(...xs)) + side * far, y: y - up }));
    const spots: Point[] = [];
    for (const [i, person] of people.entries()) {
      const side = first.x <= second.x === (i === 0) ? -1 : 1;
      const isFree = (spot: Point): boolean => terrain.isWalkable(spot.x, spot.y) && terrain.isLineFree(this.meeting, spot) && partings.isFree(spot, this) && spots.every((other) => distance(other, spot) > ELBOWS);
      // Pas de place de son côté ? De l'autre, un peu en arrière ; sinon, on reste où l'on est.
      spots.push([...beside(side), ...beside(-side).reverse()].find(isFree) ?? { x: person.x, y: person.y });
    }
    return spots;
  }

  /** On rentre : qui est le plus près du chemin ouvre la marche, de là où il se tient ; l'autre passe derrière le Pokémon et le rejoint. */
  private leave(): void {
    const { duo, direct, world } = this;
    const [actor] = this.actors as [Actor];
    const [road, inside] = direct as [Point, Point];
    const { x, y } = duo.leaderTo(pointAt(direct, lengthOf(direct) - REACH * 2));
    const way = [road, inside, ...(world.terrain.findPath(inside, { x, y }) ?? direct.slice(2)), { x, y }];
    const at = lengthOf(way);
    Object.assign(this, { phase: 'leaving', time: 0, at, route: [...way, { x: actor.x, y: actor.y - BACK }] });
    duo.setOff(pointAt(way, at), pointAt(way, at - 12));
    for (const pet of this.pets) {
      pet.actor.mood = 'idle';
      pet.join = nearestOn(way, pet.actor);
    }
  }

  // ── Le Pokémon ─────────────────────────────────────────────────────────────

  /** Ce qui reste à parcourir quand la première personne est au bout du chemin : tout le monde doit avoir quitté l'image. */
  private get queue(): number {
    return this.duo.tail + this.gap;
  }

  /** De l'un à l'autre, quand ils marchent ou attendent ensemble. */
  private get gap(): number {
    const [first, second] = this.actors;
    return second ? (widthOf(this.world, first!) + widthOf(this.world, second)) * 0.4 + SIDE_BY_SIDE : 0;
  }

  /** De là où il est jusqu'à côté de son inséparable. */
  private wayBeside(actor: Actor): Point[] {
    const { x, y } = this.meeting;
    const side = Math.sign(actor.x - x) || 1;
    return this.wayTo(actor, this.world.terrain.nearestWalkable({ x: x + side * this.gap, y }));
  }

  private wayTo(actor: Actor, spot: Point): Point[] {
    const { terrain } = this.world;
    return [{ x: actor.x, y: actor.y }, ...(terrain.findPath(terrain.nearestWalkable(actor), spot) ?? []), spot];
  }

  /** Chacun attend, court de son côté, ou les suit : `trail` est la place du premier sur la route du départ. */
  private lead(trail: number | null, dt: number): void {
    this.hide(dt);
    const [person] = this.duo.people;
    const { shift } = this.duo;
    for (const [i, pet] of this.pets.entries()) {
      const { actor } = pet;
      const place = (trail ?? Infinity) + i * this.gap;
      pet.isFollowing ||= place <= pet.join;
      if (pet.isFollowing && trail !== null) {
        const { x, y } = pointAt(this.route, place);
        trot(actor, { x: x + shift.x, y: y + shift.y }, this.pace * 1.4, dt);
      } else if (pet.way.length > 1 && !(this.isHere && this.phase === 'waiting')) this.run(pet, dt);
      else trot(actor, null, 0, dt);
      const isTucked = this.hiding?.isIn && !this.hiding.isFound && i === 0;
      if (isTucked) Object.assign(actor, { direction8: 0, direction: 'down' });
      else if (actor.speed <= 5 && this.isShown) actor.face(person);
      // Son petit bond de joie retombe tout seul.
      if (!actor.isGrounded || actor.vz > 0) {
        actor.vz -= 520 * dt;
        actor.z = Math.max(0, actor.z + actor.vz * dt);
        if (actor.z === 0) actor.vz = 0;
      }
      actor.animate(dt, 0);
    }
  }

  /** Il suit son bout de chemin, dans un sens ou dans l'autre. */
  private run(pet: Pet, dt: number): void {
    const { hiding } = this;
    const isBack = hiding !== null && hiding.isFound && pet === this.pets[0];
    if (hiding && pet === this.pets[0] && (hiding.pause -= dt) > 0) return trot(pet.actor, null, 0, dt);
    const goal = isBack ? 0 : lengthOf(pet.way);
    pet.at += clamp(goal - pet.at, -RUN * dt, RUN * dt);
    trot(pet.actor, pointAt(pet.way, pet.at), RUN * 1.4, dt);
  }

  // ── Une dernière partie de cache-cache ─────────────────────────────────────

  /** Il est là où sa famille l'attend. */
  private get isThere(): boolean {
    const [pet] = this.pets as [Pet];
    return this.isHere ? pet.at >= lengthOf(pet.way) : !this.hiding || (this.hiding.isFound && pet.at <= 0);
  }

  /** Elle arrive, et il n'y a personne. */
  private search(): void {
    Object.assign(this, { phase: 'searching', time: 0 });
    const { world, duo, actors } = this;
    if (this.hiding?.isFound) return;
    for (const person of duo.people) world.emoteAt(person, HEAD, 'surprise');
    world.announceHiding(actors[0]!, this.meeting);
  }

  /** Elle cherche des yeux, et fait quelques pas ; dès qu'il se montre, elle ne regarde plus que lui. */
  private wonder(dt: number): void {
    const { hiding, time, duo } = this;
    const { people } = duo;
    const [actor] = this.actors as [Actor];
    if (hiding?.isFound) this.corners = people.map(({ x, y }) => ({ x, y }));
    else if (this.corners.length === 0 || Math.floor(time / SEARCH.every) !== Math.floor((time - dt) / SEARCH.every)) this.corners = this.nextCorners();
    duo.gather(this.corners, SEARCH.pace, dt);
    if (hiding?.isFound) {
      for (const person of people) person.dots = undefined;
      return this.face(actor, dt);
    }
    if (time > TURN) people[0].dots = Math.floor((time - TURN) / DOT) % 4;
    if (!this.isBeat(dt)) return;
    for (const [i, person] of people.entries()) if (!person.isWalking) person.direction8 = twist(person.direction8, GAZE[(Math.floor((time + i * TURN * 0.5) / TURN) + i * 3) % GAZE.length]!);
  }

  /** Ils se tournent peu à peu vers là. */
  private face({ x, y }: Point, dt: number): void {
    if (!this.isBeat(dt)) return;
    for (const person of this.duo.people) if (!person.isWalking) person.direction8 = twist(person.direction8, steer(person.direction8, x - person.x, y - person.y));
  }

  /** C'est le moment de tourner la tête d'un cran. */
  private isBeat(dt: number): boolean {
    return Math.floor(this.time / TWIST) !== Math.floor((this.time - dt) / TWIST);
  }

  /** Chacun cherche de son côté, autour de l'endroit où il aurait dû être. */
  private nextCorners(): Point[] {
    const { terrain } = this.world;
    const { people } = this.duo;
    const { x, y } = this.meeting;
    const leftmost = Math.min(...people.map((person) => person.x));
    return people.map((person) => {
      const side = person.x === leftmost ? -1 : 1;
      const spots = Array.from({ length: 12 }, () => ({ x: x + side * randomBetween(SEARCH.near, SEARCH.far), y: y + randomBetween(-SEARCH.deep, SEARCH.deep) }));
      return spots.find((spot) => terrain.isWalkable(spot.x, spot.y) && terrain.isLineFree(person, spot)) ?? terrain.nearestWalkable({ x: x + side * SEARCH.near, y });
    });
  }

  /** Caché, il se trahit de temps en temps, et se montre si personne ne le trouve. */
  private hide(dt: number): void {
    const { hiding, world } = this;
    if (!hiding || hiding.isFound) return;
    const { decor } = hiding;
    const [pet] = this.pets as [Pet];
    if (!hiding.isIn) {
      if (pet.at < lengthOf(pet.way)) return;
      hiding.isIn = true;
      this.rustle(decor);
      world.care = { actors: [], petted: () => undefined, isTarget: (point) => this.isAt(point), tapped: () => this.find() };
    }
    if (this.phase === 'searching') hiding.time += dt;
    if ((hiding.next -= dt) < 0) {
      hiding.next = randomBetween(...HIDING.rustle);
      this.rustle(decor);
      if (chance(0.6)) pet.actor.hop(75);
    }
    const { x, y } = world.boundsOf(decor.def, decor);
    if (hiding.time > HIDING.hint) world.hint = { x: decor.x, y: Math.min(y, pet.actor.y - world.headHeight(pet.actor)) - 4 };
    if (hiding.time > HIDING.most || !world.decor.includes(decor) || !Number.isFinite(x)) this.find();
  }

  private rustle(decor: DecorInstance): void {
    decor.rustle = 0.45;
    this.world.playSound('rustle', randomBetween(0.9, 1.15), 0.4);
  }

  /** L'a-t-on touché, lui ou ce qui le cache ? */
  private isAt(point: Point): boolean {
    const { hiding, world } = this;
    const [actor] = this.actors as [Actor];
    if (!hiding) return false;
    const half = Math.max(12, widthOf(world, actor) / 2);
    return world.isDrawnAt(hiding.decor.def, hiding.decor, point) || (Math.abs(point.x - actor.x) < half && point.y < actor.y + 4 && point.y > actor.y - world.headHeight(actor) - 6);
  }

  /** Trouvé ! Il bondit, et court retrouver sa famille. */
  private find(): void {
    const { hiding, world } = this;
    if (!hiding || hiding.isFound) return;
    Object.assign(hiding, { isFound: true, pause: HIDING.joy });
    world.care = world.hint = null;
    this.rustle(hiding.decor);
    const [actor] = this.actors as [Actor];
    world.emote(actor, 'surprise');
    world.emote(actor, 'music', 3);
    actor.hop(150);
    world.playSound('pet', 1.2);
    if (this.phase === 'searching') for (const person of this.duo.people) world.emoteAt(person, HEAD, 'heart', 2);
  }
}

/** L'endroit du trajet le plus proche de ce point, compté depuis son début. */
function nearestOn(route: readonly Point[], point: Point): number {
  const spots = Array.from({ length: Math.ceil(lengthOf(route) / FINE) + 1 }, (_, i) => i * FINE);
  return spots.reduce((best, at) => (distance(pointAt(route, at), point) < distance(pointAt(route, best), point) ? at : best), 0);
}
