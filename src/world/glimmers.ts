import { damp, TAU } from '../core/math';
import type { Point } from '../core/types';

/** Une petite lumière qui vole : le point du sol, ou de l'eau, juste au-dessous d'elle, et sa hauteur. */
export interface Glimmer extends Point {
  z: number;
  /** De 0, éteinte, à 1. */
  glow: number;
  /** Rayon de sa lueur, en pixels ; 0 : rien qu'une étincelle. */
  reach: number;
  readonly phase: number;
  /** Une étincelle de feu d'artifice, de cette couleur ; sinon, une luciole. */
  tone?: Tone;
}

/** Une couleur de feu : sa lueur du cœur au bord, puis ses pixels, du plus vif au plus sombre. */
export interface Tone {
  halo: readonly [string, string, string];
  spark: readonly [string, string, string];
}

/** Celles qui restent au-dessus de la mare : leur nombre, et l'étendue de leur ronde. */
const SWARM = { count: 13, x: 104, y: 62, low: 12, high: 46, reach: 13 } as const;

/** Les lucioles qui ont un rôle, dans une scène ou tout l'été au-dessus de la mare ; celles du ciel d'été ne font que passer. */
export class Glimmers {
  /** Celles d'une scène : son scénario les déplace. */
  scene: Glimmer[] = [];
  /** Tout s'assombrit derrière elles, de 0 à 1, le temps d'un feu d'artifice. */
  hush = 0;
  /** Le milieu de la mare où elles sont restées ; `null` : elles ne sont pas là. */
  home: Point | null = null;
  private level = 0;
  /** Les deux se voient ensemble : celles de la scène ont rejoint la ronde. */
  private isShared = false;
  private time = 0;
  /** Les mêmes, l'une après l'autre dans leur ronde : une scène qui s'achève y ramène les siennes. */
  readonly swarm: readonly Glimmer[] = Array.from({ length: SWARM.count }, (_, i) => ({ x: 0, y: 0, z: 0, glow: 0, reach: SWARM.reach, phase: (i / SWARM.count) * TAU }));

  get all(): readonly Glimmer[] {
    return this.level > 0.01 ? [...this.scene, ...this.swarm] : this.scene;
  }

  update(dt: number, time: number, isNight: boolean): void {
    const { home } = this;
    this.time = time;
    // Pendant une scène, elles laissent la place.
    this.level = home ? damp(this.level, isNight && (this.isShared || this.scene.length === 0) ? 1 : 0, 0.7, dt) : 0;
    if (home) this.fly(home);
  }

  private fly(home: Point): void {
    const { time } = this;
    for (const [i, light] of this.swarm.entries()) {
      const pace = 0.1 + (i % 5) * 0.022;
      const [a, b] = [time * pace + light.phase, time * pace * 1.7 + light.phase * 2.3];
      light.x = home.x + Math.sin(a) * SWARM.x * (0.45 + 0.55 * Math.sin(light.phase * 1.9) ** 2) + Math.sin(b * 2.1) * 9;
      light.y = home.y + Math.cos(b) * SWARM.y * (0.4 + 0.6 * Math.cos(light.phase * 1.3) ** 2);
      light.z = SWARM.low + (SWARM.high - SWARM.low) * (0.5 + 0.5 * Math.sin(time * 0.5 + light.phase * 3.1));
      light.glow = this.level * twinkle(time, light.phase);
    }
  }

  /** Celles de la scène sont arrivées dans la ronde, qui continue sans elles ; `rest` : ce qui brille encore à part. */
  handOver(rest: Glimmer[]): void {
    this.scene = rest;
    this.isShared = true;
    this.level = 1;
    if (this.home) this.fly(this.home);
  }

  clear(): void {
    this.scene = [];
    this.hush = 0;
    this.isShared = false;
  }
}

/** Elle s'allume et s'éteint doucement, chacune à son rythme. */
export const twinkle = (time: number, phase: number): number => 0.55 + 0.45 * Math.sin(time * 2.1 + phase * 5) * Math.cos(time * 0.7 + phase);
