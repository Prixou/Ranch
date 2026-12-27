import { chance, clamp, damp, pick, randomBetween } from '../core/math';
import { plural } from '../core/text';
import type { ItemDef, Medal, Point, SpeciesDef } from '../core/types';
import { CONFETTI, type Scale } from './alps';
import { Effects } from './effects';
import { decorOf, drawSignal, READY_TIME, tierOf, type Minigame, type MinigameSetup, type Outcome } from './minigame';
import { DROP, PAN, SlideScene, type Course } from './slideScene';
import { FACING, type Prop } from './stage';

/** Par palier : longueur, allure, demi-largeur de la piste, distance entre deux portes, part des portes suivies d'un obstacle, glace vive, Obalie, avalanche. */
const TIERS = [
  { length: 6300, speed: 122, half: 86, step: 176, busy: 0.62, ice: 0, rollers: 0, avalanche: false },
  { length: 7400, speed: 136, half: 78, step: 172, busy: 0.8, ice: 6, rollers: 0.4, avalanche: false },
  { length: 8600, speed: 148, half: 74, step: 170, busy: 0.94, ice: 8, rollers: 0.4, avalanche: true },
] as const;
/** Temps à battre pour chaque médaille, en secondes. */
const MEDAL_AT: readonly Scale[] = [
  [['gold', 42], ['silver', 49], ['bronze', 58]],
  [['gold', 46], ['silver', 55], ['bronze', 66]],
  [['gold', 54], ['silver', 64], ['bronze', 76]],
];
/** Une rupture de pente tous les … pixels. */
const DROP_EVERY = 760;
/** Ce que chaque porte ajoute à l'allure, et combien s'additionnent. */
const [RUSH, MOST] = [11, 6];
const GATE = 27;
/** Une porte manquée s'ajoute au chrono, comme au vrai slalom. */
const PENALTY = 1;
/** Vitesse de côté au plus, et distance du doigt pour l'atteindre. */
const [SWERVE, FULL] = [172, 46];
const [JUMP, GRAVITY] = [150, 290];
const TUMBLE_TIME = 1.05;
const SAFE_TIME = 1.2;
const PARTY_TIME = 2.6;
const METRE = 14;
/** L'avalanche ne prend jamais plus d'avance ni de retard. */
const FAR = 250;
const ROLLER = 'pokemon_0363';
const FLAKES = ['#ffffff', '#e6eefa', '#c8d8f0'] as const;
const DECORS = ['slide_sled', 'slide_snowball', 'slide_avalanche', 'frost_flag_red', 'frost_flag_blue', 'frost_banner', 'frost_kicker', 'frost_moguls', 'frost_lift', 'frost_chalet', 'frost_skis', 'frost_cocoa', 'frost_shards', 'snowy_rock_small', 'snowy_rock_big', 'snowy_bush', 'alp_pal', 'alp_mound', 'pine', 'tree'] as const;
type DecorId = (typeof DECORS)[number];

interface Gate {
  d: number;
  x: number;
  /** Franchie, manquée, ou encore devant. */
  state: 'ahead' | 'passed' | 'missed';
}
interface Thing {
  kind: 'hit' | 'bump' | 'jump' | 'berry' | 'roller';
  item?: DecorId;
  x: number;
  d: number;
  reach: number;
  /** Hauteur, pour une baie suspendue au-dessus d'un saut. */
  z: number;
  isDone: boolean;
  /** Une Obalie se met à rouler quand il approche. */
  way: number;
}

/** La piste de luge : on file de porte en porte vers le chalet, et chaque porte donne de l'élan. */
export class SnowSlide implements Minigame {
  outcome: Outcome | null = null;
  readonly showsCursor = true;
  readonly sight = { height: 300 };
  private time = 0;
  private distance = 0;
  private x: number;
  private vx = 0;
  private speed = 0;
  private z = 0;
  private vz = 0;
  private rush = 0;
  private best = 0;
  private passed = 0;
  private skipped = 0;
  private berries = 0;
  private aim: number | null = null;
  private isTouch = false;
  private keys: -1 | 0 | 1 = 0;
  private tumble: number | null = null;
  private safe = 0;
  /** Distance qui le sépare de l'avalanche. */
  private gap = FAR;
  private endedAt: number | null = null;
  private pan = 0;
  private message = '';
  private messageUntil = 0;
  private trail: { x: number; d: number; isOff: boolean }[] = [];
  private readonly gates: Gate[] = [];
  private readonly things: Thing[] = [];
  private readonly banks: (Point & { item: DecorId; cell: number })[] = [];
  private readonly tier: (typeof TIERS)[number];
  private readonly scale: Scale;
  private readonly effects: Effects;
  private readonly course: Course;
  private readonly scene: SlideScene;
  private readonly roller: SpeciesDef | undefined;
  private readonly decors: Record<DecorId, ItemDef | undefined>;
  private readonly bends = [randomBetween(0, 6), randomBetween(0, 6)] as const;

  constructor(private readonly setup: MinigameSetup) {
    const tier = tierOf(setup.difficulty);
    this.tier = TIERS[tier];
    this.scale = MEDAL_AT[tier]!;
    this.effects = new Effects(setup.stage, { gravity: 260, lift: 50, life: [0.3, 0.7], last: 0.9, above: 34, rise: 26, ceiling: 46 });
    this.decors = Object.fromEntries(DECORS.map((id) => [id, decorOf(setup.content, id)])) as SnowSlide['decors'];
    this.roller = setup.content.species.get(ROLLER);
    const drops: number[] = [];
    for (let d = 420; d < this.tier.length - 300; d += DROP_EVERY) drops.push(d);
    this.course = { middle: (d) => this.middleAt(d), half: (d) => this.halfAt(d), drops, ice: this.layIce(drops) };
    this.scene = new SlideScene(setup.stage, this.course);
    this.x = this.middleAt(0);
    this.layGates();
    this.plant();
  }

  get hint(): string {
    if (this.endedAt !== null) return 'Arrivé au chalet !';
    if (this.tumble !== null || this.time < this.messageUntil) return this.message;
    if (this.tier.avalanche && this.gap < 95) return 'L’avalanche vous rattrape ! Prenez les portes !';
    if (this.z > 0) return 'Il vole !';
    if (this.isOff) return 'La poudreuse freine : revenez sur la piste !';
    return this.rush >= MOST ? 'À fond ! Ne manquez aucune porte' : 'Passez entre les fanions : chaque porte donne de l’élan';
  }

  get score(): string {
    const next = this.scale.find(([, most]) => this.clock <= most);
    const left = Math.max(0, Math.round((this.tier.length - this.distance) / METRE));
    return `${this.clock.toFixed(1).replace('.', ',')} s${next ? ` (${{ gold: 'or', silver: 'argent', bronze: 'bronze' }[next[0]]} : ${next[1]} s)` : ''}\n${left > 0 ? `Encore ${left} m` : 'Arrivé'}`;
  }

  private get clock(): number {
    return Math.max(0, (this.endedAt ?? this.time) - READY_TIME) + this.skipped * PENALTY;
  }

  // ── La piste ───────────────────────────────────────────────────────────────

  private middleAt(d: number): number {
    const [a, b] = this.bends;
    // Droite au départ et à l'arrivée, sinueuse entre les deux.
    const calm = clamp(d / 420, 0, 1) * clamp((this.tier.length - d) / 420, 0, 1);
    return (Math.sin(d / 330 + a) * 44 + Math.sin(d / 171 + b) * 20) * calm;
  }
  private halfAt(d: number): number {
    return this.tier.half + Math.sin(d / 211 + this.bends[1]) * 7;
  }
  private get isOff(): boolean {
    return Math.abs(this.x - this.middleAt(this.distance)) > this.halfAt(this.distance) + 4;
  }
  /** Sur une pente, la luge file. */
  private isSteep(d: number): boolean {
    return this.course.drops.some((drop) => d > drop && d < drop + DROP);
  }
  private isNearDrop(d: number, before = 40, after = 30): boolean {
    return this.course.drops.some((drop) => d > drop - before && d < drop + DROP + after);
  }

  private layIce(drops: readonly number[]): Course['ice'] {
    return Array.from({ length: this.tier.ice }, (_, i) => {
      const d = 900 + (i + randomBetween(0.1, 0.8)) * ((this.tier.length - 1500) / this.tier.ice);
      const drop = drops.find((at) => d > at - 90 && d < at + DROP + 90);
      const at = drop === undefined ? d : drop + DROP + 100;
      return { x: this.middleAt(at) + randomBetween(-24, 24), d: at, rx: randomBetween(40, 56), rd: randomBetween(46, 74) };
    });
  }

  /** Une porte d'un côté, une de l'autre ; entre elles, de quoi surveiller la piste. */
  private layGates(): void {
    const { tier, things } = this;
    let side = chance(0.5) ? 1 : -1;
    let sinceJump = 2;
    for (let d = 330; d < tier.length - 230; d += tier.step * randomBetween(0.94, 1.1)) {
      while (this.isNearDrop(d)) d += 18;
      const room = this.halfAt(d) - GATE - 8;
      const x = this.middleAt(d) + side * room * randomBetween(0.25, 0.95);
      this.gates.push({ d, x, state: 'ahead' });
      side = chance(0.78) ? -side : side;
      if (this.gates.length < 3 || !chance(tier.busy)) continue;
      const at = d + tier.step * 0.5;
      const middle = this.middleAt(at);
      const half = this.halfAt(at);
      const put = (kind: Thing['kind'], item: DecorId | undefined, dx: number, down: number, reach: number, z = 0): void => {
        things.push({ kind, ...(item && { item }), x: middle + dx, d: at + down, reach, z, isDone: false, way: 0 });
      };
      if (this.isNearDrop(at, 30, 20) || d + tier.step * 2.3 > tier.length) continue;
      sinceJump++;
      if (sinceJump > 3 && !this.isNearDrop(at + 150, 190, 60)) {
        // Un tremplin, et derrière lui des rochers à survoler.
        sinceJump = 0;
        const dx = randomBetween(-0.3, 0.3) * half;
        put('jump', 'frost_kicker', dx, 0, 45);
        for (const k of [-1, 0, 1]) put('hit', 'snowy_rock_small', dx + k * 34, 84 + Math.abs(k) * 6, 15);
        // Les baies flottent sous des ballons, le long de son vol.
        for (const k of [0, 1, 2, 3]) put('berry', undefined, dx, 38 + k * 38, 22, [26, 37, 36, 24][k]);
        d += 70;
        continue;
      }
      if (tier.rollers && chance(tier.rollers)) {
        const from = pick([-1, 1] as const)!;
        things.push({ kind: 'roller', x: middle + from * (half + 16), d: at, reach: 16, z: 0, isDone: false, way: -from });
      } else if (chance(0.3)) {
        put('bump', 'frost_moguls', randomBetween(-0.4, 0.4) * half, 0, 40);
      } else {
        const dx = randomBetween(-0.55, 0.55) * half;
        // Sur la glace, on ne dévie pas à temps.
        if (this.course.ice.some(({ d: center, rd }) => Math.abs(center - at) < rd + 30)) continue;
        const item = pick(['snowy_rock_small', 'alp_pal', 'snowy_rock_small'] as const)!;
        put('hit', item, dx, 0, item === 'alp_pal' ? 13 : 16);
        if (tier.busy > 0.9) put('hit', 'snowy_rock_small', dx > 0 ? dx - half * 0.9 : dx + half * 0.9, 12, 15);
        else if (chance(0.45)) put('berry', undefined, dx + (dx > 0 ? -34 : 34), 0, 17);
      }
    }
  }

  /** Les bois des deux côtés, le télésiège, et le chalet tout en bas. */
  private plant(): void {
    const { tier, banks } = this;
    const edge = PAN + 330;
    for (let d = -150; d < tier.length + 460; d += 21) {
      const [middle, half] = [this.middleAt(d), this.halfAt(d)];
      const isWall = this.isNearDrop(d, 16, -4);
      for (const side of [-1, 1]) {
        if (isWall || chance(0.36)) continue;
        const out = half + 40 + randomBetween(0, 1) ** 1.25 * (edge - half);
        const isClose = out < half + 66;
        // Rien ne cache la fête à l'arrivée.
        if (d > tier.length - 40 && out < 250) continue;
        banks.push({ x: middle + side * out, y: d + randomBetween(-8, 8), cell: 0, item: isClose ? pick(['snowy_bush', 'alp_mound', 'snowy_rock_small', 'snowy_bush'] as const)! : chance(0.8) ? 'pine' : pick(['snowy_rock_big', 'alp_mound', 'snowy_bush'] as const)! });
      }
    }
    const { length } = tier;
    for (let d = 240; d < length - 200; d += 620) if (!this.isNearDrop(d, 30, 10)) {
      const x = this.middleAt(d) + this.halfAt(d) + 62;
      for (let i = banks.length - 1; i >= 0; i--) if (Math.abs(banks[i]!.x - x) < 46 && Math.abs(banks[i]!.y - d) < 60) banks.splice(i, 1);
      banks.push({ x, y: d, cell: 0, item: 'frost_lift' });
    }
    banks.push({ x: 0, y: 34, cell: 0, item: 'frost_banner' }, { x: 0, y: length, cell: 0, item: 'frost_banner' });
    banks.push({ x: -132, y: length + 78, cell: 0, item: 'frost_chalet' }, { x: 104, y: length + 40, cell: 0, item: 'frost_skis' }, { x: 118, y: length + 104, cell: 0, item: 'frost_cocoa' }, { x: -74, y: length + 128, cell: 0, item: 'alp_pal' }, { x: 172, y: length + 74, cell: 0, item: 'frost_shards' });
    banks.sort((a, b) => a.y - b.y);
  }

  // ── Commandes ──────────────────────────────────────────────────────────────

  press({ x }: Point, isTouch = false): void {
    this.isTouch = isTouch;
    this.aim = x;
  }
  move({ x }: Point): void {
    this.aim = x;
  }
  release(): void {
    if (this.isTouch) this.aim = null;
  }
  steer(direction: -1 | 0 | 1): void {
    this.keys = direction;
    if (direction !== 0) this.aim = null;
  }

  /** De -1 à gauche à 1 à droite. */
  private get push(): number {
    if (this.keys !== 0) return this.keys;
    return this.aim === null ? 0 : clamp((this.aim - this.screenX(this.x)) / FULL, -1, 1);
  }

  // ── Déroulé ────────────────────────────────────────────────────────────────

  update(dt: number): void {
    this.time += dt;
    this.effects.update(dt);
    this.pan = damp(this.pan, clamp(this.x * 0.8, -PAN, PAN), 5, dt);
    if (this.time < READY_TIME) return;
    this.glide(dt);
    if (this.endedAt !== null) {
      if (chance(dt * 7)) this.effects.burst(CONFETTI, { x: randomBetween(0.2, 0.8) * this.setup.stage.width, y: randomBetween(0.15, 0.45) * this.setup.stage.height }, 12, 120);
      if (this.time > this.endedAt + PARTY_TIME) this.finish();
      return;
    }
    this.safe = Math.max(0, this.safe - dt);
    this.roll(dt);
    this.meet();
    this.flee(dt);
    if (this.distance < this.tier.length) return;
    this.endedAt = this.time;
    this.tumble = null;
    this.setup.play(this.medal ? 'evolve' : 'pet', 1, 0.8);
    this.effects.burst(CONFETTI, this.place, 44, 230);
  }

  private glide(dt: number): void {
    const { tier } = this;
    const isOver = this.endedAt !== null;
    const isIce = !this.isOff && this.z === 0 && this.course.ice.some(({ x, d, rx, rd }) => Math.hypot((this.x - x) / rx, (this.distance - d) / rd) < 1);
    let goal = tier.speed + this.rush * RUSH + (this.isSteep(this.distance) ? 46 : 0) + (isIce ? 34 : 0) + (this.z > 0 ? 20 : 0);
    if (this.isOff && this.z === 0) goal *= 0.52;
    // Virer sec freine un peu.
    goal -= Math.abs(this.vx) * 0.1;
    if (this.tumble !== null) goal = 58;
    if (isOver) goal = clamp((tier.length + 62 - this.distance) * 3, 0, 170);
    this.speed = damp(this.speed, goal, isOver ? 9 : goal < this.speed ? 3.4 : 1.9, dt);
    const ahead = this.speed * dt;
    this.distance += ahead;
    const push = this.tumble !== null || isOver ? 0 : this.push;
    // La glace vive répond mal ; en l'air, encore moins.
    this.vx = damp(this.vx, push * SWERVE, this.z > 0 ? 2 : isIce ? 2.4 : 8.5, dt);
    if (isOver) this.vx = -this.x * 1.6;
    const [middle, wall] = [this.middleAt(this.distance), this.halfAt(this.distance) + 30];
    this.x = clamp(this.x + this.vx * dt, middle - wall, middle + wall);
    if (this.z > 0 || this.vz > 0) {
      this.vz -= GRAVITY * dt;
      this.z += this.vz * dt;
      if (this.z <= 0) this.land();
    }
    const last = this.trail.at(-1);
    if (this.z <= 0 && (!last || this.distance - last.d >= 4)) this.trail.push({ x: this.x, d: this.distance, isOff: this.isOff });
    if (this.trail.length > 90) this.trail.shift();
    if (this.z <= 0 && this.tumble === null && (Math.abs(this.vx) > 80 || this.isOff) && chance(dt * 45)) {
      const { x, y } = this.place;
      this.effects.add({ color: pick(FLAKES)!, x: x - Math.sign(this.vx) * 14, y: y + randomBetween(-4, 4), vx: -this.vx * randomBetween(0.2, 0.6), vy: -randomBetween(30, 100), life: randomBetween(0.25, 0.5) });
    }
    if (this.tumble !== null && (this.tumble += dt) > TUMBLE_TIME) {
      this.tumble = null;
      this.safe = SAFE_TIME;
      this.effects.burst(FLAKES, this.place, 26, 150);
      this.setup.play('pickup', 0.8, 0.5);
    }
  }

  private land(): void {
    const isHigh = this.vz < -110;
    this.z = 0;
    this.vz = 0;
    if (!isHigh) return;
    this.effects.burst(FLAKES, this.place, 18, 130);
    this.setup.play('drop', 1.2, 0.5);
  }

  private roll(dt: number): void {
    for (const one of this.things) {
      if (one.kind !== 'roller' || one.d - this.distance > 215 || one.d < this.distance - 90) continue;
      one.x += one.way * 58 * dt;
      one.d += 26 * dt;
    }
  }

  private meet(): void {
    for (const gate of this.gates) {
      if (gate.state !== 'ahead' || gate.d > this.distance) continue;
      const isIn = Math.abs(this.x - gate.x) < GATE + 5 && this.tumble === null;
      gate.state = isIn ? 'passed' : 'missed';
      if (!isIn) {
        this.skipped++;
        this.effects.say('+1 s', '#ffd0c4', 22, this.place);
        if (this.rush > 0) this.tell('Porte manquée : une seconde de plus, et moins d’élan');
        this.rush = Math.floor(this.rush / 2);
        continue;
      }
      this.passed++;
      this.rush = Math.min(MOST, this.rush + 1);
      this.best = Math.max(this.best, this.rush);
      this.speed += 16;
      this.effects.burst(['#ffe873', '#fffdf5', '#94c8f3'], this.place, 10, 120);
      this.effects.say(this.rush >= MOST ? 'À fond !' : this.rush > 1 ? `Élan ×${this.rush}` : 'Élan !', this.rush >= MOST ? '#ffba52' : '#ffe873', 18 + this.rush, this.place);
      this.setup.play('pickup', 0.9 + this.rush * 0.09, 0.7);
    }
    for (const one of this.things) {
      if (one.isDone || Math.abs(one.d - this.distance) > (one.kind === 'berry' ? 14 : 9) || Math.abs(one.x - this.x) > one.reach + (one.kind === 'hit' || one.kind === 'roller' ? 9 : 0)) continue;
      if (one.kind === 'berry') {
        if (this.tumble !== null || Math.abs(this.z - one.z) > 26) continue;
        one.isDone = true;
        this.berries++;
        this.effects.burst(['#e3564a', '#ffc0a0', '#fffdf5'], { x: this.place.x, y: this.place.y - 14 - this.z }, 10, 100);
        this.setup.play('pickup', 1.6, 0.7);
      } else if (this.z > 6 || this.tumble !== null) continue;
      else if (one.kind === 'jump' || one.kind === 'bump') {
        one.isDone = true;
        const isBig = one.kind === 'jump';
        this.vz = isBig ? JUMP : 62;
        this.z = 0.1;
        if (!isBig) this.speed *= 0.86;
        else this.effects.say('Hop !', '#d5f2ff', 24, this.place);
        this.setup.play('pet', isBig ? 1.5 : 1.9, isBig ? 0.8 : 0.4);
      } else if (this.safe <= 0) {
        one.isDone = one.kind === 'hit';
        this.crash(one.kind === 'roller' ? 'Oups, une Obalie !' : 'Badaboum ! Le voilà en boule de neige');
      }
    }
  }

  private crash(message: string): void {
    this.tumble = 0;
    this.rush = 0;
    this.speed *= 0.5;
    this.tell(message, TUMBLE_TIME);
    this.effects.say('Pouf !', '#ffd0c4', 28, this.place);
    this.effects.burst(FLAKES, this.place, 24, 170);
    this.setup.play('drop', 0.7, 0.9);
  }

  /** L'avalanche garde son allure : c'est en traînant qu'on la voit revenir. */
  private flee(dt: number): void {
    if (!this.tier.avalanche) return;
    this.gap = Math.min(FAR, this.gap + (this.speed - this.tier.speed * 0.93) * dt * (this.tumble !== null ? 0.8 : 1));
    if (this.gap > 14 || this.tumble !== null) return;
    this.crash('Emporté par l’avalanche !');
    this.gap = FAR * 0.8;
  }

  private tell(message: string, time = 1.4): void {
    this.message = message;
    this.messageUntil = this.time + time;
  }

  private get medal(): Medal | null {
    return this.scale.find(([, most]) => this.clock <= most)?.[0] ?? null;
  }

  private finish(): void {
    const { nickname } = this.setup.wild.record;
    const seconds = this.clock.toFixed(1).replace('.', ',');
    const next = [...this.scale].reverse().find(([, most]) => this.clock > most);
    const goal = next ? ` Pour ${{ gold: 'l’or', silver: 'l’argent', bronze: 'le bronze' }[next[0]]}, ${next[1]} secondes au plus.` : '';
    const berries = this.berries > 0 ? ` ${plural(this.berries, 'baie')} de plus au panier.` : '';
    this.outcome = {
      medal: this.medal,
      berries: this.berries,
      summary: `${nickname} a dévalé la piste en ${seconds} secondes, avec ${this.passed} portes sur ${this.gates.length}.${berries}${goal}`,
    };
  }

  // ── Dessin ─────────────────────────────────────────────────────────────────

  private get foot(): number {
    return Math.round(this.setup.stage.height * (this.tier.avalanche ? 0.37 : 0.32));
  }
  private get top(): number {
    return this.distance - this.foot;
  }
  private screenX(x: number): number {
    return this.setup.stage.width / 2 + x - this.pan;
  }
  private screenY(d: number): number {
    return d - this.top;
  }
  private get place(): Point {
    return { x: this.screenX(this.x), y: this.foot };
  }

  draw(): void {
    const { stage } = this.setup;
    this.scene.draw(this.pan, this.top);
    this.drawTrail();
    const [behind, ahead] = this.gather();
    stage.cast([...behind, ...ahead]);
    for (const { def, x, y, ...placement } of behind) stage.item(def, x, y, placement);
    this.drawRollers(true);
    this.drawAvalanche();
    this.drawRider();
    this.drawBerries();
    this.drawRollers(false);
    for (const { def, x, y, ...placement } of ahead) stage.item(def, x, y, placement);
    this.drawFlakes();
    this.effects.drawSpecks();
    this.effects.drawShouts();
    drawSignal(stage, this.time, stage.height * 0.6);
    if (this.endedAt !== null) stage.text('Arrivée !', stage.width / 2, stage.height * 0.18, { size: 38, color: '#ffe873' });
  }

  /** Tout ce qui se dresse sur le versant, d'abord ce qui est plus haut que lui, puis ce qui passe devant. */
  private gather(): [Prop[], Prop[]] {
    const { stage } = this.setup;
    const { decors } = this;
    const [from, to] = [this.top - 20, this.top + stage.height + 130];
    const all: (Prop & { d: number })[] = [];
    const put = (item: DecorId, x: number, d: number, more: Partial<Prop> = {}): void => {
      const at = this.screenX(x);
      if (d > from && d < to && at > -90 && at < stage.width + 90) all.push({ def: decors[item], x: at, y: this.screenY(d), d, ...more });
    };
    for (const { x, y, item, cell } of this.banks) put(item, x, y, { cell });
    for (const [i, { d, x, state }] of this.gates.entries()) {
      const item = i % 2 ? 'frost_flag_blue' : 'frost_flag_red';
      const sway = state === 'passed' ? Math.sin((this.distance - d) / 9) * Math.max(0, 1 - (this.distance - d) / 90) * 0.3 : 0;
      for (const side of [-1, 1]) put(item, x + side * (GATE + 6), d, { angle: sway * side });
    }
    for (const { item, x, d, isDone, kind } of this.things) if (item && !(isDone && kind === 'hit')) put(item, x, d + (kind === 'jump' ? 14 : 6));
    all.sort((a, b) => a.d - b.d);
    const split = all.findIndex(({ d }) => d > this.distance + 2);
    return split < 0 ? [all, []] : [all.slice(0, split), all.slice(split)];
  }

  /** Les deux sillons des patins. */
  private drawTrail(): void {
    const { stage } = this.setup;
    for (let i = 1; i < this.trail.length; i++) {
      const [a, b] = [this.trail[i - 1]!, this.trail[i]!];
      if (b.d - a.d > 14 || this.screenY(b.d) < -6) continue;
      const tall = Math.ceil(b.d - a.d) + 1;
      for (const side of [-12, 12]) {
        const [x, y] = [Math.round(this.screenX(b.x) + side), Math.round(this.screenY(a.d))];
        stage.fill(b.isOff ? 'rgb(86 108 170 / 60%)' : 'rgb(98 120 184 / 48%)', { x: x - 1, y, width: b.isOff ? 4 : 2, height: tall });
        stage.fill('rgb(255 255 255 / 55%)', { x: x + (b.isOff ? 3 : 1), y, width: 1, height: tall });
      }
    }
  }

  private drawRollers(isBehind: boolean): void {
    const { stage } = this.setup;
    if (!this.roller) return;
    for (const { kind, x, d, way } of this.things) {
      const y = this.screenY(d);
      if (kind !== 'roller' || y < -40 || y > stage.height + 40 || d < this.distance !== isBehind) continue;
      const isRolling = d - this.distance < 215;
      const at = this.screenX(x);
      stage.shadow(at, y, 10);
      stage.creature({ species: this.roller, variant: false, x: at, y, z: isRolling ? Math.abs(Math.sin(this.time * 9)) * 4 : 0, state: isRolling ? 'walk' : 'idle', facing: way > 0 ? FACING.right : FACING.left, time: this.time * 1.7 });
      if (!isRolling && Math.sin(this.time * 8) > 0) stage.text('!', at, y - 38, { size: 20, color: '#ffe873' });
    }
  }

  private drawBerries(): void {
    const { stage, content } = this.setup;
    for (const { kind, x, d, z, isDone } of this.things) {
      const y = this.screenY(d);
      if (kind !== 'berry' || isDone || y < -20 || y > stage.height + 40) continue;
      const at = this.screenX(x);
      stage.shadow(at, y, z > 0 ? 7 : 6);
      const bob = Math.sin(this.time * 3 + d) * 2;
      if (z === 0) {
        stage.item(content.items.foods[0], at, y - Math.abs(Math.sin(this.time * 4 + d)) * 3);
        continue;
      }
      // Un fil de points jusqu'à la neige : on voit d'un coup d'œil qu'elle est en l'air.
      for (let i = 6; i < z; i += 6) stage.speck('rgb(92 112 176 / 45%)', at, y - i, 1);
      const angle = Math.sin(this.time * 2.2 + d) * 0.1;
      stage.item(decorOf(content, 'play_balloon'), at, y - z - 8 + bob, { cell: Math.round(d) % 4, scale: 0.75, angle });
      stage.item(content.items.foods[0], at - angle * 8, y - z + 8 + bob);
    }
  }

  private drawRider(): void {
    const { stage, wild } = this.setup;
    const { x, y } = this.place;
    const { species } = wild;
    const { variant } = wild.record;
    const radius = 17 - Math.min(5, this.z / 9);
    if (this.tumble !== null) {
      const grow = Math.min(1, 0.55 + this.tumble * 1.2);
      const hop = Math.abs(Math.sin(this.tumble * 9)) * 7;
      stage.shadow(x, y, 19 * grow);
      // Seuls la luge et lui dépassent de la boule, à tour de rôle.
      stage.creature({ species, variant, x, y: y + 2, z: hop + 11, facing: Math.floor(this.tumble * 14) % 8, time: this.time, clip: { x: x - 60, y: y - 100, width: 120, height: 68 } });
      stage.item(this.decors.slide_snowball, x, y + 6 - hop, { cell: Math.floor(this.time * 20) % 8, scale: grow });
      return;
    }
    const isParty = this.endedAt !== null && this.speed < 20;
    const turn = isParty ? 0 : clamp(Math.round((this.vx / SWERVE) * 2.4), -2, 2);
    const shake = this.z <= 0 && this.speed > 60 ? Math.round(Math.sin(this.time * 38) * 0.6) : 0;
    const lift = this.z - shake;
    stage.shadow(x, y + 2, radius);
    if (this.safe > 0 && Math.sin(this.time * 30) > 0.55) return;
    const hop = isParty ? Math.abs(Math.sin(this.time * 7)) * 10 : 0;
    stage.item(this.decors.slide_sled, x, y + 14 - lift, { cell: turn + 2 });
    stage.creature({ species, variant, x, y: y - 6 - lift, z: hop, state: isParty || this.z > 12 ? 'happy' : 'idle', facing: [7, 7, 0, 1, 1][turn + 2]!, time: this.time * 1.4 });
    stage.item(this.decors.slide_sled, x, y + 14 - lift, { cell: turn + 7 });
    // À pleine allure, l'air siffle autour de lui.
    if (this.rush >= 3 && this.z <= 0) for (let i = 0; i < this.rush; i++) {
      const run = (this.time * 3 + i * 0.37) % 1;
      stage.fill(`rgb(255 255 255 / ${Math.round((1 - run) * 75)}%)`, { x: Math.round(x + ((i * 17) % 54) - 27), y: Math.round(y - 18 - run * 46), width: 1, height: 9 });
    }
  }

  private drawAvalanche(): void {
    if (!this.tier.avalanche || this.endedAt !== null) return;
    const { stage } = this.setup;
    const y = this.foot - this.gap + 10;
    if (y < -26) return;
    const cell = Math.floor(this.time * 9) % 4;
    const slip = (((this.pan + Math.sin(this.time * 2) * 5) % 256) + 256) % 256;
    stage.fill('rgb(70 92 160 / 26%)', { x: 0, y: y - 6, width: stage.width + 1, height: 13 });
    for (let x = -slip; x < stage.width; x += 256) stage.pave(this.decors.slide_avalanche, { x, y: y - 120, width: 256, height: 120 }, cell);
    if (y > 120) stage.fill('#f8fbff', { x: 0, y: 0, width: stage.width + 1, height: y - 119 });
    if (chance(0.5)) this.effects.add({ color: pick(FLAKES)!, x: randomBetween(0, stage.width), y: y - 6, vx: randomBetween(-30, 30), vy: -randomBetween(10, 90), life: 0.5 });
  }

  /** Quelques flocons, et un vrai blizzard devant l'avalanche. */
  private drawFlakes(): void {
    const { stage } = this.setup;
    const { width, height } = stage;
    const isStorm = this.tier.avalanche;
    for (let i = 0; i < (isStorm ? 60 : 26); i++) {
      const pace = 0.35 + ((i * 37) % 60) / 100;
      const y = ((((i * 97 - this.distance * pace + this.time * 26) % (height + 20)) + height + 20) % (height + 20)) - 10;
      const x = ((((i * 173 + Math.sin(this.time * 1.4 + i) * 9 - this.time * (isStorm ? 90 : 8) - this.pan * pace) % (width + 20)) + width + 20) % (width + 20)) - 10;
      stage.speck(i % 3 ? '#ffffff' : '#dce8f8', x, y, 1 + (i % 3));
    }
  }
}
