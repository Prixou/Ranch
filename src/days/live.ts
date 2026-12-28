import { distance } from '../core/math';
import type { Point } from '../core/types';
import type { Game } from '../game';
import { Acting, type Action } from '../story/acting';
import type { Actor } from '../world/actor';
import type { DecorInstance, Toy } from '../world/things';
import type { Happening } from './agenda';

/** À cette distance, les Pokémon du ranch saluent qui passe. */
const GREET = 130;

/** Une petite chose qui se joue dans le vrai ranch, au milieu des Pokémon du joueur, sans rien interrompre. */
export class Live extends Acting {
  constructor(
    readonly game: Game,
    readonly happening: Happening,
    /** Pour voir : rien ne change dans la partie. */
    readonly isTrial = false,
  ) {
    super(game.world, game.content);
    this.play(happening.play(this));
  }

  update(dt: number): void {
    this.advance(dt);
    if (this.isOver) this.empty();
  }

  /** On s'en va avant la fin : plus personne, mais rien de ce qui devait arriver n'est perdu. */
  interrupt(): void {
    this.empty();
    if (!this.isTrial) this.happening.settle?.(this.game);
  }

  protected override empty(): void {
    super.empty();
    const { world } = this;
    world.hint = null;
    world.toys = world.toys.filter(({ isBorrowed }) => !isBorrowed);
  }

  /** Vrai quand le joueur voit cette visite pour la première fois. */
  get isFirst(): boolean {
    return this.isTrial || this.game.agenda.timesOf(this.happening.id) === 1;
  }

  find(...items: string[]): DecorInstance | undefined {
    return this.world.decor.find(({ def }) => items.includes(def.id));
  }

  /** Montre l'endroit au joueur, s'il ne le connaît pas encore. */
  point(to: Point): void {
    this.game.renderer.camera.glideTo(to);
  }

  /** La balle de quelqu'un d'autre, qui arrive au ranch. */
  lose(spot: Point): Toy {
    return Object.assign(this.ball(spot, this.game.agenda.hasBall), { isBorrowed: true });
  }

  /** Lâchée, elle rebondit encore un peu, puis suit sa propre course : nos Pokémon peuvent jouer avec. */
  *bounce(ball: Toy): Action {
    Object.assign(ball, { isHeld: false, idleFor: 0, vx: -22, vy: 12, vz: 130 });
    yield* this.wait(0.7);
  }

  /** Les Pokémon du ranch éveillés les plus proches. */
  around(spot: Point, reach = GREET): Actor[] {
    return this.world.actors.filter((actor) => !actor.isAloft && actor.mood !== 'sleep' && distance(actor, spot) < reach).sort((a, b) => distance(a, spot) - distance(b, spot));
  }

  /** Un ou deux d'entre eux lèvent la tête et font un petit bond. */
  greet(spot: Point, count = 2): void {
    for (const actor of this.around(spot).slice(0, count)) {
      actor.face(spot);
      actor.hop(100);
      this.world.emote(actor, 'music');
    }
  }
}
