import { clamp, damp, distance, lerp, randomBetween, TAU } from '../../core/math';
import type { Point } from '../../core/types';
import type { Action } from '../../story/acting';
import { Course, gapOf, type Spot } from '../../story/course';
import type { Actor } from '../../world/actor';
import { twinkle, type Glimmer } from '../../world/glimmers';
import type { World } from '../../world/world';
import type { Live } from '../live';
import { explain, isClear, thank } from '../worries/worry';
import { BALL, COUNT, HEART, STAR, type Figure } from './figures';
import { crewOf, rendezvous } from './season';

/** Le dessin flotte au-dessus de la mare : à cette distance de son milieu, à cette hauteur, et son rayon. */
const SKY = { y: 38, z: 66, size: 54 } as const;
/** Muciole trace la moitié gauche du cœur, Lumivole l'autre ; ils se tiennent ensuite de chaque côté. */
const LEADERS = [
  { species: 'pokemon_0313', side: -1 },
  { species: 'pokemon_0314', side: 1 },
] as const;
const POST = { x: 98, y: 36, z: 58 } as const;
/** Leur vol, en secondes : l'arrivée, leur moitié du cœur, puis leur place, à cette distance de sa fin. */
const FLIGHT = { arrive: 4.4, draw: 2.6, rest: 1.3, last: 78 } as const;
/** Ils viennent d'au moins aussi loin, hors de l'image, et repartent à cette allure. */
const AFAR = 380;
const LEAVE = 210;
/** Les lucioles les suivent à la file : la distance de la première, et l'écart entre deux. */
const FILE = { first: 17, gap: 9 } as const;
const GLOW = 13;
/** Les places du cœur, dans l'ordre où chacun passe devant ; celles qui se perdent en route y laissent des trous. */
const HALVES = [Array.from({ length: COUNT / 2 + 1 }, (_, i) => i), Array.from({ length: COUNT / 2 - 1 }, (_, i) => COUNT - 1 - i)] as const;
const HOLES: readonly number[] = [4, 8, 12, 17, 22, 26];
/** Une luciole perdue se touche dans ce rayon ; elles sont assez loin les unes des autres, et de ceux qui regardent. */
const TOUCH = 27;
const APART = { lights: 46, seats: 42 } as const;
/** Autour de la rive : l'angle, à partir du plus près de nous, et la distance de l'eau. */
const MEADOW = { angles: [12, -14, 36, -38, 25, -26, 47, -48, 57, -58, 0], away: [46, 68, 90, 30], wide: 132 } as const;
const SEATS = { angles: [0, 27, -27, 52, -52], away: 13 } as const;
/** Personne ne les ramène : au bout de ce temps, en secondes, Muciole et Lumivole vont les chercher une à une. */
const INITIATIVE = { first: 24, next: 3 } as const;
/** Une note plus haute à chaque luciole retrouvée. */
const NOTES = [1.5, 1.6875, 1.875, 2.25, 2.5, 3] as const;

/** L'été : deux lumières mènent les lucioles au-dessus de la mare ; on leur ramène celles qui se sont perdues, et leur dessin prend vie. */
export const fireflies = rendezvous({
  id: 'fireflies',
  season: 'summer',
  slot: 'evening',
  hours: [21, 23.5],
  pastime: 'regarde les lucioles',
  place: pondOf,
  play,
});

interface Light extends Glimmer {
  /** Sa place dans le dessin ; -1 : elle accompagne Muciole ou Lumivole. */
  slot: number;
  /** En vol, perdue dans l'herbe, ou à sa place dans le dessin. */
  state: 'flying' | 'lost' | 'set';
}

interface Leader {
  readonly side: number;
  readonly actor: Actor;
  /** Sa lumière à lui. */
  readonly lamp: Light;
  readonly post: Spot;
  /** Il vole selon le scénario, au lieu de rester à son poste. */
  isBusy: boolean;
}

/** Le milieu de chaque mare, retrouvé une fois pour toutes. */
const ponds = new WeakMap<object, Point | null>();

function pondOf({ terrain, partings }: World): Point | null {
  const known = ponds.get(terrain);
  if (known !== undefined) return known;
  const wet: Point[] = [];
  // Passé le portail, c'est la rivière.
  for (let y = 8; y < terrain.height; y += 16) for (let x = 8; x < terrain.width; x += 16) if (partings.isInside({ x, y }) && terrain.coverage('water', x, y) > 0.5) wet.push({ x, y });
  const mean = (key: 'x' | 'y'): number => Math.round(wet.reduce((sum, point) => sum + point[key], 0) / wet.length);
  const pond = wet.length > 60 ? { x: mean('x'), y: mean('y') } : null;
  ponds.set(terrain, pond);
  return pond;
}

/** Sur la rive, à cette distance de l'eau ; `degrees` : à partir du plus près de nous. */
function bank({ terrain }: World, pond: Point, degrees: number, away: number): Point {
  const angle = (degrees / 360) * TAU;
  const way = { x: Math.sin(angle), y: Math.cos(angle) };
  let far = 40;
  while (far < 400 && terrain.coverage('water', pond.x + way.x * far, pond.y + way.y * far) > 0.03) far += 4;
  return { x: pond.x + way.x * (far + away), y: pond.y + way.y * (far + away * 0.8) };
}

/** Où se perdent les lucioles, de gauche à droite : de l'herbe bien visible, loin des autres et des spectateurs. */
function nestsAround(world: World, pond: Point, seats: readonly Point[]): Point[] {
  const found: Point[] = [];
  for (const away of MEADOW.away)
    for (const angle of MEADOW.angles) {
      const at = bank(world, pond, angle, away);
      if (found.length < HOLES.length && Math.abs(at.x - pond.x) < MEADOW.wide && isClear(world, at) && found.every((other) => distance(other, at) > APART.lights) && seats.every((seat) => distance(seat, at) > APART.seats)) found.push(at);
    }
  while (found.length < HOLES.length) found.push(world.terrain.nearestWalkable(bank(world, pond, randomBetween(-70, 70), 60)));
  return found.sort((a, b) => a.x - b.x);
}

function* play(live: Live, pond: Point): Action {
  const { world, game } = live;
  const { glimmers } = world;
  const { camera } = game.renderer;
  const view = { x: pond.x, y: pond.y + 62 };
  if (live.isFirst) live.point(view);
  const seats = SEATS.angles.map((angle) => world.terrain.nearestWalkable(bank(world, pond, angle, SEATS.away)));
  const nests = nestsAround(world, pond, seats);
  let crew = crewOf(live, pond, seats.length);
  let isShown = true;
  for (const actor of crew) {
    live.borrow(actor, live.isTrial);
    world.emote(actor, 'surprise');
  }
  live.aside(watch(live, crew, seats, pond, () => isShown));
  const load = function* (speciesId: string): Action {
    yield* live.summon({ speciesId, variant: false });
  };
  yield* live.together(...LEADERS.map(({ species }) => load(species)));

  // ── Le dessin ──────────────────────────────────────────────────────────────
  const drawing = { figure: HEART, size: 1, tilt: 0, shine: 1, beat: 0 };
  const placeOf = ({ x, y }: Point): Spot => {
    const [cos, sin, r] = [Math.cos(drawing.tilt), Math.sin(drawing.tilt), SKY.size * (drawing.size + drawing.beat)];
    return { x: pond.x + (x * cos - y * sin) * r, y: pond.y + SKY.y, z: SKY.z + (x * sin + y * cos) * r };
  };
  const lights: Light[] = [];
  const kindle = (slot: number, at: Spot): Light => {
    const light: Light = { ...at, slot, state: 'flying', glow: 0, reach: GLOW, phase: Math.random() * TAU };
    lights.push(light);
    return light;
  };
  /** Un autre dessin : chacune va au point le plus proche d'elle. */
  const reshape = (figure: Figure): void => {
    drawing.figure = figure;
    const waiting = new Set(lights.filter(({ slot }) => slot >= 0));
    const pairs = [...waiting].flatMap((light) => figure.map((point, slot) => ({ light, slot, gap: gapOf(light, placeOf(point)) }))).sort((a, b) => a.gap - b.gap);
    const taken = new Set<number>();
    for (const { light, slot } of pairs) {
      if (taken.has(slot) || !waiting.delete(light)) continue;
      light.slot = slot;
      taken.add(slot);
    }
  };
  /** Celles qui ont leur place suivent le dessin, sans à-coups. */
  const shine = function* (): Action {
    for (; isShown; yield) {
      drawing.beat = damp(drawing.beat, 0, 5, live.dt);
      for (const light of lights) {
        if (light.state !== 'set') continue;
        const to = placeOf(drawing.figure[light.slot]!);
        const [x, z] = [to.x + Math.sin(world.time * 1.7 + light.phase) * 1.2, to.z + Math.cos(world.time * 1.3 + light.phase)];
        Object.assign(light, { x: damp(light.x, x, 6, live.dt), y: to.y, z: damp(light.z, z, 6, live.dt), glow: damp(light.glow, drawing.shine * (0.82 + 0.18 * twinkle(world.time, light.phase)), 7, live.dt) });
      }
    }
  };
  glimmers.scene = lights;
  live.aside(shine());

  // ── Ils arrivent de chaque côté, se croisent, et tracent leur cœur ─────────
  const seen = camera.visibleArea();
  const flights = LEADERS.map(({ species, side }, i) => {
    // Hors de l'image, de son côté : personne n'apparaît d'un coup.
    const afar = Math.max(AFAR, seen.width / 2 + 70);
    const start = { x: side < 0 ? Math.min(pond.x - afar, seen.x - 70) : Math.max(pond.x + afar, seen.x + seen.width + 70), y: pond.y + 50, z: 118 };
    const post = { x: pond.x + side * POST.x, y: pond.y + POST.y, z: POST.z };
    const approach = [start, { x: pond.x + side * 205, y: pond.y + 104, z: 92 }, { x: pond.x + side * 78, y: pond.y + 150, z: 58 }, { x: pond.x - side * 52, y: pond.y + 104, z: 34 }, placeOf(HEART[0]!)];
    const slots = HALVES[i]!;
    const course = new Course([...approach, ...slots.filter((slot) => slot > 0).map((slot) => placeOf(HEART[slot]!)), { x: pond.x + side * 34, y: pond.y + SKY.y + 2, z: SKY.z + SKY.size * 1.25 }, post]);
    const arrival = new Course(approach).length;
    // En tête de file, celles qui vont le plus loin ; en queue, celles qui se perdront.
    const file = [...slots].reverse().filter((slot) => !HOLES.includes(slot)).map((slot) => ({ light: kindle(slot, start), nest: null as Point | null, until: course.nearest(placeOf(HEART[slot]!), arrival - 2, course.length) }));
    const strays = HOLES.filter((slot) => slots.includes(slot)).map((slot) => {
      const nest = side < 0 ? nests.shift()! : nests.pop()!;
      return { light: kindle(slot, start), nest, until: course.nearest({ ...nest, z: 45 }, 0, arrival) };
    });
    const leader: Leader = { side, post, actor: live.friend(species, start, pond), lamp: Object.assign(kindle(-1, start), { reach: 20, glow: 0.8 }), isBusy: true };
    return { leader, course, arrival, file: [...file, ...strays] };
  });
  world.playSound('evolve', 0.7, 0.35);
  for (let time = 0; time < FLIGHT.arrive + FLIGHT.draw + FLIGHT.rest; time += live.dt) {
    for (const { leader, course, arrival, file } of flights) {
      const reach = progress(time, arrival, course.length);
      soar(live, leader, course.at(reach));
      for (const [rank, { light, nest, until }] of file.entries()) {
        if (light.state !== 'flying') continue;
        const along = reach - FILE.first - rank * FILE.gap;
        const sway = Math.sin(world.time * 5 + light.phase) * 2.5;
        const at = course.at(Math.min(along, until));
        Object.assign(light, { x: at.x + sway, y: at.y, z: at.z + sway * 0.7, glow: damp(light.glow, 0.9, 3, live.dt) });
        if (along < until) continue;
        light.state = nest ? 'lost' : 'set';
        if (nest) live.aside(getLost(live, light, nest));
      }
    }
    yield;
  }
  for (const { leader } of flights) live.aside(hover(live, leader, pond, () => isShown));

  // ── On ramène celles qui se sont perdues ───────────────────────────────────
  explain(live, view, 'Des lucioles se sont perdues dans l’herbe : touchez-les pour finir leur dessin !', 'fireflies');
  const lost = (to: Point): Light[] => lights.filter(({ state }) => state === 'lost').sort((a, b) => distance(a, to) - distance(b, to));
  const lightAt = (point: Point): Light | undefined => lost(point).find(({ x, y, z }) => Math.hypot(point.x - x, point.y - y + z) < TOUCH);
  let [isHelped, found, idle, patience] = [false, 0, 0, INITIATIVE.first as number];
  const join = function* (light: Light): Action {
    light.state = 'flying';
    idle = 0;
    world.playSound('bell', NOTES[Math.min(found++, NOTES.length - 1)], 0.32);
    const from = { x: light.x, y: light.y, z: light.z };
    const spin = Math.sign(pond.x - from.x) || 1;
    yield* live.during(1.5, (t) => {
      // Elle monte en tournoyant.
      const to = placeOf(HEART[light.slot]!);
      const swirl = Math.sin(Math.PI * t) * 15;
      Object.assign(light, { x: lerp(from.x, to.x, t) + Math.sin(t * 13) * swirl * spin, y: lerp(from.y, to.y, t), z: lerp(from.z, to.z, t ** 0.8) - Math.cos(t * 13) * swirl * 0.7, glow: 1.15 });
    });
    light.state = 'set';
    drawing.beat = 0.09;
    const [fan] = crew.filter((actor) => live.has(actor) && actor.mind.state === 'fret' && actor.mind.path.length === 0).sort(() => Math.random() - 0.5);
    fan?.hop(115);
    if (fan) world.emote(fan, 'music');
  };
  world.care = {
    actors: crew,
    // Il montre du museau où en chercher une.
    petted: (actor) => {
      const [near] = lost(actor);
      if (near) actor.face(near);
      actor.hop(110);
    },
    isTarget: (point) => lightAt(point) !== undefined,
    tapped: (point) => {
      const light = lightAt(point);
      if (!light) return;
      isHelped = true;
      patience = INITIATIVE.first;
      live.aside(join(light));
    },
  };
  for (; lights.some(({ slot, state }) => slot >= 0 && state !== 'set'); idle += live.dt) {
    const [near] = lost(camera);
    world.hint = near ? { x: near.x, y: near.y - near.z - 20 } : null;
    if (near && idle > patience) {
      patience = INITIATIVE.next;
      yield* fetch(live, flights[found % 2]!.leader, lost(flights[found % 2]!.leader.post)[0]!, join);
      idle = 0;
    }
    yield;
  }
  world.care = world.hint = null;

  // ── Le dessin prend vie ────────────────────────────────────────────────────
  yield* live.wait(0.6);
  crew = crew.filter((actor) => live.has(actor));
  world.playSound('evolve', 1, 0.7);
  for (const isLast of [false, true]) {
    if (isLast) for (const actor of crew) if (live.borrow(actor)) world.emote(actor, 'heart', 2);
    yield* live.during(0.45, (t) => Object.assign(drawing, { size: 1 + 0.16 * Math.sin(Math.PI * t), shine: 1 + 0.5 * Math.sin(Math.PI * t) }));
  }
  yield* live.wait(1);
  reshape(STAR);
  world.playSound('bell', 2.25, 0.3);
  yield* live.wait(1.3);
  // Une branche plus loin, l'étoile est la même.
  yield* live.during(1.3, (t) => (drawing.tilt = (t * TAU) / 5));
  drawing.tilt = 0;
  reshape(STAR);
  yield* live.wait(0.7);
  reshape(BALL);
  world.playSound('bell', 1.875, 0.3);
  yield* live.wait(1.4);
  // Trois petites secousses… et c'est gagné !
  for (const side of [1, -1, 1]) {
    world.playSound('drop', 1.5, 0.35);
    yield* live.during(0.4, (t) => (drawing.tilt = 0.3 * side * Math.sin(Math.PI * t)));
    yield* live.wait(0.35);
  }
  world.playSound('pickup', 1.5, 0.8);
  yield* live.during(0.5, (t) => Object.assign(drawing, { size: 1 + 0.1 * Math.sin(Math.PI * t), shine: 1 + 0.8 * Math.sin(Math.PI * t) }));
  for (const actor of crew) {
    if (live.has(actor) && live.borrow(actor)) thank(live, actor, isHelped);
    yield* live.wait(0.12);
  }
  yield* live.wait(0.9);

  // ── Elles resteront là tout l'été ──────────────────────────────────────────
  game.leaveTrace({ season: 'summer', ...pond }, live.isTrial);
  isShown = false;
  world.playSound('evolve', 1.3, 0.35);
  const free = lights.filter(({ slot }) => slot >= 0).map((light, i) => ({ light, from: { ...light }, seat: glimmers.swarm[i] }));
  const scatter = live.during(3.2, (t) => {
    for (const { light, from, seat } of free) {
      const to = seat ?? { x: from.x + (from.x - pond.x) * 1.6, y: from.y, z: from.z + 60 };
      const swirl = Math.sin(Math.PI * t) * 12;
      Object.assign(light, { x: lerp(from.x, to.x, t) + Math.cos(t * 9 + light.phase) * swirl, y: lerp(from.y, to.y, t), z: lerp(from.z, to.z, t) + Math.sin(t * 9 + light.phase) * swirl, glow: lerp(from.glow, seat ? twinkle(world.time, seat.phase) : 0, t) });
    }
  });
  const away = live.together(...flights.map(({ leader }) => leave(live, leader)));
  live.aside(away);
  yield* scatter;
  glimmers.handOver(lights.filter(({ slot }) => slot < 0));
  for (const actor of crew) live.free(actor);
  while (live.friends.length > 0) yield;
}

/** Jusqu'où il en est de son vol : l'arrivée, qui ralentit, puis le dessin, puis son poste. */
function progress(time: number, arrival: number, length: number): number {
  const { arrive, draw, rest, last } = FLIGHT;
  if (time < arrive) return arrival * (time / arrive) * (1.32 - (0.32 * time) / arrive);
  if (time < arrive + draw) return lerp(arrival, length - last, (time - arrive) / draw);
  return lerp(length - last, length, Math.sin((clamp((time - arrive - draw) / rest, 0, 1) * TAU) / 4));
}

/** Il vole jusque-là avec sa lumière, tourné vers où il semble aller. */
function soar({ dt }: Live, { actor, lamp }: Leader, { x, y, z }: Spot): void {
  Object.assign(actor, { vx: (x - actor.x) / dt, vy: (y - actor.y - (z - actor.z)) / dt, vz: 0, x, y, z });
  actor.faceMovement();
  Object.assign(lamp, { x, y: y + 1, z: z + 9 });
}

/** À son poste, il se balance en l'air et regarde le dessin. */
function* hover(live: Live, leader: Leader, pond: Point, isGoing: () => boolean): Action {
  const { actor, lamp, post, side } = leader;
  leader.isBusy = false;
  for (; isGoing(); yield) {
    if (leader.isBusy) continue;
    const time = live.world.time * 1.6 + side;
    Object.assign(actor, { x: post.x + Math.cos(time * 0.7) * 3, y: post.y, z: post.z + Math.sin(time) * 5, vx: 0, vy: 0, vz: 0 });
    actor.face({ x: pond.x, y: actor.y });
    Object.assign(lamp, { x: actor.x, y: actor.y + 1, z: actor.z + 9 });
  }
}

/** Il va chercher une luciole perdue ; elle rejoint le dessin, et lui son poste. */
function* fetch(live: Live, leader: Leader, light: Light, join: (light: Light) => Action): Action {
  const { actor } = leader;
  leader.isBusy = true;
  const from = { x: actor.x, y: actor.y, z: actor.z };
  const to = { x: light.x - leader.side * 16, y: light.y + 2, z: 20 };
  const fly = (a: Spot, b: Spot, seconds: number): Action => live.during(seconds, (t) => soar(live, leader, { x: lerp(a.x, b.x, t), y: lerp(a.y, b.y, t), z: lerp(a.z, b.z, t) + Math.sin(Math.PI * t) * 14 }));
  yield* fly(from, to, 1.5);
  if (light.state === 'lost') live.aside(join(light));
  yield* live.wait(0.15);
  yield* fly(to, from, 1.5);
  leader.isBusy = false;
}

/** Sa lumière s'éloigne au-dessus des arbres. */
function* leave(live: Live, leader: Leader): Action {
  const { actor, side } = leader;
  for (let time = 0; ; time += live.dt) {
    const pace = LEAVE * clamp(time / 1.4, 0.05, 1);
    soar(live, leader, { x: actor.x + side * pace * live.dt, y: actor.y, z: actor.z + pace * 0.22 * live.dt });
    const seen = live.game.renderer.camera.visibleArea();
    if (time > 2 && (actor.x < seen.x - 40 || actor.x > seen.x + seen.width + 40 || actor.y - actor.z < seen.y - 40)) break;
    yield;
  }
  leader.lamp.glow = 0;
  live.dismiss(actor);
}

/** Elle se détache de la file, descend dans l'herbe, et clignote en attendant. */
function* getLost(live: Live, light: Light, nest: Point): Action {
  const { world } = live;
  light.state = 'flying';
  const from = { x: light.x, y: light.y, z: light.z };
  yield* live.during(2, (t) => Object.assign(light, { x: lerp(from.x, nest.x, t) + Math.sin(t * 11) * 9 * (1 - t), y: lerp(from.y, nest.y, t), z: lerp(from.z, 8, t) }));
  light.state = 'lost';
  for (; light.state === ('lost' as Light['state']); yield) {
    const pulse = 0.5 + 0.5 * Math.sin(world.time * 3.2 + light.phase);
    Object.assign(light, { x: nest.x + Math.sin(world.time * 0.9 + light.phase) * 4, z: 8 + pulse * 5, glow: 0.45 + pulse * 0.7, reach: GLOW + pulse * 5 });
  }
  light.reach = GLOW;
}

/** Ils s'installent sur la rive et ne quittent plus les lumières des yeux. */
function* watch(live: Live, crew: readonly Actor[], seats: readonly Point[], pond: Point, isGoing: () => boolean): Action {
  const free = [...seats];
  const sit = function* (actor: Actor, rank: number): Action {
    yield* live.wait(0.5 + rank * 0.15);
    const [seat] = free.sort((a, b) => distance(a, actor) - distance(b, actor)).splice(0, 1);
    yield* live.send(actor, seat ?? actor, 1.25);
    for (; isGoing() && live.has(actor); yield) if (live.borrow(actor) && actor.mind.path.length === 0 && actor.isGrounded) actor.face(pond);
  };
  yield* live.together(...crew.map(sit));
}
