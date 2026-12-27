import { chance, clamp, damp, lerp, pick, randomBetween } from '../core/math';
import { plural } from '../core/text';
import type { ItemDef, Medal, Point, SpeciesDef } from '../core/types';
import { Effects } from './effects';
import { decorOf, drawSignal, medalFor, READY_TIME, type Minigame, type MinigameSetup, type Outcome } from './minigame';
import { FACING } from './stage';

const FLIGHT_TIME = 45;
/** Allure du vol au départ et à l'arrivée, en pixels par seconde ; en difficile, on part plus vite. */
const SPEED = [96, 158] as const;
const HARD_PACE = 1.28;
/** Demi-largeur du couloir de vol, et écart entre deux rangées. */
const LANE = 88;
/** Écart d'un anneau immobile avec le milieu du couloir, au moins. */
const ASIDE = 27;
const ROW = 78;
/** Hauteur de vol au-dessus de l'eau, et place habituelle sur l'écran, en part de sa hauteur. */
const ALTITUDE = 40;
const PLACE = { middle: 0.72, top: 0.48, bottom: 0.84 } as const;
/** Au doigt, il vole un peu au-dessus : on le voit toujours. */
const ABOVE_FINGER = 46;
/** Vitesse de côté, et ce qu'y ajoute chaque point de Vitesse au-dessus de 3 ; la Technique élargit un peu le passage. */
const AGILITY = 9;
const AGILITY_GIFT = 1.1;
const REACH_GIFT = 0.8;
const KEY_SPEED = 175;
/** Anneaux de suite sans se cogner, pour que chacun compte double, puis triple. */
const SERIES = [6, 15] as const;
const DAZED_TIME = 0.9;
const SAFE_TIME = 1.6;
const GUST_FORCE = 62;
const PARTY_TIME = 1.7;
const [CARRIER, GULL] = ['pokemon_0279', 'pokemon_0278'] as const;

/** Les anneaux, dans l'ordre de leur planche : le trou, de quoi se glisser dedans, et les points. */
const KINDS = {
  coral: { cell: 0, radius: 20, points: 1, colors: ['#ff9c84', '#fff8e8', '#ec6e5e'] },
  blue: { cell: 1, radius: 16, points: 2, colors: ['#94c8f3', '#ffffff', '#63a2e2'] },
  gold: { cell: 2, radius: 12, points: 5, colors: ['#ffe873', '#fffdf5', '#f7c545'] },
  star: { cell: 3, radius: 15, points: 8, colors: ['#cbb0f0', '#fff3b8', '#f398bd'] },
} as const;
type Kind = keyof typeof KINDS;

interface Ring {
  kind: Kind;
  /** Position dans le couloir, et le long du trajet. */
  x: number;
  d: number;
  /** Ampleur de son va-et-vient. */
  sway: number;
  phase: number;
  state: 'ahead' | 'taken' | 'missed';
  age: number;
}
/** Ce qu'il faut contourner : une aiguille de roche, ou un Goélise qui traverse. */
interface Hurdle {
  kind: 'spire' | 'gull';
  x: number;
  d: number;
  way: 1 | -1;
}
/** Un courant d'air : il pousse de côté tant qu'on est dedans. */
interface Gust {
  d: number;
  length: number;
  way: 1 | -1;
}
interface Isle {
  x: number;
  d: number;
  kind: number;
}

const FOAM = ['#ffffff', '#dff4fa', '#b3dfee'] as const;
/** Teintes du ciel sur la mer, du matin au soir. */
const SKIES: readonly [at: number, color: string, strength: number][] = [[0, '255 240 200', 0.06], [0.45, '255 240 200', 0], [0.75, '255 170 96', 0.16], [1, '206 92 140', 0.24]];

/** Sur le dos de Bekipan : on glisse d'un anneau à l'autre au-dessus de la mer, les petits valent plus que les grands. */
export class RingFlight implements Minigame {
  outcome: Outcome | null = null;
  private time = 0;
  private timeLeft: number = FLIGHT_TIME;
  private distance = 0;
  private points = 0;
  private passed = 0;
  private series = 0;
  private best = 0;
  private dazed = 0;
  private safe = 0;
  private endedAt: number | null = null;
  private x = 0;
  private lean = 0;
  /** Place sur l'écran, de haut en bas. */
  private y: number;
  private aim: Point;
  private keys: -1 | 0 | 1 = 0;
  private rings: Ring[] = [];
  private hurdles: Hurdle[] = [];
  private gusts: Gust[] = [];
  private isles: Isle[] = [];
  private nextRow = 330;
  private nextIsle = 60;
  private last = 0;
  private lastPattern = -1;
  private readonly isHard: boolean;
  private readonly effects: Effects;
  private readonly carrier: SpeciesDef | undefined;
  private readonly gull: SpeciesDef | undefined;
  private readonly agility: number;
  private readonly gift: number;
  private readonly decors: Record<'back' | 'front' | 'spire' | 'islet' | 'palm' | 'palmLeft' | 'rock' | 'reef' | 'buoy', ItemDef | undefined>;

  constructor(private readonly setup: MinigameSetup) {
    const { stage, content, difficulty } = setup;
    const { qualities } = this.friend.record;
    this.isHard = difficulty > 1;
    this.y = stage.height * PLACE.middle;
    this.aim = { x: 0, y: this.y };
    this.agility = AGILITY + (qualities.speed - 3) * AGILITY_GIFT;
    this.gift = (qualities.technique - 3) * REACH_GIFT;
    this.carrier = content.species.get(CARRIER);
    this.gull = content.species.get(GULL);
    this.effects = new Effects(stage, { gravity: 60, lift: 20, life: [0.4, 0.8], last: 0.9, above: 34, rise: 26, ceiling: 40 });
    const decor = (id: string): ItemDef | undefined => decorOf(content, id);
    this.decors = { back: decor('hoops_back'), front: decor('hoops_front'), spire: decor('sea_spire'), islet: decor('sea_islet'), palm: decor('palm'), palmLeft: decor('palm_left'), rock: decor('sea_rock_big'), reef: decor('sea_rock_flat'), buoy: decor('buoy') };
    this.lay();
  }

  private get friend(): MinigameSetup['wild'] {
    return this.setup.friend ?? this.setup.wild;
  }

  get hint(): string {
    if (this.endedAt !== null) return 'Terminé !';
    if (this.dazed > 0) return 'Aïe ! La série repart de zéro.';
    if (this.gusts.some((gust) => this.isIn(gust))) return 'Un courant d’air vous pousse !';
    if (this.passed < 3) return 'Passez au milieu des anneaux';
    return this.multiplier > 1 ? `Chaque anneau compte ${this.multiplier === 2 ? 'double' : 'triple'} !` : 'Plus un anneau est petit, plus il rapporte';
  }

  get score(): string {
    return `${plural(this.points, 'point')}\n${Math.ceil(this.timeLeft)} s`;
  }

  private get multiplier(): number {
    return 1 + SERIES.filter((needed) => this.series >= needed).length;
  }

  // ── Commandes ──────────────────────────────────────────────────────────────

  press(point: Point, isTouch = false): void {
    this.move(point, isTouch);
  }

  move({ x, y }: Point, isTouch = false): void {
    const { width, height } = this.setup.stage;
    this.aim = { x: clamp(x - width / 2, -LANE, LANE), y: clamp(y - (isTouch ? ABOVE_FINGER : 0), height * PLACE.top, height * PLACE.bottom) };
  }

  steer(direction: -1 | 0 | 1): void {
    this.keys = direction;
  }

  // ── Parcours ───────────────────────────────────────────────────────────────

  /** Prépare ce qui va bientôt apparaître. */
  private lay(): void {
    const horizon = this.distance + this.setup.stage.height + 220;
    while (this.nextRow < horizon) this.plant();
    while (this.nextIsle < horizon) {
      const side = pick([-1, 1])!;
      const half = this.setup.stage.width / 2;
      this.isles.push({ x: side * randomBetween(half * 0.62, half + 40), d: this.nextIsle, kind: Math.floor(randomBetween(0, 4)) });
      this.nextIsle += randomBetween(110, 220);
    }
    this.rings = this.rings.filter(({ d }) => d > this.distance - 60);
    this.hurdles = this.hurdles.filter(({ d }) => d > this.distance - 60);
    this.gusts = this.gusts.filter(({ d, length }) => d + length > this.distance - 60);
    this.isles = this.isles.filter(({ d }) => d > this.distance - 140);
  }

  private ring(kind: Kind, x: number, row: number, sway = 0): void {
    // Jamais au beau milieu : il faut toujours aller chercher un anneau.
    if (sway === 0 && Math.abs(x) < ASIDE) x = (x < 0 ? -1 : 1) * ASIDE;
    this.rings.push({ kind, x: clamp(x, -LANE + sway, LANE - sway), d: this.nextRow + row * ROW, sway, phase: randomBetween(0, 6), state: 'ahead', age: 0 });
  }

  /** Une figure de plus, jamais deux fois la même de suite : le trajet se renouvelle à chaque partie. */
  private plant(): void {
    const progress = clamp(this.time / FLIGHT_TIME, 0, 1);
    const isEarly = this.nextRow < 700 && !this.isHard;
    const patterns: readonly (() => number)[] = [
      // Un long virage de grands anneaux, le dernier plus serré.
      () => {
        const way = pick([-1, 1])!;
        for (let i = 0; i < 4; i++) this.ring(i === 3 && !isEarly ? 'blue' : 'coral', this.last + way * Math.sin((i + 1) * 0.8) * 58, i);
        return 4;
      },
      // Un slalom.
      () => {
        const way = pick([-1, 1])!;
        for (let i = 0; i < 4; i++) this.ring(i % 2 ? 'blue' : 'coral', way * (i % 2 ? 46 : -46), i);
        return 4;
      },
      // Le grand facile d'un côté, le petit doré de l'autre.
      () => {
        const way = pick([-1, 1])!;
        this.ring('coral', way * 52, 0);
        this.ring('gold', way * -48, 0.12);
        this.ring('blue', way * 12, 1.1);
        return 2.2;
      },
      // Un anneau gardé par deux aiguilles.
      () => {
        const x = pick([-1, 1])! * randomBetween(ASIDE, 40);
        for (const side of [-1, 1]) this.hurdles.push({ kind: 'spire', x: x + side * lerp(56, 47, progress), d: this.nextRow + 4, way: 1 });
        this.ring(progress > 0.4 || this.isHard ? 'gold' : 'blue', x, 0);
        this.ring('coral', x * -0.6, 1.1);
        return 2.2;
      },
      // Des anneaux qui se balancent.
      () => {
        this.ring('blue', randomBetween(-30, 30), 0, 38);
        this.ring(chance(0.5) ? 'gold' : 'blue', randomBetween(-30, 30), 1.1, 38);
        return 2.3;
      },
      // Un courant d'air, et sa file dorée.
      () => {
        const way = pick([-1, 1] as const)!;
        this.gusts.push({ d: this.nextRow - 30, length: ROW * 3.2, way });
        for (let i = 0; i < 3; i++) this.ring(i === 1 ? 'gold' : 'blue', way * lerp(-34, 40, i / 2), i);
        return 3.4;
      },
      // Une bande de Goélise.
      () => {
        const way = pick([-1, 1] as const)!;
        this.hurdles.push({ kind: 'gull', x: way * -120, d: this.nextRow + 10, way }, { kind: 'gull', x: way * -165, d: this.nextRow + 46, way });
        this.ring('coral', way * -48, 0.4);
        this.ring('gold', way * 44, 1.2);
        return 2.4;
      },
      // L'étoile filante, vite passée d'un bord à l'autre.
      () => {
        this.ring('star', 0, 0.2, 62);
        return 1.5;
      },
    ];
    // Les premières figures sont les plus simples ; les pièges arrivent un par un.
    const open = this.isHard ? patterns.length : isEarly ? 2 : clamp(3 + Math.floor(progress * 11), 4, patterns.length);
    const choices = Array.from({ length: open }, (_, i) => i).filter((i) => i !== this.lastPattern && !(this.isHard && i < 1));
    this.lastPattern = pick(choices)!;
    this.nextRow += patterns[this.lastPattern]!() * ROW + randomBetween(20, 44);
    this.last = this.rings.at(-1)?.x ?? 0;
  }

  // ── Simulation ─────────────────────────────────────────────────────────────

  private get pace(): number {
    if (this.time < READY_TIME) return SPEED[0] * 0.8;
    const pace = lerp(...SPEED, clamp(this.time / FLIGHT_TIME, 0, 1)) * (this.isHard ? HARD_PACE : 1);
    return this.endedAt !== null ? pace * 0.6 : this.dazed > 0 ? pace * 0.55 : pace;
  }

  /** Où il en est du trajet : plus il est haut sur l'écran, plus il est loin. */
  private get reach(): number {
    return this.distance + this.setup.stage.height - this.y;
  }

  private screenY(d: number): number {
    return this.setup.stage.height - (d - this.distance);
  }

  private ringX({ x, sway, phase }: Ring): number {
    return x + Math.sin(this.time * (sway > 50 ? 2.1 : 1.5) + phase) * sway;
  }

  private isIn({ d, length }: Gust): boolean {
    return this.reach > d && this.reach < d + length;
  }

  update(dt: number): void {
    this.time += dt;
    this.dazed = Math.max(0, this.dazed - dt);
    this.safe = Math.max(0, this.safe - dt);
    this.effects.update(dt);
    const before = this.reach;
    this.distance += this.pace * dt;
    this.glide(dt);
    this.lay();
    for (const ring of this.rings) {
      if (ring.state !== 'ahead') ring.age += dt;
      else if (ring.d > before && ring.d <= this.reach) this.cross(ring);
    }
    for (const hurdle of this.hurdles) if (hurdle.kind === 'gull' && this.screenY(hurdle.d) > -40) hurdle.x += hurdle.way * 74 * dt;
    if (this.endedAt !== null) {
      if (this.time - this.endedAt > PARTY_TIME) this.finish();
      return;
    }
    if (this.safe <= 0 && this.hurdles.some((hurdle) => this.isHitting(hurdle))) this.bump();
    if (this.time > READY_TIME) this.timeLeft = Math.max(0, this.timeLeft - dt);
    if (this.timeLeft <= 0) {
      this.endedAt = this.time;
      this.setup.play(this.medal ? 'evolve' : 'pet', 1, 0.8);
    }
  }

  private glide(dt: number): void {
    const { aim } = this;
    if (this.keys !== 0) aim.x = clamp(this.x + this.keys * KEY_SPEED * 0.24, -LANE, LANE);
    const before = this.x;
    const push = this.gusts.reduce((sum, gust) => sum + (this.isIn(gust) ? gust.way * GUST_FORCE * (this.isHard ? 1.4 : 1) : 0), 0);
    this.x = clamp(damp(this.x, aim.x, this.dazed > 0 ? 2.5 : this.agility, dt) + push * dt, -LANE - 8, LANE + 8);
    this.y = damp(this.y, clamp(aim.y, this.setup.stage.height * PLACE.top, this.setup.stage.height * PLACE.bottom), 6, dt);
    this.lean = damp(this.lean, clamp((this.x - before) / dt / 260, -0.3, 0.3), 10, dt);
  }

  private cross(ring: Ring): void {
    if (this.endedAt !== null) return;
    const { points, colors, radius } = KINDS[ring.kind];
    const at = { x: this.setup.stage.width / 2 + this.x, y: this.y - 14 };
    if (Math.abs(this.ringX(ring) - this.x) > radius + this.gift) {
      ring.state = 'missed';
      return;
    }
    ring.state = 'taken';
    this.passed++;
    this.series++;
    this.best = Math.max(this.best, this.series);
    const won = points * this.multiplier;
    this.points += won;
    this.effects.burst(colors, at, 10 + points * 2, 90);
    this.effects.say(`+${won}`, colors[0], 20 + Math.min(12, won), at);
    if ((SERIES as readonly number[]).includes(this.series)) this.effects.say(this.multiplier === 2 ? 'Série ! Points doublés' : 'Quelle série ! Points triplés', '#ffe873', 22, { x: at.x, y: at.y - 24 });
    this.setup.play('pickup', 0.9 + Math.min(12, this.series) * 0.06, points > 4 ? 0.9 : 0.6);
  }

  private isHitting({ kind, x, d }: Hurdle): boolean {
    return Math.abs(d - this.reach) < (kind === 'gull' ? 13 : 11) && Math.abs(x - this.x) < (kind === 'gull' ? 17 : 21);
  }

  private bump(): void {
    this.dazed = DAZED_TIME;
    this.safe = SAFE_TIME;
    this.series = 0;
    const at = { x: this.setup.stage.width / 2 + this.x, y: this.y - 10 };
    this.effects.burst(['#ffffff', '#dfe6ee', '#ffe08a'], at, 14, 110);
    this.effects.say('Aïe !', '#ffd0c4', 24, at);
    this.setup.play('drop', 0.8, 0.8);
  }

  private get medal(): Medal | null {
    return medalFor('rings', this.points, this.setup.difficulty);
  }

  private finish(): void {
    const { nickname } = this.friend.record;
    this.outcome = { medal: this.medal, points: this.points, summary: this.passed > 0 ? `${nickname} a traversé ${plural(this.passed, 'anneau', 'anneaux')}, dont ${this.best} de suite !` : `${nickname} n’a traversé aucun anneau, mais quelle vue !` };
  }

  // ── Dessin ─────────────────────────────────────────────────────────────────

  draw(): void {
    const { stage } = this.setup;
    const { width, height } = stage;
    const middle = width / 2;
    stage.ground(0, this.distance, 'water');
    this.drawFoam();
    for (const isle of this.isles) this.drawIsle(isle, middle);
    for (const gust of this.gusts) this.drawGust(gust);

    // Les ombres sur l'eau : c'est à elles que l'on voit la hauteur.
    for (const ring of this.rings) {
      const y = this.screenY(ring.d);
      if (y < -20 || y > height + 50 || ring.state === 'taken') continue;
      const radius = KINDS[ring.kind].radius;
      stage.fill('rgb(18 40 84 / 26%)', { x: Math.round(middle + this.ringX(ring) - radius), y: Math.round(y + ALTITUDE - 2), width: radius * 2, height: 4 });
    }
    stage.shadow(middle + this.x, this.y + ALTITUDE + 6, 24);

    // Du plus loin au plus près : ce que l'on a dépassé passe devant lui.
    const scene: [number, () => void][] = [[this.reach, () => this.drawFlyer(middle)]];
    for (const ring of this.rings) scene.push([ring.d, () => this.drawRing(ring, middle)]);
    for (const hurdle of this.hurdles) scene.push([hurdle.d, () => this.drawHurdle(hurdle, middle)]);
    for (const [, draw] of scene.sort(([a], [b]) => b - a)) draw();

    this.drawSky();
    this.effects.drawSpecks();
    if (this.multiplier > 1) stage.text(`×${this.multiplier}`, middle + this.x + 34, this.y - 22, { size: 22 + Math.sin(this.time * 8) * 1.5, color: this.multiplier === 3 ? '#ff9ec8' : '#ffe873' });
    this.effects.drawShouts();
    drawSignal(stage, this.time, height * 0.34);
    if (this.endedAt !== null) stage.text('Terminé !', middle, height * 0.34, { size: 36, color: '#ffe873' });
  }

  private drawFoam(): void {
    const { stage } = this.setup;
    const span = stage.height + 40;
    for (let i = 0; i < stage.width / 11; i++) {
      const x = (i * 97 + 31) % stage.width;
      const y = ((((i * 173 + this.distance) % span) + span) % span) - 20;
      const wide = 5 + ((i * 7) % 9) + Math.sin(this.time * 2 + i) * 2;
      stage.fill(i % 3 ? 'rgb(255 255 255 / 34%)' : 'rgb(255 255 255 / 60%)', { x: Math.round(x), y: Math.round(y), width: Math.round(wide), height: 1 });
    }
  }

  private drawIsle({ x, d, kind }: Isle, middle: number): void {
    const { stage } = this.setup;
    const { decors } = this;
    const [left, y] = [middle + x, this.screenY(d) + ALTITUDE];
    if (y < -110 || y > stage.height + 120) return;
    if (kind === 0) {
      stage.item(decors.rock, left, y);
      stage.item(decors.reef, left + 44, y + 16);
    } else if (kind === 1) stage.item(decors.buoy, left, y + Math.sin(this.time * 2 + d) * 1.5, { cell: Math.floor(this.time * 3 + kind + left) & 3 });
    else {
      stage.item(decors.islet, left, y + 40);
      stage.dress([{ def: decors.palm, x: left - 12, y: y - 6 }, { def: decors.palmLeft, x: left + 16, y: y + 4 }]);
    }
  }

  private drawGust(gust: Gust): void {
    const { stage } = this.setup;
    const middle = stage.width / 2;
    for (let i = 0; i < 15; i++) {
      const y = this.screenY(gust.d + ((i + 0.5) / 15) * gust.length);
      const run = (this.time * 1.5 + i * 0.37) % 1;
      const long = 24 + (i % 4) * 9;
      const x = middle + gust.way * (lerp(-LANE - 30, LANE + 10, run) - long / 2);
      const alpha = Math.round(Math.sin(run * Math.PI) * 70);
      stage.fill(`rgb(255 255 255 / ${alpha}%)`, { x: Math.round(x), y: Math.round(y), width: long, height: 2 });
      stage.fill(`rgb(255 255 255 / ${alpha}%)`, { x: Math.round(gust.way > 0 ? x + long : x - 3), y: Math.round(y) - 2, width: 3, height: 2 });
    }
  }

  private drawRing(ring: Ring, middle: number): void {
    const { stage } = this.setup;
    const y = this.screenY(ring.d);
    if (y < -40 || y > stage.height + 60) return;
    const isTaken = ring.state === 'taken';
    if (isTaken && ring.age > 0.35) return;
    const placement = { cell: KINDS[ring.kind].cell, scale: isTaken ? 1 + ring.age * 1.3 : 1, alpha: isTaken ? 1 - ring.age / 0.35 : ring.state === 'missed' ? 0.55 : 1 };
    const bob = Math.sin(this.time * 2.2 + ring.phase) * 2;
    const foot = y + 16 + bob + (placement.scale - 1) * 30;
    stage.item(this.decors.back, middle + this.ringX(ring), foot, placement);
    stage.item(this.decors.front, middle + this.ringX(ring), foot, placement);
  }

  private drawHurdle({ kind, x, d, way }: Hurdle, middle: number): void {
    const { stage } = this.setup;
    const y = this.screenY(d);
    if (y < -60 || y > stage.height + 90) return;
    if (kind === 'spire') stage.item(this.decors.spire, middle + x, y + ALTITUDE + 10);
    else if (this.gull) {
      stage.shadow(middle + x, y + ALTITUDE, 8);
      stage.creature({ species: this.gull, variant: false, x: middle + x, y: y + 8 + Math.sin(this.time * 5 + d) * 3, state: 'walk', facing: way > 0 ? FACING.right : FACING.left, time: this.time });
    }
  }

  /** Bekipan de dos, et l'ami bien accroché dessus. */
  private drawFlyer(middle: number): void {
    const { stage, wild } = this.setup;
    const { friend, time, lean } = this;
    if (this.safe > 0 && this.dazed <= 0 && Math.floor(time * 12) % 2) return;
    const x = middle + this.x;
    const y = this.y + Math.sin(time * 3) * 2;
    const angle = lean + (this.dazed > 0 ? Math.sin(time * 26) * 0.16 : 0);
    const isDone = this.endedAt !== null;
    const carrier = this.carrier ?? wild.species;
    stage.creature({ species: carrier, variant: false, x, y: y + 22, state: 'walk', facing: FACING.up, time: time * 1.4, angle, scale: 2 });
    stage.creature({ species: friend.species, variant: friend.record.variant, x: x + lean * 8, y: y + 4, z: isDone ? Math.abs(Math.sin(time * 7)) * 6 : 0, state: isDone && this.medal ? 'happy' : 'idle', facing: isDone ? FACING.down : FACING.up, time, angle: angle * 0.6 });
    // Des filets d'air au bout des ailes.
    if (this.pace > 120) for (const side of [-1, 1]) for (let i = 0; i < 4; i++) stage.speck(FOAM[i % 3]!, x + side * (30 - i) - lean * i * 14, y + 12 + ((time * 90 + i * 11) % 34), 1);
  }

  private drawSky(): void {
    const progress = clamp(this.time / FLIGHT_TIME, 0, 1);
    const i = Math.max(1, SKIES.findIndex(([at]) => at >= progress));
    const [[from, , weak], [to, color, strong]] = [SKIES[i - 1]!, SKIES[i]!];
    const strength = lerp(weak, strong, (progress - from) / (to - from));
    if (strength > 0.01) this.setup.stage.fill(`rgb(${color} / ${Math.round(strength * 100)}%)`);
  }
}
