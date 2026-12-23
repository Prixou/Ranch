import type { DecorRecord, Point } from '../../core/types';
import type { Game } from '../../game';
import type { ToolPreview } from '../../render/renderer';
import type { PointerPoint, Tool } from './tool';

/** Décorer : un clic pose l'objet choisi, un glisser déplace ce qui est déjà posé, « Ranger » le reprend. */
export class DecorTool implements Tool {
  private piece: DecorRecord | null = null;
  private isLifted = false;
  /** Écart entre le pied de l'objet et le point par lequel on le tient. */
  private grip: Point = { x: 0, y: 0 };

  constructor(private readonly game: Game) {}

  get isCarrying(): boolean {
    return this.isLifted;
  }

  grab({ world: at }: PointerPoint): boolean {
    this.piece = this.game.world.garden.ownAt(at)?.own ?? null;
    if (!this.piece) return false;
    this.grip = { x: this.piece.x - at.x, y: this.piece.y - at.y };
    return true;
  }

  move(_point: PointerPoint, hasMoved: boolean): void {
    if (!this.piece || this.isLifted || !hasMoved) return;
    this.isLifted = true;
    this.game.world.garden.lift(this.piece);
    this.game.world.playSound('pickup');
  }

  drop(point: PointerPoint): void {
    const { game, piece, isLifted } = this;
    const at = this.spot(point.world);
    this.piece = null;
    this.isLifted = false;
    if (!piece) return;
    if (!isLifted) {
      if (game.isTidying) game.storeDecor(piece);
      else game.placeDecor(point.world);
      return;
    }
    const def = game.world.decorDef(piece.item);
    const isFree = def !== undefined && game.world.garden.canPlace(def, at);
    // Pas de place ici : l'objet retourne d'où il vient.
    game.world.garden.putDown(isFree ? at : piece);
    game.world.playSound('drop');
  }

  cancel(): void {
    const { piece, isLifted } = this;
    this.piece = null;
    this.isLifted = false;
    if (piece && isLifted) this.game.world.garden.putDown(piece);
  }

  click({ world }: PointerPoint): void {
    this.use(world);
  }

  use(at: Point): void {
    if (!this.game.isTidying) this.game.placeDecor(at);
  }

  preview({ world: at }: PointerPoint): ToolPreview | null {
    const { game, piece, isLifted } = this;
    const { garden } = game.world;
    if (!isLifted && (game.isTidying || piece || garden.ownAt(at))) return null;
    const def = isLifted && piece ? game.world.decorDef(piece.item) : game.decoration;
    if (!def) return null;
    const ground = isLifted ? this.spot(at) : garden.align(def, at);
    return { image: game.sprites.item(def), item: def, ground, lift: isLifted ? 5 : 0, isBlocked: !garden.canPlace(def, ground) };
  }

  cursor(point: PointerPoint | null): string {
    if (this.isLifted) return 'grabbing';
    if (point && this.game.world.garden.ownAt(point.world)) return this.game.isTidying ? 'pointer' : 'grab';
    return this.game.isTidying ? 'default' : 'crosshair';
  }

  /** Emplacement visé par l'objet tenu. */
  private spot(at: Point): Point {
    const point = { x: at.x + this.grip.x, y: at.y + this.grip.y };
    const def = this.piece && this.game.world.decorDef(this.piece.item);
    return def ? this.game.world.garden.align(def, point) : point;
  }
}
