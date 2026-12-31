import { chance, clamp, distance, pick, randomBetween } from '../../core/math';
import { plural } from '../../core/text';
import type { Point } from '../../core/types';
import { tierOf, type MinigameSetup } from '../minigame';
import { CLUES, FOUND, MARGIN, nameOf, onRock, RUN, SLOT, TreasureHunt, type Buried, type Hole, type PlotKind, type Sniffer } from '../treasure';
import { CONFETTI, drawVerdict, farewellOf, PARTY, rivalOf, verdict } from './duel';

/** Le premier à trois trésors gagne ; il y a cinq parcelles, une seule manque à l'appel. */
const NEEDED = 3;
/** Ce que change chaque palier : combien de ses coups de pince sont donnés au hasard, combien de fanions il retient, et combien d'endroits il compare avant de creuser. */
const TIERS = [
  { careless: 0.5, recall: 1, compared: 1 },
  { careless: 0.26, recall: 2, compared: 2 },
  { careless: 0.16, recall: 9, compared: 4 },
] as const;
/** Temps qu'il prend pour réfléchir avant de courir creuser. */
const THINK = 0.75;
const CLAW_TIME = 0.42;
const HIS_CLUES = ['Froid…', 'Tiède', 'Il chauffe !', 'Il brûle !'] as const;

/** Chacun son tour, on creuse la même parcelle : les fanions servent aux deux, mais notre ami ne flaire que pour nous. */
export class BuriedDuel extends TreasureHunt {
  private readonly level: (typeof TIERS)[number];
  private readonly crab: Sniffer;
  private turn: 'mine' | 'his' = 'mine';
  /** Qui a creusé en premier dans cette parcelle : celui qui a perdu la précédente. */
  private readonly his: number[] = [];
  private readonly mine: number[] = [];
  /** Où il va creuser, et depuis quand il y pense. */
  private plan: { spot: Point; age: number; hit: number | null } | null = null;
  private isHisPrize = false;
  private endedAt: number | null = null;

  constructor(setup: MinigameSetup) {
    super({ ...setup, mate: null });
    this.level = TIERS[tierOf(setup.difficulty)];
    this.strokes = Infinity;
    const { width, height } = this.plot;
    this.crab = { player: rivalOf(setup), apart: 22, x: width + 70, y: height * 0.62, facing: 6, errands: [{ to: this.waitingAt(false), speed: RUN }], waited: 0, walked: 0, isMoving: false };
    const [friend] = this.sniffers;
    friend!.errands = [{ to: this.waitingAt(true), speed: RUN }];
    this.sniffers.push(this.crab);
  }

  protected override get route(): readonly PlotKind[] {
    return ['plain', 'rocks', chance(0.5) ? 'plain' : 'rocks', 'sweep', 'chest'];
  }

  /** Aux deux bouts de la parcelle, mais toujours à l'écran. */
  private waitingAt(isMine: boolean): Point {
    const { width, height } = this.plot;
    const out = Math.min(26, (this.setup.stage.width - width) / 2 - 14);
    return { x: isMine ? -out : width + out, y: height * (isMine ? 0.4 : 0.62) };
  }

  private get hasWon(): boolean {
    return this.mine.length >= NEEDED;
  }

  override get award(): null {
    return null;
  }

  override get score(): string {
    return `Vous ${this.mine.length} sur ${NEEDED}\n${this.crab.player.species.name} ${this.his.length} sur ${NEEDED}`;
  }

  override get hint(): string {
    if (this.endedAt !== null || this.phase !== 'digging') return this.phase === 'opening' ? super.hint : '';
    if (this.isSweepNear) return super.hint;
    const { name } = this.crab.player.species;
    return this.turn === 'his' ? `${name} réfléchit…` : this.plot.holes.length === 0 ? 'À vous : creusez où vous voulez' : `À vous ! ${this.hintText}`;
  }

  override press(point: Point, isTouch = false): void {
    if (this.endedAt !== null) return;
    if (this.turn === 'his' && this.phase === 'digging') return this.move(point, isTouch);
    super.press(point, isTouch);
  }

  // ── À tour de rôle ─────────────────────────────────────────────────────────

  protected override reveal(): void {
    const isHis = this.turn === 'his';
    const count = this.plot.holes.length;
    this.isHisPrize = isHis;
    super.reveal();
    if (this.phase !== 'digging') return;
    const hole = this.plot.holes[count];
    if (isHis && hole) {
      // Ses fanions disent la même chose, mais ce n'est pas nous qui chauffons.
      const last = this.pops.at(-1);
      if (last) last.text = HIS_CLUES[hole.clue]!;
      this.hintText = hole.clue >= 2 ? 'son fanion vous aide aussi' : 'cherchez ailleurs';
    }
    this.turn = isHis ? 'mine' : 'his';
    this.plan = null;
  }

  /** Notre ami ne flaire que nos trous. */
  protected override sniff(hole: Hole, target: Buried): void {
    if (this.turn === 'mine') this.track(this.sniffers[0]!, hole, hole, target);
  }

  protected override unearth(treasure: Buried): void {
    this.plot.strokes = 9;
    super.unearth(treasure);
    const [winner, other] = this.isHisPrize ? [this.crab, this.sniffers[0]!] : [this.sniffers[0]!, this.crab];
    const side = winner.x < treasure.x ? -1 : 1;
    winner.errands = [{ to: { x: treasure.x + side * 30, y: treasure.y + 6 }, speed: RUN }, { pause: 9, mood: 'happy', heading: Math.PI / 2 }];
    other.errands = [{ pause: 9, heading: Math.atan2(treasure.y - other.y, treasure.x - other.x) }];
    // Le coffre lui résiste moins : il a la pince qu'il faut.
    if (this.isHisPrize && this.phase === 'opening') this.pries = 3;
  }

  protected override pocket(): void {
    const { prize } = this;
    if (!prize) return;
    (this.isHisPrize ? this.his : this.mine).push(prize.find);
    this.turn = this.isHisPrize ? 'mine' : 'his';
    this.plan = null;
    if (Math.max(this.mine.length, this.his.length) >= NEEDED) {
      this.prize = null;
      this.enter('over');
      return this.close();
    }
    super.pocket();
    this.found.length = 0;
    this.hintText = 'cherchez ailleurs';
    this.sniffers.forEach((one, i) => (one.errands = [{ to: this.waitingAt(i === 0), speed: this.gap / 1.25 + 30 }]));
  }

  /** Le dernier coffre s'ouvre : c'est lui qui départage. */
  protected override pry(): void {
    super.pry();
    if (this.phase !== 'over') return;
    (this.isHisPrize ? this.his : this.mine).push(this.found.pop()!);
    this.close();
  }

  /** Ici, seul celui qui gagne fait la fête. */
  protected override get isFeast(): boolean {
    return false;
  }

  private close(): void {
    this.endedAt = this.time;
    const [friend] = this.sniffers;
    const winner = this.hasWon ? friend! : this.crab;
    for (const one of this.sniffers) one.errands = one === winner ? [{ pause: 99, mood: 'happy', heading: Math.PI / 2 }] : [{ pause: 99, heading: Math.PI / 2 }];
    this.setup.play(this.hasWon ? 'fanfare' : 'pet', 1, 0.6);
  }

  override update(dt: number): void {
    if (this.endedAt !== null) {
      if (this.hasWon && chance(dt * 14)) this.confetti();
      if (this.time - this.endedAt > PARTY) return this.finish();
      // Le bouquet de la fin se joue ici, à notre rythme.
      this.phaseTime = 0;
    }
    super.update(dt);
    if (this.endedAt !== null) return;
    if (this.phase === 'opening' && this.isHisPrize && this.phaseTime > 0.55) {
      this.pry();
      this.phaseTime = 0.35;
    }
    if (this.turn === 'his' && this.phase === 'digging' && this.flood === 0) this.runTurn(dt);
  }

  private confetti(): void {
    const { stage } = this.setup;
    const x = this.left + randomBetween(20, stage.width - 20);
    for (let i = 0; i < 6; i++) this.specks.push({ x, y: this.scene.horizon + randomBetween(0, 90), vx: randomBetween(-60, 60), vy: randomBetween(-120, -30), age: 0, life: randomBetween(0.6, 1.1), color: pick(CONFETTI)!, size: 3 });
  }

  /** Il réfléchit, court jusqu'à son idée, et donne un grand coup de pince. */
  private runTurn(dt: number): void {
    const { crab } = this;
    if (!this.plan) this.plan = { spot: this.think(), age: 0, hit: null };
    const { plan } = this;
    const before = plan.age;
    plan.age += dt;
    const side = crab.x < plan.spot.x ? -1 : 1;
    if (before < THINK && plan.age >= THINK) crab.errands = [{ to: { x: plan.spot.x + side * 17, y: plan.spot.y + 3 }, speed: RUN }, { pause: 99, heading: side < 0 ? 0 : Math.PI }];
    if (plan.age < THINK || crab.isMoving || crab.errands[0]?.to) return;
    plan.hit = (plan.hit ?? 0) + dt;
    if (plan.hit < CLAW_TIME) return;
    this.spot = { ...plan.spot };
    this.plot.strokes++;
    this.setup.play('drop', 0.7, 0.5);
    crab.errands = [{ pause: 0.7 }, { to: this.waitingAt(false), speed: RUN * 0.6 }, { pause: 0, heading: Math.PI }];
    this.reveal();
  }

  /** Là où les fanions qu'il a retenus lui disent de creuser. */
  private think(): Point {
    const { plot, level, tier: { nose } } = this;
    const { width, height, holes, rocks } = plot;
    const known = holes.slice(-level.recall);
    const free = Array.from({ length: 700 }, (): Point => ({ x: randomBetween(MARGIN, width - MARGIN), y: randomBetween(MARGIN, height - MARGIN) })).filter((spot) => rocks.every((rock) => !onRock(rock, spot)) && holes.every((hole) => Math.hypot(hole.x - spot.x, (hole.y - spot.y) * 1.5) > 15));
    const fits = free.filter((spot) => known.every((hole) => {
      const away = distance(hole, spot);
      return away >= FOUND && away < CLUES[hole.clue]!.within * nose && away >= (CLUES[hole.clue + 1]?.within ?? 0) * nose;
    }));
    const pool = fits.length > 0 && !chance(level.careless) ? fits : free;
    if (pool.length === 0) return { x: width / 2, y: height / 2 };
    // Le meilleur endroit est au milieu de tous les autres possibles.
    const reach = (spot: Point): number => pool.filter((other) => distance(other, spot) < FOUND + 14).length;
    const tried = Array.from({ length: level.compared }, () => pick(pool)!);
    const { x, y } = tried.reduce((best, spot) => (reach(spot) > reach(best) ? spot : best));
    return { x: clamp(x, 0, width), y: clamp(y, 0, height) };
  }

  protected override finish(): void {
    const { hasWon, mine, his } = this;
    const all = hasWon ? mine : his;
    this.outcome ??= verdict(this.setup, hasWon, `${plural(mine.length, 'trésor')} contre ${his.length}, dont ${nameOf(all.at(-1) ?? 0)}.`);
  }

  // ── Dessin ─────────────────────────────────────────────────────────────────

  protected override describe(kind: PlotKind): readonly [string, string] {
    const [title, subtitle] = super.describe(kind);
    const starter = this.turn === 'mine' ? 'Vous commencez' : `${this.crab.player.species.name} commence`;
    return [kind === 'plain' ? 'Un trésor pour deux' : title, kind === 'chest' ? 'Celui qui le trouve gagne le duel !' : kind === 'plain' ? starter : subtitle];
  }

  protected override get nextSlot(): Point {
    return this.isHisPrize ? this.slotAt(NEEDED * 2 - 1 - this.his.length) : this.slotAt(this.mine.length);
  }

  protected override slotAt(index: number): Point {
    const { width, height } = this.setup.stage;
    return { x: Math.round(width / 2 + (index - NEEDED + 0.5) * (SLOT + 3)), y: Math.round(height - 13) };
  }

  /** En bas : nos trois cases à gauche, les siennes à droite, et chacun à côté des siennes. */
  protected override drawTray(): void {
    const { stage, wild } = this.setup;
    const { mine, his, crab, time } = this;
    const [first, last] = [this.slotAt(0), this.slotAt(NEEDED * 2 - 1)];
    const middle = Math.round((first.x + last.x) / 2);
    stage.fill('rgb(29 20 51 / 27%)', { x: middle - 71, y: first.y + 3, width: 152, height: 9 });
    stage.item(this.art.tray, middle, first.y + 9);
    stage.fill('#3a1f28', { x: middle - 1, y: first.y - 19, width: 3, height: 22 });
    stage.fill('#e2a55c', { x: middle, y: first.y - 19, width: 1, height: 22 });
    for (let i = 0; i < NEEDED * 2; i++) {
      const { x, y } = this.slotAt(i);
      const find = i < NEEDED ? mine[i] : his[NEEDED * 2 - 1 - i];
      if (find === undefined) stage.text('?', x, y - SLOT / 2 + 2, { size: 13, color: i < NEEDED ? '#d9f7ec' : '#ffd9c9', alpha: 0.8 });
      else this.drawFind(find, x, y - 1, 0.82);
    }
    for (const [{ species, record: { variant } }, x, facing, isTurn] of [[wild, first.x - 30, 2, this.turn === 'mine'], [crab.player, last.x + 30, 6, this.turn === 'his']] as const) {
      const isActive = isTurn && this.phase === 'digging' && this.endedAt === null;
      stage.shadow(x, first.y + 5, 10);
      stage.creature({ species, variant, x, y: first.y + 6, z: isActive ? Math.abs(Math.sin(time * 5)) * 4 : 0, state: 'idle', facing, time, scale: 0.8 });
    }
  }

  protected override drawShovel(): void {
    if (this.endedAt === null && this.turn === 'mine') super.drawShovel();
  }

  override draw(): void {
    super.draw();
    const { stage } = this.setup;
    if (this.endedAt !== null) drawVerdict(stage, farewellOf(this.setup, this.hasWon), this.hasWon, this.time - this.endedAt, stage.height * 0.3);
  }
}
