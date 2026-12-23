import { chance, randomBetween } from '../../core/math';
import { wantsToSleep } from '../needs';
import type { Behaviour } from '../states';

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
    if (wantsToSleep(self, world)) return 'sleep';
    if (chance(0.25) || self.species.speed === 0) {
      self.face({ x: self.x - self.facing * 10, y: self.y + randomBetween(-12, 12) });
      return 'idle';
    }
    return 'wander';
  },
};
