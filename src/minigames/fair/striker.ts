import { clamp, lerp, TAU } from '../../core/math';
import { plural } from '../../core/text';
import type { MinigameSetup } from '../minigame';
import { FACING } from '../stage';
import { GOLD, Stand, TOP } from './stand';

const BLOWS = 8;
const SWING = 0.16;
const REST = 0.7;
/** Hauteur à partir de laquelle la cloche sonne. */
const RING = 0.97;
const BELL_BONUS = 5;
/** Le premier coup attend que l'on ait compris la jauge. */
const COACHED = 2;

/** Monte en `rise` secondes, puis redescend vite, en `fall` secondes. */
const sawtooth = (rise: number, fall: number) => (time: number): number => {
  const t = time % (rise + fall);
  return t < rise ? (t / rise) ** 1.4 : 1 - (t - rise) / fall;
};

/** Façons dont la jauge monte, des plus sages aux plus vives : elle respire, s'emballe, retombe vite, ou fait de fausses pointes. Chaque partie en tire deux de chaque rang. */
const GAUGES: readonly ((time: number) => number)[] = [
  (t) => (1 - Math.cos((t / 1.7) * TAU)) / 2,
  (t) => (1 - Math.cos((t / 1.25) * TAU)) / 2,
  sawtooth(1.5, 0.6),
  // Elle hésite à mi-hauteur, puis file.
  (t) => { const p = (t % 2) / 2; return p < 0.55 ? 0.5 - Math.cos((p / 0.55) * Math.PI) * 0.1 - 0.4 * (1 - p / 0.55) ** 2 : (0.6 + 0.4 * Math.sin(((p - 0.55) / 0.45) * Math.PI)) * (1 - Math.max(0, (p - 0.9) / 0.1)); },
  sawtooth(1.2, 0.5),
  (t) => (1 - Math.cos((t / 1.1) * TAU)) / 2 * (Math.floor(t / 1.1) % 2 ? 1 : 0.6),
  (t) => (1 - Math.cos((t / 0.95) * TAU)) / 2,
  (t) => ((1 - Math.cos((t / 0.8) * TAU)) / 2) * (Math.floor(t / 0.8) % 3 === 2 ? 1 : 0.68),
  sawtooth(0.9, 0.4),
  (t) => (1 - Math.cos((t + Math.sin(t * 2.1) * 0.22) * 6.6)) / 2,
  (t) => ((1 - Math.cos((t / 0.75) * TAU)) / 2) * (Math.floor(t / 0.75) % 2 ? 1 : 0.74),
];

const shuffled = <T>(list: readonly T[]): T[] => list.map((one) => [Math.random(), one] as const).sort(([a], [b]) => a - b).map(([, one]) => one);

/** La tour de Machopeur : un gros marteau, une jauge, une cloche tout en haut. */
export class HighStriker extends Stand {
  private blow = 0;
  /** Les jauges de cette partie : jamais la même suite. */
  private readonly gauges = [0, 1, 2, 3].flatMap((rank) => shuffled(GAUGES.slice(Math.round((rank * GAUGES.length) / 4), Math.round(((rank + 1) * GAUGES.length) / 4))).slice(0, 2));
  private phase: 'gauge' | 'swing' | 'rise' | 'rest' = 'gauge';
  private age = 0;
  private strength = 0;
  /** Hauteur atteinte par le curseur, de 0 à 1. */
  private reach = 0;
  private rung = 0;
  private bells = 0;
  private strong = 0;

  constructor(setup: MinigameSetup) {
    super(setup, 'striker');
  }

  protected get advice(): string {
    if (this.phase !== 'gauge') return this.reach >= RING ? 'La cloche !' : 'Allez, allez, plus haut !';
    return 'Touchez quand la jauge est tout en haut !';
  }

  override get score(): string {
    return `${plural(this.points, 'point')}\nCoup ${Math.min(BLOWS, this.blow + 1)} sur ${BLOWS}`;
  }

  protected override get summary(): string {
    return this.bells > 0 ? `${this.friend.record.nickname} a fait sonner la cloche ${this.bells} fois sur ${BLOWS} !` : super.summary;
  }

  private get gauge(): number {
    return this.phase === 'gauge' ? this.gauges[this.blow]!(this.age) : this.strength;
  }

  press(): void {
    if (!this.isOn || this.phase !== 'gauge') return;
    this.strength = this.gauge;
    const { power } = this.friend.record.qualities;
    this.reach = clamp(this.strength ** 1.5 * (0.95 + power * 0.03), 0.06, 1);
    this.enter('swing');
    this.play('pet', 0.8, 0.5);
  }

  strike(): void {
    this.press();
  }

  private enter(phase: HighStriker['phase']): void {
    this.phase = phase;
    this.age = 0;
  }

  protected tick(dt: number, isOn: boolean): void {
    this.rung = Math.max(0, this.rung - dt);
    if (!isOn) return;
    this.age += dt;
    if (this.phase === 'swing' && this.age > SWING) {
      this.effects.burst(GOLD, { x: this.pad, y: this.floor - 14 }, 8 + this.strength * 14, 130);
      this.play('drop', 0.6 + this.strength * 0.4, 1);
      this.enter('rise');
    } else if (this.phase === 'rise' && this.age > this.climb) {
      this.count();
      this.enter('rest');
    } else if (this.phase === 'rest' && this.age > REST) {
      this.blow++;
      if (this.blow === BLOWS) return this.end();
      this.enter('gauge');
    }
  }

  /** Durée de la montée. */
  private get climb(): number {
    return 0.25 + this.reach * 0.45;
  }

  private count(): void {
    const at = { x: this.tower, y: this.markAt(this.reach) };
    const isRung = this.reach >= RING;
    if (isRung) {
      this.bells++;
      this.rung = 1.2;
      this.effects.burst([...GOLD, '#ffc4df', '#b8dcf8'], at, 46, 210);
      this.play('bell', 1, 1);
    } else this.play('pet', 0.8 + this.reach * 0.7, 0.6);
    if (this.reach > 0.5) this.strong++;
    if (this.bells >= 1) this.achieve('bell');
    if (this.bells >= 2) this.achieve('twice');
    if (this.strong >= 3) this.achieve('steady');
    if (this.bells === BLOWS) this.achieve('master');
    this.win(Math.round(this.reach * 10) + (isRung ? BELL_BONUS : 0), { x: at.x - 40, y: at.y + 26 }, isRung ? 'DING !' : this.reach > 0.85 ? 'Presque !' : '');
  }

  // ── Dessin ─────────────────────────────────────────────────────────────────

  private get floor(): number {
    return this.stage.height - 34;
  }

  private get tower(): number {
    return Math.round(this.stage.width / 2 + 34);
  }

  /** Là où tombe le marteau. */
  private get pad(): number {
    return this.tower - 38;
  }

  private get top(): number {
    return Math.max(TOP + 48, this.floor - 330);
  }

  private markAt(height: number): number {
    return lerp(this.floor - 26, this.top + 4, height);
  }

  /** Hauteur du curseur en ce moment : il monte, puis redescend doucement. */
  private get mark(): number {
    if (this.phase === 'rise') return this.reach * (1 - (1 - clamp(this.age / this.climb, 0, 1)) ** 2);
    if (this.phase === 'rest') return this.reach * (1 - clamp(this.age / (REST - 0.1), 0, 1) ** 2);
    return 0;
  }

  protected paint(): void {
    const { stage, floor, tower, top, phase, age } = this;
    const { width, height } = stage;
    stage.still('dusk', (still) => {
      const edge = Math.min(floor - 62, 236);
      this.meadow(still, edge, [this.decor('hay_bale', 34, edge + 40), this.decor('planter', width - 30, edge + 34), this.decor('decor_flower', width * 0.24, floor - 16, 1), this.decor('decor_flower', width * 0.9, floor - 22, 3), ...(width > 380 ? [this.decor('lantern', 60, floor + 6), this.decor('stone', width - 70, floor - 4), this.decor('bush', 24, floor + 18)] : [])]);
      still.shadow(tower + 14, floor + 10, 52);
      this.prop('pad', tower - 22, floor + 14, {}, still);
      const rows = Math.ceil((floor - 12 - top) / 32);
      for (let i = 0; i < rows; i++) this.prop('tower', tower, floor - 12 - i * 32, { cell: Math.min(5, Math.floor((i / rows) * 6)), crop: Math.max(0, 32 - (floor - 12 - top - i * 32)) }, still);
      this.prop('belfry', tower, top + 8, {}, still);
    });
    for (const [i, x] of [tower - 32, tower + 32].entries()) this.bulbs(Array.from({ length: Math.floor((floor - top - 20) / 24) }, (_, n) => ({ x, y: top + 10 + n * 24 + i * 0 })));
    this.prop('target', this.pad, floor + 1, { squash: phase === 'rise' && age < 0.12 ? 0.3 : 0 });
    this.prop('puck', tower, this.markAt(this.mark) + 8);
    this.prop('bell', tower, top + 4, { angle: this.rung > 0 ? Math.sin(this.rung * 26) * this.rung * 0.28 : 0, pivot: 1 });
    this.drawFriend();
    this.drawGauge();
    const side = tower + 62 < width - 14 ? Math.min(width - 24, tower + 78) : width - 20;
    this.watch(this.host, side, height - 14, this.rung > 0, { facing: 7 });
  }

  private drawFriend(): void {
    const { phase, age, floor } = this;
    const { width } = this.stage.sizeOf(this.friend.species, this.friend.record.variant);
    const x = this.pad - 44 - width / 2;
    const isGlad = this.rung > 0 || (phase === 'rest' && this.reach > 0.85);
    this.watch(this.friend, x, floor + 14, isGlad, { facing: FACING.right });
    // Il arme le marteau quand la jauge monte, puis l'abat.
    const ready = -0.55 - this.gauge * 0.5;
    const swing = phase === 'swing' ? lerp(ready, 1.25, (age / SWING) ** 2) : phase === 'rise' ? 1.25 : phase === 'rest' ? lerp(1.25, -0.55, clamp(age / REST, 0, 1)) : ready;
    this.prop('hammer', x + width * 0.7, floor + 2, { angle: swing });
  }

  /** La jauge, à gauche : tout en haut, c'est de l'or. */
  private drawGauge(): void {
    const { stage, gauge, floor } = this;
    const size = clamp(floor - TOP - 90, 80, 170);
    const x = clamp(this.pad - 130, 12, 400);
    const y = Math.round(TOP + 22 + Math.max(0, (floor - TOP - size) * 0.3));
    // Un cadre de bois planté dans l'herbe.
    stage.fill('#3a1f28', { x: x - 6, y: y - 6, width: 30, height: size + 12 });
    stage.fill('#d39a4d', { x: x - 5, y: y - 5, width: 28, height: size + 10 });
    stage.fill('#fbe2a2', { x: x - 5, y: y - 5, width: 28, height: 1 });
    stage.fill('#8d522d', { x: x + 21, y: y - 4, width: 2, height: size + 9 });
    stage.fill('#3a1f28', { x: x - 1, y: y - 1, width: 20, height: size + 2 });
    stage.fill('#63352a', { x, y, width: 18, height: size });
    const level = Math.round(size * gauge);
    const colors = ['#5cba62', '#a5d94f', '#f7c943', '#f98d3c', '#ec5a4e'];
    colors.forEach((color, i) => {
      const [from, to] = [(size * i) / 5, (size * (i + 1)) / 5];
      if (level > from) stage.fill(color, { x, y: y + size - Math.min(level, to), width: 18, height: Math.min(level, to) - from });
    });
    stage.fill('rgb(255 255 255 / 30%)', { x: x + 2, y: y + size - level, width: 4, height: level });
    stage.fill('rgb(42 21 32 / 26%)', { x: x + 13, y: y + size - level, width: 5, height: level });
    for (let i = 1; i < 5; i++) stage.fill('rgb(42 21 32 / 45%)', { x, y: Math.round(y + (size * i) / 5), width: 18, height: 1 });
    const isTop = gauge > 0.93;
    stage.fill(isTop ? '#fffdf5' : '#ffe873', { x: x - 5, y: y + size * 0.05, width: 28, height: 2 });
    stage.text('★', x + 9, y - 13, { size: isTop ? 24 : 18, color: '#ffe873' });
    if (this.phase === 'gauge' && isTop && this.blow < COACHED) stage.text('Maintenant !', x + 68, y + 6, { size: 20, color: '#ffe873' });
  }
}
