import { chance, randomBetween } from '../../core/math';
import type { Point } from '../../core/types';
import type { Action } from '../../story/acting';
import { LAID, pound } from '../../story/crafts';
import type { Actor } from '../../world/actor';
import type { Walker } from '../../world/partings';
import type { DecorInstance } from '../../world/things';
import type { Backstage, Script } from '../backstage';
import { helpsOf } from '../locals';
import { passing } from '../ranch';
import { champion, disguise, every, isLate, lookalikes, nearest, oneOf, OVER, resident, snore, sound, touchedOne, type Tile } from './common';

const [EMBER, MEERKAT] = ['tison', 'mirage'] as const;
const [FIRE, SPARKS, STEAM, DUST] = [
  ['#fff3b0', '#ffb52e', '#ff6a1f'],
  ['#ffffff', '#ffe27a', '#ffa52e'],
  ['#ffffff', '#f1edf4', '#d9d2e0'],
  ['#8a7078', '#6a525c', '#a98d92'],
] as const;

// ── Ferdinand, qui forge d'abord et cherche les portes ensuite ───────────────

/** Son enclume, entre lui et l'animal du même nom : où elle est, à quelle hauteur on frappe, et comment il tient son marteau. */
const ANVIL = { x: 25, y: -1, top: 35 } as const;
const HAMMER = { reach: 12, height: 25 } as const;
/** Les pas d'Enclume : trois coups sourds, un silence, trois coups sourds. Le temps après chacun, en secondes. */
const STEPS = [0.12, 0.12, 0.95, 0.12, 0.12, 0.4] as const;
const TRUSTED = 2;
const [IRON, LOCK] = [0, 1] as const;

function* forge(stage: Backstage, who: Walker, mate: Actor): Action {
  const { carnet, game, world } = stage;
  /** Il a retrouvé quelque chose, et n'ose pas y toucher. */
  const isPuzzled = (): boolean => helpsOf(game, 'smith') >= TRUSTED && carnet.nextOf('smith') === 'smith.lock';
  const anvil = stage.put('smith_anvil', { x: who.x + ANVIL.x, y: who.y + ANVIL.y }, { frame: isPuzzled() ? LOCK : IRON });
  const hammer = stage.prop('hammer', { x: who.x + 14, y: who.y + 3, z: 0 }, { angle: LAID });
  const strike = (): void => {
    if (!stage.isInView(anvil, 20)) return;
    world.spray({ x: anvil.x - 4, y: anvil.y + 1 }, ANVIL.top, SPARKS, { count: 5, power: 76, spread: 5 });
    world.playSound('bell', 2.5 + Math.random() * 0.2, 0.12);
    world.playSound('drop', 2, 0.25);
  };
  stage.aside(relic(stage, who, anvil, strike));
  const listen = (): Action => stage.until(() => !who.isGreeting, 0.2);
  for (;;) {
    yield* listen();
    yield* stage.swivel(who, anvil, 0.3);
    if (isPuzzled()) {
      yield* stage.wait(randomBetween(1, 2));
      world.say('…', who, OVER);
      yield* stage.wait(randomBetween(1.5, 2.5));
      yield* listen();
      yield* stage.turn(who, 0, 0.4);
      yield* stage.wait(randomBetween(1, 2));
      continue;
    }
    const end = stage.time + randomBetween(3, 5.5);
    yield* pound(stage, who, hammer, 1, () => stage.time < end && !who.isGreeting, HAMMER, strike);
    // Il manque quelques bons coups : à Enclume.
    mate.face(anvil);
    yield* stage.wait(0.5);
    for (const rest of STEPS) {
      yield* stomp(stage, mate, anvil, strike);
      yield* stage.wait(rest);
    }
    yield* listen();
    if (chance(0.45)) {
      yield* stage.turn(who, 0, 0.3);
      world.emoteAt(who, OVER, 'music');
      mate.face({ x: mate.x, y: mate.y + 40 });
      mate.hop(100);
      yield* stage.wait(1.4);
    }
  }
}

/** Il tape du pied, et tout ce qui est posé là fait un petit bond. */
function* stomp(stage: Backstage, mate: Actor, anvil: DecorInstance, strike: () => void): Action {
  const { world } = stage;
  mate.hop(64);
  yield* stage.wait(0.12);
  while (!mate.isGrounded) yield;
  sound(stage, mate, 'drop', 0.42, 0.7);
  if (stage.isInView(mate, 20)) world.spray(mate, 2, DUST, { count: 7, power: 44, spread: 22 });
  anvil.rustle = 0.14;
  strike();
}

/** Ce qui traîne sur l'enclume. */
function* relic(stage: Backstage, who: Walker, anvil: DecorInstance, strike: () => void): Action {
  const { carnet, world } = stage;
  for (;;) {
    yield* stage.touched(anvil);
    strike();
    if (anvil.frame === LOCK && carnet.nextOf('smith') === 'smith.lock') {
      carnet.find('smith.lock', { x: anvil.x, y: anvil.y - 46 });
      yield* stage.until(() => !who.isGreeting, 0.2);
      world.emoteAt(who, OVER, 'surprise');
      yield* stage.turn(who, 0, 0.2);
      yield* stage.jump(who);
      yield* stage.wait(0.5);
      world.emoteAt(who, OVER, 'heart', 2);
    }
    yield* stage.wait(0.4);
  }
}

// ── Les petits secrets ───────────────────────────────────────────────────────

/** Les braseros, et la coupelle où l'on dort bien au chaud. */
const BRAZIERS: readonly Tile[] = [[28, 58.6], [33, 58.6], [30.5, 33.6], [28.4, 44.6], [32.8, 44.6], [28.4, 19.4], [32.6, 19.4]];
const BOWL = { z: 27, asleep: 5, awake: 2 } as const;

function* ember(stage: Backstage): Action {
  const { carnet, world } = stage;
  for (const old of every(stage, 'volc_brazier_out')) stage.become(old, 'volc_brazier');
  const post = nearest(stage, 'volc_brazier', stage.spot(...oneOf(stage, BRAZIERS, 111)!));
  if (!post) return;
  const seat = { x: post.x, y: post.y + 0.4, z: BOWL.z };
  const sleeper = yield* passing(stage, EMBER, seat);
  if (!sleeper) return;
  stage.become(post, 'volc_brazier_out');
  lookalikes(stage, every(stage, 'volc_brazier'), (other) => {
    world.playSound('rustle', 1.8, 0.4);
    world.spray({ x: other.x, y: other.y + 1 }, BOWL.z + 10, FIRE, { count: 16, power: 84, spread: 7 });
  });
  sleeper.face({ x: seat.x, y: seat.y + 40 });
  for (let isAsleep = true; ; isAsleep = true) {
    sleeper.dip = { depth: BOWL.asleep, into: 'seat' };
    sleeper.mood = 'sleep';
    stage.aside(snore(stage, sleeper, () => isAsleep, 2.8));
    yield* touchedOne(stage, [sleeper, post]);
    isAsleep = false;
    sleeper.mood = 'idle';
    sleeper.dip = { depth: BOWL.awake, into: 'seat' };
    world.spray(seat, BOWL.z + 14, FIRE, { count: 16, power: 90, spread: 6 });
    world.playSound('boing', 0.8, 0.5);
    world.emote(sleeper, 'surprise');
    yield* stage.wait(0.7);
    carnet.find('volcano.ember', { x: seat.x, y: seat.y - 66 });
    world.emote(sleeper, 'heart', 2);
    yield* stage.wait(4);
  }
}

/** Les geysers, et le dessus de leur nuage, image par image. */
const GEYSERS: readonly Tile[] = [[13, 5.4], [7.4, 7.4], [17, 10], [8.4, 12.4], [20.6, 4]];
const CLOUD = [56, 74, 97, 110, 110, 88, 73, 52] as const;
const RIDE = { pace: 6, sunk: 9, follow: 13, leap: 58 } as const;

function* hat(stage: Backstage): Action {
  const { carnet, world } = stage;
  const geyser = nearest(stage, 'volc_geyser', stage.spot(...oneOf(stage, GEYSERS, 112)!));
  if (!geyser) return;
  lookalikes(stage, every(stage, 'volc_geyser').filter((other) => other !== geyser), (other) => {
    world.playSound('wind', 1.8, 0.35);
    world.spray(other, 40, STEAM, { count: 20, power: 90, spread: 12 });
  });
  const felt = stage.prop('lost_hat', { x: geyser.x, y: geyser.y + 0.5, z: CLOUD[0] });
  const flight = { up: 0, turn: 0 };
  let height: number = CLOUD[0];
  stage.aside(
    (function* (): Action {
      for (;;) {
        const top = CLOUD[Math.floor(world.time * RIDE.pace) % CLOUD.length]! - RIDE.sunk;
        height += (top - height) * Math.min(1, stage.dt * RIDE.follow);
        Object.assign(felt, { x: geyser.x + Math.sin(stage.time * 1.7) * 3, z: height + flight.up, angle: Math.sin(stage.time * 2.3) * 0.18 + flight.turn });
        yield;
      }
    })(),
  );
  // Il monte et descend sans arrêt : toucher le jet qui le porte suffit.
  const jet = { x: geyser.x - 20, y: geyser.y - 112, width: 40, height: 108 };
  for (;;) {
    yield* touchedOne(stage, [felt, jet]);
    // Hop ! Un tour sur lui-même, et il retombe pile dessus.
    world.playSound('boing', 1.3, 0.6);
    world.spray(geyser, height, STEAM, { count: 14, power: 80, spread: 12 });
    yield* stage.during(1.1, (t) => Object.assign(flight, { up: RIDE.leap * 4 * t * (1 - t), turn: t * Math.PI * 2 }));
    Object.assign(flight, { up: 0, turn: 0 });
    carnet.find('volcano.hat', { x: geyser.x, y: geyser.y - 120 });
    yield* stage.wait(0.5);
  }
}

/** Les quatre statues du carrefour ; l'une d'elles tourne : quelqu'un guette, derrière. */
const GUARDS: readonly Tile[] = [[26, 31.4], [35, 31.4], [26, 37], [35, 37]];
const [STATUE, DIZZY] = ['volc_idol', 'volc_idol_spin'] as const;
const SPIN = { sides: 4, steps: 13, first: 0.05, last: 0.24 } as const;

function* idol(stage: Backstage): Action {
  const { carnet, game, world } = stage;
  if ((game.outing?.biome.level ?? 1) < 2) return;
  for (const old of every(stage, DIZZY)) {
    old.frame = undefined;
    stage.become(old, STATUE);
  }
  const guards = GUARDS.map((tile) => nearest(stage, STATUE, stage.spot(...tile))).filter((one) => one !== undefined);
  const bored = oneOf(stage, guards, 113);
  if (!bored) return;
  const grumble = (at: Point): void => {
    world.playSound('drop', 0.45, 0.6);
    world.spray(at, 3, DUST, { count: 16, power: 44, spread: 30 });
  };
  // Les autres sont en pierre, tout simplement.
  lookalikes(stage, guards.filter((other) => other !== bored), grumble);
  bored.frame = 0;
  stage.become(bored, DIZZY);
  let isDancing = false;
  // Dès que l'on a le dos tourné…
  stage.aside(
    (function* (): Action {
      for (;;) {
        yield* stage.until(() => !stage.isInView(bored, 50));
        if (!isDancing) bored.frame = 1 + Math.floor(Math.random() * (SPIN.sides - 1));
        yield* stage.until(() => stage.isInView(bored, 0), 0.3);
      }
    })(),
  );
  for (;;) {
    yield* stage.touched(bored);
    isDancing = true;
    grumble(bored);
    const from: number = bored.frame ?? 0;
    const steps = SPIN.steps + ((SPIN.sides * 5 - from - SPIN.steps) % SPIN.sides);
    for (let i = 1; i <= steps; i++) {
      bored.frame = (from + i) % SPIN.sides;
      if (i % 3 === 1) world.playSound('creak', 1.3 - (i / steps) * 0.6, 0.5);
      yield* stage.wait(SPIN.first + (SPIN.last - SPIN.first) * (i / steps) ** 2);
    }
    // Celui qui la faisait tourner sort de derrière, et regarde partout, au cas où.
    const behind = { x: bored.x, y: bored.y - 7 };
    const guard = yield* passing(stage, MEERKAT, behind);
    if (!guard) return;
    yield* stage.walk(guard, 74, [{ x: bored.x + 48, y: behind.y }, { x: bored.x + 46, y: bored.y + 9 }], true);
    world.playSound('boing', 1.6, 0.5);
    yield* stage.during(1.1, (t) => (guard.direction8 = Math.floor(t * 24) % 8));
    guard.direction8 = 0;
    world.emote(guard, 'music', 2);
    carnet.find('volcano.idol', { x: guard.x, y: guard.y - 30 });
    yield* stage.wait(3);
    yield* stage.walk(guard, 60, [{ x: bored.x + 48, y: behind.y }, behind], true);
    stage.dismiss(guard);
    isDancing = false;
    yield* stage.wait(0.6);
  }
}

/** Le gâteau, au pied de l'estrade, et la hauteur de ses bougies. */
const CAKE: Tile = [20.1, 34.3];
const CANDLES = { z: 36, blown: 2 } as const;

function* candles(stage: Backstage): Action {
  const { carnet, world } = stage;
  const bird = yield* champion(stage);
  const spot = stage.spot(...CAKE);
  for (;;) {
    yield* stage.until(() => isLate(stage), 1);
    if (!(yield* stage.unseen(spot, 14, 50))) continue;
    const cake = stage.put('birthday_cake', spot, { frame: 0 });
    let isLit = true;
    stage.aside(
      (function* (): Action {
        while (stage.world.decor.includes(cake)) {
          if (isLit) cake.frame = Math.floor(stage.time * 5) % 2;
          yield;
        }
      })(),
    );
    const light = (isOn: boolean): void => {
      isLit = isOn;
      cake.isDark = !isOn;
      if (!isOn) cake.frame = CANDLES.blown;
    };
    /** Un grand souffle, tout le feu s'en mêle, et elles se rallument. */
    stage.aside(
      (function* (): Action {
        while (stage.world.decor.includes(cake)) {
          bird.face(cake);
          yield* stage.wait(randomBetween(1.6, 3));
          yield* stage.during(0.5, (t) => (bird.lean = -0.1 * t));
          sound(stage, cake, 'wind', 1.7, 0.5);
          bird.lean = 0.12;
          for (let i = 0; i < 5; i++) {
            world.spray({ x: cake.x - 6, y: cake.y + 1 }, CANDLES.z, STEAM, { count: 2, power: 26, spread: 7, side: 44 });
            if (i === 1) light(false);
            yield* stage.wait(0.09);
          }
          bird.lean = 0;
          world.emote(bird, 'music');
          yield* stage.wait(1.7);
          // Souffler, chez lui, c'est cracher du feu.
          bird.jolt(0.2);
          sound(stage, cake, 'firework', 2.2, 0.15);
          world.spray({ x: cake.x, y: cake.y + 1 }, CANDLES.z, FIRE, { count: 14, power: 62, spread: 8 });
          light(true);
          yield* stage.wait(0.3);
          world.emote(bird, 'surprise');
        }
        Object.assign(bird, { lean: 0 });
        bird.face({ x: bird.x, y: bird.y + 40 });
      })(),
    );
    while (isLate(stage)) {
      if (!(yield* stage.touched(cake, { whilst: () => isLate(stage) }))) break;
      world.playSound('pet', 1.2, 0.7);
      world.emote(bird, 'heart', 3);
      carnet.find('volcano.candles', { x: cake.x, y: cake.y - 46 });
      yield* stage.wait(1.5);
    }
    yield* stage.unseen(spot, 20, 50);
    stage.take(cake);
  }
}

export const VOLCANO: readonly Script[] = [
  resident(forge, { x: -18, y: -14, width: 98, height: 24 }),
  ember,
  hat,
  idol,
  candles,
  disguise('editor.volcano', 'mime_idol', [[38.4, 34.6], [21.2, 41.4], [48.6, 40.6]], { x: 0, z: 34, isHot: true }),
];
