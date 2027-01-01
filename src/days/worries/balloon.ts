import { clamp, damp, distance, pick, randomBetween } from '../../core/math';
import type { Point } from '../../core/types';
import type { Game } from '../../game';
import type { Action } from '../../story/acting';
import type { Prop } from '../../world/partings';
import type { DecorInstance } from '../../world/things';
import type { World } from '../../world/world';
import type { Live } from '../live';
import { explain, gather, mope, thank, untilHelped, wingless, worry } from './worry';

/** On secoue l'arbre trois fois, et le ballon se décroche. */
const SHAKES = 3;
const TREE = /^(tree|berry_tree)/;
/** L'arbre se voit en entier, ballon compris, et un animal peut s'en approcher à cette distance. */
const SKY = 160;
const REACH = 125;
/** Où le ballon se prend dans les branches : à côté du tronc, la ficelle sous le haut du feuillage. */
const CAUGHT = { x: 24, below: 40 } as const;
/** Le milieu du ballon, au-dessus du bout de sa ficelle ; et combien de couleurs il existe. */
const HEART = 33;
const COLOURS = 5;
const AHEAD = 60;
/** Accroché à la ficelle, il s'envole jusque-là. */
const FLIGHT = { up: 34, seconds: 3.4, sway: 9 } as const;
/** Ce qui tombe des branches, selon la saison. */
const LEAVES: Record<string, readonly string[]> = {
  spring: ['#fbd3e6', '#f29cc4', '#e06ba3', '#8fd05a'],
  summer: ['#bfe66f', '#84c74f', '#52a843', '#30893a'],
  autumn: ['#ffd977', '#f2a93d', '#dd6b2e', '#b8432c'],
  winter: ['#ffffff', '#e2edf3', '#cbdbe6', '#a9c0d3'],
};

/** Un ballon échappé de la fête se prend dans un arbre, sous le nez d'un animal qui le voulait. */
export const balloon = worry('balloon', (game) => wingless(game).length > 0 && treeNear(game) !== undefined, play);

/** L'arbre le plus proche de ce que regarde le joueur, que rien ne cache, et la place au pied, côté ranch. */
function treeNear({ world, renderer: { camera } }: Game): { tree: DecorInstance; foot: Point } | undefined {
  const { terrain } = world;
  const trees = world.decor.filter(({ def, y }) => TREE.test(def.id) && y > SKY).sort((a, b) => distance(a, camera) - distance(b, camera));
  for (const tree of trees.slice(0, 40)) {
    const foot = terrain.nearestWalkable({ x: tree.x, y: tree.y + 12 });
    if (distance(foot, tree) > REACH || (terrain.width - tree.x < 14 || tree.x < 14)) continue;
    const at = knotOf(world, tree, foot);
    const isHidden = world.decor.some((other) => other.y > tree.y && Math.abs(other.x - tree.x) < 160 && [20, 34, 44].some((up) => world.isDrawnAt(other.def, other, { x: at.x, y: tree.y - at.z - up })));
    if (!isHidden) return { tree, foot };
  }
  return undefined;
}

/** Où pend le bout de la ficelle, prise dans les branches du côté du ranch. */
const knotOf = (world: World, tree: DecorInstance, foot: Point): { x: number; z: number } => ({ x: tree.x + (Math.sign(foot.x - tree.x) || 1) * CAUGHT.x, z: world.boundsOf(tree.def, tree).height - CAUGHT.below });

function* play(live: Live): Action {
  const { world, game } = live;
  const place = treeNear(game);
  const [actor] = place ? wingless(game).sort((a, b) => distance(a, place.foot) - distance(b, place.foot)) : [];
  if (!place || !actor || !live.borrow(actor)) return;
  const { tree, foot } = place;
  const knot = knotOf(world, tree, foot);
  const side = Math.sign(foot.x - tree.x) || 1;
  // En vol, il passe devant tout : plus près de nous que l'arbre, et d'autant plus haut.
  const toy = live.prop('stray_balloon', { x: knot.x + side * 120, y: tree.y + AHEAD, z: knot.z + AHEAD + 40 }, { frame: Math.floor(Math.random() * COLOURS), opacity: 0 });
  explain(live, { x: tree.x + side * 50, y: tree.y - 40 }, 'Un ballon s’est pris dans l’arbre. Tapotez les branches pour le décrocher !');
  live.aside(live.send(actor, foot, 1.5));
  // Le vent l'apporte, et l'arbre le retient.
  const from = { x: toy.x, z: toy.z };
  yield* live.during(2.6, (t) => Object.assign(toy, { x: from.x + (knot.x - from.x) * t + Math.sin(t * 9) * 5 * (1 - t), z: from.z + (knot.z + AHEAD - from.z) * t, angle: Math.sin(t * 9) * 0.12, opacity: clamp(t * 5, 0, 1) }));
  Object.assign(toy, { y: tree.y, z: knot.z, depth: tree.y - 0.5 });
  const leaves = (count: number): void => {
    tree.rustle = 0.45;
    world.playSound('rustle', randomBetween(0.9, 1.1), 0.9);
    world.spray({ x: tree.x, y: tree.y + 1 }, knot.z - 6, LEAVES[world.sky.season?.id ?? 'summer'] ?? LEAVES.summer!, { count, power: 34, spread: 34 });
  };
  leaves(6);
  let swing = 0.3;
  let isStuck = true;
  live.aside(
    (function* () {
      while (isStuck) {
        swing = damp(swing, 0.05, 1.6, live.dt);
        toy.angle = Math.sin(world.time * 5.5) * swing;
        yield;
      }
    })(),
  );
  let shakes = 0;
  let next = 1;
  const wish = (): void => {
    actor.face({ x: tree.x, y: tree.y - 60 });
    actor.hop(120);
  };
  const heart = (): Point => ({ x: toy.x, y: toy.y - toy.z - HEART });
  const isHelped = yield* untilHelped(
    live,
    {
      actors: [actor],
      // Il montre du museau ce qui ne va pas.
      petted: () => {
        wish();
        mope(world, actor, 'tear', -side);
      },
      isTarget: (point) => distance(point, heart()) < 24 || world.isDrawnAt(tree.def, tree, point),
      tapped: () => {
        shakes++;
        swing = 0.5;
        leaves(12);
        toy.z += 5;
      },
    },
    () => shakes >= SHAKES,
    (dt) => {
      const { x, y } = heart();
      world.hint = { x, y: y - 16 };
      next -= dt;
      if (next > 0 || actor.mind.state !== 'fret') return;
      if (distance(actor, foot) > 30) {
        if (actor.mind.path.length === 0) live.aside(live.send(actor, foot, 1.5));
        next = 0.5;
        return;
      }
      next = randomBetween(1.1, 1.7);
      wish();
      if (Math.random() < 0.5) mope(world, actor, 'tear', -side);
    },
  );
  if (!isHelped) {
    // Le vent finit par s'en charger.
    world.playSound('wind', 1.1, 0.5);
    leaves(12);
  }
  isStuck = false;
  Object.assign(toy, { depth: undefined, y: tree.y + 1 });
  const start = { x: toy.x, y: toy.y, z: toy.z };
  if (!(yield* gather(live, [actor], 1))) return void (yield* goodbye(live, toy, side));
  // Il redescend vers lui, la ficelle à portée de patte.
  const grip = world.headHeight(actor) * 0.55;
  yield* live.during(1.5, (t) => Object.assign(toy, { x: start.x + (actor.x + 4 - start.x) * t, y: start.y + (actor.y + 0.5 - start.y) * t, z: start.z + (grip + 16 - start.z) * t + Math.sin(t * Math.PI) * 12, angle: Math.sin(t * 8) * 0.12 * (1 - t) }));
  if (!live.borrow(actor)) return void (yield* goodbye(live, toy, side));
  actor.hop(150);
  world.playSound('pickup', 1.3);
  yield* live.wait(0.2);
  // Et il s'envole avec, un petit moment.
  thank(live, actor, isHelped);
  const ground = { x: actor.x, y: actor.y };
  let beat = 0.5;
  for (let time = 0; time < FLIGHT.seconds && actor.mind.state === 'fret'; time += live.dt) {
    const t = time / FLIGHT.seconds;
    const up = Math.sin(Math.PI * t) ** 0.7 * FLIGHT.up;
    Object.assign(actor, { x: ground.x + Math.sin(t * Math.PI * 4) * FLIGHT.sway, z: up, vz: 0 });
    Object.assign(toy, { x: actor.x + 4, y: actor.y + 0.5, z: actor.z + grip, angle: Math.sin(t * Math.PI * 4 + 0.6) * 0.14 });
    if (t < 0.9 && Math.abs(Math.sin(t * Math.PI * 4)) < 0.1) actor.face({ x: actor.x + side * 8, y: actor.y + 14 });
    beat -= live.dt;
    if (beat < 0) {
      beat = 0.8;
      world.emote(actor, 'music');
    }
    yield;
  }
  if (actor.mind.state === 'fret') {
    Object.assign(actor, { ...ground, z: 0, vz: 0 });
    actor.jolt(5);
    world.playSound('drop', 1.3, 0.6);
  }
  yield* live.wait(0.3);
  actor.face({ x: actor.x, y: actor.y - 20 });
  yield* goodbye(live, toy, side);
}

/** Le ballon reprend sa route, et tout le monde le regarde partir. */
function* goodbye(live: Live, toy: Prop, side: number): Action {
  const { world } = live;
  const from = { x: toy.x, z: toy.z };
  const spot = { x: toy.x, y: toy.y };
  live.aside(
    (function* () {
      yield* live.wait(0.4);
      const friend = pick(live.around(spot, 200));
      if (friend) world.emote(friend, 'music');
      friend?.hop(110);
    })(),
  );
  yield* live.during(3, (t) => Object.assign(toy, { x: from.x + Math.sin(t * 7) * 8 - side * 34 * t * t, z: from.z + 190 * t * t + 24 * t, angle: Math.sin(t * 7) * 0.12, opacity: clamp((1 - t) * 3, 0, 1) }));
  live.drop(toy);
}
