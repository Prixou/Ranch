import { randomBetween } from '../../core/math';
import { followCourse, setCourse } from '../locomotion';
import type { Behaviour } from '../states';

/** Essais pour trouver un but à son goût ; le dernier est accepté tel quel. */
const TRIES = 8;

/** Promenade vers un point accessible au hasard, en contournant la mare et les bâtiments. */
export const wander: Behaviour = {
  label: 'se promène',
  interruptible: true,
  enter(self, world) {
    self.mood = 'idle';
    self.mind.duration = randomBetween(0.85, 1.2);
    const swims = world.canSwim(self.species);
    for (let attempt = 0; attempt < TRIES; attempt++) {
      const target = world.terrain.randomWalkable(self, 50, 240, swims);
      if (target && ((attempt === TRIES - 1 && !world.marine.has(self.species.id)) || world.isAtEase(self.species, target)) && setCourse(self, world, target)) return;
    }
  },
  update(self, _world, dt) {
    return followCourse(self, dt, self.mind.duration) === 'moving' ? null : 'idle';
  },
};
