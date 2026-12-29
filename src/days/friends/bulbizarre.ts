import { distance } from '../../core/math';
import type { Point } from '../../core/types';
import type { Action } from '../../story/acting';
import { FRIENDS, ROWS } from '../../story/cast';
import type { Prop } from '../../world/partings';
import type { DecorInstance } from '../../world/things';
import { isOutdoorsy, isWinter, type Friend } from './friend';
import type { Reunion } from './reunion';

/** Il s'est affalé au soleil ; le parasol, planté là, doit lui faire de l'ombre : elle tombe à droite et vers nous. */
const PLACES = { bulbizarre: { x: -330, y: 28 }, captain: { x: -290, y: 20 }, sailor: { x: -392, y: 34 }, closed: { x: -243, y: -6 }, shade: { x: -364, y: 14 } };
/** Images de la planche « parasol_opening » : fermé et déterré, planté, puis il s'ouvre. */
const CARRIED = 0;
const PLANTED = 1;
const OPEN = 6;
const UNFOLD = 0.065;
/** On le saisit n'importe où le long du manche ; porté, il ne touche plus le sable. */
const HANDLE = { side: 22, above: 82, below: 10 };
const LIFT = 9;
/** Assez près de Bulbizarre, il se plante tout seul au bon endroit. */
const NEAR = { x: 62, y: 44 };
/** Lâché, il glisse jusqu'à l'endroit où il se plante, en un petit arc. */
const SETTLE = { seconds: 0.12, pace: 620, arc: 0.16 };
/** Au-delà de cette part de mer sous le pied, on ne le plante pas. */
const WET = 0.25;
const SWEAT = 0.85;

/** Il vient d'être lâché : d'où il part, et où il va. */
interface Landing {
  from: Point;
  to: Point;
  time: number;
  seconds: number;
}

function* play(r: Reunion): Action {
  const { world } = r;
  const shade = r.spot(PLACES.shade.x, PLACES.shade.y);
  const center = r.spot(-342, 36);
  let stand: DecorInstance | null = r.put('parasol_opening', r.spot(PLACES.closed.x, PLACES.closed.y), { frame: PLANTED });
  const bulbizarre = r.friend(FRIENDS.bulbizarre, r.spot(PLACES.bulbizarre.x, PLACES.bulbizarre.y), r.spot(PLACES.bulbizarre.x - 40, PLACES.bulbizarre.y + 30));
  bulbizarre.mood = 'sleep';
  const captain = r.person(ROWS.bulbizarreHome, r.spot(PLACES.captain.x, PLACES.captain.y), 6);
  const sailor = r.person(ROWS.bulbizarreHome + 1, r.spot(PLACES.sailor.x, PLACES.sailor.y), 2);
  const people = [captain, sailor];
  yield;

  let carried = null as Prop | null;
  let landing = null as Landing | null;
  let isShaded = false;
  /** Entre le doigt et le pied du parasol : il ne saute pas dans la main. */
  let grip = { x: 0, y: 0 };
  let last = { x: 0, y: 0 };
  const plant = (at: Point): void => {
    if (carried) r.drop(carried);
    carried = null;
    stand = r.put('parasol_opening', at, { frame: PLANTED });
    world.playSound('drop', 0.8);
    r.puff({ x: at.x, y: at.y + 2 }, 0.45);
  };
  for (const person of people) r.aside(r.fidget(person, () => carried ?? (Math.random() < 0.4 && stand ? stand : bulbizarre), () => !isShaded));
  r.grip = {
    get isCarrying() {
      return carried !== null && landing === null;
    },
    isAt: ({ x, y }) => stand !== null && Math.abs(x - stand.x) < HANDLE.side && y > stand.y - HANDLE.above && y < stand.y + HANDLE.below,
    press: (at) => {
      if (!stand || !r.grip!.isAt(at)) return false;
      grip = { x: stand.x - at.x, y: stand.y - at.y };
      last = { x: stand.x, y: stand.y };
      r.take(stand);
      stand = null;
      carried = r.prop('parasol_opening', { ...last, z: LIFT }, { frame: CARRIED, shadow: 8 });
      world.playSound('pickup');
      return true;
    },
    drag: (at) => carried && !landing && Object.assign(carried, { x: at.x + grip.x, y: at.y + grip.y }),
    release: (at) => {
      if (!carried || landing) return;
      const from = at ? { x: at.x + grip.x, y: at.y + grip.y } : { x: carried.x, y: carried.y };
      Object.assign(carried, from);
      const isNear = Math.abs(from.x - bulbizarre.x) < NEAR.x && Math.abs(from.y - bulbizarre.y) < NEAR.y;
      const isDry = world.terrain.isLand(from.x, from.y) && world.terrain.coverage('water', from.x, from.y) < WET;
      const to = isNear ? shade : isDry ? from : last;
      landing = { from, to, time: 0, seconds: SETTLE.seconds + distance(from, to) / SETTLE.pace };
    },
  };
  for (let sweat = 0; !isShaded; sweat -= r.dt) {
    if (carried && landing) {
      const { from, to, seconds } = landing;
      const t = Math.min(1, (landing.time += r.dt) / seconds);
      Object.assign(carried, { x: from.x + (to.x - from.x) * t, y: from.y + (to.y - from.y) * t, z: LIFT * (1 - t) + distance(from, to) * SETTLE.arc * 4 * t * (1 - t) });
      if (t === 1) {
        landing = null;
        isShaded = to === shade;
        plant(to);
      }
    }
    r.hint = stand ? { x: stand.x, y: stand.y - 80 } : { x: bulbizarre.x, y: bulbizarre.y - 24 };
    if (sweat <= 0) {
      sweat += SWEAT;
      world.emoteAt({ x: bulbizarre.x + (Math.random() < 0.5 ? -9 : 9), y: bulbizarre.y }, world.headHeight(bulbizarre) - 6, 'tear');
    }
    yield;
  }
  r.grip = r.hint = null;
  // Il s'ouvre d'un coup, et devient un parasol comme les autres, avec son ombre.
  const closed = stand!;
  yield* r.wait(0.18);
  world.playSound('rustle', 1.2);
  for (let frame = PLANTED + 1; frame <= OPEN; frame++) {
    closed.frame = frame;
    yield* r.wait(UNFOLD);
  }
  r.take(closed);
  r.put('parasol', closed);
  yield* r.wait(0.5);
  bulbizarre.mood = 'idle';
  bulbizarre.jolt(-3);
  world.playSound('evolve');
  world.emote(bulbizarre, 'heart', 4);
  yield* r.wait(0.35);
  bulbizarre.hop(150);
  yield* r.together(r.jump(sailor, 3), r.jump(captain, 1));
  bulbizarre.hop(120);
  yield* r.wait(0.6);
  yield* r.photograph(people, bulbizarre, center);
  yield* r.linger(people, bulbizarre);
}

export const bulbizarre: Friend = {
  id: 'bulbizarre',
  name: 'Bulbizarre',
  place: 'beach',
  level: 1,
  anchor: 'lifeguard_chair',
  room: { x: -424, y: -14, width: 206, height: 74 },
  view: { x: -318, y: 6 },
  call: 'C’est Bulbizarre, l’ami de papi ! Il a trop chaud : faites glisser le parasol jusqu’à lui.',
  canCome: (world) => isOutdoorsy(world) && !isWinter(world),
  play,
};
