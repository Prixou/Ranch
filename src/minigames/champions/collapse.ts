import { chance, pick, randomBetween } from '../../core/math';
import { CONFETTI } from '../alps';
import { LavaFloor, type Column, type Hopper } from '../floor';
import { READY_TIME, tierOf, type MinigameSetup, type Player } from '../minigame';
import { FACING } from '../stage';
import { drawVerdict, farewellOf, PARTY, rivalOf, verdict } from './duel';

/** Deux manches gagnées, et le duel est plié. */
const NEEDED = 2;
/** Ce que change chaque palier : combien de temps tient une colonne, boules de feu et coulées ; puis, pour lui, ses sauts à l'étourdie, jusqu'où il voit venir, et s'il cherche à nous enfermer. */
const TIERS = [
  { holds: 1.75, fire: 0, surge: 0, careless: 0.62, sight: 2, cuts: 0, wait: [0.35, 0.8] },
  { holds: 1.45, fire: 2.6, surge: 0, careless: 0.34, sight: 5, cuts: 0.2, wait: [0.45, 0.8] },
  { holds: 1.2, fire: 2.3, surge: 8, careless: 0.16, sight: 9, cuts: 0.6, wait: [0.5, 0.78] },
] as const;
/** Entre deux manches : le temps de voir le perdant jaillir de la lave, puis de retrouver sa place. */
const PAUSE = 1.3;
const LEAP_BACK = 0.55;

/** Chaque colonne touchée coule pour de bon : le dernier debout gagne la manche. */
export class CollapseDuel extends LavaFloor {
  private readonly rival: Player;
  private readonly level: (typeof TIERS)[number];
  private foe: Hopper;
  private readonly wins = { mine: 0, his: 0 };
  /** Depuis le « Prêt ? » de la manche ; et depuis la chute qui l'a finie. */
  private clock = 0;
  private fallen: number | null = null;
  /** Quand il repartira, en part du temps que tient sa colonne. */
  private patience = 0.6;

  constructor(setup: MinigameSetup) {
    super(setup);
    this.rival = rivalOf(setup);
    this.level = TIERS[tierOf(setup.difficulty)];
    this.tier = { holds: this.level.holds, fire: this.level.fire, surge: this.level.surge };
    this.foe = { player: this.rival, on: this.me.on, from: null, hop: 0, facing: FACING.down, wish: null, burnt: 0 };
    this.lay();
  }

  private get hasWon(): boolean {
    return this.wins.mine >= NEEDED;
  }

  protected override get rises(): boolean {
    return false;
  }

  protected override get signal(): number {
    return this.fallen === null ? this.clock : 99;
  }

  protected override get isRush(): boolean {
    return false;
  }

  protected override get farewell(): string {
    return '';
  }

  protected override get hoppers(): Hopper[] {
    // Du fond vers l'avant ; et celui qui n'est pas encore là ne se dessine pas.
    return this.foe ? [this.me, this.foe] : [this.me];
  }

  override get award(): null {
    return null;
  }

  override get score(): string {
    return `Vous ${this.wins.mine} sur ${NEEDED}\n${this.rival.species.name} ${this.wins.his} sur ${NEEDED}`;
  }

  override get hint(): string {
    if (this.endedAt !== null) return '';
    if (this.fallen !== null) return this.me.burnt > 0 ? 'Ouille, ça chauffe !' : `${this.rival.species.name} est tombé !`;
    if (this.hopped < 3) return 'Sautez sans cesse : chaque colonne touchée coule pour de bon';
    if (this.me.on.age > this.tier.holds * 0.55 && !this.me.from) return 'Ça coule : sautez vite !';
    const mine = this.reachOf(this.me.on, this.foe.on, 4);
    return mine < 5 ? 'Attention, vous vous enfermez !' : 'Gardez de la place, et coupez-lui la route';
  }

  // ── Manches ────────────────────────────────────────────────────────────────

  /** Pas une baie ici : on ne pense qu'à rester debout. */
  protected override grow(): void {}

  /** Chacun part d'un bout du lac, dans le sens où il est le plus long. */
  protected override place(rows: number, across: number): void {
    if (!this.foe) return super.place(rows, across);
    const { columns } = this;
    const [xs, ys] = [columns.map(({ x }) => x), columns.map(({ y }) => y)];
    const [wide, tall] = [Math.max(...xs) - Math.min(...xs), Math.max(...ys) - Math.min(...ys)];
    const [cx, cy] = [(Math.max(...xs) + Math.min(...xs)) / 2, (Math.max(...ys) + Math.min(...ys)) / 2];
    const nearest = (x: number, y: number): Column => [...columns].sort((a, b) => Math.hypot(a.x - x, a.y - y) - Math.hypot(b.x - x, b.y - y))[0]!;
    const [mine, his] = wide > tall ? [nearest(cx - wide * 0.4, cy), nearest(cx + wide * 0.4, cy)] : [nearest(cx, cy + tall * 0.4), nearest(cx, cy - tall * 0.4)];
    for (const [who, on] of [[this.me, mine], [this.foe, his]] as const) Object.assign(who, { on, from: null, wish: null, burnt: 0, hop: 0, facing: FACING.down });
    this.clock = 0;
    this.fallen = null;
    this.nextFire = 3;
    this.nextSurge = 6;
  }

  /** Le lac se reforme : tout remonte, et chacun rejoint sa place d'un grand bond. */
  private restart(): void {
    const from = this.hoppers.map(({ on: { x, y } }) => ({ x, y }));
    const { ground, props } = this;
    this.lay();
    // Le décor, lui, n'a pas bougé.
    Object.assign(this, { ground, props });
    for (const column of this.columns) [column.state, column.age] = ['rising', randomBetween(0, 0.12)];
    this.hoppers.forEach((who, i) => Object.assign(who, { from: from[i]!, hop: 0 }));
  }

  override update(dt: number): void {
    const { stage } = this.setup;
    if (this.size !== `${stage.width}x${stage.height}`) this.lay();
    this.time += dt;
    this.effects.update(dt);
    for (const who of this.hoppers) if (this.fallen !== null) who.burnt = who.burnt > 0 ? Math.max(0.02, who.burnt - dt) : 0;
    if (this.endedAt !== null) {
      if (this.hasWon && chance(dt * 6)) this.effects.burst(CONFETTI, { x: randomBetween(0.2, 0.8) * stage.width, y: randomBetween(0.2, 0.5) * stage.height }, 12, 120);
      if (this.time > this.endedAt + PARTY) this.outcome = verdict(this.setup, this.hasWon, `${this.wins.mine} manche${this.wins.mine > 1 ? 's' : ''} à ${this.wins.his} au-dessus de la lave.`);
      return;
    }
    if (this.fallen !== null) {
      this.fallen += dt;
      if (this.fallen > PAUSE) this.restart();
      return;
    }
    this.clock += dt;
    for (const column of this.columns) this.live(column, dt);
    if (this.clock < READY_TIME) {
      for (const who of this.hoppers) if (who.from && (who.hop += dt / LEAP_BACK) >= 1) who.from = null;
      return;
    }
    // Au départ, personne ne peut rester planté là.
    for (const { on } of this.hoppers) if (on.state === 'firm') [on.state, on.age] = ['shaking', 0];
    this.advance(this.me, dt);
    if (this.fallen === null) this.advance(this.foe, dt);
    if (this.fallen !== null) return;
    this.think();
    this.attack(dt, pick(this.hoppers)!);
  }

  /** On ne saute pas sur une colonne déjà prise. */
  protected override leap(to: Column, who = this.me): void {
    if (this.fallen !== null) return;
    const other = who === this.me ? this.foe : this.me;
    if (to === other.on) {
      if (who === this.me && !who.from) this.effects.say('Occupée !', '#fffdf5', 16, to);
      return;
    }
    if (to.state === 'under') return;
    super.leap(to, who);
  }

  protected override burn(who: Hopper): void {
    super.burn(who);
    this.effects.hush();
    this.fallen = 0;
    const isMine = who === this.foe;
    if (isMine) this.wins.mine++;
    else this.wins.his++;
    who.wish = null;
    this.effects.say(isMine ? 'Manche gagnée !' : 'Manche perdue', isMine ? '#ffe873' : '#ffd0c4', 28, { x: this.setup.stage.width / 2, y: this.setup.stage.height * 0.42 });
    if (Math.max(this.wins.mine, this.wins.his) >= NEEDED) {
      this.endedAt = this.time;
      this.setup.play(this.hasWon ? 'evolve' : 'pet', 1, 0.8);
    }
  }

  // ── Braségali ──────────────────────────────────────────────────────────────

  private think(): void {
    const { foe, level } = this;
    if (foe.from || foe.burnt > 0) return;
    const { on } = foe;
    const isUrgent = on.threat > 0 && on.threat < 0.75;
    if (!isUrgent && on.age < this.tier.holds * this.patience) return;
    const free = this.neighbours(on).filter((one) => this.isFree(one) && one !== this.me.on);
    if (free.length === 0) return;
    const safe = free.filter(({ threat }) => threat <= 0);
    const worth = (one: Column): number => this.reachOf(one, this.me.on, level.sight, on) - level.cuts * this.reachOf(this.me.on, one, level.sight, on) + Math.random() * 0.6;
    const pool = safe.length > 0 ? safe : free;
    const next = chance(level.careless) ? pick(pool)! : pool.map((one) => ({ one, worth: worth(one) })).sort((a, b) => b.worth - a.worth)[0]!.one;
    this.patience = randomBetween(level.wait[0], level.wait[1]);
    this.leap(next, foe);
  }

  private isFree({ state }: Column): boolean {
    return state === 'firm' || state === 'rising';
  }

  /** Combien de colonnes on atteint d'ici en tant de sauts, sans passer par l'autre ni par celle que l'on quitte. */
  private reachOf(from: Column, other: Column, sight: number, left?: Column): number {
    const seen = new Set([from]);
    let edge = [from];
    for (let step = 0; step < sight && edge.length > 0; step++) edge = edge.flatMap((one) => this.neighbours(one).filter((near) => {
      if (seen.has(near) || near === other || near === left || !this.isFree(near)) return false;
      seen.add(near);
      return true;
    }));
    return seen.size - 1;
  }

  // ── Dessin ─────────────────────────────────────────────────────────────────

  protected override drawHopper(who: Hopper): void {
    super.drawHopper(who, this.endedAt !== null && (who === this.me) === this.hasWon);
    if (this.endedAt !== null || who.burnt > 0 || this.clock > READY_TIME + 2.2 || who !== this.me) return;
    // Au départ, une flèche rappelle qui est qui.
    const { stage } = this.setup;
    const { species, record: { variant } } = who.player;
    const y = who.on.y - stage.sizeOf(species, variant).height - 12 + Math.sin(this.time * 7) * 3;
    if (who.from) return;
    stage.text('Vous', who.on.x, y - 8, { size: 15, color: '#ffe873' });
    for (let k = 0; k < 5; k++) stage.fill('#ffe873', { x: who.on.x - 5 + k, y: y + k, width: 10 - k * 2, height: 1 });
  }

  override draw(): void {
    super.draw();
    const { stage } = this.setup;
    if (this.endedAt !== null) drawVerdict(stage, farewellOf(this.setup, this.hasWon), this.hasWon, this.time - this.endedAt, stage.height * 0.34);
  }
}
