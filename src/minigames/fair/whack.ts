import { clamp, pick, randomBetween } from '../../core/math';
import type { Point } from '../../core/types';
import type { MinigameSetup } from '../minigame';
import { GOLD, Stand, TOP } from './stand';

const PLAY_TIME = 45;
/** Dernières secondes : ils sortent de partout. */
const RUSH = 8;
const RISE = 0.14;
const DUCK = 0.16;
/** Combien de temps ils restent dehors, au début puis à la fin. */
const STAY = [1.15, 0.6] as const;
/** Temps entre deux sorties, au début puis à la fin. */
const PAUSE = [0.72, 0.34] as const;
const COMBOS = [[12, 3], [5, 2]] as const;
const SWING = 0.16;
const EARTH = ['#a0663f', '#d8a56b', '#5a3524'];

const KINDS = {
  plain: { species: 'pokemon_0050', hits: 1, points: 1, stay: 1 },
  gold: { species: 'pokemon_0050', hits: 1, points: 3, stay: 0.72 },
  trio: { species: 'pokemon_0051', hits: 3, points: 5, stay: 1.9 },
  friend: { species: 'pokemon_0133', hits: 1, points: -3, stay: 1.15 },
} as const;

interface Mole {
  kind: keyof typeof KINDS;
  hole: number;
  age: number;
  stay: number;
  hits: number;
  /** Moment où il a commencé à rentrer. */
  leftAt: number | null;
  dizzy: number;
}

/** La pelouse de Forgerette : neuf trous, un maillet en mousse. */
export class WhackMole extends Stand {
  private moles: Mole[] = [];
  private wait = 0.3;
  private combo = 0;
  private blow: { at: Point; age: number; isHit: boolean } | null = null;

  constructor(setup: MinigameSetup) {
    super(setup, 'whack', PLAY_TIME);
  }

  private get bonus(): number {
    return COMBOS.find(([needed]) => this.combo >= needed)?.[1] ?? 1;
  }

  protected get advice(): string {
    if (this.left < RUSH && this.isOn) return 'Ils sortent de partout !';
    return this.bonus > 1 ? `${this.combo} coups de suite : points ×${this.bonus} !` : 'Tapez les Taupiqueur, mais pas Évoli !';
  }

  // ── Terrain ────────────────────────────────────────────────────────────────

  private holeAt(hole: number): Point {
    const { width, height } = this.stage;
    const column = clamp(width / 3.2, 68, 104);
    const room = height - this.lawn;
    const row = clamp((room - 74) / 2, 32, 104);
    const top = this.lawn + 46 + Math.max(0, (room - 74 - row * 2) / 2);
    return { x: Math.round(width / 2 + ((hole % 3) - 1) * column), y: Math.round(top + Math.floor(hole / 3) * row) };
  }

  /** Haut de la pelouse. */
  private get lawn(): number {
    const { height } = this.stage;
    return Math.round(TOP + clamp((height - 230) * 0.4, 14, 100));
  }

  private out({ age, leftAt }: Mole): number {
    return leftAt === null ? Math.min(1, age / RISE) : Math.max(0, 1 - (age - leftAt) / DUCK);
  }

  protected tick(dt: number, isOn: boolean): void {
    if (this.blow && (this.blow.age += dt) > SWING + 0.22) this.blow = null;
    for (const mole of this.moles) {
      mole.age += dt;
      mole.dizzy = Math.max(0, mole.dizzy - dt);
      if (mole.leftAt === null && (mole.age > mole.stay || !isOn)) mole.leftAt = mole.age;
    }
    this.moles = this.moles.filter((mole) => this.out(mole) > 0 || mole.leftAt === null);
    if (!isOn || (this.wait -= dt) > 0) return;
    const progress = 1 - this.left / PLAY_TIME;
    const isRush = this.left < RUSH;
    this.wait = isRush ? 0.24 : (PAUSE[0] + (PAUSE[1] - PAUSE[0]) * progress) * randomBetween(0.8, 1.25);
    const free = Array.from({ length: 9 }, (_, i) => i).filter((hole) => !this.moles.some((mole) => mole.hole === hole));
    const hole = pick(free);
    if (hole === undefined) return;
    const luck = Math.random();
    const has = (kind: Mole['kind']): boolean => this.moles.some((mole) => mole.kind === kind);
    const kind = luck < 0.1 ? 'gold' : luck < 0.2 && progress > 0.12 && !has('trio') ? 'trio' : luck < 0.38 && progress > 0.06 && !has('friend') ? 'friend' : 'plain';
    this.moles.push({ kind, hole, age: 0, stay: (STAY[0] + (STAY[1] - STAY[0]) * progress) * KINDS[kind].stay, hits: KINDS[kind].hits, leftAt: null, dizzy: 0 });
  }

  // ── Coups ──────────────────────────────────────────────────────────────────

  press(point: Point): void {
    if (!this.isOn) return;
    const mole = [...this.moles].filter((one) => one.leftAt === null || one.age - one.leftAt < 0.07).sort((a, b) => b.hole - a.hole).find((one) => {
      const { x, y } = this.holeAt(one.hole);
      return Math.abs(point.x - x) < 32 && point.y < y + 14 && point.y > y - 52;
    });
    this.blow = { at: mole ? { x: this.holeAt(mole.hole).x, y: this.holeAt(mole.hole).y - 26 } : point, age: 0, isHit: mole !== undefined };
    if (!mole) {
      this.combo = 0;
      this.play('drop', 1.3, 0.35);
      this.effects.burst(EARTH, point, 5, 60);
      return;
    }
    const { points } = KINDS[mole.kind];
    const at = { x: this.blow.at.x, y: this.blow.at.y - 4 };
    if (mole.kind === 'friend') {
      this.combo = 0;
      this.win(points, at, 'Oh non !');
      this.play('pet', 0.6, 0.9);
      mole.leftAt = mole.age;
      return;
    }
    this.combo++;
    this.play('drop', 1.5 + Math.min(12, this.combo) * 0.06, 0.8);
    this.effects.burst(mole.kind === 'gold' ? GOLD : EARTH, at, mole.kind === 'gold' ? 16 : 8, 100);
    if (--mole.hits > 0) {
      mole.dizzy = 0.25;
      mole.stay += 0.25;
      return;
    }
    mole.leftAt = mole.age;
    this.win(points * this.bonus, at, mole.kind === 'trio' ? 'Costaud !' : '');
    if (COMBOS.some(([needed]) => needed === this.combo)) {
      this.effects.say(`Points ×${this.bonus} !`, '#c4f0b0', 24, { x: this.stage.width / 2, y: this.lawn });
      this.play('evolve', 1.5, 0.5);
    }
  }

  strike(): void {}

  // ── Dessin ─────────────────────────────────────────────────────────────────

  protected paint(): void {
    const { stage, lawn } = this;
    const { width, height } = stage;
    stage.still('lawn', (still) => {
      still.ground();
      // Le décor repasse devant l'herbe, au-dessus de la pelouse.
      this.cloth(still, 'drape', 'navy', { x: 0, y: 0, width, height: lawn });
      this.cloth(still, 'awning', 'green', { x: (width % 40) / 2 - 40, y: Math.min(TOP - 10, lawn - 34), width: width + 80, height: 40 });
      still.fill('#2c7c49', { x: 0, y: 0, width, height: Math.min(TOP - 10, lawn - 34) });
      still.fringe(lawn + 1);
      for (let hole = 0; hole < 9; hole++) {
        const { x, y } = this.holeAt(hole);
        this.prop('burrow', x, y + 12, {}, still);
      }
    });
    // De part et d'autre des trous s'il y a la place, sinon derrière eux.
    const { x: edge, y: middle } = this.holeAt(3);
    const isWide = edge > 90;
    const [side, foot] = isWide ? [edge - 66, middle + 10] : [clamp(width / 2 - 96, 28, 150), lawn + 12];
    this.watch(this.host, side, foot, this.combo >= 5);
    this.watch(this.friend, width - side, foot, this.combo >= 5, { facing: 7 });
    for (let hole = 0; hole < 9; hole++) {
      const { x, y } = this.holeAt(hole);
      const mole = this.moles.find((one) => one.hole === hole);
      if (mole) this.rise(mole, x, y);
      this.prop('lip', x, y + 12);
    }
    if (height > 330) this.garland(8, width - 8, height - 7, 28);
    if (this.blow) this.hammer(this.blow);
  }

  private rise(mole: Mole, x: number, y: number): void {
    const { stage } = this;
    const species = this.species(KINDS[mole.kind].species);
    if (!species) return;
    const size = stage.sizeOf(species, false).height * 2;
    const out = this.out(mole);
    const shake = mole.dizzy > 0 ? Math.round(Math.sin(mole.age * 70) * 2) : 0;
    const pose = { species, variant: false, x: x + shake, y: y + 6 + (1 - out) * size, scale: 2, time: this.time, clip: { x: x - 40, y: y - 90, width: 80, height: 97 } };
    stage.creature(pose);
    if (mole.kind === 'gold') {
      stage.creature({ ...pose, tint: '#ffd94a', alpha: 0.55 });
      this.glitter({ x: x - 16, y: y - size * out, width: 32, height: size * out }, mole.hole);
    }
    if (mole.kind === 'trio' && mole.hits < 3) stage.text('✦'.repeat(3 - mole.hits), x, y - size - 4, { size: 12, color: '#ffe873' });
  }

  private hammer({ at, age, isHit }: NonNullable<WhackMole['blow']>): void {
    const t = Math.min(1, age / SWING);
    const angle = -1.5 + 1.1 * Math.min(1, t * 2.4);
    if (isHit && t > 0.3) this.prop('pow', at.x, at.y + 22, { scale: 1, alpha: Math.max(0, 1 - (age - 0.05) * 3) });
    this.prop('mallet', at.x + 34, at.y + 40, { angle, squash: t > 0.4 && t < 0.8 ? 0.08 : 0, alpha: age > SWING ? Math.max(0, 1 - (age - SWING) * 5) : 1 });
  }
}
