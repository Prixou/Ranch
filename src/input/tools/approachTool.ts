import type { Game } from '../../game';
import type { PointerPoint, Tool } from './tool';

/** Tolérance autour d'un Pokémon sauvage, en pixels du monde : au doigt, viser une chenille est difficile. */
const REACH = 8;

/** Promenade dans un biome : un clic sur un Pokémon sauvage engage la rencontre ; pendant un cache-cache, il fouille une cachette. */
export class ApproachTool implements Tool {
  readonly isCarrying = false;

  constructor(private readonly game: Game) {}

  /** En fuite, il s'attrape dès que le doigt se pose : attendre le relâcher le laisserait filer. */
  grab({ world }: PointerPoint): boolean {
    return this.game.outing?.search?.snatch(world) ?? false;
  }

  click({ world }: PointerPoint): void {
    const search = this.game.outing?.search;
    if (search) {
      search.tap(world);
      return;
    }
    const actor = this.game.scene.world.actorAt(world, REACH);
    if (actor) this.game.events.emit('wildApproached', { uid: actor.uid });
  }

  cursor(point: PointerPoint | null): string {
    const search = this.game.outing?.search;
    if (search) return point && search.canCheck(point.world) ? 'pointer' : 'grab';
    return point && this.game.scene.world.actorAt(point.world, REACH) ? 'pointer' : 'grab';
  }
}
