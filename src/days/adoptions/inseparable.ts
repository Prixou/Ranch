import { startChat } from '../../ai/chat';
import { widthOf } from '../../ai/leisure';
import { distance } from '../../core/math';
import type { Point } from '../../core/types';
import type { Game } from '../../game';
import type { Action } from '../../story/acting';
import type { Actor } from '../../world/actor';
import type { World } from '../../world/world';
import type { Happening } from '../agenda';
import type { Live } from '../live';
import { awake, gather, isClear } from '../worries/worry';

/** Un nouveau duo tous les cinq jours au plus, et jamais deux à la fois. */
const EVERY = 5;
/** Il faut assez de monde pour que deux Pokémon se choisissent, et qu'ils se plaisent ici. */
const CROWD = 5;
const HAPPY = 35;
/** Trop gros, on ne les verrait pas courir l'un après l'autre. */
const WIDEST = 46;
const NEIGHBOURS = 420;
/** Leur ronde : la place qu'il faut autour, sa forme, ses tours, et la même allure pour les deux, en pixels par seconde. */
const RING = { room: 66, flat: 0.62, turns: 2.5, steps: 14, pace: 96 } as const;

/** Deux Pokémon ne se quittent plus : la famille de l'un adoptera l'autre aussi. */
export const inseparable: Happening = {
  id: 'inseparable',
  slot: 'evening',
  hours: [16.5, 22],
  every: EVERY,
  pastime: 's’amuse avec son ami',
  hasSomeone: (game) => meetingOf(game, 0) !== undefined,
  canHappen: (game) => game.agenda.duos.length === 0 && game.roster.in('active').length >= CROWD && meetingOf(game, HAPPY) !== undefined,
  play,
};

/** Qui, et où ils ont la place de jouer. */
function meetingOf(game: Game, happiness: number): { pair: [Actor, Actor]; spot: Point } | undefined {
  const pair = pairOf(game, happiness);
  if (!pair) return undefined;
  const [a, b] = pair;
  const spot = lawn(game.world, { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 });
  return spot && { pair, spot };
}

/** Les deux plus proches l'un de l'autre, parmi ceux qui sont heureux ici ; un légendaire ne s'en va jamais, et un poisson ne suit personne sur l'herbe. */
function pairOf(game: Game, happiness: number): [Actor, Actor] | undefined {
  const { world } = game;
  const ready = awake(game).filter((actor) => actor.record.happiness >= happiness && widthOf(world, actor) <= WIDEST && game.rarityOf(actor.species) !== 'legendary' && !world.marine.has(actor.species.id)).slice(0, 12);
  return ready
    .flatMap((a, i) => ready.slice(i + 1).map((b): [Actor, Actor] => [a, b]))
    .filter(([a, b]) => distance(a, b) < NEIGHBOURS)
    .sort((one, other) => distance(...one) - distance(...other))[0];
}

/** Un rond d'herbe où personne ne se cache derrière rien. */
function lawn(world: World, { x, y }: Point): Point | undefined {
  const tries = Array.from({ length: 60 }, (_, i) => {
    const [turn, reach] = [i * 2.4, i * 4.5];
    return { x: x + Math.cos(turn) * reach, y: y + Math.sin(turn) * reach * 0.7 };
  });
  return tries.find((spot) => isClear(world, spot) && Array.from({ length: 10 }, (_, i) => (i / 10) * Math.PI * 2).every((angle) => isClear(world, { x: spot.x + Math.cos(angle) * RING.room, y: spot.y + Math.sin(angle) * RING.room * RING.flat })));
}

function* play(live: Live): Action {
  const { world, game, isTrial } = live;
  const meeting = meetingOf(game, isTrial ? 0 : HAPPY);
  if (!meeting) return;
  const { pair, spot } = meeting;
  const [left, right] = pair.sort((a, b) => a.x - b.x) as [Actor, Actor];
  if (!live.borrow(left) || !live.borrow(right)) return;
  const radius = Math.max(30, (widthOf(world, left) + widthOf(world, right)) * 0.5);
  yield* live.together(live.send(left, { x: spot.x - radius, y: spot.y }, 1.4), live.send(right, { x: spot.x + radius, y: spot.y }, 1.4));
  if (!(yield* gather(live, pair))) return;
  live.point(spot);
  left.face(right);
  right.face(left);
  world.emote(left, 'music', 2);
  left.hop(110);
  yield* live.wait(0.45);
  world.emote(right, 'music', 2);
  right.hop(110);
  yield* live.wait(0.6);

  // L'un court après l'autre… mais lequel ?
  for (const [i, actor] of pair.entries()) {
    const start = i === 0 ? Math.PI : 0;
    const length = Math.round(RING.turns * RING.steps);
    actor.mind.path = Array.from({ length }, (_, k) => {
      const angle = start + ((k + 1) / RING.steps) * Math.PI * 2;
      return { x: spot.x + Math.cos(angle) * radius, y: spot.y + Math.sin(angle) * radius * RING.flat };
    });
    actor.mind.closest = Infinity;
    actor.mind.duration = RING.pace / actor.species.speed;
  }
  for (let time = 0, next = 0.8; time < 9 && pair.some(({ mind }) => mind.path.length > 0); time += live.dt) {
    if (!pair.every((actor) => live.has(actor) && actor.mind.state === 'fret')) break;
    if ((next -= live.dt) < 0) {
      next = 1.1;
      world.emote(pair[Math.floor(time) % 2]!, 'music');
    }
    yield;
  }
  if (!(yield* gather(live, pair))) return;

  // Tout essoufflés, ils se serrent l'un contre l'autre.
  const [near, far] = left.x < right.x ? [left, right] : [right, left];
  const beside = (widthOf(world, near) + widthOf(world, far)) * 0.19 + 5;
  yield* live.together(live.send(near, { x: spot.x - beside, y: spot.y }, 1), live.send(far, { x: spot.x + beside, y: spot.y + 1 }, 1));
  if (!(yield* gather(live, pair, 2))) return;
  near.face(far);
  far.face(near);
  yield* live.wait(0.35);
  for (const actor of pair) {
    world.emote(actor, 'heart', 4);
    actor.hop(130);
  }
  world.playSound('pet', 1.1);
  if (!isTrial) game.bind(left.uid, right.uid);
  const news = `${left.record.nickname} et ${right.record.nickname} sont devenus inséparables !`;
  if (isTrial || !game.teach('inseparable', news)) game.toast(`${news} La famille de l’un adoptera l’autre aussi.`, 'rare');
  yield* live.wait(1.6);
  if (!(yield* gather(live, pair, 1))) return;
  for (const actor of pair) live.free(actor);
  startChat(world, left, right);
}
