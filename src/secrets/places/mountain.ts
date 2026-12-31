import { chance, distance, randomBetween } from '../../core/math';
import type { Point } from '../../core/types';
import type { Action } from '../../story/acting';
import type { Actor } from '../../world/actor';
import type { Prop, Walker } from '../../world/partings';
import type { DecorInstance } from '../../world/things';
import type { Backstage, Script } from '../backstage';
import { helpsOf } from '../locals';
import { passing } from '../ranch';
import { champion, disguise, every, hover, isLate, lookalikes, nearest, oneOf, OVER, pause, resident, touchedOne, type Tile } from './common';

const [MAREEP, CHIMECHO, GEODUDE, SNORUNT] = ['pokemon_0179', 'pokemon_0358', 'pokemon_0074', 'pokemon_0361'] as const;
const WOOL = ['#ffffff', '#eef3ff', '#cdd9f5'] as const;

// ── Célestin, qui compte ses Wattouat ────────────────────────────────────────

/** Les trois qui ne le quittent pas, autour de ses pieds, et combien il en a en tout. */
const FLOCK: readonly Point[] = [{ x: -52, y: 6 }, { x: -22, y: 42 }, { x: 26, y: -30 }];
const ALL = 12;
/** Treize : à quelle hauteur il flotte, et jusqu'où il dérive. */
const CLOUD = { x: 6, y: -10, z: 86, drift: 26 } as const;
const TRUSTED = 2;

/** Un, deux, trois… et il dort debout. */
function* tally(stage: Backstage, who: Walker, mate: Actor): Action {
  const { carnet, world } = stage;
  const flock: Actor[] = [];
  for (const { x, y } of FLOCK) {
    const sheep = yield* passing(stage, MAREEP, { x: who.x + x, y: who.y + y });
    if (sheep) flock.push(sheep);
  }
  if (flock.length === 0) return;
  for (const sheep of flock) {
    sheep.face({ x: sheep.x + randomBetween(-40, 40), y: sheep.y + 40 });
    stage.aside(graze(stage, sheep));
  }
  const cloud = yield* thirteen(stage, who);
  const listen = (): Action => stage.until(() => !who.isGreeting, 0.2);
  for (;;) {
    const last = chance(0.25) ? ALL : Math.floor(randomBetween(4, 10));
    for (let n = 1; n <= last; n++) {
      const sheep = flock[(n - 1) % flock.length]!;
      yield* listen();
      yield* stage.swivel(who, sheep, 0.2);
      sheep.hop(100);
      world.say(String(n), sheep, world.headHeight(sheep) + 4);
      // Les derniers viennent de plus en plus lentement.
      yield* stage.wait(last < ALL && n > last - 2 ? 1.2 : 0.65);
    }
    yield* stage.turn(who, 0, 0.3);
    if (last < ALL) {
      const nap = Math.ceil(randomBetween(1, 4));
      for (let i = 0; i < nap && !who.isGreeting; i++) {
        world.emoteAt(who, OVER, 'zzz');
        yield* pause(stage, 2.3, () => !who.isGreeting);
      }
      yield* listen();
      mate.face(who);
      world.emoteAt(who, OVER, 'surprise');
      yield* stage.jump(who);
    } else if (carnet.has('shepherd.thirteen')) {
      // Et le treizième, là-haut.
      yield* stage.wait(0.5);
      world.say(String(ALL + 1), { x: cloud.x, y: cloud.y }, cloud.z + 44);
      yield* lull(stage, cloud);
      world.emoteAt(who, OVER, 'heart', 2);
    } else {
      yield* stage.wait(0.4);
      world.emoteAt(who, OVER, 'music');
    }
    yield* stage.wait(randomBetween(1.2, 3));
  }
}

/** Un Wattouat qui broute : il regarde ailleurs, il fait un pas, il revient. */
function* graze(stage: Backstage, sheep: Actor): Action {
  const home = { x: sheep.x, y: sheep.y };
  for (;;) {
    yield* stage.wait(randomBetween(4, 11));
    if (chance(0.5)) sheep.face({ x: sheep.x + randomBetween(-60, 60), y: sheep.y + 30 });
    else if (sheep.isGrounded) yield* stage.walk(sheep, 24, [{ x: home.x + randomBetween(-9, 9), y: home.y + randomBetween(-3, 3) }], true);
  }
}

/** Un creux, un rebond : il a dit oui. */
function* lull(stage: Backstage, cloud: Prop): Action {
  const { z } = cloud;
  yield* stage.during(0.8, (t) => (cloud.z = z - Math.sin(t * Math.PI * 2) * 7 * (1 - t)));
}

/** Le treizième : il reste au-dessus de son berger, et ne descend jamais. */
function* thirteen(stage: Backstage, who: Walker): Action<Prop> {
  const { carnet, game, world } = stage;
  const cloud = stage.prop('cloud_thirteen', { x: who.x + CLOUD.x, y: who.y + CLOUD.y, z: CLOUD.z }, { shadow: 24, depth: who.y + 90 });
  stage.aside(
    (function* (): Action {
      for (;;) {
        cloud.x = who.x + CLOUD.x + Math.sin(stage.time * 0.21) * CLOUD.drift;
        yield;
      }
    })(),
  );
  stage.aside(
    (function* (): Action {
      for (;;) {
        yield* stage.touched(cloud);
        world.spray({ x: cloud.x, y: cloud.y }, cloud.z + 14, WOOL, { count: 22, power: 44, spread: 26 });
        world.playSound('rustle', 1.7, 0.7);
        if (helpsOf(game, 'shepherd') >= TRUSTED && carnet.nextOf('shepherd') === 'shepherd.cloud') {
          carnet.find('shepherd.cloud', { x: cloud.x, y: cloud.y - cloud.z - 20 });
          world.emoteAt(who, OVER, 'heart', 2);
        }
        yield* lull(stage, cloud);
      }
    })(),
  );
  yield;
  return cloud;
}

// ── Les petits secrets ───────────────────────────────────────────────────────

/** La grande cloche : combien de coups, en combien de temps, et où se pose celui qui répond. */
const BELL = { rings: 3, within: 25, seat: { x: 44, y: 8, z: 16 }, stay: 9 } as const;

function* echo(stage: Backstage): Action {
  const { carnet, game, world } = stage;
  const bell = stage.decor('alp_bell');
  if (!bell) return;
  let rings: number[] = [];
  /** Une seconde plus tard, d'un peu plus près à chaque fois, et jamais tout à fait la même note. */
  const answer = function* (nth: number): Action {
    yield* stage.wait(1);
    world.playSound('bell', 1.2 + nth * 0.14, 0.25 + nth * 0.2);
  };
  for (;;) {
    yield* stage.touched(bell);
    bell.rustle = 0.4;
    world.playSound('bell', 1, 0.9);
    world.emoteAt(bell, 52, 'music');
    rings = [...rings.filter((time) => stage.time - time < BELL.within), stage.time];
    stage.aside(answer(rings.length));
    yield* stage.wait(0.35);
    if (rings.length < BELL.rings) continue;
    rings = [];
    yield* stage.wait(1.1);
    // Il arrive du bord de l'image, sans cesser de tinter.
    const view = game.scene.renderer.camera.visibleArea();
    const seat = { x: bell.x + BELL.seat.x, y: bell.y + BELL.seat.y, z: BELL.seat.z };
    const sky = { x: Math.min(view.x - 40, seat.x - 240), y: seat.y, z: 130 };
    const chime = yield* passing(stage, CHIMECHO, sky);
    if (!chime) return;
    chime.perch = null;
    yield* stage.glide(chime, seat, Math.min(4, distance(sky, seat) / 190), 26);
    let isHere = true;
    stage.aside(hover(stage, chime, seat, () => isHere));
    chime.face({ x: seat.x, y: seat.y + 40 });
    world.playSound('bell', 1.7, 0.8);
    world.emote(chime, 'music', 2);
    carnet.find('mountain.echo', { x: seat.x, y: seat.y - seat.z - 20 });
    // Tant qu'il est là, il répond tout de suite.
    const end = stage.time + BELL.stay;
    while (yield* touchedOne(stage, [bell, chime], () => stage.time < end)) {
      bell.rustle = 0.3;
      world.playSound('bell', 1, 0.8);
      yield* stage.wait(0.3);
      world.playSound('bell', 1.7, 0.8);
      world.emote(chime, chance(0.5) ? 'heart' : 'music', 2);
    }
    isHere = false;
    yield;
    yield* stage.glide(chime, sky, 4, 20);
    stage.dismiss(chime);
  }
}

/** Les tas de pierres du lieu ; l'un d'eux, chaque jour, respire. */
const PEBBLES = ['#d9d6d0', '#a8a4a0', '#77737a'] as const;
const CAIRNS: readonly Tile[] = [[23.6, 14.8], [38.6, 43.4], [53.2, 24.2]];

function* cairn(stage: Backstage): Action {
  const { carnet, world } = stage;
  const heap = nearest(stage, 'alp_cairn', stage.spot(...oneOf(stage, CAIRNS, 81)!));
  if (!heap) return;
  // Les autres sont de vraies pierres.
  lookalikes(stage, every(stage, 'alp_cairn').filter((other) => other !== heap), (other) => {
    other.rustle = 0.2;
    world.playSound('drop', 1.6, 0.4);
    world.spray(other, 24, PEBBLES, { count: 12, power: 60, spread: 10 });
  });
  const rocky = yield* passing(stage, GEODUDE, heap);
  if (!rocky) return;
  stage.hide(heap);
  rocky.face({ x: rocky.x, y: rocky.y + 40 });
  // Le reste du tas, en équilibre sur sa tête, et la pierre que l'on y ajoute.
  const load = [{ prop: stage.prop('cairn_top', { x: heap.x, y: heap.y + 0.3, z: 0 }), up: -4 }];
  const height = world.headHeight(rocky);
  stage.aside(
    (function* (): Action {
      for (;;) {
        for (const { prop, up } of load) Object.assign(prop, { x: rocky.x, y: rocky.y + 0.3 + up / 100, z: rocky.z + height + up });
        yield;
      }
    })(),
  );
  // Il se retient de bouger. Il n'y arrive pas tout à fait.
  stage.aside(
    (function* (): Action {
      for (;;) {
        yield* stage.wait(randomBetween(2.5, 6));
        for (const side of [-40, 0]) {
          rocky.face({ x: rocky.x + side, y: rocky.y + 40 });
          yield* stage.wait(0.5);
        }
      }
    })(),
  );
  while (yield* touchedOne(stage, [rocky, load[0]!.prop])) {
    if (load.length === 1) {
      const stone = stage.prop('cairn_stone', { x: heap.x - 26, y: heap.y + 14, z: 20 });
      const top = height + 18;
      yield* stage.glide(stone, { x: rocky.x, y: rocky.y + 0.6, z: top }, 0.5, 22);
      load.push({ prop: stone, up: 18 });
      world.playSound('drop', 1.5, 0.7);
      yield* stage.wait(0.5);
    }
    world.emote(rocky, 'heart', 2);
    rocky.hop(80);
    world.playSound('pet', 0.8, 0.7);
    carnet.find('mountain.cairn', { x: rocky.x, y: rocky.y - 40 });
    yield* stage.wait(1);
  }
}

/** Les traces de sabots, du pied du rocher vers la pente : une à gauche, une à droite. */
const HOOVES = { from: [62.7, 29.75], step: [-0.36, 0.16], count: 8, gap: 0.12 } as const;
/** Il ne va jamais plus loin. */
const LOST = 11;

function* stairs(stage: Backstage): Action {
  const { carnet, world } = stage;
  const goat = yield* champion(stage);
  let isCaught = false;
  for (let i = 0; i < HOOVES.count; i++) {
    const side = i % 2 === 0 ? -1 : 1;
    const [x, y] = [HOOVES.from[0] + i * HOOVES.step[0] + side * HOOVES.gap, HOOVES.from[1] + i * HOOVES.step[1] + side * HOOVES.gap];
    const print = stage.put('hoof_print', stage.spot(x, y, 2), { frame: i % 2 });
    stage.aside(
      (function* (): Action {
        for (;;) {
          yield* stage.touched(print, { whilst: () => isLate(stage) });
          if (!isLate(stage)) yield* stage.until(() => isLate(stage), 1);
          else {
            isCaught = true;
            carnet.find('mountain.stairs', { x: print.x, y: print.y - 8 });
            yield* stage.wait(1.5);
          }
        }
      })(),
    );
  }
  const isBusy = (): boolean => isLate(stage) && !isCaught;
  const over = (): number => goat.z + world.headHeight(goat) + 4;
  for (;;) {
    yield* stage.until(() => isLate(stage), 1);
    while (isLate(stage)) {
      for (let n = 1; n <= LOST && isBusy(); n++) {
        goat.face({ x: goat.x + (n % 2 ? -26 : 26), y: goat.y + 40 });
        goat.hop(60);
        world.say(String(n), goat, over());
        yield* pause(stage, n > LOST - 3 ? 1 : 0.6, isBusy);
      }
      if (isCaught) {
        isCaught = false;
        goat.face({ x: goat.x, y: goat.y + 40 });
        world.emote(goat, 'surprise');
        goat.hop(110);
        yield* stage.wait(2.4);
        continue;
      }
      // Onze… onze… non. On recommence.
      goat.face({ x: goat.x, y: goat.y + 40 });
      world.say('…', goat, over());
      yield* pause(stage, 1.4, isBusy);
      yield* stage.during(0.7, (t) => (goat.lean = Math.sin(t * Math.PI * 4) * 0.12));
      goat.lean = 0;
      yield* pause(stage, 1, isBusy);
    }
  }
}

/** L'entrée de l'igloo, à côté de son milieu. */
const DOOR = { x: 3, y: 1, out: 15, stay: 5 } as const;

function* knock(stage: Backstage): Action {
  const { carnet, world } = stage;
  const igloo = stage.decor('alp_igloo');
  if (!igloo) return;
  /** Toc, toc. */
  const rap = function* (at: DecorInstance, pitch: number, isInside: boolean): Action {
    for (let i = 0; i < 2; i++) {
      world.playSound('drop', pitch, 0.8);
      if (isInside) at.rustle = 0.12;
      yield* stage.wait(0.24);
    }
  };
  for (;;) {
    yield* stage.touched(igloo);
    yield* rap(igloo, 1.5, false);
    yield* stage.wait(0.8);
    yield* rap(igloo, 0.95, true);
    yield* stage.wait(0.6);
    const door = { x: igloo.x + DOOR.x, y: igloo.y + DOOR.y };
    const guest = yield* passing(stage, SNORUNT, door);
    if (!guest) return;
    guest.face({ x: door.x, y: door.y + 40 });
    stage.aside(stage.fade(guest, 0, 1, 0.35));
    yield* stage.walk(guest, 34, [{ x: door.x, y: door.y + DOOR.out }], true);
    guest.face({ x: guest.x, y: guest.y + 40 });
    carnet.find('mountain.knock', { x: guest.x, y: guest.y - 30 });
    // Il salue bien bas. Il est vraiment très poli.
    for (let i = 0; i < 2; i++) {
      guest.jolt(0.16);
      world.emote(guest, i === 0 ? 'music' : 'heart', 2);
      yield* stage.wait(0.9);
    }
    yield* stage.wait(DOOR.stay);
    yield* stage.walk(guest, 34, [door], true);
    yield* stage.fade(guest, 1, 0, 0.35);
    stage.dismiss(guest);
    yield* stage.wait(0.6);
  }
}

export const MOUNTAIN: readonly Script[] = [
  resident(tally, { x: -64, y: -42, width: 128, height: 88 }),
  echo,
  cairn,
  stairs,
  knock,
  disguise('editor.mountain', 'hay_bale', [[21.3, 30.2], [37.4, 30.9], [22.4, 20.8]], { x: 0, z: 13 }),
];
