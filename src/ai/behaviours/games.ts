import { chance, clamp, lerp, randomBetween } from '../../core/math';
import type { GameAction, Point, UseSpot } from '../../core/types';
import type { Actor } from '../../world/actor';
import { CRUMBS, poseFrame, poseOf, type DecorInstance } from '../../world/things';
import type { World } from '../../world/world';
import type { Leisure } from '../leisure';
import { followCourse, runningPace, setCourse } from '../locomotion';

/** Le toboggan, en secondes et en pixels par seconde. */
const SLIDE = { step: 0.21, look: [0.35, 0.95], start: 26, pull: 92, dip: 3, leap: 0.34, reach: 24 } as const;
/** Le trampoline : le temps que la toile se creuse, et l'élan qu'elle rend. */
const CANVAS = { press: 0.17, power: [205, 285], cheered: 345 } as const;
/** Une balançoire à longue corde bat plus lentement qu'un cheval à bascule. */
const beatOf = ({ def }: DecorInstance): number => (Math.abs(def.use?.sway?.x ?? 0) > 10 ? 3.1 : 4.9);
/** Bascule : le temps que chacun reste en l'air. */
const TURN = 0.95;

/** Un pas de jeu ; vrai s'il peut s'arrêter là, sans finir en plein élan. */
type Play = (self: Actor, leisure: Leisure, toy: DecorInstance, world: World, dt: number) => boolean;

/** Les jeux du ranch, par étapes : l'objet bouge avec celui qui s'en sert. */
export const GAMES: Record<GameAction, Play> = { slide, bounce, splash, dive, dig, swing, seesaw };

const go = (leisure: Leisure, phase: string): void => {
  leisure.phase = phase;
  leisure.since = 0;
};

/** Pose le joueur à cet endroit de l'objet ; `support` : hauteur de ce qui le porte, où tombe son ombre. */
function put(self: Actor, x: number, y: number, z: number, support = z): void {
  Object.assign(self, { x, y, z, vx: 0, vy: 0, vz: 0, perch: support });
}

/** Regarde dans l'une des huit directions : 0 vers nous, puis en tournant vers la droite. */
function look(self: Actor, direction: number): void {
  const [x, y] = [[0, 1], [1, 1], [1, 0], [1, -1], [0, -1], [-1, -1], [-1, 0], [-1, 1]][((direction % 8) + 8) % 8] as [number, number];
  self.face({ x: self.x + x * 10, y: self.y + y * 10 });
}

/** Les autres joueurs du même objet. */
const others = (self: Actor, { decor }: Leisure, world: World): Actor[] => world.actors.filter((actor) => actor !== self && actor.leisure && actor.mind.isSettled && actor.leisure.decor.x === decor.x && actor.leisure.decor.y === decor.y);

// ── Toboggan ─────────────────────────────────────────────────────────────────

/** On attend son tour, on grimpe marche après marche, on regarde en bas… et on glisse. */
function slide(self: Actor, leisure: Leisure, toy: DecorInstance, world: World, dt: number): boolean {
  const { climb, glide } = leisure.def.use!.track!;
  const { since } = leisure;
  const on = (spot: UseSpot, lift = 0): void => put(self, toy.x + spot.x, toy.y + spot.y, spot.z + lift, spot.z);
  const between = (from: UseSpot, to: UseSpot, t: number, arc: number): void => on({ x: lerp(from.x, to.x, t), y: lerp(from.y, to.y, t), z: lerp(from.z, to.z, t) }, Math.sin(t * Math.PI) * arc);
  switch (leisure.phase) {
    case '': {
      self.face(toy);
      const isTaken = others(self, leisure, world).some((other) => ['foot', 'climb', 'top', 'glide'].includes(other.leisure!.phase));
      if (isTaken && self.mind.timer <= 0) {
        self.mind.timer = randomBetween(0.7, 1.4);
        self.hop(randomBetween(80, 130));
      }
      if (isTaken || since < 0.3 || leisure.isOver) return true;
      leisure.from = { x: self.x - toy.x, y: self.y - toy.y };
      go(leisure, 'foot');
      return false;
    }
    case 'foot': {
      const t = Math.min(1, since / 0.38);
      const foot = { x: climb[0]!.x - 6, y: climb[0]!.y, z: 0 };
      put(self, toy.x + lerp(leisure.from.x, foot.x, t), toy.y + lerp(leisure.from.y, foot.y, t), Math.abs(Math.sin(t * Math.PI * 2)) * 5, 0);
      look(self, 2);
      if (t === 1) go(leisure, 'climb');
      return false;
    }
    case 'climb': {
      const path = [{ x: climb[0]!.x - 6, y: climb[0]!.y, z: 0 }, ...climb, glide[0]!];
      const step = Math.min(path.length - 2, Math.floor(since / SLIDE.step));
      between(path[step]!, path[step + 1]!, Math.min(1, since / SLIDE.step - step), step === path.length - 2 ? 7 : 3);
      look(self, 3);
      if (step !== leisure.count) {
        leisure.count = step;
        self.jolt(2.2);
        // Chaque marche sonne un peu plus haut.
        world.playSound('drop', 1.25 + step * 0.13, 0.22);
      }
      if (since < SLIDE.step * (path.length - 1)) return false;
      self.jolt(3);
      self.mind.timer = randomBetween(...SLIDE.look);
      go(leisure, 'top');
      return false;
    }
    case 'top':
      on(glide[0]!);
      look(self, since < 0.25 ? 0 : 2);
      // Tout en haut, la première fois, on hésite un peu.
      if (since - dt < 0.2 && since >= 0.2 && leisure.rounds === 0) world.emote(self, 'surprise');
      if (since > self.mind.timer + (leisure.rounds === 0 ? 0.6 : 0)) {
        world.playSound('pickup', 1.35, 0.4);
        go(leisure, 'glide');
      }
      return false;
    case 'glide': {
      let left = SLIDE.start * since + SLIDE.pull * since * since;
      let i = 0;
      const reach = (n: number): number => Math.hypot(glide[n + 1]!.x - glide[n]!.x, glide[n + 1]!.z - glide[n]!.z);
      while (i < glide.length - 2 && left > reach(i)) left -= reach(i++);
      const [a, b] = [glide[i]!, glide[i + 1]!];
      const t = Math.min(1, left / reach(i));
      between(a, b, t, 0);
      look(self, 2);
      self.dip = { depth: SLIDE.dip, into: 'seat' };
      self.lean = Math.atan2(a.z - b.z, b.x - a.x) * 0.45;
      if (i < glide.length - 2 || t < 1) return false;
      self.dip = null;
      self.lean = 0;
      const land = world.terrain.nearestWalkable({ x: self.x + SLIDE.reach, y: toy.y + 3 }, world.canSwim(self.species));
      leisure.from = { x: land.x - toy.x, y: land.y - toy.y };
      go(leisure, 'leap');
      return false;
    }
    case 'leap': {
      const end = glide[glide.length - 1]!;
      const t = Math.min(1, since / SLIDE.leap);
      put(self, toy.x + lerp(end.x, leisure.from.x, t), toy.y + lerp(end.y, leisure.from.y, t), lerp(end.z, 0, t) + Math.sin(t * Math.PI) * 8, 0);
      if (t < 1) return false;
      self.perch = null;
      self.jolt(6);
      world.playSound('drop');
      world.spray(self, 3, CRUMBS[leisure.def.id === 'plank_slide' ? 'straw' : 'seat'], { count: 9, power: 85 });
      if (chance(0.6)) world.emote(self, chance(0.5) ? 'heart' : 'music');
      leisure.rounds++;
      go(leisure, 'back');
      return false;
    }
    default:
      // Encore un tour ! On reprend le chemin de l'échelle.
      if (since < 0.45) return true;
      if (since - dt < 0.45 && !setCourse(self, world, leisure.approach)) leisure.isOver = true;
      if (followCourse(self, dt, runningPace(self, 1.3, 58)) !== 'moving') {
        leisure.count = -1;
        go(leisure, '');
      }
      return true;
  }
}

// ── Trampoline ───────────────────────────────────────────────────────────────

/** La toile se creuse, puis renvoie en l'air ; une fois sur deux, on en profite pour faire un tour sur soi-même. */
function bounce(self: Actor, leisure: Leisure, toy: DecorInstance, world: World): boolean {
  const { since, height } = leisure;
  if (leisure.phase !== 'air') {
    const t = Math.min(1, since / CANVAS.press);
    const depth = Math.sin(t * Math.PI);
    put(self, leisure.seat.x, leisure.seat.y, height - (leisure.def.use?.sway?.z ?? 0) * depth, height);
    toy.pose = Math.max(poseOf(toy), depth);
    if (t < 1) return leisure.rounds > 1;
    const power = leisure.isCheered ? CANVAS.cheered : randomBetween(...CANVAS.power);
    leisure.isCheered = false;
    self.z = height;
    self.vz = power;
    self.jolt(-4);
    // Le premier saut est timide ; ensuite, on tourne.
    leisure.count = leisure.rounds > 0 && (power > 320 || chance(0.5)) ? (chance(0.5) ? 1 : -1) : 0;
    world.playSound('boing', clamp(0.78 + power / 900, 0.9, 1.25), 0.32);
    leisure.rounds++;
    leisure.span = (2 * power) / 900;
    go(leisure, 'air');
    return false;
  }
  look(self, Math.round((since / leisure.span) * 8) * leisure.count);
  if (since > 0.12 && self.isGrounded) {
    if (chance(0.25)) world.emote(self, chance(0.6) ? 'music' : 'heart');
    go(leisure, '');
  }
  return false;
}

// ── Baquet et piscines ───────────────────────────────────────────────────────

/** On flotte, on tourne en rond, et de temps en temps on éclabousse tout. */
function splash(self: Actor, leisure: Leisure, _toy: DecorInstance, world: World): boolean {
  const { since, height, seat } = leisure;
  const { mind } = self;
  const wet = (count: number, power: number): void => world.spray({ x: self.x, y: self.y }, height + 2, CRUMBS.water, { count, power, spread: 14 });
  if (leisure.phase === '' || leisure.phase === 'air') {
    // Il vient d'arriver, ou il retombe : plouf !
    if (leisure.phase === 'air' && (since < 0.1 || !self.isGrounded)) {
      self.dip = { depth: Math.max(0, leisure.def.use!.dip - (self.z - height)), into: 'water' };
      return false;
    }
    wet(14, 105);
    world.playSound('splash', randomBetween(0.95, 1.15), 0.5);
    if (chance(0.6)) world.emote(self, chance(0.5) ? 'music' : 'heart');
    mind.timer = randomBetween(1.4, 2.6);
    go(leisure, 'float');
  }
  put(self, seat.x, seat.y, height + Math.sin(since * 2.7 + self.phase * 6) * 1.2, height);
  self.dip = { depth: leisure.def.use!.dip, into: 'water' };
  if (mind.timer > 0 && !leisure.isCheered) return true;
  mind.timer = randomBetween(1.3, 2.8);
  if (leisure.isCheered || chance(0.4)) {
    leisure.isCheered = false;
    self.vz = randomBetween(130, 185);
    self.jolt(-3);
    wet(5, 70);
    go(leisure, 'air');
    return false;
  }
  // Un petit coup de patte dans l'eau.
  look(self, Math.floor(randomBetween(-2, 3)));
  self.jolt(2);
  wet(4, 60);
  world.playSound('splash', 1.5, 0.16);
  return true;
}

// ── Tas de paille et bassin de balles ────────────────────────────────────────

/** On s'y enfonce, on disparaît pour de bon… et on en jaillit. */
function dive(self: Actor, leisure: Leisure, toy: DecorInstance, world: World, dt: number): boolean {
  const { since, height, seat } = leisure;
  const { mind } = self;
  const { dip, filling } = leisure.def.use!;
  const body = world.headHeight(self) + 4;
  const sink = (depth: number): void => {
    self.dip = { depth, into: filling };
  };
  const shake = (count: number, power: number, volume: number): void => {
    toy.rustle = 0.25;
    world.spray({ x: self.x, y: self.y }, height + 3, CRUMBS[filling], { count, power, spread: 16 });
    world.playSound('rustle', randomBetween(0.9, 1.15), volume);
  };
  switch (leisure.phase) {
    case 'under': {
      put(self, seat.x, seat.y, height);
      sink(lerp(dip, body, Math.min(1, since / 0.2)));
      if (since > leisure.count * 0.5 + 0.35 && since < leisure.span - 0.2) {
        leisure.count++;
        shake(3, 60, 0.18);
      }
      if (since < leisure.span) return false;
      look(self, chance(0.6) ? 0 : chance(0.5) ? 1 : 7);
      self.vz = randomBetween(200, 250);
      shake(16, 125, 0.45);
      if (chance(0.7)) world.emote(self, chance(0.5) ? 'music' : 'heart');
      go(leisure, 'air');
      return false;
    }
    case 'air':
      // Il jaillit : son corps sort à mesure qu'il monte, puis replonge à mi-corps.
      sink(self.vz > 0 ? Math.max(0, body * (1 - since / 0.12)) : Math.max(0, dip - (self.z - height)));
      if (since > 0.12 && self.isGrounded) {
        shake(6, 75, 0.25);
        mind.timer = randomBetween(1.2, 2.6);
        go(leisure, 'in');
      }
      return false;
    default:
      put(self, seat.x, seat.y, height);
      sink(dip);
      if (leisure.phase === '') {
        shake(9, 90, 0.35);
        mind.timer = randomBetween(0.7, 1.4);
        go(leisure, 'in');
      }
      if (mind.timer > 0 && !leisure.isCheered) {
        if (chance(dt * 0.8)) self.jolt(1.8);
        return true;
      }
      leisure.isCheered = false;
      leisure.count = 0;
      leisure.span = randomBetween(1, 1.9);
      shake(7, 80, 0.3);
      go(leisure, 'under');
      return false;
  }
}

// ── Bac à sable ──────────────────────────────────────────────────────────────

/** Le sable vole derrière lui à mesure que le trou se creuse ; puis il change de coin. */
function dig(self: Actor, leisure: Leisure, _toy: DecorInstance, world: World): boolean {
  const { since, height, seat } = leisure;
  const { mind } = self;
  const isDigging = leisure.phase === 'dig';
  put(self, seat.x, seat.y, height);
  if (!isDigging) {
    self.dip = null;
    if (leisure.phase !== '' && since < leisure.span && !leisure.isCheered) return true;
    leisure.isCheered = false;
    leisure.count = chance(0.5) ? 1 : -1;
    leisure.span = randomBetween(2.2, 3.6);
    go(leisure, 'dig');
    return false;
  }
  look(self, leisure.count > 0 ? 1 : 7);
  self.dip = { depth: Math.min(5, since * 2.2), into: 'sand' };
  if (mind.timer <= 0) {
    mind.timer = randomBetween(0.24, 0.36);
    self.jolt(2.4);
    world.spray({ x: self.x - leisure.count * 6, y: self.y }, height + 2, CRUMBS.sand, { count: 6, power: 95, spread: 5, side: -leisure.count * 60 });
    world.playSound('drop', randomBetween(1.8, 2.2), 0.14);
  }
  if (since < leisure.span) return false;
  // Il se secoue, tout fier.
  look(self, 0);
  world.emote(self, chance(0.35) ? 'surprise' : 'music');
  self.jolt(-4);
  leisure.span = randomBetween(0.9, 1.6);
  go(leisure, 'rest');
  return true;
}

// ── Balançoire en pneu et poney à bascule ────────────────────────────────────

/** Il se donne de l'élan ; la balançoire, elle, continue un moment toute seule (voir World.settle). */
function swing(self: Actor, leisure: Leisure, toy: DecorInstance, world: World, dt: number): boolean {
  const { sway, dip } = leisure.def.use!;
  const { seat, height } = leisure;
  const beat = beatOf(toy);
  const [pose, pace] = [poseOf(toy), toy.pace ?? 0];
  const force = Math.hypot(pose, pace / beat);
  if (leisure.isCheered) {
    leisure.isCheered = false;
    toy.pace = pace + Math.sign(pace || 1) * beat * 0.5;
    world.playSound('creak', 1.1, 0.25);
  } else if (force < 0.92) toy.pace = pace + Math.sign(pace || 1) * beat * 0.55 * dt;
  toy.pose = pose;
  if (Math.sign(pace) !== Math.sign(leisure.span) && force > 0.35) world.playSound('creak', randomBetween(0.85, 1), 0.1);
  leisure.span = Math.sign(pace);
  // Sa place suit le dessin, qui avance par images.
  const at = drawnPose(toy, world);
  put(self, seat.x + sway!.x * at, seat.y, height + sway!.z * at * at);
  self.lean = sway!.angle * at;
  if (dip > 0) {
    self.dip = { depth: dip, into: 'seat' };
    // Assis dans le pneu, il nous regarde, ou regarde où il va.
    look(self, force < 0.5 || leisure.rounds % 2 === 0 ? 0 : pace > 0 ? 1 : 7);
  } else look(self, sway!.x > 0 ? 2 : sway!.x < 0 ? 6 : seat.y < toy.y ? 0 : 4);
  if (self.mind.timer <= 0) {
    self.mind.timer = randomBetween(2.4, 4.4);
    leisure.rounds++;
    if (leisure.since > 1) world.emote(self, chance(0.7) ? 'music' : 'heart');
  }
  // Il attend de repasser près du sol pour descendre.
  return Math.abs(at) < 0.4;
}

// ── Balançoire à bascule ─────────────────────────────────────────────────────

/** À deux, on monte chacun son tour ; seul, on reste en bas à attendre quelqu'un. */
function seesaw(self: Actor, leisure: Leisure, toy: DecorInstance, world: World, dt: number): boolean {
  const { sway } = leisure.def.use!;
  const side = Math.sign(leisure.seat.x - toy.x);
  const partner = others(self, leisure, world).find(({ perch }) => perch !== null);
  // Le premier arrivé mène la danse : les deux bouts suivent la même planche.
  const leads = !partner || partner.uid > self.uid;
  if (leads) {
    const goal = partner ? (Math.floor(world.time / TURN) % 2 === 0 ? 1 : -1) : -side;
    const before = poseOf(toy);
    toy.pose = before + clamp(goal - before, -dt * 5.4, dt * 5.4);
    if (Math.sign(goal - before) !== 0 && Math.abs(goal - toy.pose) < 0.01) world.playSound('creak', randomBetween(0.95, 1.1), partner ? 0.12 : 0.07);
  }
  const at = drawnPose(toy, world);
  const isLow = at * side < 0;
  put(self, leisure.seat.x, leisure.seat.y, leisure.height + sway!.z * at * side);
  self.lean = sway!.angle * at;
  look(self, partner || chance(0.99) ? (side < 0 ? 2 : 6) : 0);
  if (leisure.count !== Number(isLow)) {
    leisure.count = Number(isLow);
    self.jolt(isLow ? 4 : -3);
    leisure.rounds++;
  }
  if (self.mind.timer <= 0) {
    self.mind.timer = randomBetween(2.2, 4.2);
    if (partner) world.emote(self, chance(0.6) ? 'music' : 'heart');
    else self.jolt(3);
  }
  leisure.isCheered = false;
  // Celui qui descend laisse l'autre retomber : on attend d'être en bas.
  return isLow;
}

/** Le balancement tel qu'il est dessiné, image par image. */
function drawnPose(toy: DecorInstance, world: World): number {
  const count = world.framesOf(toy.def);
  const [frame, middle] = [poseFrame(toy, count), (count - 1) / 2];
  if (middle === 0) return poseOf(toy);
  const rank = toy.def.use?.action === 'seesaw' ? frame : frame === 0 ? middle : frame <= middle ? frame - 1 : frame;
  return (rank - middle) / middle;
}

/** Ce qui bouge finit sa course tout seul : une corde bat de moins en moins fort, une toile se retend. */
export function settleToy(toy: DecorInstance, dt: number): void {
  if (toy.pose === undefined) return;
  const { action } = toy.def.use ?? {};
  if (action === 'bounce') {
    toy.pose = Math.max(0, toy.pose - dt * 8);
    if (toy.pose === 0) delete toy.pose;
    return;
  }
  if (action !== 'swing') return;
  const beat = beatOf(toy);
  const pace = (toy.pace ?? 0) - (beat * beat * toy.pose + 0.42 * (toy.pace ?? 0)) * dt;
  toy.pose = clamp(toy.pose + pace * dt, -1, 1);
  toy.pace = Math.abs(toy.pose) === 1 ? pace * 0.6 : pace;
  if (Math.hypot(toy.pose, toy.pace / beat) < 0.0005) {
    delete toy.pose;
    delete toy.pace;
  }
}

export const isPushable = ({ def }: DecorInstance): boolean => def.use?.action === 'bounce' || def.use?.action === 'swing';

/** Un coup de main du joueur : la balançoire part, la toile se creuse. */
export function nudge(toy: DecorInstance, from: Point, world: World): void {
  if (toy.def.use?.action === 'bounce') {
    toy.pose = 1;
    world.playSound('boing', 1.1, 0.25);
    return;
  }
  const pace = toy.pace ?? 0;
  toy.pose = poseOf(toy);
  toy.pace = pace + (Math.abs(pace) > 0.6 ? Math.sign(pace) : from.x > toy.x ? -1 : 1) * beatOf(toy) * 0.6;
  world.playSound('creak', randomBetween(0.9, 1.1), 0.25);
}
