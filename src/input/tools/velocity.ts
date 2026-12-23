import type { Point } from '../../core/types';
import type { PointerPoint } from './tool';

/** Seuls les tout derniers instants comptent : on mesure l'élan au moment du lâcher. */
const WINDOW_MS = 90;

/** Mesure la vitesse du geste, en pixels du monde par seconde. */
export class VelocityTracker {
  private samples: PointerPoint[] = [];

  reset(point: PointerPoint): void {
    this.samples = [point];
  }

  track(point: PointerPoint): void {
    this.samples.push(point);
    const oldest = point.time - WINDOW_MS;
    while (this.samples.length > 2 && this.samples[1]!.time < oldest) this.samples.shift();
  }

  get current(): Point {
    const first = this.samples[0];
    const last = this.samples.at(-1);
    if (!first || !last) return { x: 0, y: 0 };
    const seconds = Math.max(0.016, (last.time - first.time) / 1000);
    return { x: (last.world.x - first.world.x) / seconds, y: (last.world.y - first.world.y) / seconds };
  }
}
