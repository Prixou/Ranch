import { randomBetween } from '../../core/math';
import type { Point } from '../../core/types';
import type { Game } from '../../game';
import type { ToolPreview } from '../../render/renderer';
import type { Toy } from '../../world/things';
import type { PointerPoint, Tool } from './tool';
import { VelocityTracker } from './velocity';

/** Balle : apparaît dans la main dès l'appui, puis part selon l'élan du geste. */
export class ToyTool implements Tool {
  private toy: Toy | null = null;
  private readonly velocity = new VelocityTracker();

  constructor(private readonly game: Game) {}

  get isCarrying(): boolean {
    return this.toy !== null;
  }

  grab(point: PointerPoint): boolean {
    this.toy = this.take(point.world);
    if (!this.toy) return false;
    this.velocity.reset(point);
    this.follow(point);
    return true;
  }

  move(point: PointerPoint): void {
    this.velocity.track(point);
    this.follow(point);
  }

  drop(point: PointerPoint, hasMoved: boolean): void {
    const { toy } = this;
    if (!toy) return;
    this.velocity.track(point);
    this.follow(point);
    this.toy = null;
    this.game.world.flingToy(toy, hasMoved ? this.velocity.current : gentleToss());
  }

  use(at: Point): void {
    const toy = this.take(at);
    if (toy) this.game.world.flingToy(toy, gentleToss());
  }

  cancel(): void {
    if (this.toy) this.game.world.flingToy(this.toy, { x: 0, y: 0 });
    this.toy = null;
  }

  preview(point: PointerPoint): ToolPreview | null {
    const { toy, sprites, world } = this.game;
    return toy && !this.toy && !world.toyAt(point.world) ? { image: sprites.item(toy), item: toy, ground: point.world } : null;
  }

  cursor(point: PointerPoint | null): string {
    if (this.toy) return 'grabbing';
    return point && this.game.world.toyAt(point.world) ? 'grab' : 'crosshair';
  }

  /** Reprend une balle déjà posée là plutôt que d'en sortir une nouvelle. */
  private take(at: Point): Toy | null {
    const { toy, world } = this.game;
    if (!toy) {
      this.game.toast('Aucun jouet dans items.json.', 'warning');
      return null;
    }
    const existing = world.toyAt(at);
    if (existing) world.holdToy(existing);
    return existing ?? world.takeToy(toy, at);
  }

  private follow({ world }: PointerPoint): void {
    if (this.toy) Object.assign(this.toy, { x: world.x, y: world.y + this.toy.z + this.toy.def.radius });
  }
}

/** Élan d'une balle simplement lâchée. */
const gentleToss = (): Point => ({ x: randomBetween(-60, 60), y: randomBetween(-40, 20) });
