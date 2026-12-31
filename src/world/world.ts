import { Director } from '../ai/director';
import { REUNION_DURATION } from '../ai/behaviours/gather';
import { switchState, think } from '../ai/brain';
import { settleToy } from '../ai/behaviours/games';
import { isGame, isStanding, reserve, type Leisure } from '../ai/leisure';
import type { SpriteBank } from '../assets/bank';
import { mapScale } from '../assets/sheet';
import { newCreature } from '../centre/nature';
import { contented, COSY } from '../centre/reputation';
import type { EventBus } from '../core/events';
import type { GameEvents } from '../core/gameEvents';
import { chance, clamp, createUid, damp, distance, randomBetween, TAU } from '../core/math';
import type { Print } from '../outing/trail';
import type { CreatureRecord, DecorDef, DecorRecord, EmoteKind, Fancy, Feature, FoodDef, GameContent, ItemDef, LeisureAction, Point, RanchConfig, Rect, RequestRecord, SeasonTrace, SoundId, ToyDef, SpeciesDef } from '../core/types';
import type { Diagnostics } from '../data/diagnostics';
import { RANCH_FILE } from '../data/ranch';
import { unknownSpecies } from '../data/species';
import { Actor } from './actor';
import { DayClock } from './clock';
import { colliders, placeDecor } from './decor';
import type { Duo } from './duo';
import { Garden } from './garden';
import { Gifts } from './gifts';
import { Guests } from './guests';
import { arrangeFormation, assignSlots, type Formation } from './formation';
import { Nursery } from './nursery';
import { GRAVITY, launchTowards, stepBody, type Body, type Material } from './physics';
import { Sky } from './sky';
import { Terrain } from './terrain';
import { nobody, Partings, type Prop, type Walker } from './partings';
import { Rink } from './rink';
import { PETTABLE_TRUST, Visitors } from './visitors';
import { Wishes } from './wishes';
import { Flurry } from './flurry';
import { Glimmers } from './glimmers';
import type { Grip } from './grip';
import { Food, FOOD_BITES, Toy, turned, type Clipping, type DecorInstance, type Emote } from './things';

const FOOD_MATERIAL: Material = { bounce: 0.42, friction: 6, carry: 18 };
/** Élan qu'un jouet garde en retombant sur la rive. */
const TOY_CARRY = 110;
const MAX_FLING_SPEED = 620;
/** Autour de la balle que quelqu'un attend, un toucher à cette distance compte : elle roule, et les Pokémon la poussent. */
const LOST_TOY_REACH = 18;
/** Pixels ajoutés autour d'un Pokémon qui a besoin de nous : un doigt est épais, et il bouge. */
const CARE_MARGIN = 9;
/** Un jouet lâché hors de l'enclos rejoint la rive en suivant l'élan du geste pendant ce temps. */
const FLING_REACH = 0.5;
/** Confiance que gagne un visiteur à chaque partie de balle. */
const VISITOR_WARMTH = 2;
/** Part de son bonheur qu'une créature du ranch transmet au visiteur avec qui elle bavarde. */
const VOUCHING = 0.12;
/** La nourriture préférée fait davantage plaisir. */
const FAVORITE_BONUS = 1.5;
const GLOW_FADE = 1.3;
/** Dans le sable : une trace tous les tant de pixels, de part et d'autre du chemin, qui tient ce nombre de secondes. */
const TRACK_STRIDE = 9;
const TRACK_SPREAD = 2.5;
const TRACK_LIFE = 14;
/** Chance que l'on s'éloigne quand même de son élément : au sec pour un type Eau, dans l'eau pour les autres. */
const ASHORE = 0.1;
const PADDLING = 0.1;
/** Deux créatures trop serrées s'écartent à petits pas, d'autant plus vite qu'elles se chevauchent, en pixels par seconde ; à `CLOSE` près, elles restent côte à côte. */
const YIELD = { least: 14, ease: 7, most: 80 } as const;
const CLOSE = 1.5;
/** La place que prend quelqu'un debout, en rayon. */
const PERSON = 9;
/** Un jouet arrêté que l'on ne voit pas se remet à rouler, toutes les tant de secondes. */
const LOST = 2;
/** En chemin, elle se laisse ralentir et écarter jusqu'à cette part de son allure. */
const PASSING = { slowed: 0.55, aside: 0.5 } as const;
/** Trop lente pour qu'on sache où elle va : elle regarde toujours du même côté. */
const HEADING = 9;
/** Volume du ressac, de 0 à 1. */
const SURF_VOLUME = 0.75;

/** Trace de pas dans le sable. */
export interface Track extends Point {
  /** Instant où elle a fini de s'effacer. */
  fadesAt: number;
}

/** Un petit souci, qui se règle du bout du doigt. */
export interface Care {
  /** Ceux qu'il concerne : on les attrape facilement, même au milieu des autres. */
  readonly actors: readonly Actor[];
  petted(actor: Actor): void;
  /** On vient de le reposer. */
  dropped?(actor: Actor): void;
  /** L'endroit du décor qu'il faut toucher, et ce qui se passe alors. */
  isTarget?(point: Point): boolean;
  tapped?(point: Point): void;
  /** Ce que l'on prend et que l'on fait glisser. */
  readonly grip?: Grip;
}

/** Une photo que l'on nous demande : ce qu'elle doit montrer, et si c'est le bon moment. */
export interface Brief {
  /** Qui la voudrait : sa bulle montre quoi. */
  readonly author: Walker;
  readonly since: number;
  readonly picture: readonly Fancy[];
  readonly label: string;
  /** Ce qui manquait à la photo que l'on vient de prendre. */
  readonly advice: string | null;
  readonly isReady: boolean;
  /** Autour de ce qu'il faut voir, en pixels du monde. */
  readonly frames: readonly Rect[];
  /** On le touche sans ouvrir sa fiche. */
  includes(actor: Actor): boolean;
  petted(actor: Actor): void;
  dropped(actor: Actor): void;
  /** Une photo vient d'être prise, qui montre cet endroit : vrai si c'est la bonne. */
  shot(view: Rect, isHers?: boolean): boolean;
}

/** Une famille venue sur place, qui n'arrive pas à se décider : à nous de lui présenter chacun, puis d'en choisir un. */
export interface Choice {
  readonly request: RequestRecord;
  /** Ces gens-là repartiront avec celui que l'on choisit. */
  readonly duo: Duo;
  readonly options: readonly Option[];
  /** Celui qu'on lui a présenté en dernier. */
  readonly picked: Option | null;
  /** Pour voir : personne ne s'en ira. */
  readonly isTrial: boolean;
  /** Où regarder. */
  readonly view: Point;
  present(option: Option): void;
  /** Elle repart sans personne ; `isHappy` : pour voir, on a choisi quand même. */
  close(isHappy?: boolean): void;
}

/** L'un de ceux entre lesquels elle hésite, et les étoiles qu'elle lui donne. */
export interface Option {
  readonly actor: Actor;
  readonly stars: number;
  /** On le lui a présenté : on sait ce qu'elle en pense. */
  isKnown: boolean;
}

export interface BellCall extends Point {
  startedAt: number;
  endsAt: number;
  /** Secondes de plus qu'ils passent ensemble, une fois tous arrivés ; sinon, le temps d'une réunion. */
  stay?: number;
  /** Place réservée à chaque créature de l'enclos, y compris celles qui sont en l'air au moment de l'appel. */
  places: ReadonlyMap<Actor, Point>;
}

/** Ce qu'apporte une caresse, les premières fois de la journée. */
const PET_JOY = 2;
/** Ce que l'on regarde ou renifle : y lâcher quelqu'un ne l'y installe pas. */
const WATCHED: ReadonlySet<LeisureAction> = new Set(['admire', 'sniff', 'snack', 'shelter']);
/** Et une partie de balle. */
const PLAY_JOY = 2;
/** Ce qui reste au sol du rendez-vous d'une saison ; en été, ce sont des lucioles au-dessus de l'eau. */
const TRACES: Readonly<Record<string, string>> = { spring: 'petal_carpet', autumn: 'leaf_pile', winter: 'snow_pal' };

/** La zone où se cache celui que l'on cherche. */
export interface Lair extends Point {
  radius: number;
  age: number;
}

/** L'enclos vivant : créatures présentes, objets au sol, décor et ambiance. */
export class World {
  terrain!: Terrain;
  decor: DecorInstance[] = [];
  readonly actors: Actor[] = [];
  /** Joueurs de cache-cache : on les dessine quand ils se montrent, mais ils ne vivent plus leur vie. */
  hiders: Actor[] = [];
  /** Ceux qui tiennent une attraction : on peut leur parler, mais ils ne bougent pas de leur place. */
  readonly hosts: Actor[] = [];
  /** Parmi eux, ceux qui détalent : un viseur les désigne au joueur. */
  hunted: Actor[] = [];
  /** Traces qu'ils laissent au sol. */
  prints: readonly Print[] = [];
  /** Les zones où les chercher, une fois la piste finie. */
  lairs: Lair[] = [];
  /** Où mène la piste, quand sa suite est hors de l'écran. */
  guide: Point | null = null;
  /** Traces de tous ceux qui marchent sur le sable, les plus anciennes d'abord. */
  readonly tracks: Track[] = [];
  foods: Food[] = [];
  toys: Toy[] = [];
  emotes: Emote[] = [];
  /** Brins d'herbe coupée qui volent. */
  clippings: Clipping[] = [];
  /** Pétales et feuilles qui volent, puis jonchent le sol. */
  readonly flurry = new Flurry();
  readonly glimmers = new Glimmers();
  /** Ce qu'a laissé le rendez-vous de la saison : un tas de feuilles, un bonhomme de neige. */
  trace: DecorInstance | null = null;
  bellCall: BellCall | null = null;
  readonly clock: DayClock;
  readonly visitors: Visitors;
  readonly nursery: Nursery;
  readonly garden: Garden;
  readonly gifts: Gifts;
  /** Les Pokémon que des voyageurs laissent en pension. */
  readonly guests: Guests;
  readonly sky: Sky;
  readonly wishes = new Wishes(this);
  /** Familles venues chercher le Pokémon qu'on leur a confié. */
  readonly partings = new Partings(this);
  /** Qui passe sur la route, et le hameau devant le ranch : ils n'y entrent jamais. */
  roadside = nobody();
  /** Les gens du lieu, et ce qui se cache un peu partout (src/secrets). */
  wings = nobody();
  /** Les autos de la fête foraine. */
  readonly rink = new Rink();
  /** Endroits qui attendent le joueur, la boîte aux lettres pleine, l'auberge dont les travaux peuvent commencer, et ce qu'une visite lui demande : un « ! » sautille au-dessus. */
  notices: (Point & { size?: number })[] = [];
  hint: Point | null = null;
  /** Le petit souci du moment : ce que le joueur touche passe d'abord par là. */
  care: Care | null = null;
  brief: Brief | null = null;
  choice: Choice | null = null;
  /** Endroit que regarde le joueur, si on le connaît : ses meilleures amies viennent l'y rejoindre. */
  attention: Point | null = null;
  /** Nouveautés déjà obtenues par le joueur ; les autres n'ont encore aucun effet. */
  unlocked: ReadonlySet<Feature> = new Set();
  /** Bonheur qu'un Pokémon peut atteindre pour l'instant : il grandit avec la réputation. */
  happinessLimit = 100;
  /** Chances qu'un nouveau venu soit shiny, Charmes Chroma compris. */
  shinyOdds: (species: SpeciesDef) => number = ({ variantChance }) => variantChance;
  /** L'inséparable de cette créature, s'il est au ranch lui aussi. */
  partnerOf: (actor: Actor) => Actor | undefined = () => undefined;
  /** Espèces du lieu qui vivent dans l'eau et n'en sortent pas. */
  marine: ReadonlySet<string> = new Set();
  /** Ambiance jour/nuit activée par le joueur. */
  ambience = true;
  /** Secondes de jeu écoulées depuis le lancement. */
  time = 0;
  private readonly director = new Director();

  constructor(
    private content: GameContent,
    private sprites: SpriteBank,
    private readonly events: EventBus<GameEvents>,
    private readonly diagnostics: Diagnostics,
    /** Décorations en réserve ; celles du ranch servent aussi à la maison. */
    stock?: Map<string, number>,
  ) {
    this.clock = new DayClock(content.ranch.dayNight);
    this.sky = new Sky(this, events, content.ranch);
    this.sky.configure(content.ranch, content.ranch.climate);
    this.visitors = new Visitors(this, events, content, sprites);
    this.nursery = new Nursery(this, events, content, sprites);
    this.garden = new Garden(this, events, stock);
    this.gifts = new Gifts(this, events, content);
    this.guests = new Guests(this, events, sprites);
    this.build();
  }

  /** Une fois que l'on peut dessiner cette espèce. */
  whenDrawable(species: SpeciesDef, isShiny: boolean): Promise<void> {
    return this.sprites.whenReady(species, isShiny);
  }

  /** Adopte des registres et des images relus, sans toucher aux créatures ni aux objets en jeu. */
  applyContent(content: GameContent, sprites: SpriteBank): void {
    this.content = content;
    this.sprites = sprites;
    this.clock.configure(content.ranch.dayNight);
    this.sky.configure(content.ranch, content.ranch.climate);
    this.visitors.configure(content, sprites);
    this.guests.configure(sprites);
    this.build();
    this.nursery.configure(content, sprites);
    this.gifts.configure(content);
    for (const actor of this.actors) {
      actor.species = this.speciesOf(actor.record);
      if (actor.isAloft || this.isInstalled(actor)) continue;
      Object.assign(actor, this.terrain.nearestWalkable(actor, this.canSwim(actor.species)));
      // Les anciens trajets n'ont plus de sens si la carte a changé ; l'appel de la cloche, lui, tient toujours.
      if (actor.mind.state === 'gather') switchState(actor, this, 'gather');
      else if (actor.mind.path.length > 0) switchState(actor, this, 'idle');
    }
    this.foods = this.foods.filter((food) => this.refreshThing(food, content.items.foods));
    this.toys = this.toys.filter((toy) => this.refreshThing(toy, content.items.toys));
  }

  /** Installe ce que laisse le rendez-vous de la saison, ou l'enlève ; le monde doit ensuite être reconstruit. */
  keep(trace: SeasonTrace | null): void {
    const def = trace && this.decorDef(TRACES[trace.season] ?? '');
    this.trace = def ? { def, x: trace.x, y: trace.y } : null;
    this.glimmers.home = trace?.season === 'summer' ? { x: trace.x, y: trace.y } : null;
  }

  /** Recalcule le terrain quand un décor infranchissable est posé ou retiré ; chacun s'écarte s'il le faut. */
  rebuild(): void {
    this.build();
    this.nursery.configure(this.content, this.sprites);
    this.gifts.configure(this.content);
    for (const actor of this.actors) {
      if (actor.isAloft || this.isInstalled(actor)) continue;
      if (!this.terrain.isWalkable(actor.x, actor.y, this.canSwim(actor.species))) switchState(actor, this, 'falling', { slot: this.terrain.nearestWalkable(actor, this.canSwim(actor.species)) });
      else if (actor.mind.state === 'gather') switchState(actor, this, 'gather');
      // Qui joue une scène garde le chemin qu'elle lui a donné.
      else if (actor.mind.path.length > 0 && actor.mind.state !== 'fret') switchState(actor, this, 'idle');
    }
    for (const thing of [...this.foods, ...this.toys]) if (!thing.soaring) Object.assign(thing, this.terrain.nearestWalkable(thing));
  }

  /** Hauteur du mur du fond ; 0 : on est dehors. */
  get wall(): number {
    return this.content.ranch.indoorWall;
  }

  /** Les pièces de la maison ; `undefined` dehors. */
  get rooms(): RanchConfig['rooms'] {
    return this.content.ranch.rooms;
  }

  get isNightTime(): boolean {
    return this.ambience && this.clock.isNight;
  }

  update(dt: number): void {
    this.time += dt;
    this.clock.advance(dt);
    this.sky.update(dt);
    this.director.update(this, dt);
    for (const actor of this.actors) {
      actor.wantX = 0;
      actor.wantY = 0;
      if (actor.evolvesInto && actor.mind.state !== 'evolve' && !actor.isAloft) switchState(actor, this, actor.perch === null ? 'evolve' : 'falling');
      think(actor, this, dt);
    }
    this.keepApart();
    for (const actor of this.actors) {
      const walked = actor.stride;
      this.move(actor, dt);
      actor.trackProgress(dt);
      if (this.terrain.shore) this.leaveTrack(actor, walked);
      if (actor.mind.state !== 'evolve' || !actor.evolvesInto) actor.glow = Math.max(0, actor.glow - dt * GLOW_FADE);
    }
    this.updateThings(dt);
    this.updateEmotes(dt);
    this.visitors.update(dt);
    this.nursery.update(dt);
    this.garden.update(dt, dt * this.sky.growth);
    this.gifts.update(dt);
    this.guests.update(dt);
    this.wishes.update(dt);
    this.partings.update(dt);
    this.flurry.update(dt);
    this.glimmers.update(dt, this.time, this.isNightTime);
    if (this.rink.at) this.rink.update(dt);
    for (const host of this.hosts) host.animate(dt, 0);
    if (this.bellCall && this.time > this.bellCall.endsAt + 3) this.bellCall = null;
  }

  /** Dans le sable, chaque pas laisse une trace, à gauche puis à droite ; ni l'eau ni l'herbe n'en gardent. */
  private leaveTrack({ x, y, vx, vy, stride, isGrounded, perch }: Actor, walked: number): void {
    while (this.tracks[0] && this.tracks[0].fadesAt < this.time) this.tracks.shift();
    const step = Math.floor(stride / TRACK_STRIDE);
    if (step === Math.floor(walked / TRACK_STRIDE) || !isGrounded || perch !== null) return;
    if (this.terrain.depthAt(x, y) > 0 || this.terrain.coverage('path', x, y) > 0.4) return;
    const side = (step % 2 === 0 ? TRACK_SPREAD : -TRACK_SPREAD) / Math.max(1, Math.hypot(vx, vy));
    this.tracks.push({ x: x - vy * side, y: y + vx * side * 0.6, fadesAt: this.time + TRACK_LIFE });
  }

  /** Là où il y a la mer, les types Eau et les espèces marines nagent jusqu'au large ; dans une mare, seuls restent les poissons. */
  canSwim({ id, types }: SpeciesDef): boolean {
    if (this.terrain.hasPools) return this.marine.has(id);
    return this.terrain.shore !== null && (types.includes('Eau') || this.marine.has(id));
  }

  /** Au bord de la mer, qui sait nager reste volontiers dans l'eau et les autres au sec ; un poisson n'en sort jamais. */
  isAtEase(species: SpeciesDef, { x, y }: Point): boolean {
    if (!this.terrain.shore) return true;
    const isInWater = this.terrain.depthAt(x, y) > 0;
    if (isInWater === this.canSwim(species)) return true;
    return chance(isInWater ? PADDLING : this.marine.has(species.id) ? 0 : ASHORE);
  }

  /** Son de fond : celui du temps qu'il fait ou, quand il est calme, le ressac. */
  get sound(): Sky['sound'] {
    const { sound } = this.sky;
    return sound.id === null && this.terrain.shore ? { id: 'waves', volume: SURF_VOLUME } : sound;
  }

  // ── Créatures ──────────────────────────────────────────────────────────────

  /** Fait entrer une créature : à sa dernière position connue, sinon d'un bond depuis l'auberge. */
  /** Là où l'on arrive : devant la porte de l'auberge, au ranch. */
  get spawn(): Point {
    return this.content.ranch.spawn;
  }

  addActor(record: CreatureRecord, arriveAt?: Point): Actor {
    const actor = new Actor(record, this.speciesOf(record));
    this.actors.push(actor);
    const { spawn } = this;
    if (record.position && !arriveAt) {
      Object.assign(actor, this.terrain.nearestWalkable(record.position, this.canSwim(actor.species)));
      return actor;
    }
    const landing = arriveAt ?? this.terrain.randomWalkable(spawn, 24, 90) ?? spawn;
    Object.assign(actor, arriveAt ? { x: landing.x, y: landing.y, z: 60 } : { x: spawn.x, y: spawn.y });
    actor.direction = 'down';
    switchState(actor, this, 'falling', { slot: this.terrain.nearestWalkable(landing) });
    return actor;
  }

  /** Un petit sort de sa coquille, là où se trouvait l'œuf. */
  celebrateBirth(record: CreatureRecord): void {
    const actor = this.addActor(record);
    actor.glow = 1;
    actor.direction = 'down';
    switchState(actor, this, 'happy');
    this.emote(actor, 'heart', 4);
    this.emote(actor, 'music');
  }

  removeActor(uid: string): void {
    const index = this.actors.findIndex((actor) => actor.uid === uid);
    if (index === -1) return;
    const actor = this.actors[index]!;
    // Repasser par « repos » libère la baie ou le jouet que la créature avait réservé.
    switchState(actor, this, 'idle');
    this.actors.splice(index, 1);
  }

  clear(): void {
    this.actors.length = 0;
    this.foods = [];
    this.toys = [];
    this.emotes = [];
    this.bellCall = null;
    this.visitors.reset();
    this.nursery.reset();
    this.gifts.reset();
    this.guests.reset();
    this.wishes.reset();
    this.partings.clear();
    this.roadside = nobody();
    this.wings = nobody();
    this.flurry.clear();
    this.glimmers.clear();
    this.hint = this.care = this.brief = this.choice = null;
  }

  // ── Ceux qui jouent un rôle ─────────────────────────────────────────────────

  /** Tous les gens que l'on voit : les familles et les visites, la route, et ceux du lieu. */
  get people(): Walker[] {
    return [...this.partings.people, ...this.roadside.people, ...this.wings.people];
  }

  /** Les Pokémon qui les accompagnent. */
  get extras(): Actor[] {
    return [...this.partings.actors, ...this.roadside.actors, ...this.wings.actors];
  }

  /** Ce dont ils se servent. */
  get props(): Prop[] {
    return [...this.partings.cast.props, ...this.roadside.props, ...this.wings.props];
  }

  /** Un geste tendre, autant que l'on veut : les premiers de la journée le rendent un peu plus heureux, sans dépasser `COSY`. */
  pet(actor: Actor): void {
    if (actor.isAloft || actor.evolvesInto || actor.visit?.isLeaving) return;
    if (this.care?.actors.includes(actor)) {
      this.care.petted(actor);
      return;
    }
    if (actor.visit && actor.record.friendship < PETTABLE_TRUST) {
      // Encore méfiant : un petit bond de surprise, sans rancune.
      this.emote(actor, 'surprise');
      switchState(actor, this, 'wander');
      actor.hop(110);
      return;
    }
    this.emote(actor, 'heart', 4);
    this.comfort(actor);
    this.guests.petted(actor);
    this.brief?.petted(actor);
    // Les petites créatures ont une voix plus aiguë.
    this.playSound('pet', clamp(16 / actor.species.hitboxRadius, 0.75, 1.35));
    // Bien installée sur une décoration, elle savoure sans se lever.
    if (actor.mind.state === 'enjoy' && actor.mind.isSettled) {
      if (isGame(actor.leisure?.action)) actor.leisure!.isCheered = true;
      else if (actor.mood !== 'sleep') actor.hop(90);
      return;
    }
    switchState(actor, this, 'happy');
  }

  private comfort(actor: Actor): void {
    const { record, isResident } = actor;
    const { halfDay: day } = this.clock;
    const count = record.pets?.day === day ? record.pets.count : 0;
    if (!isResident || record.happiness >= COSY || count >= this.content.ranch.limits.petsPerDay) return;
    record.pets = { day, count: count + 1 };
    this.nurture(actor, PET_JOY, COSY);
  }

  lift(actor: Actor): void {
    this.playSound('pickup');
    switchState(actor, this, 'held', { slot: { x: actor.x, y: actor.y } });
  }

  carry(actor: Actor, ground: Point): void {
    actor.mind.slot = { x: clamp(ground.x, 0, this.terrain.width), y: clamp(ground.y, 0, this.terrain.height) };
  }

  /** Repose la créature ; au-dessus de l'eau ou hors de l'enclos, elle rejoint le bord le plus proche. Lâchée sur un jeu, un lit ou un banc, elle s'y installe aussitôt. */
  release(actor: Actor): void {
    const leisure = this.seatUnder(actor) ?? this.guests.seatFor(actor);
    this.guests.dropped(actor);
    if (this.care?.actors.includes(actor)) this.care.dropped?.(actor);
    this.brief?.dropped(actor);
    if (leisure) {
      // En haut du toboggan, il n'y a plus qu'à glisser.
      const top = leisure.def.use?.track?.glide[0];
      const { x, y } = leisure.decor;
      const landing = top ? { x: x + top.x, y: y + top.y, z: top.z } : { ...leisure.seat, z: leisure.height };
      actor.leisure = { ...leisure, landing, phase: top ? 'top' : '' };
      switchState(actor, this, 'falling', { slot: landing });
      return;
    }
    switchState(actor, this, 'falling', { slot: this.terrain.nearestWalkable(actor, this.canSwim(actor.species)) });
  }

  /** La place libre sous une créature que l'on tient, sur un objet où l'on s'installe. */
  private seatUnder(actor: Actor): Leisure | null {
    if (actor.species.speed === 0 || actor.evolvesInto) return null;
    const feet = { x: actor.x, y: actor.y - actor.z };
    const isUnder = ({ def, x, y }: DecorInstance): boolean => {
      const { width, height } = def.collider ?? { width: 20, height: 12 };
      const isOver = Math.abs(actor.x - x) < width / 2 + 6 && actor.y > y - height - 8 && actor.y < y + 14;
      return isOver || [0, 7, 14].some((up) => this.isDrawnAt(def, { x, y }, { x: feet.x, y: feet.y - up }));
    };
    const pieces = this.decor.filter((decor) => decor.def.use && !WATCHED.has(decor.def.use.action) && isUnder(decor)).sort((a, b) => b.y - a.y);
    for (const decor of pieces) {
      const leisure = reserve(this, actor, decor, actor);
      if (leisure) return leisure;
    }
    return null;
  }

  /** Soins, jeux et compagnie : ce qui prépare une créature du ranch à rejoindre une famille. Chacune en profite plus ou moins vite (`zest`), et un bonheur déjà au-dessus de sa limite ne redescend pas. */
  nurture({ record, isResident, uid }: Actor, joy: number, upTo = this.happinessLimit): void {
    if (!isResident) return;
    const before = record.happiness;
    const after = Math.round((before + joy * record.zest) * 100) / 100;
    record.happiness = Math.max(before, Math.min(this.happinessLimit, upTo, after));
    if (record.happiness !== before) this.events.emit('happinessChanged', { uid, before });
  }

  /** Un jouet arrêté derrière un décor roule tout seul jusqu'à l'air libre, du côté le plus proche. */
  private unveil(toy: Toy): void {
    const cover = this.decor.find(({ def, x, y }) => y > toy.y && !def.isFlat && Math.abs(x - toy.x) < 160 && this.isDrawnAt(def, { x, y }, { x: toy.x, y: toy.y - 7 }));
    if (!cover) return;
    const { x, width } = this.boundsOf(cover.def, cover);
    const side = toy.x < x + width / 2 === Math.random() < 0.85 ? -1 : 1;
    Object.assign(toy, { vx: side * randomBetween(70, 120), vy: randomBetween(-20, 30), vz: 110 });
  }

  /** Fait prendre à une créature la forme qu'elle attendait. */
  transform(actor: Actor): void {
    const { evolvesInto, species } = actor;
    if (!evolvesInto) return;
    actor.evolvesInto = null;
    actor.record.speciesId = evolvesInto.id;
    actor.species = this.speciesOf(actor.record);
    actor.glow = 1;
    actor.jolt(-5);
    this.emote(actor, 'music', 3);
    this.emote(actor, 'heart', 3);
    this.events.emit('creatureEvolved', { uid: actor.uid, from: species });
  }

  /** Fin d'une conversation : une créature du ranch rassure un visiteur, ou un couple trouve un œuf. */
  chatEnded(a: Actor, b: Actor): void {
    if (this.unlocked.has('company')) for (const friend of [a, b]) this.nurture(friend, 1, COSY);
    if (a.visit && !b.visit) this.visitors.trust(a, b.record.happiness * VOUCHING);
    else if (b.visit && !a.visit) this.visitors.trust(b, a.record.happiness * VOUCHING);
    else this.nursery.chatEnded(a, b);
  }

  announceTrial(actor: Actor, def: DecorDef): void {
    this.events.emit('decorTried', { uid: actor.uid, def });
  }

  /** Le jour du départ, il s'est caché : sa famille est arrivée là, et ne le voit nulle part. */
  announceHiding(actor: Actor, at: Point): void {
    this.events.emit('companionHides', { name: actor.record.nickname, at });
  }

  /** Une créature a fini de profiter d'une décoration ; si c'est le joueur qui l'a posée, elle lui en sait gré. */
  leisureEnded(actor: Actor, { def, decor }: Leisure): void {
    // La gamelle nourrit, rien de plus : ses repas ne rendent pas plus heureux.
    if (def.use?.action === 'eat' || !this.unlocked.has('decor')) return;
    const own = this.decor.find((other) => other.def.id === def.id && other.x === decor.x && other.y === decor.y)?.own;
    if (!own || !actor.isResident) return;
    const { record } = actor;
    const { halfDay: day } = this.clock;
    // Un peu de bien-être, quelques fois par demi-journée : l'essentiel se gagne en jouant.
    const count = record.comforts?.day === day ? record.comforts.count : 0;
    if (count >= this.content.ranch.limits.comfortsPerDay) return;
    record.comforts = { day, count: count + 1 };
    this.nurture(actor, 1, COSY);
    const isFavorite = def.use?.types.some((type) => actor.species.types.includes(type)) ?? false;
    if (isFavorite) this.emote(actor, 'heart', 3);
  }

  /** Vrai si la créature est posée sur une décoration, ou à côté, et que celle-ci n'a pas bougé. */
  private isInstalled({ mind, leisure }: Actor): boolean {
    return leisure !== null && mind.isSettled && isStanding(this, leisure);
  }

  findActor(uid: string | null): Actor | undefined {
    return this.actors.find((actor) => actor.uid === uid) ?? this.hosts.find((host) => host.uid === uid);
  }

  /** Créature sous un point du monde ; celle qui attend notre aide d'abord, sinon la plus proche de l'écran. */
  actorAt(point: Point, tolerance = 0): Actor | null {
    const top = (actors: readonly Actor[], margin: number): Actor | null => {
      let found: Actor | null = null;
      for (const actor of actors) {
        if ((actor.opacity ?? 1) < 0.5) continue;
        const radius = actor.species.hitboxRadius;
        const center = { x: actor.x, y: actor.y - actor.z - radius };
        if (distance(point, center) <= radius + margin && (!found || actor.y > found.y)) found = actor;
      }
      return found;
    };
    const needy = this.actors.filter((actor) => this.care?.actors.includes(actor));
    return top(needy, tolerance + CARE_MARGIN) ?? top([...this.actors, ...this.hosts], tolerance);
  }

  // ── Cloche ─────────────────────────────────────────────────────────────────

  ringBell(point: Point, formation: Formation): void {
    // Un visiteur sauvage ne connaît pas encore la cloche.
    const residents = this.actors.filter((actor) => !actor.visit);
    const { center, slots } = arrangeFormation(formation, this.terrain.nearestWalkable(point), residents.length, this.terrain);
    this.assemble(center, assignSlots(residents, slots, center));
    this.playSound('bell');
  }

  /** Chacun rejoint sa place, et y reste un moment. */
  assemble(center: Point, places: ReadonlyMap<Actor, Point>, stay?: number): void {
    // Chaque créature qui se met en route repousse la fin de la réunion : voir le comportement « gather ».
    this.bellCall = { ...center, startedAt: this.time, endsAt: this.time + (stay ?? REUNION_DURATION), stay, places };
    for (const actor of places.keys()) if (!actor.isAloft) switchState(actor, this, actor.perch === null ? 'gather' : 'falling');
  }

  /** Vrai si la cloche appelle encore cette créature : portée au moment de l'appel, elle y répond en touchant le sol. */
  isCalling(actor: Actor): boolean {
    const call = this.bellCall;
    return call !== null && this.time < call.endsAt && call.places.has(actor);
  }

  // ── Nourriture et jouets ───────────────────────────────────────────────────

  /** Lance une nourriture depuis la main du joueur (`from`) vers `target`. */
  throwFood(def: FoodDef, from: Point, target: Point): void {
    const food = new Food(def, from);
    food.z = 30;
    this.toss(food, target);
    this.foods.push(food);
    if (this.foods.length > this.content.ranch.limits.foods) {
      const oldest = this.foods.findIndex((other) => other.eaterUid === null);
      this.foods.splice(Math.max(0, oldest), 1);
    }
    this.playSound('pickup', 1.25);
  }

  /** Gourmandises que cette créature peut encore recevoir dans la demi-journée. */
  treatsLeft(record: CreatureRecord): number {
    return Math.max(0, this.content.ranch.limits.treatsPerDay - this.treatsToday(record));
  }

  canTreat({ record, visit }: Actor): boolean {
    return visit !== null || this.treatsLeft(record) > 0;
  }

  private treatsToday({ treats }: CreatureRecord): number {
    return treats.day === this.clock.halfDay ? treats.count : 0;
  }

  /** Prend un bout de nourriture ; renvoie `true` quand elle est terminée. */
  bite(food: Food, actor: Actor): boolean {
    if (food.bitesLeft === FOOD_BITES) this.playSound('eat');
    food.bitesLeft--;
    if (food.bitesLeft > 0) return false;
    this.foods = this.foods.filter((other) => other !== food);
    const isFavorite = actor.species.favoriteFood === food.def.id;
    actor.record.energy = Math.min(1, actor.record.energy + 0.05);
    if (actor.visit) this.visitors.feed(actor, isFavorite);
    else {
      actor.record.treats = { day: this.clock.halfDay, count: this.treatsToday(actor.record) + 1 };
      this.nurture(actor, food.def.happiness * (isFavorite ? FAVORITE_BONUS : 1));
    }
    this.emote(actor, 'heart', isFavorite ? 4 : 1);
    if (isFavorite) this.emote(actor, 'music');
    return true;
  }

  /** Prépare un jouet dans la main du joueur. */
  takeToy(def: ToyDef, at: Point): Toy {
    const toy = new Toy(def, at);
    this.toys.push(toy);
    this.holdToy(toy);
    return toy;
  }

  removeToy(toy: Toy): void {
    this.toys = this.toys.filter((other) => other !== toy);
  }

  holdToy(toy: Toy): void {
    toy.isHeld = true;
    toy.soaring = false;
    toy.z = 16;
    toy.vx = 0;
    toy.vy = 0;
    toy.vz = 0;
    this.playSound('pickup', 1.1);
  }

  /**
   * Lance un jouet tenu selon l'élan du geste ; lâché au-dessus de l'eau, il vole jusqu'à la rive.
   * Au-delà de la limite, le plus ancien est repris.
   */
  flingToy(toy: Toy, velocity: Point): void {
    if (toy.giveBack?.(velocity)) return;
    const others = this.toys.filter((other) => other !== toy && !other.isBorrowed);
    if (others.length >= this.content.ranch.limits.toys) this.removeToy(others[0]!);
    toy.isHeld = false;
    toy.idleFor = 0;
    const speed = Math.hypot(velocity.x, velocity.y);
    const limit = speed > MAX_FLING_SPEED ? MAX_FLING_SPEED / speed : 1;
    toy.vx = velocity.x * limit;
    toy.vy = velocity.y * limit;
    toy.vz = 120 + Math.min(speed, MAX_FLING_SPEED) * 0.3;
    if (!this.terrain.isWalkable(toy.x, toy.y)) this.toss(toy, { x: toy.x + toy.vx * FLING_REACH, y: toy.y + toy.vy * FLING_REACH });
  }

  /** Coup de museau : le jouet repart à l'opposé de la créature, avec un peu de fantaisie. */
  kick(toy: Toy, actor: Actor): void {
    this.guests.played(actor);
    const angle = Math.atan2(toy.y - actor.y, toy.x - actor.x) + randomBetween(-0.7, 0.7);
    const strength = randomBetween(130, 230);
    toy.vx = Math.cos(angle) * strength;
    toy.vy = Math.sin(angle) * strength;
    toy.vz = randomBetween(150, 240);
    toy.idleFor = 0;
    this.playSound('drop', 1.6, 0.5);
  }

  /** Parties de balle qui rapprocheront encore cette créature du joueur dans la demi-journée. */
  playsLeft({ plays }: CreatureRecord): number {
    return Math.max(0, this.content.ranch.limits.playsPerDay - (plays?.day === this.clock.halfDay ? plays.count : 0));
  }

  /** Fin d'une partie de balle : les premières de la demi-journée le rendent un peu plus heureux, ensuite on joue pour le plaisir. */
  playEnded(actor: Actor): void {
    const { record, visit } = actor;
    const left = this.playsLeft(record);
    this.emote(actor, 'heart', !visit && left > 0 ? 3 : 1);
    if (visit) this.visitors.trust(actor, VISITOR_WARMTH);
    else if (left > 0) {
      record.plays = { day: this.clock.halfDay, count: this.content.ranch.limits.playsPerDay - left + 1 };
      this.nurture(actor, contented(PLAY_JOY, record.happiness));
    }
  }

  /** Change ce que le joueur a obtenu ; un objet dont l'outil n'est plus là ne traîne pas dans le ranch. */
  unlock(features: ReadonlySet<Feature>): void {
    this.unlocked = features;
    if (!features.has('food')) this.foods = [];
    if (!features.has('toy')) this.toys = this.toys.filter(({ isBorrowed }) => isBorrowed);
  }

  findFood(id: string | null): Food | undefined {
    return this.foods.find((food) => food.id === id);
  }

  findToy(id: string | null): Toy | undefined {
    return this.toys.find((toy) => toy.id === id);
  }

  toyAt(point: Point, tolerance = 4, among = this.toys): Toy | null {
    return among.find((toy) => distance(point, { x: toy.x, y: toy.y - toy.z - toy.def.radius }) <= toy.def.radius + tolerance) ?? null;
  }

  /** Le jouet que quelqu'un attend : toucher tout près suffit. */
  lostToyAt(point: Point): Toy | null {
    return this.toyAt(point, LOST_TOY_REACH, this.toys.filter(({ giveBack }) => giveBack));
  }

  // ── Émotes et sons ─────────────────────────────────────────────────────────

  emote(actor: Actor, kind: EmoteKind, count = 1): void {
    this.emoteAt(actor, this.headHeight(actor) + actor.z, kind, count);
  }

  /** Émotes au-dessus d'un point du sol, à la hauteur donnée. */
  emoteAt(ground: Point, height: number, kind: EmoteKind, count = 1): void {
    // Un Zzz s'attarde au-dessus du dormeur, les autres émotes s'envolent.
    const [life, rise] = kind === 'zzz' ? [2.1, 13] : [1.3, 24];
    for (let i = 0; i < count; i++) {
      const spread = count > 1 ? 14 : 4;
      this.emotes.push({
        kind,
        x: ground.x + randomBetween(-spread, spread),
        y: ground.y,
        z: height + randomBetween(0, count > 1 ? 8 : 2),
        // Les émotes d'une même gerbe apparaissent en cascade.
        age: -i * 0.09,
        life: life * randomBetween(0.85, 1.15),
        rise,
        drift: randomBetween(-5, 5),
        phase: Math.random() * TAU,
      });
    }
  }

  /** Fait s'envoler une image d'objet (baie cueillie, souvenir déballé) ; `rank` échelonne une gerbe. */
  fly(item: ItemDef | undefined, { x, y }: Point, height: number, rank: number): void {
    if (item) this.emotes.push({ kind: 'heart', item, x, y, z: height, age: -rank * 0.07, life: 0.9, rise: 46, drift: 0, phase: 0 });
  }

  /** Une touffe coupée se disperse en brins. */
  clip({ x, y }: Point): void {
    if (this.clippings.length > 160) return;
    for (let i = 0; i < 5; i++) this.clippings.push({ x: x + randomBetween(-7, 7), y, z: randomBetween(3, 12), vx: randomBetween(-34, 34), vz: randomBetween(40, 95), age: 0, life: randomBetween(0.5, 0.9), tint: i });
  }

  /** Des gouttes, du sable ou de la paille qui volent ; `side` les pousse d'un côté. */
  spray({ x, y }: Point, height: number, colors: readonly string[], { count = 8, power = 90, spread = 10, side = 0 } = {}): void {
    if (this.clippings.length > 160) return;
    for (let i = 0; i < count; i++) {
      const across = randomBetween(-1, 1);
      this.clippings.push({ x: x + across * spread, y: y + randomBetween(0, 3), z: height + randomBetween(0, 4), vx: side + across * power * 0.6, vz: power * randomBetween(0.6, 1.15), age: 0, life: randomBetween(0.45, 0.8), tint: i, color: colors[i % colors.length] });
    }
  }

  /** Quelques mots qui montent d'un point du sol. */
  say(text: string, { x, y }: Point, height: number): void {
    this.emotes.push({ kind: 'surprise', text, x, y, z: height, age: 0, life: 1.6, rise: 14, drift: 0, phase: 0 });
  }

  foodDef(id: string): FoodDef | undefined {
    return this.content.items.foods.find((food) => food.id === id);
  }

  /** La balle du ranch. */
  get ballDef(): ToyDef | undefined {
    return this.content.items.toys[0];
  }

  decorDef(id: string): DecorDef | undefined {
    return this.content.items.decorations.get(id);
  }

  /** L'objet d'une fiche, du côté où il est tourné. */
  defOf({ item, turn }: DecorRecord): DecorDef | undefined {
    const def = this.decorDef(item);
    return def && turned(def, turn);
  }

  /** Nombre de dessins d'un objet. */
  framesOf(def: ItemDef): number {
    return this.sprites.item(def).frameCount;
  }

  /** Cadre occupé par l'image d'un objet posé en `at`, en pixels du monde. */
  boundsOf(def: ItemDef, at: Point): Rect {
    const { frameWidth, frameHeight } = this.sprites.item(def);
    const [width, height] = [frameWidth * def.scale, frameHeight * def.scale];
    return { x: at.x - width / 2, y: at.y - height + def.offsetY * def.scale, width, height };
  }

  /** Ce que l'on est en train de bâtir prend sa forme suivante, avec l'ombre qui va avec. */
  reshape(frame: number): void {
    const { trace } = this;
    if (!trace || this.hasTrace) return;
    const next = (this.trace = { ...trace, frame });
    this.decor = this.decor.map((decor) => (decor === trace ? next : decor));
  }

  /** Ce que laisse le rendez-vous de la saison est bien là, et non un début de tas. */
  get hasTrace(): boolean {
    return this.glimmers.home !== null || (this.trace !== null && Object.values(TRACES).includes(this.trace.def.id));
  }

  /** Lequel de ses dessins porte un décor qui en a plusieurs : un arbre fleuri n'est pas un arbre vert. */
  variantOf(decor: DecorInstance): number {
    return this.sprites.item(decor.def).variantOf(decor);
  }

  /** Vrai si l'image d'un objet posé en `at` recouvre ce point : le vide autour du dessin ne compte pas. */
  isDrawnAt(def: ItemDef, at: Point, point: Point): boolean {
    const { x, y } = this.boundsOf(def, at);
    return this.sprites.item(def).isVisibleAt((point.x - x) / def.scale, (point.y - y) / def.scale);
  }

  /** Planche de la créature au repos. */
  poseOf(actor: Actor): ReturnType<SpriteBank['animation']> {
    return this.sprites.animation(actor.species, 'idle', actor.record.variant);
  }

  /** Hauteur du sommet visible de la créature au-dessus de ses pieds. */
  headHeight(actor: Actor): number {
    const { sheet } = this.poseOf(actor);
    const offsetY = sheet.isPmd || (actor.species.autoOffsetY && !sheet.isMissing) ? sheet.bottomMargin : actor.species.offsetY;
    return (sheet.frameHeight - sheet.visibleArea.y - offsetY) * mapScale(actor.species, sheet);
  }

  /** Le temps vient de changer : chacun peut avoir envie de bouger. */
  weatherTurned(): void {
    for (const { mind } of this.actors) mind.leisureCooldown = Math.min(mind.leisureCooldown, randomBetween(1, 10));
  }

  /** Coup de tonnerre au loin : les Pokémon éveillés lèvent la tête, ceux que l'orage amuse se réjouissent. */
  thunder(): void {
    this.playSound('thunder', 1, 0.6);
    for (const actor of this.actors) if (!actor.isAloft && actor.mood !== 'sleep' && chance(0.35)) this.emote(actor, this.sky.suits(actor.species) ? 'music' : 'surprise');
  }

  /** Les brins coupés retombent et les touffes finissent de frémir, même quand le jeu est en pause. */
  settle(dt: number): void {
    for (const blade of this.clippings) {
      blade.age += dt;
      blade.vz -= 260 * dt;
      blade.z = Math.max(0, blade.z + blade.vz * dt);
      if (blade.z > 0) blade.x += blade.vx * dt;
    }
    if (this.clippings.length > 0) this.clippings = this.clippings.filter(({ age, life }) => age < life);
    for (const decor of this.decor) {
      if (decor.rustle) decor.rustle = Math.max(0, decor.rustle - dt);
      settleToy(decor, dt);
    }
  }

  playSound(id: SoundId, pitch = 1, volume = 1): void {
    this.events.emit('sound', { id, pitch, volume });
  }

  // ── Rouages internes ───────────────────────────────────────────────────────

  private build(): void {
    this.terrain = new Terrain(this.content.ranch);
    this.decor = this.garden.furnish(placeDecor(this.content, this.sprites, this.terrain, this.diagnostics), this.content.items);
    for (const thing of [...this.guests.bags, this.guests.doorway]) if (thing) this.decor.push(thing);
    if (this.trace) this.decor.push(this.trace);
    this.terrain.block(colliders(this.decor));
    this.rink.settle(this.decor, (speciesId) => {
      const record = newCreature({ uid: createUid('r'), speciesId, nickname: '' });
      const species = this.speciesOf(record);
      void this.sprites.whenReady(species, false);
      return new Actor(record, species);
    });
    if (!this.terrain.hasWalkableArea) {
      this.diagnostics.error(RANCH_FILE, 'aucun endroit praticable : vérifiez « walkableZones » et « obstacles ». Toute la carte est ouverte en attendant');
      this.terrain.openEverything();
    }
  }

  speciesOf(record: CreatureRecord): SpeciesDef {
    return this.content.species.get(record.speciesId) ?? unknownSpecies(record.speciesId);
  }

  private refreshThing<Def extends { id: string }>(thing: Body & { def: Def }, defs: readonly Def[]): boolean {
    const def = defs.find((candidate) => candidate.id === thing.def.id);
    if (!def) return false;
    thing.def = def;
    if (!thing.soaring) Object.assign(thing, this.terrain.nearestWalkable(thing));
    return true;
  }

  /** Envoie un objet en cloche vers l'endroit praticable le plus proche de `target`. */
  private toss(body: Body, target: Point): void {
    const landing = this.terrain.nearestWalkable(target);
    body.soaring = true;
    launchTowards(body, landing, clamp(distance(body, landing) / 560, 0.4, 0.85));
  }

  private move(actor: Actor, dt: number): void {
    if (actor.mind.state === 'held') {
      actor.animate(dt, clamp(actor.vx * 0.004, -0.55, 0.55));
      return;
    }
    if (actor.mind.state !== 'falling') {
      const [goX, goY] = [actor.wantX + actor.yieldX, actor.wantY + actor.yieldY];
      actor.vx = damp(actor.vx, goX, 9, dt);
      actor.vy = damp(actor.vy, goY, 9, dt);
      this.shift(actor, actor.vx * dt, actor.vy * dt);
      // Arrivé, il finit sur son élan, et regarde déjà ailleurs s'il le veut.
      if (actor.speed > HEADING && (goX !== 0 || goY !== 0)) actor.faceMovement();
      if (!actor.isGrounded) {
        actor.vz -= GRAVITY * dt;
        actor.z += actor.vz * dt;
        if (actor.z <= (actor.perch ?? 0)) {
          actor.z = actor.perch ?? 0;
          actor.vz = 0;
          actor.jolt(3.5);
        }
      }
    }
    actor.animate(dt, 0);
  }

  /** Déplace en glissant le long des obstacles plutôt qu'en s'y arrêtant net. */
  private shift(actor: Actor, dx: number, dy: number): void {
    const { terrain } = this;
    const swims = this.canSwim(actor.species);
    if (terrain.isWalkable(actor.x + dx, actor.y + dy, swims)) {
      actor.x += dx;
      actor.y += dy;
    } else if (terrain.isWalkable(actor.x + dx, actor.y, swims)) {
      actor.x += dx;
    } else if (terrain.isWalkable(actor.x, actor.y + dy, swims)) {
      actor.y += dy;
    }
  }

  /** Les créatures qui se chevauchent s'écartent d'un pas, pattes comprises ; celles qui sont occupées ne bougent pas. Et l'on ne passe pas à travers les gens. */
  private keepApart(): void {
    const { actors } = this;
    for (const actor of actors) actor.yieldX = actor.yieldY = 0;
    for (let i = 0; i < actors.length; i++) {
      for (let j = i + 1; j < actors.length; j++) {
        const a = actors[i]!;
        const b = actors[j]!;
        const room = (a.species.hitboxRadius + b.species.hitboxRadius) * 0.8;
        const dx = b.x - a.x;
        const dy = b.y - a.y;
        if (Math.abs(dx) > room || Math.abs(dy) > room || a.isSqueezing || b.isSqueezing) continue;
        const gap = Math.hypot(dx, dy);
        if (gap >= room - CLOSE) continue;
        const [weightA, weightB] = [pushWeight(a), pushWeight(b)];
        const total = weightA + weightB;
        if (total === 0) continue;
        const angle = gap > 0.01 ? Math.atan2(dy, dx) : Math.random() * TAU;
        const push = Math.min(YIELD.most, YIELD.least + (room - gap) * YIELD.ease);
        const [px, py] = [Math.cos(angle) * push, Math.sin(angle) * push];
        a.yieldX -= (px * weightA) / total;
        a.yieldY -= (py * weightA) / total;
        b.yieldX += (px * weightB) / total;
        b.yieldY += (py * weightB) / total;
      }
    }
    for (const { x, y, opacity = 1 } of [...this.partings.people, ...this.wings.people]) {
      if (opacity < 1) continue;
      for (const actor of actors) {
        const room = actor.species.hitboxRadius * 0.8 + PERSON;
        const gap = Math.hypot(actor.x - x, actor.y - y);
        if (gap >= room - CLOSE || gap < 0.01 || actor.isSqueezing || pushWeight(actor) === 0) continue;
        const push = Math.min(YIELD.most, YIELD.least + (room - gap) * YIELD.ease);
        actor.yieldX += ((actor.x - x) / gap) * push;
        actor.yieldY += ((actor.y - y) / gap) * push;
      }
    }
    for (const actor of actors) if (actor.yieldX !== 0 || actor.yieldY !== 0) this.keepHeading(actor);
  }

  /** Celle qui va quelque part passe à côté des autres en ralentissant : elle ne recule pas et ne tourne pas sur elle-même. */
  private keepHeading(actor: Actor): void {
    const pace = Math.hypot(actor.wantX, actor.wantY);
    if (pace < 1) return;
    const [ux, uy] = [actor.wantX / pace, actor.wantY / pace];
    const along = Math.max(actor.yieldX * ux + actor.yieldY * uy, -pace * PASSING.slowed);
    const across = clamp(actor.yieldY * ux - actor.yieldX * uy, -pace * PASSING.aside, pace * PASSING.aside);
    actor.yieldX = ux * along - uy * across;
    actor.yieldY = uy * along + ux * across;
  }

  private updateThings(dt: number): void {
    this.settle(dt);
    for (const food of this.foods) {
      if (food.isResting) continue;
      if (stepBody(food, this.terrain, dt, FOOD_MATERIAL) === 'bounce') this.playSound('drop', 1.5, 0.35);
    }
    for (const toy of this.toys) {
      if (toy.isHeld) continue;
      if (toy.isResting) {
        if (Math.floor((toy.idleFor += dt) / LOST) !== Math.floor((toy.idleFor - dt) / LOST)) this.unveil(toy);
        continue;
      }
      const impact = -toy.vz;
      if (stepBody(toy, this.terrain, dt, { ...toy.def, carry: TOY_CARRY }) === 'bounce') this.playSound('drop', 1.4, clamp(impact / 500, 0.1, 0.6));
      toy.angle += (toy.vx / toy.def.radius) * dt;
    }
  }

  private updateEmotes(dt: number): void {
    for (const emote of this.emotes) {
      emote.age += dt;
      if (emote.age < 0) continue;
      emote.z += emote.rise * dt;
      emote.x += emote.drift * dt;
    }
    this.emotes = this.emotes.filter((emote) => emote.age < emote.life);
  }
}

function pushWeight(actor: Actor): number {
  switch (actor.mind.state) {
    case 'held':
    case 'falling':
    case 'sleep':
    case 'eat':
    case 'evolve':
    case 'brood':
    case 'fret':
    case 'pose':
      return 0;
    case 'enjoy':
      return actor.mind.isSettled ? 0 : 1;
    default:
      return 1;
  }
}
