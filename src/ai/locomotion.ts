import type { Point } from '../core/types';
import type { Actor } from '../world/actor';
import type { World } from '../world/world';

const ARRIVAL_DISTANCE = 3;
const WAYPOINT_DISTANCE = 7;
/** Sans progrès pendant ce délai (bousculade, passage bouché), on renonce. */
const GIVE_UP_AFTER = 1.1;

export type Progress = 'moving' | 'arrived' | 'blocked';

/** Prépare un trajet vers `target` ; renvoie `false` si aucun chemin n'y mène. */
export function setCourse(self: Actor, world: World, target: Point): boolean {
  const path = world.terrain.findPath(self, target, world.canSwim(self.species));
  self.mind.path = path ?? [];
  self.mind.closest = Infinity;
  self.mind.stuckFor = 0;
  return path !== null;
}

/** Avance le long du trajet à `pace` fois la vitesse normale de l'espèce. */
export function followCourse(self: Actor, dt: number, pace = 1): Progress {
  const { mind } = self;
  const next = mind.path[0];
  if (!next) return 'arrived';

  const dx = next.x - self.x;
  const dy = next.y - self.y;
  const gap = Math.hypot(dx, dy);
  const isLast = mind.path.length === 1;
  if (gap < (isLast ? ARRIVAL_DISTANCE : WAYPOINT_DISTANCE)) {
    mind.path.shift();
    mind.closest = Infinity;
    return isLast ? 'arrived' : 'moving';
  }

  if (gap < mind.closest - 1) {
    mind.closest = gap;
    mind.stuckFor = 0;
  } else {
    mind.stuckFor += dt;
    if (mind.stuckFor > GIVE_UP_AFTER) {
      mind.path = [];
      return 'blocked';
    }
  }

  const cruise = self.species.speed * pace;
  const speed = isLast ? Math.min(cruise, 12 + gap * 5) : cruise;
  self.wantX = (dx / gap) * speed;
  self.wantY = (dy / gap) * speed;
  return 'moving';
}

/** Allure de course garantissant une vitesse minimale aux espèces les plus lentes. */
export const runningPace = (self: Actor, factor: number, minimumSpeed: number): number =>
  self.species.speed > 0 ? Math.max(factor, minimumSpeed / self.species.speed) : 0;
