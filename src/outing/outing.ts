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

/** Part de chaque rareté parmi les animaux croisés. */
const RARITY_ODDS: Record<Rarity, number> = { common: 80, uncommon: 17, rare: 3 };
/** Mini-jeux à gagner pour devenir amis. */
export const WINS_NEEDED: Record<Rarity, number> = { common: 1, uncommon: 2, rare: 3 };
/** Difficulté du premier mini-jeu ; chaque victoire en ajoute un cran. */
const FIRST_DIFFICULTY: Record<Rarity, number> = { common: 1, uncommon: 2, rare: 3 };
/** Perdre rapproche quand même un peu. */
const CONSOLATION = 10;
/** Les espèces de la nuit se montrent volontiers, le peu de temps qu'elles sont là. */
const NIGHT_BOOST = 2.5;
/** Chaque semblable déjà dehors divise par quatre les chances d'en voir venir un autre. */
const REPEAT = 0.25;
/** Une place libre est reprise au bout de ce temps, que l'on soit là ou non : revenir sur ses pas ne fait venir personne. */
const ARRIVAL_SECONDS: readonly [number, number] = [14, 30];
/** Au-delà du monde trouvé en arrivant, les suivants se font attendre, et seulement tant que l'on reste. */
const CROWD_SECONDS: readonly [number, number] = [60, 120];
const MINUTE = 60_000;
/** Un animal reste de 20 à 30 minutes, en temps réel, que l'on soit là ou non. */
const STAY_MS: readonly [number, number] = [20 * MINUTE, 30 * MINUTE];
/** Celui que l'on découvre en arrivant, ou avec qui l'on vient de jouer, ne part pas avant 5 minutes. */
const GRACE_MS = 5 * MINUTE;
/** Au-delà, une absence plus longue ne change plus rien : tout le monde s'est déjà renouvelé. */
const MAX_CATCH_UP_MS = 120 * MINUTE;
const ELBOW_ROOM = 70;
/** On compare quelques endroits libres, et l'on garde le plus tranquille : personne ne s'entasse, aucun coin ne reste vide. */
const PLACES_TRIED = 5;
/** Part des arrivées qui se font à deux : des inséparables, à une place l'un de l'autre. */
const PAIR_ODDS = 0.12;
const BESIDE = [24, 44] as const;
/** Souvent, deux inséparables se ressemblent : la même espèce, ou la même allure (`ALIKE` traits en commun). */
const KINSHIP = { twin: 3, alike: 1.5, other: 0.25 } as const;
const ALIKE = 2;
/** De temps en temps, un petit cœur entre deux inséparables, s'ils sont côte à côte. */
const TENDER_SECONDS: readonly [number, number] = [2.5, 5];
const TENDER_REACH = 80;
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
  /** Combien d'animaux peuplent le biome à cette visite, avant que d'autres ne s'y ajoutent. */
  private readonly crowd: number;
  private wasNight: boolean;
  private nextTender = TENDER_SECONDS[0];
  /** L'animal du tutoriel : il ne s'en va pas. */
  private guest: string | null = null;
  /** Le champion du lieu, sur son estrade. */
  champion: Actor | null = null;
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
    private readonly chromaOdds: World['chromaOdds'],
    group: WildGroup | undefined,
    ambience: boolean,
    /** Pour revoir une rencontre : un beau jour, personne à apprivoiser, et rien ne change dans la partie. */
    readonly isTrial = false,
    /** Des inséparables se promènent parfois ici. */
    private readonly hasPairs = false,
  ) {
    const bus = new EventBus<GameEvents>();
    bus.on('sound', (sound) => events.emit('sound', sound));
    bus.on('seasonChanged', (change) => events.emit('seasonChanged', change));
    bus.on('weatherComing', (change) => events.emit('weatherComing', change));
    bus.on('weatherChanged', (change) => events.emit('weatherChanged', change));
    this.world = new World(contentOf(content, biome), sprites, bus, diagnostics);
    this.world.ambience = ambience;
    this.world.partnerOf = ({ uid }) => this.world.findActor(this.find(uid)?.mate ?? null);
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
    const { champion } = biome;
    if (champion) this.champion = this.installHost({ host: champion.host, stand: null, x: champion.x, y: champion.y + 1 }, champion.up + 1);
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
    this.nextTender -= dt;
    if (this.nextTender <= 0) this.showTenderness();
    // Une place vient de se libérer : pas la peine d'attendre autant.
    this.nextArrival = Math.min(this.nextArrival, this.pace[1]) - dt;
    if (this.nextArrival > 0) return;
    if (this.world.actors.length < this.biome.population.limit) this.comeBy(this.draw(), { isHidden: true });
    this.nextArrival = randomBetween(...this.pace);
  }

  render(): void {
    this.renderer.draw(CLEAN_VIEW);
  }

  // ── Rencontres ─────────────────────────────────────────────────────────────

  find(uid: string): WildRecord | undefined {
    return this.wild.find(({ creature }) => creature.uid === uid);
  }

  /** Lui, et son inséparable s'il en a un : toujours dans le même ordre, quel que soit celui que l'on aborde. */
  pairOf(encounter: WildRecord): WildRecord[] {
    const mate = encounter.mate === undefined ? undefined : this.find(encounter.mate);
    return mate ? [encounter, mate].sort((a, b) => (a.creature.uid < b.creature.uid ? -1 : 1)) : [encounter];
  }

  /** Celui qui tient cette attraction. */
  hostOf(game: MinigameId): Actor | undefined {
    if (this.champion && game === this.biome.champion?.game) return this.champion;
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
      return [biome.shop, biome.champion, ...biome.attractions].some((attraction) => attraction?.stand === def.id) && Math.abs(point.x - x) < (frameWidth * def.scale) / 2 && point.y < y && point.y > y - frameHeight * def.scale;
    }).sort((a, b) => b.y - a.y)[0];
    if (stand && stand.def.id === biome.shop?.stand) return this.shopkeeper;
    if (stand && stand.def.id === biome.champion?.stand) return this.champion;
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

  /** Attraction que tient cet animal ; `null` si c'est un simple habitant. */
  attractionOf(uid: string): MinigameId | null {
    if (uid === this.champion?.uid) return this.biome.champion!.game;
    return this.world.hosts.find((host) => host.uid === uid)?.wish ?? null;
  }

  rarityOf(speciesId: string): Rarity {
    return this.biome.species.find(({ id }) => id === speciesId)?.rarity ?? this.content.species.get(speciesId)?.rarity ?? 'common';
  }

  difficultyOf({ creature, wins }: WildRecord): number {
    return FIRST_DIFFICULTY[this.rarityOf(creature.speciesId)] + wins;
  }

  /** Fin d'un mini-jeu : sa confiance grandit, beaucoup s'il est gagné, un peu sinon ; celle de son inséparable aussi. */
  reward(encounter: WildRecord, medal: Medal | null): void {
    for (const one of this.pairOf(encounter)) this.rewardOne(one, medal);
  }

  private rewardOne(encounter: WildRecord, medal: Medal | null): void {
    const { creature } = encounter;
    const needed = WINS_NEEDED[this.rarityOf(creature.speciesId)];
    if (medal) encounter.wins++;
    encounter.leavesAt = Math.max(encounter.leavesAt, Date.now() + GRACE_MS);
    creature.friendship = Math.min(FULL_TRUST, creature.friendship + (medal ? Math.ceil(FULL_TRUST / needed) : CONSOLATION));
    const actor = this.world.findActor(creature.uid);
    if (actor) this.world.emote(actor, medal ? 'heart' : 'music', medal ? 4 : 2);
  }

  startSearch(party: readonly WildRecord[], difficulty: number): void {
    const hiders = party.map(({ creature }) => ({ record: creature, species: this.content.species.get(creature.speciesId)! }));
    if (hiders.length > 0) this.search = new Search(this.world, this.renderer.camera, hiders, difficulty, (id, pitch, volume) => this.world.playSound(id, pitch, volume));
  }

  endSearch(): void {
    this.search?.end();
    this.search = null;
  }

  /** Tutoriel : un animal attend au centre de la vue, d'humeur à cueillir des baies. */
  awaitPlayer(kind: BiomeSpecies): string | null {
    const position = this.world.terrain.randomWalkable(this.biome.place.view, 20, 90);
    const encounter = this.arrive(kind, {}, { variant: false, ...(position && { position }), ...newNature('greedy') });
    this.guest = encounter?.creature.uid ?? null;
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
      for (let i = 0; i < this.crowd && this.world.actors.length < this.crowd; i++) this.comeBy(this.draw(), { leavesAt: now + Math.max(GRACE_MS, Math.random() * STAY_MS[1]) });
      this.ensurePair(now);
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
    // L'un des deux n'est plus là : l'autre se promène seul.
    for (const encounter of this.wild) if (encounter.mate !== undefined && !this.find(encounter.mate)) delete encounter.mate;
    const free = Math.max(0, this.crowd - this.world.actors.length);
    if (group.level < this.biome.level) {
      // Le lieu vient de grandir : de nouvelles espèces s'y sont déjà installées.
      for (let i = 0; i < Math.max(NEWCOMERS, free); i++) this.comeBy(this.draw(this.biome.level), { leavesAt: now + Math.max(GRACE_MS, Math.random() * STAY_MS[1]) });
      this.ensurePair(now);
      return;
    }
    while (freedAt.length < free) freedAt.push(group.metAt);
    for (const since of freedAt.slice(0, free)) {
      const leavesAt = this.replay(since, now);
      if (leavesAt !== null) this.comeBy(this.draw(), { leavesAt: Math.max(leavesAt, now + GRACE_MS) });
    }
    if (now - group.metAt > STAY_MS[0]) this.ensurePair(now);
  }

  /** Quand on ne revient pas tout juste, il y a toujours deux inséparables quelque part. */
  private ensurePair(now: number): void {
    if (this.wild.every(({ mate }) => mate === undefined)) this.comeBy(this.draw(), { leavesAt: now + STAY_MS[0] }, 1);
  }

  /** Quelqu'un arrive, et parfois son inséparable avec lui. */
  private comeBy(kind: BiomeSpecies | undefined, arrival: { isHidden?: boolean; leavesAt?: number }, odds = PAIR_ODDS): void {
    const first = this.arrive(kind, arrival);
    if (!first || !kind || !this.hasPairs || !chance(odds)) return;
    const mate = this.mateFor(kind);
    const swims = this.world.canSwim(this.content.species.get(kind.id)!);
    const position = this.world.terrain.randomWalkable(first.creature.position!, ...BESIDE, swims);
    const second = mate && position && this.arrive(mate, { leavesAt: first.leavesAt }, { position });
    if (!second) return;
    first.mate = second.creature.uid;
    second.mate = first.creature.uid;
  }

  /** De quoi faire la paire : la même rareté, les mêmes heures, le même terrain ; et de préférence quelqu'un qui lui ressemble. */
  private mateFor(kind: BiomeSpecies): BiomeSpecies | undefined {
    const { species: all } = this.content;
    const own = all.get(kind.id)!;
    if (own.speed === 0) return undefined;
    const isMatch = (other: BiomeSpecies): boolean => {
      const species = all.get(other.id);
      return species !== undefined && species.speed > 0 && other.rarity === kind.rarity && other.isNocturnal === kind.isNocturnal && other.isMarine === kind.isMarine && this.world.canSwim(species) === this.world.canSwim(own);
    };
    return weighted(this.biome.species.filter(isMatch), ({ id }) => (id === kind.id ? KINSHIP.twin : all.get(id)!.traits.filter((trait) => own.traits.includes(trait)).length >= ALIKE ? KINSHIP.alike : KINSHIP.other));
  }

  /** Deux inséparables se regardent, et un cœur s'envole : on les reconnaît de loin. */
  private showTenderness(): void {
    const { world, renderer } = this;
    this.nextTender = randomBetween(...TENDER_SECONDS);
    const view = renderer.camera.visibleArea();
    const isInView = ({ x, y }: Point): boolean => x > view.x && x < view.x + view.width && y > view.y && y < view.y + view.height;
    const actor = pick(world.actors.filter((one) => {
      const partner = world.partnerOf(one);
      return partner !== undefined && isInView(one) && distance(one, partner) < TENDER_REACH && [one, partner].every(({ mind }) => mind.state === 'idle');
    }));
    const partner = actor && world.partnerOf(actor);
    if (!actor || !partner) return;
    actor.face(partner);
    partner.face(actor);
    world.emote(actor, 'heart');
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
    for (const encounter of [...this.wild]) {
      if (encounter.leavesAt > Date.now() || encounter.creature.uid === this.guest) continue;
      const pair = this.pairOf(encounter).map(({ creature }) => creature.uid);
      const isWatched = pair.some((uid) => {
        const actor = this.world.findActor(uid);
        return actor !== undefined && isSeen(actor);
      });
      if (!isWatched) for (const uid of pair) this.leave(uid);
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
    const [found, missing] = [true, false].map((isFound) => RARITIES.filter((name) => around.some((kind) => kind.rarity === name) === isFound)) as [Rarity[], Rarity[]];
    // Personne de commun parmi les nouveaux venus : les peu communs prennent sa part, pas les rares.
    const spare = missing.reduce((sum, name) => sum + RARITY_ODDS[name], 0);
    const rarity = weighted(found, (name) => RARITY_ODDS[name] + (name === found[0] ? spare : 0));
    // Déjà croisée dans le coin : on préfère varier, et d'autant plus qu'il y en a beaucoup.
    const present = ({ id }: BiomeSpecies): number => this.world.actors.filter(({ record }) => record.speciesId === id).length;
    return weighted(around.filter((kind) => kind.rarity === rarity), (kind) => this.appealOf(kind.id) * (kind.isNocturnal ? NIGHT_BOOST : 1) * REPEAT ** present(kind));
  }

  /** Il reste à sa place, attendant qu'on vienne jouer : ce n'est pas un sauvage à apprivoiser. */
  private installHost({ game, host, x, y }: StallDef & { game?: MinigameId }, up = 0): Actor | null {
    const species = this.content.species.get(host);
    if (!species) return null;
    void this.sprites.whenReady(species, false);
    const record = newCreature({ uid: createUid('h'), speciesId: host, nickname: species.name, position: { x, y } });
    const keeper = Object.assign(new Actor(record, species), { x, y, wish: game ?? null, ...(up > 0 && { z: up, perch: up }) });
    this.world.hosts.push(keeper);
    return keeper;
  }

  private appealOf(speciesId: string): number {
    return this.world.sky.appeal(this.content.species.get(speciesId)!);
  }

  private arrive(kind: BiomeSpecies | undefined, { isHidden = false, leavesAt = Date.now() + randomBetween(...STAY_MS) }: { isHidden?: boolean; leavesAt?: number } = {}, traits: Partial<CreatureRecord> = {}): WildRecord | null {
    const species = kind && this.content.species.get(kind.id);
    if (!species) return null;
    const creature = newCreature({
      uid: createUid('w'),
      speciesId: species.id,
      nickname: species.name,
      variant: chance(this.chromaOdds(species)),
      energy: randomBetween(0.5, 1),
      position: this.freeSpot(species, isHidden),
      ...traits,
    });
    const encounter: WildRecord = { creature, wins: 0, leavesAt };
    this.wild.push(encounter);
    this.show(creature);
    return encounter;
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

  /** Endroit libre, le plus à l'écart possible des autres ; `isHidden` : hors de la vue du joueur, pour ne pas surgir sous ses yeux. */
  private freeSpot(species: SpeciesDef, isHidden: boolean): Point {
    const { terrain, actors } = this.world;
    const center = { x: terrain.width / 2, y: terrain.height / 2 };
    const view = this.renderer.camera.visibleArea();
    let fallback: Point | null = null;
    let best: { point: Point; room: number } | null = null;
    for (let attempt = 0, tried = 0; attempt < 60 && tried < PLACES_TRIED; attempt++) {
      const point = terrain.randomWalkable(center, 0, Math.max(terrain.width, terrain.height) / 2, this.world.canSwim(species));
      if (!point || !this.world.isAtEase(species, point)) continue;
      fallback ??= point;
      const isInView = point.x > view.x && point.x < view.x + view.width && point.y > view.y && point.y < view.y + view.height + 40;
      if (isHidden && isInView) continue;
      tried++;
      const room = Math.min(Infinity, ...actors.map((actor) => distance(actor, point)));
      if (room > ELBOW_ROOM && room > (best?.room ?? 0)) best = { point, room };
    }
    return best?.point ?? fallback ?? center;
  }
}
