import { clamp, pick, randomBetween } from '../../core/math';
import type { Point } from '../../core/types';
import type { MinigameSetup } from '../minigame';
import type { Prop, Stage } from '../stage';
import { GOLD, Stand, TOP } from './stand';

const PLAY_TIME = 45;
/** Dernières secondes : ils sortent de partout. */
const RUSH = 8;
const RISE = 0.2;
const DUCK = 0.24;
/** Combien de temps ils restent dehors, au début puis à la fin. */
const STAY = [1.6, 1.15] as const;
/** Temps entre deux sorties, au début puis à la fin. */
const PAUSE = [0.85, 0.6] as const;
const RUSH_PAUSE = 0.46;
/** Jamais plus de monde dehors à la fois. */
const CROWD = 4;
/** On touche encore celui qui vient tout juste de rentrer la tête. */
const MERCY = 0.14;
const COMBOS = [[12, 3], [5, 2]] as const;
const SWING = 0.16;
const EARTH = ['#a0663f', '#d8a56b', '#5a3524'];

const KINDS = {
  plain: { species: 'pokemon_0050', hits: 1, points: 1, stay: 1 },
  gold: { species: 'pokemon_0050', hits: 1, points: 3, stay: 0.85 },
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

/** Les terrasses de Forgerette : neuf taupinières, un maillet de bois. */
export class WhackMole extends Stand {
  private moles: Mole[] = [];
  private wait = 0.3;
  private combo = 0;
  private blow: { at: Point; age: number; isHit: boolean } | null = null;
  /** Où se trouve la souris ; rien au doigt. */
  private pointer: Point | null = null;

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

  /** Haut du premier gradin. */
  private get back(): number {
    return Math.round(TOP + clamp((this.stage.height - 230) * 0.5, 14, 96));
  }

  /** D'un gradin au suivant, et la hauteur du talus qui les sépare. */
  private get step(): { row: number; wall: number } {
    const row = Math.round(clamp((this.stage.height - this.back) / 3.1, 56, 118));
    return { row, wall: row > 100 ? 42 : row > 68 ? 28 : 14 };
  }

  private holeAt(hole: number): Point {
    const { stage, back, step } = this;
    const column = clamp(stage.width / 3.2, 72, 104);
    return { x: Math.round(stage.width / 2 + ((hole % 3) - 1) * column), y: Math.round(back + Math.floor(hole / 3) * step.row + (step.row - step.wall) * 0.46) };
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
    this.wait = isRush ? RUSH_PAUSE : (PAUSE[0] + (PAUSE[1] - PAUSE[0]) * progress) * randomBetween(0.8, 1.25);
    const free = Array.from({ length: 9 }, (_, i) => i).filter((hole) => !this.moles.some((mole) => mole.hole === hole));
    const hole = pick(free);
    if (hole === undefined || this.moles.length >= CROWD) return;
    const luck = Math.random();
    const has = (kind: Mole['kind']): boolean => this.moles.some((mole) => mole.kind === kind);
    const kind = luck < 0.1 ? 'gold' : luck < 0.2 && progress > 0.12 && !has('trio') ? 'trio' : luck < 0.38 && progress > 0.06 && !has('friend') ? 'friend' : 'plain';
    this.moles.push({ kind, hole, age: 0, stay: (STAY[0] + (STAY[1] - STAY[0]) * progress) * KINDS[kind].stay, hits: KINDS[kind].hits, leftAt: null, dizzy: 0 });
  }

  // ── Coups ──────────────────────────────────────────────────────────────────

  press(point: Point): void {
    if (!this.isOn) return;
    const mole = [...this.moles].filter((one) => one.leftAt === null || one.age - one.leftAt < MERCY).sort((a, b) => b.hole - a.hole).find((one) => {
      const { x, y } = this.holeAt(one.hole);
      return Math.abs(point.x - x) < 34 && point.y < y + 18 && point.y > y - 54;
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
      this.effects.say(`Points ×${this.bonus} !`, '#c4f0b0', 24, { x: this.stage.width / 2, y: this.back });
      this.play('evolve', 1.5, 0.5);
    }
  }

  move(point: Point, isTouch = false): void {
    this.pointer = isTouch ? null : point;
  }

  strike(): void {}

  // ── Dessin ─────────────────────────────────────────────────────────────────

  protected paint(): void {
    const { stage, back } = this;
    const { width, height } = stage;
    stage.still('stands', (still) => this.setTiers(still));
    // De part et d'autre des trous s'il y a la place, sinon derrière eux.
    const { x: edge, y: middle } = this.holeAt(3);
    const isWide = edge > 90;
    const [side, foot] = isWide ? [edge - 68, middle + 12] : [clamp(width / 2 - 88, 28, 150), back + 3];
    if (!isWide) this.crowd(side, foot);
    for (let hole = 0; hole < 9; hole++) {
      if (isWide && hole === 3) this.crowd(side, foot);
      const { x, y } = this.holeAt(hole);
      const mole = this.moles.find((one) => one.hole === hole);
      if (!mole) continue;
      this.rise(mole, x, y);
      this.prop('lip', x, y + 21);
    }
    if (this.blow) this.hammer(this.blow);
    // La souris tient le maillet levé, prêt à frapper.
    else if (this.pointer && this.pointer.y < height) this.prop('mallet', this.pointer.x + 40, this.pointer.y + 34, { angle: 0.35, alpha: 0.95 });
  }

  private crowd(side: number, foot: number): void {
    this.watch(this.host, side, foot, this.combo >= 5);
    this.watch(this.friend, this.stage.width - side, foot, this.combo >= 5, { facing: 7 });
  }

  /** Une clairière en trois terrasses, retenues par des talus de pierre, à la lisière du bois. */
  private setTiers(still: Stage): void {
    const { back, step } = this;
    const { width, height } = still;
    const first = this.holeAt(0).x;
    still.ground();
    const woods = this.grove(back - 8);
    for (let x = (width % 32) / 2; x < width + 32; x += 32) woods.push(this.decor('fence', x, back + 2));
    still.dress(woods);
    if (back > 110) for (const shift of [-170, 170, 0]) still.item(this.decor('fair_garland', 0, 0).def, width / 2 + shift, back + 2);
    for (let tier = 1; tier < 3; tier++) {
      const foot = back + tier * step.row;
      const top = foot - step.wall;
      still.pave(this.def('bank'), { x: -tier * 60, y: top, width: width + tier * 60, height: step.wall }, 0);
      still.fill('#351f2c', { x: 0, y: foot - 1, width, height: 2 });
      // L'herbe déborde en haut du talus, qui fait de l'ombre à son pied.
      still.fill('#1d5038', { x: 0, y: top - 1, width, height: 2 });
      still.fill('rgb(29 20 51 / 27%)', { x: 0, y: foot + 1, width, height: 8 });
    }
    const props: Prop[] = [];
    for (let tier = 0; tier < 3; tier++) {
      const y = this.holeAt(tier * 3).y;
      for (const side of [-1, 1]) {
        const at = (gap: number): number => (side < 0 ? first - gap : width - first + gap);
        props.push(this.decor('decor_flower', at(tier === 1 ? 52 : 46), y + 20 - tier * 3, (tier * 2 + (side > 0 ? 1 : 0)) % 5));
        if (tier !== 1) props.push(this.decor(tier === 0 ? (side < 0 ? 'planter' : 'stone') : side < 0 ? 'hay_bale' : 'lantern', at(86), y + 14), this.decor('bush', at(124), y + 10));
      }
    }
    // Le bas de la clairière, quand l'écran est haut.
    const last = this.holeAt(6).y + 52;
    if (height > last + 20) props.push(this.decor('planter', 24, last + 22), this.decor('decor_flower', width * 0.36, last + 10, 1), this.decor('decor_flower', width * 0.62, last + 20, 3), this.decor('hay_bale', width - 30, last + 24));
    still.dress(props);
    for (let hole = 0; hole < 9; hole++) {
      const { x, y } = this.holeAt(hole);
      still.shadow(x + 5, y + 14, 36);
      this.prop('burrow', x, y + 21, {}, still);
    }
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
    this.prop('mallet', at.x + 38, at.y + 42, { angle, squash: t > 0.4 && t < 0.8 ? 0.08 : 0, alpha: age > SWING ? Math.max(0, 1 - (age - SWING) * 5) : 1 });
  }
}
