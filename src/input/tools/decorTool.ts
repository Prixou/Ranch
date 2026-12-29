import type { DecorRecord, Point } from '../../core/types';
import type { Game } from '../../game';
import type { ToolPreview } from '../../render/renderer';
import { cellsUnder } from '../../world/cells';
import { BRUSH, GRASS } from '../../world/garden';
import type { DecorInstance } from '../../world/things';
import type { PointerPoint, Tool } from './tool';

/** Un geste rapide coupe l'herbe tout du long : un coup tous les tant de pixels. */
const STROKE_STEP = 8;
/** Pause entre deux poignées de graines quand la main ne bouge plus, en millisecondes. */
const SOW_PAUSE = 90;

/** Décorer : un clic pose l'objet choisi ou tourne celui qui est là, un glisser déplace ce qui est déjà posé, « Ranger » le reprend. L'herbe se coupe et se sème en glissant. */
export class DecorTool implements Tool {
  private piece: DecorRecord | null = null;
  /** Décor d'origine visé : il ne devient celui du joueur que s'il le déplace. */
  private natural: DecorInstance | null = null;
  /** Dernier point fauché ou semé du geste en cours. */
  private stroke: { at: Point; time: number; count: number } | null = null;
  private isLifted = false;
  /** Ce que vise le pointeur. */
  private hover: Point | null = null;
  /** Côté qu'il montrait avant d'être soulevé. */
  private turnBefore: number | undefined;
  /** Écart entre le pied de l'objet et le point par lequel on le tient. */
  private grip: Point = { x: 0, y: 0 };

  constructor(private readonly game: Game) {}

  get isCarrying(): boolean {
    return this.isLifted;
  }

  get isPainting(): boolean {
    return this.stroke !== null;
  }

  grab({ world: at }: PointerPoint): boolean {
    if (this.brush) {
      this.stroke = { at, time: 0, count: 0 };
      return true;
    }
    const target = this.game.land.garden.pieceAt(at);
    this.piece = target?.own ?? null;
    // Les arbres et les fleurs sont partout : glisser dessus déplace la vue, seul un appui les vise.
    this.natural = target && !target.own && !target.isWild ? target : null;
    if (!this.piece && !this.natural) return false;
    this.grip = { x: target!.x - at.x, y: target!.y - at.y };
    return true;
  }

  move(point: PointerPoint, hasMoved: boolean): void {
    if (this.stroke) {
      if (hasMoved) this.sweep(point);
      return;
    }
    if (this.isLifted || !hasMoved) return;
    if (this.natural) this.piece = this.game.land.garden.adopt(this.natural);
    this.natural = null;
    if (!this.piece) return;
    this.isLifted = true;
    this.turnBefore = this.piece.turn;
    this.game.land.garden.lift(this.piece);
    this.game.land.playSound('pickup');
  }

  drop(point: PointerPoint): void {
    if (this.stroke) {
      this.sweep(point);
      this.endStroke();
      return;
    }
    const { game, piece, isLifted } = this;
    const at = this.spot(point.world);
    this.piece = this.natural = null;
    this.isLifted = false;
    if (!isLifted || !piece) {
      this.use(point.world);
      return;
    }
    const def = game.land.defOf(piece);
    const isFree = def !== undefined && game.land.garden.canPlace(def, at, game.settings.placement);
    // Pas de place ici : l'objet retourne d'où il vient, comme il était.
    if (!isFree) piece.turn = this.turnBefore;
    game.land.garden.putDown(isFree ? at : piece);
    game.land.playSound('drop');
    game.save();
  }

  /** Un quart de tour à ce que l'on déplace, à ce que l'on survole, ou à l'objet prêt à être posé. */
  turn(): void {
    const { game, piece, isLifted } = this;
    const { garden } = game.land;
    if (isLifted && piece) piece.turn = ((piece.turn ?? 0) + 1) % ((game.land.decorDef(piece.item)?.turns.length ?? 0) + 1);
    else if (game.decorMode === 'place') {
      const under = this.hover && garden.pieceAt(this.hover);
      if (under && isTurnable(game, under)) game.turnDecor(garden.adopt(under));
      else game.turnHeld();
    }
  }

  cancel(): void {
    this.endStroke();
    const { piece, isLifted } = this;
    this.piece = this.natural = null;
    this.isLifted = false;
    if (!piece || !isLifted) return;
    piece.turn = this.turnBefore;
    this.game.land.garden.putDown(piece);
  }

  click({ world }: PointerPoint): void {
    this.use(world);
  }

  use(at: Point): void {
    const { game } = this;
    const { garden } = game.land;
    if (game.decorMode === 'place') {
      const target = garden.pieceAt(at);
      if (target && isTurnable(game, target) && !this.isFree(at)) game.turnDecor(garden.adopt(target));
      else game.placeDecor(at);
    } else if (this.brush) {
      this.stroke = { at, time: 0, count: 0 };
      this.dab(at);
      this.endStroke();
    } else {
      const target = garden.pieceAt(at);
      if (target) game.storeDecor(garden.adopt(target));
    }
  }

  preview({ world: at }: PointerPoint): ToolPreview | null {
    this.hover = at;
    const { game, piece, isLifted } = this;
    const { garden } = game.land;
    const { brush } = this;
    const grass = brush && game.land.decorDef(GRASS);
    if (brush) return grass ? { image: game.sprites.item(grass), item: grass, ground: at, ring: BRUSH[brush] } : null;
    if (!isLifted && (game.decorMode === 'tidy' || piece || (this.isMovable(at) && !this.isFree(at)))) return null;
    const def = isLifted && piece ? game.land.defOf(piece) : game.heldDecor;
    if (!def) return null;
    const { placement } = game.settings;
    const ground = isLifted ? this.spot(at) : garden.aim(def, at, placement);
    return { image: game.sprites.item(def), item: def, ground, cells: placement === 'cells' ? cellsUnder(game.land, def, ground) : undefined, lift: isLifted ? 5 : 0, isBlocked: !garden.canPlace(def, ground, placement) };
  }

  cursor(point: PointerPoint | null): string {
    if (this.isLifted) return 'grabbing';
    if (this.brush) return 'crosshair';
    const isTidying = this.game.decorMode === 'tidy';
    if (point && (isTidying ? this.game.land.garden.pieceAt(point.world) : this.isMovable(point.world) && !this.isFree(point.world))) return isTidying ? 'pointer' : 'grab';
    return isTidying ? 'default' : 'crosshair';
  }

  private get brush(): 'mow' | 'sow' | null {
    const { decorMode: mode, house } = this.game;
    return !house && (mode === 'mow' || mode === 'sow') ? mode : null;
  }

  /** Une clôture se pose au ras d'une autre, et une case libre peut se cacher derrière un grand objet : tant qu'il y a la place, on pose. */
  private isFree(at: Point): boolean {
    const { heldDecor: held, land, settings, decorMode } = this.game;
    const { placement } = settings;
    if (decorMode !== 'place' || !held || (held.grid === 0 && placement === 'free')) return false;
    return land.garden.canPlace(held, land.garden.aim(held, at, placement), placement);
  }

  private isMovable(at: Point): boolean {
    const target = this.game.land.garden.pieceAt(at);
    return target !== null && (target.own !== undefined || !target.isWild);
  }

  /** Passe la faux, ou les graines, du dernier point jusqu'à celui-ci. */
  private sweep({ world: to, time }: PointerPoint): void {
    const { stroke } = this;
    if (!stroke) return;
    const gap = Math.hypot(to.x - stroke.at.x, to.y - stroke.at.y);
    if (gap < 3 && time - stroke.time < SOW_PAUSE) return;
    const steps = Math.max(1, Math.ceil(gap / STROKE_STEP));
    const from = stroke.at;
    for (let i = 1; i <= steps; i++) this.dab({ x: from.x + ((to.x - from.x) * i) / steps, y: from.y + ((to.y - from.y) * i) / steps });
    stroke.at = to;
    stroke.time = time;
  }

  private dab(at: Point): void {
    const { land } = this.game;
    const { brush, stroke } = this;
    if (!brush || !stroke) return;
    const count = land.garden[brush](at);
    if (count === 0) return;
    if (stroke.count % 3 === 0) land.playSound(brush === 'mow' ? 'pickup' : 'drop', brush === 'mow' ? 1.5 + Math.random() * 0.3 : 1.4, 0.5);
    stroke.count++;
  }

  private endStroke(): void {
    if (this.stroke && this.stroke.count > 0) {
      this.game.events.emit('berriesChanged', undefined);
      this.game.save();
    }
    this.stroke = null;
  }

  /** Emplacement visé par l'objet tenu. */
  private spot(at: Point): Point {
    const point = { x: at.x + this.grip.x, y: at.y + this.grip.y };
    const def = this.piece && this.game.land.defOf(this.piece);
    return def ? this.game.land.garden.align(def, point, this.game.settings.placement) : point;
  }
}

const isTurnable = (game: Game, { def }: DecorInstance): boolean => (game.land.decorDef(def.id)?.turns.length ?? 0) > 0;
