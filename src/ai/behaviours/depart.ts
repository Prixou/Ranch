import { followCourse, setCourse } from '../locomotion';
import type { Behaviour } from '../states';

/** Fin de visite : regagne le bord de l'enclos, puis disparaît d'un bond par où elle était venue. */
export const depart: Behaviour = {
  label: 'repart dans la nature',
  interruptible: false,
  enter(self, world) {
    self.mood = 'idle';
    if (!self.visit) return;
    self.visit.isLeaving = true;
    setCourse(self, world, world.terrain.nearestWalkable(self.visit.entrance));
  },
  update(self, _world, dt) {
    if (!self.visit) return 'idle';
    return followCourse(self, dt, 1.2) === 'moving' ? null : 'falling';
  },
};
