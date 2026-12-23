import { isAvailable, switchState } from '../ai/brain';
import type { SpriteBank } from '../assets/bank';
import type { EventBus } from '../core/events';
import type { GameEvents } from '../core/gameEvents';
import { chance, createUid, distance, pick, randomBetween } from '../core/math';
import { RARITIES, type Acquaintance, type CreatureRecord, type GameContent, type Point, type Rarity, type SpeciesDef, type VisitRecord } from '../core/types';
import type { Actor } from './actor';
import type { World } from './world';

/** À partir de cette confiance (sur 100), une créature sauvage se laisse caresser. */
export const PETTABLE_TRUST = 40;
export const FULL_TRUST = 100;
/** Une créature sauvage nourrie reste d'autant plus longtemps, en secondes. */
const MEAL_EXTENSION = 45;
/** Premier visiteur après l'ouverture du jeu : assez tôt pour découvrir la mécanique. */
const FIRST_VISIT = [12, 25] as const;
/** Une image qui tarde ne retient pas le visiteur plus longtemps. */
const SPRITE_PATIENCE_MS = 6000;
const ACQUAINTANCES_KEPT = 12;
const RETURN_CHANCE = 0.35;
/** Une espèce encore jamais accueillie a plus de chances de passer. */
const NOVELTY = 4;
/** Attrait d'une heure de la journée pour les espèces qui la préfèrent, et pour les autres. */
const FAVORITE_MOMENT = 3;
const WRONG_MOMENT = 0.1;
/** Longueur du bond qui fait entrer dans l'enclos, en pixels. */
const LEAP = [30, 70] as const;

export interface Visit {
  /** Secondes avant le départ ; ne s'écoulent plus une fois la confiance gagnée. */
  staysFor: number;
  /** Endroit hors de l'enclos d'où elle est venue, et par où elle repartira. */
  entrance: Point;
  nextSignal: number;
  isLeaving: boolean;
  isGone: boolean;
}

export type Moment = 'day' | 'night' | 'any';

/**
 * Les visiteurs sauvages : qui vient, quand et par où. Ils vivent dans l'enclos comme les autres
 * créatures, mais n'appartiennent pas encore au joueur ; leur amitié mesure la confiance gagnée.
 */
export class Visitors {
  /** Dit si le joueur a déjà accueilli cette espèce. */
  isMet: (speciesId: string) => boolean = () => false;
  /** Visiteurs repartis avant d'être apprivoisés : ils reviendront, et se souviendront. */
  acquaintances: Acquaintance[] = [];
  private countdown = randomBetween(...FIRST_VISIT);
  private expected = 0;
  /** Change à chaque partie chargée : un visiteur attendu par l'ancienne n'arrive pas dans la nouvelle. */
  private season = 0;

  constructor(
    private readonly world: World,
    private readonly events: EventBus<GameEvents>,
    private content: GameContent,
    private sprites: SpriteBank,
  ) {}

  configure(content: GameContent, sprites: SpriteBank): void {
    this.content = content;
    this.sprites = sprites;
  }

  reset(): void {
    this.season++;
    this.expected = 0;
    this.acquaintances = [];
    this.countdown = randomBetween(...FIRST_VISIT);
  }

  get actors(): Actor[] {
    return this.world.actors.filter((actor) => actor.visit);
  }

  update(dt: number): void {
    const { config } = this;
    for (const actor of this.actors) this.accompany(actor, dt);
    if (!config.enabled || this.actors.length + this.expected >= config.max) return;
    this.countdown -= dt;
    if (this.countdown > 0) return;
    this.countdown = randomBetween(...config.everySeconds);
    void this.invite();
  }

  /** Fait venir un visiteur, au hasard de l'heure et des raretés si l'espèce n'est pas précisée. */
  async invite(speciesId?: string, variant?: boolean): Promise<Actor | null> {
    const { season, content } = this;
    const friend = speciesId === undefined && chance(RETURN_CHANCE) ? this.recall() : undefined;
    const species = content.species.get(speciesId ?? friend?.speciesId ?? '') ?? this.draw();
    if (!species) return null;
    const isShiny = variant ?? friend?.variant ?? chance(species.variantChance);
    this.expected++;
    if (species.dex !== null) {
      const patience = new Promise((resolve) => setTimeout(resolve, SPRITE_PATIENCE_MS));
      await Promise.race([this.sprites.preloadPokemon(species.dex, isShiny), patience]);
    }
    if (season !== this.season) return null;
    this.expected--;
    const record: CreatureRecord = {
      uid: createUid('v'),
      speciesId: species.id,
      nickname: species.name,
      variant: isShiny,
      friendship: friend?.trust ?? 0,
      hunger: 0.6,
      energy: 0.9,
      location: 'active',
      position: null,
      adoptedAt: Date.now(),
    };
    const shore = this.comesByWater(species) ? this.shoreGate() : null;
    const { entrance, landing } = shore ?? this.woodsGate();
    const actor = this.world.addActor(record);
    Object.assign(actor, { x: entrance.x, y: entrance.y, z: 0 });
    actor.visit = this.newVisit(randomBetween(...this.config.staySeconds), entrance);
    switchState(actor, this.world, 'falling', { slot: landing });
    this.events.emit('visitorArrived', { uid: actor.uid, byWater: shore !== null, isReturning: friend !== undefined });
    return actor;
  }

  /** Remet en place les visiteurs d'une partie enregistrée. */
  restore(visits: readonly VisitRecord[]): void {
    for (const { creature, staysFor } of visits) {
      const actor = this.world.addActor(creature);
      actor.visit = this.newVisit(staysFor, this.woodsGate(actor).entrance);
    }
  }

  snapshot(): VisitRecord[] {
    return this.actors.map(({ record, visit }) => ({ creature: record, staysFor: Math.round(visit!.staysFor) }));
  }

  /** Laisse repartir un visiteur ; il s'en ira dès qu'il aura fini ce qu'il fait. */
  dismiss(actor: Actor): void {
    if (actor.visit) actor.visit.isLeaving = true;
  }

  /** Points de confiance que rapporte une nourriture : les espèces rares sont plus longues à convaincre. */
  feed(actor: Actor, isFavorite: boolean): void {
    if (!actor.visit) return;
    actor.visit.staysFor += MEAL_EXTENSION;
    this.trust(actor, this.config.rarities[actor.species.rarity].trustPerMeal * (isFavorite ? 2 : 1));
  }

  trust(actor: Actor, points: number): void {
    const { record } = actor;
    const before = record.friendship;
    record.friendship = Math.min(FULL_TRUST, before + points);
    if (record.friendship === before) return;
    this.events.emit('friendshipChanged', { uid: actor.uid });
    if (record.friendship === FULL_TRUST) {
      this.world.emote(actor, 'heart', 5);
      this.world.emote(actor, 'music');
      this.events.emit('visitorTrusts', { uid: actor.uid });
    }
  }

  /** Moment où l'espèce sort le plus volontiers ; les types nocturnes l'emportent. */
  momentOf(species: SpeciesDef): Moment {
    const likes = (types: readonly string[]): boolean => species.types.some((type) => types.includes(type));
    if (likes(this.config.nightTypes)) return 'night';
    return likes(this.config.dayTypes) ? 'day' : 'any';
  }

  comesByWater(species: SpeciesDef): boolean {
    return species.types.some((type) => this.config.shoreTypes.includes(type));
  }

  private get config() {
    return this.content.ranch.visitors;
  }

  private newVisit(staysFor: number, entrance: Point): Visit {
    return { staysFor, entrance, nextSignal: 1.5, isLeaving: false, isGone: false };
  }

  /** Un pas de la visite : petits signes pour se faire remarquer, puis départ quand l'heure est venue. */
  private accompany(actor: Actor, dt: number): void {
    const visit = actor.visit!;
    if (visit.isGone) {
      if (actor.record.friendship > 0) this.remember(actor.record);
      this.world.removeActor(actor.uid);
      this.events.emit('visitorLeft', { uid: actor.uid });
      return;
    }
    if (visit.isLeaving) {
      // Interrompu en chemin (carte relue) : il reprend sa route.
      if (isAvailable(actor)) switchState(actor, this.world, 'depart');
      return;
    }
    visit.nextSignal -= dt;
    if (visit.nextSignal <= 0 && !actor.isAloft) {
      visit.nextSignal = randomBetween(7, 13);
      this.world.emote(actor, actor.record.friendship >= FULL_TRUST ? 'heart' : 'surprise');
    }
    if (actor.record.friendship >= FULL_TRUST) return;
    visit.staysFor -= dt;
    if (visit.staysFor <= 0 && isAvailable(actor)) switchState(actor, this.world, 'depart');
  }

  private remember({ speciesId, variant, friendship }: CreatureRecord): void {
    const others = this.acquaintances.filter((known) => known.speciesId !== speciesId || known.variant !== variant);
    this.acquaintances = [...others, { speciesId, variant, trust: friendship }].slice(-ACQUAINTANCES_KEPT);
  }

  private recall(): Acquaintance | undefined {
    const candidates = this.acquaintances.filter(({ speciesId }) => this.content.species.has(speciesId));
    const friend = candidates.length > 0 ? pick(candidates) : undefined;
    if (friend) this.acquaintances = this.acquaintances.filter((known) => known !== friend);
    return friend;
  }

  /** Tire d'abord une rareté, puis une espèce de cette rareté selon l'heure et la nouveauté. */
  private draw(): SpeciesDef | undefined {
    const byRarity = new Map<Rarity, SpeciesDef[]>();
    for (const species of this.content.species.values()) {
      const list = byRarity.get(species.rarity);
      if (list) list.push(species);
      else byRarity.set(species.rarity, [species]);
    }
    const rarity = weighted(RARITIES.filter((name) => byRarity.has(name)), (name) => this.config.rarities[name].chance);
    return rarity && weighted(byRarity.get(rarity)!, (species) => this.appeal(species));
  }

  private appeal(species: SpeciesDef): number {
    const novelty = this.isMet(species.id) ? 1 : NOVELTY;
    // Sans cycle jour et nuit, il fait toujours jour : chaque espèce peut alors venir à toute heure.
    if (!this.world.ambience) return novelty;
    const moment = this.momentOf(species);
    if (moment === 'any') return novelty;
    return novelty * ((moment === 'night') === this.world.clock.isNight ? FAVORITE_MOMENT : WRONG_MOMENT);
  }

  /** Un point d'eau proche de la rive, ou `null` si la carte n'en a pas. */
  private shoreGate(): { entrance: Point; landing: Point } | null {
    const { terrain } = this.world;
    for (let attempt = 0; attempt < 200; attempt++) {
      const entrance = { x: Math.random() * terrain.width, y: Math.random() * terrain.height };
      if (terrain.coverage('water', entrance.x, entrance.y) < 0.6) continue;
      const landing = terrain.nearestWalkable(entrance);
      const gap = distance(entrance, landing);
      if (gap > 12 && gap < LEAP[1]) return { entrance, landing };
    }
    return null;
  }

  /** Un point du bord de l'enclos (le plus proche de `near`, sinon au hasard), et les fourrés juste derrière. */
  private woodsGate(near?: Point): { entrance: Point; landing: Point } {
    const { terrain } = this.world;
    const edge = near ? nearestEdge(near, terrain) : randomEdge(terrain);
    const landing = terrain.nearestWalkable(edge);
    const gap = distance(edge, landing) || 1;
    const leap = randomBetween(...LEAP);
    return { landing, entrance: { x: landing.x + ((edge.x - landing.x) / gap) * leap, y: landing.y + ((edge.y - landing.y) / gap) * leap } };
  }
}

interface Size {
  width: number;
  height: number;
}

function randomEdge({ width, height }: Size): Point {
  // Le tour de la carte déroulé en ligne : chaque côté reçoit des visiteurs à proportion de sa longueur.
  const at = Math.random() * (width + height) * 2;
  if (at < width) return { x: at, y: 0 };
  if (at < width + height) return { x: width, y: at - width };
  if (at < width * 2 + height) return { x: at - width - height, y: height };
  return { x: 0, y: at - width * 2 - height };
}

function nearestEdge({ x, y }: Point, { width, height }: Size): Point {
  const edges: Point[] = [{ x, y: 0 }, { x: width, y }, { x, y: height }, { x: 0, y }];
  return edges.reduce((best, edge) => (distance(edge, { x, y }) < distance(best, { x, y }) ? edge : best));
}

function weighted<Item>(items: readonly Item[], weigh: (item: Item) => number): Item | undefined {
  const weights = items.map(weigh);
  let draw = Math.random() * weights.reduce((sum, weight) => sum + weight, 0);
  for (const [index, weight] of weights.entries()) {
    draw -= weight;
    if (draw < 0) return items[index];
  }
  return undefined;
}
