import { lerp } from '../core/math';
import type { Point } from '../core/types';

/** Un point dans l'air : celui du sol juste au-dessous, et sa hauteur. */
export type Spot = Point & { z: number };

/** Longueur d'un pas de la courbe, en pixels. */
const STEP = 3;

export const gapOf = (a: Spot, b: Spot): number => Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z);

/** Un vol tout en courbes, qui passe par ces points. */
export class Course {
  private readonly spots: Spot[] = [];
  private readonly lengths: number[] = [0];

  constructor(points: readonly Spot[]) {
    for (let i = 0; i < points.length - 1; i++) {
      const [a, b, c, d] = [points[Math.max(0, i - 1)]!, points[i]!, points[i + 1]!, points[Math.min(points.length - 1, i + 2)]!];
      const steps = Math.max(2, Math.ceil(gapOf(b, c) / STEP));
      for (let step = i === 0 ? 0 : 1; step <= steps; step++) {
        const t = step / steps;
        const bend = (p: number, q: number, r: number, s: number): number => 0.5 * (2 * q + (r - p) * t + (2 * p - 5 * q + 4 * r - s) * t * t + (3 * q - p - 3 * r + s) * t ** 3);
        this.spots.push({ x: bend(a.x, b.x, c.x, d.x), y: bend(a.y, b.y, c.y, d.y), z: bend(a.z, b.z, c.z, d.z) });
      }
    }
    for (let i = 1; i < this.spots.length; i++) this.lengths.push(this.lengths[i - 1]! + gapOf(this.spots[i - 1]!, this.spots[i]!));
  }

  get length(): number {
    return this.lengths.at(-1)!;
  }

  /** Le point à cette distance du départ ; avant le départ, tout droit en arrière. */
  at(length: number): Spot {
    const { spots, lengths } = this;
    const next = lengths.findIndex((one) => one > length);
    if (next < 0) return spots.at(-1)!;
    const i = Math.max(1, next);
    const [from, to] = [spots[i - 1]!, spots[i]!];
    const t = (length - lengths[i - 1]!) / (lengths[i]! - lengths[i - 1]! || 1);
    return { x: lerp(from.x, to.x, t), y: lerp(from.y, to.y, t), z: lerp(from.z, to.z, t) };
  }

  /** Entre ces deux distances du départ, celle où l'on passe au plus près de là, tel qu'on le voit à l'écran. */
  nearest({ x, y, z }: Spot, from: number, to: number): number {
    let [best, least] = [from, Infinity];
    for (const [i, spot] of this.spots.entries()) {
      const length = this.lengths[i]!;
      const gap = Math.hypot(spot.x - x, spot.y - spot.z - (y - z));
      if (length >= from && length <= to && gap < least) [best, least] = [length, gap];
    }
    return best;
  }
}
