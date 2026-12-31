import { chance, randomBetween } from '../../core/math';
import type { Point, Rect } from '../../core/types';
import type { Action } from '../../story/acting';
import type { Actor } from '../../world/actor';
import type { Prop, Walker } from '../../world/partings';
import type { DecorInstance } from '../../world/things';
import type { Backstage, Script } from '../backstage';
import { pointAtStar, starLeft, starOf, starPlays, starText } from '../favours';
import { isDay, passing } from '../ranch';
import { claim, disguise, every, hover, lookalikes, nearest, oneOf, OVER, peep, resident, rise, sound, touchedOne, type Tile } from './common';

const [MOLE, JELLYFISH] = ['boussole', 'ombrelle'] as const;
const [WATER, LEAVES] = [
  ['#8ed2f6', '#dff6ff', '#4aa3e0'],
  ['#cfe88a', '#8fc45c', '#5f9a44'],
] as const;

// ── Firmin, et sa grande roue ────────────────────────────────────────────────

/** La roue : ses images par seconde, combien il y en a, et ce que l'on touche. */
const WHEEL = { fps: 4, frames: 8, disc: { x: -84, y: -218, width: 168, height: 200 } } as const;
/** Tant de parties au stand du jour, et il monte enfin. Ensuite, il y retourne chaque soir : c'est tout en haut, la roue à l'arrêt. */
const RIDE = { after: 6, hours: [17, 19], z: 197, deep: 14 } as const;

const discOf = ({ x, y }: Point): Rect => ({ ...WHEEL.disc, x: x + WHEEL.disc.x, y: y + WHEEL.disc.y });
const isUpThere = ({ carnet, game }: Backstage): boolean => carnet.nextOf('showman') === 'showman.ride' && starPlays(game) >= RIDE.after;
const dares = (stage: Backstage): boolean => (stage.carnet.has('showman.ride') ? stage.isTime(RIDE.hours) : isUpThere(stage));

function* tend(stage: Backstage, who: Walker, mate: Actor): Action {
  const wheel = stage.decor('fair_wheel');
  stage.aside(twirl(stage, mate));
  // On ne le voit ni monter ni descendre : la roue tourne pendant que l'on regarde ailleurs.
  const isHidden = (): boolean => !stage.isInView(who, 60) && (!wheel || !stage.isInView({ x: wheel.x, y: wheel.y - 110 }, 130));
  for (let isFirst = true; ; isFirst = false) {
    if (wheel && dares(stage) && (isFirst || isHidden())) yield* ride(stage, who, wheel, isHidden);
    // Il surveille la roue, à sa hauteur à lui. Puis il appelle les passants.
    for (const way of [6, 6, 0, 7, 6, 1, 0]) {
      yield* stage.turn(who, way, 0.3);
      yield* stage.wait(randomBetween(0.5, 1.4));
    }
    if (chance(0.6)) {
      stage.world.emoteAt(who, OVER, 'music');
      yield* stage.jump(who, 2);
    }
    yield* stage.wait(randomBetween(0.4, 1.4));
  }
}

/** La roue s'est arrêtée avec quelqu'un tout en haut. */
function* ride(stage: Backstage, who: Walker, wheel: DecorInstance, isHidden: () => boolean): Action {
  const { carnet, local, world } = stage;
  const home = { x: who.x, y: who.y };
  const isOver = (): boolean => carnet.has('showman.ride') && !stage.isTime(RIDE.hours) && isHidden();
  wheel.frame = 0;
  Object.assign(who, { x: wheel.x, y: wheel.y + 0.5, z: RIDE.z, dip: { depth: RIDE.deep, into: 'seat' }, direction8: 0 });
  if (local) local.isAway = true;
  let isUp = true;
  stage.aside(
    (function* (): Action {
      while (isUp) {
        for (const way of [7, 0, 1, 0]) {
          if (!isUp) return;
          yield* stage.turn(who, way, 0.35);
          yield* stage.wait(randomBetween(0.7, 1.6));
        }
        if (isUp) world.emoteAt(who, RIDE.z + OVER, carnet.has('showman.ride') ? 'heart' : 'surprise');
      }
    })(),
  );
  while (yield* touchedOne(stage, [who, discOf(wheel)], () => !isOver())) {
    who.isGreeting = true;
    if (carnet.has('showman.ride')) yield* pointAtStar(stage, who);
    else {
      world.emoteAt(who, RIDE.z + OVER, 'surprise');
      sound(stage, wheel, 'creak', 1.3);
      yield* stage.wait(0.5);
      carnet.find('showman.ride', { x: who.x, y: who.y - RIDE.z - 24 });
      // Il regarde partout. De là-haut, on voit même le ranch.
      for (const point of [{ x: who.x - 90, y: who.y }, { x: who.x, y: who.y + 60 }, { x: who.x + 90, y: who.y }, { x: who.x, y: who.y + 60 }]) {
        yield* stage.swivel(who, point, 0.3);
        yield* stage.wait(0.45);
      }
      world.emoteAt(who, RIDE.z + OVER, 'heart', 3);
      world.playSound('pet', 1.3, 0.7);
    }
    yield* stage.wait(0.8);
    who.isGreeting = false;
  }
  isUp = false;
  wheel.frame = undefined;
  Object.assign(who, home, { z: 0, dip: undefined, direction8: 0 });
  if (local) local.isAway = false;
}

/** Bambou tourne comme la roue. Ensuite, c'est tout le reste qui tourne. */
function* twirl(stage: Backstage, mate: Actor): Action {
  for (;;) {
    yield* stage.wait(randomBetween(3, 8));
    const way = chance(0.5) ? 1 : -1;
    for (let i = 1; i <= 24; i++) {
      const angle = Math.PI / 2 + way * i * (Math.PI / 4);
      mate.face({ x: mate.x + Math.cos(angle) * 40, y: mate.y + Math.sin(angle) * 40 });
      yield* stage.wait(0.065);
    }
    stage.world.emote(mate, 'music');
    yield* stage.during(2, (t) => (mate.lean = Math.sin(t * Math.PI * 6) * 0.24 * (1 - t)));
    mate.lean = 0;
  }
}

/** Trois petits coups, et la roue repart dans l'autre sens. */
const TWIST = { hits: 3, within: 5, pause: 0.35, seconds: 11 } as const;

function* backwards(stage: Backstage): Action {
  const { carnet, world } = stage;
  const wheel = stage.decor('fair_wheel');
  if (!wheel) return;
  const isFree = (): boolean => !stage.local?.isAway;
  const usual = (): number => Math.floor(world.time * WHEEL.fps) % WHEEL.frames;
  let hits: number[] = [];
  /** L'image sur laquelle un petit coup l'a arrêtée. */
  let stuck: number | null = null;
  stage.aside(
    (function* (): Action {
      for (;;) {
        if (!(yield* stage.touched(discOf(wheel), { whilst: isFree }))) {
          yield* stage.until(isFree);
          continue;
        }
        hits = [...hits.filter((time) => stage.time - time < TWIST.within), stage.time];
        wheel.frame ??= stuck = usual();
        world.playSound('creak', 0.8 + hits.length * 0.15, 0.7);
      }
    })(),
  );
  for (;;) {
    yield;
    if (stuck === null || !isFree()) continue;
    // Elle hésite, puis repart.
    if (hits.length < TWIST.hits) {
      if (stage.time - (hits.at(-1) ?? 0) < TWIST.pause || usual() !== stuck) continue;
      wheel.frame = undefined;
      stuck = null;
      continue;
    }
    yield* stage.wait(TWIST.pause);
    const start = stage.time;
    carnet.find('fair.backwards', { x: wheel.x, y: wheel.y - 130 });
    world.emoteAt({ x: wheel.x, y: wheel.y + 2 }, 225, 'music', 3);
    // À l'envers, jusqu'à ce que les deux sens tombent d'accord.
    for (let frame = stuck; stage.time - start < TWIST.seconds || frame !== usual(); ) {
      frame = (((stuck - Math.floor((stage.time - start) * WHEEL.fps)) % WHEEL.frames) + WHEEL.frames) % WHEEL.frames;
      if (isFree()) wheel.frame = frame;
      yield;
    }
    if (isFree()) wheel.frame = undefined;
    [hits, stuck] = [[], null];
  }
}

// ── Le stand du jour ─────────────────────────────────────────────────────────

/** Où se plante l'étoile : tout contre le stand, du côté où son hôte ne se tient pas, et sans rien cacher. */
const SIGN = { gaps: [13, 8, 3, -2, -7, -12], front: 3, half: 17 } as const;

function signSpot({ world }: Backstage, stand: DecorInstance, side: number): Point {
  const half = world.boundsOf(stand.def, stand).width / 2;
  const isFree = ({ x, y }: Point): boolean => !world.decor.some((other) => other !== stand && Math.abs(other.y - y) < 26 && Math.abs(other.x - x) < SIGN.half + world.boundsOf(other.def, other).width / 2);
  const spots = SIGN.gaps.map((gap) => ({ x: stand.x + side * (half + gap), y: stand.y + SIGN.front }));
  return spots.find(isFree) ?? spots[0]!;
}

function* star(stage: Backstage): Action {
  const { game, world } = stage;
  if (game.tutorial) return;
  for (;;) {
    const today = starOf(game);
    const stall = game.outing?.biome.attractions.find((one) => one.game === today);
    const stand = stall?.stand ? stage.decor(stall.stand) : undefined;
    if (!today || !stall || !stand) return;
    const spot = signSpot(stage, stand, stall.x > stand.x ? -1 : 1);
    claim(stage, `star ${today}`, { x: spot.x - 12, y: spot.y - 9, width: 24, height: 13 });
    const sign = stage.put('day_star', spot);
    // Les trois belles parties jouées, elle s'éteint jusqu'à demain.
    const isLit = (): boolean => starLeft(game) > 0;
    const shine = (): void => void Object.assign(sign, isLit() ? { frame: undefined, isDark: false } : { frame: 0, isDark: true });
    const isToday = (): boolean => starOf(game) === today;
    shine();
    stage.aside(
      (function* (): Action {
        while (isToday()) {
          shine();
          yield* stage.wait(1);
        }
      })(),
    );
    while (yield* stage.touched(sign, { isPlain: true, whilst: isToday })) {
      world.playSound('pickup', 1.5, 0.6);
      world.spray(sign, 38, ['#ffe08a', '#ffffff', '#ffb347'], { count: 10, power: 60, spread: 12 });
      game.events.emit('told', { by: 'showman', text: starText(game, today) });
      yield* stage.wait(0.6);
    }
    yield* stage.unseen(spot, 60);
    stage.take(sign);
  }
}

// ── Les petits secrets ───────────────────────────────────────────────────────

/** Les tonneaux de fleurs où elle creuse, et jusqu'où elle en sort. */
const POTS: readonly Tile[] = [[12.4, 24.5], [4.9, 13.1], [4.4, 20.7], [41.6, 20.7], [40.6, 13.1]];
const POT = { z: 20, hidden: 22, shown: 5, every: [2, 4.5] } as const;

function* digger(stage: Backstage): Action {
  const { carnet, world } = stage;
  const pot = nearest(stage, 'planter', stage.spot(...oneOf(stage, POTS, 71)!));
  if (!pot) return;
  // Dans les autres, il n'y a que des fleurs.
  lookalikes(stage, every(stage, 'planter').filter((other) => other !== pot), (other) => {
    other.rustle = 0.25;
    world.playSound('rustle', 1.4, 0.4);
    world.spray(other, 34, LEAVES, { count: 14, power: 60, spread: 12 });
  });
  const seat = { x: pot.x, y: pot.y + 0.4, z: POT.z };
  const mole = yield* passing(stage, MOLE, seat);
  if (!mole) return;
  mole.dip = { depth: POT.hidden, into: 'leaves' };
  const look = (): void => mole.face({ x: seat.x + (chance(0.4) ? randomBetween(-60, 60) : 0), y: seat.y + 40 });
  look();
  while (yield* peep(stage, mole, { ...POT, things: [mole, pot], onPeep: look })) {
    mole.face({ x: seat.x, y: seat.y + 40 });
    yield* rise(stage, mole, 0, 0.25);
    // Un bon coup d'arrosoir.
    for (let i = 0; i < 4; i++) {
      world.spray({ x: seat.x, y: seat.y + 2 }, 66, WATER, { count: 7, power: 12, spread: 11 });
      world.playSound('splash', 1.7 + i * 0.12, 0.3);
      yield* stage.wait(0.2);
    }
    world.emote(mole, 'heart', 2);
    carnet.find('fair.digger', { x: seat.x, y: seat.y - 40 });
    yield* stage.wait(1.7);
    yield* rise(stage, mole, POT.hidden, 0.4);
    yield* stage.wait(1.5);
  }
}

/** Brocante prend la couleur du mur. Ses trésors, eux, restent. */
const STRIPE = { at: { x: 0, z: 7 }, often: [22, 36], seldom: [60, 110], gone: 8 } as const;

function* stripe(stage: Backstage): Action {
  const { carnet, game, world } = stage;
  yield* stage.until(() => Boolean(game.outing?.shopkeeper), 0.3);
  const keeper = game.outing!.shopkeeper!;
  keeper.opacity = undefined;
  for (;;) {
    const [least, most] = carnet.has('fair.stripe') ? STRIPE.seldom : STRIPE.often;
    yield* stage.wait(randomBetween(least, most));
    keeper.face({ x: keeper.x, y: keeper.y + 40 });
    const trove = stage.prop('hidden_trove', { x: keeper.x + STRIPE.at.x, y: keeper.y + 0.3, z: STRIPE.at.z }, { opacity: 0 });
    stage.aside(stage.fade(trove, 0, 1, 0.3));
    yield* stage.fade(keeper, 1, 0, 0.8);
    keeper.opacity = 0;
    const end = stage.time + STRIPE.gone;
    const isFound = yield* stage.touched(trove, { whilst: () => stage.time < end });
    if (isFound) {
      world.playSound('boing', 1.4, 0.6);
      carnet.find('fair.stripe', { x: trove.x, y: trove.y - 14 });
    }
    yield* stage.fade(keeper, 0, 1, isFound ? 0.2 : 0.8);
    stage.drop(trove);
    if (isFound) {
      keeper.hop(110);
      world.emote(keeper, 'surprise');
    }
  }
}

/** Les bouquets où elle se glisse, la place du dernier ballon, et les deux qui s'envolent avec elle. */
const BUNCHES: readonly Tile[] = [[18.6, 13.1], [17.6, 20.9], [19.2, 27.6], [26.8, 27.6]];
const BALLOON = { x: 22, z: 50, seconds: 9 } as const;

function* balloon(stage: Backstage): Action {
  const { carnet, world } = stage;
  const isHere = isDay(stage, 74, 'fair.balloon', 1, 0.4) && !carnet.isDone('balloon');
  const bunch = isHere ? nearest(stage, 'fair_bunch', stage.spot(...oneOf(stage, BUNCHES, 75)!)) : undefined;
  // De vrais ballons : ils se cognent.
  lookalikes(stage, every(stage, 'fair_bunch').filter((other) => other !== bunch), (other) => {
    other.rustle = 0.3;
    world.playSound('boing', 2, 0.25);
  });
  if (!bunch) return;
  const seat = { x: bunch.x + BALLOON.x, y: bunch.y + 0.4, z: BALLOON.z };
  const drifter = yield* passing(stage, JELLYFISH, seat);
  if (!drifter) return;
  // Elle est tenue par un fil, pas posée sur quelque chose.
  drifter.perch = null;
  let isTied = true;
  stage.aside(hover(stage, drifter, seat, () => isTied));
  // Elle fait le ballon. Parfois, elle oublie, et elle regarde autour d'elle.
  stage.aside(
    (function* (): Action {
      while (isTied) {
        for (const side of [0, -50, 0, 50]) {
          if (!isTied) return;
          drifter.face({ x: seat.x + side, y: seat.y + 30 });
          yield* stage.wait(side === 0 ? randomBetween(1.6, 4) : 0.7);
        }
      }
    })(),
  );
  yield* touchedOne(stage, [drifter, bunch]);
  carnet.tick('balloon');
  drifter.face({ x: seat.x, y: seat.y + 40 });
  world.emote(drifter, 'surprise');
  world.playSound('boing', 1.6, 0.6);
  bunch.rustle = 0.4;
  yield* stage.wait(0.5);
  isTied = false;
  carnet.find('fair.balloon', { x: seat.x, y: seat.y - seat.z - 16 });
  const others = [-1, 1].map((side, i) => stage.prop('stray_balloon', { x: seat.x + side * 15, y: seat.y + side * 0.1, z: seat.z - 14 }, { frame: i * 2, opacity: 0 }));
  // Ils montent ensemble, plus haut que tous les manèges.
  const top = seat.y + 90;
  const lift = (who: Actor | Prop, late: number, sway: number): Action => {
    const from = { x: who.x, z: who.z };
    return stage.during(BALLOON.seconds + late, (t) => {
      const eased = t * t * (2 - t);
      Object.assign(who, { x: from.x + Math.sin(t * 9 + sway) * 14 * Math.min(1, t * 4) + t * 70, z: from.z + (top - from.z) * eased }, 'vz' in who ? { vz: 0 } : {});
    });
  };
  for (const other of others) stage.aside(stage.fade(other, 0, 1, 0.3));
  yield* stage.together(lift(drifter, 0, 0), ...others.map((other, i) => lift(other, 0.5 + i * 0.4, 1 + i)));
  stage.dismiss(drifter);
  for (const other of others) stage.drop(other);
}

export const FAIR: readonly Script[] = [
  resident(tend),
  star,
  digger,
  stripe,
  backwards,
  balloon,
  disguise('editor.fair', 'planter', [[6.6, 24.5], [28.7, 24.5], [39.2, 13.15]], { x: 0, z: 10 }),
];
