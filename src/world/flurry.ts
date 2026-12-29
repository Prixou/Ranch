import { randomBetween, TAU } from '../core/math';
import type { ItemDef, Point } from '../core/types';

/** Un pétale ou une feuille en l'air : il descend en se balançant jusqu'à l'endroit où il se posera. */
export interface Flake extends Point {
  readonly item: ItemDef;
  z: number;
  readonly from: Point & { z: number };
  readonly to: Point;
  /** De 0, au départ, à 1, posé ; négatif : il attend son tour. */
  t: number;
  readonly seconds: number;
  readonly sway: number;
  readonly phase: number;
  /** Plus il est grand, plus il monte avant de retomber. */
  readonly lift: number;
  /** Sa sorte, de 0 à 1, et l'image d'où il part. */
  readonly kind: number;
  readonly turn: number;
  /** Pris dans un tourbillon : le chemin qu'il y suit, de 0 à 1. */
  readonly path?: (t: number) => Point & { z: number };
}

/** Ce qui marque le sol : quelque chose de tombé, ou le sillon d'une boule de neige de ce rayon. */
export type Mark = Point & ({ item: ItemDef; kind: number; turn: number } | { groove: number });

/** Au-delà, les nouveaux n'apparaissent plus : le jeu reste fluide. */
const MOST = 260;
/** Images par seconde quand il tourne sur lui-même. */
const TUMBLE = 5;

/** Ce qui vole dans une petite scène, et ce qui en reste par terre jusqu'à la fin. */
export class Flurry {
  flakes: Flake[] = [];
  /** Dans l'ordre où cela tombe ; une nouvelle liste : le sol est propre. */
  marks: Mark[] = [];
  /** De 1 à 0 quand le sol se nettoie. */
  opacity = 1;

  /** Il part d'ici et se posera là, dans `delay` secondes ; `sway` : l'ampleur de son balancement. */
  send(item: ItemDef, from: Point & { z: number }, to: Point, { seconds = 2, delay = 0, sway = 10, lift = 0 } = {}): Flake | undefined {
    if (this.flakes.length >= MOST) return undefined;
    const flake: Flake = { item, x: from.x, y: from.y, z: from.z, from, to, t: -delay / seconds, seconds, sway, lift, phase: Math.random() * TAU, kind: Math.random(), turn: Math.floor(randomBetween(0, 4)) };
    this.flakes.push(flake);
    return flake;
  }

  /** Tout ce qui jonche le sol s'envole d'un coup, et suit le chemin que lui donne `whirl`. */
  stir(whirl: (from: Point) => { to: Point; seconds: number; path: NonNullable<Flake['path']> }): void {
    const { marks } = this;
    this.marks = [];
    for (const mark of marks) if ('item' in mark) this.flakes.push({ ...mark, z: 0, from: { x: mark.x, y: mark.y, z: 0 }, t: 0, sway: 0, lift: 0, phase: 0, ...whirl(mark) });
  }

  groove(at: Point, radius: number): void {
    this.marks.push({ x: at.x, y: at.y, groove: radius });
  }

  update(dt: number): void {
    if (this.flakes.length === 0) return;
    for (const flake of this.flakes) {
      flake.t += dt / flake.seconds;
      const t = Math.min(1, Math.max(0, flake.t));
      if (flake.path) {
        Object.assign(flake, flake.path(t));
        continue;
      }
      const { from, to, sway, phase, lift } = flake;
      // Le vent l'emporte d'abord, puis il descend de plus en plus doucement.
      const far = 1 - (1 - t) ** 1.6;
      const swing = Math.sin(phase + t * flake.seconds * 3.1) * sway * Math.sin(Math.PI * Math.min(1, t * 1.15));
      flake.x = from.x + (to.x - from.x) * far + swing;
      flake.y = from.y + (to.y - from.y) * far;
      flake.z = from.z * (1 - t) ** 1.15 + lift * 4 * t * (1 - t);
    }
    const landed = this.flakes.filter(({ t }) => t >= 1);
    if (landed.length === 0) return;
    this.flakes = this.flakes.filter(({ t }) => t < 1);
    for (const flake of landed) this.marks.push({ x: flake.to.x, y: flake.to.y, item: flake.item, kind: flake.kind, turn: turnOf(flake) });
  }

  clear(): void {
    this.flakes = [];
    this.marks = [];
    this.opacity = 1;
  }
}

/** Où il en est de ses quatre images ; il ne tourne plus une fois posé. */
export const turnOf = ({ turn, t, seconds }: Flake): number => (turn + Math.floor(Math.min(1, Math.max(0, t)) * seconds * TUMBLE)) % 4;
