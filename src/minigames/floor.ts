import { chance, clamp, lerp, pick, randomBetween } from '../core/math';
import { plural } from '../core/text';
import type { Direction, ItemDef, Medal, Point, SpeciesDef } from '../core/types';
import { CONFETTI, type Scale } from './alps';
import { Effects } from './effects';
import { drawEmbers, paintVolcano } from './lavaScene';
import { decorOf, drawFinale, drawSignal, FINALE, judge, MINIGAME_INFO, READY_TIME, tierOf, type Minigame, type MinigameSetup, type Outcome, type Player } from './minigame';
import { FACING, type Prop } from './stage';

const LAST = 55;
/** Par palier : temps avant qu'une colonne coule sous lui, écart entre deux boules de feu, et entre deux coulées qui emportent une rangée. */
export const FLOOR_TIERS = [
  { holds: 2.3, fire: 0, surge: 0 },
  { holds: 1.9, fire: 2.5, surge: 0 },
  { holds: 1.6, fire: 2.1, surge: 9 },
] as const;
const MEDAL_AT: readonly Scale[] = [
  [['gold', 58], ['silver', 36], ['bronze', 15]],
  [['gold', 52], ['silver', 33], ['bronze', 13]],
  [['gold', 46], ['silver', 28], ['bronze', 11]],
];
/** Baies mûres à la fois, et au bouquet final ; part des dorées dans chaque cas. */
const [CROP, SHOWER] = [{ many: 5, golden: 0.16, pace: 3 }, { many: 11, golden: 0.3, pace: 14 }] as const;
/** Temps qu'une baie met à tomber du ciel. */
const DROP_TIME = 0.42;
const PARTY_TIME = 2.6;
const HOP = 0.24;
/** Temps passé sous la lave, puis à remonter. */
const [UNDER, RISE] = [3, 0.6];
export const WARNING = 1.35;
export const BURNT = 1.3;
/** Pas de la grille, et hauteur d'une colonne hors de la lave. */
const [WIDE, DEEP, TALL] = [46, 34, 28];
const DECORS = ['floor_column', 'floor_flame', 'lava_ball', 'volc_organ', 'volc_organ_small', 'volc_brazier', 'volc_idol', 'volc_rock_big', 'volc_rock_small', 'volc_tree', 'volc_vent', 'volc_obsidian', 'volc_blaze'] as const;
type DecorId = (typeof DECORS)[number];

export interface Column extends Point {
  c: number;
  r: number;
  state: 'firm' | 'shaking' | 'under' | 'rising';
  /** Secondes dans cet état. */
  age: number;
  fruit: 0 | 1 | 3;
  ripe: number;
  /** Tombée du ciel, au bouquet final. */
  isDropped: boolean;
  /** Une boule de feu ou une coulée arrive dessus dans autant de secondes. */
  threat: number;
  isFire: boolean;
}

/** Celui qui saute de l'une à l'autre. */
export interface Hopper {
  player: Player;
  on: Column;
  /** D'où il a sauté, et où il en est de son saut, de 0 à 1. */
  from: Point | null;
  hop: number;
  facing: number;
  /** Le saut demandé en plein vol. */
  wish: Column | null;
  burnt: number;
}

/** De colonne en colonne au-dessus de la lave : chacune coule peu après qu'il s'y est posé. */
export class LavaFloor implements Minigame {
  outcome: Outcome | null = null;
  readonly showsCursor = true;
  readonly sight = { width: 230, height: 330 };
  protected time = 0;
  protected points = 0;
  protected eaten = 0;
  protected falls = 0;
  protected hopped = 0;
  protected endedAt: number | null = null;
  protected nextFire = 4;
  protected nextSurge = 9;
  protected columns: Column[] = [];
  protected readonly me: Hopper;
  protected size = '';
  protected ground: HTMLCanvasElement | null = null;
  protected props: Prop[] = [];
  protected field = { left: 0, right: 0, top: 0, bottom: 0 };
  protected tier: { holds: number; fire: number; surge: number };
  protected readonly scale: Scale;
  protected readonly effects: Effects;
  protected readonly decors: Record<DecorId, ItemDef | undefined>;
  protected readonly watchers: (SpeciesDef | undefined)[];

  constructor(protected readonly setup: MinigameSetup) {
    const { content, stage, difficulty } = setup;
    this.tier = FLOOR_TIERS[tierOf(difficulty)];
    this.scale = MEDAL_AT[tierOf(difficulty)]!;
    this.effects = new Effects(stage, { gravity: 300, lift: 60, life: [0.3, 0.8], last: 1, above: 26, rise: 28, ceiling: 62 });
    this.decors = Object.fromEntries(DECORS.map((id) => [id, decorOf(content, id)])) as LavaFloor['decors'];
    this.me = { player: setup.wild, on: undefined!, from: null, hop: 0, facing: FACING.down, wish: null, burnt: 0 };
    this.watchers = MINIGAME_INFO.floor.cast!.map((id) => content.species.get(id));
    this.lay();
  }

  get hint(): string {
    if (this.endedAt !== null) return 'Le volcan se calme !';
    if (this.me.burnt > 0) return 'Ouille, ça chauffe !';
    if (this.isRush) return 'Il en pousse partout : foncez !';
    if (this.hopped < 2) return 'Touchez une colonne voisine pour y sauter';
    if (this.me.on.state === 'shaking' && this.me.on.age > this.tier.holds * 0.55) return 'Ça tremble : sautez vite !';
    return this.tier.surge > 0 ? 'Une rangée rougeoie ? Quittez-la !' : this.tier.fire > 0 ? 'Fuyez les cercles rouges' : 'La baie dorée vaut 3 points';
  }

  get award(): Medal | null {
    return judge(this.scale, this.points).medal;
  }

  get score(): string {
    const { goal } = judge(this.scale, this.points);
    return `${plural(this.points, 'point')} · ${Math.max(0, Math.ceil(Math.min(LAST, this.left)))} s\n${goal ? goal.replace('points ', '') : 'Médaille d’or !'}`;
  }

  protected get left(): number {
    return LAST + READY_TIME - this.time;
  }
  protected get isRush(): boolean {
    return this.endedAt === null && this.left < FINALE;
  }

  // ── Le lac de lave ─────────────────────────────────────────────────────────

  protected lay(): void {
    const { width, height } = this.setup.stage;
    this.size = `${width}x${height}`;
    this.ground = null;
    const [top, bottom] = [height > 420 ? 150 : 128, height - 40];
    const across = Math.min(9, Math.floor((width - 26) / WIDE - 0.5));
    const rows = Math.max(5, Math.floor((bottom - top) / DEEP) + 1);
    const left = width / 2 - ((across - 0.5) * WIDE) / 2;
    this.columns = [];
    for (let r = 0; r < rows; r++) for (let c = 0; c < across; c++) this.columns.push({ c, r, x: Math.round(left + (c + (r % 2 ? 0.5 : 0)) * WIDE), y: Math.round(top + r * DEEP), state: 'firm', age: 0, fruit: 0, ripe: 0, isDropped: false, threat: 0, isFire: false });
    this.sinkSome();
    this.field = { left: left - 40, right: width - left + 40, top: top - 46, bottom: bottom + 60 };
    this.place(rows, across);
    for (let i = 0; i < 5; i++) this.grow();
    this.props = this.scatter(width, height);
  }

  /** Il part du milieu du lac. */
  protected place(rows: number, across: number): void {
    Object.assign(this.me, { on: this.columns.find(({ c, r }) => r === Math.floor(rows / 2) && c === Math.floor(across / 2))!, from: null, wish: null });
  }

  protected land(x: number, y: number): number {
    const { left, right, top } = this.field;
    return Math.max(left - x, x - right, top - y);
  }

  protected scatter(width: number, height: number): Prop[] {
    const { decors, field } = this;
    const prop = (id: DecorId, x: number, y: number): Prop => ({ def: decors[id], x: Math.round(x), y: Math.round(y) });
    const line = field.top - 12;
    const list = [prop('volc_organ_small', width * 0.1, line), prop('volc_brazier', width / 2 - 58, line + 2), prop('volc_brazier', width / 2 + 58, line + 2), prop('volc_idol', width / 2, line - 2), prop('volc_organ_small', width * 0.92, line - 4)];
    const side = field.left;
    if (side > 60) for (const [dx, y, id] of [[0.45, 0.42, 'volc_organ'], [0.3, 0.62, 'volc_blaze'], [0.55, 0.8, 'volc_tree'], [0.2, 0.95, 'volc_rock_big']] as const) list.push(prop(id, side * dx, height * y), prop(id === 'volc_organ' ? 'volc_obsidian' : id === 'volc_tree' ? 'volc_vent' : id, width - side * (dx + 0.08), height * (y + 0.03)));
    return list.sort((a, b) => a.y - b.y);
  }

  /** Quelques colonnes manquent, jamais les mêmes d'une partie à l'autre, sans jamais couper le chemin. */
  protected sinkSome(): void {
    for (let i = 0; i < Math.round(this.columns.length * 0.14); i++) {
      const gone = pick(this.columns.filter(({ x, y }) => Math.hypot(x - this.setup.stage.width / 2, y - (this.columns[0]!.y + this.columns.at(-1)!.y) / 2) > 40))!;
      const rest = this.columns.filter((one) => one !== gone);
      const reached = new Set([rest[0]!]);
      for (const one of reached) for (const near of this.neighbours(one)) if (near !== gone) reached.add(near);
      if (reached.size === rest.length && rest.every((one) => this.neighbours(one).filter((near) => near !== gone).length > 2 || this.neighbours(one).length < 4)) this.columns = rest;
    }
  }

  protected grow(): void {
    const free = this.columns.filter((one) => one.state === 'firm' && !one.fruit && one.threat <= 0 && one !== this.me.on && Math.hypot(one.x - this.me.on.x, one.y - this.me.on.y) > 60);
    const at = pick(free);
    if (!at) return;
    at.fruit = chance((this.isRush ? SHOWER : CROP).golden) ? 3 : 1;
    at.ripe = 0;
    at.isDropped = this.isRush;
  }

  // ── Commandes ──────────────────────────────────────────────────────────────

  protected neighbours({ c, r }: Column): Column[] {
    const shift = r % 2;
    return this.columns.filter((one) => (one.r === r && Math.abs(one.c - c) === 1) || (Math.abs(one.r - r) === 1 && (one.c === c + shift || one.c === c + shift - 1)));
  }

  press(point: Point): void {
    const at = this.me.on;
    const [dx, dy] = [point.x - at.x, point.y - at.y];
    if (Math.hypot(dx, dy) < 15) return;
    // La voisine dans la direction touchée, même si l'on vise plus loin.
    const angle = Math.atan2(dy, dx);
    const turn = (one: Column): number => Math.abs(Math.atan2(Math.sin(Math.atan2(one.y - at.y, one.x - at.x) - angle), Math.cos(Math.atan2(one.y - at.y, one.x - at.x) - angle)));
    const best = this.neighbours(at).sort((a, b) => turn(a) - turn(b))[0];
    if (best && turn(best) < 1) this.leap(best);
  }
  tap(side: Direction): void {
    const { on } = this.me;
    const near = this.neighbours(on);
    const isUp = side === 'up';
    // Vers le haut ou le bas, il va du côté le plus sûr, puis le plus gourmand.
    const worth = (one: Column): number => one.fruit * 2 + (one.state === 'firm' ? 4 : one.state === 'shaking' ? 1 : -9) - (one.threat > 0 ? 3 : 0);
    const found = side === 'left' || side === 'right' ? near.find((one) => one.r === on.r && one.c === on.c + (side === 'left' ? -1 : 1)) : near.filter((one) => one.r === on.r + (isUp ? -1 : 1)).sort((a, b) => worth(b) - worth(a))[0];
    if (found) this.leap(found);
  }

  protected leap(to: Column, who = this.me): void {
    if (this.signal < READY_TIME || this.endedAt !== null || who.burnt > 0) return;
    // Un saut demandé en plein vol part dès qu'il se pose.
    if (who.from) return void (who.wish = to);
    who.from = { x: who.on.x, y: who.on.y };
    who.facing = (Math.round(Math.atan2(to.x - who.on.x, to.y - who.on.y) / (Math.PI / 4)) + 8) % 8;
    who.on = to;
    who.hop = 0;
    if (who === this.me) this.hopped++;
    this.setup.play('pet', 1.5 + Math.random() * 0.2, 0.3);
  }

  // ── Déroulé ────────────────────────────────────────────────────────────────

  update(dt: number): void {
    const { stage, play } = this.setup;
    if (this.size !== `${stage.width}x${stage.height}`) this.lay();
    this.time += dt;
    this.effects.update(dt);
    if (this.time < READY_TIME) return;
    if (this.endedAt !== null) {
      if (chance(dt * 6)) this.effects.burst(CONFETTI, { x: randomBetween(0.2, 0.8) * stage.width, y: randomBetween(0.2, 0.5) * stage.height }, 12, 120);
      if (this.time > this.endedAt + PARTY_TIME) this.finish();
      return;
    }
    for (const column of this.columns) this.live(column, dt);
    this.advance(this.me, dt);
    this.attack(dt);
    const crop = this.isRush ? SHOWER : CROP;
    if (this.columns.filter(({ fruit }) => fruit > 0).length < crop.many && chance(dt * crop.pace)) this.grow();
    if (this.time - READY_TIME < LAST) return;
    this.endedAt = this.time;
    this.me.burnt = 0;
    play(judge(this.scale, this.points).medal ? 'fanfare' : 'pet', 1, 0.8);
  }

  protected advance(who: Hopper, dt: number): void {
    if (who.burnt > 0) {
      who.burnt -= dt;
      if (who.burnt <= 0) this.comeBack(who);
    } else if (who.from) {
      who.hop += dt / HOP;
      if (who.hop >= 1) this.arrive(who);
    } else if (who.on.state === 'under') this.burn(who);
  }

  protected live(column: Column, dt: number): void {
    column.age += dt;
    column.ripe += dt;
    if (column.fruit === 3 && column.ripe > 7) column.fruit = 0;
    if (column.threat > 0) {
      column.threat -= dt;
      if (column.threat <= 0) {
        this.drown(column);
        this.effects.burst(['#fff0a8', '#fba23c', '#da5216', '#5c4c50'], column, 16, 150);
        this.setup.play('drop', 0.7, 0.5);
      }
    }
    if (column.state === 'shaking' && column.age > this.tier.holds) this.drown(column);
    else if (column.state === 'under' && this.rises && column.age > UNDER) [column.state, column.age] = ['rising', 0];
    else if (column.state === 'rising' && column.age > RISE) [column.state, column.age] = ['firm', 0];
  }

  protected drown(column: Column): void {
    if (column.state === 'under') return;
    [column.state, column.age, column.fruit, column.threat] = ['under', 0, 0, 0];
  }

  protected arrive(who: Hopper): void {
    who.from = null;
    const { on, wish } = who;
    if (on.state === 'under' || (on.state === 'rising' && on.age < RISE * 0.3)) return this.burn(who);
    if (on.state === 'rising') on.state = 'firm';
    if (on.state === 'firm') [on.state, on.age] = ['shaking', 0];
    if (on.fruit) {
      this.points += on.fruit;
      this.eaten++;
      this.effects.say(`+${on.fruit}`, on.fruit === 3 ? '#ffe873' : '#fffdf5', on.fruit === 3 ? 30 : 24, on);
      this.effects.burst(on.fruit === 3 ? ['#ffe873', '#ffffff', '#f9a03c'] : ['#e3564a', '#ffb0a0', '#72dcae'], { x: on.x, y: on.y - 8 }, 12, 110);
      this.setup.play(on.fruit === 3 ? 'hatch' : 'pickup', 1 + Math.random() * 0.2, 0.8);
      on.fruit = 0;
    }
    who.wish = null;
    if (wish && this.neighbours(on).includes(wish)) this.leap(wish, who);
  }

  protected burn(who: Hopper): void {
    who.burnt = BURNT;
    who.wish = who.from = null;
    this.falls++;
    this.points = Math.max(0, this.points - 2);
    this.effects.burst(['#fff0a8', '#fba23c', '#da5216'], who.on, 34, 210);
    this.effects.say('Aïe ! −2', '#ffd0c4', 28, who.on);
    this.setup.play('drop', 0.55, 0.9);
  }

  /** D'un bond, le derrière fumant, il rejoint la colonne solide la plus proche. */
  protected comeBack(who: Hopper): void {
    who.burnt = 0;
    const { on } = who;
    const near = (one: Column): number => Math.hypot(one.x - on.x, one.y - on.y) + (one.threat > 0 ? 200 : 0) + (one.state === 'firm' ? 0 : 400);
    who.on = [...this.columns].sort((a, b) => near(a) - near(b))[0]!;
    [who.on.state, who.on.age] = ['shaking', -0.6];
  }

  /** Boules de feu et coulées, autour de celui-là. */
  protected attack(dt: number, { on } = this.me): void {
    const { tier, columns } = this;
    if (tier.fire > 0 && (this.nextFire -= dt) <= 0) {
      this.nextFire = tier.fire * randomBetween(0.75, 1.25);
      const near = columns.filter((one) => one.state !== 'under' && one.threat <= 0 && Math.hypot(one.x - on.x, one.y - on.y) < 110);
      const at = chance(0.45) && on.threat <= 0 && on.state !== 'under' ? on : pick(near);
      if (at) [at.threat, at.isFire] = [WARNING, true];
    }
    if (tier.surge > 0 && (this.nextSurge -= dt) <= 0) {
      this.nextSurge = tier.surge;
      const row = columns.filter((one) => one.r === on.r && one.state !== 'under');
      for (const one of row) [one.threat, one.isFire] = [WARNING + 0.5 + one.c * 0.05, false];
      this.effects.say('La lave monte !', '#ffd0c4', 24, { x: this.setup.stage.width / 2, y: on.y - 48 });
      this.setup.play('thunder', 1.3, 0.4);
    }
  }

  protected finish(): void {
    const { nickname } = this.setup.wild.record;
    const { medal, goal } = judge(this.scale, this.points);
    this.outcome = { medal, berries: Math.round(this.eaten / 4), summary: `${nickname} a cueilli ${plural(this.eaten, 'baie')} au-dessus de la lave${this.falls ? ` et s’est brûlé ${this.falls} fois` : ' sans se brûler'} : ${plural(this.points, 'point')}.${goal ? ` Il en faut ${goal.replace('points ', '')}.` : ''}` };
  }

  // ── Dessin ─────────────────────────────────────────────────────────────────

  draw(): void {
    const { stage, content } = this.setup;
    const { time, field, props } = this;
    this.ground ??= paintVolcano({ width: Math.ceil(stage.width) + 1, height: Math.ceil(stage.height) + 1, land: (x, y) => this.land(x, y) });
    const { ground } = this;
    stage.still(`floor ${this.size}`, (still) => {
      still.slice(ground, { x: 0, y: 0, width: ground.width, height: ground.height }, 0, 0);
      still.cast(props);
    });
    drawEmbers(stage, time, (x, y) => this.land(x, y) < -16);
    for (const { def, x, y } of props) stage.item(def, x, y, { cell: def === this.decors.volc_brazier || def === this.decors.volc_vent ? Math.floor(time * 8) % 6 : 0 });
    this.watchers.forEach((species, i) => {
      if (species) stage.creature({ species, variant: false, x: stage.width / 2 + [-0.32, 0.31, 0.22][i]! * Math.min(stage.width, 420), y: field.top - 8, state: this.endedAt !== null || this.me.burnt > 0 ? 'happy' : 'idle', facing: FACING.down, time: time + i });
    });
    this.columns.forEach((column, i) => {
      this.drawColumn(column, content.items.foods[column.fruit === 3 ? 2 : 0]);
      // On passe devant sa rangée et derrière la suivante.
      if (this.columns[i + 1]?.r !== column.r) for (const who of this.hoppers) if (who.on.r === column.r) this.drawHopper(who);
    });
    for (const column of this.columns) if (column.threat > 0 && column.isFire) this.drawFire(column);
    this.effects.drawSpecks();
    this.effects.drawShouts();
    drawSignal(stage, this.signal, stage.height * 0.42);
    if (this.isRush) drawFinale(stage, this.left, 'Pluie de baies !', field.top - 34);
    if (this.endedAt !== null) stage.text(this.farewell, stage.width / 2, stage.height * 0.34, { size: 36, color: '#ffe873' });
  }

  /** De combien elle est enfoncée, en pixels. */
  protected sinkOf({ state, age }: Column): number {
    if (state === 'under') return Math.min(TALL + 8, age * 110);
    if (state === 'rising') return (TALL + 8) * (1 - age / RISE);
    return state === 'shaking' ? clamp(age / this.tier.holds, 0, 1) * 5 : 0;
  }

  protected drawColumn(column: Column, fruit: ItemDef | undefined): void {
    const { stage } = this.setup;
    const { x, y, state, age, threat, ripe } = column;
    const { time } = this;
    const sink = this.sinkOf(column);
    if (sink > TALL + 6) {
      // Des bulles marquent l'endroit d'où elle remontera.
      if (state === 'under' && this.rises && age > UNDER - 1) for (let i = 0; i < 3; i++) stage.speck('#fff0a8', x - 8 + i * 8, y + 14 + Math.sin(time * 12 + i * 2) * 3, 3);
      return;
    }
    const isHot = threat > 0 ? Math.sin(time * 18) > -0.3 : state === 'shaking' && age > this.tier.holds * 0.45;
    const jolt = state === 'shaking' && age > this.tier.holds * 0.3 ? Math.round(Math.sin(time * 55) * (age > this.tier.holds * 0.65 ? 1.6 : 0.8)) : 0;
    const base = y + TALL;
    stage.item(this.decors.floor_column, x + jolt, base, { cell: isHot ? 1 : 0, sink: 13 + sink });
    if (state !== 'under') for (let i = 0; i < 5; i++) stage.speck(i % 2 ? '#fff0a8' : '#ffc85c', x - 16 + i * 8 + Math.round(Math.sin(time * 3 + i) * 2), base - 1 - Math.abs(i - 2) * 3, 2);
    if (column.fruit === 0) return;
    const isFalling = column.isDropped && ripe < DROP_TIME;
    const bob = isFalling ? (1 - (ripe / DROP_TIME) ** 2) * 190 : ripe < 0.3 ? Math.sin((ripe / 0.3) * Math.PI) * 8 : Math.abs(Math.sin(time * 3.4 + x)) * 3;
    if (column.fruit === 3 && ripe > 5.4 && Math.sin(time * 24) > 0.3) return;
    stage.shadow(x, y + sink, 6);
    stage.item(fruit, x, y + 3 + sink - bob, isFalling ? { alpha: Math.min(1, ripe * 9) } : {});
    if (column.fruit === 3 && !isFalling) for (let i = 0; i < 3; i++) stage.speck('#ffe873', x + Math.cos(time * 3 + i * 2.1) * 13, y - 8 + Math.sin(time * 3 + i * 2.1) * 6, 2);
  }

  protected drawFire({ x, y, threat }: Column): void {
    const { stage } = this.setup;
    const left = threat / WARNING;
    // Le cercle se resserre sous la boule qui tombe.
    for (let i = 0; i < 20; i++) {
      const angle = (i / 20) * Math.PI * 2;
      stage.speck(i % 2 ? '#ffffff' : '#e23a2a', x + Math.cos(angle) * (12 + left * 18), y + Math.sin(angle) * (8 + left * 12), 3);
    }
    const drop = Math.max(0, left) * 230;
    if (drop > 190) return;
    stage.item(this.decors.floor_flame, x + drop * 0.16, y - drop - 4, { cell: Math.floor(this.time * 12) % 3 });
    stage.item(this.decors.lava_ball, x + drop * 0.16, y - drop + 6, { cell: Math.floor(this.time * 14) % 6 });
  }

  /** Le mot de la fin. */
  protected get farewell(): string {
    return 'Terminé !';
  }

  /** Secondes depuis le « Prêt ? ». */
  protected get signal(): number {
    return this.time;
  }

  /** Une colonne engloutie finit par remonter. */
  protected get rises(): boolean {
    return true;
  }

  protected get hoppers(): Hopper[] {
    return [this.me];
  }

  protected drawHopper({ player, on, from, hop, burnt, facing }: Hopper, isParty = this.endedAt !== null): void {
    const { stage } = this.setup;
    const { time } = this;
    const { species, record: { variant } } = player;
    if (burnt > 0) {
      // Il jaillit de la lave, tournoie et fume.
      const up = Math.sin((1 - burnt / BURNT) * Math.PI) * 74;
      const pose = { species, variant, x: on.x, y: on.y + 10, z: up, state: 'happy', facing: Math.floor(time * 14) % 8, time } as const;
      stage.creature(pose);
      stage.creature({ ...pose, tint: 'rgb(60 30 30 / 45%)' });
      for (let i = 0; i < 4; i++) stage.speck(i % 2 ? '#fba23c' : '#6b5a5c', on.x + Math.sin(time * 20 + i * 2) * 6, on.y + 14 - up + i * 6, 3);
      return;
    }
    const sink = this.sinkOf(on);
    const [x, y] = from ? [lerp(from.x, on.x, hop), lerp(from.y, on.y, hop)] : [on.x, on.y + sink];
    const z = from ? Math.sin(hop * Math.PI) * 17 : isParty ? Math.abs(Math.sin(time * 7)) * 9 : 0;
    stage.shadow(x, y + 3, 12);
    stage.creature({ species, variant, x, y: y + 5, z, state: isParty ? 'happy' : from ? 'walk' : 'idle', facing: isParty ? FACING.down : facing, time });
  }
}
