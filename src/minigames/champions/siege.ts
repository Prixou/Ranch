import { chance, clamp, damp, lerp, pick, randomBetween } from '../../core/math';
import type { Point } from '../../core/types';
import { FLAKES, SnowballFight, type Ball, type Hero, type Spot } from '../fight';
import { ledgeAt, LEDGE } from '../fightScene';
import { drawTube } from '../gauge';
import { drawFinale, tierOf, type MinigameSetup, type Player } from '../minigame';
import { FACING } from '../stage';
import { drawVerdict, farewellOf, rivalOf, verdict } from './duel';

const HEARTS = 3;
/** Ce que change chaque palier : le temps de la bataille, sa santé, le temps qu'il reste caché, celui qu'il met à viser, le vol de ses boules, combien par salve, et l'écart entre elles, le temps qu'il traîne debout, ses feintes, son allure, et ses boules géantes. */
const TIERS = [
  { last: 75, health: 9, hide: 0.9, aim: 0.75, flight: 1.25, volley: [1, 1], gap: 0.6, linger: 1, feint: 0, speed: 92, giant: 0 },
  { last: 54, health: 12, hide: 0.65, aim: 0.52, flight: 0.92, volley: [1, 2], gap: 0.5, linger: 0.55, feint: 0.2, speed: 112, giant: 0.14 },
  { last: 47, health: 14, hide: 0.5, aim: 0.42, flight: 0.76, volley: [2, 3], gap: 0.42, linger: 0.38, feint: 0.3, speed: 130, giant: 0.24 },
] as const;
/** Temps pour rouler sa boule géante avant de la lancer. */
const HEAVE = 0.95;
/** Battu, il reste sous la neige un instant, puis se secoue et vient saluer. */
const BURIED = 1.05;
/** Il enjambe son rempart : temps pour s'y hisser, pour en retomber, et sa hauteur. */
const [CLIMB, VAULT, CREST] = [0.17, 0.3, 27];

type Mode = 'hide' | 'peek' | 'reel' | 'vault' | 'run' | 'giant' | 'beaten' | 'proud';

/** Un seul adversaire, mais de taille : il court d'un rempart à l'autre, et lance en salves. */
export class SiegeDuel extends SnowballFight {
  private readonly rival: Player;
  private readonly level: (typeof TIERS)[number];
  private health: number;
  private hearts = HEARTS;
  private hurt = 0;
  private isHeavy = false;
  /** Lui : son rempart, ce qu'il fait depuis combien de temps, et ce qu'il lui reste à lancer. */
  private readonly boss: Point & { spot: number; mode: Mode; clock: number; pause: number; throws: number; from: Point; to: Point; next: number | null };

  constructor(setup: MinigameSetup) {
    super(setup);
    this.rival = rivalOf(setup);
    this.level = TIERS[tierOf(setup.difficulty)];
    this.health = this.level.health;
    this.giant = undefined;
    for (const spot of this.spots) spot.species = undefined;
    const start = this.giantPlace;
    this.boss = { ...start, spot: 0, mode: 'giant', clock: -9, pause: 0, throws: 0, from: start, to: start, next: null };
  }

  protected override get last(): number {
    return TIERS[tierOf(this.setup.difficulty)].last;
  }

  protected override get isRush(): boolean {
    return false;
  }

  private get hasWon(): boolean {
    return this.health <= 0;
  }

  protected override get isFeast(): boolean {
    return this.endedAt !== null && this.hasWon;
  }

  protected override get farewell(): string {
    return '';
  }

  override get award(): null {
    return null;
  }

  override get score(): string {
    return `${Math.max(0, Math.ceil(Math.min(this.last, this.left)))} s\n${this.rival.species.name} ${Math.max(0, this.health)} sur ${this.level.health}`;
  }

  override get hint(): string {
    if (this.endedAt !== null) return '';
    if (this.heroes[0]!.snowed > 0) return 'Il se secoue…';
    if (this.roller && this.roller.age > 0.5) return 'Une boule géante : cassez-la !';
    if (this.balls.some(({ at, age, flight }) => at && age > flight * 0.3)) return this.held === null ? 'Restez à l’abri…' : 'Relâchez, baissez-vous !';
    if (this.held !== null) return this.isBig ? 'Grosse boule prête : elle compte double !' : 'Visez, puis relâchez';
    return this.boss.mode === 'run' ? 'Il est à découvert : visez devant lui !' : 'Tenez appuyé pour viser';
  }

  // ── Blizzaroi ──────────────────────────────────────────────────────────────

  private get home(): Spot {
    return this.spots[this.boss.spot]!;
  }

  private enter(mode: Mode, pause = 0): void {
    Object.assign(this.boss, { mode, clock: 0, pause });
  }

  /** Il court vers un autre rempart ; ou vers la terrasse, si c'est `null`. */
  private runTo(next: number | null): void {
    const { boss } = this;
    const from = boss.mode === 'giant' ? { x: boss.x, y: boss.y } : this.front(this.home);
    Object.assign(this.home, { species: undefined, state: 'down', rise: 0 });
    Object.assign(boss, { from, to: next === null ? this.giantPlace : this.front(this.spots[next]!), x: from.x, y: from.y, next });
    if (next !== null) boss.spot = next;
    // De la terrasse, il n'a pas de rempart à enjamber.
    this.enter('run', boss.mode === 'giant' ? 1 : 0);
  }

  private front({ x, y }: Point): Point {
    return { x, y: y + 6 };
  }

  private leave(): void {
    const { boss, level } = this;
    const { home } = this;
    Object.assign(home, { species: this.rival.species, state: 'up', age: 0, throwsAt: Infinity });
    this.enter('vault');
    boss.next = null;
    if (!this.roller && chance(level.giant)) return;
    // Pas trop loin : on doit pouvoir le suivre des yeux.
    const others = this.spots.map((spot, i) => ({ i, spot, away: Math.hypot(spot.x - home.x, (spot.y - home.y) * 1.4) })).filter(({ i }) => i !== boss.spot).sort((a, b) => a.away - b.away).slice(0, 4);
    boss.next = pick(others)!.i;
  }

  protected override rouse(dt: number): void {
    const { boss, level } = this;
    if (boss.clock < 0) this.enter('giant', 0.35);
    boss.clock += dt;
    switch (boss.mode) {
      case 'hide':
        if (boss.clock < boss.pause) return;
        if (chance(0.16)) return this.leave();
        Object.assign(this.home, { species: this.rival.species, state: 'up', age: 0, rise: 0, throwsAt: Infinity });
        boss.throws = chance(level.feint) ? 0 : Math.round(randomBetween(level.volley[0] - 0.4, level.volley[1] + 0.4));
        this.home.throwsAt = boss.throws > 0 ? level.aim : Infinity;
        return this.enter('peek', boss.throws > 0 ? Infinity : 0.75);
      case 'peek':
        if (this.home.age >= this.home.throwsAt) {
          this.throwBack(this.home);
          boss.throws--;
          this.home.throwsAt = boss.throws > 0 ? this.home.age + level.gap : Infinity;
          if (boss.throws <= 0) boss.pause = boss.clock + level.linger;
        }
        if (boss.clock < boss.pause) return;
        this.home.state = 'down';
        return this.enter('hide', level.hide * randomBetween(0.7, 1.3));
      case 'reel':
        if (boss.clock > 0.7) this.leave();
        return;
      case 'vault':
        if (boss.clock > CLIMB) this.runTo(boss.next);
        return;
      case 'run': {
        const { from, to } = boss;
        const share = clamp((boss.clock * level.speed) / Math.max(1, Math.hypot(to.x - from.x, to.y - from.y)), 0, 1);
        boss.x = lerp(from.x, to.x, share);
        boss.y = lerp(from.y, to.y, share);
        if (chance(dt * 16)) this.effects.add({ color: '#ffffff', x: boss.x + randomBetween(-10, 10), y: boss.y - 2, vx: randomBetween(-20, 20), vy: -34, life: 0.35 });
        if (share < 1) return;
        if (boss.next === null) return this.heave();
        // Il retombe derrière son nouveau rempart.
        Object.assign(this.home, { species: this.rival.species, state: 'down', age: 0, rise: 1, throwsAt: Infinity });
        return this.enter('hide', level.hide * randomBetween(0.6, 1.1));
      }
      case 'giant':
        // Sa boule partie, il redescend se mettre à l'abri.
        if (boss.clock > boss.pause) this.runTo(boss.spot);
    }
  }

  protected override throwBack(spot: Spot): void {
    super.throwBack(spot);
    const ball = this.balls.at(-1);
    if (ball) ball.flight = this.level.flight;
  }

  private heave(): void {
    this.roller = { age: 0, life: 2, flash: 0, at: this.hero, from: this.giantPlace, ...this.giantPlace };
    this.enter('giant', HEAVE + 0.4);
  }

  protected override moveSpot(spot: Spot, dt: number): void {
    spot.age += dt;
    spot.rise = damp(spot.rise, spot.state === 'down' ? 0 : spot.state === 'hit' ? 0.72 : 1, spot.state === 'up' ? 13 : 10, dt);
  }

  // ── Coups ──────────────────────────────────────────────────────────────────

  protected override land(ball: Ball): void {
    this.isHeavy = ball.isBig;
    const { boss } = this;
    const margin = ball.isBig ? 22 : 8;
    const isOut = boss.mode === 'run' || boss.mode === 'giant';
    super.land(ball);
    if (!isOut || this.endedAt !== null || Math.abs(ball.to.x - boss.x) > 19 + margin || Math.abs(ball.to.y - boss.y + 20) > 24 + margin) return;
    this.effects.burst(FLAKES, ball.to, 16, 170);
    this.strikeBoss({ x: boss.x, y: boss.y - 36 });
  }

  /** Touché derrière son rempart, il se secoue ; et la boule géante, elle, ne fait que se briser. */
  protected override tally(worth: number, at: Point): void {
    if (worth !== 1) {
      this.effects.say('Cassée !', '#fffdf5', 24, at);
      return this.setup.play('pickup', 1.2, 0.6);
    }
    this.strikeBoss(at);
    if (this.endedAt === null) this.enter('reel');
  }

  private strikeBoss(at: Point): void {
    const count = this.isHeavy ? 2 : 1;
    this.health -= count;
    this.hurt = 0.5;
    this.hits++;
    this.effects.say(count > 1 ? 'Double !' : 'Touché !', count > 1 ? '#ffe873' : '#fffdf5', 24, { x: at.x, y: at.y + 14 });
    this.setup.play('pickup', 1.1 + (1 - this.health / this.level.health) * 0.6, 0.7);
    if (this.health <= 0) this.stop('beaten');
  }

  /** Chaque boule reçue coûte un cœur. */
  protected override cover(hero: Hero, word: string, time: number): void {
    super.cover(hero, word, time);
    if (this.endedAt !== null) return;
    this.hearts--;
    if (this.hearts <= 0) this.stop('proud');
  }

  /** Il se rend ; ou bien il a gagné, parce qu'on n'a plus de cœur ou plus de temps. */
  private stop(mode: 'beaten' | 'proud'): void {
    const { boss } = this;
    if (boss.mode !== 'run' && boss.mode !== 'giant') {
      Object.assign(boss, { x: this.home.x, y: this.home.y + 8 });
      Object.assign(this.home, { species: undefined, state: 'down', rise: 0 });
    }
    this.enter(mode);
    this.endedAt = this.time;
    this.held = null;
    this.roller = null;
    this.balls = [];
    if (this.hearts <= 0) this.heroes[0]!.snowed = 99;
    this.setup.play(mode === 'beaten' ? 'evolve' : 'pet', 1, 0.8);
  }

  override update(dt: number): void {
    super.update(dt);
    this.hurt = Math.max(0, this.hurt - dt);
    if (this.endedAt === null) return;
    const { boss } = this;
    if (boss.mode !== 'beaten' && boss.mode !== 'proud') this.stop('proud');
    if (boss.mode === 'beaten' && boss.clock < BURIED && boss.clock + dt >= BURIED) this.effects.burst(FLAKES, { x: boss.x, y: boss.y - 20 }, 26, 150);
    boss.clock += dt;
  }

  protected override finish(): void {
    this.outcome = verdict(this.setup, this.hasWon, this.hasWon ? `${this.hits} boules en plein dans le mille, et ${this.hearts === HEARTS ? 'pas une de reçue' : `il vous restait ${this.hearts} cœur${this.hearts > 1 ? 's' : ''}`}.` : `${this.hearts > 0 ? 'le temps a manqué, et ' : ''}il lui restait ${this.health} de force sur ${this.level.health}.`);
  }

  // ── Dessin ─────────────────────────────────────────────────────────────────

  protected override extras(): { y: number; draw: () => void }[] {
    const { mode, y } = this.boss;
    return ['run', 'giant', 'beaten', 'proud'].includes(mode) ? [{ y, draw: () => this.drawBoss() }] : [];
  }

  private drawBoss(): void {
    const { stage } = this.setup;
    const { x, y, from, to, mode, clock } = this.boss;
    const { species, record: { variant } } = this.rival;
    // Il saute du bord de la terrasse, ou y remonte d'un bond.
    const fall = clamp((y - ledgeAt(this.glade, x) + 8) / (LEDGE + 14), 0, 1);
    const isRunning = mode === 'run';
    const left = Math.hypot(to.x - from.x, to.y - from.y) / this.level.speed - clock;
    const over = Math.max(this.boss.pause > 0 ? 0 : 1 - (clock / VAULT) ** 2, this.boss.next === null ? 0 : 1 - (Math.max(0, left) / VAULT) ** 2, 0);
    const z = isRunning ? Math.max(Math.sin(fall * Math.PI) * 16, over * CREST) : mode === 'proud' ? Math.abs(Math.sin(clock * 7)) * 9 : 0;
    const isHeaving = mode === 'giant' && this.roller !== null;
    const { roller } = this;
    stage.shadow(x, y - 1, 18);
    if (isHeaving && roller && roller.age < 0.7) stage.item(this.decors.slide_snowball, x, y + 16 + (1 - roller.age / 0.7) * 6, { cell: 0 });
    const way = Math.atan2(to.x - from.x, to.y - from.y);
    const facing = isRunning ? (Math.round(way / (Math.PI / 4)) + 8) % 8 : FACING.down;
    const shake = this.hurt > 0 ? Math.round(Math.sin(this.hurt * 60) * 2) : 0;
    const isBuried = mode === 'beaten' && clock < BURIED;
    const sink = isBuried ? clamp(clock / 0.3, 0, 1) * 9 : 0;
    stage.creature({ species, variant, x: x + shake, y: y + sink, z, state: mode === 'proud' || isHeaving || (mode === 'beaten' && !isBuried) ? 'happy' : isRunning ? 'walk' : 'idle', facing, time: this.time * (isRunning ? 1.7 : 1), ...(sink > 0 ? { clip: { x: x - 60, y: y - 120, width: 120, height: 118 } } : {}) });
    const head = y - stage.sizeOf(species, variant).height;
    if (isBuried) {
      stage.item(this.decors.fight_heap, x, y + 6);
      stage.item(this.decors.fight_clump, x + shake, head + sink + 14);
    }
    if (mode === 'proud') stage.emote('music', x + 16, head - 8);
  }

  protected override drawFlakes(): void {
    super.drawFlakes();
    const { stage } = this.setup;
    const { health } = this;
    if (this.endedAt !== null) return drawVerdict(stage, farewellOf(this.setup, this.hasWon), this.hasWon, this.time - this.endedAt, stage.height * 0.55);
    drawFinale(stage, this.left, 'Vite, le temps file !', stage.height * 0.3);
    // Sa force, à ses pieds dès qu'il se montre.
    const { boss, home } = this;
    const isOut = ['run', 'giant'].includes(boss.mode);
    if (isOut || home.rise > 0.5) {
      const at = isOut ? { x: boss.x, y: boss.y + 5 } : { x: home.x, y: home.y + 9 };
      drawTube(stage, Math.round(at.x - 22), Math.round(at.y), 44, health / this.level.health, this.hurt > 0 ? ['#ff8a70', '#ffd0c4', '#fff6ee'] : ['#4f86d9', '#8fc4f5', '#e2f3ff']);
    }
    // Nos cœurs, au pied du fort.
    const fort = this.fortOf(this.heroes[0]!);
    for (let i = 0; i < HEARTS; i++) stage.emote('heart', fort.x + (i - 1) * 16, fort.y + 18, i < this.hearts ? 1 : 0.25);
  }
}
