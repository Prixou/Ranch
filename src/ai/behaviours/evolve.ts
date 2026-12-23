import type { Behaviour } from '../states';

/** La lumière monte, la créature change de forme au plus fort de l'éclat, puis se découvre. */
const TRANSFORMATION_AT = 1.5;
const DURATION = 2.5;

export const evolve: Behaviour = {
  label: 'évolue',
  interruptible: false,
  enter(self, world) {
    self.mood = 'idle';
    self.direction = 'down';
    self.direction8 = 0;
    world.playSound('evolve');
  },
  update(self, world) {
    const { mind } = self;
    if (self.evolvesInto) {
      self.glow = Math.min(1, mind.time / (TRANSFORMATION_AT * 0.8));
      if (mind.time >= TRANSFORMATION_AT) world.transform(self);
      return null;
    }
    return mind.time >= DURATION ? 'happy' : null;
  },
};
