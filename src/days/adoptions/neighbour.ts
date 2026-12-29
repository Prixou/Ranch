import { widthOf } from '../../ai/leisure';
import { targetFor } from '../../centre/families';
import { createUid, distance } from '../../core/math';
import type { Point, SpeciesDef, Wish } from '../../core/types';
import type { Game } from '../../game';
import { ROWS } from '../../story/cast';
import type { Action } from '../../story/acting';
import type { Actor } from '../../world/actor';
import type { Walker } from '../../world/partings';
import type { Happening } from '../agenda';
import type { Live } from '../live';
import { goHome, HEAD, leaveHome } from '../stroll';
import { awake } from '../worries/worry';

/** Il lui faut du temps, et sa balle, avant d'oser pousser le portail. */
const FROM_LEVEL = 7;
/** Son allure en venant, puis en repartant. */
const PACE = { shy: 50, brisk: 92, glad: 108 } as const;
/** Où il s'arrête devant le portail, puis dans l'entrée. */
const DOORSTEP = 27;
const HALL = 56;
/** Celui qui l'accueille n'est pas plus grand que lui ; il trotte, et arrive avant autant de secondes. */
const LARGEST = { width: 46, height: 42 } as const;
const EAGER = 1.5;
const ARRIVAL = { best: 6, most: 14 } as const;
/** Il se tient à cette distance de lui, sans compter sa carrure. */
const NEAR = 15;
/** Ce qui le fait craquer. */
const CHARMS: readonly string[] = ['mignon', 'petit', 'rose', 'bleu'];
const DREAM = 3.4;

/** Bien après la balle perdue, l'enfant d'à côté ose enfin entrer : il voudrait un Pokémon à lui, et sa demande s'affiche au tableau. */
export const neighbourAsks: Happening = {
  id: 'neighbourAsks',
  slot: 'midday',
  hours: [9.5, 16],
  pastime: 'accueille l’enfant d’à côté',
  hasSomeone: (game) => hostOf(game) !== undefined,
  canHappen: (game) => game.centre.level >= FROM_LEVEL && game.agenda.hasBall && !hasAsked(game) && hostOf(game) !== undefined,
  play: ask,
  settle: (game) => post(game, { kind: 'trait', value: CHARMS[0]! }),
};

/** Sa demande est au tableau, ou il a déjà son Pokémon. */
const hasAsked = ({ centre: { requests, album } }: Game): boolean => [...requests, ...album].some(({ who }) => who === 'neighbour');

/** Qui va à sa rencontre : quelqu'un de mignon, pas trop grand, et qui n'a pas trop de chemin à faire. */
function hostOf(game: Game): Actor | undefined {
  const { world } = game;
  const { gate } = world.partings;
  if (!gate) return undefined;
  const delay = (actor: Actor): number => distance(actor, gate) / (actor.species.speed * EAGER);
  const rank = (actor: Actor): number => Number(!actor.species.traits.includes(CHARMS[0]!)) + 2 * Number(delay(actor) > ARRIVAL.best);
  return awake(game)
    .filter((actor) => widthOf(world, actor) <= LARGEST.width && world.headHeight(actor) <= LARGEST.height && !world.marine.has(actor.species.id) && delay(actor) < ARRIVAL.most)
    .sort((a, b) => rank(a) - rank(b) || delay(a) - delay(b))[0];
}

/** Quelqu'un comme lui. */
function wishLike({ traits, types }: SpeciesDef): Wish {
  const trait = CHARMS.find((one) => traits.includes(one)) ?? traits[0];
  return trait ? { kind: 'trait', value: trait } : { kind: 'type', value: types[0]! };
}

/** Sa demande rejoint le tableau, une seule fois, et y reste aussi longtemps qu'il le faut. */
function post(game: Game, wish: Wish): void {
  if (hasAsked(game)) return;
  const { centre } = game;
  centre.invite({
    id: createUid('f'),
    family: 'd’à côté',
    who: 'neighbour',
    look: 0,
    wealth: 'modest',
    wish,
    temperament: 'lively',
    target: targetFor('modest', centre.level),
    message: 'J’ai demandé à la maison, et c’est oui ! Je voudrais quelqu’un avec qui jouer à la balle.',
  });
  game.save();
}

function* ask(live: Live): Action {
  const { world, game, isTrial } = live;
  const { gate } = world.partings;
  const host = hostOf(game);
  if (!gate || !host) return;
  // Il sort de chez lui d'un bon pas, passe le pont…
  const { child, way } = leaveHome(live, ROWS.neighbour, PACE.brisk);
  live.point({ x: gate.x, y: gate.y - 62 });
  const hall = world.terrain.nearestWalkable({ x: gate.x - 8, y: gate.y - HALL });
  const place = world.terrain.nearestWalkable({ x: hall.x + NEAR + widthOf(world, host) / 2, y: hall.y + 3 });

  // … et devant le portail, il hésite : et s'il rentrait chez lui ? Mais quelqu'un l'a vu, et vient à sa rencontre.
  let isMeeting = true;
  live.aside(welcome(live, host, place, child, () => isMeeting));
  yield* way;
  yield* live.walk(child, PACE.shy, [{ x: gate.x - 2, y: gate.y + DOORSTEP }], true);
  const isThere = (): boolean => !live.has(host) || distance(host, place) < 8;
  for (let waited = 0, i = 0; i < 2 || (!isThere() && waited < ARRIVAL.most * 1.3); i++) {
    const since = world.time;
    yield* live.wait(0.35);
    yield* live.turn(child, i % 2 === 0 ? 0 : 4, 0.4);
    yield* hesitate(live, child);
    waited += world.time - since;
  }
  yield* live.turn(child, 4, 0.4);
  if (isThere() && live.has(host)) {
    world.emoteAt(child, HEAD, 'surprise');
    host.hop(120);
    world.emote(host, 'music', 2);
    yield* live.jump(child, 1);
    yield* live.wait(0.3);
  }

  // Trois petits pas, et le voilà chez nous.
  yield* live.walk(child, PACE.shy, [{ x: gate.x - 2, y: gate.y - 22 }, hall], true);
  live.aside(live.gaze(child, () => host, () => isMeeting && live.has(host)));
  yield* live.wait(0.6);
  if (live.has(host) && !host.isAloft) {
    host.hop(130);
    world.emote(host, 'heart', 3);
    world.playSound('pet', 1.2);
    yield* live.wait(0.5);
  }
  world.emoteAt(child, HEAD, 'heart', 3);
  yield* live.jump(child, 2);
  yield* live.wait(0.6);

  // Voilà : il voudrait quelqu'un comme lui.
  child.wants = { picture: [{ kind: 'friend', uid: host.uid }], since: world.time };
  world.playSound('pickup', 1.2);
  if (!isTrial) post(game, wishLike(host.species));
  if (isTrial || !game.teach('child')) game.toast(`L’enfant d’à côté voudrait un Pokémon à lui !${isTrial ? '' : ' Sa demande est dans Adoptions.'}`, 'rare');
  yield* live.wait(DREAM);
  child.wants = undefined;
  yield* live.jump(child, 1);
  isMeeting = false;
  yield* live.walk(child, PACE.glad, [{ x: gate.x - 2, y: gate.y - 24 }, { x: gate.x - 2, y: gate.y + DOORSTEP }], true);

  // Un dernier regard, et il file tout raconter à la maison.
  yield* live.turn(child, 4, 0.3);
  world.emoteAt(child, HEAD, 'music', 2);
  yield* live.jump(child, 2);
  if (live.has(host) && !host.isAloft) host.hop(110);
  yield* live.wait(0.3);
  yield* goHome(live, child, PACE.glad);
}

/** Trois petits points : il cherche ses mots. */
function* hesitate(live: Live, child: Walker): Action {
  for (let dots = 0; dots <= 3; dots++) {
    child.dots = dots;
    yield* live.wait(0.34);
  }
  yield* live.wait(0.35);
  child.dots = undefined;
}

/** Il trotte jusqu'à l'entrée, et l'attend. */
function* welcome(live: Live, host: Actor, place: Point, child: Walker, isGoing: () => boolean): Action {
  live.world.emote(host, 'surprise');
  while (isGoing() && live.has(host)) {
    if (live.borrow(host)) {
      if (distance(host, place) > 6) yield* live.send(host, place, EAGER);
      else if (host.speed < 5) host.face(child);
    }
    yield;
  }
  // Il le regarde s'en aller.
  for (let left = 3.2; left > 0 && live.borrow(host); left -= live.dt) {
    if (host.speed < 5) host.face(child);
    yield;
  }
  live.free(host);
}
