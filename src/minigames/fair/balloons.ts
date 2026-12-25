import { chance, clamp, distance, randomBetween } from '../../core/math';
import type { Point } from '../../core/types';
import type { MinigameSetup } from '../minigame';
import { GOLD, Stand } from './stand';

const PLAY_TIME = 45;
const RADIUS = 15;
/** Deux ballons se touchent jusqu'à cette distance. */
const CONTACT = RADIUS * 2 + 6;
/** Un doigt n'est pas une aiguille. */
const REACH = 21;
const RAINBOW_REACH = 74;
const PRICE = 5;
/** Temps entre deux ballons d'une même chaîne. */
const FUSE = 0.07;
const COLORS = [['#ec6b5e', '#ffb3a1'], ['#5c9fe2', '#b8dcf8'], ['#5cba62', '#a5e08c'], ['#f7c943', '#fff0a0'], ['#f47fb4', '#ffdcea']] as const;
const [GOLDEN, RAINBOW] = [5, 6];

interface Balloon extends Point {
  /** Case de sa planche ; −1 : un Baudrive. */
  kind: number;
  speed: number;
  phase: number;
  /** Secondes avant qu'il n'éclate à son tour. */
  fuse: number | null;
}

/** Le ciel de Grodrive : des bouquets qui montent, et l'on attend qu'ils se touchent. */
export class BalloonPop extends Stand {
  private balloons: Balloon[] = [];
  private wait = 0;
  private wind = 0;
  private gust = 8;
  /** Ballons éclatés d'un même coup, et ce qu'il reste à compter. */
  private chain: { count: number; at: Point } | null = null;
  private sulk = 0;

  constructor(setup: MinigameSetup) {
    super(setup, 'balloons', PLAY_TIME);
    for (let i = 0; i < 3; i++) this.launch(randomBetween(0.45, 0.95));
  }

  protected get advice(): string {
    if (this.sulk > 0) return 'Baudrive boude… Ne le touchez pas !';
    if (Math.abs(this.wind) > 12) return 'Un coup de vent : les ballons se rapprochent !';
    return 'Attendez que ceux d’une même couleur se touchent';
  }

  /** Un bouquet s'envole : plusieurs ballons de la même couleur, plus ou moins serrés. */
  private launch(height = 0): void {
    const { stage } = this;
    const progress = 1 - this.left / PLAY_TIME;
    const y = stage.height * (1 - height) + (height ? 0 : 30);
    const x = randomBetween(26, stage.width - 26);
    const speed = randomBetween(26, 38) * (1 + progress * 0.7) * clamp(stage.height / 330, 0.8, 1.35);
    const luck = Math.random();
    const add = (kind: number, dx: number, dy: number, pace = 1): void => void this.balloons.push({ kind, x: clamp(x + dx, 18, stage.width - 18), y: y + dy, speed: speed * pace, phase: Math.random() * 6, fuse: null });
    if (height === 0 && luck < 0.09) return add(GOLDEN, 0, 0, 1.7);
    if (height === 0 && luck < 0.15) return add(RAINBOW, 0, 0, 1.2);
    if (height === 0 && luck < 0.29 && this.balloons.filter(({ kind }) => kind < 0).length < 2) return add(-1, 0, 10, 0.95);
    const kind = Math.floor(Math.random() * COLORS.length);
    const count = Math.floor(randomBetween(2, 5));
    for (let i = 0; i < count; i++) add(kind, (i % 2 ? 1 : -1) * Math.ceil(i / 2) * randomBetween(24, 40), randomBetween(0, 46), randomBetween(0.93, 1.08));
  }

  protected tick(dt: number, isOn: boolean): void {
    this.sulk = Math.max(0, this.sulk - dt);
    if (this.time < 0.1) return;
    if (isOn && (this.wait -= dt) <= 0) {
      this.launch();
      this.wait = randomBetween(0.6, 1) * clamp(300 / this.stage.width, 0.82, 1.2) * (1 - 0.3 * (1 - this.left / PLAY_TIME));
    }
    // De temps en temps, le vent les pousse les uns contre les autres.
    if (isOn && (this.gust -= dt) < 0) {
      this.gust = randomBetween(7, 11);
      this.wind = (chance(0.5) ? 1 : -1) * 46;
      this.play('wind', 1, 0.35);
    }
    this.wind *= Math.exp(-dt * 0.9);
    const { width } = this.stage;
    for (const one of this.balloons) {
      one.y -= one.speed * dt;
      one.x = clamp(one.x + (Math.sin(this.time * 1.4 + one.phase) * 9 + this.wind) * dt, 16, width - 16);
      if (one.fuse !== null && (one.fuse -= dt) <= 0) this.pop(one);
    }
    this.separate();
    this.balloons = this.balloons.filter(({ y, fuse }) => y > -40 && (fuse === null || fuse > 0));
    if (this.chain && !this.balloons.some(({ fuse }) => fuse !== null)) this.settle();
  }

  /** Ils se bousculent sans se traverser. */
  private separate(): void {
    const { balloons } = this;
    for (const [i, a] of balloons.entries())
      for (const b of balloons.slice(i + 1)) {
        const gap = distance(a, b);
        if (gap >= RADIUS * 2 || gap === 0) continue;
        const push = (RADIUS * 2 - gap) * 0.12;
        const [x, y] = [((b.x - a.x) / gap) * push, ((b.y - a.y) / gap) * push];
        a.x -= x;
        a.y -= y;
        b.x += x;
        b.y += y;
      }
  }

  // ── Tir ────────────────────────────────────────────────────────────────────

  press(point: Point): void {
    if (!this.isOn || this.chain) return;
    const near = this.balloons.map((one) => ({ one, gap: distance(one, point) })).filter(({ gap }) => gap < REACH).sort((a, b) => a.gap - b.gap)[0]?.one;
    if (!near) return;
    if (near.kind < 0) {
      this.sulk = 1.6;
      this.win(-PRICE, near, 'Baudrive !');
      this.play('pet', 0.55, 0.9);
      near.speed *= 3.5;
      return;
    }
    if (near.kind === GOLDEN) {
      this.win(PRICE, near, 'Doré !');
      this.effects.burst(GOLD, near, 22, 150);
      this.play('evolve', 1.8, 0.45);
      this.balloons.splice(this.balloons.indexOf(near), 1);
      return;
    }
    this.chain = { count: 0, at: { x: near.x, y: near.y } };
    if (near.kind === RAINBOW) {
      this.effects.say('Arc-en-ciel !', '#ffc4df', 20, near);
      for (const one of this.balloons) if (one.kind >= 0 && distance(one, near) < RAINBOW_REACH) one.fuse = 0.01 + (distance(one, near) / RAINBOW_REACH) * 0.4;
      return;
    }
    // La même couleur, de proche en proche.
    const lit = [near];
    near.fuse = 0.001;
    for (const one of lit) for (const other of this.balloons) if (other.kind === one.kind && other.fuse === null && distance(one, other) < CONTACT) lit.push(Object.assign(other, { fuse: one.fuse! + FUSE }));
  }

  strike(): void {}

  private pop({ x, y, kind }: Balloon): void {
    const chain = this.chain!;
    chain.count++;
    chain.at = { x: (chain.at.x + x) / 2, y: (chain.at.y + y) / 2 };
    this.effects.burst(kind < COLORS.length ? COLORS[kind]! : GOLD, { x, y }, 9, 130);
    this.play('drop', 1.5 + chain.count * 0.12, 0.6);
  }

  /** 1, 3, 6, 10… : un gros bouquet vaut la peine d'attendre. */
  private settle(): void {
    const { count, at } = this.chain!;
    this.chain = null;
    const size = Math.min(count, 8);
    if (count > 0) this.win((size * (size + 1)) / 2, at, count > 3 ? `${count} d’un coup !` : '');
    if (count > 3) this.play('pickup', 1.4, 0.7);
  }

  // ── Dessin ─────────────────────────────────────────────────────────────────

  protected paint(): void {
    const { stage } = this;
    const { width, height } = stage;
    const ground = height - 34;
    stage.still('sky', (still) => {
      this.fairground(still, ground, ['#5fb2ee', '#74c0f2', '#8accf5', '#a3d9f7', '#bfe6f9', '#d9f1fa'], 'rgb(190 226 240 / 58%)');
    });
    this.landscape(ground);
    const side = Math.max(24, width * 0.12);
    this.watch(this.friend, width - side, height - 12, this.chain !== null && this.chain.count > 2);
    for (const one of this.balloons) {
      if (one.kind < 0) {
        const species = this.species('pokemon_0425');
        if (species) stage.creature({ species, variant: false, x: one.x, y: one.y + 34, scale: 2, time: this.time + one.phase });
        continue;
      }
      const tilt = Math.sin(this.time * 1.8 + one.phase) * 0.1 + this.wind * 0.004;
      this.prop('balloon', one.x, one.y + 36, { cell: one.kind, angle: tilt, pivot: 0.6 });
      if (one.kind >= GOLDEN) this.glitter({ x: one.x - 14, y: one.y - 16, width: 28, height: 32 }, Math.round(one.phase * 9));
    }
    this.creature(this.host, side, height - 34 + Math.sin(this.time * 1.6) * 5, { state: this.sulk > 0 ? 'sleep' : 'idle' });
  }

  /** Nuages qui passent, et la pelouse par-dessus. */
  private landscape(ground: number): void {
    const { stage, time } = this;
    const { width, height } = stage;
    for (const [i, y] of [58, 104, 150].entries()) {
      if (y > ground - 60) continue;
      const x = ((time * (5 + i * 3) + i * 170) % (width + 120)) - 60;
      this.prop('cloud', x, y + 20, { alpha: 0.9 });
    }
    stage.carpet('ground', [{ x: 0, y: ground, width, height: height - ground }]);
    stage.fringe(ground + 1);
  }
}
