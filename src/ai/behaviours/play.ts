import { chance, distance, randomBetween } from '../../core/math';
import { followCourse, runningPace, setCourse } from '../locomotion';
import type { Behaviour } from '../states';

const RETHINK_INTERVAL = 0.25;
const KICK_PAUSE = 0.6;
/** Au-dessus de cette hauteur, le jouet passe par-dessus la tête. */
const REACHABLE_HEIGHT = 24;

/** Poursuit un jouet en anticipant sa trajectoire et le renvoie d'un coup de museau. */
export const play: Behaviour = {
  label: 'joue à la balle',
  interruptible: false,
  enter(self) {
    self.mood = 'happy';
    self.mind.duration = randomBetween(7, 14);
  },
  update(self, world, dt) {
    const { mind } = self;
    const toy = world.findToy(mind.targetId);
    if (!toy) return 'idle';
    if (mind.time > mind.duration) {
      world.befriend(self, 1);
      world.emote(self, 'heart', 2);
      return 'happy';
    }
    if (toy.isHeld) {
      self.face(toy);
      return null;
    }

    mind.timer -= dt;
    const reach = self.species.hitboxRadius * 0.8 + toy.def.radius + 3;
    if (distance(self, toy) < reach && toy.z < REACHABLE_HEIGHT) {
      self.face(toy);
      if (mind.timer <= 0) {
        world.kick(toy, self);
        self.hop(120);
        if (chance(0.45)) world.emote(self, chance(0.5) ? 'heart' : 'music');
        mind.path = [];
        mind.timer = KICK_PAUSE;
      }
      return null;
    }

    if (mind.timer <= 0) {
      mind.timer = RETHINK_INTERVAL;
      setCourse(self, world, world.terrain.nearestWalkable({ x: toy.x + toy.vx * 0.3, y: toy.y + toy.vy * 0.3 }));
    }
    followCourse(self, dt, runningPace(self, 1.8, 80));
    return null;
  },
  leave(self) {
    self.mind.playCooldown = randomBetween(14, 32);
  },
};
