import { LIFT_HEIGHT } from '../../ai/behaviours/held';
import type { Point } from '../../core/types';
import type { Game } from '../../game';
import type { Actor } from '../../world/actor';
import type { Egg, Parcel, Toy } from '../../world/things';
import { isOverReserve } from '../dropZone';
import type { PointerPoint, Tool } from './tool';
import { VelocityTracker } from './velocity';

/** Où le curseur tient la créature, en part de sa hauteur. */
const GRIP = 0.75;

/** Main : caresser d'un clic, soulever et déposer d'un glisser, renvoyer la balle, réchauffer un œuf, ouvrir un cadeau, cueillir des baies. */
export class HandTool implements Tool {
  private target: Actor | null = null;
  private toy: Toy | null = null;
  private egg: Egg | null = null;
  private parcel: Parcel | null = null;
  private isLifted = false;
  private readonly velocity = new VelocityTracker();

  constructor(private readonly game: Game) {}

  get isCarrying(): boolean {
    return this.isLifted;
  }

  grab(point: PointerPoint): boolean {
    const { world } = this.game;
    this.isLifted = false;
    // Un paquet passe avant tout : son porteur se tient souvent juste derrière.
    this.parcel = world.gifts.at(point.world);
    this.target = this.parcel ? null : world.actorAt(point.world, 3);
    this.toy = this.parcel || this.target ? null : world.toyAt(point.world);
    this.egg = this.parcel || this.target || this.toy ? null : world.nursery.at(point.world);
    this.velocity.reset(point);
    return this.target !== null || this.toy !== null || this.egg !== null || this.parcel !== null;
  }

  move(point: PointerPoint, hasMoved: boolean): void {
    const { world } = this.game;
    this.velocity.track(point);
    if (this.target) {
      // Un visiteur sauvage ne se laisse pas soulever.
      if (!this.isLifted && hasMoved && !this.target.visit) {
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
    const { game, target, toy, egg, parcel, isLifted } = this;
    this.forget();
    if (target && isLifted) {
      if (isOverReserve(point.client) && game.transfer(target.uid, 'reserve')) return;
      game.world.release(target);
    } else if (target) {
      game.world.pet(target);
      game.select(target.uid);
    } else if (toy) {
      // Un simple clic sur la balle la fait sautiller sur place.
      game.world.flingToy(toy, isLifted ? this.velocity.current : { x: 0, y: 0 });
    } else if (egg) {
      game.world.nursery.pet(egg);
    } else if (parcel) {
      game.world.gifts.open(parcel);
    }
  }

  /** Clic sur un arbre : on cueille ses baies ; dans le vide, on referme la fiche de la créature sélectionnée. */
  click(point: PointerPoint): void {
    if (this.game.world.garden.harvestAt(point.world) === 0) this.game.select(null);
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
    if (!point) return 'default';
    if (world.gifts.at(point.world)) return 'pointer';
    if (world.actorAt(point.world, 3) || world.toyAt(point.world)) return 'grab';
    return world.nursery.at(point.world) || world.garden.treeAt(point.world) ? 'pointer' : 'default';
  }

  /** Point du sol à la verticale de la créature suspendue sous le curseur. */
  private groundUnder(actor: Actor, cursor: Point): Point {
    return { x: cursor.x, y: cursor.y + this.game.world.headHeight(actor) * GRIP + LIFT_HEIGHT };
  }

  private forget(): void {
    this.target = null;
    this.toy = null;
    this.egg = null;
    this.parcel = null;
    this.isLifted = false;
    delete document.body.dataset.carrying;
  }
}
