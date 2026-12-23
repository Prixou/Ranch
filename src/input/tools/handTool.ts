import { LIFT_HEIGHT } from '../../ai/behaviours/held';
import type { Point } from '../../core/types';
import type { Game } from '../../game';
import type { Actor } from '../../world/actor';
import type { Toy } from '../../world/things';
import type { PointerPoint, Tool } from './tool';
import { VelocityTracker } from './velocity';

/** Appui prolongé sans bouger : on soulève aussi la créature. */
const LONG_PRESS_MS = 260;
/** Où le curseur tient la créature, en part de sa hauteur. */
const GRIP = 0.75;

/** Main : caresser d'un clic, soulever et déposer d'un glisser, renvoyer la balle. */
export class HandTool implements Tool {
  private target: Actor | null = null;
  private toy: Toy | null = null;
  private pressedAt = 0;
  private isLifted = false;
  private readonly velocity = new VelocityTracker();

  constructor(private readonly game: Game) {}

  get isCarrying(): boolean {
    return this.isLifted;
  }

  grab(point: PointerPoint): boolean {
    const { world } = this.game;
    this.pressedAt = point.time;
    this.isLifted = false;
    this.target = world.actorAt(point.world, 3);
    this.toy = this.target ? null : world.toyAt(point.world);
    this.velocity.reset(point);
    return this.target !== null || this.toy !== null;
  }

  move(point: PointerPoint, hasMoved: boolean): void {
    const { world } = this.game;
    this.velocity.track(point);
    if (this.target) {
      if (!this.isLifted && (hasMoved || point.time - this.pressedAt > LONG_PRESS_MS)) {
        this.isLifted = true;
        world.lift(this.target);
        document.body.dataset.carrying = 'true';
      }
      if (this.isLifted) world.carry(this.target, this.groundUnder(this.target, point.world));
    } else if (this.toy) {
      if (!this.isLifted && hasMoved) {
        this.isLifted = true;
        world.holdToy(this.toy);
      }
      if (this.isLifted) Object.assign(this.toy, { x: point.world.x, y: point.world.y + this.toy.z + this.toy.def.radius });
    }
  }

  drop(point: PointerPoint): void {
    const { game, target, toy, isLifted } = this;
    this.forget();
    if (target && isLifted) {
      // Lâchée sur le panneau des créatures : direction la réserve.
      const over = document.elementFromPoint(point.client.x, point.client.y);
      if (over?.closest('[data-accepts="creature"]') && game.transfer(target.uid, 'reserve')) return;
      game.world.release(target);
    } else if (target) {
      game.world.pet(target);
      game.select(target.uid);
    } else if (toy) {
      // Un simple clic sur la balle la fait sautiller sur place.
      game.world.flingToy(toy, isLifted ? this.velocity.current : { x: 0, y: 0 });
    }
  }

  /** Clic dans le vide : on referme la fiche de la créature sélectionnée. */
  click(): void {
    this.game.select(null);
  }

  cancel(): void {
    const { target, toy, isLifted } = this;
    this.forget();
    if (!isLifted) return;
    if (target) this.game.world.release(target);
    if (toy) this.game.world.flingToy(toy, { x: 0, y: 0 });
  }

  cursor(point: PointerPoint | null): string {
    if (this.isLifted) return 'grabbing';
    const { world } = this.game;
    return point && (world.actorAt(point.world, 3) || world.toyAt(point.world)) ? 'grab' : 'default';
  }

  /** Point du sol à la verticale de la créature suspendue sous le curseur. */
  private groundUnder(actor: Actor, cursor: Point): Point {
    return { x: cursor.x, y: cursor.y + this.game.world.headHeight(actor) * GRIP + LIFT_HEIGHT };
  }

  private forget(): void {
    this.target = null;
    this.toy = null;
    this.isLifted = false;
    delete document.body.dataset.carrying;
  }
}
