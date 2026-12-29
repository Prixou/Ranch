import { wealthsAt } from '../centre/families';
import { newCreature } from '../centre/nature';
import { widthOf } from '../ai/leisure';
import { clamp, createUid, pick, weighted } from '../core/math';
import { WEALTHS, type Point, type StayRecord, type Wealth } from '../core/types';
import type { Game } from '../game';
import type { Action } from '../story/acting';
import type { Actor } from '../world/actor';
import { NIGHT } from '../world/guests';
import { familyRows, type Prop, type Walker } from '../world/partings';
import type { Happening } from './agenda';
import type { Live } from './live';
import { innOf } from './worries/roof';

/** L'auberge prend des clients une fois la chambre d'amis prête, tous les deux jours au plus tôt. */
const OPENS = 2;
const EVERY = 2;
/** D'où il arrive, sous le portail, et où il passe à l'intérieur. */
const ROAD = 118;
const INSIDE = { x: -4, y: -64 } as const;
const PACE = 88;
/** À quelle distance son Pokémon le suit, sans compter sa carrure, et à quelle vitesse il court vers lui. */
const HEEL = 17;
const RUN = 150;
/** Son bagage, à bout de bras. */
const HAND = { x: 10, z: 3 } as const;
/** Les marches de l'auberge : on y monte juste devant le bâtiment, jusqu'au seuil, puis l'on s'enfonce dans l'entrée. */
const STEPS = { ahead: 1, sill: 40, hall: 48, pace: 46 } as const;
/** Secondes entre deux positions de la porte. */
const HINGE = 0.13;
/** Le voyageur revient à partir de cette heure-là, le lendemain. */
const RETURN = 9;
/** Pour revoir la scène, les heures d'une journée et d'une nuit filent en quelques secondes. */
const SHOWN = { arrival: 11, dusk: 20.7, night: 21.3, dawn: 30.7, morning: 33 } as const;
/** Prix du séjour et de chaque envie comblée : au départ, puis ce qu'ajoute chaque niveau de réputation. */
const FEE = { base: 30, step: 10 } as const;
const TIP = { base: 15, step: 5 } as const;
/** Part des clients de chaque milieu, et combien ils paient ; les plus fortunés viennent au même niveau que pour adopter. */
const MEANS: Record<Wealth, { share: number; purse: number }> = { modest: { share: 5, purse: 0.8 }, average: { share: 5, purse: 1 }, wealthy: { share: 2, purse: 1.6 }, patron: { share: 1, purse: 2.5 } };
const ROWS_EACH = 12;

/** Un voyageur laisse son Pokémon à l'auberge jusqu'au lendemain. */
export const guestArrives: Happening = {
  id: 'guest',
  slot: 'midday',
  hours: [9.5, 15.5],
  every: EVERY,
  canHappen: (game) => game.agenda.repairs >= OPENS && !game.world.guests.stay && game.world.guests.expect(() => drawStay(game)),
  play: arrive,
  settle: (game) => void game.openStay(),
};

/** Le soir, son Pokémon rentre dormir. */
export const guestSleeps: Happening = {
  id: 'guestSleeps',
  slot: 'evening',
  hours: [NIGHT.from, 24],
  isRoutine: true,
  opensAt: () => NIGHT.from,
  canHappen: ({ world: { guests } }) => guests.actor !== undefined,
  play: goToBed,
  settle: ({ world }) => world.guests.tuckIn(),
};

/** Au lever du jour, il ressort. */
export const guestWakes: Happening = {
  id: 'guestWakes',
  slot: 'morning',
  hours: [NIGHT.to, NIGHT.from],
  isRoutine: true,
  isAside: true,
  canHappen: ({ world }) => world.guests.isInside,
  play: getUp,
  settle: (game) => void game.world.guests.wakeUp(game.porch.door),
};

/** Le lendemain, le voyageur revient le chercher. */
export const guestLeaves: Happening = {
  id: 'guestLeaves',
  slot: 'morning',
  hours: [RETURN, 24],
  isAside: true,
  canHappen: ({ world: { guests, clock } }) => guests.stay !== null && !guests.isInside && guests.stay.day < clock.day,
  play: fetch,
  settle: (game) => void game.closeStay(),
};

/** Qui vient, et avec qui : quelqu'un qui n'attend pas déjà au tableau, et une espèce que l'on n'a pas au ranch. */
function drawStay(game: Game): StayRecord | null {
  const { centre, content, roster } = game;
  const busy = new Set(centre.requests.flatMap(familyRows));
  const own = new Set(roster.all.map(({ speciesId }) => speciesId));
  const wealth = weighted(wealthsAt(centre.level), (one) => MEANS[one].share) ?? 'modest';
  const rank = WEALTHS.indexOf(wealth);
  const owner = pick(Array.from({ length: ROWS_EACH }, (_, i) => rank * ROWS_EACH + i).filter((row) => !busy.has(row)));
  const species = pick([...content.species.values()].filter(({ id, isShelved, rarity, speed }) => !isShelved && rarity !== 'legendary' && speed > 0 && !own.has(id)));
  if (owner === undefined || !species) return null;
  const { purse } = MEANS[wealth];
  const price = ({ base, step }: { base: number; step: number }): number => Math.round(((base + step * centre.level) * purse) / 5) * 5;
  return { creature: newCreature({ uid: createUid('g'), speciesId: species.id, nickname: species.name, happiness: 50, energy: 0.9 }), owner, day: 0, fee: price(FEE), tip: price(TIP), fancy: null, granted: [] };
}

function* arrive(live: Live): Action {
  const { world, game, isFirst } = live;
  const { guests, partings } = world;
  while (!guests.expect(() => drawStay(game))) yield;
  const stay = guests.next!;
  const { gate } = partings;
  if (!gate) return void game.openStay();
  const { door } = game.porch;
  const spot = bagSpot(live);
  if (live.isTrial) {
    game.renderer.dissolve(0.8);
    live.aside(live.hasten(SHOWN.arrival - 0.2, SHOWN.arrival, 0.1));
  }
  const man = live.person(stay.owner, { x: gate.x + 4, y: gate.y + ROAD }, 4);
  const pet = live.friend(stay.creature.speciesId, { x: man.x + 27, y: man.y + 14 }, gate, stay.creature.variant);
  const bag = live.prop('guest_bag', man);
  let isTravelling = true;
  live.aside(live.follow(pet, man, heelOf(live, pet), RUN, () => isTravelling));
  live.aside(grip(live, man, bag, () => isTravelling));
  if (isFirst) live.point({ x: gate.x - 24, y: gate.y - 60 });
  yield* live.walk(man, PACE, [{ x: gate.x + INSIDE.x, y: gate.y + INSIDE.y }], true);
  if (isFirst) live.point({ x: door.x, y: door.y - 20 });
  live.greet(man);
  const beside = { x: spot.x - HAND.x - 2, y: spot.y + 1 };
  yield* live.walk(man, PACE, [{ x: beside.x, y: door.y }]);
  isTravelling = false;
  yield* live.together(live.walk(man, PACE, [beside], true), live.walk(pet, PACE, [world.terrain.nearestWalkable({ x: beside.x - heelOf(live, pet), y: beside.y + 9 })]));
  yield* putDown(live, bag, spot);
  yield* live.wait(0.25);
  // Un au revoir : il se penche vers lui, puis s'en va d'un bon pas.
  live.look(man, pet);
  live.look(pet, man);
  yield* live.wait(0.4);
  world.emote(pet, 'heart', 3);
  world.playSound('pet', 1.1);
  pet.hop(110);
  yield* live.jump(man, 1);
  yield* live.wait(0.6);
  if (live.isTrial) return yield* untilTomorrow(live, man, pet, bag);
  const guest = game.openStay(pet)!;
  Object.assign(guest, { direction8: pet.direction8, direction: pet.direction, facing: pet.facing });
  live.dismiss(pet);
  live.drop(bag);
  // Il le regarde partir, un instant.
  guest.mind.duration = 4.5;
  live.aside(
    (function* () {
      for (let left = 4; left > 0 && guest.mind.state === 'idle'; left -= live.dt) {
        guest.face(man);
        yield;
      }
    })(),
  );
  if (isFirst) game.toast(`Un voyageur nous confie ${guest.record.nickname} jusqu’à demain : une nuit à l’auberge !`, 'rare');
  yield* depart(live, man);
}

/** Pour voir : la journée passe, puis la nuit, et le voyageur revient au matin. */
function* untilTomorrow(live: Live, man: Walker, pet: Actor, bag: Prop): Action {
  const { world, game } = live;
  const inn = innOf(world);
  const gate = world.partings.gate!;
  const { door } = game.porch;
  let isGone = false;
  live.aside(
    (function* () {
      yield* depart(live, man);
      isGone = true;
    })(),
  );
  for (let left = 1.6; left > 0; left -= live.dt) {
    live.look(pet, man);
    yield;
  }
  // Il s'occupe, le temps que le soleil descende.
  yield* live.together(live.hasten(SHOWN.arrival, SHOWN.dusk, 5), wanderAbout(live, pet, door));
  while (!isGone) yield;
  if (inn) {
    yield* retire(live, pet, inn);
    yield* live.together(live.hasten(SHOWN.night, SHOWN.dawn, 5.5), snore(live, inn, 4));
    live.aside(live.hasten(SHOWN.dawn, SHOWN.morning, 3));
    yield* emerge(live, pet, inn);
  } else yield* live.hasten(SHOWN.dusk, SHOWN.morning, 6);
  live.look(man, { x: gate.x, y: gate.y });
  yield* live.walk(man, PACE, [{ x: gate.x + INSIDE.x, y: gate.y + INSIDE.y }], true);
  world.emote(pet, 'surprise');
  live.look(pet, man);
  yield* reunite(live, man, () => ({ pet, bag }));
}

/** Quelques pas devant l'auberge, un bond ici ou là. */
function* wanderAbout(live: Live, pet: Actor, { x, y }: Point): Action {
  const spots = [{ x: x - 46, y: y + 26 }, { x: x + 40, y: y + 34 }, { x: x - 12, y: y + 22 }];
  for (const spot of spots) {
    yield* live.walk(pet, 62, [live.world.terrain.nearestWalkable(spot)]);
    live.look(pet, { x: pet.x, y: pet.y + 40 });
    pet.hop(100);
    yield* live.wait(0.45);
  }
}

/** Une fenêtre éclairée, et quelqu'un qui dort derrière. */
function* snore(live: Live, inn: Point, times: number): Action {
  for (let i = 0; i < times; i++) {
    live.world.emoteAt({ x: inn.x + 53, y: inn.y + 4 }, 88, 'zzz');
    yield* live.wait(1.1);
  }
}

/** Le Pokémon en pension suit maintenant la scène, d'où il était. */
function embody(live: Live, { creature }: StayRecord, at: Point & { z?: number }, from?: Actor): Actor {
  const { game } = live;
  if (game.view.selectedUid === creature.uid) game.select(null);
  const pet = live.friend(creature.speciesId, at, undefined, creature.variant);
  if (from) Object.assign(pet, { z: from.z, direction8: from.direction8, direction: from.direction, facing: from.facing });
  return pet;
}

function* goToBed(live: Live): Action {
  const { world, game } = live;
  const { guests } = world;
  const { stay, actor } = guests;
  const inn = innOf(world);
  if (!stay || !actor || !inn) return guests.tuckIn();
  while (actor.isAloft) yield;
  const pet = embody(live, stay, actor, actor);
  guests.tuckIn();
  if (live.isFirst) {
    live.point({ x: inn.x, y: inn.y - 20 });
    game.toast(`${pet.record.nickname} dort à l’auberge cette nuit. On viendra le chercher demain matin.`);
  }
  yield* retire(live, pet, inn);
  live.dismiss(pet);
  yield* snore(live, inn, 2);
}

function* getUp(live: Live): Action {
  const { world } = live;
  const { guests } = world;
  const { stay } = guests;
  const inn = innOf(world);
  if (!stay || !inn || !(yield* live.summon(stay.creature))) return void guests.wakeUp(live.game.porch.door);
  const pet = embody(live, stay, inn);
  yield* emerge(live, pet, inn);
  const guest = guests.wakeUp(pet);
  if (guest) Object.assign(guest, { direction8: pet.direction8, direction: pet.direction, facing: pet.facing });
  live.dismiss(pet);
}

/** Il bâille, monte les marches, et la porte se referme derrière lui. */
function* retire(live: Live, pet: Actor, inn: Point): Action {
  live.world.emote(pet, 'zzz');
  yield* live.wait(0.9);
  yield* live.walk(pet, PACE * 0.7, [{ x: inn.x, y: inn.y + STEPS.ahead }]);
  live.look(pet, { x: inn.x, y: inn.y - 40 });
  yield* swing(live, inn, true);
  yield* climb(live, pet, 0, STEPS.hall);
  yield* live.wait(0.15);
  yield* swing(live, inn, false);
}

/** La porte s'ouvre, il descend les marches et s'étire. */
function* emerge(live: Live, pet: Actor, inn: Point): Action {
  Object.assign(pet, { x: inn.x, y: inn.y + STEPS.ahead, z: STEPS.hall, perch: STEPS.hall, opacity: 0 });
  yield* swing(live, inn, true);
  yield* climb(live, pet, STEPS.hall, 0);
  live.aside(swing(live, inn, false));
  yield* live.walk(pet, PACE * 0.7, [{ x: inn.x - 14, y: inn.y + 28 }], true);
  live.look(pet, { x: pet.x, y: pet.y + 40 });
  pet.hop(120);
  live.world.emote(pet, 'music');
  yield* live.wait(0.7);
}

/** Monte ou descend les marches ; passé le seuil, il s'enfonce dans l'entrée. */
function* climb(live: Live, pet: Actor, from: number, to: number): Action {
  const way = Math.sign(to - from);
  for (let z = from; z !== to; ) {
    z = way > 0 ? Math.min(to, z + STEPS.pace * live.dt) : Math.max(to, z - STEPS.pace * live.dt);
    Object.assign(pet, { z, perch: z, vz: 0, vx: 0, vy: -way * STEPS.pace, opacity: clamp((STEPS.hall - z) / (STEPS.hall - STEPS.sill), 0, 1) });
    pet.faceMovement();
    yield;
  }
  Object.assign(pet, { perch: to || null, vy: 0 });
}

/** La porte de l'auberge s'ouvre, ou se referme. */
function* swing(live: Live, inn: Point, isOpening: boolean): Action {
  const { guests } = live.world;
  if (isOpening) live.world.playSound('creak', 1.15, 0.5);
  for (const frame of isOpening ? [0, 1, 2] : [1, 0]) {
    guests.openDoor(inn, frame);
    yield* live.wait(HINGE);
  }
  if (isOpening) return;
  guests.shutDoor();
  live.world.playSound('drop', 0.7, 0.6);
}

/** Pour voir, il ne pose pas son bagage sur celui d'un vrai client. */
function bagSpot({ game, isTrial }: Live): Point {
  const { bag } = game.porch;
  return isTrial && game.world.guests.bag ? { x: bag.x + 24, y: bag.y + 4 } : bag;
}

function* fetch(live: Live): Action {
  const { world, game } = live;
  const { stay } = world.guests;
  if (!stay || !world.partings.gate) return void game.closeStay();
  const { gate } = world.partings;
  const man = live.person(stay.owner, { x: gate.x + 4, y: gate.y + ROAD }, 4);
  if (live.isFirst) {
    live.point({ x: gate.x - 24, y: gate.y - 60 });
    game.toast(`Le voyageur revient chercher ${stay.creature.nickname}.`);
  }
  yield* live.walk(man, PACE, [{ x: gate.x + INSIDE.x, y: gate.y + INSIDE.y }], true);
  const { actor: waiting } = world.guests;
  if (waiting) world.emote(waiting, 'surprise');
  if (live.isFirst) live.point({ x: game.porch.door.x, y: game.porch.door.y - 20 });
  yield* reunite(live, man, () => {
    const { actor, bag: left } = world.guests;
    const { door } = game.porch;
    const pet = embody(live, stay, actor ?? door, actor);
    const bag = live.prop('guest_bag', left ?? door);
    game.closeStay(man);
    return { pet, bag };
  });
}

/** Il revient jusqu'à la porte, son Pokémon court vers lui, et ils repartent ensemble. */
function* reunite(live: Live, man: Walker, meet: () => { pet: Actor; bag: Prop }): Action {
  const { world, game } = live;
  const { door } = game.porch;
  const spot = bagSpot(live);
  yield* live.walk(man, PACE, [door]);
  // On finit de le porter, ou de le poser.
  while (!live.isTrial && world.guests.actor?.isAloft) yield;
  const { pet, bag } = meet();
  live.look(man, pet);
  yield* live.walk(pet, RUN, [world.terrain.nearestWalkable({ x: man.x + (Math.sign(pet.x - man.x) || 1) * heelOf(live, pet), y: man.y + 9 })]);
  live.look(pet, man);
  live.look(man, pet);
  world.emote(pet, 'heart', 5);
  world.emoteAt(man, 44, 'heart', 2);
  world.playSound('pet');
  pet.hop(130);
  yield* live.jump(man, 2);
  pet.hop(110);
  yield* live.wait(0.5);
  yield* live.walk(man, PACE, [{ x: spot.x - HAND.x, y: spot.y + 1 }], true);
  yield* live.during(0.3, (t) => (bag.z = HAND.z * t));
  world.playSound('pickup', 0.9);
  live.aside(live.follow(pet, man, heelOf(live, pet), RUN, () => true));
  live.aside(grip(live, man, bag, () => true));
  yield* depart(live, man);
}

/** Un gros Pokémon laisse plus de place : on voit toujours les deux. */
const heelOf = ({ world }: Live, pet: Actor): number => HEEL + widthOf(world, pet) * 0.55;

/** Repart par le portail, et disparaît sur le chemin. */
function* depart(live: Live, man: Walker): Action {
  const gate = live.world.partings.gate!;
  yield* live.walk(man, PACE, [{ x: gate.x + INSIDE.x, y: gate.y + INSIDE.y }]);
  yield* live.walk(man, PACE, [{ x: gate.x + 4, y: gate.y + ROAD }], true);
}

/** Tient la valise à la main, du côté où il marche. */
function* grip(live: Live, man: Walker, bag: Prop, isGoing: () => boolean): Action {
  while (isGoing()) {
    const isLeft = man.direction8 > 4;
    // De dos ou de profil, elle passe derrière lui.
    Object.assign(bag, { x: man.x + (isLeft ? -HAND.x : HAND.x), y: man.y + (man.direction8 >= 3 && man.direction8 <= 5 ? -0.5 : 0.5), z: HAND.z + (Math.floor(man.stride / 9) % 2), opacity: live.world.partings.opacityAt(man) });
    yield;
  }
}

function* putDown(live: Live, bag: Prop, spot: Point): Action {
  const from = { x: bag.x, y: bag.y, z: bag.z };
  yield* live.during(0.35, (t) => Object.assign(bag, { x: from.x + (spot.x - from.x) * t, y: from.y + (spot.y - from.y) * t, z: from.z * (1 - t) + 14 * t * (1 - t) }));
  live.world.playSound('drop', 1.1, 0.7);
}
