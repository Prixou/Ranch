import { randomBetween } from '../../core/math';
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
    const { toy: def, world } = this.game;
    if (!def) {
      this.game.toast('Aucun jouet dans items.json.', 'warning');
      return false;
    }
    // Reprendre une balle déjà au sol plutôt que d'en sortir une nouvelle.
    const existing = world.toyAt(point.world);
    if (existing) world.holdToy(existing);
    this.toy = existing ?? world.takeToy(def, point.world);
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
    this.game.world.flingToy(toy, hasMoved ? this.velocity.current : { x: randomBetween(-60, 60), y: randomBetween(-40, 20) });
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

  private follow({ world }: PointerPoint): void {
    if (this.toy) Object.assign(this.toy, { x: world.x, y: world.y + this.toy.z + this.toy.def.radius });
  }
}
