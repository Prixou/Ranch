import { isAvailable, switchState } from '../ai/brain';
import type { SpriteBank } from '../assets/bank';
import type { EventBus } from '../core/events';
import type { GameEvents } from '../core/gameEvents';
import { chance, distance, pick, randomBetween } from '../core/math';
import type { EggRecord, GameContent, Point, SpeciesDef } from '../core/types';
import { ancestry } from '../data/lineage';
import type { Actor } from './actor';
import { stepBody, type Material } from './physics';
import { Egg } from './things';
import type { World } from './world';

const EGG_MATERIAL: Material = { bounce: 0.35, friction: 9, carry: 10 };
/** Distance à laquelle un couple se rejoint pour chercher un œuf. */
const COURTSHIP_RADIUS = 280;
const COURTSHIP_RETRY = 4;
/** Une caresse réchauffe un peu l'œuf, à condition de le laisser tranquille entre deux. */
const PET_WARMTH = 0.03;
const PET_COOLDOWN = 6;
/** Les derniers soubresauts, avant l'éclosion. */
const HATCHING_TIME = 1.8;
const SHAKE_TIME = 0.5;

/** Les œufs : quel couple en trouve un, comment il se réchauffe, et quand il éclot. */
export class Nursery {
  eggs: Egg[] = [];
  private countdown = 0;
  private couple: readonly [Actor, Actor] | null = null;

  constructor(
    private readonly world: World,
    private readonly events: EventBus<GameEvents>,
    private content: GameContent,
    private sprites: SpriteBank,
  ) {
    this.reset();
  }

  configure(content: GameContent, sprites: SpriteBank): void {
    this.content = content;
    this.sprites = sprites;
    const { eggs } = content.items;
    for (const egg of this.eggs) {
      egg.def = eggs.find(({ id }) => id === egg.def.id) ?? eggs[0] ?? egg.def;
      Object.assign(egg, this.world.terrain.nearestWalkable(egg));
    }
  }

  reset(): void {
    this.eggs = [];
    this.couple = null;
    this.countdown = randomBetween(...this.config.everySeconds);
  }

  restore(records: readonly EggRecord[]): void {
    const { eggs } = this.content.items;
    for (const { itemId, x, y, ...rest } of records) {
      const def = eggs.find(({ id }) => id === itemId) ?? eggs[0];
      if (!def) continue;
      this.eggs.push(Object.assign(new Egg(def, this.world.terrain.nearestWalkable({ x, y })), rest));
      const child = this.content.species.get(rest.speciesId);
      if (child) void this.sprites.whenReady(child, rest.variant);
    }
  }

  snapshot(): EggRecord[] {
    return this.eggs.map(({ def, speciesId, variant, parents, warmth, x, y }) => ({ itemId: def.id, speciesId, variant, parents, warmth, x: Math.round(x), y: Math.round(y) }));
  }

  find(id: string | null): Egg | undefined {
    return this.eggs.find((egg) => egg.id === id);
  }

  at(point: Point, tolerance = 4): Egg | null {
    return this.eggs.find((egg) => distance(point, { x: egg.x, y: egg.y - egg.z - 8 }) <= 9 + tolerance) ?? null;
  }

  update(dt: number): void {
    for (const egg of [...this.eggs]) this.incubate(egg, dt);
    this.countdown -= dt;
    if (this.countdown > 0 || !this.config.enabled || this.eggs.length >= this.config.max) return;
    this.countdown = COURTSHIP_RETRY;
    this.matchmake();
  }

  /** Deux amies viennent de finir de papoter : si c'est le couple attendu, un œuf apparaît entre elles. */
  chatEnded(a: Actor, b: Actor): void {
    const { couple } = this;
    if (!couple?.includes(a) || !couple.includes(b)) return;
    this.couple = null;
    this.countdown = randomBetween(...this.config.everySeconds);
    this.lay(a, b);
  }

  lay(a: Actor, b: Actor): Egg | null {
    const { items, species } = this.content;
    // Le petit naît toujours au premier stade de la lignée d'un de ses parents.
    const child = ancestry(species, pick([a, b])!.species.id).at(-1);
    if (items.eggs.length === 0 || !child) return null;
    const egg = new Egg(pick(items.eggs)!, this.world.terrain.nearestWalkable({ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 + 4 }));
    egg.speciesId = child.id;
    egg.variant = chance(this.world.shinyOdds(child) * this.config.shinyBoost);
    egg.parents = [a.uid, b.uid];
    egg.z = 6;
    egg.vz = 170;
    this.eggs.push(egg);
    void this.sprites.whenReady(child, egg.variant);
    for (const parent of [a, b]) this.world.emote(parent, 'heart', 3);
    this.world.playSound('pickup', 0.8);
    this.events.emit('eggFound', { id: egg.id });
    return egg;
  }

  pet(egg: Egg): void {
    this.shake(egg);
    this.world.playSound('pet', 1.5, 0.6);
    if (egg.isHatching || this.world.time - egg.lastPetAt < PET_COOLDOWN) return;
    egg.lastPetAt = this.world.time;
    egg.warmth = Math.min(1, egg.warmth + PET_WARMTH);
    this.world.emoteAt(egg, 20, 'heart');
  }

  broodersOf(egg: Egg): Actor[] {
    return this.world.actors.filter(({ mind }) => mind.state === 'brood' && mind.targetId === egg.id);
  }

  canPair(a: Actor, b: Actor): boolean {
    return this.isReady(a) && this.isReady(b) && this.areCompatible(a.species, b.species);
  }

  private get config() {
    return this.content.ranch.eggs;
  }

  private isReady({ visit, evolvesInto, record, species }: Actor): boolean {
    return !visit && !evolvesInto && species.rarity !== 'legendary' && this.content.species.has(species.id) && record.friendship >= this.config.friendship;
  }

  /** Un type en commun suffit ; sans types, il faut la même espèce. */
  private areCompatible(a: SpeciesDef, b: SpeciesDef): boolean {
    return a.id === b.id || a.types.some((type) => b.types.includes(type));
  }

  private matchmake(): void {
    if (this.content.items.eggs.length === 0) return;
    const ready = this.world.actors.filter((actor) => isAvailable(actor) && this.isReady(actor));
    const couples = ready.flatMap((a, i) =>
      ready
        .slice(i + 1)
        .filter((b) => this.areCompatible(a.species, b.species) && distance(a, b) < COURTSHIP_RADIUS && this.world.terrain.isLineFree(a, b))
        .map((b) => [a, b] as const),
    );
    const couple = couples.length > 0 ? pick(couples) : undefined;
    if (!couple) return;
    const [a, b] = couple;
    switchState(a, this.world, 'socialize', { targetId: b.uid });
    switchState(b, this.world, 'socialize', { targetId: a.uid });
    // Le temps de se rejoindre, puis de discuter un peu.
    const pace = Math.max(20, (a.species.speed + b.species.speed) * 0.8);
    a.mind.duration = b.mind.duration = distance(a, b) / pace + 4;
    a.mind.timer = 0.25;
    b.mind.timer = 0.8;
    this.couple = couple;
  }

  private incubate(egg: Egg, dt: number): void {
    if (!egg.isResting) stepBody(egg, this.world.terrain, dt, EGG_MATERIAL);
    egg.shakeFor = Math.max(0, egg.shakeFor - dt);
    if (egg.isHatching) {
      egg.shakeFor = SHAKE_TIME;
      egg.hatchingFor += dt;
      if (egg.hatchingFor < HATCHING_TIME) return;
      this.eggs = this.eggs.filter((other) => other !== egg);
      this.events.emit('eggHatched', { egg });
      return;
    }
    const isBrooded = this.broodersOf(egg).some(({ mind }) => mind.isSettled);
    egg.warmth = Math.min(1, egg.warmth + (dt / this.config.hatchSeconds) * (isBrooded ? 2 : 1));
    // Plus l'éclosion approche, plus il remue.
    egg.nextShake -= dt;
    if (egg.nextShake <= 0) {
      egg.nextShake = randomBetween(0.8, 1.2) * (9 - egg.warmth * 7.5);
      this.shake(egg);
    }
  }

  private shake(egg: Egg): void {
    egg.shakeFor = SHAKE_TIME;
  }
}
