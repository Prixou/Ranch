import { distance } from '../../core/math';
import type { Action } from '../../story/acting';
import { FRIENDS, ROWS } from '../../story/cast';
import type { Actor } from '../../world/actor';
import type { Prop } from '../../world/partings';
import { isOutdoorsy, type Friend } from './friend';
import type { Reunion } from './reunion';

const PLACES = { nimbo: { x: 2, y: 46 }, father: { x: -54, y: 38 }, daughter: { x: 58, y: 40 } };
/** Le moyeu de la grande roue, d'où elle reçoit le courant. */
const HUB = { x: 0, y: -126 };
/** Images par seconde quand elle tourne, et leur nombre. */
const TURN = { fps: 4, frames: 8 };
/** Secondes de caresse pour la relancer : la laine d'un nuage se charge vite d'électricité ; relâché trop tôt, elle retombe, un peu moins vite. */
const CHARGE = 2.2;
const DRAIN = 3.4;
const REACH = 34;
const CRACKLE = 0.26;
/** Les éclairs qui sautent de Nimbo au moyeu. */
const ARC = { count: 3, foot: 18, seconds: 0.6, flicker: 0.07 };
/** La petite pluie sous son ventre, quand il est ému. */
const DRIZZLE = { count: 26, every: 0.12, width: 18, height: 6, colors: ['#6fb6f2', '#9fd4fb', '#4a8fd6'] };
/** Les promeneurs assez proches pour s'en réjouir. */
const CROWD = 330;

/** Quelques gouttes sous son petit nuage. */
function* drizzle(r: Reunion, nimbo: Actor): Action {
  for (let i = 0; i < DRIZZLE.count; i++) {
    r.world.spray({ x: nimbo.x + (Math.random() - 0.5) * DRIZZLE.width, y: nimbo.y + 1 }, DRIZZLE.height, DRIZZLE.colors, { count: 2, power: 8, spread: 3 });
    yield* r.wait(DRIZZLE.every);
  }
}

function* play(r: Reunion): Action {
  const { world } = r;
  const wheel = world.decor.find(({ def }) => def.id === 'fair_wheel');
  if (!wheel) return;
  const nimbo = r.friend(FRIENDS.nimbo, r.spot(PLACES.nimbo.x, PLACES.nimbo.y), r.spot(0, 0));
  const father = r.person(ROWS.nimboHome, r.spot(PLACES.father.x, PLACES.father.y), 3);
  const daughter = r.person(ROWS.nimboHome + 1, r.spot(PLACES.daughter.x, PLACES.daughter.y), 5);
  const people = [father, daughter];
  Object.assign(wheel, { frame: 0, isDark: true });
  yield;

  const home = r.spot(PLACES.nimbo.x, PLACES.nimbo.y);
  let [charge, isHeld, isRunning, angle, crackle, blink] = [0, false, false, 0, 0, 0];
  const sparks: Prop = r.prop('sparks', { x: nimbo.x, y: nimbo.y + 1, z: -4 }, { opacity: 0 });
  // Le courant fait déjà avancer la roue, d'autant plus vite que l'on tient bon ; lâchée, elle ralentit.
  r.aside(
    (function* (): Action {
      let speed = 0;
      for (;;) {
        const goal = isRunning ? 1 : charge * 0.7;
        speed += (goal - speed) * Math.min(1, r.dt * 2.2);
        angle += speed * TURN.fps * r.dt;
        wheel.frame = Math.floor(angle) % TURN.frames;
        yield;
      }
    })(),
  );
  for (const person of people) r.aside(r.fidget(person, () => (isHeld ? nimbo : Math.random() < 0.6 ? { x: wheel.x, y: wheel.y - 90 } : nimbo), () => !isRunning));
  const isAt = (point: { x: number; y: number }): boolean => distance(point, { x: nimbo.x, y: nimbo.y - 12 }) < REACH;
  r.grip = {
    isAt,
    press: (point) => {
      if (!isAt(point)) return false;
      isHeld = true;
      crackle = 0;
      return true;
    },
    release: () => (isHeld = false),
  };
  for (let waited = 0; charge < 1; waited += r.dt) {
    charge = Math.max(0, charge + (isHeld ? r.dt / CHARGE : -r.dt / DRAIN));
    r.hint = isHeld ? null : { x: nimbo.x, y: nimbo.y - 34 };
    sparks.opacity = isHeld ? 0.75 + charge * 0.25 : Math.max(0, (sparks.opacity ?? 0) - r.dt * 4);
    // Il se concentre : les pattes au sol, il tremble de plus en plus.
    nimbo.x = home.x + (isHeld ? (Math.floor(world.time * 26) % 2 === 0 ? 0.5 : -0.5) * (0.6 + charge) : 0);
    if (isHeld) {
      nimbo.face({ x: nimbo.x, y: nimbo.y + 40 });
      crackle -= r.dt;
      if (crackle <= 0) {
        crackle = CRACKLE;
        world.playSound('thunder', 2.6 + charge, 0.16 + charge * 0.14);
        nimbo.jolt(1.5);
      }
    }
    blink -= r.dt;
    if (blink <= 0) {
      blink = 0.09;
      wheel.isDark = Math.random() > charge * 0.8;
    }
    if (!isHeld && charge === 0 && waited > 3) {
      waited = 0;
      nimbo.face(r.spot(0, 0));
    }
    yield;
  }
  r.grip = r.hint = null;
  nimbo.x = home.x;
  r.drop(sparks);
  // Le courant saute jusqu'au moyeu.
  const [from, to] = [{ x: nimbo.x, y: nimbo.y - 22 }, r.spot(HUB.x, HUB.y)];
  const arcs = Array.from({ length: ARC.count }, (_, i) => {
    const t = (i + 0.5) / ARC.count;
    return r.prop('spark_arc', { x: from.x + (to.x - from.x) * t, y: from.y + (to.y - from.y) * t + ARC.foot }, { angle: Math.atan2(to.y - from.y, to.x - from.x), depth: 1e5, frame: i % 3 });
  });
  world.playSound('thunder', 1.5, 0.6);
  nimbo.hop(150);
  for (let time = 0, tick = 0; time < ARC.seconds; time += r.dt) {
    tick -= r.dt;
    if (tick <= 0) {
      tick = ARC.flicker;
      for (const arc of arcs) Object.assign(arc, { frame: Math.floor(Math.random() * 3), opacity: Math.random() < 0.2 ? 0.35 : 1 });
      wheel.isDark = Math.random() < 0.4;
    }
    yield;
  }
  for (const arc of arcs) r.drop(arc);
  isRunning = true;
  wheel.isDark = false;
  world.playSound('fanfare');
  world.emote(nimbo, 'music', 3);
  // Il est ému : il pleut un peu sous son ventre.
  r.aside(drizzle(r, nimbo));
  // Tout le monde se retourne : elle tourne !
  for (const actor of world.actors) {
    if (distance(actor, nimbo) > CROWD || actor.mood === 'sleep') continue;
    world.emote(actor, 'music');
    actor.hop(120);
  }
  for (const person of people) r.look(person, r.spot(HUB.x, HUB.y));
  yield* r.together(r.jump(father, 2), r.jump(daughter, 3));
  yield* r.wait(0.8);
  yield* r.photograph(people, nimbo, home, 248);
  yield* r.linger(people, nimbo);
}

export const nimbo: Friend = {
  id: 'nimbo',
  name: 'Nimbo',
  place: 'fair',
  level: 1,
  anchor: 'fair_wheel',
  room: { x: -84, y: 8, width: 170, height: 52 },
  view: { x: 0, y: -40 },
  call: 'C’est Nimbo, l’ami de papi ! La grande roue est en panne : appuyez longtemps sur sa toison, l’orage y monte.',
  // L'enfant d'à côté d'abord : jamais deux rencontres à la fois.
  canCome: (world, { agenda }) => isOutdoorsy(world, [8, 22]) && agenda.hasBall,
  play,
};
