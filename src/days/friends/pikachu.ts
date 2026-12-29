import { distance } from '../../core/math';
import type { Action } from '../../story/acting';
import { FRIENDS, ROWS } from '../../story/cast';
import type { Prop } from '../../world/partings';
import { isOutdoorsy, type Friend } from './friend';
import type { Reunion } from './reunion';

const PLACES = { pikachu: { x: 2, y: 46 }, father: { x: -54, y: 38 }, daughter: { x: 58, y: 40 } };
/** Le moyeu de la grande roue, d'où elle reçoit le courant. */
const HUB = { x: 0, y: -126 };
/** Images par seconde quand elle tourne, et leur nombre. */
const TURN = { fps: 4, frames: 8 };
/** Secondes d'appui pour la relancer ; relâché trop tôt, le courant retombe, un peu moins vite. */
const CHARGE = 2.2;
const DRAIN = 3.4;
const REACH = 34;
const CRACKLE = 0.26;
/** Les éclairs qui sautent de Pikachu au moyeu. */
const ARC = { count: 3, foot: 18, seconds: 0.6, flicker: 0.07 };
/** Les promeneurs assez proches pour s'en réjouir. */
const CROWD = 330;

function* play(r: Reunion): Action {
  const { world } = r;
  const wheel = world.decor.find(({ def }) => def.id === 'fair_wheel');
  if (!wheel) return;
  const pikachu = r.friend(FRIENDS.pikachu, r.spot(PLACES.pikachu.x, PLACES.pikachu.y), r.spot(0, 0));
  const father = r.person(ROWS.pikachuHome, r.spot(PLACES.father.x, PLACES.father.y), 3);
  const daughter = r.person(ROWS.pikachuHome + 1, r.spot(PLACES.daughter.x, PLACES.daughter.y), 5);
  const people = [father, daughter];
  Object.assign(wheel, { frame: 0, isDark: true });
  yield;

  const home = r.spot(PLACES.pikachu.x, PLACES.pikachu.y);
  let [charge, isHeld, isRunning, angle, crackle, blink] = [0, false, false, 0, 0, 0];
  const sparks: Prop = r.prop('sparks', { x: pikachu.x, y: pikachu.y + 1, z: -4 }, { opacity: 0 });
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
  for (const person of people) r.aside(r.fidget(person, () => (isHeld ? pikachu : Math.random() < 0.6 ? { x: wheel.x, y: wheel.y - 90 } : pikachu), () => !isRunning));
  const isAt = (point: { x: number; y: number }): boolean => distance(point, { x: pikachu.x, y: pikachu.y - 12 }) < REACH;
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
    r.hint = isHeld ? null : { x: pikachu.x, y: pikachu.y - 34 };
    sparks.opacity = isHeld ? 0.75 + charge * 0.25 : Math.max(0, (sparks.opacity ?? 0) - r.dt * 4);
    // Il se concentre : les pattes au sol, il tremble de plus en plus.
    pikachu.x = home.x + (isHeld ? (Math.floor(world.time * 26) % 2 === 0 ? 0.5 : -0.5) * (0.6 + charge) : 0);
    if (isHeld) {
      pikachu.face({ x: pikachu.x, y: pikachu.y + 40 });
      crackle -= r.dt;
      if (crackle <= 0) {
        crackle = CRACKLE;
        world.playSound('thunder', 2.6 + charge, 0.16 + charge * 0.14);
        pikachu.jolt(1.5);
      }
    }
    blink -= r.dt;
    if (blink <= 0) {
      blink = 0.09;
      wheel.isDark = Math.random() > charge * 0.8;
    }
    if (!isHeld && charge === 0 && waited > 3) {
      waited = 0;
      pikachu.face(r.spot(0, 0));
    }
    yield;
  }
  r.grip = r.hint = null;
  pikachu.x = home.x;
  r.drop(sparks);
  // Le courant saute jusqu'au moyeu.
  const [from, to] = [{ x: pikachu.x, y: pikachu.y - 22 }, r.spot(HUB.x, HUB.y)];
  const arcs = Array.from({ length: ARC.count }, (_, i) => {
    const t = (i + 0.5) / ARC.count;
    return r.prop('spark_arc', { x: from.x + (to.x - from.x) * t, y: from.y + (to.y - from.y) * t + ARC.foot }, { angle: Math.atan2(to.y - from.y, to.x - from.x), depth: 1e5, frame: i % 3 });
  });
  world.playSound('thunder', 1.5, 0.6);
  pikachu.hop(150);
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
  world.playSound('evolve');
  world.emote(pikachu, 'music', 3);
  // Tout le monde se retourne : elle tourne !
  for (const actor of world.actors) {
    if (distance(actor, pikachu) > CROWD || actor.mood === 'sleep') continue;
    world.emote(actor, 'music');
    actor.hop(120);
  }
  for (const person of people) r.look(person, r.spot(HUB.x, HUB.y));
  yield* r.together(r.jump(father, 2), r.jump(daughter, 3));
  yield* r.wait(0.8);
  yield* r.photograph(people, pikachu, home, 248);
  yield* r.linger(people, pikachu);
}

export const pikachu: Friend = {
  id: 'pikachu',
  name: 'Pikachu',
  place: 'fair',
  level: 1,
  anchor: 'fair_wheel',
  room: { x: -84, y: 8, width: 170, height: 52 },
  view: { x: 0, y: -40 },
  call: 'C’est Pikachu, l’ami de papi ! La grande roue est en panne : appuyez longtemps sur lui.',
  // L'enfant d'à côté d'abord : jamais deux rencontres à la fois.
  canCome: (world, { agenda }) => isOutdoorsy(world, [8, 22]) && agenda.hasBall,
  play,
};
