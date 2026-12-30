import { chance, clamp, lerp, pick, randomBetween } from '../../core/math';
import { plural } from '../../core/text';
import type { FoodDef } from '../../core/types';
import { BerryCatch, SPARKLES, WAVES, type Basket, type Fruit } from '../berries';
import { READY_TIME, tierOf, type MinigameSetup, type Player } from '../minigame';
import { FACING } from '../stage';
import { CONFETTI, drawVerdict, farewellOf, PARTY, rivalOf, verdict } from './duel';

/** Ce que change chaque palier : temps entre deux chutes et leur nombre, fruits par chute, part de pommes de pin, puis l'allure du champion, son temps de réflexion, la justesse de son pas, ce qu'il fait d'une pomme de pin, et ce qu'il pense d'une baie déjà à nous. */
const TIERS = [
  { pace: 0.95, beats: 8, across: 2, cones: 0.24, wind: 0, speed: 170, think: 0.34, sway: 13, wary: 0.5, cunning: 0 },
  { pace: 0.82, beats: 10, across: 2, cones: 0.32, wind: 0.6, speed: 235, think: 0.18, sway: 9, wary: 0.75, cunning: 0.12 },
  { pace: 0.74, beats: 11, across: 3, cones: 0.38, wind: 1, speed: 330, think: 0.1, sway: 4, wary: 0.92, cunning: 0.25 },
] as const;
/** Temps entre les fruits d'une même chute. */
const STAGGER = 0.04;
/** Son panier attrape sur cette demi-largeur : une baie, une pomme de pin. */
const REACH = 24;
const CONE_REACH = 14;
/** Il se tient juste derrière nous : chacun a son sillon ; et chacun porte son panier sur la tête, plus ou moins haut. */
const LANE = 36;
/** Deux paniers ne tiennent pas au même endroit : sous une même baie, il reste à côté de nous. */
const APART = 14;
const HEAD: readonly [number, number] = [17, 46];

/** Deux paniers sous le même arbre : une baie va au plus proche, et le plus chargé l'emporte. */
export class HarvestDuel extends BerryCatch {
  private readonly rival: Player;
  private readonly level: (typeof TIERS)[number];
  private readonly his: Basket & { count: number; pile: FoodDef[]; goal: number; thought: number; cheer: number; dazed: number } = { x: 0, bump: 0, tilt: 0, pile: [], count: 0, goal: 0, thought: 0, cheer: 0, dazed: 0 };
  /** Les pommes de pin qu'il a vues venir, ou pas. */
  private readonly seen = new WeakMap<Fruit, boolean>();
  private endedAt: number | null = null;
  private hasWon = false;

  constructor(setup: MinigameSetup) {
    super(setup);
    this.rival = rivalOf(setup);
    this.level = TIERS[tierOf(setup.difficulty)];
    this.basket = setup.stage.width / 2 - 52;
    this.his.x = setup.stage.width / 2 + 52;
  }

  override get hint(): string {
    if (this.endedAt !== null) return '';
    if (this.wave > WAVES) return 'Égalité ! Une dernière chute pour vous départager';
    return `Manche ${this.wave} sur ${WAVES}${this.wind === 0 ? '' : this.wind > 0 ? ' · le vent souffle vers la droite' : ' · le vent souffle vers la gauche'}`;
  }

  override get score(): string {
    return `Vous ${this.caught}\n${this.rival.species.name} ${this.his.count}`;
  }

  // ── Manches ────────────────────────────────────────────────────────────────

  /** Les fruits tombent par deux ou trois à la fois : personne ne peut tout prendre. */
  protected override ripen(): void {
    const { content, stage } = this.setup;
    const { beats, across, cones, wind, pace } = this.level;
    const spread = Math.min(stage.width / 2 - 24, 128);
    const isTie = this.wave > WAVES;
    this.wind = Math.sign(randomBetween(-1, 1)) * Math.min(wind * randomBetween(26, 44), (spread * 0.42) / this.fallTime(112));
    const drift = this.wind * this.fallTime(112);
    const taken: { x: number; y: number }[] = [];
    this.fruits = Array.from({ length: isTie ? 3 : beats + this.wave }, (_, beat) => {
      // Chaque fruit d'une chute a sa part de l'arbre, pour qu'on doive choisir.
      const slots = Array.from({ length: across }, (_, i) => i).sort(() => Math.random() - 0.5);
      const spared = Math.floor(Math.random() * across);
      return slots.map((slot, i): Fruit => {
        const berry = i !== spared && (isTie || chance(cones)) ? null : (pick(content.items.foods) ?? null);
        const landing = lerp(Math.max(-spread, drift - spread), Math.min(spread, drift + spread), (slot + randomBetween(0.2, 0.8)) / across);
        const x = landing - drift;
        const branch = [...Array(8)].map(() => randomBetween(56, 98)).reduce((best, y) => (roomAt(x, y, taken) > roomAt(x, best, taken) ? y : best));
        taken.push({ x, y: branch });
        return { berry, x, branch, y: this.foot - branch, vx: 0, vy: 0, angle: 0, spin: 0, delay: beat * pace + i * STAGGER + randomBetween(0, 0.08), state: 'hanging', age: 0, bounces: 0 };
      });
    }).flat();
  }

  protected override finish(): void {
    if (this.caught === this.his.count) {
      this.wave++;
      return;
    }
    this.hasWon = this.caught > this.his.count;
    this.endedAt = this.time;
    this.setup.play(this.hasWon ? 'evolve' : 'pet', 1, 0.6);
    for (const x of [-90, 0, 90]) this.burst(CONFETTI, x, this.foot - 30, this.hasWon ? 16 : 6);
  }

  // ── Le champion ────────────────────────────────────────────────────────────

  override update(dt: number): void {
    if (this.outcome) return;
    if (this.endedAt !== null) {
      this.time += dt;
      this.moveSpecks(dt);
      this.moveBasket(dt);
      const { hasWon, caught, his } = this;
      if (this.time - this.endedAt > PARTY) this.outcome = verdict(this.setup, hasWon, `${plural(caught, 'baie')} contre ${his.count}.`);
      return;
    }
    super.update(dt);
    if (this.endedAt === null) this.moveRival(dt);
  }

  private moveRival(dt: number): void {
    const { his, level } = this;
    his.bump = Math.max(0, his.bump - dt);
    his.cheer = Math.max(0, his.cheer - dt);
    his.dazed = Math.max(0, his.dazed - dt);
    his.thought -= dt;
    const width = this.setup.stage.width;
    if (this.charge > 0 || his.dazed > 0) his.goal = his.x;
    else if (!this.isRaining) his.goal = this.middle + 52;
    else if (his.thought <= 0) {
      his.thought = level.think;
      his.goal = this.middle + this.choose();
    }
    const step = clamp(this.beside(his.goal) - his.x, -level.speed * dt, level.speed * dt);
    his.x = clamp(his.x + step, 18, width - 18);
    his.tilt += (clamp(step / dt / 2600, -0.1, 0.1) - his.tilt) * (1 - Math.exp(-dt / 0.06));
  }

  /** Si nous y sommes déjà, il se range à côté : du côté où elle tombe, ou de l'autre s'il n'y a plus de place. */
  private beside(goal: number): number {
    const mine = this.basket ?? this.middle;
    if (Math.abs(goal - mine) >= APART || this.charge > 0) return goal;
    const side = Math.sign(goal - mine) || 1;
    const spot = mine + side * APART;
    return spot > 18 && spot < this.setup.stage.width - 18 ? spot : mine - side * APART;
  }

  /** Où aller : la baie la plus sûre, sans se mettre sous une pomme de pin s'il l'a vue. */
  private choose(): number {
    const { his, level } = this;
    const at = his.x - this.middle;
    const ours = (this.basket ?? this.middle) - this.middle;
    const threats: number[] = [];
    let best = { worth: 0, x: at };
    for (const fruit of this.fruits) {
      if (fruit.state !== 'falling' && !(fruit.state === 'hanging' && fruit.delay < 0.15)) continue;
      const time = this.timeLeft(fruit);
      const x = fruit.x + this.wind * (fruit.state === 'falling' ? time : this.fallTime(fruit.branch));
      if (!fruit.berry) {
        if (!this.seen.has(fruit)) this.seen.set(fruit, chance(level.wary));
        if (this.seen.get(fruit) && time < 0.8) threats.push(x);
        continue;
      }
      const slack = time - Math.max(0, Math.abs(x - at) - REACH * 0.8) / level.speed;
      if (slack < 0) continue;
      // Celle que nous tenons déjà, il nous la laisse, et vise l'autre.
      const isOurs = Math.abs(x - ours) < APART / 2;
      const worth = 2 - time * 0.8 - Math.abs(x - at) / 400 - (isOurs ? level.cunning : 0);
      if (worth > best.worth) best = { worth, x: x + randomBetween(-level.sway, level.sway) };
    }
    const threat = threats.find((x) => Math.abs(x - best.x) < CONE_REACH + 6);
    return threat === undefined ? best.x : threat + (best.x < threat ? -1 : 1) * (CONE_REACH + 9);
  }

  /** De combien un porteur soulève son panier. */
  private liftOf({ species, record }: Player): number {
    return clamp(this.setup.stage.sizeOf(species, record.variant).height - 1, ...HEAD);
  }

  protected override get rim(): number {
    return super.rim - this.liftOf(this.setup.wild);
  }

  /** Au-dessus des paniers, qui sont hauts ici. */
  protected override get signalY(): number {
    return this.foot - 4;
  }

  /** Hauteur du bord du sien. */
  private get hisRim(): number {
    return super.rim - LANE - this.liftOf(this.rival);
  }

  /** Secondes avant qu'un fruit n'arrive au bord des paniers. */
  private timeLeft({ state, delay, age, branch, y, vy }: Fruit): number {
    if (state === 'hanging') return Math.max(0, delay) + 0.55 - age + this.fallTime(branch);
    const down = Math.max(0, this.hisRim - y);
    return (Math.sqrt(vy * vy + 2 * this.pull * down) - vy) / this.pull;
  }

  protected override moveFruit(fruit: Fruit, dt: number): void {
    const before = fruit.y;
    super.moveFruit(fruit, dt);
    if (fruit.state !== 'falling') return;
    // Son panier est un peu plus haut : il l'attrape s'il est le plus proche.
    const rim = this.hisRim;
    if (before >= rim || fruit.y < rim) return;
    const x = this.middle + fruit.x;
    const far = Math.abs(x - this.his.x);
    if (this.charge > 0 || far > (fruit.berry ? REACH : CONE_REACH) || (this.isOver({ ...fruit, y: this.rim + 5 }, this.basket!) && Math.abs(x - this.basket!) <= far)) return;
    this.take(fruit);
  }

  private take(fruit: Fruit): void {
    const { his } = this;
    his.bump = 0.22;
    if (fruit.berry) {
      fruit.state = 'gone';
      his.count++;
      his.pile.push(fruit.berry);
      if (his.pile.length > 9) his.pile.shift();
      his.cheer = 0.5;
      this.burst(SPARKLES, his.x - this.middle, this.hisRim - 1, 5);
      this.setup.play('pickup', 0.8, 0.35);
      return;
    }
    this.bounce(fruit, his.x);
    his.count = Math.max(0, his.count - 1);
    his.pile.pop();
    his.dazed = 0.55;
    this.pop('Aïe !', '#ffd6c8', his.x);
    this.setup.play('drop', 0.6, 0.5);
  }

  /** Une pomme de pin fait perdre une baie, à l'un comme à l'autre. */
  protected override catch(fruit: Fruit): void {
    super.catch(fruit);
    if (fruit.berry) return;
    this.caught = Math.max(0, this.caught - 1);
    this.pile.pop();
  }

  // ── Dessin ─────────────────────────────────────────────────────────────────

  /** 1 quand il est contre l'arbre, 0 quand il tient son panier. */
  private get charge(): number {
    return this.isRaining ? clamp(1 - (this.signal - READY_TIME - 0.15) / 0.55, 0, 1) : this.endedAt === null ? clamp((this.signal - READY_TIME + 0.55) / 0.55, 0, 1) : 0;
  }

  /** Il va donner un grand coup dans l'arbre, puis revient à son panier. */
  protected override drawWild(): void {
    const { charge, his, middle, foot } = this;
    if (charge <= 0) return;
    const { stage } = this.setup;
    const { species, record } = this.rival;
    const [x, y] = [lerp(his.x, middle + 34, charge), lerp(this.groundY - LANE, foot + 8, charge)];
    stage.shadow(x, y, 15);
    stage.creature({ species, variant: record.variant, x, y, state: charge < 1 ? 'walk' : 'idle', facing: this.isRaining ? FACING.down : FACING.up, time: this.time * 1.6 });
  }

  protected override drawBasket(): void {
    const { stage, wild } = this.setup;
    const { his, time, hasWon, endedAt } = this;
    const basket = this.basket ?? this.middle;
    const [ended, mineWins] = [endedAt !== null, endedAt !== null && hasWon];
    const y = this.groundY;
    // Tant qu'il est contre l'arbre, son panier l'attend par terre.
    const isBack = this.charge <= 0;
    if (isBack) this.drawBearer(this.rival, his.x, y - LANE, his.goal - his.x, his.dazed > 0 ? Math.sin(time * 28) * 0.1 : 0);
    else stage.shadow(his.x, y - LANE - 1, 22);
    super.drawBasket([{ ...his, kind: 2 }], -LANE - (isBack ? this.liftOf(this.rival) + this.hopOf(ended ? !hasWon : his.cheer > 0) : 0.01));
    const isHappy = ended ? mineWins : this.cheer > 0.3;
    this.drawBearer(wild, basket, y, (this.aim ?? basket) - basket, 0, this.hopOf(isHappy));
    super.drawBasket([{ x: basket, bump: this.bump, tilt: this.tilt, pile: this.pile }], -this.liftOf(wild) - this.hopOf(isHappy));
    if (ended) drawVerdict(stage, farewellOf(this.setup, hasWon), hasWon, time - endedAt!, stage.height * 0.36);
  }

  /** Content, il sautille, et son panier avec lui. */
  private hopOf(isHappy: boolean): number {
    return isHappy ? Math.round(Math.abs(Math.sin(this.time * 9)) * 5) : 0;
  }

  /** Il porte son panier sur la tête, et regarde où il va. */
  private drawBearer({ species, record }: Player, x: number, y: number, heading: number, angle: number, z = 0): void {
    const { stage } = this.setup;
    const isWalking = Math.abs(heading) > 3;
    stage.shadow(x, y - 1, 15);
    stage.creature({ species, variant: record.variant, x, y, z, state: isWalking ? 'walk' : 'idle', facing: !isWalking ? FACING.down : heading > 0 ? FACING.right : FACING.left, time: this.time * (isWalking ? 1.7 : 1), angle });
  }
}

const roomAt = (x: number, y: number, taken: readonly { x: number; y: number }[]): number => Math.min(...taken.map((other) => Math.hypot(other.x - x, other.y - y)), 40);
