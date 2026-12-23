import { chance, distance, randomBetween } from '../../core/math';
import type { Behaviour } from '../states';

const REPLY_INTERVAL = 1.1;
/** Écart entre les deux corps : celui qu'elles prennent, puis celui qu'elles tolèrent si on les bouscule. */
const CHAT_GAP = 6;
const DRIFT_GAP = 14;

/** Deux créatures qui se croisent se font face et sautillent chacune leur tour. */
export const socialize: Behaviour = {
  label: 'papote avec une amie',
  interruptible: false,
  enter(self) {
    self.mood = 'idle';
  },
  update(self, world, dt) {
    const { mind } = self;
    const friend = world.findActor(mind.targetId);
    if (!friend || friend.mind.state !== 'socialize' || friend.mind.targetId !== self.uid) return 'idle';
    if (mind.time > mind.duration) {
      world.chatEnded(self, friend);
      return 'idle';
    }

    const gap = distance(self, friend);
    const speed = self.species.speed * 0.8;
    const reach = self.species.hitboxRadius + friend.species.hitboxRadius + (mind.isSettled ? DRIFT_GAP : CHAT_GAP);
    mind.isSettled = speed === 0 || gap <= reach;
    if (!mind.isSettled) {
      self.wantX = ((friend.x - self.x) / gap) * speed;
      self.wantY = ((friend.y - self.y) / gap) * speed;
      return null;
    }
    self.face(friend);
    mind.timer -= dt;
    if (mind.timer <= 0) {
      mind.timer = REPLY_INTERVAL;
      self.hop(90);
      world.emote(self, chance(0.5) ? 'heart' : 'music');
    }
    return null;
  },
  leave(self) {
    self.mind.socialCooldown = randomBetween(25, 55);
  },
};
