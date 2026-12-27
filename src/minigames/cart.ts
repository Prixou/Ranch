import { chance, clamp, damp, lerp, pick, randomBetween } from '../core/math';
import { plural } from '../core/text';
import { createCanvas } from '../assets/pixels';
import type { ItemDef, Medal, Point, SpeciesDef } from '../core/types';
import { CONFETTI, type Scale } from './alps';
import { Effects } from './effects';
import { decorOf, drawSignal, judge, READY_TIME, tierOf, type Minigame, type MinigameSetup, type Outcome } from './minigame';
import { FACING } from './stage';

/** Par palier : longueur, allure, trous dans la voie, passages par minute de chaque sorte, et si la grotte est dans le noir. */
const TIERS = [
  { length: 8400, speed: 198, gap: [70, 90], rest: 120, bats: 1.5, doubles: 0.9, rubbleBelow: 0, isDark: false },
  { length: 9800, speed: 224, gap: [84, 116], rest: 72, bats: 1.8, doubles: 1.3, rubbleBelow: 0.6, isDark: false },
  { length: 10600, speed: 236, gap: [88, 122], rest: 58, bats: 1.8, doubles: 1.3, rubbleBelow: 0.8, isDark: true },
] as const;
/** Cristaux offerts pour un filon ramassé en entier. */
const SEAM = 4;
/** Part des cristaux de la voie qu'il faut rapporter pour chaque médaille. */
const SHARES: readonly (readonly [Medal, number])[] = [['gold', 0.84], ['silver', 0.66], ['bronze', 0.44]];
/** Élan d'un saut, pesanteur, et ce qu'elle devient si l'on lâche en montant. */
const [JUMP, GRAVITY, SHORT] = [278, 620, 1500];
/** Un saut demandé un rien trop tôt ou trop tard compte quand même. */
const GRACE = 0.12;
/** Élan au bout d'un tremplin, et allure pendant ce vol. */
const [LAUNCH, FLIGHT] = [330, 275];
const RESCUE_TIME = 1;
const SAFE_TIME = 1.2;
const PARTY_TIME = 2.6;
/** Cristaux perdus : contre un éboulis ou un Nosferapti, puis dans le vide. */
const [KNOCK, FALL] = [5, 5];
/** Hauteur des cristaux au-dessus de la voie, et des Nosferapti. */
const [LOW, HIGH] = [20, 66];
const METRE = 14;
const BAT = 'pokemon_0041';
/** Hauteur de la ligne des rails dans l'image de la voie, et dans celle de son bout cassé. */
const [RAIL, STUMP] = [22, 36];
const BLUE = ['#6fd0f2', '#dcfaff', '#37a0dc'] as const;
const PURPLE = ['#b688f6', '#f0e0ff', '#8c58de'] as const;
const SPARKS = ['#ffe873', '#ffba52', '#fffdf5'] as const;
const DECORS = ['cart_track', 'cart_broken', 'cart_trestle', 'cart_wagon', 'cart_wheel', 'cart_quay', 'cart_gems', 'cart_rubble', 'cart_sign', 'cart_cavern', 'cart_roof', 'cart_floor', 'cave_beams', 'cave_torch', 'cave_tools', 'cave_wagon', 'cave_azure', 'cave_violet', 'cave_shroom_giant', 'cave_shrooms', 'cave_stalagmites'] as const;
type DecorId = (typeof DECORS)[number];
/** Ce qui pousse au premier plan, tout en bas. */
const GROWTHS: readonly DecorId[] = ['cave_shroom_giant', 'cave_azure', 'cave_stalagmites', 'cave_shrooms', 'cave_violet', 'cave_stalagmites'];

/** La récolte dans le wagonnet, cristal après cristal : sa place, sa hauteur et sa case. */
const HEAP = [[-15, 17, 0], [14, 16, 7], [-6, 13, 2], [6, 14, 4], [-18, 22, 9], [18, 21, 1], [0, 12, 10]] as const;

/** Un bout de voie d'un seul tenant : une suite de pentes douces ; `y` croît vers le bas. */
interface Rail {
  from: number;
  to: number;
  bits: { from: number; to: number; y: number; end: number }[];
  /** Une voie haute, au-dessus de l'autre. */
  isHigh: boolean;
  /** Elle finit en tremplin. */
  isRamp: boolean;
}
interface Gem extends Point {
  worth: 1 | 3;
  /** Le filon dont il fait partie. */
  seam: number;
  isTaken: boolean;
}
interface Hazard extends Point {
  kind: 'rubble' | 'bat';
  isDone: boolean;
}

/** Le wagonnet file dans la vieille mine : on saute par-dessus ce qui manque, et l'on rapporte tous les cristaux que l'on peut. */
export class MineCart implements Minigame {
  outcome: Outcome | null = null;
  readonly showsCursor = true;
  readonly sight = { width: 290, height: 300 };
  private time = 0;
  private x = 40;
  private y = 0;
  private vy = 0;
  private speed = 0;
  /** La voie sur laquelle il roule ; aucune quand il vole. */
  private rail: Rail | null;
  private lastRail: Rail;
  private tilt = 0;
  private view = 0;
  private held = false;
  /** Instants du dernier appui et du dernier contact avec la voie. */
  private asked = -9;
  private rolled = 0;
  private hasJumped = false;
  private isLaunched = false;
  private points = 0;
  private lost = 0;
  private seams = 0;
  /** Dernier « +3 » affiché : une série de violets n'en montre pas un par cristal. */
  private cheered = -9;
  private safe = 0;
  private rescue: { age: number; from: Point; to: Point } | null = null;
  private endedAt: number | null = null;
  private message = '';
  private messageUntil = 0;
  private readonly rails: Rail[] = [];
  private readonly gems: Gem[] = [];
  private readonly hazards: Hazard[] = [];
  private readonly signs: Point[] = [];
  private readonly length: number;
  private readonly scale: Scale;
  private readonly tier: (typeof TIERS)[number];
  private readonly effects: Effects;
  private readonly bat: SpeciesDef | undefined;
  private readonly decors: Record<DecorId, ItemDef | undefined>;
  /** Hauteur où il se tient dans le wagonnet : les plus petits montent sur les cristaux, pour que l'on voie leur tête. */
  private readonly seat: number;
  private night: { key: string; canvas: HTMLCanvasElement } | null = null;

  constructor(private readonly setup: MinigameSetup) {
    this.tier = TIERS[tierOf(setup.difficulty)];
    this.effects = new Effects(setup.stage, { gravity: 420, lift: 70, life: [0.3, 0.7], last: 0.9, above: 46, rise: 28, ceiling: 46 });
    this.decors = Object.fromEntries(DECORS.map((id) => [id, decorOf(setup.content, id)])) as MineCart['decors'];
    this.bat = setup.content.species.get(BAT);
    this.seat = clamp(63 - setup.stage.sizeOf(setup.wild.species, setup.wild.record.variant).height, 22, 34);
    this.length = this.layTrack();
    this.rail = this.lastRail = this.rails[0]!;
    const total = this.gems.reduce((sum, { worth }) => sum + worth, 0) + new Set(this.gems.map(({ seam }) => seam)).size * SEAM;
    this.scale = SHARES.map(([medal, share]) => [medal, Math.round(total * share)] as const);
  }

  get hint(): string {
    if (this.endedAt !== null) return 'Terminus !';
    if (this.rescue) return 'Des Nosferapti vous repêchent !';
    if (this.time < this.messageUntil) return this.message;
    if (this.isLaunched) return 'Il s’envole !';
    const next = this.hazards.find(({ x, isDone }) => !isDone && x > this.x && x < this.x + 290);
    if (next?.kind === 'bat') return 'Des Nosferapti : ne sautez pas !';
    if (next) return 'Un éboulis : sautez !';
    const { to, isRamp } = this.rail ?? this.lastRail;
    if (!isRamp && to - this.x < 290 && to < this.length) return 'La voie est coupée : sautez !';
    return 'Touchez pour sauter, tenez pour aller plus haut';
  }

  get score(): string {
    const { goal } = judge(this.scale, this.points);
    return `${plural(this.points, 'cristal', 'cristaux')}\n${goal ? goal.replace('points ', '') : `Encore ${Math.max(0, Math.round((this.length - this.x) / METRE))} m`}`;
  }

  // ── La voie ────────────────────────────────────────────────────────────────

  /** Pose la voie passage après passage, jamais deux fois le même d'affilée, et rend sa longueur. */
  private layTrack(): number {
    const { tier, rails, gems, hazards } = this;
    let [x, y] = [-400, 0];
    let rail!: Rail;
    let seam = 0;
    const open = (isHigh = false): Rail => ({ from: x, to: x, bits: [], isHigh, isRamp: false });
    const lay = (long: number, down = 0): void => {
      rail.bits.push({ from: x, to: x + long, y, end: y + down });
      x += long;
      y += down;
      rail.to = x;
    };
    const gem = (at: number, high: number, worth: Gem['worth'] = 1): void => void gems.push({ x: at, y: high, worth, seam, isTaken: false });
    const row = (from: number, count: number, step = 34): void => {
      for (let i = 0; i < count; i++) gem(from + i * step, this.heightOn(rail, from + i * step) - LOW);
    };
    /** Un arc de cristaux, là où passe un bon saut parti de `from`. */
    const arc = (from: number, count: number, worth: Gem['worth'] = 1): void => {
      for (let i = 0; i < count; i++) {
        const t = lerp(0.14, 0.76, i / (count - 1));
        gem(from + tier.speed * t, y - LOW - JUMP * t + (GRAVITY / 2) * t * t, worth);
      }
    };
    const start = (gap: number, down: number): void => {
      x += gap;
      y += down;
      rail = open();
      rails.push(rail);
    };
    /** Vers le haut si l'on est trop bas, vers le bas si l'on est trop haut. */
    const drift = (size: number): number => clamp(-y * 0.6 + randomBetween(-1, 1) * size, -size, size);
    start(0, 0);
    lay(760);
    row(300, 4);
    const makers = {
      hills: () => {
        const from = x;
        for (let i = 0; i < 2; i++) {
          const long = randomBetween(190, 260);
          lay(long, clamp(drift(56), -long * 0.29, long * 0.29));
        }
        row(from + 30, Math.floor((x - from - 40) / 50), 50);
      },
      gap: () => {
        lay(145);
        arc(x - 30, 5);
        start(randomBetween(tier.gap[0], tier.gap[1]), clamp(drift(26), -14, 26));
        lay(165);
      },
      rubble: () => {
        lay(170);
        hazards.push({ kind: 'rubble', x, y, isDone: false });
        arc(x - tier.speed * 0.45, 5);
        lay(155);
      },
      bats: () => {
        const from = x;
        lay(370);
        row(from + 60, 7, 40);
        for (const at of [140, 270]) hazards.push({ kind: 'bat', x: from + at, y: y - HIGH, isDone: false });
      },
      double: () => {
        lay(90);
        const high = open(true);
        high.bits.push({ from: x + 78, to: x + 430, y: y - 44, end: y - 44 });
        Object.assign(high, { from: x + 78, to: x + 430 });
        rails.push(high);
        for (let i = 0; i < 6; i++) gem(x + 126 + i * 50, y - 44 - LOW, 3);
        if (chance(tier.rubbleBelow)) hazards.push({ kind: 'rubble', x: x + 325, y, isDone: false });
        lay(560);
      },
      ramp: () => {
        lay(230, 66);
        this.signs.push({ x: x - 110, y: y - 26 });
        lay(130, -36);
        rail.isRamp = true;
        for (let i = 0; i < 6; i++) {
          const t = 0.12 + i * 0.15;
          gem(x + FLIGHT * t, y - LOW - LAUNCH * t + (GRAVITY / 2) * t * t, i % 2 ? 3 : 1);
        }
        start(226, 14);
        lay(290);
      },
    };
    type Maker = keyof typeof makers;
    const weights: Record<Maker, number> = { hills: 1.1, gap: 1.7, rubble: 1.4, bats: tier.bats, double: tier.doubles, ramp: 0.8 };
    let last: Maker = 'hills';
    while (x < tier.length) {
      // Le premier quart ne montre que le b.a.-ba.
      const kinds = (Object.keys(makers) as Maker[]).filter((kind) => kind !== last && (x > tier.length * 0.18 || kind === 'gap' || kind === 'rubble' || kind === 'hills'));
      let roll = Math.random() * kinds.reduce((sum, kind) => sum + weights[kind], 0);
      last = kinds.find((kind) => (roll -= weights[kind]) <= 0) ?? kinds[0]!;
      seam++;
      makers[last]();
      lay(tier.rest * randomBetween(0.6, 1.3));
    }
    lay(260, -y * 0.3);
    const end = x + 120;
    lay(1100);
    return end;
  }

  private heightOn({ bits }: Rail, x: number): number {
    const bit = bits.find(({ to }) => x <= to) ?? bits.at(-1)!;
    const t = clamp((x - bit.from) / (bit.to - bit.from), 0, 1);
    return lerp(bit.y, bit.end, t * t * (3 - 2 * t));
  }
  private slopeOn(rail: Rail, x: number): number {
    return (this.heightOn(rail, Math.min(rail.to, x + 5)) - this.heightOn(rail, Math.max(rail.from, x - 5))) / 10;
  }

  // ── Commandes ──────────────────────────────────────────────────────────────

  press(): void {
    this.held = true;
    this.asked = this.time;
  }
  release(): void {
    this.held = false;
  }

  // ── Déroulé ────────────────────────────────────────────────────────────────

  update(dt: number): void {
    this.time += dt;
    this.effects.update(dt);
    const under = this.rail ?? this.lastRail;
    this.view = damp(this.view, clamp(this.rail ? this.y : Math.min(this.y, this.heightOn(under, this.x)), -400, 400), 3.4, dt);
    if (this.time < READY_TIME) return;
    this.safe = Math.max(0, this.safe - dt);
    if (this.rescue) this.lift(this.rescue, dt);
    else this.ride(dt);
    if (this.endedAt !== null) {
      if (chance(dt * 7)) this.effects.burst(CONFETTI, { x: randomBetween(0.2, 0.8) * this.setup.stage.width, y: randomBetween(0.15, 0.45) * this.setup.stage.height }, 12, 120);
      if (this.time > this.endedAt + PARTY_TIME) this.finish();
      return;
    }
    this.meet();
    if (this.x < this.length) return;
    this.endedAt = this.time;
    this.setup.play(this.medal ? 'evolve' : 'pet', 1, 0.8);
    this.effects.burst(CONFETTI, this.place, 44, 230);
  }

  private ride(dt: number): void {
    const { tier } = this;
    const isOver = this.endedAt !== null;
    const slope = this.rail ? this.slopeOn(this.rail, this.x) : 0;
    const goal = isOver ? clamp((this.length + 90 - this.x) * 2.6, 0, tier.speed) : this.isLaunched ? FLIGHT : tier.speed * (1 + slope * 0.55);
    this.speed = damp(this.speed, goal, isOver ? 8 : this.isLaunched ? 12 : 2.6, dt);
    const before = this.y;
    this.x += this.speed * dt;
    if (this.rail) this.roll(this.rail, slope, dt);
    else {
      const isCut = this.vy < 0 && this.hasJumped && !this.held;
      this.vy += (isCut ? SHORT : GRAVITY) * dt;
      this.y += this.vy * dt;
      this.tilt = damp(this.tilt, clamp(this.vy / 620, -0.42, 0.42), 6, dt);
      this.touch(before);
      // Un saut juste avant le bout d'un tremplin profite quand même de son élan.
      const { isRamp, to } = this.lastRail;
      if (isRamp && this.hasJumped && this.x >= to && this.x - this.speed * dt < to) this.launch();
    }
    if (!isOver && this.time - this.asked < GRACE && (this.rail || (!this.hasJumped && !this.isLaunched && this.time - this.rolled < GRACE))) this.jump();
    if (this.y > this.heightOn(this.lastRail, this.x) + 150) this.fall();
  }

  private roll(rail: Rail, slope: number, dt: number): void {
    this.rolled = this.time;
    this.y = this.heightOn(rail, this.x);
    this.tilt = damp(this.tilt, Math.atan(slope), 16, dt);
    // Les roues claquent sur les joints, et font des étincelles dans les descentes.
    if (Math.floor(this.x / 64) !== Math.floor((this.x - this.speed * dt) / 64)) this.setup.play('pickup', 0.36, 0.1);
    if (chance(dt * (slope > 0.12 ? 40 : 5))) this.spark(1);
    if (this.x < rail.to) return;
    this.rail = null;
    this.hasJumped = false;
    this.vy = slope * this.speed;
    if (rail.isRamp) this.launch();
  }

  private launch(): void {
    this.isLaunched = true;
    this.hasJumped = false;
    this.vy = -LAUNCH;
    this.effects.say('Youhou !', '#d5f2ff', 28, this.place);
    this.setup.play('pet', 1.6, 0.9);
  }

  private jump(): void {
    this.asked = -9;
    this.rail = null;
    this.hasJumped = true;
    this.vy = -JUMP;
    this.setup.play('pet', 1.5, 0.6);
    this.spark(6);
  }

  /** Retombe-t-il sur une voie ? */
  private touch(before: number): void {
    if (this.vy < 0) return;
    for (const rail of this.rails) {
      if (this.x < rail.from - 6 || this.x > rail.to) continue;
      const y = this.heightOn(rail, this.x);
      if (before > y + 7 || this.y < y) continue;
      this.rail = this.lastRail = rail;
      this.y = y;
      this.isLaunched = this.hasJumped = false;
      this.spark(10);
      this.setup.play('drop', 1.3, 0.45);
      return;
    }
  }

  private meet(): void {
    for (const gem of this.gems) {
      if (gem.isTaken || Math.abs(gem.x - this.x) > 24 || Math.abs(gem.y - (this.y - 22)) > 25 || this.rescue) continue;
      gem.isTaken = true;
      this.points += gem.worth;
      const at = { x: this.screenX(gem.x), y: this.screenY(gem.y) };
      this.effects.burst(gem.worth > 1 ? PURPLE : BLUE, at, gem.worth > 1 ? 10 : 6, 110);
      if (this.gems.every(({ seam, isTaken }) => seam !== gem.seam || isTaken)) {
        this.points += SEAM;
        this.seams++;
        this.cheered = this.time;
        this.effects.say(`Filon complet ! +${SEAM}`, '#ffe873', 26, { x: at.x, y: at.y - 20 });
        this.effects.burst(SPARKS, at, 18, 150);
        this.setup.play('evolve', 1.6, 0.35);
      } else if (gem.worth > 1 && this.time - this.cheered > 0.5) {
        this.cheered = this.time;
        this.effects.say('+3', '#e6d0ff', 20, { x: at.x, y: at.y + 34 });
      }
      this.setup.play('pickup', gem.worth > 1 ? 1.7 : 1.25, gem.worth > 1 ? 0.7 : 0.45);
    }
    if (this.safe > 0 || this.rescue) return;
    for (const one of this.hazards) {
      const reach = one.kind === 'bat' ? 26 : 27;
      const isNear = Math.abs(one.x - this.x) < reach && (one.kind === 'bat' ? Math.abs(one.y - (this.y - 22)) < 24 : this.y > one.y - 15 && this.y < one.y + 20);
      if (one.isDone || !isNear) continue;
      one.isDone = true;
      this.speed *= one.kind === 'bat' ? 0.8 : 0.5;
      const at = { x: this.screenX(one.x), y: this.screenY(one.y) - 8 };
      this.effects.burst(one.kind === 'bat' ? ['#8c6fd0', '#5b52aa'] : ['#978abe', '#55477e', '#e6e0f6'], at, 20, 190);
      this.drop(KNOCK, one.kind === 'bat' ? 'Un Nosferapti ! Restez sur la voie dessous' : 'Un éboulis ! Il fallait sauter');
    }
  }

  private drop(count: number, message: string): void {
    const gone = Math.min(this.points, count);
    this.points -= gone;
    this.lost += gone;
    this.safe = SAFE_TIME;
    this.message = message;
    this.messageUntil = this.time + 1.6;
    this.effects.say(gone > 0 ? `-${gone}` : 'Aïe !', '#ffd0c4', 26, this.place);
    this.effects.burst(BLUE, { x: this.place.x, y: this.place.y - 30 }, gone * 3, 170);
    this.setup.play('drop', 0.7, 0.9);
  }

  private fall(): void {
    // Toujours sur la voie du bas, après le trou.
    const next = this.rails.find(({ isHigh, to }) => !isHigh && to > this.x + 60)!;
    const x = Math.max(next.from + 40, this.x);
    this.drop(FALL, 'Des Nosferapti vous repêchent !');
    this.rescue = { age: 0, from: { x: this.x, y: this.y }, to: { x, y: this.heightOn(next, x) } };
    this.lastRail = next;
  }

  private lift(rescue: NonNullable<MineCart['rescue']>, dt: number): void {
    rescue.age += dt;
    const p = clamp(rescue.age / RESCUE_TIME, 0, 1);
    const { from, to } = rescue;
    this.x = lerp(from.x, to.x, p * p * (3 - 2 * p));
    this.y = lerp(from.y, to.y, Math.min(1, p * 1.25)) - Math.sin(p * Math.PI) * 26;
    this.tilt = Math.sin(this.time * 11) * 0.12;
    if (p < 1) return;
    this.rescue = null;
    this.rail = this.lastRail;
    this.hasJumped = this.isLaunched = false;
    this.speed = this.tier.speed * 0.7;
    this.safe = SAFE_TIME;
  }

  private spark(count: number): void {
    const { x, y } = this.place;
    for (let i = 0; i < count; i++) this.effects.add({ color: pick(SPARKS)!, x: x - 14 + randomBetween(-4, 30), y: y + 3, vx: -randomBetween(40, 160), vy: -randomBetween(20, 110), life: randomBetween(0.15, 0.4) });
  }

  private get medal(): Medal | null {
    return judge(this.scale, this.points).medal;
  }

  private finish(): void {
    const { nickname } = this.setup.wild.record;
    const { medal, goal } = judge(this.scale, this.points);
    const seams = this.seams > 0 ? ` ${plural(this.seams, 'filon ramassé', 'filons ramassés')} en entier.` : '';
    const lost = this.lost > 0 ? ` ${plural(this.lost, 'cristal est tombé', 'cristaux sont tombés')} en route.` : '';
    this.outcome = { medal, summary: `${nickname} rapporte ${plural(this.points, 'cristal', 'cristaux')} de la mine !${seams}${lost}${goal ? ` Il en faut ${goal.replace('points ', '')}.` : ''}` };
  }

  // ── Dessin ─────────────────────────────────────────────────────────────────

  private get left(): number {
    return Math.round(Math.min(this.setup.stage.width * (this.setup.stage.width < 330 ? 0.2 : 0.25), 170));
  }
  private get base(): number {
    const { height } = this.setup.stage;
    return Math.round(height * (height > 480 ? 0.58 : 0.64));
  }
  private screenX(x: number): number {
    return this.left + x - this.x;
  }
  private screenY(y: number): number {
    return this.base + y - this.view;
  }
  /** Là où les roues touchent la voie. */
  private get place(): Point {
    return { x: this.left, y: this.screenY(this.y) };
  }

  draw(): void {
    const { stage } = this.setup;
    this.drawCave();
    this.drawStations();
    for (const isHigh of [true, false]) for (const rail of this.rails) if (rail.isHigh === isHigh) this.drawRail(rail);
    for (const { x, y } of this.signs) stage.item(this.decors.cart_sign, this.screenX(x), this.screenY(y) - 6);
    for (const { kind, x, y, isDone } of this.hazards) if (kind === 'rubble' && !isDone && this.isSeen(x)) stage.item(this.decors.cart_rubble, this.screenX(x), this.screenY(y) + 8);
    if (this.tier.isDark) {
      this.drawFront();
      this.drawNight();
    }
    this.drawGems();
    this.drawBats();
    this.drawWagon();
    this.effects.drawSpecks();
    if (!this.tier.isDark) this.drawFront();
    this.effects.drawShouts();
    drawSignal(stage, this.time, stage.height * 0.36);
    if (this.endedAt !== null) stage.text('Terminus !', stage.width / 2, stage.height * 0.26, { size: 38, color: '#ffe873' });
  }

  private isSeen(x: number, margin = 60): boolean {
    const at = this.screenX(x);
    return at > -margin && at < this.setup.stage.width + margin;
  }

  /** La caverne au loin, la voûte et le sol : plus c'est proche, plus ça défile. */
  private drawCave(): void {
    const { stage } = this.setup;
    const { decors } = this;
    const { width, height } = stage;
    const slide = (span: number, pace: number): number => -((((this.x * pace) % span) + span) % span);
    const lake = Math.round(height - 102 - this.view * 0.12);
    stage.fill('#120d28');
    for (let x = slide(512, 0.16); x < width; x += 512) stage.pave(decors.cart_cavern, { x, y: lake - 598, width: 512, height: 700 });
    if (lake + 102 < height) stage.fill('#152a5e', { x: 0, y: lake + 102, width: width + 1, height: height - lake });
    // Le lac scintille.
    for (let i = 0; i < 18; i++) {
      const glow = Math.sin(this.time * 2.4 + i * 2.1);
      if (glow > 0.3) stage.fill(`rgb(170 234 251 / ${Math.round(glow * 55)}%)`, { x: Math.round((((i * 127 - this.x * 0.16) % (width + 20)) + width + 20) % (width + 20)) - 8, y: lake + 6 + ((i * 31) % 72), width: 4 + (i % 4) * 2, height: 1 });
    }
    // Des spores de lumière montent doucement.
    for (let i = 0; i < 22; i++) {
      const x = ((((i * 83 - this.x * 0.3 + Math.sin(this.time + i) * 8) % (width + 10)) + width + 10) % (width + 10)) - 5;
      const y = height - ((((i * 59 + this.time * (7 + (i % 5) * 2)) % height) + height) % height);
      if (Math.sin(this.time * 2 + i * 1.7) > -0.2) stage.speck(i % 3 ? '#7fd6f0' : '#d8b6ff', x, y, i % 4 ? 1 : 2);
    }
    const roof = Math.round(-14 - this.view * 0.3);
    if (roof > 0) stage.fill('#271c4c', { x: 0, y: 0, width: width + 1, height: roof });
    for (let x = slide(448, 0.55); x < width; x += 448) stage.pave(decors.cart_roof, { x, y: roof, width: 448, height: 132 });
  }

  /** Le premier plan, dans l'ombre : le sol de la grotte et ce qui y pousse. */
  private drawFront(): void {
    const { stage } = this.setup;
    const { width, height } = stage;
    const top = height - 62 + Math.max(0, 20 - this.view * 0.3);
    const pace = 1.25;
    for (let i = Math.floor((this.x * pace) / 210) - 1; i * 210 - this.x * pace < width + 100; i++) {
      const at = i * 210 - this.x * pace + ((i * 71) % 60);
      stage.item(this.decors[GROWTHS[((i % GROWTHS.length) + GROWTHS.length) % GROWTHS.length]!], at, top + 80);
    }
    for (let x = -((((this.x * pace) % 448) + 448) % 448); x < width; x += 448) stage.pave(this.decors.cart_floor, { x, y: top, width: 448, height: 110 });
  }

  private drawRail(rail: Rail): void {
    const { stage } = this.setup;
    const { cart_track: track, cart_trestle: trestle, cart_broken: broken } = this.decors;
    const { width } = stage;
    const [from, to] = [Math.max(rail.from, this.x - this.left - 4), Math.min(rail.to, this.x - this.left + width + 4)];
    if (from >= to) return;
    for (let post = Math.ceil((rail.from + 22) / 84) * 84; post < rail.to - 14; post += 84) if (this.isSeen(post)) stage.item(trestle, this.screenX(post), this.screenY(this.heightOn(rail, post)) + 262);
    // Colonne par colonne ; celles de même hauteur se posent d'un bloc.
    const heightAt = (x: number): number => Math.round(this.heightOn(rail, x));
    for (let x = Math.floor(from); x < to; ) {
      const y = heightAt(x);
      const phase = ((x % 64) + 64) % 64;
      let end = x + 1;
      while (end < to && end - x < 64 - phase && heightAt(end) === y) end++;
      stage.column(track, phase, end - x, this.screenX(x), this.screenY(y) - RAIL);
      x = end;
    }
    if (rail.to < this.length && !rail.isRamp && this.isSeen(rail.to)) stage.item(broken, this.screenX(rail.to) + 16, this.screenY(this.heightOn(rail, rail.to)) + STUMP, { cell: 0 });
    if (rail.from > 0 && this.isSeen(rail.from)) stage.item(broken, this.screenX(rail.from) - 16, this.screenY(this.heightOn(rail, rail.from)) + STUMP, { cell: 1 });
  }

  /** Les deux gares : un quai de planches le long de la voie, avec son étai, ses torches et ses affaires de mineur. */
  private drawStations(): void {
    const { stage } = this.setup;
    const torch = Math.floor(this.time * 9) % 6;
    for (const [rail, from, spans] of [[this.rails[0]!, -330, 4], [this.rails.at(-1)!, this.length - 130, 8]] as const) {
      const foot = this.screenY(this.heightOn(rail, from + 200)) + 1;
      const at = (id: DecorId, along: number, cell = 0): void => {
        if (this.isSeen(from + along, 90)) stage.item(this.decors[id], this.screenX(from + along), foot, { cell });
      };
      for (let i = 0; i < spans; i++) if (this.isSeen(from + 64 + i * 128, 90)) stage.item(this.decors.cart_quay, this.screenX(from + 64 + i * 128), foot + 164);
      for (const along of [90, 420, 700]) at('cave_beams', along);
      for (const along of [24, 172, 344, 490, 790]) at('cave_torch', along, torch);
      at('cave_tools', 262);
    }
  }

  private drawGems(): void {
    const { stage } = this.setup;
    for (const { x, y, worth, isTaken } of this.gems) {
      if (isTaken || !this.isSeen(x)) continue;
      const [at, bob] = [this.screenX(x), Math.round(Math.sin(this.time * 3.4 + x / 40) * 2)];
      const cell = (Math.floor(this.time * 8 + x / 30) % 6) + (worth > 1 ? 6 : 0);
      stage.fill(worth > 1 ? 'rgb(182 136 246 / 20%)' : 'rgb(111 208 242 / 20%)', glow(at, this.screenY(y) + bob, worth > 1 ? 15 : 12));
      stage.item(this.decors.cart_gems, at, this.screenY(y) + 13 + bob, { cell });
    }
  }

  private drawBats(): void {
    const { stage } = this.setup;
    const { bat, rescue } = this;
    if (!bat) return;
    const fly = (x: number, y: number, facing: number, phase: number): void => stage.creature({ species: bat, variant: false, x, y: y + 14 + Math.sin(this.time * 6 + phase) * 4, state: 'walk', facing, time: this.time * 1.6 + phase });
    for (const { kind, x, y, isDone } of this.hazards) if (kind === 'bat' && this.isSeen(x)) fly(this.screenX(x), this.screenY(y) - (isDone ? 60 : 0), FACING.left, x / 30);
    if (!rescue) return;
    const { x, y } = this.place;
    for (const side of [-1, 1]) {
      stage.fill('#e6e0f6', { x: Math.round(x + side * 21), y: Math.round(y - 66), width: 1, height: 36 });
      fly(x + side * 21, y - 78, FACING.right, side);
    }
  }

  private drawWagon(): void {
    const { stage, wild } = this.setup;
    const { x, y } = this.place;
    const isParty = this.endedAt !== null && this.speed < 20;
    if (!this.rail && !this.rescue) {
      // Son ombre reste sur la voie, juste dessous.
      const under = this.rails.find((rail) => this.x >= rail.from && this.x <= rail.to && this.heightOn(rail, this.x) >= this.y - 2);
      if (under) stage.shadow(x, this.screenY(this.heightOn(under, this.x)) - 2, clamp(24 - (this.heightOn(under, this.x) - this.y) / 7, 8, 24));
    }
    if (this.safe > 0 && !this.rescue && Math.sin(this.time * 32) > 0.5) return;
    const step = clamp(Math.round(this.tilt / 0.16), -3, 3);
    const jolt = this.rail && this.speed > 60 ? Math.round(Math.abs(Math.sin(this.x / 10)) * 1.2) : 0;
    const at = Math.round(y) + 5 - jolt;
    stage.item(this.decors.cart_wagon, x, at, { cell: 3 + step });
    const hop = isParty ? Math.abs(Math.sin(this.time * 7)) * 9 : this.rail ? 0 : clamp(this.vy / 60, 0, 5);
    stage.creature({ species: wild.species, variant: wild.record.variant, x: x + Math.round(this.tilt * -9), y: at - this.seat, z: hop, state: isParty || this.isLaunched ? 'happy' : 'idle', facing: isParty ? FACING.down : 1, time: this.time * 1.3 });
    // Sa récolte s'entasse autour de lui.
    const heap = Math.min(HEAP.length, Math.ceil(this.points / 7));
    for (const [dx, up, cell] of HEAP.slice(0, heap)) stage.item(this.decors.cart_gems, x + dx, at - up + Math.round(dx * this.tilt), { cell });
    stage.item(this.decors.cart_wagon, x, at, { cell: 10 + step });
    // Ses roues tournent au rythme du chemin parcouru, posées sur la voie penchée comme lui.
    const [c, si] = [Math.cos(step * 0.16), Math.sin(step * 0.16)];
    const turn = (Math.floor(this.x / 6.6) % 6 + 6) % 6;
    for (const side of [-13, 13]) stage.item(this.decors.cart_wheel, x + side * c + 7 * si, at + 14 - (14 - side * si + 7 * c) * 0.878, { cell: turn });
  }

  /** Le noir, percé par la lanterne : des ronds de lumière de plus en plus sombres. */
  private drawNight(): void {
    const { stage } = this.setup;
    const [width, height] = [Math.ceil(stage.width) + 1, Math.ceil(stage.height) + 1];
    const key = `${width}x${height}`;
    const tall = height * 2;
    if (this.night?.key !== key) {
      const [canvas, context] = createCanvas(width, tall);
      const image = context.createImageData(width, tall);
      const dots = [0.06, 0.56, 0.81, 0.31];
      for (let y = 0; y < tall; y++) for (let x = 0; x < width; x++) {
        const dx = x - this.left - 34;
        // La lanterne éclaire surtout devant.
        const r = Math.hypot(dx / (dx > 0 ? 205 : 96), (y - height) / 112);
        const band = clamp((r - 0.42) * 6.4, 0, 4);
        const level = Math.floor(band) + (band % 1 > dots[(x % 2) + (y % 2) * 2]! ? 1 : 0);
        const i = (y * width + x) * 4;
        image.data[i] = 9;
        image.data[i + 1] = 6;
        image.data[i + 2] = 26;
        image.data[i + 3] = [0, 92, 158, 206, 232, 232][level]!;
      }
      context.putImageData(image, 0, 0);
      this.night = { key, canvas };
    }
    const y = clamp(Math.round(this.place.y) - 24, 0, height);
    stage.slice(this.night.canvas, { x: 0, y: height - y, width, height }, 0, 0);
  }
}

/** Un halo rond, ligne par ligne. */
function glow(x: number, y: number, radius: number): Path2D {
  const path = new Path2D();
  for (let row = -radius; row < radius; row += 2) {
    const half = Math.round(Math.sqrt(radius * radius - row * row));
    path.rect(Math.round(x) - half, Math.round(y) + row, half * 2, 2);
  }
  return path;
}
