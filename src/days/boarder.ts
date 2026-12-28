import { newCreature } from '../centre/nature';
import { widthOf } from '../ai/leisure';
import { createUid, distance, pick, weighted } from '../core/math';
import type { Point, StayRecord } from '../core/types';
import type { Game } from '../game';
import type { Action } from '../story/acting';
import type { Actor } from '../world/actor';
import { familyRows, type Prop, type Walker } from '../world/partings';
import type { Happening } from './agenda';
import type { Live } from './live';

/** L'auberge prend des clients une fois la chambre d'amis prête, un jour sur deux. */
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
/** Pour revoir la scène, il ne va pas plus loin que ça : on ne l'attend pas une journée. */
const STROLL = 250;
/** Prix de la journée et de chaque envie comblée : au départ, puis ce qu'ajoute chaque niveau de réputation. */
const FEE = { base: 30, step: 10 } as const;
const TIP = { base: 15, step: 5 } as const;
/** Trains de vie, dans l'ordre de la planche des marcheurs : leur part des clients, et combien ils paient. */
const MEANS = [{ share: 5, purse: 0.8 }, { share: 5, purse: 1 }, { share: 2, purse: 1.6 }, { share: 1, purse: 2.5 }] as const;
const ROWS_EACH = 12;

/** Un voyageur laisse son Pokémon à l'auberge pour la journée. */
export const guestArrives: Happening = {
  id: 'guest',
  slot: 'midday',
  hours: [9.5, 15.5],
  every: EVERY,
  canHappen: (game) => game.agenda.repairs >= OPENS && !game.world.guests.stay && game.world.guests.expect(() => drawStay(game)),
  play: arrive,
  settle: (game) => void game.openStay(),
};

/** Il revient le chercher le soir, content de sa journée. */
export const guestLeaves: Happening = {
  id: 'guestLeaves',
  slot: 'evening',
  hours: [18, 24],
  isRoutine: true,
  opensAt: ({ world }) => world.guests.stay?.until ?? 24,
  canHappen: ({ world }) => world.guests.stay !== null,
  play: fetch,
  settle: (game) => void game.closeStay(),
};

/** Qui vient, et avec qui : quelqu'un qui n'attend pas déjà au tableau, et une espèce que l'on n'a pas au ranch. */
function drawStay(game: Game): StayRecord | null {
  const { centre, content, roster } = game;
  const busy = new Set(centre.requests.flatMap(({ look, wealth }) => familyRows(look, wealth)));
  const own = new Set(roster.all.map(({ speciesId }) => speciesId));
  const rank = weighted([...MEANS.keys()], (one) => MEANS[one]!.share) ?? 0;
  const owner = pick(Array.from({ length: ROWS_EACH }, (_, i) => rank * ROWS_EACH + i).filter((row) => !busy.has(row)));
  const species = pick([...content.species.values()].filter(({ id, isShelved, rarity, speed }) => !isShelved && rarity !== 'legendary' && speed > 0 && !own.has(id)));
  if (owner === undefined || !species) return null;
  const { purse } = MEANS[rank]!;
  const price = ({ base, step }: { base: number; step: number }): number => Math.round(((base + step * centre.level) * purse) / 5) * 5;
  return { creature: newCreature({ uid: createUid('g'), speciesId: species.id, nickname: species.name, happiness: 50, energy: 0.9 }), owner, day: 0, until: 0, fee: price(FEE), tip: price(TIP), fancy: null, granted: [] };
}

function* arrive(live: Live): Action {
  const { world, game, isFirst } = live;
  const { guests, partings } = world;
  while (!guests.expect(() => drawStay(game))) yield;
  const stay = guests.next!;
  const { gate } = partings;
  if (!gate) return void game.openStay();
  const { door, bag: spot } = game.porch;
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
  if (live.isTrial) {
    // Le temps de quelques pas : il s'arrête, se retourne, et revient déjà.
    yield* depart(live, man, STROLL);
    Object.assign(man, { isWalking: false, stride: 0 });
    yield* live.wait(0.5);
    live.look(man, pet);
    pet.hop(90);
    yield* live.wait(0.9);
    world.emoteAt(man, 44, 'heart', 1);
    yield* live.wait(0.5);
    return yield* reunite(live, man, () => ({ pet, bag }));
  }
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
  if (isFirst) game.toast(`Un voyageur nous confie ${guest.record.nickname} pour la journée. Il reviendra ce soir.`, 'rare');
  yield* depart(live, man);
}

function* fetch(live: Live): Action {
  const { world, game } = live;
  const { stay } = world.guests;
  if (!stay || !world.partings.gate) return void game.closeStay();
  const { gate } = world.partings;
  const man = live.person(stay.owner, { x: gate.x + 4, y: gate.y + ROAD }, 4);
  yield* live.walk(man, PACE, [{ x: gate.x + INSIDE.x, y: gate.y + INSIDE.y }], true);
  const { actor: waiting } = world.guests;
  if (waiting) world.emote(waiting, 'surprise');
  yield* reunite(live, man, () => {
    const { actor, bag: left } = world.guests;
    const { door } = game.porch;
    const pet = live.friend(stay.creature.speciesId, actor ?? door, man, stay.creature.variant);
    Object.assign(pet, { z: actor?.z ?? 0 });
    const bag = live.prop('guest_bag', left ?? door);
    game.closeStay(man);
    return { pet, bag };
  });
}

/** Il revient jusqu'à la porte, son Pokémon court vers lui, et ils repartent ensemble. */
function* reunite(live: Live, man: Walker, meet: () => { pet: Actor; bag: Prop }): Action {
  const { world, game } = live;
  const { door, bag: spot } = game.porch;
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

/** Repart par le portail, et disparaît sur le chemin ; ou s'arrête après `reach` pixels. */
function* depart(live: Live, man: Walker, reach = Infinity): Action {
  const gate = live.world.partings.gate!;
  const from = { x: man.x, y: man.y };
  function* way(): Action {
    yield* live.walk(man, PACE, [{ x: gate.x + INSIDE.x, y: gate.y + INSIDE.y }]);
    yield* live.walk(man, PACE, [{ x: gate.x + 4, y: gate.y + ROAD }], true);
  }
  for (const steps = way(); distance(man, from) < reach && !steps.next().done; ) yield;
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
