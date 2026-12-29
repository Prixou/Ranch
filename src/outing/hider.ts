import { mapScale } from '../assets/sheet';
import { chance, clamp, distance, pick, randomBetween } from '../core/math';
import type { CreatureRecord, Point, SpeciesDef } from '../core/types';
import { FACING } from '../minigames/stage';
import { Actor } from '../world/actor';
import type { DecorInstance } from '../world/things';
import type { Lair } from '../world/world';
import { perchOf } from './hideouts';
import type { Search } from './search';
import { along, lengthOf, printAt, smooth, STRIDE, Trail, walk, type Print } from './trail';

/** Joie d'une prise avant qu'il ne reparte. */
const JOY = 0.7;
/** Ce qui dépasse de la cachette, en pixels. */
const PEEK = 10;
/** Les traces s'arrêtent au moins à cette distance de lui, et au bord du cercle s'il est large ; une autre cachette, aussi proche, laisse un doute. */
const TRAIL_END = 58;
const DOUBT = 130;
/** Deux inséparables ne se cachent ni au même endroit, ni bien loin l'un de l'autre. */
const APART: readonly [number, number] = [70, 300];
/** Surpris, il bondit sur place avant de détaler, hors d'atteinte. La première fois, plus longtemps et il court moins vite : le temps de comprendre. */
const STARTLE = 0.35;
const FIRST_STARTLE = 0.7;
const FIRST_PACE = 0.8;
/** Sa course, en pixels par seconde, et ce qu'y ajoute chaque niveau de difficulté. */
const PACE = 112;
const PACE_PER_LEVEL = 15;
/** Chaque fuite réussie l'essouffle, jusqu'à la prochaine prise : on finit toujours par le rattraper. */
const TIRED = { share: 0.12, most: 3 };
/** Il court par à-coups, d'autant plus marqués qu'il est difficile. */
const JERK = { rate: 9, share: 0.06, perLevel: 0.055 };
/** Frôlé, il pique un sprint : taper au hasard ne sert à rien. Les courants, eux, ne s'en aperçoivent pas. */
const SPURT_LEVEL = 2;
const NEAR_MISS = 80;
const SPURT = { time: 0.4, pace: 1.3 };
/** À partir de ce niveau, il feinte : un demi-tour en pleine course. */
const FEINT_LEVEL = 3;
const FEINT_TIME = 0.4;
/** Une fois caché sous nos yeux, il se tient tranquille ce temps-là : à nous d'avoir regardé où il allait. */
const LIE_LOW = 2.5;
/** Tolérance autour de lui pendant qu'il court, en pixels, et ce qu'en retire chaque niveau. */
const CATCH_REACH = 20;
const REACH_PER_LEVEL = 1.6;
/** Marge de l'écran au-delà de laquelle la vue le suit, de 0 à 0,5. */
const FOLLOW_MARGIN = 0.22;
/** Même marge, pour juger que l'on est arrivé près de la cachette : avant, rien ne la trahit. */
export const ARRIVAL_MARGIN = 0.14;
/** Son cercle, décalé de sa cachette de cette part du rayon au plus. */
const LAIR_OFF = 0.5;

export type HiderPhase = 'hidden' | 'fleeing' | 'caught' | 'over';

/** Un joueur de cache-cache : ses traces mènent à sa première cachette, puis il court de l'une à l'autre. */
export class Hider {
  phase: HiderPhase = 'hidden';
  phaseTime = 0;
  caught = 0;
  escapes = 0;
  /** Débusqué au moins une fois : il n'y a plus de piste à suivre, on l'a vu courir. */
  isFlushed = false;
  /** Il repart juste après une prise : on le laisse atteindre sa cachette. */
  isReleased = false;
  hideout: DecorInstance | null = null;
  /** La zone où le chercher, une fois la piste finie. */
  lair: Lair | null = null;
  readonly actor: Actor;
  private readonly hideouts: readonly DecorInstance[];
  private trails: Trail[] = [];
  /** Fuites de suite, depuis la dernière prise. */
  private missed = 0;
  private peek: { side: -1 | 1; age: number } | null = null;
  /** Sa course jusqu'à la cachette suivante. */
  private flight: { path: Point[]; length: number; done: number; steps: number; trail: Trail; feintAt: number } | null = null;
  private nextClue = 1;
  /** Plus aucune cachette où aller : il s'avoue vaincu. */
  private isStuck = false;
  /** Ce qui reste de son sprint, et de son demi-tour. */
  private spurt = 0;
  private feint = 0;

  constructor(
    private readonly search: Search,
    readonly record: CreatureRecord,
    private readonly species: SpeciesDef,
  ) {
    const { world, places } = search;
    this.actor = new Actor(record, species);
    const start = world.findActor(record.uid);
    if (start) Object.assign(this.actor, { x: start.x, y: start.y });
    this.hideouts = places.fitFor(world.headHeight(this.actor));
  }

  // ── Ce que voit le joueur ──────────────────────────────────────────────────

  /** Vrai quand on l'a attrapé autant de fois qu'il le fallait : il attend là, tout content. */
  get isDone(): boolean {
    return this.phase === 'caught' && (this.isStuck || this.caught >= this.search.goalEach);
  }

  /** Vrai s'il se montre : il dépasse, il court, ou il fête une prise. */
  get isShown(): boolean {
    return this.phase !== 'hidden' || this.peek !== null;
  }

  /** Vrai pendant sa course : c'est là, et là seulement, qu'on peut l'attraper. */
  get canGrab(): boolean {
    return this.phase === 'fleeing' && !this.isReleased && this.phaseTime > this.pause;
  }

  get isSprinting(): boolean {
    return this.spurt > 0;
  }

  get prints(): Print[] {
    return this.trails.flatMap(({ prints }) => prints);
  }

  touches({ x, y }: Point): boolean {
    const { actor, search } = this;
    const height = search.world.headHeight(actor);
    return distance({ x, y }, { x: actor.x, y: actor.y - actor.z - height / 2 }) < CATCH_REACH - search.level * REACH_PER_LEVEL + height / 4;
  }

  /** Le voilà, en fouillant sa cachette ou en le surprenant quand il dépasse. */
  isFoundAt(point: Point, spot: DecorInstance | null): boolean {
    return this.phase === 'hidden' && this.hideout !== null && (spot === this.hideout || (this.peek !== null && this.touches(point)));
  }

  /** Frôlé en pleine course, il accélère. */
  brush(point: Point): void {
    if (!this.canGrab || this.search.level < SPURT_LEVEL || this.spurt > 0 || distance(point, this.actor) >= NEAR_MISS) return;
    this.spurt = SPURT.time;
    this.search.play('drop', 1.8, 0.4);
  }

  /** La suite de sa piste, si elle sort de l'écran ; près du but, le cercle lui-même. */
  get nextStep(): Point | null {
    const { lair, search } = this;
    if (!lair || search.isInView({ x: lair.x, y: lair.y + 20 }, 0.08)) return null;
    const prints = this.trails[0]?.prints ?? [];
    const last = prints.reduce((found, { x, y }, i) => (search.isInView({ x, y: y + 20 }, 0.1) ? i : found), -1);
    return last < 0 ? lair : (prints[last + 5] ?? lair);
  }

  // ── Déroulement ────────────────────────────────────────────────────────────

  update(dt: number): void {
    const { actor } = this;
    this.phaseTime += dt;
    actor.animate(dt, 0);
    for (const trail of this.trails) trail.update(dt);
    if (this.phase === 'hidden') {
      this.giveClues(dt);
      // Débusqué puis recaché : la zone revient quand il ne bouge plus.
      if (this.isFlushed && !this.lair && this.phaseTime > LIE_LOW * 0.6) this.markLair();
      if (this.lair) this.lair.age += dt;
    } else if (this.phase === 'fleeing') this.flee(dt);
    else {
      actor.z = Math.abs(Math.sin(this.phaseTime * 7)) * 7;
      if (this.phase === 'caught' && this.phaseTime > JOY && !this.isDone) this.release();
    }
  }

  private enter(phase: HiderPhase): void {
    this.lair = null;
    this.phase = phase;
    this.phaseTime = 0;
    this.peek = null;
  }

  /** Il part d'où il est, et ses traces mènent à sa première cachette. `near` : celle de son inséparable, dont il ne s'éloigne pas trop. */
  hide(near: DecorInstance | null): boolean {
    const { search } = this;
    const { world, level } = search;
    const from = world.terrain.nearestWalkable(this.actor);
    const free = this.hideouts.filter((spot) => spot !== near && (!near || (distance(spot, near) > APART[0] && distance(spot, near) < APART[1])));
    // Sur un grand écran, il file plus loin : sinon la cachette serait visible dès le départ.
    const nearest = clamp(search.camera.visibleArea().width * 0.55, 190, 350);
    const around = free.filter((spot) => distance(spot, from) > nearest && distance(spot, from) < nearest + 130 + level * 20);
    const doubtful = around.filter((spot) => search.places.spots.some((other) => other !== spot && distance(other, spot) < DOUBT));
    this.hideout = pick(doubtful) ?? pick(around) ?? pick(free) ?? pick(this.hideouts.filter((spot) => spot !== near)) ?? null;
    if (this.hideout) this.leaveTrail(from, this.hideout);
    return this.hideout !== null;
  }

  /** Débusqué : il sursaute, puis court vers une autre cachette. */
  startle(): void {
    const { actor, hideout, search } = this;
    if (!hideout) return;
    this.isFlushed = true;
    this.isReleased = false;
    hideout.rustle = 0.5;
    Object.assign(actor, { ...this.footOf(hideout), z: 0, vx: 0, vy: 0, direction: 'down', direction8: FACING.down, mood: 'idle', isSought: true });
    search.world.emote(actor, 'surprise');
    search.play('drop', 1.6, 0.8);
    search.follow(this);
    // Nulle part où filer : il se laisse attraper.
    if (this.runAway()) this.enter('fleeing');
    else this.seize();
  }

  /** Après une prise, il file se cacher de nouveau : on le suit des yeux. */
  private release(): void {
    this.isReleased = true;
    this.actor.z = 0;
    if (this.runAway()) this.enter('fleeing');
    else this.isStuck = true;
  }

  seize(): void {
    const { actor, search } = this;
    this.caught++;
    this.missed = 0;
    this.flight = null;
    this.enter('caught');
    Object.assign(actor, { vx: 0, vy: 0, direction: 'down', direction8: FACING.down, mood: 'happy', isSought: true });
    search.play('pet', 1.3);
    search.world.emote(actor, 'heart', 3);
    search.follow(this);
    search.camera.glideTo(actor);
  }

  /** Temps écoulé : il se montre, là où il était. */
  show(): void {
    const { actor, hideout } = this;
    if (this.phase === 'hidden' && hideout) {
      hideout.rustle = 0.4;
      Object.assign(actor, { x: hideout.x, y: hideout.y + 9 });
    }
    this.flight = null;
    this.enter('over');
    Object.assign(actor, { z: 0, vx: 0, vy: 0, direction: 'down', direction8: FACING.down, mood: 'idle', isSought: true });
    this.search.world.emote(actor, 'music');
  }

  private get isFirstFlight(): boolean {
    return this.caught + this.escapes === 0;
  }

  /** Le temps qu'il passe à sursauter ; il ne s'attrape qu'une fois lancé. */
  private get pause(): number {
    return this.isReleased ? 0 : this.isFirstFlight ? FIRST_STARTLE : STARTLE;
  }

  /** Choisit une autre cachette et le chemin pour y aller ; `false` s'il n'y en a pas. */
  private runAway(): boolean {
    const { hideout, actor, search } = this;
    const { terrain } = search.world;
    const from = terrain.nearestWalkable(actor);
    const routes = this.hideouts.flatMap((spot) => {
      if (spot === hideout || search.isTaken(spot) || distance(spot, from) < 110 || distance(spot, from) > 420) return [];
      const path = walk(terrain, [from, this.footOf(spot)]);
      return path ? [{ spot, path, length: lengthOf(path) }] : [];
    });
    // De préférence une course que l'on voit en entier, ni trop courte ni trop longue.
    const route = pick(routes.sort((a, b) => Math.abs(a.length - 210) - Math.abs(b.length - 210)).slice(0, 3));
    if (!route) return false;
    const trail = new Trail();
    this.trails = [...this.trails.filter(({ isGone }) => !isGone), trail];
    this.hideout = route.spot;
    this.spurt = this.feint = 0;
    const feintAt = search.level >= FEINT_LEVEL && !this.isFirstFlight ? route.length * randomBetween(0.35, 0.6) : Infinity;
    this.flight = { path: route.path, length: route.length, done: 0, steps: 0, trail, feintAt };
    return true;
  }

  private flee(dt: number): void {
    const { actor, flight, search } = this;
    if (!flight) return;
    if (this.phaseTime < this.pause) {
      actor.z = Math.abs(Math.sin((this.phaseTime / STARTLE) * Math.PI)) * 14;
      return;
    }
    actor.z = 0;
    this.spurt = Math.max(0, this.spurt - dt);
    this.feint = Math.max(0, this.feint - dt);
    if (!this.isReleased && flight.done > flight.feintAt) {
      flight.feintAt = Infinity;
      this.feint = FEINT_TIME;
    }
    const { level } = search;
    const pace = (PACE + level * PACE_PER_LEVEL) * (this.isFirstFlight ? FIRST_PACE : 1) * (1 - Math.min(this.missed, TIRED.most) * TIRED.share) * (this.spurt > 0 ? SPURT.pace : 1) * (1 + Math.sin(this.phaseTime * JERK.rate) * (JERK.share + level * JERK.perLevel));
    const speed = this.feint > 0 ? -pace * 0.7 : pace;
    flight.done = Math.max(0, flight.done + speed * dt);
    const { x, y, angle } = along(flight.path, flight.done);
    Object.assign(actor, { x, y, vx: Math.cos(angle) * speed, vy: Math.sin(angle) * speed });
    actor.faceMovement();
    for (; flight.steps * STRIDE < flight.done; flight.steps++) flight.trail.add(printAt(along(flight.path, flight.steps * STRIDE), angle, flight.steps), 1.5);
    if (search.isLead(this) && !search.isInView(actor, FOLLOW_MARGIN)) search.camera.glideTo(actor);
    if (flight.done < flight.length) return;
    // Le voilà caché, sous nos yeux : il suffit de l'y débusquer.
    if (!this.isReleased) {
      this.escapes++;
      this.missed++;
    }
    this.flight = null;
    if (this.hideout) this.hideout.rustle = 0.5;
    Object.assign(actor, { vx: 0, vy: 0, isSought: false });
    this.nextClue = LIE_LOW;
    search.play('drop', 1.2, 0.7);
    this.enter('hidden');
    search.hasMoved();
  }

  // ── Traces ─────────────────────────────────────────────────────────────────

  /** Une piste qui serpente jusqu'aux abords de la cachette. Plus c'est difficile, plus elle s'efface vite. */
  private leaveTrail(from: Point, hideout: DecorInstance): void {
    const { level, lairRadius, world } = this.search;
    const { terrain } = world;
    const goal = this.footOf(hideout);
    const middle = { x: (from.x + goal.x) / 2, y: (from.y + goal.y) / 2 };
    const detour = terrain.randomWalkable(middle, 40, 110);
    const path = smooth((detour && walk(terrain, [from, detour, goal])) ?? walk(terrain, [from, goal]) ?? [from, goal]);
    const length = lengthOf(path) - Math.max(TRAIL_END, lairRadius * 0.8);
    const pace = 42 + level * 9;
    // Un grand bond coupe la piste : il faut la retrouver plus loin.
    const leap = level >= 2 ? { from: length * 0.45, to: length * 0.45 + 40 + level * 10 } : null;
    const main = new Trail();
    this.print(main, path, length, pace, leap);
    this.trails = [main];
    if (level >= 3) this.leaveFalseTrail(path, length, pace, hideout);
  }

  /** Une fausse piste quitte la vraie, puis s'arrête net au milieu de rien. */
  private leaveFalseTrail(path: readonly Point[], length: number, pace: number, hideout: DecorInstance): void {
    const { terrain } = this.search.world;
    const fork = along(path, length * 0.3);
    const start = terrain.nearestWalkable(fork);
    for (let attempt = 0; attempt < 12; attempt++) {
      const end = terrain.randomWalkable(start, 110, 170);
      const branch = end && distance(end, hideout) > 170 && Math.abs(turnBetween(fork.angle, Math.atan2(end.y - start.y, end.x - start.x))) > 0.7 ? walk(terrain, [start, end]) : null;
      if (!branch) continue;
      const trail = new Trail();
      this.print(trail, smooth(branch), lengthOf(branch), pace, null, length * 0.3);
      this.trails.push(trail);
      return;
    }
  }

  private print(trail: Trail, path: readonly Point[], length: number, pace: number, leap: { from: number; to: number } | null, already = 0): void {
    for (let i = 0; i * STRIDE < length; i++) {
      const reach = i * STRIDE;
      if (leap && reach > leap.from && reach < leap.to) continue;
      const step = along(path, reach);
      trail.add(printAt(step, step.angle, i), 5 + (already + reach) / pace);
    }
  }

  /** Un cercle autour de sa cachette, jamais centré dessus : on sait où chercher, pas laquelle. */
  markLair(): void {
    const { hideout } = this;
    const radius = this.search.lairRadius;
    if (!hideout) return;
    const [angle, off] = [randomBetween(0, Math.PI * 2), radius * LAIR_OFF * Math.random()];
    this.lair = { x: hideout.x + Math.cos(angle) * off, y: hideout.y - 8 + Math.sin(angle) * off * 0.8, radius, age: 0 };
  }

  /** Où il se tient quand il entre dans une cachette ou en sort. */
  private footOf({ x, y }: DecorInstance): Point {
    return this.search.world.terrain.nearestWalkable({ x, y: y + 8 });
  }

  // ── Indices ────────────────────────────────────────────────────────────────

  private get peekLength(): number {
    return 1.4 - this.search.level * 0.12;
  }

  private giveClues(dt: number): void {
    const { hideout, search } = this;
    const { level } = search;
    if (!hideout) return;
    if (this.peek) this.showPeek(this.peek, hideout, dt);
    this.nextClue -= dt;
    if (this.nextClue > 0) return;
    this.nextClue = randomBetween(1.4, 2.2) + level * 0.15;
    if (!search.isInView(hideout, ARRIVAL_MARGIN)) {
      // La piste s'est effacée : un bruit remet sur la voie.
      if (this.trails.every(({ isGone }) => isGone)) search.callFrom(hideout);
      return;
    }
    // Le vent remue parfois un autre feuillage : seul ce qui dépasse ne trompe jamais.
    const decoy = chance(0.08 + level * 0.07) ? pick(search.others(hideout)) : undefined;
    if (decoy) this.shake(decoy);
    else if (chance(0.5)) this.shake(hideout);
    else {
      this.peek = { side: chance(0.5) ? 1 : -1, age: 0 };
      this.showPeek(this.peek, hideout, 0);
    }
  }

  private shake(spot: DecorInstance): void {
    spot.rustle = 0.6;
    this.search.play('drop', 1.9, 0.3);
  }

  /** Il sort le bout du museau sur le côté, puis se ravise. */
  private showPeek(peek: { side: -1 | 1; age: number }, hideout: DecorInstance, dt: number): void {
    const { world, places } = this.search;
    peek.age += dt;
    if (peek.age > this.peekLength) {
      this.peek = null;
      return;
    }
    const bounds = places.boundsOf(hideout);
    const { sheet } = world.poseOf(this.actor);
    const width = sheet.visibleArea.width * mapScale(this.species, sheet);
    const reach = Math.max(4, bounds.width / 2 - width / 2) + Math.sin((peek.age / this.peekLength) * Math.PI) * PEEK - 2;
    Object.assign(this.actor, {
      x: hideout.x + peek.side * reach,
      y: hideout.y - 1,
      z: perchOf(bounds.height),
      facing: peek.side,
      direction: peek.side > 0 ? 'right' : 'left',
      direction8: peek.side > 0 ? FACING.right : FACING.left,
      mood: 'idle',
    });
  }
}

/** Écart entre deux directions, de -π à π. */
const turnBetween = (a: number, b: number): number => Math.atan2(Math.sin(b - a), Math.cos(b - a));
