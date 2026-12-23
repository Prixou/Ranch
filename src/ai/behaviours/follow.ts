import { distance, randomBetween } from '../../core/math';
import { followCourse, runningPace, setCourse } from '../locomotion';
import type { Behaviour } from '../states';

/** À cette distance du curseur, elle est assez près de vous. */
const CLOSE = 36;
const RETHINK_INTERVAL = 0.5;

/** Une grande amie vient voir ce que fait le joueur, là où il regarde. */
export const follow: Behaviour = {
  label: 'vient vous voir',
  interruptible: true,
  enter(self) {
    self.mood = 'idle';
    self.mind.duration = randomBetween(5, 9);
  },
  update(self, world, dt) {
    const { mind } = self;
    const target = world.attention;
    if (!target || mind.time > mind.duration) return 'idle';
    if (distance(self, target) < CLOSE + self.species.hitboxRadius) {
      self.face(target);
      if (!mind.isSettled) {
        mind.isSettled = true;
        self.hop(110);
        world.emote(self, 'heart');
      }
      return null;
    }
    mind.timer -= dt;
    if (mind.timer <= 0) {
      mind.timer = RETHINK_INTERVAL;
      setCourse(self, world, world.terrain.nearestWalkable(target));
    }
    followCourse(self, dt, runningPace(self, 1.3, 55));
    return null;
  },
};
