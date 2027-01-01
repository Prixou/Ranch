import { directionOf } from '../../assets/directions';
import { chance, randomBetween } from '../../core/math';
import type { Point } from '../../core/types';
import type { Action } from '../../story/acting';
import type { Actor } from '../../world/actor';
import type { Walker } from '../../world/partings';
import type { Backstage, Script } from '../backstage';
import { helpsOf } from '../locals';
import { passing } from '../ranch';
import { champion, claim, disguise, every, isLate, lookalikes, nearest, oneOf, OVER, resident, snore, sound, touchedOne, type Tile } from './common';

const [GECKO, AYEAYE, ARMADILLO, SABER] = ['lueur', 'insomnie', 'agate', 'relique'] as const;
const [GLOW, SPARKS, CRYSTAL] = [
  ['#eaffd2', '#b6f58a', '#ffffff'],
  ['#ffe9a0', '#ffb347', '#ff7a3c'],
  ['#ffffff', '#c9a2ff', '#8fe6ff', '#ffb3e6'],
] as const;

// ── Gaston, qui cherche la sortie depuis mardi ───────────────────────────────

/** Sa boucle : son milieu, sa taille, combien de flèches, et son pas. */
const LOOP = { middle: [26.95, 43.2], width: 56, height: 35, arrows: 7, speed: 40 } as const;
const TRUSTED = 2;
/** Dehors, juste devant la grotte ; et le chemin du retour. */
const OUTSIDE: Tile = [30.2, 54.1];
const WAY: readonly Tile[] = [[30.3, 51.4], [30, 46.4]];
/** Une fois la sortie trouvée, une flèche de plus la montre. */
const EXIT_ARROW: Tile = [29.9, 45.6];

function* wander(stage: Backstage, who: Walker, mate: Actor): Action {
  const { carnet, game, world } = stage;
  const middle = stage.spot(...LOOP.middle);
  const at = (i: number): Point => {
    const angle = (i / LOOP.arrows) * Math.PI * 2 - Math.PI / 2;
    return { x: middle.x + Math.cos(angle) * LOOP.width, y: middle.y + Math.sin(angle) * LOOP.height };
  };
  for (let i = 0; i < LOOP.arrows; i++) {
    const [from, to] = [at(i), at(i + 1)];
    stage.put('chalk_arrow', at(i + 0.5), { frame: directionOf(to.x - from.x, to.y - from.y) });
  }
  if (carnet.has('miner.exit')) stage.put('chalk_arrow', stage.spot(...EXIT_ARROW), { frame: 0 });
  let step = Math.floor(Math.random() * LOOP.arrows);
  Object.assign(who, at(step));
  Object.assign(mate, at(step - 0.5));
  let isFollowing = true;
  stage.aside(
    (function* (): Action {
      for (;;) {
        yield* stage.follow(mate, who, 28, 90, () => isFollowing);
        while (!isFollowing) yield;
      }
    })(),
  );
  if (carnet.nextOf('miner') === 'miner.exit' && helpsOf(game, 'miner') >= TRUSTED) {
    isFollowing = false;
    yield;
    yield* outside(stage, who, mate, () => (isFollowing = true));
    // Il reprend sa boucle là où il la retrouve.
    step = 2;
    yield* stage.walk(who, LOOP.speed, [at(step)], true);
  }
  for (;;) {
    const steps = Math.floor(randomBetween(5, 12));
    yield* stage.walk(who, LOOP.speed, Array.from({ length: steps * 2 }, (_, i) => at(step + (i + 1) / 2)), true);
    step = (step + steps) % LOOP.arrows;
    // Tiens. Une flèche. Il lui semble bien l'avoir déjà vue.
    const ahead = at(step + 0.5);
    for (const point of [{ x: who.x - 60, y: who.y }, { x: who.x + 60, y: who.y }, ahead]) {
      yield* stage.until(() => !who.isGreeting, 0.2);
      yield* stage.swivel(who, point, 0.3);
      yield* stage.wait(0.7);
    }
    world.emoteAt(who, OVER, chance(0.5) ? 'surprise' : 'music');
    yield* stage.wait(0.5);
  }
}

/** La sortie, enfin. Il regarde dehors : il fait beau. Puis il retourne creuser. */
function* outside(stage: Backstage, who: Walker, mate: Actor, onLeave: () => void): Action {
  const { carnet, world } = stage;
  const spot = stage.spot(...OUTSIDE);
  claim(stage, 'outside', { x: spot.x - 20, y: spot.y - 14, width: 70, height: 26 });
  Object.assign(who, spot, { direction8: 0 });
  Object.assign(mate, { x: spot.x + 32, y: spot.y + 3, vx: 0, vy: 0 });
  mate.face({ x: mate.x, y: mate.y + 40 });
  while (!carnet.has('miner.exit')) {
    for (const way of [7, 0, 1, 0]) {
      yield* stage.turn(who, way, 0.4);
      yield* stage.wait(randomBetween(0.8, 1.7));
    }
    if (!carnet.has('miner.exit')) world.emoteAt(who, OVER, 'music');
  }
  yield* stage.wait(2.4);
  yield* stage.until(() => !who.isGreeting, 0.2);
  world.emoteAt(who, OVER, 'heart');
  yield* stage.jump(who);
  yield* stage.wait(0.6);
  onLeave();
  yield* stage.walk(who, 52, WAY.map((tile) => stage.spot(...tile)), true);
  stage.put('chalk_arrow', stage.spot(...EXIT_ARROW), { frame: 0 });
}

// ── Les petits secrets ───────────────────────────────────────────────────────

/** Les torches où il s'installe, loin de l'entrée, et la hauteur de la coupelle. */
const TORCHES: readonly Tile[] = [[25.6, 21.4], [34.4, 21.4], [40.6, 27.4], [53.4, 28.4], [25.6, 31.2], [32.6, 38.6], [10.6, 10.2]];
const CUP = 41;

function* torch(stage: Backstage): Action {
  const { carnet, world } = stage;
  for (const old of every(stage, 'cave_torch_out')) stage.become(old, 'cave_torch');
  const post = nearest(stage, 'cave_torch', stage.spot(...oneOf(stage, TORCHES, 91)!));
  if (!post) return;
  const seat = { x: post.x, y: post.y + 0.4, z: CUP };
  const gecko = yield* passing(stage, GECKO, seat);
  if (!gecko) return;
  stage.become(post, 'cave_torch_out');
  lookalikes(stage, every(stage, 'cave_torch'), (other) => {
    world.playSound('rustle', 1.9, 0.35);
    world.spray({ x: other.x, y: other.y + 1 }, CUP + 14, SPARKS, { count: 16, power: 76, spread: 5 });
  });
  gecko.face({ x: seat.x, y: seat.y + 40 });
  // Il brille comme il peut.
  stage.aside(
    (function* (): Action {
      for (;;) {
        gecko.glow = 0.22 + Math.sin(stage.time * 2.2) * 0.12;
        yield;
      }
    })(),
  );
  while (yield* touchedOne(stage, [gecko, post])) {
    // Pris sur le fait : il s'allume d'un coup.
    world.spray(seat, CUP + 16, GLOW, { count: 16, power: 70, spread: 6 });
    world.playSound('boing', 1.5, 0.5);
    world.emote(gecko, 'surprise');
    gecko.jolt(0.2);
    yield* stage.wait(0.7);
    carnet.find('cave.torch', { x: seat.x, y: seat.y - CUP - 24 });
    world.emote(gecko, 'heart', 2);
    yield* stage.wait(1.4);
  }
}

/** Le wagonnet : où l'on y dort, et de combien il recule quand on rêve qu'on freine. */
const WAGON = { x: -5, rim: 35, hidden: 7, awake: 2, notch: 11 } as const;

function* cart(stage: Backstage): Action {
  const { carnet, world } = stage;
  const wagon = stage.decor('cave_wagon');
  if (!wagon) return;
  const seat = { x: wagon.x + WAGON.x, y: wagon.y + 0.4, z: WAGON.rim };
  const sleeper = yield* passing(stage, AYEAYE, seat);
  if (!sleeper) return;
  let truck = wagon;
  sleeper.dip = { depth: WAGON.hidden, into: 'seat' };
  sleeper.face({ x: seat.x, y: seat.y + 40 });
  let isAsleep = true;
  stage.aside(
    (function* (): Action {
      for (;;) {
        sleeper.mood = 'sleep';
        yield* snore(stage, sleeper, () => isAsleep, 2.6);
        sleeper.mood = 'idle';
        while (!isAsleep) yield;
      }
    })(),
  );
  for (let way = -1; ; way = -way) {
    yield* touchedOne(stage, [sleeper, truck]);
    isAsleep = false;
    world.playSound('creak', 0.7, 0.8);
    // Il freine, dans son rêve. Le wagonnet, lui, recule pour de bon.
    const rolling = stage.prop(truck.def, { x: truck.x, y: truck.y, z: 0 }, { shadow: 24 });
    if (truck === wagon) stage.hide(wagon);
    else stage.take(truck);
    const from = rolling.x;
    yield* stage.during(0.7, (t) => {
      rolling.x = from + way * WAGON.notch * t * (2 - t);
      sleeper.x = rolling.x + WAGON.x;
    });
    world.playSound('drop', 0.7, 0.7);
    truck = stage.put(rolling.def.id, { x: from + way * WAGON.notch, y: wagon.y });
    stage.drop(rolling);
    sleeper.dip = { depth: WAGON.awake, into: 'seat' };
    world.emote(sleeper, 'surprise');
    yield* stage.wait(0.8);
    carnet.find('cave.cart', { x: sleeper.x, y: sleeper.y - 50 });
    for (const side of [-40, 40, 0]) {
      sleeper.face({ x: sleeper.x + side, y: sleeper.y + 40 });
      yield* stage.wait(0.6);
    }
    sleeper.dip = { depth: WAGON.hidden, into: 'seat' };
    isAsleep = true;
    yield* stage.wait(1);
  }
}

/** Au creux des géodes : sa hauteur, et de combien il s'y enfonce. */
const HOLLOW = { z: 22, deep: 3 } as const;

function* sneeze(stage: Backstage): Action {
  const { carnet, game, world } = stage;
  if ((game.outing?.biome.level ?? 1) < 2) return;
  const geodes = every(stage, 'cave_geode');
  const home = oneOf(stage, geodes, 92);
  if (!home) return;
  // Les autres sont de vrais cristaux : ils tintent.
  lookalikes(stage, geodes.filter((other) => other !== home), (other) => {
    world.playSound('bell', 2.1, 0.35);
    world.spray(other, 34, CRYSTAL, { count: 16, power: 70, spread: 18 });
  });
  const seat = { x: home.x, y: home.y + 0.4, z: HOLLOW.z };
  const jewel = yield* passing(stage, ARMADILLO, seat);
  if (!jewel) return;
  jewel.dip = { depth: HOLLOW.deep, into: 'seat' };
  jewel.face({ x: seat.x, y: seat.y + 40 });
  // Endormi, il se roule en boule : on dirait une pierre de plus.
  jewel.mood = 'sleep';
  let [isSneezing, isCaught] = [false, false];
  const achoo = function* (): Action {
    isSneezing = true;
    yield* stage.during(0.7, (t) => (jewel.lean = -0.16 * Math.sin((t * Math.PI) / 2)));
    jewel.lean = 0.12;
    jewel.jolt(0.3);
    world.spray({ x: seat.x, y: seat.y + 2 }, HOLLOW.z + 10, CRYSTAL, { count: 20, power: 90, spread: 8 });
    sound(stage, home, 'boing', 2, 0.6);
    sound(stage, home, 'bell', 2.4, 0.3);
    yield* stage.wait(0.2);
    jewel.lean = 0;
    isSneezing = false;
  };
  stage.aside(
    (function* (): Action {
      for (;;) {
        yield* stage.wait(randomBetween(7, 13));
        if (!isCaught) yield* achoo();
      }
    })(),
  );
  for (;;) {
    yield* touchedOne(stage, [jewel, home]);
    isCaught = true;
    // Il éternuait justement ? Alors on l'a entendu.
    if (isSneezing) while (isSneezing) yield;
    else yield* achoo();
    jewel.mood = 'idle';
    world.emote(jewel, 'surprise');
    yield* stage.wait(0.5);
    carnet.find('cave.sneeze', { x: seat.x, y: seat.y - 60 });
    // Pardon.
    yield* stage.during(1.4, (t) => (jewel.glow = Math.sin(t * Math.PI) * 0.85));
    jewel.glow = 0;
    world.emote(jewel, 'heart', 2);
    yield* stage.wait(2);
    jewel.mood = 'sleep';
    isCaught = false;
  }
}

/** Autour de l'estrade, là où l'on s'endort le mieux, et qui y dort. */
const DORMITORY: readonly (readonly [species: string, tile: Tile])[] = [['dodu', [64.2, 19.9]], ['paillette', [65.4, 20.8]], ['bille', [70.8, 19.6]], ['froufrou', [71.8, 20.6]]];

/** Il dort, et cela s'entend ; un doigt le réveille un instant. */
function* slumber(stage: Backstage, sleeper: Actor): Action {
  const { carnet, world } = stage;
  stage.aside(
    (function* (): Action {
      while (isLate(stage)) {
        yield* stage.wait(randomBetween(1.6, 3.4));
        if (sleeper.mood === 'sleep') world.emote(sleeper, 'zzz');
      }
    })(),
  );
  while (yield* stage.touched(sleeper, { whilst: () => isLate(stage) })) {
    sleeper.mood = 'idle';
    world.emote(sleeper, 'surprise');
    sleeper.hop(90);
    carnet.find('cave.lullaby', { x: sleeper.x, y: sleeper.y - 26 });
    yield* stage.wait(2.2);
    if (!isLate(stage)) return;
    world.emote(sleeper, 'zzz', 2);
    sleeper.mood = 'sleep';
  }
}

function* lullaby(stage: Backstage): Action {
  const { world } = stage;
  const singer = yield* champion(stage);
  for (;;) {
    yield* stage.until(() => isLate(stage), 1);
    if (!(yield* stage.unseen(stage.spot(...DORMITORY[1]![1], 2), 12, 200))) continue;
    const crowd: Actor[] = [];
    for (const [i, [species, tile]] of DORMITORY.entries()) {
      const sleeper = yield* passing(stage, species, stage.spot(...tile, 2));
      if (!sleeper) continue;
      sleeper.mood = 'sleep';
      sleeper.face({ x: sleeper.x + (i % 2 ? 30 : -30), y: sleeper.y + 40 });
      crowd.push(sleeper);
      stage.aside(slumber(stage, sleeper));
    }
    // Un grand concert, sans un son.
    while (isLate(stage)) {
      world.emote(singer, 'music');
      yield* stage.during(2.6, (t) => (singer.lean = Math.sin(t * Math.PI * 2) * 0.07));
      singer.lean = 0;
      yield* stage.wait(0.4);
    }
    for (const sleeper of crowd) {
      sleeper.mood = 'idle';
      yield* stage.until(() => !stage.isInView(sleeper, 60), 1);
      stage.dismiss(sleeper);
    }
  }
}

/** Devant la tête du grand fossile. */
const BESIDE: Tile = [12.7, 10.6];

function* bone(stage: Backstage): Action {
  const { carnet, game, world } = stage;
  if ((game.outing?.biome.level ?? 1) < 3 || !stage.decor('cave_skeleton')) return;
  const spot = stage.spot(...BESIDE);
  claim(stage, 'bone', { x: spot.x - 16, y: spot.y - 10, width: 32, height: 16 });
  const friend = yield* passing(stage, SABER, spot);
  if (!friend) return;
  const watch = (): void => friend.face({ x: spot.x - 4, y: spot.y - 40 });
  watch();
  for (;;) {
    const next = stage.time + randomBetween(5, 10);
    if (!(yield* stage.touched(friend, { whilst: () => stage.time < next }))) {
      world.emote(friend, chance(0.6) ? 'music' : 'heart');
      continue;
    }
    friend.face({ x: spot.x, y: spot.y + 40 });
    yield* stage.wait(0.5);
    world.emote(friend, 'heart', 2);
    world.playSound('pet', 0.9, 0.7);
    carnet.find('cave.bone', { x: spot.x, y: spot.y - 30 });
    yield* stage.wait(2.4);
    watch();
  }
}

export const CAVE: readonly Script[] = [
  resident(wander, { x: -72, y: -72, width: 136, height: 96 }),
  torch,
  cart,
  sneeze,
  lullaby,
  bone,
  disguise('editor.cave', 'mime_shroom', [[13.1, 31.9], [12.1, 36.9], [20.4, 33.6]], { x: 0, z: 28 }),
];
