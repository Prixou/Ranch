import { distance } from '../../core/math';
import type { Point } from '../../core/types';
import type { Action } from '../../story/acting';
import { FRIENDS, ROWS } from '../../story/cast';
import type { Actor } from '../../world/actor';
import type { Prop } from '../../world/partings';
import { isOutdoorsy, isWinter, type Friend } from './friend';
import type { Reunion } from './reunion';

/** La nappe, devant le grand arbre, le panier dessus, et là où Marill le remplit. */
const CLOTH = { x: -4, y: 98 };
const BASKET = { x: 2, y: 74 };
const DROP = { x: 0, y: 84 };
const PLACES = { mother: { x: -46, y: 62 }, daughter: { x: 40, y: 60 }, marill: { x: -22, y: 104 } };
/** Les baies ont roulé jusque-là. */
const BERRIES: readonly Point[] = [{ x: -92, y: 58 }, { x: 62, y: 34 }, { x: 92, y: 74 }, { x: -58, y: 112 }, { x: 44, y: 118 }];
/** Images de la planche « picnic_basket » : renversé, debout et vide, puis une baie de plus à chaque fois. */
const UPRIGHT = 1;
const PACE = 92;
/** Un doigt vise large : distance où une baie se laisse toucher, en pixels. */
const REACH = 20;
/** L'ouverture du panier, au-dessus de son pied. */
const RIM = 20;
/** Sa queue se dresse plus haut que sa tête, où la baie se pose. */
const TAIL = 10;

interface Berry {
  prop: Prop;
  isCalled: boolean;
}

/** Il porte la baie sur la tête, puis la lance dans le panier. */
function* fetch(r: Reunion, marill: Actor, { prop }: Berry, fill: () => void): Action {
  const { world } = r;
  // Il s'arrête juste avant elle, du côté d'où il vient.
  const away = Math.max(1, distance(marill, prop));
  yield* r.walk(marill, PACE, [{ x: prop.x + ((marill.x - prop.x) / away) * 9, y: prop.y + ((marill.y - prop.y) / away) * 5 + 1 }], true);
  r.look(marill, prop);
  world.playSound('pickup', 1.3, 0.7);
  const from = { x: prop.x, y: prop.y };
  yield* r.during(0.22, (t) => Object.assign(prop, { x: from.x + (marill.x - from.x) * t, y: from.y + (marill.y + 0.5 - from.y) * t, z: (world.headHeight(marill) - TAIL) * t + 14 * t * (1 - t) }));
  let isCarried = true;
  prop.shadow = 0;
  r.aside(r.carry(marill, prop, () => isCarried, -TAIL));
  yield* r.walk(marill, PACE, [r.spot(DROP.x, DROP.y)], true);
  isCarried = false;
  const basket = r.spot(BASKET.x, BASKET.y);
  marill.face(basket);
  const start = { x: prop.x, y: prop.y, z: prop.z };
  yield* r.during(0.3, (t) => Object.assign(prop, { x: start.x + (basket.x - start.x) * t, y: start.y + (basket.y + 1 - start.y) * t, z: start.z + (RIM - start.z) * t + 60 * t * (1 - t) }));
  r.drop(prop);
  world.playSound('drop', 1.5, 0.6);
  fill();
}

function* play(r: Reunion): Action {
  const { world } = r;
  const center = r.spot(CLOTH.x, CLOTH.y + 6);
  r.put('picnic_spread', r.spot(CLOTH.x, CLOTH.y));
  const basket = r.put('picnic_basket', r.spot(BASKET.x, BASKET.y), { frame: 0 });
  const mother = r.person(ROWS.marillHome, r.spot(PLACES.mother.x, PLACES.mother.y), 2);
  const daughter = r.person(ROWS.marillHome + 1, r.spot(PLACES.daughter.x, PLACES.daughter.y), 6);
  const people = [mother, daughter];
  const marill = r.friend(FRIENDS.marill, r.spot(PLACES.marill.x, PLACES.marill.y), basket);
  const { foods } = r.game.content.items;
  const berries = BERRIES.map(({ x, y }, i): Berry => ({ prop: r.prop(foods[i % 2]!, r.spot(x, y), { frame: 0, shadow: 5 }), isCalled: false }));
  yield;

  let isGoing = true;
  const left = (): Berry[] => berries.filter(({ isCalled }) => !isCalled);
  for (const person of people) r.aside(r.fidget(person, () => left()[0]?.prop ?? marill, () => isGoing));
  const at = (point: Point): Berry | undefined => left().filter(({ prop }) => distance(prop, { x: point.x, y: point.y + 5 }) < REACH).sort((a, b) => distance(a.prop, point) - distance(b.prop, point))[0];
  const called: Berry[] = [];
  r.grip = {
    isAt: (point) => at(point) !== undefined,
    press: (point) => {
      const berry = at(point);
      if (!berry) return false;
      berry.isCalled = true;
      called.push(berry);
      world.playSound('pet', 1.4, 0.7);
      r.aside(r.during(0.3, (t) => (berry.prop.z = berry.prop.shadow ? 26 * t * (1 - t) : berry.prop.z)));
      return true;
    },
  };
  // Le « ! » passe d'une baie à l'autre, même pendant qu'il court : on sait toujours laquelle il reste à montrer.
  r.aside(
    (function* (): Action {
      while (isGoing) {
        const [next] = left();
        r.hint = next ? { x: next.prop.x, y: next.prop.y - 14 } : null;
        yield;
      }
    })(),
  );
  let mood = 1;
  for (let filled = 0; filled < berries.length; ) {
    const goal = left()[0]?.prop;
    const berry = called.shift();
    if (!berry) {
      mood -= r.dt;
      if (mood < 0) {
        mood = 2.4;
        if (goal) marill.face(goal);
        world.emote(marill, filled === 0 ? 'tear' : 'music');
      }
      yield;
      continue;
    }
    if (basket.frame === 0) {
      // Au premier coup de main, on redresse le panier.
      mother.direction8 = 2;
      basket.rustle = 0.35;
      basket.frame = UPRIGHT;
      world.playSound('drop', 0.9);
      r.puff({ x: basket.x, y: basket.y + 2 }, 0.5);
    }
    yield* fetch(r, marill, berry, () => {
      filled++;
      basket.frame = UPRIGHT + filled;
      basket.rustle = 0.2;
      world.emote(marill, 'music');
    });
  }
  isGoing = false;
  r.grip = r.hint = null;
  world.playSound('evolve');
  world.emote(marill, 'heart', 4);
  marill.hop(150);
  yield* r.together(r.jump(mother, 2), r.jump(daughter, 3));
  yield* r.walk(marill, 70, [r.spot(PLACES.marill.x + 24, PLACES.marill.y + 4)], true);
  yield* r.photograph(people, marill, center);
  yield* r.linger(people, marill);
}

export const marill: Friend = {
  id: 'marill',
  name: 'Marill',
  place: 'forest',
  level: 2,
  anchor: 'great_tree',
  room: { x: -112, y: 26, width: 224, height: 100 },
  view: { x: 0, y: 60 },
  call: 'C’est Marill, l’ami de papi ! Son goûter a roulé partout : touchez les baies, il les rapporte.',
  canCome: (world) => isOutdoorsy(world) && !isWinter(world),
  play,
};
