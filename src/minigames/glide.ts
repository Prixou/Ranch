import { chance, clamp, damp, lerp, pick, randomBetween } from '../core/math';
import { plural } from '../core/text';
import type { ItemDef, Point, SpeciesDef } from '../core/types';
import { CONFETTI, DUST, paintCliff, type Scale } from './alps';
import { Effects } from './effects';
import { decorOf, drawSignal, judge, READY_TIME, tierOf, type Minigame, type MinigameSetup, type Outcome } from './minigame';
import { FACING, type Prop } from './stage';

const FLIGHT_TIME = 42;
/** Demi-largeur du couloir de vol. */
const LANE = 92;
/** Place du planeur sur l'écran, en part de sa hauteur ; au doigt, il ne dépend que de gauche et droite. */
const PLACE = 0.36;
/** Assez bas pour que sa voile ne passe jamais sous la barre du haut. */
const MIN_TOP = 106;
const SPEED = [104, 158] as const;
const KEY_SPEED = 190;
/** Hauteur gagnée dans un souffle chaud, perdue en cognant, et celle d'un nouveau départ. */
const LIFT = 36;
const BUMP = 24;
const RESTART = 55;
/** Au-dessus de ces hauteurs, un ballon compte double, puis triple. */
const LAYERS = [34, 67] as const;
const DAZED_TIME = 0.8;
const SAFE_TIME = 1.4;
const TOUCH_TIME = 1.7;
const LANDING_TIME = 1.5;
const PARTY_TIME = 1.7;
/** L'atterrissage : écart au centre de la cible, et ce qu'il rapporte. */
const LANDINGS = [[13, 30, 'Dans le mille !'], [30, 18, 'Superbe !'], [56, 8, 'Bien posé !']] as const;
const BIRD = 'pokemon_0021';
/** Par palier : la chute par seconde, l'allure, les obstacles et la force du vent. */
const TIERS = [
  { sink: 8, pace: 1, hurdles: 0.35, birds: 0.2, wind: 0 },
  { sink: 9.4, pace: 1.14, hurdles: 0.6, birds: 0.45, wind: 46 },
  { sink: 10.6, pace: 1.3, hurdles: 0.85, birds: 0.6, wind: 72 },
] as const;
const MEDAL_AT: readonly Scale[] = [
  [['gold', 270], ['silver', 185], ['bronze', 85]],
  [['gold', 285], ['silver', 200], ['bronze', 95]],
  [['gold', 305], ['silver', 215], ['bronze', 105]],
];
/** Les ballons, dans l'ordre de leur planche. */
const KINDS = {
  red: { cell: 0, points: 1, colors: ['#f78a6c', '#ffe6d2', '#e3564a'] },
  blue: { cell: 1, points: 2, colors: ['#94c8f3', '#ffffff', '#63a2e2'] },
  gold: { cell: 2, points: 5, colors: ['#ffe873', '#fffdf5', '#f7c545'] },
} as const;
/** Distance entre deux terrasses. */
const TERRACE = 372;
/** Un décor tous les tant de pixels, d'un côté puis de l'autre. */
const SPREAD = 27;
const DECORS = ['alp_wall', 'alp_flowers', 'alp_cairn', 'alp_rock_small', 'alp_rock_big', 'alp_spire', 'pine', 'glide_target', 'glide_balloons', 'glider_wing'] as const;

interface Balloon {
  kind: keyof typeof KINDS;
  x: number;
  d: number;
  isTaken: boolean;
}
/** Un souffle chaud à prendre, une aiguille ou un Piafabec à éviter. */
interface Thing {
  kind: 'warm' | 'spire' | 'bird';
  x: number;
  d: number;
  way: 1 | -1;
  isSpent: boolean;
}
interface Gust {
  d: number;
  length: number;
  way: 1 | -1;
}
type Phase = 'fly' | 'touch' | 'land' | 'party';

/** Une longue descente sous la voile : on gobe des ballons, on remonte dans les souffles chauds, et l'on se pose sur la cible. */
export class WingGlide implements Minigame {
  outcome: Outcome | null = null;
  private time = 0;
  private phase: Phase = 'fly';
  private phaseTime = 0;
  private flown = 0;
  private distance = 0;
  private points = 0;
  private popped = 0;
  private altitude = 88;
  private x = 0;
  private lean = 0;
  private aim = 0;
  private keys: -1 | 0 | 1 = 0;
  private dazed = 0;
  private safe = 0;
  private landing = '';
  private balloons: Balloon[] = [];
  private things: Thing[] = [];
  private gusts: Gust[] = [];
  private nextRow = 300;
  private nextWarm = 620;
  private last = 0;
  private lastFigure = -1;
  /** Où se pose la cible : fixé quand elle entre en vue. */
  private targetAt: number | null = null;
  private targetX = 0;
  private readonly tier: (typeof TIERS)[number];
  private readonly scale: Scale;
  private readonly effects: Effects;
  private readonly bird: SpeciesDef | undefined;
  private readonly decors: Record<(typeof DECORS)[number], ItemDef | undefined>;

  constructor(private readonly setup: MinigameSetup) {
    const tier = tierOf(setup.difficulty);
    this.tier = TIERS[tier];
    this.scale = MEDAL_AT[tier]!;
    this.effects = new Effects(setup.stage, { gravity: 80, lift: 20, life: [0.4, 0.9], last: 0.9, above: 44, rise: 26, ceiling: 46 });
    this.bird = setup.content.species.get(BIRD);
    this.decors = Object.fromEntries(DECORS.map((id) => [id, decorOf(setup.content, id)])) as WingGlide['decors'];
    this.lay();
  }

  get hint(): string {
    if (this.phase === 'party') return 'Terminé !';
    if (this.phase === 'land') return this.landing || 'Tout doux…';
    if (this.phase === 'touch') return 'Trop bas ! Il reprend son élan.';
    if (this.targetAt !== null) return 'Visez le centre de la cible !';
    if (this.altitude < 26) return 'Vite, un souffle chaud pour remonter !';
    if (this.gusts.some((gust) => this.isIn(gust))) return 'Le vent vous pousse !';
    if (this.popped < 3) return 'Guidez-le vers les ballons';
    return this.multiplier > 1 ? `Vol haut : les ballons comptent ${this.multiplier === 2 ? 'double' : 'triple'} !` : 'Plus il vole haut, plus un ballon rapporte';
  }

  get score(): string {
    return `${plural(this.points, 'point')}\n${Math.ceil(clamp(FLIGHT_TIME - this.flown, 0, FLIGHT_TIME))} s`;
  }

  private get multiplier(): 1 | 2 | 3 {
    return this.altitude >= LAYERS[1] ? 3 : this.altitude >= LAYERS[0] ? 2 : 1;
  }

  // ── Commandes ──────────────────────────────────────────────────────────────

  press(point: Point): void {
    this.move(point);
  }

  move({ x }: Point): void {
    this.aim = clamp(x - this.setup.stage.width / 2, -LANE, LANE);
  }

  steer(direction: -1 | 0 | 1): void {
    this.keys = direction;
  }

  // ── Parcours ───────────────────────────────────────────────────────────────

  private get here(): number {
    return Math.max(MIN_TOP, this.setup.stage.height * PLACE);
  }
  private get pace(): number {
    return lerp(...SPEED, clamp(this.flown / FLIGHT_TIME, 0, 1)) * this.tier.pace;
  }

  /** Prépare ce qui va monter à l'écran. */
  private lay(): void {
    const horizon = this.distance + this.setup.stage.height + 160;
    while (this.nextRow < horizon && this.targetAt === null) this.plant();
    while (this.nextWarm < horizon && this.targetAt === null) {
      this.things.push({ kind: 'warm', x: randomBetween(-LANE + 22, LANE - 22), d: this.nextWarm, way: 1, isSpent: false });
      // Un souffle toutes les six secondes environ : de quoi tenir, sans jamais flâner.
      this.nextWarm += this.pace * randomBetween(4.6, 6.2);
    }
    const isNear = ({ d }: { d: number }): boolean => d > this.distance - 260;
    this.balloons = this.balloons.filter((one) => isNear(one) && !one.isTaken);
    this.things = this.things.filter(isNear);
    this.gusts = this.gusts.filter(({ d, length }) => d + length > this.distance - 200);
  }

  private balloon(kind: Balloon['kind'], x: number, ahead: number): void {
    this.balloons.push({ kind, x: clamp(x, -LANE, LANE), d: this.nextRow + ahead, isTaken: false });
  }

  /** Une figure de plus, jamais deux fois la même de suite. */
  private plant(): void {
    const { tier } = this;
    const way = pick([-1, 1] as const)!;
    const isEarly = this.nextRow < 700;
    const hurdle = (x: number, ahead: number): void => {
      if (!isEarly) this.things.push({ kind: 'spire', x, d: this.nextRow + ahead, way: 1, isSpent: false });
    };
    const figures: readonly (() => number)[] = [
      // Une courbe de ballons rouges, un doré au bout.
      () => {
        for (let i = 0; i < 6; i++) this.balloon(i === 5 ? 'gold' : 'red', this.last + way * Math.sin(i * 0.55) * 64, i * 40);
        return 280;
      },
      // Un zigzag bleu entre deux aiguilles.
      () => {
        for (let i = 0; i < 4; i++) this.balloon('blue', way * (i % 2 ? 48 : -48), i * 74);
        if (chance(tier.hurdles)) for (const i of [1, 2]) hurdle(way * (i % 2 ? -54 : 54), i * 74);
        return 330;
      },
      // Le doré bien gardé, ou trois rouges tranquilles.
      () => {
        this.balloon('gold', way * 66, 40);
        hurdle(way * 22, 44);
        for (let i = 0; i < 3; i++) this.balloon('red', way * -58, i * 34);
        return 170;
      },
      // Un bouquet serré.
      () => {
        const x = randomBetween(-50, 50);
        for (const [dx, ahead, kind] of [[0, 0, 'red'], [-20, 26, 'blue'], [20, 26, 'blue'], [0, 52, 'gold'], [-20, 78, 'red'], [20, 78, 'red']] as const) this.balloon(kind, x + dx, ahead);
        return 190;
      },
      // Des Piafabec qui traversent devant des ballons.
      () => {
        for (let i = 0; i < 4; i++) this.balloon(i === 2 ? 'gold' : 'blue', this.last * -0.6 + way * i * 14, i * 46);
        if (!isEarly && chance(tier.birds + 0.3)) for (let i = 0; i < 3; i++) this.things.push({ kind: 'bird', x: -way * (LANE + 30 + i * 26), d: this.nextRow + 90 + i * 24, way, isSpent: false });
        return 260;
      },
      // Un couloir de vent.
      () => {
        if (tier.wind === 0 || isEarly) {
          this.balloon('blue', way * 40, 0);
          return 90;
        }
        this.gusts.push({ d: this.nextRow, length: 300, way });
        for (let i = 0; i < 5; i++) this.balloon(i % 2 ? 'blue' : 'red', -way * (20 + i * 12), 20 + i * 56);
        return 330;
      },
    ];
    let index = Math.floor(Math.random() * figures.length);
    if (index === this.lastFigure) index = (index + 1) % figures.length;
    this.lastFigure = index;
    const length = figures[index]!();
    this.last = this.balloons.at(-1)?.x ?? 0;
    this.nextRow += length + randomBetween(30, 70);
  }

  private isIn({ d, length }: Gust): boolean {
    const at = this.distance + this.here;
    return at > d && at < d + length;
  }

  // ── Déroulé ────────────────────────────────────────────────────────────────

  update(dt: number): void {
    this.time += dt;
    this.phaseTime += dt;
    this.effects.update(dt);
    if (this.time < READY_TIME) return;
    this.dazed = Math.max(0, this.dazed - dt);
    this.safe = Math.max(0, this.safe - dt);
    if (this.phase === 'fly') this.fly(dt);
    else if (this.phase === 'touch') {
      this.flown += dt;
      this.distance += this.pace * 0.35 * dt;
      this.altitude = this.phaseTime < 0.7 ? 0 : RESTART * clamp((this.phaseTime - 0.7) / (TOUCH_TIME - 0.7), 0, 1);
      if (this.phaseTime >= TOUCH_TIME) this.enter('fly');
    } else if (this.phase === 'land') {
      this.altitude = Math.max(0, this.altitude - dt * 90);
      this.x = damp(this.x, this.targetX + clamp(this.x - this.targetX, -80, 80), 8, dt);
      if (this.phaseTime > LANDING_TIME) this.enter('party');
    } else if (this.phaseTime > PARTY_TIME) this.finish();
  }

  private fly(dt: number): void {
    const { stage } = this.setup;
    this.flown += dt;
    if (this.keys !== 0) this.aim = clamp(this.aim + this.keys * KEY_SPEED * dt, -LANE, LANE);
    const wind = this.gusts.find((gust) => this.isIn(gust));
    const before = this.x;
    this.x = damp(this.x, this.dazed > 0 ? this.x : this.aim, 7.5, dt);
    if (wind) this.x = clamp(this.x + wind.way * this.tier.wind * dt, -LANE, LANE);
    this.lean = damp(this.lean, clamp((this.x - before) / Math.max(dt, 0.001) / 420, -0.4, 0.4), 9, dt);
    this.distance += this.pace * dt * (this.dazed > 0 ? 0.6 : 1);
    this.altitude = Math.max(0, this.altitude - this.tier.sink * dt);
    this.lay();
    this.meet(dt);
    // La fin approche : la cible entre par le bas de l'écran.
    if (this.targetAt === null && this.flown > FLIGHT_TIME - (stage.height - this.here + 40) / this.pace) {
      this.targetAt = this.distance + stage.height + 40;
      this.targetX = randomBetween(-54, 54);
      this.balloons = this.balloons.filter(({ d }) => d < this.targetAt! - 90);
      this.things = this.things.filter(({ d }) => d < this.targetAt! - 130);
    }
    if (this.targetAt !== null) this.altitude = Math.max(this.altitude, 8);
    if (this.targetAt !== null && this.distance + this.here + 26 >= this.targetAt) return this.touchDown();
    if (this.altitude <= 0) {
      this.enter('touch');
      this.effects.say('Trop bas !', '#ffd0c4', 24, this.place);
      this.effects.burst(DUST, { x: this.place.x, y: this.place.y + 30 }, 14, 90);
      this.setup.play('drop', 0.7, 0.8);
      this.safe = TOUCH_TIME + SAFE_TIME;
    }
  }

  private get place(): Point {
    return { x: this.setup.stage.width / 2 + this.x, y: this.here };
  }

  /** Ballons, souffles et obstacles qu'il croise. */
  private meet(dt: number): void {
    const at = this.distance + this.here;
    for (const one of this.balloons) {
      if (one.isTaken || Math.abs(one.d - at) > 25 || Math.abs(one.x - this.x) > 24) continue;
      one.isTaken = true;
      this.popped++;
      const { points, colors } = KINDS[one.kind];
      const gain = points * this.multiplier;
      this.points += gain;
      const spot = { x: this.setup.stage.width / 2 + one.x, y: this.screenY(one.d) - 16 };
      this.effects.burst(colors, spot, 14, 130);
      this.effects.say(`+${gain}`, one.kind === 'gold' ? '#ffe873' : '#fffdf5', one.kind === 'gold' ? 24 : 18, spot);
      this.setup.play('pickup', 0.8 + this.multiplier * 0.18 + (one.kind === 'gold' ? 0.3 : 0), 0.7);
    }
    for (const thing of this.things) {
      if (thing.kind === 'bird') thing.x += thing.way * 74 * dt;
      if (thing.isSpent || Math.abs(thing.d - at) > (thing.kind === 'warm' ? 30 : 16)) continue;
      if (Math.abs(thing.x - this.x) > (thing.kind === 'warm' ? 32 : 23)) continue;
      if (thing.kind === 'warm') {
        thing.isSpent = true;
        this.altitude = Math.min(100, this.altitude + LIFT);
        this.effects.burst(['#ffe9c0', '#fffdf5', '#ffc98a'], this.place, 18, 120);
        this.effects.say('Ça monte !', '#ffe9c0', 22, this.place);
        this.setup.play('wind', 1.3, 0.8);
      } else if (this.safe <= 0) {
        thing.isSpent = true;
        this.dazed = DAZED_TIME;
        this.safe = SAFE_TIME;
        this.altitude = Math.max(1, this.altitude - BUMP);
        this.effects.burst(DUST, this.place, 14, 130);
        this.effects.say('Aïe !', '#ffd0c4', 24, this.place);
        this.setup.play('drop', 0.6, 0.9);
      }
    }
  }

  private touchDown(): void {
    this.enter('land');
    const away = Math.abs(this.x - this.targetX);
    const [, bonus, word] = LANDINGS.find(([radius]) => away <= radius) ?? [0, 0, 'À côté de la cible !'];
    this.points += bonus;
    this.landing = word;
    const { place } = this;
    this.effects.say(bonus > 0 ? `${word} +${bonus}` : word, bonus > 0 ? '#ffe873' : '#ffd0c4', 26, place);
    if (bonus > 0) this.effects.burst(CONFETTI, { x: place.x, y: place.y + 20 }, 16 + bonus, 180);
    this.setup.play(bonus > 0 ? 'evolve' : 'pet', bonus > 20 ? 1.2 : 1, 0.7);
  }

  private enter(phase: Phase): void {
    this.phase = phase;
    this.phaseTime = 0;
  }

  private finish(): void {
    const { nickname } = this.setup.wild.record;
    const { medal, advice } = judge(this.scale, this.points);
    this.outcome = { medal, summary: `${plural(this.points, 'point')} et ${plural(this.popped, 'ballon')}. ${medal ? `${nickname} a encore la tête dans les nuages !` : 'Restez bien haut : les ballons y valent plus.'}${advice}` };
  }

  // ── Dessin ─────────────────────────────────────────────────────────────────

  private screenY(d: number): number {
    return Math.round(d - this.distance);
  }

  draw(): void {
    const { stage } = this.setup;
    const { width, height } = stage;
    const middle = width / 2;
    stage.ground(0, -Math.round(this.distance));
    this.drawLand();
    if (this.targetAt !== null) stage.item(this.decors.glide_target, middle + this.targetX, this.screenY(this.targetAt) + 41);
    this.drawThings(false);
    // Son ombre, au loin en bas quand il est haut.
    const { x, y } = this.place;
    const drop = 26 + this.altitude * 0.62;
    stage.shadow(x + this.altitude * 0.16, y + drop, 15 - this.altitude * 0.05);
    for (const one of this.balloons) if (!one.isTaken) this.drawBalloon(one, middle);
    this.drawThings(true);
    this.drawWind();
    this.drawGlider(x, y + (this.phase === 'fly' ? 0 : 26 - this.altitude * 0.3));
    this.effects.drawSpecks();
    this.effects.drawShouts();
    this.drawGauge();
    drawSignal(stage, this.time, height * 0.6);
    if (this.phase === 'party') stage.text('Terminé !', middle, height * 0.68, { size: 36, color: '#ffe873' });
  }

  /** Les alpages défilent : terrasses de granit, sapins, rochers et fleurs, toujours les mêmes au même endroit. */
  private drawLand(): void {
    const { stage } = this.setup;
    const { width, height } = stage;
    const { decors } = this;
    const half = width / 2;
    for (let i = Math.max(0, Math.floor((this.distance - 200) / TERRACE)); i * TERRACE < this.distance + height + 60; i++) {
      const y = this.screenY(i * TERRACE + 210);
      if (i === 0 || y < -80 || y > height + 10 || (this.targetAt !== null && i * TERRACE + 210 > this.targetAt - 150)) continue;
      stage.still('wall', (still) => {
        still.ground();
        paintCliff(still, decors.alp_wall, { x: 0, y: 20, width, height: 46 });
      }, { x: 0, y: y - 20, width, height: 78 });
    }
    const props: Prop[] = [];
    for (let i = Math.max(0, Math.floor((this.distance - 90) / SPREAD)); i * SPREAD < this.distance + height + 110; i++) {
      const at = i * SPREAD;
      const near = (at + TERRACE - 210) % TERRACE;
      if (near < 84 || near > TERRACE - 14 || (this.targetAt !== null && at > this.targetAt - 70)) continue;
      const seed = (i * 7919) % 97;
      const side = i % 2 ? 1 : -1;
      const x = side * (half < 130 ? 72 + (seed % 40) : 104 + ((seed * 13) % Math.max(20, half - 96)));
      const [def, cell] = ([[decors.pine, 0], [decors.alp_flowers, 1], [decors.alp_rock_small, 0], [decors.alp_flowers, 2], [decors.pine, 0], [decors.alp_rock_big, 0], [decors.alp_flowers, 0], [decors.alp_cairn, 0]] as const)[seed % 8]!;
      props.push({ def, x: Math.round(half + x), y: this.screenY(at), cell });
    }
    stage.dress(props);
  }

  private drawThings(isAbove: boolean): void {
    const { stage } = this.setup;
    const middle = stage.width / 2;
    for (const thing of this.things) {
      const y = this.screenY(thing.d);
      if (y < -90 || y > stage.height + 90) continue;
      if (thing.kind === 'warm' && !isAbove && !thing.isSpent) this.drawWarm(middle + thing.x, y);
      if (thing.kind === 'spire' && isAbove) stage.dress([{ def: this.decors.alp_spire, x: middle + thing.x, y: y + 26 }]);
      if (thing.kind === 'bird' && isAbove && this.bird) {
        stage.shadow(middle + thing.x, y + 52, 8);
        stage.creature({ species: this.bird, variant: false, x: middle + thing.x, y: y + 10 + Math.sin(this.time * 6 + thing.d) * 3, state: 'walk', facing: thing.way > 0 ? FACING.right : FACING.left, time: this.time });
      }
    }
  }

  /** Un souffle chaud : une spirale claire qui monte du sol. */
  private drawWarm(x: number, y: number): void {
    const { stage } = this.setup;
    const glow = new Path2D();
    glow.ellipse(x, y + 16, 34, 17, 0, 0, Math.PI * 2);
    stage.fill('rgb(255 226 160 / 34%)', glow);
    for (let ring = 0; ring < 5; ring++) {
      const rise = (this.time * 0.55 + ring / 5) % 1;
      const radius = 15 + rise * 15;
      for (let i = 0; i < 16; i++) {
        const a = (i / 16) * Math.PI * 1.45 + this.time * 4 + ring * 1.3;
        const size = i > 12 ? 3 : i > 6 ? 2 : 1;
        stage.fill(`rgb(255 250 225 / ${Math.round(Math.sin(rise * Math.PI) * (30 + i * 4))}%)`, { x: Math.round(x + Math.cos(a) * radius), y: Math.round(y + 18 - rise * 48 + Math.sin(a) * radius * 0.45), width: size, height: size });
      }
    }
    for (const lift of [0, 9]) for (const side of [-1, 1]) for (let i = 0; i < 5; i++) stage.fill('rgb(255 253 245 / 90%)', { x: Math.round(x + side * i * 2 - 1), y: Math.round(y - 12 + i * 2 + lift - ((this.time * 14) % 8)), width: 2, height: 3 });
  }

  private drawBalloon({ kind, x, d }: Balloon, middle: number): void {
    const { stage } = this.setup;
    const y = this.screenY(d);
    if (y < -50 || y > stage.height + 50) return;
    stage.shadow(middle + x + 8, y + 58, 6);
    stage.item(this.decors.glide_balloons, middle + x + Math.sin(this.time * 1.7 + d) * 2, y + 14 + Math.sin(this.time * 2.3 + d) * 2, { cell: KINDS[kind].cell });
  }

  private drawWind(): void {
    const { stage } = this.setup;
    for (const gust of this.gusts)
      for (let i = 0; i < 16; i++) {
        const y = this.screenY(gust.d + ((i + 0.5) / 16) * gust.length);
        const run = (this.time * 1.4 + i * 0.37) % 1;
        const long = 24 + (i % 4) * 9;
        const x = stage.width / 2 + gust.way * (lerp(-LANE - 40, LANE + 20, run) - long / 2);
        stage.fill(`rgb(255 255 255 / ${Math.round(Math.sin(run * Math.PI) * 75)}%)`, { x: Math.round(x), y, width: long, height: 2 });
      }
  }

  /** La voile, ses suspentes, et le Pokémon dessous qui regarde le paysage. */
  private drawGlider(x: number, y: number): void {
    const { stage, wild } = this.setup;
    const { time, lean } = this;
    if (this.safe > 0 && this.dazed <= 0 && this.phase === 'fly' && Math.floor(time * 12) % 2) return;
    const isDown = (this.phase === 'land' || this.phase === 'party') && this.altitude <= 0;
    const angle = -lean * 0.8 + (this.dazed > 0 ? Math.sin(time * 26) * 0.16 : Math.sin(time * 2) * 0.03);
    const tall = stage.sizeOf(wild.species, wild.record.variant).height;
    const top = y - tall + 4;
    const sway = Math.sin(angle) * 26;
    if (!isDown) {
      for (const side of [-1, 1]) for (const reach of [16, 36]) for (let i = 0; i <= 12; i++) {
        const t = i / 12;
        stage.speck('#5a4660', lerp(x + side * 4, x + sway + side * reach, t), lerp(top + 9, top - 20 + (reach > 20 ? 6 : 0) + side * angle * 34, t), 1);
      }
      stage.item(this.decors.glider_wing, x + sway, top - 4, { angle, pivot: 0.5 });
    } else stage.item(this.decors.glider_wing, x + 6, y - 14, { squash: 0.28 });
    stage.creature({ species: wild.species, variant: wild.record.variant, x, y, z: this.phase === 'party' ? Math.abs(Math.sin(time * 7)) * 9 : 0, state: isDown ? 'happy' : 'idle', facing: FACING.down, time, angle: isDown ? 0 : -angle * 0.7 });
  }

  /** La jauge de hauteur : trois étages, et ce que chacun multiplie. */
  private drawGauge(): void {
    const { stage } = this.setup;
    const tall = Math.min(150, Math.round(stage.height * 0.36));
    const [x, top] = [13, Math.round(stage.height * 0.5 - tall / 2)];
    stage.fill('rgb(43 28 60 / 70%)', { x: x - 6, y: top - 2, width: 12, height: tall + 4 });
    const layer = (from: number, to: number, color: string): void => stage.fill(color, { x: x - 4, y: Math.round(top + tall * (1 - to / 100)), width: 8, height: Math.round((tall * (to - from)) / 100) });
    layer(0, LAYERS[0], '#e78a6c');
    layer(LAYERS[0], LAYERS[1], '#f2cc62');
    layer(LAYERS[1], 100, '#8fd0a0');
    const at = Math.round(top + tall * (1 - this.altitude / 100));
    stage.fill('#3b2742', { x: x - 8, y: at - 3, width: 16, height: 6 });
    stage.fill('#fffdf5', { x: x - 7, y: at - 2, width: 14, height: 4 });
    stage.text(`×${this.multiplier}`, x + 17, at, { size: 18, color: this.multiplier === 3 ? '#b8f0c0' : this.multiplier === 2 ? '#ffe873' : '#ffd0c4' });
  }
}
