import { isAvailable, switchState } from '../ai/brain';
import type { EventBus } from '../core/events';
import type { GameEvents } from '../core/gameEvents';
import { chance, distance, pick, randomBetween, weighted } from '../core/math';
import type { DecorDef, GameContent, GiftRecord, Point } from '../core/types';
import type { Actor } from './actor';
import { stepBody, type Material } from './physics';
import { Parcel } from './things';
import type { World } from './world';

const PARCEL_MATERIAL: Material = { bounce: 0.4, friction: 7, carry: 10 };
/** Tout le monde dort ou s'occupe : on réessaie un peu plus tard. */
const RETRY = 5;
/** Un paquet oublié sautille de temps en temps pour se rappeler au joueur. */
const FIDGET: [number, number] = [4, 7];
/** Chance d'un souvenir déjà reçu, quand plus aucun nouveau ne correspond aux types de la créature. */
const DUPLICATE_CHANCE = 0.4;
const MAX_FLYING_BERRIES = 8;

/** Les cadeaux : qui en apporte un, ce qu'il contient, et ce qui se passe quand le joueur l'ouvre. */
export class Gifts {
  parcels: Parcel[] = [];
  /** Dans le bac à sable les baies ne servent pas à grand-chose : place aux souvenirs. */
  prefersSouvenirs = false;
  private countdown = 0;
  private lastGiver = '';

  constructor(
    private readonly world: World,
    private readonly events: EventBus<GameEvents>,
    private content: GameContent,
  ) {
    this.reset();
  }

  configure(content: GameContent): void {
    this.content = content;
    const { gifts } = content.items;
    for (const parcel of this.parcels) {
      parcel.def = gifts.find(({ id }) => id === parcel.def.id) ?? gifts[0] ?? parcel.def;
      if (!parcel.carrierUid) Object.assign(parcel, this.world.terrain.nearestWalkable(parcel));
    }
  }

  reset(): void {
    this.parcels = [];
    this.lastGiver = '';
    this.countdown = randomBetween(...this.config.everySeconds);
  }

  restore(records: readonly GiftRecord[]): void {
    const { gifts } = this.content.items;
    for (const { itemId, x, y, ...rest } of records) {
      // Cadeaux coupés : un paquet jamais ouvert ne reste pas dans l'herbe, mais son contenu n'est pas perdu.
      if (!this.config.enabled) {
        if (rest.souvenir && this.content.items.decorations.has(rest.souvenir)) this.world.garden.receiveSouvenir(rest.souvenir);
        else this.world.garden.receiveBerries(rest.berries);
        continue;
      }
      const def = gifts.find(({ id }) => id === itemId) ?? gifts[0];
      if (def) this.parcels.push(Object.assign(new Parcel(def, this.world.terrain.nearestWalkable({ x, y })), rest));
    }
  }

  snapshot(): GiftRecord[] {
    return this.parcels.map(({ def, giverUid, giverName, berries, souvenir, x, y }) => ({ itemId: def.id, giverUid, giverName, berries, souvenir, x: Math.round(x), y: Math.round(y) }));
  }

  /** Paquet posé sous un point du monde. */
  at(point: Point, tolerance = 4): Parcel | null {
    return this.parcels.find((parcel) => !parcel.carrierUid && distance(point, { x: parcel.x, y: parcel.y - parcel.z - 9 }) <= 10 + tolerance) ?? null;
  }

  update(dt: number): void {
    for (const parcel of this.parcels) this.animate(parcel, dt);
    this.countdown -= dt;
    if (this.countdown > 0 || !this.config.enabled || !this.world.unlocked.has('gifts') || this.parcels.length >= this.config.max) return;
    const giver = this.chooseGiver();
    this.countdown = giver ? randomBetween(...this.config.everySeconds) : RETRY;
    if (giver) this.prepare(giver);
  }

  /** Une créature trouve quelque chose et se met en route vers le joueur. */
  prepare(giver: Actor): Parcel | null {
    const def = pick(this.content.items.gifts);
    if (!def) return null;
    const parcel = new Parcel(def, giver);
    parcel.giverUid = parcel.carrierUid = giver.uid;
    parcel.giverName = giver.record.nickname;
    const souvenir = this.chooseSouvenir(giver);
    if (souvenir) parcel.souvenir = souvenir.id;
    else parcel.berries = Math.round(randomBetween(...this.config.berries));
    this.parcels.push(parcel);
    this.lastGiver = giver.uid;
    switchState(giver, this.world, 'bring', { targetId: parcel.id });
    return parcel;
  }

  /** La créature pose son paquet, arrivée à destination ou interrompue en chemin. */
  putDown(giver: Actor): void {
    const parcel = this.parcels.find(({ carrierUid }) => carrierUid === giver.uid);
    if (!parcel) return;
    parcel.carrierUid = null;
    parcel.vz = 90;
    parcel.vx = giver.direction === 'left' ? -45 : giver.direction === 'right' ? 45 : 0;
    parcel.vy = giver.direction === 'up' ? -30 : 30;
    this.world.playSound('drop', 1.3, 0.6);
    this.events.emit('giftBrought', { parcel });
  }

  open(parcel: Parcel): void {
    const { world, content } = this;
    if (!this.parcels.includes(parcel) || parcel.carrierUid) return;
    this.parcels = this.parcels.filter((other) => other !== parcel);
    const giver = world.findActor(parcel.giverUid);
    const souvenir = parcel.souvenir ? content.items.decorations.get(parcel.souvenir) : undefined;
    // Le souvenir a disparu d'items.json depuis : quelques baies le remplacent.
    const berries = souvenir ? 0 : parcel.berries || Math.round(this.config.berries[1]);
    const isNew = souvenir !== undefined && !world.garden.souvenirs.has(souvenir.id);
    if (souvenir) {
      world.fly(souvenir, parcel, 26, 0);
      world.garden.receiveSouvenir(souvenir.id);
    } else {
      const fruit = world.foodDef(giver?.species.favoriteFood ?? '') ?? content.items.foods[0];
      for (let i = 0; i < Math.min(berries, MAX_FLYING_BERRIES); i++) world.fly(fruit, { x: parcel.x + randomBetween(-12, 12), y: parcel.y }, 14, i);
      world.garden.receiveBerries(berries);
    }
    world.emoteAt(parcel, 18, 'music', 2);
    world.playSound('hatch', 1.25);
    if (giver && !giver.isAloft) {
      world.emote(giver, 'heart', 3);
      if (isAvailable(giver)) switchState(giver, world, 'happy');
    }
    this.events.emit('giftOpened', { parcel, souvenir, berries, isNew });
  }

  /** Souvenirs que les créatures peuvent offrir. */
  get catalogue(): DecorDef[] {
    return [...this.content.items.decorations.values()].filter(({ giftTypes }) => giftTypes.length > 0);
  }

  private get config() {
    return this.content.ranch.gifts;
  }

  /** Plus une créature aime le joueur, plus elle a de chances d'avoir trouvé quelque chose pour lui. */
  private chooseGiver(): Actor | undefined {
    if (this.content.items.gifts.length === 0) return undefined;
    const friends = this.world.actors.filter(
      (actor) => isAvailable(actor) && actor.isResident && !actor.evolvesInto && !actor.isAloft && actor.mind.state !== 'sleep' && actor.species.speed > 0 && actor.record.happiness >= this.config.happiness,
    );
    const others = friends.filter(({ uid }) => uid !== this.lastGiver);
    const candidates = others.length > 0 ? others : friends;
    return weighted(candidates, ({ record }) => record.happiness) ?? candidates[0];
  }

  /** Souvenir assorti aux types de la créature : d'abord ceux que le joueur n'a pas encore. */
  private chooseSouvenir({ species }: Actor): DecorDef | undefined {
    const { souvenirs } = this.world.garden;
    const isExpected = (id: string): boolean => this.parcels.some(({ souvenir }) => souvenir === id);
    // Le tout premier cadeau est toujours un souvenir.
    const isFirst = souvenirs.size === 0 && this.parcels.length === 0;
    if (!isFirst && !this.prefersSouvenirs && !chance(this.config.souvenirChance)) return undefined;
    const matching = this.catalogue.filter(({ giftTypes }) => giftTypes.some((type) => species.types.includes(type)));
    const fresh = matching.filter(({ id }) => !souvenirs.has(id) && !isExpected(id));
    if (fresh.length > 0) return pick(fresh);
    return this.prefersSouvenirs || chance(DUPLICATE_CHANCE) ? pick(matching) : undefined;
  }

  private animate(parcel: Parcel, dt: number): void {
    const { world } = this;
    if (parcel.carrierUid) {
      const carrier = world.findActor(parcel.carrierUid);
      if (carrier) Object.assign(parcel, { x: carrier.x, y: carrier.y, z: world.headHeight(carrier) + carrier.z - 2 });
      else parcel.carrierUid = null;
      return;
    }
    if (!parcel.isResting) {
      stepBody(parcel, world.terrain, dt, PARCEL_MATERIAL);
      return;
    }
    parcel.nextFidget -= dt;
    if (parcel.nextFidget > 0) return;
    parcel.nextFidget = randomBetween(...FIDGET);
    parcel.vz = 85;
  }
}
