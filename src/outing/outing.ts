import type { SpriteBank } from '../assets/bank';
import { newCreature, newNature } from '../centre/nature';
import { EventBus } from '../core/events';
import type { GameEvents } from '../core/gameEvents';
import { chance, createUid, distance, pick, randomBetween, weighted } from '../core/math';
import { RARITIES } from '../core/types';
import type { StallDef, BiomeSpecies, CreatureRecord, GameContent, Habitat, Medal, MinigameId, Point, Rarity, Rect, SpeciesDef, WildGroup, WildRecord } from '../core/types';
import { contentOf } from '../data/biomes';
import type { Reunion } from '../days/friends/reunion';
import { carry } from '../world/expansion';
import type { Diagnostics } from '../data/diagnostics';
import { CLEAN_VIEW, Renderer } from '../render/renderer';
import { Actor } from '../world/actor';
import type { DayClock } from '../world/clock';
import type { Sky } from '../world/sky';
import { FULL_TRUST } from '../world/visitors';
import { World } from '../world/world';
import { Search } from './search';

/** Part de chaque rareté parmi les Pokémon croisés. */
const RARITY_ODDS: Record<Rarity, number> = { common: 80, uncommon: 17, rare: 3, legendary: 0 };
/** Mini-jeux à gagner pour devenir amis. */
export const WINS_NEEDED: Record<Rarity, number> = { common: 1, uncommon: 2, rare: 3, legendary: 5 };
/** Difficulté du premier mini-jeu ; chaque victoire en ajoute un cran. */
const FIRST_DIFFICULTY: Record<Rarity, number> = { common: 1, uncommon: 2, rare: 3, legendary: 4 };
/** Perdre rapproche quand même un peu. */
const CONSOLATION = 10;
/** Les espèces de la nuit se montrent volontiers, le peu de temps qu'elles sont là. */
const NIGHT_BOOST = 2.5;
/** Une place libre est reprise au bout de ce temps, que l'on soit là ou non : revenir sur ses pas ne fait venir personne. */
const ARRIVAL_SECONDS: readonly [number, number] = [14, 30];
/** Au-delà du monde trouvé en arrivant, les suivants se font attendre, et seulement tant que l'on reste. */
const CROWD_SECONDS: readonly [number, number] = [60, 120];
const MINUTE = 60_000;
/** Un Pokémon reste de 20 à 30 minutes, en temps réel, que l'on soit là ou non. */
const STAY_MS: readonly [number, number] = [20 * MINUTE, 30 * MINUTE];
/** Celui que l'on découvre en arrivant, ou avec qui l'on vient de jouer, ne part pas avant 5 minutes. */
const GRACE_MS = 5 * MINUTE;
/** Au-delà, une absence plus longue ne change plus rien : tout le monde s'est déjà renouvelé. */
const MAX_CATCH_UP_MS = 120 * MINUTE;
const ELBOW_ROOM = 70;
/** Nouveaux venus que l'on découvre au moins quand un lieu vient de grandir. */
const NEWCOMERS = 4;
/** Pour revoir une rencontre : un bel après-midi d'été. */
const FINE_DAY = { hour: 14, season: 'summer', weather: 'clear', remaining: 1e6 };

/** Une sortie dans un biome : un petit monde à part, le temps de la promenade. */
export class Outing {
  readonly world: World;
  readonly renderer: Renderer;
  /** Vrai pendant un mini-jeu : la forêt retient son souffle, seule l'heure continue de tourner. */
  isPaused = false;
  /** Partie de cache-cache en cours sur la carte. */
  search: Search | null = null;
  /** Un ami de papi et sa famille, si on les croise ici aujourd'hui. */
  reunion: Reunion | null = null;
  private readonly wild: WildRecord[] = [];
  private nextArrival: number;
  /** Combien de Pokémon peuplent le biome à cette visite, avant que d'autres ne s'y ajoutent. */
  private readonly crowd: number;
  private wasNight: boolean;
  /** Pokémon du tutoriel : il ne s'en va pas. */
  private guest: string | null = null;
  /** Qui tient la boutique, s'il y en a une ici. */
  shopkeeper: Actor | null = null;

  constructor(
    readonly biome: Habitat,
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
    /** Pour revoir une rencontre : un beau jour, personne à apprivoiser, et rien ne change dans la partie. */
    readonly isTrial = false,
  ) {
    const bus = new EventBus<GameEvents>();
    bus.on('sound', (sound) => events.emit('sound', sound));
    bus.on('seasonChanged', (change) => events.emit('seasonChanged', change));
    bus.on('weatherComing', (change) => events.emit('weatherComing', change));
    bus.on('weatherChanged', (change) => events.emit('weatherChanged', change));
    this.world = new World(contentOf(content, biome), sprites, bus, diagnostics);
    this.world.ambience = ambience;
    this.world.marine = new Set(biome.species.filter(({ isMarine }) => isMarine).map(({ id }) => id));
    this.world.clock.hour = isTrial ? FINE_DAY.hour : clock.hour;
    this.world.clock.day = clock.day;
    this.world.sky.configure(content.ranch, biome.place.climate);
    this.world.sky.enabled = sky.enabled;
    this.world.sky.restore(isTrial ? { ...sky.snapshot(), ...FINE_DAY, since: clock.day } : sky.snapshot(), clock.day);
    sprites.season = this.world.sky.season?.id ?? null;
    this.renderer = new Renderer(canvas, this.world, sprites);
    this.renderer.camera.resize(canvas.width, canvas.height);
    this.renderer.camera.centerOn(biome.place.view);
    this.wasNight = clock.isNight;
    this.crowd = Math.floor(randomBetween(biome.population.min, biome.population.max + 1));
    for (const attraction of biome.attractions) this.installHost(attraction);
    if (biome.shop) this.shopkeeper = this.installHost(biome.shop);
    if (!isTrial) this.settle(group);
    this.invite();
    this.nextArrival = randomBetween(...this.pace);
  }

  // ── Boucle ─────────────────────────────────────────────────────────────────

  update(dt: number): void {
    this.renderer.camera.update(dt);
    // L'heure tourne aussi pendant qu'on joue, mais personne n'arrive ni ne va se coucher.
    if (this.isPaused) this.world.clock.advance(dt);
    else this.world.update(dt);
    if (!this.isTrial) {
      this.clock.hour = this.world.clock.hour;
      this.clock.day = this.world.clock.day;
    }
    if (this.isPaused) return;
    this.reunion?.update(dt, this.search === null);
    if (this.search) {
      this.search.update(dt);
      return;
    }
    if (this.isTrial) return;
    if (this.clock.isNight !== this.wasNight) {
      this.wasNight = this.clock.isNight;
      if (!this.wasNight) this.sendToBed();
      this.nextArrival = Math.min(this.nextArrival, 2);
    }
    this.sendAway();
    // Une place vient de se libérer : pas la peine d'attendre autant.
    this.nextArrival = Math.min(this.nextArrival, this.pace[1]) - dt;
    if (this.nextArrival > 0) return;
    if (this.world.actors.length < this.biome.population.limit) this.arrive(this.draw(), { isHidden: true });
    this.nextArrival = randomBetween(...this.pace);
  }

  render(): void {
    this.renderer.draw(CLEAN_VIEW);
  }

  // ── Rencontres ─────────────────────────────────────────────────────────────

  find(uid: string): WildRecord | undefined {
    return this.wild.find(({ creature }) => creature.uid === uid);
  }

  /** Celui qui tient cette attraction. */
  hostOf(game: MinigameId): Actor | undefined {
    return this.world.hosts.find(({ wish }) => wish === game);
  }

  /** Celui que l'on touche en ce point ; toucher un stand vaut toucher son hôte. */
  actorAt(point: Point, tolerance: number): Actor | null {
    if (this.isTrial) return null;
    const { world, sprites, biome } = this;
    const actor = world.actorAt(point, tolerance);
    if (actor) return actor;
    const stand = world.decor.filter(({ def, x, y }) => {
      const { frameWidth, frameHeight } = sprites.item(def);
      return [biome.shop, ...biome.attractions].some((attraction) => attraction?.stand === def.id) && Math.abs(point.x - x) < (frameWidth * def.scale) / 2 && point.y < y && point.y > y - frameHeight * def.scale;
    }).sort((a, b) => b.y - a.y)[0];
    if (stand && stand.def.id === biome.shop?.stand) return this.shopkeeper;
    const game = biome.attractions.find((attraction) => stand?.def.id === attraction.stand)?.game;
    return (game && this.hostOf(game)) ?? null;
  }

  /** Un promeneur que l'on salue : rien à gagner, juste le plaisir. */
  greet(uid: string): void {
    const actor = this.world.findActor(uid);
    if (!actor) return;
    this.world.emote(actor, chance(0.6) ? 'heart' : 'music', 3);
    this.world.playSound('pet');
  }

  /** Attraction que tient ce Pokémon ; `null` si c'est un simple habitant. */
  attractionOf(uid: string): MinigameId | null {
    return this.world.hosts.find((host) => host.uid === uid)?.wish ?? null;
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
    encounter.leavesAt = Math.max(encounter.leavesAt, Date.now() + GRACE_MS);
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
    const creature = this.arrive(kind, {}, { variant: false, ...(position && { position }), ...newNature('greedy') });
    this.guest = creature?.uid ?? null;
    return this.guest;
  }

  /** Un coin est pris par une scène : personne n'y passe, et ceux qui s'y trouvaient sont déjà plus loin. `star` : pas de promeneur qui ressemble au personnage principal. */
  reserve(area: Rect, star: string): void {
    const { terrain, actors } = this.world;
    for (const { uid, record } of [...actors]) if (record.speciesId === star && this.biome.guests.includes(star)) this.world.removeActor(uid);
    terrain.block([{ shape: 'rect', ...area }]);
    for (const actor of actors) if (!terrain.isWalkable(actor.x, actor.y, this.world.canSwim(actor.species))) Object.assign(actor, this.freeSpot(actor.species, false));
  }

  /** Il quitte la forêt pour le ranch. */
  leave(uid: string): void {
    this.world.removeActor(uid);
    const index = this.wild.findIndex(({ creature }) => creature.uid === uid);
    if (index !== -1) this.wild.splice(index, 1);
  }

  snapshot(): WildGroup {
    for (const { record, x, y } of this.world.actors) record.position = { x: Math.round(x), y: Math.round(y) };
    return { wild: this.wild, metAt: Date.now(), level: this.biome.level };
  }

  // ── Peuplement ─────────────────────────────────────────────────────────────

  /** À la première visite, tout le monde est tiré au sort ; ensuite on retrouve les mêmes, sauf ceux dont l'heure de partir est passée. */
  private settle(group: WildGroup | undefined): void {
    const now = Date.now();
    if (!group) {
      // Ils ne sont pas tous arrivés à l'instant : leurs départs s'étalent.
      for (let i = 0; i < this.crowd; i++) this.arrive(this.draw(), { leavesAt: now + Math.max(GRACE_MS, Math.random() * STAY_MS[1]) });
      return;
    }
    /** Moment où chaque place s'est libérée. */
    const freedAt: number[] = [];
    const { expansions, tileSize } = this.biome.place;
    for (const encounter of group.wild) {
      const { creature } = encounter;
      const kind = this.biome.species.find(({ id }) => id === creature.speciesId);
      // Avant que chacun ait son heure de départ : on en tire une.
      encounter.leavesAt ||= group.metAt + Math.random() * STAY_MS[1];
      if (encounter.leavesAt <= now) freedAt.push(Math.max(encounter.leavesAt, group.metAt));
      // Celui avec qui l'on a commencé à jouer reste dans le coin, même s'il ne se montre que la nuit.
      else if (kind && (this.isAround(kind) || creature.friendship > 0)) {
        // La carte a pu grandir depuis : il suit le terrain.
        if (creature.position) creature.position = carry(creature.position, expansions.slice(group.level - 1, this.biome.level - 1), tileSize);
        this.wild.push(encounter);
        if (this.isAround(kind) && this.world.actors.length < this.biome.population.limit) this.show(creature);
      }
    }
    const free = Math.max(0, this.crowd - this.world.actors.length);
    if (group.level < this.biome.level) {
      // Le lieu vient de grandir : de nouvelles espèces s'y sont déjà installées.
      for (let i = 0; i < Math.max(NEWCOMERS, free); i++) this.arrive(this.draw(this.biome.level), { leavesAt: now + Math.max(GRACE_MS, Math.random() * STAY_MS[1]) });
      return;
    }
    while (freedAt.length < free) freedAt.push(group.metAt);
    for (const since of freedAt.slice(0, free)) {
      const leavesAt = this.replay(since, now);
      if (leavesAt !== null) this.arrive(this.draw(), { leavesAt: Math.max(leavesAt, now + GRACE_MS) });
    }
  }

  /** Les promeneurs d'un lieu où personne n'est à apprivoiser : d'autres à chaque visite. */
  private invite(): void {
    const names = [...this.biome.guests];
    for (let i = 0; i < this.crowd && names.length > 0; i++) {
      const id = pick(names)!;
      names.splice(names.indexOf(id), 1);
      const species = this.content.species.get(id);
      if (species) this.show(newCreature({ uid: createUid('g'), speciesId: id, nickname: species.name, energy: randomBetween(0.6, 1), position: this.freeSpot(species, false) }));
    }
  }

  /** Ce qu'est devenue une place libre depuis `since` : heure de départ de celui qui l'occupe, ou `null` si elle est encore vide. */
  private replay(since: number, now: number): number | null {
    let time = Math.max(since, now - MAX_CATCH_UP_MS) + randomBetween(...ARRIVAL_SECONDS) * 1000;
    if (time > now) return null;
    while (time <= now) time += randomBetween(...STAY_MS);
    return time;
  }

  /** Ceux dont l'heure est venue changent de coin, hors de la vue du joueur. */
  private sendAway(): void {
    const view = this.renderer.camera.visibleArea();
    const isSeen = ({ x, y }: Point): boolean => x > view.x - 40 && x < view.x + view.width + 40 && y > view.y - 40 && y < view.y + view.height + 60;
    for (const { creature, leavesAt } of [...this.wild]) {
      const actor = this.world.findActor(creature.uid);
      if (leavesAt <= Date.now() && creature.uid !== this.guest && !(actor && isSeen(actor))) this.leave(creature.uid);
    }
  }

  /** Secondes d'ici à la prochaine arrivée. */
  private get pace(): readonly [number, number] {
    return this.world.actors.length < this.crowd ? ARRIVAL_SECONDS : CROWD_SECONDS;
  }

  private isAround({ isNocturnal }: BiomeSpecies): boolean {
    return !isNocturnal || this.wasNight;
  }

  /** Tire une rareté, puis l'une de ses espèces dehors à cette heure : ni l'heure, ni le temps qu'il fait, ni les doublons ne changent la part des rares. `since` : seulement celles arrivées à ce niveau du lieu. */
  private draw(since = 1): BiomeSpecies | undefined {
    const around = this.biome.species.filter((kind) => kind.level >= since && this.isAround(kind) && this.content.species.has(kind.id));
    const rarity = weighted(RARITIES.filter((name) => around.some((kind) => kind.rarity === name)), (name) => RARITY_ODDS[name]);
    // Déjà croisée dans le coin : on préfère varier.
    const isHere = ({ id }: BiomeSpecies): boolean => this.world.actors.some(({ record }) => record.speciesId === id);
    return weighted(around.filter((kind) => kind.rarity === rarity), (kind) => this.appealOf(kind.id) * (kind.isNocturnal ? NIGHT_BOOST : 1) * (isHere(kind) ? 0.25 : 1));
  }

  /** Il reste à sa place, attendant qu'on vienne jouer : ce n'est pas un sauvage à apprivoiser. */
  private installHost({ game, host, x, y }: StallDef & { game?: MinigameId }): Actor | null {
    const species = this.content.species.get(host);
    if (!species) return null;
    void this.sprites.whenReady(species, false);
    const record = newCreature({ uid: createUid('h'), speciesId: host, nickname: species.name, position: { x, y } });
    const keeper = Object.assign(new Actor(record, species), { x, y, wish: game ?? null });
    this.world.hosts.push(keeper);
    return keeper;
  }

  private appealOf(speciesId: string): number {
    return this.world.sky.appeal(this.content.species.get(speciesId)!);
  }

  private arrive(kind: BiomeSpecies | undefined, { isHidden = false, leavesAt = Date.now() + randomBetween(...STAY_MS) }: { isHidden?: boolean; leavesAt?: number } = {}, traits: Partial<CreatureRecord> = {}): CreatureRecord | null {
    const species = kind && this.content.species.get(kind.id);
    if (!species) return null;
    const creature = newCreature({
      uid: createUid('w'),
      speciesId: species.id,
      nickname: species.name,
      variant: chance(this.shinyOdds(species)),
      energy: randomBetween(0.5, 1),
      position: this.freeSpot(species, isHidden),
      ...traits,
    });
    this.wild.push({ creature, wins: 0, leavesAt });
    this.show(creature);
    return creature;
  }

  private show(creature: CreatureRecord): void {
    const species = this.content.species.get(creature.speciesId);
    if (species) void this.sprites.whenReady(species, creature.variant);
    if (species) creature.position ??= this.freeSpot(species, false);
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
  private freeSpot(species: SpeciesDef, isHidden: boolean): Point {
    const { terrain, actors } = this.world;
    const center = { x: terrain.width / 2, y: terrain.height / 2 };
    const view = this.renderer.camera.visibleArea();
    let fallback: Point | null = null;
    for (let attempt = 0; attempt < 60; attempt++) {
      const point = terrain.randomWalkable(center, 0, Math.max(terrain.width, terrain.height) / 2, this.world.canSwim(species));
      if (!point || !this.world.isAtEase(species, point)) continue;
      fallback ??= point;
      if (actors.some((actor) => distance(actor, point) < ELBOW_ROOM)) continue;
      const isInView = point.x > view.x && point.x < view.x + view.width && point.y > view.y && point.y < view.y + view.height + 40;
      if (!isHidden || !isInView) return point;
    }
    return fallback ?? center;
  }
}
