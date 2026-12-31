import { wealthsAt } from '../centre/families';
import { newCreature } from '../centre/nature';
import { widthOf } from '../ai/leisure';
import { chance, clamp, createUid, pick, weighted } from '../core/math';
import { WEALTHS, type Point, type StayRecord, type Wealth } from '../core/types';
import type { Game } from '../game';
import type { Action } from '../story/acting';
import type { Actor } from '../world/actor';
import { NIGHT, type Guest } from '../world/guests';
import { familyRows, type Prop, type Walker } from '../world/partings';
import { LAMP } from '../secrets/road';
import type { Happening } from './agenda';
import type { Live } from './live';
import { innOf } from './worries/roof';

/** L'auberge prend des clients tous les deux jours au plus tôt. */
const EVERY = 2;
/** Où il passe à l'intérieur. */
const INSIDE = { x: -4, y: -64 } as const;
const PACE = 88;
/** À quelle distance son Pokémon le suit, sans compter sa carrure, et à quelle vitesse il court vers lui. */
const HEEL = 17;
const RUN = 150;
/** Son bagage, à bout de bras. */
const HAND = { x: 10, z: 3 } as const;
/** Ceux qui voyagent ensemble se suivent : secondes entre deux arrivées, entre deux au revoir, et entre deux départs. */
const FILE = { come: 2.3, part: 0.45, leave: 0.75 } as const;
/** Le dernier arrivé n'a plus la place de poser son Pokémon à côté de lui : il le pose devant. */
const AHEAD = { x: 9, y: 29 } as const;
/** Au pied des marches, chacun attend son tour ici ; le matin, chacun fait quelques pas jusque-là. */
const QUEUE = [{ x: 0, y: 22 }, { x: -30, y: 27 }, { x: 28, y: 30 }] as const;
const STRETCH = [{ x: -14, y: 28 }, { x: 24, y: 33 }, { x: -48, y: 35 }] as const;
/** Les marches de l'auberge : on y monte juste devant le bâtiment, jusqu'au seuil, puis l'on s'enfonce dans l'entrée. */
const STEPS = { ahead: 1, sill: 40, hall: 48, pace: 46 } as const;
/** Secondes entre deux positions de la porte. */
const HINGE = 0.13;
/** Le voyageur revient à partir de cette heure-là, le lendemain. */
const RETURN = 9;
/** Pour revoir la scène, les heures d'une journée et d'une nuit filent en quelques secondes. */
const SHOWN = { arrival: 11, dusk: 20.7, night: 21.3, dawn: 30.7, morning: 33 } as const;
/** Prix du séjour et de chaque envie comblée : au départ, puis ce qu'ajoute chaque niveau de réputation. */
const FEE = { base: 15, step: 4 } as const;
const TIP = { base: 6, step: 1.2 } as const;
/** Part des clients de chaque milieu, et combien ils paient ; les plus fortunés viennent au même niveau que pour adopter. */
const MEANS: Record<Wealth, { share: number; purse: number }> = { modest: { share: 5, purse: 0.8 }, average: { share: 5, purse: 1 }, wealthy: { share: 2, purse: 1.6 }, patron: { share: 1, purse: 2.5 } };
const ROWS_EACH = 12;

/** Des voyageurs laissent leur Pokémon à l'auberge jusqu'au lendemain : un seul d'abord, puis deux ou trois ensemble. */
export const guestArrives: Happening = {
  id: 'guest',
  slot: 'midday',
  hours: [9.5, 15.5],
  every: EVERY,
  // La lampe-tempête brillait hier soir : quelqu'un l'a vue.
  isCalled: ({ carnet }) => carnet.sinceLast(LAMP) === 1,
  canHappen: (game) => game.rooms > 0 && game.world.guests.all.length === 0 && game.world.guests.expect(() => drawStays(game, game.rooms)),
  play: arrive,
  settle: (game) => void game.openStays(),
};

/** Le soir, leurs Pokémon rentrent dormir. */
export const guestSleeps: Happening = {
  id: 'guestSleeps',
  slot: 'evening',
  hours: [NIGHT.from, 24],
  isRoutine: true,
  opensAt: () => NIGHT.from,
  canHappen: ({ world: { guests } }) => guests.all.some(({ actor }) => actor !== undefined),
  play: goToBed,
  settle: ({ world }) => world.guests.all.forEach((guest) => guest.tuckIn()),
};

/** Au lever du jour, ils ressortent. */
export const guestWakes: Happening = {
  id: 'guestWakes',
  slot: 'morning',
  hours: [NIGHT.to, NIGHT.from],
  isRoutine: true,
  isAside: true,
  canHappen: ({ world }) => world.guests.all.some(({ isInside }) => isInside),
  play: getUp,
  settle: (game) => game.world.guests.all.forEach((guest) => guest.wakeUp(game.porch.door)),
};

/** Le lendemain, les voyageurs reviennent les chercher. */
export const guestLeaves: Happening = {
  id: 'guestLeaves',
  slot: 'morning',
  hours: [RETURN, 24],
  isAside: true,
  canHappen: ({ world: { guests, clock } }) => guests.all.length > 0 && guests.all.every(({ isInside, stay }) => !isInside && stay.day < clock.day),
  play: fetch,
  settle: (game) => game.closeStays(),
};

/** Un voyageur, son Pokémon et son bagage ; `spot` : où il le pose. */
interface Party {
  man: Walker;
  pet: Actor;
  bag: Prop;
  spot: Point;
}

/** Qui vient, et avec qui : des gens qui n'attendent pas déjà au tableau, et des espèces que l'on n'a pas au ranch. Une fois sur trois, il reste une chambre vide. */
function drawStays(game: Game, rooms: number): StayRecord[] {
  const { centre, content, roster } = game;
  const taken = new Set(centre.requests.flatMap(familyRows));
  const known = new Set(roster.all.map(({ speciesId }) => speciesId));
  return Array.from({ length: rooms > 1 && chance(1 / 3) ? rooms - 1 : rooms }).flatMap(() => {
    const wealth = weighted(wealthsAt(centre.level), (one) => MEANS[one].share) ?? 'modest';
    const rank = WEALTHS.indexOf(wealth);
    const owner = pick(Array.from({ length: ROWS_EACH }, (_, i) => rank * ROWS_EACH + i).filter((row) => !taken.has(row)));
    const species = pick([...content.species.values()].filter(({ id, isShelved, rarity, speed }) => !isShelved && rarity !== 'legendary' && speed > 0 && !known.has(id)));
    if (owner === undefined || !species) return [];
    taken.add(owner);
    known.add(species.id);
    const { purse } = MEANS[wealth];
    const price = ({ base, step }: { base: number; step: number }, round: number): number => Math.round(((base + step * centre.level) * purse) / round) * round;
    return [{ creature: newCreature({ uid: createUid('g'), speciesId: species.id, nickname: species.name, happiness: 50, energy: 0.9 }), owner, day: 0, fee: price(FEE, 5), tip: price(TIP, 1), fancy: null, granted: [], alone: 0 }];
  });
}

function* arrive(live: Live): Action {
  const { world, game, isFirst } = live;
  const { guests, partings } = world;
  while (!guests.expect(() => drawStays(game, Math.max(1, game.rooms)))) yield;
  const stays = guests.next;
  if (!partings.gate) return void game.openStays();
  if (live.isTrial) {
    game.renderer.dissolve(0.8);
    live.aside(live.hasten(SHOWN.arrival - 0.2, SHOWN.arrival, 0.1));
  }
  const spots = bagSpots(live, stays.length);
  const parties: Party[] = [];
  yield* live.together(
    ...stays.map(function* (stay, i): Action {
      yield* live.wait(i * FILE.come);
      parties[i] = yield* come(live, stay, spots[i]!, i);
    }),
  );
  yield* live.wait(0.25);
  yield* live.together(...parties.map((party, i) => farewell(live, party, i)));
  if (live.isTrial) return yield* untilTomorrow(live, parties);
  const settled = game.openStays(parties.map(({ pet }) => pet));
  parties.forEach(({ man, pet, bag }, i) => {
    const guest = settled[i]?.actor;
    if (guest) seeOff(live, guest, pet, man);
    live.dismiss(pet);
    live.drop(bag);
  });
  if (isFirst) game.toast(`Un voyageur nous confie ${stays[0]!.creature.nickname} jusqu’à demain : une nuit à l’auberge !`, 'rare');
  yield* departAll(live, parties);
}

/** Il arrive par la route, son Pokémon sur les talons, et pose son bagage devant l'auberge. */
function* come(live: Live, stay: StayRecord, spot: Point, rank: number): Action<Party> {
  const { world, game } = live;
  const { gate, road } = world.partings;
  const { door } = game.porch;
  const isShown = live.isFirst && rank === 0;
  const man = live.person(stay.owner, { x: gate!.x + 4, y: road.y }, 4);
  const pet = live.friend(stay.creature.speciesId, { x: man.x + 27, y: man.y + 14 }, gate!, stay.creature.variant);
  const bag = live.prop('guest_bag', man);
  let isTravelling = true;
  live.aside(live.follow(pet, man, heelOf(live, pet), RUN, () => isTravelling));
  live.aside(grip(live, man, bag, () => isTravelling));
  if (isShown) live.point({ x: gate!.x - 24, y: gate!.y - 60 });
  yield* live.walk(man, PACE, [{ x: gate!.x + INSIDE.x, y: gate!.y + INSIDE.y }], true);
  if (isShown) live.point({ x: door.x, y: door.y - 20 });
  live.greet(man);
  const beside = { x: spot.x - HAND.x - 2, y: spot.y + 1 };
  yield* live.walk(man, PACE, [{ x: beside.x, y: door.y }]);
  isTravelling = false;
  const seat = rank < 2 ? { x: beside.x - heelOf(live, pet), y: beside.y + 9 } : { x: beside.x + AHEAD.x, y: beside.y + AHEAD.y };
  yield* live.together(live.walk(man, PACE, [beside], true), live.walk(pet, PACE, [world.terrain.nearestWalkable(seat)]));
  yield* putDown(live, bag, spot);
  live.look(man, pet);
  live.look(pet, man);
  return { man, pet, bag, spot };
}

/** Un au revoir : il se penche vers lui, et l'autre lui répond d'un bond. */
function* farewell(live: Live, { man, pet }: Party, rank: number): Action {
  yield* live.wait(rank * FILE.part);
  live.look(man, pet);
  live.look(pet, man);
  yield* live.wait(0.4);
  live.world.emote(pet, 'heart', 3);
  live.world.playSound('pet', 1.1 + rank * 0.1);
  pet.hop(110);
  yield* live.jump(man, 1);
  yield* live.wait(0.6);
}

/** Le voilà au ranch, là où l'avait laissé la scène ; il regarde son voyageur partir, un instant. */
function seeOff(live: Live, guest: Actor, pet: Actor, man: Walker): void {
  Object.assign(guest, { direction8: pet.direction8, direction: pet.direction, facing: pet.facing });
  guest.mind.duration = 4.5;
  live.aside(
    (function* () {
      for (let left = 4; left > 0 && guest.mind.state === 'idle'; left -= live.dt) {
        guest.face(man);
        yield;
      }
    })(),
  );
}

/** Ils repartent à la file, le plus près du portail d'abord. */
function* departAll(live: Live, parties: readonly Party[]): Action {
  const file = [...parties].sort((a, b) => b.spot.x - a.spot.x);
  yield* live.together(
    ...file.map(function* ({ man }, i): Action {
      yield* live.wait(i * FILE.leave);
      yield* depart(live, man);
    }),
  );
}

/** Pour voir : la journée passe, puis la nuit, et les voyageurs reviennent au matin. */
function* untilTomorrow(live: Live, parties: readonly Party[]): Action {
  const { world, game } = live;
  const inn = innOf(world);
  const gate = world.partings.gate!;
  const { door } = game.porch;
  let isGone = false;
  live.aside(
    (function* () {
      yield* departAll(live, parties);
      isGone = true;
    })(),
  );
  for (let left = 1.6; left > 0; left -= live.dt) {
    for (const { man, pet } of parties) live.look(pet, man);
    yield;
  }
  // Ils s'occupent, le temps que le soleil descende.
  yield* live.together(live.hasten(SHOWN.arrival, SHOWN.dusk, 5), ...parties.map(({ pet }, i) => wanderAbout(live, pet, door, i)));
  while (!isGone) yield;
  if (inn) {
    const hall = new Hall(live, inn);
    yield* live.together(...parties.map(({ pet }, i) => retire(live, pet, hall, i)));
    yield* live.together(live.hasten(SHOWN.night, SHOWN.dawn, 5.5), snore(live, inn, 4));
    live.aside(live.hasten(SHOWN.dawn, SHOWN.morning, 3));
    yield* live.together(...parties.map(({ pet }, i) => emerge(live, pet, hall, i)));
  } else yield* live.hasten(SHOWN.dusk, SHOWN.morning, 6);
  yield* returnAll(
    live,
    parties.map(({ man, pet, bag, spot }) => {
      live.look(man, { x: gate.x, y: gate.y });
      return { spot, enter: () => man, meet: () => ({ man, pet, bag, spot }) };
    }),
  );
}

/** Quelques pas devant l'auberge, un bond ici ou là. */
function* wanderAbout(live: Live, pet: Actor, { x, y }: Point, rank: number): Action {
  const around = [{ x: x - 46, y: y + 26 }, { x: x + 44, y: y + 38 }, { x: x - 6, y: y + 58 }];
  const spots = around.map((_, i) => around[(i + rank) % around.length]!);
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
  const inn = innOf(world);
  const up = world.guests.all.filter(({ actor }) => actor !== undefined);
  if (!inn) return up.forEach((guest) => guest.tuckIn());
  if (live.isFirst) {
    live.point({ x: inn.x, y: inn.y - 20 });
    game.toast(`${up[0]!.stay.creature.nickname} dort à l’auberge cette nuit. On viendra le chercher demain matin.`);
  }
  const hall = new Hall(live, inn);
  yield* live.together(
    ...up.map(function* (guest, i): Action {
      while (guest.actor?.isAloft) yield;
      const { actor } = guest;
      if (!actor) return;
      const pet = embody(live, guest.stay, actor, actor);
      guest.tuckIn();
      yield* retire(live, pet, hall, i);
      live.dismiss(pet);
    }),
  );
  yield* snore(live, inn, 2);
}

function* getUp(live: Live): Action {
  const { guests } = live.world;
  const inn = innOf(live.world);
  const hall = inn && new Hall(live, inn);
  yield* live.together(
    ...guests.all.filter(({ isInside }) => isInside).map(function* (guest, i): Action {
      if (!hall || !(yield* live.summon(guest.stay.creature))) return void guest.wakeUp(live.game.porch.door);
      const pet = embody(live, guest.stay, hall.inn);
      yield* emerge(live, pet, hall, i);
      const actor = guest.wakeUp(pet);
      if (actor) Object.assign(actor, { direction8: pet.direction8, direction: pet.direction, facing: pet.facing });
      live.dismiss(pet);
    }),
  );
}

/** L'entrée de l'auberge : un seul passe à la fois, et la porte reste ouverte tant que quelqu'un attend. */
class Hall {
  private isBusy = false;
  private isOpen = false;
  private waiting = 0;

  constructor(
    private readonly live: Live,
    readonly inn: Point,
  ) {}

  /** `pass` : ce qu'il fait une fois la porte ouverte ; elle se referme derrière le dernier. */
  *enter(pass: () => Action): Action {
    this.waiting++;
    while (this.isBusy) yield;
    this.isBusy = true;
    if (!this.isOpen) yield* swing(this.live, this.inn, true);
    this.isOpen = true;
    yield* pass();
    this.isOpen = --this.waiting > 0;
    if (!this.isOpen) yield* swing(this.live, this.inn, false);
    this.isBusy = false;
  }
}

/** Il bâille, attend son tour au pied des marches, les monte, et la porte se referme derrière lui. */
function* retire(live: Live, pet: Actor, hall: Hall, rank: number): Action {
  const { inn } = hall;
  const spot = QUEUE[rank]!;
  yield* live.wait(rank * 0.5);
  live.world.emote(pet, 'zzz');
  yield* live.wait(0.9);
  yield* live.walk(pet, PACE * 0.7, [{ x: inn.x + spot.x, y: inn.y + spot.y }]);
  live.look(pet, { x: inn.x, y: inn.y - 40 });
  yield* hall.enter(function* () {
    yield* live.walk(pet, PACE * 0.7, [{ x: inn.x, y: inn.y + STEPS.ahead }], true);
    yield* climb(live, pet, 0, STEPS.hall);
    yield* live.wait(0.15);
  });
}

/** La porte s'ouvre, il descend les marches et s'étire. */
function* emerge(live: Live, pet: Actor, hall: Hall, rank: number): Action {
  const { inn } = hall;
  const spot = STRETCH[rank]!;
  Object.assign(pet, { x: inn.x, y: inn.y + STEPS.ahead, z: STEPS.hall, perch: STEPS.hall, opacity: 0 });
  yield* hall.enter(function* () {
    yield* climb(live, pet, STEPS.hall, 0);
    live.aside(live.walk(pet, PACE * 0.7, [{ x: inn.x + spot.x, y: inn.y + spot.y }], true));
    yield* live.wait(0.35);
  });
  while (Math.hypot(pet.x - inn.x - spot.x, pet.y - inn.y - spot.y) > 2) yield;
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

/** Pour voir, ils ne posent pas leur bagage sur celui d'un vrai client. */
function bagSpots({ game, isTrial }: Live, count: number): Point[] {
  const spots = game.bagSpots(count);
  return isTrial && game.world.guests.all.length > 0 ? spots.map(({ x, y }) => ({ x: x + 24, y: y + 4 })) : spots;
}

function* fetch(live: Live): Action {
  const { world, game } = live;
  const { all } = world.guests;
  const { gate, road } = world.partings;
  if (!gate) return game.closeStays();
  if (live.isFirst) {
    live.point({ x: gate.x - 24, y: gate.y - 60 });
    game.toast(`Le voyageur revient chercher ${all[0]!.stay.creature.nickname}.`);
  }
  const spots = game.bagSpots(all.length);
  yield* returnAll(
    live,
    all.map((guest, i) => {
      const { stay, bag: left } = guest;
      const spot = left ?? spots[i]!;
      let man: Walker | null = null;
      return {
        spot,
        guest,
        enter: () => (man = live.person(stay.owner, { x: gate.x + 4, y: road.y }, 4)),
        meet: () => {
          const { actor } = guest;
          const pet = embody(live, stay, actor ?? game.porch.door, actor);
          const bag = live.prop('guest_bag', spot);
          game.closeStay(guest, man!);
          return { man: man!, pet, bag, spot };
        },
      };
    }),
  );
}

/** Quelqu'un qui revient chercher le sien : `enter` le fait venir au bout de la route, `meet` lui rend son Pokémon et son bagage. */
interface Reunion {
  spot: Point;
  guest?: Guest;
  enter: () => Walker;
  meet: () => Party;
}

/** Ils reviennent l'un derrière l'autre, chacun retrouve le sien, et tous repartent ensemble. */
function* returnAll(live: Live, reunions: readonly Reunion[]): Action {
  const { world, game, isFirst } = live;
  const gate = world.partings.gate!;
  const { door } = game.porch;
  const parties: Party[] = [];
  yield* live.together(
    ...reunions.map(function* (reunion, i): Action {
      yield* live.wait(i * FILE.come);
      const man = reunion.enter();
      yield* live.walk(man, PACE, [{ x: gate.x + INSIDE.x, y: gate.y + INSIDE.y }], true);
      const waiting = reunion.guest?.actor;
      if (waiting) world.emote(waiting, 'surprise');
      if (isFirst && i === 0) live.point({ x: door.x, y: door.y - 20 });
      parties[i] = yield* reunite(live, man, reunion, reunions.length > 1);
    }),
  );
  for (const { pet, man, bag } of parties) {
    live.aside(live.follow(pet, man, heelOf(live, pet), RUN, () => true));
    live.aside(grip(live, man, bag, () => true));
  }
  yield* departAll(live, parties);
}

/** Il va jusqu'à la porte, ou à côté de son bagage quand ils sont plusieurs ; son Pokémon court vers lui, et il reprend sa valise. */
function* reunite(live: Live, man: Walker, { spot, guest, meet }: Reunion, isGroup: boolean): Action<Party> {
  const { world, game } = live;
  const { door } = game.porch;
  yield* live.walk(man, PACE, [isGroup ? { x: spot.x - HAND.x, y: door.y + 2 } : door]);
  // On finit de le porter, ou de le poser.
  while (guest?.actor?.isAloft) yield;
  const party = meet();
  const { pet, bag } = party;
  live.look(man, pet);
  const side = isGroup ? -1 : Math.sign(pet.x - man.x) || 1;
  yield* live.walk(pet, RUN, [world.terrain.nearestWalkable(isGroup && spot.x > door.x + 40 ? { x: man.x + AHEAD.x, y: man.y + AHEAD.y - 6 } : { x: man.x + side * heelOf(live, pet), y: man.y + 9 })]);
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
  return party;
}

/** Un gros Pokémon laisse plus de place : on voit toujours les deux. */
const heelOf = ({ world }: Live, pet: Actor): number => HEEL + widthOf(world, pet) * 0.55;

/** Repart par le portail, et disparaît sur le chemin. */
function* depart(live: Live, man: Walker): Action {
  const gate = live.world.partings.gate!;
  yield* live.walk(man, PACE, [{ x: gate.x + INSIDE.x, y: gate.y + INSIDE.y }]);
  yield* live.walk(man, PACE, [{ x: gate.x + 4, y: live.world.partings.road.y }], true);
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
