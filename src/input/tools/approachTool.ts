import type { Game } from '../../game';
import type { PointerPoint, Tool } from './tool';

/** Tolérance autour d'un Pokémon sauvage, en pixels du monde : au doigt, viser une chenille est difficile. */
const REACH = 8;

/** Promenade dans un biome : un clic sur un Pokémon sauvage engage la rencontre. */
export class ApproachTool implements Tool {
  readonly isCarrying = false;

  constructor(private readonly game: Game) {}

  click({ world }: PointerPoint): void {
    const actor = this.game.scene.world.actorAt(world, REACH);
    if (actor) this.game.events.emit('wildApproached', { uid: actor.uid });
  }

  cursor(point: PointerPoint | null): string {
    return point && this.game.scene.world.actorAt(point.world, REACH) ? 'pointer' : 'grab';
  }
}
