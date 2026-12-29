import { pmdDirectionFromVector } from '../../assets/pmd';
import type { Point } from '../../core/types';
import type { Game } from '../../game';
import type { Outing } from '../../outing/outing';
import { Acting, type Action } from '../../story/acting';
import { FRIENDS } from '../../story/cast';
import type { Actor } from '../../world/actor';
import type { Walker } from '../../world/partings';
import type { DecorInstance } from '../../world/things';
import type { Friend } from './friend';

/** Ce que le joueur peut toucher dans la scène, d'un doigt ou à la souris. */
export interface Grip {
  /** Quelque chose se trouve là : le curseur le montre. */
  isAt(point: Point): boolean;
  /** Le doigt se pose ; vrai s'il a saisi quelque chose. */
  press(point: Point): boolean;
  /** Il bouge ou reste appuyé : à chaque image. */
  drag?(point: Point): void;
  /** Il se lève ; `null` : geste interrompu. */
  release?(point: Point | null): void;
  /** Un objet suit le doigt : près des bords, la vue défile. */
  readonly isCarrying?: boolean;
}

/** La vue traverse parfois tout le lieu pour les rejoindre : plus doucement que d'habitude. */
const GLIDE = 2.6;
/** Pour la photo : on touche le groupe n'importe où, à cette distance de son milieu. */
const GROUP = { side: 74, above: 78, below: 20 };
/** Le « ! » se tient à cette hauteur au-dessus de la tête de leur Pokémon. */
const ABOVE = 14;
/** Sur la photo, ce que l'on voit de sol devant leurs pieds. */
const FEET = 26;
/** On touche quelqu'un à cette distance de son milieu. */
const BODY = 15;

/** Un ami de papi et sa famille, dans un lieu que l'on explore. Ils sont là avant nous ; rien ne presse, et l'on peut jouer à autre chose en attendant. */
export class Reunion extends Acting {
  /** `null` : rien à toucher pour l'instant. */
  grip: Grip | null = null;
  /** Où le « ! » appelle le joueur. */
  hint: Point | null = null;
  private isPresented = false;
  private readonly origin: Point;

  constructor(
    readonly game: Game,
    readonly outing: Outing,
    /** Qui l'on rencontre. */
    readonly meeting: Friend,
    { x, y }: Point,
  ) {
    super(outing.world, game.content);
    this.origin = { x, y };
    outing.reserve({ ...meeting.room, ...this.spot(meeting.room.x, meeting.room.y) }, FRIENDS[meeting.id]);
    this.play(meeting.play(this));
    // Tout est en place avant la première image : personne n'apparaît sous les yeux du joueur.
    this.advance(1 / 60);
  }

  /** `isFree` : ni mini-jeu ni cache-cache en cours. */
  update(dt: number, isFree: boolean): void {
    this.advance(dt);
    this.world.hint = isFree ? this.hint : null;
  }

  /** Un point, par rapport au pied du décor qui les accueille. */
  spot(x: number, y: number): Point {
    return { x: this.origin.x + x, y: this.origin.y + y };
  }

  /** La première fois que le joueur est disponible, la vue va vers eux et l'on dit ce qui leur arrive. */
  present(): void {
    if (this.isPresented) return;
    this.isPresented = true;
    this.point(this.spot(this.meeting.view.x, this.meeting.view.y));
    this.remind();
  }

  remind(): void {
    this.game.toast(this.meeting.call, 'rare');
  }

  point(to: Point): void {
    this.outing.renderer.camera.glideTo(to, GLIDE);
  }

  /** L'un d'eux se tient là. */
  isAround({ x, y }: Point): boolean {
    const { people, actors } = this.world.partings.cast;
    return [...people.map((person) => ({ ...person, z: 0, tall: 40 })), ...actors.map((actor) => ({ x: actor.x, y: actor.y, z: actor.z, tall: this.world.headHeight(actor) }))].some((one) => Math.abs(one.x - x) < BODY && y < one.y - one.z + 6 && y > one.y - one.z - one.tall - 4);
  }

  /** On les touche en passant : ils disent ce qui leur arrive, ou nous remercient. */
  greet(point: Point): void {
    if (!this.isAround(point)) return;
    const [friend] = this.friends;
    if (this.grip) this.remind();
    else if (friend) {
      friend.hop(110);
      this.world.emote(friend, 'heart', 2);
      this.world.playSound('pet');
    }
  }

  // ── Décor de la scène ──────────────────────────────────────────────────────

  /** Pose un objet parmi ceux du lieu, avec son ombre. */
  put(item: string, spot: Point, changes: Partial<DecorInstance> = {}): DecorInstance {
    const { world } = this;
    const def = world.decorDef(item);
    const decor: DecorInstance = { def: def ?? [...this.content.items.decorations.values()][0]!, x: Math.round(spot.x), y: Math.round(spot.y), ...changes };
    // Un nouveau tableau : l'ombre se repeint.
    if (def) world.decor = [...world.decor, decor];
    return decor;
  }

  take(decor: DecorInstance): void {
    this.world.decor = this.world.decor.filter((other) => other !== decor);
  }

  // ── Jeu ────────────────────────────────────────────────────────────────────

  /** En attendant, il regarde par là, puis vers nous ou un peu à côté, et de nouveau par là. */
  *fidget(person: Walker, focus: () => Point, isGoing: () => boolean): Action {
    yield* this.wait(Math.random() * 1.5);
    while (isGoing()) {
      const { x, y } = focus();
      const toward = pmdDirectionFromVector(x - person.x, y - person.y);
      const aside = toward === 0 ? (Math.random() < 0.5 ? 1 : 7) : 0;
      const facing = person.direction8 === toward ? aside : toward;
      if (!person.isWalking) yield* this.turn(person, facing, 0.24);
      yield* this.wait(1.2 + Math.random() * 2.2);
    }
  }

  /** Le groupe pose, tourné vers nous, jusqu'à ce que le joueur le touche ; la photo est pour papi. `width` : ce qu'elle montre, en pixels du monde ; `center` est à leurs pieds. */
  *photograph(people: readonly Walker[], friend: Actor, center: Point, width = 184): Action {
    const { game } = this;
    yield* this.together(...people.map((person) => this.turn(person, 0, 0.3)));
    friend.face({ x: friend.x, y: friend.y + 50 });
    let isTaken = false;
    const isAt = ({ x, y }: Point): boolean => Math.abs(x - center.x) < GROUP.side && y > center.y - GROUP.above && y < center.y + GROUP.below;
    this.hint = { x: friend.x, y: friend.y - this.world.headHeight(friend) - ABOVE };
    this.grip = { isAt, press: (point) => (isTaken ||= isAt(point)) };
    game.toast('Ils prennent la pose : touchez-les pour la photo.', 'rare');
    while (!isTaken) yield;
    this.grip = this.hint = this.world.hint = null;
    if (!this.outing.isTrial) game.helpFriend(this.meeting);
    const height = Math.round(width * 0.75);
    game.events.emit('friendPosed', { name: this.meeting.name, area: { x: Math.round(center.x - width / 2), y: Math.round(center.y + FEET - height), width, height } });
    yield* this.wait(0.9);
    this.world.emote(friend, 'heart', 4);
    friend.hop(130);
    yield* this.together(...people.map((person) => this.jump(person, 1)));
  }

  /** Ils restent là, contents, jusqu'à ce que l'on s'en aille. */
  *linger(people: readonly Walker[], friend: Actor): Action {
    for (const person of people) this.aside(this.fidget(person, () => friend, () => true));
    for (;;) {
      yield* this.wait(3 + Math.random() * 4);
      this.look(friend, people[Math.floor(Math.random() * people.length)] ?? friend);
      if (Math.random() < 0.6) friend.hop(100);
      if (Math.random() < 0.3) this.world.emote(friend, 'music');
      yield* this.wait(1.2);
    }
  }
}
