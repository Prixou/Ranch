import { chance, clamp, damp, lerp, pick, randomBetween, shuffled } from '../core/math';
import { plural } from '../core/text';
import type { ItemDef, Medal, Point, SpeciesDef } from '../core/types';
import { CONFETTI, type Scale } from './alps';
import { Effects } from './effects';
import { ledgeAt, LEDGE, paintGlade, type Glade } from './fightScene';
import { decorOf, drawFinale, drawSignal, FINALE, judge, MINIGAME_INFO, READY_TIME, tierOf, type Minigame, type MinigameSetup, type Outcome, type Player } from './minigame';
import { FACING, type Prop } from './stage';

/** Durée de la bataille. */
const LAST = 50;
/** Par palier : combien se montrent à la fois, combien de temps, pause entre deux, part de ceux qui lancent, vol de leur boule, boules en l'air à la fois, coureurs et avalanche de Charibari (toutes les … secondes). */
export const FIGHT_TIERS = [
  { shown: 2, up: 2.9, rest: 0.75, throwers: 0.45, flight: 1.35, inAir: 1, runner: 0, roller: 0 },
  { shown: 3, up: 2.4, rest: 0.6, throwers: 0.55, flight: 1.15, inAir: 1, runner: 6.5, roller: 0 },
  { shown: 3, up: 2.1, rest: 0.5, throwers: 0.65, flight: 1, inAir: 2, runner: 8, roller: 10 },
] as const;
const MEDAL_AT: readonly Scale[] = [
  [['gold', 42], ['silver', 28], ['bronze', 14]],
  [['gold', 44], ['silver', 29], ['bronze', 16]],
  [['gold', 46], ['silver', 27], ['bronze', 15]],
];
/** À deux : un fort chacun, de part et d'autre du milieu ; en face, on lance plus souvent, et une boule de plus à la fois. */
const DUO = { side: [47, 62], throwers: 0.22, inAir: 1 } as const;
/** Au bouquet final, tout le monde sort à la fois, sans plus rien lancer. */
const RUSH = { shown: 5, rest: 0.16, wary: 0.9 } as const;
/** Temps pour rouler une grosse boule, et ce qu'elle éclabousse. */
const [GROW, SPLASH] = [0.75, 44];
/** Le temps de se remettre à l'abri, de reprendre une boule, et de se secouer. */
const [DUCK, RELOAD, SNOWED] = [0.16, 0.24, 1.3];
/** À partir de combien de touches d'affilée chacune compte double. */
const STREAK = 3;
const PARTY_TIME = 2.6;
const [RUN_SPEED, ROLL_TIME] = [92, 4.8];
/** Un doigt cache ce qu'il vise : la mire se tient au-dessus. */
const OVER_FINGER = 34;
const GIANT = 'pokemon_0878';
export const FLAKES = ['#ffffff', '#e6eefa', '#c8d8f0'] as const;
const DECORS = ['fight_wall', 'fight_glacier', 'fight_fort', 'fight_heap', 'fight_ball', 'fight_bigball', 'fight_splat', 'fight_clump', 'slide_snowball', 'frost_lantern', 'frost_skis', 'frost_cocoa', 'frost_balls', 'frost_shards', 'frost_feast', 'alp_pal', 'alp_mound', 'snowy_rock_big', 'snowy_rock_small', 'snowy_bush', 'pine'] as const;
type DecorId = (typeof DECORS)[number];

/** À quelle hauteur se tient celui qui se montre : juste au-dessus des créneaux. */
export const FEET = { fight_wall: 27, fight_glacier: 17 } as const;

/** Un rempart d'en face, et celui qui s'y cache. */
export interface Spot extends Point {
  kind: 'fight_wall' | 'fight_glacier';
  species: SpeciesDef | undefined;
  /** À l'abri, debout, ou coiffé de neige ; depuis combien de temps. */
  state: 'down' | 'up' | 'hit';
  age: number;
  /** Quand il lance, une fois debout ; jamais s'il ne fait que regarder. */
  throwsAt: number;
  /** Touché, il se méfie : temps avant qu'il n'ose ressortir. */
  wary: number;
  /** De 0, caché, à 1, debout. */
  rise: number;
}
/** Le nôtre, ou l'un des deux : chacun derrière son fort. */
export interface Hero {
  player: Player;
  /** -1 à gauche, 1 à droite, 0 s'il est seul ; et l'écart avec le milieu, en pixels. */
  rank: number;
  side: number;
  /** De 0, baissé, à 1, debout sur la marche. */
  rise: number;
  threwAt: number;
  snowed: number;
}
export interface Ball {
  from: Point;
  to: Point;
  age: number;
  flight: number;
  arc: number;
  isBig: boolean;
  /** Celui des nôtres qu'elle vise, si elle vient d'en face. */
  at: Hero | null;
}
interface Runner extends Point {
  species: SpeciesDef | undefined;
  way: 1 | -1;
  /** Depuis quand il a roulé dans la neige. */
  fallen: number | null;
}
interface Roller extends Point {
  age: number;
  from: Point;
  at: Hero;
  life: number;
  flash: number;
}

/** Deux forts, une clairière, et des boules de neige : on se dresse pour viser, on se baisse pour ne rien prendre. */
export class SnowballFight implements Minigame {
  outcome: Outcome | null = null;
  readonly showsCursor = true;
  readonly sight = { width: 230, height: 330 };
  protected time = 0;
  protected aim: Point;
  /** Depuis quand on vise ; rien si l'on est à l'abri. */
  protected held: number | null = null;
  protected readonly heroes: readonly Hero[];
  /** Celui qui vise, ou qui vient de lancer. */
  protected hero: Hero;
  protected points = 0;
  protected hits = 0;
  protected streak = 0;
  protected endedAt: number | null = null;
  protected nextRunner: number;
  protected nextRoller: number;
  protected waiting = 0.2;
  protected readonly spots: Spot[] = [];
  protected balls: Ball[] = [];
  protected runners: Runner[] = [];
  protected roller: Roller | null = null;
  protected splats: (Point & { cell: number; age: number })[] = [];
  protected glade!: Glade;
  protected size = '';
  protected terrain: HTMLCanvasElement | null = null;
  protected props: Prop[] = [];
  protected readonly tier: (typeof FIGHT_TIERS)[number];
  protected readonly scale: Scale;
  protected readonly effects: Effects;
  protected readonly cast: SpeciesDef[];
  protected giant: SpeciesDef | undefined;
  protected readonly decors: Record<DecorId, ItemDef | undefined>;

  constructor(protected readonly setup: MinigameSetup) {
    const { content, stage, difficulty, wild } = setup;
    this.tier = FIGHT_TIERS[tierOf(difficulty)];
    this.scale = MEDAL_AT[tierOf(difficulty)]!;
    this.heroes = [wild, ...(setup.mate ? [setup.mate] : [])].map((player, i) => ({ player, side: 0, rank: setup.mate ? i * 2 - 1 : 0, rise: 0, threwAt: -9, snowed: 0 }));
    this.hero = this.heroes[0]!;
    this.effects = new Effects(stage, { gravity: 330, lift: 60, life: [0.3, 0.75], last: 1, above: 30, rise: 26, ceiling: 62 });
    this.decors = Object.fromEntries(DECORS.map((id) => [id, decorOf(content, id)])) as SnowballFight['decors'];
    this.cast = shuffled((MINIGAME_INFO.fight.cast ?? []).filter((id) => id !== GIANT && id !== wild.species.id && id !== setup.mate?.species.id).flatMap((id) => content.species.get(id) ?? []));
    this.giant = content.species.get(GIANT);
    this.nextRunner = this.tier.runner > 0 ? 6 : Infinity;
    this.nextRoller = this.tier.roller > 0 ? 9 : Infinity;
    this.lay();
    this.aim = { x: stage.width / 2, y: stage.height * 0.4 };
  }

  get hint(): string {
    if (this.endedAt !== null) return 'La bataille est finie !';
    if (this.isRush) return 'Ils sont tous dehors : lancez, lancez !';
    if (this.heroes.every(({ snowed }) => snowed > 0)) return this.isDuo ? 'Ils se secouent…' : 'Il se secoue…';
    if (this.roller && this.roller.age > 0.5) return 'Une boule géante : cassez-la !';
    const danger = this.balls.find(({ at, age, flight }) => at && age > flight * 0.35)?.at;
    if (danger && this.isDuo) return this.held !== null && danger === this.hero ? 'Relâchez, il est visé !' : `Faites lancer celui de ${danger.side < 0 ? 'droite' : 'gauche'} !`;
    if (danger) return this.held === null ? 'Restez à l’abri…' : 'Relâchez, baissez-vous !';
    if (this.held !== null) return this.isBig ? 'Grosse boule prête : relâchez !' : 'Visez, puis relâchez';
    return this.isDuo ? 'Touchez à gauche ou à droite : chacun son côté' : 'Tenez appuyé pour viser';
  }

  get award(): Medal | null {
    return judge(this.scale, this.points).medal;
  }

  get score(): string {
    const { goal } = judge(this.scale, this.points);
    return `${plural(this.points, 'point')} · ${Math.max(0, Math.ceil(Math.min(this.last, this.left)))} s\n${goal ? goal.replace('points ', '') : 'Médaille d’or !'}`;
  }

  /** Durée de la bataille, en secondes. */
  protected get last(): number {
    return LAST;
  }
  /** Le mot de la fin, et si les nôtres le fêtent. */
  protected get farewell(): string {
    return 'Fin de la bataille !';
  }
  protected get isFeast(): boolean {
    return this.endedAt !== null;
  }
  protected get left(): number {
    return this.last + READY_TIME - this.time;
  }
  protected get isRush(): boolean {
    return this.endedAt === null && this.left < FINALE;
  }
  protected get isDuo(): boolean {
    return this.heroes.length > 1;
  }

  // ── La clairière ───────────────────────────────────────────────────────────

  /** Dispose les remparts selon la place : trois rangées, de plus en plus proches. */
  protected lay(): void {
    const { width, height } = this.setup.stage;
    this.size = `${width}x${height}`;
    const center = width / 2;
    const half = Math.min(width / 2, 235);
    const isNarrow = half < 150;
    const [top, bottom] = [height > 420 ? 138 : 108, height - (height > 420 ? 165 : 142)];
    const rows = [
      isNarrow ? [-0.5, 0.46] : [-0.66, -0.02, 0.62],
      isNarrow ? [-0.42, 0.52] : [-0.36, 0.32],
      isNarrow ? [-0.02] : [-0.7, 0.02, 0.7],
    ];
    for (const one of this.heroes) one.side = one.rank * DUO.side[isNarrow ? 0 : 1];
    const places = rows.flatMap((row, r) => row.map((at, i) => ({ x: Math.round(center + at * half), y: Math.round(lerp(top, bottom, r / 2) + ((i * 7 + r * 3) % 5)) })));
    const at = (r: number): number => lerp(top, bottom, r / 2);
    this.glade = { width: Math.ceil(width) + 1, height: Math.ceil(height) + 1, center, ledge: Math.round(top + 16), spots: [...places, ...this.heroes.map(({ side }) => ({ x: center + side, y: height - 30 }))], lanes: [at(1) + 24, bottom + 26] };
    this.terrain = null;
    places.forEach(({ x, y }, i) => {
      const spot = this.spots[i];
      if (spot) Object.assign(spot, { x, y });
      else this.spots.push({ x, y, kind: i % 3 === 1 ? 'fight_glacier' : 'fight_wall', species: this.cast[i % this.cast.length], state: 'down', age: 0, throwsAt: Infinity, rise: 0, wary: 0 });
    });
    this.props = this.scatter(half, isNarrow);
  }

  /** Les sapins du bord et ce que chaque camp a apporté. */
  protected scatter(half: number, isNarrow: boolean): Prop[] {
    const { decors, glade } = this;
    const { center, ledge, height, width } = glade;
    const prop = (id: DecorId, x: number, y: number): Prop => ({ def: decors[id], x: Math.round(x), y: Math.round(y) });
    const list: Prop[] = [];
    for (let i = -1; i * 46 < width + 40; i++) list.push(prop('pine', i * 46 + ((i * 17) % 13), ledge - 64 + ((i * 29) % 17)));
    if (!isNarrow) {
      for (const side of [-1, 1]) {
        list.push(prop('frost_lantern', center + side * half * 0.34, ledge - 24), prop('snowy_bush', center + side * (half - 4), glade.lanes[0]! + 32));
        for (let x = half + 44, i = 0; center - x > -40; x += 50, i++) for (let y = ledge + 40 + (i % 2) * 26; y < height + 70; y += 62) list.push(prop((i * 3 + Math.round(y)) % 5 === 0 ? 'snowy_rock_big' : 'pine', center + side * (x + ((y * 7) % 19)), y));
      }
      list.push(prop('frost_skis', center - half * 0.66, height - 18), prop('alp_pal', center + half * 0.6, height - 22), prop('frost_cocoa', center + half * 0.42, height - 14));
    } else {
      list.push(prop('alp_mound', 24, height - 66), prop('frost_cocoa', width - 26, height - 12), prop('snowy_bush', width - 14, glade.lanes[0]! + 34), prop('snowy_rock_small', 18, glade.lanes[0]! + 30));
      if (height > 420) list.push(prop('snowy_bush', 16, height - 96), prop('snowy_rock_small', width - 24, height - 92));
    }
    list.push(prop('frost_balls', center - half * 0.3, ledge - 8));
    return list.sort((a, b) => a.y - b.y);
  }

  protected fortOf({ side }: Hero): Point {
    return { x: this.glade.center + side, y: this.glade.height - 24 };
  }
  /** Là où il se tient ; il se hausse sur la marche pour viser. */
  protected feetOf(hero: Hero): Point {
    const { x, y } = this.fortOf(hero);
    return { x, y: y - 5 - hero.rise * 21 };
  }
  protected get isBig(): boolean {
    return this.held !== null && this.held > GROW;
  }
  protected get isPlaying(): boolean {
    return this.time >= READY_TIME && this.endedAt === null;
  }

  // ── Commandes ──────────────────────────────────────────────────────────────

  press(point: Point, isTouch = false): void {
    this.move(point, isTouch);
    if (!this.isPlaying || this.held !== null) return;
    // Chacun son côté ; si l'un est coiffé de neige, l'autre prend le relais.
    const ready = this.heroes.filter(({ snowed, threwAt }) => snowed <= 0 && this.time - threwAt > RELOAD);
    const hero = ready.find(({ side }) => side * (point.x - this.glade.center) >= 0) ?? ready[0];
    if (!hero) return;
    this.hero = hero;
    this.held = 0;
  }
  move({ x, y }: Point, isTouch = false): void {
    const { center, height } = this.glade;
    const half = Math.min(center - 8, 260);
    this.aim = { x: clamp(x, center - half, center + half), y: clamp(y - (isTouch ? OVER_FINGER : 0), 62, height - 104) };
  }
  release(): void {
    if (this.held === null) return;
    const { isBig, hero, aim } = this;
    this.held = null;
    if (hero.snowed > 0 || !this.isPlaying) return;
    hero.threwAt = this.time;
    const feet = this.feetOf(hero);
    const from = { x: feet.x, y: feet.y - 34 };
    const far = Math.hypot(aim.x - from.x, aim.y - from.y);
    this.balls.push({ from, to: { ...aim }, age: 0, flight: 0.26 + far / 950, arc: 14 + far * 0.13, isBig, at: null });
    this.setup.play('pet', isBig ? 0.9 : 1.3, 0.6);
  }

  // ── Déroulé ────────────────────────────────────────────────────────────────

  update(dt: number): void {
    const { stage } = this.setup;
    if (this.size !== `${stage.width}x${stage.height}`) this.lay();
    this.time += dt;
    this.effects.update(dt);
    for (const splat of this.splats) splat.age += dt;
    this.splats = this.splats.filter(({ age }) => age < 6);
    if (this.held !== null) this.grow(dt);
    for (const one of this.heroes) {
      one.snowed = Math.max(0, one.snowed - dt);
      // Il reste debout le temps de son geste.
      const isUp = (this.held !== null && one === this.hero) || this.time - one.threwAt < DUCK;
      one.rise = clamp(one.rise + (isUp && one.snowed <= 0 ? dt / 0.1 : -dt / 0.12), 0, 1);
    }
    this.moveBalls(dt);
    for (const spot of this.spots) this.moveSpot(spot, dt);
    this.moveRunners(dt);
    if (this.roller) this.roll(this.roller, dt);
    if (this.endedAt !== null) {
      if (this.isFeast && chance(dt * 6)) this.effects.burst(CONFETTI, { x: randomBetween(0.2, 0.8) * stage.width, y: randomBetween(0.2, 0.5) * stage.height }, 12, 120);
      if (this.time > this.endedAt + PARTY_TIME) this.finish();
      return;
    }
    if (!this.isPlaying) return;
    this.rouse(dt);
    if (this.time - READY_TIME < this.last) return;
    this.endedAt = this.time;
    this.held = null;
    this.roller = null;
    this.balls = this.balls.filter(({ at }) => !at);
    this.setup.play(judge(this.scale, this.points).medal ? 'evolve' : 'pet', 1, 0.8);
  }

  protected grow(dt: number): void {
    const was = this.isBig;
    this.held! += dt;
    if (was || !this.isBig) return;
    this.setup.play('pickup', 0.8, 0.6);
    const { x, y } = this.feetOf(this.hero);
    this.effects.burst(FLAKES, { x, y: y - 48 }, 8, 70);
  }

  /** Fait sortir quelqu'un quand il manque du monde, et lance coureurs et boules géantes. */
  protected rouse(dt: number): void {
    const { tier, spots, isRush } = this;
    this.waiting -= dt;
    const shown = spots.filter(({ state }) => state === 'up').length;
    if (this.waiting <= 0 && shown < (isRush ? RUSH.shown : tier.shown)) {
      const spot = pick(spots.filter(({ state, age, wary }) => state === 'down' && age > (isRush ? Math.min(wary, RUSH.wary) : 0.7 + wary)));
      if (spot) {
        const taken = new Set(spots.map(({ species }) => species));
        Object.assign(spot, { state: 'up', age: 0, wary: 0, species: pick(this.cast.filter((one) => !taken.has(one))) ?? spot.species, throwsAt: !isRush && chance(tier.throwers + (this.isDuo ? DUO.throwers : 0)) ? tier.up * 0.5 : Infinity });
        this.waiting = (isRush ? RUSH.rest : tier.rest) * randomBetween(0.6, 1.4);
      }
    }
    const clock = this.time - READY_TIME;
    if (clock > this.nextRunner) {
      this.nextRunner = clock + tier.runner * randomBetween(0.8, 1.2);
      const way = chance(0.5) ? 1 : -1;
      const half = Math.min(this.glade.center + 24, 290);
      this.runners.push({ species: pick(this.cast), way, x: this.glade.center - way * half, y: pick(this.glade.lanes)!, fallen: null });
    }
    if (clock > this.nextRoller && !this.roller && this.left > FINALE + 2) {
      this.nextRoller = clock + tier.roller;
      this.roller = { age: 0, life: 2, flash: 0, at: pick(this.heroes)!, from: this.giantPlace, ...this.giantPlace };
    }
  }

  /** Charibari se tient sur la terrasse, entre deux remparts. */
  protected get giantPlace(): Point {
    const { center, ledge } = this.glade;
    const x = center + (this.spots.length > 5 ? 74 : 0);
    return { x, y: ledge - 6 };
  }

  protected moveSpot(spot: Spot, dt: number): void {
    const { tier } = this;
    const before = spot.age;
    spot.age += dt;
    spot.rise = damp(spot.rise, spot.state === 'down' ? 0 : spot.state === 'hit' ? 0.72 : 1, spot.state === 'up' ? 13 : 9, dt);
    if (spot.state === 'hit' && spot.age > 0.75) Object.assign(spot, { state: 'down', age: 0 });
    if (spot.state !== 'up') return;
    if (before < spot.throwsAt && spot.age >= spot.throwsAt && this.isPlaying) {
      if (this.balls.filter(({ at }) => at).length < tier.inAir + (this.isDuo ? DUO.inAir : 0)) this.throwBack(spot);
    }
    if (spot.age > tier.up || this.endedAt !== null) Object.assign(spot, { state: 'down', age: 0 });
  }

  protected throwBack(spot: Spot): void {
    const from = { x: spot.x, y: spot.y - 52 };
    // De préférence celui qui vient de se montrer.
    const at = chance(0.6) ? this.hero : pick(this.heroes)!;
    const fort = this.fortOf(at);
    this.balls.push({ from, to: { x: fort.x, y: fort.y - 40 }, age: 0, flight: this.tier.flight, arc: 46, isBig: false, at });
    this.setup.play('pet', 0.75, 0.4);
  }

  protected moveBalls(dt: number): void {
    for (const ball of this.balls) ball.age += dt;
    const landed = this.balls.filter(({ age, flight }) => age >= flight);
    this.balls = this.balls.filter(({ age, flight }) => age < flight);
    for (const ball of landed) {
      if (ball.at) this.receive(ball, ball.at);
      else this.land(ball);
    }
  }

  /** Leur boule arrive : elle s'écrase sur le rempart, ou sur celui qui dépasse. */
  protected receive({ to }: Ball, hero: Hero): void {
    this.effects.burst(FLAKES, to, 16, 130);
    if (hero.rise < 0.5 || hero.snowed > 0) {
      this.setup.play('drop', 1.5, 0.4);
      return;
    }
    this.cover(hero, 'Pouf !', SNOWED);
  }

  protected cover(hero: Hero, word: string, time: number): void {
    const fort = this.fortOf(hero);
    hero.snowed = time;
    if (hero === this.hero) this.held = null;
    this.streak = 0;
    this.effects.say(word, '#ffd0c4', 28, { x: fort.x, y: fort.y - 44 });
    this.effects.burst(FLAKES, { x: fort.x, y: fort.y - 40 }, 30, 190);
    this.setup.play('drop', 0.7, 0.9);
  }

  /** Taille visible de celui qui se montre au-dessus d'un rempart. */
  protected bodyOf({ x, y, kind, species, rise }: Spot): { x: number; y: number; half: number; tall: number } {
    const { width, height } = species ? this.setup.stage.sizeOf(species, false) : { width: 30, height: 30 };
    const tall = height * rise + 4;
    return { x, y: y - FEET[kind] - 2 - tall / 2, half: Math.max(15, width / 2), tall };
  }

  protected land({ to, isBig }: Ball): void {
    const margin = isBig ? SPLASH - 16 : 9;
    let count = 0;
    for (const spot of this.spots) {
      if (spot.state !== 'up' || spot.rise < 0.35) continue;
      const { x, y, half, tall } = this.bodyOf(spot);
      if (Math.abs(to.x - x) > half + margin || Math.abs(to.y - y) > tall / 2 + margin) continue;
      Object.assign(spot, { state: 'hit', age: 0, wary: 3.2 });
      count++;
      this.tally(1, { x, y: y - tall / 2 }, count);
    }
    for (const runner of this.runners) {
      if (runner.fallen !== null || Math.abs(to.x - runner.x) > 22 + margin || Math.abs(to.y - runner.y + 16) > 22 + margin) continue;
      runner.fallen = 0;
      count++;
      this.tally(2, { x: runner.x, y: runner.y - 30 }, count);
    }
    const { roller } = this;
    if (roller && Math.hypot(to.x - roller.x, to.y - roller.y + 22) < 32 + margin) {
      count++;
      roller.life -= isBig ? 2 : 1;
      roller.flash = 0.16;
      this.effects.burst(FLAKES, to, 18, 160);
      if (roller.life <= 0) {
        this.roller = null;
        this.tally(3, { x: roller.x, y: roller.y - 40 }, count);
        this.effects.burst(['#ffffff', '#d5e2f5', '#a8b7de'], { x: roller.x, y: roller.y - 24 }, 46, 250);
      }
    }
    this.effects.burst(FLAKES, to, isBig ? 34 : 14, isBig ? 210 : 130);
    this.setup.play('drop', count > 0 ? 1.1 : 1.6, count > 0 ? 0.7 : 0.35);
    if (count > 0) return;
    this.streak = 0;
    // Une boule perdue laisse son étoile par terre, sauf contre un rempart.
    if (!this.spots.some(({ x, y }) => Math.abs(to.x - x) < 42 && to.y < y + 4 && to.y > y - 42)) this.splats.push({ ...to, cell: Math.floor(Math.random() * 3), age: 0 });
  }

  /** `rank` : combien la même boule en a déjà touché. */
  protected tally(worth: number, at: Point, rank: number): void {
    this.streak++;
    this.hits++;
    const isDouble = this.streak >= STREAK;
    const won = worth * (isDouble ? 2 : 1);
    this.points += won;
    const word = rank === 2 ? 'Doublé !' : this.streak === STREAK ? 'En feu ! ×2' : `+${won}`;
    this.effects.say(word, isDouble ? '#ffe873' : '#fffdf5', word.length > 3 ? 26 : 22, { x: at.x, y: at.y + 14 });
    this.setup.play('pickup', Math.min(2, 1.1 + this.streak * 0.09), 0.7);
  }

  protected moveRunners(dt: number): void {
    const half = Math.min(this.glade.center + 30, 300);
    for (const runner of this.runners) {
      if (runner.fallen !== null) runner.fallen += dt;
      else runner.x += runner.way * RUN_SPEED * dt;
    }
    this.runners = this.runners.filter(({ x, way, fallen }) => (fallen ?? 0) < 1.6 && (x - this.glade.center) * way < half);
  }

  protected roll(roller: Roller, dt: number): void {
    roller.age += dt;
    roller.flash = Math.max(0, roller.flash - dt);
    const p = clamp((roller.age - 0.7) / ROLL_TIME, 0, 1);
    const { x, y } = this.fortOf(roller.at);
    const eased = p * (0.55 + 0.45 * p);
    roller.x = lerp(roller.from.x, x, eased) + Math.sin(p * Math.PI * 2) * 34;
    roller.y = lerp(roller.from.y, y - 44, eased);
    if (p > 0 && chance(dt * 22)) this.effects.add({ color: pick(FLAKES)!, x: roller.x + randomBetween(-20, 20), y: roller.y - 2, vx: randomBetween(-30, 30), vy: -randomBetween(20, 60), life: 0.4 });
    if (p < 1) return;
    this.roller = null;
    this.effects.burst(['#ffffff', '#d5e2f5', '#a8b7de'], { x, y: y - 50 }, 40, 240);
    this.cover(roller.at, 'Badaboum !', SNOWED + 0.6);
  }

  protected finish(): void {
    const names = this.heroes.map(({ player }) => player.record.nickname).join(' et ');
    const { medal, goal } = judge(this.scale, this.points);
    this.outcome = { medal, summary: `${names} ${this.isDuo ? 'ont' : 'a'} fait mouche ${this.hits} fois : ${plural(this.points, 'point')} !${goal ? ` Il en faut ${goal.replace('points ', '')}.` : ''}` };
  }

  // ── Dessin ─────────────────────────────────────────────────────────────────

  draw(): void {
    const { stage } = this.setup;
    const { decors, spots } = this;
    this.drawGround();
    for (const { x, y, cell, age } of this.splats) stage.item(decors.fight_splat, x, y + 14, { cell, alpha: clamp((6 - age) / 2, 0, 1) });
    const things: { y: number; draw: () => void }[] = [
      ...spots.map((spot) => ({ y: spot.y, draw: () => this.drawSpot(spot) })),
      ...this.runners.map((runner) => ({ y: runner.y, draw: () => this.drawRunner(runner) })),
    ];
    if (this.tier.roller > 0) things.push({ y: this.giantPlace.y, draw: () => this.drawGiant() });
    things.push(...this.extras());
    if (this.roller && this.roller.age > 0.7) things.push({ y: this.roller.y, draw: () => this.drawRoller(this.roller!) });
    for (const { draw } of things.sort((a, b) => a.y - b.y)) draw();
    for (const ball of this.balls) if (!ball.at) this.drawBall(ball);
    for (const one of this.heroes) this.drawHero(one);
    for (const ball of this.balls) if (ball.at) this.drawBall(ball);
    this.drawAim();
    this.drawFlakes();
    this.effects.drawSpecks();
    this.effects.drawShouts();
    drawSignal(stage, this.time, stage.height * 0.46);
    if (this.isRush) drawFinale(stage, this.left, 'Tout le monde sort !', stage.height * 0.3);
    if (this.endedAt !== null) stage.text(this.farewell, stage.width / 2, stage.height * 0.3, { size: 32, color: '#ffe873' });
  }

  /** Qui d'autre se tient dans la clairière, avec sa place du fond vers l'avant. */
  protected extras(): { y: number; draw: () => void }[] {
    return [];
  }

  /** Le terrain et tout ce qui n'y bouge jamais. */
  protected drawGround(): void {
    const { stage } = this.setup;
    this.terrain ??= paintGlade(this.glade);
    const { terrain, props } = this;
    stage.still(`fight ${this.size}`, (still) => {
      still.slice(terrain, { x: 0, y: 0, width: terrain.width, height: terrain.height }, 0, 0);
      still.cast([...props, ...this.spots.map(({ x, y, kind }) => ({ def: this.decors[kind], x, y })), ...this.heroes.map((one) => ({ def: this.decors.fight_fort, ...this.fortOf(one) }))]);
      for (const { def, x, y, ...placement } of props) still.item(def, x, y, placement);
    });
  }

  protected drawSpot(spot: Spot): void {
    const { stage } = this.setup;
    const { x, y, kind, species, state, age, rise, throwsAt } = spot;
    if (species && rise > 0.04) {
      const { height } = stage.sizeOf(species, false);
      const feet = y - FEET[kind] + (1 - rise) * (height + 10);
      const warm = state === 'up' && age > throwsAt - 0.6 && age < throwsAt;
      const shake = state === 'hit' ? Math.round(Math.sin(age * 40) * 1.5) : 0;
      stage.creature({ species, variant: false, x: x + shake, y: feet, z: warm ? Math.abs(Math.sin(age * 12)) * 3 : 0, state: state === 'up' && !warm ? 'happy' : 'idle', facing: FACING.down, time: age + x, clip: { x: x - 60, y: 0, width: 120, height: y - 12 } });
      if (state === 'hit') stage.item(this.decors.fight_clump, x + shake, feet - height + 15);
      if (warm) {
        stage.item(this.decors.fight_ball, x + 13, feet - height + 8);
        stage.emote('surprise', x, feet - height - 6);
      }
    }
    stage.item(this.decors[kind], x, y);
  }

  protected drawRunner({ x, y, species, way, fallen }: Runner): void {
    const { stage } = this.setup;
    if (!species) return;
    if (fallen === null) {
      stage.shadow(x, y - 1, 12);
      stage.creature({ species, variant: false, x, y, state: 'walk', facing: way > 0 ? FACING.right : FACING.left, time: this.time * 1.9 });
      if (chance(0.2)) this.effects.add({ color: '#ffffff', x: x - way * 10, y: y - 2, vx: -way * 26, vy: -30, life: 0.3 });
      return;
    }
    // La tête la première dans un tas de neige : il en ressort tout étourdi.
    const alpha = clamp((1.6 - fallen) * 3, 0, 1);
    stage.creature({ species, variant: false, x, y: y - 5 + Math.sin(fallen * 30) * Math.max(0, 0.5 - fallen) * 3, state: 'idle', facing: FACING.down, time: this.time, alpha, clip: { x: x - 60, y: y - 100, width: 120, height: 92 } });
    stage.item(this.decors.fight_heap, x, y + 6, { alpha });
  }

  protected drawGiant(): void {
    const { stage } = this.setup;
    const { giant, roller, giantPlace: { x, y } } = this;
    if (!giant) return;
    const isPushing = roller !== null && roller.age < 1.4;
    stage.shadow(x, y - 2, 20);
    if (roller && roller.age < 0.7) stage.item(this.decors.slide_snowball, x, y + 14 + (1 - roller.age / 0.7) * 6, { cell: 0, scale: 1 });
    stage.creature({ species: giant, variant: false, x, y: y - 4, z: isPushing ? Math.abs(Math.sin(this.time * 9)) * 5 : 0, state: isPushing ? 'happy' : 'idle', facing: FACING.down, time: this.time });
  }

  protected drawRoller({ x, y, age, life, flash }: Roller): void {
    const { stage } = this.setup;
    // Elle rebondit en descendant de la terrasse.
    const fall = y - ledgeAt(this.glade, x);
    const z = fall > 0 && fall < LEDGE ? 0 : Math.abs(Math.sin(age * 4.2)) * 7;
    stage.shadow(x, y, 23);
    const shake = life < 2 ? Math.sin(age * 38) * 1.5 : 0;
    stage.item(this.decors.slide_snowball, x + shake + (flash > 0 ? 3 : 0), y + 6 - z, { cell: Math.floor(age * 11) % 8 });
  }

  protected drawBall({ from, to, age, flight, arc, isBig, at }: Ball): void {
    const { stage } = this.setup;
    const p = age / flight;
    const [x, ground] = [lerp(from.x, to.x, p), lerp(from.y, to.y, p)];
    const y = ground - Math.sin(p * Math.PI) * arc;
    const cell = Math.floor(age * 14) % 4;
    if (at) {
      // Son ombre grandit sur notre fort : elle dit quand se baisser.
      stage.shadow(to.x, this.fortOf(at).y - 12, 5 + p * 13);
      stage.item(p > 0.55 ? this.decors.fight_bigball : this.decors.fight_ball, x, y + (p > 0.55 ? 17 : 8), { cell });
      return;
    }
    stage.shadow(x, ground + 26 * (1 - p * 0.4), isBig ? 11 : 6);
    stage.item(isBig ? this.decors.fight_bigball : this.decors.fight_ball, x, y + (isBig ? 17 : 8), { cell });
  }

  protected drawHero(one: Hero): void {
    const { stage } = this.setup;
    const { snowed, player: { species, record: { variant } } } = one;
    const [fort, hero, held] = [this.fortOf(one), this.feetOf(one), one === this.hero ? this.held : null];
    const isParty = this.isFeast;
    const { height } = stage.sizeOf(species, variant);
    stage.item(this.decors.fight_fort, fort.x, fort.y);
    const shake = snowed > 0 ? Math.round(Math.sin(this.time * 38) * 1.6) : 0;
    stage.shadow(hero.x, hero.y - 1, 13);
    stage.creature({ species, variant, x: hero.x + shake, y: hero.y, z: isParty ? Math.abs(Math.sin(this.time * 7)) * 8 : 0, state: isParty ? 'happy' : 'idle', facing: isParty || snowed > 0 ? FACING.down : FACING.up, time: this.time });
    const head = hero.y - height;
    if (snowed > 0) stage.item(this.decors.fight_clump, hero.x + shake, head + 14);
    // La boule grossit au-dessus de sa tête.
    if (held === null) return;
    const bob = Math.round(Math.sin(this.time * 18));
    if (this.isBig) stage.item(this.decors.fight_bigball, hero.x, head + 4 + bob, { cell: 0 });
    else stage.item(this.decors.fight_ball, hero.x, head + 4, { cell: held > GROW * 0.5 ? Math.floor(this.time * 16) % 4 : 0, scale: 1 });
  }

  /** La mire, et le chemin que prendra la boule. */
  protected drawAim(): void {
    const { stage } = this.setup;
    const { held, aim } = this;
    if (held === null) return;
    const hero = this.feetOf(this.hero);
    const from = { x: hero.x, y: hero.y - 34 };
    const arc = 14 + Math.hypot(aim.x - from.x, aim.y - from.y) * 0.13;
    for (let i = 2; i < 12; i++) {
      const p = i / 12;
      stage.speck(i % 2 ? '#fffdf5' : '#4c6fb8', lerp(from.x, aim.x, p), lerp(from.y, aim.y, p) - Math.sin(p * Math.PI) * arc, 2);
    }
    const share = clamp(held / GROW, 0, 1);
    const radius = Math.round(lerp(9, SPLASH * 0.62, share ** 2));
    for (const [r, color] of [[radius + 1, '#2b3f7a'], [radius, this.isBig ? '#ffe873' : '#fffdf5']] as const) {
      const steps = r * 4;
      for (let i = 0; i < steps; i++) {
        const a = (i / steps) * Math.PI * 2;
        if (Math.floor((a / Math.PI) * 4 + this.time * 2) % 2 === 0) stage.speck(color, Math.round(aim.x + Math.cos(a) * r), Math.round(aim.y + Math.sin(a) * r * 0.9), 2);
      }
    }
    stage.speck('#2b3f7a', aim.x, aim.y, 4);
    stage.speck('#ffe873', aim.x, aim.y, 2);
  }

  /** Il neige doucement ; en difficile, bien davantage. */
  protected drawFlakes(): void {
    const { stage } = this.setup;
    const { width, height } = stage;
    const count = this.tier.roller > 0 ? 90 : 34;
    const wind = this.tier.roller > 0 ? 34 : 9;
    for (let i = 0; i < count; i++) {
      const x = (((i * 97 + this.time * (wind + (i % 7) * 4) + Math.sin(this.time + i) * 6) % (width + 20)) + width + 20) % (width + 20);
      stage.speck(i % 4 ? '#ffffff' : '#e6eefa', x - 10, (i * 61 + this.time * (26 + (i % 5) * 13)) % (height + 10), i % 3 ? 1 : 2);
    }
  }
}
