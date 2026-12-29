import { isAvailable, switchState } from '../../ai/brain';
import { chance, distance, randomBetween } from '../../core/math';
import type { Game } from '../../game';
import type { Action } from '../../story/acting';
import type { Actor } from '../../world/actor';
import type { Live } from '../live';
import { explain, gather, isClear, mope, overhead, thank, untilHelped, worry } from './worry';

/** Caresses pour le rendormir ; ou on le pose à côté de quelqu'un qui dort. */
const STROKES = 3;
const BESIDE = 56;
/** On le voit bien, et pas seulement une oreille qui dépasse des herbes. */
const GIRTH = 8;

/** Un mauvais rêve l'a réveillé : il tremble un peu, et n'ose plus fermer les yeux. */
export const sleepless = worry('sleepless', (game) => dreamer(game) !== undefined, play, { hours: [21, 24], when: ({ world }) => world.isNightTime });

/** Quelqu'un qui dort dans l'herbe de préférence, sinon un couche-tard ; le plus proche de ce que regarde le joueur. */
function dreamer({ world, renderer: { camera } }: Game): Actor | undefined {
  const rank = (actor: Actor): number => distance(actor, camera) + (actor.mind.state === 'sleep' ? 0 : 400);
  return world.actors.filter((actor) => actor.isResident && !actor.evolvesInto && (actor.mind.state === 'sleep' || isAvailable(actor)) && isClear(world, actor, GIRTH)).sort((a, b) => rank(a) - rank(b))[0];
}

function* play(live: Live): Action {
  const { world } = live;
  const actor = dreamer(live.game);
  if (!actor) return;
  if (actor.mood !== 'sleep') {
    live.borrow(actor);
    actor.mood = 'sleep';
    yield* live.wait(1.6);
  }
  if (!live.has(actor) || !live.borrow(actor, true)) return;
  actor.jolt(-6);
  actor.hop(140);
  world.emote(actor, 'surprise');
  yield* live.wait(0.7);
  explain(live, actor, `${actor.record.nickname} a fait un mauvais rêve : caressez-le tout doucement.`);
  let strokes = 0;
  let shiver = 0;
  let sigh = 0;
  let dozing = 0;
  let isSnug = false;
  const tuck = (): void => {
    if (dozing > 0) return;
    strokes++;
    world.emote(actor, 'heart', 1);
    world.playSound('pet', 0.95 - strokes * 0.08, 0.8);
    actor.face({ x: actor.x, y: actor.y + 20 });
    actor.jolt(-3);
    // Ses paupières tombent un peu plus à chaque caresse.
    dozing = 0.35 + strokes * 0.3;
  };
  const isHelped = yield* untilHelped(
    live,
    {
      actors: [actor],
      petted: tuck,
      dropped: () => (isSnug = world.actors.some((other) => other !== actor && other.mood === 'sleep' && distance(other, actor) < BESIDE)),
    },
    () => (isSnug || (strokes >= STROKES && dozing <= 0)) && !actor.isAloft,
    (dt) => {
      // Le temps d'une caresse, on ne voit que le cœur.
      world.hint = dozing > 0 ? null : overhead(world, actor);
      if (actor.mind.state !== 'fret') return;
      dozing -= dt;
      actor.mood = dozing > 0 && strokes > 1 ? 'sleep' : 'idle';
      sigh -= dt;
      if (sigh <= 0 && dozing <= 0) {
        sigh = randomBetween(1.3, 1.9);
        mope(world, actor, 'tear', chance(0.5) ? 1 : -1);
        if (strokes === 0) actor.face({ x: actor.x + (chance(0.5) ? 14 : -14), y: actor.y + randomBetween(-4, 12) });
      }
      shiver -= dt;
      if (shiver <= 0 && strokes < 2) {
        shiver = 0.16;
        actor.jolt(chance(0.5) ? 1.6 : -1.6);
      }
    },
  );
  if (!(yield* gather(live, [actor]))) return;
  actor.mood = 'sleep';
  yield* live.wait(0.4);
  thank(live, actor, isHelped, true);
  yield* live.wait(0.5);
  if (live.borrow(actor)) switchState(actor, world, 'sleep');
  yield* live.wait(1);
}
