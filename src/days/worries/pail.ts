import { widthOf } from '../../ai/leisure';
import { clamp, damp, randomBetween } from '../../core/math';
import type { Game } from '../../game';
import type { Action } from '../../story/acting';
import type { Actor } from '../../world/actor';
import type { Prop } from '../../world/partings';
import type { Live } from '../live';
import { awake, explain, isClear, overhead, thank, untilHelped, worry } from './worry';

/** On tape trois fois dessus ; soulevé et reposé, il s'en débarrasse d'un coup. */
const KNOCKS = 3;
/** Au-delà, sa tête n'entre pas dans le seau ; en deçà, il disparaîtrait dessous. */
const FITS = { width: 34, low: 20, high: 40 } as const;
/** Du bas de l'image du seau, où pend la corde, jusqu'à son bord. */
const RIM = 5;
/** Il court à cette allure, dans ce rayon : on le rattrape sans peine. */
const BLIND = { pace: 1.35, reach: 74 } as const;

/** Un seau roulait dans l'herbe : il a voulu voir dedans, et court partout sans rien voir. */
export const pail = worry('pail', (game) => curious(game) !== undefined, play);

const curious = (game: Game): Actor | undefined =>
  awake(game).find((actor) => {
    const height = game.world.headHeight(actor);
    return height >= FITS.low && height <= FITS.high && widthOf(game.world, actor) <= FITS.width;
  });

function* play(live: Live): Action {
  const { world } = live;
  const actor = curious(live.game);
  if (!actor || !live.borrow(actor)) return;
  const spot = Array.from({ length: 12 }, () => world.terrain.randomWalkable(actor, 34, 90)).find((point) => point && isClear(world, point)) ?? { x: actor.x, y: actor.y };
  const side = actor.x < spot.x ? 1 : -1;
  const bucket = live.prop('worry_pail', { x: spot.x + side * 74, y: spot.y }, { opacity: 0 });
  world.playSound('wind', 1.3, 0.4);
  // Il roule jusqu'à lui, et s'arrête le fond en l'air.
  live.aside(live.during(1.5, (t) => Object.assign(bucket, { x: spot.x + side * 74 * (1 - t), angle: side * (1 - t) * Math.PI * 4, z: Math.abs(Math.sin(t * Math.PI * 3)) * 6 * (1 - t), opacity: clamp(t * 6, 0, 1) })));
  yield* live.wait(0.5);
  world.emote(actor, 'surprise');
  yield* live.wait(0.6);
  yield* live.send(actor, { x: spot.x - side * 17, y: spot.y + 1 }, 1.1);
  if (!live.has(actor)) return;
  actor.face(spot);
  yield* live.wait(0.5);
  // Un petit coup de museau dessous, et hop.
  actor.hop(120);
  world.playSound('pickup', 0.9);
  const head = world.headHeight(actor);
  const worn = head - clamp(head * 0.55, 8, 15) - RIM;
  const from = { x: bucket.x, y: bucket.y };
  yield* live.during(0.42, (t) => Object.assign(bucket, { x: from.x + (actor.x - from.x) * t, y: from.y + (actor.y + 0.5 - from.y) * t, z: (actor.z + worn) * t + 26 * 4 * t * (1 - t), angle: -side * Math.PI * 2 * t }));
  world.playSound('drop', 0.7);
  actor.jolt(7);
  let isOn = true;
  let wobble = 0.3;
  let knocks = 0;
  let pause = 0.8;
  live.aside(
    (function* () {
      while (isOn) {
        wobble = damp(wobble, 0.05, 3, live.dt);
        Object.assign(bucket, { x: actor.x, y: actor.y + 0.5, z: actor.z + worn, depth: actor.depth + 0.5, angle: Math.sin(world.time * 15) * wobble });
        yield;
      }
    })(),
  );
  explain(live, actor, `${actor.record.nickname} a un seau sur la tête : tapotez-le pour l’en débarrasser !`);
  const knock = (): void => {
    knocks++;
    wobble = 0.45;
    pause = 0.9;
    actor.mind.path = [];
    actor.hop(80);
    world.playSound('drop', 0.75 + knocks * 0.2);
  };
  live.aside(stagger(live, actor, () => isOn, () => (pause = Math.max(0, pause - live.dt)) > 0));
  const isHelped = yield* untilHelped(live, { actors: [actor], petted: knock, dropped: () => (knocks = KNOCKS) }, () => knocks >= KNOCKS && !actor.isAloft, () => {
    const { x, y } = overhead(world, actor);
    world.hint = { x, y: y - 8 };
  });
  isOn = false;
  bucket.depth = undefined;
  if (!live.has(actor)) return;
  actor.jolt(-9);
  world.playSound('boing', 1.3, 0.6);
  live.aside(popOff(live, bucket, side));
  yield* live.wait(0.35);
  actor.face({ x: actor.x, y: actor.y + 20 });
  thank(live, actor, isHelped);
  yield* live.wait(0.9);
  live.free(actor);
  yield* live.wait(2.6);
}

/** Il avance au hasard, se cogne, et repart. */
function* stagger(live: Live, actor: Actor, isGoing: () => boolean, isStunned: () => boolean): Action {
  const { world } = live;
  const home = { x: actor.x, y: actor.y };
  while (isGoing()) {
    if (isStunned() || actor.mind.state !== 'fret') {
      yield;
      continue;
    }
    for (const steps = live.send(actor, world.terrain.randomWalkable(home, 8, BLIND.reach) ?? home, BLIND.pace); isGoing() && !steps.next().done; ) yield;
    if (!isGoing()) return;
    actor.jolt(5);
    world.playSound('drop', 0.65, 0.4);
    yield* live.wait(randomBetween(0.25, 0.7));
  }
}

/** Le seau saute, roule un peu plus loin, et finit par disparaître dans l'herbe. */
function* popOff(live: Live, bucket: Prop, side: number): Action {
  const from = { x: bucket.x, y: bucket.y, z: bucket.z };
  const far = 40 * side;
  yield* live.during(0.55, (t) => Object.assign(bucket, { x: from.x + far * t, y: from.y + 3 * t, z: from.z * (1 - t) + 34 * 4 * t * (1 - t), angle: side * Math.PI * 2 * t }));
  live.world.playSound('drop', 0.9, 0.7);
  yield* live.during(0.25, (t) => Object.assign(bucket, { x: from.x + far + 10 * side * t, z: 10 * 4 * t * (1 - t) }));
  yield* live.wait(1.2);
  yield* live.during(0.7, (t) => (bucket.opacity = 1 - t));
  live.drop(bucket);
}
