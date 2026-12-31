import { randomBetween } from '../core/math';
import type { Point } from '../core/types';
import type { Action } from '../story/acting';
import type { Backstage, Script } from './backstage';
import { passing } from './ranch';

const [MOUSE, SPIDER] = ['grelot', 'plic'] as const;
const PIXELS = ['#8ef0ff', '#ff8ad8', '#fff4a8', '#ffffff'] as const;
/** Un tapis poussé de moins que ça n'a rien découvert. */
const SHIFT = 24;
const RUG = /rug/;

/** De temps en temps, l'écran de l'ordinateur clignote tout seul. Il a une souris, une vraie. */
function* mouse(stage: Backstage): Action {
  const { carnet, world } = stage;
  yield* stage.wait(randomBetween(6, 14));
  for (;;) {
    const screen = stage.decor('home_computer');
    if (!screen) return;
    let left = 7;
    let isOn = true;
    stage.aside(
      (function* (): Action {
        while (isOn) {
          world.spray({ x: screen.x, y: screen.y + 1 }, 40, PIXELS, { count: 3, power: 42, spread: 12 });
          yield* stage.wait(0.28);
        }
      })(),
    );
    const isTouched = yield* stage.touched(screen, { whilst: () => (left -= stage.dt) > 0 });
    isOn = false;
    if (!isTouched) {
      yield* stage.wait(carnet.has('home.mouse') ? randomBetween(60, 120) : randomBetween(12, 26));
      continue;
    }
    const clerk = yield* passing(stage, MOUSE, { x: screen.x, y: screen.y + 2, z: 30 });
    if (!clerk) return;
    world.playSound('fanfare', 1.6, 0.6);
    world.spray({ x: screen.x, y: screen.y + 2 }, 40, PIXELS, { count: 22, power: 120, spread: 16 });
    const spot = world.terrain.nearestWalkable({ x: screen.x + 6, y: screen.y + 34 });
    yield* stage.together(stage.fade(clerk, 0, 1, 0.3), stage.glide(clerk, { ...spot, z: 0 }, 0.7, 14));
    clerk.perch = null;
    clerk.face({ x: spot.x, y: spot.y + 40 });
    world.emote(clerk, 'surprise');
    carnet.find('home.mouse', { x: spot.x, y: spot.y - 20 });
    yield* stage.wait(2.4);
    world.emote(clerk, 'music', 2);
    yield* stage.wait(0.8);
    yield* stage.together(stage.glide(clerk, { x: screen.x, y: screen.y + 2, z: 30 }, 0.7, 14), stage.fade(clerk, 1, 0, 0.7));
    world.spray({ x: screen.x, y: screen.y + 2 }, 40, PIXELS, { count: 14, power: 90, spread: 12 });
    stage.dismiss(clerk);
    yield* stage.wait(60);
  }
}

/** Le soir, parmi les peluches, il y en a une de trop. */
function* plush(stage: Backstage): Action {
  const { carnet, world } = stage;
  yield* stage.until(() => stage.isTime([18.5, 6.5]), 2);
  const own = world.decor.filter(({ def, own }) => own && def.plush);
  const toy = own[Math.floor(stage.luck(43) * own.length)];
  if (!toy || (carnet.has('home.plush') && stage.luck(47) > 0.4)) return;
  const side = world.terrain.isWalkable(toy.x + 30, toy.y + 4) ? 1 : -1;
  const spot = world.terrain.nearestWalkable({ x: toy.x + side * 30, y: toy.y + 5 });
  const fake = yield* passing(stage, SPIDER, spot);
  if (!fake) return;
  fake.face({ x: spot.x, y: spot.y + 40 });
  yield* stage.touched(fake);
  fake.hop(120);
  world.emote(fake, 'surprise');
  world.playSound('boing', 0.8);
  carnet.find('home.plush', { x: spot.x, y: spot.y - 24 });
  yield* stage.wait(1.8);
  world.emote(fake, 'heart', 3);
  yield* stage.wait(1.4);
  // Démasqué, il préfère aller faire la peluche ailleurs.
  const away = world.terrain.randomWalkable(spot, 90, 180) ?? spot;
  yield* stage.walk(fake, 60, [away]);
  yield* stage.fade(fake, 1, 0, 0.6);
  stage.dismiss(fake);
}

/** Un tapis déplacé, et ce qu'il y avait dessous. */
function* rug(stage: Backstage): Action {
  const { carnet, world } = stage;
  if (carnet.has('home.rug')) return;
  const now = world.decor.filter(({ def, own }) => own && RUG.test(def.id)).map(({ def, x, y }) => ({ id: def.id, x, y }));
  const before = stage.memory.get('rugs') as (Point & { id: string })[] | undefined;
  stage.memory.set('rugs', now);
  const bare = (stage.memory.get('bare') as Point | undefined) ?? before?.find((old) => now.some(({ id }) => id === old.id) && !now.some(({ id, x, y }) => id === old.id && Math.hypot(x - old.x, y - old.y) < SHIFT));
  if (!bare) return;
  stage.memory.set('bare', bare);
  const spot = { x: bare.x + 6, y: bare.y - 10 };
  const coin = stage.prop('tip_coin', { ...spot, z: 0 });
  for (const dx of [-16, 0, 16]) stage.puff({ x: spot.x + dx, y: spot.y + 4, z: 2 }, 0.8, Math.abs(dx) / 200);
  let isLying = true;
  stage.aside(stage.glint(() => ({ ...spot, z: 6 }), () => isLying));
  yield* stage.touched(coin);
  isLying = false;
  world.playSound('pickup', 1.5);
  yield* stage.during(0.35, (t) => (coin.z = 22 * t));
  carnet.find('home.rug', spot);
  yield* stage.fade(coin, 1, 0, 0.3);
  stage.drop(coin);
}

export const HOME: readonly Script[] = [mouse, plush, rug];
