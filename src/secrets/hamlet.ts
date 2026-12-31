import { randomBetween } from '../core/math';
import type { Point } from '../core/types';
import type { Action } from '../story/acting';
import { FRIENDS, PEPITE, ROWS } from '../story/cast';
import type { DecorInstance } from '../world/things';
import type { Backstage, Script } from './backstage';
import { SHEETS } from './folk';
import { isDay, passing } from './ranch';

const [FIREFLY, BATHER, DAHU] = ['loupiote', 'bulle', 'guingois'] as const;
const [WATER, LEAVES, GOLD] = [
  ['#dff6ff', '#8ed2f6', '#58a8e6'],
  ['#cfe88a', '#8fc45c', '#5f9a44'],
  ['#fff8d8', '#ffe9a0', '#ffd45c'],
] as const;
const PACE = 52;
/** Le potager, d'une récolte à l'autre. */
const BEDS = ['veg_patch', 'veg_patch_2', 'veg_patch_3'] as const;
const HARVEST = 3;
/** La caisse de courgettes, au coin du potager : la mamie travaille juste à côté (src/days/passersby.ts). */
const CRATE = { x: 44, y: 9 } as const;
/** Les nuits passées par des voyageurs à l'auberge (src/secrets/folk.ts, SHEETS). */
export const NIGHTS = 'nights';
/** Elle blanchit les draps de l'auberge : chaque séjour rapporte un peu plus. */
export const CLEAN_SHEETS = 1.1;
/** Les anciennes parties n'ont compté que les arrivées. */
const nightsOf = ({ carnet, agenda }: Backstage['game']): number => Math.max(carnet.count(NIGHTS), agenda.timesOf('guest'));
/** Les tours du monde de la marcheuse : un caillou à chaque fois. */
export const TOURS = 'tours';
const PEBBLES = 5;

/** La salière, sur le rebord de la fenêtre. */
function* shaker(stage: Backstage): Action {
  const { carnet, world } = stage;
  const house = stage.decor('hamlet_child');
  if (!house) return;
  const sill = 21;
  const pot = stage.prop('salt_shaker', { x: house.x + 38, y: house.y + 1, z: sill });
  for (;;) {
    yield* stage.touched(pot);
    world.playSound('pickup', 1.7, 0.5);
    yield* stage.during(0.28, (t) => (pot.z = sill + 7 * 4 * t * (1 - t)));
    pot.z = sill;
    if (carnet.nextOf('granny') === 'granny.salt') carnet.find('granny.salt', { x: pot.x, y: pot.y - sill });
  }
}

/** Le potager s'arrose d'un doigt, une fois par jour ; tous les trois arrosages, la récolte est pour tout le monde. */
function* patch(stage: Backstage): Action {
  const { carnet, world, game } = stage;
  const bed = stage.decor(...BEDS);
  if (!bed) return;
  const grown = (): number => carnet.count('water') % HARVEST;
  if (bed.def.id !== BEDS[grown()]) stage.become(bed, BEDS[grown()]!);
  let crate: DecorInstance | null = carnet.isDone('water') && grown() === 0 ? stage.put('courgette_crate', { x: bed.x + CRATE.x, y: bed.y + CRATE.y }) : null;
  for (;;) {
    const { day } = world.clock;
    if (!(yield* stage.touched(bed, { isPlain: true, whilst: () => world.clock.day === day }))) {
      if (crate) stage.take(crate);
      crate = null;
      continue;
    }
    bed.rustle = 0.3;
    world.playSound('rustle', 1.2, 0.6);
    if (carnet.isDone('water')) {
      world.spray(bed, 14, LEAVES, { count: 6, power: 40, spread: 34 });
      continue;
    }
    // L'arrosoir passe au-dessus des rangs.
    const times = carnet.tick('water');
    game.save();
    const can = stage.prop('works_can', { x: bed.x - 40, y: bed.y + 2, z: 34 }, { frame: 0, opacity: 0, depth: bed.y + 30 });
    world.playSound('rain', 1.4, 0.5);
    yield* stage.during(1.9, (t) => {
      Object.assign(can, { x: bed.x - 40 + 66 * t, opacity: Math.min(1, t * 8, (1 - t) * 8), angle: 0.5 * Math.min(1, t * 5) });
      if (t > 0.12 && Math.random() < 0.7) world.spray({ x: can.x + 14, y: bed.y }, 26, WATER, { count: 1, power: 24, spread: 5 });
    });
    stage.drop(can);
    bed.rustle = 0.5;
    world.spray(bed, 16, LEAVES, { count: 16, power: 60, spread: 38 });
    stage.become(bed, BEDS[grown()]!);
    world.playSound('fanfare', 1.5, 0.4);
    if (times % HARVEST !== 0) continue;
    // Trois arrosages : une caisse de courgettes, et tout le ranch se régale.
    const corner = { x: bed.x + CRATE.x, y: bed.y + CRATE.y };
    for (const dx of [-14, 0, 14]) stage.puff({ x: corner.x + dx, y: corner.y + 1, z: 4 }, 0.6, Math.abs(dx) / 200);
    yield* stage.wait(0.2);
    crate = stage.put('courgette_crate', corner);
    game.cheer(2);
    const granny = world.roadside.people.find(({ row }) => row === ROWS.granny);
    if (granny) world.emoteAt(granny, 44, 'heart', 3);
    world.emoteAt(corner, 24, 'heart', 3);
    game.events.emit('told', { by: 'granny', text: 'Une caisse de courgettes pour tout le ranch ! Chacun en a repris, et chacun est un peu plus heureux.' });
  }
}

/** L'étal s'ouvre d'un doigt, comme celui qui le tient. */
function* stall(stage: Backstage): Action {
  const { world } = stage;
  for (;;) {
    yield* stage.until(() => stage.decor('market_stall_open') !== undefined, 0.1);
    const shop = stage.decor('market_stall_open')!;
    const isOpen = (): boolean => shop.def.id === 'market_stall_open' && world.decor.includes(shop);
    while (yield* stage.touched(shop, { isPlain: true, whilst: isOpen })) {
      const merchant = world.roadside.people.find(({ row }) => row === ROWS.merchant);
      if (merchant) stage.hail(merchant);
      yield* stage.wait(0.4);
    }
    yield* stage.wait(1);
  }
}

/** Pépite compte la caisse, puis propose une partie de pile ou face. */
function* clerk(stage: Backstage): Action {
  const { carnet, world, game } = stage;
  const own = () => world.roadside.actors.find(({ record }) => record.speciesId === PEPITE);
  for (;;) {
    yield* stage.until(() => own() !== undefined, 0.1);
    const paw = own()!;
    const isHere = (): boolean => world.roadside.actors.includes(paw);
    while (yield* stage.touched(paw, { isPlain: true, whilst: isHere })) {
      paw.hop(110);
      world.playSound('pickup', 1.4);
      const coin = stage.prop('toss_coin', { x: paw.x + 4, y: paw.y + 1, z: 22 }, { frame: 0 });
      yield* stage.during(0.7, (t) => Object.assign(coin, { z: 22 + 34 * 4 * t * (1 - t), frame: Math.floor(t * 12) % 4 }));
      stage.drop(coin);
      if (carnet.find('pepite.till', { x: paw.x, y: paw.y - 20 })) {
        yield* stage.wait(0.6);
        continue;
      }
      // En chemin, il ne joue pas : il suit son étal.
      if (stage.decor('market_stall_open')) game.events.emit('tossOpened', undefined);
      yield* stage.wait(0.6);
    }
  }
}

/** Certains soirs, un ballon masqué se pose derrière la haie. Pépite met ses pièces à l'abri, et regarde ailleurs. */
function* balloon(stage: Backstage): Action {
  const { carnet, world } = stage;
  const isEvening = (): boolean => stage.isTime([16.5, 18.2]);
  yield* stage.until(() => carnet.nextOf('pepite') === 'pepite.balloon' && isEvening() && stage.luck(31) < 0.65, 2);
  const spot = stage.spot(24.65, 33.05);
  const sky = { x: spot.x + 260, y: spot.y - 40, z: 420 };
  const ship = stage.prop('masked_balloon', sky, { depth: spot.y });
  yield* stage.glide(ship, { ...spot, z: 0 }, stage.isInView(spot) ? 7 : 0.1);
  let isLeaving = false;
  stage.aside(
    (function* (): Action {
      for (let t = 0; !isLeaving; t += stage.dt) {
        Object.assign(ship, { z: 2 + Math.sin(t * 1.3) * 2, angle: Math.sin(t * 0.9) * 0.025 });
        yield;
      }
    })(),
  );
  const isTouched = yield* stage.touched(ship, { whilst: isEvening });
  isLeaving = true;
  const paw = world.roadside.actors.find(({ record }) => record.speciesId === PEPITE);
  if (isTouched) {
    world.playSound('boing', 0.8);
    if (paw) {
      stage.look(paw, ship);
      paw.hop(150);
      world.emote(paw, 'surprise');
    }
    yield* stage.during(0.9, (t) => (ship.angle = Math.sin(t * 26) * 0.12 * (1 - t)));
    if (paw) stage.look(paw, { x: paw.x - 30, y: paw.y + 20 });
  }
  ship.depth = 1e5;
  world.playSound('wind', 1.2, 0.5);
  yield* stage.glide(ship, { x: spot.x + 210, y: spot.y - 60, z: isTouched ? 560 : 420 }, isTouched ? 3.4 : 7);
  stage.drop(ship);
  if (!isTouched) return;
  const star = stage.prop('pond_star', { x: spot.x + 214, y: spot.y - 60, z: 566 }, { depth: 1e5 });
  world.playSound('bell', 2.1, 0.5);
  world.spray(star, star.z, GOLD, { count: 12, power: 70, spread: 6 });
  carnet.find('pepite.balloon', { x: spot.x, y: spot.y - 40 });
  yield* stage.fade(star, 1, 0, 1.4);
  stage.drop(star);
}

/** Une corde à linge toute seule ; puis, quand l'auberge a fait assez de nuits, des draps, et quelqu'un pour les étendre. */
function* washing(stage: Backstage): Action {
  const { carnet, world, game } = stage;
  const line = stage.decor('hamlet_line');
  if (!line) return;
  stage.aside(
    (function* (): Action {
      for (;;) {
        yield* stage.touched(line);
        line.rustle = 0.4;
        world.playSound('creak', 1.6, 0.5);
        carnet.find('launderer.pole', { x: line.x, y: line.y - 30 });
      }
    })(),
  );
  yield* stage.until(() => carnet.has('launderer.pole') && nightsOf(game) >= SHEETS && stage.isTime([8.2, 15]) && game.isCalm, 2);
  const house = stage.decor('hamlet_thatch_empty');
  if (!house) return;
  // Elle arrive par la route, un panier à la main, et s'arrête devant la chaumière.
  const lane = house.y + 27;
  const door = { x: house.x + 19, y: house.y - 5 };
  const step = { x: door.x, y: house.y + 13 };
  const someone = stage.person(ROWS.launderer, { x: world.terrain.width + 44, y: lane }, 6);
  const basket = stage.prop('laundry_basket', { ...someone, z: 10 });
  let isCarrying = true;
  stage.aside(stage.hold(someone, basket, 9, () => isCarrying, -1));
  // De dos, elle le porte devant elle : on n'en voit que ce qui dépasse.
  stage.aside(
    (function* (): Action {
      while (isCarrying) {
        if (someone.direction8 > 2 && someone.direction8 < 6) basket.depth = someone.y - 0.5;
        yield;
      }
    })(),
  );
  stage.show({ x: house.x + 60, y: house.y - 40 });
  yield* stage.walk(someone, PACE, [{ x: step.x, y: lane }, step], true);
  yield* stage.turn(someone, 4, 0.3);
  yield* stage.wait(0.9);
  world.emoteAt(someone, 44, 'heart', 3);
  yield* stage.wait(0.8);
  yield* stage.walk(someone, PACE, [door], true);
  yield* stage.together(stage.fade(someone, 1, 0, 0.3), stage.fade(basket, 1, 0, 0.3));
  isCarrying = false;
  stage.dismiss(someone);
  stage.drop(basket);
  // Les volets s'ouvrent, la cheminée fume.
  world.playSound('creak', 0.9);
  for (const [dx, z] of [[-40, 10], [-14, 30], [12, 12], [38, 24]] as const) stage.puff({ x: house.x + dx, y: house.y + 3, z }, 0.9, Math.abs(dx) / 220);
  yield* stage.wait(0.35);
  world.playSound('fanfare', 1.1, 0.6);
  carnet.find('launderer.home', { x: house.x, y: house.y - 60 });
  game.moveIn(ROWS.launderer);
}

/** Sur la corde de la lavandière, une chaussette sans sa sœur ; puis les deux, et une troisième toute petite. */
function* socks(stage: Backstage): Action {
  const { carnet, world } = stage;
  const line = stage.decor('hamlet_washing');
  if (!line) return;
  const isPair = (): boolean => carnet.has('launderer.pair');
  const sock = stage.prop('lone_sock', { x: line.x + 61, y: line.y + 1, z: 21 }, { frame: 0 });
  const others = [
    stage.prop('lone_sock', { x: line.x + 50, y: line.y + 1, z: 21 }, { frame: 0, opacity: 0 }),
    stage.prop('lone_sock', { x: line.x - 62, y: line.y + 1, z: 24 }, { frame: 1, opacity: 0 }),
  ];
  stage.aside(
    (function* (): Action {
      for (let t = 0; ; t += stage.dt) {
        for (const [i, one] of [sock, ...others].entries()) one.angle = Math.sin(t * 1.7 + i) * 0.09;
        yield;
      }
    })(),
  );
  stage.aside(
    (function* (): Action {
      yield* stage.until(isPair, 1);
      for (const one of others) one.opacity = undefined;
    })(),
  );
  for (;;) {
    yield* stage.touched(sock);
    world.playSound('rustle', 1.5, 0.5);
    world.spray(sock, 26, GOLD, { count: 5, power: 34, spread: 6 });
    if (carnet.nextOf('launderer') === 'launderer.sock') carnet.find('launderer.sock', { x: sock.x, y: sock.y - 26 });
  }
}

/** Au pied du poteau, un caillou par tour du monde ; et tout en haut, une flèche de trop. */
function* post(stage: Backstage): Action {
  const { carnet, world } = stage;
  const pole = stage.decor('signpost');
  if (!pole) return;
  const pile = stage.prop('pebbles', { x: pole.x + 19, y: pole.y + 5, z: 0 }, { frame: 0, opacity: 0 });
  const heap = function* (): Action {
    for (;;) {
      const tours = carnet.count(TOURS);
      Object.assign(pile, { frame: Math.max(0, Math.min(PEBBLES, tours) - 1), opacity: tours > 0 ? undefined : 0 });
      if (tours === 0) {
        yield* stage.until(() => carnet.count(TOURS) > 0, 2);
        continue;
      }
      if (!(yield* stage.touched(pile, { whilst: () => carnet.count(TOURS) === tours }))) continue;
      world.playSound('drop', 1.7, 0.4);
      if (carnet.nextOf('walker') === 'walker.stones') carnet.find('walker.stones', pile);
    }
  };
  stage.aside(heap());
  for (;;) {
    yield* stage.touched(pole);
    pole.rustle = 0.3;
    world.playSound('creak', 1.3, 0.6);
    carnet.find('hamlet.sign', { x: pole.x, y: pole.y - 40 });
  }
}

/** Une page, coincée dans la girouette de la tour. */
function* vane(stage: Backstage): Action {
  const { carnet, world } = stage;
  yield* stage.until(() => carnet.nextOf('reader') === 'reader.vane', 2);
  const tower = stage.decor('hamlet_tower_empty', 'hamlet_tower');
  if (!tower) return;
  const top = 128;
  const page = stage.prop('torn_page', { x: tower.x - 1, y: tower.y + 2, z: top });
  let isStuck = true;
  stage.aside(
    (function* (): Action {
      for (let t = 0; isStuck; t += stage.dt) {
        page.angle = Math.sin(t * 5) * 0.16 + Math.sin(t * 1.3) * 0.2;
        yield;
      }
    })(),
  );
  yield* stage.touched(page);
  isStuck = false;
  world.playSound('rustle', 1.4);
  // Elle tombe comme une feuille.
  const from = page.x;
  yield* stage.during(2.8, (t) => Object.assign(page, { x: from + Math.sin(t * 9) * 20 * (1 - t * 0.4) + 26 * t, z: top - (top - 4) * t, angle: Math.sin(t * 9 + 1.4) * 0.6 }));
  world.playSound('pickup', 1.4);
  carnet.find('reader.vane', { x: page.x, y: page.y });
  yield* stage.wait(1.4);
  yield* stage.fade(page, 1, 0, 0.5);
  stage.drop(page);
}

/** Le lecteur a rendu les armes : le soir même, la tour s'allume. */
function* moveIn(stage: Backstage): Action {
  const { carnet, world, game } = stage;
  const tower = stage.decor('hamlet_tower_empty');
  if (!tower) return;
  yield* stage.until(() => carnet.has('reader.tower') && stage.isTime([18.5, 8]) && game.isCalm, 2);
  for (const [dx, z] of [[-38, 8], [-12, 34], [14, 14], [36, 40], [0, 70]] as const) stage.puff({ x: tower.x + dx, y: tower.y + 3, z }, 0.9, Math.abs(dx) / 200);
  yield* stage.wait(0.35);
  world.playSound('fanfare', 1.1, 0.6);
  game.moveIn(ROWS.reader);
}

/** Où la petite lumière se promène : à l'étage tant que la tour est vide, puis dans la remise, au-dessus des bûches. */
const HAUNTS = {
  attic: { ends: [-15, 15], z: 58, zone: { x: -34, y: -84, width: 68, height: 40 }, out: { x: -6, z: 40 } },
  shed: { ends: [43, 55], z: 21, zone: { x: 32, y: -50, width: 34, height: 44 }, out: { x: 34, z: 26 } },
} as const;
/** La lampe de `tiny_light` est dessinée à cette hauteur (items.json). */
const LAMP = 56;

/** La nuit, une petite lumière se promène dans la tour. Quand quelqu'un s'y installe, elle se fait plus discrète. */
function* lodger(stage: Backstage): Action {
  const { carnet, world } = stage;
  const isNight = (): boolean => stage.isTime([21, 5.4]);
  for (;;) {
    yield* stage.until(isNight, 2);
    const tower = stage.decor('hamlet_tower_empty', 'hamlet_tower');
    if (!tower) return;
    const { ends, z, zone, out } = tower.def.id === 'hamlet_tower' ? HAUNTS.shed : HAUNTS.attic;
    const [left, right] = [tower.x + ends[0], tower.x + ends[1]];
    const glow = stage.put('tiny_light', { x: left, y: tower.y + 1 + LAMP - 8 - z }, { isDark: false });
    const light = stage.prop('firefly_glow', { x: left, y: tower.y + 1, z });
    let isInside = true;
    stage.aside(
      (function* (): Action {
        for (let i = 1; isInside; i++) {
          yield* stage.wait(randomBetween(1.2, 3));
          const [from, to] = i % 2 === 1 ? [left, right] : [right, left];
          yield* stage.during(0.9, (t) => {
            Object.assign(light, { x: from + (to - from) * t, opacity: Math.abs(t - 0.5) * 2 });
            glow.x = light.x;
          });
        }
      })(),
    );
    const isTouched = yield* stage.touched({ ...zone, x: tower.x + zone.x, y: tower.y + zone.y }, { whilst: () => isNight() && world.decor.includes(tower) });
    isInside = false;
    if (isTouched) {
      const bug = yield* passing(stage, FIREFLY, { x: light.x, y: tower.y + 2, z: z - 6 });
      stage.drop(light);
      if (bug) {
        stage.aside(stage.fade(bug, 0, 1, 0.25));
        yield* stage.glide(bug, { x: tower.x + out.x, y: tower.y + 26, z: out.z }, 0.9, 12);
        bug.face({ x: bug.x, y: bug.y + 30 });
        world.emote(bug, 'heart', 3);
        world.playSound('bell', 1.8, 0.4);
        carnet.find('hamlet.lodger', { x: bug.x, y: bug.y - 40 });
        yield* stage.wait(2.4);
        yield* stage.glide(bug, { x: (left + right) / 2, y: tower.y + 2, z: z - 4 }, 0.9, 12);
        yield* stage.fade(bug, 1, 0, 0.25);
        stage.dismiss(bug);
      }
      yield* stage.wait(20);
    } else stage.drop(light);
    stage.take(glow);
    yield* stage.wait(4);
  }
}

/** Certains jours, l'eau du lavoir fait des bulles. */
function* trough(stage: Backstage): Action {
  const { carnet, world } = stage;
  const isUp = (): boolean => stage.isTime([8, 20]);
  for (;;) {
    yield* stage.until(() => isUp() && isDay(stage, 37, 'hamlet.trough'), 2);
    const basin = stage.decor('village_trough');
    if (!basin) return;
    const pool = { x: basin.x - 17, y: basin.y - 6 };
    let isIn = true;
    stage.aside(
      (function* (): Action {
        while (isIn) {
          world.spray({ x: pool.x + randomBetween(-12, 12), y: basin.y }, 26, WATER, { count: 2, power: 30, spread: 6 });
          yield* stage.wait(randomBetween(0.5, 1.4));
        }
      })(),
    );
    const isTouched = yield* stage.touched(basin, { whilst: isUp });
    isIn = false;
    if (!isTouched) continue;
    const bather = yield* passing(stage, BATHER, { ...pool, z: 12 });
    if (!bather) return;
    world.playSound('splash', 1.4, 0.6);
    world.spray({ x: pool.x, y: basin.y }, 28, WATER, { count: 14, power: 90, spread: 12 });
    bather.face({ x: pool.x + 8, y: pool.y + 30 });
    bather.perch = 20;
    bather.hop(170);
    yield* stage.wait(0.7);
    world.emote(bather, 'heart', 3);
    carnet.find('hamlet.trough', { x: pool.x, y: pool.y - 30 });
    yield* stage.wait(2.6);
    bather.hop(120);
    yield* stage.wait(0.35);
    world.spray({ x: pool.x, y: basin.y }, 26, WATER, { count: 12, power: 80, spread: 10 });
    world.playSound('splash', 1.6, 0.5);
    yield* stage.fade(bather, 1, 0, 0.12);
    stage.dismiss(bather);
    yield* stage.wait(40);
  }
}

/** Un dahu passe. Il a deux pattes plus courtes que les autres : sur le plat, il va en zigzag. */
function* zigzag(stage: Backstage): Action {
  const { carnet, world } = stage;
  yield* stage.wait(randomBetween(15, 40));
  for (;;) {
    yield* stage.until(() => stage.isTime([8, 19]) && stage.luck(41 + Math.floor(world.clock.hour)) < (carnet.has('hamlet.zigzag') ? 0.12 : 0.4), 3);
    const pole = stage.decor('signpost');
    if (!pole) return;
    const { width } = world.terrain;
    const beast = yield* passing(stage, DAHU, { x: width + 40, y: pole.y + 58 });
    if (!beast) return;
    let isGoing = true;
    let isHeld = false;
    stage.aside(
      (function* (): Action {
        while (yield* stage.touched(beast, { whilst: () => isGoing })) {
          isHeld = true;
          Object.assign(beast, { vx: 0, vy: 0 });
          world.emote(beast, 'surprise');
          beast.hop(130);
          yield* stage.wait(0.5);
          const loot = stage.prop('tip_coin', { x: beast.x - 14, y: beast.y + 3, z: 10 });
          world.playSound('pickup', 1.4);
          yield* stage.during(0.3, (t) => (loot.z = 10 * (1 - t)));
          carnet.find('hamlet.zigzag', beast);
          yield* stage.wait(1);
          stage.drop(loot);
          isHeld = false;
        }
      })(),
    );
    const isBlocked = (at: Point): boolean => world.roadside.people.some((who) => Math.abs(who.x - at.x) < 34 && Math.abs(who.y - at.y) < 22 && who.x < at.x);
    let [x, side] = [width + 40, 1];
    while (x > -60) {
      const to = { x: x - 46, y: pole.y + 48 + side * 15 };
      for (;;) {
        const gap = Math.hypot(to.x - beast.x, to.y - beast.y);
        if (gap < 1) break;
        if (isHeld || isBlocked(beast)) {
          Object.assign(beast, { vx: 0, vy: 0 });
          yield;
          continue;
        }
        const move = Math.min(gap, 96 * stage.dt);
        const [dx, dy] = [((to.x - beast.x) / gap) * move, ((to.y - beast.y) / gap) * move];
        Object.assign(beast, { x: beast.x + dx, y: beast.y + dy, vx: dx / stage.dt, vy: dy / stage.dt });
        beast.faceMovement();
        yield;
      }
      [x, side] = [to.x, -side];
    }
    isGoing = false;
    stage.dismiss(beast);
    yield* stage.wait(60);
  }
}

/** Un soir, après la fête, papi revient emprunter du sel. Elle est rentrée depuis un moment : c'est elle qui ouvre. */
function* dinner(stage: Backstage): Action {
  const { carnet, world, game } = stage;
  yield* stage.until(() => carnet.nextOf('granny') === 'granny.shaker' && game.agenda.since('feast', world.clock.day) >= 1 && stage.isTime([19.1, 20.6]) && game.isCalm && !world.roadside.people.some(({ row }) => row === ROWS.granny), 2);
  const house = stage.decor('hamlet_child');
  if (!house) return;
  yield* stage.summon({ speciesId: FRIENDS.nuance, variant: false });
  const lane = house.y + 27;
  const door = { x: house.x - 30, y: house.y - 5 };
  // Il attend à côté du pas de la porte : quand elle ouvre, on la voit.
  const step = { x: door.x - 25, y: house.y + 11 };
  const papi = stage.person(ROWS.retired, { x: world.terrain.width + 44, y: lane }, 6);
  const nuance = stage.friend(FRIENDS.nuance, { x: papi.x + 26, y: lane + 6 });
  let isTogether = true;
  stage.aside(stage.follow(nuance, papi, 25, 150, () => isTogether));
  stage.show({ x: house.x + 40, y: house.y - 30 });
  papi.x = Math.min(papi.x, house.x + 520);
  nuance.x = papi.x + 26;
  yield* stage.walk(papi, 46, [{ x: step.x + 8, y: lane }, step], true);
  yield* stage.turn(papi, 3, 0.4);
  isTogether = false;
  world.playSound('drop', 1.3, 0.6);
  yield* stage.wait(0.9);
  // Elle ouvre, la salière à la main : elle l'attendait.
  const granny = stage.person(ROWS.granny, { x: door.x, y: house.y + 2 }, 0);
  granny.opacity = 0;
  world.playSound('creak', 1.4, 0.5);
  yield* stage.fade(granny, 0, 1, 0.35);
  yield* stage.turn(granny, 7, 0.3);
  const pot = stage.prop('salt_shaker', { x: granny.x + 9, y: granny.y + 1, z: 16 });
  world.emoteAt(granny, 44, 'heart', 2);
  yield* stage.wait(1.1);
  world.emoteAt(papi, 44, 'heart', 3);
  nuance.hop(130);
  yield* stage.wait(1.3);
  carnet.find('granny.shaker', { x: house.x - 20, y: house.y - 40 });
  yield* stage.wait(1.2);
  yield* stage.together(stage.fade(granny, 1, 0, 0.35), stage.fade(pot, 1, 0, 0.35));
  stage.dismiss(granny);
  stage.drop(pot);
  yield* stage.walk(papi, 40, [{ x: door.x, y: house.y + 8 }, door], true);
  yield* stage.fade(papi, 1, 0, 0.35);
  stage.dismiss(papi);
  // Nuance jette un dernier coup d'œil dehors, puis file à table.
  nuance.face({ x: nuance.x + 10, y: nuance.y + 30 });
  yield* stage.wait(0.8);
  yield* stage.walk(nuance, 90, [{ x: door.x, y: house.y + 12 }, door], true);
  yield* stage.fade(nuance, 1, 0, 0.3);
  stage.dismiss(nuance);
  for (let i = 0; i < 5; i++) {
    world.emoteAt({ x: house.x + 30, y: house.y + 2 }, 60, i % 2 === 0 ? 'music' : 'heart', 1);
    yield* stage.wait(2.4);
  }
}

export const HAMLET: readonly Script[] = [shaker, patch, stall, clerk, balloon, washing, socks, post, vane, moveIn, lodger, trough, zigzag, dinner];
