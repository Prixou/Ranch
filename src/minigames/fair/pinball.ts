import { clamp, damp, lerp, pick, randomBetween } from '../../core/math';
import { plural } from '../../core/text';
import type { Point } from '../../core/types';
import type { MinigameSetup } from '../minigame';
import type { Stage } from '../stage';
import { brass, plaque, plot } from './cabinet';
import { ROLLERS } from './info';
import { GOLD, Stand, TOP } from './stand';

const BALLS = 3;
/** Taille du plateau, et rayon de la bille. */
const [WIDE, TALL] = [214, 408];
const RADIUS = 7;
const GRAVITY = 300;
const MAX_SPEED = 620;
/** Calculs par seconde. */
const STEP = 1 / 300;
/** Une bille perdue trop tôt revient, une seule fois ; celle qu'aucun batteur n'a touchée revient toujours. */
const SAVER = 10;
const FLIPPER = { y: 366, left: 54, right: WIDE - 54, length: 41, radius: 6, rest: 0.46, up: -0.52, rise: 19, fall: 11 };
/** Un batteur tenu levé finit par retomber : il faut le relâcher pour frapper à nouveau. */
const TIRED = 1.2;
/** Une bille immobile sur un batteur levé n'y reste pas plus longtemps. */
const ASLEEP = 3;
/** Le meuble déborde du plateau de chaque côté, et son fronton au-dessus. */
const [FRAME, ROOF] = [9, 0];
const LACQUER = ['#0c2f3c', '#12404f', '#1a6b78', '#2c9c9c', '#58c6b8', '#97e3cf'];
/** Positions dessinées d'un batteur, du repos au coup. */
const POSES = 9;
const ROLLER_POINTS = 10;
const ROLLER_AWAY = 2.2;
const LANES = [46, 86, 128, 168] as const;
const LANE_Y = 62;
const BUMPERS = [{ x: 62, y: 122 }, { x: 152, y: 122 }, { x: 107, y: 164 }] as const;
const BUMPER_RADIUS = 17;
const KICK = 205;
/** La rampe de rondins : son pied, son virage et son bout ; l'élan qu'il faut, et le temps de la monter. */
const RAMP = { from: { x: 174, y: 214 }, bend: { x: 196, y: 176 }, to: { x: 192, y: 90 }, mouth: 14, speed: 110, time: 0.6 };
const RAMP_POINTS = 5;
const TOP_BONUS = 5;
/** Là où veillent les gardiens, dans les couloirs du bord, l'élan qu'ils rendent à la bille, et les animaux à attraper pour les faire revenir. */
const GUARD = { y: 338, push: 450, recall: 4 };
const SIDES = ['left', 'right'] as const;
type Side = (typeof SIDES)[number];
const SPARKS = ['#ffe873', '#fffdf5', '#5bd6c4'];
/** L'empreinte du plateau : le coussinet, puis les quatre doigts ; le milieu, la largeur, la hauteur et le penchant de chacun. */
const PAW = [[0, 13, 23, 18, 0], [-31, -4, 8.5, 12, -0.4], [-12, -23, 9, 13, -0.12], [12, -23, 9, 13, 0.12], [31, -4, 8.5, 12, 0.4]] as const;

/** Glissières des bords : leur abscisse et leur haut, puis le dos des rebonds. */
const [RAIL, RAIL_TOP, SLING] = [25, 288, 46];
/** Murs : le tour du plateau, avec ses coins coupés, puis les pentes qui mènent aux batteurs. */
const WALLS: readonly (readonly [number, number, number, number])[] = [
  [8, 330, 8, 66], [8, 66, 24, 38], [24, 38, 52, 28], [52, 28, WIDE - 52, 28], [WIDE - 52, 28, WIDE - 24, 38], [WIDE - 24, 38, WIDE - 8, 66], [WIDE - 8, 66, WIDE - 8, 330],
  // Les murs descendent jusqu'en bas : entre eux et les glissières, deux couloirs où la bille est perdue.
  [8, 330, 8, TALL + 30], [WIDE - 8, 330, WIDE - 8, TALL + 30],
  [RAIL, RAIL_TOP, RAIL, 334], [WIDE - RAIL, RAIL_TOP, WIDE - RAIL, 334], [RAIL, 334, FLIPPER.left - 2, FLIPPER.y - 5], [WIDE - RAIL, 334, FLIPPER.right + 2, FLIPPER.y - 5],
  // Le dos des rebonds, et les piquets qui séparent les étoiles.
  [SLING, 262, SLING, 292], [WIDE - SLING, 262, WIDE - SLING, 292], [SLING, 292, 66, 306], [WIDE - SLING, 292, WIDE - 66, 306],
  ...[66, 107, 148].map((x) => [x, 54, x, 70] as const),
];
/** Rebonds élastiques, au-dessus des batteurs. */
const SLINGS: readonly (readonly [number, number, number, number])[] = [[SLING + 1, 260, 67, 304], [WIDE - SLING - 1, 260, WIDE - 67, 304]];

interface Ball extends Point {
  vx: number;
  vy: number;
  /** Sur la rampe : de 0 au pied à 1 en haut. */
  climb: number | null;
}

interface Roller extends Point {
  species: string;
  vx: number;
  away: number;
}

/** Le plateau de Bille, le cloporte : deux batteurs, trois oiseaux tout ronds, et des animaux qui se promènent. */
export class PinballTable extends Stand {
  /** Le plateau presque entier. Dans une fenêtre basse, mieux vaut le voir en grand et suivre la bille. */
  override readonly sight = { width: 222, height: 340, least: 236 };
  private ball: Ball | null = null;
  private spare = BALLS;
  private wait = 0.4;
  private saver = 0;
  private isSecondChance = false;
  private readonly held = { left: false, right: false };
  /** Au clavier, une flèche tenue s'ajoute aux doigts. */
  private arrow = 0;
  private readonly angles = { left: FLIPPER.rest, right: FLIPPER.rest };
  /** Depuis quand chaque batteur est tenu levé. */
  private readonly lifts = { left: 0, right: 0 };
  private readonly spins = { left: 0, right: 0 };
  private readonly rollers: Roller[];
  private readonly lit = LANES.map(() => false);
  private wasUnder = LANES.map(() => false);
  private bonus = 1;
  private ramps = 0;
  private readonly bumps = BUMPERS.map(() => 0);
  private readonly slaps = SLINGS.map(() => 0);
  private camera = 0;
  private caught = 0;
  private stuck = 0;
  /** Depuis quand la bille dort sur un batteur levé, et ce qu'il reste de la secousse qui les fait retomber. */
  private asleep = 0;
  /** Un gardien par couloir : l'ami à gauche, le cloporte à droite. Chacun sauve la bille une fois, puis `leap` dit ce qui reste de son bond. */
  private readonly guards = { left: { isReady: true, leap: 0 }, right: { isReady: true, leap: 0 } };
  /** Animaux attrapés depuis le dernier retour des gardiens. */
  private calls = 0;
  /** Vrai dès qu'un batteur a touché la bille : on a eu sa chance. */
  private wasPlayed = false;
  private shaken = 0;
  private spin = 0;

  constructor(setup: MinigameSetup) {
    super(setup, 'pinball');
    this.rollers = [218, 268].map((y, i) => ({ species: ROLLERS[i]!, x: 60 + i * 90, y, vx: i ? -26 : 26, away: 0 }));
    this.camera = this.viewOf(80);
  }

  protected get advice(): string {
    if (!this.ball) return this.spare > 0 ? 'Attention, elle arrive !' : 'C’était la dernière…';
    if (this.isDoomed) return this.saver > 0 || !this.wasPlayed ? 'Le couloir ! Heureusement, elle reviendra' : 'Aïe, le couloir du bord…';
    if (this.saver > 0) return 'Gauche ou droite : touchez de chaque côté pour frapper';
    return this.bonus > 1 ? `Points ×${this.bonus} ! Visez la rampe et les animaux` : 'Visez la rampe et les animaux';
  }

  override get score(): string {
    return this.tally(plural(this.spare + (this.ball ? 1 : 0), 'bille'));
  }

  protected override get summary(): string {
    return this.caught > 0 ? `${plural(this.points, 'point')}, et ${plural(this.caught, 'animal attrapé', 'animaux attrapés')} !` : super.summary;
  }

  // ── Batteurs ───────────────────────────────────────────────────────────────

  press({ x }: Point): void {
    this.flip(x < this.stage.width / 2 ? 'left' : 'right');
  }

  /** Doigt levé : son côté retombe ; sans endroit (clavier), les deux. */
  release(point?: Point): void {
    if (!point) this.held.left = this.held.right = false;
    else this.held[point.x < this.stage.width / 2 ? 'left' : 'right'] = false;
  }

  steer(direction: -1 | 0 | 1): void {
    if (direction !== 0 && direction !== this.arrow) this.play('drop', 1.6, 0.25);
    this.arrow = direction;
  }

  strike(): void {
    this.flip('left');
    this.flip('right');
  }

  private flip(side: Side): void {
    this.held[side] = true;
    this.lifts[side] = 0;
    this.play('drop', 1.6, 0.25);
  }

  // ── Physique ───────────────────────────────────────────────────────────────

  protected tick(dt: number, isOn: boolean): void {
    this.bumps.forEach((age, i) => (this.bumps[i] = Math.max(0, age - dt)));
    this.slaps.forEach((age, i) => (this.slaps[i] = Math.max(0, age - dt)));
    this.saver = Math.max(0, this.saver - dt);
    for (const side of SIDES) this.guards[side].leap = Math.max(0, this.guards[side].leap - dt);
    for (const roller of this.rollers) this.stroll(roller, dt);
    for (let left = dt; left > 0.0001; left -= STEP) this.advance(Math.min(left, STEP), isOn);
    this.camera = damp(this.camera, this.viewOf(this.ball ? this.ball.y + clamp(this.ball.vy * 0.25, -20, 70) : 80), 6, dt);
    if (this.ball || !isOn || (this.wait -= dt) > 0) return;
    if (this.spare === 0) return this.end();
    this.spare--;
    this.serve();
  }

  private serve(): void {
    this.ball = { x: WIDE / 2 + randomBetween(-50, 50), y: 46, vx: randomBetween(-80, 80), vy: 40, climb: null };
    if (!this.isSecondChance) for (const side of SIDES) this.guards[side].isReady = true;
    this.wasPlayed = false;
    this.saver = this.isSecondChance ? 0 : SAVER;
    this.play('pickup', 1, 0.6);
  }

  private stroll(roller: Roller, dt: number): void {
    if (roller.away > 0) {
      roller.away -= dt;
      if (roller.away <= 0) Object.assign(roller, { species: pick(ROLLERS)!, x: randomBetween(60, WIDE - 60) });
      return;
    }
    roller.x += roller.vx * dt;
    if (roller.x < 56 || roller.x > WIDE - 56) roller.vx = -Math.sign(roller.x - WIDE / 2) * Math.abs(roller.vx);
  }

  private advance(dt: number, isOn: boolean): void {
    for (const side of SIDES) {
      const isHeld = this.held[side] || this.arrow === (side === 'left' ? -1 : 1);
      this.lifts[side] = isHeld ? this.lifts[side] + dt : 0;
      const isUp = isOn && isHeld && this.shaken <= 0 && this.lifts[side] < TIRED;
      const before = this.angles[side];
      const goal = isUp ? FLIPPER.up : FLIPPER.rest;
      const step = (isUp ? FLIPPER.rise : FLIPPER.fall) * dt;
      this.angles[side] = before + clamp(goal - before, -step, step);
      this.spins[side] = (this.angles[side] - before) / dt;
    }
    const { ball } = this;
    if (!ball) return;
    if (ball.climb !== null) return this.ride(ball, dt);
    ball.vy += GRAVITY * dt;
    const speed = Math.hypot(ball.vx, ball.vy);
    if (speed > MAX_SPEED) {
      ball.vx *= MAX_SPEED / speed;
      ball.vy *= MAX_SPEED / speed;
    }
    ball.x += ball.vx * dt;
    ball.y += ball.vy * dt;
    this.spin += ball.vx * dt * 0.05;
    for (const wall of WALLS) this.bounceOff(ball, wall, 0.45);
    SLINGS.forEach((sling, i) => {
      if (this.bounceOff(ball, sling, 0.4, 120)) {
        this.slaps[i] = 0.15;
        this.earn(1, ball);
      }
    });
    this.hitBumpers(ball);
    this.hitRollers(ball);
    this.crossLanes(ball);
    this.enterRamp(ball);
    this.rescue(ball);
    for (const side of SIDES) this.hitFlipper(ball, side);
    // Coincée quelque part : une pichenette.
    this.stuck = speed < 14 && ball.y < FLIPPER.y - 40 ? this.stuck + dt : 0;
    // Calée sur un batteur levé : le cloporte secoue la table, elle repart.
    this.shaken -= dt;
    this.asleep = speed < 26 && ball.y >= FLIPPER.y - 40 && this.shaken <= 0 ? this.asleep + dt : 0;
    if (this.asleep > ASLEEP) {
      Object.assign(this, { asleep: 0, shaken: 0.5 });
      this.effects.say('On ne dort pas !', '#ffb35c', 20, this.onStage({ x: WIDE / 2, y: 330 }));
      this.play('drop', 0.5, 0.7);
    }
    if (this.stuck > 1) Object.assign(ball, { vx: randomBetween(-160, 160), vy: -160 });
    if (ball.y > TALL + 20) this.lose();
  }

  /** Rebond sur un segment ; `kick` : élan qu'il rend en plus. Vrai s'il a été touché avec un peu de force. */
  private bounceOff(ball: Ball, [x0, y0, x1, y1]: readonly [number, number, number, number], spring: number, kick = 0): boolean {
    const [dx, dy] = [x1 - x0, y1 - y0];
    const t = clamp(((ball.x - x0) * dx + (ball.y - y0) * dy) / (dx * dx + dy * dy), 0, 1);
    return this.repel(ball, { x: x0 + dx * t, y: y0 + dy * t }, RADIUS, spring, kick);
  }

  private repel(ball: Ball, from: Point, reach: number, spring: number, kick = 0, vx = 0, vy = 0): boolean {
    const [dx, dy] = [ball.x - from.x, ball.y - from.y];
    const gap = Math.hypot(dx, dy);
    if (gap >= reach || gap === 0) return false;
    const [nx, ny] = [dx / gap, dy / gap];
    ball.x = from.x + nx * reach;
    ball.y = from.y + ny * reach;
    const into = (ball.vx - vx) * nx + (ball.vy - vy) * ny;
    if (into >= 0) return false;
    const push = -into * (1 + spring) + (kick > 0 && into < -30 ? kick : 0);
    ball.vx += nx * push;
    ball.vy += ny * push;
    return into < -30;
  }

  private hitBumpers(ball: Ball): void {
    BUMPERS.forEach((bumper, i) => {
      const [dx, dy] = [ball.x - bumper.x, ball.y - bumper.y];
      if (Math.hypot(dx, dy) >= BUMPER_RADIUS + RADIUS) return;
      this.repel(ball, bumper, BUMPER_RADIUS + RADIUS, 0.2);
      const gap = Math.hypot(dx, dy) || 1;
      ball.vx += (dx / gap) * KICK * 0.8 + randomBetween(-20, 20);
      ball.vy += (dy / gap) * KICK * 0.8;
      this.bumps[i] = 0.18;
      this.earn(1, bumper);
      this.effects.burst(SPARKS, this.onStage(ball), 6, 90);
      this.play('pickup', 1.6 + i * 0.12, 0.4);
    });
  }

  private hitRollers(ball: Ball): void {
    for (const roller of this.rollers) {
      if (roller.away > 0 || Math.hypot(ball.x - roller.x, ball.y - roller.y + 16) > RADIUS + 17) continue;
      roller.away = ROLLER_AWAY;
      if (++this.caught >= 18) this.achieve('catch');
      this.earn(ROLLER_POINTS, roller, 'Attrapé !');
      this.effects.burst(GOLD, this.onStage({ x: roller.x, y: roller.y - 12 }), 24, 150);
      this.play('fanfare', 1.6, 0.5);
      this.recall();
      // Il l'arrête presque : à vous de la rattraper.
      ball.vx *= 0.5;
      ball.vy *= 0.35;
    }
  }

  // ── Rampe et sauvetage ─────────────────────────────────────────────────────

  /** Quelques animaux attrapés, et les gardiens partis reprennent leur poste. */
  private recall(): void {
    if (SIDES.every((side) => this.guards[side].isReady)) return void (this.calls = 0);
    if (++this.calls < GUARD.recall) return;
    this.calls = 0;
    for (const side of SIDES) this.guards[side].isReady = true;
    this.effects.say('Les gardiens reviennent !', '#c4f0b0', 16, this.onStage({ x: WIDE / 2, y: 290 }));
  }

  private enterRamp(ball: Ball): void {
    if (ball.vy > -RAMP.speed || Math.abs(ball.y - RAMP.from.y) > 5 || Math.abs(ball.x - RAMP.from.x) > RAMP.mouth) return;
    ball.climb = 0;
    this.play('pickup', 0.8, 0.5);
  }

  /** Elle monte entre les rondins, puis saute vers les étoiles. */
  private ride(ball: Ball, dt: number): void {
    const t = Math.min(1, (ball.climb ?? 0) + dt / RAMP.time);
    const { from, bend, to } = RAMP;
    Object.assign(ball, { climb: t, x: lerp(lerp(from.x, bend.x, t), lerp(bend.x, to.x, t), t), y: lerp(lerp(from.y, bend.y, t), lerp(bend.y, to.y, t), t) });
    this.spin += dt * 9;
    if (t < 1) return;
    Object.assign(ball, { climb: null, vx: -randomBetween(50, 110), vy: -randomBetween(170, 210) });
    if (++this.ramps >= 2) this.achieve('ramp');
    this.earn(RAMP_POINTS, to, 'La rampe !');
    this.effects.burst(SPARKS, this.onStage(to), 18, 130);
    this.raise();
  }

  /** Un gardien renvoie une fois la bille qui file dans son couloir. */
  private rescue(ball: Ball): void {
    const guard = this.guards[ball.x < WIDE / 2 ? 'left' : 'right'];
    if (!guard.isReady || ball.vy < 0 || ball.y < GUARD.y - 12 || ball.y > GUARD.y + 40 || !this.isDoomed) return;
    Object.assign(guard, { isReady: false, leap: 0.7 });
    Object.assign(ball, { vx: 0, vy: -GUARD.push });
    const at = this.onStage({ x: ball.x, y: ball.y - 20 });
    this.effects.say('Sauvée !', '#c4f0b0', 26, this.onStage({ x: WIDE / 2, y: 300 }));
    this.effects.burst(GOLD, at, 22, 150);
    this.play('fanfare', 1.6, 0.6);
  }

  /** Un cran de plus au multiplicateur. */
  private raise(): void {
    if (this.bonus < TOP_BONUS) this.bonus++;
    if (this.bonus >= 3) this.achieve('triple');
    this.effects.say(`Points ×${this.bonus} !`, '#c4f0b0', 26, this.onStage({ x: WIDE / 2, y: 100 }));
    this.play('fanfare', 1.2, 0.6);
  }

  private crossLanes(ball: Ball): void {
    LANES.forEach((x, i) => {
      const isUnder = Math.hypot(ball.x - x, ball.y - LANE_Y) < 14;
      if (isUnder && !this.wasUnder[i] && !this.lit[i]) {
        this.lit[i] = true;
        this.earn(1, { x, y: LANE_Y });
        this.play('pickup', 1.8, 0.5);
      }
      this.wasUnder[i] = isUnder;
    });
    if (!this.lit.every(Boolean)) return;
    this.lit.fill(false);
    this.raise();
  }

  private hitFlipper(ball: Ball, side: Side): void {
    const sign = side === 'left' ? 1 : -1;
    const [px, angle] = [FLIPPER[side], this.angles[side]];
    const [ux, uy] = [Math.cos(angle) * sign, Math.sin(angle)];
    const along = clamp((ball.x - px) * ux + (ball.y - FLIPPER.y) * uy, 0, FLIPPER.length);
    const point = { x: px + ux * along, y: FLIPPER.y + uy * along };
    if (Math.hypot(ball.x - point.x, ball.y - point.y) < RADIUS + FLIPPER.radius) this.wasPlayed = true;
    // Vitesse du batteur là où il touche : elle s'ajoute à celle de la bille.
    const surface = along * this.spins[side] * 0.72;
    this.repel(ball, point, RADIUS + FLIPPER.radius, 0.25, 0, -Math.sin(angle) * surface * sign, Math.cos(angle) * surface);
  }

  /** Tombée dans un couloir du bord : plus rien ne la rattrape. */
  private get isDoomed(): boolean {
    const { ball } = this;
    return ball !== null && ball.y > RAIL_TOP + 20 && Math.abs(ball.x - WIDE / 2) > WIDE / 2 - RAIL;
  }

  private lose(): void {
    this.ball = null;
    this.wait = 0.9;
    if (this.saver > 0 || !this.wasPlayed) {
      this.spare++;
      this.isSecondChance = true;
      this.effects.say('Elle revient !', '#c4f0b0', 22, this.onStage({ x: WIDE / 2, y: 330 }));
      return;
    }
    this.isSecondChance = false;
    this.bonus = 1;
    this.effects.say(this.spare > 0 ? 'Perdue !' : 'La dernière !', '#ffb3a6', 24, this.onStage({ x: WIDE / 2, y: 330 }));
    this.play('pet', 0.55, 0.8);
  }

  private earn(points: number, at: Point, label = ''): void {
    if (!this.isOn) return;
    this.win(points * this.bonus, this.onStage(at), label);
    if (this.points >= 800) this.achieve('master');
  }

  // ── Dessin ─────────────────────────────────────────────────────────────────

  /** Haut de l'écran sur le plateau, quand la bille est à cette hauteur. */
  private viewOf(y: number): number {
    const { height } = this.stage;
    if (TALL + TOP <= height) return -(height + TOP - TALL) / 2;
    // Presque tout tient : on reste en bas, les batteurs toujours en vue, seule l'enseigne dépasse.
    if (TALL - height < 72) return TALL - height;
    return clamp(y - (height + TOP) / 2, -TOP, TALL - height);
  }

  private onStage({ x, y }: Point): Point {
    return { x: x + (this.stage.width - WIDE) / 2, y: y - Math.round(this.camera) };
  }

  protected paint(): void {
    const { stage } = this;
    const { width, height } = stage;
    const left = (width - WIDE) / 2;
    const top = -Math.round(this.camera);
    this.backdrop('field', (still) => {
      const [near, far] = [left - FRAME - 6, left + WIDE + FRAME + 14];
      if (left > 50) this.meadow(still, TOP + 116, [this.decor('lantern', left - 40, 238), this.decor('hay_bale', left / 2 - 32, 268), this.decor('bush', 22, height - 14), this.decor('planter', width - left / 2 + 6, 226), this.decor('stone', width - left / 2 - 34, 270), this.decor('bush', width - 20, height - 10)], [[0, near], [far, width]], [{ x: near - 92, y: 338 }, { x: near - 52, y: 350 }]);
      else still.ground();
      still.fill('rgb(29 20 51 / 27%)', { x: left + WIDE + FRAME, y: Math.max(0, top + ROOF + 12), width: 12, height: TALL - 12 });
    });
    if (left > 50) {
      // À leur poste, les gardiens ne sont plus au bord du terrain.
      const isGlad = this.rollers.some(({ away }) => away > 1.4);
      if (this.isAway('left')) this.watch(this.friend, left / 2, height - 40, isGlad);
      if (this.isAway('right')) this.watch(this.host, width - left / 2, height - 40, isGlad);
    }
    stage.still('table', (still) => this.drawTable(still, FRAME), { x: left - FRAME, y: top + ROOF, width: WIDE + FRAME * 2, height: TALL - ROOF });
    this.drawLights(left, top);
    for (const [i, x] of LANES.entries()) this.drawLane(x, this.lit[i]!);
    BUMPERS.forEach((bumper, i) => this.drawBumper(bumper, this.bumps[i]!, i));
    for (const roller of this.rollers) this.drawRoller(roller);
    const isRiding = this.ball?.climb != null;
    if (!isRiding) this.drawBall();
    // La rampe enjambe le plateau : la bille passe dessous, ou dessus quand elle la monte.
    const ramp = this.onStage({ x: 186, y: 225 });
    this.prop('ramp', ramp.x, ramp.y);
    if (isRiding) this.drawBall();
    else this.drawBall(0.45);
    for (const side of SIDES) this.drawGuard(side);
    for (const side of SIDES) this.drawFlipper(side);
    if (this.saver > 0 && this.ball) stage.text('Bille protégée', width / 2, this.onStage({ x: 0, y: TALL - 24 }).y, { size: 15, color: '#c4f0b0', alpha: this.saver < 2 ? 0.5 + Math.sin(this.time * 14) * 0.4 : 0.9 });
  }

  /** Le plateau peint : il glisse d'un bloc avec la caméra. */
  private drawTable(still: Stage, left: number): void {
    const stage = still;
    const middle = left + WIDE / 2;
    const at = (side: number, px: number): number => (side ? left + WIDE - px : left + px);
    // Un carré de prairie, sa clairière sous les oiseaux tout ronds, un sentier devant les batteurs.
    stage.carpet('ground', [{ x: left + 6, y: 24, width: WIDE - 12, height: TALL - 24 }]);
    this.mow(stage, left);
    stage.image(stage.clearing(166, 104), middle, 194);
    stage.image(stage.clearing(116, 62), middle, TALL - 6);
    // Une grande empreinte de patte tracée à la craie, là où passent les animaux.
    for (const [x, y, wide, high, tilt] of PAW) {
      const pad = new Path2D();
      pad.ellipse(middle + x, 246 + y, wide, high, tilt, 0, Math.PI * 2);
      pad.ellipse(middle + x, 246 + y, wide - 3, high - 3, tilt, 0, Math.PI * 2, true);
      stage.fill('rgb(255 253 245 / 62%)', pad);
    }
    // Les couloirs de perte : une ravine de terre sombre, qui file vers le bas.
    for (const side of [0, 1]) {
      const x = side ? left + WIDE - RAIL : left + 8;
      stage.carpet('path', [{ x, y: RAIL_TOP + 6, width: RAIL - 8, height: TALL - RAIL_TOP - 6 }]);
      for (let k = 0; k < 6; k++) stage.fill('rgb(42 16 34 / 13%)', { x, y: RAIL_TOP + 6 + k * 22, width: RAIL - 8, height: TALL });
      for (let k = 0; k < 4; k++) for (let i = 0; i < 5; i++) stage.fill('#d9545c', { x: x + 6 + i * 2, y: RAIL_TOP + 26 + k * 28 + (i < 3 ? i : 4 - i) * 2, width: 2, height: 4 });
      // Sous la glissière, un talus d'herbe jusqu'aux batteurs.
      const low = FLIPPER.left - 6;
      for (let px = RAIL; px < low; px++) {
        const share = (px - RAIL) / (low - RAIL);
        const crest = Math.round(334 + (FLIPPER.y - 334) * share);
        const col = side ? at(1, px) - 1 : at(0, px);
        stage.carpet('path', [{ x: col, y: crest, width: 1, height: Math.round(TALL - 20 - 44 * share) - crest }]);
        stage.fill('#3a1f28', { x: col, y: Math.round(TALL - 20 - 44 * share), width: 1, height: 2 });
      }
    }
    const plants = [
      this.decor('bush', left + 22, 118), this.decor('decor_flower', left + 26, 226, 1), this.decor('decor_flower', left + 20, 196, 2), this.decor('decor_flower', left + 32, 180, 4), this.decor('stone', left + 20, 166), this.decor('decor_flower', left + WIDE - 24, 206, 3), this.decor('decor_flower', left + 38, 240, 0), this.decor('decor_flower', left + WIDE - 40, 236, 4),
      this.decor('decor_flower', middle - 6, 332, 2), this.decor('decor_flower', middle + 22, 318, 1),
    ];
    for (const { def, x, y, cell } of plants) {
      stage.shadow(x + 3, y - 3, def?.id === 'decor_flower' ? 8 : 15);
      stage.item(def, x, y, { cell });
    }
    // Ombres du cadre, puis le cadre de rondins, plus haut que le plateau.
    stage.fill('rgb(29 20 51 / 27%)', { x: left + 8, y: 34, width: WIDE - 16, height: 9 });
    stage.fill('rgb(29 20 51 / 27%)', { x: left + 8, y: 43, width: 6, height: TALL });
    for (const side of [0, 1]) {
      // Les angles, comblés de pierres.
      for (const [px, py] of [[13, 56], [22, 47], [35, 41], [49, 38], [12, 68]] as const) stage.item(this.decor('stone', 0, 0).def, at(side, px), py + 4, { scale: 0.5 });
    }
    this.frameUp(stage, left);
    // Glissières, piquets et rebonds.
    for (const side of [0, 1]) {
      const x = side ? left + WIDE - RAIL - 3 : left + RAIL - 3;
      stage.fill('rgb(29 20 51 / 27%)', { x: x + 6, y: RAIL_TOP + 2, width: 5, height: 50 });
      stage.pave(this.def('rope'), { x, y: RAIL_TOP, width: 6, height: 52 });
      for (const y of [RAIL_TOP + 4, 344]) this.prop('peg', x + 3, y + 6, {}, stage);
      stage.shadow(at(side, 54) + 3, 304, 15);
      this.prop('kicker', at(side, 55), 316, { cell: side * 2 }, stage);
    }
    for (const px of [66, 107, 148]) {
      stage.shadow(left + px + 3, 74, 7);
      this.prop('peg', left + px, 78, { cell: 1 }, stage);
    }
  }

  /** Le gazon tondu en arcs, un rang clair, un rang sombre. */
  private mow(stage: Stage, left: number): void {
    const middle = left + WIDE / 2;
    for (let y = 28; y < TALL; y += 2)
      for (let x = left + 8; x < left + WIDE - 8; x += 2) {
        const ring = Math.floor(Math.hypot(x - middle, (y - TALL) * 1.1) / 21) % 2;
        if (ring) stage.fill('rgb(18 70 40 / 15%)', { x, y, width: 2, height: 2 });
      }
  }

  /** Le meuble : montants laqués, filets d'or, fronton et son enseigne. */
  private frameUp(stage: Stage, left: number): void {
    const [from, to] = [left - FRAME, left + WIDE + FRAME];
    const middle = left + WIDE / 2;
    const tone = (value: number): string => LACQUER[clamp(Math.round(value), 0, 5)]!;
    plot(stage, { x: from, y: ROOF, width: to - from, height: TALL - ROOF }, (x, y) => {
      const rim = Math.min(x - from, to - 1 - x);
      const inside = rim - FRAME - 8;
      if (y >= TALL - 13) return rim === 0 || y === TALL - 1 || y === TALL - 13 ? '#0b1c26' : y > TALL - 4 || rim < 3 ? brass(3.4) : y < TALL - 10 ? brass(5) : tone(2.6 - ((x - middle) / WIDE) * 1.2);
      if (y >= 30 && inside >= 0) return null;
      if (rim < 4 && y - ROOF < 4 && Math.hypot(4 - rim, 4 - (y - ROOF)) > 4) return null;
      if (rim === 0 || y === ROOF) return '#0b1c26';
      const isLeft = x < middle;
      if (rim < 3 || y < ROOF + 3) return brass(isLeft ? 4 : 2.6);
      // La tranche tournée vers le plateau : claire en haut, sombre à gauche.
      if (y > 23 && inside >= -17) return y < 26 ? brass(4.6) : y < 30 ? tone(1) : inside === -1 ? '#0b1c26' : isLeft ? tone(inside < -6 ? 3.4 : 1.2) : tone(inside < -6 ? 2.4 : 3.6);
      return tone(3 - ((x - middle) / WIDE) * 1.4 + (y < 8 ? 0.8 : 0) + ((x + y) % 5 === 0 && (x - y) % 5 === 0 ? 1 : 0));
    });
    plaque(stage, { x: Math.round(middle - 46), y: ROOF, width: 92, height: 26 }, ['#7a1f30', '#c23a48', '#e25c5a', '#ffc2ae']);
    stage.text('FLIPPER', middle, ROOF + 11, { size: 20, color: '#ffe48d' });
  }

  /** Ce qui s'allume : les rebonds touchés et les ampoules. */
  private drawLights(x: number, y: number): void {
    for (const side of [0, 1]) if (this.slaps[side]! > 0) this.prop('kicker', x + (side ? WIDE - 55 : 55), y + 316, { cell: side * 2 + 1 });
    this.bulbs([110, 180, 250].flatMap((at) => [{ x: x - 4, y: y + at }, { x: x + WIDE + 4, y: y + at }]));
  }

  /** À demi effacée, elle se devine sous la rampe. */
  private drawBall(alpha = 1): void {
    const { ball } = this;
    if (!ball || (alpha < 1 && (ball.x < 152 || ball.y < 76 || ball.y > 226))) return;
    const { x, y } = this.onStage(ball);
    const lift = ball.climb === null ? 0 : 3 + ball.climb * 7;
    if (lift === 0 && alpha === 1) this.stage.shadow(x + 2, y + 5, 7);
    this.prop('steel', x, y + 9 - lift, { angle: this.spin, pivot: 0.5, alpha });
  }

  private isAway(side: Side): boolean {
    return !this.guards[side].isReady && this.guards[side].leap <= 0;
  }

  /** L'ami ou le cloporte, prêt à bondir dans son couloir. */
  private drawGuard(side: Side): void {
    if (this.isAway(side)) return;
    const { leap } = this.guards[side];
    const { species, record } = side === 'left' ? this.friend : this.host;
    const at = this.onStage({ x: side === 'left' ? 17 : WIDE - 17, y: GUARD.y + 30 });
    const z = leap > 0 ? Math.sin((1 - leap / 0.7) * Math.PI) * 34 : Math.abs(Math.sin(this.time * 4 + (side === 'left' ? 0 : 1))) * 3;
    this.stage.shadow(at.x, at.y, 11);
    // Le cloporte attend roulé en boule, et tourne sur lui-même quand il bondit.
    const pose = side === 'left' ? ({ facing: 1 } as const) : ({ facing: 7, state: 'sleep', roll: leap > 0 ? Math.floor(this.time * 10) : 0 } as const);
    this.stage.creature({ species, variant: record.variant, x: at.x, y: at.y + 2, z, time: this.time, scale: 1, ...pose, alpha: leap > 0 ? Math.min(1, leap * 4) : 1 });
  }

  private drawLane(x: number, isLit: boolean): void {
    const at = this.onStage({ x, y: LANE_Y });
    this.prop('token', at.x, at.y + 15, { cell: isLit ? 1 : 0 });
    if (isLit) this.glitter({ x: at.x - 12, y: at.y - 12, width: 24, height: 24 }, x);
  }

  private drawBumper(at: Point, bump: number, index: number): void {
    const { stage, time } = this;
    const { x, y } = this.onStage(at);
    stage.shadow(x, y + 12, 20);
    this.prop('mushroom', x, y + 19, { cell: bump > 0 ? 1 : 0, squash: bump });
    const species = this.species('pelote');
    if (species) stage.creature({ species, variant: false, x, y: y + 6 - bump * 16, time: time + index * 0.7, scale: 1 });
  }

  private drawRoller({ species: id, x, y, vx, away }: Roller): void {
    const species = this.species(id);
    if (!species || away > 0) return;
    const at = this.onStage({ x, y });
    this.stage.shadow(at.x, at.y, 15);
    this.stage.creature({ species, variant: false, x: at.x, y: at.y + 2, time: this.time, state: 'walk', facing: vx > 0 ? 2 : 6, scale: 2 });
  }

  private drawFlipper(side: Side): void {
    const { x, y } = this.onStage({ x: FLIPPER[side], y: FLIPPER.y });
    const pose = Math.round(clamp((FLIPPER.rest - this.angles[side]) / (FLIPPER.rest - FLIPPER.up), 0, 1) * (POSES - 1));
    this.stage.shadow(x + (side === 'left' ? 18 : -14), y + 9, 17);
    this.prop('flipper', x, y + 38, { cell: (side === 'left' ? 0 : POSES) + pose });
  }
}
