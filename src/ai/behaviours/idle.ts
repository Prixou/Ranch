import { chance, distance, randomBetween } from '../../core/math';
import { findLeisure } from '../leisure';
import { wantsToSleep } from '../needs';
import type { Behaviour } from '../states';
import { APART } from './wander';

/** Une créature à quatre cœurs ou plus recherche volontiers la compagnie du joueur. */
const ATTACHED_HAPPINESS = 80;
const COMPANY_RADIUS = 520;

/** Repos : regarde autour, puis part se promener ou faire la sieste. */
export const idle: Behaviour = {
  label: 'se repose',
  interruptible: true,
  enter(self) {
    self.mood = 'idle';
    self.mind.duration = randomBetween(1.2, 4.5);
  },
  update(self, world) {
    if (self.mind.time < self.mind.duration) return null;
    // Son inséparable est parti plus loin : il le suit, et dort à côté de lui.
    const partner = world.partnerOf(self);
    if (partner && !partner.isAloft && self.species.speed > 0 && distance(self, partner) > APART * 1.4 && chance(0.7)) return 'wander';
    if (wantsToSleep(self, world)) {
      // Un bon lit ou un feu de camp dans les parages vaut mieux que l'herbe.
      if (self.species.speed > 0) self.leisure = findLeisure(world, self, true);
      return self.leisure ? 'enjoy' : 'sleep';
    }
    const { attention } = world;
    if (attention && !self.visit && self.species.speed > 0 && self.record.happiness >= ATTACHED_HAPPINESS && distance(self, attention) < COMPANY_RADIUS && chance(0.3)) return 'follow';
    if (chance(0.25) || self.species.speed === 0) {
      self.face({ x: self.x - self.facing * 10, y: self.y + randomBetween(-12, 12) });
      return 'idle';
    }
    return 'wander';
  },
};
