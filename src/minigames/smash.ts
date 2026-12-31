import { chance, clamp, damp, pick } from '../core/math';
import { plural } from '../core/text';
import type { Direction, ItemDef, Medal, Point } from '../core/types';
import { CONFETTI, DUST, GRIT, paintCliff, type Scale } from './alps';
import { Effects } from './effects';
import { aim, decorOf, drawFinale, drawSignal, FINALE, judge, READY_TIME, tierOf, type Minigame, type MinigameSetup, type Outcome } from './minigame';
import { FACING, type Prop, type Stage } from './stage';

const GAME_TIME = 42;
/** Écart entre deux couloirs, et largeur du ravin. */
const LANE = 60;
const GULLY = 196;
/** Marges autour du bon moment, en secondes. */
const PERFECT = 0.095;
const GOOD = 0.21;
/** Rochers de suite pour que chacun compte double, puis triple. */
const SERIES = [8, 20] as const;
const PARTY_TIME = 1.8;
const STUN_TIME = 0.75;
/** Un coup dans le vide l'emporte : le temps de se remettre en place. */
const SLIP_TIME = 0.32;
/** Part des géodes dans l'éboulement final. */
const VEIN = 0.55;
const PRICKLY = 'bogue';
/** Ses piquants, et ce que l'on en garde dans la patte. */
const SPINES = ['#4b2f22', '#7a4a2c', '#b9783f', '#f4dcae'];
/** Par palier : l'écart entre deux rochers au départ et à la fin, leur descente en secondes, et la part de chaque surprise. */
const TIERS = [
  { gap: [0.98, 0.62], fall: 1.9, slate: 0.12, prickly: 0, twin: 0 },
  { gap: [0.84, 0.5], fall: 1.6, slate: 0.18, prickly: 0.1, twin: 0.06 },
  { gap: [0.72, 0.4], fall: 1.35, slate: 0.2, prickly: 0.18, twin: 0.16 },
] as const;
const MEDAL_AT: readonly Scale[] = [
  [['gold', 210], ['silver', 115], ['bronze', 45]],
  [['gold', 260], ['silver', 145], ['bronze', 60]],
  [['gold', 300], ['silver', 170], ['bronze', 70]],
];
/** Les rochers, dans l'ordre de leur planche : six positions chacun. */
const KINDS = {
  stone: { sheet: 0, points: 1, colors: GRIT },
  slate: { sheet: 1, points: 2, colors: ['#8a89a2', '#4b4866', '#d6d9dc'] },
  geode: { sheet: 2, points: 5, colors: ['#cbb0f0', '#fff3b8', '#94c8f3', '#ffffff'] },
} as const;

type Lane = 0 | 1 | 2;
interface Boulder {
  kind: keyof typeof KINDS | 'prickly';
  lane: Lane;
  /** Quand il passe sur la ligne. */
  due: number;
  /** Une ardoise fendue rebondit une fois : depuis quand. */
  rebound: number | null;
  /** Coups encore nécessaires. */
  left: number;
  state: 'coming' | 'gone' | 'broken';
}
interface Flash extends Point {
  age: number;
}

/** Des rochers dévalent la pente : on les casse un à un, pile quand ils passent sur la ligne de craie. */
export class RockSmash implements Minigame {
  readonly showsCursor = true;
  outcome: Outcome | null = null;
  private time = 0;
  private points = 0;
  private broken = 0;
  private series = 0;
  private best = 0;
  private endedAt: number | null = null;
  private stunned = 0;
  private slipped = 0;
  private lane: Lane = 1;
  private x = 0;
  private sinceHit = 9;
  private rocks: Boulder[] = [];
  private flashes: Flash[] = [];
  private nextDue: number;
  private count = 0;
  private lastLane: Lane = 1;
  private readonly tier: (typeof TIERS)[number];
  private readonly scale: Scale;
  private readonly effects: Effects;
  private readonly boulders: ItemDef | undefined;
  private readonly pow: ItemDef | undefined;
  private readonly mark: ItemDef | undefined;

  constructor(private readonly setup: MinigameSetup) {
    const tier = tierOf(setup.difficulty);
    this.tier = TIERS[tier];
    this.scale = MEDAL_AT[tier]!;
    this.effects = new Effects(setup.stage, { gravity: 420, lift: 110, life: [0.35, 0.8], last: 0.8, above: 34, rise: 30, ceiling: 46 });
    this.boulders = decorOf(setup.content, 'smash_rocks');
    this.pow = decorOf(setup.content, 'play_pow');
    this.mark = decorOf(setup.content, 'smash_mark');
    this.nextDue = READY_TIME + this.tier.fall * 0.8;
  }

  get hint(): string {
    if (this.endedAt !== null) return 'Terminé !';
    if (this.stunned > 0) return 'Aïe, ça pique ! Laissez passer les hérissons.';
    if (this.broken < 4) return 'Touchez le couloir quand le rocher entre dans le cercle';
    if (this.isRush) return 'Des géodes à la pelle : cassez tout !';
    if (this.multiplier > 1) return `Chaque rocher compte ${this.multiplier === 2 ? 'double' : 'triple'} !`;
    return this.tier.prickly > 0 ? 'Cassez les rochers, laissez passer les hérissons' : 'Un rocher fendu demande deux coups';
  }

  get score(): string {
    return `${plural(this.points, 'point')} · ${Math.ceil(clamp(GAME_TIME + READY_TIME - this.time, 0, GAME_TIME))} s\n${aim(this.scale, this.points)}`;
  }

  private get left(): number {
    return GAME_TIME + READY_TIME - this.time;
  }
  private get isRush(): boolean {
    return this.endedAt === null && this.left < FINALE;
  }
  private get multiplier(): number {
    return 1 + SERIES.filter((needed) => this.series >= needed).length;
  }

  /** La ligne de craie, et la paroi d'où ils tombent. */
  private get strikeY(): number {
    return Math.round(this.setup.stage.height * 0.74);
  }
  private get wall(): { top: number; foot: number } {
    const top = Math.round(this.setup.stage.height * 0.2);
    return { top, foot: top + clamp(Math.round(this.setup.stage.height * 0.17), 44, 72) };
  }
  private laneX(lane: number): number {
    return Math.round(this.setup.stage.width / 2 + (lane - 1) * LANE);
  }

  // ── Commandes ──────────────────────────────────────────────────────────────

  press({ x }: Point): void {
    this.hit(this.laneAt(x));
  }

  /** À la souris, il se place sous le curseur sans attendre le clic. */
  move({ x }: Point, isTouch = false): void {
    if (!isTouch && this.canAct) this.lane = this.laneAt(x);
  }

  /** Une flèche le décale d'un seul couloir, et il frappe en arrivant si un rocher y passe ; contre le bord, ou de haut en bas, il frappe sur place. */
  tap(side: Direction): void {
    const lane = clamp(this.lane + (side === 'left' ? -1 : side === 'right' ? 1 : 0), 0, 2) as Lane;
    const rock = this.nearest(lane);
    if (lane === this.lane || (rock && rock.kind !== 'prickly' && Math.abs(rock.due - this.time) <= GOOD)) this.hit(lane);
    else if (this.canAct) this.lane = lane;
  }

  strike(): void {
    this.hit(this.lane);
  }

  private get canAct(): boolean {
    return this.endedAt === null && this.stunned <= 0 && this.slipped <= 0;
  }
  private laneAt(x: number): Lane {
    return clamp(Math.round((x - this.setup.stage.width / 2) / LANE) + 1, 0, 2) as Lane;
  }
  private nearest(lane: Lane): Boulder | undefined {
    return this.rocks.filter((one) => one.lane === lane && one.state === 'coming').sort((a, b) => Math.abs(a.due - this.time) - Math.abs(b.due - this.time))[0];
  }

  private hit(lane: Lane): void {
    if (!this.canAct || this.time < READY_TIME * 0.6) return;
    this.lane = lane;
    this.sinceHit = 0;
    const gap = (rock: Boulder): number => Math.abs(rock.due - this.time);
    const rock = this.nearest(lane);
    const at = { x: this.laneX(lane), y: this.strikeY };
    if (!rock || gap(rock) > GOOD) {
      this.slipped = SLIP_TIME;
      this.effects.burst(DUST, at, 6, 60);
      this.setup.play('drop', 1.3, 0.3);
      return;
    }
    if (rock.kind === 'prickly') return this.prick(rock, at);
    const isPerfect = gap(rock) <= PERFECT;
    this.flashes.push({ ...at, age: 0 });
    rock.left--;
    if (rock.left > 0) {
      // Fendu, il repart en l'air et retombe juste un temps plus tard.
      rock.rebound = this.time;
      rock.due = this.time + this.gap;
      this.effects.burst(KINDS.slate.colors, at, 8, 110);
      this.effects.say('Encore !', '#dfe8ff', 18, at);
      this.setup.play('drop', 0.8, 0.8);
      return;
    }
    rock.state = 'broken';
    this.broken++;
    this.series++;
    this.best = Math.max(this.best, this.series);
    const { points, colors } = KINDS[rock.kind];
    const gain = (points + (isPerfect ? 2 : 0)) * this.multiplier;
    this.points += gain;
    this.effects.burst(colors, at, isPerfect ? 24 : 14, isPerfect ? 210 : 150);
    this.effects.burst(DUST, at, 6, 80);
    this.effects.say(isPerfect ? `Parfait ! +${gain}` : `+${gain}`, isPerfect ? '#ffe873' : '#fffdf5', rock.kind === 'geode' ? 28 : isPerfect ? 22 : 18, at);
    if (SERIES.some((needed) => needed === this.series)) this.effects.say(this.multiplier === 2 ? 'Points doublés !' : 'Points triplés !', '#ff9ec8', 26, { x: this.setup.stage.width / 2, y: this.strikeY - 78 });
    this.setup.play('drop', isPerfect ? 0.65 : 0.8, 1);
    this.setup.play('pickup', 0.9 + Math.min(this.series, 24) * 0.03, isPerfect ? 0.8 : 0.45);
  }

  /** Il s'est piqué sur un hérisson, qui continue sa route sans se réveiller. */
  private prick(rock: Boulder, at: Point): void {
    rock.state = 'gone';
    this.series = 0;
    this.stunned = STUN_TIME;
    this.effects.burst(SPINES, at, 26, 210);
    this.effects.say('Aïe !', '#ffb0a0', 26, at);
    this.setup.play('boing', 1.5, 0.8);
  }

  // ── Déroulé ────────────────────────────────────────────────────────────────

  private get progress(): number {
    return clamp((this.time - READY_TIME) / GAME_TIME, 0, 1);
  }
  private get gap(): number {
    const [slow, fast] = this.tier.gap;
    return slow + (fast - slow) * this.progress;
  }

  update(dt: number): void {
    this.time += dt;
    this.sinceHit += dt;
    this.stunned = Math.max(0, this.stunned - dt);
    this.slipped = Math.max(0, this.slipped - dt);
    this.x = damp(this.x, (this.lane - 1) * LANE, 22, dt);
    this.effects.update(dt);
    for (const flash of this.flashes) flash.age += dt;
    this.flashes = this.flashes.filter(({ age }) => age < 0.14);
    const end = READY_TIME + GAME_TIME;
    while (this.nextDue < Math.min(this.time + this.tier.fall + 0.6, end - 0.3)) this.send();
    for (const rock of this.rocks) {
      if (rock.state !== 'coming' || this.time < rock.due + GOOD) continue;
      rock.state = 'gone';
      if (rock.kind === 'prickly') continue;
      if (this.series >= SERIES[0]) this.effects.say('Série perdue', '#ffd0c4', 18, { x: this.laneX(rock.lane), y: this.strikeY });
      this.series = 0;
    }
    this.rocks = this.rocks.filter((rock) => rock.state !== 'broken' && this.time < rock.due + 1);
    if (this.endedAt === null && this.time >= end) {
      this.endedAt = this.time;
      this.effects.burst(CONFETTI, { x: this.setup.stage.width / 2, y: this.strikeY - 60 }, 34, 190);
      this.setup.play(judge(this.scale, this.points).medal ? 'fanfare' : 'pet', 1, 0.8);
    } else if (this.endedAt !== null && this.time > this.endedAt + PARTY_TIME) this.finish();
  }

  /** Un rocher de plus, rarement deux fois de suite dans le même couloir. */
  private send(): void {
    const { tier, gap } = this;
    const lanes = ([0, 1, 2] as const).filter((lane) => lane !== this.lastLane || chance(0.25));
    const lane = pick(lanes)!;
    this.count++;
    const isWarm = this.count > 5;
    const isVein = this.nextDue > READY_TIME + GAME_TIME - FINALE + 0.6;
    const kind = isVein ? (chance(VEIN) ? 'geode' : 'stone') : this.count % 11 === 0 ? 'geode' : isWarm && chance(tier.prickly) ? 'prickly' : isWarm && chance(tier.slate) ? 'slate' : 'stone';
    const rock = (one: Boulder['kind'], at: Lane): void => void this.rocks.push({ kind: one, lane: at, due: this.nextDue, rebound: null, left: one === 'slate' ? 2 : 1, state: 'coming' });
    rock(kind, lane);
    if (isWarm && kind === 'stone' && chance(tier.twin)) rock(!isVein && tier.prickly > 0 && chance(0.4) ? 'prickly' : 'stone', ((lane + pick([1, 2])!) % 3) as Lane);
    this.lastLane = lane;
    // Une ardoise retombe un temps plus tard : la place reste libre.
    this.nextDue += gap * (kind === 'slate' ? 2 : 1);
  }

  get award(): Medal | null {
    return judge(this.scale, this.points).medal;
  }

  private finish(): void {
    const { nickname } = this.setup.wild.record;
    const { medal, advice } = judge(this.scale, this.points);
    this.outcome = { medal, summary: `${plural(this.points, 'point')}, ${plural(this.broken, 'rocher')} en miettes et une série de ${this.best}.${medal ? ` ${nickname} n’a plus une pierre à casser !` : ''}${advice}` };
  }

  // ── Dessin ─────────────────────────────────────────────────────────────────

  draw(): void {
    const { stage } = this.setup;
    const { width, height } = stage;
    stage.still('scene', (still) => this.paintScene(still));
    this.drawMarks();
    const order = this.rocks.filter(({ state }) => state !== 'broken').map((rock) => ({ rock, place: this.placeOf(rock) })).sort((a, b) => a.place.y - b.place.y);
    for (const { rock, place } of order) if (place.y <= this.strikeY + 14) this.drawRock(rock, place);
    this.drawWild();
    for (const { rock, place } of order) if (place.y > this.strikeY + 14) this.drawRock(rock, place);
    for (const { x, y, age } of this.flashes) stage.item(this.pow, x, y + 18, { alpha: 1 - Math.max(0, age) / 0.16, scale: age < 0 ? 2 : 1 });
    this.effects.drawSpecks();
    this.effects.drawShouts();
    if (this.multiplier > 1 && this.endedAt === null) stage.text(`×${this.multiplier}`, width / 2, height * 0.93, { size: 26, color: this.multiplier === 3 ? '#ff9ec8' : '#ffe873' });
    drawSignal(stage, this.time, height * 0.4);
    if (this.isRush) drawFinale(stage, this.left, 'Un filon de géodes !', height * 0.4);
    if (this.endedAt !== null) stage.text('Terminé !', width / 2, height * 0.4, { size: 36, color: '#ffe873' });
  }

  /** Où en est un rocher : il roule sur le plateau, tombe de la paroi, rebondit, puis dévale le ravin. */
  private placeOf({ due, lane, rebound }: Boulder): Point & { z: number; run: number } {
    const { strikeY, wall, time } = this;
    const x = this.laneX(lane);
    if (rebound !== null && time < due) {
      const p = (time - rebound) / (due - rebound);
      return { x, y: strikeY - Math.sin(p * Math.PI) * 34, z: Math.sin(p * Math.PI) * 54, run: -p * 60 };
    }
    const p = 1 - (due - time) / this.tier.fall;
    // Le premier quart sur le plateau et dans le vide, le reste dans le ravin.
    const [edge, landing] = [0.16, 0.34];
    if (p < edge) return { x, y: wall.top - 6 - (1 - p / edge) * 40, z: 0, run: p * 260 };
    if (p < landing) {
      const f = (p - edge) / (landing - edge);
      return { x, y: wall.top - 6 + (wall.foot + 12 - wall.top + 6) * f ** 1.7, z: 0, run: p * 260 };
    }
    const roll = (p - landing) / (1 - landing);
    const y = wall.foot + 12 + (strikeY - wall.foot - 12) * roll;
    return { x, y, z: Math.abs(Math.sin(roll * Math.PI * 2.5)) * 15 * (1 - Math.min(1, roll)), run: p * 260 };
  }

  private drawRock({ kind, state }: Boulder, { x, y, z, run }: ReturnType<RockSmash['placeOf']>): void {
    const { stage, content } = this.setup;
    if (y > stage.height + 50 || y < this.wall.top - 40) return;
    if (y > this.wall.foot) stage.shadow(x, y + 4, clamp(17 - z * 0.12, 8, 17));
    if (kind === 'prickly') {
      const species = content.species.get(PRICKLY);
      // Roulé en boule, il montre tour à tour son nez, puis ses piquants à l'envers.
      const isOver = Math.floor(run / 13) % 2 !== 0;
      if (species) stage.creature({ species, variant: false, x, y: y + 8, z, state: 'sleep', facing: isOver ? FACING.up : FACING.down, time: 0, roll: isOver ? 2 : 0 });
      return;
    }
    const cell = KINDS[kind].sheet * 6 + (((Math.floor(run / 9) % 6) + 6) % 6);
    stage.item(this.boulders, x, y + 9 - z, { cell, alpha: state === 'gone' ? 0.75 : 1 });
    if (state === 'coming' && chance(0.2) && y > this.wall.foot + 20 && z < 3) this.effects.add({ color: pick(DUST)!, x: x + (Math.random() - 0.5) * 24, y: y + 6, vx: 0, vy: -14, life: 0.3 });
  }

  /** Un cercle de galets par couloir, qui s'illumine au bon moment ; quand c'est facile, un second se referme avec le rocher. */
  private drawMarks(): void {
    const { stage } = this.setup;
    for (const lane of [0, 1, 2] as const) {
      const [x, y] = [this.laneX(lane), this.strikeY + 4];
      const next = this.rocks.filter((rock) => rock.lane === lane && rock.state === 'coming').sort((a, b) => a.due - b.due)[0];
      const wait = next ? next.due - this.time : 9;
      const isNow = Math.abs(wait) < PERFECT && next!.kind !== 'prickly';
      stage.item(this.mark, x, y + 21, { cell: isNow ? 1 : 0 });
      if (next && next.kind !== 'prickly' && wait > 0 && wait < 0.7 && this.tier.prickly < 0.15) this.ring(x, y, 25 + wait * 42, 2, `rgb(255 232 115 / ${Math.round((1 - wait / 0.7) * 90)}%)`);
    }
  }

  private ring(x: number, y: number, radius: number, thick: number, color: string): void {
    const path = new Path2D();
    path.ellipse(x, y, radius, radius * 0.56, 0, 0, Math.PI * 2);
    path.ellipse(x, y, radius - thick, (radius - thick) * 0.56 - 0.4, 0, Math.PI * 2, 0, true);
    this.setup.stage.fill(color, path);
  }

  /** Il saute d'un couloir à l'autre, et cogne tête baissée. */
  private drawWild(): void {
    const { stage, wild } = this.setup;
    const x = stage.width / 2 + this.x;
    const y = this.strikeY + 34;
    const away = Math.abs(this.x - (this.lane - 1) * LANE);
    const isDone = this.endedAt !== null;
    const lunge = this.sinceHit < 0.16 ? Math.sin((this.sinceHit / 0.16) * Math.PI) * 15 : 0;
    const z = isDone ? Math.abs(Math.sin(this.time * 7)) * 10 : Math.min(14, away * 0.5);
    stage.shadow(x, y, 11);
    stage.creature({ species: wild.species, variant: wild.record.variant, x, y: y - lunge, z, state: isDone && this.award ? 'happy' : 'walk', facing: isDone ? FACING.down : FACING.up, time: this.time * (isDone ? 1 : 1.3), angle: this.stunned > 0 ? Math.sin(this.time * 30) * 0.18 : Math.sin((this.slipped / SLIP_TIME) * Math.PI) * 0.3 });
    if (this.stunned > 0) for (let i = 0; i < 3; i++) stage.speck('#ffe873', x + Math.cos(this.time * 8 + i * 2.1) * 13, y - 34 + Math.sin(this.time * 8 + i * 2.1) * 4, 3);
  }

  /** Le plateau d'où tout tombe, la paroi, et le ravin de graviers entre ses rochers. */
  private paintScene(still: Stage): void {
    const { content } = this.setup;
    const { width, height } = still;
    const { top, foot } = this.wall;
    const middle = Math.round(width / 2);
    const decor = (id: string, x: number, y: number, cell = 0): Prop => ({ def: decorOf(content, id), x: Math.round(x), y: Math.round(y), cell });
    still.ground();
    still.road(middle, GULLY, 0);
    // Des couloirs creusés par le passage des pierres, d'un bout à l'autre ; la paroi les coupe.
    for (const lane of [0, 1, 2]) still.pave(decorOf(content, 'smash_rut'), { x: this.laneX(lane) - 23, y: -lane * 37, width: 46, height: height + lane * 37 });
    paintCliff(still, decorOf(content, 'alp_wall'), { x: 0, y: top, width, height: foot - top });
    const side = GULLY / 2;
    const back = [decor('pine', middle - side - 14, top - 8), decor('alp_rock_small', middle + side + 8, top - 10), decor('pine', middle + side + 40, top - 4), decor('alp_flowers', middle - side - 48, top - 12, 1)].filter(({ x }) => x > -10 && x < width + 10);
    still.dress(back);
    const props = [decor('alp_rock_small', middle - side - 2, foot + 30), decor('alp_rock_small', middle + side + 2, foot + 62), decor('alp_flowers', middle - side - 12, height * 0.62, 2), decor('alp_flowers', middle + side + 14, height * 0.84, 0), decor('alp_rock_small', middle - side - 4, height * 0.9)];
    if (width > 330) props.push(decor('pine', middle - side - 46, height * 0.62), decor('alp_rock_big', middle + side + 52, height * 0.66), decor('pine', middle + side + 40, height * 0.94), decor('alp_cairn', middle - side - 40, height * 0.93));
    if (width > 560) props.push(decor('alp_spire', middle - side - 128, height * 0.72), decor('pine', middle + side + 130, height * 0.6), decor('alp_bell', middle + side + 128, height * 0.9), decor('alp_flowers', middle - side - 100, height * 0.88, 3), decor('pine', middle - side - 176, height * 0.98));
    still.dress(props.sort((a, b) => a.y - b.y));
  }
}
