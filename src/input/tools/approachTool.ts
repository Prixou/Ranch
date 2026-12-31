import type { Game } from '../../game';
import type { Grip } from '../../world/grip';
import type { PointerPoint, Tool } from './tool';

/** Tolérance autour d'un Pokémon sauvage, en pixels du monde : au doigt, viser une chenille est difficile. */
const REACH = 8;

/** Promenade dans un biome : un clic sur un Pokémon sauvage engage la rencontre ; pendant un cache-cache, il fouille une cachette. */
export class ApproachTool implements Tool {
  /** Ce que l'on tient d'une petite scène, le temps du geste. */
  private held: Grip | null = null;

  constructor(private readonly game: Game) {}

  get isCarrying(): boolean {
    return this.held?.isCarrying ?? false;
  }

  /** En fuite, il s'attrape dès que le doigt se pose : attendre le relâcher le laisserait filer. */
  grab({ world }: PointerPoint): boolean {
    const { outing } = this.game;
    if (outing?.search) return outing.search.snatch(world);
    const grip = outing?.reunion?.grip;
    this.held = grip?.press(world) ? grip : null;
    return this.held !== null;
  }

  move({ world }: PointerPoint): void {
    this.held?.drag?.(world);
  }

  drop({ world }: PointerPoint): void {
    this.held?.release?.(world);
    this.held = null;
  }

  cancel(): void {
    this.held?.release?.(null);
    this.held = null;
  }

  click({ world }: PointerPoint): void {
    const { outing, events } = this.game;
    if (!outing) return;
    if (outing.search) {
      outing.search.tap(world);
      return;
    }
    // Un Pokémon juste sous le doigt passe devant ; à côté, c'est aux gens et à ce qui se cache. Le champion, lui, attend : ce qu'il porte d'abord.
    const under = outing.world.actorAt(world);
    if ((!under || under === outing.champion) && this.game.backstage?.touch(world)) return;
    const actor = outing.actorAt(world, REACH);
    if (actor) events.emit('wildApproached', { uid: actor.uid });
    else outing.reunion?.greet(world);
  }

  cursor(point: PointerPoint | null): string {
    const { outing } = this.game;
    if (this.held) return 'grabbing';
    if (!point || !outing) return 'grab';
    if (outing.search) return outing.search.canCheck(point.world) ? 'pointer' : 'grab';
    const isGrip = outing.reunion?.grip?.isAt(point.world) ?? false;
    return isGrip || outing.actorAt(point.world, REACH) || outing.reunion?.isAround(point.world) || this.game.backstage?.isPlainAt(point.world) ? 'pointer' : 'grab';
  }
}
