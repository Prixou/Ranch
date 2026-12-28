import { chance, lerp, randomBetween } from '../../core/math';
import type { Actor } from '../../world/actor';
import type { World } from '../../world/world';
import { ACTIONS, isGame, pieceOf, type Leisure } from '../leisure';
import { followCourse, runningPace, setCourse } from '../locomotion';
import type { Behaviour, StateId } from '../states';
import { GAMES } from './games';

/** Durée et hauteur du bond pour s'installer. */
const JUMP_TIME = 0.42;
const JUMP_ARC = 15;
const PATIENCE = 20;
/** Une veillée au coin du feu se termine en dormant sur place. */
const DOZE_AFTER = 7;

/** Profite d'une décoration : s'y rend, s'installe, puis fait ce que l'objet invite à faire. */
export const enjoy: Behaviour = {
  label: 'profite du décor',
  interruptible: false,
  enter(self, world) {
    self.mood = 'idle';
    const { leisure } = self;
    if (!leisure || (!leisure.landing && !setCourse(self, world, leisure.approach))) return;
    const { duration } = ACTIONS[leisure.action];
    self.mind.duration = randomBetween(...duration) * (isRestful(leisure) && world.isNightTime ? 2 : 1);
    self.mind.isSettled = leisure.landing !== null;
  },
  update(self, world, dt) {
    const { mind, leisure } = self;
    const piece = leisure && pieceOf(world, leisure);
    if (!leisure || mind.duration === 0 || !piece) return stepDown(self, world);
    if (!mind.isSettled) {
      const progress = followCourse(self, dt, runningPace(self, 1.1, 45));
      if (progress === 'moving' && mind.time < PATIENCE) return null;
      if (Math.hypot(self.x - leisure.approach.x, self.y - leisure.approach.y) > 14) return 'idle';
      mind.isSettled = true;
      mind.path = [];
      mind.time = 0;
      mind.slot = { x: self.x, y: self.y };
      self.face(leisure.decor);
      if (needsJump(leisure)) self.jolt(-3);
    }
    if (needsJump(leisure) && self.perch === null) {
      climb(self, leisure);
      return null;
    }
    mind.timer -= dt;
    if (isGame(leisure.action)) {
      leisure.since += dt;
      const canStop = GAMES[leisure.action](self, leisure, piece, world, dt);
      if (!canStop || (!leisure.isOver && mind.time < mind.duration)) return null;
      world.leisureEnded(self, leisure);
      return stepDown(self, world);
    }
    const isDue = mind.timer <= 0;
    pastime(self, leisure, world, dt, isDue);
    // Une dormeuse se réveille reposée, pas à heure fixe.
    const isRested = self.mood !== 'sleep' || self.record.energy > 0.7;
    if (!leisure.isOver && (mind.time < mind.duration || !isRested)) return null;
    world.leisureEnded(self, leisure);
    return stepDown(self, world);
  },
  leave(self, world) {
    // Tant qu'il pleut, elle ne tardera pas à chercher un autre abri.
    const isPatient = self.leisure?.action !== 'shelter' || !world.sky.isWet;
    self.leisure = null;
    self.perch = null;
    self.dip = null;
    self.lean = 0;
    self.mind.leisureCooldown = isPatient ? randomBetween(35, 80) : randomBetween(2, 6);
  },
};

const needsJump = ({ approach, seat }: Leisure): boolean => approach !== seat;

const isRestful = ({ action }: Leisure): boolean => action === 'nap' || action === 'warm';

/** Retour sur la terre ferme : d'un bond si elle était perchée. */
const stepDown = (self: Actor, world: World): StateId => (self.perch !== null || !world.terrain.isWalkable(self.x, self.y, world.canSwim(self.species)) ? 'falling' : 'idle');

function climb(self: Actor, { seat, height }: Leisure): void {
  const from = self.mind.slot ?? self;
  const progress = Math.min(1, self.mind.time / JUMP_TIME);
  self.x = lerp(from.x, seat.x, progress);
  self.y = lerp(from.y, seat.y, progress);
  self.z = lerp(0, height, progress) + Math.sin(progress * Math.PI) * JUMP_ARC;
  self.vx = self.vy = self.vz = 0;
  if (progress < 1) return;
  self.perch = height;
  self.jolt(5);
}

function pastime(self: Actor, leisure: Leisure, world: World, dt: number, isDue: boolean): void {
  const { mind, record } = self;
  const next = (min: number, max: number): number => (mind.timer = randomBetween(min, max));
  const towardsViewer = { x: self.x, y: self.y + 10 };
  switch (leisure.action) {
    case 'nap':
      doze(self, world, isDue);
      return;
    case 'warm':
      record.energy = Math.min(1, record.energy + dt / 120);
      if (world.isNightTime && mind.time > DOZE_AFTER) doze(self, world, isDue);
      else if (isDue) {
        next(2.5, 4.5);
        self.face(leisure.decor);
        world.emote(self, 'heart');
      }
      return;
    case 'sit': {
      record.energy = Math.min(1, record.energy + dt / 90);
      if (!isDue) return;
      next(2.6, 4.6);
      const neighbour = world.actors.find((other) => other !== self && other.perch !== null && other.leisure?.decor.x === leisure.decor.x && other.leisure.decor.y === leisure.decor.y);
      self.face(neighbour && chance(0.6) ? neighbour : leisure.height > 0 ? towardsViewer : { x: self.x + randomBetween(-10, 10), y: self.y + 8 });
      if (neighbour || chance(0.5)) world.emote(self, neighbour ? 'heart' : 'music');
      return;
    }
    case 'dance':
      self.mood = 'happy';
      if (!isDue) return;
      next(0.5, 0.65);
      self.face(chance(0.5) ? leisure.decor : { x: self.x + randomBetween(-10, 10), y: self.y + randomBetween(-4, 10) });
      self.hop(randomBetween(95, 140));
      if (chance(0.4)) world.emote(self, 'music');
      return;
    case 'admire':
      if (!isDue) return;
      // La première fois, elle n'en croit pas ses yeux.
      world.emote(self, mind.time < 1 ? 'surprise' : 'heart');
      next(2, 3.4);
      self.face(leisure.decor);
      if (chance(0.5)) self.hop(80);
      return;
    case 'sniff':
      if (!isDue) return;
      next(1.1, 1.8);
      self.face(leisure.decor);
      self.jolt(2.5);
      if (chance(0.45)) world.emote(self, 'heart');
      return;
    case 'snack':
      if (!isDue) return;
      next(0.9, 1.3);
      self.face(leisure.decor);
      self.jolt(3);
      world.playSound('eat', 1.2, 0.35);
      if (chance(0.4)) world.emote(self, 'heart');
      return;
    case 'eat':
      if (!isDue) return;
      next(0.6, 0.9);
      self.face(leisure.decor);
      self.jolt(3);
      world.playSound('eat', 1, 0.3);
      return;
    case 'shelter':
      record.energy = Math.min(1, record.energy + dt / 120);
      if (!isDue) return;
      next(1.5, 3.5);
      // L'averse est passée : dehors !
      if (!world.sky.isWet) leisure.isOver = true;
      self.face(chance(0.7) ? towardsViewer : { x: self.x + randomBetween(-10, 10), y: self.y + 6 });
      if (chance(0.15)) world.emote(self, 'music');
      return;
    case 'hide':
      if (!isDue) return;
      next(1.8, 3);
      self.face(towardsViewer);
      // Un petit bond pour voir si on la cherche.
      if (mind.time > 1.5) {
        self.hop(200);
        if (chance(0.5)) world.emote(self, 'music');
      }
  }
}

function doze(self: Actor, world: World, isDue: boolean): void {
  self.mood = 'sleep';
  if (!isDue) return;
  self.mind.timer = randomBetween(1.1, 1.7);
  world.emote(self, 'zzz');
}
