import { chance, clamp, damp, lerp, pick, randomBetween } from '../core/math';
import { plural } from '../core/text';
import type { Medal, Point, SpeciesDef } from '../core/types';
import { decorOf, drawSignal, READY_TIME, tierOf, type Minigame, type MinigameSetup, type Outcome } from './minigame';
import { FACING } from './stage';
import { SurfScene, type Ripple } from './surfScene';

/** Durée du trajet jusqu'à la plage, en secondes, et chutes permises : la suivante met fin à la partie. */
const RIDE_TIME = 45;
const LIVES = 3;
/** Par palier : essais, allure, premier tiers où sautent les Magicarpes, premier tiers et part des rochers par deux. */
const TIERS = [
  { lives: LIVES, haste: 1, leapers: 1, pairs: 2, pairShare: 0.35 },
  { lives: LIVES, haste: 1.18, leapers: 0, pairs: 1, pairShare: 0.45 },
  { lives: 2, haste: 1.36, leapers: 0, pairs: 0, pairShare: 0.6 },
] as const;
/** Points pour l'argent et l'or ; arriver suffit pour le bronze. */
const MEDAL_AT: readonly [Medal, number][] = [['gold', 65], ['silver', 35], ['bronze', 0]];
/** Allure des vagues au départ et à l'arrivée, en pixels par seconde. */
const SPEED = [118, 178] as const;
/** Tenir fait monter, lâcher laisse descendre (pixels par seconde²) ; l'eau freine. */
const CLIMB = 560;
const DIVE = 470;
const DRAG = 2.1;
/** Élan qu'il faut à la crête pour décoller, coup de pouce du décollage, et pesanteur en l'air. */
const TAKE_OFF = 85;
const LIFT = 1.12;
const GRAVITY = 330;
/** Vitesse d'une vrille tant que l'on tient, puis du rétablissement, en radians par seconde. */
const SPIN = 11;
const RIGHTING = 7;
/** Écart avec l'horizontale au-delà duquel on retombe dans l'eau. */
const TILT = 1.15;
const TURN_POINTS = 3;
const FALL_TIME = 1.1;
/** Après une chute, rien ne le touche pendant un moment. */
const SAFE_TIME = 1.7;
const LANDING_TIME = 0.3;
const PARTY_TIME = 1.7;
/** Écart entre deux groupes d'étoiles ou d'obstacles, en pixels. */
const GAP = [150, 215] as const;
const STAR_REACH = 21;
const HIT_REACH = 17;
/** Le Magicarpe s'annonce par des bulles, puis saute. */
const LEAP_TIME = 1.5;
const LEAPER = 'pokemon_0129';
const SPARKS = ['#ffe873', '#fffdf5', '#ffba52'];
const FOAM = ['#ffffff', '#dff6fa', '#a9e3ee'];

/** Ce qui change en route. */
const LEGS = [
  { until: 1 / 3, name: '' },
  { until: 2 / 3, name: 'Le banc de Magicarpes' },
  { until: 1, name: 'La grande vague' },
] as const;

type Phase = 'ready' | 'riding' | 'flying' | 'fallen' | 'over';

/** `level` : hauteur sur la vague, de 0 (la crête) à 1 (le creux) ; négatif, au-dessus de la crête. */
interface Thing {
  kind: 'star' | 'rock' | 'leaper';
  item?: string;
  d: number;
  level: number;
  /** Pour un Magicarpe : temps depuis qu'il s'est annoncé, ou `null`. */
  leap: number | null;
  isGone: boolean;
}

/** Surf : le sauvage tient debout sur sa planche, on tient pour monter la vague, on lâche pour la descendre. */
export class SurfRide implements Minigame {
  outcome: Outcome | null = null;
  private time = 0;
  private phase: Phase = 'ready';
  private phaseTime = 0;
  /** Temps passé sur la vague, et chemin parcouru. */
  private ride = 0;
  private distance = 0;
  private readonly tier: (typeof TIERS)[number];
  private lives: number;
  private points = 0;
  private turns = 0;
  private isHeld = false;
  private y: number;
  private vy = 0;
  private angle = 0;
  /** Angle total de la vrille en cours. */
  private spun = 0;
  private safe = 0;
  private leg = 0;
  private banner = 9;
  private nextAt = 260;
  private things: Thing[] = [];
  private specks: { x: number; y: number; vx: number; vy: number; age: number; life: number; color: string }[] = [];
  private shouts: { text: string; color: string; size: number; x: number; y: number; age: number }[] = [];
  /** Sillage, du plus ancien au plus récent. */
  private wake: Ripple[] = [];
  private readonly scene: SurfScene;
  private readonly size: { width: number; height: number };
  private readonly leaper: SpeciesDef | undefined;

  constructor(private readonly setup: MinigameSetup) {
    this.tier = TIERS[tierOf(setup.difficulty)];
    this.lives = this.tier.lives;
    this.scene = new SurfScene(setup.stage, setup.content);
    this.size = setup.stage.sizeOf(setup.wild.species, setup.wild.record.variant);
    this.leaper = setup.content.species.get(LEAPER);
    this.y = this.faceY(0.55);
  }

  get hint(): string {
    if (this.phase === 'over') return this.lives > 0 ? 'Terre !' : 'Terminé !';
    if (this.phase === 'fallen') return this.lives > 0 ? `Plouf ! Encore ${plural(this.lives, 'essai')}` : 'Plouf !';
    if (this.phase === 'flying') return 'Tenez pour vriller, lâchez pour se rétablir';
    return this.ride < 9 ? 'Tenez pour monter, lâchez pour descendre' : 'Prenez de l’élan du creux jusqu’à la crête';
  }

  get score(): string {
    return `${plural(this.points, 'point')}\n${this.phase === 'over' ? 'Arrivé' : `Plage dans ${Math.max(0, Math.ceil(RIDE_TIME - this.ride))} s`}`;
  }

  // ── La vague ───────────────────────────────────────────────────────────────

  /** Place du surfeur à l'écran. */
  private get x(): number {
    return Math.round(Math.min(this.setup.stage.width * 0.32, 150));
  }

  /** La dernière partie du trajet se fait sur une vague plus haute. */
  private get swell(): number {
    return clamp((this.ride / RIDE_TIME - LEGS[1].until) * 12, 0, 1);
  }

  private crestAt(x: number): number {
    return this.scene.crestAt(x, this.distance, this.swell);
  }

  /** Hauteur à l'écran d'un point de la vague, à l'aplomb de `x`. */
  private faceY(level: number, x = this.x): number {
    const crest = this.crestAt(x);
    return level < 0 ? crest + level * 60 : lerp(crest + 8, this.scene.trough, level);
  }

  private get speed(): number {
    return lerp(SPEED[0], SPEED[1], this.ride / RIDE_TIME) * this.tier.haste;
  }

  private screenX(d: number): number {
    return this.x + d - this.distance;
  }

  // ── Commandes ──────────────────────────────────────────────────────────────

  press(): void {
    this.isHeld = true;
  }

  strike(): void {
    this.isHeld = true;
  }

  release(): void {
    this.isHeld = false;
  }

  // ── Mouvement ──────────────────────────────────────────────────────────────

  update(dt: number): void {
    this.time += dt;
    this.phaseTime += dt;
    this.banner += dt;
    this.safe = Math.max(0, this.safe - dt);
    this.moveEffects(dt);
    if (this.phase === 'ready') {
      this.y = this.faceY(0.55);
      this.distance += SPEED[0] * dt * 0.5;
      this.nextAt = this.distance + 260;
      if (this.time >= READY_TIME) this.enter('riding');
      return;
    }
    if (this.phase === 'over') {
      this.distance += this.speed * dt * 0.5;
      this.y = damp(this.y, this.faceY(0.6), 4, dt);
      this.angle = damp(this.angle, 0, 8, dt);
      if (this.phaseTime > PARTY_TIME) this.finish();
      return;
    }
    this.ride += dt;
    // Une chute ralentit la vague, sans arrêter le temps.
    this.distance += this.speed * dt * (this.phase === 'fallen' ? 0.4 : 1);
    this.changeLeg();
    this.populate();
    if (this.phase === 'riding') this.climb(dt);
    else if (this.phase === 'flying') this.fly(dt);
    else if (this.phaseTime > FALL_TIME) this.getUp();
    this.meetThings(dt);
    if (this.ride >= RIDE_TIME && this.phase === 'riding') this.arrive();
  }

  private climb(dt: number): void {
    this.vy += (this.isHeld ? -CLIMB : DIVE) * dt;
    this.vy *= Math.exp(-DRAG * dt);
    this.y += this.vy * dt;
    const [crest, trough] = [this.crestAt(this.x) + 6, this.scene.trough];
    if (this.y > trough) {
      this.y = trough;
      this.vy = Math.min(0, this.vy);
    }
    if (this.y < crest) {
      if (this.vy < -TAKE_OFF) return this.takeOff();
      this.y = crest;
      this.vy = 0;
    }
    this.angle = damp(this.angle, clamp(this.vy / 260, -0.75, 0.6), 12, dt);
    if (chance(0.7)) this.specks.push({ color: pick(FOAM)!, x: this.x - 12, y: this.y + 2, vx: -this.speed * randomBetween(0.6, 1), vy: randomBetween(-34, -4), age: 0, life: randomBetween(0.25, 0.5) });
  }

  private takeOff(): void {
    this.vy = Math.max(-235, this.vy * LIFT);
    this.spun = 0;
    this.enter('flying');
    this.burst(FOAM, { x: this.x, y: this.y }, 9, 80);
    this.setup.play('drop', 1.2, 0.6);
  }

  private fly(dt: number): void {
    this.vy += GRAVITY * dt;
    this.y += this.vy * dt;
    if (this.isHeld) {
      this.angle -= SPIN * dt;
      this.spun += SPIN * dt;
    } else {
      // Il se redresse tout seul vers l'horizontale la plus proche.
      const tilt = tiltOf(this.angle);
      const step = Math.min(Math.abs(tilt), RIGHTING * dt) * Math.sign(tilt);
      this.angle -= step;
      this.spun += step;
    }
    if (this.y >= this.crestAt(this.x) + 6 && this.vy > 0) this.land();
  }

  private land(): void {
    if (Math.abs(tiltOf(this.angle)) > TILT) return this.fall('Raté !');
    const turns = Math.round(this.spun / (Math.PI * 2));
    this.angle = tiltOf(this.angle);
    this.vy = Math.min(this.vy, 190);
    // Un court répit : on ne retombe pas sur un récif sans l'avoir vu.
    this.safe = Math.max(this.safe, LANDING_TIME);
    this.enter('riding');
    this.burst(FOAM, { x: this.x, y: this.y }, 10, 90);
    this.setup.play('drop', 0.9, 0.7);
    if (turns < 1) return;
    this.turns += turns;
    this.points += turns * TURN_POINTS;
    this.say(turns > 1 ? `Double vrille ! +${turns * TURN_POINTS}` : `Vrille ! +${TURN_POINTS}`, '#ffe873', turns > 1 ? 28 : 24, { x: this.x + 20, y: this.y - this.size.height - 16 });
    this.burst(SPARKS, { x: this.x, y: this.y - 16 }, 14, 130);
    this.setup.play('pickup', 1.3 + turns * 0.2, 0.8);
  }

  private fall(text: string): void {
    this.lives--;
    this.enter('fallen');
    this.vy = 0;
    this.say(text, '#ffd0c4', 26, { x: this.x + 14, y: this.y - 34 });
    this.burst(FOAM, { x: this.x, y: this.y }, 26, 150);
    this.setup.play('pet', 0.6, 0.6);
  }

  private getUp(): void {
    if (this.lives <= 0) return this.enter('over');
    Object.assign(this, { y: this.faceY(0.6), vy: 0, angle: 0, safe: SAFE_TIME });
    this.enter('riding');
  }

  private arrive(): void {
    this.enter('over');
    this.burst(SPARKS, { x: this.x, y: this.y - 20 }, 26, 160);
    this.setup.play('evolve', 1, 0.7);
  }

  private enter(phase: Phase): void {
    this.phase = phase;
    this.phaseTime = 0;
  }

  // ── Rencontres ─────────────────────────────────────────────────────────────

  private changeLeg(): void {
    const leg = LEGS.findIndex(({ until }) => this.ride / RIDE_TIME < until);
    if (leg <= this.leg) return;
    this.leg = leg;
    this.banner = 0;
  }

  /** Fait apparaître la suite du parcours, un groupe à la fois ; plus rien juste avant la plage. */
  private populate(): void {
    const horizon = this.distance + this.setup.stage.width + 40;
    while (this.nextAt < horizon) {
      const d = this.nextAt;
      const isEnd = this.ride > RIDE_TIME - 3;
      if (!isEnd) this.addGroup(d);
      this.nextAt += randomBetween(...GAP) * lerp(1, 1.18, this.ride / RIDE_TIME) * Math.sqrt(this.tier.haste);
    }
    this.things = this.things.filter(({ d, isGone }) => !isGone && d > this.distance - this.x - 60);
  }

  private addGroup(d: number): void {
    const add = (kind: Thing['kind'], offset: number, level: number, item?: string): void => void this.things.push({ kind, d: d + offset, level, leap: null, isGone: false, ...(item && { item }) });
    const luck = Math.random();
    if (this.ride < 3 || luck < 0.24) {
      // Une guirlande d'étoiles qui monte ou descend le long de la vague.
      const [from, to] = chance(0.5) ? [0.85, 0.25] : [0.25, 0.85];
      for (let i = 0; i < 4; i++) add('star', i * 26, lerp(from, to, i / 3));
    } else if (luck < 0.44) {
      // Un arc au-dessus de la crête : il faut sauter.
      for (let i = 0; i < 3; i++) add('star', i * 34, i === 1 ? -0.75 : -0.45);
    } else if (this.leaper && this.leg >= this.tier.leapers && luck < (this.leg === 1 ? 0.82 : this.leg < 1 || this.tier.haste > 1.3 ? 0.6 : 0)) {
      add('leaper', 40, 1);
      add('star', 90, randomBetween(0.3, 0.7));
    } else {
      // L'obstacle barre une moitié de la vague, l'étoile montre l'autre.
      const isHigh = chance(0.45);
      add('rock', 0, isHigh ? randomBetween(0.2, 0.36) : randomBetween(0.68, 0.94), pick(['sea_rock_small', 'sea_rock_flat', 'buoy'])!);
      add('star', 8, isHigh ? 0.88 : 0.18);
      if (this.leg >= this.tier.pairs && chance(this.tier.pairShare)) add('rock', 130 * this.tier.haste, isHigh ? 0.85 : 0.25, 'sea_rock_small');
    }
  }

  private meetThings(dt: number): void {
    const body: Point = { x: this.x, y: this.y - this.size.height * 0.4 };
    for (const thing of this.things) {
      const x = this.screenX(thing.d);
      if (thing.kind === 'leaper') {
        if (thing.leap === null && x < this.x + this.speed * 1.25) thing.leap = 0;
        else if (thing.leap !== null) {
          if (thing.leap < 0.5 && thing.leap + dt >= 0.5) {
            this.burst(FOAM, { x, y: this.scene.trough }, 8, 90);
            this.setup.play('drop', 1.5, 0.4);
          }
          thing.leap += dt;
          if (thing.leap > 0.5 + LEAP_TIME) thing.isGone = true;
        }
      }
      if (this.phase !== 'riding' && this.phase !== 'flying') continue;
      const at = this.placeOf(thing);
      if (!at) continue;
      if (thing.kind === 'star') {
        if (Math.hypot(at.x - body.x, at.y - body.y) > STAR_REACH + this.size.height * 0.2) continue;
        thing.isGone = true;
        this.points++;
        this.burst(SPARKS, at, 6, 80);
        this.setup.play('pickup', 1.1 + (this.points % 6) * 0.07, 0.5);
      } else if (this.safe === 0) {
        // Un récif se saute ; un Magicarpe, lui, vole aussi.
        if (thing.kind === 'rock' && this.phase === 'flying') continue;
        const foot = thing.kind === 'rock' ? { x: this.x, y: this.y } : body;
        if (Math.abs(at.x - foot.x) < HIT_REACH + (thing.kind === 'rock' ? 4 : 0) && Math.abs(at.y - foot.y) < HIT_REACH) {
          this.fall('Aïe !');
          return;
        }
      }
    }
  }

  /** Où se trouve cette chose à l'écran ; `null` tant qu'elle est sous l'eau. */
  private placeOf({ kind, d, level, leap }: Thing): Point | null {
    const x = this.screenX(d);
    if (kind !== 'leaper') return { x, y: this.faceY(level, x) };
    if (leap === null || leap < 0.5) return null;
    const t = (leap - 0.5) / LEAP_TIME;
    const top = this.crestAt(x) - 26;
    return { x, y: lerp(this.scene.trough + 8, top, 4 * t * (1 - t)) };
  }

  // ── Effets ─────────────────────────────────────────────────────────────────

  private moveEffects(dt: number): void {
    const last = this.wake.at(-1);
    if ((this.phase === 'riding' || this.phase === 'ready' || this.phase === 'over') && (!last || this.distance - last.d > 5)) {
      const crest = this.crestAt(this.x) + 8;
      this.wake.push({ d: this.distance - 14, level: clamp((this.y + 3 - crest) / (this.scene.trough - crest), 0, 1.05) });
    }
    this.wake = this.wake.filter(({ d }) => d > this.distance - this.x - 14);
    for (const speck of this.specks) {
      speck.age += dt;
      speck.vy += 220 * dt;
      speck.x += speck.vx * dt;
      speck.y += speck.vy * dt;
    }
    this.specks = this.specks.filter(({ age, life }) => age < life);
    for (const shout of this.shouts) shout.age += dt;
    this.shouts = this.shouts.filter(({ age }) => age < 0.9);
  }

  private burst(colors: readonly string[], { x, y }: Point, count: number, force: number): void {
    for (let i = 0; i < count; i++) {
      const angle = randomBetween(0, Math.PI * 2);
      const speed = randomBetween(0.4, 1) * force;
      this.specks.push({ color: pick(colors)!, x, y, vx: Math.cos(angle) * speed, vy: Math.sin(angle) * speed - 40, age: 0, life: randomBetween(0.3, 0.65) });
    }
  }

  private say(text: string, color: string, size: number, { x, y }: Point): void {
    const half = (text.length * size * 0.42) / 2 + 6;
    this.shouts.push({ text, color, size, x: clamp(x, half, this.setup.stage.width - half), y: Math.max(66, y), age: 0 });
  }

  // ── Fin ────────────────────────────────────────────────────────────────────

  private finish(): void {
    const { name } = this.setup.wild.species;
    const score = `${plural(this.points, 'point')}${this.turns > 0 ? ` et ${plural(this.turns, 'vrille')}` : ''}`;
    if (this.lives <= 0) {
      this.outcome = { medal: null, summary: `${name} a bu la tasse à ${plural(Math.max(1, Math.ceil(RIDE_TIME - this.ride)), 'seconde')} de la plage.` };
      return;
    }
    const [medal] = MEDAL_AT.find(([, needed]) => this.points >= needed)!;
    const next = medal === 'gold' ? '' : ` Il en faut ${medal === 'bronze' ? `${MEDAL_AT[1]![1]} pour l’argent` : `${MEDAL_AT[0]![1]} pour l’or`}.`;
    this.outcome = { medal, summary: `${name} arrive à la plage avec ${score}.${next}` };
  }

  // ── Dessin ─────────────────────────────────────────────────────────────────

  draw(): void {
    const { stage } = this.setup;
    this.scene.drawBack(this.distance, clamp(this.ride / RIDE_TIME, 0, 1), this.time);
    this.scene.drawFace(this.distance, this.swell, this.time);
    this.scene.drawWake(this.wake, ({ d, level }) => {
      const x = this.screenX(d);
      return { x, y: this.faceY(level, x) };
    });
    this.drawThings();
    if (this.phase !== 'fallen' && !(this.phase === 'over' && this.lives <= 0)) this.drawRider();
    else this.drawSwimmer();
    this.scene.drawFoam(this.distance, this.swell, this.time);
    for (const { color, x, y, age, life } of this.specks) stage.speck(color, x, y, age > life * 0.6 ? 2 : 3);
    for (const { text, color, size, x, y, age } of this.shouts) stage.text(text, x, y - 10 - age * 22, { size: size + Math.max(0, 0.12 - age) * 60, color, alpha: 1 - (age / 0.9) ** 3 });
    this.drawLives();
    drawSignal(stage, this.time, stage.height * 0.52);
    const name = LEGS[this.leg]!.name;
    if (this.banner < 2 && name) stage.text(name, stage.width / 2, stage.height * 0.9, { size: 28, color: '#ffe873', alpha: Math.min(1, this.banner * 5, (2 - this.banner) * 3) });
    if (this.phase === 'over') stage.text(this.lives > 0 ? 'Arrivé !' : 'Terminé !', stage.width / 2, stage.height * 0.52, { size: 42, color: '#ffe873' });
  }

  private drawThings(): void {
    const { stage, content } = this.setup;
    const star = decorOf(content, 'vine_star');
    for (const thing of this.things) {
      const at = this.placeOf(thing);
      if (!at) {
        if (thing.leap !== null) this.drawBubbles(this.screenX(thing.d));
        continue;
      }
      if (thing.kind === 'star') stage.item(star, at.x, at.y + 11 + Math.round(Math.sin(this.time * 5 + thing.d) * 2));
      else if (thing.kind === 'rock') {
        // Avalé par le rouleau.
        if (at.x < 18) continue;
        const rock = decorOf(content, thing.item!);
        stage.item(rock, at.x, at.y + 8 + (thing.item === 'buoy' ? Math.round(Math.sin(this.time * 3 + thing.d) * 2) : 0));
        this.scene.drawSplash(at.x, at.y + 5, stage.widthOf(rock), this.time);
      }
      else if (this.leaper) {
        const t = (thing.leap! - 0.5) / LEAP_TIME;
        const lean = lerp(-0.9, 0.9, t);
        stage.creature({ species: this.leaper, variant: false, x: at.x, y: at.y + 12, state: 'walk', facing: FACING.left, time: this.time * 3, angle: lean });
      }
    }
  }

  /** Des bulles annoncent d'où il va sauter. */
  private drawBubbles(x: number): void {
    const { stage } = this.setup;
    const y = this.scene.trough + 4;
    for (let i = 0; i < 6; i++) stage.speck(FOAM[i % 3]!, x + Math.sin(i * 2.4 + this.time * 9) * 11, y - ((this.time * 26 + i * 5) % 18), 3 + (i % 2));
    stage.emote('surprise', x, y - 20);
  }

  /** Le Pokémon et sa planche tournent d'un bloc, autour de leur milieu. */
  private drawRider(): void {
    if (this.safe > LANDING_TIME && Math.floor(this.time * 12) % 2 === 0) return;
    const { stage, content, wild } = this.setup;
    const { x, y, angle } = this;
    const half = this.size.height / 2;
    const centre = { x, y: y - half - 2 };
    if (this.phase === 'flying') stage.shadow(x, this.crestAt(x) + 10, clamp(16 - (this.crestAt(x) - y) * 0.1, 6, 16));
    stage.item(decorOf(content, 'surf_board'), centre.x - Math.sin(angle) * half, centre.y + Math.cos(angle) * half + 10, { angle, pivot: 0.5 });
    const head = { x: centre.x + Math.sin(angle) * half, y: centre.y - Math.cos(angle) * half };
    const isHappy = this.phase === 'over' || (this.phase === 'flying' && this.spun > 3);
    stage.creature({ species: wild.species, variant: wild.record.variant, x: head.x, y: head.y + this.size.height, state: isHappy ? 'happy' : 'idle', facing: FACING.right, time: this.time, angle });
    if (this.phase === 'over') stage.emote('heart', x, y - this.size.height - 14);
  }

  /** Tombé : la planche flotte, et il refait surface à côté. */
  private drawSwimmer(): void {
    const { stage, content, wild } = this.setup;
    const { x } = this;
    const y = this.faceY(0.6);
    const rise = clamp((this.phaseTime - 0.35) * 3, 0, 1);
    const bob = Math.sin(this.time * 6) * 1.5;
    stage.item(decorOf(content, 'surf_board'), x + 20, y + 10 + bob, { angle: 0.5, pivot: 0.5 });
    if (rise <= 0) return;
    const waterline = Math.round(y + bob);
    stage.creature({ species: wild.species, variant: wild.record.variant, x: x - 8, y: y + this.size.height * (1.1 - rise * 0.7), state: 'idle', facing: FACING.right, time: this.time, clip: { x: 0, y: 0, width: stage.width, height: waterline } });
    stage.fill('#ffffff', { x: Math.round(x - 8 - this.size.width / 2), y: waterline - 1, width: Math.round(this.size.width), height: 2 });
  }

  /** Une planche par essai restant. */
  private drawLives(): void {
    const { stage, content } = this.setup;
    const board = decorOf(content, 'surf_board');
    for (let i = 0; i < this.tier.lives; i++) stage.item(board, 26 + i * 34, stage.height - 12, { scale: 0.5, alpha: i < this.lives ? 1 : 0.3 });
  }
}

/** Écart avec l'horizontale la plus proche, entre -π et π. */
const tiltOf = (angle: number): number => angle - Math.round(angle / (Math.PI * 2)) * Math.PI * 2;
