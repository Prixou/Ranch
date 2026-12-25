import { clamp, pick, randomBetween } from '../core/math';
import type { Point } from '../core/types';
import type { Stage } from './stage';

interface Speck extends Point {
  color: string;
  vx: number;
  vy: number;
  age: number;
  life: number;
}

interface Shout extends Point {
  text: string;
  color: string;
  size: number;
  age: number;
}

/** Ce qui change d'un jeu à l'autre. */
interface Manner {
  /** Ce que pèse un éclat, l'élan qui le soulève, et la hauteur d'une gerbe pour sa largeur. */
  gravity: number;
  lift: number;
  tall?: number;
  life: readonly [number, number];
  /** Durée d'un mot, en secondes ; hauteur d'où il part, puis ce qu'il gagne par seconde. */
  last: number;
  above: number;
  rise: number;
  /** Il ne part jamais de plus haut, pour rester sous les scores. */
  ceiling?: number;
}

/** Éclats et mots qui s'envolent pendant une partie. */
export class Effects {
  private specks: Speck[] = [];
  private shouts: Shout[] = [];

  constructor(
    private readonly stage: Stage,
    private readonly manner: Manner,
  ) {}

  update(dt: number): void {
    for (const speck of this.specks) {
      speck.age += dt;
      // Sans élan, il reste où il est : une traînée.
      if (speck.vy !== 0) speck.vy += this.manner.gravity * dt;
      speck.x += speck.vx * dt;
      speck.y += speck.vy * dt;
    }
    this.specks = this.specks.filter(({ age, life }) => age < life);
    for (const shout of this.shouts) shout.age += dt;
    this.shouts = this.shouts.filter(({ age }) => age < this.manner.last);
  }

  add(speck: Omit<Speck, 'age'>): void {
    this.specks.push({ ...speck, age: 0 });
  }

  /** Gerbe d'éclats dans toutes les directions. */
  burst(colors: readonly string[], { x, y }: Point, count: number, force: number): void {
    const { lift, tall = 1, life } = this.manner;
    for (let i = 0; i < count; i++) {
      const angle = randomBetween(0, Math.PI * 2);
      const speed = randomBetween(0.4, 1) * force;
      this.add({ color: pick(colors)!, x, y, vx: Math.cos(angle) * speed, vy: Math.sin(angle) * speed * tall - lift, life: randomBetween(...life) });
    }
  }

  say(text: string, color: string, size: number, { x, y }: Point): void {
    const { above, ceiling = -Infinity } = this.manner;
    // Jamais coupé par le bord : la police fait environ 0,4 fois sa taille en largeur.
    const half = (text.length * size * 0.42) / 2 + 6;
    this.shouts.push({ text, color, size, x: clamp(x, half, this.stage.width - half), y: Math.max(ceiling, y - above), age: 0 });
  }

  /** Les mots se taisent, pour laisser la place à d'autres. */
  hush(): void {
    this.shouts = [];
  }

  drawSpecks(): void {
    for (const { color, x, y, age, life } of this.specks) this.stage.speck(color, x, y, age > life * 0.6 ? 2 : 3);
  }

  drawShouts(): void {
    const { last, rise } = this.manner;
    for (const { text, color, size, x, y, age } of this.shouts) this.stage.text(text, x, y - age * rise, { size: size + Math.max(0, 0.12 - age) * 60, color, alpha: 1 - (age / last) ** 3 });
  }
}
