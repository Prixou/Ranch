import type { Point } from '../core/types';
import type { Actor } from '../world/actor';
import type { World } from '../world/world';
import { bring } from './behaviours/bring';
import { brood } from './behaviours/brood';
import { depart } from './behaviours/depart';
import { eat } from './behaviours/eat';
import { enjoy } from './behaviours/enjoy';
import { evolve } from './behaviours/evolve';
import { falling } from './behaviours/falling';
import { follow } from './behaviours/follow';
import { fret, pose } from './behaviours/fret';
import { gather } from './behaviours/gather';
import { happy } from './behaviours/happy';
import { held } from './behaviours/held';
import { idle } from './behaviours/idle';
import { play } from './behaviours/play';
import { sleep } from './behaviours/sleep';
import { socialize } from './behaviours/socialize';
import { wander } from './behaviours/wander';
import { ACTIONS } from './leisure';
import { updateNeeds } from './needs';
import type { Behaviour, StateId } from './states';

const BEHAVIOURS: Record<StateId, Behaviour> = { idle, wander, sleep, eat, play, socialize, gather, happy, held, falling, depart, evolve, brood, follow, bring, enjoy, fret, pose };

export interface Intent {
  targetId?: string;
  slot?: Point;
}

/** Change d'état : l'ancien comportement se termine proprement avant que le nouveau ne commence. */
export function switchState(self: Actor, world: World, next: StateId, { targetId, slot }: Intent = {}): void {
  const { mind } = self;
  BEHAVIOURS[mind.state].leave?.(self, world);
  mind.state = next;
  mind.time = 0;
  mind.duration = 0;
  mind.timer = 0;
  mind.path = [];
  mind.targetId = targetId ?? null;
  mind.slot = slot ?? null;
  mind.isSettled = false;
  BEHAVIOURS[next].enter?.(self, world);
}

/** Un pas de réflexion : besoins, puis comportement courant. */
export function think(self: Actor, world: World, dt: number): void {
  self.mind.time += dt;
  updateNeeds(self, dt);
  const next = BEHAVIOURS[self.mind.state].update(self, world, dt);
  if (next) switchState(self, world, next);
}

/** Ce que fait la créature, en quelques mots : « se promène », « se réchauffe ». */
export function activityOf({ mind, leisure }: Actor): string {
  if (mind.state === 'fret' && mind.errand) return mind.errand;
  return leisure && mind.isSettled ? ACTIONS[leisure.action].label : BEHAVIOURS[mind.state].label;
}

export const isAvailable = (self: Actor): boolean => BEHAVIOURS[self.mind.state].interruptible;
