import { randomBetween } from '../../core/math';
import { followCourse, setCourse } from '../locomotion';
import type { Behaviour } from '../states';

/** Promenade vers un point accessible au hasard, en contournant la mare et les bâtiments. */
export const wander: Behaviour = {
  label: 'se promène',
  interruptible: true,
  enter(self, world) {
    self.mood = 'idle';
    self.mind.duration = randomBetween(0.85, 1.2);
    for (let attempt = 0; attempt < 6; attempt++) {
      const target = world.terrain.randomWalkable(self, 50, 240);
      if (target && (attempt === 5 || world.isAtEase(self.species, target)) && setCourse(self, world, target)) return;
    }
  },
  update(self, _world, dt) {
    return followCourse(self, dt, self.mind.duration) === 'moving' ? null : 'idle';
  },
};
