import type { SpriteBank } from '../assets/bank';
import { CHARACTER_INFO, newNature } from '../centre/nature';
import { EventBus } from '../core/events';
import type { GameEvents } from '../core/gameEvents';
import { chance, createUid, distance, randomBetween } from '../core/math';
import { CHARACTERS } from '../core/types';
import type { BiomeDef, BiomeSpecies, CreatureRecord, GameContent, Medal, Point, Rarity, WildGroup, WildRecord } from '../core/types';
import { contentOf } from '../data/biomes';
import type { Diagnostics } from '../data/diagnostics';
import { CLEAN_VIEW, Renderer } from '../render/renderer';
import type { DayClock } from '../world/clock';
import type { Sky } from '../world/sky';
import { World } from '../world/world';
import { Search } from './search';

/** Part de chaque rareté parmi les Pokémon croisés. */
const RARITY_ODDS: Record<Rarity, number> = { common: 62, uncommon: 29, rare: 9, legendary: 0 };
/** Mini-jeux à gagner pour devenir amis. */
export const WINS_NEEDED: Record<Rarity, number> = { common: 1, uncommon: 2, rare: 3, legendary: 5 };
/** Difficulté du premier mini-jeu ; chaque victoire en ajoute un cran. */
const FIRST_DIFFICULTY: Record<Rarity, number> = { common: 1, uncommon: 2, rare: 3, legendary: 4 };
/** Perdre rapproche quand même un peu. */
const CONSOLATION = 10;
export const FULL_TRUST = 100;
/** Les espèces de la nuit se montrent volontiers, le peu de temps qu'elles sont là. */
const NIGHT_BOOST = 2.5;
/** Passé ce délai, les Pokémon avec qui l'on n'avait pas joué ont changé de coin. */
const GROUP_LIFE_MS = 10 * 60_000;
const ARRIVAL_SECONDS: readonly [number, number] = [14, 30];
const ELBOW_ROOM = 70;

/** Une sortie dans un biome : un petit monde à part, le temps de la promenade. */
export class Outing {
  readonly world: World;
  readonly renderer: Renderer;
  /** Vrai pendant un mini-jeu : la forêt retient son souffle. */
  isPaused = false;
  /** Partie de cache-cache en cours sur la carte. */
  search: Search | null = null;
  private readonly wild: WildRecord[] = [];
  private nextArrival = randomBetween(...ARRIVAL_SECONDS);
  private wasNight: boolean;

  constructor(
    readonly biome: BiomeDef,
    private readonly content: GameContent,
    private readonly sprites: SpriteBank,
    events: EventBus<GameEvents>,
    diagnostics: Diagnostics,
    canvas: HTMLCanvasElement,
    /** Heure du ranch : elle continue de passer pendant la promenade. */
    private readonly clock: DayClock,
    /** Ciel du ranch : c'est le même au-dessus du biome. */
    sky: Sky,
    private readonly shinyOdds: World['shinyOdds'],
    group: WildGroup | undefined,
    ambience: boolean,
  ) {
    const bus = new EventBus<GameEvents>();
    bus.on('sound', (sound) => events.emit('sound', sound));
    bus.on('seasonChanged', (change) => events.emit('seasonChanged', change));
    bus.on('weatherComing', (change) => events.emit('weatherComing', change));
    bus.on('weatherChanged', (change) => events.emit('weatherChanged', change));
    this.world = new World(contentOf(content, biome), sprites, bus, diagnostics);
    this.world.ambience = ambience;
    this.world.clock.hour = clock.hour;
    this.world.clock.day = clock.day;
    this.world.sky.configure(content.ranch);
    this.world.sky.enabled = sky.enabled;
    this.world.sky.restore(sky.snapshot(), clock.day);
    this.renderer = new Renderer(canvas, this.world, sprites);
    this.renderer.camera.resize(canvas.width, canvas.height);
    this.renderer.camera.centerOn(biome.place.view);
    this.wasNight = clock.isNight;
    this.settle(group);
  }

  // ── Boucle ─────────────────────────────────────────────────────────────────

  update(dt: number): void {
    this.renderer.camera.update(dt);
    if (this.isPaused) return;
    const { hour, day } = this.world.clock;
    this.world.update(dt);
    if (this.search) {
      // Pendant le jeu, le temps s'arrête : personne n'arrive ni ne va se coucher.
      Object.assign(this.world.clock, { hour, day });
      this.search.update(dt);
      return;
    }
    this.clock.hour = this.world.clock.hour;
    this.clock.day = this.world.clock.day;
    if (this.clock.isNight !== this.wasNight) {
      this.wasNight = this.clock.isNight;
      if (!this.wasNight) this.sendToBed();
      this.nextArrival = Math.min(this.nextArrival, 2);
    }
    this.nextArrival -= dt;
    if (this.nextArrival > 0) return;
    this.nextArrival = randomBetween(...ARRIVAL_SECONDS);
    if (this.world.actors.length < this.biome.population + (this.wasNight ? 2 : 0)) this.arrive(this.draw(), true);
  }

  render(): void {
    this.renderer.draw(CLEAN_VIEW);
  }

  // ── Rencontres ─────────────────────────────────────────────────────────────

  find(uid: string): WildRecord | undefined {
    return this.wild.find(({ creature }) => creature.uid === uid);
  }

  rarityOf(speciesId: string): Rarity {
    return this.biome.species.find(({ id }) => id === speciesId)?.rarity ?? this.content.species.get(speciesId)?.rarity ?? 'common';
  }

  difficultyOf({ creature, wins }: WildRecord): number {
    return FIRST_DIFFICULTY[this.rarityOf(creature.speciesId)] + wins;
  }

  /** Fin d'un mini-jeu : sa confiance grandit, beaucoup s'il est gagné, un peu sinon. */
  reward(encounter: WildRecord, medal: Medal | null): void {
    const { creature } = encounter;
    const needed = WINS_NEEDED[this.rarityOf(creature.speciesId)];
    if (medal) encounter.wins++;
    creature.friendship = Math.min(FULL_TRUST, creature.friendship + (medal ? Math.ceil(FULL_TRUST / needed) : CONSOLATION));
    const actor = this.world.findActor(creature.uid);
    if (actor) this.world.emote(actor, medal ? 'heart' : 'music', medal ? 4 : 2);
  }

  startSearch({ creature }: WildRecord, difficulty: number): void {
    const species = this.content.species.get(creature.speciesId);
    if (species) this.search = new Search(this.world, this.renderer.camera, creature, species, difficulty, (id, pitch, volume) => this.world.playSound(id, pitch, volume));
  }

  endSearch(): void {
    this.search?.end();
    this.search = null;
  }

  /** Tutoriel : un Pokémon attend au centre de la vue, d'humeur à cueillir des baies. */
  awaitPlayer(kind: BiomeSpecies): string | null {
    const position = this.world.terrain.randomWalkable(this.biome.place.view, 20, 90);
    const character = CHARACTERS.find((name) => CHARACTER_INFO[name].game === 'berries');
    const creature = this.arrive(kind, false, { variant: false, ...(position && { position }), ...newNature(character) });
    return creature?.uid ?? null;
  }

  /** Il quitte la forêt pour le ranch. */
  leave(uid: string): void {
    this.world.removeActor(uid);
    const index = this.wild.findIndex(({ creature }) => creature.uid === uid);
    if (index !== -1) this.wild.splice(index, 1);
  }

  snapshot(): WildGroup {
    for (const { record, x, y } of this.world.actors) record.position = { x: Math.round(x), y: Math.round(y) };
    return { wild: this.wild, metAt: Date.now(), isNight: this.wasNight };
  }

  // ── Peuplement ─────────────────────────────────────────────────────────────

  private settle(group: WildGroup | undefined): void {
    const isFresh = group !== undefined && Date.now() - group.metAt < GROUP_LIFE_MS && group.isNight === this.wasNight;
    for (const encounter of group?.wild ?? []) {
      const { creature } = encounter;
      const kind = this.biome.species.find(({ id }) => id === creature.speciesId);
      // Celui avec qui l'on a commencé à jouer attend toujours, même s'il ne se montre que la nuit.
      if (!kind || (!isFresh && creature.friendship === 0)) continue;
      this.wild.push(encounter);
      if (this.isAround(kind)) this.show(creature);
    }
    for (let missing = this.biome.population - this.world.actors.length; missing > 0; missing--) this.arrive(this.draw());
  }

  private isAround({ isNocturnal }: BiomeSpecies): boolean {
    return !isNocturnal || this.wasNight;
  }

  /** Tire une espèce : la rareté d'abord, puis l'une de celles qui sont dehors à cette heure. */
  private draw(): BiomeSpecies | undefined {
    const around = this.biome.species.filter((kind) => this.isAround(kind) && this.content.species.has(kind.id));
    const weights = around.map((kind) => {
      // Le temps qu'il fait et la saison attirent certaines espèces, sans rendre les rares plus courantes.
      const peers = around.filter(({ rarity }) => rarity === kind.rarity).reduce((sum, { id }) => sum + this.appealOf(id), 0);
      // Déjà croisée dans le coin : on préfère varier.
      const isHere = this.world.actors.some(({ record }) => record.speciesId === kind.id);
      return ((RARITY_ODDS[kind.rarity] * this.appealOf(kind.id)) / peers) * (kind.isNocturnal ? NIGHT_BOOST : 1) * (isHere ? 0.25 : 1);
    });
    let luck = Math.random() * weights.reduce((sum, weight) => sum + weight, 0);
    return around.find((_, i) => (luck -= weights[i]!) < 0);
  }

  private appealOf(speciesId: string): number {
    return this.world.sky.appeal(this.content.species.get(speciesId)!);
  }

  private arrive(kind: BiomeSpecies | undefined, isHidden = false, traits: Partial<CreatureRecord> = {}): CreatureRecord | null {
    const species = kind && this.content.species.get(kind.id);
    if (!species) return null;
    const variant = chance(this.shinyOdds(species));
    const creature: CreatureRecord = {
      uid: createUid('w'),
      speciesId: species.id,
      nickname: species.name,
      variant,
      friendship: 0,
      treats: { day: 0, count: 0 },
      energy: randomBetween(0.5, 1),
      ...newNature(),
      location: 'active',
      position: this.freeSpot(isHidden),
      adoptedAt: Date.now(),
      ...traits,
    };
    this.wild.push({ creature, wins: 0 });
    this.show(creature);
    return creature;
  }

  private show(creature: CreatureRecord): void {
    const species = this.content.species.get(creature.speciesId);
    if (species) void this.sprites.whenReady(species, creature.variant);
    creature.position ??= this.freeSpot(false);
    this.world.addActor(creature);
  }

  /** Au petit matin, les espèces de la nuit rentrent dormir. */
  private sendToBed(): void {
    for (const { creature } of [...this.wild]) {
      const kind = this.biome.species.find(({ id }) => id === creature.speciesId);
      if (!kind?.isNocturnal) continue;
      if (creature.friendship > 0) this.world.removeActor(creature.uid);
      else this.leave(creature.uid);
    }
  }

  /** Endroit libre, à l'écart des autres ; `isHidden` : hors de la vue du joueur, pour ne pas surgir sous ses yeux. */
  private freeSpot(isHidden: boolean): Point {
    const { terrain, actors } = this.world;
    const center = { x: terrain.width / 2, y: terrain.height / 2 };
    const view = this.renderer.camera.visibleArea();
    let fallback: Point | null = null;
    for (let attempt = 0; attempt < 60; attempt++) {
      const point = terrain.randomWalkable(center, 0, Math.max(terrain.width, terrain.height) / 2);
      if (!point) continue;
      fallback ??= point;
      if (actors.some((actor) => distance(actor, point) < ELBOW_ROOM)) continue;
      const isInView = point.x > view.x && point.x < view.x + view.width && point.y > view.y && point.y < view.y + view.height + 40;
      if (!isHidden || !isInView) return point;
    }
    return fallback ?? center;
  }
}
