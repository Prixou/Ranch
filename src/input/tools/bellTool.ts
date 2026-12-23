import type { Point } from '../../core/types';
import type { Game } from '../../game';
import type { PointerPoint, Tool } from './tool';

/** Cloche : chaque clic appelle tout le monde à l'endroit visé, en ronde ou en file. */
export class BellTool implements Tool {
  readonly isCarrying = false;

  constructor(private readonly game: Game) {}

  click(point: PointerPoint): void {
    this.use(point.world);
  }

  use(at: Point): void {
    this.game.ringBell(at);
  }

  cursor(): string {
    return 'crosshair';
  }
}
