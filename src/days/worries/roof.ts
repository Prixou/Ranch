import { widthOf } from '../../ai/leisure';
import { distance } from '../../core/math';
import type { Game } from '../../game';
import type { Action } from '../../story/acting';
import type { Actor } from '../../world/actor';
import type { DecorInstance } from '../../world/things';
import type { World } from '../../world/world';
import type { Live } from '../live';
import { awake, explain, gather, mope, overhead, thank, untilHelped, worry } from './worry';

/** Au bord du toit, à gauche de la porte : par rapport au pied de l'auberge, et à cette hauteur. */
const ROOF = { x: -60, y: 3, up: 126 } as const;
/** D'où il s'élance, dans l'herbe devant l'auberge. */
const START = { x: -84, y: 30 } as const;
/** Il est assez petit pour tenir sur les tuiles, et il n'habite pas à l'autre bout du ranch. */
const FITS = { width: 32, height: 36, reach: 620 } as const;
/** Hauteur de son bond au-dessus de la ligne droite. */
const LEAP = 40;

/** Il a bondi sur le toit de l'auberge, et n'ose plus redescendre. */
export const roof = worry('roof', (game) => climber(game) !== undefined, play);

export const innOf = (world: World): DecorInstance | undefined => world.decor.find(({ def }) => def.id === 'centre' || /^inn(_|$)/.test(def.id));

function climber(game: Game): Actor | undefined {
  const { world } = game;
  const inn = innOf(world);
  if (!inn) return undefined;
  return awake(game)
    .filter((actor) => widthOf(world, actor) <= FITS.width && world.headHeight(actor) <= FITS.height && distance(actor, inn) < FITS.reach)
    .sort((a, b) => distance(a, inn) - distance(b, inn))[0];
}

function* play(live: Live): Action {
  const { world } = live;
  const actor = climber(live.game);
  const inn = innOf(world);
  if (!actor || !inn || !live.borrow(actor)) return;
  const top = { x: inn.x + ROOF.x, y: inn.y + ROOF.y };
  yield* live.send(actor, { x: inn.x + START.x, y: inn.y + START.y }, 1.7);
  if (!(yield* gather(live, [actor]))) return;
  // Il prend son élan, et le voilà là-haut.
  actor.face({ x: actor.x + 6, y: actor.y - 20 });
  actor.jolt(9);
  yield* live.wait(0.4);
  world.playSound('boing', 1.2, 0.8);
  yield* leap(live, actor, { ...top, z: ROOF.up }, 0.75);
  if (!live.borrow(actor)) return;
  actor.perch = ROOF.up;
  actor.jolt(6);
  world.playSound('drop', 1.2, 0.8);
  explain(live, { x: top.x, y: top.y - ROOF.up }, `${actor.record.nickname} n’ose plus descendre du toit. Attrapez-le, et posez-le dans l’herbe !`);
  yield* live.wait(0.5);
  actor.face({ x: actor.x - 8, y: actor.y + 20 });
  world.emote(actor, 'surprise');
  yield* live.wait(0.5);
  let isDown = false;
  let next = 0.5;
  let side = 1;
  const isHelped = yield* untilHelped(
    live,
    {
      actors: [actor],
      // Une caresse ne suffit pas : il se penche, et appelle.
      petted: () => {
        actor.hop(70);
        mope(world, actor, 'tear', side);
      },
      dropped: () => (isDown = true),
    },
    () => isDown && !actor.isAloft,
    (dt) => {
      if (actor.mind.state !== 'fret') return void (world.hint = null);
      world.hint = overhead(world, actor);
      next -= dt;
      if (next > 0) return;
      next = 1.2;
      side = -side;
      actor.face({ x: actor.x + side * 14, y: actor.y + 12 });
      actor.jolt(side * 1.5);
      mope(world, actor, 'tear', side);
    },
  );
  if (!live.has(actor)) return;
  if (!isHelped && live.borrow(actor)) {
    // Il prend son courage à deux pattes.
    const { x, y } = world.terrain.nearestWalkable({ x: top.x - 8, y: top.y + 34 });
    actor.perch = null;
    yield* leap(live, actor, { x, y, z: 0 }, 0.7);
    world.playSound('drop', 1.1, 0.7);
    actor.jolt(7);
  }
  yield* live.wait(0.2);
  if (!(yield* gather(live, [actor], 3))) return;
  thank(live, actor, isHelped);
  yield* live.wait(1);
}

/** Un grand bond, d'ici à là, en cloche. */
function* leap(live: Live, actor: Actor, to: { x: number; y: number; z: number }, seconds: number): Action {
  const from = { x: actor.x, y: actor.y, z: actor.z };
  actor.face({ x: to.x, y: to.y - to.z / 4 });
  for (let time = 0; time < seconds && actor.mind.state === 'fret'; time += live.dt) {
    const t = Math.min(1, time / seconds);
    Object.assign(actor, { x: from.x + (to.x - from.x) * t, y: from.y + (to.y - from.y) * t, z: from.z + (to.z - from.z) * t + LEAP * 4 * t * (1 - t), vz: 0 });
    yield;
  }
  if (actor.mind.state === 'fret') Object.assign(actor, { ...to, vz: 0 });
}
