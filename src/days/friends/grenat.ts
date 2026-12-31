import { steer } from '../../assets/directions';
import { TAU } from '../../core/math';
import type { Point } from '../../core/types';
import type { Action } from '../../story/acting';
import { FRIENDS, ROWS } from '../../story/cast';
import type { Actor } from '../../world/actor';
import type { Prop } from '../../world/partings';
import { isOutdoorsy, type Friend } from './friend';
import type { Reunion } from './reunion';

/** La corde à linge, au bord du chemin ; il se perche sur le poteau de gauche. */
const LINE = { x: -262, y: -84 };
const PERCH = { x: -58, height: 44 };
const PLACES = { father: { x: -346, y: -70 }, daughter: { x: -176, y: -66 } };
/** Pour la photo, ils se rapprochent, devant le linge. */
const POSE = { father: { x: -292, y: -56 }, grenat: { x: -258, y: -47 }, daughter: { x: -223, y: -55 } };
/** Hauteur de la corde à chaque place, et celle du haut du linge au-dessus de son pied. */
const HEM = 25;
const CLOTHES = [
  { item: 'laundry_shirt', slot: { x: -34, height: 38 }, over: { x: -404, y: -14 }, phase: 0 },
  { item: 'laundry_towel', slot: { x: 0, height: 36 }, over: { x: -318, y: 30 }, phase: 0.4 },
  { item: 'laundry_johns', slot: { x: 33, height: 38 }, over: { x: -222, y: 2 }, phase: 0.75 },
] as const;
/** Le vent les fait tourner en rond au-dessus de l'herbe : rayons, hauteur, secondes par tour. */
const GUST = { x: 40, y: 13, low: 22, high: 46, seconds: 5.2 };
const FLUTTER = 8;
const REACH = 27;
/** Quand Grenat est content, il bat des ailes : le moment où elles sont baissées, celui où elles sont levées ; il y est déjà dessiné au-dessus du sol. */
const WINGS = { down: 0.267, up: 0.2, lift: 14, beat: 0.12 };
const SPEED = 215;

interface Garment {
  readonly prop: Prop;
  readonly slot: { x: number; height: number };
  readonly over: Point;
  /** Où en est son tour, de 0 à 1. */
  phase: number;
  state: 'loose' | 'called' | 'caught' | 'hung';
}

interface Flight extends Point {
  /** Hauteur de ses pattes au-dessus du sol. */
  height: number;
}

/** Il vole jusque-là à tire-d'aile ; le but peut bouger. */
function* fly(r: Reunion, bird: Actor, feet: { height: number }, goal: () => Flight): Action {
  bird.perch = null;
  bird.mood = 'happy';
  for (let time = 0; ; time += r.dt) {
    const to = goal();
    const [dx, dy, dh] = [to.x - bird.x, to.y - bird.y, to.height - feet.height];
    const gap = Math.hypot(dx, dy, dh);
    const share = Math.min(1, (SPEED * r.dt) / Math.max(gap, 0.01));
    feet.height += dh * share;
    if (Math.hypot(dx, dy) > 4) bird.direction8 = steer(bird.direction8, dx, dy);
    Object.assign(bird, { x: bird.x + dx * share, y: bird.y + dy * share, z: feet.height - WINGS.lift, vx: 0, vy: 0, vz: 0, poseTime: Math.floor(time / WINGS.beat) % 2 === 0 ? WINGS.up : WINGS.down });
    if (Math.floor(time / WINGS.beat) % 4 === 0 && Math.floor((time - r.dt) / WINGS.beat) % 4 !== 0) r.world.playSound('rustle', 1.7, 0.16);
    if (share === 1) return;
    yield;
  }
}

/** Il se pose, replie ses ailes et nous regarde. */
function land(bird: Actor, height: number): void {
  Object.assign(bird, { mood: 'idle', poseTime: 0, z: height, perch: height, vx: 0, vy: 0, vz: 0 });
  bird.jolt(3);
}

function* play(r: Reunion): Action {
  const { world } = r;
  const line = r.spot(LINE.x, LINE.y);
  r.put('laundry_line', line);
  const post = { x: line.x + PERCH.x, y: line.y + 1, height: PERCH.height };
  const feet = { height: post.height };
  const grenat = r.friend(FRIENDS.grenat, post, r.spot(-300, 60));
  land(grenat, post.height);
  const father = r.person(ROWS.grenatHome, r.spot(PLACES.father.x, PLACES.father.y), 1);
  const daughter = r.person(ROWS.grenatHome + 1, r.spot(PLACES.daughter.x, PLACES.daughter.y), 7);
  const people = [father, daughter];
  const clothes = CLOTHES.map(({ item, slot, over, phase }): Garment => ({ prop: r.prop(item, r.spot(over.x, over.y), { shadow: 9 }), slot, over: r.spot(over.x, over.y), phase, state: 'loose' }));
  // Chacun flotte au vent, ou pend à la corde, à son propre rythme.
  for (const garment of clothes)
    r.aside(
      (function* (): Action {
        const { prop, over } = garment;
        for (let time = garment.phase * 3; ; time += r.dt) {
          const frame = Math.floor(time * FLUTTER) % 4;
          prop.frame = garment.state === 'hung' ? 4 + (Math.floor(time * 4) % 4) : frame;
          if (garment.state === 'loose' || garment.state === 'called') {
            // Celui que Grenat vient chercher ralentit : une accalmie.
            garment.phase += (r.dt / GUST.seconds) * (garment.state === 'called' ? 0.35 : 1);
            const turn = garment.phase * TAU;
            Object.assign(prop, { x: over.x + Math.cos(turn) * GUST.x, y: over.y + Math.sin(turn) * GUST.y, z: (GUST.low + GUST.high) / 2 + (Math.sin(turn * 2 + 1) * (GUST.high - GUST.low)) / 2, angle: Math.sin(turn * 1.5) * 0.3 });
          }
          yield;
        }
      })(),
    );
  yield;

  const loose = (): Garment[] => clothes.filter(({ state }) => state === 'loose');
  const middle = ({ prop }: Garment): Point => ({ x: prop.x, y: prop.y - prop.z - 14 });
  const at = (point: Point): Garment | undefined => {
    const gap = (garment: Garment): number => Math.hypot(middle(garment).x - point.x, middle(garment).y - point.y);
    return loose().filter((garment) => gap(garment) < REACH).sort((a, b) => gap(a) - gap(b))[0];
  };
  const called: Garment[] = [];
  let isBusy = true;
  for (const person of people) r.aside(r.fidget(person, () => loose()[0]?.prop ?? grenat, () => isBusy));
  r.grip = {
    isAt: (point) => at(point) !== undefined,
    press: (point) => {
      const garment = at(point);
      if (!garment) return false;
      garment.state = 'called';
      called.push(garment);
      world.playSound('pet', 1.5, 0.7);
      return true;
    },
  };
  for (let hung = 0, isPerched = true; hung < clothes.length; ) {
    const goal = loose()[0];
    r.hint = goal ? { x: middle(goal).x, y: middle(goal).y - 18 } : null;
    const garment = called.shift();
    if (!garment) {
      if (goal && isPerched) grenat.face(goal.prop);
      yield;
      continue;
    }
    const { prop, slot } = garment;
    isPerched = false;
    let isDone = false;
    // Pendant qu'il vole, le « ! » suit le linge qui reste.
    r.aside(
      (function* (): Action {
        while (!isDone) {
          const next = loose()[0];
          r.hint = next ? { x: middle(next).x, y: middle(next).y - 18 } : null;
          yield;
        }
      })(),
    );
    yield* fly(r, grenat, feet, () => ({ x: prop.x, y: prop.y + 0.5, height: prop.z + HEM }));
    garment.state = 'caught';
    world.playSound('pickup', 1.3);
    prop.angle = 0;
    prop.shadow = 0;
    r.aside(
      (function* (): Action {
        while (garment.state === 'caught') {
          Object.assign(prop, { x: grenat.x, y: grenat.y - 0.2, z: feet.height - HEM + 1 });
          yield;
        }
      })(),
    );
    yield* fly(r, grenat, feet, () => ({ x: line.x + slot.x, y: line.y + 1, height: slot.height + 2 }));
    Object.assign(prop, { x: line.x + slot.x, y: line.y + 0.6, z: slot.height - HEM });
    garment.state = 'hung';
    hung++;
    world.playSound('drop', 1.6, 0.6);
    if (called.length === 0) {
      yield* fly(r, grenat, feet, () => post);
      land(grenat, post.height);
      isPerched = true;
      r.aside(r.jump(daughter, 1));
    }
    isDone = true;
  }
  r.grip = r.hint = null;
  isBusy = false;
  grenat.face(r.spot(-300, 60));
  world.playSound('fanfare');
  world.emote(grenat, 'heart', 4);
  yield* r.together(r.jump(father, 2), r.jump(daughter, 3));
  const floor = { ...r.spot(POSE.grenat.x, POSE.grenat.y), height: 0 };
  yield* r.together(
    r.walk(father, 62, [r.spot(POSE.father.x, POSE.father.y)], true),
    r.walk(daughter, 74, [r.spot(POSE.daughter.x, POSE.daughter.y)], true),
    (function* (): Action {
      yield* r.wait(0.35);
      yield* fly(r, grenat, feet, () => floor);
      land(grenat, 0);
      grenat.perch = null;
    })(),
  );
  yield* r.photograph(people, grenat, floor);
  yield* r.linger(people, grenat);
}

export const grenat: Friend = {
  id: 'grenat',
  name: 'Grenat',
  place: 'mountain',
  level: 1,
  anchor: 'alp_chalet',
  room: { x: -362, y: -112, width: 190, height: 72 },
  view: { x: -300, y: -34 },
  call: 'C’est Grenat, l’ami de papi ! Le vent emporte le linge : touchez-le, il l’attrape au vol.',
  canCome: (world) => isOutdoorsy(world),
  play,
};
