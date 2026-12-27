import { chance, clamp, lerp, pick, randomBetween } from '../core/math';
import type { FoodDef, ItemDef, Point } from '../core/types';
import { plural } from '../core/text';
import { decorOf, drawSignal, READY_TIME, tierOf, type Minigame, type MinigameSetup, type Outcome } from './minigame';
import { FACING, type Placement, type Prop } from './stage';

const WAVES = 3;
/** Le verger, du fond vers l'avant : combien d'arbres par rangée, et de combien elle recule. Serrés ainsi, tout fruit pend devant du feuillage. */
const ROWS = [{ count: 4, back: 15 }, { count: 5, back: 0 }];
const TREE_GAP = 74;
/** Demi-largeur de feuillage d'où tombent les fruits. */
const SPREAD = 104;
/** Demi-ouverture du panier, large pour une baie, étroite pour une pomme de pin : le doute profite au joueur. */
const CATCH_WIDTH = 22;
const CONE_WIDTH = 15;
const BASKET_KEY_SPEED = 230;
/** Temps que met le panier à rejoindre le doigt ou la souris, en secondes. */
const BASKET_TIME = 0.035;
/** Lignes de l'image du panier au-dessus de son bord avant : ce qui y tombe passe derrière l'osier. */
const BASKET_RIM = 10;
const PILE_SIZE = 9;
const GOLDEN = 3;
/** Baies de l'averse qui ferme la dernière manche. */
const SHOWER = 7;
/** Un fruit tremble un instant avant de se décrocher : c'est ce qui permet d'anticiper. */
const LOOSEN_TIME = 0.55;
const RIPEN_TIME = 0.35;
const GRAVITY = 200;
const BOUNCE_GRAVITY = 420;
/** Force du vent, en pixels par seconde. */
const WIND = [26, 44] as const;
/** Écart maximal qu'il donne à un fruit, en part de la largeur du verger : sur un petit écran, il souffle moins fort. */
const MAX_DRIFT = 0.42;
/** Temps qu'un fruit manqué reste au sol avant de disparaître. */
const REST_TIME = 1;
const LEAVES = ['#2f7d68', '#4a9f72', '#7cc484', '#b9e59f'];
const SPARKLES = ['#ffe873', '#fffdf5', '#ffba52'];

interface Fruit {
  /** `null` pour une pomme de pin, ou ce qui en tient lieu ici. */
  berry: FoodDef | null;
  /** Dorée, elle compte pour trois. */
  isGolden: boolean;
  /** Écart avec le tronc du milieu. */
  x: number;
  /** Hauteur de la branche, comptée depuis le pied de l'arbre. */
  branch: number;
  y: number;
  vx: number;
  vy: number;
  angle: number;
  spin: number;
  /** Secondes avant qu'il ne se mette à trembler. */
  delay: number;
  state: 'hanging' | 'falling' | 'bouncing' | 'gone';
  /** Temps passé dans cet état. */
  age: number;
  bounces: number;
}

interface Speck {
  color: string;
  x: number;
  y: number;
  vx: number;
  vy: number;
  /** Une feuille plane en se balançant ; un éclat retombe. */
  isLeaf: boolean;
  size: number;
  age: number;
  life: number;
}

/** Hauteur de branche la plus dégagée parmi quelques-unes, pour que les fruits ne se cachent pas entre eux. */
function freeBranch(x: number, taken: readonly Point[]): number {
  const room = (y: number): number => Math.min(...taken.map((other) => Math.hypot(other.x - x, other.y - y)), 40);
  return Array.from({ length: 10 }, () => randomBetween(62, 112)).reduce((best, y) => (room(y) > room(best) ? y : best));
}

/** L'arbre s'ébroue, les fruits tremblent puis se décrochent, et l'on promène le panier dessous. */
export class BerryCatch implements Minigame {
  outcome: Outcome | null = null;
  private time = 0;
  private wave = 1;
  private wind = 0;
  /** Temps écoulé depuis le « Prêt ? » de la manche. */
  private signal = 0;
  private wobble = 0;
  private isRaining = false;
  private fruits: Fruit[] = [];
  private specks: Speck[] = [];
  private pops: { text: string; color: string; x: number; age: number }[] = [];
  private basket: number | null = null;
  private aim: number | null = null;
  private tilt = 0;
  private bump = 0;
  /** Les dernières baies ramassées dépassent du panier. */
  private readonly pile: FoodDef[] = [];
  private steering = 0;
  private berries = 0;
  private caught = 0;
  private cones = 0;
  private cheer = 0;

  /** Ce qu'il ne faut pas attraper : une pomme de pin, une noix de coco. */
  private readonly cone: ItemDef | undefined;

  constructor(private readonly setup: MinigameSetup) {
    this.cone = decorOf(setup.content, 'pinecone');
  }

  get hint(): string {
    return this.outcome ? '' : this.isRaining && this.wave === WAVES && this.fruits.slice(-SHOWER).some(({ delay, state }) => delay <= 0 && state !== 'gone') ? 'L’averse ! Attrapez tout !' : `Manche ${this.wave} sur ${WAVES}${this.wind === 0 ? '' : this.wind > 0 ? ' · le vent souffle vers la droite' : ' · le vent souffle vers la gauche'}`;
  }

  get score(): string {
    return plural(this.caught, 'baie');
  }

  press({ x }: Point): void {
    this.aim = x;
  }

  move({ x }: Point): void {
    this.aim = x;
  }

  steer(direction: -1 | 0 | 1): void {
    this.steering = direction;
    if (direction !== 0) this.aim = null;
  }

  // ── Manches ────────────────────────────────────────────────────────────────

  /** Les fruits de la manche mûrissent pendant le « Prêt ? » : on voit d'avance ce qui va tomber. */
  private ripen(): void {
    const { difficulty, content, stage } = this.setup;
    const tier = tierOf(difficulty);
    const isLast = this.wave === WAVES;
    const plain = [10, 13, 16][tier]! + this.wave;
    const count = plain + (isLast ? SHOWER : 0);
    const golden = Math.floor(randomBetween(plain * 0.3, plain * 0.9));
    const coneShare = [0.2, 0.32, 0.42][tier]!;
    const length = 7.5 + this.wave * 0.5;
    const spread = Math.min(stage.width / 2 - 24, SPREAD);
    // Difficile : un vent, différent à chaque manche, dévie tout ce qui tombe.
    // En difficile, le vent souffle toujours ; sinon, la deuxième manche apporte une brise.
    this.wind = tier === 2 || this.wave === 2 ? (tier === 2 ? 1 : 0.6) * randomBetween(WIND[0], WIND[1]) * (chance(0.5) ? 1 : -1) : 0;
    this.wind = Math.sign(this.wind) * Math.min(Math.abs(this.wind), (spread * MAX_DRIFT) / this.fallTime(112));
    let last = 0;
    const taken: Point[] = [];
    this.fruits = Array.from({ length: count }, (_, i) => {
      // Deux chutes de suite restent à portée l'une de l'autre : tout peut s'attraper.
      last = clamp(last + randomBetween(-0.75, 0.75), -1, 1);
      const isShower = i >= plain;
      const isGolden = i === golden;
      const berry = i > 0 && !isShower && !isGolden && chance(coneShare) ? null : (pick(content.items.foods) ?? null);
      if (berry) this.berries += isGolden ? GOLDEN : 1;
      // C'est l'endroit où il tombe qui compte : la branche est choisie en amont du vent, sans sortir de l'écran elle non plus.
      const drift = this.wind * this.fallTime(112);
      const landing = lerp(Math.max(-spread, drift - spread), Math.min(spread, drift + spread), (last + 1) / 2);
      const x = landing - drift;
      const branch = freeBranch(x, taken);
      taken.push({ x, y: branch });
      return { berry, isGolden, x, branch, y: this.foot - branch, vx: 0, vy: 0, angle: 0, spin: 0, delay: isShower ? length + 0.5 + (i - plain) * 0.27 : (i / plain) * length + randomBetween(0, 0.25), state: 'hanging' as const, age: 0, bounces: 0 };
    });
  }

  /** Accélération d'un fruit qui tombe : plus forte à chaque manche. */
  private get pull(): number {
    return GRAVITY * ([0.95, 1.25, 1.55][tierOf(this.setup.difficulty)]! + this.wave * 0.07);
  }

  /** Secondes que met un fruit à toucher le sol, depuis une branche de cette hauteur. */
  private fallTime(branch: number): number {
    return Math.sqrt((2 * (this.groundY - this.foot + branch)) / this.pull);
  }

  private startRain(): void {
    this.isRaining = true;
    this.wobble = 0.7;
    this.setup.play('drop', 1.5, 0.7);
    for (let i = 0; i < 16; i++) this.shed(randomBetween(-SPREAD, SPREAD), this.foot - randomBetween(60, 110));
  }

  private describeCones(): string {
    const name = (this.cone?.name ?? 'pomme de pin').toLocaleLowerCase('fr');
    // « pommes de pin », mais « noix de coco »
    return plural(this.cones, name, name.replace(/^\S*[^\sxsz](?=\s|$)/, '$&s'));
  }

  private endWave(): void {
    this.isRaining = false;
    this.fruits = [];
    this.signal = 0;
    if (this.wave < WAVES) {
      this.wave++;
      return;
    }
    const share = (this.caught - this.cones) / Math.max(1, this.berries);
    const medal = share >= 0.82 ? 'gold' : share >= 0.62 ? 'silver' : share >= 0.48 ? 'bronze' : null;
    this.outcome = { medal, berries: this.caught, summary: `${this.caught} baies sur ${this.berries}${this.cones > 0 ? ` · ${this.describeCones()}` : ''}` };
  }

  // ── Mouvement ──────────────────────────────────────────────────────────────

  update(dt: number): void {
    if (this.outcome) return;
    this.time += dt;
    this.wobble = Math.max(0, this.wobble - dt);
    this.cheer = Math.max(0, this.cheer - dt);
    this.bump = Math.max(0, this.bump - dt);
    this.moveBasket(dt);
    this.moveSpecks(dt);
    this.signal += dt;
    if (!this.isRaining) {
      if (this.fruits.length === 0) this.ripen();
      if (this.signal >= READY_TIME) this.startRain();
      return;
    }
    for (const fruit of this.fruits) this.moveFruit(fruit, dt);
    if (this.fruits.every(({ state }) => state === 'gone') && this.pops.length === 0) this.endWave();
  }

  private moveBasket(dt: number): void {
    const { stage } = this.setup;
    const from = this.basket ?? stage.width / 2;
    const target = this.aim ?? from + this.steering * BASKET_KEY_SPEED * dt;
    const ease = this.aim === null ? 1 : 1 - Math.exp(-dt / BASKET_TIME);
    this.basket = clamp(from + (target - from) * ease, 18, stage.width - 18);
    const lean = clamp((this.basket - from) / dt / 2600, -0.2, 0.2);
    this.tilt += (lean - this.tilt) * (1 - Math.exp(-dt / 0.06));
  }

  private moveFruit(fruit: Fruit, dt: number): void {
    if (fruit.state === 'gone') return;
    if (fruit.delay > 0) {
      fruit.delay -= dt;
      return;
    }
    fruit.age += dt;
    if (fruit.state === 'hanging') {
      fruit.y = this.foot - fruit.branch;
      fruit.angle = Math.sin(fruit.age * 34) * 0.32 * Math.min(1, fruit.age / 0.2);
      if (fruit.age > LOOSEN_TIME) this.drop(fruit);
      return;
    }
    fruit.vy += (fruit.state === 'falling' ? this.pull : BOUNCE_GRAVITY) * dt;
    fruit.x += fruit.vx * dt;
    fruit.y += fruit.vy * dt;
    fruit.angle += fruit.spin * dt;
    const rim = this.groundY - 15;
    if (fruit.state === 'falling' && fruit.y > rim && fruit.y < rim + 12 && Math.abs(this.middle + fruit.x - this.basket!) < (fruit.berry ? CATCH_WIDTH : CONE_WIDTH)) {
      this.catch(fruit);
      return;
    }
    if (fruit.y >= this.groundY && fruit.vy > 0) this.land(fruit);
    if (fruit.bounces > 0 && fruit.age > REST_TIME) fruit.state = 'gone';
  }

  private drop(fruit: Fruit): void {
    Object.assign(fruit, { state: 'falling', age: 0, vx: this.wind, spin: randomBetween(1.5, 3.5) * (chance(0.5) ? 1 : -1) });
    this.setup.play('drop', 1.8, 0.25);
    for (let i = 0; i < 3; i++) this.shed(fruit.x + randomBetween(-6, 6), fruit.y - 14);
  }

  private catch(fruit: Fruit): void {
    this.bump = 0.22;
    if (fruit.berry) {
      fruit.state = 'gone';
      const worth = fruit.isGolden ? GOLDEN : 1;
      this.caught += worth;
      this.pile.push(fruit.berry);
      if (this.pile.length > PILE_SIZE) this.pile.shift();
      this.cheer = 0.6;
      this.pop(fruit.isGolden ? 'Dorée ! +3' : '+1', '#ffe873');
      this.burst(SPARKLES, this.basket! - this.middle, this.groundY - 16, fruit.isGolden ? 22 : 7);
      this.setup.play('pickup', 1.2 + (this.caught % 6) * 0.08, 0.8);
      return;
    }
    // La pomme de pin rebondit sur l'osier et repart au loin.
    const side = this.middle + fruit.x < this.basket! ? -1 : 1;
    Object.assign(fruit, { state: 'bouncing', age: 0, vx: side * randomBetween(55, 80), vy: -130, spin: side * 9 });
    this.cones++;
    this.pop('Aïe !', '#ffb0a0');
    this.setup.play('drop', 0.7);
  }

  private land(fruit: Fruit): void {
    if (fruit.bounces === 0) {
      fruit.state = 'bouncing';
      fruit.age = 0;
      if (fruit.vx === 0) fruit.vx = Math.sign(fruit.spin) * 16;
      this.burst(this.setup.scenery.dust, fruit.x, this.groundY, 5);
      this.setup.play('drop', 1.1, 0.3);
    }
    fruit.bounces++;
    fruit.y = this.groundY;
    fruit.vy *= -0.36;
    fruit.vx *= 0.7;
    fruit.spin *= 0.6;
    if (Math.abs(fruit.vy) < 24) Object.assign(fruit, { vx: 0, vy: 0, spin: 0 });
  }

  // ── Feuilles et éclats ─────────────────────────────────────────────────────

  private shed(x: number, y: number): void {
    this.specks.push({ color: pick(LEAVES)!, x, y, vx: randomBetween(-10, 10) + this.wind * 1.6, vy: randomBetween(16, 34), isLeaf: true, size: chance(0.5) ? 3 : 2, age: randomBetween(0, 0.3), life: randomBetween(1.4, 2.4) });
  }

  private burst(colors: readonly string[], x: number, y: number, count: number): void {
    for (let i = 0; i < count; i++) this.specks.push({ color: pick(colors)!, x: x + randomBetween(-8, 8), y, vx: randomBetween(-48, 48), vy: randomBetween(-85, -35), isLeaf: false, size: chance(0.4) ? 3 : 2, age: 0, life: randomBetween(0.3, 0.5) });
  }

  private pop(text: string, color: string): void {
    this.pops.push({ text, color, x: this.basket!, age: 0 });
  }

  private moveSpecks(dt: number): void {
    for (const speck of this.specks) {
      speck.age += dt;
      if (!speck.isLeaf) speck.vy += 230 * dt;
      speck.x += (speck.vx + (speck.isLeaf ? Math.sin(speck.age * 5 + speck.life * 9) * 22 : 0)) * dt;
      speck.y += speck.vy * dt;
    }
    this.specks = this.specks.filter(({ age, life }) => age < life);
    for (const pop of this.pops) pop.age += dt;
    this.pops = this.pops.filter(({ age }) => age < 0.55);
  }

  // ── Dessin ─────────────────────────────────────────────────────────────────

  private get middle(): number {
    return this.setup.stage.width / 2;
  }

  /** Pied des arbres. */
  private get foot(): number {
    return this.setup.stage.height * 0.62;
  }

  /** Là où se pose le panier, et où tombe ce qu'on manque. */
  private get groundY(): number {
    return this.setup.stage.height - 9;
  }

  draw(): void {
    const { stage } = this.setup;
    const { middle, foot } = this;
    this.drawOrchard();
    this.drawWild();
    for (const fruit of this.fruits) if (fruit.state === 'falling' || (fruit.state === 'hanging' && fruit.delay <= 0)) {
      // L'ombre grandit là où il va tomber.
      const share = fruit.state === 'hanging' ? 0 : clamp((fruit.y - foot + fruit.branch) / (this.groundY - foot + fruit.branch), 0, 1);
      stage.shadow(middle + fruit.x, this.groundY, 3 + share * 5);
    }
    for (const fruit of this.fruits) if (fruit.state === 'hanging' || fruit.state === 'bouncing') this.drawFruit(fruit);
    this.drawBasket();
    for (const { color, x, y, size } of this.specks) stage.speck(color, middle + x, y, size);
    for (const { text, color, x, age } of this.pops) stage.text(text, x, this.groundY - 42 - age * 34, { size: 18 + Math.max(0, 0.12 - age) * 60, color, alpha: 1 - (age / 0.55) ** 3 });
    if (!this.outcome) drawSignal(stage, this.signal, foot + 38);
  }

  private drawOrchard(): void {
    const { stage, content } = this.setup;
    const { middle, foot } = this;
    stage.ground();
    const [tree, pine, bush] = ['berry_tree', 'pine', 'bush'].map((id) => decorOf(content, id));
    const props: Prop[] = [];
    // Le bois, derrière, monte jusqu'en haut de l'écran.
    const woods = Math.ceil((foot - 62) / 30);
    for (let row = woods; row >= 0; row--) for (let i = 0; i * 44 < stage.width + 66; i++) props.push({ def: pine, x: i * 44 - (row % 2) * 22 + ((i * 29 + row * 7) % 15), y: foot - 62 - row * 30 + ((i * 17 + row * 5) % 11) });
    // Un ébrouement qui s'amortit, chaque arbre à son rythme.
    const sway = (phase: number): number => Math.sin(this.time * 26 + phase) * 0.028 * (this.wobble / 0.7) ** 2;
    for (const { count, back } of ROWS) for (let i = 0; i < count; i++) props.push({ def: tree, x: middle + (i - (count - 1) / 2) * TREE_GAP, y: foot - back, angle: sway(i * 2 + back) });
    for (const [x, y] of [[0.06, 10], [0.95, 16]] as const) props.push({ def: bush, x: stage.width * x, y: foot + y });
    stage.dress(props);
  }

  /** Il court secouer l'arbre au signal, puis revient regarder la récolte. */
  private drawWild(): void {
    const { stage, wild } = this.setup;
    const { record, species } = wild;
    const { middle, foot } = this;
    const home = Math.max(26, middle - 84);
    const charge = this.isRaining ? clamp(1 - (this.signal - READY_TIME - 0.15) / 0.5, 0, 1) : clamp((this.signal - READY_TIME + 0.4) / 0.4, 0, 1);
    const x = lerp(home, middle - 32, charge);
    const y = lerp(foot + 26, foot + 8, charge);
    const isRunning = charge > 0 && charge < 1;
    const isCheering = this.cheer > 0 && charge === 0;
    stage.shadow(x, y, 13);
    stage.creature({ species, variant: record.variant, x, y, z: isCheering ? Math.abs(Math.sin(this.time * 11)) * 8 : 0, state: isCheering ? 'happy' : isRunning ? 'walk' : 'idle', facing: this.isRaining && isRunning ? FACING.left : FACING.right, time: this.time * (isRunning ? 2 : 1) });
    if (isCheering) stage.emote('heart', x, y - 40);
  }

  private drawFruit(fruit: Fruit): void {
    const { x, state, angle, age, delay, spin } = fruit;
    const y = state === 'hanging' ? this.foot - fruit.branch : fruit.y;
    if (fruit.isGolden && state !== 'bouncing' && (this.isRaining || this.signal > RIPEN_TIME)) for (let i = 0; i < 6; i++) this.setup.stage.speck(i % 2 ? '#fffdf5' : '#ffd84d', this.middle + x + Math.cos(this.time * 4 + i * 1.05) * 12, y - (state === 'hanging' ? -7 : 0) + Math.sin(this.time * 4 + i * 1.05) * 12, i % 2 ? 3 : 4);
    if (state === 'hanging') {
      // Il pousse d'un coup, un peu trop gros, puis reprend sa taille.
      const growth = clamp((this.isRaining ? 9 : this.signal - delay * 0.05) / RIPEN_TIME, 0, 1);
      if (growth > 0) this.paint(fruit, y, { angle, pivot: 1, scale: growth + Math.sin(growth * Math.PI) * 0.25 });
      return;
    }
    // Au repos, il clignote avant de disparaître.
    if (state === 'bouncing' && age > REST_TIME - 0.35 && Math.floor(age * 16) % 2 === 0) return;
    if (state === 'bouncing') this.setup.stage.shadow(this.middle + x, this.groundY, 7);
    const isLanding = state === 'bouncing' && spin !== 0 && age < 0.07;
    this.paint(fruit, y, { angle, pivot: 0.5, squash: isLanding ? 0.25 : state === 'falling' ? -Math.min(0.12, fruit.vy / 2200) : 0 });
  }

  private paint({ berry, x }: Fruit, y: number, placement: Placement): void {
    const { stage } = this.setup;
    if (berry) stage.item(berry, this.middle + x, y, placement);
    else stage.item(this.cone, this.middle + x, y, placement);
  }

  /** Fond du panier, baies ramassées, fruits qui tombent, puis l'osier de devant : tout entre dedans. */
  private drawBasket(): void {
    const { stage } = this.setup;
    const image = stage.sprites.icon('basket');
    const x = this.basket ?? this.middle;
    const y = this.groundY + 1;
    const squash = Math.sin((this.bump / 0.22) * Math.PI) * 0.16;
    const angle = this.tilt;
    stage.shadow(x, y - 2, 18);
    stage.image(image, x, y, { angle, squash });
    this.pile.forEach((berry, i) => {
      const [column, row] = i < 5 ? [i - 2, 0] : [i - 6.5, 1];
      const [dx, dy] = [column * 5.5, -(12 + row * 5) * (1 - squash)];
      stage.item(berry, x + dx - dy * angle, y + dy + dx * angle, { angle: angle + ((i * 37) % 7) * 0.12 - 0.36, pivot: 0.5, scale: 0.8 });
    });
    for (const fruit of this.fruits) if (fruit.state === 'falling') this.drawFruit(fruit);
    stage.image(image, x, y, { angle, squash, crop: BASKET_RIM });
  }
}
