import { widthOf } from '../ai/leisure';
import { newCreature } from '../centre/nature';
import { lerp } from '../core/math';
import type { Point } from '../core/types';
import type { Game } from '../game';
import { Actor } from '../world/actor';
import type { Prop, Walker } from '../world/partings';
import type { DecorInstance } from '../world/things';
import type { Acting, Action } from './acting';
import type { Role } from './scene';
import type { Stage } from './stage';

/** Un Pokémon plus grand que cela cacherait tout le monde. */
const LARGEST = { width: 46, height: 42 };

/** Les pensionnaires d'abord, les derniers arrivés en tête, puis ceux que l'on a confiés : ils reviennent donner un coup de patte. */
export function crewOf({ roster, centre }: Game, count: number): Role[] {
  return [...[...roster.in('active')].reverse(), ...roster.in('reserve'), ...[...centre.album].reverse()].slice(0, count).map(({ speciesId, variant }) => [speciesId, variant]);
}

/** Un géant cacherait tout le monde. */
export function isSmall({ world, content }: Game, [id, variant]: Role): boolean {
  const species = content.species.get(id);
  if (!species) return false;
  const actor = new Actor(newCreature({ uid: id, speciesId: id, nickname: '', variant }), species);
  return !world.poseOf(actor).sheet.isMissing && widthOf(world, actor) <= LARGEST.width && world.headHeight(actor) <= LARGEST.height;
}

/** Une planche s'envole en cloche jusqu'à sa place. */
export function* hand(stage: Stage, load: Prop, to: Point, height: number, up = 20): Action {
  const from = { x: load.x, y: load.y, z: load.z };
  yield* stage.during(0.5, (t) => Object.assign(load, { x: lerp(from.x, to.x, t), y: lerp(from.y, to.y, t), z: lerp(from.z, up, t) + height * 4 * t * (1 - t), angle: Math.sin(t * Math.PI) * 0.7 }));
  stage.world.playSound('drop', 1.3, 0.5);
  // Aussitôt clouée.
  stage.puff({ x: to.x, y: to.y + 1, z: up - 10 }, 0.6);
  yield* stage.wait(0.12);
  stage.drop(load);
}

/** Un outil posé à terre, à côté de celui qui s'en sert. */
export const LAID = 1.5;
export const sideOf = ({ x }: Point, focus: Point): number => Math.sign(focus.x - x) || 1;
export const atFeet = (who: Point, side: number): Point => ({ x: who.x + side * 14, y: who.y + 3 });

/** Prend son outil et s'en sert tant que `isGoing` le dit, puis le repose à terre, de ce côté ; `pose` : où il est à cet instant, par rapport à lui. */
function* handle(stage: Acting, friend: Point & { z?: number }, tool: Prop, side: number, isGoing: () => boolean, pose: () => { x: number; y: number; z: number; angle: number }): Action {
  const { x, y, z, angle } = tool;
  for (let grasp = 0; isGoing() || (friend.z ?? 0) > 40; ) {
    const held = pose();
    grasp = Math.min(1, grasp + stage.dt / 0.2);
    Object.assign(tool, { x: lerp(x, friend.x + held.x, grasp), y: lerp(y, friend.y + held.y, grasp), z: lerp(z, (friend.z ?? 0) + held.z, grasp), angle: lerp(angle, held.angle, grasp) });
    yield;
  }
  const from = { x: tool.x, y: tool.y, z: tool.z, angle: tool.angle };
  yield* stage.during(0.28, (t) => {
    const to = atFeet(friend, side);
    Object.assign(tool, { x: lerp(from.x, to.x, t), y: lerp(from.y, to.y, t), z: from.z * (1 - t * t), angle: lerp(from.angle, LAID * side, t) });
  });
  stage.world.playSound('drop', 1.6, 0.25);
}

/** Le marteau se lève, puis frappe. */
export function swing(stage: Acting, friend: Actor, tool: Prop, side: number, isGoing: () => boolean): Action {
  const pace = 0.4 + Math.random() * 0.1;
  let [beat, isDown] = [Math.random(), false];
  return handle(stage, friend, tool, side, isGoing, () => {
    beat = (beat + stage.dt / pace) % 1;
    const lift = beat < 0.66 ? beat / 0.66 : 1 - (beat - 0.66) / 0.34;
    if (beat > 0.95 !== isDown) {
      isDown = !isDown;
      if (isDown) {
        friend.jolt(3);
        stage.world.playSound('drop', 1.9 + Math.random() * 0.3, 0.28);
      }
    }
    return { x: side * 10, y: 2, z: stage.world.headHeight(friend) * 0.25 + lift * 6, angle: side * (0.9 - lift * 1.6) };
  });
}

/** À portée de bras, à hauteur de ceinture : une planche, un piquet. */
const PLANK = { reach: 12, height: 11 };

/** Quelqu'un tape du marteau, de ce côté ; `onHit` : ce que fait chaque coup. */
export function pound(stage: Acting, person: Walker, tool: Prop, side: number, isGoing: () => boolean, { reach, height } = PLANK, onHit = (): void => stage.world.playSound('drop', 1.7 + Math.random() * 0.3, 0.3)): Action {
  const pace = 0.46 + Math.random() * 0.12;
  let [beat, isDown] = [Math.random(), false];
  return handle(stage, person, tool, side, isGoing, () => {
    beat = (beat + stage.dt / pace) % 1;
    const lift = beat < 0.7 ? beat / 0.7 : 1 - (beat - 0.7) / 0.3;
    if (beat > 0.95 !== isDown) {
      isDown = !isDown;
      if (isDown) onHit();
    }
    return { x: side * reach, y: 0.6, z: height + lift * 10, angle: side * (0.9 - lift * 1.7) };
  });
}

/** Le pinceau monte et descend le long du mur. */
export function paint(stage: Stage, friend: Actor, side: number, rank: number, isGoing: () => boolean): Action {
  let time = rank * 0.3;
  return handle(stage, friend, stage.prop('paintbrush', friend, { z: stage.world.headHeight(friend) * 0.4 }), side, isGoing, () => {
    const stroke = Math.sin((time += stage.dt) * 7);
    if (stroke > 0.99) friend.jolt(2);
    return { x: side * 10, y: -2, z: stage.world.headHeight(friend) * 0.4 + stroke * 5, angle: side * (0.5 + stroke * 0.25) };
  });
}

/** Les herbes folles tombent une à une, dans cet ordre. */
export function* mow(stage: Stage, weeds: readonly DecorInstance[], seconds: number): Action {
  const { world } = stage;
  for (const [i, weed] of weeds.entries()) {
    world.decor = world.decor.filter((decor) => decor !== weed);
    world.clip(weed);
    if (i % 4 === 0) world.playSound('pickup', 1.6 + Math.random() * 0.3, 0.2);
    yield* stage.wait(seconds / weeds.length);
  }
}

export const nameOf = ({ def, x, y }: DecorInstance): string => `${def.id} ${Math.round(x)} ${Math.round(y)}`;

/** Tous regardent le résultat, se retournent vers nous, et sautent de joie. */
export function* rejoice(stage: Stage, crew: readonly Actor[]): Action {
  const { world } = stage;
  world.playSound('evolve', 1, 0.8);
  for (const friend of crew) {
    stage.look(friend, { x: friend.x, y: friend.y + 60 });
    friend.mood = 'happy';
    friend.hop(130);
    world.emote(friend, 'heart', 2);
    yield* stage.wait(0.14);
  }
}
