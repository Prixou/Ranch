import { clamp, damp, randomBetween } from '../core/math';
import type { ItemDef } from '../core/types';
import { decorOf, type Minigame, type MinigameSetup, type Outcome } from './minigame';
import { FACING } from './stage';

const TRACK_LENGTH = 3300;
const BASE_SPEED = 96;
/** Avance d'un ami doué, en pixels par seconde et par point de Vitesse au-dessus de 3. */
const SPEED_GIFT = 2.5;
/** Ce que chaque cran de difficulté ajoute à l’allure du sauvage. */
const WILD_GAIN = 4;
const WILD_SPEED = 95;
const JUMP_SPEED = 190;
const GRAVITY = 560;
/** Un appui un peu trop tôt compte encore à l'atterrissage. */
const EARLY_TAP = 0.14;
const CLEARANCE = 9;
const HIT_HALF_WIDTH = 9;
/** Distance idéale entre l'appel du saut et l'obstacle. */
const PERFECT = { from: 24, to: 50 };
const CLEAN_BOOST = 20;
const PERFECT_BOOST = 38;
const BOOST_FADE = 0.42;
const START_DELAY = 2.2;
/** Avance (ou retard) à l'arrivée, en secondes, pour chaque médaille. */
const GOLD_LEAD = 2;
const BRONZE_LAG = -3.5;
const OBSTACLES = ['log', 'stone', 'bush', 'hay_bale'];

interface Obstacle {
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
  private leapFrom = 0;
  private tapAge = Infinity;
  private perfects = 0;
  private hits = 0;
  private shout: Shout | null = null;

  constructor(private readonly setup: MinigameSetup) {
    const { difficulty, friend, content } = setup;
    this.wildSpeed = WILD_SPEED + clamp(difficulty, 1, 6) * WILD_GAIN;
    this.friendSpeed = BASE_SPEED + ((friend?.record.qualities.speed ?? 3) - 3) * SPEED_GIFT;
    const spacing = 215 - Math.min(difficulty, 5) * 9;
    for (let x = 330; x < TRACK_LENGTH - 90; x += spacing + randomBetween(-34, 44)) {
      const id = OBSTACLES[Math.floor(Math.random() * OBSTACLES.length)]!;
      this.obstacles.push({ x, def: decorOf(content, id), isPassed: false, isHit: false });
    }
  }

  get hint(): string {
    if (this.time < START_DELAY) return 'Prêts ?';
    return this.friend.finishedAt === null ? 'Touchez juste avant l’obstacle' : 'Arrivée !';
  }

  get score(): string {
    return `${Math.min(100, Math.floor((this.friend.x / TRACK_LENGTH) * 100))} %`;
  }

  press(): void {
    this.tapAge = 0;
  }

  update(dt: number): void {
    this.time += dt;
    this.tapAge += dt;
    if (this.shout) this.shout.age += dt;
    if (this.time < START_DELAY || this.outcome) return;
    this.runFriend(dt);
    this.runWild(dt);
    if (this.friend.finishedAt !== null && this.time > this.friend.finishedAt + 1.6) this.finish();
  }

  private runFriend(dt: number): void {
    const { friend } = this;
    if (this.tapAge < EARLY_TAP && friend.z === 0 && friend.stumble <= 0 && friend.finishedAt === null) {
      friend.vz = JUMP_SPEED;
      this.leapFrom = friend.x;
      this.tapAge = Infinity;
      this.setup.play('pickup', 1.2, 0.6);
    }
    this.fly(friend, dt);
    friend.stumble = Math.max(0, friend.stumble - dt);
    friend.boost = damp(friend.boost, 0, BOOST_FADE, dt);
    friend.x += (friend.stumble > 0 ? this.friendSpeed * 0.4 : this.friendSpeed + friend.boost) * dt;

    for (const obstacle of this.obstacles) {
      if (obstacle.isPassed || obstacle.isHit) continue;
      const gap = obstacle.x - friend.x;
      if (Math.abs(gap) < HIT_HALF_WIDTH && friend.z < CLEARANCE) {
        obstacle.isHit = true;
        this.hits++;
        friend.stumble = 0.6;
        friend.boost = 0;
        this.say('Oups !', '#ffd0c8');
        this.setup.play('drop', 0.9);
      } else if (gap < -HIT_HALF_WIDTH) {
        obstacle.isPassed = true;
        const reach = obstacle.x - this.leapFrom;
        const isPerfect = reach >= PERFECT.from && reach <= PERFECT.to;
        friend.boost = Math.min(62, friend.boost + (isPerfect ? PERFECT_BOOST : CLEAN_BOOST));
        if (isPerfect) this.perfects++;
        this.say(isPerfect ? 'Parfait !' : 'Bien !', isPerfect ? '#ffe873' : '#fffdf5');
        this.setup.play('pet', isPerfect ? 1.5 : 1.1, 0.6);
      }
    }
    if (friend.x >= TRACK_LENGTH && friend.finishedAt === null) {
      friend.finishedAt = this.time;
      this.setup.play('bell', 1.2, 0.7);
    }
  }

  /** Le sauvage saute toujours bien, à une allure régulière. */
  private runWild(dt: number): void {
    const { wild } = this;
    const next = this.obstacles.find(({ x }) => x > wild.x);
    if (next && next.x - wild.x < 38 && wild.z === 0) wild.vz = JUMP_SPEED;
    this.fly(wild, dt);
    wild.x += this.wildSpeed * (1 + Math.sin(this.time * 0.7) * 0.05) * dt;
    if (wild.x >= TRACK_LENGTH && wild.finishedAt === null) wild.finishedAt = this.time;
  }

  private fly(body: Runner, dt: number): void {
    if (body.z === 0 && body.vz <= 0) return;
    body.vz -= GRAVITY * dt;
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

    this.drawRunner(this.wild, wild, far, camera, stage.width);
    for (const { x, def } of this.obstacles) if (Math.abs(x - this.wild.x) < 600) stage.item(def, x - camera, far + 6, { scale: 0.8 });
    for (const { x, def, isHit } of this.obstacles) {
      if (x - camera < -50 || x - camera > stage.width + 50) continue;
      stage.shadow(x - camera, near + 2, 15);
      stage.item(def, x - camera, near + 4, { angle: isHit ? 0.25 : 0 });
    }
    if (friend) this.drawRunner(this.friend, friend, near, camera, stage.width);
    for (let i = Math.floor(camera / 90) - 1; i * 90 - camera < stage.width + 60; i++) stage.item(bush, i * 90 + ((i * 53) % 31) - camera, stage.height + 8);

    if (this.shout && this.shout.age < 0.8) stage.text(this.shout.text, this.friend.x - camera, near - 62 - this.shout.age * 18, { size: 20, color: this.shout.color, alpha: 1 - this.shout.age ** 2 });
    if (this.time < START_DELAY) stage.text(this.time < START_DELAY - 0.6 ? String(Math.ceil((START_DELAY - 0.6 - this.time) / 0.55)) : 'Partez !', stage.width / 2, stage.height * 0.3, { size: 40, color: '#ffe873' });
    this.drawProgress();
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
    const isRunning = this.time >= START_DELAY && body.finishedAt === null;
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
