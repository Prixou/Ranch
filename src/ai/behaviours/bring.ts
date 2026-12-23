import { distance } from '../../core/math';
import { followCourse, runningPace, setCourse } from '../locomotion';
import type { Behaviour } from '../states';

/** Elle s'arrête à cette distance du curseur, pour que le paquet reste bien visible. */
const POLITE_DISTANCE = 30;
/** Un trajet trop long ou bouché : elle pose le paquet là où elle se trouve. */
const PATIENCE = 14;
/** Un petit temps d'arrêt, le temps de montrer sa trouvaille. */
const SHOW_OFF = 0.9;

/** Apporte un cadeau au joueur, là où il regarde ; sans curseur, le montre sur place. */
export const bring: Behaviour = {
  label: 'vous apporte quelque chose',
  interruptible: false,
  enter(self, world) {
    self.mood = 'idle';
    self.hop(120);
    world.emote(self, 'surprise');
    self.mind.slot = world.attention && world.terrain.nearestWalkable(world.attention);
  },
  update(self, world, dt) {
    const { mind } = self;
    if (mind.time < SHOW_OFF) return null;
    const { slot } = mind;
    if (slot && !mind.isSettled) {
      mind.isSettled = true;
      setCourse(self, world, slot);
    }
    const isNear = !slot || distance(self, slot) < POLITE_DISTANCE + self.species.hitboxRadius;
    if (!isNear && mind.time < PATIENCE && followCourse(self, dt, runningPace(self, 1.3, 55)) === 'moving') return null;
    if (slot) self.face(slot);
    world.emote(self, 'heart', 2);
    return 'happy';
  },
  leave(self, world) {
    world.gifts.putDown(self);
  },
};
