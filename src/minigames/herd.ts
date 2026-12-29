import { chance, clamp, damp, distance, pick, randomBetween, TAU } from '../core/math';
import { plural } from '../core/text';
import type { AnimState, Direction, Medal, Point, SpeciesDef } from '../core/types';
import { Effects } from './effects';
import { decorOf, medalFor, nextMedal, READY_TIME, type Minigame, type MinigameSetup, type Outcome } from './minigame';
import { Pasture } from './pastures';
import { FACING, type Prop, type Stage } from './stage';

const HERDING_TIME = 75;
const PARTY_TIME = 1.8;
/** Demi-largeur du pré, de l'enclos et de son entrée. */
const FIELD = 212;
const PEN = 58;
const GATE = 27;
/** Profondeur de l'enclos, et place de la bergerie au fond. */
const DEPTH = 50;
/** Sa porte, par rapport au milieu. */
const DOOR = -12;
/** Le berger va jusqu'au bord ; le troupeau, non : on peut toujours passer derrière. */
const MARGIN = { shepherd: 10, sheep: 30 } as const;
/** Ils arrivent plutôt groupés, même dans un grand pré. */
const SPREAD = 118;
/** Au doigt, le berger marche un peu au-dessus : on le voit toujours. */
const ABOVE_FINGER = 34;
const SHEPHERD_SPEED = 128;
const SPEED_GIFT = 7;
/** Distance à laquelle un Wattouat s'écarte du berger, et allure de sa fuite. */
const FEAR = 62;
const FEAR_GIFT = 2.5;
const FLEE_SPEED = 74;
/** On ne réveille un dormeur qu'en venant tout près. */
const WAKE_RANGE = 24;
/** Deux arrivées à moins de ce délai font partie du même groupe ; chaque groupe de trois rapporte un point de plus. */
const TOGETHER = 1.5;
const GROUP = 3;
const PINK_POINTS = 3;
/** Combien il en vient à chaque troupeau. */
const HERDS = [3, 4, 5, 6, 7, 8] as const;
const PUPPY_SPEED = 92;
const PUPPY_FEAR = 58;
const WARNING = 1.1;
/** En difficile : entre deux coups de tonnerre, et la durée du grondement qui prévient. */
const THUNDER = { every: [11, 16], rumble: 1.6 } as const;
const [SHEEP, PUPPY] = ['pokemon_0179', 'pokemon_0744'] as const;
/** Ils nagent en rond dans l'étang. */
const SWIMMERS = ['pokemon_0054', 'pokemon_0194'] as const;
/** Un sapin s'efface devant ce qu'il cache. */
const FADED = 0.42;

interface Sheep extends Point {
  vx: number;
  vy: number;
  facing: number;
  /** Dehors, dans l'enclos, puis en route vers la bergerie. */
  state: 'out' | 'in' | 'home';
  isPink: boolean;
  isAsleep: boolean;
  /** Il vient de sursauter. */
  scare: number;
  /** Petit bond de joie en entrant. */
  hop: number;
  phase: number;
  /** Où il flâne, ou sa place dans l'enclos. */
  goal: Point | null;
  rest: number;
}
/** Un Rocabot qui veut jouer : il traverse le pré et disperse tout le monde, sauf si le berger va vers lui. */
interface Puppy extends Point {
  way: 1 | -1;
  wait: number;
  isBeaten: boolean;
  age: number;
}

const toward = (vx: number, vy: number): number => Math.round(((Math.atan2(vx, vy) + TAU) % TAU) / (TAU / 8)) % 8;
const WOOL = ['#fffdf5', '#ffeeb0', '#ffe07a'] as const;
const PINK_WOOL = ['#fff0f6', '#ffc4dc', '#f58db4'] as const;

/** Le berger suit la souris ou le doigt ; les Wattouat s'écartent de lui : on les pousse ainsi jusque dans l'enclos. */
export class FlockDrive implements Minigame {
  outcome: Outcome | null = null;
  readonly showsCursor = true;
  private time = 0;
  private timeLeft: number = HERDING_TIME;
  private points = 0;
  private home = 0;
  private round = 0;
  private herds = 0;
  private group = 0;
  private bestGroup = 0;
  private lastIn = -9;
  private pause = 0;
  private endedAt: number | null = null;
  private flock: Sheep[] = [];
  private puppy: Puppy | null = null;
  private nextPuppy: number;
  private nextThunder: number;
  private flash = 9;
  private readonly shepherd = { x: 0, y: 0, facing: FACING.up as number, isMoving: false };
  private aim: Point;
  private readonly pasture: Pasture;
  /** Opacité des sapins, dans l'ordre des obstacles. */
  private readonly veils: number[];
  private readonly isHard: boolean;
  private readonly speed: number;
  private readonly fear: number;
  private readonly effects: Effects;
  private readonly sheep: SpeciesDef | undefined;
  private readonly dog: SpeciesDef | undefined;

  constructor(private readonly setup: MinigameSetup) {
    const { stage, content, difficulty } = setup;
    const { qualities } = this.friend.record;
    this.isHard = difficulty > 1;
    this.speed = SHEPHERD_SPEED * (this.half > 160 ? 1.18 : 1) + (qualities.speed - 3) * SPEED_GIFT;
    this.fear = FEAR + (this.half > 160 ? 6 : 0) + (qualities.technique - 3) * FEAR_GIFT;
    this.sheep = content.species.get(SHEEP);
    this.dog = content.species.get(PUPPY);
    this.effects = new Effects(stage, { gravity: 90, lift: 26, life: [0.4, 0.8], last: 1, above: 26, rise: 24, ceiling: 44 });
    this.nextPuppy = this.isHard ? 9 : 24;
    this.nextThunder = randomBetween(...THUNDER.every);
    this.shepherd.y = this.fence + (stage.height - this.fence) * 0.3;
    this.pasture = new Pasture({ half: this.half, fence: this.fence, height: stage.height, deep: this.deep });
    this.veils = this.pasture.obstacles.map(() => 1);
    Object.assign(this.shepherd, this.pasture.nearest(this.shepherd));
    this.aim = { x: this.shepherd.x, y: this.shepherd.y };
    this.arrive();
  }

  private get friend(): MinigameSetup['wild'] {
    return this.setup.friend ?? this.setup.wild;
  }

  /** La clôture, d'un bord à l'autre du pré ; l'enclos est derrière. */
  private get fence(): number {
    return Math.round(clamp(this.setup.stage.height * 0.36, 108, 200));
  }

  private get half(): number {
    return Math.min(this.setup.stage.width / 2 - 4, FIELD);
  }

  /** Jusqu'où ils vont brouter : pas trop loin, même sur un écran tout en hauteur. */
  private get deep(): number {
    return Math.min(this.setup.stage.height - MARGIN.sheep - 4, this.fence + 262);
  }

  private get outside(): Sheep[] {
    return this.flock.filter(({ state }) => state === 'out');
  }

  get hint(): string {
    if (this.endedAt !== null) return 'Terminé !';
    if (this.isHard && this.nextThunder < THUNDER.rumble) return 'Ça gronde… le tonnerre va les effrayer !';
    if (this.puppy && !this.puppy.isBeaten) return 'Rocabot veut jouer : foncez vers lui !';
    if (this.pause > 0) return 'Au complet ! Un autre troupeau arrive';
    if (this.time < 7) return this.pasture.advice;
    if (this.home < 2) return 'Passez derrière eux : ils s’écartent de vous';
    if (this.outside.some(({ isAsleep }) => isAsleep)) return 'Un dormeur ! Allez tout près de lui';
    return 'Faites-les entrer par trois : un point de plus !';
  }

  get score(): string {
    return `${plural(this.points, 'point')} · ${Math.ceil(this.timeLeft)} s\n${nextMedal('herd', this.points, this.setup.difficulty)}`;
  }

  // ── Commandes ──────────────────────────────────────────────────────────────

  press(point: Point, isTouch = false): void {
    this.move(point, isTouch);
  }

  move({ x, y }: Point, isTouch = false): void {
    this.lead({ x: x - this.setup.stage.width / 2, y: y - (isTouch ? ABOVE_FINGER : 0) });
  }

  tap(side: Direction): void {
    const { x, y } = this.shepherd;
    const [dx, dy] = { left: [-1, 0], right: [1, 0], up: [0, -1], down: [0, 1] }[side] as [number, number];
    this.lead({ x: x + dx * 90, y: y + dy * 90 });
  }

  private lead({ x, y }: Point): void {
    const edge = this.half - MARGIN.shepherd;
    this.aim = this.pasture.nearest({ x: clamp(x, -edge, edge), y: clamp(y, this.fence + 10, this.setup.stage.height - 6) });
  }

  // ── Le troupeau ────────────────────────────────────────────────────────────

  /** Un nouveau troupeau arrive par le bas ou les côtés du pré. */
  private arrive(): void {
    const { height } = this.setup.stage;
    const rank = this.round + (this.isHard ? 2 : 0);
    const count = HERDS[Math.min(rank, HERDS.length - 1)]!;
    const sleeper = rank >= 1 && chance(0.6) ? Math.floor(randomBetween(0, count)) : -1;
    const pink = rank >= 1 && chance(0.55) ? Math.floor(randomBetween(0, count)) : -1;
    const { deep } = this;
    const low = this.fence + (deep - this.fence) * 0.6;
    const spread = Math.min(this.half - MARGIN.sheep - 6, SPREAD);
    for (let i = 0; i < count; i++) {
      const goal = { x: 0, y: deep };
      // Une place où l'on arrive tout droit, sans rien traverser.
      for (let tries = 0; tries < 30; tries++) {
        Object.assign(goal, { x: clamp(((i + 0.5) / count) * 2 - 1 + randomBetween(-0.2, 0.2) * (1 + tries / 6), -1, 1) * spread, y: randomBetween(tries < 20 ? low : deep, deep + (tries < 20 ? 0 : 20)) });
        if (this.pasture.isClear({ x: goal.x, y: height + 30 }, goal)) break;
      }
      const isAsleep = i === sleeper;
      this.flock.push({
        x: goal.x,
        y: isAsleep ? goal.y : height + randomBetween(14, 50),
        vx: 0,
        vy: 0,
        facing: isAsleep ? FACING.down : FACING.up,
        state: 'out',
        isPink: i === pink,
        isAsleep,
        scare: 0,
        hop: 0,
        phase: randomBetween(0, 3),
        goal: isAsleep ? null : goal,
        rest: 0,
      });
    }
    this.round++;
  }

  private scatter(from: Point, force: number): void {
    for (const sheep of this.outside) {
      const away = Math.atan2(sheep.y - from.y, sheep.x - from.x) + randomBetween(-0.5, 0.5);
      Object.assign(sheep, { vx: Math.cos(away) * force, vy: Math.sin(away) * force, scare: 0.7, isAsleep: false, goal: null });
    }
  }

  private runSheep(sheep: Sheep, dt: number): void {
    const { shepherd } = this;
    const far = distance(sheep, shepherd);
    sheep.scare = Math.max(0, sheep.scare - dt);
    if (sheep.isAsleep) {
      if (far > WAKE_RANGE) return;
      Object.assign(sheep, { isAsleep: false, scare: 0.5 });
      this.effects.say('Bêê ?', '#fff3b8', 13, this.at(sheep));
      this.setup.play('pickup', 1.6, 0.5);
    }
    let [ax, ay] = [0, 0];
    const dogs: [Point, number][] = [[shepherd, this.fear]];
    if (this.puppy && this.puppy.wait <= 0 && !this.puppy.isBeaten) dogs.push([this.puppy, PUPPY_FEAR]);
    let isScared = sheep.scare > 0;
    for (const [dog, reach] of dogs) {
      const gap = distance(sheep, dog);
      if (gap >= reach) continue;
      const push = 0.35 + (1 - gap / reach) * 1.3;
      ax += ((sheep.x - dog.x) / (gap || 1)) * push;
      ay += ((sheep.y - dog.y) / (gap || 1)) * push;
      isScared = true;
    }
    let lean: Point | undefined;
    if (isScared) {
      lean = this.pasture.home(sheep);
      const force = Math.hypot(ax, ay) || 1;
      const [x, y] = [ax / force, ay / force];
      // Poussés à peu près du bon côté, ils devinent le passage ; un obstacle devant, ils le contournent.
      if (x * lean.x + y * lean.y > 0.1) {
        const isBlocked = !this.pasture.isFree(sheep.x + x * 16, sheep.y + y * 12);
        ax = ax * (isBlocked ? 0.4 : 1) + lean.x * (isBlocked ? 1 : 0.3);
        ay = ay * (isBlocked ? 0.4 : 1) + lean.y * (isBlocked ? 1 : 0.3);
      }
      // Effrayés, ils se serrent les uns contre les autres, et l'entrée les attire quand ils y arrivent.
      const mates = this.outside.filter((other) => other !== sheep && !other.isAsleep && distance(other, sheep) < 70);
      if (mates.length > 0) {
        ax += clamp((mates.reduce((sum, { x }) => sum + x, 0) / mates.length - sheep.x) / 70, -1, 1) * 0.34;
        ay += clamp((mates.reduce((sum, { y }) => sum + y, 0) / mates.length - sheep.y) / 70, -1, 1) * 0.34;
      }
      const front = sheep.y - this.fence;
      if (front < 62 && Math.abs(sheep.x) < GATE + 30 && ay < 0.2) {
        ax -= clamp(sheep.x / GATE, -1, 1) * 0.75;
        ay -= 0.4;
      }
      sheep.goal = null;
      sheep.rest = randomBetween(0.6, 2);
    } else if (sheep.goal) {
      const gap = distance(sheep, sheep.goal);
      if (gap < 6) Object.assign(sheep, { goal: null, rest: randomBetween(1.5, 4) });
      else {
        const pace = sheep.y > this.deep + 6 ? 1 : 0.24;
        ax += ((sheep.goal.x - sheep.x) / gap) * pace;
        ay += ((sheep.goal.y - sheep.y) / gap) * pace;
      }
    } else {
      sheep.rest -= dt;
      // Un pas de côté pour brouter, plutôt vers le bas : sans berger, l'enclos ne les intéresse pas.
      if (sheep.rest <= 0) {
        const goal = this.inField({ x: sheep.x + randomBetween(-34, 34), y: sheep.y + randomBetween(-14, 30) });
        if (this.pasture.isClear(sheep, goal)) sheep.goal = goal;
        else sheep.rest = 0.5;
      }
    }
    // Près d'un bord, il se dégage : on ne peut pas l'y coincer.
    const edge = this.half - MARGIN.sheep;
    if (isScared) {
      if (Math.abs(sheep.x) > edge - 14) ax -= Math.sign(sheep.x) * (Math.abs(sheep.x) - edge + 14) * 0.09;
      const floor = this.setup.stage.height - MARGIN.sheep;
      if (sheep.y > floor - 14) ay -= (sheep.y - floor + 14) * 0.09;
    }
    for (const other of this.outside) {
      const gap = distance(sheep, other);
      if (other === sheep || gap >= 17 || gap === 0) continue;
      ax += ((sheep.x - other.x) / gap) * (1 - gap / 17) * 1.1;
      ay += ((sheep.y - other.y) / gap) * (1 - gap / 17) * 1.1;
    }
    const top = FLEE_SPEED * (this.isHard ? 1.14 : 1) * (sheep.isPink ? 1.16 : 1) * (sheep.y > this.deep + 40 && !isScared ? 1.7 : 1);
    const force = Math.hypot(ax, ay);
    const limit = force > 1 ? 1 / force : 1;
    if (sheep.scare <= 0 || force > 0.5) {
      sheep.vx = damp(sheep.vx, ax * limit * top, 6, dt);
      sheep.vy = damp(sheep.vy, ay * limit * top, 6, dt);
    }
    this.pasture.glide(sheep, sheep.vx * dt, sheep.vy * dt, lean);
    this.contain(sheep);
    if (Math.hypot(sheep.vx, sheep.vy) > 7) sheep.facing = toward(sheep.vx, sheep.vy);
    if (sheep.y < this.fence - 3) this.welcome(sheep);
  }

  private inField({ x, y }: Point): Point {
    const edge = this.half - MARGIN.sheep;
    return { x: clamp(x, -edge, edge), y: clamp(y, this.fence + 26, this.deep) };
  }

  /** Les bords du pré et la clôture ; on ne la passe que par l'entrée. */
  private contain(body: Point): void {
    const edge = this.half - MARGIN.sheep + 6;
    body.x = clamp(body.x, -edge, edge);
    if (Math.abs(body.x) > GATE - 6 && body.y < this.fence + 14) {
      if (body.y < this.fence + 5) body.x = clamp(body.x, -GATE + 6, GATE - 6);
      else body.y = this.fence + 14;
    }
  }

  private welcome(sheep: Sheep): void {
    const slot = this.flock.filter(({ state }) => state === 'in').length;
    Object.assign(sheep, { state: 'in', hop: 0.5, goal: { x: ((slot % 4) - 1.5) * 24 + randomBetween(-3, 3), y: this.fence - 34 + Math.floor(slot / 4) * 15 + randomBetween(-2, 2) } });
    const value = sheep.isPink ? PINK_POINTS : 1;
    this.home++;
    this.points += value;
    this.group = this.time - this.lastIn < TOGETHER ? this.group + 1 : 1;
    this.bestGroup = Math.max(this.bestGroup, this.group);
    this.lastIn = this.time;
    const at = this.at(sheep);
    this.effects.burst(sheep.isPink ? PINK_WOOL : WOOL, { x: at.x, y: at.y - 10 }, 12, 60);
    this.setup.play('bell', 0.9 + this.group * 0.1, 0.55);
    if (this.group % GROUP === 0) {
      this.points++;
      this.effects.say('Groupe ! +1', '#ffe873', 17, { x: at.x, y: at.y - 16 });
    } else this.effects.say(`+${value}`, sheep.isPink ? '#ffc4dc' : '#fffdf5', 15, at);
    if (this.outside.length > 0) return;
    this.herds++;
    this.pause = 1.5;
    this.effects.say('Au complet !', '#c9f09a', 20, { x: this.setup.stage.width / 2, y: this.fence + 56 });
    this.setup.play('bell', 1.5, 0.7);
  }

  /** Dans l'enclos : chacun gagne sa place ; puis, au complet, tout le monde rentre à la bergerie. */
  private settle(sheep: Sheep, dt: number): void {
    sheep.hop = Math.max(0, sheep.hop - dt);
    const goal = sheep.state === 'home' ? { x: DOOR, y: this.fence - DEPTH + 2 } : sheep.goal!;
    const gap = distance(sheep, goal);
    const pace = Math.min(gap / dt, sheep.state === 'home' ? 62 : 44);
    [sheep.vx, sheep.vy] = gap < 1.5 ? [0, 0] : [((goal.x - sheep.x) / gap) * pace, ((goal.y - sheep.y) / gap) * pace];
    sheep.x += sheep.vx * dt;
    sheep.y += sheep.vy * dt;
    sheep.facing = gap < 1.5 ? FACING.down : toward(sheep.vx, sheep.vy);
  }

  // ── Partie ─────────────────────────────────────────────────────────────────

  update(dt: number): void {
    this.time += dt;
    this.flash += dt;
    this.effects.update(dt);
    this.veil(dt);
    if (this.outcome) return;
    this.walk(dt);
    for (const sheep of this.flock) if (sheep.state !== 'out') this.settle(sheep, dt);
    this.flock = this.flock.filter(({ state, x, y }) => state !== 'home' || Math.abs(x - DOOR) > 3 || y > this.fence - DEPTH + 5);
    if (this.time < READY_TIME) {
      for (const sheep of this.outside) this.runSheep(sheep, dt);
      return;
    }
    if (this.endedAt !== null) {
      if (this.time > this.endedAt + PARTY_TIME) this.finish();
      return;
    }
    this.timeLeft = Math.max(0, this.timeLeft - dt);
    for (const sheep of this.outside) this.runSheep(sheep, dt);
    if (this.pause > 0) {
      this.pause -= dt;
      if (this.pause < 0.9) for (const sheep of this.flock) if (sheep.state === 'in') sheep.state = 'home';
      if (this.pause <= 0) this.arrive();
    }
    this.runPuppy(dt);
    if (this.isHard) this.rumble(dt);
    if (this.timeLeft > 0) return;
    this.endedAt = this.time;
    this.setup.play('bell', 1.2, 0.8);
  }

  private walk(dt: number): void {
    const { shepherd, aim } = this;
    const gap = distance(shepherd, aim);
    shepherd.isMoving = gap > 3;
    if (!shepherd.isMoving || this.time < READY_TIME * 0.5) return;
    // Le chemin contourne tout seul l'eau, les murets et les rochers.
    const next = this.pasture.route(shepherd, aim);
    const reach = distance(shepherd, next) || 1;
    const step = Math.min(gap, this.speed * dt);
    const [dx, dy] = [(next.x - shepherd.x) / reach, (next.y - shepherd.y) / reach];
    this.pasture.glide(shepherd, dx * step, dy * step);
    shepherd.facing = toward(dx, dy);
  }

  private runPuppy(dt: number): void {
    const { puppy, shepherd } = this;
    if (!puppy) {
      this.nextPuppy -= dt;
      if (this.nextPuppy > 0 || this.outside.length === 0 || this.timeLeft < 5) return;
      const way = pick([1, -1] as const)!;
      this.puppy = { way, x: -way * (this.half + 20), y: this.dashRow(), wait: WARNING, isBeaten: false, age: 0 };
      this.setup.play('pickup', 0.7, 0.6);
      return;
    }
    puppy.age += dt;
    if (puppy.wait > 0) {
      puppy.wait -= dt;
      return;
    }
    if (!puppy.isBeaten && distance(puppy, shepherd) < 40) {
      Object.assign(puppy, { isBeaten: true, way: puppy.x > shepherd.x ? 1 : -1 });
      this.effects.say('Ouste !', '#94c8f3', 17, this.at(puppy));
      this.setup.play('drop', 1.5, 0.6);
    }
    this.pasture.glide(puppy, puppy.way * PUPPY_SPEED * (puppy.isBeaten ? 1.7 : 1) * dt, 0);
    if (Math.abs(puppy.x) < this.half + 24) return;
    this.puppy = null;
    this.nextPuppy = this.isHard ? randomBetween(8, 12) : randomBetween(13, 18);
  }

  /** Rocabot traverse à hauteur du troupeau, là où rien ne lui barre la route. */
  private dashRow(): number {
    const herd = this.outside;
    const middle = herd.reduce((sum, { y }) => sum + y, 0) / herd.length;
    const [top, bottom] = [this.fence + 40, this.setup.stage.height - 24];
    for (let off = 0; off < bottom - top; off += 6) for (const y of [middle - off, middle + off]) {
      if (y >= top && y <= bottom && this.pasture.isClear({ x: -this.half, y }, { x: this.half, y })) return y;
    }
    return bottom;
  }

  /** Les sapins s'effacent peu à peu devant le berger et les Wattouat. */
  private veil(dt: number): void {
    this.pasture.obstacles.forEach((tree, i) => {
      if (!tree.isTall) return;
      const isHiding = [this.shepherd, ...this.outside].some(({ x, y }) => y < tree.y && y > tree.y - 112 && Math.abs(x - tree.x) < 44 - (tree.y - y) * 0.2);
      this.veils[i] = damp(this.veils[i]!, isHiding ? FADED : 1, 8, dt);
    });
  }

  private rumble(dt: number): void {
    const before = this.nextThunder;
    this.nextThunder -= dt;
    if (before >= THUNDER.rumble && this.nextThunder < THUNDER.rumble) this.setup.play('drop', 0.4, 0.8);
    if (this.nextThunder > 0) return;
    this.nextThunder = randomBetween(...THUNDER.every);
    this.flash = 0;
    this.setup.play('drop', 0.55, 1);
    const herd = this.outside;
    if (herd.length > 0) this.scatter({ x: herd.reduce((sum, { x }) => sum + x, 0) / herd.length, y: herd.reduce((sum, { y }) => sum + y, 0) / herd.length - 12 }, 105);
  }

  get award(): Medal | null {
    return medalFor('herd', this.points, this.setup.difficulty);
  }

  private finish(): void {
    const { nickname } = this.friend.record;
    const summary = this.home === 0 ? `${nickname} a surtout admiré le paysage : aucun Wattouat n’est rentré.` : `${nickname} a ramené ${plural(this.home, 'Wattouat', 'Wattouat')}${this.herds > 0 ? `, dont ${plural(this.herds, 'troupeau', 'troupeaux')} au complet` : ''} !`;
    this.outcome = { medal: this.award, points: this.points, summary };
  }

  // ── Dessin ─────────────────────────────────────────────────────────────────

  private at({ x, y }: Point): Point {
    return { x: this.setup.stage.width / 2 + x, y };
  }

  private get obstacles(): Prop[] {
    return this.pasture.obstacles.map(({ id, x, y, cell }) => ({ def: decorOf(this.setup.content, id), x: this.setup.stage.width / 2 + x, y, cell }));
  }

  /** Tout ce qui ne bouge pas, au fond : la montagne, la bergerie, les côtés de l'enclos. */
  private get backdrop(): Prop[] {
    const { stage, content } = this.setup;
    const middle = stage.width / 2;
    const { fence } = this;
    const props: Prop[] = [];
    const put = (id: string, x: number, y: number, cell = 0): void => void props.push({ def: decorOf(content, id), x, y, cell });
    for (let row = 0; row < Math.ceil(fence / 24); row++) for (let i = 0; i <= stage.width / 38 + 1; i++) {
      const [x, y] = [i * 38 + (row % 2) * 19 - 8 + ((i * 7 + row * 5) % 5) * 2, fence - 20 - row * 24 + ((i * 5 + row * 3) % 4) * 3];
      if (Math.abs(x - middle) > PEN + 30 && y < fence - 8) put((i * 3 + row * 5) % 7 === 0 ? 'alp_rock_big' : 'pine', x, y, (i + row) % 4);
    }
    put('alp_fold', middle, fence - DEPTH + 4);
    for (const side of [-1, 1]) {
      for (let y = fence - DEPTH + 20; y < fence; y += 23) put('alp_drystone_side', middle + side * PEN, y);
    }
    // Au bord du pré, sur un grand écran, la forêt reprend.
    for (let y = fence + 34, i = 0; y < stage.height + 60; y += 27, i++) for (const side of [-1, 1]) for (let x = this.half + 26 + (i % 2) * 14; x < middle + 30; x += 40) if (![-6, 0, 6, 14].some((off) => this.pasture.isWet(side * x, y + off))) put('pine', middle + side * x, y + ((i * 5 + x) % 7), (i + Math.round(x)) % 4);
    return props.sort((a, b) => a.y - b.y);
  }

  private get walls(): Prop[] {
    const { stage, content } = this.setup;
    const middle = stage.width / 2;
    const props: Prop[] = [];
    for (const side of [-1, 1]) {
      for (let x = GATE + 25; x < middle + 34; x += 34) props.push({ def: decorOf(content, 'alp_drystone'), x: middle + side * x, y: this.fence });
      props.push({ def: decorOf(content, 'alp_gate'), x: middle + side * (GATE + 5), y: this.fence + 2 });
    }
    return props;
  }

  private paintField(stage: Stage): void {
    const { content } = this.setup;
    const middle = stage.width / 2;
    const { fence } = this;
    stage.ground();
    const water = this.pasture.paintWater(Math.ceil(stage.width), Math.ceil(stage.height));
    if (water) stage.slice(water, { x: 0, y: 0, width: water.width, height: water.height }, 0, 0);
    // L'entrée est toute piétinée.
    const mud = stage.clearing(PEN * 2 - 22, DEPTH + 40);
    stage.image(mud, middle, fence + 34);
    const flowers = decorOf(content, 'alp_flowers');
    const grass = decorOf(content, 'tall_grass');
    for (let i = 0; i < (stage.width * stage.height) / 3600; i++) {
      const x = ((i * 97.3) % (this.half * 2 - 16)) - this.half + 8;
      const y = fence + 22 + ((i * 61.7) % Math.max(1, stage.height - fence - 26));
      if (Math.abs(x) < 52 && y < fence + 62) continue;
      if ([-14, -8, 0, 5].some((off) => this.pasture.isWet(x - 8, y + off) || this.pasture.isWet(x + 8, y + off))) continue;
      stage.item(i % 5 === 4 ? grass : flowers, middle + x, y, { cell: i % 5 === 4 ? 0 : i % 5 });
    }
    const bridge = decorOf(content, 'herd_bridge');
    const bridges = this.pasture.bridges.map(({ x, y }) => ({ def: bridge, x: middle + x, y: y + 34 }));
    const lily = decorOf(content, 'lily_pad');
    const { pool } = this.pasture;
    if (pool) [[-0.5, 0.1], [0.42, 0.48], [0.5, -0.3]].forEach(([dx, dy], cell) => stage.item(lily, middle + pool.x + dx! * pool.rx, pool.y + dy! * pool.ry + 9, { cell }));
    stage.cast([...this.backdrop, ...this.walls, ...this.obstacles, ...bridges]);
    for (const { def, x, y } of bridges) stage.item(def, x, y);
    for (const { def, x, y, cell } of this.backdrop) stage.item(def, x, y, { cell });
  }

  draw(): void {
    const { stage } = this.setup;
    const { width, height } = stage;
    stage.still('herd', (still) => this.paintField(still));

    const layers: { y: number; paint: () => void }[] = this.walls.map(({ def, x, y }) => ({ y, paint: () => void stage.item(def, x, y) }));
    this.obstacles.forEach(({ def, x, y, cell }, i) => layers.push({ y, paint: () => void stage.item(def, x, y, { cell, alpha: this.veils[i]! }) }));
    if (this.pasture.pool) SWIMMERS.forEach((id, i) => layers.push({ y: this.pasture.pool!.y, paint: () => this.drawSwimmer(id, i) }));
    for (const sheep of this.flock) layers.push({ y: sheep.y, paint: () => this.drawSheep(sheep) });
    if (this.puppy && this.puppy.wait <= 0) layers.push({ y: this.puppy.y, paint: () => this.drawPuppy() });
    const { shepherd } = this;
    layers.push({
      y: shepherd.y,
      paint: () => {
        const { species, record } = this.friend;
        const isParty = this.endedAt !== null && this.award !== null;
        const at = this.at(shepherd);
        stage.shadow(at.x, at.y, 9);
        stage.creature({ species, variant: record.variant, ...at, z: isParty ? Math.abs(Math.sin(this.time * 7)) * 9 : 0, state: shepherd.isMoving && !isParty ? 'walk' : 'idle', facing: isParty ? FACING.down : shepherd.facing, time: this.time * 1.4 });
      },
    });
    layers.sort((a, b) => a.y - b.y).forEach(({ paint }) => paint());
    this.drawAim();
    this.effects.drawSpecks();
    if (this.isHard) this.drawStorm();
    if (this.puppy && this.puppy.wait > 0) this.drawWarning(this.puppy);
    this.effects.drawShouts();
    if (this.time < READY_TIME) {
      const y = this.fence + (height - this.fence) * 0.45;
      stage.text(this.pasture.name, width / 2, y - 24, { size: 17 });
      stage.text('Prêt ?', width / 2, y, { size: 26, color: '#ffe873' });
    }
  }

  private drawSheep(sheep: Sheep): void {
    const { stage } = this.setup;
    if (!this.sheep) return;
    const at = this.at(sheep);
    const isMoving = Math.hypot(sheep.vx, sheep.vy) > 7;
    const state: AnimState = sheep.isAsleep ? 'sleep' : isMoving ? 'walk' : 'idle';
    const isParty = this.endedAt !== null && sheep.state === 'in';
    stage.shadow(at.x, at.y, 8);
    stage.creature({ species: this.sheep, variant: sheep.isPink, ...at, z: Math.sin((sheep.hop / 0.5) * Math.PI) * 12 + (isParty ? Math.abs(Math.sin(this.time * 6 + sheep.phase)) * 7 : 0), state, facing: sheep.facing, time: this.time * (isMoving ? 1.3 : 1) + sheep.phase });
    if (sheep.isAsleep) stage.emote('zzz', at.x + 9, at.y - 24 + Math.sin(this.time * 2) * 2);
    else if (sheep.scare > 0) stage.emote('surprise', at.x, at.y - 28);
  }

  /** Un baigneur fait lentement le tour de l'étang, l'eau à mi-corps. */
  private drawSwimmer(id: string, i: number): void {
    const { stage, content } = this.setup;
    const species = content.species.get(id);
    const { pool } = this.pasture;
    if (!species || !pool) return;
    const angle = this.time * 0.22 + i * Math.PI;
    const at = this.at({ x: pool.x + Math.cos(angle) * pool.rx * 0.52, y: pool.y + 9 + Math.sin(angle) * pool.ry * 0.36 });
    stage.creature({ species, variant: false, ...at, z: Math.sin(this.time * 2 + i) * 0.8, state: 'walk', facing: toward(-Math.sin(angle), Math.cos(angle) * 0.6), time: this.time * 0.7, clip: { x: at.x - 40, y: at.y - 80, width: 80, height: 74 } });
    for (const [dx, wide] of [[-9, 6], [3, 7]] as const) stage.fill('#d6f2fb', { x: Math.round(at.x + dx), y: Math.round(at.y - 6), width: wide, height: 1 });
  }

  private drawPuppy(): void {
    const { stage } = this.setup;
    if (!this.puppy || !this.dog) return;
    const at = this.at(this.puppy);
    stage.shadow(at.x, at.y, 8);
    stage.creature({ species: this.dog, variant: false, ...at, z: Math.abs(Math.sin(this.puppy.age * 10)) * 6, state: 'walk', facing: this.puppy.way > 0 ? FACING.right : FACING.left, time: this.time * 1.8 });
  }

  /** Un petit rond d'herbe foulée là où le berger se rend. */
  private drawAim(): void {
    const { stage } = this.setup;
    if (!this.shepherd.isMoving || distance(this.shepherd, this.aim) < 18) return;
    const { x, y } = this.at(this.aim);
    for (let i = 0; i < 8; i++) {
      const angle = (i / 8) * TAU + this.time * 1.6;
      stage.speck(i % 2 ? '#fffdf5' : '#ffe873', x + Math.cos(angle) * 9, y + Math.sin(angle) * 5, 2);
    }
  }

  /** Le museau de Rocabot dépasse du bord d'où il va surgir. */
  private drawWarning({ way, y, wait }: Puppy): void {
    const { stage } = this.setup;
    const x = clamp(stage.width / 2 - way * (this.half - 6), 20, stage.width - 20);
    const beat = Math.abs(Math.sin(wait * 9)) * 4;
    stage.text('!', x + way * beat, y - 20, { size: 26, color: '#ff9c84' });
    if (this.dog) stage.creature({ species: this.dog, variant: false, x: x - way * 6, y: y + 14, facing: way > 0 ? FACING.right : FACING.left, time: this.time });
  }

  private drawStorm(): void {
    const { stage } = this.setup;
    const { width, height } = stage;
    const gloom = this.nextThunder < THUNDER.rumble ? 0.3 : 0.18;
    stage.fill(`rgb(40 44 96 / ${gloom})`);
    for (let i = 0; i < width / 9; i++) {
      const fall = (this.time * 340 + i * 83) % (height + 40);
      const x = ((i * 47.3 - fall * 0.18) % width + width) % width;
      stage.fill('rgb(214 232 255 / 42%)', { x: Math.round(x), y: Math.round(fall - 20), width: 1, height: 8 });
    }
    if (this.flash < 0.35) stage.fill(`rgb(255 250 220 / ${(0.7 * (1 - this.flash / 0.35)).toFixed(2)})`);
  }
}
