import { clamp, distance, lerp, randomBetween, TAU } from '../../core/math';
import type { ItemDef, Point } from '../../core/types';
import type { Action } from '../../story/acting';
import type { Actor } from '../../world/actor';
import type { DecorInstance } from '../../world/things';
import type { World } from '../../world/world';
import type { Live } from '../live';
import { innOf } from '../worries/roof';
import { explain, thank } from '../worries/worry';
import { clearing, crewOf, rendezvous } from './season';

/** Deux arbres sur quatre sont des cerisiers : ces dessins-là sont roses au printemps. */
const CHERRY = [1, 3];
/** La cime du cerisier, d'où tombent les pétales. */
const CROWN = { reach: 34, low: 58, high: 106, hint: 124 } as const;
/** Le tapis de pétales : sa taille, et jusqu'où le vent les porte depuis l'arbre. */
const CARPET = { width: 134, height: 78, isLow: true } as const;
const DRIFT = { least: 84, most: 230 } as const;
const SQUASH = CARPET.height / CARPET.width;
const CREW = 5;
/** On secoue l'arbre trois fois, sans se presser. */
const SHAKES = 3;
const PAUSE = 0.8;
const SHOWER = 34;
/** Personne ne le secoue : au bout de ce temps, en secondes, le vent s'en charge, puis souffle encore. */
const INITIATIVE = 24;
const GUST = 4.5;
/** Le tourbillon : sa durée, et la hauteur où il emporte les pétales. */
const WHIRL = { seconds: 4.6, high: 66, turns: 2 } as const;

/** Le printemps : on secoue un cerisier, les Pokémon courent après les pétales… et le vent les prend dans sa ronde. */
export const petals = rendezvous({
  id: 'petals',
  season: 'spring',
  slot: 'midday',
  hours: [10.5, 17.5],
  pastime: 'court après les pétales',
  place: (world) => blossoming(world)?.place ?? null,
  play,
});

/** Le cerisier le plus proche de l'auberge qui a une pelouse à son pied, de notre côté de la clôture. */
function blossoming(world: World): { tree: DecorInstance; place: Point } | null {
  const inn = innOf(world);
  if (!inn) return null;
  const trees = world.decor.filter((decor) => decor.def.id === 'tree' && !decor.own && CHERRY.includes(world.variantOf(decor))).sort((a, b) => distance(a, inn) - distance(b, inn));
  for (const tree of trees) {
    const near = { x: tree.x + Math.sign(inn.x - tree.x) * 130, y: tree.y + CARPET.height / 2 + 14 };
    const gap = (at: Point): number => Math.hypot(at.x - tree.x, at.y - CARPET.height / 2 - tree.y);
    const place = clearing(world, CARPET, near, (at) => gap(at) > DRIFT.least && gap(at) < DRIFT.most, DRIFT.most);
    if (place) return { tree, place };
  }
  return null;
}

function* play(live: Live, place: Point): Action {
  const { world, game } = live;
  const { flurry } = world;
  const [petal, carpet] = [world.decorDef('fall_petals'), world.decorDef('petal_carpet')];
  const tree = blossoming(world)?.tree;
  if (!petal || !carpet || !tree) return;
  const center = { x: place.x, y: place.y - CARPET.height / 2 };
  const top = { x: tree.x, y: tree.y - CROWN.hint };
  let crew = crewOf(live, center, CREW);
  explain(live, { x: (tree.x + center.x) / 2, y: (tree.y + center.y) / 2 - 24 }, 'Secouez le cerisier : les Pokémon adorent courir après les pétales !', 'petals');
  const shake = (count: number): void => {
    tree.rustle = 0.5;
    world.playSound('rustle', randomBetween(0.95, 1.15), 0.9);
    for (let i = 0; i < count; i++) shed(world, petal, tree, center, randomBetween(0, 0.5));
  };
  shake(12);
  for (const actor of crew) {
    live.borrow(actor, live.isTrial);
    world.emote(actor, 'surprise');
  }
  let isPlaying = true;
  live.aside(chase(live, crew, center, tree, () => isPlaying));

  // ── On secoue ──────────────────────────────────────────────────────────────
  let shakes = 0;
  let isHelped = false;
  let rest = 0;
  let isAsked = false;
  world.care = {
    actors: crew,
    petted: (actor) => {
      actor.face(tree);
      actor.hop(110);
    },
    isTarget: (point) => distance(point, { x: top.x, y: top.y + 6 }) < 26 || world.isDrawnAt(tree.def, tree, point),
    tapped: () => (isAsked = isHelped = true),
  };
  let patience: number = INITIATIVE;
  yield* live.wait(1.2);
  for (let idle = 0, shiver = 3; shakes < SHAKES; idle += live.dt) {
    crew = crew.filter((actor) => live.has(actor));
    if (crew.length === 0) break;
    for (const actor of crew) live.borrow(actor);
    rest -= live.dt;
    if ((isAsked || idle > patience) && rest <= 0) {
      if (!isAsked) world.playSound('wind', 1.2, 0.6);
      patience = isAsked ? INITIATIVE : GUST;
      isAsked = false;
      rest = PAUSE;
      idle = 0;
      shakes++;
      shake(SHOWER);
    }
    // En attendant, l'arbre frissonne : c'est lui qu'il faut toucher.
    if ((shiver -= live.dt) <= 0) {
      shiver = randomBetween(2.2, 3.4);
      tree.rustle = 0.25;
      for (let i = 0; i < 3; i++) shed(world, petal, tree, center, randomBetween(0, 0.4));
    }
    world.hint = top;
    yield;
  }
  world.care = world.hint = null;
  yield* live.wait(1.6);

  // ── La ronde ───────────────────────────────────────────────────────────────
  isPlaying = false;
  world.playSound('wind', 1.25, 0.8);
  tree.rustle = 0.5;
  crew = crew.filter((actor) => live.has(actor));
  live.aside(dance(live, crew, center));
  flurry.stir((from) => whirl(center, from));
  for (let i = 0; i < 46; i++) shed(world, petal, tree, center, randomBetween(0, 1.2));
  yield* live.wait(1.9);
  flurry.stir((from) => whirl(center, from));
  yield* live.wait(WHIRL.seconds * 0.62);
  // Ils se reposent là où le vent les laisse : le tapis apparaît sous eux.
  game.leaveTrace({ season: 'spring', ...place }, live.isTrial);
  const { trace } = world;
  if (trace) trace.opacity = 0;
  yield* live.during(1.6, (t) => trace && (trace.opacity = t));
  for (const actor of crew) {
    if (live.has(actor) && live.borrow(actor)) thank(live, actor, isHelped);
    yield* live.wait(0.12);
  }
  yield* live.wait(1.2);
  for (const actor of crew) live.free(actor);
  yield* live.during(2.6, (t) => (flurry.opacity = 1 - t));
}

/** Un pétale se détache de la cime, et le vent l'emporte vers la pelouse. */
function shed({ flurry }: World, petal: ItemDef, tree: Point, center: Point, delay: number): void {
  const [a, b] = [randomBetween(0, TAU), randomBetween(0, TAU)];
  const [near, far] = [Math.sqrt(Math.random()), Math.sqrt(Math.random())];
  const from = { x: tree.x + Math.cos(a) * near * CROWN.reach, y: tree.y, z: lerp(CROWN.low, CROWN.high, (Math.sin(a) * near + 1) / 2) };
  flurry.send(petal, from, { x: center.x + (Math.cos(b) * far * CARPET.width) / 2, y: center.y + (Math.sin(b) * far * CARPET.height) / 2 }, { seconds: randomBetween(1.9, 3), delay, sway: 12, lift: randomBetween(0, 16) });
}

/** Il tourne autour du milieu, monte, puis se pose dans l'un des trois bras de la ronde. */
function whirl(center: Point, from: Point): { to: Point; seconds: number; path: (t: number) => Point & { z: number } } {
  const start = { angle: Math.atan2((from.y - center.y) / SQUASH, from.x - center.x), r: Math.hypot(from.x - center.x, (from.y - center.y) / SQUASH) };
  const r = Math.sqrt(Math.random()) * (CARPET.width / 2 - 6);
  // Le même enroulement que celui du tapis (scripts/decors/seasons.mjs).
  const angle = (Math.floor(randomBetween(0, 3)) / 3) * TAU + (r / (CARPET.width / 2)) * 3.4 + randomBetween(-0.5, 0.5);
  const turn = ((((angle - start.angle) % TAU) + TAU) % TAU) + TAU * WHIRL.turns;
  const high = randomBetween(0.35, 1) * WHIRL.high;
  const spot = (a: number, reach: number): Point => ({ x: center.x + Math.cos(a) * reach, y: center.y + Math.sin(a) * reach * SQUASH });
  return {
    to: spot(angle, r),
    seconds: WHIRL.seconds * randomBetween(0.85, 1.1),
    path: (t) => {
      // Il prend de la vitesse, puis ralentit en se posant.
      const eased = t * t * (3 - 2 * t);
      return { ...spot(start.angle + turn * eased, lerp(start.r, r, eased) * (1 - 0.2 * Math.sin(Math.PI * t))), z: high * Math.sin(Math.PI * clamp(t * 1.02, 0, 1)) };
    },
  };
}

/** Chacun court vers l'endroit où un pétale va se poser, et saute pour l'attraper. */
function* chase(live: Live, crew: readonly Actor[], center: Point, tree: Point, isGoing: () => boolean): Action {
  const { world } = live;
  const goals = new Map<Actor, Point>();
  const seek = function* (actor: Actor, rank: number): Action {
    yield* live.wait(0.4 + rank * 0.12);
    // D'abord, ils accourent sur la pelouse.
    const angle = (rank / crew.length) * TAU + 0.5;
    goals.set(actor, { x: center.x + Math.cos(angle) * 40, y: center.y + Math.sin(angle) * 24 });
    yield* live.send(actor, goals.get(actor)!, 1.4);
    while (isGoing() && live.has(actor)) {
      if (actor.mind.state !== 'fret') {
        yield;
        continue;
      }
      // Assez loin des autres : on ne se marche pas dessus.
      const crowd = [...goals].filter(([other]) => other !== actor).map(([, goal]) => goal);
      const room = (to: Point): number => Math.min(99, ...crowd.map((goal) => distance(goal, to)));
      const [flake] = world.flurry.flakes.filter(({ t, to }) => t > 0.1 && t < 0.55 && room(to) > 30).sort((a, b) => distance(a.to, actor) - distance(b.to, actor));
      if (!flake) {
        actor.face(tree);
        if (Math.random() < 0.4) actor.hop(80);
        yield* live.wait(randomBetween(0.5, 1.1));
        continue;
      }
      goals.set(actor, flake.to);
      for (const steps = live.send(actor, flake.to, 1.45); isGoing() && flake.t < 0.96 && !steps.next().done; ) yield;
      if (!isGoing() || actor.mind.state !== 'fret') continue;
      actor.mind.path = [];
      actor.hop(randomBetween(120, 150));
      if (Math.random() < 0.3) world.emote(actor, 'music');
      yield* live.wait(randomBetween(0.35, 0.8));
    }
  };
  yield* live.together(...crew.map(seek));
}

/** Au milieu de la ronde, ils tournent sur eux-mêmes, le nez en l'air. */
function* dance(live: Live, crew: readonly Actor[], center: Point): Action {
  const spin = function* (actor: Actor, rank: number): Action {
    const angle = (rank / crew.length) * TAU + 0.5;
    if (!live.borrow(actor)) return;
    yield* live.send(actor, { x: center.x + Math.cos(angle) * 34, y: center.y + 6 + Math.sin(angle) * 20 }, 1.3);
    for (let i = 0, side = rank * 2; i < 16 && live.has(actor) && actor.mind.state === 'fret'; i++, side++) {
      actor.face({ x: actor.x + Math.cos((side / 8) * TAU) * 20, y: actor.y + Math.sin((side / 8) * TAU) * 20 });
      if (i % 5 === rank % 5) actor.hop(120);
      yield* live.wait(0.2);
    }
    if (live.has(actor) && actor.mind.state === 'fret') actor.face({ x: actor.x, y: actor.y + 20 });
  };
  yield* live.together(...crew.map(spin));
}
