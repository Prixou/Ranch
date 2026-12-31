import { clamp, damp, randomBetween } from '../core/math';
import { plural } from '../core/text';
import type { Medal, Point, SpeciesDef } from '../core/types';
import { decorOf, drawSignal, medalFor, nextMedal, READY_TIME, type Minigame, type MinigameSetup, type Outcome } from './minigame';
import { FACING } from './stage';
import { HARD_START, nextVine, ROPE, type Vine, ZONES, zoneOf } from './vineCourse';
import { VineScene } from './vineScene';

/** Pesanteur, en pixels de jeu, et angle atteint une fois l'élan pris, en radians. */
const GRAVITY = 620;
const SWING = 1.08;
/** L'élan revient tout seul, à ce rythme. */
const PUSH = 1.7;
/** Un petit saut en plus au moment de lâcher, et ce qu'y ajoute chaque point de Saut au-dessus de 3. */
const LEAP = 1.05;
const LEAP_GIFT = 0.018;
/** Distance à laquelle une liane s'attrape : sur le côté, et sous son bout. Chaque point de Technique au-dessus de 3 allonge le bras. */
const REACH = 8;
const STRETCH = 9;
const STRETCH_GIFT = 2.5;
/** Trop près de la branche, on passe par-dessus. */
const TOO_HIGH = 14;
/** Du départ des lianes jusqu'au tapis de feuilles. */
const DROP = 172;
const PLAY_TIME = 40;
/** Secondes gagnées avec une baie, et en découvrant un nouveau lieu. */
const BERRY_TIME = 2;
const ZONE_TIME = 4;
const LANDED_TIME = 0.8;
const PARTY_TIME = 1.6;
/** Temps passé collé dans une toile. */
const STUCK_TIME = 0.9;
/** Écart toléré avec l'étoile, en secondes, et parfaits à enchaîner pour un grand élan. */
const PERFECT = 0.05;
/** En difficile, l'étoile pardonne moins. */
const HARD_PERFECT = 0.035;
const COMBO = 3;
/** Balancements que supporte une liane usée. */
const WORN_SWINGS = 2;
/** Sur les premières lianes, le jeu dit quand lâcher. */
const COACHED = 3;
const STEP = 1 / 60;
/** Images que doit durer un bon moment pour mériter l'étoile. */
const FAIR = 7;

const LEAVES = ['#8ed06f', '#5fae62', '#3f8a5b'] as const;
const PETALS = ['#ffe3f0', '#ff9ec8', '#e86fa8'] as const;
const GOLD = ['#ffe873', '#fffdf5', '#ffba52'] as const;
const [BUTTERFLY, RESCUER, SPIDER] = ['phalene', 'mollo', 'plic'] as const;

type Phase = 'swinging' | 'flying' | 'riding' | 'stuck' | 'landed' | 'over';

/** Trajets tout tracés : combien de lianes ils font gagner, leur durée, et la hauteur de leur courbe. */
const RIDES = {
  rush: { skip: 3, time: 1.05, height: 42 },
  butterfly: { skip: 3, time: 1.35, height: 26 },
  flower: { skip: 2, time: 0.85, height: 52 },
  web: { skip: 1, time: 0.5, height: 22 },
  rescue: { skip: 1, time: 0.75, height: 14 },
  climb: { skip: 0, time: 0.5, height: 26 },
} as const;
type Ride = keyof typeof RIDES;

/** Balancement : angle avec la verticale, vitesse, et distance entre la branche et la main. */
interface Swing {
  angle: number;
  spin: number;
  grip: number;
}

/** Fait balancer quelqu'un d'accroché ; plus haut, il se laisse glisser jusqu'au bout. */
function sway(swing: Swing, rope: number, dt: number): void {
  swing.grip = Math.min(rope, swing.grip + 70 * dt);
  swing.spin += (-GRAVITY / swing.grip) * Math.sin(swing.angle) * dt;
  const energy = (swing.grip * swing.spin ** 2) / 2 + GRAVITY * (1 - Math.cos(swing.angle));
  const side = Math.sign(swing.spin) || 1;
  swing.spin += (energy < GRAVITY * (1 - Math.cos(SWING)) ? side : -side) * PUSH * dt;
  swing.angle += swing.spin * dt;
}

/** La liane, vue de côté : l'ami se balance, on le lâche au bon moment, et il s'envole jusqu'à la suivante. */
export class VineSwing implements Minigame {
  outcome: Outcome | null = null;
  readonly showsCursor = true;
  private time = 0;
  private timeLeft = PLAY_TIME;
  private phase: Phase = 'swinging';
  private phaseTime = 0;
  private readonly vines: Vine[] = [];
  /** Liane tenue, ou la dernière que l'on a tenue. */
  private held = 0;
  private best = 0;
  private swing: Swing = { angle: -0.95, spin: 0, grip: ROPE.plain };
  /** Balancements déjà faits sur cette liane. */
  private wear = 0;
  /** L'étoile : là où lâcher au prochain passage. */
  private spot: Swing | null = null;
  /** Lâchers parfaits de suite. */
  private combo = 0;
  /** Sa main, et sa vitesse en vol. */
  private hand: Point = { x: 0, y: 0 };
  private velocity: Point = { x: 0, y: 0 };
  private from: Point = { x: 0, y: 0 };
  private ride: Ride = 'climb';
  private hasRescuer: boolean;
  private view: number | null = null;
  private zone = 0;
  private specks: { x: number; y: number; vx: number; vy: number; age: number; color: string }[] = [];
  private shout: { text: string; age: number; color: string } | null = null;
  private banner: { text: string; age: number } | null = null;
  private readonly scene: VineScene;
  private readonly size: { width: number; height: number };
  private readonly leap: number;
  private readonly stretch: number;
  /** Les lianes des forêts plus anciennes bougent toutes seules. */
  private readonly breeze: number;
  /** Lianes du parcours que l'on a sautées. */
  private readonly skip: number;

  constructor(private readonly setup: MinigameSetup) {
    const { stage, difficulty } = setup;
    const { record, species } = setup.friend ?? setup.wild;
    this.scene = new VineScene(setup);
    this.size = stage.sizeOf(species);
    this.leap = LEAP + (record.qualities.jump - 3) * LEAP_GIFT;
    this.stretch = STRETCH + (record.qualities.technique - 3) * STRETCH_GIFT;
    // En difficile : tout de suite les toiles et les lianes capricieuses, du vent partout, et personne pour rattraper.
    const isHard = difficulty > 1;
    this.skip = isHard ? HARD_START : 0;
    this.breeze = isHard ? 0.07 : 0;
    this.hasRescuer = !isHard;
    this.zone = this.zoneAt(0);
    if (this.zone > 0) this.scene.enter(this.zone);
    this.grow();
    this.follow();
    this.findSpot();
  }

  private zoneAt(index: number): number {
    return zoneOf(index + this.skip);
  }

  get hint(): string {
    if (this.phase === 'over') return 'Terminé !';
    if (this.phase === 'stuck') return 'Une toile d’araignée ! Il se décolle…';
    if (this.phase === 'landed' || (this.phase === 'riding' && this.ride === 'climb')) return 'Dans les feuilles ! Il remonte…';
    const { kind } = this.vines[this.held]!;
    if (kind === 'worn') return 'Liane usée : lâchez avant qu’elle ne casse !';
    if (kind === 'flower') return 'Liane fleurie : elle propulse très loin';
    return this.best < COACHED ? 'Touchez l’écran quand il passe dans l’étoile' : 'Trois lâchers parfaits de suite\u00a0: grand élan\u00a0!';
  }

  get score(): string {
    return `${plural(this.best, 'liane')} · ${Math.ceil(this.timeLeft)} s\n${nextMedal('vine', this.best, this.setup.difficulty)}`;
  }

  // ── Commandes ──────────────────────────────────────────────────────────────

  press(): void {
    if (this.phase !== 'swinging' || this.time < READY_TIME) return;
    const { swing, hand } = this;
    const vine = this.vines[this.held]!;
    const isGood = this.isGoodTime;
    const isPerfect = isGood && this.isPerfectTime;
    this.velocity = this.launch(swing);
    Object.assign(vine, { angle: swing.angle, spin: swing.spin * 0.4 });
    this.combo = isPerfect ? this.combo + 1 : 0;
    this.setup.play('pickup', isPerfect ? 1.2 + this.combo * 0.15 : 1.1, 0.6);
    if (isPerfect) this.scatter(hand, 14, GOLD, 120);
    if (this.combo === COMBO) {
      this.combo = 0;
      this.say('Grand élan !');
      this.setup.play('fanfare', 1.5, 0.5);
      this.board('rush');
    } else if (isGood && vine.kind === 'flower') {
      this.say(isPerfect ? 'Parfait !' : 'Quelle envolée !', '#ffc4df');
      this.scatter(hand, 16, PETALS, 120);
      this.board('flower');
    } else {
      if (isPerfect) this.say('Parfait !');
      this.enter('flying');
    }
  }

  /** Vitesse de la main quand on lâche. */
  private launch({ angle, spin, grip }: Swing): Point {
    const speed = spin * grip * this.leap;
    return { x: Math.cos(angle) * speed, y: -Math.sin(angle) * speed };
  }

  // ── Simulation ─────────────────────────────────────────────────────────────

  update(dt: number): void {
    this.time += dt;
    this.phaseTime += dt;
    this.scene.update(dt);
    this.grow();
    this.moveEffects(dt);
    if (this.time > READY_TIME && this.phase !== 'over') this.timeLeft = Math.max(0, this.timeLeft - dt);

    if (this.isHanging) this.hang(dt);
    else if (this.phase === 'flying') this.fly(dt);
    else if (this.phase === 'riding') this.travel();
    else if (this.phase === 'stuck' && this.phaseTime > STUCK_TIME) {
      this.vines[this.held]!.web = null;
      this.board('web');
    } else if (this.phase === 'landed' && this.phaseTime > LANDED_TIME) {
      this.vines[this.held]!.isBroken = false;
      this.board('climb');
    }

    const target = this.focus - this.setup.stage.width * 0.34;
    this.view = damp(this.view ?? target, target, 5, dt);

    // La dernière envolée se termine toujours : on ne coupe pas un saut en plein vol.
    if (this.timeLeft <= 0 && this.phase === 'swinging') {
      this.enter('over');
      this.setup.play(this.award ? 'fanfare' : 'pet', 1, 0.8);
    }
    if (this.phase === 'over' && this.phaseTime > PARTY_TIME) this.finish();
  }

  private hang(dt: number): void {
    const { swing } = this;
    const vine = this.vines[this.held]!;
    const wasForward = swing.spin > 0;
    sway(swing, ROPE[vine.kind], dt);
    this.follow();
    if (wasForward && swing.spin <= 0 && swing.angle > 0.3 && ++this.wear >= WORN_SWINGS && vine.kind === 'worn' && this.phase === 'swinging') this.snap(vine);
    // À chaque nouvel élan vers l'avant, l'étoile se replace.
    else if (!wasForward && swing.spin > 0) this.findSpot();
  }

  /** La liane usée se rompt, et lui avec. */
  private snap(vine: Vine): void {
    vine.isBroken = true;
    this.combo = 0;
    this.velocity = { x: 20, y: 0 };
    this.say('Crac !', '#ffd0c4');
    this.scatter(this.hand, 10, ['#b98d58', '#d2ae70', '#66432f'], 80);
    this.setup.play('drop', 1.5, 0.8);
    this.enter('flying');
  }

  private fly(dt: number): void {
    const { hand, velocity } = this;
    velocity.y += GRAVITY * dt;
    hand.x += velocity.x * dt;
    hand.y += velocity.y * dt;
    this.pickBerry();
    const vine = this.vines[this.held]!;
    if (vine.butterfly && this.isTouching(this.butterflyAt(vine), hand, 20)) {
      vine.butterfly = null;
      this.say('Phalène !', '#d9ccff');
      this.setup.play('fanfare', 1.8, 0.4);
      return this.board('butterfly');
    }
    if (this.isCaughtIn(vine, hand)) {
      this.combo = 0;
      this.say('Collé !', '#ffd0c4');
      this.setup.play('pet', 0.6, 0.7);
      return this.enter('stuck');
    }
    const caught = this.vineAt(hand, this.phaseTime);
    if (caught !== null) this.grab(caught);
    else if (hand.y > DROP - this.size.height * 0.7) this.fall();
  }

  private fall(): void {
    const { hand } = this;
    hand.y = DROP - this.size.height * 0.7;
    this.combo = 0;
    this.scatter({ x: hand.x, y: DROP - 6 }, 16, LEAVES);
    // Mollo ne rattrape qu'une fois : il lui faut le temps de s'en remettre.
    if (this.hasRescuer && this.guest(RESCUER)) {
      this.hasRescuer = false;
      this.say('Rattrapé !', '#c4f0b0');
      this.setup.play('pet', 1.4, 0.8);
      this.board('rescue');
      return;
    }
    this.enter('landed');
    this.setup.play('drop', 0.7, 0.8);
  }

  /** Monte dans un trajet tout tracé, qui finit toujours sur une liane. */
  private board(ride: Ride): void {
    this.from = { ...this.hand };
    this.ride = ride;
    this.enter('riding');
  }

  private travel(): void {
    const { skip, time, height } = RIDES[this.ride];
    const target = this.held + skip;
    const progress = Math.min(1, this.phaseTime / time);
    if (this.ride === 'climb') this.swing = { angle: -0.8, spin: 0, grip: this.ropeOf(target) };
    const { x, y } = this.vines[target]!;
    const goal = this.ride === 'climb' ? this.handOn(target) : { x, y: y + this.ropeOf(target) * 0.86 };
    this.hand = { x: this.from.x + (goal.x - this.from.x) * progress, y: this.from.y + (goal.y - this.from.y) * progress - Math.sin(progress * Math.PI) * height };
    this.pickBerry();
    if (this.ride === 'rush') this.scatter(this.hand, 1, GOLD, 30);
    else if (this.ride === 'flower') this.scatter(this.hand, 1, PETALS, 30);
    if (progress < 1) return;
    if (this.ride === 'climb') {
      this.wear = 0;
      this.enter('swinging');
      this.findSpot();
      return;
    }
    this.velocity = { x: 150, y: 0 };
    this.grab(target);
  }

  private grab(index: number): void {
    const vine = this.vines[index]!;
    const { hand, velocity } = this;
    const grip = clamp(Math.hypot(hand.x - vine.x, hand.y - vine.y), TOO_HIGH, ROPE[vine.kind]);
    const angle = clamp(Math.atan2(hand.x - vine.x, hand.y - vine.y), -SWING, SWING);
    const top = Math.sqrt(Math.max(0, (2 * GRAVITY * (Math.cos(angle) - Math.cos(SWING))) / grip));
    this.swing = { angle, grip, spin: clamp((velocity.x * Math.cos(angle) - velocity.y * Math.sin(angle)) / grip, -top, top) };
    this.held = index;
    this.wear = 0;
    this.enter('swinging');
    this.best = Math.max(this.best, index);
    this.scatter({ x: vine.x, y: vine.y + 8 }, 5, LEAVES);
    this.setup.play('pet', 0.9 + Math.min(12, index) * 0.05, 0.7);
    this.findSpot();
    if (this.zoneAt(index) > this.zone) this.discover(this.zoneAt(index));
  }

  /** Un nouveau lieu, et un peu de temps pour en profiter. */
  private discover(zone: number): void {
    this.zone = zone;
    this.scene.enter(zone);
    this.timeLeft += ZONE_TIME;
    this.banner = { text: ZONES[zone]!.name, age: 0 };
    this.say(`+${ZONE_TIME} s`);
    this.setup.play('fanfare', 1.2, 0.6);
  }

  private pickBerry(): void {
    for (const vine of this.vines.slice(Math.max(0, this.held - 1), this.held + 4)) {
      if (!vine.berry || !this.isTouching(vine.berry, this.hand, 17)) continue;
      this.scatter(vine.berry, 4, LEAVES);
      vine.berry = null;
      this.timeLeft += BERRY_TIME;
      this.say(`+${BERRY_TIME} s`);
      this.setup.play('eat', 1.2, 0.8);
    }
  }

  // ── Où lâcher ──────────────────────────────────────────────────────────────

  /** Rejoue d'avance le prochain passage vers l'avant, et place l'étoile au milieu des bons moments ; s'ils sont trop brefs, il faut un élan de plus. */
  private findSpot(): void {
    const swing = { ...this.swing };
    let good: Swing[] = [];
    let hasRisen = false;
    for (let delay = STEP; delay < 4; delay += STEP) {
      sway(swing, this.ropeOf(this.held), STEP);
      if (swing.spin > 0) hasRisen = true;
      else if (hasRisen) break;
      if (swing.spin > 0 && (this.landing(swing, delay) ?? 0) > this.held) good.push({ ...swing });
      else if (good.length >= FAIR) break;
      else good = [];
    }
    this.spot = good.length >= FAIR ? good[good.length >> 1]! : null;
  }

  /** La liane suivante serait-elle attrapée si on lâchait maintenant ? */
  get isGoodTime(): boolean {
    return this.phase === 'swinging' && this.swing.spin > 0 && (this.landing(this.swing) ?? 0) > this.held;
  }

  /** Liane attrapée si l'on lâche ainsi, dans `delay` secondes ; `null` : il tombe, ou se colle dans une toile. */
  private landing(swing: Swing, delay = 0): number | null {
    const velocity = this.launch(swing);
    const { x, y } = this.vines[this.held]!;
    const hand = { x: x + Math.sin(swing.angle) * swing.grip, y: y + Math.cos(swing.angle) * swing.grip };
    for (let time = STEP; time < 1.4 && hand.y < DROP; time += STEP) {
      velocity.y += GRAVITY * STEP;
      hand.x += velocity.x * STEP;
      hand.y += velocity.y * STEP;
      if (this.isCaughtIn(this.vines[this.held]!, hand)) return null;
      const caught = this.vineAt(hand, time, delay + time);
      if (caught !== null) return caught;
    }
    return null;
  }

  /** Liane à portée de main ; celle que l'on vient de lâcher ne compte qu'après un instant. `delay` : dans combien de secondes. */
  private vineAt(hand: Point, flightTime: number, delay = 0): number | null {
    for (let i = Math.max(0, this.held - 2); i < this.held + 4; i++) {
      const vine = this.vines[i]!;
      if (vine.isBroken || (i === this.held && flightTime < 0.4)) continue;
      const rope = ROPE[vine.kind];
      const drop = hand.y - vine.y;
      const angle = this.angleOf(vine, i, delay);
      if (drop < TOO_HIGH || drop > rope * Math.cos(angle) + this.stretch) continue;
      if (Math.abs(vine.x + Math.tan(angle) * Math.min(drop, rope) - hand.x) < REACH) return i;
    }
    return null;
  }

  /** Angle d'une liane libre, dans `delay` secondes. */
  private angleOf(vine: Vine, index: number, delay = 0): number {
    return vine.angle + (this.breeze + ZONES[this.zoneAt(index)]!.wind) * Math.sin((this.time + delay) * 1.7 + index * 2.1);
  }

  /** De la main au milieu du corps. */
  private get body(): number {
    return this.size.height * 0.4;
  }

  /** On se cogne avec le corps, pas avec la main. */
  private isTouching(point: Point, hand: Point, reach: number): boolean {
    return Math.hypot(point.x - hand.x, point.y - hand.y - this.body) < reach;
  }

  private isCaughtIn({ web }: Vine, hand: Point): boolean {
    return web !== null && this.isTouching(web, hand, 19);
  }

  private butterflyAt({ butterfly }: Vine): Point {
    return { x: butterfly!.x, y: butterfly!.y + Math.sin(this.time * 1.7) * 26 };
  }

  // ── Place de chacun ────────────────────────────────────────────────────────

  private get isHanging(): boolean {
    return this.phase === 'swinging' || this.phase === 'over';
  }

  private ropeOf(index: number): number {
    return ROPE[this.vines[index]!.kind];
  }

  /** Ce que suit la vue : elle accompagne un peu le balancement, et avance assez pour montrer la liane suivante. */
  private get focus(): number {
    const { x } = this.vines[this.held]!;
    if (!this.isHanging) return this.phase === 'riding' ? this.hand.x : Math.max(x, this.hand.x);
    const ahead = this.vines[this.held + 1]!.x - x + 18 - this.setup.stage.width * 0.66;
    return x + (this.hand.x - x) * 0.38 + Math.max(0, ahead);
  }

  private follow(): void {
    this.hand = this.handOn(this.held);
  }

  private handOn(index: number): Point {
    const { x, y } = this.vines[index]!;
    const { angle, grip } = this.swing;
    return { x: x + Math.sin(angle) * grip, y: y + Math.cos(angle) * grip };
  }

  private grow(): void {
    while (this.vines.length < this.held + 9) this.vines.push(nextVine(this.vines, this.body, this.skip));
  }

  // ── Effets ─────────────────────────────────────────────────────────────────

  private moveEffects(dt: number): void {
    for (const [i, vine] of this.vines.entries()) {
      if (i === this.held && this.isHanging) continue;
      vine.spin += (-(GRAVITY / ROPE[vine.kind]) * Math.sin(vine.angle) - vine.spin * 1.6) * dt;
      vine.angle += vine.spin * dt;
    }
    for (const speck of this.specks) {
      speck.age += dt;
      speck.vy += 260 * dt;
      speck.x += speck.vx * dt;
      speck.y += Math.min(speck.vy, 60) * dt;
    }
    this.specks = this.specks.filter(({ age }) => age < 1.1).slice(-90);
    if (this.shout && (this.shout.age += dt) > 0.9) this.shout = null;
    if (this.banner && (this.banner.age += dt) > 1.8) this.banner = null;
  }

  private scatter({ x, y }: Point, count: number, colors: readonly string[], force = 60): void {
    for (let i = 0; i < count; i++) this.specks.push({ x: x + randomBetween(-10, 10), y: y + randomBetween(-5, 5), vx: randomBetween(-force, force), vy: randomBetween(-force * 1.8, -force / 3), age: count === 1 ? 0.6 : 0, color: colors[Math.floor(Math.random() * colors.length)]! });
  }

  private say(text: string, color = '#ffe873'): void {
    this.shout = { text, color, age: 0 };
  }

  private guest(id: string): SpeciesDef | undefined {
    return this.setup.content.species.get(id);
  }

  private enter(phase: Phase): void {
    this.phase = phase;
    this.phaseTime = 0;
  }

  get award(): Medal | null {
    return medalFor('vine', this.best, this.setup.difficulty);
  }

  private finish(): void {
    const { nickname } = (this.setup.friend ?? this.setup.wild).record;
    const place = this.zone > 0 ? `, dans ${ZONES[this.zone]!.name.toLocaleLowerCase('fr')}` : '';
    this.outcome = { medal: this.award, points: this.best, summary: this.best > 1 ? `${nickname} est allé jusqu’à la ${this.best}e liane${place} !` : `${nickname} n’est pas allé bien loin, mais quel vent !` };
  }

  // ── Dessin ─────────────────────────────────────────────────────────────────

  draw(): void {
    const { stage, wild } = this.setup;
    const { width, height } = stage;
    /** Hauteur d'où pendent les lianes, et sol. */
    const top = Math.round(Math.max(24, (height - 200) * 0.62));
    const floor = top + DROP;
    const left = Math.round(this.view ?? 0);
    const at = ({ x, y }: Point): Point => ({ x: x - left, y: y + top });
    const canopy = this.vines[ZONES[3]!.start - 1];

    this.scene.drawBack(left, top, floor, this.time, canopy ? canopy.x : Infinity);
    if (this.time < 6) stage.creature({ species: wild.species, variant: wild.record.variant, x: -46 - left, y: floor + 6, state: 'happy', facing: FACING.right, time: this.time });
    this.drawVines(at);
    this.drawRescuer(at);
    this.drawFriend(at(this.hand));
    this.scene.drawCanopy(left, top);
    this.scene.drawTint();
    if (this.phase === 'swinging' && this.time > READY_TIME) this.drawSpot(at);

    const hand = at(this.hand);
    for (const { x, y, age, color } of this.specks) stage.speck(color, x - left, y + top, age > 0.8 ? 2 : 3);
    this.drawCombo(hand);
    if (this.shout) {
      const { text, age, color } = this.shout;
      // Pendant un grand vol, il frôle le plafond : le mot passe dessous.
      const isAloft = this.phase === 'riding' && RIDES[this.ride].skip > 1;
      const y = isAloft ? hand.y + this.size.height + 26 : hand.y - 20 - age * 16;
      stage.text(text, clamp(hand.x, 50, width - 50), y, { size: 22, color, alpha: 1 - Math.max(0, age - 0.5) / 0.4 });
    } else if (this.best < COACHED && this.isGoodTime && this.time > READY_TIME) stage.text('Lâchez !', hand.x, hand.y - 34, { size: 24, color: '#ffe873' });
    if (this.banner) {
      const { text, age } = this.banner;
      const alpha = Math.min(1, age * 6, (1.8 - age) * 3);
      stage.text(text, width / 2, Math.min(height - 16, floor + 32), { size: 32, alpha });
    }
    drawSignal(stage, this.time, Math.min(floor - 40, top + 118));
    if (this.phase === 'over') stage.text('Terminé !', width / 2, top + 126, { size: 36, color: '#ffe873' });
  }

  private get isPerfectTime(): boolean {
    const { swing, spot } = this;
    return this.phase === 'swinging' && spot !== null && swing.spin > 0 && Math.abs(swing.angle - spot.angle) <= swing.spin * (this.skip > 0 ? HARD_PERFECT : PERFECT);
  }

  private drawVines(at: (point: Point) => Point): void {
    const { stage, content } = this.setup;
    const { time, scene } = this;
    for (const [i, vine] of this.vines.entries()) {
      const { x, y } = at(vine);
      if (x < -140 || x > stage.width + 140) continue;
      const rope = ROPE[vine.kind];
      if (i === this.held && this.isHanging) {
        const strain = vine.kind === 'worn' ? clamp((this.wear + Math.max(0, this.swing.angle) / SWING - 0.4) / WORN_SWINGS, 0, 1) : 0;
        scene.drawVine(vine.kind, { x, y }, at(this.hand), { rest: rope - this.swing.grip, strain, time });
      } else {
        const angle = this.angleOf(vine, i);
        const length = vine.isBroken ? 26 : rope;
        scene.drawVine(vine.kind, { x, y }, { x: x + Math.sin(angle) * length, y: y + Math.cos(angle) * length });
      }
      if (vine.berry) stage.item(content.items.foods[0], at(vine.berry).x, at(vine.berry).y + 8 + Math.sin(time * 4 + i) * 2);
      if (vine.web) this.drawWeb(at(vine.web), at({ x: 0, y: 0 }).y);
      const butterfly = vine.butterfly && this.guest(BUTTERFLY);
      if (butterfly) {
        const spot = at(this.butterflyAt(vine));
        stage.creature({ species: butterfly, variant: false, x: spot.x, y: spot.y + 14, state: 'walk', facing: FACING.left, time });
      }
    }
  }

  /** La toile, et Plic au bout de son fil. */
  private drawWeb({ x, y }: Point, top: number): void {
    const { stage, content } = this.setup;
    const species = this.guest(SPIDER);
    const bob = Math.sin(this.time * 2) * 3;
    stage.fill('rgb(238 246 255 / 70%)', { x: Math.round(x), y: top, width: 1, height: Math.max(0, y - top) });
    stage.item(decorOf(content, 'vine_web'), x, y + 24);
    if (species) stage.creature({ species, variant: false, x, y: y - 8 + bob, state: this.phase === 'stuck' ? 'happy' : 'idle', facing: FACING.down, time: this.time });
  }

  /** Mollo surgit des feuilles, à son allure, et le relance. */
  private drawRescuer(at: (point: Point) => Point): void {
    const species = this.guest(RESCUER);
    if (!species || this.phase !== 'riding' || this.ride !== 'rescue') return;
    const { stage } = this.setup;
    const progress = this.phaseTime / RIDES.rescue.time;
    const foot = at({ x: this.from.x, y: DROP + 12 + Math.max(0, progress - 0.7) * 60 });
    const hand = at(this.hand);
    if (progress < 0.6) for (const side of [-6, 6]) this.scene.drawVine('plain', { x: foot.x + side, y: foot.y - 20 }, { x: hand.x + side * 0.6, y: hand.y + this.size.height * 0.6 });
    stage.creature({ species, variant: false, x: foot.x, y: foot.y, state: 'happy', facing: FACING.right, time: this.time });
  }

  private drawFriend(hand: Point): void {
    const { stage } = this.setup;
    const { record, species } = this.setup.friend ?? this.setup.wild;
    const { height } = this.size;
    const look = { species, variant: record.variant, facing: FACING.right, x: hand.x, y: hand.y + height * 0.86 };
    if (this.phase === 'landed') {
      stage.creature({ ...look, state: 'idle', time: this.time });
      return;
    }
    if (this.phase === 'stuck') {
      stage.creature({ ...look, x: hand.x + Math.sin(this.time * 34) * 2, state: 'walk', time: this.time * 3 });
      return;
    }
    const isMoving = !this.isHanging;
    const isRiding = this.phase === 'riding';
    // Le grand élan se fait en pirouette.
    const lean = isRiding ? (this.ride === 'rush' ? (this.phaseTime / RIDES.rush.time) * Math.PI * 2 : 0) : isMoving ? clamp(this.velocity.y / 900, -0.4, 0.4) : -this.swing.angle * 0.8;
    const state = this.phase === 'over' && this.award ? 'happy' : isMoving ? 'walk' : 'idle';
    stage.creature({ ...look, state, time: this.time * (isMoving ? 2 : 1), angle: lean });
    const butterfly = isRiding && this.ride === 'butterfly' && this.guest(BUTTERFLY);
    if (butterfly) stage.creature({ species: butterfly, variant: false, x: hand.x, y: hand.y - 1, state: 'walk', facing: FACING.right, time: this.time * 2 });
  }

  /** L'étoile, et quelques points qui montrent le chemin de sa main. */
  private drawSpot(at: (point: Point) => Point): void {
    const { spot, swing } = this;
    if (!spot) return;
    const { stage, content } = this.setup;
    const { x, y } = this.vines[this.held]!;
    const place = (angle: number): Point => at({ x: x + Math.sin(angle) * spot.grip, y: y + Math.cos(angle) * spot.grip });
    for (let angle = spot.angle - 0.24; angle > -0.1; angle -= 0.15) stage.speck('rgb(255 246 191 / 60%)', place(angle).x, place(angle).y, 3);
    const star = place(spot.angle);
    const isNear = this.isPerfectTime;
    if (swing.spin > 0) {
      // Halo arrondi, en trois bandes.
      const [glow, half] = [`rgb(255 232 115 / ${isNear ? 60 : 26}%)`, isNear ? 17 : 13];
      const [cx, cy] = [Math.round(star.x), Math.round(star.y)];
      stage.fill(glow, { x: cx - half + 5, y: cy - half, width: half * 2 - 10, height: 5 });
      stage.fill(glow, { x: cx - half, y: cy - half + 5, width: half * 2, height: half * 2 - 10 });
      stage.fill(glow, { x: cx - half + 5, y: cy + half - 5, width: half * 2 - 10, height: 5 });
    }
    stage.item(decorOf(content, 'vine_star'), star.x, star.y + 11 + Math.round(Math.sin(this.time * 5)));
  }

  /** Parfaits déjà enchaînés, au-dessus de sa tête. */
  private drawCombo({ x, y }: Point): void {
    if (this.combo === 0 || this.phase === 'riding') return;
    const { stage } = this.setup;
    for (let i = 0; i < COMBO; i++) {
      stage.speck('#3b2742', x + (i - 1) * 10, y - 10, 7);
      stage.speck(i < this.combo ? '#ffdb58' : '#8f7f9e', x + (i - 1) * 10, y - 10, 5);
    }
  }
}
