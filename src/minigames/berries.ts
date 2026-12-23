import { chance, clamp, pick, randomBetween } from '../core/math';
import type { FoodDef, Point } from '../core/types';
import { decorOf, type Minigame, type MinigameSetup, type Outcome } from './minigame';
import { FACING } from './stage';

const WAVES = 3;
const SHAKES = 6;
const TREE_SCALE = 2;
/** Demi-ouverture du panier. */
const CATCH_WIDTH = 19;
const BASKET_KEY_SPEED = 230;

interface Falling {
  /** Écart avec le tronc, en part de la demi-largeur du feuillage. */
  u: number;
  delay: number;
  y: number;
  speed: number;
  sway: number;
  /** `null` pour une pomme de pin. */
  berry: FoodDef | null;
  state: 'falling' | 'caught' | 'lost';
  age: number;
}

/** On secoue l'arbre, puis on promène le panier dessous. */
export class BerryCatch implements Minigame {
  outcome: Outcome | null = null;
  private time = 0;
  private wave = 1;
  private shakes = 0;
  private wobble = 0;
  private isRaining = false;
  private falling: Falling[] = [];
  private basket: number | null = null;
  private steering = 0;
  private berries = 0;
  private caught = 0;
  private cones = 0;
  private cheer = 0;

  constructor(private readonly setup: MinigameSetup) {}

  get hint(): string {
    if (this.isRaining) return 'Attrapez les baies !';
    return this.outcome ? '' : `Secouez l’arbre ! (${this.wave}/${WAVES})`;
  }

  get score(): string {
    return `${this.caught} baie${this.caught > 1 ? 's' : ''}`;
  }

  press({ x }: Point): void {
    this.basket = x;
    if (this.isRaining) return;
    this.shakes++;
    this.wobble = 0.35;
    this.setup.play('drop', 1.5 + this.shakes * 0.08, 0.6);
    if (this.shakes >= SHAKES) this.startRain();
  }

  move({ x }: Point): void {
    this.basket = x;
  }

  steer(direction: -1 | 0 | 1): void {
    this.steering = direction;
  }

  private startRain(): void {
    const { difficulty, content } = this.setup;
    this.isRaining = true;
    const count = 9 + this.wave + Math.min(difficulty, 5);
    const coneShare = 0.18 + Math.min(difficulty, 5) * 0.05;
    const length = 7.5 + this.wave * 0.5;
    let last = 0;
    this.falling = Array.from({ length: count }, (_, i) => {
      // Deux chutes de suite restent à portée l'une de l'autre : tout peut s'attraper.
      last = clamp(last + randomBetween(-0.75, 0.75), -1, 1);
      const berry = i > 0 && chance(coneShare) ? null : (pick(content.items.foods) ?? null);
      if (berry) this.berries++;
      return { u: last, delay: (i / count) * length + randomBetween(0, 0.25), y: 0, speed: randomBetween(62, 78) + difficulty * 9 + this.wave * 5, sway: randomBetween(0, 6), berry, state: 'falling' as const, age: 0 };
    });
  }

  update(dt: number): void {
    if (this.outcome) return;
    const { stage } = this.setup;
    this.time += dt;
    this.wobble = Math.max(0, this.wobble - dt);
    this.cheer = Math.max(0, this.cheer - dt);
    this.basket = clamp((this.basket ?? stage.width / 2) + this.steering * BASKET_KEY_SPEED * dt, 18, stage.width - 18);
    if (!this.isRaining) return;
    const drop = this.basketY - 14 - this.branchY;
    for (const fruit of this.falling) {
      if (fruit.delay > 0) {
        fruit.delay -= dt;
        continue;
      }
      if (fruit.state !== 'falling') {
        fruit.age += dt;
        continue;
      }
      fruit.y += fruit.speed * dt;
      if (fruit.y < drop) continue;
      if (Math.abs(this.fruitX(fruit) - this.basket) < CATCH_WIDTH && fruit.y < drop + 14) this.catch(fruit);
      else if (fruit.y > drop + 24) fruit.state = 'lost';
    }
    if (this.falling.every(({ state, age }) => state !== 'falling' && age > 0.6)) this.endWave();
  }

  private catch(fruit: Falling): void {
    fruit.state = 'caught';
    if (fruit.berry) {
      this.caught++;
      this.cheer = 0.6;
      this.setup.play('pickup', 1.2 + (this.caught % 6) * 0.08, 0.8);
    } else {
      this.cones++;
      this.setup.play('drop', 0.7);
    }
  }

  private endWave(): void {
    this.isRaining = false;
    this.falling = [];
    this.shakes = 0;
    if (this.wave < WAVES) {
      this.wave++;
      return;
    }
    const share = (this.caught - this.cones) / Math.max(1, this.berries);
    const medal = share >= 0.9 && this.cones === 0 ? 'gold' : share >= 0.75 ? 'silver' : share >= 0.55 ? 'bronze' : null;
    this.outcome = { medal, summary: `${this.caught} baies sur ${this.berries}${this.cones > 0 ? ` · ${this.cones} pomme${this.cones > 1 ? 's' : ''} de pin` : ''}` };
  }

  private get basketY(): number {
    return this.setup.stage.height - 18;
  }

  /** Hauteur d'où tombent les fruits, au bas du feuillage. */
  private get branchY(): number {
    return this.setup.stage.height * 0.62 - 78;
  }

  private fruitX({ u, sway, y }: Falling): number {
    const { stage } = this.setup;
    return stage.width / 2 + u * Math.min(stage.width / 2 - 24, 104) + Math.sin(y * 0.05 + sway) * 3;
  }

  draw(): void {
    const { stage, content, wild } = this.setup;
    const { record, species } = wild;
    const foot = stage.height * 0.62;
    stage.ground();
    const [tree, pine, bush] = ['berry_tree', 'pine', 'bush'].map((id) => decorOf(content, id));
    for (let i = 0; i * 44 < stage.width + 44; i++) stage.item(pine, i * 44 + ((i * 29) % 15), foot - 62 + ((i * 17) % 11));
    stage.item(bush, stage.width * 0.1, foot - 6);
    stage.item(bush, stage.width * 0.93, foot + 4);
    stage.shadow(stage.width / 2, foot, 42);
    stage.item(tree, stage.width / 2, foot, { scale: TREE_SCALE, angle: this.wobble > 0 ? Math.sin(this.time * 38) * 0.035 : 0 });

    const beside = Math.max(26, stage.width / 2 - 84);
    stage.shadow(beside, foot + 26, 13);
    stage.creature({ species, variant: record.variant, x: beside, y: foot + 26, z: this.cheer > 0 ? Math.abs(Math.sin(this.time * 11)) * 8 : 0, state: this.cheer > 0 ? 'happy' : 'idle', facing: FACING.right, time: this.time });
    if (this.cheer > 0) stage.emote('heart', beside, foot - 14);

    const x = this.basket ?? stage.width / 2;
    for (const fruit of this.falling) {
      if (fruit.delay > 0 || (fruit.state !== 'falling' && fruit.age > 0.5)) continue;
      const at = { x: this.fruitX(fruit), y: this.branchY + fruit.y };
      if (fruit.state === 'caught') {
        stage.text(fruit.berry ? '+1' : 'Aïe !', x, this.basketY - 34 - fruit.age * 30, { size: 14, color: fruit.berry ? '#ffe873' : '#ffb0a0', alpha: 1 - fruit.age * 2 });
        continue;
      }
      if (fruit.berry) stage.item(fruit.berry, at.x, at.y + 8);
      else stage.image(stage.sprites.icon('pinecone'), at.x, at.y + 9);
    }
    stage.shadow(x, this.basketY + 8, 18);
    stage.image(stage.sprites.icon('basket'), x, this.basketY + 10);
    if (!this.isRaining && !this.outcome) {
      const beat = 1 + Math.sin(this.time * 7) * 0.06;
      stage.text('Touchez !', stage.width / 2, foot - 108, { size: 20 * beat, color: '#ffe873' });
      for (let i = 0; i < SHAKES; i++) stage.fill(i < this.shakes ? '#ffe873' : 'rgb(59 39 66 / 65%)', { x: stage.width / 2 - SHAKES * 6 + i * 12 + 1, y: foot - 92, width: 9, height: 5 });
    }
  }
}
