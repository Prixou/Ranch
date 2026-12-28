import { randomBetween } from '../core/math';
import type { Actor } from '../world/actor';
import type { World } from '../world/world';
import { switchState } from './brain';

/** Deux créatures se mettent à papoter, chacune son tour. */
export function startChat(world: World, a: Actor, b: Actor): void {
  switchState(a, world, 'socialize', { targetId: b.uid });
  switchState(b, world, 'socialize', { targetId: a.uid });
  a.mind.duration = b.mind.duration = randomBetween(3, 5);
  a.mind.timer = 0.25;
  b.mind.timer = 0.8;
}
