import { chance, clamp } from '../core/math';
import type { Actor } from '../world/actor';
import type { World } from '../world/world';

/** Durées, en secondes, pour passer d'un extrême à l'autre. */
const ENERGY_DURATION = 330;
const REST_DURATION = 45;

const TIRED_LEVEL = 0.25;

/** Les besoins évoluent doucement et n'ont jamais de conséquence triste : ils guident les envies. */
export function updateNeeds(self: Actor, dt: number): void {
  const { record, mind } = self;
  const asleep = mind.state === 'sleep' || (mind.state === 'enjoy' && self.mood === 'sleep');
  record.energy = clamp(record.energy + (asleep ? dt / REST_DURATION : -dt / ENERGY_DURATION), 0, 1);
  mind.socialCooldown = Math.max(0, mind.socialCooldown - dt);
  mind.playCooldown = Math.max(0, mind.playCooldown - dt);
  mind.leisureCooldown = Math.max(0, mind.leisureCooldown - dt);
}

export function wantsToSleep(self: Actor, world: World): boolean {
  // Un visiteur reste sur ses gardes, et qui est de passage a mieux à faire : ils dormiront chez eux. Et qui attend quelque chose de nous garde les yeux ouverts.
  if (self.visit || self.family !== null || (self.isGuest && world.guests.fancy)) return false;
  const { energy } = self.record;
  if (energy < TIRED_LEVEL) return true;
  return world.isNightTime ? energy < 0.92 && chance(0.4) : chance(0.03);
}
