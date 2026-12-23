import { chance, clamp, damp, pick, randomBetween } from '../core/math';
import type { Character, ItemDef, SpeciesDef } from '../core/types';
import { decorOf, drawSignal, READY_TIME, type Minigame, type MinigameSetup, type Outcome } from './minigame';
import { FACING } from './stage';

const TRACK_LENGTH = 3300;
const BASE_SPEED = 96;
/** Avance d'un ami doué, en pixels par seconde et par point de Vitesse au-dessus de 3. */
const SPEED_GIFT = 2.5;
/** Ce que chaque cran de difficulté ajoute à l’allure du sauvage. */
const WILD_GAIN = 4;
const WILD_SPEED = 95;
/** Élan d'un saut, et ce qu'y ajoute chaque point de Saut au-dessus de 3. */
const JUMP_SPEED = 190;
const JUMP_GIFT = 6;
const GRAVITY = 560;
/** Un Pokémon ailé plane : il retombe plus doucement. */
const GLIDE = 0.68;
/** Un appui un peu trop tôt compte encore à l'atterrissage. */
const EARLY_TAP = 0.14;
const CLEARANCE = 9;
/** Au-dessus de cette hauteur, on se cogne dans une branche basse. */
const HEADROOM = 7;
/** Distance idéale entre l'appel du saut et le bord de l'obstacle. */
const PERFECT = { from: 15, to: 41 };
const CLEAN_BOOST = 20;
const PERFECT_BOOST = 38;
const BOOST_FADE = 0.42;
/** Avance (ou retard) à l'arrivée, en secondes, pour chaque médaille. */
const GOLD_LEAD = 2;
const BRONZE_LAG = -3.5;
/** Distance entre un obstacle et la branche qui piège les sauts trop tardifs. */
const TRAP_GAP = 118;

type ObstacleKind = 'hop' | 'double' | 'puddle' | 'branch';

const OBSTACLES: Record<ObstacleKind, { decor: readonly string[]; halfWidth: number }> = {
  hop: { decor: ['log', 'stone', 'bush', 'hay_bale'], halfWidth: 9 },
  double: { decor: ['stone', 'log'], halfWidth: 17 },
  puddle: { decor: ['puddle'], halfWidth: 20 },
  branch: { decor: ['low_branch'], halfWidth: 14 },
};
const KINDS = Object.keys(OBSTACLES) as ObstacleKind[];

interface Course {
  types: readonly string[];
  label: string;
  /** Part de chaque obstacle, dans l'ordre de KINDS. */
  mix: readonly number[];
}

/** Le sauvage choisit une piste à son goût. */
const COURSES: readonly Course[] = [
  { types: ['Vol', 'Dragon'], label: 'La piste des branches', mix: [4, 0, 1, 6] },
  { types: ['Eau', 'Poison', 'Glace'], label: 'La piste boueuse', mix: [4, 1, 6, 2] },
  { types: ['Roche', 'Sol', 'Acier', 'Combat'], label: 'La piste des rochers', mix: [3, 6, 1, 2] },
  { types: ['Plante', 'Insecte', 'Fée'], label: 'La piste des sous-bois', mix: [6, 1, 1, 4] },
];
const PLAIN_COURSE: Course = { types: [], label: 'La grande piste', mix: [6, 2, 2, 3] };

/** Façon de courir selon le caractère : allure en fonction du chemin parcouru (de 0 à 1) et du temps. */
const STYLES: Partial<Record<Character, { label: string; pace: (progress: number, time: number) => number }>> = {
  fast: { label: 'il part comme une flèche, puis s’essouffle', pace: (progress) => 1.16 - progress * 0.29 },
  strong: { label: 'il démarre lentement, puis accélère sans cesse', pace: (progress) => 0.89 + progress * 0.25 },
  playful: { label: 'il court par à-coups', pace: (_, time) => 1.01 + Math.sin(time * 1.5) * 0.16 },
};
const STEADY = { label: 'il garde une allure régulière', pace: (_: number, time: number) => 1 + Math.sin(time * 0.7) * 0.05 };

const courseOf = ({ types }: SpeciesDef): Course => COURSES.find((course) => types.some((type) => course.types.includes(type))) ?? PLAIN_COURSE;

/** Ce que ce sauvage-là réserve à son adversaire. */
export const describeRace = (species: SpeciesDef, character: Character): string => `${courseOf(species).label} : ${(STYLES[character] ?? STEADY).label}.`;

interface Obstacle {
  kind: ObstacleKind;
  x: number;
  def: ItemDef | undefined;
  /** Distance d'où l'ami a sauté, une fois l'obstacle franchi ou heurté. */
  isPassed: boolean;
  isHit: boolean;
}

interface Runner {
  x: number;
  z: number;
  vz: number;
  boost: number;
  stumble: number;
  finishedAt: number | null;
}

interface Shout {
  text: string;
  age: number;
  color: string;
}

/** Tire un obstacle ; doubles et flaques n'apparaissent qu'à partir de la deuxième difficulté. */
function drawKind(mix: readonly number[], difficulty: number): ObstacleKind {
  const weights = KINDS.map((kind, i) => (difficulty === 1 && (kind === 'double' || kind === 'puddle') ? 0 : (mix[i] ?? 0)));
  let luck = Math.random() * weights.reduce((sum, weight) => sum + weight, 0);
  return KINDS.find((_, i) => (luck -= weights[i]!) < 0) ?? 'hop';
}

const runner = (): Runner => ({ x: 0, z: 0, vz: 0, boost: 0, stumble: 0, finishedAt: null });

/** Course d'obstacles : l'ami court seul, le joueur donne le signal des sauts. */
export class Race implements Minigame {
  outcome: Outcome | null = null;
  private time = 0;
  private readonly friend = runner();
  private readonly wild = runner();
  private readonly obstacles: Obstacle[] = [];
  private readonly wildSpeed: number;
  private readonly friendSpeed: number;
  private readonly jumpSpeed: number;
  private readonly canGlide: boolean;
  private readonly pace: (progress: number, time: number) => number;
  private leapFrom = 0;
  private tapAge = Infinity;
  private perfects = 0;
  private hits = 0;
  private shout: Shout | null = null;

  constructor(private readonly setup: MinigameSetup) {
    const { difficulty, friend } = setup;
    this.wildSpeed = WILD_SPEED + clamp(difficulty, 1, 6) * WILD_GAIN;
    this.friendSpeed = BASE_SPEED + ((friend?.record.qualities.speed ?? 3) - 3) * SPEED_GIFT;
    this.jumpSpeed = JUMP_SPEED + ((friend?.record.qualities.jump ?? 3) - 3) * JUMP_GIFT;
    this.canGlide = friend?.species.types.includes('Vol') ?? false;
    this.pace = (STYLES[setup.wild.record.character] ?? STEADY).pace;
    this.layOut(courseOf(setup.wild.species).mix, difficulty);
  }

  /** Trace la piste : plus le jeu est difficile, plus les obstacles se serrent, se mélangent et se piègent. */
  private layOut(mix: readonly number[], difficulty: number): void {
    const spacing = 205 - Math.min(difficulty, 5) * 9;
    const add = (kind: ObstacleKind, x: number): void => {
      this.obstacles.push({ kind, x, def: decorOf(this.setup.content, pick(OBSTACLES[kind].decor)!), isPassed: false, isHit: false });
    };
    let before: ObstacleKind | null = null;
    for (let x = 330; x < TRACK_LENGTH - 110; x += spacing + randomBetween(-30, 44)) {
      // Pour débuter, un premier obstacle simple ; au niveau 1, jamais deux branches de suite.
      const kind: ObstacleKind = before === null ? 'hop' : difficulty === 1 && before === 'branch' ? 'hop' : drawKind(mix, difficulty);
      add(kind, x);
      before = kind;
      if (kind !== 'branch' && difficulty >= 2 && x < TRACK_LENGTH - 300 && chance(0.08 + difficulty * 0.06)) {
        x += TRAP_GAP;
        add('branch', x);
        before = 'branch';
      }
    }
  }

  get hint(): string {
    if (this.friend.finishedAt !== null) return 'Arrivée !';
    return this.setup.difficulty <= 2 && this.nextObstacle?.kind === 'branch' ? 'Branche basse : ne sautez pas !' : 'Touchez juste avant l’obstacle';
  }

  get score(): string {
    return `${Math.min(100, Math.floor((this.friend.x / TRACK_LENGTH) * 100))} %`;
  }

  private get nextObstacle(): Obstacle | undefined {
    return this.obstacles.find(({ x, isPassed, isHit }) => !isPassed && !isHit && x > this.friend.x);
  }

  press(): void {
    this.tapAge = 0;
  }

  update(dt: number): void {
    this.time += dt;
    this.tapAge += dt;
    if (this.shout) this.shout.age += dt;
    if (this.time < READY_TIME || this.outcome) return;
    this.runFriend(dt);
    this.runWild(dt);
    if (this.friend.finishedAt !== null && this.time > this.friend.finishedAt + 1.6) this.finish();
  }

  private runFriend(dt: number): void {
    const { friend } = this;
    if (this.tapAge < EARLY_TAP && friend.z === 0 && friend.stumble <= 0 && friend.finishedAt === null) {
      friend.vz = this.jumpSpeed;
      this.leapFrom = friend.x;
      this.tapAge = Infinity;
      this.setup.play('pickup', 1.2, 0.6);
    }
    this.fly(friend, dt, this.canGlide && friend.vz < 0 ? GLIDE : 1);
    friend.stumble = Math.max(0, friend.stumble - dt);
    friend.boost = damp(friend.boost, 0, BOOST_FADE, dt);
    friend.x += (friend.stumble > 0 ? this.friendSpeed * 0.4 : this.friendSpeed + friend.boost) * dt;

    for (const obstacle of this.obstacles) {
      if (obstacle.isPassed || obstacle.isHit) continue;
      const gap = obstacle.x - friend.x;
      const { halfWidth } = OBSTACLES[obstacle.kind];
      const isUnder = obstacle.kind === 'branch';
      if (Math.abs(gap) < halfWidth && (isUnder ? friend.z > HEADROOM : friend.z < CLEARANCE)) {
        obstacle.isHit = true;
        this.hits++;
        Object.assign(friend, { stumble: 0.6, boost: 0, vz: Math.min(0, friend.vz) });
        this.say(isUnder ? 'Aïe, la tête !' : obstacle.kind === 'puddle' ? 'Splash !' : 'Oups !', '#ffd0c8');
        this.setup.play('drop', 0.9);
      } else if (gap < -halfWidth) {
        obstacle.isPassed = true;
        const reach = obstacle.x - halfWidth - this.leapFrom;
        const isPerfect = !isUnder && reach >= PERFECT.from && reach <= PERFECT.to;
        friend.boost = Math.min(62, friend.boost + (isPerfect ? PERFECT_BOOST : CLEAN_BOOST));
        if (isPerfect) this.perfects++;
        this.say(isUnder ? 'Bien vu !' : isPerfect ? 'Parfait !' : 'Bien !', isPerfect ? '#ffe873' : '#fffdf5');
        this.setup.play('pet', isPerfect ? 1.5 : 1.1, 0.6);
      }
    }
    if (friend.x >= TRACK_LENGTH && friend.finishedAt === null) {
      friend.finishedAt = this.time;
      this.setup.play('bell', 1.2, 0.7);
    }
  }

  /** Le sauvage ne se trompe jamais, mais chacun a son allure. */
  private runWild(dt: number): void {
    const { wild } = this;
    const next = this.obstacles.find(({ x }) => x > wild.x);
    if (next && next.kind !== 'branch' && next.x - wild.x < 29 + OBSTACLES[next.kind].halfWidth && wild.z === 0) wild.vz = JUMP_SPEED;
    this.fly(wild, dt);
    wild.x += this.wildSpeed * this.pace(Math.min(1, wild.x / TRACK_LENGTH), this.time) * dt;
    if (wild.x >= TRACK_LENGTH && wild.finishedAt === null) wild.finishedAt = this.time;
  }

  private fly(body: Runner, dt: number, weight = 1): void {
    if (body.z === 0 && body.vz <= 0) return;
    body.vz -= GRAVITY * weight * dt;
    body.z = Math.max(0, body.z + body.vz * dt);
    if (body.z === 0) body.vz = 0;
  }

  private say(text: string, color: string): void {
    this.shout = { text, color, age: 0 };
  }

  private finish(): void {
    const { friend, wild } = this;
    const rival = wild.finishedAt ?? this.time + (TRACK_LENGTH - wild.x) / this.wildSpeed;
    const lead = rival - friend.finishedAt!;
    const medal = lead >= GOLD_LEAD ? 'gold' : lead >= 0 ? 'silver' : lead >= BRONZE_LAG ? 'bronze' : null;
    const seconds = Math.abs(lead).toLocaleString('fr-FR', { maximumFractionDigits: 1 });
    const place = lead >= 0 ? `Gagné avec ${seconds} s d’avance` : medal ? `Battu d’un souffle : ${seconds} s` : `Arrivé ${seconds} s après lui`;
    this.outcome = { medal, summary: `${place} · ${this.perfects} saut${this.perfects > 1 ? 's' : ''} parfait${this.perfects > 1 ? 's' : ''}` };
  }

  draw(): void {
    const { stage, content, wild, friend } = this.setup;
    const camera = this.friend.x - stage.width * 0.28;
    const near = Math.round(stage.height * 0.7);
    const far = Math.round(stage.height * 0.46);
    stage.ground(Math.max(0, camera) + (camera < 0 ? camera + 6400 : 0));
    // Rideau d'arbres au fond, qui défile un peu moins vite.
    const [tree, pine, bush] = ['tree', 'pine', 'bush'].map((id) => decorOf(content, id));
    const drift = camera * 0.7;
    for (let i = Math.floor(drift / 46) - 1; i * 46 - drift < stage.width + 60; i++) stage.item(i % 3 === 0 ? tree : pine, i * 46 - drift, far - 44 + ((i * 37) % 13));
    stage.path(far - 16, 28, camera + 6400);
    stage.path(near - 18, 34, camera + 6400);
    this.drawLine(0 - camera, far, near);
    this.drawLine(TRACK_LENGTH - camera, far, near);

    const [wildHeight, friendHeight] = [wild, friend ?? wild].map(({ species, record }) => stage.sizeOf(species, record.variant).height) as [number, number];
    // Les branches poussent derrière la piste : on court devant leur tronc, sous leur feuillage, réglé à la taille du coureur.
    for (const { x, def, kind } of this.obstacles) if (kind === 'branch' && Math.abs(x - camera - stage.width / 2) < stage.width) stage.item(def, x - camera, far - 15, { scale: 0.8, sink: clamp((65 - wildHeight) / 0.8, 0, 46) });
    this.drawRunner(this.wild, wild, far, camera, stage.width);
    for (const { x, def, kind } of this.obstacles) if (kind !== 'branch' && Math.abs(x - camera - stage.width / 2) < stage.width) this.drawObstacle(kind, def, x - camera, far + 6, 0.8, 0);
    for (const { x, def, isHit, kind } of this.obstacles) {
      if (x - camera < -60 || x - camera > stage.width + 60) continue;
      if (kind === 'branch') {
        stage.shadow(x - camera, near - 17, 20);
        stage.item(def, x - camera + (isHit ? Math.sin(this.time * 40) : 0), near - 17, { sink: clamp(75 - friendHeight, 0, 46) });
      } else this.drawObstacle(kind, def, x - camera, near + 4, 1, isHit ? 0.25 : 0);
    }
    if (friend) this.drawRunner(this.friend, friend, near, camera, stage.width);
    for (let i = Math.floor(camera / 90) - 1; i * 90 - camera < stage.width + 60; i++) stage.item(bush, i * 90 + ((i * 53) % 31) - camera, stage.height + 8);

    if (this.shout && this.shout.age < 0.8) stage.text(this.shout.text, this.friend.x - camera, near - 62 - this.shout.age * 18, { size: 20, color: this.shout.color, alpha: 1 - this.shout.age ** 2 });
    drawSignal(stage, this.time, stage.height * 0.3);
    this.drawProgress();
  }

  private drawObstacle(kind: ObstacleKind, def: ItemDef | undefined, x: number, y: number, scale: number, angle: number): void {
    const { stage } = this.setup;
    if (kind === 'puddle') {
      stage.item(def, x, y + 2, { scale });
      return;
    }
    for (const side of kind === 'double' ? [-9, 9] : [0]) {
      stage.shadow(x + side * scale, y - 2, 15 * scale);
      stage.item(def, x + side * scale, y, { scale, angle });
    }
  }

  private drawLine(x: number, far: number, near: number): void {
    const { stage } = this.setup;
    for (let y = far - 16; y < near + 16; y += 4) for (let i = 0; i < 2; i++) stage.fill((y / 4 + i) % 2 < 1 ? '#fffdf5' : '#3b2742', { x: x + i * 4, y, width: 4, height: 4 });
  }

  private drawRunner(body: Runner, { record, species }: MinigameSetup['wild'], y: number, camera: number, width: number): void {
    const { stage } = this.setup;
    const x = body.x - camera;
    // Hors du cadre, une flèche dit où il en est.
    if (x < -20 || x > width + 20) {
      stage.text(x < 0 ? '◀' : '▶', x < 0 ? 12 : width - 12, y - 14, { size: 14 });
      return;
    }
    const isRunning = this.time >= READY_TIME && body.finishedAt === null;
    stage.shadow(x, y, 12);
    stage.creature({ species, variant: record.variant, x, y, z: body.z, state: body.finishedAt !== null ? 'happy' : isRunning ? 'walk' : 'idle', facing: FACING.right, time: this.time * (isRunning ? 1.9 : 1) });
    if (body.stumble > 0) stage.emote('surprise', x, y - 38);
  }

  /** Petit parcours en haut de l'écran : où en est chacun. */
  private drawProgress(): void {
    const { stage } = this.setup;
    const [left, span, y] = [20, stage.width - 40, stage.height - 14];
    stage.fill('rgb(59 39 66 / 70%)', { x: left - 3, y: y - 3, width: span + 6, height: 7 });
    for (const [body, color] of [[this.wild, '#ff93a5'], [this.friend, '#ffe873']] as const) {
      stage.fill(color, { x: left + clamp(body.x / TRACK_LENGTH, 0, 1) * span - 3, y: y - 5, width: 6, height: 11 });
    }
  }
}
