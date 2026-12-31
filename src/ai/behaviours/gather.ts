import { chance, distance, randomBetween } from '../../core/math';
import { followCourse, runningPace, setCourse } from '../locomotion';
import type { Behaviour } from '../states';

/** Une fois tout le monde arrivé, la réunion dure encore quelques secondes. */
export const REUNION_DURATION = 5;
/** Allure prudente des plus lentes, détours compris, en pixels par seconde. */
const GATHERING_PACE = 65;
/** Bousculée à moins de cette distance de sa place, une créature s'en contente ; plus loin, elle repart. */
const CLOSE_ENOUGH = 20;

/** Accourt au son de la cloche, prend sa place dans la ronde ou la file, et sautille en attendant. */
export const gather: Behaviour = {
  label: 'répond à la cloche',
  interruptible: false,
  enter(self, world) {
    self.mood = 'idle';
    self.mind.duration = randomBetween(0, 1.6);
    self.mind.timer = randomBetween(0.2, 0.9);
    const call = world.bellCall;
    const place = call?.places.get(self);
    if (!call || !place) return;
    const swims = world.canSwim(self.species);
    setCourse(self, world, world.terrain.nearestWalkable(place, swims));
    // On attend les plus éloignées, sauf celles qui ne se déplacent jamais.
    const trip = self.species.speed > 0 ? distance(self, place) / GATHERING_PACE : 0;
    call.endsAt = Math.max(call.endsAt, world.time + trip + (call.stay ?? REUNION_DURATION));
  },
  update(self, world, dt) {
    const { mind } = self;
    const call = world.bellCall;
    // Chacune repart avec un léger décalage, sinon le groupe se disperse comme un seul bloc.
    if (!call || world.time > call.endsAt + mind.duration) return 'idle';
    const progress = followCourse(self, dt, runningPace(self, 1.9, 95));
    if (progress === 'moving') return null;

    self.mood = 'happy';
    self.face(call);
    mind.timer -= dt;
    if (mind.timer <= 0) {
      mind.timer = randomBetween(0.9, 1.7);
      const place = call.places.get(self);
      if (place && self.species.speed > 0 && distance(self, place) > CLOSE_ENOUGH && setCourse(self, world, world.terrain.nearestWalkable(place, world.canSwim(self.species)))) {
        self.mood = 'idle';
        return null;
      }
      self.hop(100);
      if (chance(0.35)) world.emote(self, chance(0.5) ? 'heart' : 'music');
    }
    return null;
  },
};
