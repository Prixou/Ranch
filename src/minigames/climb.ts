import { chance, clamp, damp, lerp, pick, randomBetween } from '../core/math';
import { plural } from '../core/text';
import type { Direction, ItemDef, Medal, Point } from '../core/types';
import { CONFETTI, DUST, GRIT } from './alps';
import { Effects } from './effects';
import { decorOf, drawSignal, READY_TIME, tierOf, type Minigame, type MinigameSetup, type Outcome, type Player } from './minigame';
import { FACING, type Prop, type Stage } from './stage';

const GAME_TIME = 45;
const COLUMNS = 5;
/** Hauteur entre deux rangées de prises. */
const ROW = 46;
export const HOP_TIME = 0.17;
/** Rangées entre deux corniches. */
export const REST = 12;
const PARTY_TIME = 2.2;
/** Part de la paroi à gravir pour chaque médaille : l'or est au sommet. */
const MEDAL_AT: readonly (readonly [Medal, number])[] = [['gold', 1], ['silver', 0.72], ['bronze', 0.45]];
/** Par palier : hauteur de la paroi en prises, fausses pistes, terre, et ce qui tombe (secondes entre deux pierres). */
const TIERS = [
  { rows: 72, extra: 0.4, dirt: 0.1, crumble: 1.4, rocks: 0, fog: false },
  { rows: 80, extra: 0.55, dirt: 0.2, crumble: 1.05, rocks: 3.4, fog: false },
  { rows: 86, extra: 0.6, dirt: 0.28, crumble: 0.85, rocks: 2.1, fog: true },
] as const;
/** Planche des prises : trois pierres herbues, deux enneigées, la terre et le champignon, puis les mêmes cerclées de lumière. */
const CELL = { grass: 0, snow: 3, dirt: 5, mushroom: 6, lit: 7 } as const;
/** Dans la planche des corniches, là où l'on pose les pieds. */
const LEDGE_FOOT = 27;
/** L'empreinte du médaillon : le coussinet, puis les quatre doigts ; la gauche, le haut, la largeur et la hauteur de chaque trait. */
const PAW = [[-1, 0, 3, 1], [-2, 1, 5, 3], [-4, -1, 2, 2], [-2, -4, 2, 2], [1, -4, 2, 2], [3, -1, 2, 2]] as const;
/** Côtés de la paroi, qui se répète, et de sa cascade. */
const [WALL, FALL] = [256, 64];
const DECORS = ['climb_wall', 'climb_holds', 'climb_ledge', 'climb_plants', 'climb_fall', 'climb_clouds', 'alp_flowers', 'alp_cairn', 'alp_bell', 'alp_windsock', 'pine', 'alp_rock_small', 'alp_rock_big', 'fern', 'bush_rhodo'] as const;

export interface Hold {
  row: number;
  column: number;
  kind: 'stone' | 'dirt' | 'mushroom' | 'ledge';
  /** Sur la bonne route : on y revient après une chute. */
  isSafe: boolean;
  hasBerry: boolean;
  /** Depuis quand on s'y tient, puis quand elle a cédé. */
  held: number;
  isBroken: boolean;
}
/** Quelqu'un sur la paroi, à cet instant : `z`, la hauteur de son saut. */
export interface Climber extends Point {
  player: Player;
  z: number;
  isHopping: boolean;
  isDazed: boolean;
  isParty: boolean;
  /** Debout sur une corniche : son ombre est à ses pieds. */
  isStanding: boolean;
}
export interface Pebble {
  column: number;
  /** Hauteur d'où elle part à l'écran ; du haut, le plus souvent. */
  from?: number;
  /** Négatif : il prévient encore. */
  age: number;
  isSpent: boolean;
}

/** De prise en prise jusqu'au sommet : on lit la paroi, on évite les culs-de-sac et la terre qui s'effrite. */
export class WallClimb implements Minigame {
  outcome: Outcome | null = null;
  readonly showsCursor = true;
  protected time = 0;
  protected endedAt: number | null = null;
  protected berries = 0;
  protected falls = 0;
  protected highest = 0;
  protected hold: Hold;
  /** D'où il a sauté, depuis quand, et en combien de temps. */
  protected from: Point;
  protected hopAge = 9;
  protected hopTime = HOP_TIME;
  protected dazed = 0;
  protected queued: -1 | 0 | 1 | null = null;
  protected camera = 0;
  protected pebbles: Pebble[] = [];
  protected nextPebble: number;
  protected message = '';
  protected readonly rows: Hold[][] = [];
  protected readonly tier: (typeof TIERS)[number];
  protected readonly effects: Effects;
  protected readonly boulders: ItemDef | undefined;
  protected readonly decors: Record<(typeof DECORS)[number], ItemDef | undefined>;

  constructor(protected readonly setup: MinigameSetup) {
    this.tier = TIERS[tierOf(setup.difficulty)];
    this.effects = new Effects(setup.stage, { gravity: 340, lift: 60, life: [0.4, 0.9], last: 0.85, above: 30, rise: 28, ceiling: 46 });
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

  /** Le mot de la fin. */
  protected get farewell(): string {
    return this.isUp ? 'Le sommet !' : 'Terminé !';
  }

  /** Le temps que l'on a, en secondes. */
  protected get limit(): number {
    return GAME_TIME;
  }

  protected get isUp(): boolean {
    return this.highest >= this.tier.rows;
  }

  // ── La paroi ───────────────────────────────────────────────────────────────

  /** Une bonne route qui serpente, et autour d'elle des détours, des baies et des impasses. */
  protected carve(): void {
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
      if (row > 2 && row < tier.rows && !isRest)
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
  protected get reach(): Hold[] {
    return (this.rows[this.hold.row + 1] ?? []).filter(({ column, isBroken }) => !isBroken && Math.abs(column - this.hold.column) <= 1);
  }

  protected get span(): number {
    return clamp((this.setup.stage.width - 24) / COLUMNS, 38, 60);
  }

  /** Place d'une prise, le bas de la paroi étant à zéro et le haut dans les négatifs. */
  protected placeOf({ row, column }: Pick<Hold, 'row' | 'column'>): Point {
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

  protected go(way: -1 | 0 | 1): void {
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

  protected hop(next: Hold, time = HOP_TIME): void {
    this.from = this.placeOf(this.hold);
    this.hold = next;
    this.hopAge = 0;
    this.hopTime = time;
    this.highest = Math.max(this.highest, next.row);
    this.setup.play('pickup', 0.75 + (next.row % 12) * 0.05, 0.4);
  }

  /** Il redescend jusqu'à une prise sûre de la bonne route. */
  protected slide(rows: number, message: string, time: number): void {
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
    if (this.time >= READY_TIME + this.limit) this.end();
  }

  /** Rangées à redescendre pour retrouver la route avant l'impasse. */
  protected backTo({ row, column }: Hold): number {
    for (let down = 1; down <= 6; down++) {
      const safe = this.rows[row - down]?.find(({ isSafe }) => isSafe);
      if (safe && Math.abs(safe.column - column) <= down) return down;
    }
    return 1;
  }

  protected land(): void {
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
      setup.play('fanfare', 1.7, 0.4);
      this.queued = null;
      return this.hop(target, 0.42);
    }
    const { queued } = this;
    this.queued = null;
    if (queued !== null && this.dazed <= 0) this.go(queued);
  }

  /** Une pierre se détache : de la poussière prévient, puis elle dévale sa colonne. */
  protected throwPebbles(dt: number): void {
    const { tier } = this;
    if (tier.rocks > 0 && this.time > this.nextPebble && this.hold.row < tier.rows - 6) {
      const pebble = this.loosen();
      if (pebble) this.pebbles.push(pebble);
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
  /** La pierre qui va tomber, s'il y en a une. */
  protected loosen(): Pebble | null {
    return { column: chance(0.6) ? this.hold.column : pick([0, 1, 2, 3, 4])!, age: -1.05, isSpent: false };
  }
  protected columnX(column: number): number {
    return (column - (COLUMNS - 1) / 2) * this.span;
  }
  protected pebbleY({ age, from = -30 }: Pebble): number {
    return from + Math.max(0, age) * 260 + Math.max(0, age) ** 2 * 130;
  }

  protected end(): void {
    if (this.endedAt !== null) return;
    this.endedAt = this.time;
    this.setup.play(this.award ? 'fanfare' : 'pet', 1, 0.8);
    if (this.isUp) this.effects.burst(CONFETTI, this.onScreen(this.hold), 40, 220);
  }

  get award(): Medal | null {
    return MEDAL_AT.find(([, share]) => this.highest >= Math.round(this.tier.rows * share))?.[0] ?? null;
  }

  protected finish(): void {
    const { nickname } = this.setup.wild.record;
    const { rows } = this.tier;
    const next = [...MEDAL_AT].reverse().find(([, share]) => this.highest < Math.round(rows * share));
    const berries = this.berries > 0 ? ` ${plural(this.berries, 'baie')} de plus au panier.` : '';
    this.outcome = {
      medal: this.award,
      berries: this.berries,
      summary: this.isUp ? `Le sommet en ${Math.round(this.endedAt! - READY_TIME)} secondes ! ${nickname} admire la vue avec vous.${berries}` : `${this.highest} mètres gravis.${berries} ${next?.[0] === 'gold' ? `Le sommet est à ${rows} mètres !` : `Il en faut ${Math.round(rows * next![1])} pour ${next![0] === 'silver' ? 'l’argent' : 'le bronze'}.`}`,
    };
  }

  // ── Dessin ─────────────────────────────────────────────────────────────────

  protected screenY(y: number): number {
    return Math.round(this.setup.stage.height * 0.7 + y - this.camera);
  }
  protected onScreen(hold: Hold): Point {
    const { x, y } = this.placeOf(hold);
    return { x: this.setup.stage.width / 2 + x, y: this.screenY(y) - 14 };
  }
  /** Où il est, saut compris. */
  protected get current(): Point & { z: number } {
    const to = this.placeOf(this.hold);
    const p = clamp(this.hopAge / this.hopTime, 0, 1);
    return { x: lerp(this.from.x, to.x, p), y: lerp(this.from.y, to.y, p), z: Math.sin(p * Math.PI) * (this.hopTime > 0.4 ? 20 : 7) };
  }

  /** L'altitude change la montagne : mousse et lierre en bas, roche nue, puis la neige. */
  protected zoneAt(row: number): 0 | 1 | 2 {
    const share = row / this.tier.rows;
    return this.setup.stage.isWinter || share > 0.7 ? 2 : share > 0.36 ? 1 : 0;
  }

  draw(): void {
    const { stage } = this.setup;
    const { width, height } = stage;
    this.drawWall();
    this.drawPlants();
    this.drawEnds(this.drawLedges());
    const near = this.dazed <= 0 && this.endedAt === null ? this.reach : [];
    for (let row = this.hold.row + 14; row >= Math.max(0, this.hold.row - 6); row--) for (const hold of this.rows[row] ?? []) this.drawHold(hold, near.includes(hold));
    this.drawClimber();
    for (const pebble of this.pebbles) this.drawPebble(pebble);
    if (this.tier.fog && this.endedAt === null) this.drawFog();
    this.effects.drawSpecks();
    this.effects.drawShouts();
    this.drawGauge();
    drawSignal(stage, this.time, height * 0.36);
    if (this.endedAt !== null) stage.text(this.farewell, width / 2, height * 0.32, { size: 36, color: '#ffe873' });
  }

  /** La paroi, un morceau après l'autre, et sa cascade sur les écrans larges. */
  protected drawWall(): void {
    const { decors } = this;
    const { stage } = this.setup;
    const { width, height } = stage;
    const [first, last] = [Math.floor((this.screenY(0) - height) / WALL), Math.floor(this.screenY(0) / WALL)];
    for (let i = first; i <= last; i++) {
      const zone = this.zoneAt(((i + 0.5) * WALL) / ROW);
      stage.still(`wall${zone}`, (still) => {
        const left = ((width / 2) % 384) - 384;
        still.pave(decors.climb_wall, { x: left, y: 0, width: width - left + 1, height: WALL }, zone);
        // Le bord de l'écran reste dans l'ombre : l'œil va aux prises.
        for (let k = 0; k < 4; k++) for (const side of [0, 1]) still.fill('rgb(29 20 51 / 9%)', { x: side ? width - (k + 1) * width * 0.04 : 0, y: 0, width: (k + 1) * width * 0.04 + 1, height: WALL });
      }, { x: 0, y: this.screenY(-(i + 1) * WALL), width, height: WALL });
    }
    if (width < 420) return;
    const x = Math.round(width / 2 + (COLUMNS / 2) * this.span + 74);
    const top = Math.max(-FALL, this.screenY(-this.tier.rows * ROW));
    const start = this.screenY(0) - Math.ceil((this.screenY(0) - top) / FALL) * FALL;
    for (let y = start; y < Math.min(height, this.screenY(0)); y += FALL) stage.item(decors.climb_fall, x, y + FALL, { cell: Math.floor(this.time * 11) % 6 });
  }

  /** Le pré d'où l'on part, et celui du sommet ; `props` : ce qui garnit déjà les corniches, pour que toutes les ombres se posent d'un coup. */
  protected drawEnds(props: Prop[]): void {
    const { decors } = this;
    const { stage } = this.setup;
    const { width, height } = stage;
    const foot = this.screenY(-10);
    if (foot < height + 20) {
      stage.carpet('ground', [{ x: 0, y: foot, width: Math.ceil(width) + 1, height: Math.max(1, height - foot + 1) }]);
      for (let k = 0; k < 3; k++) stage.fill('rgb(29 20 51 / 12%)', { x: 0, y: foot, width: width + 1, height: 7 + k * 5 });
      stage.fringe(foot + 2);
      props.push(
        { def: decors.alp_rock_big, x: width / 2 - 132, y: foot + 22 }, { def: decors.bush_rhodo, x: width / 2 + 104, y: foot + 24 }, { def: decors.pine, x: width / 2 + 168, y: foot + 34 },
        { def: decors.alp_flowers, x: width / 2 - 70, y: foot + 40, cell: 1 }, { def: decors.alp_flowers, x: width / 2 + 58, y: foot + 48, cell: 4 }, { def: decors.pine, x: width / 2 - 200, y: foot + 48 }, { def: decors.alp_rock_small, x: width / 2 + 74, y: foot + 66 },
      );
    }
    stage.dress(props);
    const top = this.screenY(-this.tier.rows * ROW) - LEDGE_FOOT;
    if (top < -60) return;
    this.paintLedge(stage, top, stage.isWinter);
    stage.still('summit', (still) => {
      still.ground();
      still.dress([
        { def: decors.pine, x: width / 2 + 176, y: 128 }, { def: decors.alp_rock_big, x: width / 2 - 118, y: 146 }, { def: decors.pine, x: width / 2 - 196, y: 170 }, { def: decors.alp_windsock, x: width / 2 - 60, y: 176 }, { def: decors.alp_bell, x: width / 2 + 82, y: 186 },
        { def: decors.alp_cairn, x: width / 2 + 138, y: 194 }, { def: decors.alp_flowers, x: width / 2 + 34, y: 156, cell: 2 }, { def: decors.alp_flowers, x: width / 2 - 92, y: 196, cell: 0 },
      ]);
    }, { x: 0, y: top - 180, width, height: 213 });
  }

  /** Pose une corniche en travers de la paroi, à cette hauteur. */
  protected paintLedge(stage: Stage, y: number, isSnowy: boolean): void {
    const left = ((stage.width / 2) % 384) - 384;
    stage.pave(this.decors.climb_ledge, { x: left, y, width: stage.width - left + 1, height: 92 }, isSnowy ? 1 : 0);
  }

  /** Une corniche barre la paroi toutes les douze prises : on y souffle, et l'on voit combien on a grimpé. */
  protected drawLedges(): Prop[] {
    const { decors } = this;
    const { stage } = this.setup;
    const { width } = stage;
    const props: Prop[] = [];
    for (let row = Math.floor((this.tier.rows - 1) / REST) * REST; row > 0; row -= REST) {
      const y = this.screenY(-row * ROW);
      if (y < -90 || y > stage.height + 110) continue;
      const side = (row / REST) % 2 ? 1 : -1;
      const isSnowy = this.zoneAt(row) === 2;
      this.paintLedge(stage, y - LEDGE_FOOT, isSnowy);
      const away = Math.max(width / 2 - 24, (COLUMNS / 2) * this.span + 14);
      if (away + 62 < width / 2 + 40) props.push({ def: decors.pine, x: width / 2 + side * (away + 58), y: y - 4 }, { def: isSnowy ? decors.alp_rock_big : decors.bush_rhodo, x: width / 2 - side * (away + 40), y: y - 2 });
      props.push({ def: isSnowy ? decors.alp_rock_small : decors.alp_flowers, x: width / 2 - side * away, y: y + 2, cell: isSnowy ? 0 : side + 1 }, { def: decors.alp_rock_small, x: width / 2 + side * away, y: y + 1 });
    }
    return props;
  }

  /** Lierre, pins tordus et touffes accrochés aux fissures, de chaque côté des prises. */
  protected drawPlants(): void {
    const { decors } = this;
    const { stage } = this.setup;
    const reach = (COLUMNS / 2) * this.span;
    for (let i = Math.max(1, Math.floor(this.hold.row / 2) - 4); i < this.hold.row / 2 + 7; i++) {
      const row = i * 2;
      if (row > this.tier.rows - 3 || row % REST < 2 || row % REST > REST - 2) continue;
      const seed = (i * 37) % 11;
      const zone = this.zoneAt(row);
      const cell = zone === 2 ? (seed % 3 === 0 ? 1 : 4) : zone === 1 ? [1, 2, 3, 1][seed % 4]! : [0, 1, 3, 0, 2][seed % 5]!;
      const side = cell === 1 ? -1 : i % 2 ? 1 : -1;
      const x = stage.width / 2 + side * (reach + 26 + (seed * 13) % 80);
      stage.item(decors.climb_plants, x, this.screenY(-row * ROW + seed * 5), { cell });
    }
  }

  protected drawHold(hold: Hold, isNear: boolean): void {
    if (hold.isBroken || hold.row === this.tier.rows || hold.row === 0) return;
    const { decors } = this;
    const { stage } = this.setup;
    const { x, y } = this.placeOf(hold);
    const [left, foot] = [stage.width / 2 + x, this.screenY(y)];
    if (foot < -40 || foot > stage.height + 40) return;
    const isWeak = hold.kind === 'dirt' && hold.held > 0;
    const shake = isWeak ? Math.sin(this.time * 46) * (1 + (hold.held / this.tier.crumble) * 1.6) : 0;
    const pulse = 0.72 + Math.sin(this.time * 6) * 0.28;
    if (hold.kind === 'ledge') {
      // Sur la corniche, un halo dans l'herbe montre où sauter.
      if (isNear) for (const [rx, ry] of [[22, 9], [15, 6]] as const) {
        const glow = new Path2D();
        glow.ellipse(left, foot - 1, rx, ry, 0, 0, Math.PI * 2);
        stage.fill(`rgb(255 240 150 / ${Math.round(pulse * 34)}%)`, glow);
      }
    } else {
      const snowy = this.zoneAt(hold.row) === 2;
      const looks = (hold.row * 7 + hold.column * 3) % (snowy ? 2 : 3);
      const cell = hold.kind === 'stone' ? (snowy ? CELL.snow : CELL.grass) + looks : CELL[hold.kind];
      stage.item(decors.climb_holds, left + 2 + shake, foot + 31, { cell });
      if (isNear) stage.item(decors.climb_holds, left + 2 + shake, foot + 31, { cell: cell + CELL.lit, alpha: pulse });
    }
    if (hold.hasBerry) stage.item(this.setup.content.items.foods[0], left, foot - 2 + Math.sin(this.time * 4 + hold.row) * 2);
    if (isWeak && chance(0.4)) this.effects.add({ color: pick(['#8a5a3c', '#c08a5a'])!, x: left + randomBetween(-16, 16), y: foot + 6, vx: 0, vy: 30, life: 0.5 });
  }

  protected drawClimber(): void {
    const isParty = this.endedAt !== null && this.isUp;
    this.drawFigure({ player: this.setup.wild, ...this.current, isHopping: this.hopAge < this.hopTime, isDazed: this.dazed > 0, isParty, isStanding: this.hold.kind === 'ledge' || isParty });
  }

  protected drawFigure({ player: { species, record: { variant } }, x, y, z, isHopping, isDazed, isParty, isStanding }: Climber): void {
    const { stage } = this.setup;
    const [left, foot] = [stage.width / 2 + x, this.screenY(y)];
    const pose = { species, variant, x: left, y: foot, z: isParty ? Math.abs(Math.sin(this.time * 7)) * 11 : z, state: isParty ? 'happy' : isHopping ? 'walk' : 'idle', facing: isParty ? FACING.down : FACING.up, time: this.time * (isHopping ? 1.6 : 1), angle: isDazed ? Math.sin(this.time * 28) * 0.14 : 0 } as const;
    // Contre la roche, son ombre a sa silhouette ; sur l'herbe, elle est à ses pieds.
    if (isStanding) stage.shadow(left, foot, 10);
    else stage.creature({ ...pose, x: left + 6 + z * 0.4, y: foot + 7 + z * 0.7, z: 0, tint: '#1d1433', alpha: 0.34 });
    stage.creature(pose);
  }

  protected drawPebble(pebble: Pebble): void {
    const { stage } = this.setup;
    const x = stage.width / 2 + this.columnX(pebble.column);
    if (pebble.age < 0) {
      // Elle prévient : de la poussière, et deux traits à la craie qui montrent où elle passera.
      const alpha = Math.round(18 + Math.sin(this.time * 16) * 12);
      for (let y = (this.time * 90) % 26 - 26; y < stage.height; y += 26) for (const side of [-15, 13]) stage.fill(`rgb(255 120 90 / ${alpha + 34}%)`, { x: Math.round(x + side), y: Math.round(y), width: 2, height: 13 });
      stage.text('!', x, 66 + Math.sin(this.time * 12) * 3, { size: 34, color: '#ff8a70' });
      if (chance(0.5)) this.effects.add({ color: pick(DUST)!, x: x + randomBetween(-14, 14), y: 44, vx: 0, vy: 60, life: 0.6 });
      return;
    }
    stage.item(this.boulders, x, this.pebbleY(pebble) + 18, { cell: Math.floor(pebble.age * 14) % 6 });
  }

  /** La brume cache ce qui est plus haut : il faut décider vite. */
  protected drawFog(): void {
    const { stage } = this.setup;
    const edge = stage.height * 0.7 - ROW * 3.1;
    stage.fill('rgb(238 243 251 / 93%)', { x: 0, y: 0, width: stage.width + 1, height: Math.max(0, Math.round(edge) - 34) });
    // Trois rangs de nuages qui glissent, du plus léger au plus épais.
    for (const [k, alpha] of [0.4, 0.62, 0.95].entries()) {
      const drift = (this.time * (7 + k * 4) + k * 90) % 160;
      for (let x = -160 + drift; x < stage.width + 120; x += 160) stage.item(this.decors.climb_clouds, x, edge + 26 - k * 18 + Math.sin(this.time * 1.2 + k * 2) * 3, { cell: k % 2, alpha });
    }
  }

  /** Un mât planté au bord de la paroi : où il en est du sommet, et un fanion par médaille sur le chemin. */
  protected get mast(): { x: number; top: number; tall: number } {
    const { width, height } = this.setup.stage;
    return { x: width - 12, top: 62, tall: Math.min(170, Math.round(height * 0.42)) };
  }

  protected drawMast(): void {
    const { stage } = this.setup;
    const { x, top, tall } = this.mast;
    stage.fill('#2b1c3c', { x: x - 4, y: top - 5, width: 8, height: tall + 10 });
    for (const [color, left, width] of [['#8d522d', -3, 6], ['#d39a4d', -3, 2], ['#5f3322', 2, 1]] as const) stage.fill(color, { x: x + left, y: top - 4, width, height: tall + 8 });
    for (let y = top + 8; y < top + tall; y += 14) stage.fill('#5f3322', { x: x - 2, y, width: 4, height: 1 });
  }

  protected drawGauge(): void {
    const { stage } = this.setup;
    const { x, top, tall } = this.mast;
    this.drawMast();
    for (const [medal, share] of MEDAL_AT) {
      const y = Math.round(top + tall * (1 - share));
      const [light, dark] = { gold: ['#ffd84d', '#d99a1f'], silver: ['#eef2f9', '#a9b4cc'], bronze: ['#e6a56a', '#b06a3a'] }[medal] as [string, string];
      const isWon = this.highest >= Math.round(this.tier.rows * share);
      for (let k = 0; k < 11; k++) {
        const half = Math.max(0, 5 - Math.floor(k / 2));
        const wave = isWon ? Math.round(Math.sin(this.time * 7 - k * 0.5) * 1.2 * (k / 11)) : 0;
        stage.fill('#2b1c3c', { x: x - 5 - k, y: y - half - 1 + wave, width: 1, height: half * 2 + 3 });
        if (k < 10) stage.fill(isWon ? light : '#8c84a0', { x: x - 5 - k, y: y - half + wave, width: 1, height: half + 1 });
        if (k < 10) stage.fill(isWon ? dark : '#6d6685', { x: x - 5 - k, y: y + 1 + wave, width: 1, height: half });
      }
    }
    // Son médaillon à l'empreinte de patte, qui monte avec lui.
    const y = Math.round(top + tall * (1 - this.highest / this.tier.rows));
    for (const [color, r, lift] of [['#2b1c3c', 7, 0], ['#a8612c', 6, 0], ['#e0a05a', 6, 1], ['#f6cf8c', 4, 1]] as const) for (let row = -r; row <= r - lift; row++) {
      const half = Math.round(Math.sqrt(r * r - row * row));
      stage.fill(color, { x: x - half, y: y + row, width: half * 2, height: 1 });
    }
    for (const [left, up, width, height] of PAW) stage.fill('#7a3f22', { x: x + left, y: y + up, width, height });
  }
}
