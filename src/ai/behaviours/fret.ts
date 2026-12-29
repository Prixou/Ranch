import { followCourse, runningPace } from '../locomotion';
import type { Behaviour } from '../states';

/** Vitesse minimale, en pixels par seconde : une espèce très lente ne fait pas attendre tout le monde. */
const SLOWEST = 42;

/** A un petit souci : il laisse ses occupations et n'écoute plus que la scène, qui choisit où il va (`duration` : à quelle allure). */
export const fret: Behaviour = {
  label: 'a un petit souci',
  interruptible: false,
  enter(self) {
    self.mood = 'idle';
  },
  update(self, _world, dt) {
    followCourse(self, dt, runningPace(self, self.mind.duration, SLOWEST));
    return null;
  },
  leave(self) {
    self.mood = 'idle';
    self.perch = null;
  },
};

/** Attend une photo, sans bouger de là. */
export const pose: Behaviour = { ...fret, label: 'pose pour une photo' };
