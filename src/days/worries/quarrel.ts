import { startChat } from '../../ai/chat';
import { widthOf } from '../../ai/leisure';
import { distance } from '../../core/math';
import type { Point } from '../../core/types';
import type { Game } from '../../game';
import type { Action } from '../../story/acting';
import type { Actor } from '../../world/actor';
import { placesOf } from '../../world/guests';
import type { World } from '../../world/world';
import type { Live } from '../live';
import { awake, explain, gather, isClear, mope, overhead, thank, untilHelped, worry } from './worry';

/** Reposé à cette distance de l'autre, il ne peut plus lui tourner le dos. */
const BESIDE = 58;
/** Ils vivent assez près l'un de l'autre, et aucun n'est trop gros pour qu'on voie les deux. */
const NEIGHBOURS = 340;
const WIDEST = 40;
/** Place qu'il leur faut, de chaque côté, et d'où ils prennent leur élan. */
const ROOM = 62;
const RUN_UP = 48;
/** De combien ils s'éloignent, fâchés. */
const HUFF = 30;
/** On vérifie toute la place, pas après pas : une touffe d'herbe haute suffirait à cacher l'un des deux. */
const STEP = 10;

/** Deux Pokémon se rentrent dedans, et se tournent le dos : à nous de les réconcilier. */
export const quarrel = worry('quarrel', (game) => pairOf(game) !== undefined, play);

const pairOf = (game: Game): [Actor, Actor] | undefined => {
  const ready = awake(game).filter((actor) => widthOf(game.world, actor) <= WIDEST).slice(0, 9);
  return ready.flatMap((a, i) => ready.slice(i + 1).map((b): [Actor, Actor] => [a, b])).filter(([a, b]) => distance(a, b) < NEIGHBOURS).sort((one, other) => distance(...one) - distance(...other))[0];
};

/** Un coin d'herbe dégagé, entre les deux ou tout près. */
function arena(world: World, { x, y }: Point): Point | undefined {
  const tries = Array.from({ length: 60 }, (_, i) => {
    const [turn, reach] = [i * 2.4, i * 4.5];
    return { x: x + Math.cos(turn) * reach, y: y + Math.sin(turn) * reach * 0.7 };
  });
  const isOpen = (spot: Point, step: number): boolean => {
    for (let side = -ROOM; side <= ROOM; side += step) if (!isClear(world, { x: spot.x + side, y: spot.y - 3 })) return false;
    return true;
  };
  return tries.find((spot) => isOpen(spot, STEP)) ?? tries.find((spot) => isOpen(spot, ROOM / 2));
}

function* play(live: Live): Action {
  const { world } = live;
  const pair = pairOf(live.game);
  if (!pair) return;
  const [left, right] = pair.sort((a, b) => a.x - b.x) as [Actor, Actor];
  const spot = arena(world, { x: (left.x + right.x) / 2, y: (left.y + right.y) / 2 });
  if (!spot || !live.borrow(left) || !live.borrow(right)) return;
  const reach = (widthOf(world, left) + widthOf(world, right)) * 0.42;
  yield* live.together(live.send(left, { x: spot.x - reach / 2 - RUN_UP, y: spot.y }, 1.3), live.send(right, { x: spot.x + reach / 2 + RUN_UP, y: spot.y }, 1.3));
  if (!(yield* gather(live, pair))) return;
  // Ils courent sans regarder devant eux… et boum.
  for (const actor of pair) actor.face(spot);
  yield* live.wait(0.3);
  live.aside(live.send(left, { x: spot.x + RUN_UP, y: spot.y }, 2.3));
  live.aside(live.send(right, { x: spot.x - RUN_UP, y: spot.y }, 2.3));
  for (let time = 0; time < 2 && distance(left, right) > reach + 3; time += live.dt) yield;
  for (const { mind } of pair) mind.path = [];
  world.playSound('drop', 0.8);
  world.emoteAt({ x: (left.x + right.x) / 2, y: spot.y }, 26, 'surprise');
  const from = [left.x, right.x] as const;
  for (const actor of pair) {
    actor.hop(130);
    actor.jolt(6);
  }
  yield* live.during(0.4, (t) => pair.forEach((actor, i) => (actor.x = from[i]! + (i === 0 ? -13 : 13) * t)));
  yield* live.wait(0.35);
  // Chacun pour soi.
  const sulk = (actor: Actor, i: number): void => {
    const side = i === 0 ? -1 : 1;
    actor.face({ x: actor.x + side * 10, y: actor.y + 5 });
    mope(world, actor, 'sulk', side * 1.2);
  };
  pair.forEach(sulk);
  yield* live.wait(0.8);
  yield* live.together(live.send(left, { x: left.x - HUFF, y: left.y + 3 }, 0.8), live.send(right, { x: right.x + HUFF, y: right.y - 2 }, 0.8));
  pair.forEach(sulk);
  explain(live, spot, 'Ces deux-là sont fâchés. Caressez-les, ou portez l’un près de l’autre !');

  const calm = new Set<Actor>();
  let isTogether = false;
  let next = 1.1;
  let turn = 0;
  const other = (actor: Actor): Actor => (actor === left ? right : left);
  const isHelped = yield* untilHelped(
    live,
    {
      actors: pair,
      petted: (actor) => {
        // Il veut bien lui parler… si l'autre veut bien aussi.
        calm.add(actor);
        world.emote(actor, 'heart', 2);
        world.playSound('pet');
        actor.mind.path = [];
        actor.face(other(actor));
        actor.hop(90);
      },
      dropped: (actor) => (isTogether ||= placesOf(actor).some((place) => distance(place, other(actor)) < BESIDE)),
    },
    () => (isTogether || calm.size === 2) && !left.isAloft && !right.isAloft,
    (dt) => {
      const carried = pair.find(({ isAloft }) => isAloft);
      world.hint = overhead(world, carried ? other(carried) : (pair.find((actor) => !calm.has(actor)) ?? left));
      next -= dt;
      if (next > 0) return;
      next = 0.9;
      const i = turn++ % 2;
      const actor = pair[i]!;
      if (actor.mind.state !== 'fret') return;
      if (calm.has(actor)) actor.face(other(actor));
      else {
        sulk(actor, actor.x < other(actor).x ? 0 : 1);
        actor.jolt(-2.5);
      }
    },
  );
  if (!(yield* gather(live, pair))) return;
  left.face(right);
  right.face(left);
  yield* live.wait(0.5);
  // L'un fait le premier pas.
  const side = left.x < right.x ? -1 : 1;
  yield* live.send(left, { x: right.x + side * (reach + 5), y: right.y }, 1.2);
  if (!pair.every((actor) => live.has(actor))) return;
  left.face(right);
  right.face(left);
  thank(live, left, isHelped);
  yield* live.wait(0.25);
  thank(live, right, isHelped);
  yield* live.wait(1);
  if (!(yield* gather(live, pair, 1))) return;
  for (const actor of pair) live.free(actor);
  startChat(world, left, right);
}
