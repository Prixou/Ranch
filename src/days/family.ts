import { isAvailable, switchState } from '../ai/brain';
import { startChat } from '../ai/chat';
import { isGame, reserve, widthOf } from '../ai/leisure';
import { newCreature } from '../centre/nature';
import { drawName } from '../centre/families';
import { createUid, distance, pick } from '../core/math';
import { WEALTHS, type ConfidedRecord, type Point } from '../core/types';
import type { Game } from '../game';
import type { Action } from '../story/acting';
import type { Actor } from '../world/actor';
import { BESIDE, Duo, lengthOf, pointAt, trot } from '../world/duo';
import { familyRows } from '../world/partings';
import type { World } from '../world/world';
import type { Happening } from './agenda';
import type { Live } from './live';
import { isClear } from './worries/worry';

/** Des nouvelles en personne tous les trois jours au plus, et jamais avant d'avoir eu le temps de s'installer chez soi. */
const EVERY = 3;
const SETTLED = 2;
/** D'où ils arrivent, sous le portail, et jusqu'où ils entrent. */
const ROAD = 118;
const DOORSTEP = 40;
const HALL = 104;
const PACE = 76;
const RUN = 150;
/** Leur Pokémon connaît le chemin : il marche devant, à cette distance, sans compter sa carrure. */
const LEAD = 30;
/** Secondes que dure la visite ; bien moins quand c'est pour revoir la scène. */
const STAY = { real: 105, trial: 26 } as const;
/** Bonheur gagné par un Pokémon du ranch qui a papoté avec lui, au bout d'autant de secondes. */
const JOY = 2;
const CHAT = 2.4;
/** On pose un Pokémon à cette distance d'un autre : ils se saluent, dès que l'autre a fini ce qu'il faisait. */
const BESIDE_IT = 62;
const PATIENCE = 6;
/** Il court d'abord vers ceux du ranch qui sont à cette distance. */
const GREET = 460;
/** Sa famille se tient à cet écart de lui, ou de ce sur quoi il joue, et s'approche quand il est parti plus loin que ça. */
const ASIDE = 34;
const FAR = 120;
const DROPS = [8, 20, -6, 32, 46] as const;
const SHOULDER = 22;
/** Aux retrouvailles, elle l'entoure. */
const AROUND = 15;
const HEAD = 44;

/** Une famille repasse avec le Pokémon qu'on lui a confié : il retrouve les nôtres, joue un moment, puis ils repartent ensemble. */
export const familyReturns: Happening = {
  id: 'family',
  slot: 'midday',
  hours: [9.5, 15.5],
  every: EVERY,
  canHappen: (game) => callerOf(game) !== undefined,
  play: visit,
};

/** Celui que l'on n'a pas vu depuis le plus longtemps, et dont personne de la famille n'attend déjà au tableau. */
function callerOf({ centre, content, world }: Game): ConfidedRecord | undefined {
  const { day } = world.clock;
  const busy = new Set(centre.requests.flatMap(({ look, wealth }) => familyRows(look, wealth)));
  const lastSeen = ({ cameBackOn, confidedOn = 0 }: ConfidedRecord): number => cameBackOn ?? confidedOn;
  return centre.album
    .filter((entry) => day - lastSeen(entry) >= SETTLED && (content.species.get(entry.speciesId)?.speed ?? 0) > 0 && !familyRows(entry.look, entry.wealth).some((row) => busy.has(row)))
    .sort((a, b) => Number(a.cameBackOn !== undefined) - Number(b.cameBackOn !== undefined) || lastSeen(a) - lastSeen(b))[0];
}

/** Pour voir la scène avant d'avoir confié qui que ce soit. */
function someone({ content }: Game): Pick<ConfidedRecord, 'uid' | 'speciesId' | 'nickname' | 'variant' | 'family' | 'look' | 'wealth'> {
  const { id, name } = pick([...content.species.values()].filter(({ isShelved, rarity, speed }) => !isShelved && rarity === 'common' && speed > 0))!;
  return { uid: createUid('t'), speciesId: id, nickname: name, variant: false, family: drawName(), look: Math.floor(Math.random() * 6), wealth: pick(WEALTHS)! };
}

function* visit(live: Live): Action {
  const { world, game, isFirst, isTrial } = live;
  const { gate } = world.partings;
  const entry = isTrial ? game.centre.album.at(-1) : callerOf(game);
  const caller = entry ?? someone(game);
  const species = game.content.species.get(caller.speciesId);
  if (!gate || !species) return;
  let isReady = false;
  void game.sprites.whenReady(species, caller.variant).then(() => (isReady = true));
  while (!isReady) yield;
  if (entry && !isTrial) entry.cameBackOn = world.clock.day;

  const start = { x: gate.x, y: gate.y + ROAD };
  const people = familyRows(caller.look, caller.wealth).map((row, i) => live.person(row, { x: start.x + i * BESIDE, y: start.y }, 4));
  const duo = new Duo(world, people);
  const newcomer = live.friend(caller.speciesId, start, gate, caller.variant);
  const lead = LEAD + widthOf(world, newcomer) / 2;
  newcomer.y -= lead;
  if (isFirst) live.point({ x: gate.x, y: gate.y - 70 });
  const [inside, hall] = [DOORSTEP, HALL].map((far) => world.terrain.nearestWalkable({ x: gate.x, y: gate.y - far })) as [Point, Point];
  const way = [start, { x: gate.x, y: gate.y }, ...pathTo(world, inside, hall)];
  yield* march(live, duo, way, { pet: newcomer, lead });

  // Il reconnaît son ranch : le voilà qui file devant. Sa famille se met côte à côte pour bien voir.
  halt(newcomer);
  world.emote(newcomer, 'surprise');
  const { x, y } = people[0]!;
  yield* live.together(live.wait(0.6), gather(live, duo, [0, SHOULDER].map((more) => world.terrain.nearestWalkable({ x: x + more, y })), () => newcomer));
  world.emote(newcomer, 'heart', 5);
  world.playSound('pet', 1.1);
  newcomer.hop(140);
  yield* live.together(live.jump(people[1]!, 1), live.wait(0.6));
  const { uid, speciesId, nickname, variant, family } = caller;
  const actor = Object.assign(world.addActor({ ...newCreature({ uid, speciesId, nickname, variant, happiness: 100 }), position: { x: newcomer.x, y: newcomer.y } }), { family });
  resemble(actor, newcomer);
  live.dismiss(newcomer);
  live.borrow(actor);
  game.toast(`${nickname} repasse avec la famille ${family} !${isFirst ? ' Posez un de nos Pokémon près de lui : ils papotent, et le nôtre gagne du bonheur.' : ''}`, 'rare');

  let isHere = true;
  const isGoing = (): boolean => isHere;
  live.aside(watch(live, duo, actor, isGoing));
  live.aside(befriend(live, actor, isGoing));
  yield* meetAgain(live, actor);
  live.aside(playAround(live, actor, isGoing));
  for (let left: number = isTrial ? STAY.trial : STAY.real; left > 0 || actor.isAloft; left -= live.dt) yield;
  isHere = false;
  yield;
  yield* leave(live, duo, actor, lead);
}

// ── Aller et venir ───────────────────────────────────────────────────────────

/** Les deux personnes marchent ensemble jusqu'au bout de ce trajet ; `pet` : leur Pokémon marche devant, et s'arrête au bout avant elles. */
function* march(live: Live, duo: Duo, route: readonly Point[], { pet, lead = 0, isGoing = () => true }: { pet?: Actor; lead?: number; isGoing?: () => boolean } = {}): Action {
  const { partings } = live.world;
  const end = lengthOf(route) - lead;
  const side = duo.sideFor(route);
  const [first] = duo.people;
  for (let at = 0; at < end && isGoing(); ) {
    at = Math.min(end, at + PACE * live.dt);
    const isMeeting = partings.people.some((other) => !duo.people.includes(other) && other.isWalking && distance(other, first) < 90);
    duo.advance({ route, at, pace: PACE, side, isMeeting, isOnRoad: !partings.isInside(pointAt(route, at)) }, live.dt);
    if (pet) trot(pet, pointAt(route, at + lead), RUN, live.dt);
    yield;
  }
  for (const person of duo.people) Object.assign(person, { isWalking: false, stride: 0 });
}

/** Chacun rejoint sa place, puis regarde par là. */
function* gather(live: Live, duo: Duo, places: readonly Point[], focus: () => Point): Action {
  // Qui est à gauche va à gauche : personne ne se croise.
  const [left, right] = [...places].sort((a, b) => a.x - b.x) as [Point, Point];
  const [first, second] = duo.people;
  const own = first.x <= second.x ? [left, right] : [right, left];
  for (let time = 0; time < 1.6 && duo.people.some((person, i) => distance(person, own[i]!) > 0.5); time += live.dt) {
    duo.gather(own, PACE, live.dt);
    yield;
  }
  for (const person of duo.people) {
    Object.assign(person, { isWalking: false, stride: 0 });
    live.look(person, focus());
  }
}

const halt = (actor: Actor): void => void Object.assign(actor, { vx: 0, vy: 0 });

/** Le même, sans que rien ne bouge à l'image : il garde sa pose et le côté où il regarde. */
function resemble(actor: Actor, { direction8, direction, facing, pose, poseTime, z, vz }: Actor): void {
  Object.assign(actor, { direction8, direction, facing, pose, poseTime, z, vz });
}

/** Le chemin le plus court, en contournant ce qui gêne. */
const pathTo = (world: World, from: Point, to: Point): Point[] => [{ x: from.x, y: from.y }, ...(world.terrain.findPath(from, to) ?? []), to];

// ── Au ranch ─────────────────────────────────────────────────────────────────

/** Il court vers les plus proches des nôtres, qui l'attendent, et tout ce petit monde papote. */
function* meetAgain(live: Live, actor: Actor): Action {
  const { world } = live;
  const friends = live.around(actor, GREET).filter((other) => other.isResident && isAvailable(other) && other.species.speed > 0);
  for (const friend of friends.slice(0, 3)) {
    friend.face(actor);
    friend.hop(110);
    world.emote(friend, 'music');
  }
  const friend = friends.find((other) => live.borrow(other));
  if (!friend) {
    yield* live.wait(0.5);
    live.free(actor);
    return;
  }
  const side = Math.sign(actor.x - friend.x) || 1;
  const gap = (actor.species.hitboxRadius + friend.species.hitboxRadius) * 1.1 + 4;
  const run = live.send(actor, { x: friend.x + side * gap, y: friend.y + 2 }, 1.7);
  while (!run.next().done && live.has(friend)) {
    friend.face(actor);
    yield;
  }
  live.free(actor);
  live.free(friend);
  if (live.has(friend) && !friend.isAloft && !actor.isAloft && distance(actor, friend) < gap + 40) startChat(world, actor, friend);
}

/** Il veut tout essayer : un jeu, quelques pas, puis un autre. */
function* playAround(live: Live, actor: Actor, isGoing: () => boolean): Action {
  const { world } = live;
  const tried = new Set<string>();
  while (isGoing()) {
    yield* live.wait(3 + Math.random() * 4);
    while (isGoing() && !isAvailable(actor)) yield;
    if (!isGoing()) return;
    const games = world.decor.filter(({ def, x, y }) => isGame(def.use?.action) && !tried.has(def.id) && world.terrain.isLand(x, y)).sort((a, b) => distance(a, actor) - distance(b, actor));
    const [leisure] = games.flatMap((decor) => reserve(world, actor, decor) ?? []);
    if (!leisure) {
      // Rien à sa taille, ou tout est essayé : il suit ses envies.
      tried.clear();
      actor.mind.leisureCooldown = 0;
      continue;
    }
    tried.add(leisure.def.id);
    actor.leisure = leisure;
    switchState(actor, world, 'enjoy');
  }
}

/** Ceux du ranch qui papotent avec lui y gagnent du bonheur ; on peut les y aider en les posant tout près. */
function* befriend(live: Live, actor: Actor, isGoing: () => boolean): Action {
  const { world } = live;
  let friend: Actor | undefined;
  let talked = 0;
  let carried: Actor | undefined;
  /** Il est venu exprès : on attend que l'autre ait fini. */
  let caller: Actor | undefined;
  let waited = 0;
  while (isGoing()) {
    if (actor.mind.state === 'socialize') {
      friend ??= world.findActor(actor.mind.targetId);
      talked += live.dt;
    } else if (friend) {
      if (talked > CHAT && live.has(friend)) {
        world.emote(friend, 'heart', 4);
        if (!live.isTrial) world.nurture(friend, JOY);
      }
      [friend, talked] = [undefined, 0];
    }
    const held = world.actors.find(({ mind }) => mind.state === 'held');
    if (held) carried = held;
    else if (carried && !carried.isAloft) {
      const others = carried === actor ? world.actors.filter(({ isResident }) => isResident) : [actor];
      const [near] = others.filter((other) => distance(other, carried!) < BESIDE_IT).sort((a, b) => distance(a, carried!) - distance(b, carried!));
      caller = near && (carried === actor ? near : carried);
      carried = undefined;
      waited = 0;
    }
    if (caller) {
      waited += live.dt;
      if (actor.leisure) actor.leisure.isOver = true;
      if (waited > PATIENCE || !live.has(caller) || distance(caller, actor) > BESIDE_IT * 1.6) caller = undefined;
      else if (isAvailable(actor) && isAvailable(caller)) {
        startChat(world, actor, caller);
        caller = undefined;
      }
    }
    yield;
  }
}

/** Sa famille le suit des yeux, et se rapproche quand il s'éloigne. */
function* watch(live: Live, duo: Duo, actor: Actor, isGoing: () => boolean): Action {
  const { world } = live;
  for (const person of duo.people) live.aside(live.fidget(person, () => actor, isGoing));
  let rest = 0;
  let cheer = 4;
  while (isGoing()) {
    const [first] = duo.people;
    const focus = focusOf(world, actor);
    if ((rest -= live.dt) < 0 && !actor.isAloft && actor.speed < 12 && distance(first, focus) > FAR + focus.half) {
      const places = placesNear(world, first, focus);
      if (places) {
        const inner = [...places].sort((a, b) => distance(a, first) - distance(b, first))[0]!;
        yield* march(live, duo, pathTo(world, first, inner), { isGoing });
        if (isGoing()) yield* gather(live, duo, places, () => actor);
      }
      rest = 5;
    }
    if ((cheer -= live.dt) < 0) {
      cheer = 5 + Math.random() * 5;
      const person = pick(duo.people)!;
      if (!person.isWalking && distance(person, actor) < 260) {
        world.emoteAt(person, HEAD, 'heart', 1);
        if (Math.random() < 0.4) live.aside(live.jump(person, 1));
      }
    }
    yield;
  }
}

/** Ce que l'on regarde : lui, ou l'objet sur lequel il joue, et la moitié de sa largeur. */
function focusOf(world: World, actor: Actor): Point & { half: number } {
  const decor = actor.leisure && actor.mind.isSettled ? actor.leisure : null;
  if (!decor) return { x: actor.x, y: actor.y, half: widthOf(world, actor) / 2 };
  const { x, y, width, height } = world.boundsOf(decor.def, decor.decor);
  return { x: x + width / 2, y: y + height, half: width / 2 };
}

/** Deux places côte à côte, à gauche ou à droite de ce que l'on regarde, d'où l'on voit bien et où rien ne nous cache. */
function placesNear(world: World, from: Point, { x, y, half }: Point & { half: number }): readonly Point[] | undefined {
  return [1, -1]
    .flatMap((side) => DROPS.map((drop) => [0, SHOULDER].map((more, i) => ({ x: x + side * (half + ASIDE + more), y: y + drop + i * 2 }))))
    .filter((places) => places.every((place) => isClear(world, place)))
    .sort((a, b) => distance(a[0]!, from) - distance(b[0]!, from))[0];
}

// ── Au revoir ────────────────────────────────────────────────────────────────

/** On l'appelle : il accourt, et ils s'en vont ensemble, lui devant. Au portail, il se retourne une dernière fois. */
function* leave(live: Live, duo: Duo, actor: Actor, lead: number): Action {
  const { world } = live;
  const { terrain, partings } = world;
  const gate = partings.gate!;
  const [first, second] = duo.people;
  for (const person of duo.people) live.look(person, actor);
  world.emoteAt(first, HEAD, 'music', 2);
  world.playSound('pet', 0.9);
  yield* live.jump(first, 2);
  // Il finit son tour de toboggan ou sa conversation ; s'il traîne trop, il descend d'un bond.
  for (let waited = 0; !live.borrow(actor, waited > 9 && !actor.isAloft); waited += live.dt) {
    if (actor.leisure) actor.leisure.isOver = true;
    yield;
  }
  while (!actor.isGrounded) yield;
  const pet = live.friend(actor.species.id, actor, undefined, actor.record.variant);
  resemble(pet, actor);
  live.farewell(actor);
  live.look(pet, first);
  world.emote(pet, 'surprise');
  pet.hop(110);
  yield* live.wait(0.45);

  const half = widthOf(world, pet) / 2;
  const middle = { x: (first.x + second.x) / 2, y: Math.max(first.y, second.y) };
  const spot = terrain.nearestWalkable({ x: middle.x, y: middle.y + 12 });
  yield* live.walk(pet, RUN, [spot]);
  live.look(pet, { x: pet.x, y: pet.y - 30 });
  world.emote(pet, 'heart', 5);
  world.playSound('pet');
  pet.hop(130);
  yield* gather(live, duo, [-1, 1].map((side) => terrain.nearestWalkable({ x: pet.x + side * (half + AROUND), y: pet.y - 3 })), () => pet);
  world.emoteAt(second, HEAD, 'heart', 2);
  yield* live.together(live.jump(first, 1), live.jump(second, 2));
  yield* live.wait(0.5);

  // Il passe devant eux, puis tout le monde suit.
  const inside = terrain.nearestWalkable({ x: gate.x, y: gate.y - DOORSTEP });
  const door = pathTo(world, pet, inside);
  halt(pet);
  yield* live.during(0.3, () => trot(pet, pointAt(door, lead), RUN, live.dt));
  yield* march(live, duo, door, { pet, lead });
  halt(pet);
  live.look(pet, { x: pet.x, y: pet.y - 40 });
  yield* live.wait(0.35);
  world.emote(pet, 'heart', 3);
  pet.hop(120);
  live.greet(pet, 3);
  for (const person of duo.people) live.look(person, pet);
  yield* live.wait(1.1);
  yield* march(live, duo, [{ x: first.x, y: first.y }, inside, { x: gate.x, y: gate.y + ROAD + lead }], { pet, lead });
}
