import { chance, clamp, damp, randomBetween } from '../core/math';
import type { Medal, Point } from '../core/types';
import { decorOf, drawSignal, medalFor, READY_TIME, type Minigame, type MinigameSetup, type Outcome } from './minigame';
import { FACING, type Stage } from './stage';

/** Longueur des lianes, en pixels de jeu, et pesanteur. */
const ROPE = 88;
const GRAVITY = 620;
/** Angle atteint une fois l'élan pris, en radians. */
const SWING = 1.08;
/** L'élan revient tout seul, à ce rythme. */
const PUSH = 1.7;
/** Un petit saut en plus au moment de lâcher, et ce qu'y ajoute chaque point de Saut au-dessus de 3. */
const LEAP = 1.05;
const LEAP_GIFT = 0.018;
/** Distance à laquelle une liane s'attrape : sur le côté, et sous son bout. Chaque point de Technique au-dessus de 3 allonge le bras. */
const REACH = 8;
const STRETCH = 9;
const STRETCH_GIFT = 2.5;
/** Trop près de la branche, on passe par-dessus. */
const TOO_HIGH = 14;
/** Écart entre deux lianes, ce que chacune y ajoute, et le plus grand écart. */
const GAP = 100;
const GAP_GROWTH = 1.1;
const GAP_MAX = 126;
/** Du départ des lianes jusqu'au tapis de feuilles. */
const DROP = 172;
const PLAY_TIME = 45;
/** Secondes gagnées avec une baie. */
const BERRY_TIME = 2;
const BERRY_CHANCE = 0.16;
const LANDED_TIME = 0.8;
const CLIMB_TIME = 0.5;
const PARTY_TIME = 1.6;
/** Sur les premières lianes, le jeu montre quand lâcher. */
const COACHED = 3;

const LEAVES = ['#8ed06f', '#5fae62', '#3f8a5b'] as const;

interface Vine extends Point {
  /** Balancement de la liane quand personne n'y est accroché. */
  angle: number;
  spin: number;
  /** Baie suspendue en l'air juste après elle. */
  berry: Point | null;
}

type Phase = 'swinging' | 'flying' | 'landed' | 'climbing' | 'over';

/** La liane, vue de côté : l'ami se balance, on le lâche au bon moment, et il s'envole jusqu'à la suivante. */
export class VineSwing implements Minigame {
  outcome: Outcome | null = null;
  private time = 0;
  private timeLeft = PLAY_TIME;
  private phase: Phase = 'swinging';
  private phaseTime = 0;
  private readonly vines: Vine[] = [];
  /** Liane tenue, ou la dernière que l'on a tenue. */
  private held = 0;
  private best = 0;
  /** Balancement : angle avec la verticale, vitesse, et distance entre la branche et la main. */
  private angle = -0.95;
  private spin = 0;
  private grip = ROPE;
  /** Sa main, et sa vitesse en vol. */
  private hand: Point = { x: 0, y: 0 };
  private velocity: Point = { x: 0, y: 0 };
  private from: Point = { x: 0, y: 0 };
  private view: number | null = null;
  private readonly leaves: { x: number; y: number; vx: number; vy: number; age: number; color: string }[] = [];
  private shout: { text: string; age: number } | null = null;
  private readonly size: { width: number; height: number };
  private readonly leap: number;
  private readonly stretch: number;
  /** Les lianes des forêts plus anciennes bougent toutes seules. */
  private readonly sway: number;

  constructor(private readonly setup: MinigameSetup) {
    const { stage, difficulty } = setup;
    const { record, species } = setup.friend ?? setup.wild;
    this.size = stage.sizeOf(species, record.variant);
    this.leap = LEAP + (record.qualities.jump - 3) * LEAP_GIFT;
    this.stretch = STRETCH + (record.qualities.technique - 3) * STRETCH_GIFT;
    this.sway = Math.max(0, difficulty - 1) * 0.12;
    this.grow();
    this.follow();
  }

  get hint(): string {
    switch (this.phase) {
      case 'landed':
      case 'climbing':
        return 'Dans les feuilles ! Il remonte…';
      case 'over':
        return 'Terminé !';
      default:
        return this.best < COACHED ? 'Touchez l’écran pour lâcher la liane' : 'Lâchez quand il s’élance vers l’avant';
    }
  }

  get score(): string {
    return `Lianes ${this.best}\n${Math.ceil(this.timeLeft)} s`;
  }

  // ── Commandes ──────────────────────────────────────────────────────────────

  press(): void {
    if (this.phase !== 'swinging' || this.time < READY_TIME) return;
    const speed = this.spin * this.grip * this.leap;
    this.velocity = { x: Math.cos(this.angle) * speed, y: -Math.sin(this.angle) * speed };
    Object.assign(this.vines[this.held]!, { angle: this.angle, spin: this.spin * 0.4 });
    this.enter('flying');
    this.setup.play('pickup', 1.1, 0.6);
  }

  // ── Simulation ─────────────────────────────────────────────────────────────

  update(dt: number): void {
    this.time += dt;
    this.phaseTime += dt;
    this.grow();
    for (const [i, vine] of this.vines.entries()) {
      if (i === this.held && this.isHanging) continue;
      vine.spin += (-(GRAVITY / ROPE) * Math.sin(vine.angle) - vine.spin * 1.6) * dt;
      vine.angle += vine.spin * dt;
    }
    for (const leaf of this.leaves) {
      leaf.age += dt;
      leaf.vy += 260 * dt;
      leaf.x += leaf.vx * dt;
      leaf.y += Math.min(leaf.vy, 60) * dt;
    }
    if (this.shout && (this.shout.age += dt) > 0.9) this.shout = null;
    if (this.time > READY_TIME && this.phase !== 'over') this.timeLeft = Math.max(0, this.timeLeft - dt);

    if (this.phase === 'swinging' || this.phase === 'over') this.swing(dt);
    else if (this.phase === 'flying') this.fly(dt);
    else if (this.phase === 'landed') {
      if (this.phaseTime > LANDED_TIME) {
        this.from = { ...this.hand };
        Object.assign(this, { angle: -0.8, spin: 0, grip: ROPE });
        this.enter('climbing');
      }
    } else this.climb();

    const target = this.focus - this.setup.stage.width * 0.34;
    this.view = damp(this.view ?? target, target, 5, dt);

    // La dernière envolée se termine toujours : on ne coupe pas un saut en plein vol.
    if (this.timeLeft <= 0 && this.phase === 'swinging') {
      this.enter('over');
      this.setup.play(this.medal ? 'evolve' : 'pet', 1, 0.8);
    }
    if (this.phase === 'over' && this.phaseTime > PARTY_TIME) this.finish();
  }

  private swing(dt: number): void {
    // Accroché plus haut, il se laisse glisser jusqu'au bout.
    this.grip = Math.min(ROPE, this.grip + 70 * dt);
    this.spin += (-GRAVITY / this.grip) * Math.sin(this.angle) * dt;
    const energy = (this.grip * this.spin ** 2) / 2 + GRAVITY * (1 - Math.cos(this.angle));
    const wanted = GRAVITY * (1 - Math.cos(SWING));
    const side = Math.sign(this.spin) || 1;
    if (energy < wanted) this.spin += side * PUSH * dt;
    else this.spin -= side * PUSH * dt;
    this.angle += this.spin * dt;
    this.follow();
  }

  private fly(dt: number): void {
    const { hand, velocity } = this;
    velocity.y += GRAVITY * dt;
    hand.x += velocity.x * dt;
    hand.y += velocity.y * dt;
    for (const vine of this.vines) {
      if (vine.berry && Math.hypot(vine.berry.x - hand.x, vine.berry.y - hand.y - this.size.height * 0.4) < 17) {
        this.scatterLeaves(vine.berry, 4);
        vine.berry = null;
        this.timeLeft += BERRY_TIME;
        this.shout = { text: `+${BERRY_TIME} s`, age: 0 };
        this.setup.play('eat', 1.2, 0.8);
      }
    }
    const caught = this.vineAt(hand, this.phaseTime);
    if (caught !== null) this.grab(caught);
    else if (hand.y > DROP - this.size.height * 0.7) {
      hand.y = DROP - this.size.height * 0.7;
      this.enter('landed');
      this.scatterLeaves({ x: hand.x, y: DROP - 6 }, 16);
      this.setup.play('drop', 0.7, 0.8);
    }
  }

  /** Liane à portée de main ; celle que l'on vient de lâcher ne compte qu'après un instant. `delay` : dans combien de secondes. */
  private vineAt(hand: Point, flightTime: number, delay = 0): number | null {
    for (let i = Math.max(0, this.held - 2); i < this.held + 4; i++) {
      const vine = this.vines[i]!;
      if (i === this.held && flightTime < 0.4) continue;
      const drop = hand.y - vine.y;
      const angle = this.angleOf(vine, i, delay);
      if (drop < TOO_HIGH || drop > ROPE * Math.cos(angle) + this.stretch) continue;
      if (Math.abs(vine.x + Math.tan(angle) * Math.min(drop, ROPE) - hand.x) < REACH) return i;
    }
    return null;
  }

  /** Angle d'une liane libre, dans `delay` secondes. */
  private angleOf(vine: Vine, index: number, delay = 0): number {
    return vine.angle + this.sway * Math.sin((this.time + delay) * 1.7 + index * 2.1);
  }

  private grab(index: number): void {
    const vine = this.vines[index]!;
    const { hand, velocity } = this;
    this.grip = clamp(Math.hypot(hand.x - vine.x, hand.y - vine.y), TOO_HIGH, ROPE);
    this.angle = clamp(Math.atan2(hand.x - vine.x, hand.y - vine.y), -SWING, SWING);
    const top = Math.sqrt(Math.max(0, 2 * GRAVITY * (Math.cos(this.angle) - Math.cos(SWING)) / this.grip));
    this.spin = clamp((velocity.x * Math.cos(this.angle) - velocity.y * Math.sin(this.angle)) / this.grip, -top, top);
    this.held = index;
    this.enter('swinging');
    if (index > this.best) {
      // Deux d'un coup : cela se fête.
      if (index > this.best + 1) this.shout = { text: 'Double !', age: 0 };
      this.best = index;
    }
    this.scatterLeaves({ x: vine.x, y: vine.y + 8 }, 5);
    this.setup.play('pet', 0.9 + Math.min(12, index) * 0.05, 0.7);
  }

  /** De retour sur sa dernière liane, d'un bond. */
  private climb(): void {
    const progress = Math.min(1, this.phaseTime / CLIMB_TIME);
    const goal = this.handOn(this.held);
    this.hand = { x: this.from.x + (goal.x - this.from.x) * progress, y: this.from.y + (goal.y - this.from.y) * progress - Math.sin(progress * Math.PI) * 26 };
    if (progress === 1) this.enter('swinging');
  }

  /** La liane suivante serait-elle attrapée si on lâchait maintenant ? */
  get isGoodTime(): boolean {
    if (this.phase !== 'swinging' || this.spin <= 0) return false;
    const speed = this.spin * this.grip * this.leap;
    const velocity = { x: Math.cos(this.angle) * speed, y: -Math.sin(this.angle) * speed };
    const hand = { ...this.hand };
    for (let time = 0; time < 1.2 && hand.y < DROP; time += 1 / 60) {
      velocity.y += GRAVITY / 60;
      hand.x += velocity.x / 60;
      hand.y += velocity.y / 60;
      const caught = this.vineAt(hand, time, time);
      if (caught !== null) return caught > this.held;
    }
    return false;
  }

  private get isHanging(): boolean {
    return this.phase === 'swinging' || this.phase === 'over';
  }

  /** Ce que suit la vue : elle accompagne un peu le balancement, pour ne jamais perdre l'ami de vue sur un écran étroit. */
  private get focus(): number {
    const { x } = this.vines[this.held]!;
    return this.phase === 'flying' || this.phase === 'landed' ? Math.max(x, this.hand.x) : x + (this.hand.x - x) * 0.38;
  }

  private follow(): void {
    this.hand = this.handOn(this.held);
  }

  private handOn(index: number): Point {
    const { x, y } = this.vines[index]!;
    return { x: x + Math.sin(this.angle) * this.grip, y: y + Math.cos(this.angle) * this.grip };
  }

  /** Les lianes poussent au fur et à mesure, de plus en plus espacées. */
  private grow(): void {
    const { vines } = this;
    while (vines.length < this.held + 8) {
      const last = vines.at(-1);
      const index = vines.length;
      const x = last ? last.x + Math.min(GAP_MAX, GAP + index * GAP_GROWTH) + randomBetween(-7, 7) : 0;
      const vine = { x, y: index < 3 ? 0 : randomBetween(-9, 9), angle: 0, spin: 0, berry: null };
      if (last && index > 2 && chance(BERRY_CHANCE)) last.berry = { x: (last.x + x) / 2 + 12, y: (last.y + vine.y) / 2 + 66 };
      vines.push(vine);
    }
  }

  private scatterLeaves({ x, y }: Point, count: number): void {
    for (let i = 0; i < count; i++) this.leaves.push({ x: x + randomBetween(-12, 12), y: y + randomBetween(-5, 5), vx: randomBetween(-60, 60), vy: randomBetween(-110, -20), age: 0, color: LEAVES[i % LEAVES.length]! });
    this.leaves.splice(0, this.leaves.length - 60);
  }

  private enter(phase: Phase): void {
    this.phase = phase;
    this.phaseTime = 0;
  }

  private get medal(): Medal | null {
    return medalFor('vine', this.best);
  }

  private finish(): void {
    const { nickname } = (this.setup.friend ?? this.setup.wild).record;
    this.outcome = { medal: this.medal, points: this.best, summary: this.best > 1 ? `${nickname} est allé jusqu’à la ${this.best}e liane !` : `${nickname} n’est pas allé bien loin, mais quel vent !` };
  }

  // ── Dessin ─────────────────────────────────────────────────────────────────

  draw(): void {
    const { stage, content, wild } = this.setup;
    const { width, height } = stage;
    /** Hauteur d'où pendent les lianes, et sol. */
    const top = Math.round(Math.max(24, (height - 200) * 0.62));
    const floor = top + DROP;
    const left = Math.round(this.view ?? 0);
    const at = ({ x, y }: Point): Point => ({ x: x - left, y: y + top });

    stage.ground(left);
    stage.fill('#a0d1a8', { x: 0, y: 0, width: width + 1, height: floor });
    // Le fond défile plus lentement que les lianes.
    this.repeat('vine_backdrop', 240, left * 0.3, floor);
    this.drawUndergrowth(left, floor);

    if (this.time < 6) stage.creature({ species: wild.species, variant: wild.record.variant, x: -46 - left, y: floor + 6, state: 'happy', facing: FACING.right, time: this.time });

    const isGoodTime = this.best < COACHED && this.time > READY_TIME && this.isGoodTime;
    for (const [i, vine] of this.vines.entries()) {
      const { x, y } = at(vine);
      if (x < -60 || x > width + 60) continue;
      if (i === this.held && this.isHanging) this.drawVine(stage, { x, y }, at(this.hand), ROPE - this.grip, false);
      else {
        const angle = this.angleOf(vine, i);
        this.drawVine(stage, { x, y }, { x: x + Math.sin(angle) * ROPE, y: y + Math.cos(angle) * ROPE }, 0, isGoodTime && i === this.held + 1);
      }
      if (vine.berry) stage.item(content.items.foods[0], vine.berry.x - left, vine.berry.y + top + 8 + Math.sin(this.time * 4 + i) * 2);
    }
    this.drawFriend(stage, at(this.hand));
    this.drawCanopy(left, top);

    for (const { x, y, age, color } of this.leaves) if (age < 1.1) stage.speck(color, x - left, y + top, 3);
    const hand = at(this.hand);
    if (isGoodTime) stage.text('Lâchez !', hand.x, hand.y - 16, { size: 22, color: '#ffe873' });
    if (this.shout) stage.text(this.shout.text, hand.x, hand.y - 18 - this.shout.age * 16, { size: 22, color: '#ffe873', alpha: 1 - Math.max(0, this.shout.age - 0.5) / 0.4 });
    drawSignal(stage, this.time, Math.min(floor - 40, top + 118));
    if (this.phase === 'over') stage.text('Terminé !', width / 2, top + 126, { size: 36, color: '#ffe873' });
  }

  private drawFriend(stage: Stage, hand: Point): void {
    const { record, species } = this.setup.friend ?? this.setup.wild;
    const { height } = this.size;
    const look = { species, variant: record.variant, facing: FACING.right, x: hand.x, y: hand.y + height * 0.86 };
    if (this.phase === 'landed') {
      stage.creature({ ...look, state: 'idle', time: this.time });
      return;
    }
    const isMoving = this.phase === 'flying' || this.phase === 'climbing';
    const lean = isMoving ? clamp(this.velocity.y / 900, -0.4, 0.4) : -this.angle * 0.8;
    const state = this.phase === 'over' && this.medal ? 'happy' : isMoving ? 'walk' : 'idle';
    stage.creature({ ...look, state, time: this.time * (isMoving ? 2 : 1), angle: lean });
  }

  /** Une liane tendue de la branche jusqu'à la main, puis ce qui pend encore dessous. */
  private drawVine(stage: Stage, from: Point, to: Point, rest: number, isLit: boolean): void {
    const length = Math.hypot(to.x - from.x, to.y - from.y);
    const bits = Math.ceil(length / 2);
    const total = bits + Math.ceil(rest / 2);
    const place = (i: number): Point => (i <= bits ? { x: from.x + ((to.x - from.x) * i) / bits, y: from.y + ((to.y - from.y) * i) / bits } : { x: to.x, y: to.y + (i - bits) * 2 });
    if (isLit) for (let i = 0; i <= total; i++) stage.speck('#ffe873', place(i).x, place(i).y, 8);
    for (let i = 0; i <= total; i++) stage.speck('#2f6b52', place(i).x, place(i).y, 5);
    for (let i = 0; i <= total; i++) stage.speck(i % 6 < 3 ? '#5fae62' : '#79c06a', place(i).x, place(i).y, 3);
    for (let i = 5; i < total; i += 9) {
      const { x, y } = place(i);
      const side = i % 2 === 0 ? 1 : -1;
      stage.fill('#2f6b52', { x: Math.round(x + side * 5) - 4, y: Math.round(y) - 2, width: 8, height: 5 });
      stage.fill('#a5dc86', { x: Math.round(x + side * 5) - 3, y: Math.round(y) - 1, width: 6, height: 3 });
    }
  }

  /** Pose la même image côte à côte sur toute la largeur, décalée de `scroll`. */
  private repeat(id: string, gap: number, scroll: number, y: number): void {
    const { stage, content } = this.setup;
    const image = decorOf(content, id);
    for (let i = Math.floor(scroll / gap); i * gap < scroll + stage.width + gap; i++) stage.item(image, Math.round(i * gap - scroll), y);
  }

  private drawUndergrowth(left: number, floor: number): void {
    const { stage, content } = this.setup;
    const kinds = [decorOf(content, 'bush'), decorOf(content, 'mushrooms'), decorOf(content, 'bush'), decorOf(content, 'log')];
    const gap = 46;
    for (let i = Math.floor(left / gap) - 1; i * gap < left + stage.width + gap; i++) stage.item(kinds[((i * 7) % 4 + 4) % 4], i * gap - left + ((i * 13) % 11), floor + 9);
  }

  /** Le plafond de feuilles d'où pendent les lianes : les rangées du haut se perdent dans l'ombre. */
  private drawCanopy(left: number, top: number): void {
    const { stage } = this.setup;
    stage.fill('#2f7470', { x: 0, y: 0, width: stage.width + 1, height: Math.max(0, top - 22) });
    const rows = Math.ceil((top + 14) / 26);
    for (let row = rows; row > 0; row--) {
      this.repeat('vine_canopy', 96, left * (1 - row * 0.06) + (row % 2) * 48, top + 14 - row * 26);
      stage.fill('rgb(31 74 84 / 26%)', { x: 0, y: 0, width: stage.width + 1, height: top + 14 - row * 26 });
    }
    this.repeat('vine_canopy', 96, left, top + 14);
  }
}
