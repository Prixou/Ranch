import { chance, clamp, distance, randomBetween } from '../../core/math';
import type { Point } from '../../core/types';
import type { Action } from '../../story/acting';
import type { Actor } from '../../world/actor';
import type { Prop, Walker } from '../../world/partings';
import type { Backstage, Script } from '../backstage';
import { waterline } from '../favours';
import { helpsOf } from '../locals';
import { isDay, passing } from '../ranch';
import { amuse, champion, claim, disguise, every, isLate, lookalikes, oneOf, OVER, resident, rise, sound, touchedOne, type Tile } from './common';

const SANDYGAST = 'pokemon_0769';
const [FOAM, SAND, LAMP] = [
  ['#ffffff', '#dff6ff', '#8ed2f6'],
  ['#fbe7b2', '#e9c787', '#c79a5c'],
  ['#fff3c4', '#ffd257', '#ffffff'],
] as const;

// ── Octave, qui surveille la mer de loin ─────────────────────────────────────

/** Il faut l'avoir aidé tant de fois pour qu'il ose. */
const TRUSTED = 2;
/** Son bain : heures, pas dans l'eau, profondeur, et où la bouée se tient sur lui. */
const BATH = { hours: [19, 22], aside: -62, out: 27, deep: 8, hips: -4, nook: { x: 32, y: -16 }, from: { x: 45, y: 6 } } as const;

const dares = ({ carnet, game }: Backstage): boolean => helpsOf(game, 'lifeguard') >= TRUSTED && (carnet.has('lifeguard.swim') || carnet.nextOf('lifeguard') === 'lifeguard.swim');

function* watch(stage: Backstage, who: Walker, mate: Actor): Action {
  const home = { x: who.x, y: who.y };
  const chair = stage.decor('lifeguard_chair');
  const nook = { x: (chair?.x ?? home.x) + BATH.nook.x, y: (chair?.y ?? home.y) + BATH.nook.y };
  const isTime = (): boolean => dares(stage) && stage.isTime(BATH.hours);
  let isBathing = false;
  stage.aside(amuse(stage, mate, who, () => !isBathing));
  stage.aside(duck(stage, nook, () => !isBathing));
  for (let isFirst = true; ; isFirst = false) {
    if (isTime()) {
      yield* bathe(stage, who, mate, { nook, home, isThere: isFirst, isTime, take: (isTaken) => (isBathing = isTaken) });
      isBathing = false;
    }
    yield* lookout(stage, who, home);
  }
}

/** De gauche à droite, puis de droite à gauche. Parfois, il descend voir l'eau de plus près ; l'eau aussi veut le voir. */
function* lookout(stage: Backstage, who: Walker, home: Point): Action {
  const { world } = stage;
  for (const way of [1, 2, 1, 0, 7, 6, 7, 0]) {
    yield* stage.turn(who, way, 0.3);
    yield* stage.wait(randomBetween(0.4, 1.3));
  }
  if (chance(0.5)) return;
  const shore = waterline(stage, home);
  yield* stage.walk(who, 44, [{ x: home.x, y: shore - 10 }], true);
  yield* stage.turn(who, 0, 0.2);
  yield* stage.wait(randomBetween(0.8, 1.8));
  yield* stage.until(() => !who.isGreeting, 0.2);
  world.spray({ x: who.x, y: shore + 3 }, 2, FOAM, { count: 18, power: 52, spread: 24 });
  sound(stage, who, 'waves', 1.5, 0.4);
  world.emoteAt(who, OVER, 'surprise');
  yield* stage.jump(who);
  yield* stage.walk(who, 112, [home], true);
  yield* stage.turn(who, 0, 0.2);
  yield* stage.wait(0.7);
  // Comme si de rien n'était.
  world.emoteAt(who, OVER, 'music');
}

/** La bouée cachée derrière la chaise : elle couine. */
function* duck(stage: Backstage, nook: Point, isHome: () => boolean): Action {
  const { carnet, game, world } = stage;
  const isOut = (): boolean => isHome() && helpsOf(game, 'lifeguard') > 0;
  for (;;) {
    yield* stage.until(isOut, 0.1);
    const ring = stage.put('duck_ring', nook, { frame: 0 });
    while (yield* stage.touched(ring, { whilst: isOut })) {
      world.playSound('boing', 1.7, 0.6);
      ring.rustle = 0.3;
      world.emoteAt(ring, 26, 'music');
      if (carnet.nextOf('lifeguard') === 'lifeguard.ring') carnet.find('lifeguard.ring', { x: ring.x, y: ring.y - 16 });
      yield* stage.wait(0.35);
    }
    stage.take(ring);
  }
}

interface Bath {
  readonly nook: Point;
  readonly home: Point;
  /** On arrive alors qu'il y est déjà. */
  readonly isThere: boolean;
  isTime: () => boolean;
  take: (isTaken: boolean) => void;
}

/** Le soir, la plage est vide : il met sa bouée, et il entre dans l'eau jusqu'aux genoux. */
function* bathe(stage: Backstage, who: Walker, mate: Actor, { nook, home, isThere, isTime, take }: Bath): Action {
  const { world } = stage;
  const x = home.x + BATH.aside;
  const shore = waterline(stage, { x, y: home.y }) + 2;
  const deep = { x, y: shore + BATH.out };
  const front = { x: home.x + 10, y: home.y + 9 };
  const beside = { x: nook.x - BATH.nook.x + BATH.from.x, y: nook.y - BATH.nook.y + BATH.from.y };
  const halves: [Prop, number][] = [];
  let isWorn = false;
  const settle = (): void => {
    who.dip = who.y > shore ? { depth: clamp((who.y - shore) / BATH.out, 0, 1) * BATH.deep, into: 'water' } : undefined;
    if (!isWorn) return;
    const bob = who.dip ? Math.sin(stage.time * 2.2) * 0.8 : 0;
    for (const [half, side] of halves) Object.assign(half, { x: who.x, y: who.y, z: BATH.hips - (who.dip?.depth ?? 0) * 1.1 + (who.z ?? 0) + bob, depth: who.y + side });
  };
  /** Les deux moitiés de la bouée : l'une passe derrière lui, l'autre devant. */
  const inflate = (at: Point): void => void halves.push(...([1, 2] as const).map((frame): [Prop, number] => [stage.prop('duck_ring', { ...at, z: 0 }, { frame }), frame === 1 ? -0.2 : 0.2]));
  const isDone = { now: false };
  stage.aside(
    (function* (): Action {
      while (!isDone.now) {
        settle();
        yield;
      }
    })(),
  );
  /** Par-dessus la tête, ou dans l'autre sens. */
  const slip = function* (isOn: boolean): Action {
    isWorn = false;
    yield* stage.during(0.7, (step) => {
      const t = isOn ? step : 1 - step;
      const [over, on] = [clamp(t / 0.55, 0, 1), clamp((t - 0.55) / 0.45, 0, 1)];
      for (const [half, side] of halves) Object.assign(half, { x: nook.x + (who.x - nook.x) * over, y: nook.y + (who.y - nook.y) * over, z: 46 * Math.sin((over * Math.PI) / 2) - (46 - BATH.hips) * on * on, depth: on > 0 ? who.y + side : Math.max(nook.y, who.y * over) + side });
    });
    isWorn = isOn;
  };
  if (isThere) {
    Object.assign(who, deep, { direction8: 0 });
    Object.assign(mate, { x: deep.x + 44, y: deep.y + 8 });
    take(true);
    inflate(who);
    isWorn = true;
    settle();
  } else {
    // Un coup d'œil à gauche, un à droite : plus personne.
    for (const way of [6, 2, 0]) {
      yield* stage.turn(who, way, 0.3);
      yield* stage.wait(0.5);
    }
    yield* stage.walk(who, 52, [front, beside], true);
    yield* stage.turn(who, 6, 0.2);
    take(true);
    inflate(nook);
    sound(stage, who, 'boing', 1.5);
    yield* slip(true);
    yield* stage.jump(who);
    yield* stage.walk(who, 46, [front, { x: x + 26, y: shore - 34 }, { x, y: shore - 8 }], true);
    yield* stage.turn(who, 0, 0.2);
    yield* stage.wait(1.1);
    world.emoteAt(who, OVER, 'surprise');
    yield* stage.walk(who, 60, [{ x: x + 8, y: shore - 18 }], true);
    yield* stage.turn(who, 0, 0.2);
    yield* stage.wait(0.9);
    yield* stage.walk(who, 20, [deep], true);
    sound(stage, who, 'splash', 1.3, 0.35);
  }
  let isSwimming = true;
  let isAshore = false;
  stage.aside(
    (function* (): Action {
      yield* swimAround(stage, mate, deep, () => isSwimming);
      yield* stage.walk(mate, 70, [{ x: x - 24, y: shore + 6 }, { x: home.x - 52, y: home.y + 12 }, { x: home.x - 32, y: home.y }], true);
      mate.face({ x: mate.x, y: mate.y + 60 });
      isAshore = true;
    })(),
  );
  while (isTime()) {
    for (const way of [1, 0, 7, 0]) {
      yield* stage.turn(who, way, 0.35);
      yield* stage.wait(randomBetween(0.8, 1.9));
    }
    yield* stage.until(() => !who.isGreeting, 0.2);
    world.emoteAt(who, OVER, chance(0.7) ? 'music' : 'heart', 2);
    world.spray({ x: who.x + randomBetween(-18, 18), y: who.y + 4 }, 2, FOAM, { count: 6, power: 40, spread: 12 });
  }
  isSwimming = false;
  yield* stage.walk(who, 30, [{ x, y: shore - 8 }], true);
  yield* stage.walk(who, 52, [{ x: x + 26, y: shore - 34 }, front, beside], true);
  yield* stage.turn(who, 6, 0.2);
  yield* slip(false);
  for (const [half] of halves) stage.drop(half);
  isDone.now = true;
  who.dip = undefined;
  take(false);
  sound(stage, who, 'boing', 1.2, 0.5);
  yield* stage.walk(who, 52, [front, home], true);
  yield* stage.turn(who, 0, 0.2);
  yield* stage.until(() => isAshore, 0.3);
}

/** Tiplouf nage autour de lui, par grands ronds : ce n'est pas si terrible. */
function* swimAround(stage: Backstage, mate: Actor, { x, y }: Point, isGoing: () => boolean): Action {
  for (let i = 0; isGoing(); i++) {
    const angle = (i / 10) * Math.PI * 2;
    yield* stage.walk(mate, 52, [{ x: x + Math.cos(angle) * 50, y: y + 10 + Math.sin(angle) * 15 }], true);
    if (i % 7 === 6) stage.world.emote(mate, 'music');
  }
}

// ── Les petits secrets ───────────────────────────────────────────────────────

/** On raconte qu'il y a quelque chose sous le camion. */
const TRUCK = { place: [43.1, 24.9], push: 30 } as const;

function* truck(stage: Backstage): Action {
  const { carnet, memory, world } = stage;
  const { x, y } = stage.spot(...TRUCK.place);
  claim(stage, 'truck', { x: x - 36, y: y - 12, width: 72 + TRUCK.push, height: 18 });
  const lorry = stage.put('toy_truck', { x: memory.has('pushed') ? x + TRUCK.push : x, y });
  if (memory.has('pushed')) return;
  yield* stage.touched(lorry);
  memory.set('pushed', true);
  const rolling = stage.prop(lorry.def, { x, y, z: 0 }, { shadow: 26 });
  stage.take(lorry);
  for (let i = 1; i <= 3; i++) {
    const from = rolling.x;
    world.playSound('creak', 0.7 + i * 0.1, 0.7);
    for (const dx of [-22, -10, 18]) world.spray({ x: from + dx, y: y + 1 }, 2, SAND, { count: 4, power: 34, spread: 5, side: -20 });
    yield* stage.during(0.4, (t) => (rolling.x = from + (TRUCK.push / 3) * t * (2 - t)));
    yield* stage.wait(0.2);
  }
  stage.drop(rolling);
  stage.put('toy_truck', { x: x + TRUCK.push, y });
  // On regarde bien. Encore un peu.
  yield* stage.wait(1.3);
  carnet.find('beach.truck', { x: x - 16, y: y - 6 });
}

/** Où la mer pose ses bouteilles, et ce qu'elles racontent une fois la première lue. */
const STRANDS = [12.4, 22.4, 33.4, 46.6] as const;
const LETTERS = [
  '« Une autre bouteille ? C’est que la première a bien voyagé. »',
  '« Cherche correspondant. Aime beaucoup l’eau. »',
  '« Ceci est la bouteille numéro douze. Les onze autres ont mal tourné. »',
  '« Mon chapeau s’est envolé au volcan. Ne le cherchez pas : il s’amuse. »',
  '« Rendez-vous ici à marée haute. P.-S. : je ne sais pas quand c’est. »',
  '« Ne jetez rien à la mer. Sauf cette bouteille : elle, c’est fait exprès. »',
  '« Bonjour. C’est tout. Je voulais juste dire bonjour à quelqu’un. »',
] as const;
const REWARD = 4;

function* bottle(stage: Backstage): Action {
  const { carnet, game, world } = stage;
  if (game.tutorial || !isDay(stage, 51, 'beach.bottle', 0.75, 0.4) || carnet.isDone('bottle')) return;
  const { x, y: above } = stage.spot(oneOf(stage, STRANDS, 52)!, 25.6);
  const edge = waterline(stage, { x, y: above }) + 9;
  const glass = stage.prop('message_bottle', { x, y: edge, z: 0 });
  stage.aside(
    (function* (): Action {
      for (;;) {
        glass.z = Math.sin(stage.time * 1.7) * 1.4;
        glass.angle = Math.sin(stage.time * 1.1) * 0.09;
        glass.x = x + Math.sin(stage.time * 0.5) * 4;
        yield;
      }
    })(),
  );
  stage.aside(stage.glint(() => glass, () => stage.props.includes(glass)));
  yield* stage.touched(glass);
  carnet.tick('bottle');
  world.playSound('pickup', 1.3);
  world.spray(glass, 6, FOAM, { count: 10, power: 50, spread: 10 });
  yield* stage.during(0.35, (t) => (glass.opacity = 1 - t));
  stage.drop(glass);
  if (carnet.find('beach.bottle', glass)) return;
  game.tip(REWARD, glass);
  game.events.emit('told', { by: 'beach', text: `Une bouteille à la mer, et quelques pièces au fond. ${oneOf(stage, LETTERS, 53)}` });
}

/** Le soir, un château a une tour de plus que le matin : où elle pousse, à côté de chacun. */
const CASTLE = { hours: [17, 21], deep: 5, gone: 34 } as const;
const TOWERS: readonly Tile[] = [[26.05, 27.4], [33.85, 27.45], [13.15, 27]];

function* castle(stage: Backstage): Action {
  const { carnet, world } = stage;
  const spot = stage.spot(...oneOf(stage, TOWERS, 54)!);
  const [keep, ...others] = every(stage, 'sandcastle').sort((a, b) => distance(a, spot) - distance(b, spot));
  if (!keep) return;
  const isOpen = (): boolean => stage.isTime(CASTLE.hours);
  // Du sable, rien que du sable.
  let isHaunted = false;
  lookalikes(
    stage,
    [keep, ...others],
    (other) => {
      other.rustle = 0.2;
      world.playSound('drop', 1.4, 0.35);
      world.spray(other, 20, SAND, { count: 16, power: 60, spread: 22 });
    },
    (other) => other !== keep || !isHaunted,
  );
  for (;;) {
    yield* stage.until(isOpen, 1);
    if (!(yield* stage.unseen(spot, 20))) continue;
    const ghost = yield* passing(stage, SANDYGAST, spot);
    if (!ghost) return;
    ghost.dip = { depth: CASTLE.deep, into: 'sand' };
    ghost.face({ x: spot.x, y: spot.y + 60 });
    isHaunted = true;
    // Toucher le château ou sa nouvelle tour, c'est pareil.
    while (yield* touchedOne(stage, [keep, ghost], isOpen)) {
      world.spray(spot, 6, SAND, { count: 16, power: 60, spread: 16 });
      world.playSound('drop', 0.9, 0.6);
      yield* rise(stage, ghost, 0, 0.3);
      world.emote(ghost, 'surprise');
      yield* stage.wait(0.35);
      carnet.find('beach.castle', { x: spot.x, y: spot.y - 20 });
      ghost.hop(110);
      yield* stage.wait(0.8);
      world.emote(ghost, 'heart', 2);
      yield* stage.wait(1.4);
      yield* rise(stage, ghost, CASTLE.deep, 0.6);
    }
    isHaunted = false;
    // La nuit tombe : il rentre sous le sable.
    yield* rise(stage, ghost, CASTLE.gone, 1.4);
    stage.dismiss(ghost);
    yield* stage.until(() => !isOpen(), 1);
  }
}

/** Les seaux que Krabboss a salués d'un peu trop près, sur son îlot. */
const PAILS: readonly Tile[] = [[28.15, 55.75], [27.3, 57.6], [24.75, 57.0]];

function* salute(stage: Backstage): Action {
  const { carnet, world } = stage;
  const crab = yield* champion(stage);
  let isCaught = false;
  for (const [i, tile] of PAILS.entries()) {
    const pail = stage.put('flat_bucket', stage.spot(...tile, 2), { frame: i });
    stage.aside(
      (function* (): Action {
        for (;;) {
          yield* stage.touched(pail);
          pail.rustle = 0.3;
          world.playSound('drop', 1.6, 0.6);
          if (isLate(stage)) {
            isCaught = true;
            carnet.find('beach.crab', { x: pail.x, y: pail.y - 12 });
          }
          yield* stage.wait(0.4);
        }
      })(),
    );
  }
  const sea = { x: crab.x + 260, y: crab.y + 170 };
  for (;;) {
    yield* stage.until(() => isLate(stage), 1);
    while (isLate(stage)) {
      crab.face(sea);
      // Un grand bonjour, sans un bruit.
      yield* stage.during(2.4, (t) => (crab.lean = Math.sin(t * Math.PI * 6) * 0.16 * Math.sin(t * Math.PI)));
      crab.lean = 0;
      yield* stage.wait(0.7);
      if (isCaught) {
        isCaught = false;
        crab.face({ x: crab.x, y: crab.y + 60 });
        crab.hop(90);
        world.emote(crab, 'surprise');
        yield* stage.wait(2);
        continue;
      }
      // Très loin, un bateau répond.
      for (let i = 0; i < 2; i++) {
        world.spray(sea, 6, LAMP, { count: 5, power: 16, spread: 3 });
        yield* stage.wait(0.4);
      }
      world.emote(crab, 'heart');
      yield* stage.wait(randomBetween(1.5, 3.5));
    }
  }
}

/** Tout à droite de la carte, le long du rivage : quelque chose qui ne devrait pas être là. `run` : ce qu'il parcourt, en px. */
const GLITCH = { place: [63.2, 31.35], run: 74, patience: 5, stay: 9 } as const;

function* glitch(stage: Backstage): Action {
  const { carnet } = stage;
  // Mesuré depuis le bord de la carte : le plan s'élargit juste à côté.
  const right = stage.spot(...GLITCH.place);
  const middle = { x: right.x - GLITCH.run / 2, y: right.y };
  for (;;) {
    // Il attend qu'on l'attende.
    for (let time = 0; time < GLITCH.patience; time = stage.isInView(middle, -10) ? time + stage.dt : 0) yield;
    const block = stage.prop('glitch_block', { ...right, z: 0 });
    let isTouched = false;
    stage.aside(
      (function* (): Action {
        isTouched = yield* stage.touched(block, { whilst: () => stage.props.includes(block) });
      })(),
    );
    const end = stage.time + GLITCH.stay;
    let place = 0;
    for (let i = 0; stage.time < end && !isTouched; i++) {
      // De haut en bas, puis de bas en haut, par à-coups : il longe la côte.
      place = Math.abs(((i / 9) % 2) - 1);
      const x = Math.round((right.x - GLITCH.run * (1 - place)) / 8) * 8;
      const shore = waterline(stage, { x, y: right.y - 40 });
      Object.assign(block, { x, y: Math.round(shore / 8) * 8 + (i % 3 === 0 ? 8 : 0), opacity: i % 7 === 3 ? 0.35 : 1 });
      sound(stage, block, 'pickup', 0.45 + (i % 4) * 0.35, 0.16);
      if (i === 8) carnet.find('beach.glitch', { x: block.x, y: block.y - 20 });
      yield* stage.wait(0.16);
    }
    carnet.find('beach.glitch', { x: block.x, y: block.y - 20 });
    for (const opacity of [0, 1, 0, 0.6, 0]) {
      block.opacity = opacity;
      yield* stage.wait(0.06);
    }
    stage.drop(block);
    // On n'est jamais tout à fait sûr de l'avoir vu.
    yield* stage.wait(randomBetween(60, 120));
  }
}

/** Le grand coquillage s'est fermé : on toque deux fois. */
const KNOCK = { within: 2.6, open: 14 } as const;

function* clam(stage: Backstage): Action {
  const { carnet, world } = stage;
  const shells = every(stage, 'giant_clam', 'giant_clam_shut');
  const shell = oneOf(stage, shells, 55);
  if (!shell) return;
  for (const other of shells) if (other !== shell && other.def.id !== 'giant_clam') stage.become(other, 'giant_clam');
  lookalikes(stage, shells.filter((other) => other !== shell), (other) => {
    other.rustle = 0.2;
    world.playSound('creak', 1.9, 0.3);
    world.spray(other, 26, FOAM, { count: 16, power: 70, spread: 20 });
  });
  for (;;) {
    stage.become(shell, 'giant_clam_shut');
    for (let last = -Infinity; ; ) {
      yield* stage.touched(shell);
      world.playSound('drop', 0.75, 0.9);
      shell.rustle = 0.2;
      if (stage.time - last < KNOCK.within) break;
      last = stage.time;
      yield* stage.wait(0.12);
    }
    yield* stage.wait(0.55);
    world.playSound('creak', 1.5, 0.6);
    stage.become(shell, 'giant_clam');
    shell.rustle = 0.4;
    world.spray(shell, 22, FOAM, { count: 22, power: 90, spread: 26 });
    world.emoteAt(shell, 58, 'surprise');
    carnet.find('beach.clam', { x: shell.x, y: shell.y - 26 });
    yield* stage.wait(KNOCK.open);
    world.emoteAt(shell, 58, 'music');
    yield* stage.wait(1);
    sound(stage, shell, 'drop', 0.6, 0.7);
  }
}

export const BEACH: readonly Script[] = [
  resident(watch, { x: -50, y: -12, width: 72, height: 22 }),
  truck,
  bottle,
  castle,
  salute,
  glitch,
  clam,
  disguise('editor.beach', 'bucket', [[19.3, 22.5], [39.4, 23.2], [17, 26.6]], { x: -13, z: 22 }),
];
