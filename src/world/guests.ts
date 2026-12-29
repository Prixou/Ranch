import { startChat } from '../ai/chat';
import { isGame, reserve, widthOf, type Leisure } from '../ai/leisure';
import type { SpriteBank } from '../assets/bank';
import type { EventBus } from '../core/events';
import type { GameEvents } from '../core/gameEvents';
import { distance, randomBetween, weighted } from '../core/math';
import type { Fancy, LeisureAction, Point, Rect, StayRecord } from '../core/types';
import { Actor } from './actor';
import type { DecorInstance } from './things';
import type { World } from './world';

/** Envies d'un séjour, une à la fois. */
export const FANCIES = 3;
/** De quelle heure à quelle heure il dort. */
export const NIGHT = { from: 21, to: 6.5 } as const;
export const isBedtime = (hour: number): boolean => hour >= NIGHT.from || hour < NIGHT.to;
/** Secondes avant la première, puis de quoi souffler entre deux ; si rien ne se présente, on cherche encore un peu plus tard. */
const FIRST = 9;
const PAUSE = [35, 60] as const;
const RETRY = 6;
/** Ce que l'on préfère, quand on a le choix : les jeux d'abord. Tout ce qui se regarde ou se sent compte pour une seule envie, comme les copains. */
const TASTE = { game: 6, place: 2, sight: 3, friend: 4, ball: 3, pet: 2 } as const;
/** Hors des jeux, les endroits où l'on s'installe pour de bon ; puis ce que l'on va voir ou sentir de près. */
const COSY: ReadonlySet<LeisureAction> = new Set(['nap', 'sit', 'warm', 'dance', 'eat']);
const SIGHTS: ReadonlySet<LeisureAction> = new Set(['admire', 'sniff']);
/** Posé à cette distance d'un copain, il est avec lui ; un objet compte dès qu'on le lâche à ce ras-là. */
const BESIDE = 58;
const AROUND = 26;
/** Les plus gros ne tiennent pas sur les jeux du ranch : on ne les laisse pas en pension. */
const WIDEST = 36;
/** Son bagage, près de la porte, et la porte de l'auberge quand elle s'ouvre : juste devant le bâtiment. */
const BAG = 'guest_bag';
const DOORWAY = 'inn_doorway';
const AHEAD = 0.3;

/** Ce qu'on n'offre qu'une fois : tel objet, un copain, la balle, une caresse. */
const keyOf = (fancy: Fancy): string => (fancy.kind === 'place' ? fancy.item : fancy.kind);

/** Porté, il se trouve là où tombe son ombre, mais on le voit plus haut : on le pose aux deux endroits. */
export const placesOf = ({ x, y, z }: Actor): Point[] => [{ x, y }, { x, y: y - z }];

/** Ce que vaut son séjour, envies comblées comprises. */
export const dueFor = ({ fee, tip, granted }: StayRecord): number => fee + tip * granted.length;

/** Les Pokémon en pension : un voyageur laisse le sien à l'auberge jusqu'au lendemain. Il vit au ranch comme les autres, sans en faire partie, montre de temps en temps ce dont il a envie, et dort dans une chambre. */
export class Guests {
  stay: StayRecord | null = null;
  /** Le prochain à se présenter, une fois ses images arrivées. */
  next: StayRecord | null = null;
  /** Son bagage, posé devant l'auberge. */
  bag: DecorInstance | null = null;
  /** Il est rentré dormir : personne ne le voit avant le matin. */
  isInside = false;
  /** La porte de l'auberge, le temps que quelqu'un passe. */
  doorway: DecorInstance | null = null;
  /** Quand sa bulle est apparue. */
  since = 0;
  private isExpecting = false;
  private countdown = FIRST;
  /** Le joueur vient de le poser là où il voulait aller. */
  private isBrought = false;
  /** Change à chaque partie chargée : celui qu'attendait l'ancienne ne vient pas dans la nouvelle. */
  private round = 0;

  constructor(
    private readonly world: World,
    private readonly events: EventBus<GameEvents>,
    private sprites: SpriteBank,
  ) {}

  configure(sprites: SpriteBank): void {
    this.sprites = sprites;
  }

  reset(): void {
    this.round++;
    this.isExpecting = false;
    this.stay = this.next = this.bag = this.doorway = null;
    this.isBrought = this.isInside = false;
    this.countdown = FIRST;
  }

  get actor(): Actor | undefined {
    return this.stay ? this.world.actors.find(({ isGuest }) => isGuest) : undefined;
  }

  get fancy(): Fancy | null {
    return this.stay?.fancy ?? null;
  }

  // ── Arrivée et départ ──────────────────────────────────────────────────────

  /** Vrai quand quelqu'un est prêt à se présenter ; sinon on le choisit, et l'on fait venir ses images. */
  expect(draw: () => StayRecord | null): boolean {
    if (this.next) return true;
    if (!this.isExpecting) void this.choose(draw);
    return false;
  }

  private async choose(draw: () => StayRecord | null): Promise<void> {
    const { round } = this;
    this.isExpecting = true;
    const stay = draw();
    const species = stay && this.world.speciesOf(stay.creature);
    if (species) await this.sprites.whenReady(species, stay.creature.variant);
    if (round !== this.round) return;
    this.isExpecting = false;
    if (stay && species && widthOf(this.world, new Actor(stay.creature, species)) <= WIDEST) this.next = stay;
  }

  /** Le voilà au ranch jusqu'au lendemain, son bagage près de la porte. */
  settleIn(stay: StayRecord, bag: Point): Actor {
    const { world } = this;
    this.stay = stay;
    this.next = null;
    const def = world.decorDef(BAG);
    this.bag = def ? { def, x: Math.round(bag.x), y: Math.round(bag.y) } : null;
    if (this.bag) world.decor.push(this.bag);
    this.countdown = FIRST;
    return this.appear(stay);
  }

  private appear(stay: StayRecord): Actor {
    const actor = this.world.addActor(stay.creature);
    actor.isGuest = true;
    this.isInside = false;
    this.events.emit('guestChanged', undefined);
    return actor;
  }

  /** Le soir, il rentre dormir à l'auberge ; ce dont il avait envie attendra demain. */
  tuckIn(): void {
    const { stay, actor, world } = this;
    if (!stay || !actor) return;
    world.removeActor(actor.uid);
    this.isInside = true;
    this.isBrought = false;
    this.events.emit('guestChanged', undefined);
  }

  /** Le matin, le voilà dehors, bien reposé. */
  wakeUp(at: Point): Actor | null {
    const { stay } = this;
    if (!stay || !this.isInside) return null;
    Object.assign(stay.creature, { position: { x: at.x, y: at.y }, energy: 1 });
    this.countdown = FIRST;
    this.since = this.world.time;
    return this.appear(stay);
  }

  /** La porte de l'auberge, de 0, entrouverte, à 2, grande ouverte. */
  openDoor({ x, y }: Point, frame: number): void {
    const def = this.world.decorDef(DOORWAY);
    if (this.doorway) this.doorway.frame = frame;
    else if (def) this.world.decor.push((this.doorway = { def, x, y: y + AHEAD, frame }));
  }

  shutDoor(): void {
    const { world, doorway } = this;
    if (doorway) world.decor = world.decor.filter((decor) => decor !== doorway);
    this.doorway = null;
  }

  /** On est venu le chercher : il ne reste rien de lui, que son séjour. */
  checkOut(): StayRecord | null {
    const { stay, bag, world, actor } = this;
    if (actor) world.removeActor(actor.uid);
    if (bag) world.decor = world.decor.filter((decor) => decor !== bag);
    this.stay = this.bag = null;
    this.isBrought = this.isInside = false;
    if (stay) this.events.emit('guestChanged', undefined);
    return stay;
  }

  /** Remet en place celui d'une partie enregistrée. */
  restore(stay: StayRecord | null, bag: Point, isAsleep: boolean): void {
    if (!stay) return;
    this.settleIn(structuredClone(stay), bag);
    if (isAsleep) this.tuckIn();
  }

  // ── Envies ─────────────────────────────────────────────────────────────────

  update(dt: number): void {
    const { stay, actor, world } = this;
    if (!stay || !actor || actor.isAloft) return;
    if (this.isBrought) {
      this.isBrought = false;
      this.grant();
      return;
    }
    if (stay.fancy) {
      // L'objet a été rangé, ou le copain est parti : il voudra autre chose.
      if (this.isPossible(stay.fancy)) return;
      stay.fancy = null;
      this.countdown = RETRY;
    }
    if (stay.granted.length >= FANCIES || actor.mood === 'sleep') return;
    this.countdown -= dt;
    if (this.countdown > 0) return;
    this.countdown = RETRY;
    stay.fancy = this.draw(actor, stay);
    if (!stay.fancy) return;
    this.since = world.time;
    world.playSound('pet', 1.3, 0.5);
    this.events.emit('guestChanged', undefined);
  }

  /** Où le porter, pour que le joueur trouve : rien à montrer tant que personne n'est dans sa main. */
  get goal(): Point | null {
    const { fancy, actor, world } = this;
    if (!fancy || !actor) return null;
    if (fancy.kind === 'place' && actor.mind.state === 'held') {
      const [decor] = this.piecesOf(fancy.item).sort((a, b) => distance(a, actor) - distance(b, actor));
      return decor ? { x: decor.x, y: world.boundsOf(decor.def, decor).y } : null;
    }
    const friend = fancy.kind === 'friend' ? world.findActor(fancy.uid) : undefined;
    if (friend && actor.mind.state === 'held') return { x: friend.x, y: friend.y - friend.z - world.headHeight(friend) };
    return null;
  }

  /** Il attend qu'on l'y porte : il n'y va pas tout seul. */
  isLongingFor(actor: Actor, item: string): boolean {
    return actor.isGuest && this.fancy?.kind === 'place' && this.fancy.item === item;
  }

  /** De même, il attend qu'on le mène à ce copain, ou l'inverse. */
  isMissing(a: Actor, b: Actor): boolean {
    const { fancy } = this;
    return fancy?.kind === 'friend' && ((a.isGuest && b.uid === fancy.uid) || (b.isGuest && a.uid === fancy.uid));
  }

  /** Il n'attend que ça : la balle est d'abord pour lui. */
  wantsBall(actor: Actor): boolean {
    return actor.isGuest && this.fancy?.kind === 'ball';
  }

  /** Lâché tout près de l'objet dont il a envie, il s'y installe d'un bond. */
  seatFor(actor: Actor): Leisure | null {
    const decor = this.wantedUnder(actor);
    return decor ? reserve(this.world, actor, decor, actor) : null;
  }

  /** Quelqu'un vient d'être reposé, lui ou son copain. */
  dropped(actor: Actor): void {
    const { fancy, actor: guest, world } = this;
    if (!fancy || !guest) return;
    if (fancy.kind === 'place') this.isBrought ||= this.wantedUnder(actor) !== undefined;
    if (fancy.kind !== 'friend' || (actor !== guest && actor.uid !== fancy.uid)) return;
    const friend = world.findActor(fancy.uid);
    const other = actor === guest ? friend : guest;
    this.isBrought ||= other !== undefined && placesOf(actor).some((place) => distance(place, other) < BESIDE);
  }

  petted(actor: Actor): void {
    if (actor.isGuest && this.fancy?.kind === 'pet') this.grant();
  }

  played(actor: Actor): void {
    if (actor.isGuest && this.fancy?.kind === 'ball') this.grant();
  }

  private grant(): void {
    const { stay, actor, world } = this;
    if (!stay?.fancy || !actor) return;
    const { fancy } = stay;
    stay.granted.push(keyOf(fancy));
    stay.fancy = null;
    this.countdown = randomBetween(...PAUSE);
    world.emote(actor, 'heart', 6);
    world.fly(world.decorDef('tip_coin'), actor, world.headHeight(actor) + 10, 2);
    world.playSound('evolve', 1.25, 0.6);
    const friend = fancy.kind === 'friend' ? world.findActor(fancy.uid) : undefined;
    if (friend) {
      world.emote(friend, 'heart', 3);
      if (friend.perch === null && !friend.isAloft) startChat(world, actor, friend);
    }
    this.events.emit('guestChanged', undefined);
  }

  private wantedUnder(actor: Actor): DecorInstance | undefined {
    const { fancy, world } = this;
    if (!actor.isGuest || fancy?.kind !== 'place') return undefined;
    const isIn = ({ x, y, width, height }: Rect): boolean => placesOf(actor).some((place) => place.x > x - AROUND && place.x < x + width + AROUND && place.y > y - AROUND / 2 && place.y < y + height + AROUND);
    return this.piecesOf(fancy.item)
      .filter((decor) => isIn(world.boundsOf(decor.def, decor)))
      .sort((a, b) => distance(a, actor) - distance(b, actor))[0];
  }

  private piecesOf(item: string): DecorInstance[] {
    return this.world.decor.filter(({ def }) => def.id === item);
  }

  private isPossible(fancy: Fancy): boolean {
    if (fancy.kind === 'place') return this.piecesOf(fancy.item).length > 0;
    return fancy.kind === 'friend' ? this.world.actors.some(({ uid }) => uid === fancy.uid) : fancy.kind === 'pet' || this.world.unlocked.has('toy');
  }

  /** Ce qui lui ferait plaisir maintenant, parmi ce qui se trouve au ranch ; jamais deux fois la même chose pendant son séjour. */
  private draw(actor: Actor, { granted }: StayRecord): Fancy | null {
    const { world } = this;
    const spots = new Map<string, LeisureAction>();
    for (const decor of world.decor) {
      const action = decor.def.use?.action;
      if (!action || spots.has(decor.def.id) || !(isGame(action) || COSY.has(action) || SIGHTS.has(action))) continue;
      // Sous la neige, il n'y a plus rien à sentir.
      if ((action === 'sniff' && world.sky.season?.id === 'winter') || !world.terrain.isLand(decor.x, decor.y) || !reserve(world, actor, decor)) continue;
      spots.set(decor.def.id, action);
    }
    const sights = [...spots.values()].filter((action) => SIGHTS.has(action)).length;
    const places = [...spots].map(([item, action]) => ({ fancy: { kind: 'place', item } as const, weight: isGame(action) ? TASTE.game : COSY.has(action) ? TASTE.place : TASTE.sight / sights }));
    const friends = world.actors.filter((other) => other.isResident && !other.isAloft && other.mood !== 'sleep');
    const others: { fancy: Fancy; weight: number }[] = [
      ...friends.map(({ uid }) => ({ fancy: { kind: 'friend', uid } as const, weight: TASTE.friend / friends.length })),
      ...(world.unlocked.has('toy') ? [{ fancy: { kind: 'ball' } as const, weight: TASTE.ball }] : []),
      { fancy: { kind: 'pet' }, weight: TASTE.pet },
    ];
    // La toute première montre un endroit où le porter : c'est là que l'on comprend sa bulle.
    const all = granted.length === 0 && places.length > 0 ? places : [...places, ...others];
    return weighted(all.filter(({ fancy }) => !granted.includes(keyOf(fancy))), ({ weight }) => weight)?.fancy ?? null;
  }
}
