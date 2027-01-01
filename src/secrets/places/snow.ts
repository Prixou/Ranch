import { chance, randomBetween } from '../../core/math';
import type { Point } from '../../core/types';
import type { Action } from '../../story/acting';
import type { Actor } from '../../world/actor';
import type { Walker } from '../../world/partings';
import type { DecorInstance } from '../../world/things';
import type { Backstage, Script } from '../backstage';
import { helpsOf } from '../locals';
import { passing } from '../ranch';
import { champion, claim, disguise, every, isLate, lookalikes, nearest, OVER, pause, peep, resident, rise, sound, touchedOne, type Tile } from './common';

const [NARWHAL, KITTEN] = ['perceneige', 'mitaine'] as const;
const [SOUP, FLAKES, SPLASH] = [
  ['#ffd27a', '#f2a63c', '#fff0c4'],
  ['#ffffff', '#e6f1ff', '#c3dcf7'],
  ['#ffffff', '#cfeaff', '#7fc0ee'],
] as const;

// ── Marthe, sa marmite, et celui qui aimerait y goûter ───────────────────────

/** La marmite, à sa gauche ; et jusqu'où Baron ose s'approcher. */
const POT = { x: -42, y: 2, rim: 40, close: 33 } as const;
const TRUSTED = 2;

function* stew(stage: Backstage, who: Walker, mate: Actor): Action {
  const { carnet, game, world } = stage;
  const pot = stage.put('cook_pot', { x: who.x + POT.x, y: who.y + POT.y });
  const [rest, close] = [
    { x: mate.x, y: mate.y },
    { x: pot.x - POT.close, y: mate.y },
  ];
  stage.aside(simmer(stage, pot));
  stage.aside(broth(stage, who, pot));
  const listen = (): Action => stage.until(() => !who.isGreeting, 0.2);
  for (;;) {
    yield* listen();
    yield* stage.swivel(who, pot, 0.3);
    // Elle remue, sans se presser.
    const home = who.x;
    for (let [time, end] = [0, randomBetween(3, 5)]; time < end; time += stage.dt) {
      if (!who.isGreeting) who.x = home + Math.sin(time * 5) * 1.3;
      yield;
    }
    who.x = home;
    // Elle goûte. Il manque quelque chose. Elle ne trouve pas quoi.
    yield* listen();
    yield* stage.turn(who, 0, 0.3);
    yield* stage.wait(0.5);
    if (carnet.has('cook.recipe')) world.emoteAt(who, OVER, 'heart');
    else world.say('…', who, OVER);
    // Elle a la tête ailleurs : c'est le moment.
    mate.face(pot);
    yield* stage.wait(0.4);
    yield* stage.walk(mate, 15, [close], true);
    yield* stage.wait(randomBetween(0.3, 1));
    yield* listen();
    yield* stage.swivel(who, pot, 0.15);
    if (chance(helpsOf(game, 'cook') > 0 ? 0.5 : 0.2)) {
      // Bon. Une cuillerée.
      yield* stage.wait(0.5);
      sound(stage, mate, 'eat', 1, 0.6);
      world.emote(mate, 'heart', 2);
      mate.hop(90);
      yield* stage.wait(1.4);
      yield* stage.walk(mate, 34, [rest], true);
    } else {
      // Repéré. Il n'a rien fait, il passait par là.
      world.emote(mate, 'surprise');
      mate.hop(120);
      yield* stage.wait(0.3);
      yield* stage.walk(mate, 84, [rest], true);
      mate.face({ x: mate.x - 14, y: mate.y + 40 });
      yield* stage.wait(0.4);
      world.emote(mate, 'music');
    }
    yield* stage.wait(0.8);
    mate.face(pot);
  }
}

/** Ça mijote. */
function* simmer(stage: Backstage, pot: DecorInstance): Action {
  for (;;) {
    yield* stage.wait(randomBetween(0.5, 1.3));
    if (stage.isInView(pot, 0)) stage.world.spray({ x: pot.x - 2, y: pot.y + 1 }, POT.rim, SOUP, { count: 2, power: 34, spread: 9 });
  }
}

function* broth(stage: Backstage, who: Walker, pot: DecorInstance): Action {
  const { carnet, game, world } = stage;
  for (;;) {
    yield* stage.touched(pot);
    world.spray({ x: pot.x - 2, y: pot.y + 1 }, POT.rim, SOUP, { count: 14, power: 74, spread: 9 });
    world.playSound('splash', 0.6, 0.5);
    if (helpsOf(game, 'cook') >= TRUSTED && carnet.nextOf('cook') === 'cook.recipe') {
      carnet.find('cook.recipe', { x: pot.x, y: pot.y - 66 });
      world.emoteAt(who, OVER, 'heart', 2);
    }
    yield* stage.wait(0.5);
  }
}

// ── Les petits secrets ───────────────────────────────────────────────────────

/** Il ne bouge que si on l'a bien regardé, puis perdu de vue. */
const SHY = { seen: 1.5, gone: 2, pace: 0.25 } as const;
const [STILL, TURNED] = ['alp_pal', 'alp_pal_turned'] as const;

function* snowman(stage: Backstage): Action {
  for (const pal of every(stage, STILL, TURNED)) stage.aside(shy(stage, pal));
  yield;
}

function* shy(stage: Backstage, pal: DecorInstance): Action {
  const { carnet, world } = stage;
  /** Tant de secondes d'affilée à le voir, ou à ne plus le voir. */
  const lasting = function* (seconds: number, isSeen: boolean): Action {
    for (let time = 0; time < seconds; time = stage.isInView(pal, isSeen ? 0 : 50) === isSeen ? time + SHY.pace : 0) yield* stage.wait(SHY.pace);
  };
  for (;;) {
    let isMoving = false;
    stage.aside(
      (function* (): Action {
        yield* lasting(SHY.seen, true);
        yield* lasting(SHY.gone, false);
        isMoving = true;
      })(),
    );
    while (yield* touchedOne(stage, [pal], () => !isMoving)) {
      // Un peu de neige tombe de son chapeau. Lui ? Non, non, rien.
      world.spray(pal, 62, FLAKES, { count: 9, power: 26, spread: 12 });
      world.playSound('rustle', 1.5, 0.5);
      if (pal.def.id === TURNED) carnet.find('snow.snowman', { x: pal.x, y: pal.y - 76 });
      yield* stage.wait(0.4);
    }
    stage.become(pal, pal.def.id === STILL ? TURNED : STILL);
  }
}

/** Les trous dans la glace, et le milieu de l'eau, à côté du siège. */
const HOLES: readonly Tile[] = [[27.4, 9.8], [34, 27.6], [24.4, 40.8]];
const WELL = { x: -6, z: 13, hidden: 17, shown: 4, touches: 3 } as const;

function* hole(stage: Backstage): Action {
  const { carnet, world } = stage;
  const holes = HOLES.map((tile) => nearest(stage, 'frost_hole', stage.spot(...tile))!);
  if (new Set(holes).size < HOLES.length || !holes[0]) return;
  const water = ({ x, y }: Point): Point & { z: number } => ({ x: x + WELL.x, y: y + 0.4, z: WELL.z });
  let at = Math.floor(stage.luck(101) * holes.length);
  const narwhal = yield* passing(stage, NARWHAL, water(holes[at]!));
  if (!narwhal) return;
  const plop = (): void => {
    world.spray(water(holes[at]!), WELL.z, SPLASH, { count: 14, power: 80, spread: 10 });
    world.playSound('splash', 1.4, 0.7);
  };
  narwhal.dip = { depth: WELL.hidden, into: 'hole' };
  // Partout où il n'est pas, il n'y a que des bulles.
  let isIn = true;
  lookalikes(
    stage,
    holes,
    (other) => {
      world.spray(water(other), WELL.z, SPLASH, { count: 14, power: 60, spread: 10 });
      world.playSound('splash', 2, 0.3);
    },
    (other) => !isIn || other !== holes[at],
  );
  for (let count = 0; ; ) {
    narwhal.face({ x: narwhal.x, y: narwhal.y + 40 });
    yield* peep(stage, narwhal, { things: [narwhal, holes[at]!], hidden: WELL.hidden, shown: WELL.shown, every: [1.5, 4], isUp: count > 0 });
    count++;
    isIn = false;
    world.emote(narwhal, 'surprise');
    plop();
    yield* rise(stage, narwhal, WELL.hidden, 0.2);
    // Il est déjà ailleurs.
    at = (at + 1) % holes.length;
    Object.assign(narwhal, water(holes[at]!));
    yield* stage.wait(0.5);
    stage.show(holes[at]!);
    yield* stage.wait(1.1);
    plop();
    isIn = true;
    yield* rise(stage, narwhal, WELL.shown, 0.25);
    world.emote(narwhal, 'music');
    if (count % WELL.touches === 0) {
      carnet.find('snow.hole', { x: narwhal.x, y: narwhal.y - 46 });
      world.emote(narwhal, 'heart', 2);
    }
  }
}

/** Le tonneau aux tasses, près du chalet ; il se tient juste à côté. */
const MUGS: Tile = [14, 32.6];
const BESIDE = { x: 25, y: 3 } as const;
/** Sous son nez, quand il nous regarde. */
const LIP = { x: 0, z: 5 } as const;

function* cocoa(stage: Backstage): Action {
  const { carnet, world } = stage;
  const mugs = nearest(stage, 'frost_cocoa', stage.spot(...MUGS));
  if (!mugs) return;
  const spot = { x: mugs.x + BESIDE.x, y: mugs.y + BESIDE.y };
  claim(stage, 'cocoa', { x: spot.x - 14, y: spot.y - 9, width: 28, height: 14 });
  const kitten = yield* passing(stage, KITTEN, spot);
  if (!kitten) return;
  let isSmeared = true;
  const moustache = stage.prop('cocoa_moustache', { x: spot.x, y: spot.y + 0.4, z: LIP.z }, { opacity: 0 });
  stage.aside(
    (function* (): Action {
      for (;;) {
        Object.assign(moustache, { x: kitten.x + LIP.x, y: kitten.y + 0.4, z: kitten.z + LIP.z, opacity: isSmeared && kitten.direction8 === 0 ? 1 : 0 });
        yield;
      }
    })(),
  );
  const front = (): void => kitten.face({ x: kitten.x, y: kitten.y + 40 });
  front();
  let isCaught = false;
  const isAlone = (): boolean => !isCaught;
  // Personne ne regarde ? Une petite gorgée.
  stage.aside(
    (function* (): Action {
      for (;;) {
        yield* stage.wait(randomBetween(3, 6));
        if (isCaught) continue;
        kitten.face(mugs);
        yield* pause(stage, 0.6, isAlone);
        if (isCaught) continue;
        sound(stage, kitten, 'eat', 0.8, 0.35);
        kitten.jolt(0.12);
        yield* pause(stage, 0.8, isAlone);
        if (isCaught) continue;
        isSmeared = true;
        front();
      }
    })(),
  );
  for (;;) {
    yield* touchedOne(stage, [kitten, mugs]);
    isCaught = true;
    // Qui, moi ?
    front();
    isSmeared = true;
    world.emote(kitten, 'surprise');
    kitten.hop(90);
    yield* stage.wait(0.6);
    carnet.find('snow.cocoa', { x: kitten.x, y: kitten.y - 34 });
    yield* stage.wait(2);
    isSmeared = false;
    sound(stage, kitten, 'eat', 1.4, 0.4);
    world.emote(kitten, 'heart', 2);
    yield* stage.wait(1.5);
    isCaught = false;
  }
}

/** Autour de la trompe du champion, qu'il nous fasse face ou qu'il se tourne un peu. */
const TRUNK = { front: { x: -0.5, z: -2 }, side: { x: 13, z: 1 } } as const;

function* muffler(stage: Backstage): Action {
  const { carnet, world } = stage;
  const giant = yield* champion(stage);
  for (;;) {
    yield* stage.until(() => isLate(stage), 1);
    if (!(yield* stage.unseen(giant, 14, 40))) continue;
    const knit = stage.prop('trunk_muffler', { x: giant.x, y: giant.y + 0.5, z: giant.z });
    let isWorn = true;
    stage.aside(
      (function* (): Action {
        while (isWorn) {
          const way = giant.direction8 === 1 ? 1 : giant.direction8 === 7 ? -1 : 0;
          const { x, z } = way ? TRUNK.side : TRUNK.front;
          Object.assign(knit, { x: giant.x + (way || 1) * x, y: giant.y + 0.5, z: giant.z + z });
          yield;
        }
      })(),
    );
    // Il lui va bien. D'un côté. De l'autre aussi.
    stage.aside(
      (function* (): Action {
        while (isWorn) {
          for (const way of [0, 1, 0, -1]) {
            if (!isWorn) break;
            giant.face({ x: giant.x + way * 40, y: giant.y + 40 });
            yield* stage.wait(randomBetween(1.2, 2.2));
          }
        }
      })(),
    );
    while (isLate(stage)) {
      if (!(yield* stage.touched(knit, { whilst: () => isLate(stage) }))) break;
      world.emote(giant, 'heart', 2);
      world.playSound('pet', 0.7, 0.8);
      giant.jolt(0.2);
      carnet.find('snow.scarf', { x: giant.x, y: giant.y - giant.z - 70 });
      yield* stage.wait(1.5);
    }
    yield* stage.unseen(giant, 20, 40);
    isWorn = false;
    stage.drop(knit);
    giant.face({ x: giant.x, y: giant.y + 40 });
  }
}

export const SNOW: readonly Script[] = [
  resident(stew, { x: -118, y: -14, width: 138, height: 30 }),
  snowman,
  hole,
  cocoa,
  muffler,
  disguise('editor.snow', 'mime_pal', [[44.4, 34.9], [24.9, 28.2], [34.2, 10.6]], { x: 0, z: 34 }),
];
