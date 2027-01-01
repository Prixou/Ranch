import { distance, randomBetween } from '../core/math';
import type { Point } from '../core/types';
import { innOf } from '../days/worries/roof';
import type { Game } from '../game';
import type { Action } from '../story/acting';
import { ESCALE } from '../story/cast';
import type { DecorInstance } from '../world/things';
import type { Backstage, Script } from './backstage';

const [OWL, GHOST, FISH, SLEEPER, FOX] = ['plumelune', 'hantise', 'bouffi', 'roupille', 'rouquin'] as const;
const [EARTH, LEAVES, GOLD, WATER] = [
  ['#6b4226', '#8a5a34', '#a8743f'],
  ['#d9f7a0', '#8fd16a', '#fff8d8'],
  ['#fff8d8', '#ffe9a0', '#ffd45c'],
  ['#dff6ff', '#8ed2f6', '#58a8e6'],
] as const;
/** Ce que rapporte le trèfle du jour, une fois que l'on sait qu'il y en a un. */
const CLOVER = 5;

/** Un animal de passage, sorti de nulle part une fois prêt à être dessiné. */
export function* passing(stage: Backstage, speciesId: string, spot: Point & { z?: number }): Action<ReturnType<Backstage['friend']> | null> {
  const species = yield* stage.summon({ speciesId, variant: false });
  if (!species) return null;
  const actor = stage.friend(speciesId, spot);
  if (spot.z) Object.assign(actor, { z: spot.z, perch: spot.z });
  return actor;
}

/** Certains jours seulement ; tant qu'on ne l'a pas trouvé, un peu plus souvent. */
export const isDay = (stage: Backstage, salt: number, note: string, often = 0.7, rare = 0.35): boolean => stage.luck(salt) < (stage.carnet.has(note) ? rare : often);

/** De l'herbe rase, à découvert : rien dessus, et rien qui passe devant. */
function isBare({ world }: Backstage, spot: Point): boolean {
  const { terrain, decor } = world;
  const isGrass = terrain.isWalkable(spot.x, spot.y) && terrain.coverage('path', spot.x, spot.y) < 0.02 && terrain.depthAt(spot.x, spot.y) === 0 && terrain.isLand(spot.x, spot.y);
  return isGrass && !decor.some((one) => distance(one, spot) < 36 || (one.y > spot.y && one.y - spot.y < world.boundsOf(one.def, one).height && Math.abs(one.x - spot.x) < world.boundsOf(one.def, one).width / 2 + 8));
}

/** Un coin d'herbe dans l'enclos, au hasard du jour. */
function meadow(stage: Backstage): Point | null {
  const { terrain, partings } = stage.world;
  const floor = (partings.gate?.y ?? terrain.height) - 70;
  for (let i = 0; i < 60; i++) {
    const spot = { x: 60 + stage.luck(i * 2 + 100) * (terrain.width - 120), y: 190 + stage.luck(i * 2 + 101) * (floor - 190) };
    if (isBare(stage, spot)) return spot;
  }
  return null;
}

/** Cet endroit, ou juste à côté si le joueur y a posé quelque chose. */
function beside(stage: Backstage, spot: Point): Point {
  if (!stage.world.decor.some((one) => one.own && distance(one, spot) < 48)) return spot;
  for (let i = 0; i < 48; i++) {
    const [far, angle] = [48 + Math.floor(i / 8) * 26, (i % 8) * (Math.PI / 4)];
    const near = { x: spot.x + Math.cos(angle) * far, y: spot.y + Math.sin(angle) * far };
    if (isBare(stage, near)) return near;
  }
  return spot;
}

/** Un trèfle à quatre feuilles par jour. */
function* clover(stage: Backstage): Action {
  const { carnet, world, game } = stage;
  for (;;) {
    yield* stage.until(() => !carnet.isDone('clover'), 2);
    const { day } = world.clock;
    const spot = meadow(stage);
    if (!spot) return;
    const leaf = stage.put('clover', spot);
    let isThere = true;
    stage.aside(stage.glint(() => ({ ...spot, z: 5 }), () => isThere));
    const isPicked = yield* stage.touched(leaf, { whilst: () => world.clock.day === day });
    isThere = false;
    stage.take(leaf);
    if (!isPicked) continue;
    carnet.tick('clover');
    world.playSound('pickup', 1.5);
    world.spray(spot, 8, LEAVES, { count: 14, power: 80, spread: 8 });
    if (!carnet.find('ranch.clover', spot)) game.tip(CLOVER, spot);
  }
}

/** La nuit, une étoile filante traverse la mare de temps en temps. */
function* fallingStar(stage: Backstage): Action {
  const { carnet, world } = stage;
  const [from, to] = [stage.spot(32.4, 9.6), stage.spot(26.6, 12.9)];
  for (;;) {
    yield* stage.until(() => stage.isTime([22, 5]), 2);
    yield* stage.wait(randomBetween(8, carnet.has('ranch.star') ? 90 : 36));
    if (!stage.isTime([22, 5])) continue;
    const star = stage.prop('pond_star', from, { opacity: 0, depth: from.y - 300 });
    let isCaught = false;
    let isShining = true;
    stage.aside(
      (function* (): Action {
        const isTouched = yield* stage.touched(star, { whilst: () => isShining });
        if (!isTouched) return;
        isCaught = true;
        world.playSound('bell', 1.9, 0.5);
        world.spray(star, 4, GOLD, { count: 18, power: 90, spread: 16 });
        carnet.find('ranch.star', star);
      })(),
    );
    const life = 4.6;
    for (let time = 0; time < life && !isCaught; time += stage.dt) {
      const t = time / life;
      Object.assign(star, { x: from.x + (to.x - from.x) * t, y: from.y + (to.y - from.y) * t, opacity: Math.min(1, t * 6, (1 - t) * 5) });
      if (Math.random() < stage.dt * 9) world.spray({ x: star.x + 8, y: star.y - 6 }, 2, GOLD, { count: 1, power: 14, spread: 6 });
      yield;
    }
    isShining = false;
    stage.drop(star);
  }
}

/** Certaines nuits, Plumelune se pose sur le toit. */
function* owl(stage: Backstage): Action {
  const { world } = stage;
  const isNight = (): boolean => stage.isTime([21.6, 5.6]);
  for (;;) {
    yield* stage.until(() => isNight() && isDay(stage, 7, 'ranch.owl'), 2);
    const inn = innOf(world);
    if (!inn) return;
    const roof = { x: inn.x + 38, y: inn.y + 3, z: 122 };
    const away = { x: inn.x + 420, y: inn.y - 60, z: 260 };
    const bird = yield* passing(stage, OWL, away);
    if (!bird) return;
    bird.mood = 'fly';
    const isUnseen = yield* stage.unseen({ x: roof.x, y: roof.y - roof.z }, 3);
    if (isUnseen) Object.assign(bird, roof);
    else yield* stage.glide(bird, roof, 2.6, 24);
    bird.perch = roof.z;
    bird.face({ x: roof.x - 12, y: roof.y + 30 });
    bird.mood = 'sleep';
    while (isNight()) {
      if (yield* stage.touched(bird, { whilst: isNight })) {
        bird.mood = 'idle';
        world.playSound('rustle', 0.7);
        world.emote(bird, 'surprise');
        bird.hop(90);
        yield* stage.wait(0.7);
        bird.face({ x: roof.x + (Math.random() < 0.5 ? 14 : -14), y: roof.y + 30 });
        stage.carnet.find('ranch.owl', { x: roof.x, y: roof.y - roof.z });
        yield* stage.wait(1.6);
        world.emote(bird, 'zzz', 2);
        bird.mood = 'sleep';
      }
    }
    bird.mood = 'fly';
    bird.perch = null;
    yield* stage.glide(bird, away, 2.4, 10);
    stage.dismiss(bird);
  }
}

/** À quel point Hantise paraît blanche, dans le noir. */
const PALE = 0.55;

/** À minuit, Hantise fait sa ronde. */
function* ghost(stage: Backstage): Action {
  const { world } = stage;
  const isLate = (): boolean => stage.isTime([0, 1]);
  for (;;) {
    yield* stage.until(isLate, 1);
    const { gate } = world.partings;
    const inn = innOf(world);
    if (!gate || !inn) return;
    const round = [{ x: gate.x - 6, y: gate.y - 34 }, { x: gate.x - 150, y: gate.y - 90 }, { x: inn.x + 96, y: inn.y + 128 }, { x: inn.x + 6, y: inn.y + 30 }, { x: inn.x + 190, y: inn.y + 60 }, { x: gate.x + 120, y: gate.y - 210 }, { x: gate.x + 30, y: gate.y - 60 }];
    const spirit = yield* passing(stage, GHOST, { ...round[0]!, z: 14 });
    if (!spirit) return;
    spirit.mood = 'fly';
    let isDone = false;
    stage.aside(
      (function* (): Action {
        while (yield* stage.touched(spirit, { whilst: () => !isDone })) {
          world.emote(spirit, 'surprise');
          world.playSound('boing', 0.6, 0.6);
          stage.carnet.find('ranch.ghost', spirit);
          yield* stage.wait(1);
        }
      })(),
    );
    // Toute pâle, jusqu'à ce qu'on la reconnaisse.
    stage.aside(
      (function* (): Action {
        for (; !isDone && !stage.carnet.has('ranch.ghost'); yield) spirit.glow = PALE;
      })(),
    );
    yield* stage.fade(spirit, 0, 0.82, 1.4);
    for (let i = 1; isLate(); i++) {
      yield* stage.walk(spirit, 58, [round[i % round.length]!], true);
      yield* stage.wait(0.7);
      if (i % 3 === 0) world.emote(spirit, 'music');
    }
    isDone = true;
    yield* stage.fade(spirit, 0.82, 0, 1.4);
    stage.dismiss(spirit);
  }
}

/** Certains matins, Bouffi s'entraîne dans la mare. */
function* splash(stage: Backstage): Action {
  const { world } = stage;
  const isMorning = (): boolean => stage.isTime([7, 11.5]);
  for (;;) {
    yield* stage.until(() => isMorning() && isDay(stage, 11, 'ranch.splash'), 2);
    const spot = stage.spot(30.6, 12.2);
    const fish = yield* passing(stage, FISH, spot);
    if (!fish) return;
    fish.opacity = 0;
    fish.face({ x: spot.x + 12, y: spot.y + 24 });
    let seen = 0;
    let isLeaping = false;
    const leap = function* (): Action {
      isLeaping = true;
      world.spray(spot, 3, WATER, { count: 12, power: 95, spread: 12 });
      world.playSound('splash', 1.3, stage.isInView(spot) ? 0.45 : 0);
      fish.opacity = undefined;
      fish.hop(170);
      while (!fish.isGrounded || fish.vz > 0) yield;
      world.spray(spot, 3, WATER, { count: 9, power: 70, spread: 14 });
      isLeaping = false;
    };
    stage.aside(stage.fade(fish, 0, 1, 0.8));
    // Il s'entraîne, qu'on le regarde ou non.
    stage.aside(
      (function* (): Action {
        while (isMorning()) {
          yield* stage.wait(randomBetween(2.4, 5));
          if (!isLeaping && isMorning()) yield* leap();
        }
      })(),
    );
    while (yield* stage.touched(fish, { whilst: isMorning })) {
      if (isLeaping) while (isLeaping) yield;
      else yield* leap();
      seen++;
      world.emote(fish, seen === 3 ? 'heart' : 'music', seen === 3 ? 3 : 1);
      if (seen >= 3) stage.carnet.find('ranch.splash', spot);
    }
    while (isLeaping) yield;
    yield* stage.fade(fish, 1, 0, 0.8);
    stage.dismiss(fish);
  }
}

/** Certains jours, Roupille dort au bord du chemin, dehors. */
function* nap(stage: Backstage): Action {
  const { world } = stage;
  const isAfternoon = (): boolean => stage.isTime([12.5, 18.5]);
  for (;;) {
    yield* stage.until(() => isAfternoon() && isDay(stage, 17, 'ranch.nap', 0.6, 0.3), 2);
    const spot = stage.spot(21.6, 26.1);
    const beast = yield* passing(stage, SLEEPER, { x: world.terrain.width + 80, y: spot.y + 6 });
    if (!beast) return;
    yield* stage.settle(beast, [{ x: spot.x + 60, y: spot.y + 4 }], spot, 62);
    beast.face({ x: spot.x - 14, y: spot.y + 26 });
    yield* stage.wait(0.4);
    beast.mood = 'sleep';
    let [touches, snore] = [0, 0];
    while (isAfternoon()) {
      const isTouched = yield* stage.touched(beast, { whilst: () => isAfternoon() && (snore += stage.dt) < 6 });
      if (!isTouched) {
        snore = 0;
        world.emote(beast, 'zzz');
        continue;
      }
      touches++;
      beast.jolt(4);
      world.playSound('boing', 0.5, 0.7);
      world.emote(beast, 'zzz', 2);
      yield* stage.wait(0.5);
      if (touches % 3 !== 0) continue;
      // Il se lève, regarde les fleurs d'un côté, puis de l'autre, et reprend où il en était.
      beast.mood = 'idle';
      beast.hop(60);
      for (const side of [-60, 60]) {
        yield* stage.wait(0.7);
        beast.face({ x: spot.x + side, y: spot.y + 26 });
      }
      yield* stage.wait(0.7);
      beast.face({ x: spot.x + (touches % 2 === 0 ? -14 : 14), y: spot.y + 26 });
      beast.mood = 'sleep';
      world.emote(beast, 'zzz', 3);
      stage.carnet.find('ranch.nap', { x: spot.x, y: spot.y - 20 });
    }
    beast.mood = 'idle';
    if (!(yield* stage.unseen(spot, 3))) yield* stage.walk(beast, 62, [{ x: spot.x + 60, y: spot.y + 4 }, { x: world.terrain.width + 80, y: spot.y + 6 }], true);
    stage.dismiss(beast);
  }
}

/** Les lanternes du chemin s'éteignent d'un doigt ; toutes éteintes, le ciel se voit dans la mare. */
function* lanterns(stage: Backstage): Action {
  const { world, carnet } = stage;
  // Celles d'origine : les lanternes que l'on a posées soi-même restent allumées.
  const all = world.decor.filter(({ def, own }) => def.id === 'lantern' && !own);
  const isDark = (): boolean => stage.isTime([20.8, 5.6]);
  if (all.length < 4) return;
  const flick = function* (lamp: DecorInstance): Action {
    for (;;) {
      yield* stage.until(isDark, 2);
      if (!(yield* stage.touched(lamp, { whilst: isDark }))) {
        lamp.isDark = false;
        continue;
      }
      lamp.isDark = !lamp.isDark;
      lamp.rustle = 0.2;
      world.playSound('creak', 1.7, 0.6);
    }
  };
  for (const lamp of all) stage.aside(flick(lamp));
  for (;;) {
    yield* stage.until(() => isDark() && all.every((lamp) => lamp.isDark), 0.4);
    yield* stage.wait(0.8);
    if (!carnet.has('ranch.lanterns')) {
      world.playSound('bell', 1.6, 0.5);
      carnet.find('ranch.lanterns', stage.spot(29.7, 11));
    }
    // Des étoiles dans l'eau, tant que tout reste éteint.
    while (isDark() && all.every((lamp) => lamp.isDark)) {
      const spot = stage.spot(26.4 + Math.random() * 6, 9.4 + Math.random() * 4);
      if (world.terrain.depthAt(spot.x, spot.y) > 0.5) stage.aside(twinkle(stage, spot));
      yield* stage.wait(0.16);
    }
  }
}

function* twinkle(stage: Backstage, spot: Point): Action {
  const star = stage.prop('pond_star', spot, { frame: 0, opacity: 0, depth: spot.y - 300 });
  yield* stage.during(1.1, (t) => (star.opacity = t * 0.9));
  yield* stage.wait(randomBetween(1.5, 4));
  yield* stage.during(1.1, (t) => (star.opacity = 0.9 * (1 - t)));
  stage.drop(star);
}

/** Haut, haut, bas, bas… : tout le ranch saute de joie. */
export function playFormula(game: Game): void {
  const { world, carnet } = game;
  if (game.scene !== game) return;
  world.playSound('fanfare', 1.3);
  for (const [i, actor] of world.actors.entries()) {
    if (actor.isAloft) continue;
    actor.hop(150 + (i % 4) * 25);
    world.emote(actor, i % 2 === 0 ? 'music' : 'heart', 2);
  }
  const { x, y, width, height } = game.renderer.camera.visibleArea();
  carnet.find('ranch.code', { x: x + width / 2, y: y + height / 2 });
}

/** Dix petits coups sur le panneau du ranch valent la vieille formule. */
function* knock(stage: Backstage): Action {
  const sign = stage.decor('sign');
  if (!sign) return;
  let [count, last] = [0, 0];
  for (;;) {
    yield* stage.touched(sign);
    count = stage.time - last < 1.6 ? count + 1 : 1;
    last = stage.time;
    sign.rustle = 0.25;
    stage.world.playSound('creak', 0.9 + count * 0.07, 0.4);
    if (count >= 10) {
      count = 0;
      playFormula(stage.game);
    }
  }
}

/** Les trésors de Nuance : un petit tas de terre, trois coups, et ce qu'il y avait enterré. */
const TREASURES = [
  { id: 'papi.buttons', x: 24.1, y: 13.6, find: 0 },
  { id: 'papi.slipper', x: 3.3, y: 7.4, find: 1 },
  { id: 'papi.photo', x: 27.05, y: 25.05, find: 2 },
] as const;

function* dig(stage: Backstage, { id, x, y, find }: (typeof TREASURES)[number]): Action {
  const { carnet, world, game } = stage;
  // Un trésor après l'autre, et à son niveau.
  yield* stage.until(() => carnet.nextOf('papi') === id && carnet.folk.some((page) => page.id === 'papi' && carnet.riddles(page).length > 0), 2);
  const spot = beside(stage, stage.spot(x, y));
  if (stage.isInView(spot)) yield* stage.unseen(spot, 20);
  const mound = stage.put('nuance_mound', spot, { frame: 0 });
  let isHidden = true;
  stage.aside(stage.glint(() => ({ ...spot, z: 6 }), () => isHidden));
  for (let depth = 1; depth <= 3; depth++) {
    yield* stage.touched(mound);
    world.playSound('rustle', 0.6 + depth * 0.1);
    world.spray(spot, 6, EARTH, { count: 12, power: 110, spread: 12 });
    mound.rustle = 0.2;
    mound.frame = depth;
    yield* stage.wait(0.28);
  }
  isHidden = false;
  const found = stage.prop('nuance_finds', { ...spot, y: spot.y + 1, z: 0 }, { frame: find });
  world.playSound('pickup', 1.2);
  yield* stage.during(0.5, (t) => (found.z = 26 * t));
  world.spray(spot, 34, GOLD, { count: 12, power: 60, spread: 16 });
  carnet.find(id, { x: spot.x, y: spot.y - 20 });
  yield* stage.wait(3.2);
  yield* stage.during(0.5, (t) => Object.assign(found, { opacity: 1 - t, z: 26 + 10 * t }));
  stage.drop(found);
  yield* stage.unseen(spot, 60);
  stage.take(mound);
  game.save();
}

/** Le matin, Escale attend dans l'entrée : il a quelque chose sous l'aile. */
function* envelope(stage: Backstage): Action {
  const { carnet, world } = stage;
  const bird = () => world.partings.cast.actors.find(({ record }) => record.speciesId === ESCALE);
  for (;;) {
    yield* stage.until(() => bird() !== undefined && carnet.has('postman.bag'), 0.6);
    const own = bird()!;
    const isHere = (): boolean => world.partings.cast.actors.includes(own);
    while (yield* stage.touched(own, { isPlain: true, whilst: isHere })) {
      world.playSound('pet');
      own.hop(100);
      if (carnet.nextOf('postman') !== 'postman.envelope') {
        world.emote(own, 'heart', 2);
        yield* stage.wait(0.6);
        continue;
      }
      // L'enveloppe dépasse, on la voit un instant, et il la range bien vite.
      const paper = stage.prop('envelope', { x: own.x, y: own.y + 1, z: 12 }, { opacity: 0 });
      yield* stage.during(0.35, (t) => Object.assign(paper, { x: own.x + 15 * t, y: own.y + 1, z: 12 + 12 * t, angle: 0.25 * t, opacity: Math.min(1, t * 3) }));
      world.emote(own, 'surprise');
      carnet.find('postman.envelope', { x: own.x, y: own.y - 20 });
      yield* stage.wait(1.1);
      yield* stage.during(0.3, (t) => Object.assign(paper, { x: own.x + 15 * (1 - t), y: own.y + 1, z: 24 - 12 * t, angle: 0.25 * (1 - t), opacity: Math.min(1, (1 - t) * 3) }));
      stage.drop(paper);
    }
    yield* stage.until(() => !isHere(), 1);
  }
}

/** L'Oberge, derrière la paille : une lanterne, un tout petit client, une pièce ou deux. */
const TINY = ['gommette', 'bille', 'loupiote', 'bourdine', 'plic', 'scorie', 'berceuse', 'etincelle'] as const;
export const OBERGE_NIGHTS = 'oberge';

function* oberge(stage: Backstage): Action {
  const { carnet, world, game } = stage;
  const place = stage.decor('oberge_1', 'oberge_2', 'oberge_3');
  if (!place) return;
  // La clôture passe juste devant : il faut dormir contre la porte pour qu'on voie encore quelque chose.
  const bed = { x: place.x - 3, y: place.y + 4 };
  const [grass, foot] = [{ x: place.x + 98, y: place.y + 58 }, { x: place.x + 16, y: place.y + 54 }];
  const isEvening = (): boolean => stage.isTime([20, 5.5]);
  place.isDark = !carnet.isDone(OBERGE_NIGHTS) || !isEvening();
  const greet = function* (): Action {
    place.rustle = 0.2;
    world.playSound('creak', 1.5, 0.5);
    const next = carnet.nextOf('child');
    if (next === 'child.oberge' || (next === 'child.plan' && place.def.id !== 'oberge_1') || (next === 'child.sign' && place.def.id === 'oberge_3')) carnet.find(next, { x: place.x, y: place.y - 20 });
    yield;
  };
  for (;;) {
    const wasEvening = isEvening();
    if (!(yield* stage.touched(place, { isPlain: true, whilst: () => isEvening() === wasEvening }))) {
      if (!isEvening()) place.isDark = true;
      continue;
    }
    yield* greet();
    if (!isEvening() || !place.isDark || carnet.isDone(OBERGE_NIGHTS) || !carnet.has('child.oberge')) continue;
    // La lanterne s'allume, et quelqu'un la voit de loin.
    place.isDark = false;
    world.playSound('bell', 1.7, 0.6);
    const nights = carnet.tick(OBERGE_NIGHTS);
    game.save();
    yield* stage.wait(1.2);
    // Il sort des hautes herbes, et passe la clôture d'un bond.
    const guest = yield* passing(stage, TINY[nights === 1 ? 0 : Math.floor(stage.luck(23) * TINY.length)]!, grass);
    if (!guest) continue;
    world.playSound('rustle', 1.5, 0.5);
    world.spray(grass, 8, LEAVES, { count: 8, power: 50, spread: 12 });
    stage.aside(stage.fade(guest, 0, 1, 0.5));
    yield* stage.walk(guest, 46, [foot], true);
    yield* stage.glide(guest, { ...bed, z: 0 }, 0.6, 30);
    guest.face({ x: bed.x - 10, y: bed.y + 24 });
    guest.hop(90);
    world.emote(guest, 'heart', 2);
    yield* stage.wait(1.2);
    guest.mood = 'sleep';
    world.emote(guest, 'zzz');
    if (carnet.nextOf('child') === 'child.full') carnet.find('child.full', guest);
    let isTucked = true;
    stage.aside(
      (function* (): Action {
        while (isTucked) {
          yield* stage.wait(randomBetween(7, 12));
          if (isTucked) world.emote(guest, 'zzz');
        }
      })(),
    );
    yield* stage.until(() => !isEvening(), 1);
    isTucked = false;
    guest.mood = 'idle';
    guest.hop(100);
    yield* stage.wait(0.5);
    // Il laisse une pièce ou deux sur le pas de la porte.
    const coins = 1 + Math.floor(stage.luck(29) * 3);
    game.tip(coins, guest);
    world.say(`+${coins}`, guest, 30);
    yield* stage.wait(0.5);
    yield* stage.glide(guest, { ...foot, z: 0 }, 0.6, 30);
    yield* stage.walk(guest, 52, [grass], true);
    yield* stage.fade(guest, 1, 0, 0.4);
    world.spray(grass, 8, LEAVES, { count: 6, power: 40, spread: 12 });
    stage.dismiss(guest);
    place.isDark = true;
  }
}

/** La caisse de sel, contre l'auberge. */
function* salt(stage: Backstage): Action {
  const { carnet, world } = stage;
  const crate = stage.decor('salt_crate');
  if (!crate) return;
  crate.frame = carnet.has('granny.crate') ? 1 : 0;
  for (;;) {
    yield* stage.touched(crate);
    crate.rustle = 0.2;
    world.playSound('creak', 1.1, 0.7);
    if (carnet.nextOf('granny') !== 'granny.crate') continue;
    yield* stage.wait(0.25);
    crate.frame = 1;
    world.playSound('drop', 1.2);
    world.spray({ x: crate.x, y: crate.y }, 20, ['#ffffff', '#f1ead8', '#d8cdb4'], { count: 10, power: 60, spread: 12 });
    carnet.find('granny.crate', { x: crate.x, y: crate.y - 16 });
  }
}

/** La clé de la chambre du fond, posée devant la porte. */
function* doorKey(stage: Backstage): Action {
  const { carnet, world } = stage;
  yield* stage.until(() => carnet.nextOf('merchant') === 'merchant.debt' && carnet.since('merchant.bill') >= 1 && stage.isTime([17, 8]), 2);
  const inn = innOf(world);
  if (!inn) return;
  const spot = { x: inn.x + 20, y: inn.y + 9 };
  yield* stage.unseen(spot, 20);
  const key = stage.prop('inn_key', { ...spot, z: 0 });
  let isLying = true;
  stage.aside(stage.glint(() => ({ ...spot, z: 4 }), () => isLying));
  yield* stage.touched(key);
  isLying = false;
  world.playSound('pickup', 1.5);
  yield* stage.during(0.4, (t) => (key.z = 24 * t));
  world.spray(spot, 26, GOLD, { count: 14, power: 80, spread: 10 });
  carnet.find('merchant.debt', { x: spot.x, y: spot.y - 24 });
  yield* stage.wait(1.8);
  yield* stage.fade(key, 1, 0, 0.4);
  stage.drop(key);
}

/** Au pied des arbres, à l'est, un bout de laine rouge dépasse d'un terrier. */
function* burrow(stage: Backstage): Action {
  const { carnet, world } = stage;
  yield* stage.until(() => carnet.has('launderer.sock'), 3);
  const spot = stage.spot(38.6, 19.4);
  const hole = stage.put('burrow', spot, { frame: carnet.has('launderer.pair') ? 1 : 0 });
  if (carnet.has('launderer.pair')) return;
  let isWaiting = true;
  stage.aside(stage.glint(() => ({ ...spot, z: 10 }), () => isWaiting));
  yield* stage.touched(hole);
  isWaiting = false;
  world.playSound('rustle', 1.2);
  world.spray(spot, 6, EARTH, { count: 10, power: 80, spread: 12 });
  const fox = yield* passing(stage, FOX, { x: spot.x, y: spot.y + 2 });
  hole.frame = 1;
  if (!fox) return void carnet.find('launderer.pair', spot);
  fox.hop(130);
  world.emote(fox, 'surprise');
  const sock = stage.prop('lone_sock', { x: spot.x, y: spot.y + 6, z: 10 });
  yield* stage.wait(0.8);
  yield* stage.walk(fox, 60, [{ x: spot.x - 30, y: spot.y + 16 }], true);
  fox.face({ x: spot.x - 10, y: spot.y + 40 });
  yield* stage.during(0.4, (t) => Object.assign(sock, { y: spot.y + 6 + 8 * t, z: 10 * (1 - t) }));
  world.emote(fox, 'heart', 3);
  carnet.find('launderer.pair', spot);
  yield* stage.wait(3);
  yield* stage.walk(fox, 80, [{ x: spot.x, y: spot.y + 4 }], true);
  yield* stage.fade(fox, 1, 0, 0.25);
  yield* stage.fade(sock, 1, 0, 0.4);
  stage.dismiss(fox);
  stage.drop(sock);
}

export const RANCH: readonly Script[] = [clover, fallingStar, owl, ghost, splash, nap, lanterns, knock, envelope, oberge, salt, doorKey, burrow, ...TREASURES.map((treasure): Script => (stage) => dig(stage, treasure))];
