import { chance, clamp, damp, distance, pick, randomBetween, TAU } from '../../core/math';
import type { Point, Rect } from '../../core/types';
import type { MinigameSetup, Player } from '../minigame';
import { DRIVERS } from './info';
import { GOLD, Stand, TOP } from './stand';

const PLAY_TIME = 50;
const RADIUS = 19;
/** Allure maximale du joueur, des autres, de l'auto dorée. */
const FAST = 150;
const CALM = 74;
const FLEE = 104;
const TURN = 5.2;
/** Force du choc à partir de laquelle il rapporte 1, 2 puis 3 points. */
const SHOCKS = [105, 75, 38] as const;
const [GOLDEN, GOLDEN_TIME] = [5, 9];
const GOLDEN_POINTS = 5;
const TURBO_TIME = 3;
/** Temps de répit après avoir été percuté. */
const MERCY = 1.3;
const STARS = ['#ffe873', '#fffdf5', '#5bd6c4'];

interface Car extends Point {
  driver: Player | null;
  color: number;
  vx: number;
  vy: number;
  /** Cap, en radians : 0 vers la droite. */
  angle: number;
  spin: number;
  /** Répit : ni touché, ni compté. */
  mercy: number;
  goal: Point;
  patience: number;
}

/** La piste de Vrombi : on fonce, on cogne, on évite. */
export class BumperCars extends Stand {
  private readonly cars: Car[];
  private readonly me: Car;
  private target: Point | null = null;
  private turning = 0;
  private turbo = 0;
  private bolt: Point | null = null;
  private boltIn = 7;
  private goldIn = 12;
  private goldLeft = 0;
  private shake = 0;

  constructor(setup: MinigameSetup) {
    super(setup, 'bumper', PLAY_TIME);
    const { x, y, width, height } = this.arena;
    const at = (u: number, v: number, color: number, driver: Player | null): Car => ({ x: x + width * u, y: y + height * v, driver, color, vx: 0, vy: 0, angle: randomBetween(0, TAU), spin: 0, mercy: 0, goal: { x: x + width / 2, y: y + height / 2 }, patience: 0 });
    this.me = { ...at(0.5, 0.82, 0, this.friend), angle: -Math.PI / 2 };
    const spots: readonly [number, number][] = [[0.2, 0.2], [0.8, 0.22], [0.5, 0.36], [0.18, 0.56], [0.82, 0.58]];
    this.cars = [this.me, ...spots.map(([u, v], i) => at(u, v, 1 + (i % 4), this.driver(DRIVERS[i]!)))];
  }

  private driver(id: string): Player | null {
    const species = this.species(id);
    return species ? { species, record: { ...this.host.record, variant: false } } : null;
  }

  protected get advice(): string {
    if (this.turbo > 0) return 'Turbo ! Vos chocs comptent double';
    if (this.goldLeft > 0) return 'Rattrapez l’auto dorée !';
    if (this.me.spin > 0) return 'Aïe !';
    return this.bolt ? 'Un turbo ! Foncez dessus' : 'Foncez sur les autres autos';
  }

  private get arena(): Rect {
    const { width, height } = this.stage;
    const size = Math.min(width - 16, 430);
    const top = TOP + 22;
    const tall = Math.min(height - top - 12, 400);
    return { x: (width - size) / 2, y: top + (height - top - 12 - tall) / 2, width: size, height: tall };
  }

  // ── Conduite ───────────────────────────────────────────────────────────────

  press(point: Point): void {
    this.target = point;
  }

  move(point: Point): void {
    this.target = point;
  }

  steer(direction: -1 | 0 | 1): void {
    this.target = null;
    this.turning = direction;
  }

  strike(): void {}

  protected tick(dt: number, isOn: boolean): void {
    this.shake = Math.max(0, this.shake - dt);
    this.turbo = Math.max(0, this.turbo - dt);
    if (isOn) this.surprise(dt);
    for (const car of this.cars) {
      car.mercy = Math.max(0, car.mercy - dt);
      if (car.spin > 0) {
        car.spin -= dt;
        car.angle += dt * 13;
        car.vx *= Math.exp(-dt * 1.6);
        car.vy *= Math.exp(-dt * 1.6);
      } else if (isOn) this.drive(car, dt);
      else {
        car.vx = damp(car.vx, 0, 4, dt);
        car.vy = damp(car.vy, 0, 4, dt);
      }
      car.x += car.vx * dt;
      car.y += car.vy * dt;
      this.wall(car);
    }
    for (const [i, a] of this.cars.entries()) for (const b of this.cars.slice(i + 1)) this.collide(a, b, isOn);
    if (this.bolt && distance(this.bolt, this.me) < 32) {
      this.effects.say('Turbo !', '#5bd6c4', 24, this.bolt);
      this.effects.burst(STARS, this.bolt, 20, 150);
      this.play('evolve', 1.7, 0.5);
      this.bolt = null;
      this.turbo = TURBO_TIME;
    }
    if (this.turbo > 0 && isOn) this.effects.add({ color: pick(STARS)!, x: this.me.x + randomBetween(-9, 9), y: this.me.y - 6, vx: 0, vy: 0, life: 0.4 });
  }

  private surprise(dt: number): void {
    const { x, y, width, height } = this.arena;
    if (!this.bolt && this.turbo <= 0 && (this.boltIn -= dt) <= 0) {
      this.bolt = { x: x + width * randomBetween(0.2, 0.8), y: y + height * randomBetween(0.25, 0.75) };
      this.boltIn = 10;
    }
    if (this.goldLeft > 0) {
      this.goldLeft -= dt;
      if (this.goldLeft <= 0) this.cars.forEach((car, i) => car.color === GOLDEN && (car.color = 1 + ((i - 1) % 4)));
    } else if ((this.goldIn -= dt) <= 0) {
      const lucky = [...this.cars].slice(1).sort((a, b) => distance(b, this.me) - distance(a, this.me))[0]!;
      lucky.color = GOLDEN;
      this.goldLeft = GOLDEN_TIME;
      this.goldIn = 6;
      this.effects.burst(GOLD, lucky, 20, 130);
      this.effects.say('Une auto dorée !', '#ffe873', 20, lucky);
      this.play('pickup', 1.6, 0.6);
    }
  }

  private drive(car: Car, dt: number): void {
    const isMe = car === this.me;
    if (!isMe) this.decide(car, dt);
    let wish = car.angle;
    let pace = 1;
    const goal = isMe ? this.target : car.goal;
    if (goal) {
      wish = Math.atan2(goal.y - car.y, goal.x - car.x);
      if (isMe) pace = clamp((distance(goal, car) - 8) / 34, 0, 1);
    } else if (this.turning) wish = car.angle + this.turning;
    const turn = Math.atan2(Math.sin(wish - car.angle), Math.cos(wish - car.angle));
    if (pace > 0) car.angle += clamp(turn, -TURN * dt * (isMe ? 1.5 : 0.7), TURN * dt * (isMe ? 1.5 : 0.7));
    const { speed } = this.friend.record.qualities;
    const top = isMe ? (FAST + (speed - 3) * 5) * (this.turbo > 0 ? 1.4 : 1) : car.color === GOLDEN ? FLEE : CALM * (1.25 - 0.25 * (this.left / PLAY_TIME));
    // L'auto dérape : sa vitesse rattrape peu à peu son cap.
    car.vx = damp(car.vx, Math.cos(car.angle) * top * pace, isMe ? 3.6 : 2.2, dt);
    car.vy = damp(car.vy, Math.sin(car.angle) * top * pace, isMe ? 3.6 : 2.2, dt);
  }

  /** Les autres flânent, et foncent parfois sur le joueur ; l'auto dorée le fuit. */
  private decide(car: Car, dt: number): void {
    const { x, y, width, height } = this.arena;
    const { me } = this;
    if ((car.patience -= dt) > 0 && distance(car, car.goal) > 26) return;
    car.patience = randomBetween(1, 2.4);
    if (car.color === GOLDEN) {
      const corners = [[0.15, 0.15], [0.85, 0.15], [0.15, 0.85], [0.85, 0.85]].map(([u, v]) => ({ x: x + width * u!, y: y + height * v! }));
      car.goal = corners.sort((a, b) => distance(b, me) - distance(a, me))[chance(0.7) ? 0 : 1]!;
      car.patience = 0.9;
    } else if (chance(0.3) && me.mercy <= 0) car.goal = { x: me.x + me.vx * 0.5, y: me.y + me.vy * 0.5 };
    else car.goal = { x: x + width * randomBetween(0.12, 0.88), y: y + height * randomBetween(0.12, 0.88) };
  }

  private wall(car: Car): void {
    const { x, y, width, height } = this.arena;
    const [left, right, top, bottom] = [x + RADIUS + 4, x + width - RADIUS - 4, y + RADIUS + 8, y + height - RADIUS + 2];
    if (car.x < left || car.x > right) {
      car.x = clamp(car.x, left, right);
      car.vx *= -0.6;
    }
    if (car.y < top || car.y > bottom) {
      car.y = clamp(car.y, top, bottom);
      car.vy *= -0.6;
    }
  }

  private collide(a: Car, b: Car, isOn: boolean): void {
    const gap = distance(a, b);
    if (gap >= RADIUS * 2 || gap === 0) return;
    const [nx, ny] = [(b.x - a.x) / gap, (b.y - a.y) / gap];
    const push = (RADIUS * 2 - gap) / 2;
    a.x -= nx * push;
    a.y -= ny * push;
    b.x += nx * push;
    b.y += ny * push;
    /** Élan de chacun vers l'autre, au moment du choc. */
    const [from, to] = [a.vx * nx + a.vy * ny, -(b.vx * nx + b.vy * ny)];
    const shock = from + to;
    if (shock <= 0) return;
    if (a === this.me && isOn) this.judge(b, from, to, { x: a.x + nx * RADIUS, y: a.y + ny * RADIUS });
    const kick = shock * 0.95 + 26;
    a.vx -= nx * kick * 0.8;
    a.vy -= ny * kick * 0.8;
    b.vx += nx * kick;
    b.vy += ny * kick;
  }

  /** Qui a percuté qui ? Celui qui avait le plus d'élan. */
  private judge(other: Car, mine: number, theirs: number, at: Point): void {
    const { me } = this;
    if (mine >= theirs && other.mercy <= 0) {
      const rank = SHOCKS.findIndex((needed) => mine > needed);
      if (rank < 0) return void this.play('drop', 1.1, 0.4);
      const isGold = other.color === GOLDEN;
      const points = (isGold ? GOLDEN_POINTS : 3 - rank) * (this.turbo > 0 ? 2 : 1);
      this.win(points, at, isGold ? 'Dorée !' : rank === 0 ? 'Vlan !' : '');
      this.effects.burst(isGold ? GOLD : STARS, at, 8 + (3 - rank) * 6, 150);
      this.play(isGold ? 'evolve' : 'drop', isGold ? 1.6 : 1.2 - rank * 0.15, 0.9);
      this.shake = rank === 0 ? 0.18 : 0.08;
      other.spin = 0.75;
      other.mercy = 1;
      if (isGold) this.goldLeft = 0.01;
      return;
    }
    if (theirs < SHOCKS[2] || theirs < mine + 14 || me.mercy > 0 || this.turbo > 0) return;
    this.win(-1, at, 'Aïe !');
    this.play('pet', 0.6, 0.8);
    me.spin = 0.55;
    me.mercy = MERCY;
  }

  // ── Dessin ─────────────────────────────────────────────────────────────────

  protected paint(): void {
    const { stage, arena } = this;
    const { width, height } = stage;
    stage.still('track', (still) => {
      this.cloth(still, 'drape', 'navy', { x: 0, y: 0, width, height });
      still.fill('rgb(20 14 50 / 45%)');
      const { x, y } = arena;
      still.fill('#241f33', { x: x - 5, y: y - 5, width: arena.width + 10, height: arena.height + 12 });
      for (let row = 0; row * 28 < arena.height; row++)
        for (let col = 0; col * 28 < arena.width; col++) {
          const [left, top] = [x + col * 28, y + row * 28];
          const box = { x: left, y: top, width: Math.min(28, x + arena.width - left), height: Math.min(28, y + arena.height - top) };
          still.fill((row + col) % 2 ? '#5a6fae' : '#6c82c2', box);
          still.fill('rgb(255 255 255 / 10%)', { ...box, height: 1 });
        }
      const star = new Path2D();
      star.ellipse(x + arena.width / 2, y + arena.height / 2, 54, 42, 0, 0, TAU);
      star.ellipse(x + arena.width / 2, y + arena.height / 2, 48, 37, 0, 0, TAU, true);
      still.fill('rgb(255 232 115 / 55%)', star);
      still.pave(this.def('rail'), { x: x - 4, y: y - 14, width: arena.width + 8, height: 20 });
      still.fill('#3a1d26', { x: x - 5, y: y + 5, width: arena.width + 10, height: 2 });
      still.fill('rgb(20 14 50 / 30%)', { x, y: y + 7, width: arena.width, height: 7 });
      for (const side of [x - 6, x + arena.width]) {
        still.fill('#3a1d26', { x: side, y: y - 14, width: 6, height: arena.height + 20 });
        still.fill('#f7c955', { x: side + 1, y: y - 13, width: 4, height: arena.height + 18 });
      }
    });
    this.garland(arena.x + 8, arena.x + arena.width - 8, arena.y - 9, 30);
    if (arena.x > 60) {
      this.watch(this.host, arena.x / 2, arena.y + arena.height / 2, this.shake > 0);
    } else if (arena.y - TOP > 46) this.watch(this.host, width / 2, arena.y - 12, this.shake > 0);
    if (this.bolt) {
      stage.shadow(this.bolt.x, this.bolt.y + 8, 9);
      this.prop('bolt', this.bolt.x, this.bolt.y + 8 - Math.abs(Math.sin(this.time * 4)) * 6);
    }
    if (this.target && this.isOn && this.me.spin <= 0) {
      const { x, y } = this.target;
      for (const [dx, dy] of [[-6, 0], [6, 0], [0, -6], [0, 6]] as const) stage.speck('#fffdf5', x + dx, y + dy, 3);
    }
    for (const car of this.cars) stage.shadow(car.x, car.y + 4, 21);
    for (const car of [...this.cars].sort((a, b) => a.y - b.y)) this.drawCar(car);
    stage.pave(this.def('rail'), { x: arena.x - 4, y: arena.y + arena.height - 6, width: arena.width + 8, height: 20 });
  }

  private drawCar(car: Car): void {
    const { stage, time } = this;
    const heading = ((Math.round((Math.PI / 2 - car.angle) / (Math.PI / 4)) % 8) + 8) % 8;
    const cell = car.color * 8 + heading;
    if (car === this.me && car.mercy > 0 && car.spin <= 0 && Math.floor(time * 12) % 2) return;
    const y = car.y + 13;
    this.prop('car', car.x, y, { cell });
    if (car.driver) stage.creature({ species: car.driver.species, variant: car.driver.record.variant, x: car.x, y: y - 14, time, facing: heading, scale: 1 });
    this.prop('car_front', car.x, y, { cell });
    if (car.color === GOLDEN) this.glitter({ x: car.x - 22, y: car.y - 22, width: 44, height: 34 }, 3);
    if (car === this.me) stage.text('▼', car.x, car.y - 34 + Math.sin(time * 5) * 2, { size: 14, color: '#ffe873' });
    if (car.spin > 0) for (let i = 0; i < 3; i++) stage.speck('#ffe873', car.x + Math.cos(time * 8 + i * 2.1) * 14, car.y - 28 + Math.sin(time * 8 + i * 2.1) * 4, 3);
  }
}
