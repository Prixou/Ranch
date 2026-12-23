import { chance, clamp, randomBetween } from '../core/math';
import type { Actor } from '../world/actor';
import type { World } from '../world/world';
import { isBowl } from './leisure';

/** Durées, en secondes, pour passer d'un extrême à l'autre. */
const HUNGER_DURATION = 420;
const ENERGY_DURATION = 330;
const REST_DURATION = 45;

const HUNGRY_LEVEL = 0.72;
const CONTENT_HUNGER = 0.3;
const TIRED_LEVEL = 0.25;

/** Les besoins évoluent doucement et n'ont jamais de conséquence triste : ils guident les envies. */
export function updateNeeds(self: Actor, world: World, dt: number): void {
  const { record, mind } = self;
  const asleep = mind.state === 'sleep' || (mind.state === 'enjoy' && self.mood === 'sleep');
  // Sans rien à manger dans les parages, personne n'a faim.
  record.hunger = canEat(self, world) ? clamp(record.hunger + (dt / HUNGER_DURATION) * (asleep ? 0.4 : 1), 0, 1) : Math.min(record.hunger, CONTENT_HUNGER);
  record.energy = clamp(record.energy + (asleep ? dt / REST_DURATION : -dt / ENERGY_DURATION), 0, 1);
  mind.socialCooldown = Math.max(0, mind.socialCooldown - dt);
  mind.playCooldown = Math.max(0, mind.playCooldown - dt);
  mind.leisureCooldown = Math.max(0, mind.leisureCooldown - dt);

  if (self.visit || record.hunger < HUNGRY_LEVEL || asleep || mind.state === 'held') return;
  mind.hungerSignal -= dt;
  if (mind.hungerSignal <= 0) {
    mind.hungerSignal = randomBetween(12, 24);
    world.emote(self, 'hungry');
  }
}

const canEat = ({ species }: Actor, world: World): boolean => world.unlocked.has('food') || (species.speed > 0 && world.decor.some(isBowl));

export function wantsToSleep(self: Actor, world: World): boolean {
  // Un visiteur reste sur ses gardes : il dormira chez lui.
  if (self.visit) return false;
  const { energy } = self.record;
  if (energy < TIRED_LEVEL) return true;
  return world.isNightTime ? energy < 0.92 && chance(0.4) : chance(0.03);
}
