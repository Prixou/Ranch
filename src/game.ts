import { isPushable, nudge } from './ai/behaviours/games';
import { Centre, type Adoption } from './centre/centre';
import { grants, matchTogether, type Leaver } from './centre/families';
import { Fair, type Takings } from './centre/fair';
import { JOYS, newCreature } from './centre/nature';
import { AudioManager } from './assets/audio';
import { SpriteBank } from './assets/bank';
import { decodeImage, FEAST_PHOTO, FRONT_PAGE_PHOTO } from './assets/pixels';
import { AssetLoader } from './assets/loader';
import { EventBus } from './core/events';
import type { GameEvents, ToastTone } from './core/gameEvents';
import { chance, createUid, distance, pick } from './core/math';
import { enumerate, plural } from './core/text';
import { DISCOVERIES, FEATURES, MEDALS, RARITIES, type AttractionDef, type BiomeDef, type ChampionDef, type CreatureLocation, type CreatureRecord, type DaysRecord, type DecorDef, type DecorRecord, type DiscoveryId, type ExpansionDef, type Feature, type FoodDef, type GameContent, type GardenRecord, type HomeDef, type Household, type HomeRecord, type Medal, type MinigameId, type OldFriend, type Point, type RanchConfig, type Rarity, type Rect, type RequestRecord, type SeasonTrace, type SpeciesDef, type StayRecord, type ToyDef, type WildRecord, type Wish, type WorksStep } from './core/types';
import { cupOf, isWorthy, winsOver } from './centre/champions';
import { closeUp, frameOf } from './centre/gazette';
import { FEAST_FRAME } from './centre/letters';
import type { Reply } from './centre/letters';
import { contented, COSY, FEATURE_INFO, happinessLimitOf, levelOf, MAX_LEVEL, TOP_REPUTATION } from './centre/reputation';
import { Agenda, NEW_DAYS, type Happening } from './days/agenda';
import { hasLetterForPostman, postmanReads, REPLIED, replyDue } from './days/post';
import { Live } from './days/live';
import { Passersby } from './days/passersby';
import { contentOf, habitatOf } from './data/biomes';
import { loadContent } from './data/content';
import { Diagnostics } from './data/diagnostics';
import { ancestry, evolutionsOf } from './data/lineage';
import { unknownSpecies } from './data/species';
import { MINIGAME_INFO, type Outcome } from './minigames/minigame';
import { House, levelOf as homeLevelOf } from './house/house';
import { OLD_FRIENDS } from './days/friends';
import { isHelped, replyOf, type Friend } from './days/friends/friend';
import { Reunion } from './days/friends/reunion';
import { Outing } from './outing/outing';
import { Renderer, type ViewState } from './render/renderer';
import { Album } from './save/album';
import { Pokedex } from './save/pokedex';
import { Roster } from './save/roster';
import { cleanNickname, createSaveFile, DEFAULT_SETTINGS, parseSaveFile, type SaveFile, type SaveReading, type Settings } from './save/saveFile';
import { SaveStorage } from './save/storage';
import { Backstage } from './secrets/backstage';
import { Carnet } from './secrets/carnet';
import { playStar } from './secrets/favours';
import { ACES } from './secrets/folk';
import { keepsakes, vacant } from './secrets/keepsakes';
import { CONFESSION, leadOfTheDay } from './secrets/news';
import { CLEAN_SHEETS, NIGHTS } from './secrets/hamlet';
import { HOME_SECRETS, PLACE_SECRETS, RANCH_SECRETS } from './secrets/scripts';
import { Stage, type Theatre } from './story/stage';
import { carry, expandRanch, neglect, newLand } from './world/expansion';
import type { Formation } from './world/formation';
import { Actor } from './world/actor';
import { dueFor, isBedtime, praiseFor, ROOMS, type Guest } from './world/guests';
import { findHideout } from './world/hideout';
import { FULL_TRUST } from './world/visitors';
import { turned, type DecorInstance, type Egg } from './world/things';
import { ROWS } from './story/cast';
import { World } from './world/world';

/** Bourses de la partie de test, remplies à chaque enregistrement. */
const TEST_MONEY = 99_999;
const AUTOSAVE_INTERVAL_MS = 10_000;
/** Baies à tendre à un sauvage d'une espèce bien connue pour qu'il vienne sans jouer. */
export const LURE_PRICE = 1;
/** À partir de ce niveau, des inséparables se promènent dans les lieux à explorer : on ne les ramène qu'à deux. */
const PAIRS_FROM = 2;
/** Bonheur que donne une partie d'attraction, selon la médaille. */
const JOY: Record<Medal | 'none', number> = { none: 1, bronze: 2, silver: 3, gold: 5 };
/** En difficile, un ami y prend plus de plaisir. */
const HARD_JOY = 1.5;
/** La boîte aux lettres du portail : cassée avant les travaux, puis vide ou pleine. */
const MAILBOX = { broken: 'mailbox_old', empty: 'mailbox', full: 'mailbox_full' } as const;
/** Ce qui raconte le chantier de l'auberge quand on le touche. */
const WORKS = /^(inn|works)_|_old$|^tree_fallen$/;
/** L'auberge, à toutes ses étapes, puis le centre : c'est là que l'on donne le départ d'un chantier. */
const INN = /^(inn(_old|_started|_almost)?|centre)$/;
/** Son « ! », plus grand que celui d'un Pokémon, se tient sur la pointe du pignon, à cette distance du haut de son image : au-dessus du toit, un petit écran le cacherait. */
const GABLE = { y: 50, size: 1.5 };
/** Fin de matinée : si le facteur n'a croisé personne, le courrier est déjà dans la boîte. */
const NOON = 12;
/** Après autant d'heures réelles d'absence, on retrouve le ranch au matin du jour suivant. */
const ABSENCE = 6;
const MORNING = 7;
/** Les maisons du hameau, et ce que l'on lit en les touchant : personne n'habite encore les deux autres, à l'abandon comme remises à neuf. */
const HAMLET = /^hamlet_(child|tower|thatch|\w+_old|\w+_empty)$/;
const AT_HOME: Readonly<Record<string, string>> = { hamlet_child: 'Chez l’enfant d’à côté et sa mamie', hamlet_tower: 'Chez le lecteur', hamlet_thatch: 'Chez la lavandière' };
const NOBODY = 'Inoccupé pour le moment';
/** Les as de Lucette déjà joués à la fête. */
const ACE_PLAYED = 'ace';
/** Les bagages, de part et d'autre des marches ; un client tout seul pose le sien à droite. */
const BAGS = [-40, 33, 68] as const;
/** La fête des retrouvailles commence un soir, à la tombée du jour, et jamais plus tard que cela. */
const FEAST = { id: 'feast', later: 'feast:later', from: 18.5, until: 22.5 } as const;
/** Papi nous a dit quels amis manquent à son mur. */
const FRAMES = 'papi:frames';
/** Le jour du départ, il arrive qu'un Pokémon se cache : jamais aux premières adoptions, puis une fois à coup sûr, et de temps en temps. */
const HIDEAWAY = { id: 'hideaway', after: 4, every: 3, odds: 0.18 } as const;
/** Chez un ami de papi, le beau temps tient au moins ce nombre de secondes. */
const FINE_SPELL = 600;
/** Marge autour d'elle, en pixels du monde. */
const FINGER = 12;
/** Le temps que prend le ranch pour se fondre dans une autre saison, et en revenir. */
const DISGUISE = 1.8;

/** Ce que fait l'outil Décorer : poser, ranger, ou couper et semer l'herbe. */
export type DecorMode = 'place' | 'tidy' | 'mow' | 'sow';

export type ToolId = 'hand' | 'food' | 'toy' | 'bell' | 'decor';
/**
 * `refused` : le navigateur refuse d'enregistrer (stockage plein ou interdit).
 * `elsewhere` : la partie est ouverte dans un autre onglet, enregistrer ici effacerait ce qui s'y passe.
 */
export type SavingStatus = 'automatic' | 'refused' | 'elsewhere';

/**
 * Façade du jeu : assemble les modules et expose les actions du joueur. L'interface et les
 * outils ne parlent qu'à cette classe et s'abonnent à `events` pour rester à jour.
 */
export class Game {
  readonly view: ViewState = { selectedUid: null, preview: null, inspector: null };
  readonly roster = new Roster();
  readonly pokedex = new Pokedex();
  readonly centre: Centre;
  /** La bourse de la fête foraine. */
  readonly fair: Fair;
  /** Le fil des jours : travaux de l'auberge, visites, courrier. */
  readonly agenda = new Agenda();
  /** Ce que l'on a remarqué, chez les gens et dans chaque lieu. */
  readonly carnet = new Carnet(this);
  /** La visite en cours au ranch, au milieu des Pokémon ; `null` quand tout est calme. */
  live: Live | null = null;
  /** Qui passe sur la route, devant le ranch. */
  private readonly passersby: Passersby;
  /** Ce qui se cache au ranch, et là où l'on se trouve si l'on n'y est pas (src/secrets). */
  private readonly ranchSecrets: Backstage;
  private localSecrets: Backstage | null = null;
  /** Biome où se promène le joueur ; `null` au ranch. */
  outing: Outing | null = null;
  /** Intérieur de la maison ; `null` tant qu'on n'y est pas entré. */
  house: House | null = null;
  /** Ce qu'il en reste quand on en sort : sa taille, ses murs, ses meubles. */
  private home: HomeRecord | null = null;
  private leftRanchAt = 0;
  /** Niveau de chaque lieu, tel que le joueur le connaît. */
  private readonly knownLevels = new Map<string, number>();
  /** Photos du navigateur, communes à toutes les parties. */
  readonly album = new Album();
  readonly world: World;
  readonly renderer: Renderer;
  tool: ToolId = 'hand';
  /** Outil Décorer en mode « Ranger » : un clic reprend l'objet au lieu d'en poser un. */
  decorMode: DecorMode = 'place';
  /** Dernier objet tourné avant d'être posé, et de combien de quarts de tour. */
  private held = { item: '', turn: 0 };
  /** Contenu tel que lu dans les fichiers, avant tout agrandissement. */
  private original: GameContent;
  settings: Settings = { ...DEFAULT_SETTINGS };
  /** Partie d'avant le centre d'adoption, convertie à l'ouverture : l'interface explique ce qui a changé. */
  isConverted = false;
  /** Vrai si aucune partie n'était enregistrée dans ce navigateur. */
  readonly isFirstVisit: boolean;
  /** Partie trouvée au démarrage mais illisible, telle quelle : le joueur peut en récupérer la copie. */
  readonly unreadableSave: string | null;
  /** Première sortie guidée : on joue, puis, l'ami trouvé, on rentre au ranch. */
  tutorial: 'play' | 'home' | null = null;
  private readonly storage = new SaveStorage();
  /** Comment va l'enregistrement automatique : l'interface l'affiche dès qu'il ne fonctionne plus. */
  saving: SavingStatus = 'automatic';
  /** Premiers pensionnaires en attente : creatures.json était illisible au moment de les créer. */
  private awaitsStarters = false;
  /** Peluches dont l'image est déjà demandée. */
  private readonly fetched = new Set<string>();

  private constructor(
    readonly events: EventBus<GameEvents>,
    readonly diagnostics: Diagnostics,
    readonly audio: AudioManager,
    private readonly loader: AssetLoader,
    canvas: HTMLCanvasElement,
    public content: GameContent,
    public sprites: SpriteBank,
    /** Registres illisibles au démarrage : des valeurs neutres les remplacent tant qu'ils ne sont pas réparés. */
    public startupFailures: readonly string[],
  ) {
    this.original = content;
    this.centre = new Centre(events, { rules: () => this.original.ranch, drawSpecies: (isPicky) => this.drawWishedSpecies(isPicky), rarityOf: (species) => this.rarityOf(species), typesOf: (id) => this.content.species.get(id)?.types ?? [], today: () => this.world.clock.day });
    this.world = new World(content, sprites, events, diagnostics);
    this.fair = new Fair({ content: () => this.content, medals: () => this.centre.medals, store: (id) => this.world.garden.receiveSouvenir(id), isFree: () => this.settings.sandbox }, events);
    this.renderer = new Renderer(canvas, this.world, sprites);
    this.passersby = new Passersby(this);
    this.ranchSecrets = new Backstage(this, this.world, RANCH_SECRETS);
    events.on('sound', ({ id, pitch, volume }) => audio.play(id, { pitch, volume }));
    this.world.shinyOdds = (species) => this.shinyOdds(species);
    this.world.partnerOf = ({ uid }) => this.world.findActor(this.partnerOf(uid)?.uid ?? null);
    this.world.visitors.isMet = (speciesId) => this.pokedex.hasMet(speciesId);
    this.greetVisitors();
    this.watchFamilies();
    events.on('companionHides', ({ name, at }) => {
      this.renderer.camera.glideTo(at);
      if (this.isRehearsing || !this.teach('hideaway')) this.toast(`Mais où est passé ${name} ? Cherchez ce qui remue.`);
    });
    events.on('familyArrived', ({ family }) => !this.isCovered && this.toast(`La famille ${family} vient d’arriver${this.centre.hasHouse ? ' au centre' : ' à l’auberge'}.`));
    this.watchGarden();
    this.watchGifts();
    this.watchSky();
    events.on('fairChanged', () => this.fetchPlushes());
    events.on('rosterChanged', () => {
      this.house?.sync(this.roster.in('active'));
      this.raiseFlags();
    });
    // Un niveau gagné peut apporter une nouveauté ou agrandir un lieu : la barre d'outils se met à jour.
    events.on('centreChanged', () => {
      this.raiseFlags();
      const gained = FEATURES.filter((feature) => this.has(feature) && !this.world.unlocked.has(feature));
      const grown = this.content.biomes.filter((biome) => this.levelOf(biome) > (this.knownLevels.get(biome.id) ?? 0));
      if (gained.length + grown.length === 0) return;
      this.applySettings();
      // Un niveau gagné a sa fête et ses explications (src/ui/levelUp.ts) : pas d'annonces en plus.
      if (this.centre.level > this.settings.taughtLevel) return;
      for (const feature of gained) this.toast(FEATURE_INFO[feature].news, 'rare');
      for (const biome of grown) this.toast(this.newsOf(biome), 'rare');
    });
    const save = this.storage.read();
    this.unreadableSave = this.storage.unreadable;
    this.isFirstVisit = save === null && this.unreadableSave === null;
    this.restore(save);
    this.renderer.camera.centerOn(content.ranch.view);
  }

  static async load(canvas: HTMLCanvasElement, onProgress: (done: number, total: number) => void): Promise<Game> {
    const diagnostics = new Diagnostics();
    const loader = new AssetLoader();
    const audio = new AudioManager();
    const { content, failures } = await loadContent(loader, diagnostics);
    const sprites = await SpriteBank.load(content, loader, diagnostics, onProgress);
    // Les sons arrivent quand ils peuvent : ils ne retardent jamais l'ouverture du ranch.
    void audio.load(content.ranch.sounds, loader);
    return new Game(new EventBus<GameEvents>(), diagnostics, audio, loader, canvas, content, sprites, failures);
  }

  // ── Boucle ─────────────────────────────────────────────────────────────────

  /** En mode Modification, le jeu est en pause : on décore, et rien d'autre ne bouge. */
  get isEditing(): boolean {
    return this.tool === 'decor' && !this.outing;
  }

  update(dt: number): void {
    if (this.isReading) return;
    if (this.story) {
      this.story.update(dt);
      const { id, volume } = this.story.world.sound;
      this.audio.ambience(id, volume);
      return;
    }
    if (this.isEditing) {
      this.land.settle(dt);
      this.scene.renderer.camera.update(dt);
      return;
    }
    this.centre.update(dt);
    // Le facteur n'a trouvé personne ce matin : il a laissé le courrier.
    if (this.world.clock.hour >= NOON && !this.live) this.receiveMail();
    // Son voyageur est passé hier soir, pendant qu'on était loin d'ici.
    if (!this.live && this.world.guests.all.some(({ stay }) => stay.day + 1 < this.world.clock.day)) this.closeStays();
    const { id, volume } = this.scene.world.sound;
    this.audio.ambience(id, volume);
    if (this.outing) {
      this.outing.update(dt);
      if (!this.outing.isPaused) this.localSecrets?.update(dt);
      return;
    }
    if (this.house) {
      this.house.update(dt);
      this.localSecrets?.update(dt);
      return;
    }
    this.world.update(dt);
    this.passersby.update(dt);
    this.live?.update(dt);
    if (this.live?.isOver) this.live = null;
    this.ranchSecrets.update(dt);
    this.renderer.camera.update(dt);
  }

  /** Un mini-jeu occupe tout l'écran : inutile de dessiner le monde caché derrière. */
  isCovered = false;

  render(): void {
    if (this.isCovered) return;
    this.view.cells = this.gridShown;
    if (this.story) this.story.render();
    else if (this.outing) this.outing.render();
    else if (this.house) this.house.render(this.view);
    else this.renderer.draw(this.view);
  }

  /** Le quadrillage que l'on montre en décorant : celui du mur pour un tableau, celui du sol pour le reste. */
  private get gridShown(): ViewState['cells'] {
    if (!this.isEditing || this.decorMode !== 'place' || this.settings.placement !== 'cells') return null;
    const def = this.view.preview?.item ?? this.heldDecor;
    return def && 'mount' in def && def.mount === 'wall' ? 'wall' : 'floor';
  }

  /** Le monde affiché, et celui qui le dessine : le ranch, ou le biome en cours d'exploration. */
  get scene(): { world: World; renderer: Renderer } {
    return this.outing ?? this.house ?? this;
  }

  /** Les gens que l'on peut toucher ici, et ce qui s'y cache ; rien quand on revoit une scène. */
  get backstage(): Backstage | null {
    return this.outing || this.house ? this.localSecrets : this.ranchSecrets;
  }

  /** Un petit bonus trouvé en chemin ; au ranch, les pièces filent jusqu'à la bourse. */
  tip(amount: number, from?: Point): void {
    this.centre.earn(amount);
    if (from && this.scene === this) this.events.emit('coinsEarned', { amount, from });
  }

  /** Tout le ranch est un peu plus heureux. */
  cheer(joy: number): void {
    for (const actor of this.world.actors) this.world.nurture(actor, joy);
  }

  /** Taille du canvas, en pixels physiques. */
  resize(width: number, height: number): void {
    this.renderer.resize(width, height);
    this.story?.resize(width, height);
    this.outing?.renderer.resize(width, height);
    this.house?.renderer.resize(width, height);
  }

  // ── Histoire ───────────────────────────────────────────────────────────────

  /** La scène en train de se jouer en plein écran : la partie attend derrière. */
  private story: Stage | null = null;

  get isStaging(): boolean {
    return this.story !== null;
  }

  /** `ranch` : la carte où elle se passe ; `garden` : ce que le joueur y a posé, si c'est la sienne. */
  openStory(theatre: Theatre, ranch: RanchConfig = this.oldRanch, garden: GardenRecord | null = null): Stage {
    this.select(null);
    this.interrupt();
    return (this.story = new Stage({ ...this.content, ranch }, this.sprites, this.events, this.diagnostics, this.renderer.canvas, theatre, garden));
  }

  /** Le ranch du temps de papi : ni agrandissement, ni décoration du joueur, et l'auberge comme elle était. */
  get oldRanch(): RanchConfig {
    const { ranch } = this.original;
    return { ...ranch, decor: [...ranch.decor, ...ranch.house.before] };
  }

  /** La carte d'un lieu à explorer, telle que le joueur la connaît. */
  mapOf(biome: BiomeDef): RanchConfig {
    return contentOf(this.content, habitatOf(biome, Math.max(1, this.levelOf(biome)))).ranch;
  }

  closeStory(): void {
    this.story?.leave();
    this.story = null;
  }

  // ── Jours et visites ───────────────────────────────────────────────────────

  /** Une visite commence ; `isTrial` : pour voir, sans rien changer à la partie. */
  perform(happening: Happening, isTrial = false): void {
    if (this.live) return;
    if (!isTrial) this.agenda.note(happening.id, this.world.clock.day);
    this.live = new Live(this, happening, isTrial);
  }

  // ── Découvertes ────────────────────────────────────────────────────────────

  /** Une page d'explication est ouverte : tout s'arrête le temps de la lire. */
  isReading = false;
  /** Ce qu'il reste à expliquer ; l'interface ouvre la page dès que le joueur est disponible, puis dit `note`. */
  lessons: { id: DiscoveryId; note?: string }[] = [];

  knows(id: DiscoveryId): boolean {
    return !!this.agenda.learned?.includes(id);
  }

  /** Vrai si une page va l'expliquer : c'est la première fois que le joueur le rencontre. */
  teach(id: DiscoveryId, note?: string): boolean {
    if (this.knows(id)) return false;
    if (!this.lessons.some((lesson) => lesson.id === id)) this.lessons.push({ id, note });
    return true;
  }

  /** L'occasion est passée avant qu'il soit disponible : ce sera pour la prochaine fois. */
  forget(id: DiscoveryId): void {
    this.lessons = this.lessons.filter((lesson) => lesson.id !== id);
  }

  learn(id: DiscoveryId): void {
    this.forget(id);
    if (!this.knows(id)) (this.agenda.learned ??= []).push(id);
    this.save();
  }

  /** Quelqu'un est en visite au ranch. */
  get hasLive(): boolean {
    return this.live !== null;
  }

  /** On vient de prendre une photo : celle qui n'est jamais dessus l'est peut-être, pour une fois. Vrai si elle est au milieu. */
  photographed({ x, y, width, height }: Rect): boolean {
    const { carnet, world } = this;
    if (this.scene !== this || carnet.nextOf('reporter') !== 'reporter.front' || carnet.since('reporter.smile') < 1) return false;
    const her = world.partings.people.find((who) => who.row === ROWS.reporter && Math.abs(who.x - x - width / 2) < width / 4 && Math.abs(who.y - 22 - y - height / 2) < height / 4);
    if (!her) return false;
    world.emoteAt(her, 46, 'surprise');
    this.ranchSecrets.hail(her);
    carnet.find('reporter.front', { x: her.x, y: her.y - 24 });
    return true;
  }

  /** Personne n'est de passage, et l'on regarde vraiment le ranch : quelque chose peut commencer. */
  get isCalm(): boolean {
    return this.scene === this && this.live === null && !this.world.partings.isBusy;
  }

  /** On rend leurs Pokémon aux voyageurs : ce qu'il y a à fêter attend qu'ils soient repartis. */
  get isSeeingOff(): boolean {
    return this.live?.happening.id === 'guestLeaves';
  }

  /** Le rendez-vous de cette saison laisse quelque chose ici, jusqu'à ce qu'elle finisse ; pour voir, le temps de la scène. */
  leaveTrace({ season, x, y }: SeasonTrace, isTrial = false): void {
    const { agenda, world } = this;
    // Elle a pu s'achever pendant la scène.
    if (world.sky.season?.id !== season) return;
    const trace = { season, x: Math.round(x), y: Math.round(y) };
    if (!isTrial) agenda.trace = trace;
    world.keep(trace);
    world.rebuild();
    if (!isTrial) this.save();
  }

  /** On la retrouve à sa place, même si l'on n'a pas vu la scène jusqu'au bout. */
  showTrace(): void {
    this.settleTrace();
    this.world.rebuild();
    this.save();
  }

  /** Ce qu'elle a laissé s'en va avec elle. Le monde doit ensuite être reconstruit. */
  private settleTrace(season = this.world.sky.season?.id): void {
    const { agenda, world } = this;
    if (season && agenda.trace?.season !== season) agenda.trace = null;
    if (!this.isDisguised) world.keep(season ? agenda.trace : null);
  }

  /** On revoit un rendez-vous d'une autre saison. */
  private isDisguised = false;

  /** Pour revoir un rendez-vous, le ranch prend ces couleurs et cette lumière, sans ce que la saison y a déjà laissé. */
  disguise(season: string, light: [number, number, number]): void {
    const { world, renderer } = this;
    this.isDisguised = true;
    world.sky.configure(this.content.ranch, { season, hasWeather: false, tint: light, drift: null });
    renderer.dissolve(DISGUISE);
    world.keep(null);
    world.rebuild();
    this.dressForSeason();
  }

  /** Il retrouve les siennes ; `isAway` : on ne le regarde déjà plus. */
  undisguise(isAway: boolean): void {
    const { world, renderer, sprites } = this;
    this.isDisguised = false;
    world.sky.configure(this.content.ranch);
    if (!isAway) renderer.dissolve(DISGUISE);
    this.settleTrace();
    world.rebuild();
    this.centre.season = sprites.season = world.sky.season?.id ?? null;
    renderer.refresh(sprites);
  }

  /** On quitte le ranch : la visite s'arrête là. */
  private interrupt(): void {
    const { live } = this;
    this.live = null;
    live?.interrupt();
  }

  /** Devant la porte de l'auberge : où s'arrête un voyageur, et où il pose son bagage. */
  get porch(): { door: Point } {
    const { x, y } = this.original.ranch.spawn;
    return { door: { x, y: y - 14 } };
  }

  /** Combien de Pokémon l'auberge prend en pension : un dès que la chambre d'amis est prête, un de plus une fois la route rouverte, et un autre quand elle est assez connue. */
  get rooms(): number {
    const { repairs, grounds } = this.agenda;
    if (repairs < ROOMS.repairs) return 0;
    return 1 + (grounds >= ROOMS.grounds ? 1 : 0) + (this.centre.level >= ROOMS.level ? 1 : 0);
  }

  /** Où se posent les bagages de ceux qui arrivent ensemble, de gauche à droite devant l'auberge. */
  bagSpots(count: number): Point[] {
    const { x, y } = this.original.ranch.spawn;
    return BAGS.slice(count === 1 ? 1 : 0, count === 1 ? 2 : count).map((dx) => ({ x: x + dx, y: y - 26 }));
  }

  /** Les Pokémon des voyageurs qui se sont présentés s'installent jusqu'au lendemain, chacun là où il se trouve. */
  openStays(at: readonly Point[] = []): Guest[] {
    const { guests, clock } = this.world;
    const { next } = guests;
    next.forEach((stay, i) => {
      const { x, y } = at[i] ?? this.porch.door;
      stay.day = clock.day;
      stay.creature.position = { x, y };
      this.pokedex.see(stay.creature.speciesId);
    });
    const settled = guests.settleIn(next, this.bagSpots(next.length));
    this.save();
    return settled;
  }

  /** On était ailleurs : la nuit, on les retrouve endormis à l'auberge ; le jour, ils en sont déjà ressortis. */
  private settleGuests(): void {
    const { guests, clock } = this.world;
    for (const guest of guests.all) {
      if (isBedtime(clock.hour)) guest.tuckIn();
      else guest.wakeUp(this.porch.door);
    }
  }

  /** Ce que paiera son voyageur ; un peu plus depuis que les draps sont propres. */
  billOf(stay: StayRecord): number {
    return Math.round(dueFor(stay) * (this.carnet.has('launderer.home') ? CLEAN_SHEETS : 1));
  }

  /** On est venu le rechercher, et l'on paie son séjour ; `payer` : d'où viennent les pièces, et les étoiles de réputation. */
  closeStay(guest: Guest, payer?: Point): number {
    const stay = this.world.guests.checkOut(guest);
    if (this.view.selectedUid === stay.creature.uid) this.select(null);
    const [amount, praise] = [this.billOf(stay), praiseFor(stay)];
    this.carnet.tick(NIGHTS);
    this.centre.earn(amount, praise);
    if (payer) {
      this.events.emit('coinsEarned', { amount, from: payer, praise });
      this.world.say(`+${amount}`, payer, 50);
    }
    this.save();
    return amount;
  }

  /** Tous sont repartis pendant qu'on était occupé ailleurs : un mot le raconte. */
  closeStays(): void {
    const { all } = this.world.guests;
    if (all.length === 0) return;
    const names = new Intl.ListFormat('fr').format(all.map(({ stay }) => stay.creature.nickname));
    const praise = all.reduce((sum, { stay }) => sum + praiseFor(stay), 0);
    const amount = all.reduce((sum, guest) => sum + this.closeStay(guest), 0);
    const left = `${amount} pièces${praise > 0 ? ` et ${plural(praise, 'point')} de réputation` : ''}`;
    this.toast(all.length === 1 ? `${names} est reparti avec son voyageur, qui laisse ${left}.` : `${names} sont repartis avec leurs voyageurs, qui laissent ${left}.`, 'rare');
  }

  /** Pokémon accueillis depuis le début, encore là ou déjà confiés. */
  get welcomed(): number {
    return this.roster.all.length + this.centre.album.length;
  }

  /** Étapes des travaux déjà faites : celles de l'auberge, puis celles de ses alentours. */
  get worksDone(): number {
    return this.agenda.repairs + this.agenda.grounds;
  }

  /** Le prochain chantier, et ce qui lui manque encore : des Pokémon à accueillir, ou de la réputation ; `null` une fois tout fini. */
  get nextWorks(): WorksStep | null {
    const step = this.original.ranch.renovation.steps[this.worksDone];
    return step ? { pokemon: Math.max(0, step.pokemon - this.welcomed), points: Math.max(0, step.points - this.centre.reputation) } : null;
  }

  /** On peut commencer dès maintenant. */
  get isWorksDue(): boolean {
    const next = this.nextWorks;
    return next !== null && next.pokemon === 0 && next.points === 0;
  }

  /** Le joueur a donné son accord : le chantier commence aussitôt, ou dès que la famille venue chercher son Pokémon est repartie. */
  isWorksAgreed = false;

  /** Il n'y manque plus que son accord : un « ! » sautille sur l'auberge. */
  get awaitsWorks(): boolean {
    return this.isWorksDue && !this.isWorksAgreed;
  }

  /** On le demande en touchant l'auberge. */
  agreeToWorks(): void {
    if (!this.awaitsWorks) return;
    this.isWorksAgreed = true;
    this.raiseFlags();
    if (this.world.partings.isBusy) this.toast(this.worksNews);
  }

  get inn(): DecorInstance | undefined {
    return this.world.decor.find(({ def }) => INN.test(def.id));
  }

  /** Les étapes du chantier en cours : à l'auberge, une à la fois ; autour, toutes celles que l'on a méritées en même temps. */
  get worksAhead(): number[] {
    const { worksDone } = this;
    const { steps } = this.original.ranch.renovation;
    const points = steps[worksDone]?.points ?? 0;
    return steps.flatMap((step, i) => (i === worksDone || (i > worksDone && points > 0 && step.points === points) ? [i] : []));
  }

  /** Les travaux avancent d'une étape. */
  repair(): void {
    const { agenda } = this;
    this.isWorksAgreed = false;
    if (this.isInnReady) agenda.grounds++;
    else agenda.repairs++;
    if (this.worksDone === 1) agenda.note('mailbox', this.world.clock.day);
    this.layOutRanch();
    this.save();
  }

  /** Ce soir, papi revient : on a lu sa dernière lettre, ses quatre amis sont à son mur, et aucun voyageur n'est attendu. */
  get isFeastDue(): boolean {
    const { agenda, centre, world } = this;
    const { hour, day } = world.clock;
    const isInvited = agenda.papi >= MAX_LEVEL && !centre.letters.some(({ uid, isRead }) => uid === 'papi' && !isRead) && this.wallOn(day).length === OLD_FRIENDS.length;
    return isInvited && agenda.timesOf(FEAST.id) === 0 && agenda.since(FEAST.later, day) > 0 && world.guests.all.length === 0 && hour >= FEAST.from && hour < FEAST.until;
  }

  /** Dans le noir, la photo est prise : on fait la fête toute la nuit, et le ranch se réveillera au matin. */
  openFeast(photo: string): void {
    const { clock, garden } = this.world;
    this.agenda.photo = photo;
    garden.catchUp(((24 - clock.hour + MORNING) / 24) * this.content.ranch.dayNight.dayLengthSeconds);
    Object.assign(clock, { hour: MORNING, day: clock.day + 1 });
  }

  /** La fête est finie : papi nous en enverra la photo. Parti avant même qu'elle ne soit prise ? Ce sera pour un autre soir. */
  closeFeast(day: number): void {
    this.agenda.note(this.agenda.photo ? FEAST.id : FEAST.later, day);
    void this.hangPhotos();
    this.save();
  }

  /** Le ranch du joueur, tel qu'il est aujourd'hui. */
  get ownRanch(): RanchConfig {
    return this.ranchAt(this.worksDone);
  }

  /** Le même, une fois tous les travaux finis. */
  get finishedRanch(): RanchConfig {
    return this.ranchAt(this.original.ranch.renovation.steps.length);
  }

  /** L'auberge est finie : on s'occupe de ses alentours. */
  get isInnReady(): boolean {
    return this.agenda.repairs >= this.innSteps;
  }

  /** Étapes des travaux de l'auberge ; ensuite viennent ses alentours. */
  get innSteps(): number {
    const { steps, grounds } = this.original.ranch.renovation;
    return steps.length - grounds.length;
  }

  /** Le ranch du joueur, à cette étape des travaux. */
  ranchAt(step: number): RanchConfig {
    const { ranch } = this.original;
    const { looks, grounds } = ranch.renovation;
    const isMoved = this.centre.hasHouse && step >= this.innSteps;
    const buildings = isMoved ? ranch.house.after : looks[Math.min(step, looks.length - 1)]!;
    const worn = grounds.slice(Math.max(0, step - this.innSteps)).reduce(neglect, ranch);
    return expandRanch(neglect({ ...worn, decor: [...worn.decor, ...buildings, ...keepsakes(this, step)] }, vacant(ranch.renovation.empty, this)), this.world.garden.expansions);
  }

  /** L'enfant d'à côté nous donne sa balle : un nouvel outil. */
  receiveBall(): void {
    this.agenda.hasBall = true;
    this.applySettings();
    this.save();
  }

  // ── Exploration ────────────────────────────────────────────────────────────

  isOpen({ reputation }: { reputation: number | null }): boolean {
    return this.settings.sandbox || (reputation !== null && this.centre.level >= reputation);
  }

  /** Charmes Chroma obtenus : celui de la réputation, et celui que l'on achète. Le dernier est dans docs/PLAN.md. */
  get charms(): number {
    return Number(this.has('charm')) + Number(this.centre.hasCharm);
  }

  /** Chances qu'un Pokémon de cette espèce soit shiny : chaque charme les double. */
  shinyOdds({ variantChance }: SpeciesDef): number {
    return Math.min(1, variantChance * 2 ** this.charms);
  }

  /** Vrai une fois la nouveauté obtenue ; le bac à sable donne tout. */
  has(feature: Feature): boolean {
    return (feature === 'pc' && this.centre.hasHouse) || (feature === 'toy' && this.agenda.hasBall) || this.isOpen({ reputation: this.content.ranch.unlocks[feature] });
  }

  hasTool(tool: ToolId | 'photo'): boolean {
    if (this.house) return tool === 'hand' || tool === 'decor';
    if (tool === 'bell') return this.has('company');
    return tool === 'food' || tool === 'toy' || tool === 'decor' ? this.has(tool) : true;
  }

  /** Vrai dès que les baies du panier servent : à tendre à une espèce bien connue. Avant, on n'en parle pas. */
  get usesBerries(): boolean {
    return this.pokedex.hasFamiliar;
  }

  /** Niveau d'un lieu, qui suit la réputation ; 0 tant qu'il est fermé. */
  levelOf({ levels }: BiomeDef): number {
    return levels.filter((level) => this.isOpen(level)).length;
  }

  private newsOf(biome: BiomeDef): string {
    return biome.levels[this.levelOf(biome) - 1]?.news || `Un nouveau lieu à explorer : ${biome.name} !`;
  }

  /** Attractions ouvertes, chacune avec le lieu où elle se trouve. */
  get attractions(): { biome: BiomeDef; attraction: AttractionDef }[] {
    return this.content.biomes.flatMap((biome) => biome.attractions.filter(({ level }) => level <= this.levelOf(biome)).map((attraction) => ({ biome, attraction })));
  }

  /** Où l'on en est avec le champion du lieu où l'on se promène ; `null` s'il n'y en a pas. */
  get champion(): { def: ChampionDef; isReady: boolean; wins: number } | null {
    const { champion: def, games } = this.outing?.biome ?? {};
    return def && games ? { def, isReady: this.settings.sandbox || isWorthy(this.centre.medals, games), wins: winsOver(this.centre.medals, def.game) } : null;
  }

  /** Un « ! » au-dessus du champion : il accepte le défi, et il reste un trophée à gagner. */
  callChampion(): void {
    const { champion, outing } = this;
    if (champion && outing?.champion) outing.champion.wish = champion.isReady && champion.wins < MEDALS.length && !outing.isTrial ? champion.def.game : null;
  }

  /** Fin d'un duel : l'ami qui a joué en ressort plus heureux, et la première victoire de chaque palier donne un trophée, à poser où l'on veut. */
  settleDuel(friendUid: string, outcome: Outcome): { happiness: number; isHappier: boolean; cup: DecorDef | null } {
    const { champion, outing } = this;
    const { medal } = outcome;
    if (!champion || !outing) return { happiness: 0, isHappier: false, cup: null };
    const cup = medal && MEDALS.indexOf(medal) >= champion.wins ? (this.content.items.decorations.get(cupOf(outing.biome.id, medal)) ?? null) : null;
    if (cup) this.world.garden.receiveSouvenir(cup.id);
    const { happiness, isHappier } = this.enjoyAttraction(champion.def.game, friendUid, outcome);
    this.callChampion();
    return { happiness, isHappier, cup };
  }

  /** Emmène un ami du ranch droit à une attraction. */
  visitAttraction(game: MinigameId, friendUid: string): void {
    const place = this.attractions.find(({ attraction }) => attraction.game === game);
    if (!place || this.outing) return;
    this.explore(place.biome);
    this.events.emit('attractionChosen', { game, friendUid });
  }

  /** Les peluches portent l'image de leur Pokémon : on la fait venir pour celles que l'on possède. */
  private fetchPlushes(): void {
    for (const { id, plush } of this.content.items.decorations.values()) {
      const species = plush !== null && this.fair.has(id) && !this.fetched.has(id) && this.content.species.get(plush);
      if (!species) continue;
      this.fetched.add(id);
      void this.sprites.whenReady(species, false).then(() => this.events.emit('spritesReady', undefined));
    }
  }

  /** Chaque numéro du journal que l'on garde retrouve sa photo dans son cadre, et son jour pour nom ; la fête des retrouvailles aussi. */
  private async hangPhotos(): Promise<void> {
    const { agenda, centre, content, sprites } = this;
    const hang = async (item: string, data: string, place: Rect, areaOf: (photo: ImageBitmap) => Rect, isOurs: () => boolean): Promise<DecorDef | null> => {
      const def = content.items.decorations.get(item);
      const photo = def && (await decodeImage(data).catch(() => null));
      // Une autre partie a pu s'ouvrir entre-temps.
      if (!photo || !isOurs() || sprites !== this.sprites) return null;
      sprites.hang(def, photo, areaOf(photo), place);
      return def;
    };
    const { photo: feast } = agenda;
    const framed = await Promise.all([
      ...centre.pages.map(async (page) => {
        const def = await hang(frameOf(page), page.photo, FRONT_PAGE_PHOTO, (photo) => closeUp(page.focus, FRONT_PAGE_PHOTO, photo), () => centre.pages.includes(page));
        if (def) def.name = `Gazette du jour\u00a0${page.day}`;
        return def;
      }),
      ...(feast ? [hang(FEAST_FRAME, feast, FEAST_PHOTO, ({ width, height }) => ({ x: 0, y: 0, width, height }), () => agenda.photo === feast)] : []),
    ]);
    if (framed.some((def) => def !== null)) this.events.emit('spritesReady', undefined);
  }

  /** Vrai une fois la fête foraine ouverte : on commence à parler de sa monnaie. */
  get hasFair(): boolean {
    return this.attractions.some(({ attraction }) => this.content.fair.feats[attraction.game] !== undefined);
  }

  /** Fin d'une partie : l'ami qui a joué est plus heureux, deux fois plus s'il en avait envie ; à la fête, on gagne aussi quelques festidollars. */
  enjoyAttraction(game: MinigameId, friendUid: string, outcome: Outcome, isHard = false): { happiness: number; isHappier: boolean; hadWish: boolean; isRecord: boolean; takings: Takings | null } {
    const { medal, points = 0 } = outcome;
    const takings = this.fair.collect(game, outcome, playStar(this, game));
    // Les machines donnent des lots : ni points ni médaille.
    const isMachine = this.fair.machineOf(game) !== undefined;
    const isRecord = !isMachine && this.centre.score(game, medal, points, isHard);
    const joy = isMachine ? (takings?.prizes.length ? 'silver' : 'none') : (medal ?? 'none');
    const actor = this.world.findActor(friendUid);
    if (!actor) return { happiness: 0, isHappier: false, hadWish: false, isRecord, takings };
    const hadWish = actor.wish === game;
    const before = actor.record.happiness;
    this.world.nurture(actor, contented(JOY[joy] * (hadWish ? 2 : 1) * (isHard ? HARD_JOY : 1), before));
    if (hadWish) actor.wish = null;
    this.save();
    return { happiness: Math.floor(actor.record.happiness) - Math.floor(before), isHappier: actor.record.happiness > before, hadWish, isRecord, takings };
  }

  /** `replay` : pour revoir la rencontre d'un ami de papi, sans rien changer à la partie. */
  explore(biome: BiomeDef, replay?: Friend): void {
    const level = Math.max(this.levelOf(biome), replay?.level ?? 0);
    if (this.outing || this.house || level === 0) return;
    this.select(null);
    this.interrupt();
    this.chooseTool('hand');
    this.leftRanchAt = performance.now();
    const before = this.centre.biomes[biome.id];
    this.outing = new Outing(habitatOf(biome, level), this.content, this.sprites, this.events, this.diagnostics, this.renderer.canvas, this.world.clock, this.world.sky, this.world.shinyOdds, before, this.settings.dayNight, replay !== undefined, this.centre.level >= PAIRS_FROM);
    // Le jour où l'on découvre un lieu, on ne fait que le découvrir.
    const friend = replay ?? (before?.level === level ? OLD_FRIENDS.find((one) => this.isNear(one, biome.id, level)) : undefined);
    if (friend) this.meetFriend(this.outing, friend);
    this.localSecrets = replay ? null : new Backstage(this, this.outing.world, PLACE_SECRETS[biome.id] ?? []);
    this.callChampion();
    this.events.emit('sceneChanged', undefined);
    if (this.outing.champion && !replay && before?.level === level) this.teach('champion');
    if (!replay && level > (before?.level ?? 1)) this.toast(this.newsOf(biome), 'rare');
    this.save();
  }

  /** Cet ami de papi se promène par ici aujourd'hui, et on ne l'a pas encore aidé. */
  private isNear(friend: Friend, place: string, level: number): boolean {
    return friend.place === place && friend.level <= level && !isHelped(this.agenda, friend) && this.outing !== null && friend.canCome(this.outing.world, this);
  }

  private meetFriend(outing: Outing, friend: Friend): void {
    const anchor = outing.world.decor.find(({ def }) => def.id === friend.anchor);
    if (!anchor) return;
    outing.reunion = new Reunion(this, outing, friend, anchor);
    // L'averse attend : ils ne pique-niquent pas sous la pluie.
    outing.world.sky.hold(FINE_SPELL);
  }

  /** La photo est prise : on l'a aidé, et papi aura de ses nouvelles. */
  helpFriend(friend: Friend): void {
    if (isHelped(this.agenda, friend)) return;
    this.agenda.note(friend.id, this.world.clock.day);
    this.save();
  }

  /** Vrai tant que le joueur n'a encore rencontré personne. */
  get isNewcomer(): boolean {
    return this.startupFailures.length === 0 && this.roster.all.length === 0 && this.pokedex.metCount === 0;
  }

  /** Emmène en forêt, où le premier ami attend ; renvoie son identifiant, ou `null` si la sortie est impossible. */
  startTutorial(): string | null {
    const id = this.content.ranch.firstFriend;
    const biome = this.content.biomes.find(({ species }) => species.some((kind) => kind.id === id));
    if (!biome) return null;
    this.explore(biome);
    const uid = this.outing?.awaitPlayer(biome.species.find((kind) => kind.id === id)!) ?? null;
    if (uid !== null) this.tutorial = 'play';
    return uid;
  }

  goHome(): void {
    const { outing } = this;
    if (!outing) return;
    outing.endSearch();
    this.forget('friends');
    const isGuided = this.tutorial === 'home';
    this.tutorial = null;
    if (!outing.isTrial) {
      this.centre.biomes[outing.biome.id] = outing.snapshot();
      this.world.sky.restore(outing.world.sky.snapshot(), this.world.clock.day);
    }
    this.outing = null;
    this.localSecrets = null;
    const season = this.world.sky.season?.id ?? null;
    const hasTurned = this.centre.season !== season;
    this.centre.season = this.sprites.season = season;
    if (hasTurned) {
      this.settleTrace();
      this.world.rebuild();
      this.renderer.refresh(this.sprites);
    }
    this.world.garden.catchUp((performance.now() - this.leftRanchAt) / 1000);
    this.settleGuests();
    this.events.emit('sceneChanged', undefined);
    const [friend] = this.roster.in('active');
    if (isGuided && friend) {
      this.locate(friend.uid);
      this.toast(`${friend.nickname} découvre le ranch ! Ouvrez Adoptions : des voyageurs cherchent un compagnon.`, 'rare');
    }
    if (this.centre.unread > 0 && this.centre.letters.every(({ isRead }) => !isRead) && !this.teach('mail')) this.toast('Le facteur est passé : touchez la boîte aux lettres pour ouvrir le courrier.', 'rare');
    this.save();
  }

  /** Un Pokémon sauvage a pleinement confiance : il quitte son biome et rejoint le ranch, ou le PC si le ranch est complet. */
  befriendWild(encounter: WildRecord): CreatureRecord[] {
    const wild = this.outing?.pairOf(encounter) ?? [encounter];
    const hasRoom = this.freePlaces >= wild.length;
    const all = wild.map((one) => this.takeIn(one, hasRoom));
    const [first, second] = all.map(({ record }) => record);
    if (first && second) this.bind(first.uid, second.uid);
    if (this.tutorial === 'play') this.tutorial = 'home';
    const names = all.map(({ record }) => `${record.variant ? '✨ ' : ''}${record.nickname}`).join(' et ');
    const place = hasRoom ? `${second ? 'rejoignent' : 'rejoint'} le ranch` : `vous ${second ? 'attendent' : 'attend'} au PC (ranch complet)`;
    this.toast(`${names} ${place} !${all.map(({ news }) => news).join('')}`, 'rare');
    for (const { record, isNowFamiliar } of all) if (isNowFamiliar) this.toast(`Vous connaissez bien ${this.speciesOf(record).name} : la prochaine fois, une baie suffira.`, 'rare');
    this.save();
    return all.map(({ record }) => record);
  }

  /** Un sauvage devient l'un des nôtres. */
  private takeIn({ creature }: WildRecord, hasRoom: boolean): { record: CreatureRecord; news: string; isNowFamiliar: boolean } {
    this.outing?.leave(creature.uid);
    const record: CreatureRecord = {
      ...creature,
      uid: createUid('c'),
      nickname: this.freshNickname(this.speciesOf(creature)),
      treats: { day: 0, count: 0 },
      location: hasRoom ? 'active' : 'reserve',
      position: null,
      adoptedAt: Date.now(),
    };
    this.roster.add(record);
    if (hasRoom) this.world.addActor(record);
    const news = this.noteMeeting(record.speciesId);
    const isNowFamiliar = this.pokedex.befriend(record.speciesId);
    this.events.emit('rosterChanged', undefined);
    return { record, news, isNowFamiliar };
  }

  /** Un sauvage d'une espèce bien connue suit celui qui lui tend une baie, sans jouer ; deux inséparables, si l'on connaît bien l'un et l'autre. */
  canLure(encounter: WildRecord): boolean {
    return (this.outing?.pairOf(encounter) ?? [encounter]).every(({ creature }) => this.pokedex.isFamiliar(creature.speciesId) && this.outing?.rarityOf(creature.speciesId) !== 'legendary');
  }

  /** Tend une baie à chacun ; vide si l'espèce est encore mal connue, le panier vide ou le ranch plein. */
  lureWild(encounter: WildRecord): CreatureRecord[] {
    const count = this.outing?.pairOf(encounter).length ?? 1;
    if (!this.canWelcome(count) || !this.canLure(encounter) || !this.spend(LURE_PRICE * count, 'Une baie à tendre')) return [];
    return this.befriendWild(encounter);
  }

  // ── Centre d'adoption ──────────────────────────────────────────────────────

  /** Rareté qui compte pour les dons : celle du biome où vit l'espèce ou son ancêtre, sinon celle de creatures.json. */
  rarityOf(species: SpeciesDef): Rarity {
    const line = ancestry(this.content.species, species.id).map(({ id }) => id);
    const local = this.content.biomes.flatMap((biome) => biome.species).filter(({ id }) => line.includes(id));
    const best = Math.max(...local.map(({ rarity }) => RARITIES.indexOf(rarity)));
    return local.length > 0 ? RARITIES[best]! : species.rarity;
  }

  /** Son inséparable, tant qu'ils vivent tous deux au ranch. */
  partnerOf(uid: string): CreatureRecord | undefined {
    const mate = this.agenda.duos.find((pair) => pair.includes(uid))?.find((one) => one !== uid);
    if (!mate) return undefined;
    const [own, other] = [uid, mate].map((one) => this.roster.find(one));
    return own?.location === 'active' && other?.location === 'active' ? other : undefined;
  }

  /** Deux Pokémon ne se quittent plus. */
  bind(first: string, second: string): void {
    this.agenda.duos = [...this.agenda.duos, [first, second]];
    this.events.emit('rosterChanged', undefined);
    this.save();
  }

  /** Qui s'en irait avec cette famille si on lui confiait ce Pokémon : lui, et son inséparable s'il en a un. */
  leaversFor(request: RequestRecord, record: CreatureRecord): Leaver[] {
    const partner = this.partnerOf(record.uid);
    const all = [record, ...(partner ? [partner] : [])].map((one) => ({ record: one, species: this.speciesOf(one) }));
    const stars = matchTogether(request, all);
    return all.map((one, i) => ({ ...one, rarity: this.rarityOf(one.species), stars: stars[i]! }));
  }

  /** Confie définitivement un Pokémon du ranch à une famille du tableau ; son inséparable part avec lui. */
  confide(requestId: string, uid: string): Adoption | null {
    const request = this.centre.requests.find(({ id }) => id === requestId);
    const record = this.roster.find(uid);
    if (!request || record?.location !== 'active') return null;
    const leavers = this.leaversFor(request, record);
    // Un légendaire n'appartient à personne : il ne se confie pas.
    if (leavers.some(({ rarity }) => rarity === 'legendary')) return null;
    const adoption = this.centre.confide(request, leavers);
    if (!adoption) return null;
    const uids = leavers.map(({ record }) => record.uid);
    const actors = uids.flatMap((one) => this.world.findActor(one) ?? []);
    for (const one of uids) {
      this.world.removeActor(one);
      this.roster.remove(one);
      if (this.view.selectedUid === one) this.select(null);
    }
    this.unbind(uid);
    // Cette famille est peut-être déjà là, à hésiter.
    const { choice } = this.world;
    this.world.partings.add(actors, request, choice && choice.request.id === requestId ? choice.duo : undefined);
    this.events.emit('rosterChanged', undefined);
    this.world.playSound('evolve');
    this.save();
    return adoption;
  }

  /** L'un des deux n'est plus au ranch. */
  private unbind(uid: string): void {
    this.agenda.duos = this.agenda.duos.filter((pair) => !pair.includes(uid));
  }

  /** On a dit au revoir : la famille passe le portail et vient chercher son Pokémon, qui parfois se cache. */
  sendFamily(): void {
    const { partings, clock } = this.world;
    this.isRehearsing = false;
    const parting = partings.begin(this.isHidingTime);
    if (!parting) return;
    if (parting.isHiding) this.agenda.note(HIDEAWAY.id, clock.day);
    this.renderer.camera.glideTo(parting.view);
    this.events.emit('familyComes', undefined);
  }

  /** Il fera une dernière partie de cache-cache, s'il trouve où. */
  private get isHidingTime(): boolean {
    const { agenda, centre, world } = this;
    const { id, after, every, odds } = HIDEAWAY;
    return this.live === null && centre.album.length >= after && agenda.since(id, world.clock.day) >= every && (agenda.timesOf(id) === 0 || chance(odds));
  }

  /** Le départ en cours n'est que pour voir. */
  private isRehearsing = false;

  /** Pour revoir un départ, avec des Pokémon que l'on ne connaît pas : rien ne change dans la partie. */
  async rehearse(kind: 'hideaway' | 'pair'): Promise<void> {
    const { content, renderer, sprites, world } = this;
    const { camera } = renderer;
    const kinds = [...content.species.values()].filter(({ isShelved, rarity, speed }) => !isShelved && rarity === 'common' && speed > 0);
    const household: Household = { look: Math.floor(Math.random() * 6), wealth: 'average' };
    for (let attempt = 0; attempt < 8; attempt++) {
      const first = pick(kinds)!;
      const chosen = kind === 'pair' ? [first, pick(kinds.filter(({ id }) => id !== first.id))!] : [first];
      await Promise.all(chosen.map((species) => sprites.whenReady(species, false)));
      if (this.live || world.partings.isBusy || this.outing || this.house) return;
      const actors = chosen.map((species) => new Actor(newCreature({ uid: createUid('t'), speciesId: species.id, nickname: species.name }), species));
      const spot = world.terrain.nearestWalkable(world.terrain.randomWalkable(camera, 0, 40 + attempt * 30) ?? camera);
      for (const [i, actor] of actors.entries()) Object.assign(actor, world.terrain.nearestWalkable({ x: spot.x + i * 40, y: spot.y }));
      if (kind === 'hideaway' && !findHideout(world, actors[0]!, spot)) continue;
      renderer.dissolve(0.8);
      this.isRehearsing = true;
      world.partings.add(actors, household);
      const parting = world.partings.begin(kind === 'hideaway');
      if (parting) camera.glideTo(parting.view);
      return;
    }
    this.toast('Aucune cachette dans ce coin du ranch : regardez ailleurs, puis réessayez.');
  }

  dismissRequest(id: string): void {
    this.centre.dismiss(id);
    this.save();
  }

  /** Ce que le joueur a déjà pour rendre un Pokémon heureux à ce point, en quelques mots. */
  joysFor(target: number): string[] {
    const features = JOYS.filter((feature) => this.has(feature)).map((feature) => FEATURE_INFO[feature].short);
    const games = [...new Set(this.attractions.map(({ biome, attraction }) => (biome.species.length > 0 ? MINIGAME_INFO[attraction.game].title : biome.name).toLocaleLowerCase('fr')))];
    return [...(target <= COSY ? ['caresses'] : []), ...features, ...games];
  }

  /** Quelques espèces déjà vues qui répondent à une envie, pour s'en faire une idée. */
  examplesOf(wish: Wish): string[] {
    const { pokedex } = this;
    const nearby = new Set(this.content.biomes.flatMap((biome) => biome.species.filter(({ level }) => level <= this.levelOf(biome)).map(({ id }) => id)));
    return [...this.content.species.values()].filter((species) => (pokedex.hasMet(species.id) || (pokedex.hasSeen(species.id) && nearby.has(species.id))) && grants(wish, species, false)).slice(0, 3).map(({ name }) => name);
  }

  /** Les familles demandent surtout ce qui se trouve dans les biomes ouverts, parfois une espèce que le joueur possède déjà. */
  private drawWishedSpecies(isPicky: boolean): SpeciesDef | undefined {
    const wildlife = this.content.biomes.flatMap((biome) => biome.species.filter(({ level }) => level <= this.levelOf(biome)));
    const own = pick(this.roster.all.filter((record) => this.rarityOf(this.speciesOf(record)) !== 'legendary'));
    if (own && (wildlife.length === 0 || (!isPicky && chance(0.2)))) return this.speciesOf(own);
    const luck = Math.random();
    const rarity: Rarity = luck < (isPicky ? 0 : 0.65) ? 'common' : luck < (isPicky ? 0.6 : 0.93) ? 'uncommon' : 'rare';
    const wild = pick(wildlife.filter((kind) => kind.rarity === rarity)) ?? pick(wildlife);
    return this.content.species.get(wild?.id ?? '');
  }

  // ── Courrier ───────────────────────────────────────────────────────────────

  /** Le facteur doit encore passer aujourd'hui. Avant les travaux, la boîte ne tient pas debout ; il découvre le lendemain qu'elle est réparée. */
  get awaitsMail(): boolean {
    const { agenda, world } = this;
    const { day } = world.clock;
    return agenda.repairs > 0 && agenda.since('mailbox', day) > 0 && agenda.since('mail', day) > 0;
  }

  /** La boîte aux lettres tient debout : on peut l'ouvrir. */
  get hasMailbox(): boolean {
    return this.agenda.repairs > 0 || this.centre.hasHouse;
  }

  /** Vrai s'il a quelque chose pour nous ce matin. */
  get hasPost(): boolean {
    return !this.centre.isBoxFull && this.post !== null;
  }

  /** Ce matin, c'est le journal qu'il apporte. */
  get hasPaper(): boolean {
    return !this.centre.isBoxFull && this.post === 'paper';
  }

  /** Une seule chose par matin : un mot de lui la première fois, puis papi au lendemain de la fête, le journal, papi encore, et les familles. */
  private get post(): 'postman' | 'paper' | 'level' | 'news' | typeof FEAST.id | Reply | OldFriend | OldFriend[] | null {
    const { agenda, centre } = this;
    const { day } = this.world.clock;
    if (agenda.timesOf('mail') === 0) return 'postman';
    /** Papi a su, et n'a pas encore répondu : il faut au courrier le temps de l'aller. */
    const isKnown = (id: typeof FEAST.id | OldFriend): boolean => agenda.timesOf(id) > 0 && agenda.since(id, day) > 0 && agenda.timesOf(replyOf(id)) === 0;
    if (isKnown(FEAST.id)) return FEAST.id;
    const reply = replyDue(this);
    if (reply) return reply;
    if (centre.hasPaper) return 'paper';
    const friend = OLD_FRIENDS.find(({ id }) => isKnown(id));
    if (friend) return friend.id;
    if (centre.level > agenda.papi && this.hasNewsFor(agenda.papi + 1)) return 'level';
    // Il a tout raconté : il ne lui manque plus que certains de ses amis.
    const missing = OLD_FRIENDS.filter((one) => !isHelped(agenda, one)).map(({ id }) => id);
    if (agenda.papi >= MAX_LEVEL && missing.length > 0 && agenda.timesOf(FRAMES) === 0) return missing;
    return centre.hasPost ? 'news' : null;
  }

  /** Papi raconte le chantier de ce niveau : il attend qu'il soit fini. */
  private hasNewsFor(level: number): boolean {
    return this.original.ranch.renovation.steps.findIndex(({ points }) => points > 0 && levelOf(points) === level) < this.worksDone;
  }

  /** Les amis dont la photo était au mur de la chambre de papi ce jour-là. */
  wallOn(day: number): OldFriend[] {
    const { agenda } = this;
    return OLD_FRIENDS.map(({ id }) => id).filter((id) => agenda.since(replyOf(id), day) >= 0 && agenda.timesOf(replyOf(id)) > 0);
  }

  /** Le courrier du jour tombe dans la boîte, une seule fois. */
  receiveMail(): void {
    const { agenda, centre, post } = this;
    if (!this.awaitsMail) return;
    const { day } = this.world.clock;
    agenda.note('mail', day);
    if (hasLetterForPostman(this)) postmanReads(this);
    if (post === null || centre.isBoxFull) return;
    if (post === 'paper') {
      centre.deliverPaper(this.roster.in('active').length, leadOfTheDay(this));
      void this.hangPhotos();
    } else if (post === 'postman') centre.deliver(post);
    else if (post === 'level') centre.deliver(++agenda.papi);
    else if (post === 'news') centre.deliver(null);
    else if (post === 'thanks' || post === 'salt' || post === 'aces') {
      this.carnet.tick(REPLIED[post]);
      centre.deliver(post);
    } else {
      agenda.note(typeof post === 'string' ? replyOf(post) : FRAMES, day);
      centre.deliver(post, this.wallOn(day).length === OLD_FRIENDS.length);
    }
    this.save();
  }

  /** Ouvre une lettre ; son cadeau rejoint aussitôt la réserve ou la caisse. Vrai si elle était encore fermée. */
  openLetter(id: string): boolean {
    const letter = this.centre.open(id);
    if (!letter) return false;
    if (letter.gift?.kind === 'decor' && !(letter.page !== undefined && this.owns(letter.gift.item))) this.world.garden.receiveSouvenir(letter.gift.item);
    this.world.playSound(letter.gift ? 'evolve' : 'pickup', 1.2);
    const { lead } = this.centre.pages.find(({ issue }) => issue === letter.page) ?? {};
    if (lead === CONFESSION) this.carnet.find(lead);
    else if (lead !== undefined) this.carnet.hear(lead);
    this.save();
    return true;
  }

  /** On l'a déjà, rangé ou posé : le cadre d'un numéro ressert pour celui qui prend sa place. */
  private owns(item: string): boolean {
    return this.world.garden.stockOf(item) > 0 || (this.home?.decor.some((record) => record.item === item) ?? false);
  }

  /** La boîte du portail montre son état : porte ouverte, drapeau levé et « ! » dès qu'il y a du courrier. L'auberge a le sien quand on peut commencer des travaux. */
  private raiseFlags(): void {
    const { mailbox, inn } = this;
    const { decorations } = this.content.items;
    const hasMail = this.centre.unread > 0;
    if (mailbox) mailbox.def = decorations.get(hasMail ? MAILBOX.full : MAILBOX.empty) ?? mailbox.def;
    const topOf = (decor: DecorInstance): number => this.world.boundsOf(decor.def, decor).y;
    this.world.notices = [
      ...(mailbox && hasMail ? [{ x: mailbox.x, y: topOf(mailbox) }] : []),
      ...(inn && this.awaitsWorks ? [{ x: inn.x, y: topOf(inn) + GABLE.y, size: GABLE.size }] : []),
    ];
  }

  private get mailbox(): DecorInstance | undefined {
    return this.world.decor.find(({ def }) => def.id === MAILBOX.empty || def.id === MAILBOX.full);
  }

  /** Tout ce qui attend d'être réparé : le toucher dit ce qu'il manque encore, ou propose de commencer. L'auberge aussi, même finie, tant qu'elle porte le « ! ». */
  private get works(): DecorInstance[] {
    return this.nextWorks === null ? [] : this.world.decor.filter(({ def }) => WORKS.test(def.id) || (this.isWorksDue && INN.test(def.id)));
  }

  // ── Créatures ──────────────────────────────────────────────────────────────

  speciesOf(record: CreatureRecord): SpeciesDef {
    return this.content.species.get(record.speciesId) ?? unknownSpecies(record.speciesId);
  }

  /** Fiche d'une créature du joueur ou d'un visiteur. */
  recordOf(uid: string | null): CreatureRecord | undefined {
    return this.roster.find(uid) ?? this.world.findActor(uid)?.record;
  }

  get activeLimit(): number {
    return this.content.ranch.limits.activeCreatures;
  }

  /** Places encore libres dans l'enclos ; jamais négatif, même si la limite vient d'être abaissée. */
  get freePlaces(): number {
    return Math.max(0, this.activeLimit - this.roster.in('active').length);
  }

  /** Sans PC, un ranch plein n'accueille plus personne : il faut d'abord confier quelqu'un. */
  canWelcome(count = 1): boolean {
    return this.freePlaces >= count || this.has('pc');
  }

  /** Le PC se montre une fois obtenu, ou s'il garde encore des Pokémon d'avant : on peut alors les en sortir. */
  get showsPc(): boolean {
    return this.has('pc') || this.roster.in('reserve').length > 0;
  }

  /** Accueille une nouvelle créature ; elle rejoint le PC si le ranch est complet. */
  adopt(speciesId: string, variant?: boolean): CreatureRecord | null {
    const species = this.content.species.get(speciesId);
    if (!species || species.isShelved) return null;
    const isShiny = variant ?? chance(this.shinyOdds(species));
    if (species.dex !== null) void this.sprites.preloadPokemon(species.dex, isShiny);
    const record = newCreature({
      uid: createUid('c'),
      speciesId,
      nickname: this.freshNickname(species),
      variant: isShiny,
      energy: 0.6 + Math.random() * 0.4,
      location: this.freePlaces > 0 ? 'active' : 'reserve',
    });
    this.roster.add(record);
    this.pokedex.meet(speciesId);
    if (record.location === 'active') this.world.addActor(record);
    this.events.emit('rosterChanged', undefined);
    const place = record.location === 'active' ? 'rejoint le ranch' : 'attend au PC (ranch complet)';
    if (record.variant) {
      this.toast(`✨ ${record.nickname} ${place}. Un Pokémon Shiny !`, 'rare');
      const actor = this.world.findActor(record.uid);
      if (actor) this.world.emote(actor, 'music', 3);
    } else {
      this.toast(`${record.nickname} ${place}.`);
    }
    this.save();
    return record;
  }

  /** Accueille pour de bon un visiteur qui a pleinement confiance ; il rejoint la réserve si l'enclos est complet. */
  welcome(uid: string): boolean {
    const actor = this.world.findActor(uid);
    if (!actor?.visit || actor.visit.isLeaving || actor.record.friendship < FULL_TRUST || !this.canWelcome()) return false;
    const { record } = actor;
    const hasRoom = this.freePlaces > 0;
    actor.visit = null;
    Object.assign(record, { nickname: this.freshNickname(actor.species), adoptedAt: Date.now(), location: hasRoom ? 'active' : 'reserve' });
    this.roster.add(record);
    const news = this.noteMeeting(record.speciesId);
    if (hasRoom) this.world.pet(actor);
    else this.world.removeActor(uid);
    this.events.emit('rosterChanged', undefined);
    const place = hasRoom ? 'rejoint le ranch' : 'rejoint le PC (ranch complet)';
    this.toast(`${record.variant ? '✨ ' : ''}${record.nickname} ${place} !${news}`, 'rare');
    this.save();
    return true;
  }

  /** Espèces du Pokédex : celles que l'on peut obtenir, et celles mises de côté que l'on avait déjà. */
  get dexSize(): number {
    return [...this.content.species.values()].filter(({ id, isShelved }) => !isShelved || this.pokedex.hasMet(id)).length;
  }

  /** Formes que cette espèce peut prendre. */
  evolutionsOf(speciesId: string): SpeciesDef[] {
    return this.content.ranch.evolution.enabled ? evolutionsOf(this.content.species, speciesId) : [];
  }

  /** Bonheur demandé pour évoluer : la première évolution d'une lignée est plus facile que les suivantes. */
  evolutionHappiness(speciesId: string): number {
    const [first, next] = this.content.ranch.evolution.happiness;
    return ancestry(this.content.species, speciesId).length > 1 ? next : first;
  }

  /** Fait évoluer une créature de l'enclos, une fois les images de sa nouvelle forme arrivées. */
  async evolve(uid: string, into: string): Promise<void> {
    const record = this.roster.find(uid);
    const target = this.content.species.get(into);
    const from = record?.speciesId;
    if (!record || !target || target.isShelved || target.evolvesFrom !== from || record.happiness < this.evolutionHappiness(target.evolvesFrom)) return;
    await this.sprites.whenReady(target, record.variant);
    // Entre-temps, elle a pu partir en réserve, ou évoluer déjà.
    const actor = this.world.findActor(uid);
    if (actor && record.speciesId === from) actor.evolvesInto ??= target;
  }

  /** Transfère une créature entre l'enclos et la réserve. `arriveAt` : point d'arrivée choisi au ranch. */
  transfer(uid: string, location: CreatureLocation, arriveAt?: Point): boolean {
    return this.transferAll([uid], location, arriveAt) === 1;
  }

  /** Transfère plusieurs créatures, dans la limite des places libres ; renvoie combien ont bougé. */
  transferAll(uids: readonly string[], location: CreatureLocation, arriveAt?: Point): number {
    if (location === 'reserve' && !this.has('pc')) return 0;
    let moved = 0;
    for (const uid of uids) {
      const record = this.roster.find(uid);
      if (!record || record.location === location) continue;
      if (location === 'active' && this.freePlaces === 0) {
        this.toast(`Le ranch est complet (${this.activeLimit} places). ${this.has('pc') ? 'Envoyez d’abord quelqu’un au PC' : 'Confiez d’abord quelqu’un à une famille'}.`, 'warning');
        break;
      }
      record.location = location;
      record.position = null;
      if (location === 'active') this.world.addActor(record, arriveAt);
      else this.world.removeActor(uid);
      moved++;
    }
    if (moved > 0) {
      this.events.emit('rosterChanged', undefined);
      this.save();
    }
    return moved;
  }

  /** Change un surnom ; vide, il est refusé et l'ancien reste. */
  rename(uid: string, nickname: string): void {
    const record = this.roster.find(uid);
    const name = cleanNickname(nickname);
    if (!record || !name || name === record.nickname) return;
    record.nickname = name;
    this.events.emit('rosterChanged', undefined);
    this.save();
  }

  /** Départ définitif. */
  release(uid: string): void {
    this.unbind(uid);
    const record = this.roster.find(uid);
    if (!record) return;
    this.world.removeActor(uid);
    this.roster.remove(uid);
    if (this.view.selectedUid === uid) this.select(null);
    this.events.emit('rosterChanged', undefined);
    this.toast(`${record.nickname} repart vers de nouvelles aventures.`);
    this.save();
  }

  select(uid: string | null): void {
    if (this.view.selectedUid === uid) return;
    this.view.selectedUid = uid;
    this.events.emit('selectionChanged', { uid });
  }

  /** Amène la caméra sur une créature présente au ranch. */
  locate(uid: string): void {
    const actor = this.world.findActor(uid);
    if (actor) this.renderer.camera.glideTo(actor);
  }

  // ── Outils et réglages ─────────────────────────────────────────────────────

  chooseTool(tool: ToolId): void {
    if (this.tool === tool) return;
    if (!this.hasTool(tool)) return;
    this.tool = tool;
    this.view.preview = null;
    this.events.emit('toolChanged', undefined);
  }

  get food(): FoodDef | undefined {
    const { foods } = this.content.items;
    return foods.find((food) => food.id === this.settings.foodId) ?? foods[0];
  }

  get toy(): ToyDef | undefined {
    const { toys } = this.content.items;
    return toys.find((toy) => toy.id === this.settings.toyId) ?? toys[0];
  }

  /** Le terrain que l'on décore. */
  get land(): World {
    return this.house?.world ?? this.world;
  }

  /** Décorations que l'on peut poser ici : toutes celles déjà reçues, dans l'ordre d'items.json. */
  get decorations(): DecorDef[] {
    return [...this.content.items.decorations.values()].filter(({ id, room, mount }) => this.world.garden.souvenirs.has(id) && room !== (this.house ? 'ranch' : 'house') && mount !== 'wallpaper' && mount !== 'floor');
  }

  /** L'objet en main en mode Modification, tant qu'il en reste à poser. */
  get decoration(): DecorDef | undefined {
    return this.decorations.find(({ id }) => id === this.settings.decorId && this.land.garden.stockOf(id) > 0);
  }

  /** Le même, du côté où on le tient. */
  get heldDecor(): DecorDef | undefined {
    const def = this.decoration;
    return def && turned(def, this.heldTurn);
  }

  private get heldTurn(): number {
    return this.held.item === this.settings.decorId ? this.held.turn : 0;
  }

  /** Tourne l'objet en main d'un quart de tour avant de le poser. */
  turnHeld(): void {
    const { decoration: def } = this;
    if (!def || def.turns.length === 0) return;
    this.held = { item: def.id, turn: (this.heldTurn + 1) % (def.turns.length + 1) };
    this.land.playSound('pickup', 1.2);
    this.events.emit('settingsChanged', undefined);
  }

  /** Tourne sur place une décoration déjà posée. */
  turnDecor(record: DecorRecord): void {
    if (this.land.garden.turn(record, this.settings.placement)) this.land.playSound('drop', 1.2);
    else this.toast('Il n’y a pas la place de le tourner ici.');
    this.save();
  }

  /** Prix d'une partie à la fête, en pièces ; 0 pour les machines, qui prennent un ticket, et pour les attractions d'ailleurs. */
  entryOf(id: MinigameId): number {
    const { entry, feats } = this.content.fair;
    return !feats[id] || this.fair.machineOf(id) || this.playsAce(id) ? 0 : this.priceOf({ cost: entry });
  }

  /** Un des quatre as de Lucette, pas encore joué, paie cette partie. */
  playsAce(id: MinigameId): boolean {
    const { carnet, content: { fair } } = this;
    return !!fair.feats[id] && !this.fair.machineOf(id) && Object.keys(ACES).filter((ace) => carnet.has(`lucette.${ace}`)).length > carnet.count(ACE_PLAYED);
  }

  /** Encaisse une partie à la fête : des pièces, ou le ticket de la machine. */
  payEntry(id: MinigameId): boolean {
    const isAce = this.playsAce(id);
    const isPaid = this.fair.useToken(id) && this.centre.spend(this.entryOf(id));
    if (isPaid && isAce) this.carnet.tick(ACE_PLAYED);
    return isPaid;
  }

  /** Prix demandé au joueur ; tout est offert dans le bac à sable. */
  priceOf({ cost }: { cost: number | null }): number {
    return this.settings.sandbox ? 0 : (cost ?? 0);
  }

  /** Pose la décoration choisie au plus près de `target`. */
  placeDecor(target: Point): boolean {
    const { heldDecor: def, heldTurn: turn, content } = this;
    const { garden } = this.land;
    if (!def) return false;
    const { placement } = this.settings;
    const at = garden.aim(def, target, placement);
    if (!garden.canPlace(def, at, placement)) {
      this.toast(def.mount === 'wall' ? 'À accrocher sur le mur du fond, là où il est libre.' : 'Il n’y a pas la place ici.');
      return false;
    }
    if (garden.count >= (this.house ? homeLevelOf(content, this.homeRecord.level).decor : content.ranch.limits.decor)) {
      this.toast(`${this.house ? 'La maison' : 'Le ranch'} compte déjà ${garden.count} décorations : rangez-en une d’abord.`, 'warning');
      return false;
    }
    garden.place({ item: def.id, ...at, ...(turn > 0 && { turn }) });
    this.events.emit('berriesChanged', undefined);
    this.land.playSound('drop', 0.9);
    this.save();
    return true;
  }

  /** Remet le ranch comme au premier jour ; les achats du joueur ne bougent pas. */
  recoverDecor(): void {
    this.world.garden.recover();
    this.world.rebuild();
    this.world.playSound('drop');
    this.events.emit('berriesChanged', undefined);
    this.save();
  }

  /** Range une décoration, prête à être reposée. */
  storeDecor(record: DecorRecord): void {
    this.land.garden.remove(record);
    this.land.playSound('pickup');
    this.events.emit('berriesChanged', undefined);
    this.save();
  }

  /** Prochain agrandissement à acheter ; `undefined` quand le ranch a atteint sa taille finale, ou qu'il est mis de côté. */
  get nextExpansion(): ExpansionDef | undefined {
    const next = this.original.ranch.expansions[this.world.garden.expansions];
    return next?.reputation === null && !this.settings.sandbox ? undefined : next;
  }

  expand(): boolean {
    const { nextExpansion: expansion, world } = this;
    if (!expansion || !this.isOpen(expansion) || !this.centre.spend(this.priceOf(expansion))) return false;
    // Tout se décale : qui était en visite ne saurait plus où il est.
    if (this.live) this.renderer.dissolve(DISGUISE);
    this.interrupt();
    const { tileSize } = this.content.ranch;
    world.garden.follow(expansion, tileSize);
    if (this.agenda.trace) Object.assign(this.agenda.trace, carry(this.agenda.trace, [expansion], tileSize));
    world.garden.expansions++;
    this.layOutRanch();
    this.renderer.camera.glideTo(newLand(expansion, this.content.ranch));
    world.playSound('evolve');
    const places = expansion.activeCreatures > 0 ? ` Il accueille maintenant ${this.activeLimit} Pokémon.` : '';
    this.toast(`Le ranch s’agrandit : ${expansion.name} !${places}`, 'rare');
    this.events.emit('berriesChanged', undefined);
    this.save();
    return true;
  }

  /** Emménage : la maison s'ajoute aux lieux d'« Explorer », et l'auberge devient un vrai centre d'adoption. */
  buyHouse(): boolean {
    const { centre, world } = this;
    if (centre.hasHouse || !this.isOpen(this.original.ranch.house) || !centre.spend(this.priceOf(this.original.ranch.house))) return false;
    centre.hasHouse = true;
    this.agenda.repairs = this.innSteps;
    this.layOutRanch();
    world.playSound('evolve');
    this.toast('Vous voilà chez vous, avec un PC ! La maison vous attend dans Explorer. Et l’auberge devient un centre d’adoption.', 'rare');
    this.events.emit('centreChanged', undefined);
    this.events.emit('rosterChanged', undefined);
    this.save();
    return true;
  }

  buyCharm(): boolean {
    const { centre, world } = this;
    const { charm } = this.original.ranch;
    if (centre.hasCharm || !this.isOpen(charm) || !centre.spend(this.priceOf(charm))) return false;
    centre.hasCharm = true;
    world.playSound('evolve');
    this.toast('Un Charme Chroma de plus ! Les shiny sont encore deux fois plus fréquents.', 'rare');
    this.events.emit('centreChanged', undefined);
    this.save();
    return true;
  }

  // ── Maison ─────────────────────────────────────────────────────────────────

  /** Entre dans la maison ; quelques Pokémon du ranch y sont déjà. */
  enterHouse(): void {
    if (this.outing || this.house || !this.centre.hasHouse) return;
    this.select(null);
    this.interrupt();
    this.leftRanchAt = performance.now();
    this.openHouse();
    this.teach('house');
    if (this.tool !== 'decor') this.chooseTool('hand');
    this.world.playSound('drop');
    this.events.emit('sceneChanged', undefined);
  }

  private openHouse(): void {
    this.house = new House(this.homeRecord, this.content, this.sprites, this.events, this.diagnostics, this.renderer.canvas, this.world.clock, this.world.garden.souvenirs, this.roster.in('active'), { ambience: this.settings.dayNight, unlocked: this.world.unlocked, happinessLimit: this.world.happinessLimit });
    this.localSecrets = new Backstage(this, this.house.world, HOME_SECRETS);
  }

  leaveHouse(): void {
    if (!this.house) return;
    this.house.record();
    this.house = null;
    this.localSecrets = null;
    this.view.preview = null;
    this.world.garden.catchUp((performance.now() - this.leftRanchAt) / 1000);
    this.settleGuests();
    this.world.playSound('drop');
    this.events.emit('sceneChanged', undefined);
    this.save();
  }

  /** La maison du joueur, meublée du nécessaire la première fois. */
  get homeRecord(): HomeRecord {
    return (this.home ??= { level: 1, wall: null, floor: null, decor: this.content.home.start.map((piece) => ({ ...piece })) });
  }

  /** Prochain agrandissement de la maison ; `undefined` quand elle a sa taille finale. */
  get nextHomeLevel(): HomeDef['levels'][number] | undefined {
    return this.content.home.levels[this.homeRecord.level];
  }

  growHouse(): boolean {
    const { nextHomeLevel: next, house } = this;
    if (!next || !house || !this.centre.spend(this.priceOf(next))) return false;
    house.record();
    this.homeRecord.level++;
    this.openHouse();
    this.land.playSound('evolve');
    this.toast(`La maison s’agrandit : ${next.name} !`, 'rare');
    this.events.emit('sceneChanged', undefined);
    this.save();
    return true;
  }

  /** Papiers peints ou sols que l'on possède, ceux d'origine compris. */
  finishes(mount: 'wallpaper' | 'floor'): DecorDef[] {
    const { wallpaper, floor } = this.content.home;
    return [...this.content.items.decorations.values()].filter((def) => def.mount === mount && (def.id === wallpaper || def.id === floor || this.fair.has(def.id)));
  }

  setFinish(def: DecorDef): void {
    this.house?.paper(def);
    this.land.playSound('drop', 1.2);
    this.save();
  }

  /** Une balançoire ou un trampoline que personne n'occupe : on peut lui donner un petit élan. */
  private idleToyAt(point: Point): DecorInstance | undefined {
    const { land } = this;
    return land.decor.find((decor) => isPushable(decor) && land.isDrawnAt(decor.def, decor, point) && !land.actors.some(({ leisure }) => leisure?.decor.x === decor.x && leisure.decor.y === decor.y));
  }

  /** Ce qui répond quand on le touche : la boîte aux lettres, l'auberge en travaux et les maisons du hameau au ranch, la porte et le PC de la maison, et partout les jeux libres. */
  fixtureAt(point: Point): 'door' | 'pc' | 'mailbox' | 'works' | 'neighbour' | 'toy' | null {
    if (this.outing) return null;
    return (this.house ? this.house.fixtureAt(point) : this.buildingAt(point)) ?? (this.idleToyAt(point) ? 'toy' : null);
  }

  /** La maison du hameau sous le doigt. */
  private neighbourAt(point: Point): DecorInstance | undefined {
    const { world } = this;
    return world.decor.find((decor) => HAMLET.test(decor.def.id) && world.isDrawnAt(decor.def, decor, point));
  }

  private buildingAt(point: Point): 'mailbox' | 'works' | 'neighbour' | null {
    // Une petite boîte, un doigt épais : on vise large.
    const isOn = (decor: DecorInstance, margin: number): boolean => {
      const { x, y, width, height } = this.world.boundsOf(decor.def, decor);
      return point.x > x - margin && point.x < x + width + margin && point.y > y - margin * 1.5 && point.y < y + height + margin / 2;
    };
    const { mailbox } = this;
    if (mailbox && isOn(mailbox, FINGER)) return 'mailbox';
    if (this.neighbourAt(point)) return 'neighbour';
    return this.works.some((decor) => isOn(decor, decor.def.id === MAILBOX.broken ? FINGER : 0)) ? 'works' : null;
  }

  /** Où en sont les travaux, en une phrase. */
  get worksNews(): string {
    if (this.isWorksAgreed) return 'Tout le monde est prêt : les travaux commencent dès que la famille est repartie.';
    const { pokemon, points } = this.nextWorks ?? { pokemon: 0, points: 0 };
    const isNew = this.worksDone === 0;
    const start = isNew ? 'L’auberge a bien besoin de travaux.' : 'Les travaux avancent !';
    if (pokemon > 0) return `${start} Encore ${pokemon} Pokémon à accueillir ${isNew ? 'avant de commencer' : 'pour la suite'}.`;
    if (points === 0) return start;
    const level = levelOf(this.centre.reputation + points);
    return level > this.centre.level ? `Prochain chantier au niveau ${level} : les adoptions font connaître l’auberge, et on viendra vous aider.` : 'La suite après quelques adoptions : elles font connaître l’auberge, et on viendra vous aider.';
  }

  useFixture(point: Point): boolean {
    const fixture = this.fixtureAt(point);
    if (fixture === 'door') this.leaveHouse();
    else if (fixture === 'pc') this.events.emit('pcOpened', undefined);
    else if (fixture === 'mailbox') this.events.emit('mailboxOpened', undefined);
    else if (fixture === 'works' && this.awaitsWorks) this.events.emit('worksOpened', undefined);
    else if (fixture === 'works') this.toast(this.worksNews);
    else if (fixture === 'neighbour') this.toast(AT_HOME[this.neighbourAt(point)!.def.id] ?? NOBODY);
    else if (fixture === 'toy') nudge(this.idleToyAt(point)!, point, this.land);
    return fixture !== null;
  }

  private spend(price: number, what: string): boolean {
    const { garden } = this.world;
    if (garden.berries < price) {
      this.toast(`${what} : il manque ${plural(price - garden.berries, 'baie')}. Jouez à la baie perchée en forêt pour en gagner.`);
      return false;
    }
    garden.berries -= price;
    this.events.emit('berriesChanged', undefined);
    return true;
  }

  /** Quelqu'un emménage au hameau : sa maison s'anime, et il n'en ressort qu'une fois ses affaires posées. */
  moveIn(row: number): void {
    this.passersby.newcomer = row;
    this.layOutRanch();
  }

  /** Applique au monde les travaux, les agrandissements et la maison. */
  layOutRanch(): void {
    this.content = { ...this.original, ranch: this.ownRanch };
    this.isDisguised = false;
    this.world.sky.configure(this.content.ranch);
    this.centre.season = this.sprites.season = this.world.sky.season?.id ?? null;
    this.settleTrace();
    this.world.applyContent(this.content, this.sprites);
    this.updateUnlocks();
    this.raiseFlags();
    this.renderer.refresh(this.sprites);
  }

  ringBell(at: Point): void {
    this.world.ringBell(at, this.settings.formation);
  }

  setFormation(formation: Formation): void {
    this.changeSettings({ formation });
  }

  changeSettings(changes: Partial<Settings>): void {
    Object.assign(this.settings, changes);
    this.applySettings();
    this.save();
  }

  toast(message: string, tone: ToastTone = 'info'): void {
    this.events.emit('toast', { message, tone });
  }

  // ── Assets ─────────────────────────────────────────────────────────────────

  /**
   * Relit tous les fichiers de public/assets/ sans interrompre la partie. Si un registre est
   * illisible, l'ancien contenu reste en place et l'erreur est renvoyée pour affichage.
   */
  async reloadAssets(): Promise<string[]> {
    this.loader.refresh();
    const { content, failures } = await loadContent(this.loader, this.diagnostics);
    if (failures.length > 0) return failures;
    const sprites = await SpriteBank.load(content, this.loader, this.diagnostics);
    // Registre réparé après un démarrage de secours : chacun retrouve la place qu'il occupait avant.
    const before = this.startupFailures.length > 0 ? this.snapshot() : null;
    this.startupFailures = [];
    this.original = content;
    this.sprites = sprites;
    this.goHome();
    this.leaveHouse();
    this.interrupt();
    this.layOutRanch();
    void this.hangPhotos();
    void this.audio.load(content.ranch.sounds, this.loader);
    this.events.emit('contentReloaded', undefined);
    if (this.awaitsStarters) {
      const { settings } = this;
      this.restore(null);
      this.changeSettings(settings);
    } else if (before) this.restore(before);
    return [];
  }

  // ── Sauvegarde ─────────────────────────────────────────────────────────────

  startAutosave(): void {
    // Un premier essai tout de suite : si le navigateur refuse, mieux vaut le savoir avant d'avoir joué.
    this.save();
    setInterval(() => this.save(), AUTOSAVE_INTERVAL_MS);
    // Fermeture d'onglet, changement d'application sur mobile : dernier moment fiable pour écrire.
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'hidden') this.save();
    });
    window.addEventListener('pagehide', () => this.save());
    window.addEventListener('storage', () => void this.ownsSave());
  }

  save(): void {
    if (this.awaitsStarters || !this.ownsSave()) return;
    if (this.isTesting) this.fillPurses();
    this.setSaving(this.storage.write(this.snapshot()) ? 'automatic' : 'refused');
  }

  snapshot(): SaveFile {
    // Registre illisible au démarrage : la carte n'est peut-être qu'une carte de secours, les vraies positions sont gardées.
    if (this.startupFailures.length === 0) {
      for (const actor of this.world.actors) {
        const resting = actor.isAloft ? this.world.terrain.nearestWalkable(actor) : actor;
        actor.record.position = { x: Math.round(resting.x), y: Math.round(resting.y) };
      }
    }
    const outing = this.outing?.isTrial ? null : this.outing;
    if (outing) this.centre.biomes[outing.biome.id] = outing.snapshot();
    this.house?.record();
    const { hour, day } = this.world.clock;
    return createSaveFile({
      clock: { hour, day },
      settings: this.settings,
      creatures: this.roster.all,
      pokedex: this.pokedex.snapshot(),
      visitors: this.world.visitors.snapshot(),
      guests: this.world.guests.all.map(({ stay }) => stay),
      acquaintances: this.world.visitors.acquaintances,
      eggs: this.world.nursery.snapshot(),
      garden: this.world.garden.snapshot(),
      gifts: this.world.gifts.snapshot(),
      centre: { ...this.centre.snapshot(), fair: this.fair.snapshot(), home: this.home },
      days: this.agenda.snapshot(),
      // En promenade, c'est le ciel du lieu qui avance ; dans la maison, celui du ranch attend.
      sky: (outing ?? this).world.sky.snapshot(),
    });
  }

  // ── Partie de test ─────────────────────────────────────────────────────────

  get isTesting(): boolean {
    return this.storage.isTesting;
  }

  /** Ouvre une copie de la partie, au dernier niveau et avec de l'argent à volonté. Renvoie `false` si la vraie n'est pas à l'abri. */
  startTest(): boolean {
    this.save();
    if (this.isTesting || this.saving !== 'automatic') return false;
    const copy = structuredClone(this.snapshot());
    this.storage.switchTo(true);
    this.restore(copy);
    this.centre.reputation = Math.max(this.centre.reputation, TOP_REPUTATION);
    this.settings.taughtLevel = this.centre.level;
    this.fillPurses();
    this.updateUnlocks();
    this.centre.welcomeFamilies();
    this.events.emit('rosterChanged', undefined);
    this.save();
    return true;
  }

  /** Reprend la vraie partie où on l'avait laissée. */
  leaveTest(): void {
    if (!this.isTesting || !this.ownsSave()) return;
    this.storage.switchTo(false);
    this.restore(this.storage.read());
    this.save();
  }

  private fillPurses(): void {
    if (Math.min(this.centre.money, this.fair.money) >= TEST_MONEY) return;
    this.centre.money = Math.max(this.centre.money, TEST_MONEY);
    this.fair.money = Math.max(this.fair.money, TEST_MONEY);
    this.events.emit('centreChanged', undefined);
    this.events.emit('fairChanged', undefined);
  }

  forgetUnreadableSave(): void {
    this.storage.forgetUnreadable();
  }

  /** Vérifie un fichier de sauvegarde sans l'appliquer ; lève une erreur explicite s'il est inutilisable. */
  async readSaveFile(file: File): Promise<SaveReading> {
    return parseSaveFile(await file.text());
  }

  /** Remplace la partie en cours par une sauvegarde importée. */
  importSave(save: SaveFile): void {
    this.restore(save);
    this.save();
  }

  /** Nouvelle partie, avec ses premiers pensionnaires et un Pokédex à remplir ; seuls les réglages de confort restent. */
  startOver(): void {
    const { dayNight, muted, formation, weather } = this.settings;
    this.restore(null);
    this.changeSettings({ dayNight, muted, formation, weather });
  }

  /** Faux dès qu'un autre onglet a repris la partie. */
  private ownsSave(): boolean {
    if (this.storage.isOutdated) this.setSaving('elsewhere');
    return this.saving !== 'elsewhere';
  }

  private setSaving(status: SavingStatus): void {
    if (this.saving === status) return;
    this.saving = status;
    this.events.emit('savingChanged', undefined);
  }

  private restore(save: SaveFile | null): void {
    this.tutorial = null;
    if (this.outing) {
      this.outing = null;
      this.events.emit('sceneChanged', undefined);
    }
    if (this.house) {
      this.house = null;
      this.events.emit('sceneChanged', undefined);
    }
    this.localSecrets = null;
    this.home = save?.centre?.home ?? null;
    this.live = null;
    this.world.clear();
    this.select(null);
    this.world.sky.restore(save?.sky ?? null, save?.clock.day ?? 1);
    this.world.sky.isCalm = true;
    this.world.sky.enabled = save?.settings.weather ?? DEFAULT_SETTINGS.weather;
    this.world.garden.restore(save?.garden ?? null, save ? Math.max(0, (Date.now() - Date.parse(save.savedAt)) / 1000) || 0 : 0);
    this.centre.restore(save?.centre ?? null);
    // Une famille ne peut pas attendre une espèce mise de côté depuis.
    this.centre.requests = this.centre.requests.filter(({ wish }) => wish.kind === 'type' || !this.content.species.get(wish.value)?.isShelved);
    this.fair.restore(save?.centre?.fair ?? null);
    this.fetchPlushes();
    const days = save ? (save.days ?? this.daysBefore(save)) : NEW_DAYS;
    this.agenda.restore({ ...days, grounds: days.grounds ?? this.groundsBefore(days), learned: days.learned ?? this.learnedBefore(days, save) });
    this.lessons = [];
    void this.hangPhotos();
    this.layOutRanch();
    this.isConverted = false;
    this.awaitsStarters = !save && this.content.species.size === 0;
    if (save) {
      this.settings = { ...save.settings };
      Object.assign(this.world.clock, wakeUp(save));
      this.roster.replaceAll(save.creatures);
      this.agenda.duos = this.agenda.duos.filter((pair) => pair.every((uid) => this.roster.find(uid)));
      // Une partie d'avant le centre : tout le monde passe au PC, d'où chacun peut revenir quand on veut.
      this.isConverted = save.centre === null;
      if (this.isConverted) for (const record of this.roster.in('active')) Object.assign(record, { location: 'reserve', position: null });
    } else {
      this.settings = { ...DEFAULT_SETTINGS, dayNight: this.content.ranch.dayNight.enabled };
      this.world.clock.hour = this.content.ranch.dayNight.startHour;
      this.world.clock.day = 1;
      this.roster.replaceAll(this.createStarters());
    }
    this.pokedex.replaceAll(save?.pokedex ?? { seen: [], met: [], befriended: {} });
    // Une partie d'avant le décompte : ceux que l'on a encore, ou que l'on a confiés, en tiennent lieu.
    if (save?.pokedex.befriended === null) for (const { speciesId } of [...this.roster.all, ...(save.centre?.album ?? [])]) this.pokedex.befriend(speciesId);
    for (const { speciesId } of this.roster.all) this.pokedex.meet(speciesId);
    // Une limite abaissée depuis (ou un fichier importé) ne doit pas surcharger l'enclos. Mais si un registre
    // est illisible, la limite n'est qu'une valeur par défaut : personne ne déménage à cause d'une faute de frappe.
    if (this.startupFailures.length === 0) this.roster.in('active').slice(this.activeLimit).forEach((record) => (record.location = 'reserve'));
    for (const record of this.roster.in('active')) this.world.addActor(record);
    this.world.visitors.restore(save?.visitors ?? []);
    this.world.guests.restore(save?.guests ?? [], this.bagSpots(save?.guests.length ?? 0), isBedtime(this.world.clock.hour));
    this.world.visitors.acquaintances = save?.acquaintances ?? [];
    this.world.nursery.restore(save?.eggs ?? []);
    this.world.gifts.restore(save?.gifts ?? []);
    // Ce qui était déjà obtenu n'est pas annoncé de nouveau.
    this.updateUnlocks();
    this.centre.welcomeFamilies();
    this.applySettings();
    this.events.emit('rosterChanged', undefined);
  }

  /** Une partie d'avant les journées : les travaux que ses Pokémon ont déjà mérités sont faits. La balle, elle, ne vient que de l'enfant d'à côté. */
  private daysBefore({ creatures, centre }: SaveFile): DaysRecord {
    const steps = this.original.ranch.renovation.steps.slice(0, this.innSteps);
    const welcomed = creatures.length + (centre?.album.length ?? 0);
    const repairs = this.centre.hasHouse ? steps.length : steps.filter(({ pokemon }) => welcomed >= pokemon).length;
    // Son facteur est déjà connu : pas de mot de bienvenue.
    return { ...NEW_DAYS, repairs, memories: repairs, papi: this.centre.level, seen: repairs > 0 ? { mail: { day: 0, times: 1 } } : {} };
  }

  /** Une partie d'avant les chantiers des alentours : ceux que sa réputation a déjà mérités sont faits. */
  private groundsBefore({ repairs }: DaysRecord): number {
    const { steps } = this.original.ranch.renovation;
    return repairs < this.innSteps ? 0 : steps.slice(this.innSteps).filter(({ points }) => this.centre.reputation >= points).length;
  }

  /** Une partie d'avant les pages d'explication : rien de ce qu'elle a déjà vécu ne lui est expliqué de nouveau. */
  private learnedBefore({ seen }: DaysRecord, save: SaveFile | null): DiscoveryId[] {
    const { centre, world } = this;
    const isPlayed = centre.album.length > 0;
    const known: Partial<Record<DiscoveryId, boolean>> = {
      adoption: isPlayed,
      rarity: centre.level > 2,
      shiny: save?.creatures.some(({ variant }) => variant) ?? false,
      wish: centre.level > 2,
      house: centre.hasHouse,
      season: world.clock.day > (this.content.ranch.seasons.days ?? 7),
      mail: centre.letters.length > 0,
      child: (seen.neighbourAsks?.times ?? 0) > 0,
      friends: OLD_FRIENDS.some((friend) => isHelped(this.agenda, friend)),
      worry: ['pail', 'balloon', 'quarrel', 'sleepless', 'roof'].some((id) => seen[id]),
    };
    return DISCOVERIES.filter((id) => known[id] ?? id in seen);
  }

  /** Annonce les allées et venues des visiteurs, et les note au Pokédex. */
  private greetVisitors(): void {
    // Le tout premier client de l'auberge : on apprend à lire sa bulle.
    this.events.on('guestChanged', ({ guest: { stay } }) => {
      if (stay.fancy && stay.granted.length === 0 && this.agenda.timesOf('guest') === 1) this.toast(`${stay.creature.nickname} a une envie : portez-le là où sa bulle le montre !`, 'rare');
    });
    this.events.on('visitorArrived', ({ uid, byWater, isReturning }) => {
      const record = this.recordOf(uid);
      if (!record) return;
      const isFirst = this.pokedex.seenCount === this.pokedex.metCount;
      this.pokedex.see(record.speciesId);
      const name = `${record.variant ? '✨ ' : ''}${record.nickname}`;
      const news = isReturning ? `${name} est de retour, et se souvient de vous.` : `Un visiteur ! ${name} sauvage arrive ${byWater ? 'par la mare' : 'de la forêt'}.`;
      this.toast(isFirst && this.has('food') ? `${news} Lancez-lui des baies pour gagner sa confiance.` : news, record.variant ? 'rare' : 'info');
    });
    this.events.on('visitorTrusts', ({ uid }) => {
      const record = this.recordOf(uid);
      if (record) this.toast(`${record.nickname} vous fait confiance : ouvrez sa fiche pour l’accueillir !`, 'rare');
    });
    this.events.on('visitorLeft', ({ uid }) => {
      if (this.view.selectedUid === uid) this.select(null);
    });
  }

  /** Suit les évolutions, les œufs et les naissances. */
  private watchFamilies(): void {
    this.events.on('happinessChanged', ({ uid, before }) => {
      const record = this.roster.find(uid);
      if (!record || record.happiness <= before) return;
      const needed = this.evolutionHappiness(record.speciesId);
      if (before < needed && record.happiness >= needed && this.evolutionsOf(record.speciesId).length > 0) this.toast(`${record.nickname} est prêt à évoluer : ouvrez sa fiche !`, 'rare');
    });
    this.events.on('creatureEvolved', ({ uid, from }) => {
      const record = this.roster.find(uid);
      if (!record) return;
      const species = this.speciesOf(record);
      const before = record.nickname;
      // Un surnom choisi reste ; « Évoli » ou « Évoli 2 » suivent la nouvelle espèce.
      const isDefaultName = before.replace(/ \d+$/, '') === cleanNickname(from.name);
      if (isDefaultName) record.nickname = this.freshNickname(species);
      this.toast(`${before} a évolué en ${species.name} !${this.noteMeeting(species.id)}`, 'rare');
      this.events.emit('rosterChanged', undefined);
      this.save();
    });
    this.events.on('eggFound', ({ id }) => {
      const parents = this.world.nursery.find(id)?.parents.map((uid) => this.roster.find(uid)?.nickname) ?? [];
      this.toast(`${parents.join(' et ')} ont trouvé un œuf ! Gardez-le au chaud.`, 'rare');
      this.save();
    });
    this.events.on('eggHatched', ({ egg }) => this.welcomeNewborn(egg));
  }

  private watchGarden(): void {
    this.events.on('harvestReady', () => this.toast('Des baies sont mûres : cliquez sur un arbre pour les cueillir.', 'rare'));
    this.events.on('berriesHarvested', ({ count, isFirst }) => {
      if (!isFirst) return;
      this.toast(`${plural(count, 'baie')} au panier ! Gardez-les : elles attirent les espèces que vous connaissez bien.`, 'rare');
    });
  }

  /** Annonce les saisons, et chaque temps la première fois qu'on le rencontre. */
  private watchSky(): void {
    this.events.on('seasonChanged', ({ season }) => {
      this.dressForSeason();
      this.settleTrace(season.id);
      this.world.rebuild();
      const news = `${season.name} ! ${season.message}`.trim();
      if (!this.teach('season', news)) this.toast(news, 'rare');
      this.save();
    });
    this.events.on('weatherComing', ({ weather, isFirst }) => {
      if (!isFirst || !weather.message) return;
      this.toast(`${weather.message}${weather.types.length > 0 ? ` Les Pokémon ${enumerate(weather.types)} adorent ça.` : ''}`);
    });
    this.events.on('weatherChanged', () => this.scene.world.weatherTurned());
  }

  /** Met le ranch, et le biome où l'on se promène, aux couleurs de la saison, si elle a changé. */
  private dressForSeason(): void {
    // Là où règne une seule saison, rien ne change ; le ranch se mettra à jour au retour.
    if (this.outing?.biome.place.climate) return;
    const { world, renderer } = this.outing ?? this;
    const season = world.sky.season?.id ?? null;
    if (this.sprites.season === season) return;
    this.centre.season = this.sprites.season = season;
    renderer.changeSeason();
    if (this.outing) this.renderer.refresh(this.sprites);
  }

  private watchGifts(): void {
    this.events.on('decorTried', ({ uid, def }) => {
      const record = this.roster.find(uid);
      if (record) this.toast(`${record.nickname} vient essayer votre nouveauté : ${def.name}.`);
    });
    this.events.on('giftBrought', ({ parcel: { giverName } }) => {
      const isFirst = this.world.garden.souvenirs.size === 0;
      this.toast(`${giverName} vous apporte un cadeau !${isFirst ? ' Cliquez sur le paquet pour l’ouvrir.' : ''}`, 'rare');
      this.save();
    });
    this.events.on('giftOpened', ({ parcel: { giverName }, souvenir, berries, isNew }) => {
      if (souvenir) {
        const { catalogue } = this.world.gifts;
        const found = catalogue.filter(({ id }) => this.world.garden.souvenirs.has(id)).length;
        this.toast(`${giverName} vous offre : ${souvenir.name} !${isNew ? ` Souvenir ${found} sur ${catalogue.length}, à poser avec l’outil Décorer.` : ' Encore un, pour décorer.'}`, 'rare');
        // L'outil Décorer s'ouvrira sur ce souvenir.
        this.decorMode = 'place';
        this.changeSettings({ decorId: souvenir.id });
      } else {
        this.toast(`${giverName} vous offre ${plural(berries, 'baie')} !`, 'rare');
        this.save();
      }
    });
  }

  private welcomeNewborn({ speciesId, variant, x, y }: Egg): void {
    const species = this.content.species.get(speciesId) ?? unknownSpecies(speciesId);
    const hasRoom = this.freePlaces > 0;
    const record = newCreature({ uid: createUid('c'), speciesId, nickname: this.freshNickname(species), variant, location: hasRoom ? 'active' : 'reserve', position: { x, y } });
    this.roster.add(record);
    if (hasRoom) this.world.celebrateBirth(record);
    this.world.playSound('hatch');
    const news = this.noteMeeting(speciesId);
    this.toast(`${variant ? '✨ ' : ''}${record.nickname} est sorti de l’œuf !${hasRoom ? '' : ' Il vous attend au PC (ranch complet).'}${news}`, 'rare');
    this.events.emit('rosterChanged', undefined);
    this.save();
  }

  /** Inscrit une espèce au Pokédex ; renvoie la nouvelle à annoncer si c'est une première. */
  private noteMeeting(speciesId: string): string {
    return this.pokedex.meet(speciesId) ? ` Nouvelle espèce au Pokédex : ${this.pokedex.metCount} sur ${this.dexSize}.` : '';
  }

  /** Premiers pensionnaires : ceux de ranch_config.json. Sans aucun, le ranch ouvre vide. */
  private createStarters(): CreatureRecord[] {
    const { species, ranch } = this.content;
    const starters = ranch.starters.filter((id) => species.has(id));
    const taken = new Set<string>();
    const places: Point[] = [];
    return starters.map((speciesId) => {
      const def = species.get(speciesId)!;
      const nickname = this.freshNickname(def, taken);
      taken.add(nickname);
      const position = this.starterPlace(places);
      places.push(position);
      const isShiny = chance(this.shinyOdds(def));
      if (def.dex !== null && isShiny) void this.sprites.preloadPokemon(def.dex, true);
      return newCreature({ uid: createUid('c'), speciesId, nickname, variant: isShiny, energy: 0.6 + Math.random() * 0.4, position });
    });
  }

  /** Place libre dans la vue d'ouverture : la plus à l'écart des pensionnaires déjà installés. */
  private starterPlace(others: readonly Point[]): Point {
    const { view } = this.content.ranch;
    const room = (point: Point): number => Math.min(Number.MAX_VALUE, ...others.map((other) => distance(point, other)));
    let best: Point | null = null;
    for (let attempt = 0; attempt < 12; attempt++) {
      const point = this.world.terrain.randomWalkable(view, 20, 170);
      if (point && (!best || room(point) > room(best))) best = point;
    }
    return best ?? view;
  }

  /** Surnom encore libre, tiré de la liste de ranch_config.json (« Noisette 2 » quand elle est épuisée). */
  private freshNickname(species: SpeciesDef, taken: ReadonlySet<string> = new Set()): string {
    const used = new Set([...taken, ...this.roster.all.map((record) => record.nickname)]);
    const { nicknames } = this.content.ranch;
    const names = (nicknames.length > 0 ? nicknames : [species.name]).map(cleanNickname);
    for (let number = 1; ; number++) {
      const free = pick(names.map((name) => (number === 1 ? name : `${name} ${number}`)).filter((name) => !used.has(name)));
      if (free) return free;
    }
  }

  private updateUnlocks(): void {
    this.world.happinessLimit = this.settings.sandbox ? 100 : happinessLimitOf(this.centre.level);
    if (this.house) this.house.world.happinessLimit = this.world.happinessLimit;
    this.world.unlock(new Set(FEATURES.filter((feature) => this.has(feature))));
    this.world.wishes.games = this.attractions.map(({ attraction }) => attraction.game);
    for (const biome of this.content.biomes) this.knownLevels.set(biome.id, this.levelOf(biome));
    if (!this.hasTool(this.tool)) this.chooseTool('hand');
  }

  private applySettings(): void {
    this.updateUnlocks();
    this.world.ambience = this.settings.dayNight;
    this.world.sky.enabled = this.settings.weather;
    if (this.outing) {
      this.outing.world.ambience = this.settings.dayNight;
      this.outing.world.sky.enabled = this.settings.weather;
    }
    if (this.house) this.house.world.ambience = this.settings.dayNight;
    this.dressForSeason();
    this.world.gifts.prefersSouvenirs = this.settings.sandbox;
    this.audio.muted = this.settings.muted;
    this.events.emit('settingsChanged', undefined);
  }
}

/** Le jour et l'heure que l'on retrouve : après une longue absence, un nouveau matin. */
function wakeUp({ clock: { hour, day }, savedAt }: SaveFile): { hour: number; day: number } {
  const absence = (Date.now() - Date.parse(savedAt)) / 3_600_000;
  return absence > ABSENCE ? { hour: MORNING, day: hour < MORNING ? day : day + 1 } : { hour, day };
}
