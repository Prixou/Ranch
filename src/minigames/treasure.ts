import { pmdDirectionFromVector } from '../assets/pmd';
import { chance, clamp, distance, lerp, pick, randomBetween, TAU } from '../core/math';
import { enumerate, plural } from '../core/text';
import type { ItemDef, Medal, Point, Rect } from '../core/types';
import { decorOf, tierOf, type Minigame, type MinigameSetup, type Outcome, type Player } from './minigame';
import { FACING, type Prop } from './stage';
import { TreasureScene, type Stand } from './treasureScene';

/** Trésors à déterrer, et ce qu'il en faut pour chaque médaille. */
const GOAL = 6;
const GOLD = 5;
const SILVER = 3;
const BRONZE = 1;
/** Ce que change chaque palier : coups de pelle, parcelles balayées, rochers en plus, taille des parcelles, portée et fiabilité du flair, temps entre deux vagues. */
export interface Tier {
  strokes: number;
  swept: readonly PlotKind[];
  rocks: number;
  area: number;
  nose: number;
  error: number;
  calm: number;
}
const TIERS: readonly [Tier, Tier, Tier] = [
  { strokes: 17, swept: ['sweep'], rocks: 0, area: 1, nose: 1, error: 1, calm: 7.6 },
  { strokes: 14, swept: ['sweep', 'pair'], rocks: 3, area: 1.12, nose: 0.9, error: 1.4, calm: 6.6 },
  { strokes: 12, swept: ['rocks', 'sweep', 'pair', 'chest'], rocks: 5, area: 1.2, nose: 0.82, error: 1.8, calm: 5.4 },
];
/** Un trésor trouvé en si peu de coups en rend un. */
const KEEN = 2;
/** Creuser à cette distance d'un trésor suffit, en pixels ; le coffre est plus gros. */
export const FOUND = 18;
const CHEST_FOUND = 23;

export interface Clue {
  /** Ce trou est à moins de tant de pixels du trésor. */
  within: number;
  label: string;
  color: string;
  hint: string;
  /** Pas qu'il fait vers le trésor, et de combien il peut se tromper de direction, en radians. */
  steps: number;
  error: number;
}

/** Du plus loin au plus près : même ordre que les fanions. */
export const CLUES: readonly Clue[] = [
  { within: Infinity, label: 'Froid…', color: '#b9e4ff', hint: 'Froid : cherchez plus loin', steps: 0, error: 0 },
  { within: 132, label: 'Tiède', color: '#ffe873', hint: 'Tiède : il flaire quelque chose', steps: 3, error: 0.6 },
  { within: 82, label: 'Tu chauffes !', color: '#ffb35c', hint: 'Suivez ses pas !', steps: 4, error: 0.26 },
  { within: 43, label: 'Tu brûles !', color: '#ff8379', hint: 'C’est tout près, suivez ses pas !', steps: 4, error: 0.1 },
];
const BURNING = CLUES.length - 1;
/** À deux, leurs pistes se croisent sur le trésor : on creuse donc moins. Et la distance d'où part la seconde, en pixels. */
const DUO_FEWER = 2;
const CROSSING: readonly [number, number] = [52, 92];

/** Petites trouvailles, dans l'ordre de leur planche. */
const FINDS = ['un coquillage nacré', 'une étoile dorée', 'une perle', 'une bague', 'une pièce ancienne', 'une bouteille à la mer', 'une boussole', 'une clé dorée', 'une couronne', 'un rubis'];
const CHEST = FINDS.length;
export const nameOf = (find: number): string => FINDS[find] ?? 'un coffre plein d’or';

/** Chaque parcelle a sa difficulté ; la dernière cache toujours le coffre. */
export type PlotKind = 'plain' | 'rocks' | 'sweep' | 'pair' | 'chest';
const AREA: Record<PlotKind, number> = { plain: 25_000, rocks: 32_000, sweep: 32_000, pair: 44_000, chest: 50_000 };
const ROCKS: Record<PlotKind, number> = { plain: 0, rocks: 5, sweep: 0, pair: 2, chest: 3 };
const ROCK = { width: 18, height: 12 };
export const MARGIN = 15;
/** Il attend à l'entrée de la parcelle, à gauche de la corde. */
export const DOORSTEP = -26;

/** Une vague (ou un coup de vent) efface tout, de temps en temps (voir `calm`). */
const SWEEP = { warning: 1.4, rise: 0.75, hold: 0.12, fall: 1.15 };

const STRIKE_TIME = 0.24;
const PRIZE_TIME = 1.35;
const WALK_TIME = 1.25;
const LOST_TIME = 2.6;
const PARTY_TIME = 1.9;
const BANNER_TIME = 2.2;
/** Coups à donner pour ouvrir le coffre. */
const PRIES = 5;
/** Un pas tous les tant de pixels, et allures du sauvage. */
const STRIDE = 9;
export const RUN = 175;
const TROT = 70;
/** Côté d'une case du plateau aux trésors. */
export const SLOT = 21;
/** Taille des petits refus (« Trop dur ! »). */
const REFUSAL = 13;
const SPARKLES = ['#ffe873', '#fffdf5', '#ffba52'];

type Phase = 'digging' | 'striking' | 'prize' | 'opening' | 'walking' | 'lost' | 'over';

interface Print extends Point {
  angle: number;
  /** Celle du second, d'une autre couleur : on voit quelles traces vont ensemble. */
  isSecond: boolean;
}

/** Positions en pixels depuis le coin de la parcelle. */
export interface Hole extends Point {
  clue: number;
  age: number;
  prints: Print[];
}

export interface Buried extends Point {
  find: number;
  isFound: boolean;
}

export interface Plot {
  kind: PlotKind;
  /** Place le long de la plage. */
  rank: number;
  width: number;
  height: number;
  treasures: Buried[];
  rocks: Point[];
  holes: Hole[];
  /** Coups donnés depuis la dernière trouvaille. */
  strokes: number;
}

/** Ce que le sauvage s'apprête à faire : aller quelque part, ou rester un moment. */
interface Errand {
  to?: Point;
  speed?: number;
  pause?: number;
  /** Trou d'où il part sur la piste, en laissant ses traces. */
  trail?: Hole;
  mood?: 'sniff' | 'puzzled' | 'eager' | 'happy';
  heading?: number;
}

/** Le sauvage, ou l'un des deux ; placé lui aussi depuis le coin de la parcelle. */
export interface Sniffer extends Point {
  player: Player;
  /** L'écart avec l'autre, quand ils attendent ensemble. */
  apart: number;
  facing: number;
  errands: Errand[];
  waited: number;
  walked: number;
  isMoving: boolean;
}

/** Chasse au trésor : on creuse, le fanion dit si l'on chauffe, et le sauvage flaire la piste. */
export class TreasureHunt implements Minigame {
  outcome: Outcome | null = null;
  protected time = 0;
  protected phase: Phase = 'digging';
  protected phaseTime = 0;
  protected readonly plots: Plot[];
  protected rank = 0;
  protected strokes: number;
  protected readonly found: number[] = [];
  /** Endroit que la pelle est en train de creuser. */
  protected spot: Point = { x: 0, y: 0 };
  protected prize: { find: number; from: Point } | null = null;
  protected pries = 0;
  protected shake = 0;
  /** Depuis la dernière vague. */
  protected sweepClock = 0;
  protected readonly sniffers: Sniffer[];
  protected specks: { x: number; y: number; vx: number; vy: number; age: number; life: number; color: string; size: number }[] = [];
  protected pops: { text: string; color: string; x: number; y: number; age: number; size: number; row: number }[] = [];
  /** La souris, où flotte la pelle ; `null` au doigt. */
  protected aim: Point | null = null;
  protected banner = 0;
  protected hintText = 'Touchez le sol pour creuser';
  protected readonly scene: TreasureScene;
  protected readonly tier: Tier;
  protected readonly art: Record<'shovel' | 'hole' | 'flags' | 'peg' | 'finds' | 'chest' | 'rock' | 'tray', ItemDef | undefined>;

  constructor(protected readonly setup: MinigameSetup) {
    const { content } = setup;
    this.tier = TIERS[tierOf(setup.difficulty)];
    this.scene = new TreasureScene(setup);
    this.strokes = this.tier.strokes - (setup.mate ? DUO_FEWER : 0);
    const finds = FINDS.map((_, i) => i).sort(() => Math.random() - 0.5);
    this.plots = this.route.map((kind, rank) => this.layOut(kind, rank, finds));
    const y = this.plot.height / 2;
    this.sniffers = [setup.wild, ...(setup.mate ? [setup.mate] : [])].map((player, i) => {
      const apart = setup.mate ? (i === 0 ? -17 : 17) : 0;
      return { player, apart, x: DOORSTEP - 60, y: y + apart, facing: FACING.right, errands: [{ to: { x: DOORSTEP, y: y + apart }, speed: RUN }], waited: 0, walked: 0, isMoving: false };
    });
    this.art = { shovel: decorOf(content, 'dig_shovel'), hole: decorOf(content, 'dig_hole'), flags: decorOf(content, 'dig_flags'), peg: decorOf(content, 'dig_peg'), finds: decorOf(content, 'dig_finds'), chest: decorOf(content, 'dig_chest'), rock: decorOf(content, 'stone'), tray: decorOf(content, 'dig_tray') };
  }

  // ── Parcelles ──────────────────────────────────────────────────────────────

  /** Les parcelles, l'une après l'autre. */
  protected get route(): readonly PlotKind[] {
    return ['plain', ...(chance(0.5) ? (['rocks', 'sweep'] as const) : (['sweep', 'rocks'] as const)), 'pair', 'chest'];
  }

  /** Place disponible pour une parcelle, sous l'horizon et au-dessus du plateau aux trésors. */
  protected get room(): { top: number; width: number; height: number } {
    const { width, height } = this.setup.stage;
    const top = this.scene.horizon + 34;
    return { top, width: Math.min(width - 26, 360), height: height - top - 50 };
  }

  protected layOut(kind: PlotKind, rank: number, finds: number[]): Plot {
    const { room } = this;
    const area = AREA[kind] * this.tier.area;
    const width = Math.min(room.width, Math.max(Math.sqrt(area * 1.3), area / room.height));
    const height = Math.min(room.height, area / width);
    const plot: Plot = { kind, rank, width, height, treasures: [], rocks: [], holes: [], strokes: 0 };
    const spot = (isFree: (point: Point) => boolean): Point => {
      let point = { x: width / 2, y: height / 2 };
      for (let attempt = 0; attempt < 40; attempt++) {
        point = { x: randomBetween(MARGIN, width - MARGIN), y: randomBetween(MARGIN, height - MARGIN) };
        if (isFree(point)) break;
      }
      return point;
    };
    for (let i = 0; i < (kind === 'pair' ? 2 : 1); i++) {
      // Deux trésors d'une même parcelle ne se mélangent pas.
      plot.treasures.push({ ...spot((point) => plot.treasures.every((other) => distance(other, point) > 85)), find: kind === 'chest' ? CHEST : (finds.pop() ?? 0), isFound: false });
    }
    for (let i = 0; i < ROCKS[kind] + (kind === 'plain' ? 0 : this.tier.rocks); i++) plot.rocks.push(spot((point) => plot.treasures.every((other) => distance(other, point) > 30) && plot.rocks.every((other) => distance(other, point) > 40)));
    return plot;
  }

  /** La fenêtre a rétréci : la parcelle se resserre avec elle. */
  protected squeeze(plot: Plot): void {
    const { width, height } = this.room;
    const [sx, sy] = [Math.min(1, width / plot.width), Math.min(1, height / plot.height)];
    if (sx === 1 && sy === 1) return;
    plot.width *= sx;
    plot.height *= sy;
    for (const point of [...this.sniffers, ...plot.treasures, ...plot.rocks, ...plot.holes, ...plot.holes.flatMap(({ prints }) => prints)]) {
      point.x *= sx;
      point.y *= sy;
    }
  }

  protected get plot(): Plot {
    return this.plots[this.rank]!;
  }

  /** Écart entre deux parcelles : on n'en voit jamais qu'une à la fois. */
  protected get gap(): number {
    return this.setup.stage.width + 46;
  }

  /** Chemin parcouru le long de la plage, en pixels. */
  protected get left(): number {
    const progress = this.phase === 'walking' ? clamp(this.phaseTime / WALK_TIME, 0, 1) : 1;
    return (this.rank - 1 + progress * progress * (3 - 2 * progress)) * this.gap;
  }

  /** Coin de la parcelle le long de la plage. */
  protected cornerOf({ rank, width, height }: Plot): Point {
    const { room } = this;
    return { x: rank * this.gap + (this.setup.stage.width - width) / 2, y: room.top + (room.height - height) / 2 };
  }

  protected toBeach(plot: Plot, { x, y }: Point): Point {
    const corner = this.cornerOf(plot);
    return { x: corner.x + x, y: corner.y + y };
  }

  protected get target(): Buried | undefined {
    const left = this.plot.treasures.filter(({ isFound }) => !isFound);
    return left.sort((a, b) => distance(a, this.spot) - distance(b, this.spot))[0];
  }

  // ── Consignes ──────────────────────────────────────────────────────────────

  get hint(): string {
    if (this.phase === 'opening') return 'Touchez vite, il faut l’ouvrir !';
    if (this.phase === 'lost') return 'Plus un seul coup de pelle…';
    if (this.phase === 'prize' || this.phase === 'walking' || this.phase === 'over') return '';
    if (this.isSweepNear) return this.setup.scenery.isSeaside ? 'Une vague arrive : mémorisez les fanions !' : 'Un coup de vent : mémorisez les fanions !';
    return this.hintText;
  }

  get award(): Medal | null {
    const { length } = this.found;
    return length >= GOLD ? 'gold' : length >= SILVER ? 'silver' : length >= BRONZE ? 'bronze' : null;
  }

  get score(): string {
    return `Trésors ${this.found.length} / ${GOAL}\n${plural(this.strokes, 'coup')}`;
  }

  // ── Gestes ─────────────────────────────────────────────────────────────────

  press(point: Point, isTouch = false): void {
    this.move(point, isTouch);
    if (this.phase === 'opening') return this.pry();
    if (this.phase !== 'digging') return;
    const corner = this.cornerOf(this.plot);
    const spot = { x: point.x + this.left - corner.x, y: point.y - corner.y };
    const { width, height, rocks, holes } = this.plot;
    if (spot.x < -6 || spot.y < -6 || spot.x > width + 6 || spot.y > height + 6) return this.refuse('Dans la parcelle !', point);
    if (rocks.some((rock) => onRock(rock, spot))) return this.refuse('Trop dur !', point);
    if (holes.some((hole) => Math.hypot(hole.x - spot.x, (hole.y - spot.y) * 1.5) < 11)) return this.refuse('Déjà creusé', point);
    if (this.isFlooded(point.y)) return this.refuse('Sous l’eau !', point);
    this.spot = { x: clamp(spot.x, 0, width), y: clamp(spot.y, 0, height) };
    this.strokes--;
    this.plot.strokes++;
    this.enter('striking');
  }

  move(point: Point, isTouch = false): void {
    this.aim = isTouch ? null : point;
  }

  strike(): void {
    if (this.aim || this.phase === 'opening') this.press(this.aim ?? { x: 0, y: 0 });
  }

  /** Rien à creuser ici : le coup n'est pas compté. */
  protected refuse(text: string, { x, y }: Point): void {
    this.pops = this.pops.filter(({ size }) => size !== REFUSAL);
    this.pop(text, '#fffdf5', { x: x + this.left, y: y - 14 }, REFUSAL);
    this.setup.play('drop', 1.9, 0.4);
  }

  protected enter(phase: Phase): void {
    this.phase = phase;
    this.phaseTime = 0;
  }

  // ── Creuser ────────────────────────────────────────────────────────────────

  protected reveal(): void {
    const { plot, target, spot, setup } = this;
    this.enter('digging');
    this.throwSand(this.toBeach(plot, spot), 9);
    if (!target) return;
    const away = distance(target, spot);
    if (away < (target.find === CHEST ? CHEST_FOUND : FOUND)) return this.unearth(target);
    const clue = CLUES.filter(({ within }) => away < within * this.tier.nose).length - 1;
    const { label, color, hint } = CLUES[clue]!;
    const hole: Hole = { ...spot, clue, age: 0, prints: [] };
    plot.holes.push(hole);
    this.pop(label, color, this.toBeach(plot, { x: spot.x, y: spot.y - 34 }), 17);
    this.hintText = this.setup.mate && clue > 0 ? 'Creusez là où leurs pistes se croisent !' : hint;
    setup.play('drop', 0.85 + clue * 0.22, 0.8);
    this.sniff(hole, target);
    if (this.strokes === 0) this.lose();
  }

  /** Il accourt, flaire le trou, puis fait quelques pas du bon côté. Son inséparable cherche de l'autre côté : là où leurs pistes se croisent, il faut creuser. */
  protected sniff(hole: Hole, target: Buried): void {
    const [first, second] = this.sniffers;
    this.track(first!, hole, hole, target);
    if (!second) return;
    // S'il y a deux trésors, chacun flaire le sien.
    const other = this.plot.treasures.find((one) => !one.isFound && one !== target);
    const goal = other ?? target;
    this.track(second, hole, other ? hole : this.crossing(hole, goal), goal);
  }

  /** Un endroit de la parcelle d'où l'on voit le trésor sous un tout autre angle. */
  protected crossing(hole: Hole, target: Buried): Point {
    const { width, height } = this.plot;
    const angle = Math.atan2(hole.y - target.y, hole.x - target.x);
    const spots = Array.from({ length: 24 }, (): Point => {
      const [turn, away] = [angle + randomBetween(1, 2) * (chance(0.5) ? 1 : -1), randomBetween(...CROSSING)];
      return { x: target.x + Math.cos(turn) * away, y: target.y + Math.sin(turn) * away };
    });
    return spots.find(({ x, y }) => x > 4 && y > 4 && x < width - 4 && y < height - 4) ?? { x: clamp(spots[0]!.x, 4, width - 4), y: clamp(spots[0]!.y, 4, height - 4) };
  }

  /** Quelques pas vers le trésor depuis cet endroit, plus sûrs quand le dernier trou en était proche. */
  protected track(sniffer: Sniffer, hole: Hole, from: Point, target: Buried): void {
    const { plot } = this;
    const { steps, error } = CLUES[hole.clue]!;
    const isLost = steps === 0;
    const heading = isLost ? randomBetween(0, TAU) : Math.atan2(target.y - from.y, target.x - from.x) + randomBetween(-error, error) * this.tier.error;
    // Ses pas s'arrêtent toujours avant le trésor : les suivre ne fait jamais aller trop loin.
    const ahead = Math.min(14 + steps * STRIDE, Math.max(10, distance(from, target) - 16));
    const along = (length: number): Point => ({ x: clamp(from.x + Math.cos(heading) * length + (isLost ? sniffer.apart : 0), -10, plot.width + 10), y: clamp(from.y + Math.sin(heading) * length, -4, plot.height + 10) });
    sniffer.errands = [
      { to: along(-15), speed: RUN },
      { pause: 0.36, mood: 'sniff', heading },
      ...(isLost ? [{ pause: 1.1, mood: 'puzzled' as const, heading: Math.PI / 2 }] : [{ to: along(ahead), speed: TROT, trail: hole }, { pause: 1.4, heading, ...(hole.clue === BURNING ? { mood: 'eager' as const } : {}) }]),
    ];
    sniffer.waited = 0;
  }

  protected unearth(treasure: Buried): void {
    const { plot, setup } = this;
    const { x, y } = treasure;
    treasure.isFound = true;
    this.hintText = 'Touchez le sol pour creuser';
    const at = this.toBeach(plot, treasure);
    const [first, second] = this.sniffers;
    const side = second ? (first!.x < second.x ? -1 : 1) : first!.x < x ? -1 : 1;
    this.sniffers.forEach((one, i) => {
      one.errands = [{ to: { x: x + (i === 0 ? side : -side) * 30, y: y + 6 }, speed: RUN }, { pause: 9, mood: 'happy', heading: Math.PI / 2 }];
      one.waited = 0;
    });
    if (plot.strokes <= KEEN) {
      this.strokes++;
      this.pop('Quel flair ! +1 coup', '#b4f7d0', { x: at.x, y: at.y - 84 }, 15, 0);
    }
    plot.strokes = 0;
    this.prize = { find: treasure.find, from: at };
    this.sparkle(at, 14);
    setup.play('bell', treasure.find === CHEST ? 0.9 : 1.2, 0.7);
    this.enter(treasure.find === CHEST ? 'opening' : 'prize');
    if (treasure.find !== CHEST) this.pop(`${capital(nameOf(treasure.find))} !`, '#ffe873', { x: at.x, y: at.y - 66 }, 18);
  }

  /** Le couvercle résiste : chaque coup le soulève un peu. */
  protected pry(): void {
    if (!this.prize || this.pries >= PRIES || this.phaseTime < 0.3) return;
    const { from } = this.prize;
    this.pries++;
    this.shake = 0.22;
    this.throwSand(from, 4);
    this.setup.play('pickup', 0.7 + this.pries * 0.14, 0.8);
    if (this.pries < PRIES) return;
    this.sparkle({ x: from.x, y: from.y - 26 }, 34);
    this.pop('Le grand coffre !', '#ffe873', { x: from.x, y: from.y - 62 }, 24);
    this.found.push(CHEST);
    this.setup.play('evolve', 1, 0.8);
    this.enter('over');
  }

  /** La trouvaille a rejoint le plateau : on continue ici, ou l'on passe à la parcelle suivante. */
  protected pocket(): void {
    const { prize, plot } = this;
    if (!prize) return;
    this.found.push(prize.find);
    this.prize = null;
    this.setup.play('pickup', 1.4, 0.7);
    if (this.strokes === 0) return this.lose();
    if (plot.treasures.some(({ isFound }) => !isFound)) {
      this.hintText = 'Il en reste un ici !';
      return this.enter('digging');
    }
    this.rank++;
    this.sweepClock = 0;
    this.banner = 0;
    this.specks = [];
    const next = this.plot;
    const [from, to] = [this.cornerOf(plot), this.cornerOf(next)];
    for (const one of this.sniffers) {
      one.x += from.x - to.x;
      one.y += from.y - to.y;
      one.errands = [{ to: { x: DOORSTEP, y: next.height / 2 + one.apart }, speed: this.gap / WALK_TIME + 30 }];
      one.waited = 0;
    }
    this.enter('walking');
  }

  /** Plus de coups : il va lui-même montrer où était le trésor. */
  protected lose(): void {
    const { target, sniffers } = this;
    if (this.phase === 'lost' || !target) return this.enter('over');
    const [sniffer, second] = [sniffers[0]!, sniffers[1]];
    const isAhead = target.x > sniffer.x;
    if (second) second.errands = [...second.errands.slice(0, 1), { to: { x: target.x + (isAhead ? 24 : -24), y: target.y + 4 }, speed: RUN }, { pause: 9, mood: 'sniff', heading: isAhead ? Math.PI : 0 }];
    sniffer.errands = [...sniffer.errands.slice(0, 1), { to: { x: target.x + (isAhead ? -24 : 24), y: target.y + 4 }, speed: RUN }, { pause: 9, mood: 'sniff', heading: isAhead ? 0 : Math.PI }];
    this.enter('lost');
  }

  // ── La vague, ou le vent ───────────────────────────────────────────────────

  protected get isSwept(): boolean {
    return this.tier.swept.includes(this.plot.kind);
  }

  protected get isSweepNear(): boolean {
    return this.isSwept && this.sweepClock > this.tier.calm - SWEEP.warning;
  }

  /** De 0, au repos, à 1 : la vague a tout recouvert. Le vent, lui, ne fait que passer. */
  protected get flood(): number {
    if (!this.isSwept) return 0;
    const age = this.sweepClock - this.tier.calm;
    if (age <= 0) return 0;
    if (age < SWEEP.rise) return Math.sin((age / SWEEP.rise) * (Math.PI / 2));
    if (!this.setup.scenery.isSeaside) return 1;
    const back = clamp((age - SWEEP.rise - SWEEP.hold) / SWEEP.fall, 0, 1);
    return 1 - back * back * (3 - 2 * back);
  }

  /** Bas de l'eau à l'écran. */
  protected get waterline(): number {
    const { plot, scene } = this;
    return lerp(scene.horizon, this.cornerOf(plot).y + plot.height + 12, this.setup.scenery.isSeaside ? this.flood : 0);
  }

  protected isFlooded(y: number): boolean {
    return this.setup.scenery.isSeaside && this.flood > 0 && y < this.waterline;
  }

  protected runSweep(dt: number): void {
    const { plot, setup } = this;
    if (!this.isSwept) return;
    const before = this.sweepClock;
    this.sweepClock += dt;
    if (before <= this.tier.calm && this.sweepClock > this.tier.calm) setup.play('drop', 0.45, 0.8);
    const { flood } = this;
    if (flood > 0 && this.sweepClock < this.tier.calm + SWEEP.rise + 0.05) {
      const corner = this.cornerOf(plot);
      const isSwept = ({ x, y }: Point): boolean => (setup.scenery.isSeaside ? corner.y + y < this.waterline : x < lerp(-20, plot.width + 20, flood));
      const blown = setup.scenery.isSeaside ? undefined : plot.holes.find(isSwept);
      if (blown) this.throwSand(this.toBeach(plot, blown), 5);
      plot.holes = plot.holes.filter((hole) => !isSwept(hole));
      for (const hole of plot.holes) hole.prints = hole.prints.filter((print) => !isSwept(print));
    }
    if (this.sweepClock > this.tier.calm + SWEEP.rise + SWEEP.hold + SWEEP.fall) this.sweepClock = 0;
  }

  // ── Mouvement ──────────────────────────────────────────────────────────────

  update(dt: number): void {
    this.time += dt;
    this.phaseTime += dt;
    this.banner += dt;
    this.shake = Math.max(0, this.shake - dt);
    this.squeeze(this.plot);
    for (const hole of this.plot.holes) hole.age += dt;
    this.specks = this.specks.filter((speck) => (speck.age += dt) < speck.life);
    for (const speck of this.specks) {
      speck.x += speck.vx * dt;
      speck.y += speck.vy * dt;
      speck.vy += 260 * dt;
    }
    this.pops = this.pops.filter((pop) => (pop.age += dt) < 1.1);
    for (const one of this.sniffers) this.runSniffer(one, dt);
    // Une vague commencée va jusqu'au bout.
    if (this.phase === 'digging' || this.phase === 'striking' || this.flood > 0) this.runSweep(dt);
    if (this.phase === 'striking' && this.phaseTime > STRIKE_TIME) this.reveal();
    else if (this.phase === 'prize' && this.phaseTime > PRIZE_TIME && this.flood === 0) this.pocket();
    else if (this.phase === 'walking' && this.phaseTime > WALK_TIME) this.enter('digging');
    else if (this.phase === 'lost' && this.phaseTime > LOST_TIME) this.finish();
    else if (this.phase === 'over') {
      if (chance(dt * 9)) this.sparkle({ x: this.left + randomBetween(20, this.setup.stage.width - 20), y: randomBetween(this.scene.horizon, this.setup.stage.height * 0.6) }, 3);
      if (this.phaseTime > PARTY_TIME) this.finish();
    }
  }

  protected runSniffer(sniffer: Sniffer, dt: number): void {
    const [errand] = sniffer.errands;
    sniffer.isMoving = false;
    if (!errand) return;
    if (errand.to) {
      const [dx, dy] = [errand.to.x - sniffer.x, errand.to.y - sniffer.y];
      const [away, step] = [Math.hypot(dx, dy), (errand.speed ?? RUN) * dt];
      if (away > 1) sniffer.facing = pmdDirectionFromVector(dx, dy);
      if (away <= step) sniffer.errands.shift();
      const share = away <= step ? 1 : step / away;
      sniffer.x += dx * share;
      sniffer.y += dy * share;
      sniffer.isMoving = true;
      if (errand.trail) this.leavePrint(sniffer, errand.trail, Math.min(step, away), Math.atan2(dy, dx));
      return;
    }
    if (errand.heading !== undefined) sniffer.facing = pmdDirectionFromVector(Math.cos(errand.heading), Math.sin(errand.heading));
    sniffer.waited += dt;
    if (sniffer.waited < (errand.pause ?? 0)) return;
    sniffer.waited = 0;
    sniffer.errands.shift();
  }

  protected leavePrint(sniffer: Sniffer, hole: Hole, step: number, angle: number): void {
    const before = sniffer.walked;
    sniffer.walked += step;
    if (Math.floor(before / STRIDE) === Math.floor(sniffer.walked / STRIDE)) return;
    const side = Math.floor(sniffer.walked / STRIDE) % 2 === 0 ? 2.5 : -2.5;
    const print = { x: sniffer.x - Math.sin(angle) * side, y: sniffer.y + Math.cos(angle) * side, angle, isSecond: sniffer !== this.sniffers[0] };
    // Au bord du trou, elles se perdraient dans le sable remué.
    if (distance(print, hole) > 13 && this.plot.holes.includes(hole)) hole.prints.push(print);
  }

  /** `row` : sa ligne, en haut de l'écran, quand il n'y a plus la place de l'écrire où il faudrait. */
  protected pop(text: string, color: string, { x, y }: Point, size: number, row = 1): void {
    this.pops.push({ text, color, x, y, age: 0, size, row });
  }

  protected throwSand({ x, y }: Point, count: number): void {
    for (let i = 0; i < count; i++) this.specks.push({ x: x + randomBetween(-8, 8), y: y - 3, vx: randomBetween(-48, 48), vy: randomBetween(-95, -30), age: 0, life: randomBetween(0.3, 0.6), color: pick(this.setup.scenery.dust)!, size: chance(0.4) ? 3 : 2 });
  }

  protected sparkle({ x, y }: Point, count: number): void {
    for (let i = 0; i < count; i++) {
      const angle = randomBetween(0, TAU);
      const speed = randomBetween(25, 110);
      this.specks.push({ x, y: y - 12, vx: Math.cos(angle) * speed, vy: Math.sin(angle) * speed - 60, age: 0, life: randomBetween(0.4, 0.9), color: pick(SPARKLES)!, size: chance(0.5) ? 3 : 2 });
    }
  }

  protected finish(): void {
    const { found, award: medal } = this;
    this.outcome = { medal, summary: found.length === 0 ? `Aucun trésor cette fois : fiez-vous davantage à ${this.setup.mate ? 'leurs' : 'ses'} pas.` : `${plural(found.length, 'trésor')} sur ${GOAL} : ${enumerate(found.map(nameOf))}.` };
  }

  // ── Dessin ─────────────────────────────────────────────────────────────────

  draw(): void {
    const { stage, scenery } = this.setup;
    const { left, gap } = this;
    const near = this.plots.filter(({ rank }) => Math.abs(rank * gap - left) < gap);
    const frames = near.map((plot) => ({ plot, x: this.cornerOf(plot).x - left, y: this.cornerOf(plot).y, width: plot.width, height: plot.height }));
    this.scene.drawGround(left, frames);
    // Les ombres d'abord, toutes ensemble ; puis ce qui est à plat, la mer, et enfin ce qui se dresse, du fond vers l'avant.
    const strewn = frames.flatMap(({ plot, ...frame }) => this.scene.strewn({ ...frame, rank: plot.rank }));
    const props = this.scene.around(left, gap, near);
    for (const { plot, x, y } of frames) for (const rock of plot.rocks) props.push({ def: this.art.rock, x: x + rock.x, y: y + rock.y + 7 });
    const flags = frames.flatMap(({ plot, x, y }) => plot.holes.map((hole) => ({ def: this.art.flags, x: x + hole.x + 6, y: y + hole.y + 3, cell: hole.clue })));
    stage.cast([...strewn, ...props, ...flags, ...frames.flatMap((frame) => this.pegsOf(frame))]);
    for (const { def, x, y } of strewn) stage.item(def, x, y);
    for (const { plot, x, y } of frames) this.drawMarks(plot, x, y);
    if (scenery.isSeaside) this.scene.drawSea(left, this.waterline, this.time);

    const layers: { y: number; paint: () => void }[] = [];
    const stand: Stand = (y, paint) => void layers.push({ y, paint });
    for (const { def, x, y, cell } of props) stand(y, () => void stage.item(def, x, y, { cell: cell ?? 0 }));
    for (const frame of frames) {
      this.drawRope(stand, frame);
      this.drawPlot(stand, frame.plot, frame.x, frame.y);
    }
    for (const one of this.sniffers) this.drawSniffer(stand, one);
    layers.sort((a, b) => a.y - b.y).forEach(({ paint }) => paint());

    this.drawShovel();
    for (const { color, x, y, size } of this.specks) stage.speck(color, x - left, y, size);
    if (!scenery.isSeaside) this.drawGust();
    for (const { text, color, x, y, age, size, row } of this.pops) {
      // Un texte près d'un bord reste entier.
      const half = text.length * size * 0.2 + 4;
      stage.text(text, clamp(x - left, half, stage.width - half), Math.max(this.scene.horizon - 16 + row * 18, y - age * 14), { size: size + Math.max(0, 0.12 - age) * 50, color, alpha: 1 - (age / 1.1) ** 4 });
    }
    this.drawTray();
    this.drawPrize();
    this.drawBanner();
  }

  /** Trous et empreintes, à plat sur le sable. */
  protected drawMarks({ holes, treasures }: Plot, x: number, y: number): void {
    const { stage } = this.setup;
    holes.forEach((hole, i) => {
      stage.item(this.art.hole, x + hole.x, y + hole.y + 13);
      const isLast = i === holes.length - 1;
      for (const print of hole.prints) drawPaw(stage.speck.bind(stage), x + print.x, y + print.y, print, isLast);
    });
    for (const treasure of treasures) if (treasure.isFound || (this.phase === 'lost' && this.phaseTime > 1.1)) stage.item(this.art.hole, x + treasure.x, y + treasure.y + 11);
  }

  /** Où se plantent les piquets d'une parcelle, par colonne et par rangée. */
  protected fence({ x, y, width, height }: Rect): { cols: number; rows: number; at: (col: number, row: number) => Point } {
    const [cols, rows] = [Math.max(2, Math.round(width / 44)), Math.max(2, Math.round(height / 44))];
    const [stepX, stepY] = [(width + 16) / cols, (height + 16) / rows];
    return { cols, rows, at: (col, row) => ({ x: Math.round(x - 8 + col * stepX), y: Math.round(y - 4 + row * stepY) }) };
  }

  protected pegsOf(frame: Rect): Prop[] {
    const { cols, rows, at } = this.fence(frame);
    const pegs: Prop[] = [];
    for (let col = 0; col <= cols; col++) for (let row = 0; row <= rows; row++) if (col === 0 || col === cols || row === 0 || row === rows) pegs.push({ def: this.art.peg, x: at(col, row).x, y: at(col, row).y + 3 });
    return pegs;
  }

  /** Piquets et corde tout autour ; ceux du bas passent devant. */
  protected drawRope(stand: Stand, frame: Rect): void {
    const { stage } = this.setup;
    const { cols, rows, at } = this.fence(frame);
    const peg = ({ x: px, y: py }: Point): void => void stage.item(this.art.peg, px, py + 3);
    const strand = (from: Point, to: Point): void => {
      const count = Math.ceil(Math.hypot(to.x - from.x, to.y - from.y) / 2);
      for (let i = 0; i <= count; i++) {
        const share = i / count;
        const [px, py] = [lerp(from.x, to.x, share), lerp(from.y, to.y, share) - 9 + Math.sin(share * Math.PI) * 3];
        stage.fill('#8a5a4a', { x: Math.round(px) - 1, y: Math.round(py), width: 3, height: 2 });
        stage.fill(i % 3 === 0 ? '#e4b985' : '#fff0cf', { x: Math.round(px), y: Math.round(py), width: 2, height: 1 });
      }
    };
    for (const row of [0, rows]) stand(at(0, row).y, () => {
      for (let col = 0; col < cols; col++) strand(at(col, row), at(col + 1, row));
      for (let col = 0; col <= cols; col++) peg(at(col, row));
    });
    for (const col of [0, cols]) for (let row = 0; row < rows; row++) stand(at(col, row + 1).y - 1, () => {
      strand(at(col, row), at(col, row + 1));
      if (row > 0) peg(at(col, row));
    });
  }

  protected drawPlot(stand: Stand, plot: Plot, x: number, y: number): void {
    const { stage } = this.setup;
    for (const hole of plot.holes) stand(y + hole.y, () => {
      // Le fanion se plante d'un coup, puis frémit.
      const settle = clamp(hole.age / 0.22, 0, 1);
      const wobble = Math.sin(hole.age * 22) * 0.22 * Math.max(0, 1 - hole.age * 2);
      stage.item(this.art.flags, x + hole.x + 6, y + hole.y + 3 - (1 - settle) * 18, { cell: hole.clue, angle: wobble, squash: settle < 1 ? -0.15 : 0 });
    });
    if (this.phase !== 'lost' || plot !== this.plot || this.phaseTime < 1.1) return;
    // Celui que l'on n'a pas trouvé.
    for (const treasure of plot.treasures) if (!treasure.isFound) stand(y + treasure.y + 1, () => {
      const rise = clamp((this.phaseTime - 1.1) / 0.3, 0, 1);
      if (treasure.find === CHEST) stage.item(this.art.chest, x + treasure.x, y + treasure.y + 6, { scale: 0.8 * rise });
      else stage.item(this.art.finds, x + treasure.x, y + treasure.y + 2 - rise * 6, { cell: treasure.find, scale: rise });
    });
  }

  /** À la fin, tout le monde est content. */
  protected get isFeast(): boolean {
    return true;
  }

  protected drawSniffer(stand: Stand, sniffer: Sniffer): void {
    const { stage } = this.setup;
    const { species, record } = sniffer.player;
    const { phase } = this;
    const at = this.toBeach(this.plot, sniffer);
    const [x, y] = [at.x - this.left, at.y];
    const mood = sniffer.isMoving ? undefined : sniffer.errands[0]?.mood;
    const isHappy = mood === 'happy' || (phase === 'over' && this.isFeast);
    // Dans la vague, il se laisse porter.
    const isAfloat = this.isFlooded(y);
    const hop = isAfloat ? 3 + Math.sin(this.time * 6) * 3 : mood === 'eager' ? Math.abs(Math.sin(this.time * 12)) * 5 : 0;
    const nod = mood === 'sniff' ? Math.round(Math.abs(Math.sin(this.time * 16)) * 2) : 0;
    stand(y + 0.5, () => {
      if (!isAfloat) stage.shadow(x, y - 1, 12);
      stage.creature({ species, variant: record.variant, x, y: y + nod, z: hop, state: isHappy ? 'happy' : sniffer.isMoving ? 'walk' : 'idle', facing: phase === 'over' ? FACING.down : sniffer.facing, time: this.time * (sniffer.isMoving ? 1.8 : 1) });
      // Content, il saute sur place : le cœur reste au-dessus de son bond.
      const above = y - Math.max(38, stage.sizeOf(species, record.variant).height + (isHappy ? 23 : 14));
      if (isHappy) stage.emote('heart', x, above);
      else if (mood === 'eager') stage.emote('surprise', x, above);
      else if (mood === 'puzzled') stage.text('?', x, above - 4, { size: 20, color: '#b9e4ff' });
    });
  }

  /** La pelle flotte sous la souris, et plonge là où l'on creuse. */
  protected drawShovel(): void {
    const { stage } = this.setup;
    if (this.phase === 'striking') {
      const { x, y } = this.toBeach(this.plot, this.spot);
      const plunge = clamp(this.phaseTime / (STRIKE_TIME * 0.6), 0, 1);
      const sink = plunge === 1 ? 10 : 0;
      return void stage.item(this.art.shovel, x - this.left, y + 2 - (1 - plunge ** 2) * 26, { angle: 0.24, sink });
    }
    if (!this.aim || (this.phase !== 'digging' && this.phase !== 'walking')) return;
    const { x, y } = this.aim;
    const corner = this.cornerOf(this.plot);
    if (this.phase === 'digging' && this.plot.holes.some((hole) => Math.hypot(corner.x + hole.x - this.left - x, corner.y + hole.y - 6 - y) < 24)) {
      // Au-dessus d'un trou, elle s'efface pour laisser voir le fanion.
      for (const [dx, dy] of [[-7, 0], [7, 0], [0, -5], [0, 5]] as const) stage.speck('#fffdf5', x + dx, y + dy, 2);
      return;
    }
    stage.shadow(x, y, 9);
    stage.item(this.art.shovel, x + 3, y - 8 + Math.sin(this.time * 4) * 1.5, { angle: 0.24 });
  }

  /** Feuilles emportées par le vent. */
  protected drawGust(): void {
    const age = this.sweepClock - this.tier.calm;
    if (!this.isSwept || age < -0.35 || age > SWEEP.rise + 0.35) return;
    const { stage } = this.setup;
    const front = lerp(-60, stage.width + 60, clamp((age + 0.2) / (SWEEP.rise + 0.3), 0, 1));
    for (let i = 0; i < 46; i++) {
      const [lag, lane] = [(i * 37) % 110, ((i * 61) % 97) / 97];
      stage.speck(['#8fbf7a', '#e9c46a', '#c9dfa0', '#d98f4e'][i % 4]!, front - lag + Math.sin(this.time * 9 + i) * 5, lerp(this.scene.horizon, stage.height - 44, lane) + Math.sin(this.time * 7 + i * 2) * 7, i % 3 === 0 ? 4 : 3);
    }
  }

  /** Là où file la prochaine trouvaille. */
  protected get nextSlot(): Point {
    return this.slotAt(this.found.length);
  }

  protected slotAt(index: number): Point {
    const { width, height } = this.setup.stage;
    const total = GOAL * (SLOT + 3) + 62;
    return { x: Math.round((width - total) / 2 + index * (SLOT + 3) + SLOT / 2), y: Math.round(height - 13) };
  }

  /** En bas : les six cases à remplir, et les coups de pelle qui restent. */
  protected drawTray(): void {
    const { stage } = this.setup;
    const [first, last] = [this.slotAt(0), this.slotAt(GOAL - 1)];
    const middle = Math.round((first.x + last.x) / 2);
    stage.fill('rgb(29 20 51 / 27%)', { x: middle - 71, y: first.y + 3, width: 152, height: 9 });
    stage.item(this.art.tray, middle, first.y + 9);
    for (let i = 0; i < GOAL; i++) {
      const { x, y } = this.slotAt(i);
      const find = this.found[i];
      if (find === undefined) stage.text('?', x, y - SLOT / 2 + 2, { size: 13, color: '#d9f7ec', alpha: 0.8 });
      else this.drawFind(find, x, y - 1, 0.82);
    }
    const { x, y } = this.slotAt(GOAL);
    stage.item(this.art.shovel, x + 6, y + 4, { scale: 0.5, angle: 0.24 });
    stage.text(`× ${this.strokes}`, x + 18, y - SLOT / 2 + 1, { size: 18, align: 'left', color: this.strokes <= 3 ? '#ff8379' : '#fffdf5' });
  }

  protected drawFind(find: number, x: number, y: number, scale: number): void {
    if (find === CHEST) this.setup.stage.item(this.art.chest, x, y, { cell: 2, scale: scale * 0.35 });
    else this.setup.stage.item(this.art.finds, x, y, { cell: find, scale: scale * 0.6 });
  }

  /** Le trésor sort du trou, se laisse admirer, puis file dans sa case. */
  protected drawPrize(): void {
    const { prize, phase, phaseTime, setup, left } = this;
    if (!prize) return;
    const { stage } = setup;
    const x = prize.from.x - left;
    const { y } = prize.from;
    if (prize.find === CHEST) {
      const cell = phase === 'over' ? 2 : this.pries >= 3 ? 1 : 0;
      const jolt = Math.sin(this.time * 60) * this.shake * 12;
      const rise = clamp(phase === 'over' ? 1 : phaseTime / 0.25, 0, 1);
      const scale = lerp(0.5, 1, rise);
      stage.cast([{ def: this.art.chest, x, y: y + 6, cell, scale }]);
      stage.item(this.art.chest, x + jolt, y + 6 - Math.sin(rise * Math.PI) * 14, { cell, scale, squash: this.shake * 0.5 });
      if (phase === 'opening') stage.text(`${this.pries} / ${PRIES}`, x, y + 18, { size: 16, color: '#ffe873' });
      return;
    }
    const slot = this.nextSlot;
    const rise = clamp(phaseTime / 0.28, 0, 1);
    const flight = clamp((phaseTime - 0.85) / (PRIZE_TIME - 0.85), 0, 1) ** 2;
    const [px, py] = [lerp(x, slot.x, flight), lerp(y - rise * 26, slot.y - 1, flight) - Math.sin(flight * Math.PI) * 20];
    const scale = lerp(0.3 + rise * 0.7 + Math.sin(rise * Math.PI) * 0.35, 1, flight) * lerp(1.35, 0.5, flight);
    if (flight === 0) for (let i = 0; i < 8; i++) {
      const [angle, length] = [(i / 8) * TAU + this.time * 1.4, 27 + Math.sin(this.time * 8 + i) * 3];
      stage.speck(SPARKLES[i % 3]!, px + Math.cos(angle) * length, py - 20 + Math.sin(angle) * length * 0.9, i % 2 === 0 ? 3 : 2);
    }
    stage.item(this.art.finds, px, py, { cell: prize.find, scale });
  }

  /** Nom de la parcelle, et ce qu'elle a de particulier. */
  protected drawBanner(): void {
    const { banner, setup, plot, scene } = this;
    const age = this.phase === 'walking' ? this.phaseTime - 0.5 : banner - (plot.rank === 0 ? 0 : WALK_TIME) + 0.75;
    if (age < 0 || age > BANNER_TIME || (this.phase !== 'digging' && this.phase !== 'walking' && this.phase !== 'striking')) return;
    const [title, subtitle] = this.describe(plot.kind);
    const alpha = Math.min(1, age * 5) * Math.min(1, (BANNER_TIME - age) * 3);
    const y = scene.horizon + 6;
    setup.stage.text(title, setup.stage.width / 2, y, { size: 24 + Math.max(0, 0.15 - age) * 60, color: '#ffe873', alpha });
    setup.stage.text(subtitle, setup.stage.width / 2, y + 17, { size: 13, alpha });
  }

  protected describe(kind: PlotKind): readonly [string, string] {
    const { isSeaside } = this.setup.scenery;
    switch (kind) {
      case 'plain': return ['Cherchez !', 'Un trésor dort sous vos pieds'];
      case 'rocks': return ['Entre les rochers', 'La pelle ne casse pas la pierre'];
      case 'sweep': return isSeaside ? ['La mer monte', 'Les vagues effacent les fanions'] : ['Le vent se lève', 'Il emporte les fanions'];
      case 'pair': return ['Deux trésors !', this.setup.mate ? 'Chacun flaire le sien' : 'Il flaire toujours le plus proche'];
      case 'chest': return ['Le grand coffre', 'C’est le dernier trésor'];
    }
  }
}

export const onRock = (rock: Point, spot: Point): boolean => ((spot.x - rock.x) / ROCK.width) ** 2 + ((spot.y - rock.y) / ROCK.height) ** 2 < 1;

const capital = (text: string): string => text.charAt(0).toLocaleUpperCase('fr') + text.slice(1);

/** Empreinte de patte : un coussinet et deux doigts. Les anciennes pâlissent. */
function drawPaw(speck: (color: string, x: number, y: number, size: number) => void, x: number, y: number, { angle, isSecond }: Print, isFresh: boolean): void {
  const color = isFresh ? (isSecond ? '#4b4a8c' : '#7a4a3a') : isSecond ? '#a39bb8' : '#c39a72';
  const [ux, uy] = [Math.cos(angle), Math.sin(angle)];
  speck(color, x, y, 3);
  for (const side of [-1, 1]) speck(color, x + ux * 3 - uy * side * 2, y + uy * 3 + ux * side * 2, isFresh ? 2 : 1);
}
