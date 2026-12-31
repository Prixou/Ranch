import { chance, clamp, damp, distance, lerp, pick, randomBetween, TAU } from '../../core/math';
import type { Medal, Point, Rect } from '../../core/types';
import { plural } from '../../core/text';
import type { MinigameSetup, Player } from '../minigame';
import { DRIVERS } from './info';
import type { Stage } from '../stage';
import { Stand, TOP } from './stand';

const PLAY_TIME = 50;
const RADIUS = 19;
/** Allure maximale du joueur, puis du plus lent et du plus vif des autres. */
const FAST = 150;
const RIVALS = [122, 152] as const;
const TURN = 5.2;
/** Élan qu'il faut pour qu'un choc compte. */
const SHOCK = 34;
/** Ce que gagne celui qui percute, selon l'endroit touché ; l'autre ne perd jamais rien. */
const POINTS = { front: 0, side: 1, back: 3 } as const;
/** Demi-angle de l'avant, étroit, et de l'arrière, large ; le reste, ce sont les côtés. */
const FRONT = Math.PI / 5;
const BACK = Math.PI / 2.8;
/** Durée du sursaut des autos qui se cognent. */
const JOLT = 0.22;
/** Le coup de boost : son élan, sa durée, et le temps qu'il met à revenir. */
const DASH = { speed: 330, time: 0.32, charge: 2 } as const;
/** Une auto à cette distance et dans cet angle attire le boost du joueur. */
const LURE = { reach: 120, angle: 0.65 } as const;
/** Après un choc reçu, personne ne chasse le joueur pendant ce temps-là. */
const TRUCE = 5;
const TURBO_TIME = 3;
/** Temps de répit après avoir été percuté. */
const MERCY = 2.2;
/** Hauteur du tableau des pilotes. */
const BOARD = 30;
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
  /** Celle qu'elle chasse. */
  prey: Car | null;
  /** La dernière qu'elle a percutée : elle ne s'acharne pas. */
  last: Car | null;
  top: number;
  turbo: number;
  /** Boost : ce qu'il en reste, et le temps avant le prochain. */
  dash: number;
  charge: number;
  points: number;
  /** Place au tableau, qui glisse d'un rang à l'autre ; éclat d'un point gagné ou perdu. */
  slot: number;
  /** Petit sursaut au moment d'un choc, en secondes restantes. */
  jolt: number;
  flash: number;
}

/** Un angle ramené entre −π et π. */
const turnOf = (angle: number): number => Math.atan2(Math.sin(angle), Math.cos(angle));

const placeOf = (rank: number): string => (rank === 1 ? '1er' : `${rank}e`);

/** La piste de Pagaille : on fonce, on cogne, on évite. */
export class BumperCars extends Stand {
  private readonly cars: Car[];
  private readonly me: Car;
  private target: Point | null = null;
  private turning = 0;
  private bolt: Point | null = null;
  private boltIn = 7;
  private shake = 0;
  /** Au départ, on a le temps de prendre l'auto en main. */
  private truce = TRUCE;

  private backs = 0;
  /** Personne n'a encore touché notre dos. */
  private isSafe = true;

  constructor(setup: MinigameSetup) {
    super(setup, 'bumper', PLAY_TIME);
    const { x, y, width, height } = this.arena;
    const at = (u: number, v: number, color: number, driver: Player | null): Car => ({ x: x + width * u, y: y + height * v, driver, color, vx: 0, vy: 0, angle: randomBetween(0, TAU), spin: 0, mercy: 0, goal: { x: x + width / 2, y: y + height / 2 }, patience: randomBetween(0, 1), prey: null, last: null, top: FAST, turbo: 0, dash: 0, charge: 0, points: 0, jolt: 0, slot: 0, flash: 0 });
    this.me = { ...at(0.5, 0.82, 0, this.friend), angle: -Math.PI / 2 };
    const spots: readonly [number, number][] = [[0.2, 0.2], [0.8, 0.22], [0.5, 0.36], [0.18, 0.56], [0.82, 0.58]];
    this.cars = [this.me, ...spots.map(([u, v], i) => at(u, v, 1 + i, this.driver(DRIVERS[i]!)))];
    // Du plus lent au plus vif, dans un ordre qui change à chaque partie.
    // Sur une grande piste, ils roulent plus vite : sinon, on leur échappe toujours.
    const spread = lerp(1, 1.07, clamp((width - 218) / 212, 0, 1));
    const paces = spots.map((_, i) => lerp(...RIVALS, i / (spots.length - 1)) * spread).sort(() => Math.random() - 0.5);
    this.cars.forEach((car, i) => Object.assign(car, { slot: i, top: i === 0 ? FAST + (this.friend.record.qualities.speed - 3) * 5 : paces[i - 1]! }));
  }

  private driver(id: string): Player | null {
    const species = this.species(id);
    return species ? { species, record: { ...this.host.record, variant: false } } : null;
  }

  protected get advice(): string {
    if (this.me.spin > 0) return 'Aïe !';
    if (this.me.turbo > 0) return 'Turbo ! Rattrapez-les';
    if (this.cars.some((car) => this.isHunting(car))) return 'On vous vise ! Échappez-vous';
    return this.bolt ? 'Un turbo ! Soyez le plus rapide' : this.me.charge > 0 ? 'Visez leur dos' : 'Touchez une auto pour foncer dessus';
  }

  // ── Classement ─────────────────────────────────────────────────────────────

  /** Du premier au dernier ; à égalité, le joueur passe devant. */
  private get ranking(): Car[] {
    return [...this.cars].sort((a, b) => b.points - a.points);
  }

  private get rank(): number {
    return this.ranking.indexOf(this.me) + 1;
  }

  override get score(): string {
    return `${placeOf(this.rank)} · ${plural(this.points, 'point')}\n${Math.ceil(Math.max(0, this.left))} s`;
  }

  protected override get medal(): Medal | null {
    // Sans avoir marqué un seul point, on ne monte pas sur le podium.
    return this.points > 0 ? ((['gold', 'silver', 'bronze'] as const)[this.rank - 1] ?? null) : null;
  }

  protected override get summary(): string {
    const { ranking, rank } = this;
    const name = this.friend.record.nickname;
    const nameOf = (car: Car | undefined): string => car?.driver?.species.name ?? 'une autre auto';
    if (rank === 1) return `${name} finit 1er sur ${ranking.length} avec ${plural(this.points, 'point')}, devant ${nameOf(ranking[1])} (${ranking[1]?.points}) !`;
    const ahead = ranking[rank - 2]!;
    return `${name} finit ${placeOf(rank)} sur ${ranking.length} avec ${plural(this.points, 'point')}, derrière ${nameOf(ahead)} (${ahead.points}).`;
  }

  private get arena(): Rect {
    const { width, height } = this.stage;
    const size = Math.min(width - 16, 430);
    const top = TOP + BOARD + 14;
    const tall = Math.min(height - top - 12, 400);
    return { x: (width - size) / 2, y: top + (height - top - 12 - tall) / 2, width: size, height: tall };
  }

  // ── Conduite ───────────────────────────────────────────────────────────────

  press(point: Point): void {
    this.target = point;
    this.boost(this.me, Math.atan2(point.y - this.me.y, point.x - this.me.x));
  }

  move(point: Point): void {
    this.target = point;
  }

  steer(direction: -1 | 0 | 1): void {
    this.target = null;
    this.turning = direction;
  }

  strike(): void {
    this.boost(this.me, this.me.angle);
  }

  /** Un coup d'accélérateur ; celui du joueur glisse vers l'auto qu'il visait. */
  private boost(car: Car, toward: number): void {
    if (!this.isOn || car.charge > 0 || car.spin > 0) return;
    const isMe = car === this.me;
    const off = (other: Car): number => Math.abs(turnOf(Math.atan2(other.y - car.y, other.x - car.x) - toward));
    const lure = isMe ? this.cars.filter((other) => other !== car && other.mercy <= 0 && distance(other, car) < LURE.reach && off(other) < LURE.angle).sort((a, b) => off(a) - off(b))[0] : undefined;
    // On vise là où elle sera, pas là où elle est.
    const lead = lure ? distance(lure, car) / DASH.speed : 0;
    car.angle = lure ? Math.atan2(lure.y + lure.vy * lead - car.y, lure.x + lure.vx * lead - car.x) : toward;
    car.dash = DASH.time;
    car.charge = DASH.charge * (isMe ? 1 : 0.8);
    car.vx = Math.cos(car.angle) * DASH.speed;
    car.vy = Math.sin(car.angle) * DASH.speed;
    this.effects.burst(STARS, { x: car.x - Math.cos(car.angle) * 20, y: car.y - Math.sin(car.angle) * 14 }, isMe ? 10 : 4, 90);
    if (isMe) this.play('wind', 1.6, 0.5);
  }

  /** Cette auto-là en a après le joueur : un « ! » le prévient. */
  private isHunting(car: Car): boolean {
    return this.isOn && car.prey === this.me && car.spin <= 0 && this.me.mercy <= 0 && distance(car, this.me) < 170;
  }

  protected tick(dt: number, isOn: boolean): void {
    this.shake = Math.max(0, this.shake - dt);
    if (isOn) this.truce = Math.max(0, this.truce - dt);
    this.ranking.forEach((car, i) => (car.slot = damp(car.slot, i, 9, dt)));
    if (isOn) this.surprise(dt);
    for (const car of this.cars) {
      car.mercy = Math.max(0, car.mercy - dt);
      car.turbo = Math.max(0, car.turbo - dt);
      car.flash = Math.max(0, car.flash - dt);
      car.dash = Math.max(0, car.dash - dt);
      car.jolt = Math.max(0, car.jolt - dt);
      car.charge = Math.max(0, car.charge - dt);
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
    const { bolt } = this;
    const winner = bolt && this.cars.find((car) => car.spin <= 0 && distance(bolt, car) < 32);
    if (bolt && winner) {
      const isMine = winner === this.me;
      if (isMine) this.effects.say('Turbo !', '#5bd6c4', 24, bolt);
      this.effects.burst(STARS, bolt, 20, 150);
      this.play('fanfare', isMine ? 1.7 : 1.2, isMine ? 0.5 : 0.25);
      this.bolt = null;
      winner.turbo = TURBO_TIME;
    }
    // Une bouffée à l'arrière de chacun : on voit d'un coup d'œil où est son dos.
    if (isOn)
      for (const car of this.cars) {
        if (car.spin > 0 || !chance(dt * (car.dash > 0 ? 70 : car.turbo > 0 ? 40 : 7))) continue;
        this.effects.add({ color: car.turbo > 0 || car.dash > 0 ? pick(STARS)! : '#e6ded8', x: car.x - Math.cos(car.angle) * 22 + randomBetween(-3, 3), y: car.y - Math.sin(car.angle) * 16 + randomBetween(-2, 2), vx: -Math.cos(car.angle) * 14, vy: -Math.sin(car.angle) * 14 - 6, life: 0.45 });
      }
  }

  private surprise(dt: number): void {
    const { x, y, width, height } = this.arena;
    if (this.bolt || (this.boltIn -= dt) > 0) return;
    this.bolt = { x: x + width * randomBetween(0.2, 0.8), y: y + height * randomBetween(0.25, 0.75) };
    this.boltIn = 10;
  }

  private drive(car: Car, dt: number): void {
    const isMe = car === this.me;
    if (!isMe) this.decide(car, dt);
    // En plein boost, l'auto file tout droit.
    if (car.dash > 0) return;
    let wish = car.angle;
    let pace = 1;
    const goal = isMe ? this.target : car.goal;
    if (goal) {
      wish = Math.atan2(goal.y - car.y, goal.x - car.x);
      if (isMe) pace = clamp((distance(goal, car) - 8) / 34, 0, 1);
    } else if (this.turning) wish = car.angle + this.turning;
    const turn = turnOf(wish - car.angle);
    if (pace > 0) car.angle += clamp(turn, -TURN * dt * (isMe ? 1.5 : 1), TURN * dt * (isMe ? 1.5 : 1));
    const top = car.top * (car.turbo > 0 ? 1.4 : 1);
    // L'auto dérape : sa vitesse rattrape peu à peu son cap.
    car.vx = damp(car.vx, Math.cos(car.angle) * top * pace, isMe ? 3.6 : 3, dt);
    car.vy = damp(car.vy, Math.sin(car.angle) * top * pace, isMe ? 3.6 : 3, dt);
  }

  /** Les autres choisissent une proie, la contournent pour viser son dos, puis flânent un peu. */
  private decide(car: Car, dt: number): void {
    const { x, y, width, height } = this.arena;
    if (car.prey === this.me && this.truce > 0) Object.assign(car, { prey: null, patience: 0 });
    const { prey } = car;
    if ((car.patience -= dt) <= 0 || (prey ? prey.mercy > 0.3 : distance(car, car.goal) < 26)) {
      car.patience = randomBetween(1.6, 3.4);
      const free = this.cars.filter((other) => other !== car && other !== car.last && other.mercy <= 0 && !(other === this.me && this.truce > 0) && !this.cars.some((rival) => rival !== car && rival.prey === other)).sort((a, b) => distance(a, car) - distance(b, car));
      const [leader] = this.ranking;
      // Souvent la plus proche, parfois celle qui mène ; de temps en temps, il se promène. Jamais deux sur la même.
      car.prey = chance(0.85) ? (leader!.points > 0 && free.includes(leader!) && chance(0.25) ? leader! : (free[chance(0.7) ? 0 : 1] ?? null)) : null;
      const nearBolt = this.bolt && distance(this.bolt, car) < 130;
      if (nearBolt) car.prey = null;
      car.goal = nearBolt ? { ...this.bolt! } : { x: x + width * randomBetween(0.12, 0.88), y: y + height * randomBetween(0.12, 0.88) };
    }
    if (!car.prey) return;
    const target = car.prey;
    const [ahead, across] = [Math.cos(target.angle), Math.sin(target.angle)];
    const [dx, dy] = [car.x - target.x, car.y - target.y];
    const isFacing = (dx * ahead + dy * across) / (Math.hypot(dx, dy) || 1) > 0.1;
    if (!isFacing && target !== this.me && distance(car, target) < 120 && chance(dt * 4)) this.boost(car, Math.atan2(target.y - car.y, target.x - car.x));
    if (!isFacing) car.goal = { x: target.x + target.vx * 0.2, y: target.y + target.vy * 0.2 };
    else {
      // De face, cela ne rapporte rien : il passe par le côté où il se trouve déjà.
      const side = dy * ahead - dx * across > 0 ? 1 : -1;
      car.goal = { x: target.x - across * side * 52 - ahead * 26, y: target.y + ahead * side * 52 - across * 26 };
    }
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
    if (isOn) this.judge(...(from >= to ? ([a, b, from] as const) : ([b, a, to] as const)), { x: a.x + nx * RADIUS, y: a.y + ny * RADIUS });
    // Celle qui percute garde son élan, l'autre est projetée ; le joueur, lui, est moins secoué.
    const kick = shock * 0.95 + 26;
    const [backA, backB] = [from >= to ? 0.45 : 1.15, from >= to ? 1.15 : 0.45].map((part, i) => kick * part * ([a, b][i] === this.me ? 0.7 : 1)) as [number, number];
    a.vx -= nx * backA;
    a.vy -= ny * backA;
    b.vx += nx * backB;
    b.vy += ny * backB;
    a.dash = b.dash = 0;
    if (shock > SHOCK) a.jolt = b.jolt = JOLT;
  }

  /** Par où `car` est-elle touchée ? */
  private partOf(car: Car, by: Car): keyof typeof POINTS {
    const off = Math.abs(turnOf(Math.atan2(by.y - car.y, by.x - car.x) - car.angle));
    return off < FRONT ? 'front' : off > Math.PI - BACK ? 'back' : 'side';
  }

  protected override review(): void {
    if (this.isSafe && this.points > 0) this.achieve('safe');
    if (this.rank === 1 && this.points - (this.ranking[1]?.points ?? 0) >= 20) this.achieve('master');
  }

  /** Celle qui avait le plus d'élan a percuté l'autre : tout dépend de l'endroit touché. */
  private judge(striker: Car, victim: Car, speed: number, at: Point): void {
    const { me } = this;
    const isMine = striker === me;
    const isMe = victim === me;
    if (speed < SHOCK || victim.mercy > 0 || victim.spin > 0) return;
    // Une auto qui passait par là bouscule le joueur sans rien lui prendre : seule compte celle qui le visait.
    if (isMe && striker.prey !== me) return void this.play('drop', 1, 0.3);
    const part = this.partOf(victim, striker);
    const points = POINTS[part];
    if (points === 0) {
      if (!isMine && !isMe) return;
      victim.mercy = 0.35;
      this.effects.say('De face !', '#e6ded8', 15, at);
      return void this.play('drop', 1.1, 0.4);
    }
    const isBack = part === 'back';
    striker.points += points;
    for (const car of [striker, victim]) car.flash = 0.6;
    // Le joueur garde le volant : à peine un tête-à-queue.
    victim.spin = isMe ? (isBack ? 0.3 : 0) : isBack ? 0.9 : 0.5;
    if (isMe) this.truce = TRUCE;
    victim.mercy = MERCY;
    striker.prey = null;
    striker.last = victim;
    this.effects.burst(STARS, at, isMine || isMe ? (isBack ? 24 : 12) : 5, 150);
    if (isMine) {
      if (isBack && ++this.backs >= 6) this.achieve('back');
      if (me.turbo > 0) this.achieve('turbo');
      this.win(points, at, isBack ? 'Dans le dos !' : 'De côté !');
      this.play('drop', isBack ? 1.3 : 1.05, 0.9);
      this.shake = isBack ? 0.18 : 0.08;
      // Bien visé : le boost revient tout de suite, et on enchaîne.
      if (isBack) me.charge = 0;
    } else if (isMe) {
      if (isBack) this.isSafe = false;
      this.shake = 0.1;
      this.effects.say(isBack ? 'Dans le dos…' : 'Aïe !', '#e6ded8', 15, at);
      this.play('pet', 0.6, 0.8);
    }
    this.points = me.points;
  }

  // ── Dessin ─────────────────────────────────────────────────────────────────

  protected paint(): void {
    const { stage, arena } = this;
    this.backdrop('track', (still) => this.setTrack(still));
    this.drawBoard();
    if (arena.x > 60) this.watch(this.host, arena.x / 2, arena.y + arena.height / 2, this.shake > 0);
    if (this.bolt) {
      stage.shadow(this.bolt.x, this.bolt.y + 8, 9);
      this.prop('bolt', this.bolt.x, this.bolt.y + 8 - Math.abs(Math.sin(this.time * 4)) * 6);
    }
    if (this.target && this.isOn && this.me.spin <= 0) {
      const { x, y } = this.target;
      for (const [dx, dy] of [[-6, 0], [6, 0], [0, -6], [0, 6]] as const) stage.speck('#fffdf5', x + dx, y + dy, 3);
    }
    for (const car of this.cars) stage.shadow(car.x, car.y + 4, 24);
    for (const car of [...this.cars].sort((a, b) => a.y - b.y)) this.drawCar(car);
    for (const car of this.cars) this.drawSigns(car);
    stage.pave(this.def('beam'), { x: Math.round(arena.x) - 6, y: arena.y + arena.height - 5, width: arena.width + 12, height: 14 });
  }

  /** Une piste de terre battue au milieu du pré, fermée par des barrières. */
  private setTrack(still: Stage): void {
    const { x, y, width: size, height: tall } = this.arena;
    const [left, right] = [x / 2, still.width - x / 2];
    this.meadow(still, y - 4, [], [], x > 60 ? [{ x: left + 14, y: y + 92 }, { x: left - 16, y: y + 104 }, { x: right - 16, y: y + tall * 0.52 }, { x: right + 14, y: y + tall * 0.52 + 12 }, { x: left - 14, y: y + tall - 26 }, { x: left + 16, y: y + tall - 14 }] : []);
    // La planche du classement, clouée devant les buissons.
    const { board } = this;
    still.fill('rgb(29 20 51 / 27%)', { x: board.x + 3, y: board.y + 4, width: board.width, height: board.height });
    still.fill('#3a1f28', { x: board.x - 1, y: board.y - 1, width: board.width + 2, height: board.height + 2 });
    for (let row = 0; row < board.height; row++) still.fill(row < 2 ? '#dcb27c' : row > board.height - 4 ? '#6b3f2e' : row % 9 === 8 ? '#7d4a35' : row % 9 === 0 ? '#b57a4b' : '#9c6540', { x: board.x, y: board.y + row, width: board.width, height: 1 });
    for (const nail of [board.x + 2, board.x + board.width - 4]) for (const row of [4, board.height - 8]) still.fill('#ffe48d', { x: nail, y: board.y + row, width: 2, height: 2 });
    still.image(still.clearing(size + 20, tall + 22), x + size / 2, y + tall + 12);
    // Les traces des autos, et le rond central à la craie.
    for (let i = 0; i < 34; i++) {
      const [px, py] = [((i * 97) % (size - 60)) + 20, ((i * 61) % (tall - 40)) + 20];
      still.fill('rgb(155 97 58 / 40%)', { x: x + px, y: y + py, width: 14 + (i % 4) * 5, height: 2 });
      still.fill('rgb(155 97 58 / 40%)', { x: x + px + 3, y: y + py + 7, width: 14 + (i % 4) * 5, height: 2 });
    }
    const ring = new Path2D();
    ring.ellipse(x + size / 2, y + tall / 2, 54, 42, 0, 0, TAU);
    ring.ellipse(x + size / 2, y + tall / 2, 51, 39, 0, 0, TAU, true);
    still.fill('rgb(255 253 245 / 62%)', ring);
    for (const side of [x - 2, x + size + 2]) still.pave(this.def('post'), { x: Math.round(side) - 5, y: y - 14, width: 10, height: tall + 20 });
  }

  /** Place de chaque pilote sur la planche, du premier au dernier. */
  private get board(): Rect {
    const { width } = this.stage;
    const size = Math.min(width - 12, 330);
    return { x: Math.round((width - size) / 2), y: TOP + 2, width: size, height: BOARD };
  }

  private drawBoard(): void {
    const { stage, board, time } = this;
    const step = (board.width - 6) / this.cars.length;
    const leader = this.ranking[0];
    for (const car of [...this.cars].reverse()) {
      const x = Math.round(board.x + 3 + car.slot * step);
      const middle = board.y + board.height / 2;
      if (car === this.me) {
        stage.fill('#ffe48d', { x: x + 1, y: board.y + 4, width: step - 2, height: board.height - 8 });
        stage.fill('#f0a63c', { x: x + 1, y: board.y + board.height - 6, width: step - 2, height: 2 });
      }
      if (car.driver) stage.creature({ species: car.driver.species, variant: car.driver.record.variant, x: x + step * 0.32, y: board.y + board.height - 4 - (car.flash > 0 ? 2 : 0), time, facing: 0, scale: 1 });
      if (car === leader && car.points > 0) this.prop('crown', x + step * 0.32, board.y + 7);
      stage.text(String(car.points), x + step * 0.76, middle + 1, { size: car.flash > 0 ? 18 : 15, color: car === this.me ? '#fffdf5' : '#ffe9c4' });
    }
  }

  private drawCar(car: Car): void {
    const { stage, time } = this;
    const heading = ((Math.round((Math.PI / 2 - car.angle) / (Math.PI / 4)) % 8) + 8) % 8;
    // Seize caps : l'auto tourne sans à-coups.
    const cell = car.color * 16 + (((Math.round((Math.PI / 2 - car.angle) / (Math.PI / 8)) % 16) + 16) % 16);
    if (car === this.me && car.mercy > MERCY - 0.9 && car.spin <= 0 && Math.floor(time * 12) % 2) return;
    const y = car.y + 15 - Math.sin((car.jolt / JOLT) * Math.PI) * 4;
    this.prop('car', car.x, y, { cell });
    if (car.driver) stage.creature({ species: car.driver.species, variant: car.driver.record.variant, x: car.x - Math.cos(car.angle) * 3, y: y - 25 - Math.sin(car.angle) * 2 - (car.jolt > 0 ? 2 : 0), time, facing: heading, scale: 1 });
    this.prop('car_front', car.x, y, { cell });
    const isLeading = car.points > 0 && car === this.ranking[0];
    if (isLeading) this.prop('crown', car.x, car.y - 34);
    if (car === this.me) stage.text('▼', car.x, car.y - (isLeading ? 58 : 47) + Math.sin(time * 5) * 2, { size: 14, color: '#ffe873' });
    if (car.spin > 0) for (let i = 0; i < 3; i++) stage.speck('#ffe873', car.x + Math.cos(time * 8 + i * 2.1) * 14, car.y - 40 + Math.sin(time * 8 + i * 2.1) * 4, 3);
  }

  /** Au-dessus de toutes les autos : la jauge du boost, et le « ! » de qui chasse le joueur. */
  private drawSigns(car: Car): void {
    const { stage, time } = this;
    const isLeading = car.points > 0 && car === this.ranking[0];
    if (car === this.me && this.isOn) {
      // La jauge du boost, sous l'auto.
      const full = 1 - car.charge / DASH.charge;
      const [left, top] = [Math.round(car.x) - 13, Math.round(car.y) + 18];
      stage.fill('#3a1f28', { x: left - 1, y: top - 1, width: 28, height: 5 });
      stage.fill('#6b3f2e', { x: left, y: top, width: 26, height: 3 });
      stage.fill(full >= 1 ? '#5bd6c4' : '#f0a63c', { x: left, y: top, width: Math.round(26 * full), height: 3 });
      if (full >= 1) stage.fill('#d6fff6', { x: left, y: top, width: 26, height: 1 });
    }
    if (!this.isHunting(car)) return;
    // Une petite bulle, qui sautille.
    const [x, y] = [Math.round(car.x), Math.round(car.y - (isLeading ? 70 : 58) - Math.abs(Math.sin(time * 9)) * 3)];
    stage.fill('#3a1f28', { x: x - 8, y: y - 9, width: 16, height: 18 });
    stage.fill('#3a1f28', { x: x - 3, y: y + 9, width: 6, height: 3 });
    stage.fill('#fffdf5', { x: x - 7, y: y - 8, width: 14, height: 16 });
    stage.fill('#fffdf5', { x: x - 2, y: y + 8, width: 4, height: 3 });
    stage.fill('#ffd9c9', { x: x - 7, y: y + 5, width: 14, height: 3 });
    stage.fill('#e2473f', { x: x - 2, y: y - 6, width: 4, height: 8 });
    stage.fill('#e2473f', { x: x - 2, y: y + 4, width: 4, height: 3 });
  }
}
