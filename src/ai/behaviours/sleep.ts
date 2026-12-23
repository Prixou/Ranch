import { randomBetween } from '../../core/math';
import type { Behaviour } from '../states';

/** Plus court que la vie d'un Zzz : il en flotte toujours au moins un, et deux dormeurs ne ronflent pas à l'unisson. */
const SNORE_INTERVAL = [1.1, 1.7] as const;

/** Sieste : récupère de l'énergie en laissant échapper des Zzz. */
export const sleep: Behaviour = {
  label: 'fait la sieste',
  interruptible: false,
  enter(self, world) {
    self.mood = 'sleep';
    self.mind.duration = randomBetween(16, 32) * (world.isNightTime ? 1.7 : 1);
    self.mind.timer = randomBetween(0.2, 0.7);
  },
  update(self, world, dt) {
    self.mind.timer -= dt;
    if (self.mind.timer <= 0) {
      self.mind.timer = randomBetween(...SNORE_INTERVAL);
      world.emote(self, 'zzz');
    }
    return self.mind.time > self.mind.duration && self.record.energy > 0.7 ? 'idle' : null;
  },
  leave(self) {
    // Petit étirement au réveil.
    self.jolt(-4);
  },
};
