import { chance, clamp, damp, lerp, pick, randomBetween } from '../core/math';
import { plural } from '../core/text';
import type { Direction, ItemDef, Medal, Point } from '../core/types';
import { CONFETTI, DUST, GRIT, paintCliff } from './alps';
import { Effects } from './effects';
import { decorOf, drawSignal, READY_TIME, tierOf, type Minigame, type MinigameSetup, type Outcome } from './minigame';
import { FACING, type Prop } from './stage';

const GAME_TIME = 45;
const COLUMNS = 5;
/** Hauteur entre deux rangées de prises. */
const ROW = 46;
const HOP_TIME = 0.17;
/** Rangées entre deux corniches. */
const REST = 12;
const PARTY_TIME = 2.2;
/** Part de la paroi à gravir pour chaque médaille : l'or est au sommet. */
const MEDAL_AT: readonly (readonly [Medal, number])[] = [['gold', 1], ['silver', 0.72], ['bronze', 0.4]];
/** Par palier : hauteur de la paroi en prises, fausses pistes, terre, et ce qui tombe (secondes entre deux pierres). */
const TIERS = [
  { rows: 72, extra: 0.4, dirt: 0.1, crumble: 1.4, rocks: 0, fog: false },
  { rows: 80, extra: 0.55, dirt: 0.2, crumble: 1.05, rocks: 3.4, fog: false },
  { rows: 86, extra: 0.6, dirt: 0.28, crumble: 0.85, rocks: 2.1, fog: true },
] as const;
/** Cases de la planche des prises. */
const CELL = { stone: 0, dirt: 1, mushroom: 2, ledge: 3 } as const;
const DECORS = ['alp_wall', 'alp_flowers', 'alp_cairn', 'alp_bell', 'pine', 'alp_rock_small', 'fern'] as const;

interface Hold {
  row: number;
  column: number;
  kind: keyof typeof CELL;
  /** Sur la bonne route : on y revient après une chute. */
  isSafe: boolean;
  hasBerry: boolean;
  /** Depuis quand on s'y tient, puis quand elle a cédé. */
  held: number;
  isBroken: boolean;
}
interface Pebble {
  column: number;
  /** Négatif : il prévient encore. */
  age: number;
  isSpent: boolean;
}

/** De prise en prise jusqu'au sommet : on lit la paroi, on évite les culs-de-sac et la terre qui s'effrite. */
export class WallClimb implements Minigame {
  outcome: Outcome | null = null;
  readonly showsCursor = true;
  private time = 0;
  private endedAt: number | null = null;
  private berries = 0;
  private falls = 0;
  private highest = 0;
  private hold: Hold;
  /** D'où il a sauté, depuis quand, et en combien de temps. */
  private from: Point;
  private hopAge = 9;
  private hopTime = HOP_TIME;
  private dazed = 0;
  private queued: -1 | 0 | 1 | null = null;
  private camera = 0;
  private pebbles: Pebble[] = [];
  private nextPebble: number;
  private message = '';
  private readonly rows: Hold[][] = [];
  private readonly tier: (typeof TIERS)[number];
  private readonly effects: Effects;
  private readonly holds: ItemDef | undefined;
  private readonly boulders: ItemDef | undefined;
  private readonly decors: Record<(typeof DECORS)[number], ItemDef | undefined>;

  constructor(private readonly setup: MinigameSetup) {
    this.tier = TIERS[tierOf(setup.difficulty)];
    this.effects = new Effects(setup.stage, { gravity: 340, lift: 60, life: [0.4, 0.9], last: 0.85, above: 30, rise: 28, ceiling: 46 });
    this.holds = decorOf(setup.content, 'climb_holds');
    this.boulders = decorOf(setup.content, 'smash_rocks');
    this.decors = Object.fromEntries(DECORS.map((id) => [id, decorOf(setup.content, id)])) as WallClimb['decors'];
    this.carve();
    this.hold = this.rows[0]![0]!;
    this.from = this.placeOf(this.hold);
    this.nextPebble = READY_TIME + this.tier.rocks * 1.6;
  }

  get hint(): string {
    if (this.endedAt !== null) return this.isUp ? 'Le sommet !' : 'Terminé !';
    if (this.dazed > 0) return this.message;
    if (this.highest < 4) return 'Touchez la prise suivante, juste au-dessus de lui';
    if (this.hold.kind === 'dirt') return 'La terre s’effrite, ne traînez pas !';
    return 'Regardez plus haut pour éviter les culs-de-sac';
  }

  get score(): string {
    return `${this.highest} m sur ${this.tier.rows}\n${Math.ceil(clamp(GAME_TIME + READY_TIME - (this.endedAt ?? this.time), 0, GAME_TIME))} s`;
  }

  private get isUp(): boolean {
    return this.highest >= this.tier.rows;
  }

  // ── La paroi ───────────────────────────────────────────────────────────────

  /** Une bonne route qui serpente, et autour d'elle des détours, des baies et des impasses. */
  private carve(): void {
    const { tier } = this;
    const make = (row: number, column: number, kind: Hold['kind'], isSafe: boolean): Hold => ({ row, column, kind, isSafe, hasBerry: false, held: 0, isBroken: false });
    this.rows.push([make(0, 2, 'ledge', true)]);
    const route = [2];
    for (let row = 1; row <= tier.rows; row++) {
      const last = route[row - 1]!;
      // Elle change souvent de côté, pour que l'on doive la lire.
      const steps = [last - 1, last, last + 1].filter((column) => column >= 0 && column < COLUMNS && !(column === last && route[row - 2] === last));
      route.push(row === tier.rows ? last : pick(steps)!);
    }
    for (let row = 1; row <= tier.rows; row++) {
      const at = route[row]!;
      const isRest = row % REST === 0 || row === tier.rows;
      const kind = isRest ? 'ledge' : row > 6 && row < tier.rows - 4 && row % 17 === 9 ? 'mushroom' : row > 5 && chance(tier.dirt) ? 'dirt' : 'stone';
      const holds = [make(row, at, kind, true)];
      if (row > 2 && row < tier.rows)
        for (const column of [at - 2, at - 1, at + 1, at + 2]) {
          if (column < 0 || column >= COLUMNS || !chance(tier.extra * (Math.abs(column - at) === 1 ? 0.9 : 0.6))) continue;
          // Une fausse piste part toujours d'une prise que l'on peut atteindre.
          if (!this.rows[row - 1]!.some((below) => Math.abs(below.column - column) <= 1)) continue;
          holds.push(make(row, column, chance(tier.dirt * 0.8) ? 'dirt' : 'stone', false));
        }
      this.rows.push(holds);
    }
    // Une baie récompense un petit détour qui rejoint la route.
    for (let row = 5; row < tier.rows - 2; row++) {
      const detour = this.rows[row]!.find((hold) => !hold.isSafe && this.rows[row + 1]!.some((next) => next.isSafe && Math.abs(next.column - hold.column) <= 1));
      if (detour && chance(0.34)) detour.hasBerry = true;
    }
  }

  /** Les prises à sa portée. */
  private get reach(): Hold[] {
    return (this.rows[this.hold.row + 1] ?? []).filter(({ column, isBroken }) => !isBroken && Math.abs(column - this.hold.column) <= 1);
  }

  private get span(): number {
    return clamp((this.setup.stage.width - 24) / COLUMNS, 38, 60);
  }

  /** Place d'une prise, le bas de la paroi étant à zéro et le haut dans les négatifs. */
  private placeOf({ row, column }: Pick<Hold, 'row' | 'column'>): Point {
    const isEnd = row === 0 || row === this.tier.rows || row % REST === 0;
    return { x: (column - (COLUMNS - 1) / 2) * this.span + (isEnd ? 0 : Math.sin(row * 7.3 + column * 3.1) * 5), y: -row * ROW + (isEnd ? 0 : Math.sin(row * 3.7 + column * 5.9) * 4) };
  }

  // ── Commandes ──────────────────────────────────────────────────────────────

  press({ x, y }: Point): void {
    const { stage } = this.setup;
    const here = this.placeOf(this.hold);
    if (this.hopAge >= this.hopTime && y > this.screenY(here.y) + 16) return;
    // La prise visée d'abord ; à défaut, le côté montré.
    const aimed = this.reach.map((hold) => ({ hold, away: Math.hypot(stage.width / 2 + this.placeOf(hold).x - x, (this.screenY(this.placeOf(hold).y) - 8 - y) * 0.6) })).sort((a, b) => a.away - b.away)[0];
    if (aimed && aimed.away < 34 && this.hopAge >= this.hopTime) return this.go((aimed.hold.column - this.hold.column) as -1 | 0 | 1);
    this.go(clamp(Math.round((x - stage.width / 2 - here.x) / this.span), -1, 1) as -1 | 0 | 1);
  }

  tap(side: Direction): void {
    if (side !== 'down') this.go(side === 'left' ? -1 : side === 'right' ? 1 : 0);
  }

  private go(way: -1 | 0 | 1): void {
    if (this.endedAt !== null || this.time < READY_TIME || this.dazed > 0) return;
    if (this.hopAge < this.hopTime) {
      this.queued = way;
      return;
    }
    const next = this.reach.find(({ column }) => column === this.hold.column + way);
    if (next) return this.hop(next);
    // Rien à attraper de ce côté : il glisse un peu.
    this.dazed = 0.35;
    this.message = 'Aucune prise de ce côté !';
    this.effects.burst(DUST, this.onScreen(this.hold), 6, 60);
    this.setup.play('drop', 1.4, 0.4);
  }

  private hop(next: Hold, time = HOP_TIME): void {
    this.from = this.placeOf(this.hold);
    this.hold = next;
    this.hopAge = 0;
    this.hopTime = time;
    this.highest = Math.max(this.highest, next.row);
    this.setup.play('pickup', 0.75 + (next.row % 12) * 0.05, 0.4);
  }

  /** Il redescend jusqu'à une prise sûre de la bonne route. */
  private slide(rows: number, message: string, time: number): void {
    const row = Math.max(0, this.hold.row - rows);
    this.message = message;
    this.dazed = time;
    this.queued = null;
    const highest = this.highest;
    const safe = this.rows[row]!.find(({ isSafe }) => isSafe)!;
    safe.isBroken = false;
    safe.held = 0;
    this.hop(safe, Math.min(0.5, time));
    this.highest = highest;
  }

  // ── Déroulé ────────────────────────────────────────────────────────────────

  update(dt: number): void {
    this.time += dt;
    const wasUp = this.hopAge < this.hopTime;
    this.hopAge += dt;
    this.dazed = Math.max(0, this.dazed - dt);
    this.effects.update(dt);
    const goal = this.placeOf(this.hold).y;
    this.camera = damp(this.camera, goal, 6.5, dt);
    if (this.endedAt !== null) {
      if (this.isUp && chance(dt * 7)) this.effects.burst(CONFETTI, { x: randomBetween(0.2, 0.8) * this.setup.stage.width, y: randomBetween(0.2, 0.5) * this.setup.stage.height }, 12, 120);
      if (this.time > this.endedAt + PARTY_TIME) this.finish();
      return;
    }
    if (wasUp && this.hopAge >= this.hopTime) this.land();
    if (this.hopAge >= this.hopTime && this.endedAt === null) {
      const { hold } = this;
      hold.held += dt;
      if (hold.kind === 'dirt' && hold.held > this.tier.crumble) {
        hold.isBroken = true;
        this.falls++;
        this.effects.burst(['#8a5a3c', '#5a3a2c', '#c08a5a'], this.onScreen(hold), 16, 110);
        this.setup.play('drop', 0.6, 0.8);
        this.slide(3, 'La prise a cédé !', 0.7);
      } else if (this.reach.length === 0) {
        this.effects.say('Cul-de-sac !', '#ffd0c4', 20, this.onScreen(hold));
        this.setup.play('pet', 0.7, 0.5);
        this.slide(this.backTo(hold), 'Cul-de-sac : il redescend', 0.6);
      }
    }
    this.throwPebbles(dt);
    if (this.time >= READY_TIME + GAME_TIME) this.end();
  }

  /** Rangées à redescendre pour retrouver la route avant l'impasse. */
  private backTo({ row, column }: Hold): number {
    for (let down = 1; down <= 6; down++) {
      const safe = this.rows[row - down]?.find(({ isSafe }) => isSafe);
      if (safe && Math.abs(safe.column - column) <= down) return down;
    }
    return 1;
  }

  private land(): void {
    const { hold, setup } = this;
    if (hold.hasBerry) {
      hold.hasBerry = false;
      this.berries++;
      this.effects.burst(['#e3564a', '#ffc0a0', '#fffdf5'], this.onScreen(hold), 12, 100);
      this.effects.say('Une baie !', '#ffd3de', 18, this.onScreen(hold));
      setup.play('pickup', 1.5, 0.8);
    }
    if (hold.row === this.tier.rows) return this.end();
    if (hold.kind === 'mushroom' && this.dazed <= 0) {
      const target = this.rows[Math.min(this.tier.rows, hold.row + 3)]!.find(({ isSafe }) => isSafe)!;
      this.effects.say('Boing !', '#ffe873', 24, this.onScreen(hold));
      this.effects.burst(CONFETTI, this.onScreen(hold), 14, 130);
      setup.play('evolve', 1.7, 0.4);
      this.queued = null;
      return this.hop(target, 0.42);
    }
    const { queued } = this;
    this.queued = null;
    if (queued !== null && this.dazed <= 0) this.go(queued);
  }

  /** Une pierre se détache : de la poussière prévient, puis elle dévale sa colonne. */
  private throwPebbles(dt: number): void {
    const { tier } = this;
    if (tier.rocks > 0 && this.time > this.nextPebble && this.hold.row < tier.rows - 6) {
      this.pebbles.push({ column: chance(0.6) ? this.hold.column : pick([0, 1, 2, 3, 4])!, age: -1.05, isSpent: false });
      this.nextPebble = this.time + randomBetween(0.75, 1.25) * tier.rocks;
    }
    for (const pebble of this.pebbles) {
      const before = this.pebbleY(pebble);
      pebble.age += dt;
      const after = this.pebbleY(pebble);
      const me = this.screenY(this.current.y) - 12;
      if (pebble.isSpent || pebble.age < 0 || before > me || after < me || Math.abs(this.columnX(pebble.column) - this.current.x) > this.span * 0.45) continue;
      pebble.isSpent = true;
      this.falls++;
      this.effects.burst(GRIT, { x: this.setup.stage.width / 2 + this.current.x, y: me }, 16, 140);
      this.effects.say('Aïe !', '#ffd0c4', 24, { x: this.setup.stage.width / 2 + this.current.x, y: me });
      this.setup.play('drop', 0.6, 0.9);
      this.slide(2, 'Une pierre ! Guettez la poussière.', 0.7);
    }
    this.pebbles = this.pebbles.filter((pebble) => !pebble.isSpent && this.pebbleY(pebble) < this.setup.stage.height + 40);
  }
  private columnX(column: number): number {
    return (column - (COLUMNS - 1) / 2) * this.span;
  }
  private pebbleY({ age }: Pebble): number {
    return -30 + Math.max(0, age) * 260 + Math.max(0, age) ** 2 * 130;
  }

  private end(): void {
    if (this.endedAt !== null) return;
    this.endedAt = this.time;
    this.setup.play(this.medal ? 'evolve' : 'pet', 1, 0.8);
    if (this.isUp) this.effects.burst(CONFETTI, this.onScreen(this.hold), 40, 220);
  }

  private get medal(): Medal | null {
    return MEDAL_AT.find(([, share]) => this.highest >= Math.round(this.tier.rows * share))?.[0] ?? null;
  }

  private finish(): void {
    const { nickname } = this.setup.wild.record;
    const { rows } = this.tier;
    const next = [...MEDAL_AT].reverse().find(([, share]) => this.highest < Math.round(rows * share));
    const berries = this.berries > 0 ? ` ${plural(this.berries, 'baie')} de plus au panier.` : '';
    this.outcome = {
      medal: this.medal,
      berries: this.berries,
      summary: this.isUp ? `Le sommet en ${Math.round(this.endedAt! - READY_TIME)} secondes ! ${nickname} admire la vue avec vous.${berries}` : `${this.highest} mètres gravis.${berries} ${next?.[0] === 'gold' ? `Le sommet est à ${rows} mètres !` : `Il en faut ${Math.round(rows * next![1])} pour ${next![0] === 'silver' ? 'l’argent' : 'le bronze'}.`}`,
    };
  }

  // ── Dessin ─────────────────────────────────────────────────────────────────

  private screenY(y: number): number {
    return Math.round(this.setup.stage.height * 0.7 + y - this.camera);
  }
  private onScreen(hold: Hold): Point {
    const { x, y } = this.placeOf(hold);
    return { x: this.setup.stage.width / 2 + x, y: this.screenY(y) - 14 };
  }
  /** Où il est, saut compris. */
  private get current(): Point & { z: number } {
    const to = this.placeOf(this.hold);
    const p = clamp(this.hopAge / this.hopTime, 0, 1);
    return { x: lerp(this.from.x, to.x, p), y: lerp(this.from.y, to.y, p), z: Math.sin(p * Math.PI) * (this.hopTime > 0.4 ? 20 : 7) };
  }

  draw(): void {
    const { stage } = this.setup;
    const { width, height } = stage;
    const { alp_wall: wall } = this.decors;
    const phase = ((Math.round(-this.camera) % 128) + 128) % 128;
    stage.still('wall', (still) => {
      still.pave(wall, { x: 0, y: 0, width, height: height + 128 });
      // Un ton plus sombre que les prises, qui prennent le soleil.
      still.fill('rgb(44 34 74 / 34%)', { x: 0, y: 0, width: width + 1, height: height + 129 });
    }, { x: 0, y: phase - 128, width, height: height + 128 });
    this.drawPlants();
    this.drawLedges();
    this.drawEnds();
    const near = this.reach;
    for (let row = this.hold.row + 14; row >= Math.max(0, this.hold.row - 6); row--) for (const hold of this.rows[row] ?? []) this.drawHold(hold, near.includes(hold) && this.dazed <= 0 && this.endedAt === null);
    this.drawClimber();
    for (const pebble of this.pebbles) this.drawPebble(pebble);
    if (this.tier.fog && this.endedAt === null) this.drawFog();
    this.effects.drawSpecks();
    this.effects.drawShouts();
    this.drawGauge();
    drawSignal(stage, this.time, height * 0.36);
    if (this.endedAt !== null) stage.text(this.isUp ? 'Le sommet !' : 'Terminé !', width / 2, height * 0.32, { size: 36, color: '#ffe873' });
  }

  /** Le pré d'où l'on part, et celui du sommet. */
  private drawEnds(): void {
    const { stage } = this.setup;
    const { width, height } = stage;
    const { decors } = this;
    const foot = this.screenY(-10);
    if (foot < height + 20) {
      stage.carpet('ground', [{ x: 0, y: foot, width: Math.ceil(width) + 1, height: Math.max(1, height - foot + 1) }]);
      stage.fill('rgb(29 20 51 / 27%)', { x: 0, y: foot, width: width + 1, height: 9 });
      stage.fringe(foot + 2);
      const props: Prop[] = [{ def: decors.alp_rock_small, x: width / 2 - 96, y: foot + 26 }, { def: decors.alp_flowers, x: width / 2 + 82, y: foot + 34, cell: 1 }, { def: decors.pine, x: width / 2 + 150, y: foot + 40 }, { def: decors.pine, x: width / 2 - 158, y: foot + 34 }];
      stage.dress(props);
    }
    const top = this.screenY(-this.tier.rows * ROW - 12);
    if (top > -40) {
      stage.still('summit', (still) => {
        still.ground();
        paintCliff(still, decors.alp_wall, { x: 0, y: 200, width, height: 40 });
        still.dress([{ def: decors.pine, x: width / 2 - 88, y: 150 }, { def: decors.alp_bell, x: width / 2 + 74, y: 178 }, { def: decors.alp_cairn, x: width / 2 - 46, y: 184 }, { def: decors.alp_flowers, x: width / 2 + 30, y: 150, cell: 2 }, { def: decors.alp_flowers, x: width / 2 - 100, y: 188, cell: 0 }, { def: decors.pine, x: width / 2 + 168, y: 140 }, { def: decors.pine, x: width / 2 - 190, y: 176 }]);
      }, { x: 0, y: top - 200, width, height: 226 });
    }
  }

  /** Une corniche d'herbe barre la paroi toutes les douze prises : on y souffle, et l'on voit combien on a grimpé. */
  private drawLedges(): void {
    const { stage } = this.setup;
    const { decors } = this;
    const { width } = stage;
    for (let row = REST; row < this.tier.rows; row += REST) {
      const y = this.screenY(-row * ROW);
      if (y < -90 || y > stage.height + 90) continue;
      const side = (row / REST) % 2 ? 1 : -1;
      stage.still(`ledge${side}`, (still) => {
        still.ground();
        const foot = 104;
        still.pave(decors.alp_wall, { x: 0, y: 0, width, height: foot - 22 });
        still.fill('rgb(44 34 74 / 34%)', { x: 0, y: 0, width: width + 1, height: foot - 22 });
        still.fill('rgb(29 20 51 / 30%)', { x: 0, y: foot - 22, width: width + 1, height: 5 });
        still.fringe(foot - 20);
        paintCliff(still, decors.alp_wall, { x: 0, y: foot, width, height: 26 });
        const away = Math.max(width / 2 - 22, (COLUMNS / 2) * this.span + 14);
        still.dress([{ def: decors.alp_flowers, x: width / 2 - side * away, y: foot - 3, cell: side + 1 }, { def: decors.alp_rock_small, x: width / 2 + side * away, y: foot - 2 }, ...(width > 380 ? [{ def: decors.pine, x: width / 2 + side * (away + 62), y: foot - 4 }, { def: decors.fern, x: width / 2 - side * (away + 48), y: foot - 3 }] : [])]);
      }, { x: 0, y: y - 98, width, height: 130 });
    }
  }

  /** Quelques touffes accrochées à la pierre, sur les côtés. */
  private drawPlants(): void {
    const { stage } = this.setup;
    const first = Math.floor(this.hold.row / 3) - 3;
    for (let i = Math.max(1, first); i < first + 9; i++) {
      if (i * 3 > this.tier.rows - 3) return;
      if (i % 4 === 0 || i % 4 === 3) continue;
      const side = i % 2 ? 1 : -1;
      const x = stage.width / 2 + side * ((COLUMNS / 2) * this.span + 12 + ((i * 37) % 60));
      if (x > 4 && x < stage.width - 4) stage.item(i % 3 ? this.decors.alp_flowers : this.decors.fern, x, this.screenY(-i * 3 * ROW + ((i * 29) % 40)), { cell: i % 3 ? i % 4 : 0 });
    }
  }

  private drawHold(hold: Hold, isNear: boolean): void {
    if (hold.isBroken || hold.row === this.tier.rows || hold.row === 0) return;
    const isOnLedge = hold.kind === 'ledge';
    const { stage } = this.setup;
    const { x, y } = this.placeOf(hold);
    const [left, foot] = [stage.width / 2 + x, this.screenY(y)];
    if (foot < -30 || foot > stage.height + 30) return;
    const isWeak = hold.kind === 'dirt' && hold.held > 0;
    const shake = isWeak ? Math.sin(this.time * 46) * (1 + (hold.held / this.tier.crumble) * 1.6) : 0;
    if (isNear) {
      const glow = new Path2D();
      glow.ellipse(left, foot - 3, 25, 13, 0, 0, Math.PI * 2);
      stage.fill(`rgb(255 246 190 / ${Math.round(44 + Math.sin(this.time * 6) * 14)}%)`, glow);
    }
    // Son ombre sur la paroi, en bas à droite.
    if (!isOnLedge) {
      const cast = new Path2D();
      cast.ellipse(left + 4, foot + 8, 20, 6, 0, 0, Math.PI * 2);
      stage.fill('rgb(29 20 51 / 42%)', cast);
      stage.item(this.holds, left + shake, foot + 9, { cell: CELL[hold.kind] });
    }
    if (hold.hasBerry) stage.item(this.setup.content.items.foods[0], left, foot - 8 + Math.sin(this.time * 4 + hold.row) * 2);
    if (isWeak && chance(0.4)) this.effects.add({ color: pick(['#8a5a3c', '#c08a5a'])!, x: left + randomBetween(-16, 16), y: foot + 6, vx: 0, vy: 30, life: 0.5 });
  }

  private drawClimber(): void {
    const { stage, wild } = this.setup;
    const { x, y, z } = this.current;
    const [left, foot] = [stage.width / 2 + x, this.screenY(y)];
    const isHopping = this.hopAge < this.hopTime;
    const isParty = this.endedAt !== null && this.isUp;
    if (this.hold.row > 0 && !isParty) {
      const cast = new Path2D();
      cast.ellipse(left + 6, foot - 4, 11, 13, 0, 0, Math.PI * 2);
      stage.fill('rgb(29 20 51 / 24%)', cast);
    } else stage.shadow(left, foot, 10);
    stage.creature({ species: wild.species, variant: wild.record.variant, x: left, y: foot, z: isParty ? Math.abs(Math.sin(this.time * 7)) * 11 : z, state: isParty ? 'happy' : isHopping ? 'walk' : 'idle', facing: isParty ? FACING.down : FACING.up, time: this.time * (isHopping ? 1.6 : 1), angle: this.dazed > 0 ? Math.sin(this.time * 28) * 0.14 : 0 });
  }

  private drawPebble(pebble: Pebble): void {
    const { stage } = this.setup;
    const x = stage.width / 2 + this.columnX(pebble.column);
    if (pebble.age < 0) {
      // Elle prévient : de la poussière, et un trait qui montre où elle passera.
      const alpha = Math.round(18 + Math.sin(this.time * 16) * 12);
      stage.fill(`rgb(255 120 90 / ${alpha}%)`, { x: Math.round(x - 15), y: 0, width: 30, height: stage.height });
      stage.text('!', x, 66 + Math.sin(this.time * 12) * 3, { size: 34, color: '#ff8a70' });
      if (chance(0.5)) this.effects.add({ color: pick(DUST)!, x: x + randomBetween(-14, 14), y: 44, vx: 0, vy: 60, life: 0.6 });
      return;
    }
    stage.item(this.boulders, x, this.pebbleY(pebble) + 18, { cell: Math.floor(pebble.age * 14) % 6 });
  }

  /** La brume cache ce qui est plus haut : il faut décider vite. */
  private drawFog(): void {
    const { stage } = this.setup;
    const edge = stage.height * 0.7 - ROW * 3.1;
    for (let i = 0; i < 7; i++) stage.fill(`rgb(226 236 246 / ${26 + i * 4}%)`, { x: 0, y: 0, width: stage.width + 1, height: Math.round(edge - i * 14 + Math.sin(this.time * 1.4 + i) * 4) });
  }

  /** La montagne en petit : où il en est du sommet, et les médailles sur le chemin. */
  private drawGauge(): void {
    const { stage } = this.setup;
    const [x, top, tall] = [stage.width - 13, 60, Math.min(170, stage.height * 0.42)];
    stage.fill('rgb(43 28 60 / 60%)', { x: x - 4, y: top - 2, width: 8, height: tall + 4 });
    stage.fill('#e8dcc4', { x: x - 2, y: top, width: 4, height: tall });
    const done = Math.round(tall * (this.highest / this.tier.rows));
    stage.fill('#f7c545', { x: x - 2, y: top + tall - done, width: 4, height: done });
    for (const [medal, share] of MEDAL_AT) {
      const y = Math.round(top + tall * (1 - share));
      stage.speck('#3b2742', x, y, 9);
      stage.speck({ gold: '#ffd84d', silver: '#dfe6f2', bronze: '#d9945a' }[medal], x, y, 6);
    }
  }
}
