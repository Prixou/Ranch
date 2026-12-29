import { clamp, damp, lerp, pick, randomBetween } from '../../core/math';
import type { Point } from '../../core/types';
import type { MinigameSetup } from '../minigame';
import { GOLD, Stand, TOP } from './stand';

const PLAY_TIME = 45;
const FLIGHT = 0.78;
/** Paniers de suite qui enflamment le ballon. */
const STREAK = 3;
/** Écart toléré avec le milieu de l'arceau : parfait, puis dedans, puis sur l'arceau. */
const SWISH = 7;
const IN = 17;
const RIM = 32;
/** Paniers marqués avant que le panneau ne se mette à glisser, puis à monter et descendre. */
const SLIDES = 4;
const FLOATS = 12;
/** Paniers marqués avant les feintes. Elles s'annoncent plus longtemps qu'un ballon ne vole : jamais un tir n'est trahi en l'air. */
const TRICKS = 7;
const WARNING = 0.85;
/** Arrêt net, demi-tour ou crochet : le temps que chacune dure. */
const LASTS = { stop: 1.1, turn: 0.4, dodge: 0.9 } as const;
const DODGE = 46;
const TRICK_BONUS = 2;
/** Élan qu'il faut au moins, en pixels. */
const FLICK = 24;
/** Le chariot : cinq ballons, le dernier doré, puis il roule ailleurs ; place de chaque arrêt, de −1 à 1. */
const RACK = 5;
const PLACES = [0, -1, 1] as const;
const FIRE = ['#ffe873', '#ff9a4a', '#ec6b5e'];

interface Shot {
  from: Point;
  /** Écart avec le milieu de l'arceau, à l'arrivée. */
  miss: number;
  /** Trop court ou trop long, de −1 à 1. */
  length: number;
  age: number;
  result: 'swish' | 'in' | 'out' | null;
  isOnFire: boolean;
  isGolden: boolean;
}

interface Feint {
  kind: keyof typeof LASTS;
  start: number;
  /** Côté du crochet. */
  side: number;
}

const smooth = (t: number): number => clamp(t, 0, 1) ** 2 * (3 - 2 * clamp(t, 0, 1));

/** Le panier de Quartermac : on lance le ballon d'un geste, vers là où le panneau sera. */
export class HoopShots extends Stand {
  private shots: Shot[] = [];
  private streak = 0;
  private perfects = 0;
  private tricks = 0;
  private made = 0;
  private grip: { points: { x: number; y: number; time: number }[] } | null = null;
  private wait = 0;
  private thrown = 0;
  /** Où en est le chariot, de −1 à 1. */
  private cart = 0;
  private ripple = 0;
  /** Où en est le panneau de son va-et-vient : allure et ampleur ne changent que peu à peu. */
  private drift = { angle: 0, way: 1, pace: 0.75, slide: 0, float: 0 };

  private feint: Feint | null = null;
  private nextFeint = 0;

  constructor(setup: MinigameSetup) {
    super(setup, 'hoops', PLAY_TIME);
  }

  private get isOnFire(): boolean {
    return this.streak >= STREAK;
  }

  /** Le dernier ballon du chariot compte double ; au bouquet final, ils sont tous dorés. */
  private get isGolden(): boolean {
    return this.isRush || this.thrown % RACK === RACK - 1;
  }

  protected get advice(): string {
    if (this.feint && this.time < this.feint.start) return 'Quartermac prépare une feinte…';
    if (this.isRush) return 'Rien que des ballons dorés : tirez !';
    if (this.isGolden) return 'Le ballon doré : points doublés !';
    if (this.isOnFire) return 'En feu ! Chaque panier compte double';
    return this.made < SLIDES ? 'Glissez le ballon vers le panier, d’un geste vif' : 'Le panneau bouge : visez là où il sera';
  }

  protected override get bouquet(): string {
    return 'Tous dorés !';
  }

  /** Allure du va-et-vient à cet instant, feinte comprise : 1 dans un sens, −1 dans l'autre. */
  private wayAt(time: number): number {
    const { feint } = this;
    const { way } = this.drift;
    if (!feint || time < feint.start || feint.kind === 'dodge') return way;
    const since = time - feint.start;
    if (feint.kind === 'turn') return way * (1 - 2 * smooth(since / LASTS.turn));
    return way * (1 - smooth(since / 0.15) + smooth((since - LASTS.stop + 0.3) / 0.3));
  }

  /** Milieu de l'arceau, à cet instant de la partie. */
  private hoopAt(time: number): Point {
    const { width, height } = this.stage;
    const room = Math.min(110, width / 2 - 60);
    const { pace, slide, float } = this.drift;
    const { feint } = this;
    let { angle } = this.drift;
    const steps = Math.ceil(Math.abs(time - this.time) / 0.05);
    const step = steps ? (time - this.time) / steps : 0;
    for (let n = 0; n < steps; n++) angle += this.wayAt(this.time + (n + 0.5) * step) * pace * step;
    const dodge = feint?.kind === 'dodge' ? Math.sin(clamp((time - feint.start) / LASTS.dodge, 0, 1) * Math.PI) ** 2 * DODGE * feint.side : 0;
    return { x: width / 2 + Math.sin(angle) * room * slide + dodge, y: TOP + clamp(height * 0.17, 74, 120) + Math.sin(time * 1.7) * 10 * float };
  }

  private get ball(): Point {
    return { x: Math.round(this.stage.width / 2 + this.cart * Math.min(78, this.stage.width * 0.22)), y: this.stage.height - 40 };
  }

  // ── Lancer ─────────────────────────────────────────────────────────────────

  press(point: Point): void {
    if (!this.isOn || this.wait > 0) return;
    this.grip = { points: [{ ...point, time: this.time }] };
  }

  move(point: Point): void {
    if (!this.grip) return;
    this.grip.points = [...this.grip.points.filter(({ time }) => this.time - time < 0.14), { ...point, time: this.time }];
  }

  release(): void {
    if (!this.grip) return;
    const { points } = this.grip;
    this.grip = null;
    const [first, last] = [points[0]!, points[points.length - 1]!];
    const [dx, dy] = [last.x - first.x, first.y - last.y];
    if (dy < FLICK * 0.6 || Math.hypot(dx, dy) < FLICK) return;
    const { ball } = this;
    const hoop = this.hoopAt(this.time + FLIGHT);
    // Seule la direction compte : la force s'ajuste d'elle-même, comme à la fête.
    const landing = ball.x + (dx / dy) * (ball.y - hoop.y);
    const wanted = landing - hoop.x;
    // Un petit coup de pouce près du but, un peu plus grand quand l'ami est adroit.
    const help = 0.42 + (this.friend.record.qualities.technique - 3) * 0.03;
    this.shoot(Math.abs(wanted) < 60 ? wanted * (1 - help) : wanted);
  }

  /** Au clavier : un lancer droit devant, qui suppose de choisir son moment. */
  strike(): void {
    if (!this.isOn || this.wait > 0) return;
    this.shoot(this.stage.width / 2 - this.hoopAt(this.time + FLIGHT).x + randomBetween(-7, 7));
  }

  private shoot(miss: number): void {
    this.shots.push({ from: this.ball, miss, length: randomBetween(-1, 1), age: 0, result: null, isOnFire: this.isOnFire, isGolden: this.isGolden });
    this.thrown++;
    this.wait = this.thrown % RACK === 0 ? 0.6 : 0.34;
    this.play('pickup', 0.75, 0.5);
  }

  protected tick(dt: number): void {
    this.wait = Math.max(0, this.wait - dt);
    this.ripple = Math.max(0, this.ripple - dt);
    this.cart = damp(this.cart, PLACES[Math.floor(this.thrown / RACK) % PLACES.length]!, 6, dt);
    const { drift, made } = this;
    // Il part du milieu, en douceur, et accélère à peine d'un panier à l'autre.
    if (made >= SLIDES) drift.angle += this.wayAt(this.time) * drift.pace * dt;
    this.trick();
    drift.pace = damp(drift.pace, 0.75 + Math.min(0.6, made * 0.025), 0.8, dt);
    drift.slide = damp(drift.slide, clamp((made - SLIDES + 1) / 4, 0, 1), 0.9, dt);
    drift.float = damp(drift.float, clamp((made - FLOATS + 1) / 4, 0, 1), 0.9, dt);
    for (const shot of this.shots) {
      shot.age += dt;
      if (shot.isOnFire && shot.age < FLIGHT) {
        const { x, y } = this.positionOf(shot);
        this.effects.add({ color: FIRE[Math.floor(Math.random() * 3)]!, x: x + randomBetween(-8, 8), y: y + randomBetween(-4, 8), vx: 0, vy: -20, life: 0.35 });
      }
      if (shot.result === null && shot.age >= FLIGHT) this.arrive(shot);
    }
    this.shots = this.shots.filter(({ age }) => age < FLIGHT + 0.8);
  }

  /** Quartermac tire sur le panneau : il tremble d'abord, puis change d'avis. */
  private trick(): void {
    const { feint, drift, time } = this;
    if (feint) {
      if (time < feint.start + LASTS[feint.kind]) return;
      if (feint.kind === 'turn') drift.way *= -1;
      this.feint = null;
      this.nextFeint = time + randomBetween(2.6, 4.4);
      return;
    }
    if (this.made < TRICKS || time < this.nextFeint || !this.isOn) return;
    const there = Math.sin(drift.angle + drift.way * drift.pace * WARNING);
    // Au bout de sa course, faire demi-tour ne se verrait pas.
    this.feint = { kind: Math.abs(there) > 0.7 ? 'dodge' : pick(['stop', 'turn', 'dodge'] as const)!, start: time + WARNING, side: there > 0 ? -1 : 1 };
    const at = this.hoopAt(time);
    this.effects.say('!', '#ffe873', 30, { x: at.x, y: at.y - 58 });
    this.play('drop', 1.6, 0.6);
  }

  private arrive(shot: Shot): void {
    const off = Math.abs(shot.miss);
    const hoop = this.hoopAt(this.time);
    shot.result = off < SWISH ? 'swish' : off < IN ? 'in' : 'out';
    if (shot.result === 'out') {
      this.streak = this.perfects = 0;
      this.play('drop', off < RIM ? 1.2 : 0.6, off < RIM ? 0.8 : 0.4);
      if (off < RIM) this.effects.say('Oh !', '#ffd0c4', 16, hoop);
      return;
    }
    this.made++;
    this.streak++;
    this.ripple = 0.4;
    const isPerfect = shot.result === 'swish';
    const { feint } = this;
    const isRead = feint !== null && this.time > feint.start;
    this.win((isPerfect ? 3 : 2) * (shot.isOnFire ? 2 : 1) * (shot.isGolden ? 2 : 1) + (isRead ? TRICK_BONUS : 0), hoop, isRead ? 'Feinte déjouée !' : shot.isGolden ? 'Ballon doré !' : isPerfect ? 'Parfait !' : '');
    this.perfects = isPerfect ? this.perfects + 1 : 0;
    if (isRead) this.tricks++;
    if (this.streak >= 5) this.achieve('streak');
    if (this.streak >= 15) this.achieve('master');
    if (this.perfects >= 3) this.achieve('swish');
    if (this.tricks >= 2) this.achieve('trick');
    this.effects.burst(shot.isOnFire ? FIRE : GOLD, { x: hoop.x, y: hoop.y + 20 }, isPerfect ? 18 : 9, 120);
    this.play('pickup', isPerfect ? 1.5 : 1.2, 0.7);
    if (this.streak === STREAK) {
      this.effects.say('En feu !', '#ff9a4a', 28, { x: this.stage.width / 2, y: this.stage.height * 0.5 });
      this.play('evolve', 1.5, 0.5);
    }
  }

  private positionOf({ from, miss, age, result, length }: Shot): Point & { scale: number } {
    const hoop = this.hoopAt(this.time + Math.max(0, FLIGHT - age));
    const goal = { x: hoop.x + miss, y: hoop.y };
    if (age < FLIGHT) {
      const t = age / FLIGHT;
      const top = Math.min(goal.y - 46, from.y);
      // Une cloche : il monte plus haut que l'arceau, puis y retombe.
      const y = t < 0.62 ? lerp(from.y, top, Math.sin((t / 0.62) * (Math.PI / 2))) : lerp(top, goal.y, ((t - 0.62) / 0.38) ** 2);
      return { x: lerp(from.x, goal.x, t), y, scale: lerp(1, 0.62, t) };
    }
    const since = age - FLIGHT;
    if (result !== 'out') return { x: hoop.x + miss * (1 - Math.min(1, since * 6)), y: goal.y + since * 150 + since * since * 220, scale: 0.62 };
    const side = Math.sign(miss) || 1;
    return { x: goal.x + side * since * (Math.abs(miss) < RIM ? 130 : 30), y: goal.y - (Math.abs(miss) < RIM ? 150 * since : 0) + since * since * 700 + length * 4, scale: 0.62 };
  }

  // ── Dessin ─────────────────────────────────────────────────────────────────

  protected paint(): void {
    const { stage, ball } = this;
    const { width, height } = stage;
    const floor = Math.round(height - Math.min(104, height * 0.3));
    this.backdrop('court', (still) => {
      const edge = Math.min(floor - 44, 214);
      this.meadow(still, edge, [this.decor('hay_bale', width * 0.1, edge + 40), this.decor('planter', width * 0.92, edge + 36), this.decor('decor_flower', width * 0.3, floor - 14, 0), this.decor('decor_flower', width * 0.72, floor - 10, 3)], [[0, width / 2 - Math.min(150, width * 0.28)], [width / 2 + Math.min(150, width * 0.28), width]]);
      // Un terrain de terre battue, sa raquette à la craie.
      still.image(still.clearing(width + 40, height - floor + 34), width / 2, height + 26);
      const line = new Path2D();
      line.ellipse(width / 2, height + 6, Math.min(130, width * 0.46), 74, 0, Math.PI, 0);
      line.ellipse(width / 2, height + 6, Math.min(130, width * 0.46) - 3, 71, 0, 0, Math.PI, true);
      still.fill('rgb(255 253 245 / 70%)', line);
    });
    const hoop = this.hoopAt(this.time);
    const isWarning = this.feint !== null && this.time < this.feint.start;
    if (isWarning) hoop.x += Math.round(Math.sin(this.time * 55) * 1.6);
    const side = clamp(width / 2 - 98, 26, 140);
    this.watch(this.host, side, floor + 26, this.ripple > 0 || isWarning);
    this.watch(this.friend, width - side, floor + 26, this.ripple > 0);
    // Mât, panneau, arceau du fond, ballons qui tombent, puis le devant.
    stage.shadow(hoop.x + 6, floor + 12, 24);
    stage.pave(this.def('post'), { x: Math.round(hoop.x) - 8, y: hoop.y + 10, width: 16, height: floor - 2 - hoop.y });
    this.prop('footing', hoop.x, floor + 16);
    this.prop('board', hoop.x, hoop.y + 26);
    this.prop('rim', hoop.x, hoop.y + 16, { cell: 0 });
    const billow = this.ripple > 0.22 ? 1 : this.ripple > 0 ? 2 : 0;
    this.prop('mesh', hoop.x, hoop.y + 49, { cell: billow });
    const isBehind = ({ age, result }: Shot): boolean => age >= FLIGHT * 0.86 && result !== 'out';
    for (const shot of this.shots) if (isBehind(shot)) this.drawBall(this.positionOf(shot), shot.age, shot.isGolden);
    this.prop('mesh', hoop.x, hoop.y + 49, { cell: 3 + billow });
    this.prop('rim', hoop.x, hoop.y + 16, { cell: 1 });
    for (const shot of this.shots) if (!isBehind(shot)) this.drawBall(this.positionOf(shot), shot.age, shot.isGolden);
    if (this.wait > 0.12) return;
    const held = this.grip?.points[this.grip.points.length - 1];
    const at = held ? { x: clamp(held.x, 18, width - 18), y: clamp(held.y, height * 0.6, height - 16) } : ball;
    stage.shadow(at.x, Math.max(at.y + 16, ball.y + 16), 15);
    if (this.isOnFire && Math.random() < 0.6) this.effects.add({ color: FIRE[Math.floor(Math.random() * 3)]!, x: at.x + randomBetween(-14, 14), y: at.y - 6, vx: 0, vy: -36, life: 0.4 });
    this.drawBall({ ...at, scale: 1 }, 0, this.isGolden);
  }

  private drawBall({ x, y, scale }: Point & { scale: number }, spin: number, isGolden: boolean): void {
    if (isGolden) for (let i = 0; i < 6; i++) this.stage.speck(i % 2 ? '#fffdf5' : '#ffd84d', x + Math.cos(this.time * 4 + i * 1.05) * 23 * scale, y + Math.sin(this.time * 4 + i * 1.05) * 23 * scale, i % 2 ? 3 : 5);
    this.prop('basketball', x, y + 20 * scale, { cell: isGolden ? 1 : 0, scale, angle: -spin * 7, pivot: 0.5 });
  }
}
