import type { Point } from '../core/types';
import type { Action } from '../story/acting';
import { FRIENDS, ROWS } from '../story/cast';
import type { DecorInstance } from '../world/things';
import type { Backstage, Script } from './backstage';

const PACE = 66;
const TURNS = 3.2;
/** Jours entre deux après-midi de danse. */
const WEEK = 7;
const JOY = 3;
/** La lampe-tempête, allumée hier soir : un voyageur l'a vue de loin (src/days/boarder.ts). */
export const LAMP = 'lamp';

/** De la route jusqu'à cet endroit du ranch, par le portail. */
function wayIn({ world }: Backstage, to: Point): Point[] | null {
  const { gate } = world.partings;
  if (!gate) return null;
  const inside = world.terrain.nearestWalkable({ x: gate.x - 4, y: gate.y - 50 });
  return [{ x: gate.x - 2, y: gate.y + 12 }, inside, ...(world.terrain.findPath(inside, world.terrain.nearestWalkable(to)) ?? []), world.terrain.nearestWalkable(to)];
}

/** La radio joue au ranch : la dame à la canne a reconnu la chanson, et tout le monde danse. */
function* dance(stage: Backstage): Action {
  const { carnet, world, game } = stage;
  const radio = (): DecorInstance | undefined => stage.decor('inn_radio');
  const isDue = (): boolean => (carnet.has('dancer.ball') ? carnet.sinceLast('ball') >= WEEK : carnet.nextOf('dancer') === 'dancer.ball');
  for (;;) {
    yield* stage.until(() => radio() !== undefined && isDue() && stage.isTime([10.5, 16.5]) && game.isCalm && !world.roadside.people.some(({ row }) => row === ROWS.dancer), 2);
    const box = radio()!;
    const floor = world.terrain.nearestWalkable({ x: box.x, y: box.y + 48 });
    const way = wayIn(stage, floor);
    if (!way) return;
    let isPlaying = true;
    stage.aside(
      (function* (): Action {
        while (isPlaying) {
          world.emoteAt(box, 34, 'music', 2);
          yield* stage.wait(1.5);
        }
      })(),
    );
    const { gate } = world.partings;
    const pole = stage.decor('signpost');
    const lane = (pole?.y ?? gate!.y + 330) + 27;
    const lady = stage.person(ROWS.dancer, { x: Math.min(world.terrain.width + 44, gate!.x + 460), y: lane }, 6);
    if (!carnet.has('dancer.ball')) stage.show({ x: box.x, y: box.y });
    yield* stage.walk(lady, PACE, [{ x: gate!.x - 2, y: lane }], true);
    yield* stage.turn(lady, 4, 0.3);
    world.emoteAt(lady, 44, 'surprise');
    yield* stage.wait(0.8);
    yield* stage.walk(lady, PACE * 1.25, way, true);
    yield* stage.turn(lady, 0, 0.3);
    world.emoteAt(lady, 44, 'heart', 3);
    yield* stage.wait(0.6);
    // Un, deux, trois : elle tourne, et tout le monde s'y met.
    const isNew = !carnet.has('dancer.ball');
    let isTold = false;
    const span = isNew ? 34 : 24;
    for (let time = 0, beat = 0; time < span; time += stage.dt) {
      const angle = time * 0.9;
      Object.assign(lady, { x: floor.x + Math.cos(angle) * 26 - 26, y: floor.y + Math.sin(angle) * 12, z: Math.abs(Math.sin(time * TURNS * 2)) * 3, isWalking: true, stride: lady.stride + stage.dt * 44, direction8: Math.floor((time * TURNS) % 8) });
      if (time - beat > 0.55) {
        beat = time;
        for (const actor of world.actors) if (!actor.isAloft && actor.mood !== 'sleep' && Math.hypot(actor.x - floor.x, actor.y - floor.y) < 260 && Math.random() < 0.5) {
          actor.hop(90 + Math.random() * 50);
          if (Math.random() < 0.3) world.emote(actor, 'music');
        }
      }
      if (!isTold && time > 5) {
        isTold = true;
        carnet.tick('ball');
        game.cheer(JOY);
        if (!carnet.find('dancer.ball', { x: lady.x, y: lady.y - 30 })) game.events.emit('told', { by: 'dancer', text: 'La radio joue, et la dame à la canne est venue danser. Tout le ranch a dansé avec elle, et s’en trouve plus heureux.' });
      }
      yield;
    }
    Object.assign(lady, { isWalking: false, stride: 0, z: 0 });
    yield* stage.turn(lady, 0, 0.2);
    world.emoteAt(lady, 44, 'heart', 3);
    yield* stage.wait(1.4);
    isPlaying = false;
    yield* stage.walk(lady, PACE, [...way].reverse(), true);
    yield* stage.walk(lady, PACE, [{ x: gate!.x - 2, y: lane }, { x: -50, y: lane + 16 }], true);
    stage.dismiss(lady);
  }
}

/** La lampe-tempête de l'auberge, posée au ranch : on l'allume le soir, et quelqu'un la voit de loin. */
function* lamp(stage: Backstage): Action {
  const { carnet, world, game } = stage;
  const isNight = (): boolean => stage.isTime([20.4, 5.6]);
  for (;;) {
    const light = stage.decor('inn_stormlamp');
    if (!light) {
      yield* stage.wait(3);
      continue;
    }
    light.isDark = !(carnet.isDone(LAMP) && isNight());
    const wasNight = isNight();
    const isTouched = yield* stage.touched(light, { isPlain: true, whilst: () => isNight() === wasNight && world.decor.includes(light) });
    if (!isTouched || !isNight() || !light.isDark) {
      if (isTouched) {
        light.rustle = 0.2;
        world.playSound('creak', 1.6, 0.5);
      }
      continue;
    }
    light.isDark = false;
    world.playSound('bell', 0.8, 0.6);
    world.spray(light, 34, ['#fff8d8', '#ffd45c', '#ff9d4a'], { count: 12, power: 60, spread: 8 });
    carnet.tick(LAMP);
    game.save();
    if (carnet.nextOf('captain') === 'captain.light') carnet.find('captain.light', { x: light.x, y: light.y - 30 });
    else game.events.emit('told', { by: 'captain', text: 'La lampe-tempête est allumée. Quelqu’un la verra bien, et viendra demander un lit demain.' });
    yield* stage.wait(1);
  }
}

/** Le lendemain soir, une corne de brume : le vieux capitaine vient voir s'il s'est encore trompé de phare. */
function* horn(stage: Backstage): Action {
  const { carnet, world, game } = stage;
  yield* stage.until(() => carnet.nextOf('captain') === 'captain.horn' && carnet.since('captain.light') >= 1 && stage.isTime([19.6, 22.5]) && game.isCalm && stage.decor('inn_stormlamp') !== undefined, 2);
  const light = stage.decor('inn_stormlamp')!;
  const post = world.terrain.nearestWalkable({ x: light.x - 26, y: light.y + 16 });
  const way = wayIn(stage, post);
  if (!way) return;
  yield* stage.summon({ speciesId: FRIENDS.bulbizarre, variant: false });
  for (const pitch of [0.42, 0.42]) {
    world.playSound('bell', pitch, 0.9);
    yield* stage.wait(1.6);
  }
  // Il l'allume lui-même, si personne ne l'a fait : elle restera allumée toute la nuit.
  if (!carnet.isDone(LAMP)) carnet.tick(LAMP);
  light.isDark = false;
  const { gate } = world.partings;
  const lane = (stage.decor('signpost')?.y ?? gate!.y + 330) + 27;
  const start = { x: Math.min(world.terrain.width + 44, gate!.x + 420), y: lane };
  const captain = stage.person(ROWS.bulbizarreHome, start, 6);
  const friend = stage.friend(FRIENDS.bulbizarre, { x: start.x + 28, y: lane + 4 });
  let isWalking = true;
  stage.aside(stage.follow(friend, captain, 28, 150, () => isWalking));
  stage.show(light);
  yield* stage.walk(captain, PACE, [{ x: gate!.x - 2, y: lane }, ...way], true);
  yield* stage.turn(captain, 1, 0.4);
  world.emoteAt(captain, 44, 'heart', 2);
  yield* stage.wait(1.2);
  isWalking = false;
  yield* stage.walk(friend, 70, [world.terrain.nearestWalkable({ x: light.x + 24, y: light.y + 18 })], true);
  friend.face({ x: light.x, y: light.y + 40 });
  yield* stage.wait(1);
  friend.mood = 'sleep';
  carnet.find('captain.horn', { x: captain.x, y: captain.y - 24 });
  // Il reste jusqu'au matin, à regarder l'horizon.
  while (stage.isTime([19, 5.8])) {
    yield* stage.turn(captain, [0, 1, 7, 0][Math.floor(Math.random() * 4)]!, 0.4);
    yield* stage.wait(3 + Math.random() * 5);
    if (Math.random() < 0.3) world.emote(friend, 'zzz');
  }
  friend.mood = 'idle';
  isWalking = true;
  stage.aside(stage.follow(friend, captain, 28, 150, () => isWalking));
  yield* stage.walk(captain, PACE, [...way].reverse(), true);
  yield* stage.walk(captain, PACE, [{ x: gate!.x - 2, y: lane }, { x: -60, y: lane + 16 }], true);
  isWalking = false;
  stage.dismiss(captain);
  stage.dismiss(friend);
}

export const ROAD: readonly Script[] = [dance, lamp, horn];
