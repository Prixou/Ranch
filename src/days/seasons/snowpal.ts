import { switchState } from '../../ai/brain';
import { widthOf } from '../../ai/leisure';
import { clamp, damp, distance, lerp, randomBetween, TAU } from '../../core/math';
import type { Point } from '../../core/types';
import type { Action } from '../../story/acting';
import { ROWS } from '../../story/cast';
import { Course } from '../../story/course';
import type { Actor } from '../../world/actor';
import type { Prop, Walker } from '../../world/partings';
import type { World } from '../../world/world';
import type { Live } from '../live';
import { ELBOWS, friendOf } from '../neighbour';
import { cross, goHome, HEAD, leaveHome } from '../stroll';
import { innOf } from '../worries/roof';
import { explain, thank } from '../worries/worry';
import { clearing, crewOf, rendezvous } from './season';

/** Sa place, devant l'auberge, et la neige qu'il faut autour pour y rouler : cette part du terrain, au moins, jusqu'à cette distance. */
const PLACE = { x: 150, y: 272, width: 92, height: 50 } as const;
const YARD = { x: 132, y: 86, share: 0.68 } as const;
/** La boule de neige : son rayon à chaque taille, et les huit images d'un tour, vue de côté puis de face (scripts/decors/seasons.mjs). */
const BALL = { radii: [6, 8, 10, 12, 14], turns: 8 } as const;
/** Il faut la rouler d'autant dans la neige pour qu'elle grossisse d'une taille ; plus elle est lourde, moins elle va vite. */
const GROWTH = 88;
const SPEED = { light: 290, heavy: 190, pushed: 84 } as const;
/** On roule d'abord le corps, puis la tête, jusqu'à ces tailles ; où elles se posent, depuis la place. */
const BODY = { size: 4, x: -1, y: -5 } as const;
const TOP = { size: 3, x: -1, y: 0.5, z: 25, front: 24 } as const;
/** On la touche dans ce rayon, au moins. */
const TOUCH = 24;
/** Personne ne la roule : au bout de ce temps, en secondes, les Pokémon s'y mettent tout seuls, et ne font plus que souffler entre deux élans. */
const INITIATIVE = 20;
const BREATH = 0.7;
/** Un coup de patte la fait rouler jusque-là. */
const SHOVE = { least: 74, most: 128 } as const;
/** Elle passe à cette distance des gens, au moins. */
const BERTH = 28;
const CREW = 4;
/** Ils se mettent autour du bonhomme pour le finir ; l'enfant se tient à droite. */
const POSTS: readonly Point[] = [{ x: -42, y: 6 }, { x: -26, y: 36 }, { x: 22, y: 40 }, { x: -76, y: 24 }];
const CHILD = { x: 48, y: 10, walk: 84, run: 104, hands: 9 } as const;
const SNOW = ['#ffffff', '#e2edfa', '#b5cbe9', '#94b0da'];
/** Rien ne les fait bouger de là. */
const STEADY = new Set(['enjoy', 'brood', 'evolve', 'depart', 'held', 'falling']);

/** L'hiver : l'enfant d'à côté apporte une écharpe, on roule la neige tous ensemble, et un Pikachu tout blanc reste au milieu du ranch. */
export const snowpal = rendezvous({
  id: 'snowpal',
  season: 'winter',
  slot: 'midday',
  hours: [10.5, 16.5],
  pastime: 'joue dans la neige',
  place: (world) => {
    const inn = innOf(world);
    return inn && world.partings.gate ? clearing(world, PLACE, { x: inn.x + PLACE.x, y: inn.y + PLACE.y }, (at) => hasYard(world, at)) : null;
  },
  play,
});

interface Snowball extends Point {
  prop: Prop;
  size: number;
  /** De combien elle a roulé dans la neige, et depuis la dernière marque au sol, en pixels. */
  rolled: number;
  since: number;
  /** De combien elle a tourné, en radians, et si on la voit de face. */
  spin: number;
  isFront: boolean;
}

const isSnowy = ({ terrain }: World, { x, y }: Point): boolean => terrain.isWalkable(x, y) && terrain.coverage('path', x, y) < 0.5;
const radiusOf = ({ size }: Snowball): number => BALL.radii[size]!;
const isFree = (live: Live, actor: Actor): boolean => live.has(actor) && actor.mind.state === 'fret';

function hasYard(world: World, { x, y }: Point): boolean {
  let [open, all] = [0, 0];
  for (let i = 0; i < 16; i++)
    for (const reach of [0.4, 0.7, 1]) {
      all++;
      if (isSnowy(world, { x: x + Math.cos((i / 16) * TAU) * YARD.x * reach, y: y + Math.sin((i / 16) * TAU) * YARD.y * reach })) open++;
    }
  return open >= all * YARD.share && [0, 28, 56].every((down) => isSnowy(world, { x: x + CHILD.x - 20, y: y + down }));
}

function* play(live: Live, place: Point): Action {
  const { world, game, isTrial, isFirst } = live;
  const { gate } = world.partings;
  const stages = world.decorDef('snow_pal_stages');
  if (!gate || !stages) return;

  // ── L'enfant d'à côté arrive, l'écharpe à la main ──────────────────────────
  const { child, way } = leaveHome(live, ROWS.neighbour, CHILD.run);
  const friend = yield* friendOf(live, { x: child.x, y: child.y - 3 });
  if (friend) live.aside(cross(live, friend, 0, 1));
  const scarf = live.prop('snow_scarf', child, { z: CHILD.hands, opacity: 0 });
  let [isHolding, isWalking, isWatching] = [true, true, true];
  live.aside(live.hold(child, scarf, CHILD.hands, () => isHolding));
  live.aside(fadeWith(live, child, scarf, () => isHolding));
  if (friend) live.aside(live.follow(friend, child, 26, CHILD.run * 1.4, () => isWalking));
  let crew = crewOf(live, place, CREW);
  for (const actor of crew) {
    live.borrow(actor, isTrial);
    world.emote(actor, 'surprise');
  }
  if (isFirst) live.point({ x: place.x + 10, y: place.y });
  let focus: Point = child;
  live.aside(settleRound(live, crew, place, () => focus));
  yield* way;
  yield* live.walk(child, CHILD.run, [{ x: gate.x - 2, y: gate.y - 24 }], true);
  const stand = { x: place.x + CHILD.x, y: place.y + CHILD.y };
  yield* live.walk(child, CHILD.run, [stand]);
  isWalking = false;
  if (friend) live.aside(beside(live, friend, child, () => focus, () => isWatching));
  live.aside(live.gaze(child, () => focus, () => isWatching));

  // ── On roule le corps, puis la tête ────────────────────────────────────────
  const helpers = { isHelped: false };
  const cheer = (): void => {
    live.aside(live.jump(child, 1));
    for (const actor of [...crew, ...(friend ? [friend] : [])]) if (Math.random() < 0.7) actor.hop(randomBetween(90, 125));
  };
  for (const part of [BODY, TOP] as const) {
    const ball = yield* packed(live, child, { x: place.x + CHILD.x - 20, y: place.y + CHILD.y + 14 }, { x: place.x + 12, y: place.y + 58 });
    focus = ball;
    if (part === BODY) explain(live, { x: place.x + 10, y: place.y + 12 }, 'Faites rouler la boule de neige : elle grossit !', 'snowpal');
    else if (isFirst) game.toast('Et maintenant, la tête !', 'rare');
    crew = yield* grow(live, ball, part.size, crew, place, part === TOP && !helpers.isHelped ? BREATH * 4 : INITIATIVE, helpers, cheer);
    const pusher = yield* carryHome(live, ball, crew, part === BODY ? { x: place.x + BODY.x, y: place.y + BODY.y } : { x: place.x + TOP.x, y: place.y + TOP.front });
    if (part === BODY) {
      // Dès que le corps est posé, on le contourne comme n'importe quel décor.
      world.trace = { def: stages, x: place.x, y: place.y, frame: 0 };
      world.rebuild();
    } else {
      yield* hoist(live, ball, place, pusher);
      world.reshape(1);
    }
    live.drop(ball.prop);
    world.spray({ x: place.x, y: place.y + 1 }, part === BODY ? 2 : TOP.z, SNOW, { count: 14, power: 80, spread: 16 });
    world.playSound('drop', part === BODY ? 0.7 : 0.95, 0.8);
    cheer();
    yield* live.wait(0.35);
    // Qui l'a poussée s'écarte : on doit voir le bonhomme.
    if (pusher) live.aside(gatherRound(live, [pusher], place, 2, () => focus));
    yield* live.wait(0.15);
  }

  // ── Les oreilles, la queue, la frimousse ───────────────────────────────────
  focus = { x: place.x, y: place.y - 20 };
  crew = crew.filter((actor) => live.has(actor));
  yield* gatherRound(live, crew, place, 3.2);
  yield* pat(live, crew, place, 3);
  for (const [x, y, z, item] of [[2, 3, -8, 'snow_cloud'], [2, 2.5, 20, 'snow_cloud'], [36, 2, -14, 'snow_puff']] as const) live.puff({ x: place.x + x, y: place.y + y, z }, 1, 0, item);
  world.playSound('rustle', 0.7, 0.9);
  yield* live.wait(0.42);
  world.reshape(2);
  yield* live.wait(0.75);
  yield* pat(live, crew.slice(0, 2), place, 1);
  live.puff({ x: place.x, y: place.y + 2, z: 15 }, 0.9, 0, 'snow_puff');
  yield* live.wait(0.38);
  world.reshape(3);
  world.playSound('pickup', 1.3, 0.8);
  yield* live.wait(0.8);

  // ── Et l'écharpe, pour qu'il n'ait pas froid ───────────────────────────────
  yield* live.jump(child, 1);
  isHolding = false;
  yield* fling(live, scarf, { x: place.x - 2, y: place.y + 2, z: 20 });
  live.puff({ x: place.x, y: place.y + 2, z: 2 }, 1, 0, 'snow_cloud');
  yield* live.wait(0.42);
  live.drop(scarf);
  game.leaveTrace({ season: 'winter', ...place }, isTrial);
  world.playSound('evolve', 1.15, 0.5);
  yield* live.wait(0.6);
  live.aside(live.jump(child, 3));
  world.emoteAt(child, HEAD, 'heart', 3);
  if (friend) {
    friend.hop(130);
    world.emote(friend, 'heart', 2);
  }
  for (const actor of crew) {
    if (live.borrow(actor)) thank(live, actor, helpers.isHelped);
    yield* live.wait(0.14);
  }
  yield* live.wait(1.5);

  // ── Il rentre à la maison ──────────────────────────────────────────────────
  const { trace } = world;
  for (const actor of crew) if (!trace || !live.has(actor) || !live.treat(actor, trace)) live.free(actor);
  isWatching = false;
  isWalking = true;
  if (friend) live.aside(live.follow(friend, child, 26, CHILD.run * 1.4, () => isWalking));
  live.aside(live.during(4, (t) => (world.flurry.opacity = 1 - t)));
  yield* live.walk(child, CHILD.walk, [{ x: gate.x - 2, y: gate.y - 24 }]);
  yield* live.walk(child, CHILD.walk, [{ x: gate.x - 2, y: gate.y + 27 }], true);
  yield* live.turn(child, 3, 0.4);
  world.emoteAt(child, HEAD, 'music', 2);
  yield* live.jump(child, 2);
  yield* live.wait(0.2);
  yield* goHome(live, child, CHILD.run);
  isWalking = false;
  if (friend) yield* cross(live, friend, 1, 0);
}

/** Ce qu'il tient apparaît avec lui sur le chemin. */
function* fadeWith({ world }: Live, person: Walker, prop: Prop, isGoing: () => boolean): Action {
  while (isGoing()) {
    prop.opacity = world.partings.opacityAt(person);
    yield;
  }
  prop.opacity = 1;
}

/** Son Pokémon vient à côté de lui, et regarde la même chose. */
function* beside(live: Live, friend: Actor, child: Walker, focus: () => Point, isGoing: () => boolean): Action {
  yield* live.walk(friend, CHILD.walk, [{ x: child.x + ELBOWS, y: child.y + 3 }], true);
  while (isGoing()) {
    friend.face(focus());
    yield;
  }
}

/** Ils font cercle autour de là, et regardent venir ce qui arrive. */
function* settleRound(live: Live, crew: readonly Actor[], place: Point, focus: () => Point): Action {
  yield* live.wait(0.5);
  yield* gatherRound(live, crew, place, 6, focus);
}

/** Chacun rejoint la place la plus proche autour du bonhomme, sans attendre les retardataires plus de `patience` secondes. */
function* gatherRound(live: Live, crew: readonly Actor[], place: Point, patience: number, focus: () => Point = () => place): Action {
  const { world } = live;
  const posts = POSTS.map(({ x, y }) => world.terrain.nearestWalkable({ x: place.x + x, y: place.y + y }));
  const until = world.time + patience;
  yield* live.together(
    ...crew.map((actor) => {
      const [post] = posts.sort((a, b) => distance(a, actor) - distance(b, actor)).splice(0, 1);
      return (function* (): Action {
        if (!live.borrow(actor)) return;
        for (const steps = live.send(actor, post ?? place, 1.4); world.time < until && !steps.next().done; ) yield;
        if (isFree(live, actor) && actor.speed < 20) actor.face(focus());
      })();
    }),
  );
}

/** L'enfant tasse un peu de neige à ses pieds, et pousse la petite boule devant lui. */
function* packed(live: Live, child: Walker, from: Point, to: Point): Action<Snowball> {
  const { world } = live;
  live.look(child, from);
  yield* live.jump(child, 1);
  live.puff({ x: from.x, y: from.y + 3, z: -6 }, 0.7, 0, 'snow_puff');
  world.playSound('rustle', 0.8, 0.6);
  yield* live.wait(0.24);
  const ball: Snowball = { ...from, prop: live.prop('snow_roll', from, { frame: 0, shadow: BALL.radii[0] }), size: 0, rolled: 0, since: 0, spin: 0, isFront: false };
  yield* live.wait(0.4);
  yield* live.during(0.7, (t) => roll(live, ball, { x: lerp(from.x, to.x, t), y: lerp(from.y, to.y, t) }));
  ball.rolled = 0;
  return ball;
}

/** La boule va là : elle tourne sur elle-même, et creuse son sillon là où il y a de la neige. */
function roll({ world }: Live, ball: Snowball, to: Point): void {
  const [dx, dy] = [to.x - ball.x, to.y - ball.y];
  const step = Math.hypot(dx, dy);
  if (step < 0.01) return;
  const r = radiusOf(ball);
  if (Math.abs(dy) > Math.abs(dx) * 1.3) ball.isFront = true;
  else if (Math.abs(dx) > Math.abs(dy) * 1.3) ball.isFront = false;
  ball.spin += (ball.isFront ? dy : dx) / r;
  Object.assign(ball, to);
  dress(ball);
  if (!isSnowy(world, ball)) return;
  ball.rolled += step;
  ball.since += step;
  if (ball.since < 3) return;
  ball.since = 0;
  world.flurry.groove({ x: ball.x, y: ball.y - r * 0.28 }, Math.max(4, r * 0.66));
}

/** Son image, à sa place, pour sa taille et de combien elle a tourné. */
function dress(ball: Snowball): void {
  const { turns } = BALL;
  const turn = ((Math.floor((ball.spin / TAU) * turns) % turns) + turns) % turns;
  Object.assign(ball.prop, { x: ball.x, y: ball.y, frame: (ball.size * 2 + Number(ball.isFront)) * turns + turn, shadow: radiusOf(ball) * 0.9 });
}

/** La place qu'il lui faut : elle ne passe ni à travers ce qui est posé là, ni à travers les gens. */
function isOpen({ terrain, partings }: World, { x, y }: Point, r: number): boolean {
  return [-0.7, 0, 0.7].every((side) => terrain.isWalkable(x + side * r, y)) && partings.people.every((person) => Math.hypot(person.x - x, (person.y - y) * 1.3) > r + 9);
}

/** Elle avance de ce côté, en glissant le long de ce qui gêne ; faux si elle est bloquée. */
function slide(live: Live, ball: Snowball, dx: number, dy: number): boolean {
  const { world } = live;
  // Elle a pu grossir tout contre un obstacle : dans ce cas, son milieu suffit pour qu'elle en sorte.
  const r = isOpen(world, ball, radiusOf(ball)) ? radiusOf(ball) : 0;
  const to = [{ x: ball.x + dx, y: ball.y + dy }, { x: ball.x + dx, y: ball.y }, { x: ball.x, y: ball.y + dy }].find((spot) => isOpen(world, spot, r));
  if (to) roll(live, ball, to);
  return to !== undefined;
}

/** Ceux qui sont sur son chemin font un bond de côté ; un dormeur se réveille en sursaut. */
function makeWay({ world, dt }: Live, ball: Snowball, pusher?: Actor): void {
  for (const actor of world.actors) {
    if (actor === pusher || STEADY.has(actor.mind.state)) continue;
    const room = radiusOf(ball) + Math.max(8, widthOf(world, actor) * 0.36);
    const [dx, dy] = [actor.x - ball.x, (actor.y - ball.y) * 1.4];
    const gap = Math.hypot(dx, dy);
    if (gap >= room) continue;
    if (actor.mind.state === 'sleep') {
      switchState(actor, world, 'idle');
      world.emote(actor, 'surprise');
    }
    const angle = gap > 0.5 ? Math.atan2(dy, dx) : actor.phase * TAU;
    const push = Math.min(room - gap, 230 * dt);
    const to = { x: actor.x + Math.cos(angle) * push, y: actor.y + (Math.sin(angle) * push) / 1.4 };
    if (world.terrain.isWalkable(to.x, to.y)) Object.assign(actor, to);
    actor.hop(95);
  }
}

/** On la roule jusqu'à cette taille, d'un doigt ; un simple toucher, ou l'ennui, et un Pokémon la pousse un peu. Rend ceux qui sont toujours là. */
function* grow(live: Live, ball: Snowball, goal: number, crew: Actor[], place: Point, patience: number, helpers: { isHelped: boolean }, cheer: () => void): Action<Actor[]> {
  const { world } = live;
  let finger: Point | null = null;
  let offset: Point = { x: 0, y: 0 };
  let [isHeld, isCalled] = [false, false];
  let path = 0;
  let pusher: Actor | null = null;
  const speed = { x: 0, y: 0 };
  const isAt = ({ x, y }: Point): boolean => Math.hypot(x - ball.x, y - ball.y + radiusOf(ball)) < Math.max(TOUCH, radiusOf(ball) + 12);
  world.care = {
    actors: crew,
    petted: () => (isCalled = helpers.isHelped = true),
    grip: {
      isAt,
      press: (point) => {
        if (!isAt(point)) return false;
        [finger, offset, isHeld, path, patience] = [point, { x: ball.x - point.x, y: ball.y - point.y }, true, 0, INITIATIVE];
        return (helpers.isHelped = true);
      },
      drag: (point) => (finger = point),
      release: () => {
        // Un simple toucher : à eux de jouer.
        if (path < 6) isCalled = true;
        [finger, isHeld] = [null, false];
      },
      get isCarrying() {
        return isHeld;
      },
    },
  };
  let isRolling = true;
  live.aside(escort(live, crew, ball, (actor) => actor === pusher, () => isRolling));
  const shove = function* (actor: Actor): Action {
    yield* push(live, actor, ball, shoveTo(world, ball, place), () => isRolling && !isHeld);
    pusher = null;
  };
  let { size } = ball;
  let crunch = 0;
  for (let idle = 0; ball.size < goal; idle += live.dt) {
    crew = crew.filter((actor) => live.has(actor));
    for (const actor of crew) live.borrow(actor);
    // Plus personne au ranch, et personne pour la rouler : elle finit bien par grossir.
    if (crew.length === 0 && idle > INITIATIVE) break;
    const before = ball.rolled;
    if (!pusher) {
      const most = lerp(SPEED.light, SPEED.heavy, ball.size / (BALL.radii.length - 1));
      const want = { x: 0, y: 0 };
      if (finger) {
        const to: Point = finger;
        const [dx, dy] = [to.x + offset.x - ball.x, to.y + offset.y - ball.y];
        const far = Math.hypot(dx, dy);
        const pace = Math.min(most, far * 9);
        if (far > 0.5) Object.assign(want, { x: (dx / far) * pace, y: (dy / far) * pace });
      }
      for (const axis of ['x', 'y'] as const) speed[axis] = damp(speed[axis], want[axis], finger ? 13 : 3.4, live.dt);
      const from = { x: ball.x, y: ball.y };
      if (Math.hypot(speed.x, speed.y) > 5 && !slide(live, ball, speed.x * live.dt, speed.y * live.dt)) Object.assign(speed, { x: 0, y: 0 });
      path += distance(from, ball);
    } else Object.assign(speed, { x: 0, y: 0 });
    makeWay(live, ball, pusher ?? undefined);
    if (isHeld || pusher || ball.rolled > before) idle = 0;
    if (!pusher && !isHeld && (isCalled || idle > patience)) {
      const [actor] = crew.filter((one) => isFree(live, one)).sort((a, b) => distance(a, ball) - distance(b, ball));
      if (actor) {
        // Sans nous, ils continuent tout seuls.
        if (!isCalled) patience = BREATH;
        [pusher, isCalled] = [actor, false];
        live.aside(shove(actor));
      }
    }
    crunch += ball.rolled - before;
    if (crunch > 46) {
      crunch = 0;
      world.playSound('rustle', randomBetween(0.55, 0.7), 0.35);
      world.spray({ x: ball.x, y: ball.y }, 1, SNOW, { count: 3, power: 46, spread: radiusOf(ball) });
    }
    ball.size = Math.min(goal, size + Math.floor(ball.rolled / GROWTH));
    if (ball.size > size) {
      [size, ball.rolled] = [ball.size, 0];
      dress(ball);
      world.playSound('pickup', 0.85 + size * 0.12, 0.8);
      world.spray({ x: ball.x, y: ball.y }, radiusOf(ball), SNOW, { count: 8, power: 74, spread: radiusOf(ball) });
      cheer();
    }
    world.hint = isHeld || pusher ? null : { x: ball.x, y: ball.y - radiusOf(ball) * 2 - 13 };
    yield;
  }
  world.care = world.hint = null;
  isRolling = false;
  ball.size = goal;
  dress(ball);
  return crew;
}

/** Le point de ce trajet qui passe le plus près de là. */
function closest(from: Point, to: Point, { x, y }: Point): Point {
  const [dx, dy] = [to.x - from.x, to.y - from.y];
  const t = clamp(((x - from.x) * dx + (y - from.y) * dy) / (dx * dx + dy * dy || 1), 0, 1);
  return { x: from.x + dx * t, y: from.y + dy * t };
}

/** Les pas à faire pour aller là sans bousculer personne : on passe devant les gens, de notre côté. */
function routeTo({ terrain, partings }: World, from: Point, to: Point): Point[] {
  const around = partings.people.filter((person) => distance(closest(from, to, person), person) < BERTH && distance(person, to) > 6).map(({ x, y }) => ({ x: x + Math.sign(to.x - x) * 8, y: y + BERTH + 8 }));
  const route: Point[] = [];
  for (const stop of [...around, to]) route.push(...(terrain.findPath(route.at(-1) ?? from, stop) ?? []), stop);
  return route.filter((step, i) => distance(step, route[i - 1] ?? from) > 6 || i === route.length - 1);
}

/** Où un Pokémon la pousse : un peu plus loin dans la neige, sans s'éloigner de la place du bonhomme ni passer au travers de quelqu'un. */
function shoveTo(world: World, ball: Snowball, place: Point): Point {
  const isAside = (to: Point): boolean => world.partings.people.every((person) => distance(closest(ball, to, person), person) > Math.min(BERTH + 4, distance(ball, person) - 1));
  const isGood = (to: Point): boolean => isSnowy(world, to) && Math.abs(to.x - place.x) < YARD.x && Math.abs(to.y - place.y - 20) < YARD.y && isAside(to) && world.terrain.isLineFree(ball, to);
  let best: Point = { x: place.x, y: place.y + 60 };
  for (let i = 0; i < 24; i++) {
    const angle = randomBetween(0, TAU);
    const far = randomBetween(SHOVE.least, SHOVE.most);
    const to = { x: ball.x + Math.cos(angle) * far, y: ball.y + Math.sin(angle) * far * 0.8 };
    if (isGood(to)) return to;
    if (isSnowy(world, to) && distance(to, place) < distance(best, place)) best = to;
  }
  return best;
}

/** Ils trottent derrière elle, chacun à sa distance, et la regardent rouler. */
function* escort(live: Live, crew: readonly Actor[], ball: Snowball, isBusy: (actor: Actor) => boolean, isGoing: () => boolean): Action {
  const { world } = live;
  // Chacun de son côté, à bonne distance : ils ne se marchent pas dessus.
  const isCrowded = (actor: Actor, rank: number): boolean => crew.some((other, i) => i < rank && live.has(other) && Math.abs(other.x - actor.x) < 26 && Math.abs(other.y - actor.y) < 18);
  // Et personne ne reste planté devant elle : on ne la verrait plus.
  const isHiding = (actor: Actor): boolean => {
    const down = actor.y - ball.y;
    return down > 0 && down < world.headHeight(actor) && Math.abs(actor.x - ball.x) < widthOf(world, actor) / 2 + 4;
  };
  const trot = function* (actor: Actor, rank: number): Action {
    const near = 48 + (rank % 2) * 14;
    yield* live.wait(rank * 0.2);
    while (isGoing() && live.has(actor)) {
      if (isBusy(actor) || actor.mind.state !== 'fret') {
        yield;
        continue;
      }
      if (distance(actor, ball) > near + 34 || (actor.mind.path.length === 0 && (isCrowded(actor, rank) || isHiding(actor)))) {
        const others = crew.filter((other) => live.has(other));
        const [x, y] = (['x', 'y'] as const).map((axis) => others.reduce((sum, other) => sum + other[axis], 0) / others.length - ball[axis]) as [number, number];
        const angle = Math.atan2(y, x) + (rank - (crew.length - 1) / 2) * 0.8;
        const down = Math.sin(angle) * near * 0.8;
        const steps = live.send(actor, { x: ball.x + Math.cos(angle) * near, y: ball.y + (down > near * 0.4 ? Math.max(down, world.headHeight(actor) + 8) : down) }, 1.5);
        const until = world.time + 0.6;
        do yield;
        while (isGoing() && !isBusy(actor) && world.time < until && !steps.next().done);
        continue;
      }
      if (actor.mind.path.length === 0) actor.face(ball);
      yield;
    }
  };
  yield* live.together(...crew.map(trot));
}

/** Il passe derrière la boule et la pousse jusque-là, en contournant ce qui gêne ; faux s'il a dû s'arrêter en route. */
function* push(live: Live, actor: Actor, ball: Snowball, to: Point, isGoing: () => boolean): Action<boolean> {
  const { world } = live;
  const route = routeTo(world, ball, to);
  const [first] = route;
  if (!first || distance(ball, to) < 1) return true;
  const reach = radiusOf(ball) + Math.max(6, widthOf(world, actor) * 0.4);
  const gap = distance(ball, first);
  const behind = { x: ball.x - ((first.x - ball.x) / gap) * reach, y: ball.y - ((first.y - ball.y) / gap) * reach * 0.86 };
  const isOn = (): boolean => isGoing() && isFree(live, actor);
  for (const steps = live.send(actor, behind, 1.5); isOn() && !steps.next().done; ) yield;
  if (!isOn() || distance(actor, behind) > 20) return false;
  actor.face(ball);
  yield* live.wait(0.18);
  actor.jolt(4);
  // Il la suit pas à pas : ils passent par les mêmes endroits, elle devant, lui derrière.
  const course = new Course([actor, ball, ...route].map(({ x, y }) => ({ x, y, z: 0 })));
  const lead = course.nearest({ x: ball.x, y: ball.y, z: 0 }, 0, reach * 2);
  let pace = 0;
  for (let at = 0; isOn() && lead + at < course.length - 0.5; ) {
    pace = Math.min(pace + 190 * live.dt, SPEED.pushed, 16 + (course.length - lead - at) * 4);
    at += pace * live.dt;
    roll(live, ball, course.at(lead + at));
    makeWay(live, ball, actor);
    const spot = course.at(at);
    Object.assign(actor, { vx: (spot.x - actor.x) / live.dt, vy: (spot.y - actor.y) / live.dt, x: spot.x, y: spot.y });
    actor.faceMovement();
    yield;
  }
  Object.assign(actor, { vx: 0, vy: 0 });
  return distance(ball, to) < 4;
}

/** Le plus proche la pousse jusqu'au bonhomme ; s'il est dérangé en route, un autre prend le relais. Rend le dernier. */
function* carryHome(live: Live, ball: Snowball, crew: readonly Actor[], to: Point): Action<Actor | undefined> {
  let last: Actor | undefined;
  for (let tries = 0; tries < 6 && distance(ball, to) > 4; tries++) {
    for (const actor of crew) if (live.has(actor)) live.borrow(actor);
    const [actor] = crew.filter((one) => isFree(live, one)).sort((a, b) => distance(a, ball) - distance(b, ball));
    last = actor;
    if (actor) yield* push(live, actor, ball, to, () => true);
    else yield* live.wait(0.5);
  }
  // Personne n'a pu : elle finit de rouler toute seule.
  const from = { x: ball.x, y: ball.y };
  const far = distance(from, to);
  if (far > 1) yield* live.during(clamp(far / 120, 0.3, 4), (t) => roll(live, ball, { x: lerp(from.x, to.x, t), y: lerp(from.y, to.y, t) }));
  makeWay(live, ball);
  return last;
}

/** Hop, d'un bond, la tête se pose sur le corps. */
function* hoist(live: Live, { x, y, prop }: Snowball, place: Point, pusher: Actor | undefined): Action {
  pusher?.hop(130);
  live.world.playSound('boing', 1.2, 0.5);
  yield* live.during(0.45, (t) => Object.assign(prop, { x: lerp(x, place.x + TOP.x, t), y: lerp(y, place.y + TOP.y, t), z: TOP.z * t + 22 * 4 * t * (1 - t) }));
}

/** Ils tassent la neige de leurs pattes, chacun son tour. */
function* pat(live: Live, crew: readonly Actor[], place: Point, rounds: number): Action {
  const { world } = live;
  for (let i = 0; i < rounds * crew.length; i++) {
    const actor = crew[i % crew.length]!;
    if (!isFree(live, actor)) continue;
    actor.face(place);
    actor.hop(92);
    const side = Math.sign(place.x - actor.x) * 70;
    world.spray({ x: actor.x + side * 0.12, y: actor.y + 1 }, 3, SNOW, { count: 6, power: 78, spread: 5, side });
    if (i % 2 === 0) world.playSound('rustle', randomBetween(0.7, 0.9), 0.35);
    yield* live.wait(0.17);
  }
}

/** Il lance l'écharpe, qui vole jusque-là en cloche. */
function* fling(live: Live, prop: Prop, to: Point & { z: number }): Action {
  const from = { x: prop.x, y: prop.y, z: prop.z };
  live.world.playSound('pickup', 1.1, 0.7);
  yield* live.during(0.5, (t) => Object.assign(prop, { x: lerp(from.x, to.x, t), y: lerp(from.y, to.y, t), z: lerp(from.z, to.z, t) + 30 * 4 * t * (1 - t) }));
}
