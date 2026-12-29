import { switchState } from '../ai/brain';
import { startChat } from '../ai/chat';
import { canRelax } from '../ai/director';
import { isGame, reserve, widthOf, type Leisure } from '../ai/leisure';
import type { SpriteBank } from '../assets/bank';
import type { EventBus } from '../core/events';
import type { GameEvents } from '../core/gameEvents';
import { clamp, distance, randomBetween, weighted } from '../core/math';
import type { Fancy, LeisureAction, Point, Rect, StayRecord } from '../core/types';
import { Actor } from './actor';
import type { DecorInstance } from './things';
import type { World } from './world';

/** Une chambre de plus à chaque fois : l'étape de l'auberge où elle prend un premier client, le chantier d'alentour qui rouvre la route, puis un niveau de réputation. */
export const ROOMS = { repairs: 2, grounds: 1, level: 5 } as const;
/** Envies d'un séjour, une à la fois. */
export const FANCIES = 5;
/** Plus le ranch a de jeux, moins le pensionnaire a besoin de nous : une envie comblée tout seul de plus tous les tant de jeux différents, mais il en garde toujours au moins une pour nous. */
const SOLO = { every: 2, most: FANCIES - 1 } as const;
/** De quelle heure à quelle heure il dort. */
export const NIGHT = { from: 21, to: 6.5 } as const;
export const isBedtime = (hour: number): boolean => hour >= NIGHT.from || hour < NIGHT.to;
/** Secondes avant la première, puis de quoi souffler entre deux ; si rien ne se présente, on cherche encore un peu plus tard. */
const FIRST = 9;
const PAUSE = [40, 75] as const;
const RETRY = 6;
/** Secondes au bout desquelles il s'impatiente : il sautille sur place de temps en temps, ou part jouer si le ranch a de quoi. */
const PATIENCE = 45;
const FIDGET = 7;
/** Secondes entre les premières envies de deux Pokémon arrivés ensemble. */
const APART = 14;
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

/** Points de réputation : le voyageur raconte autour de lui ce qui a plu, un point pour deux envies comblées. */
export const praiseFor = ({ granted }: StayRecord): number => Math.ceil(granted.length / 2);

/** Combien d'envies les jeux du ranch comblent sans nous, sur tout un séjour. */
export const soloShare = (world: World): number => {
  const games = new Set(world.decor.filter(({ def, x, y }) => isGame(def.use?.action) && world.terrain.isLand(x, y)).map(({ def }) => def.id));
  return Math.min(SOLO.most, Math.ceil(games.size / SOLO.every));
};

/** Un Pokémon en pension : un voyageur le laisse à l'auberge jusqu'au lendemain. Il vit au ranch comme les autres, sans en faire partie, montre de temps en temps ce dont il a envie, et dort dans une chambre. */
export class Guest {
  /** Il est rentré dormir : personne ne le voit avant le matin. */
  isInside = false;
  /** Quand sa bulle est apparue. */
  since = 0;
  private countdown = FIRST;
  /** Le joueur vient de le poser là où il voulait aller. */
  private isBrought = false;
  /** Le jeu où il est parti s'amuser tout seul. */
  private pastime: string | null = null;

  constructor(
    private readonly world: World,
    private readonly events: EventBus<GameEvents>,
    readonly stay: StayRecord,
    /** Son bagage, posé devant l'auberge. */
    readonly bag: DecorInstance | null,
    /** Combien arrivent avec lui : chacun a sa première envie à son tour. */
    rank: number,
  ) {
    this.countdown = FIRST + rank * APART;
  }

  get actor(): Actor | undefined {
    return this.world.findActor(this.stay.creature.uid);
  }

  get fancy(): Fancy | null {
    return this.stay.fancy;
  }

  /** Le voilà au ranch, là où le dit sa fiche. */
  appear(): Actor {
    const actor = this.world.addActor(this.stay.creature);
    actor.isGuest = true;
    this.isInside = false;
    this.events.emit('guestChanged', { guest: this });
    return actor;
  }

  /** Le soir, il rentre dormir à l'auberge ; ce dont il avait envie attendra demain. */
  tuckIn(): void {
    const { actor, world } = this;
    if (!actor) return;
    world.removeActor(actor.uid);
    this.isInside = true;
    this.isBrought = false;
    this.pastime = null;
    this.events.emit('guestChanged', { guest: this });
  }

  /** Le matin, le voilà dehors, bien reposé. */
  wakeUp(at: Point): Actor | null {
    if (!this.isInside) return null;
    Object.assign(this.stay.creature, { position: { x: at.x, y: at.y }, energy: 1 });
    this.countdown = FIRST;
    this.since = this.world.time;
    return this.appear();
  }

  // ── Envies ─────────────────────────────────────────────────────────────────

  /** `wanted` : ce dont les autres ont envie en ce moment. */
  update(dt: number, wanted: readonly string[]): void {
    const { stay, actor, world } = this;
    if (!actor) return;
    this.watchPastime(actor);
    if (actor.isAloft) return;
    if (this.isBrought) {
      this.isBrought = false;
      this.grant();
      return;
    }
    if (stay.fancy) {
      if (this.isPossible(stay.fancy)) {
        this.countdown -= dt;
        if (this.countdown <= 0) this.fidget(actor, wanted);
        return;
      }
      // L'objet a été rangé, ou le copain est parti : il voudra autre chose.
      stay.fancy = null;
      this.countdown = RETRY;
    }
    if (stay.granted.length >= FANCIES || actor.mood === 'sleep' || this.pastime) return;
    this.countdown -= dt;
    if (this.countdown > 0) return;
    this.countdown = RETRY;
    // La première est toujours pour nous ; ensuite, les jeux et nous l'occupons tour à tour.
    if (stay.granted.length > 0 && Math.random() * (FANCIES - stay.granted.length) < this.solosLeft && (!canRelax(actor) || this.playAlone(actor, wanted))) return;
    stay.fancy = this.draw(actor, [...stay.granted, ...wanted]);
    if (!stay.fancy) return;
    this.countdown = PATIENCE;
    this.since = world.time;
    world.playSound('pet', 1.3, 0.5);
    this.events.emit('guestChanged', { guest: this });
  }

  /** Il s'amuse tout seul en ce moment. */
  get isBusy(): boolean {
    return this.pastime !== null;
  }

  /** Ce que montre sa bulle : rien tant qu'il joue. */
  get shown(): Fancy | null {
    return this.pastime ? null : this.fancy;
  }

  /** Ce que les jeux du ranch peuvent encore faire pour lui. */
  private get solosLeft(): number {
    const { stay, world } = this;
    return clamp(soloShare(world) - stay.alone, 0, FANCIES - stay.granted.length);
  }

  /** Personne ne s'occupe de lui : il part jouer si le ranch a de quoi, sinon il sautille d'impatience. */
  private fidget(actor: Actor, wanted: readonly string[]): void {
    this.countdown = FIDGET;
    if (actor.mind.state === 'held' || this.pastime) return;
    // Une place reste pour l'envie qu'il montre.
    if (this.solosLeft > 0 && FANCIES - this.stay.granted.length > 1 && this.playAlone(actor, wanted)) return;
    if (actor.mind.state === 'idle') actor.hop(90);
  }

  /** Il choisit un jeu libre qu'il n'a pas encore essayé, et y va. */
  private playAlone(actor: Actor, wanted: readonly string[]): boolean {
    const { world, stay } = this;
    if (!canRelax(actor)) return false;
    const isNew = ({ def, x, y }: DecorInstance): boolean => isGame(def.use?.action) && !stay.granted.includes(def.id) && !wanted.includes(def.id) && world.terrain.isLand(x, y);
    const games = world.decor.filter(isNew).sort((a, b) => distance(a, actor) - distance(b, actor));
    for (const decor of games) {
      actor.leisure = reserve(world, actor, decor);
      if (!actor.leisure) continue;
      this.pastime = decor.def.id;
      switchState(actor, world, 'enjoy');
      return true;
    }
    return false;
  }

  /** Le voilà installé sur son jeu : une envie de comblée sans nous. S'il n'y arrive pas, il cherchera autre chose. */
  private watchPastime({ leisure, mind }: Actor): void {
    const { pastime, stay } = this;
    if (!pastime) return;
    const isDone = stay.granted.includes(pastime);
    if (leisure?.def.id !== pastime) {
      this.pastime = null;
      if (!isDone) this.countdown = RETRY;
    } else if (mind.isSettled && !isDone) {
      stay.alone++;
      this.reward(pastime);
    }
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

  /** On vient de le caresser, ou de lui lancer la balle. */
  offered(kind: Fancy['kind']): void {
    if (this.fancy?.kind === kind) this.grant();
  }

  private grant(): void {
    const { stay, actor, world } = this;
    if (!stay.fancy || !actor) return;
    const { fancy } = stay;
    stay.fancy = null;
    this.reward(keyOf(fancy));
    const friend = fancy.kind === 'friend' ? world.findActor(fancy.uid) : undefined;
    if (friend) {
      world.emote(friend, 'heart', 3);
      if (friend.perch === null && !friend.isAloft) startChat(world, actor, friend);
    }
  }

  /** Une envie de plus comblée, et la pièce que laissera son voyageur. */
  private reward(key: string): void {
    const { stay, actor, world } = this;
    if (!actor) return;
    stay.granted.push(key);
    this.countdown = stay.fancy ? PATIENCE : randomBetween(...PAUSE);
    world.emote(actor, 'heart', 6);
    world.fly(world.decorDef('tip_coin'), actor, world.headHeight(actor) + 10, 2);
    world.playSound('evolve', 1.25, 0.6);
    this.events.emit('guestChanged', { guest: this });
  }

  /** L'objet dont il a envie, s'il est lâché dessus. */
  wantedUnder(actor: Actor): DecorInstance | undefined {
    const { fancy, world } = this;
    if (actor.uid !== this.stay.creature.uid || fancy?.kind !== 'place') return undefined;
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

  /** Ce qui lui ferait plaisir maintenant, parmi ce qui se trouve au ranch ; jamais deux fois la même chose pendant son séjour, sauf un câlin ou un copain quand il n'y a plus rien de neuf. */
  private draw(actor: Actor, granted: readonly string[]): Fancy | null {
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
    const all = this.stay.granted.length === 0 && places.some(({ fancy }) => !granted.includes(keyOf(fancy))) ? places : [...places, ...others];
    const fresh = all.filter(({ fancy }) => !granted.includes(keyOf(fancy)));
    const again = others.filter(({ fancy }) => keyOf(fancy) !== this.stay.granted.at(-1));
    return weighted(fresh.length > 0 ? fresh : again, ({ weight }) => weight)?.fancy ?? null;
  }
}

/** Tous ceux que l'auberge héberge en ce moment : ils arrivent ensemble, et l'on revient les chercher ensemble. */
export class Guests {
  all: Guest[] = [];
  /** Les prochains à se présenter, une fois leurs images arrivées. */
  next: StayRecord[] = [];
  /** La porte de l'auberge, le temps que quelqu'un passe. */
  doorway: DecorInstance | null = null;
  private isExpecting = false;
  /** Change à chaque partie chargée : ceux qu'attendait l'ancienne ne viennent pas dans la nouvelle. */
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
    this.all = [];
    this.next = [];
    this.doorway = null;
  }

  /** Leurs bagages, devant l'auberge. */
  get bags(): DecorInstance[] {
    return this.all.flatMap(({ bag }) => bag ?? []);
  }

  of(uid: string | null): Guest | undefined {
    return this.all.find(({ stay }) => stay.creature.uid === uid);
  }

  // ── Arrivée et départ ──────────────────────────────────────────────────────

  /** Vrai quand quelqu'un est prêt à se présenter ; sinon on choisit qui, et l'on fait venir leurs images. */
  expect(draw: () => StayRecord[]): boolean {
    if (this.next.length > 0) return true;
    if (!this.isExpecting) void this.choose(draw);
    return false;
  }

  private async choose(draw: () => StayRecord[]): Promise<void> {
    const { round, world, sprites } = this;
    this.isExpecting = true;
    const stays = draw().filter(({ creature }) => {
      const species = world.speciesOf(creature);
      return species !== undefined && widthOf(world, new Actor(creature, species)) <= WIDEST;
    });
    await Promise.all(stays.map(({ creature }) => sprites.whenReady(world.speciesOf(creature)!, creature.variant)));
    if (round !== this.round) return;
    this.isExpecting = false;
    this.next = stays;
  }

  /** Les voilà au ranch jusqu'au lendemain, leur bagage près de la porte. */
  settleIn(stays: readonly StayRecord[], bags: readonly Point[]): Guest[] {
    const { world, events } = this;
    const def = world.decorDef(BAG);
    this.next = [];
    const settled = stays.map((stay, i) => {
      const spot = bags[i % bags.length]!;
      const bag = def ? { def, x: Math.round(spot.x), y: Math.round(spot.y) } : null;
      if (bag) world.decor.push(bag);
      return new Guest(world, events, stay, bag, i);
    });
    this.all = [...this.all, ...settled];
    for (const guest of settled) guest.appear();
    return settled;
  }

  /** On est venu le chercher : il ne reste rien de lui, que son séjour. */
  checkOut(guest: Guest): StayRecord {
    const { world } = this;
    const { stay, bag, actor } = guest;
    if (actor) world.removeActor(actor.uid);
    if (bag) world.decor = world.decor.filter((decor) => decor !== bag);
    this.all = this.all.filter((other) => other !== guest);
    this.events.emit('guestChanged', { guest });
    return stay;
  }

  /** Remet en place ceux d'une partie enregistrée. */
  restore(stays: readonly StayRecord[], bags: readonly Point[], isAsleep: boolean): void {
    for (const guest of this.settleIn(structuredClone(stays), bags)) if (isAsleep) guest.tuckIn();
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

  // ── Envies ─────────────────────────────────────────────────────────────────

  update(dt: number): void {
    // Jamais deux fois la même envie en même temps : on ne saurait plus qui porter où.
    for (const guest of this.all) guest.update(dt, this.all.flatMap(({ fancy }) => (fancy ? keyOf(fancy) : [])));
  }

  /** Où porter ceux que l'on tient. */
  get goals(): Point[] {
    return this.all.flatMap(({ goal }) => goal ?? []);
  }

  fancyOf({ uid }: Actor): Fancy | null {
    return this.of(uid)?.fancy ?? null;
  }

  /** Il attend qu'on l'y porte : il n'y va pas tout seul. */
  isLongingFor(actor: Actor, item: string): boolean {
    const fancy = this.fancyOf(actor);
    return fancy?.kind === 'place' && fancy.item === item;
  }

  /** De même, il attend qu'on le mène à ce copain, ou l'inverse. */
  isMissing(a: Actor, b: Actor): boolean {
    const isAfter = (one: Actor, other: Actor): boolean => {
      const fancy = this.fancyOf(one);
      return fancy?.kind === 'friend' && fancy.uid === other.uid;
    };
    return isAfter(a, b) || isAfter(b, a);
  }

  /** Il n'attend que ça : la balle est d'abord pour lui. */
  wantsBall(actor: Actor): boolean {
    return this.fancyOf(actor)?.kind === 'ball';
  }

  /** Lâché tout près de l'objet dont il a envie, il s'y installe d'un bond. */
  seatFor(actor: Actor): Leisure | null {
    const decor = this.of(actor.uid)?.wantedUnder(actor);
    return decor ? reserve(this.world, actor, decor, actor) : null;
  }

  /** Quelqu'un vient d'être reposé, l'un d'eux ou un copain. */
  dropped(actor: Actor): void {
    for (const guest of this.all) guest.dropped(actor);
  }

  petted({ uid }: Actor): void {
    this.of(uid)?.offered('pet');
  }

  played({ uid }: Actor): void {
    this.of(uid)?.offered('ball');
  }
}
