import { chance, clamp, damp, lerp, pick, randomBetween } from '../core/math';
import { plural } from '../core/text';
import type { ItemDef, Medal, Point, SpeciesDef } from '../core/types';
import { CONFETTI, DUST, type Scale } from './alps';
import { Effects } from './effects';
import { decorOf, drawSignal, READY_TIME, tierOf, type Minigame, type MinigameSetup, type Outcome, type Player } from './minigame';
import { FACING, type Prop } from './stage';

/** Distance d'une planche à la suivante, et du bord d'un piton à l'autre. */
const PITCH = 14;
const PEAK = 88;
/** Le pont, puis un piton où souffler, et ainsi de suite. */
const SPANS = 3;
/** Demi-largeur du tablier, et jusqu'où l'animal peut glisser avant de basculer. */
const DECK = 42;
const REACH = 33;
/** Ce qui l'entraîne quand il est déjà penché, ce que vaut une poussée, et ce qui l'apaise. */
const [TIP, PUSH, CALM] = [2.7, 5.4, 1.7];
/** Distance de la souris ou du doigt pour pousser à fond. */
const FULL = 72;
/** Pixels pour un mètre. */
const METRE = 26;
const CLING_TIME = 1.15;
const SAFE_TIME = 1.1;
const PARTY_TIME = 2.2;
/** Hauteur de la main courante au-dessus des planches. */
const RAIL = 22;
/** Une planche fendue tient jusqu'à ce qu'il en soit à cette distance. */
const SNAP = 74;
/** À deux : le second suit à cette distance, au bout d'une corde, et les trous s'espacent d'autant de planches. */
const LEASH = 42;
const DUO_SPACE = 3.5;
/** Au-delà de ces faux pas, il préfère faire demi-tour. */
const MOST = 7;
const BIRD = 'autan';
/** Par palier : planches par tronçon, allure, trous (planches entre deux), roulis, vent (force, secondes entre deux). */
const TIERS = [
  { planks: 56, speed: 62, every: 15, hole: 3, sway: 0.42, wind: 1.5, calm: 5.4, birds: false },
  { planks: 62, speed: 68, every: 12, hole: 4, sway: 0.55, wind: 2.1, calm: 4.2, birds: false },
  { planks: 68, speed: 75, every: 10.5, hole: 4, sway: 0.75, wind: 2.6, calm: 3.4, birds: true },
] as const;
/** Faux pas permis pour chaque médaille. */
const MEDAL_AT: readonly Scale[] = [
  [['gold', 1], ['silver', 3], ['bronze', MOST - 1]],
  [['gold', 1], ['silver', 3], ['bronze', MOST - 1]],
  [['gold', 2], ['silver', 4], ['bronze', MOST - 1]],
];
/** Planche des dessins : trois planches saines, deux fendues, puis ce qui reste à gauche ou à droite ; sept inclinaisons chacune. */
const CELL = { left: 5, right: 6, cracked: 3 } as const;
const LEANS = 7;
const WIND_WARNING = 0.9;
const WIND_TIME = 1.5;
const DECORS = ['bridge_planks', 'bridge_ropes', 'bridge_flags', 'bridge_posts', 'bridge_pillars', 'bridge_vale', 'climb_wall', 'climb_ledge', 'climb_clouds', 'alp_flowers', 'alp_cairn', 'alp_rock_small', 'alp_rock_big', 'alp_windsock', 'pine', 'bush_rhodo'] as const;

interface Plank {
  d: number;
  span: number;
  look: number;
  /** Côté où il manque une moitié : -1 à gauche, 1 à droite. */
  gap: -1 | 0 | 1;
  /** Pas encore tombée : on la voit fendue. */
  isCracked: boolean;
}
interface Berry {
  d: number;
  side: -1 | 1;
  isTaken: boolean;
}
interface Fallen extends Point {
  side: -1 | 1;
  age: number;
}
interface Gust {
  way: 1 | -1;
  /** Négatif : il prévient encore. */
  age: number;
}

/** Un long pont qui tangue au-dessus de la vallée : on rééquilibre l'animal, et l'on penche du bon côté quand des planches manquent. */
export class RopeBridge implements Minigame {
  outcome: Outcome | null = null;
  readonly showsCursor = true;
  private time = 0;
  private distance = -26;
  private lean = 0;
  private drift = 0;
  private slips = 0;
  private berriesTaken = 0;
  private aim: number | null = null;
  private isTouch = false;
  private keys: -1 | 0 | 1 = 0;
  /** Accroché à la corde, ou le pied dans un trou. */
  private cling: { age: number; side: -1 | 0 | 1; from: number; to: number; /** Celui qui a mis la patte dans le trou. */ isSecond: boolean } | null = null;
  private safe = 0;
  private endedAt: number | null = null;
  private gust: Gust | null = null;
  private nextGust: number;
  private message = '';
  private fallen: Fallen[] = [];
  private readonly planks: Plank[] = [];
  private readonly berries: Berry[] = [];
  private readonly tier: (typeof TIERS)[number];
  private readonly scale: Scale;
  private readonly effects: Effects;
  private readonly bird: SpeciesDef | undefined;
  private readonly decors: Record<(typeof DECORS)[number], ItemDef | undefined>;

  constructor(private readonly setup: MinigameSetup) {
    const tier = tierOf(setup.difficulty);
    this.tier = TIERS[tier];
    this.scale = MEDAL_AT[tier]!;
    this.effects = new Effects(setup.stage, { gravity: 300, lift: 50, life: [0.4, 0.9], last: 0.9, above: 44, rise: 26, ceiling: 46 });
    this.bird = setup.content.species.get(BIRD);
    this.decors = Object.fromEntries(DECORS.map((id) => [id, decorOf(setup.content, id)])) as RopeBridge['decors'];
    this.nextGust = READY_TIME + 4;
    this.weave();
  }

  get hint(): string {
    const { mate } = this.setup;
    if (this.endedAt !== null) return this.isAcross ? 'De l’autre côté !' : mate ? 'Ils font demi-tour.' : 'Il fait demi-tour.';
    if (this.cling) return this.message;
    if (this.gust) return this.gust.way > 0 ? 'Le vent pousse à droite : tenez à gauche !' : 'Le vent pousse à gauche : tenez à droite !';
    const hole = this.nextGap;
    if (hole && mate && hole.d < this.distance) return 'Restez de ce côté : l’autre n’est pas encore passé !';
    if (hole) return hole.gap > 0 ? 'Il manque des planches à droite : passez à gauche' : 'Il manque des planches à gauche : passez à droite';
    if (this.spanAt(this.distance) === null && this.distance > 0) return mate ? 'Un piton : ils reprennent leur souffle' : 'Un piton : il reprend son souffle';
    return Math.abs(this.lean) > 0.55 ? `${mate ? 'Ils basculent' : 'Il bascule'} ! Poussez de l’autre côté !` : `Gardez-${mate ? 'les' : 'le'} au milieu du pont`;
  }

  get score(): string {
    return `${clamp(Math.round(this.distance / METRE), 0, this.metres)} m sur ${this.metres}\n${plural(this.slips, 'faux pas', 'faux pas')}`;
  }

  private get spanLength(): number {
    return this.tier.planks * PITCH;
  }
  private get total(): number {
    return SPANS * this.spanLength + (SPANS - 1) * PEAK;
  }
  private get metres(): number {
    return Math.round(this.total / METRE);
  }
  private get isAcross(): boolean {
    return this.distance >= this.total;
  }
  /** Ce qui sépare le dernier de la file du premier. */
  private get tail(): number {
    return this.setup.mate ? LEASH : 0;
  }

  // ── Le pont ────────────────────────────────────────────────────────────────

  private startOf(span: number): number {
    return span * (this.spanLength + PEAK);
  }
  /** Le tronçon où l'on se trouve ; rien sur la terre ferme. */
  private spanAt(d: number): number | null {
    if (d <= 0 || d >= this.total) return null;
    const span = Math.floor(d / (this.spanLength + PEAK));
    return d - this.startOf(span) < this.spanLength ? span : null;
  }

  /** Pose les planches, y laisse des trous d'un côté puis de l'autre, et quelques baies au bord. */
  private weave(): void {
    const { tier } = this;
    for (let span = 0; span < SPANS; span++) {
      const start = this.startOf(span);
      const holes = new Map<number, { gap: -1 | 1; isCracked: boolean }>();
      let last: -1 | 1 = pick([-1, 1] as const)!;
      for (let at = span === 0 ? 17 : 10; at < tier.planks - 9; at += Math.round((tier.every + (this.setup.mate ? DUO_SPACE : 0)) * randomBetween(0.9, 1.25))) {
        last = chance(0.7) ? (-last as -1 | 1) : last;
        // Le premier tronçon ne ment pas ; ensuite, certaines planches cèdent sous ses yeux.
        const isCracked = span > 0 && chance(0.55);
        for (let k = 0; k < tier.hole; k++) holes.set(at + k, { gap: last, isCracked });
        if (chance(0.4)) this.berries.push({ d: start + (at + tier.hole + 3.5) * PITCH, side: -last as -1 | 1, isTaken: false });
      }
      for (let i = 0; i < tier.planks; i++) {
        const hole = holes.get(i);
        this.planks.push({ d: start + (i + 0.5) * PITCH, span, look: (i * 7 + span) % 3, gap: hole?.gap ?? 0, isCracked: hole?.isCracked ?? false });
      }
    }
  }

  private get nextGap(): Plank | undefined {
    return this.planks.find(({ d, gap }) => gap !== 0 && d > this.distance - this.tail - 4 && d < this.distance + 120);
  }

  /** De combien le pont se balance à cet endroit : rien aux attaches, beaucoup au milieu. */
  private swing(d: number): number {
    const span = this.spanAt(d);
    if (span === null) return 0;
    const slack = Math.sin(((d - this.startOf(span)) / this.spanLength) * Math.PI);
    const wind = this.gust && this.gust.age > 0 ? this.gust.way * Math.sin(Math.min(1, this.gust.age / WIND_TIME) * Math.PI) * 9 : 0;
    return slack * (Math.sin(d / 150 + this.time * 1.25) * (4 + this.tier.sway * 8) + wind);
  }
  /** De combien une planche penche, de -3 à 3. */
  private tilt(d: number): number {
    if (this.spanAt(d) === null) return 0;
    const weight = this.lean * 2.6 * Math.exp(-(((d - this.distance) / 95) ** 2));
    return clamp(Math.round(weight + Math.sin(d / 105 + this.time * 1.5) * (0.5 + this.tier.sway)), -3, 3);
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
    // La souris, elle, continue de le guider sans qu'on appuie.
    if (this.isTouch) this.aim = null;
  }
  steer(direction: -1 | 0 | 1): void {
    this.keys = direction;
    if (direction !== 0) this.aim = null;
  }

  /** La poussée du moment, de -1 à gauche à 1 à droite. */
  private get push(): number {
    if (this.keys !== 0) return this.keys;
    return this.aim === null ? 0 : clamp((this.aim - this.place.x) / FULL, -1, 1);
  }

  // ── Déroulé ────────────────────────────────────────────────────────────────

  update(dt: number): void {
    this.time += dt;
    this.effects.update(dt);
    for (const one of this.fallen) one.age += dt;
    this.fallen = this.fallen.filter(({ age }) => age < 1.3);
    if (this.endedAt !== null) {
      if (this.isAcross && chance(dt * 7)) this.effects.burst(CONFETTI, { x: randomBetween(0.2, 0.8) * this.setup.stage.width, y: randomBetween(0.2, 0.5) * this.setup.stage.height }, 12, 120);
      if (this.time > this.endedAt + PARTY_TIME) this.finish();
      return;
    }
    if (this.time < READY_TIME) return;
    this.blow(dt);
    if (this.cling) return this.climbBack(this.cling, dt);
    this.safe = Math.max(0, this.safe - dt);
    this.walk(dt);
    this.balance(dt);
    this.step();
  }

  private walk(dt: number): void {
    const before = this.distance;
    this.distance += this.tier.speed * dt;
    // Le bois craque à chaque pas.
    if (this.spanAt(before) !== null && Math.floor(before / (PITCH * 2)) !== Math.floor(this.distance / (PITCH * 2))) this.setup.play('pickup', 0.42 + (Math.floor(this.distance / PITCH) % 4) * 0.04, 0.13);
    if (this.isAcross) {
      this.distance = this.total;
      this.end();
    }
  }

  private balance(dt: number): void {
    const span = this.spanAt(this.distance);
    if (span === null) {
      this.lean = damp(this.lean, 0, 4, dt);
      this.drift = 0;
      return;
    }
    const wind = this.gust && this.gust.age > 0 ? this.gust.way * this.tier.wind : 0;
    const roll = Math.sin(this.distance / 74 + span * 2) * this.tier.sway;
    // Le premier pas est doux, et l'on ne tombe pas dès que l'on s'est relevé.
    const ease = clamp((this.distance - this.startOf(span)) / 90, 0.25, 1) * (this.safe > 0 ? 0.5 : 1);
    this.drift += ((this.lean * TIP + wind + roll) * ease + this.push * PUSH - this.drift * CALM) * dt;
    this.lean += this.drift * dt;
    if (Math.abs(this.lean) < 1) return;
    if (this.safe > 0) {
      this.lean = Math.sign(this.lean) * 0.98;
      this.drift = 0;
      return;
    }
    this.slip(Math.sign(this.lean) as -1 | 1, this.setup.mate ? 'Ils se rattrapent à la corde !' : 'Il se rattrape à la corde !', this.distance);
  }

  /** Ce qu'il a sous les pattes : des planches qui cèdent, un trou, une baie. */
  private step(): void {
    for (const plank of this.planks) {
      if (plank.isCracked && plank.d < this.distance + SNAP) {
        plank.isCracked = false;
        this.fallen.push({ x: this.middle + this.swing(plank.d), y: this.screenY(plank.d), side: plank.gap as -1 | 1, age: 0 });
        this.effects.burst(['#7d4730', '#c78949', '#e2b063'], { x: this.middle + this.swing(plank.d) + plank.gap * 22, y: this.screenY(plank.d) }, 5, 70);
        this.setup.play('drop', 1.2, 0.4);
      }
      if (plank.gap !== 0 && !plank.isCracked && this.safe <= 0 && !this.cling && this.lean * plank.gap > 0.02) for (const behind of new Set([0, this.tail])) {
        if (Math.abs(plank.d - this.distance + behind) >= PITCH / 2) continue;
        const beyond = this.planks.find(({ d, gap }) => d > plank.d && gap === 0);
        // À deux, ils sautent le trou ensemble : le premier est tombé, on repart quand le second l'a passé aussi.
        this.slip(0, behind > 0 ? 'Le second a mis la patte dans le trou !' : 'Sa patte passe dans le trou !', beyond ? beyond.d + PITCH + this.tail : this.distance, behind > 0);
        break;
      }
    }
    for (const berry of this.berries) {
      if (berry.isTaken || Math.abs(berry.d - this.distance) > 11 || Math.abs(berry.side * 0.62 - this.lean) > 0.42) continue;
      berry.isTaken = true;
      this.berriesTaken++;
      const { x, y } = this.place;
      this.effects.burst(['#e3564a', '#ffc0a0', '#fffdf5'], { x, y: y - 12 }, 12, 100);
      this.effects.say('Une baie !', '#ffd3de', 18, { x, y: y - 6 });
      this.setup.play('pickup', 1.5, 0.8);
    }
  }

  private slip(side: -1 | 0 | 1, message: string, to: number, isSecond = false): void {
    this.slips++;
    this.message = message;
    this.cling = { age: 0, side, from: this.distance, to, isSecond };
    const place = this.placeOf(isSecond ? this.tail : 0);
    this.effects.say(side ? 'Oups !' : 'Crac !', '#ffd0c4', 24, place);
    this.effects.burst(DUST, place, 10, 90);
    this.setup.play('drop', 0.7, 0.8);
  }

  private climbBack(cling: NonNullable<RopeBridge['cling']>, dt: number): void {
    cling.age += dt;
    if (cling.age < CLING_TIME) return;
    this.cling = null;
    if (this.slips >= MOST) return this.end();
    this.distance = cling.to;
    this.lean = 0;
    this.drift = 0;
    this.safe = SAFE_TIME;
  }

  private blow(dt: number): void {
    const { gust, tier } = this;
    if (gust) {
      gust.age += dt;
      if (gust.age > WIND_TIME) {
        this.gust = null;
        this.nextGust = this.time + tier.calm * randomBetween(0.75, 1.25);
      }
      return;
    }
    const span = this.spanAt(this.distance);
    // Jamais au moment de choisir son côté, ni juste avant la terre ferme.
    if (this.time < this.nextGust || span === null || this.cling || this.nextGap || this.spanAt(this.distance + 170) !== span) return;
    this.gust = { way: pick([-1, 1] as const)!, age: -WIND_WARNING };
    this.setup.play('pet', 0.5, 0.35);
  }

  private end(): void {
    if (this.endedAt !== null) return;
    this.endedAt = this.time;
    this.gust = null;
    this.setup.play(this.medal ? 'fanfare' : 'pet', 1, 0.8);
    if (this.isAcross) this.effects.burst(CONFETTI, this.place, 40, 220);
  }

  private get medal(): Medal | null {
    return this.isAcross ? this.scale.find(([, most]) => this.slips <= most)?.[0] ?? null : null;
  }

  private finish(): void {
    const { wild, mate } = this.setup;
    const names = [wild, ...(mate ? [mate] : [])].map(({ record }) => record.nickname).join(' et ');
    const berries = this.berriesTaken > 0 ? ` ${plural(this.berriesTaken, 'baie')} de plus au panier.` : '';
    const next = [...this.scale].reverse().find(([, most]) => this.slips > most);
    const goal = next ? ` Pour ${next[0] === 'gold' ? 'l’or' : 'l’argent'}, ${plural(next[1], 'faux pas', 'faux pas')} au plus.` : '';
    this.outcome = {
      medal: this.medal,
      berries: this.berriesTaken,
      summary: this.isAcross
        ? `${names} ${mate ? 'ont' : 'a'} traversé ${this.slips === 0 ? 'sans un seul faux pas' : `avec ${plural(this.slips, 'faux pas', 'faux pas')}`} !${berries}${goal}`
        : `${names} ${mate ? 'ont' : 'a'} eu trop peur du vide. Poussez doucement, sans attendre ${mate ? 'qu’ils basculent' : 'qu’il bascule'}.${berries}`,
    };
  }

  // ── Dessin ─────────────────────────────────────────────────────────────────

  private get middle(): number {
    return Math.round(this.setup.stage.width / 2);
  }
  /** Place de l'animal sur l'écran ; il avance un peu vers le haut à l'arrivée. */
  private get foot(): number {
    const { height } = this.setup.stage;
    return Math.round(height * 0.72);
  }
  private get camera(): number {
    // Il finit sa marche dans le pré, et la vue le suit doucement.
    return this.distance + (this.endedAt !== null && this.isAcross ? Math.min(1, (this.time - this.endedAt) / 0.8) * 30 : 0);
  }
  private screenY(d: number): number {
    return Math.round(this.foot - (d - this.camera));
  }
  private get place(): Point {
    return this.placeOf(0);
  }
  /** La place de celui qui marche à cette distance derrière le premier. */
  private placeOf(behind: number): Point {
    return { x: this.middle + this.swing(this.distance - behind) + this.lean * REACH, y: this.foot + behind };
  }

  draw(): void {
    const { stage } = this.setup;
    this.drawVale();
    this.drawLand();
    this.drawFallen();
    this.drawPlanks();
    const { wild, mate } = this.setup;
    const ends = this.distance - this.tail;
    this.drawRails(this.distance + 2, Infinity);
    this.drawWalker(wild, 0);
    if (mate) {
      this.drawRails(ends + 2, this.distance + 2);
      this.drawLeash();
      this.drawWalker(mate, this.tail);
    }
    this.drawRails(-Infinity, ends + 2);
    this.drawWind();
    this.effects.drawSpecks();
    this.effects.drawShouts();
    drawSignal(stage, this.time, stage.height * 0.36);
    if (this.endedAt !== null) stage.text(this.isAcross ? 'Traversé !' : 'Demi-tour…', stage.width / 2, stage.height * 0.3, { size: 36, color: '#ffe873' });
  }

  /** La vallée, loin dessous : elle défile lentement, avec l'ombre du pont et des nuages entre les deux. */
  private drawVale(): void {
    const { stage } = this.setup;
    const { decors, camera } = this;
    const { width, height } = stage;
    const [wide, tall] = [384, 512];
    const drop = Math.round((((camera * 0.34) % tall) + tall) % tall);
    stage.pave(decors.bridge_vale, { x: ((this.middle - 192) % wide) - wide, y: drop - tall, width: width + wide * 2, height: height + tall }, stage.isWinter ? 1 : 0);
    for (let y = 0; y < height; y += 4) {
      const d = camera + this.foot - y;
      if (d > -20 && d < this.total + 20) stage.fill('rgb(29 30 80 / 26%)', { x: this.middle + 34 + Math.round(this.swing(d) * 0.6), y, width: 44, height: 4 });
    }
    // Des reflets courent sur la rivière.
    for (let i = 0; i < 16; i++) {
      const y = (((i * 97 + camera * 0.34) % (height + 40)) + height + 40) % (height + 40) - 20;
      const at = ((y - drop + tall) / tall) * Math.PI * 2;
      const glow = Math.sin(this.time * 3 + i * 1.9);
      if (glow > 0.2) stage.fill(`rgb(255 255 255 / ${Math.round(glow * 60)}%)`, { x: Math.round(this.middle + 22 + Math.sin(at) * 92 + Math.sin(at * 2 + 1) * 26 + ((i * 13) % 25) - 12), y: Math.round(y), width: 3 + (i % 3), height: 1 });
    }
    for (let i = 0; i < 5; i++) {
      const y = (((i * 173 + camera * 0.6) % (height + 220)) + height + 220) % (height + 220) - 60;
      const x = ((i * 211 + this.time * (6 + i * 2)) % (width + 260)) - 130;
      stage.item(decors.climb_clouds, x, y, { cell: i % 2, alpha: this.tier.birds ? 0.62 : 0.38 });
    }
  }

  /** Le pré du départ, les pitons, et la falaise d'en face. */
  private drawLand(): void {
    const { stage } = this.setup;
    const { decors, middle } = this;
    const { width, height } = stage;
    const cell = stage.isWinter ? 1 : 0;
    const props: Prop[] = [];
    const far = this.screenY(this.total);
    if (far > -330) {
      const lip = far - 40;
      const left = (middle % 384) - 384;
      for (let y = lip + 60; y < Math.min(height, lip + 272); y += 212) stage.pave(decors.climb_wall, { x: left, y, width: width - left + 1, height: 212 }, cell ? 2 : 1);
      // Son pied se perd dans la brume.
      for (let k = 0; k < 9; k++) stage.fill('rgb(143 185 207 / 26%)', { x: 0, y: lip + 128 + k * 16, width: width + 1, height: 212 - 68 - k * 16 });
      for (let x = -40; x < width + 120; x += 128) stage.item(decors.climb_clouds, x + ((this.time * 5) % 128), lip + 292 + Math.sin(this.time + x) * 3, { cell: (x / 128) & 1 });
      stage.pave(decors.climb_ledge, { x: left, y: lip, width: width - left + 1, height: 92 }, cell);
      // Assez haut pour que le pré monte jusqu'au bord de l'écran.
      const tall = Math.max(240, this.foot + 12);
      stage.still('beyond', (still) => {
        still.ground();
        still.dress([
          ...(tall > 330 ? [{ def: decors.pine, x: middle - 60, y: tall - 262 }, { def: decors.alp_rock_big, x: middle + 74, y: tall - 230 }, { def: decors.alp_flowers, x: middle + 10, y: tall - 196, cell: 0 }] : []),
          { def: decors.pine, x: middle - 176, y: tall - 144 }, { def: decors.pine, x: middle + 150, y: tall - 136 }, { def: decors.alp_rock_big, x: middle + 96, y: tall - 72 }, { def: decors.bush_rhodo, x: middle - 104, y: tall - 64 },
          { def: decors.alp_windsock, x: middle - 66, y: tall - 28 }, { def: decors.alp_cairn, x: middle + 74, y: tall - 22 }, { def: decors.pine, x: middle + 214, y: tall - 16 }, { def: decors.alp_flowers, x: middle - 130, y: tall - 14, cell: 1 }, { def: decors.alp_flowers, x: middle + 116, y: tall - 14, cell: 3 }, { def: decors.alp_rock_small, x: middle - 208, y: tall - 20 },
        ]);
      }, { x: 0, y: lip + 8 - tall, width, height: tall });
      props.push(...this.postsAt(far - 12));
    }
    for (let span = SPANS - 1; span > 0; span--) {
      const near = this.screenY(this.startOf(span) - PEAK);
      if (near < -200 || near > height + 130) continue;
      stage.item(decors.bridge_pillars, middle, near + 115, { cell });
      const side = span % 2 ? 1 : -1;
      props.push(
        ...this.postsAt(near - PEAK + 14), { def: decors.pine, x: middle - side * 86, y: near - 40 }, { def: decors.alp_flowers, x: middle + side * 66, y: near - 52, cell: span }, { def: decors.alp_cairn, x: middle + side * 78, y: near - 30 },
        { def: decors.alp_rock_small, x: middle - side * 66, y: near - 14 }, ...this.postsAt(near - 8),
      );
    }
    const edge = this.screenY(0);
    if (edge < height + 90) {
      // Vu d'en haut, le bord cache sa propre paroi : l'herbe s'arrête net au-dessus du vide.
      if (edge < height) stage.carpet('ground', [{ x: 0, y: edge, width: Math.ceil(width) + 1, height: height - edge + 1 }]);
      stage.fill('#2b1c3c', { x: 0, y: edge - 1, width: width + 1, height: 1 });
      stage.fringe(edge + 3);
      props.push(...this.postsAt(edge + 12), { def: decors.pine, x: middle - 150, y: edge + 40 }, { def: decors.alp_rock_big, x: middle + 118, y: edge + 34 }, { def: decors.bush_rhodo, x: middle - 92, y: edge + 48 }, { def: decors.alp_flowers, x: middle + 74, y: edge + 56, cell: 2 }, { def: decors.pine, x: middle + 190, y: edge + 60 });
    }
    stage.dress(props);
  }

  private postsAt(y: number): Prop[] {
    const cell = this.setup.stage.isWinter ? 1 : 0;
    return [-1, 1].map((side) => ({ def: this.decors.bridge_posts, x: this.middle + side * (DECK + 6), y: y + 8, cell }));
  }

  private *seen(): Generator<Plank> {
    const { height } = this.setup.stage;
    for (let i = this.planks.length - 1; i >= 0; i--) {
      const plank = this.planks[i]!;
      const y = this.screenY(plank.d);
      if (y > -30 && y < height + 40) yield plank;
    }
  }

  private drawPlanks(): void {
    const { stage } = this.setup;
    for (const { d } of this.seen()) if (this.spanAt(d - PITCH * 2) !== null) for (const side of [-1, 1]) stage.item(this.decors.bridge_ropes, this.middle + this.swing(d) + side * 26, this.screenY(d) + 22 + side * this.tilt(d), { cell: 2 });
    for (const plank of this.seen()) {
      const { d, gap, isCracked, look } = plank;
      // Une planche fendue tremble avant de céder.
      const shake = isCracked && d < this.distance + SNAP + 60 ? Math.sin(this.time * 50 + d) * 1.2 : 0;
      const kind = gap === 0 ? look : isCracked ? CELL.cracked + (gap > 0 ? 1 : 0) : gap > 0 ? CELL.left : CELL.right;
      stage.item(this.decors.bridge_planks, this.middle + this.swing(d) + shake, this.screenY(d) + 14, { cell: kind * LEANS + this.tilt(d) + 3 });
    }
    for (const { d, side, isTaken } of this.berries) {
      const y = this.screenY(d);
      if (isTaken || y < -20 || y > stage.height + 20) continue;
      const x = this.middle + this.swing(d) + side * REACH * 0.7;
      stage.shadow(x, y, 6);
      stage.item(this.setup.content.items.foods[0], x, y + 1 - Math.abs(Math.sin(this.time * 4 + d)) * 3);
    }
  }

  /** Les mains courantes et leurs cordelettes, entre deux distances : d'abord ce qui est plus loin que lui, puis ce qui passe devant. */
  private drawRails(from: number, to: number): void {
    const { stage } = this.setup;
    const { bridge_ropes: rope } = this.decors;
    for (const { d } of this.seen()) {
      if (d <= from || d > to) continue;
      const y = this.screenY(d);
      const [x, tilt] = [this.middle + this.swing(d), this.tilt(d)];
      const hasCord = Math.round(d / PITCH - 0.5) % 2 === 0;
      for (const side of [-1, 1]) {
        const left = Math.round(x + side * (DECK + 4));
        const drop = Math.round(side * tilt * 1.8);
        if (hasCord) stage.item(rope, left, y + 6 + drop, { cell: 1 });
        stage.item(rope, left, y - RAIL + 7 + drop, { cell: 0 });
        // Des fanions pendent dehors, et claquent quand le vent se lève.
        const rank = Math.round(d / PITCH - 0.5);
        if (!hasCord && rank % 4 === 1) stage.item(this.decors.bridge_flags, left + side * 9, y + 9 + drop, { cell: ((rank >> 2) + (side > 0 ? 2 : 0)) % 4 + (Math.floor(this.time * 3 + rank) % 2) * 4 });
      }
    }
  }

  private drawFallen(): void {
    const { stage } = this.setup;
    for (const { x, y, side, age } of this.fallen) stage.item(this.decors.bridge_planks, x + side * age * 10, y + 14 + age * 22, { cell: (side > 0 ? CELL.right : CELL.left) * LEANS + 3 + (Math.floor(age * 12) % 3), scale: Math.max(0.12, 1 - age * 0.72), alpha: clamp((1.3 - age) * 2, 0, 1) });
  }

  /** La corde qui les relie : elle pend entre leurs deux dos. */
  private drawLeash(): void {
    if (this.endedAt !== null && this.isAcross) return;
    const { stage } = this.setup;
    const [from, to] = [this.placeOf(0), this.placeOf(this.tail)];
    const count = Math.ceil(this.tail / 2);
    for (let i = 0; i <= count; i++) {
      const share = i / count;
      const [x, y] = [Math.round(lerp(from.x, to.x, share) + Math.sin(share * Math.PI) * 4), Math.round(lerp(from.y - 9, to.y - 16, share) + Math.sin(share * Math.PI) * 5)];
      stage.fill('#6b3b2c', { x: x - 1, y: y - 1, width: 4, height: 4 });
      stage.fill(i % 3 === 0 ? '#d99a52' : '#ffe0a3', { x, y, width: 2, height: 2 });
    }
  }

  private drawWalker(player: Player, behind: number): void {
    const { stage } = this.setup;
    const { cling } = this;
    const isParty = this.endedAt !== null && this.isAcross;
    const isOnRope = this.spanAt(this.distance - behind) !== null;
    const p = cling ? clamp(cling.age / CLING_TIME, 0, 1) : 0;
    let { x, y } = this.placeOf(behind);
    let z = isOnRope ? Math.round(-Math.abs(this.lean) * 1.5) : 0;
    let angle = isOnRope ? this.lean * 0.36 : 0;
    if (cling?.side) {
      // Il pend à la corde, se balance, puis se hisse d'un bond.
      const out = p < 0.72 ? Math.min(1, p * 7) : 1 - (p - 0.72) / 0.28;
      const deck = this.middle + this.swing(this.distance - behind);
      x = isOnRope ? lerp(deck, deck + cling.side * (DECK + 2), out) : x;
      z = p < 0.72 ? -9 * out : Math.sin(((p - 0.72) / 0.28) * Math.PI) * 14;
      angle = p < 0.72 ? cling.side * 0.4 + Math.sin(cling.age * 17) * 0.22 : 0;
    } else if (cling) {
      // Seul celui qui est tombé a la patte dans le trou ; l'autre l'attend, puis ils sautent ensemble.
      const isStuck = cling.isSecond === behind > 0;
      z = p < 0.6 && !isStuck ? 0 : p < 0.6 ? -8 * Math.min(1, p * 9) : Math.sin(((p - 0.6) / 0.4) * Math.PI) * 18;
      angle = p < 0.6 && isStuck ? Math.sin(cling.age * 24) * 0.12 : 0;
      const ahead = p < 0.6 ? 0 : (p - 0.6) / 0.4;
      y -= (cling.to - cling.from) * ahead;
      x = lerp(x, this.middle + this.swing(cling.to - behind), ahead);
    }
    if (isParty) {
      const march = Math.min(1, (this.time - this.endedAt!) / 0.8);
      // Arrivés, ils se retrouvent côte à côte.
      y -= march * (6 + behind);
      if (this.setup.mate) x += (behind > 0 ? 1 : -1) * march * 18;
      z = march === 1 ? Math.abs(Math.sin(this.time * 7)) * 11 : 0;
    }
    const isWalking = !cling && this.endedAt === null && this.time > READY_TIME;
    if (z > -6) stage.shadow(x, y, 10);
    const clip = cling && !cling.side && p < 0.6 && z < 0 ? { x: x - 60, y: y - 90, width: 120, height: 91 } : undefined;
    stage.creature({ species: player.species, variant: player.record.variant, x, y, z, angle, state: isParty ? 'happy' : isWalking ? 'walk' : 'idle', facing: isParty ? FACING.down : FACING.up, time: this.time * (isWalking ? 1.25 : 1), ...(clip && { clip }) });
    if (this.safe > 0 && Math.sin(this.time * 26) > 0) this.effects.add({ color: '#fffdf5', x: x + randomBetween(-10, 10), y: y - randomBetween(4, 26), vx: 0, vy: 0, life: 0.16 });
  }

  /** Le vent : une flèche prévient, puis des traînées blanches et des feuilles filent d'un bord à l'autre. */
  private drawWind(): void {
    const { stage } = this.setup;
    const { gust } = this;
    if (!gust) return;
    const { width, height } = stage;
    if (gust.age < 0) {
      const x = this.middle - gust.way * Math.min(width / 2 - 26, 92);
      const y = this.foot - 40;
      const push = Math.sin(this.time * 14) * 4;
      for (const [color, grow] of [['#2b1c3c', 2], ['#eaf7ff', 0]] as const) for (let k = 0; k < 3; k++) for (let row = -9 - grow; row <= 9 + grow; row++) {
        const tip = 9 + grow - Math.abs(row);
        stage.fill(color, { x: Math.round(x + gust.way * (k * 12 + push + tip - 8)) - 2 - grow, y: y + row, width: 5 + grow * 2, height: 1 });
      }
      return;
    }
    const strong = Math.sin(clamp(gust.age / WIND_TIME, 0, 1) * Math.PI);
    for (let i = 0; i < 26; i++) {
      const run = (gust.age * (380 + (i * 53) % 220) + i * 137) % (width + 160);
      const x = gust.way > 0 ? run - 90 : width + 90 - run;
      const y = ((i * 71) % (height - 70)) + 56 + Math.sin(run / 34 + i) * 5;
      if (i % 4 === 0) stage.speck(pick(['#83c94e', '#f2c14e', '#a5d65f'])!, x, y, 3);
      else for (let k = 0; k < 4; k++) stage.fill(`rgb(255 255 255 / ${Math.round(strong * (34 + k * 20))}%)`, { x: Math.round(x + gust.way * k * 11), y: Math.round(y + Math.sin((run + k * 11) / 34 + i) * 2), width: 11, height: k > 1 ? 2 : 1 });
    }
    if (!this.tier.birds) return;
    // Autan passe avec la bourrasque : c'est peut-être lui qui l'a levée.
    const run = clamp(gust.age / WIND_TIME, 0, 1) * (width + 120);
    const x = gust.way > 0 ? run - 60 : width + 60 - run;
    if (this.bird) stage.creature({ species: this.bird, variant: false, x, y: this.foot - 34, z: 20 + Math.sin(this.time * 9) * 5, state: 'walk', facing: gust.way > 0 ? FACING.right : FACING.left, time: this.time * 2 });
  }
}
