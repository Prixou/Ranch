import { distance, randomBetween } from '../../core/math';
import { followCourse, setCourse } from '../locomotion';
import type { Behaviour } from '../states';

const REACH = 12;

/** Se couche contre un œuf et le garde au chaud un moment. */
export const brood: Behaviour = {
  label: 'garde un œuf au chaud',
  interruptible: false,
  enter(self, world) {
    self.mood = 'idle';
    self.mind.duration = randomBetween(18, 30);
    const egg = world.nursery.find(self.mind.targetId);
    if (!egg) return;
    const side = self.x < egg.x ? -1 : 1;
    setCourse(self, world, world.terrain.nearestWalkable({ x: egg.x + side * (self.species.hitboxRadius * 0.7 + 7), y: egg.y - 1 }));
  },
  update(self, world, dt) {
    const { mind } = self;
    const egg = world.nursery.find(mind.targetId);
    if (!egg || mind.time > mind.duration) return 'idle';
    if (!mind.isSettled) {
      if (followCourse(self, dt) === 'moving') return null;
      if (distance(self, egg) > self.species.hitboxRadius + REACH * 2) return 'idle';
      mind.isSettled = true;
      self.face(egg);
      world.emote(self, 'heart');
    }
    self.mood = 'sleep';
    return null;
  },
};
