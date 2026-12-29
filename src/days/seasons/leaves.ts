import { widthOf } from '../../ai/leisure';
import { distance, randomBetween, TAU } from '../../core/math';
import type { ItemDef, Point } from '../../core/types';
import type { Action } from '../../story/acting';
import type { Actor } from '../../world/actor';
import type { Flake } from '../../world/flurry';
import type { Prop } from '../../world/partings';
import type { World } from '../../world/world';
import type { Live } from '../live';
import { innOf } from '../worries/roof';
import { explain, isClear, thank } from '../worries/worry';
import { clearing, crewOf, isLawn, rendezvous } from './season';

/** Le grand tas grandit à chaque petit tas qu'on lui pousse : une image de plus à chaque fois. */
const HEAPS = 4;
const HEAP_FRAMES = 4;
/** La place du grand tas, à gauche devant l'auberge, et la hauteur de son milieu. */
const PLACE = { x: -110, y: 176, width: 116, height: 62, rise: 14 } as const;
/** Le vent dépose les petits tas autour, à l'une de ces distances, assez écartés les uns des autres. */
const RINGS = [118, 132, 104, 146] as const;
const ANGLES = 24;
const APART = 0.95;
const SQUASH = 0.8;
/** Ils disparaissent dans le grand une fois à cette distance de son milieu. */
const RIM = { x: 34, y: 16 } as const;
/** Un petit tas se touche dans ce rayon. */
const TOUCH = 30;
/** Personne n'y touche : au bout de ce temps, en secondes, un Pokémon commence tout seul, et les autres suivent. */
const INITIATIVE = 24;
const BREATH = 2;
const LEAVES = { mound: 26, heap: 15, loose: 34 } as const;

/** L'automne : le vent sème des tas de feuilles, on les pousse tous ensemble… et on plonge dedans. */
export const leaves = rendezvous({
  id: 'leaves',
  season: 'autumn',
  slot: 'midday',
  hours: [10.5, 17.5],
  pastime: 'joue dans les feuilles',
  place: (world) => {
    const inn = innOf(world);
    return inn ? clearing(world, PLACE, { x: inn.x + PLACE.x, y: inn.y + PLACE.y }, (at) => heapsAround(world, at).length === HEAPS) : null;
  },
  play,
});

interface Heap extends Point {
  prop: Prop;
  /** Il attend qu'on le touche, puis qu'un Pokémon soit libre, puis il glisse, puis il n'est plus là. */
  state: 'idle' | 'called' | 'pushed' | 'in';
}

const middle = ({ x, y }: Point): Point => ({ x, y: y - PLACE.rise });

/** Du milieu du grand tas vers ce point. */
function heading(from: Point, to: Point): Point {
  const gap = distance(from, to) || 1;
  return { x: (to.x - from.x) / gap, y: (to.y - from.y) / gap };
}

/** Où un petit tas touche le grand, en arrivant de ce côté. */
const rim = (center: Point, { x, y }: Point): Point => ({ x: center.x + x * RIM.x, y: center.y + y * RIM.y });

/** De quoi poser quatre petits tas autour d'un grand, chacun avec la voie libre jusqu'à lui et de la place derrière pour le pousser. */
function heapsAround(world: World, place: Point): Point[] {
  const { terrain } = world;
  const center = middle(place);
  const found: { at: Point; angle: number }[] = [];
  for (const ring of RINGS) {
    for (let i = 0; i < ANGLES && found.length < HEAPS; i++) {
      // Un coup d'un côté, un coup de l'autre.
      const angle = (((i * 7) % ANGLES) / ANGLES) * TAU + 0.35;
      if (found.some((other) => Math.cos(other.angle - angle) > Math.cos(APART))) continue;
      const at = { x: Math.round(center.x + Math.cos(angle) * ring), y: Math.round(center.y + Math.sin(angle) * ring * SQUASH) };
      const way = heading(center, at);
      const behind = { x: at.x + way.x * 38, y: at.y + way.y * 34 };
      const end = { x: center.x + way.x * (RIM.x + 34), y: center.y + way.y * (RIM.y + 34) };
      if (isLawn(world, { x: at.x, y: at.y + 4 }, { width: 44, height: 18 }) && isClear(world, behind) && terrain.isLineFree(behind, end)) found.push({ at, angle });
    }
  }
  return found.map(({ at }) => at);
}

function* play(live: Live, place: Point): Action {
  const { world, game } = live;
  const { flurry } = world;
  const [mound, heapDef, leaf] = ['leaf_mound', 'leaf_heap', 'fall_leaves'].map((id) => world.decorDef(id));
  if (!mound || !heapDef || !leaf) return;
  const center = middle(place);
  const heaps = heapsAround(world, place).map((at): Heap => ({ ...at, prop: live.prop(heapDef, at, { frame: 0, opacity: 0 }), state: 'idle' }));
  let crew = crewOf(live, place, HEAPS);
  const drift = live.prop(mound, place, { frame: 0, opacity: 0 });
  explain(live, center, 'Touchez les petits tas : les Pokémon les poussent jusqu’au grand !', 'leaves');
  world.playSound('wind', 1.1, 0.8);
  for (const actor of crew) {
    live.borrow(actor, live.isTrial);
    world.emote(actor, 'surprise');
  }
  live.aside(settleDown(live, crew, center, heaps));
  // Le vent apporte les feuilles : là où elles tombent, le tas monte.
  const falling = [{ at: center, count: LEAVES.mound, spread: { x: 26, y: 10 } }, ...heaps.map((at) => ({ at, count: LEAVES.heap, spread: { x: 13, y: 6 } }))].map(({ at, count, spread }, rank) =>
    Array.from({ length: count }, (_, i) => {
      const angle = randomBetween(0, TAU);
      const far = Math.sqrt(Math.random());
      return blow(world, leaf, { x: at.x + Math.cos(angle) * far * spread.x, y: at.y - 4 + Math.sin(angle) * far * spread.y }, 0.2 + rank * 0.25 + (i / count) * 2.4);
    }),
  );
  for (let i = 0; i < LEAVES.loose; i++) blow(world, leaf, { x: center.x + randomBetween(-170, 170), y: center.y + randomBetween(-120, 120) }, randomBetween(0, 3));
  const share = (flakes: readonly (Flake | undefined)[]): number => flakes.filter((flake) => !flake || flake.t >= 1).length / flakes.length;
  // Il se devine dès les premières feuilles, puis monte avec elles.
  const emerge = (prop: Prop, done: number): number => (done > 0 ? Math.min(1, (prop.opacity ?? 1) + live.dt * 3) : 0);
  for (;;) {
    const [own, ...others] = falling.map(share) as [number, ...number[]];
    drift.opacity = emerge(drift, own);
    others.forEach((done, i) => Object.assign(heaps[i]!.prop, { opacity: emerge(heaps[i]!.prop, done), frame: Math.min(HEAP_FRAMES - 1, Math.floor(done * HEAP_FRAMES)) }));
    if (own === 1 && others.every((done) => done === 1)) break;
    yield;
  }
  // Tout est tombé : on contourne le tas, et qui se trouvait dessous en sort d'un bond.
  live.drop(drift);
  world.trace = { def: mound, x: place.x, y: place.y, frame: 0 };
  world.rebuild();

  // ── Au travail ─────────────────────────────────────────────────────────────
  const busy = new Set<Actor>();
  let rank = 0;
  let isHelped = false;
  let patience: number = INITIATIVE;
  const heapAt = (point: Point): Heap | undefined => heaps.filter(({ state }) => state === 'idle').sort((a, b) => distance(a, point) - distance(b, point)).find(({ x, y }) => Math.hypot(point.x - x, point.y - y + 9) < TOUCH);
  const call = (heap: Heap | undefined): void => {
    if (!heap || heap.state !== 'idle') return;
    heap.state = 'called';
    toss(world, leaf, heap, 4, 16);
    world.playSound('rustle', 1.1, 0.5);
  };
  const nearest = (to: Point): Heap | undefined => heaps.filter(({ state }) => state === 'idle').sort((a, b) => distance(a, to) - distance(b, to))[0];
  const bring = function* (actor: Actor, heap: Heap): Action {
    const isIn = yield* push(live, actor, heap, center, leaf);
    busy.delete(actor);
    if (!isIn) {
      heap.state = 'idle';
      return;
    }
    heap.state = 'in';
    live.drop(heap.prop);
    rank++;
    // Les feuilles volent : on ne le voit pas grandir d'un coup.
    toss(world, leaf, center, rank < HEAPS ? 16 : 30, rank < HEAPS ? 46 : 70);
    world.playSound('rustle', 0.8 + rank * 0.08, 0.7);
    if (rank < HEAPS) world.reshape(rank);
    else game.leaveTrace({ season: 'autumn', ...place }, live.isTrial);
    if (!live.has(actor)) return;
    actor.hop(120);
    world.emote(actor, 'music');
  };
  world.care = {
    actors: crew,
    petted: (actor) => {
      [isHelped, patience] = [true, INITIATIVE];
      if (!busy.has(actor)) call(nearest(actor));
    },
    isTarget: (point) => heapAt(point) !== undefined,
    tapped: (point) => {
      [isHelped, patience] = [true, INITIATIVE];
      call(heapAt(point));
    },
  };
  let itch = 2;
  for (let idle = 0; rank < HEAPS; idle += live.dt) {
    crew = crew.filter((actor) => live.has(actor));
    if (crew.length === 0) break;
    for (const actor of crew) live.borrow(actor);
    for (const heap of heaps.filter(({ state }) => state === 'called')) {
      const [actor] = crew.filter((one) => !busy.has(one) && one.mind.state === 'fret').sort((a, b) => distance(a, heap) - distance(b, heap));
      if (!actor) break;
      heap.state = 'pushed';
      busy.add(actor);
      live.aside(bring(actor, heap));
    }
    if (busy.size > 0) idle = 0;
    if (idle > patience) {
      call(nearest(crew[0]!));
      patience = BREATH;
    }
    const next = nearest(game.renderer.camera);
    world.hint = next ? { x: next.x, y: next.y - 32 } : null;
    itch -= live.dt;
    if (itch <= 0) {
      // Un petit tas frémit, et ceux qui attendent sautent d'impatience.
      itch = randomBetween(1.1, 2);
      if (next) toss(world, leaf, next, 2, 14);
      const [waiting] = crew.filter((actor) => !busy.has(actor) && actor.mind.state === 'fret' && actor.mind.path.length === 0).sort(() => Math.random() - 0.5);
      if (waiting && next) {
        waiting.face(next);
        waiting.hop(85);
      }
    }
    yield;
  }
  world.care = world.hint = null;
  if (rank < HEAPS) game.leaveTrace({ season: 'autumn', ...place }, live.isTrial);

  // ── Et on plonge ───────────────────────────────────────────────────────────
  yield* live.wait(0.6);
  crew = crew.filter((actor) => live.has(actor));
  for (const actor of crew) {
    if (live.borrow(actor)) thank(live, actor, isHelped);
    yield* live.wait(0.12);
  }
  yield* live.wait(0.9);
  const { trace } = world;
  for (const actor of trace ? crew.sort((a, b) => widthOf(world, a) - widthOf(world, b)) : []) {
    if (live.has(actor) && live.borrow(actor) && live.treat(actor, trace!)) yield* live.wait(0.9);
  }
  yield* live.wait(3.5);
  for (const actor of crew) live.free(actor);
  yield* live.during(3, (t) => (flurry.opacity = 1 - t));
}

/** Une feuille arrive de loin, du côté d'où souffle le vent. */
function blow(world: World, leaf: ItemDef, to: Point, delay: number): Flake | undefined {
  return world.flurry.send(leaf, { x: to.x + randomBetween(240, 420), y: to.y - randomBetween(20, 110), z: randomBetween(60, 150) }, to, { seconds: randomBetween(1.9, 2.8), delay, sway: 12 });
}

/** Quelques feuilles sautent de là et retombent autour. */
function toss(world: World, leaf: ItemDef, { x, y }: Point, count: number, reach: number): void {
  for (let i = 0; i < count; i++) {
    const angle = randomBetween(0, TAU);
    const far = randomBetween(0.45, 1) * reach;
    world.flurry.send(leaf, { x: x + Math.cos(angle) * far * 0.3, y: y + Math.sin(angle) * far * 0.15, z: randomBetween(6, 18) }, { x: x + Math.cos(angle) * far, y: y + Math.sin(angle) * far * 0.6 }, { seconds: randomBetween(0.8, 1.4), sway: 5, lift: randomBetween(14, 34) });
  }
}

/** Ils font cercle autour du grand tas, entre les petits, et regardent tomber les feuilles. */
function* settleDown(live: Live, crew: readonly Actor[], center: Point, heaps: readonly Point[]): Action {
  const { terrain } = live.world;
  const angles = heaps.map(({ x, y }) => Math.atan2((y - center.y) / SQUASH, x - center.x)).sort((a, b) => a - b);
  const seats = angles.map((angle, i) => {
    const between = (angle + (angles[i + 1] ?? angles[0]! + TAU)) / 2;
    return terrain.nearestWalkable({ x: center.x + Math.cos(between) * 78, y: center.y + Math.sin(between) * 58 });
  });
  yield* live.wait(0.9);
  yield* live.together(
    ...crew.map((actor) => {
      const [seat] = seats.sort((a, b) => distance(a, actor) - distance(b, actor)).splice(0, 1);
      return (function* (): Action {
        yield* live.send(actor, seat ?? center, 1.25);
        if (actor.mind.state === 'fret') actor.face(center);
      })();
    }),
  );
}

/** Il passe derrière le petit tas et le pousse tout droit jusqu'au grand ; faux s'il a dû s'arrêter en route. */
function* push(live: Live, actor: Actor, heap: Heap, center: Point, leaf: ItemDef): Action<boolean> {
  const { world } = live;
  const way = heading(center, heap);
  const reach = 15 + Math.max(8, widthOf(world, actor) * 0.42);
  const isGoing = (): boolean => live.has(actor) && actor.mind.state === 'fret';
  yield* live.send(actor, { x: heap.x + way.x * reach, y: heap.y + way.y * reach * 0.9 }, 1.6);
  if (!isGoing() || distance(actor, heap) > reach + 16) return false;
  actor.face(center);
  yield* live.wait(0.25);
  actor.jolt(5);
  // Le tas reste devant lui, à la même distance : il avance quand il avance.
  const ahead = { x: heap.x - actor.x, y: heap.y - actor.y };
  const end = rim(center, way);
  const { mind } = actor;
  Object.assign(mind, { path: [{ x: end.x - ahead.x, y: end.y - ahead.y }], closest: Infinity, stuckFor: 0, duration: 0.85 });
  let shed = 0;
  while (isGoing() && mind.path.length > 0) {
    Object.assign(heap, { x: actor.x + ahead.x, y: actor.y + ahead.y });
    Object.assign(heap.prop, { x: heap.x, y: heap.y });
    shed -= live.dt;
    if (shed <= 0) {
      shed = 0.16;
      toss(world, leaf, heap, 1, 24);
      if (Math.random() < 0.4) world.playSound('rustle', randomBetween(1, 1.3), 0.25);
    }
    yield;
  }
  return isGoing() && distance(heap, end) < 12;
}

