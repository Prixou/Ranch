import { damp } from '../../core/math';
import type { Behaviour } from '../states';

/** Hauteur à laquelle la créature pend sous le curseur ; son ombre, elle, reste au sol. */
export const LIFT_HEIGHT = 26;

/** Portée par le joueur : suit le curseur avec un peu de retard. */
export const held: Behaviour = {
  label: 'se laisse porter',
  interruptible: false,
  enter(self) {
    self.mood = 'idle';
    self.vz = 0;
    self.soaring = false;
    self.direction = 'down';
    self.jolt(-5);
  },
  update(self, _world, dt) {
    const target = self.mind.slot ?? self;
    const x = damp(self.x, target.x, 22, dt);
    const y = damp(self.y, target.y, 22, dt);
    // La vitesse ne sert ici qu'au balancement : la position est imposée par le curseur.
    self.vx = damp(self.vx, (x - self.x) / dt, 14, dt);
    self.vy = 0;
    if (Math.abs(self.vx) > 25) self.facing = self.vx > 0 ? 1 : -1;
    self.x = x;
    self.y = y;
    self.z = damp(self.z, LIFT_HEIGHT, 14, dt);
    return null;
  },
};
