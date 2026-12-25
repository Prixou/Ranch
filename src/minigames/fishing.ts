import { chance, clamp, damp, distance, lerp, pick, randomBetween, weighted } from '../core/math';
import { plural } from '../core/text';
import type { Medal, Point, SpeciesDef } from '../core/types';
import { FishingScene } from './fishingScene';
import { decorOf, drawSignal, READY_TIME, type Minigame, type MinigameSetup, type Outcome } from './minigame';
import { FACING } from './stage';

/** Durée de la pêche, en secondes ; la prise en cours peut toujours être finie. */
const PLAY_TIME = 60;
/** Points pour chaque médaille. */
const MEDAL_AT: readonly [Medal, number][] = [['gold', 12], ['silver', 7], ['bronze', 3]];
/** Temps qu'il faut tenir pour ramener une prise moyenne, d'où qu'elle vienne, et vitesse à laquelle la ligne repart quand on la laisse filer. */
const REEL_TIME = 2.6;
const SLACK = 15;
/** Ce que la ligne prend en tenant, et perd en lâchant (de 0 à 1, par seconde), puis avec un poisson qui se débat. */
const STRAIN = 0.42;
const EASE = 0.95;
const FIGHT_STRAIN = 1.6;
const CAST_TIME = 0.55;
/** Temps pour ferrer une fois le bouchon sous l'eau ; chaque cran de difficulté en retire un peu. */
const BITE_TIME = 1.15;
const HASTE = 0.04;
const SHOW_TIME = 1.35;
/** Distance à laquelle un poisson remarque le bouchon. */
const NOTICE = 82;
const SPARKS = ['#ffe873', '#fffdf5', '#ffba52'];
const DROPS = ['#ffffff', '#dff6fa', '#a9e3ee'];

interface Kind {
  id: string;
  name: string;
  points: number;
  /** Demi-longueur de l'ombre. */
  size: number;
  /** Durée d'une secousse, et du calme qui la suit. */
  fight: readonly [number, number];
  /** Plus c'est petit, plus il est long à ramener. */
  weight: number;
  odds: number;
  /** N'arrive qu'après ce temps. */
  from: number;
}

/** Plus l'ombre est grosse, plus la prise vaut de points, et plus elle se débat. */
const KINDS: readonly Kind[] = [
  { id: 'pokemon_0129', name: 'Magicarpe', points: 1, size: 10, fight: [0.45, 1.9], weight: 1.15, odds: 5, from: 0 },
  { id: 'pokemon_0370', name: 'Lovdisc', points: 1, size: 9, fight: [0.4, 1.7], weight: 1.2, odds: 4, from: 0 },
  { id: 'pokemon_0223', name: 'Rémoraid', points: 2, size: 14, fight: [0.6, 1.5], weight: 1, odds: 4, from: 0 },
  { id: 'pokemon_0211', name: 'Qwilfish', points: 2, size: 14, fight: [0.75, 1.5], weight: 0.95, odds: 3, from: 10 },
  { id: 'pokemon_0320', name: 'Wailmer', points: 4, size: 24, fight: [0.9, 1.25], weight: 0.72, odds: 3.2, from: 16 },
];

interface Fish extends Point {
  kind: Kind;
  /** Cap, en radians. */
  heading: number;
  goal: Point;
  /** Temps avant de changer d'idée. */
  mood: number;
  mode: 'roam' | 'curious' | 'flee';
  age: number;
}

type Phase = 'ready' | 'idle' | 'casting' | 'waiting' | 'bite' | 'reeling' | 'shown' | 'over';

/** Pêche : on lance près d'une ombre, on laisse mordre, puis on ramène sans que la ligne ne casse. */
export class Fishing implements Minigame {
  outcome: Outcome | null = null;
  private time = 0;
  private phase: Phase = 'ready';
  private phaseTime = 0;
  private clock = 0;
  private points = 0;
  private readonly caught: Kind[] = [];
  private isHeld = false;
  /** Le bouchon, et d'où il a été lancé. */
  private float: Point = { x: 0, y: 0 };
  private from: Point = { x: 0, y: 0 };
  private target: Point = { x: 0, y: 0 };
  private fishes: Fish[] = [];
  /** Le poisson qui s'intéresse au bouchon, puis celui qui est au bout de la ligne. */
  private hooked: Fish | null = null;
  private nibbles = 0;
  private nibbleAt = 0;
  private dip = 0;
  private tension = 0;
  /** Vitesse à laquelle on ramène cette prise, en pixels par seconde. */
  private pull = 0;
  /** Temps avant la prochaine secousse, ou la fin de celle-ci. */
  private calm = 0;
  private isFighting = false;
  private rings: (Point & { age: number; size: number })[] = [];
  private specks: { x: number; y: number; vx: number; vy: number; age: number; life: number; color: string }[] = [];
  private shouts: { text: string; color: string; size: number; x: number; y: number; age: number }[] = [];
  private readonly scene: FishingScene;
  private readonly size: { width: number; height: number };
  private readonly species: Map<string, SpeciesDef>;

  constructor(private readonly setup: MinigameSetup) {
    this.scene = new FishingScene(setup);
    this.size = setup.stage.sizeOf(setup.wild.species, setup.wild.record.variant);
    this.species = setup.content.species;
    this.float = { ...this.tip };
    for (let i = 0; i < 4; i++) this.addFish(i);
  }

  get hint(): string {
    switch (this.phase) {
      case 'ready': return 'Prêt ?';
      case 'idle': return 'Touchez l’eau, tout près d’une ombre';
      case 'casting': return 'Plouf…';
      case 'waiting': return this.nibbles > 0 ? 'Il goûte… attendez encore !' : 'Patience, laissez-le venir';
      case 'bite': return 'Ça mord ! Touchez !';
      case 'reeling': return this.isFighting ? 'Il se débat : lâchez !' : 'Tenez pour ramener';
      case 'shown': return 'Et hop, retour à l’eau !';
      case 'over': return 'Terminé !';
    }
  }

  get score(): string {
    return `${plural(this.points, 'point')}\n${Math.max(0, Math.ceil(PLAY_TIME - this.clock))} s`;
  }

  // ── Repères ────────────────────────────────────────────────────────────────

  /** Le pêcheur, au bout du ponton. */
  private get seat(): Point {
    return { x: Math.round(this.setup.stage.width / 2), y: this.scene.shore - 4 };
  }

  /** Bout de la canne. */
  private get tip(): Point {
    const { x, y } = this.seat;
    const bend = this.phase === 'reeling' ? this.tension * 9 : 0;
    return { x: x + 27, y: y - this.size.height * 0.5 - 30 + bend };
  }

  private get water(): { left: number; right: number; top: number; bottom: number } {
    return { left: 26, right: this.setup.stage.width - 26, top: 58, bottom: this.scene.shore - 62 };
  }

  private somewhere(): Point {
    const { left, right, top, bottom } = this.water;
    return { x: randomBetween(left, right), y: randomBetween(top, bottom) };
  }

  private get biteTime(): number {
    return Math.max(0.7, BITE_TIME - (this.setup.difficulty - 1) * HASTE);
  }

  // ── Commandes ──────────────────────────────────────────────────────────────

  press(point: Point): void {
    if (this.phase === 'idle') return this.cast(point);
    this.grip();
  }

  /** Au clavier, on vise tout seul l'ombre la plus proche du ponton. */
  strike(): void {
    if (this.phase !== 'idle') return this.grip();
    const near = [...this.fishes].filter(({ mode }) => mode === 'roam').sort((a, b) => distance(a, this.seat) - distance(b, this.seat))[0];
    this.cast(near ? { x: near.x + Math.cos(near.heading) * 34, y: near.y + Math.sin(near.heading) * 34 } : this.somewhere());
  }

  release(): void {
    this.isHeld = false;
  }

  private grip(): void {
    this.isHeld = true;
    if (this.phase === 'bite') this.hook();
    else if (this.phase === 'waiting' && this.phaseTime > 0.35) this.pullTooSoon();
  }

  private cast(point: Point): void {
    const { left, right, top, bottom } = this.water;
    this.from = { ...this.tip };
    this.target = { x: clamp(point.x, left - 10, right + 10), y: clamp(point.y, top - 10, bottom + 20) };
    this.enter('casting');
    this.setup.play('drop', 1.6, 0.35);
  }

  /** Tirer avant la touche ramène le bouchon et fait fuir le curieux. */
  private pullTooSoon(): void {
    const fish = this.hooked;
    if (fish) {
      this.scare(fish);
      this.say('Trop tôt !', '#ffd0c4', 22, this.float);
    }
    this.splash(this.float, 6);
    this.rewind();
  }

  private hook(): void {
    this.enter('reeling');
    Object.assign(this, { tension: 0.12, pull: Math.max(30, distance(this.float, this.seat) / REEL_TIME), isFighting: false, calm: randomBetween(0.7, 1.2) });
    this.say('Ferré !', '#ffe873', 24, this.float);
    this.splash(this.float, 14);
    this.setup.play('pickup', 1.2, 0.7);
  }

  private rewind(): void {
    this.hooked = null;
    this.enter(this.clock >= PLAY_TIME ? 'over' : 'idle');
  }

  private enter(phase: Phase): void {
    this.phase = phase;
    this.phaseTime = 0;
    if (phase === 'over') this.setup.play('evolve', 1, 0.6);
  }

  // ── Déroulement ────────────────────────────────────────────────────────────

  update(dt: number): void {
    this.time += dt;
    this.phaseTime += dt;
    this.moveEffects(dt);
    this.swim(dt);
    if (this.phase === 'ready') {
      if (this.time >= READY_TIME) this.enter('idle');
      return;
    }
    if (this.phase === 'over') {
      if (this.phaseTime > 1.4) this.finish();
      return;
    }
    this.clock += dt;
    if (this.clock >= PLAY_TIME && (this.phase === 'idle' || (this.phase === 'waiting' && this.nibbles === 0))) return this.enter('over');
    this.dip = damp(this.dip, this.phase === 'bite' ? 1 : 0, 14, dt);
    if (this.phase === 'casting') this.flyFloat();
    else if (this.phase === 'waiting') this.wait(dt);
    else if (this.phase === 'bite' && this.phaseTime > this.biteTime) this.missBite();
    else if (this.phase === 'reeling') this.reel(dt);
    else if (this.phase === 'shown' && this.phaseTime > SHOW_TIME) this.rewind();
  }

  private flyFloat(): void {
    const t = Math.min(1, this.phaseTime / CAST_TIME);
    this.float = { x: lerp(this.from.x, this.target.x, t), y: lerp(this.from.y, this.target.y, t) - Math.sin(t * Math.PI) * 38 };
    if (t < 1) return;
    this.float = { ...this.target };
    this.nibbles = 0;
    this.enter('waiting');
    this.splash(this.float, 7);
    this.setup.play('drop', 1.1, 0.6);
    // Sur la tête, on l'effraie.
    for (const fish of this.fishes) if (distance(fish, this.float) < fish.kind.size * 0.8) this.scare(fish);
  }

  private wait(dt: number): void {
    const { hooked } = this;
    if (!hooked) {
      const near = this.fishes.filter((fish) => fish.mode === 'roam' && distance(fish, this.float) < NOTICE).sort((a, b) => distance(a, this.float) - distance(b, this.float))[0];
      if (near && this.phaseTime > 0.4) {
        near.mode = 'curious';
        this.hooked = near;
        this.nibbles = 0;
        this.nibbleAt = randomBetween(0.3, 0.7);
      }
      return;
    }
    const gap = this.mouthGap(hooked);
    if (gap > 5) return;
    this.nibbleAt -= dt;
    if (this.nibbleAt > 0) return;
    // De zéro à trois petites touches avant la vraie : on ne peut pas compter.
    if (this.nibbles < 3 && chance([0.75, 0.5, 0.3][this.nibbles]!)) {
      this.nibbles++;
      this.nibbleAt = randomBetween(0.45, 0.95);
      this.dip = 0.45;
      this.ring(this.float, 9);
      this.setup.play('drop', 2, 0.25);
      return;
    }
    this.enter('bite');
    this.splash(this.float, 10);
    this.ring(this.float, 20);
    this.setup.play('pickup', 0.8, 0.8);
  }

  private missBite(): void {
    if (this.hooked) this.scare(this.hooked);
    this.say('Il est parti…', '#ffd0c4', 22, this.float);
    this.rewind();
  }

  private reel(dt: number): void {
    const fish = this.hooked!;
    const { kind } = fish;
    this.calm -= dt;
    if (this.calm <= 0) {
      this.isFighting = !this.isFighting;
      const [fight, rest] = kind.fight;
      this.calm = (this.isFighting ? fight * (1 + (this.setup.difficulty - 1) * 0.08) : rest) * randomBetween(0.8, 1.25);
      if (this.isFighting) {
        this.splash(fish, 12);
        this.setup.play('drop', 0.7, 0.6);
      }
    }
    const strain = this.isHeld ? (this.isFighting ? FIGHT_STRAIN : STRAIN) * (1 + (this.setup.difficulty - 1) * 0.03) : -EASE;
    this.tension = clamp(this.tension + strain * dt, 0, 1);
    const end = { x: this.seat.x + 14, y: this.scene.shore - 40 };
    const gap = Math.max(1, distance(fish, end));
    const pace = this.isHeld ? this.pull * kind.weight * (this.isFighting ? 0.35 : 1) : -SLACK * (this.isFighting ? 2.2 : 1);
    const { left, right, top } = this.water;
    // Il zigzague au bout de la ligne, plus fort quand il se débat.
    const sway = Math.sin(this.time * (this.isFighting ? 11 : 3.2)) * (this.isFighting ? 95 : 26);
    const [ux, uy] = [(end.x - fish.x) / gap, (end.y - fish.y) / gap];
    fish.x = clamp(fish.x + (ux * pace - uy * sway) * dt, left, right);
    fish.y = Math.max(top, fish.y + (uy * pace + ux * sway) * dt);
    fish.heading = Math.atan2(-uy, -ux) + Math.sin(this.time * (this.isFighting ? 22 : 9)) * (this.isFighting ? 0.7 : 0.25);
    this.float = { x: fish.x, y: fish.y };
    if (this.isFighting && chance(0.4)) this.specks.push(dropAt(fish, 70));
    if (chance(0.12)) this.ring(fish, 12);
    if (this.tension >= 1) return this.snap();
    if (gap < 12) this.land();
  }

  private snap(): void {
    this.say('La ligne a cassé !', '#ffd0c4', 24, this.float);
    this.splash(this.float, 16);
    this.setup.play('pet', 0.6, 0.6);
    this.scare(this.hooked!);
    this.rewind();
  }

  private land(): void {
    const { kind } = this.hooked!;
    this.points += kind.points;
    this.caught.push(kind);
    this.fishes = this.fishes.filter((fish) => fish !== this.hooked);
    this.shouts = [];
    this.splash(this.float, 24);
    this.enter('shown');
    this.say(`${kind.name} ! +${kind.points}`, '#ffe873', kind.points > 2 ? 30 : 26, { x: this.seat.x, y: this.setup.stage.height - 8 });
    this.burst(SPARKS, { x: this.seat.x, y: this.scene.shore - 105 }, 14, 120);
    this.setup.play('pickup', 1.2 + kind.points * 0.1, 0.8);
  }

  // ── Poissons ───────────────────────────────────────────────────────────────

  private addFish(rank = -1): void {
    const kinds = KINDS.filter((kind) => this.species.has(kind.id) && kind.id !== this.setup.wild.species.id && this.clock >= kind.from);
    const lonely = kinds.filter((kind) => kind.size < 20 || !this.fishes.some((fish) => fish.kind.size >= 20));
    const kind = weighted(lonely, ({ odds }) => odds) ?? KINDS[0]!;
    const { left, right, top, bottom } = this.water;
    const side = chance(0.5) ? -1 : 1;
    // Les premiers sont déjà là ; les suivants arrivent du bord.
    const place = rank >= 0 ? { x: lerp(left, right, (rank + 0.5) / 4), y: randomBetween(top, bottom) } : { x: side < 0 ? -30 : this.setup.stage.width + 30, y: randomBetween(top, bottom) };
    this.fishes.push({ kind, ...place, heading: side < 0 ? 0 : Math.PI, goal: this.somewhere(), mood: randomBetween(2, 5), mode: 'roam', age: rank >= 0 ? 1 : 0 });
  }

  private scare(fish: Fish): void {
    fish.mode = 'flee';
    fish.goal = { x: fish.x < this.setup.stage.width / 2 ? -60 : this.setup.stage.width + 60, y: fish.y - 30 };
    if (this.hooked === fish) this.hooked = null;
  }

  private mouthGap(fish: Fish): number {
    return distance({ x: fish.x + Math.cos(fish.heading) * fish.kind.size, y: fish.y + Math.sin(fish.heading) * fish.kind.size * 0.7 }, this.float);
  }

  private swim(dt: number): void {
    const wanted = this.setup.stage.width > 420 ? 6 : 5;
    if (this.fishes.length < wanted && chance(dt * 1.1)) this.addFish();
    for (const fish of this.fishes) {
      fish.age += dt;
      if (fish === this.hooked && (this.phase === 'reeling' || this.phase === 'bite')) continue;
      if (fish.mode === 'curious') {
        // Il vient poser le nez sur le bouchon, puis recule un peu entre deux touches.
        const angle = Math.atan2(this.float.y - fish.y, this.float.x - fish.x);
        fish.heading = turn(fish.heading, angle, 5 * dt);
        const gap = this.mouthGap(fish);
        const pace = gap > 5 ? clamp(gap * 1.8, 16, 62) : Math.sin(this.time * 7) * 5;
        fish.x += Math.cos(fish.heading) * pace * dt;
        fish.y += Math.sin(fish.heading) * pace * dt;
        continue;
      }
      fish.mood -= dt;
      if (fish.mode === 'roam' && (fish.mood <= 0 || distance(fish, fish.goal) < 16)) {
        fish.goal = this.somewhere();
        fish.mood = randomBetween(3, 7);
      }
      const angle = Math.atan2(fish.goal.y - fish.y, fish.goal.x - fish.x);
      const isFleeing = fish.mode === 'flee';
      fish.heading = turn(fish.heading, angle, (isFleeing ? 9 : 1.8) * dt);
      const pace = isFleeing ? 210 : 26 - fish.kind.size * 0.4;
      fish.x += Math.cos(fish.heading) * pace * dt;
      fish.y += Math.sin(fish.heading) * pace * dt;
    }
    this.fishes = this.fishes.filter((fish) => fish.mode !== 'flee' || (fish.x > -50 && fish.x < this.setup.stage.width + 50));
  }

  // ── Effets ─────────────────────────────────────────────────────────────────

  private moveEffects(dt: number): void {
    for (const speck of this.specks) {
      speck.age += dt;
      speck.vy += 260 * dt;
      speck.x += speck.vx * dt;
      speck.y += speck.vy * dt;
    }
    this.specks = this.specks.filter(({ age, life }) => age < life);
    for (const item of [...this.shouts, ...this.rings]) item.age += dt;
    this.shouts = this.shouts.filter(({ age }) => age < 1.1);
    this.rings = this.rings.filter(({ age }) => age < 0.9);
  }

  private ring({ x, y }: Point, size: number): void {
    this.rings.push({ x, y, size, age: 0 });
  }

  private splash(at: Point, count: number): void {
    this.ring(at, 10 + count);
    this.burst(DROPS, at, count, 60 + count * 3);
  }

  private burst(colors: readonly string[], { x, y }: Point, count: number, force: number): void {
    for (let i = 0; i < count; i++) {
      const angle = randomBetween(0, Math.PI * 2);
      const speed = randomBetween(0.4, 1) * force;
      this.specks.push({ color: pick(colors)!, x, y, vx: Math.cos(angle) * speed, vy: Math.sin(angle) * speed * 0.7 - 50, age: 0, life: randomBetween(0.3, 0.6) });
    }
  }

  private say(text: string, color: string, size: number, { x, y }: Point): void {
    const half = (text.length * size * 0.42) / 2 + 6;
    this.shouts.push({ text, color, size, x: clamp(x, half, this.setup.stage.width - half), y: Math.max(70, y - 16), age: 0 });
  }

  // ── Fin ────────────────────────────────────────────────────────────────────

  private finish(): void {
    const count = this.caught.length;
    const medal = MEDAL_AT.find(([, needed]) => this.points >= needed)?.[0] ?? null;
    const goal = [...MEDAL_AT].reverse().find(([, needed]) => this.points < needed);
    const label = { bronze: 'le bronze', silver: 'l’argent', gold: 'l’or' };
    const next = goal ? ` Il en faut ${goal[1]} pour ${label[goal[0]]}.` : '';
    this.outcome = { medal, summary: `${count === 0 ? 'Aucune prise' : plural(count, 'prise')} : ${plural(this.points, 'point')}.${next}` };
  }

  // ── Dessin ─────────────────────────────────────────────────────────────────

  draw(): void {
    const { stage } = this.setup;
    const { scene, seat, time } = this;
    scene.drawSea(time);
    for (const fish of this.fishes) scene.drawShade(fish, fish.kind.size, fish.heading, time, Math.min(1, fish.age), fish === this.hooked && this.isFighting);
    for (const { x, y, age, size } of this.rings) scene.drawRing(x, y, size * (0.4 + age), 1 - age / 0.9);
    scene.drawShore(time);
    this.drawAngler();
    if (this.phase === 'shown') this.drawCatch();
    for (const { color, x, y, age, life } of this.specks) stage.speck(color, x, y, age > life * 0.6 ? 2 : 3);
    if (this.phase === 'bite') stage.emote('surprise', this.float.x, this.float.y - 18 - Math.abs(Math.sin(time * 14)) * 4);
    if (this.phase === 'reeling') this.drawGauge();
    for (const { text, color, size, x, y, age } of this.shouts) stage.text(text, x, y - age * 16, { size: size + Math.max(0, 0.12 - age) * 60, color, alpha: 1 - (age / 1.1) ** 3 });
    drawSignal(stage, time, stage.height * 0.42);
    if (this.phase === 'over') {
      stage.emote('heart', seat.x, seat.y - this.size.height - 14);
      stage.text('Terminé !', stage.width / 2, stage.height * 0.42, { size: 42, color: '#ffe873' });
    }
  }

  private drawAngler(): void {
    const { stage, wild, content } = this.setup;
    const { x, y } = this.seat;
    const { tip } = this;
    const isAway = this.phase !== 'ready' && this.phase !== 'idle' && this.phase !== 'over' && this.phase !== 'shown';
    const isProud = this.phase === 'shown' || this.phase === 'over';
    const shake = this.phase === 'reeling' && this.isFighting ? Math.sin(this.time * 40) * 1.5 : 0;
    stage.shadow(x, y, this.size.width * 0.42);
    stage.creature({ species: wild.species, variant: wild.record.variant, x: x + shake, y, state: isProud ? 'happy' : 'idle', facing: isProud ? FACING.down : FACING.up, time: this.time });
    this.scene.drawRod({ x: x + 9 + shake, y: y - 5 }, { x: tip.x + shake, y: tip.y });
    if (!isAway) {
      this.scene.drawLine(tip, { x: tip.x + Math.sin(this.time * 2) * 2, y: tip.y + 22 }, 0);
      stage.item(decorOf(content, 'fish_float'), tip.x + Math.sin(this.time * 2) * 2, tip.y + 34);
      return;
    }
    const bob = this.phase === 'casting' ? 0 : Math.sin(this.time * 3) * 1.2 + this.dip * 9;
    const hang = this.phase === 'reeling' ? (1 - this.tension) * 14 : 16;
    this.scene.drawLine(tip, { x: this.float.x, y: this.float.y - 8 + bob }, hang, this.phase === 'reeling' && this.tension > 0.75);
    // Bouchon enfoncé d'autant qu'on l'attire.
    if (this.phase !== 'reeling') stage.item(decorOf(content, 'fish_float'), this.float.x, this.float.y + 3 + bob * 0.3, { sink: Math.max(0, bob) });
  }

  /** La prise saute au-dessus du ponton, puis retourne à l'eau. */
  private drawCatch(): void {
    const { stage } = this.setup;
    const kind = this.caught.at(-1)!;
    const species = this.species.get(kind.id);
    if (!species) return;
    const t = this.phaseTime / SHOW_TIME;
    const side = this.caught.length % 2 === 0 ? -1 : 1;
    const x = this.seat.x + side * (26 + t * 46);
    const y = this.scene.shore - 30 - Math.sin(Math.min(1, t) * Math.PI) * 78;
    stage.creature({ species, variant: false, x, y, state: 'happy', facing: side < 0 ? FACING.left : FACING.right, time: this.time, angle: side * (t - 0.4) * 1.4 });
  }

  /** Tension de la ligne : verte, puis orange, puis rouge juste avant de casser. */
  private drawGauge(): void {
    const { stage } = this.setup;
    const width = Math.min(170, stage.width - 90);
    const [x, y] = [Math.round((stage.width - width) / 2), Math.min(this.scene.shore + 34, stage.height - 14)];
    const isHot = this.tension > 0.75;
    const color = isHot ? '#f0524f' : this.tension > 0.45 ? '#f7a13c' : '#6cc46a';
    const jolt = isHot ? Math.round(Math.sin(this.time * 50)) : 0;
    stage.fill('#3b2742', { x: x - 3 + jolt, y: y - 3, width: width + 6, height: 16 });
    stage.fill('#fff4dc', { x: x - 1 + jolt, y: y - 1, width: width + 2, height: 12 });
    stage.fill('#d9c6a6', { x: x + jolt, y, width, height: 10 });
    stage.fill(color, { x: x + jolt, y, width: Math.round(width * this.tension), height: 10 });
    stage.fill('rgb(255 255 255 / 45%)', { x: x + jolt, y: y + 1, width: Math.round(width * this.tension), height: 2 });
    stage.fill('#f0524f', { x: x + Math.round(width * 0.75) + jolt, y: y - 1, width: 2, height: 12 });
    stage.text(this.isFighting ? 'Lâchez !' : 'Tenez !', stage.width / 2, y - 14, { size: 22, color: this.isFighting ? '#ffb3a6' : '#d5ffc9' });
  }
}

/** Tourne un cap vers un autre par le plus court chemin. */
function turn(from: number, to: number, step: number): number {
  const gap = Math.atan2(Math.sin(to - from), Math.cos(to - from));
  return from + clamp(gap, -step, step);
}

const dropAt = ({ x, y }: Point, force: number) => ({ color: pick(DROPS)!, x, y, vx: randomBetween(-force, force), vy: randomBetween(-110, -40), age: 0, life: randomBetween(0.3, 0.55) });
