import { isAvailable, switchState } from '../ai/brain';
import { reserve } from '../ai/leisure';
import { setCourse } from '../ai/locomotion';
import { distance } from '../core/math';
import type { DiscoveryId, Point, SpeciesDef } from '../core/types';
import type { Game } from '../game';
import { Acting, type Action } from '../story/acting';
import type { Actor } from '../world/actor';
import type { DecorInstance, Toy } from '../world/things';
import type { Happening } from './agenda';

/** À cette distance, les Pokémon du ranch saluent qui passe. */
const GREET = 130;
/** Secondes pour retrouver la lumière du moment. */
const BACK = 1.2;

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
    this.empty(true);
    if (!this.isTrial) this.happening.settle?.(this.game);
  }

  /** `isAway` : on ne regarde déjà plus le ranch. */
  protected override empty(isAway = false): void {
    super.empty();
    const { world } = this;
    // Le joueur était occupé ailleurs : ce sera expliqué la prochaine fois.
    if (this.lesson) this.game.forget(this.lesson);
    world.flurry.clear();
    world.glimmers.clear();
    if (this.isDisguised) this.game.undisguise(isAway);
    world.guests.shutDoor();
    // Le temps avait filé pour voir : on retrouve la vraie heure.
    if (world.clock.shown && !isAway) this.game.renderer.dissolve(BACK);
    world.clock.shown = null;
    world.hint = world.care = world.brief = world.choice = null;
    for (const actor of [...world.actors]) {
      if (actor.family === null) this.free(actor);
      else this.farewell(actor);
    }
    world.toys = world.toys.filter(({ isBorrowed }) => !isBorrowed);
  }

  /** Le ranch a pris les couleurs d'une autre saison : il retrouvera les siennes à la fin. */
  private isDisguised = false;

  disguise(season: string, light: [number, number, number]): void {
    this.isDisguised = true;
    this.game.disguise(season, light);
  }

  /** Vrai quand le joueur voit cette visite pour la première fois. */
  get isFirst(): boolean {
    return this.isTrial || this.game.agenda.timesOf(this.happening.id) === 1;
  }

  private lesson: DiscoveryId | null = null;

  /** Vrai si une page illustrée va expliquer ce qui se passe : la première fois que le joueur le rencontre pour de vrai. `note` : ce qu'il reste à dire une fois la page refermée. */
  teach(id: DiscoveryId, note?: string): boolean {
    if (this.isTrial || !this.game.teach(id, note)) return false;
    this.lesson = id;
    return true;
  }

  /** Pour voir, le temps file jusque-là ; au-delà de minuit, c'est déjà demain. */
  *hasten(from: number, to: number, seconds: number): Action {
    const { clock } = this.world;
    yield* this.during(seconds, (t) => {
      const hour = from + (to - from) * t;
      clock.shown = { hour: hour % 24, day: clock.day + Math.floor(hour / 24) };
    });
  }

  find(...items: string[]): DecorInstance | undefined {
    return this.world.decor.find(({ def }) => items.includes(def.id));
  }

  /** Montre l'endroit au joueur, s'il ne le connaît pas encore. */
  point(to: Point): void {
    this.game.renderer.camera.glideTo(to);
  }

  isInView({ x, y }: Point): boolean {
    const seen = this.game.renderer.camera.visibleArea();
    return x > seen.x && x < seen.x + seen.width && y > seen.y && y < seen.y + seen.height;
  }

  /** La balle de quelqu'un d'autre, qui arrive au ranch. */
  lose(spot: Point): Toy {
    return Object.assign(this.ball(spot, this.game.agenda.hasBall), { isBorrowed: true });
  }

  /** Lâchée, elle rebondit encore un peu, puis suit sa propre course : nos Pokémon peuvent jouer avec. */
  *bounce(ball: Toy): Action {
    Object.assign(ball, { isHeld: false, depth: null, idleFor: 0, vx: -22, vy: 12, vz: 130 });
    yield* this.wait(0.7);
  }

  // ── Pokémon du ranch ───────────────────────────────────────────────────────

  /** Il laisse ses occupations, dès qu'il est disponible, et ne suit plus que la scène ; faux tant qu'il fait autre chose. `isAsleep` : on le réveille. */
  borrow(actor: Actor, isAsleep = false): boolean {
    if (actor.mind.state !== 'fret' && (isAsleep || isAvailable(actor))) switchState(actor, this.world, 'fret');
    actor.mind.errand = this.happening.pastime ?? null;
    return actor.mind.state === 'fret';
  }

  /** Il reste où il est pour qu'on le photographie, dès qu'il est disponible. */
  pose(actor: Actor): boolean {
    if (isAvailable(actor)) switchState(actor, this.world, 'pose');
    return actor.mind.state === 'pose';
  }

  /** Il reprend sa journée, d'un bond s'il était perché. */
  free(actor: Actor): void {
    if (actor.mind.state === 'fret' || actor.mind.state === 'pose') switchState(actor, this.world, actor.z > 1 ? 'falling' : 'idle');
  }

  /** Attend que l'on puisse dessiner ce Pokémon ; rien s'il n'est plus dans le jeu. */
  *summon({ speciesId, variant }: { speciesId: string; variant: boolean }): Action<SpeciesDef | undefined> {
    const species = this.content.species.get(speciesId);
    let isReady = !species;
    if (species) void this.game.sprites.whenReady(species, variant).then(() => (isReady = true));
    while (!isReady) yield;
    return species;
  }

  /** Il va profiter de cette décoration, s'il y reste une place pour lui. */
  treat(actor: Actor, decor: DecorInstance): boolean {
    const leisure = actor.mind.state === 'fret' ? reserve(this.world, actor, decor) : null;
    if (!leisure) return false;
    actor.leisure = leisure;
    switchState(actor, this.world, 'enjoy');
    return true;
  }

  /** Un Pokémon de passage n'est plus au ranch : sa fiche se referme. */
  farewell(actor: Actor): void {
    if (this.game.view.selectedUid === actor.uid) this.game.select(null);
    this.world.removeActor(actor.uid);
  }

  /** Il est toujours au ranch : ni adopté, ni parti au PC entre-temps. */
  has(actor: Actor): boolean {
    return this.world.actors.includes(actor);
  }

  /** Il va jusque-là à cette allure, en contournant ce qui gêne ; on n'attend plus s'il est bloqué ou si on le soulève. */
  *send(actor: Actor, to: Point, pace = 1): Action {
    const { mind } = actor;
    if (mind.state !== 'fret') return;
    setCourse(actor, this.world, this.world.terrain.nearestWalkable(to));
    mind.duration = pace;
    while (mind.state === 'fret' && mind.path.length > 0) yield;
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
