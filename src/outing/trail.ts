import { distance, lerp } from '../core/math';
import type { Point } from '../core/types';
import type { Terrain } from '../world/terrain';

/** Une empreinte laissée au sol ; `opacity` descend jusqu'à 0 quand elle s'efface. */
export interface Print extends Point {
  /** Sens de la marche, en radians. */
  angle: number;
  opacity: number;
}

/** Écart entre deux empreintes, et de part et d'autre du chemin, en pixels. */
export const STRIDE = 11;
const SPREAD = 3.5;
/** Secondes que met une empreinte à disparaître. */
const FADE = 1.8;

/** Une empreinte, à gauche puis à droite du chemin. */
export function printAt({ x, y }: Point, angle: number, index: number): Print {
  const side = index % 2 === 0 ? SPREAD : -SPREAD;
  return { x: x - Math.sin(angle) * side, y: y + Math.cos(angle) * side, angle, opacity: 1 };
}

/** Une piste : ses empreintes, et l'instant où chacune commence à s'effacer. */
export class Trail {
  readonly prints: Print[] = [];
  private readonly fadesAt: number[] = [];
  private age = 0;

  /** Laisse une empreinte qui tiendra `life` secondes. */
  add(print: Print, life: number): void {
    this.prints.push(print);
    this.fadesAt.push(this.age + life);
  }

  update(dt: number): void {
    this.age += dt;
    this.prints.forEach((print, i) => (print.opacity = Math.min(1, Math.max(0, 1 - (this.age - this.fadesAt[i]!) / FADE))));
  }

  get isGone(): boolean {
    return this.prints.every(({ opacity }) => opacity === 0);
  }
}

/** Chemin praticable d'un point à l'autre, départ compris, en passant par `via` ; `null` s'il n'y en a pas. */
export function walk(terrain: Terrain, stops: readonly Point[]): Point[] | null {
  const path = [stops[0]!];
  for (let i = 1; i < stops.length; i++) {
    const leg = terrain.findPath(stops[i - 1]!, stops[i]!);
    if (!leg) return null;
    path.push(...leg);
  }
  return path;
}

export const lengthOf = (path: readonly Point[]): number => path.slice(1).reduce((sum, point, i) => sum + distance(path[i]!, point), 0);

/** Point du chemin à cette distance du départ, et sens de la marche. */
export function along(path: readonly Point[], reach: number): Point & { angle: number } {
  let [left, last] = [reach, 0];
  for (let i = 1; i < path.length; i++) {
    const [from, to] = [path[i - 1]!, path[i]!];
    const step = distance(from, to);
    if (step === 0) continue;
    last = Math.atan2(to.y - from.y, to.x - from.x);
    if (left <= step) return { x: lerp(from.x, to.x, left / step), y: lerp(from.y, to.y, left / step), angle: last };
    left -= step;
  }
  return { ...path.at(-1)!, angle: last };
}

/** Coupe les angles, pour une piste qui serpente. */
export function smooth(path: readonly Point[]): Point[] {
  let points = [...path];
  for (let pass = 0; pass < 2; pass++) {
    points = points.flatMap((point, i) => {
      const next = points[i + 1];
      if (!next) return [point];
      const at = (ratio: number): Point => ({ x: lerp(point.x, next.x, ratio), y: lerp(point.y, next.y, ratio) });
      return i === 0 ? [point, at(0.75)] : [at(0.25), at(0.75)];
    });
  }
  return points;
}
