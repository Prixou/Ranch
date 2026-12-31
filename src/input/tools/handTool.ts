import { LIFT_HEIGHT } from '../../ai/behaviours/held';
import type { Point } from '../../core/types';
import type { Game } from '../../game';
import type { Actor } from '../../world/actor';
import type { Grip } from '../../world/grip';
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
  /** Ce que l'on tient d'une petite scène, le temps du geste. */
  private held: Grip | null = null;
  private isLifted = false;
  private readonly velocity = new VelocityTracker();

  constructor(private readonly game: Game) {}

  get isCarrying(): boolean {
    return this.isLifted || (this.held?.isCarrying ?? false);
  }

  grab(point: PointerPoint): boolean {
    const { land: world } = this.game;
    this.isLifted = false;
    const grip = world.care?.grip;
    if (grip?.press(point.world)) {
      this.held = grip;
      return true;
    }
    // Un paquet passe avant tout : son porteur se tient souvent juste derrière.
    this.parcel = world.gifts.at(point.world);
    // La balle que l'on attend de nous aussi : les animaux jouent tout autour.
    const lost = this.parcel ? null : world.lostToyAt(point.world);
    this.target = this.parcel || lost ? null : world.actorAt(point.world, 3);
    this.toy = lost ?? (this.parcel || this.target ? null : world.toyAt(point.world));
    this.egg = this.parcel || this.target || this.toy ? null : world.nursery.at(point.world);
    this.velocity.reset(point);
    return this.target !== null || this.toy !== null || this.egg !== null || this.parcel !== null;
  }

  move(point: PointerPoint, hasMoved: boolean): void {
    if (this.held) {
      this.held.drag?.(point.world);
      return;
    }
    const { land: world } = this.game;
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
    const { game, target, toy, egg, parcel, held, isLifted } = this;
    this.forget();
    if (held) held.release?.(point.world);
    else if (target && isLifted) {
      if (!game.house && isOverReserve(point.client) && game.transfer(target.uid, 'reserve')) return;
      game.land.release(target);
    } else if (target) {
      const isHelp = game.land.care?.actors.includes(target) || game.land.brief?.includes(target);
      game.land.pet(target);
      // La fiche se lit au ranch ; à la maison, on câline, et qui a un souci ou pose pour une photo attend mieux que d'être lu.
      if (!game.house && !isHelp) game.select(target.uid);
    } else if (toy) {
      // Un simple clic sur la balle la fait sautiller sur place.
      game.land.flingToy(toy, isLifted ? this.velocity.current : { x: 0, y: 0 });
    } else if (egg) {
      game.land.nursery.pet(egg);
    } else if (parcel) {
      game.land.gifts.open(parcel);
    }
  }

  /** Clic sur quelqu'un : il nous salue ; sur un arbre : on cueille ses baies ; dans la maison, sur la porte ou l'ordinateur : on s'en sert ; dans le vide, on referme la fiche de la créature sélectionnée. */
  click(point: PointerPoint): void {
    const { care } = this.game.land;
    if (care?.isTarget?.(point.world)) care.tapped?.(point.world);
    else if (this.game.backstage?.touch(point.world)) return;
    else if (this.game.land.garden.harvestAt(point.world) === 0 && !this.game.useFixture(point.world)) this.game.select(null);
  }

  cancel(): void {
    const { target, toy, held, isLifted } = this;
    this.forget();
    held?.release?.(null);
    if (!isLifted) return;
    if (target) this.game.land.release(target);
    if (toy) this.game.land.flingToy(toy, { x: 0, y: 0 });
  }

  cursor(point: PointerPoint | null): string {
    if (this.isCarrying) return 'grabbing';
    const { land: world } = this.game;
    if (!point) return 'default';
    if (world.care?.grip?.isAt(point.world)) return 'grab';
    if (world.gifts.at(point.world) || world.lostToyAt(point.world) || world.care?.isTarget?.(point.world)) return 'pointer';
    if (world.actorAt(point.world, 3) || world.toyAt(point.world)) return 'grab';
    return world.nursery.at(point.world) || world.garden.treeAt(point.world) || this.game.backstage?.isPlainAt(point.world) || this.game.fixtureAt(point.world) ? 'pointer' : 'default';
  }

  /** Point du sol à la verticale de la créature suspendue sous le curseur. */
  private groundUnder(actor: Actor, cursor: Point): Point {
    return { x: cursor.x, y: cursor.y + this.game.land.headHeight(actor) * GRIP + LIFT_HEIGHT };
  }

  private forget(): void {
    this.target = null;
    this.toy = null;
    this.egg = null;
    this.parcel = null;
    this.held = null;
    this.isLifted = false;
    delete document.body.dataset.carrying;
  }
}
