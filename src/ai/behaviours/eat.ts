import { distance } from '../../core/math';
import { followCourse, runningPace, setCourse } from '../locomotion';
import type { Actor } from '../../world/actor';
import type { Behaviour } from '../states';

const BITE_INTERVAL = 0.5;

/** Distance à laquelle une créature croque sans avoir à s'approcher. */
export const biteReach = (self: Actor): number => self.species.hitboxRadius * 0.8 + 6;

/** Court vers la nourriture réservée, puis la croque en plusieurs bouchées. */
export const eat: Behaviour = {
  label: 'se régale',
  interruptible: false,
  enter(self) {
    self.mood = 'idle';
    self.mind.timer = 0.15;
  },
  update(self, world, dt) {
    const { mind } = self;
    const food = world.findFood(mind.targetId);
    if (!food || food.eaterUid !== self.uid) return 'idle';

    if (distance(self, food) > biteReach(self)) {
      // La nourriture peut encore rebondir : on corrige le cap dès qu'elle s'est écartée du but.
      const goal = mind.path.at(-1);
      if ((!goal || distance(goal, food) > 10) && !setCourse(self, world, food)) return 'idle';
      return followCourse(self, dt, runningPace(self, 1.8, 85)) === 'blocked' ? 'idle' : null;
    }

    mind.path = [];
    self.face(food);
    if (!food.isResting) return null;
    mind.timer -= dt;
    if (mind.timer > 0) return null;
    mind.timer = BITE_INTERVAL;
    self.jolt(3.2);
    if (!world.bite(food, self)) return null;
    return 'happy';
  },
  leave(self, world) {
    const food = world.findFood(self.mind.targetId);
    if (food?.eaterUid === self.uid) food.eaterUid = null;
  },
};
