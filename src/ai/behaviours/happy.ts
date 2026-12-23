import type { Behaviour } from '../states';

const DURATION = 1.1;
const SECOND_HOP_AT = 0.45;

/** Saut de joie après une caresse, un bon repas ou une partie de balle. */
export const happy: Behaviour = {
  label: 'est aux anges',
  interruptible: false,
  enter(self) {
    self.mood = 'happy';
    self.mind.timer = SECOND_HOP_AT;
    self.hop(175);
  },
  update(self, _world, dt) {
    const { mind } = self;
    if (mind.timer > 0) {
      mind.timer -= dt;
      if (mind.timer <= 0) self.hop(120);
    }
    return mind.time > DURATION && self.isGrounded ? 'idle' : null;
  },
};
