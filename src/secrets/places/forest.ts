import { chance, distance, randomBetween } from '../../core/math';
import type { Action } from '../../story/acting';
import type { Actor } from '../../world/actor';
import type { Walker } from '../../world/partings';
import type { DecorInstance } from '../../world/things';
import type { Backstage, Script } from '../backstage';
import { helpsOf } from '../locals';
import { passing } from '../ranch';
import { amuse, champion, disguise, every, isLate, OVER, peep, resident, rise, snore, type Tile } from './common';

const [BEETLE, FERRET, SQUIRREL] = ['ramure', 'ficelle', 'volute'] as const;
const [LEAVES, PIPS, GLOW] = [
  ['#cfe88a', '#8fc45c', '#5f9a44'],
  ['#6b3f24', '#8a5a34', '#f4e2b0'],
  ['#dffcff', '#9ff0ff', '#63cfe8'],
] as const;

// ── Sylvie et son compte ─────────────────────────────────────────────────────

/** Elle compte les arbres en tournant sur elle-même ; le compte n'y est pas, alors elle recommence. */
function* count(stage: Backstage, who: Walker, mate: Actor): Action {
  const { carnet, world } = stage;
  stage.aside(amuse(stage, mate, who));
  for (;;) {
    for (const way of [1, 2, 3, 4, 5, 6, 7, 0]) {
      yield* stage.turn(who, way, 0.2);
      // Un arbre de plus, d'un petit signe de tête.
      if (!who.isGreeting) yield* stage.during(0.22, (t) => (who.z = 2 * 4 * t * (1 - t)));
      yield* stage.wait(randomBetween(0.4, 0.75));
    }
    yield* stage.until(() => !who.isGreeting, 0.2);
    if (carnet.has('ranger.tree')) {
      world.emoteAt(who, OVER, 'music', 2);
      yield* stage.jump(who);
    } else {
      world.emoteAt(who, OVER, 'sulk');
      for (const way of [7, 1, 0]) yield* stage.turn(who, way, 0.24);
    }
    yield* stage.wait(randomBetween(2.5, 5));
  }
}

/** Où pousse l'arbre de trop : à côté des vrais, et jamais longtemps au même endroit. */
const GROVES: readonly Tile[] = [[22.9, 29.3], [36.4, 32.4], [38.3, 15.4], [26.4, 13.7]];
/** Il faut l'avoir aidée tant de fois pour qu'il se laisse compter. */
const TRUSTED = 2;

/** L'arbre de trop n'est pas un arbre : c'est Ramure, et ses grands bois. Touché trop tôt, il fait semblant ; et dès qu'on regarde ailleurs, il est ailleurs. */
function* extraTree(stage: Backstage): Action {
  const { carnet, game, world } = stage;
  const home = game.outing?.biome.resident;
  if (!home || game.tutorial) return;
  const beside = { x: home.x - 34, y: home.y + 2 };
  let place = Math.floor(stage.luck(41) * GROVES.length);
  const grove = (step = 0) => stage.spot(...GROVES[(place + step) % GROVES.length]!);
  const isHome = carnet.has('ranger.tree');
  const tree = yield* passing(stage, BEETLE, isHome ? beside : grove());
  if (!tree) return;
  tree.face({ x: tree.x, y: tree.y + 60 });
  let isUneasy = false;
  while (!isHome) {
    const isTouched = yield* stage.touched(tree, { whilst: () => !isUneasy || stage.isInView(tree, 40) || stage.isInView(grove(1), 40) });
    if (!isTouched) {
      place++;
      isUneasy = false;
      Object.assign(tree, grove());
      continue;
    }
    if (carnet.nextOf('ranger') === 'ranger.tree' && helpsOf(game, 'ranger') >= TRUSTED) break;
    isUneasy = true;
    tree.jolt(4);
    world.playSound('rustle', 0.8, 0.5);
    world.emote(tree, 'surprise');
    yield* stage.wait(0.8);
  }
  if (!isHome) {
    carnet.find('ranger.tree', { x: tree.x, y: tree.y - 30 });
    world.playSound('fanfare', 1.3, 0.5);
    world.spray(tree, 22, LEAVES, { count: 16, power: 80, spread: 12 });
    tree.hop(150);
    world.emote(tree, 'heart', 3);
    yield* stage.wait(1.1);
    // Il a le droit d'être compté, maintenant : il va se mettre à côté d'elle.
    yield* stage.walk(tree, 84, [beside]);
    tree.face({ x: tree.x, y: tree.y + 60 });
    const { local } = stage;
    if (local) {
      world.emoteAt(local.who, OVER, 'heart', 3);
      yield* stage.jump(local.who, 2);
    }
  }
  yield* amuse(stage, tree, home);
}

// ── Les petits secrets ───────────────────────────────────────────────────────

/** Les coins de hautes herbes, et de combien une touffe est loin de la suivante. */
const PATCHES: readonly Tile[] = [[36, 25.6], [8, 27], [31.5, 13.8], [16, 31]];
const RUSH = { reach: 92, step: 20, pace: 0.12, caught: 1.2 } as const;

/** Quelque chose traverse les hautes herbes, trop vite pour qu'on le voie : on ne voit que l'herbe qui bouge. */
function* rush(stage: Backstage): Action {
  const { carnet, world } = stage;
  const species = yield* stage.summon({ speciesId: FERRET, variant: false });
  if (!species) return;
  for (;;) {
    yield* stage.wait(randomBetween(6, carnet.has('forest.rush') ? 34 : 14));
    const patch = PATCHES.map((one) => stage.spot(...one)).find((one) => stage.isInView(one, 50));
    if (!patch) continue;
    const tufts = every(stage, 'tall_grass').filter((tuft) => distance(tuft, patch) < RUSH.reach * 1.3);
    const way = chance(0.5) ? 1 : -1;
    const [from, tilt] = [patch.y + randomBetween(-26, 40), randomBetween(-0.3, 0.3)];
    const line: DecorInstance[] = [];
    for (let x = -RUSH.reach; x <= RUSH.reach; x += RUSH.step) {
      const at = { x: patch.x + x * way, y: from + x * tilt };
      const [tuft] = tufts.filter((one) => !line.includes(one) && distance(one, at) < 30).sort((a, b) => distance(a, at) - distance(b, at));
      if (tuft) line.push(tuft);
    }
    if (line.length < 4) continue;
    let caught: DecorInstance | null = null;
    for (const tuft of line) {
      if (caught) break;
      tuft.rustle = 0.5;
      world.clip({ x: tuft.x, y: tuft.y });
      world.playSound('rustle', 1.7, 0.3);
      const until = stage.time + RUSH.caught;
      stage.aside(
        (function* (): Action {
          if (yield* stage.touched(tuft, { whilst: () => !caught && stage.time < until })) caught = tuft;
        })(),
      );
      yield* stage.wait(RUSH.pace);
    }
    for (let time = 0; time < RUSH.caught && !caught; time += stage.dt) yield;
    // Pour le typage : c'est une autre action qui l'attrape.
    const tuft = caught as DecorInstance | null;
    if (!tuft) continue;
    const ferret = stage.friend(FERRET, { x: tuft.x, y: tuft.y + 1 });
    ferret.hop(130);
    world.spray(tuft, 10, LEAVES, { count: 18, power: 110, spread: 12 });
    world.playSound('pickup', 2, 0.7);
    world.emote(ferret, 'surprise');
    yield* stage.wait(0.6);
    carnet.find('forest.rush', { x: tuft.x, y: tuft.y - 20 });
    // Il file ventre à terre, et l'herbe s'ouvre derrière lui.
    yield* stage.glide(ferret, { x: tuft.x + way * 900, y: tuft.y + 6, z: 0 }, 1.1, 9);
    stage.dismiss(ferret);
  }
}

/** Dans le grand arbre, quelqu'un goûte les fruits et jette les pépins. */
const BRANCH = { x: 84, z: 116, hidden: 34, shown: 9, every: [2.6, 5] } as const;

function* branch(stage: Backstage): Action {
  const { carnet, world } = stage;
  const tree = stage.decor('great_tree');
  if (!tree) return;
  const seat = { x: tree.x + BRANCH.x, y: tree.y + 1, z: BRANCH.z };
  const squirrel = yield* passing(stage, SQUIRREL, seat);
  if (!squirrel) return;
  squirrel.dip = { depth: BRANCH.hidden, into: 'leaves' };
  squirrel.face({ x: seat.x - 20, y: seat.y + 60 });
  const nook = { x: seat.x - 22, y: seat.y - seat.z - 34, width: 44, height: 46 };
  const spit = (): void => {
    world.spray({ x: seat.x - 4, y: seat.y + 10 }, seat.z + 4, PIPS, { count: 2, power: 24, spread: 4 });
    if (stage.isInView({ x: seat.x, y: seat.y - seat.z }, 0)) world.playSound('drop', 2.2, 0.25);
  };
  while (yield* peep(stage, squirrel, { ...BRANCH, things: [squirrel, nook], onPeep: spit })) {
    world.playSound('rustle', 1.1);
    world.spray({ x: seat.x, y: seat.y + 2 }, seat.z, LEAVES, { count: 14, power: 60, spread: 16 });
    yield* rise(stage, squirrel, 0, 0.3);
    world.emote(squirrel, 'surprise');
    carnet.find('forest.branch', { x: seat.x, y: seat.y - seat.z });
    squirrel.hop(90);
    yield* stage.wait(1.6);
    for (const rest of [0.2, 0.2, 0.5]) {
      spit();
      yield* stage.wait(rest);
    }
    yield* rise(stage, squirrel, BRANCH.hidden, 0.4);
    yield* stage.wait(2);
  }
}

/** La nuit, Ronce dort avec sa peluche ; quand on la touche, il la cache, trop tard. */
function* cuddly(stage: Backstage): Action {
  const { carnet, world } = stage;
  const boar = yield* champion(stage);
  for (;;) {
    yield* stage.until(() => isLate(stage), 1);
    const stand = boar.perch ?? 0;
    const beside = { x: boar.x - 27, y: boar.y + 1 };
    const toy = stage.prop('plush_octobre', { ...beside, z: stand });
    let isAsleep = true;
    const doze = (): void => {
      boar.mood = 'sleep';
      stage.aside(snore(stage, boar, () => isAsleep && isLate(stage)));
    };
    doze();
    while (isLate(stage)) {
      if (!(yield* stage.touched(toy, { whilst: () => isLate(stage) }))) break;
      isAsleep = false;
      boar.mood = 'idle';
      world.playSound('boing', 1.4, 0.6);
      world.emote(boar, 'surprise');
      boar.hop(110);
      yield* stage.wait(0.4);
      carnet.find('forest.cuddly', { x: toy.x, y: toy.y - stand });
      // Derrière son dos, ni vu ni connu.
      toy.depth = boar.y - 1;
      yield* stage.during(0.4, (t) => (toy.x = beside.x + (boar.x - beside.x) * t));
      for (const side of [-60, 60, 0]) {
        boar.face({ x: boar.x + side, y: boar.y + 40 });
        yield* stage.wait(0.55);
      }
      world.emote(boar, 'music');
      yield* stage.wait(1.6);
      yield* stage.during(0.5, (t) => (toy.x = boar.x + (beside.x - boar.x) * t));
      toy.depth = undefined;
      isAsleep = true;
      doze();
    }
    // Au matin, il la range.
    boar.mood = 'idle';
    toy.depth = boar.y - 1;
    yield* stage.during(0.4, (t) => (toy.x = beside.x + (boar.x - beside.x) * t));
    stage.drop(toy);
  }
}

/** Chaque champignon du bois ancien a sa note ; on la voit monter plus ou moins haut. Cinq de suite, du grave à l'aigu, et tous chantent. */
const CHOIR = { needed: 5, low: 0.7, step: 0.14, height: 24, rise: 8 } as const;

function* choir(stage: Backstage): Action {
  const { carnet, world } = stage;
  const singers = every(stage, 'glow_mushrooms');
  if (singers.length < CHOIR.needed) return;
  // Le voisin d'un grave n'est pas toujours le suivant : 5 et 8 n'ont pas de diviseur commun.
  const voiceOf = (one: DecorInstance): number => (singers.indexOf(one) * 5 + 2) % singers.length;
  const sing = (one: DecorInstance, notes: number): void => {
    one.rustle = 0.25;
    world.playSound('bell', CHOIR.low + voiceOf(one) * CHOIR.step, 0.5);
    world.emoteAt(one, CHOIR.height + voiceOf(one) * CHOIR.rise, 'music', notes);
    world.spray(one, 12, GLOW, { count: 4 + notes * 2, power: 40, spread: 12 });
  };
  let chain: DecorInstance[] = [];
  let isConcert = false;
  for (const singer of singers) {
    stage.aside(
      (function* (): Action {
        for (;;) {
          yield* stage.touched(singer);
          if (isConcert) continue;
          const last = chain.at(-1);
          chain = !last || voiceOf(singer) > voiceOf(last) ? [...chain, singer] : [singer];
          sing(singer, chain.length);
          if (chain.length < CHOIR.needed) continue;
          isConcert = true;
          chain = [];
          yield* stage.wait(0.7);
          const order = [...singers].sort((a, b) => voiceOf(a) - voiceOf(b));
          for (const round of [order, [...order].reverse(), order]) {
            for (const one of round) {
              sing(one, 2);
              yield* stage.wait(0.13);
            }
          }
          for (const actor of world.actors) {
            if (!stage.isInView(actor, 0) || actor.isAloft) continue;
            actor.hop(110);
            world.emote(actor, 'music');
          }
          carnet.find('forest.choir', { x: singer.x, y: singer.y - 20 });
          world.playSound('fanfare', 1.2, 0.5);
          isConcert = false;
        }
      })(),
    );
  }
}

export const FOREST: readonly Script[] = [
  resident(count, { x: -52, y: -12, width: 102, height: 22 }),
  extraTree,
  rush,
  branch,
  cuddly,
  choir,
  disguise('editor.forest', 'stump', [[25.2, 18.4], [24.4, 30.6], [37.4, 21.4]], { x: 0, z: 5 }),
];
