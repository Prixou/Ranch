import { chance, clamp, lerp, randomBetween } from '../../core/math';
import type { Point } from '../../core/types';
import { GRIT } from '../alps';
import { HOP_TIME, REST, WallClimb, type Hold, type Pebble } from '../climb';
import { READY_TIME, tierOf, type MinigameSetup, type Player } from '../minigame';
import { FACING } from '../stage';
import { drawVerdict, farewellOf, rivalOf, verdict } from './duel';

/** Ce que change chaque palier : le temps qu'il passe sur chaque prise, ses faux pas, et le temps qu'il souffle sur une corniche. */
const TIERS = [
  { wait: 0.45, slips: 0.05, breath: 1.7 },
  { wait: 0.28, slips: 0.035, breath: 1.1 },
  { wait: 0.21, slips: 0.02, breath: 0.7 },
] as const;
/** Trop loin devant, il prend le temps de regarder en bas ; trop loin derrière, il se dépêche. */
const LEAD = 9;
/** Il grimpe un peu à droite des prises : on voit toujours les deux. */
const BESIDE = 11;

/** La même paroi pour deux : le premier au sommet gagne, et celui du dessus fait rouler des pierres. */
export class SummitDuel extends WallClimb {
  private readonly rival: Player;
  private readonly level: (typeof TIERS)[number];
  private readonly goat: { hold: Hold; from: Point; age: number; time: number; wait: number; dazed: number; kick: number };

  constructor(setup: MinigameSetup) {
    super(setup);
    this.rival = rivalOf(setup);
    this.level = TIERS[tierOf(setup.difficulty)];
    const [hold] = this.rows[0]!;
    this.goat = { hold: hold!, from: this.placeOf(hold!), age: 9, time: HOP_TIME, wait: READY_TIME + 0.4, dazed: 0, kick: 0 };
  }

  protected override get limit(): number {
    return Infinity;
  }

  private get hasLost(): boolean {
    return !this.isUp && this.goat.hold.row >= this.tier.rows;
  }

  override get hint(): string {
    if (this.endedAt !== null) return '';
    if (this.dazed > 0) return this.message;
    if (this.highest < 4) return 'Touchez la prise suivante : le premier au sommet gagne !';
    const ahead = this.goat.hold.row - this.hold.row;
    if (this.tier.rocks > 0 && ahead > 3) return 'Il est au-dessus : gare aux pierres !';
    return ahead > 0 ? 'Une baie donne un coup de fouet : deux prises d’un bond' : 'Vous menez ! Regardez plus haut pour éviter les culs-de-sac';
  }

  override get score(): string {
    return `Vous ${this.hold.row} m\n${this.rival.species.name} ${this.goat.hold.row} m`;
  }

  override get award(): 'gold' | null {
    return this.isUp ? 'gold' : null;
  }

  protected override get farewell(): string {
    return '';
  }

  // ── Déroulé ────────────────────────────────────────────────────────────────

  override update(dt: number): void {
    super.update(dt);
    this.climb(dt);
  }

  private climb(dt: number): void {
    const { goat, level, tier } = this;
    goat.age += dt;
    goat.kick = Math.max(0, goat.kick - dt);
    goat.dazed = Math.max(0, goat.dazed - dt);
    if (this.endedAt !== null || goat.age < goat.time || goat.dazed > 0) return;
    goat.wait -= dt;
    if (goat.wait > 0) return;
    const { row } = goat.hold;
    const lead = row - this.hold.row;
    if (row > 6 && row % REST > 2 && chance(level.slips * (lead > 3 ? 1.5 : 1))) return this.knock(2, 0.8);
    this.leapTo(this.above(goat.hold));
    const { hold } = goat;
    const isRest = hold.row % REST === 0;
    goat.wait = level.wait * randomBetween(0.75, 1.25) * (lead < -LEAD ? 0.72 : 1) + (isRest ? level.breath * (lead > LEAD ? 2 : lead < -4 ? 0.3 : 1) : 0);
    if (hold.kind === 'mushroom') goat.wait = 0.05;
    if (hold.row >= tier.rows && !this.isUp) this.end();
  }

  /** Prise suivante de sa route ; un champignon le lance trois rangées plus haut. */
  private above({ row, kind, column }: Hold): Hold {
    const { rows } = this;
    const { rows: top } = this.tier;
    if (kind === 'mushroom') return rows[Math.min(top, row + 3)]!.find(({ isSafe }) => isSafe)!;
    const next = rows[Math.min(top, row + 1)]!;
    return next.find(({ isSafe, isBroken }) => isSafe && !isBroken) ?? next.find((hold) => !hold.isBroken && Math.abs(hold.column - column) <= 1) ?? rows[Math.min(top, row + 2)]!.find(({ isSafe }) => isSafe)!;
  }

  private leapTo(hold: Hold, time = this.goat.hold.kind === 'mushroom' ? 0.42 : HOP_TIME): void {
    const { goat } = this;
    Object.assign(goat, { from: this.placeOf(goat.hold), hold, age: 0, time });
  }

  /** Il dévisse, et se rattrape un peu plus bas. */
  private knock(rows: number, time: number): void {
    const { goat } = this;
    const at = this.goatAt;
    this.effects.burst(GRIT, { x: this.setup.stage.width / 2 + at.x, y: this.screenY(at.y) - 10 }, 10, 100);
    const safe = this.rows[Math.max(0, goat.hold.row - rows)]!.find(({ isSafe }) => isSafe)!;
    this.leapTo(safe, 0.45);
    goat.dazed = time;
    goat.wait = 0.25;
  }

  /** Une baie sur un détour : deux prises d'un bond. */
  protected override land(): void {
    const hadBerry = this.hold.hasBerry;
    if (hadBerry) this.queued = null;
    super.land();
    if (!hadBerry || this.endedAt !== null || this.dazed > 0) return;
    this.berries = 0;
    const target = this.rows[Math.min(this.tier.rows, this.hold.row + 2)]!.find(({ isSafe }) => isSafe)!;
    this.setup.play('fanfare', 1.9, 0.35);
    this.hop(target, 0.3);
  }

  /** Au-dessus de nous, c'est lui qui fait rouler la pierre ; sinon, elle vient du sommet, et peut le toucher aussi. */
  protected override loosen(): Pebble | null {
    const { goat } = this;
    const isAbove = goat.hold.row > this.hold.row + 2;
    if (!isAbove) return chance(0.55) ? { ...super.loosen()!, column: chance(0.5) ? goat.hold.column : this.hold.column } : null;
    if (goat.dazed > 0) return null;
    goat.kick = 1;
    const near = Math.abs(goat.hold.column - this.hold.column) <= 1 && chance(0.65);
    return { column: near ? this.hold.column : goat.hold.column, age: -1.05, isSpent: false, from: Math.max(-30, this.screenY(this.placeOf(goat.hold).y) - 6) };
  }

  protected override throwPebbles(dt: number): void {
    const before = this.pebbles.map((pebble) => this.pebbleY(pebble));
    const known = [...this.pebbles];
    super.throwPebbles(dt);
    const { goat } = this;
    if (goat.dazed > 0) return;
    const at = this.goatAt;
    const y = this.screenY(at.y) - 12;
    known.forEach((pebble, i) => {
      if (pebble.isSpent || pebble.from !== undefined || pebble.age < 0 || before[i]! > y || this.pebbleY(pebble) < y || Math.abs(this.columnX(pebble.column) - at.x) > this.span * 0.45) return;
      pebble.isSpent = true;
      this.knock(2, 0.9);
    });
  }

  protected override finish(): void {
    const { isUp, tier: { rows } } = this;
    const time = Math.round(this.endedAt! - READY_TIME);
    const gap = Math.max(1, rows - (isUp ? this.goat.hold.row : this.hold.row));
    this.outcome = verdict(this.setup, isUp, isUp ? `le sommet en ${time} secondes, ${gap} m devant lui.` : `il vous a devancé de ${gap} m.`);
  }

  // ── Dessin ─────────────────────────────────────────────────────────────────

  private get goatAt(): Point & { z: number } {
    const { hold, from, age, time } = this.goat;
    const to = this.placeOf(hold);
    const p = clamp(age / time, 0, 1);
    return { x: lerp(from.x, to.x, p) + BESIDE, y: lerp(from.y, to.y, p) - 3, z: Math.sin(p * Math.PI) * (time > 0.4 ? 20 : 7) };
  }

  protected override drawClimber(): void {
    const { goat, hasLost, rival } = this;
    const kick = goat.kick > 0.6 ? Math.abs(Math.sin((goat.kick - 0.6) * 12)) * 5 : 0;
    const at = this.goatAt;
    this.drawFigure({ player: rival, ...at, z: at.z + kick, isHopping: goat.age < goat.time || kick > 0, isDazed: goat.dazed > 0, isParty: hasLost, isStanding: goat.hold.kind === 'ledge' });
    super.drawClimber();
  }

  override draw(): void {
    super.draw();
    const { stage } = this.setup;
    if (this.endedAt === null) return this.drawRivalAway();
    drawVerdict(stage, farewellOf(this.setup, this.isUp), this.isUp, this.time - this.endedAt, stage.height * 0.32);
  }

  /** Hors de l'écran ou dans la brume, une pancarte dit de combien il est devant ou derrière. */
  private drawRivalAway(): void {
    const { stage } = this.setup;
    const { species, record: { variant } } = this.rival;
    const at = this.goatAt;
    const y = this.screenY(at.y);
    const isAbove = y < (this.tier.fog ? stage.height * 0.7 - 130 : 44);
    if (!isAbove && y < stage.height + 26) return;
    const x = clamp(stage.width / 2 + at.x, 44, stage.width - 66);
    const top = isAbove ? 60 : stage.height - 46;
    const gap = Math.abs(this.goat.hold.row - this.hold.row);
    // Une planchette sculptée, avec sa flèche.
    for (const [color, grow, down] of [['rgb(29 20 51 / 27%)', 1, 3], ['#3a1f28', 1, 0], ['#8a4f2a', 0, 0]] as const) stage.fill(color, { x: x - 32 - grow, y: top - grow + down, width: 64 + grow * 2, height: 34 + grow * 2 });
    stage.fill('#c98a48', { x: x - 32, y: top, width: 64, height: 3 });
    stage.fill('#6a3a22', { x: x - 32, y: top + 31, width: 64, height: 3 });
    stage.fill('#a5673a', { x: x - 30, y: top + 14, width: 60, height: 1 });
    stage.creature({ species, variant, x: x - 14, y: top + 30, state: 'walk', facing: FACING.down, time: this.time });
    stage.text(`${isAbove ? '+' : '−'}${gap}`, x + 15, top + 18, { size: 17, color: isAbove ? '#ffd0c4' : '#c9f5b8' });
    for (let k = 0; k < 6; k++) stage.fill('#3a1f28', { x: x - 6 + k, y: isAbove ? top - 3 - k : top + 36 + k, width: 12 - k * 2, height: 1 });
  }

  /** Sur le mât, une petite balle verte à cornes : c'est lui. */
  protected override drawGauge(): void {
    super.drawGauge();
    const { stage } = this.setup;
    const { x, top, tall } = this.mast;
    const y = Math.round(top + tall * (1 - this.goat.hold.row / this.tier.rows));
    for (const side of [-1, 1]) stage.fill('#2b1c3c', { x: x - 9 + side * 4 - 1, y: y - 8, width: 3, height: 5 });
    for (const [color, r] of [['#2b1c3c', 5], ['#4d9a5b', 4]] as const) for (let row = -r; row <= r; row++) {
      const half = Math.round(Math.sqrt(r * r - row * row));
      stage.fill(color !== '#2b1c3c' && row < -1 ? '#8fd38c' : color, { x: x - 9 - half, y: y + row, width: half * 2 + 1, height: 1 });
    }
    stage.fill('#fffdf5', { x: x - 11, y: y - 1, width: 1, height: 2 });
    stage.fill('#fffdf5', { x: x - 7, y: y - 1, width: 1, height: 2 });
  }
}
