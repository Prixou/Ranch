import { chance, randomBetween } from '../../core/math';
import { followCourse, runningPace, setCourse } from '../locomotion';
import type { Behaviour } from '../states';

/** Accourt au son de la cloche, prend sa place dans la ronde ou la file, et sautille en attendant. */
export const gather: Behaviour = {
  label: 'répond à la cloche',
  interruptible: false,
  enter(self, world) {
    self.mood = 'idle';
    self.mind.duration = randomBetween(0, 1.6);
    self.mind.timer = randomBetween(0.2, 0.9);
    if (self.mind.slot) setCourse(self, world, self.mind.slot);
  },
  update(self, world, dt) {
    const { mind } = self;
    const call = world.bellCall;
    // Chacune repart avec un léger décalage, sinon le groupe se disperse comme un seul bloc.
    if (!call || world.time > call.endsAt + mind.duration) return 'idle';
    if (followCourse(self, dt, runningPace(self, 1.9, 95)) === 'moving') return null;

    self.mood = 'happy';
    self.face(call);
    mind.timer -= dt;
    if (mind.timer <= 0) {
      mind.timer = randomBetween(0.9, 1.7);
      self.hop(100);
      if (chance(0.3)) world.emote(self, 'music');
    }
    return null;
  },
};
