import { clamp, distance } from '../../core/math';
import { GRAVITY, launchTowards } from '../../world/physics';
import type { Point } from '../../core/types';
import type { Actor } from '../../world/actor';
import type { Behaviour } from '../states';

/** Durée minimale du bond d'un visiteur par-dessus la clôture ou hors de l'eau, en secondes. */
const VISITOR_LEAP = 0.55;

/** Le temps de sauter sur un objet plus haut que la main qui la tient. */
const CLIMB = 0.42;

/** Hauteur où l'attend la place sur laquelle on la lâche ; le sol sinon. */
const seatOf = ({ leisure }: Actor): number => leisure?.landing?.z ?? 0;

/** Elle ne bouge plus. */
function put(self: Actor, { x, y }: Point, height: number): void {
  Object.assign(self, { x, y, z: height, vx: 0, vy: 0, vz: 0, perch: height > 0 ? height : null });
}

/** Chute après une dépose (ou saut d'arrivée) : termine toujours sur un endroit praticable. */
export const falling: Behaviour = {
  label: 'atterrit en douceur',
  interruptible: false,
  enter(self, world) {
    self.mood = 'idle';
    const target = self.mind.slot ?? (self.visit?.isLeaving ? self.visit.entrance : world.terrain.nearestWalkable(self, world.canSwim(self.species)));
    self.mind.slot = target;
    // Lâchée au-dessus d'un bon endroit, elle tombe tout droit ; sinon elle rebondit jusqu'à la rive, ou jusqu'à la place où on l'installe.
    const floor = seatOf(self);
    const drop = Math.sqrt((2 * Math.max(0, self.z - floor)) / GRAVITY);
    const gap = distance(self, target);
    launchTowards(self, target, clamp(gap / 260, Math.max(self.visit ? VISITOR_LEAP : floor > self.z ? CLIMB : 0.12, drop), 0.8), floor);
    if (gap > 8) self.face(target);
  },
  update(self, world, dt) {
    self.x += self.vx * dt;
    self.y += self.vy * dt;
    self.vz -= GRAVITY * dt;
    self.z += self.vz * dt;
    const floor = seatOf(self);
    if (self.z > floor || (floor > 0 && self.vz > 0)) return null;
    if (self.leisure?.landing) {
      put(self, self.leisure.landing, floor);
      self.jolt(6);
      world.playSound('drop', 1.15, 0.7);
      return 'enjoy';
    }
    if (self.visit?.isLeaving) {
      self.visit.isGone = true;
      return null;
    }

    // La carte a pu changer pendant la chute (assets rechargés).
    put(self, self.mind.slot ? world.terrain.nearestWalkable(self.mind.slot, world.canSwim(self.species)) : self, 0);
    self.jolt(7);
    world.playSound('drop');
    return world.isCalling(self) ? 'gather' : 'idle';
  },
};
