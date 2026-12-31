import { clamp, distance, lerp, pick, randomBetween } from '../../core/math';
import { plural } from '../../core/text';
import type { Point } from '../../core/types';
import type { MinigameSetup } from '../minigame';
import { FACING, type Stage } from '../stage';
import { GOLD, Stand, TOP } from './stand';

const BALLS = 12;
const CLEARED = 3;
const FLIGHT = 0.42;
/** Tirage le plus long, et de combien la balle monte et s'écarte pour chaque pixel tiré. */
const PULL = 74;
const RISE = 1;
/** Rayon où la balle bouscule les boîtes, et celui de Sursaut, qui bondit. */
const HIT = 17;
const BLAST = 62;
/** Temps qu'une boîte reste dans l'herbe. */
const LYING = 0.42;
const CAN = { width: 24, height: 25 };
const [GOLDEN, TRAP] = [4, 6];
const SPARKS = ['#f1f3f6', '#cdd2da', '#ffe873'];
const DUST = ['#e8d3a2', '#fffdf5', '#ffe873', '#c99a5f'];
/** Le bond de Sursaut, en secondes et en pixels. */
const LEAP = { time: 0.75, high: 92, far: 130 } as const;

/** Formes de piles, de haut en bas, de la plus simple à la plus haute ; un caractère vaut une demi-boîte. */
const SHAPES = [
  [
    ['.c.', 'c.c'],
    ['c.c', 'c.c'],
    ['..c..', 'c.c.c'],
    ['c...c', 'c...c'],
    ['c', 'c', 'c'],
    ['c.....c', 'c..c..c'],
    ['.c.c.', 'c.c.c'],
  ],
  [
    ['..c..', '.c.c.', 'c.c.c'],
    ['..c..', 'c.c.c', 'c.c.c'],
    ['c.c...c.c', 'c.c...c.c'],
    ['.c...c.', 'c.c.c.c'],
    ['c...c', 'c...c', 'c.c.c'],
    ['...c...', 'c.c.c.c'],
    ['.c.....c.', 'c.c...c.c'],
    ['c.c', 'c.c', 'c.c'],
    ['c...c...c', 'c...c...c'],
    ['.c.c.c.', 'c.c.c.c'],
  ],
  [
    ['...c...', '..c.c..', '.c.c.c.', 'c.c.c.c'],
    ['.c...c.', 'c.c.c.c', 'c.c.c.c'],
    ['..c.....c..', '.c.c...c.c.', 'c.c.c.c.c.c'],
    ['c.c', 'c.c', 'c.c', 'c.c'],
    ['..c..', '.c.c.', 'c.c.c', 'c.c.c'],
    ['c.......c', 'c...c...c', 'c.c.c.c.c'],
    ['c.c.....c.c', 'c.c.....c.c', 'c.c..c..c.c'],
    ['...c...', 'c..c..c', 'c..c..c', 'c..c..c'],
    ['.c.....c.', 'c.c...c.c', 'c.c...c.c'],
    ['c...c...c', 'c...c...c', 'c...c...c'],
  ],
] as const;
/** Ce qui reste à tirer de chaque lot : une forme ne revient qu'une fois toutes les autres vues, même d'une partie à l'autre. */
const decks: (readonly string[])[][] = SHAPES.map(() => []);

interface Can extends Point {
  kind: number;
  /** Sa place dans la pile, en demi-boîtes, et son étage. */
  column: number;
  row: number;
  vx: number;
  vy: number;
  angle: number;
  spin: number;
  isFalling: boolean;
  wait: number;
  /** Depuis combien de temps elle a touché l'herbe. */
  landed: number;
}

/** L'étagère suspendue de Virgule : on tire, on lâche, tout dégringole. */
export class CanKnock extends Stand {
  private balls = BALLS;
  private shelf = 0;
  /** Combien de boîtes comptait la pile. */
  private pile = 0;
  private cans: Can[] = [];
  /** Doigt posé, et là où il tire. */
  private grip: { from: Point; to: Point } | null = null;
  private shot: { from: Point; to: Point; age: number; felled: number } | null = null;
  private fresh = 0;
  /** Au clavier, la mire se balance devant l'étagère depuis ce moment. */
  private sighted: number | null = null;
  private strikes = 0;
  private goldens = 0;
  private blown = 0;
  /** Sursaut a senti bouger quelque chose : elle est déjà loin. */
  private startled: (Point & { age: number }) | null = null;

  constructor(setup: MinigameSetup) {
    super(setup, 'cans');
    this.stack();
  }

  protected get advice(): string {
    if (this.shot || this.fresh > 0) return 'Et boum !';
    if (this.grip) return 'Lâchez !';
    return this.shelf === 0 ? 'Tirez la balle vers le bas, visez, puis lâchez' : 'Visez en bas : ce qui n’a plus d’appui tombe';
  }

  override get score(): string {
    return this.tally(plural(this.balls, 'balle'));
  }

  // ── Piles ──────────────────────────────────────────────────────────────────

  /** Une pile au hasard, de plus en plus haute ; dorées et Sursaut n'y sont jamais à la même place. */
  private stack(): void {
    const { shelf } = this;
    const level = shelf < 2 ? 0 : shelf < 5 ? 1 : 2;
    const deck = decks[level]!;
    if (deck.length === 0) deck.push(...SHAPES[level]!);
    const [shape] = deck.splice(Math.floor(Math.random() * deck.length), 1);
    const middle = (shape![0]!.length - 1) / 2;
    this.cans = shape!.flatMap((line, i) => [...line].flatMap((mark, at) => (mark === '.' ? [] : [this.can(at - middle, shape!.length - 1 - i)])));
    this.pile = this.cans.length;
    const high = this.cans.filter(({ row }) => row > 0);
    if (shelf > 0 && Math.random() < 0.75) pick(high)!.kind = GOLDEN;
    if (shelf > 4 && Math.random() < 0.6) pick(high)!.kind = GOLDEN;
    // La première fois, Sursaut attend toujours sur la troisième étagère.
    if (shelf === 2 || (shelf > 2 && Math.random() < 0.6)) pick(this.cans.filter(({ row, kind }) => row < 2 && kind !== GOLDEN))!.kind = TRAP;
  }

  private can(column: number, row: number): Can {
    return { kind: Math.floor(Math.random() * 4), column, row, x: 0, y: 0, vx: 0, vy: 0, angle: 0, spin: 0, isFalling: false, wait: 0, landed: 0 };
  }

  /** Hauteur de l'étagère. */
  private get ledge(): number {
    const { height } = this.stage;
    return Math.round(clamp(height * 0.5, TOP + 108, height - 92));
  }

  /** L'étagère glisse, une fois les premières piles tombées. */
  private get slide(): number {
    const room = Math.max(0, this.stage.width / 2 - 100);
    return this.shelf > 3 ? Math.sin(this.time * (0.9 + this.shelf * 0.04)) * Math.min(46, room + 14) : 0;
  }

  private standing(can: Can): Point {
    return { x: this.stage.width / 2 + (can.column * CAN.width) / 2 + this.slide, y: this.ledge - can.row * CAN.height };
  }

  // ── Tir ────────────────────────────────────────────────────────────────────

  private get rest(): Point {
    return { x: this.stage.width / 2, y: this.stage.height - 58 };
  }

  press(point: Point): void {
    if (!this.isOn || this.shot || this.fresh > 0 || this.balls === 0) return;
    this.sighted = null;
    this.grip = { from: point, to: point };
  }

  move(point: Point): void {
    if (this.grip) this.grip.to = point;
  }

  /** Vecteur tiré, borné par l'élastique. */
  private get pull(): Point {
    if (!this.grip) return { x: 0, y: 0 };
    const { from, to } = this.grip;
    const [x, y] = [from.x - to.x, to.y - from.y];
    const length = Math.hypot(x, y);
    const share = length > PULL ? PULL / length : 1;
    return { x: x * share, y: Math.max(0, y * share) };
  }

  /** Où arrivera la balle : plus on tire, plus elle va haut. */
  private get aim(): Point {
    const { pull, rest, stage } = this;
    const reach = (rest.y - TOP - 10) / PULL;
    return { x: clamp(rest.x + pull.x * (stage.width / 2 / 52), 8, stage.width - 8), y: rest.y - pull.y * reach * RISE };
  }

  release(): void {
    if (!this.grip) return;
    const { pull, aim, rest } = this;
    this.grip = null;
    if (pull.y < 8) return;
    this.throwAt({ x: rest.x - pull.x * 0.7, y: rest.y + pull.y * 0.5 }, aim);
  }

  /** Au clavier : un premier appui fait danser la mire, le second lance. */
  strike(): void {
    if (!this.isOn || this.shot || this.fresh > 0 || this.balls === 0) return;
    if (this.sighted === null) return void (this.sighted = this.time);
    this.throwAt(this.rest, this.mire);
    this.sighted = null;
  }

  private get mire(): Point {
    const since = this.time - (this.sighted ?? this.time);
    return { x: this.stage.width / 2 + Math.sin(since * 2.7 - 1.3) * Math.min(92, this.stage.width / 2 - 34), y: this.ledge - 14 - (1 - Math.cos(since * 1.9)) * 20 };
  }

  private throwAt(from: Point, to: Point): void {
    this.balls--;
    this.shot = { from, to, age: 0, felled: 0 };
    this.play('pickup', 0.8, 0.6);
  }

  protected tick(dt: number, isOn: boolean): void {
    this.fall(dt);
    const { shot } = this;
    if (shot) {
      const before = shot.age;
      shot.age += dt;
      if (before < FLIGHT && shot.age >= FLIGHT) this.land(shot.to);
      if (shot.age > FLIGHT + 0.55 && !this.cans.some((can) => can.isFalling)) this.settle(shot.felled);
    }
    if (this.fresh > 0 && (this.fresh -= dt) <= 0) {
      this.shelf++;
      this.stack();
    }
    if (isOn && !this.shot && this.fresh <= 0 && this.balls === 0) this.end();
  }

  private land(at: Point): void {
    // Le jet compte un peu plus large quand l'ami est puissant.
    const reach = HIT + (this.friend.record.qualities.power - 3) * 1.2;
    let isHit = false;
    for (const can of this.cans) {
      const { x, y } = this.standing(can);
      const middle = { x, y: y - CAN.height / 2 };
      const gap = Math.hypot(Math.max(0, Math.abs(at.x - middle.x) - 8), Math.max(0, Math.abs(at.y - middle.y) - 8));
      if (can.isFalling || gap > reach - 8) continue;
      isHit = true;
      if (can.kind === TRAP) this.startle(middle);
      this.topple(can, (middle.x - at.x) * 9 + randomBetween(-30, 30), -randomBetween(120, 210));
    }
    this.play(isHit ? 'drop' : 'pet', isHit ? 1.6 : 0.7, 0.8);
    this.effects.burst(SPARKS, at, isHit ? 14 : 6, 120);
    this.crumble();
  }

  /** Une balle, et elle bondit : tout ce qui l'entoure part avec elle. */
  private startle(at: Point): void {
    this.startled = { x: at.x, y: at.y + CAN.height / 2, age: 0 };
    this.effects.burst(DUST, at, 34, 220);
    this.effects.say('Quel sursaut !', '#ffb35c', 26, at);
    this.play('boing', 1.2, 1);
    for (const can of this.cans) {
      const { x, y } = this.standing(can);
      if (!can.isFalling && distance({ x, y: y - CAN.height / 2 }, at) < BLAST) {
        this.topple(can, (x - at.x) * 6, -randomBetween(180, 300));
        this.blown++;
      }
    }
    if (this.blown >= 5) this.achieve('boom');
  }

  private topple(can: Can, vx: number, vy: number, wait = 0): void {
    if (can.isFalling) return;
    Object.assign(can, this.standing(can), { isFalling: true, vx, vy, spin: vx * 0.05 + randomBetween(-3, 3), wait });
    if (this.shot) this.shot.felled++;
    if (can.kind === GOLDEN) {
      if (++this.goldens >= 2) this.achieve('golden');
      this.win(CLEARED, { x: can.x, y: can.y - 20 }, 'Dorée !');
      this.effects.burst(GOLD, { x: can.x, y: can.y - 12 }, 16, 130);
    } else this.points++;
  }

  /** Une boîte qui perd un appui bascule de ce côté. */
  private crumble(): void {
    for (let row = 1; row < 5; row++)
      for (const can of this.cans.filter((one) => one.row === row && !one.isFalling)) {
        const below = this.cans.filter((one) => one.row === row - 1 && !one.isFalling && Math.abs(one.column - can.column) < 2);
        const isStacked = below.some((one) => one.column === can.column);
        const sides = [-1, 1].filter((side) => below.some((one) => Math.sign(one.column - can.column) === side));
        if (isStacked || sides.length === 2) continue;
        this.topple(can, sides.length === 1 ? -sides[0]! * 60 : randomBetween(-30, 30), -20, row * 0.06);
      }
  }

  private fall(dt: number): void {
    const { yard } = this;
    if (this.startled && (this.startled.age += dt) > LEAP.time) this.startled = null;
    for (const can of this.cans) {
      if (!can.isFalling || (can.wait -= dt) > 0) continue;
      can.vy += 620 * dt;
      can.x += can.vx * dt;
      can.y += can.vy * dt;
      can.angle += can.spin * dt;
      // Elle rebondit une fois dans l'herbe, puis s'efface.
      if (can.landed > 0) can.landed += dt;
      else if (can.vy > 0 && can.y > yard + (can.column % 3) * 5) Object.assign(can, { landed: dt, vy: -can.vy * 0.32, vx: can.vx * 0.5, spin: can.spin * 0.5 });
    }
    this.cans = this.cans.filter(({ landed }) => landed < LYING);
  }

  private settle(felled: number): void {
    this.shot = null;
    if (this.cans.length > 0) {
      this.strikes = 0;
      return;
    }
    const at = { x: this.stage.width / 2, y: this.ledge - 40 };
    const isStrike = felled >= this.pile;
    this.win(CLEARED, at, isStrike ? 'Strike !' : 'Tout est tombé !');
    if (isStrike) {
      this.strikes++;
      this.achieve('strike');
      if (this.strikes >= 3) this.achieve('master');
      this.balls++;
      this.effects.say('+1 balle', '#c4f0b0', 18, { x: at.x, y: at.y + 34 });
    }
    this.play('fanfare', 1.3, 0.6);
    this.fresh = 0.7;
  }

  // ── Dessin ─────────────────────────────────────────────────────────────────

  protected paint(): void {
    const { stage, ledge, rest, shot } = this;
    const { width } = stage;
    this.backdrop('clearing', (still) => this.setClearing(still));
    const x = Math.round(width / 2 + this.slide);
    // L'ombre de l'étagère au sol, puis l'étagère pendue à la poutre.
    stage.fill('rgb(29 20 51 / 22%)', { x: x - 88, y: this.yard - 3, width: 190, height: 7 });
    for (const dx of [-85, 85]) stage.pave(this.def('rope'), { x: x + dx - 3, y: this.beam + 13, width: 6, height: ledge - this.beam - 13 });
    this.prop('shelf', x, ledge + 20);
    const side = clamp(width / 2 - 88, 26, 130);
    this.watch(this.host, side, rest.y + 22, shot !== null && shot.felled > 2, { facing: FACING.right });
    this.watch(this.friend, width - side, rest.y + 22, shot !== null && shot.felled > 2, { facing: 5 });
    if (this.fresh <= 0) for (const can of [...this.cans].sort((a, b) => a.row - b.row)) this.drawCan(can);
    this.drawStartled();
    this.drawSling(rest);
    if (this.grip && this.pull.y > 4) this.drawAim();
    if (this.sighted !== null) this.drawSight(this.mire);
    if (shot && shot.age < FLIGHT + 0.25) this.drawShot(shot);
  }

  /** Haut de la poutre, et là où ce qui tombe touche l'herbe. */
  private get beam(): number {
    return Math.max(TOP - 4, this.ledge - 168);
  }

  private get yard(): number {
    return Math.min(this.ledge + 84, this.rest.y - 6);
  }

  /** Un coin de pré à la lisière du bois : un portique de rondins, et la terre battue d'où l'on tire. */
  private setClearing(still: Stage): void {
    const { beam, yard, rest } = this;
    const { width, height } = still;
    const half = Math.min(width / 2 - 12, 150);
    const edge = Math.min(beam + 112, yard - 46);
    this.meadow(still, edge, [], [[0, width / 2 - half - 6], [width / 2 + half + 6, width]]);
    const dirt = still.clearing(width + 40, height - rest.y + 34);
    still.image(dirt, width / 2, height + 26);
    const feet = yard - 8;
    still.dress([
      this.decor('hay_bale', width / 2 - half + 34, feet - 6), this.decor('planter', width / 2 + half - 32, feet - 4),
      this.decor('decor_flower', width / 2 - 34, feet - 12, 1), this.decor('decor_flower', width / 2 + 28, feet - 4, 3), this.decor('decor_flower', width / 2 + 66, edge + 22, 0),
      ...(width > 380 ? [this.decor('lantern', 46, feet + 4), this.decor('bush', 22, feet + 34), this.decor('stone', width - 52, feet), this.decor('bush', width - 20, feet + 30)] : []),
    ]);
    this.gantry(still, width / 2 - half, width / 2 + half, beam, feet);
    this.pennants(still, width / 2 - half + 8, width / 2 + half - 8, beam + 13);
  }

  private drawCan(can: Can): void {
    const { stage } = this;
    const { x, y } = can.isFalling && can.wait <= 0 ? can : this.standing(can);
    if (can.kind === TRAP) {
      const species = this.species('sursaut');
      this.prop('crate', x, y + 7, { angle: can.angle, pivot: 0.5, alpha: Math.min(1, (LYING - can.landed) * 5) });
      if (species && !can.isFalling) stage.creature({ species, variant: false, x, y: y - 3, time: this.time + can.column, scale: 1 });
      return;
    }
    this.prop('can', x, y + 7, { cell: can.kind, angle: can.angle, pivot: 0.5, alpha: Math.min(1, (LYING - can.landed) * 5) });
    if (can.kind === GOLDEN) this.glitter({ x: x - 11, y: y - 25, width: 22, height: 24 }, can.row);
  }

  /** Un seul bond, de côté, et elle est derrière le bois. */
  private drawStartled(): void {
    const species = this.startled && this.species('sursaut');
    if (!this.startled || !species) return;
    const { x, y, age } = this.startled;
    const [t, way] = [age / LEAP.time, x < this.stage.width / 2 ? -1 : 1];
    this.stage.creature({ species, variant: false, x: x + way * t * LEAP.far, y, z: Math.sin(t * Math.PI) * LEAP.high + t * 12, state: 'happy', facing: way > 0 ? FACING.right : FACING.left, time: 0.09, alpha: Math.min(1, (1 - t) * 5) });
  }

  private drawSling(rest: Point): void {
    const { stage, pull } = this;
    const at = { x: rest.x - pull.x * 0.7, y: rest.y + pull.y * 0.5 };
    this.prop('sling', rest.x, rest.y + 66);
    if (this.balls === 0 || this.shot) return;
    // Deux lanières qui s'affinent en se tendant, puis la poche et la balle.
    const girth = pull.y > 40 ? 3 : 4;
    for (const [color, extra] of [['#4a1a30', 2], ['#d9545c', 0]] as const)
      for (const dx of [-26, 26])
        for (let i = 0; i <= 24; i++) stage.speck(color, lerp(rest.x + dx, at.x + Math.sign(dx) * 9, i / 24), lerp(rest.y + 7, at.y + 5, i / 24), girth + extra);
    this.prop('softball', at.x, at.y + 13);
    this.prop('pouch', at.x, at.y + 20);
  }

  private drawSight({ x, y }: Point): void {
    const { stage } = this;
    for (const [color, size] of [['#3b2742', 6], ['#fff6cd', 4]] as const) for (let i = 0; i < 8; i++) stage.speck(color, x + Math.cos((i / 8) * Math.PI * 2) * 13, y + Math.sin((i / 8) * Math.PI * 2) * 13, size);
    stage.speck('#ec6b5e', x, y, 5);
  }

  private drawAim(): void {
    const { stage, aim, rest, pull } = this;
    const from = { x: rest.x - pull.x * 0.7, y: rest.y + pull.y * 0.5 };
    for (let i = 1; i <= 9; i++) {
      const at = this.pathOf(from, aim, (i / 9) * (this.shelf < 2 ? 1 : 0.72));
      stage.speck('#3b2742', at.x, at.y, 6 - i * 0.3);
      stage.speck('#fff6cd', at.x, at.y, 4 - i * 0.2);
    }
  }

  private pathOf(from: Point, to: Point, t: number): Point {
    return { x: lerp(from.x, to.x, t), y: lerp(from.y, to.y, t) - Math.sin(t * Math.PI) * 26 };
  }

  private drawShot({ from, to, age }: NonNullable<CanKnock['shot']>): void {
    const t = age / FLIGHT;
    const at = t <= 1 ? this.pathOf(from, to, t) : { x: to.x, y: to.y + (age - FLIGHT) * 260 };
    this.prop('softball', at.x, at.y + 10, { scale: lerp(1, 0.62, Math.min(1, t)), angle: age * 14, pivot: 0.5, alpha: t <= 1 ? 1 : Math.max(0, 1 - (age - FLIGHT) * 4) });
  }
}
