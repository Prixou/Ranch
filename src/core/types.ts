/**
 * Vocabulaire commun du jeu et forme des trois registres JSON une fois validés.
 * Les fichiers bruts de public/assets/data/ sont convertis vers ces types par src/data/.
 */

export interface Point {
  x: number;
  y: number;
}

export interface Rect {
  x: number;
  y: number;
  width: number;
  height: number;
}

// ── Sprites ──────────────────────────────────────────────────────────────────

export const DIRECTIONS = ['down', 'left', 'right', 'up'] as const;
export type Direction = (typeof DIRECTIONS)[number];

export const SPRITE_MODES = ['single_png', 'strip', 'grid_4dir'] as const;
export type SpriteMode = (typeof SPRITE_MODES)[number];

export const ANIM_STATES = ['idle', 'walk', 'sleep', 'happy'] as const;
export type AnimState = (typeof ANIM_STATES)[number];

/**
 * Clés reconnues dans `animations`. `variant` est le repos de la variante rare ;
 * `variant_walk`, `variant_sleep` et `variant_happy` permettent de lui donner un jeu complet.
 */
export const ANIM_KEYS = [...ANIM_STATES, 'variant', 'variant_walk', 'variant_sleep', 'variant_happy'] as const;
export type AnimKey = (typeof ANIM_KEYS)[number];

export interface SpriteDef {
  file: string;
  mode: SpriteMode;
  /** `null` : à déduire de la taille de l'image. */
  frameWidth: number | null;
  frameHeight: number | null;
  frameCount: number | null;
  fps: number;
  rowOrder: Direction[];
}

// ── creatures.json ───────────────────────────────────────────────────────────

export interface SpeciesDef {
  id: string;
  /** Numéro du Pokédex national (1 à 1025) pour charger les sprites Pokémon à la demande. */
  dex: number | null;
  /** Génération Pokémon (1 à 9). */
  gen: number | null;
  /** Fréquence de ses visites au ranch. */
  rarity: Rarity;
  /** Mise de côté tant que ses animations manquent : rien ne permet de l'obtenir. */
  isShelved: boolean;
  /** Espèce dont celle-ci est l'évolution. */
  evolvesFrom: string | null;
  /** Types Pokémon (en français). */
  types: string[];
  /** Ce qui saute aux yeux, au masculin singulier : « mignon », « grand », « bleu »… Les familles s'en servent. */
  traits: string[];
  name: string;
  category: string;
  description: string;
  /** Vitesse de marche, en pixels du monde par seconde. */
  speed: number;
  favoriteFood: string | null;
  /** Probabilité (0 à 1) qu'une nouvelle créature soit shiny (variante rare). */
  variantChance: number;
  scale: number;
  /** Sa carrure sur la carte, d'après sa vraie taille : 0,8, 1, 1,2 ou 1,4. */
  size: number;
  /** Pixels vides sous les pieds dans l'image source : le sprite est descendu d'autant. */
  offsetY: number;
  /** Calcule automatiquement `offsetY` depuis la marge transparente basse du sprite. */
  autoOffsetY: boolean;
  hitboxRadius: number;
  shadowRadius: number;
  /** Sens du regard dans l'image source (modes single_png et strip). */
  facing: 'left' | 'right';
  icon: string | null;
  animations: Partial<Record<AnimKey, SpriteDef>>;
  /** Bloc d'origine tel qu'écrit dans creatures.json, conservé pour l'inspecteur. */
  raw: Record<string, unknown>;
}

// ── items.json ───────────────────────────────────────────────────────────────

export interface ItemDef {
  id: string;
  name: string;
  sprite: SpriteDef;
  /** Peluche de cette espèce : son image vient de celle du Pokémon. */
  plush: string | null;
  /** Une du journal encadrée, et laquelle : la photo du joueur se glisse dans son image. */
  page: number | null;
  scale: number;
  offsetY: number;
  shadowRadius: number;
  /** Rotation de teinte en degrés : décline un même PNG en plusieurs couleurs. */
  hueShift: number;
  /** Image à la place de `sprite.file`, saison par saison. */
  seasonal: Record<string, string>;
  /** Image de son ombre au sol, centrée sur son pied ; `null` : un simple ovale de rayon `shadowRadius`. */
  shadow: string | null;
  /** Autre ombre pour les saisons où l'image change de forme. */
  seasonalShadow: Record<string, string>;
}

export interface FoodDef extends ItemDef {
  /** Points de bonheur gagnés, moitié plus si c'est la nourriture préférée. */
  happiness: number;
}

export interface ToyDef extends ItemDef {
  radius: number;
  /** Énergie conservée à chaque rebond, de 0 à 1. */
  bounce: number;
  /** Freinage au sol, par seconde. */
  friction: number;
}

/** Les rayons où se rangent les décorations, à la boutique comme dans l'inventaire. */
export const DECOR_SHELVES = ['nature', 'path', 'light', 'cosy', 'play', 'pretty', 'beach', 'furniture', 'wall', 'paper', 'plush', 'cups'] as const;
export type DecorShelf = (typeof DECOR_SHELVES)[number];

export interface DecorDef extends ItemDef {
  shelf: DecorShelf;
  /** Le ranch ne va pas sans lui (barrières, ponton, gamelle) : on ne le range pas. */
  isFixed: boolean;
  /** Étalé au sol (serviette, étoile de mer) : on marche dessus, et rien ne passe jamais derrière. */
  isFlat: boolean;
  /** Un morceau de chemin : il se raccorde à ses semblables des cases voisines. */
  isJoined: boolean;
  /** Chacun bouge à son propre rythme (flamme, bouée), au lieu de suivre ses semblables. */
  isLoose: boolean;
  /** Emprise au sol infranchissable, mesurée depuis le pied du décor. */
  collider: { width: number; height: number } | null;
  /** Où il se pose : au ranch, dans la maison, ou les deux. */
  room: 'ranch' | 'house' | 'any';
  /** Accroché au mur de la maison ; papier peint et sol se changent, ils ne se posent pas. */
  mount: 'ground' | 'wall' | 'wallpaper' | 'floor';
  /** Le même objet vu d'un autre côté, dans l'ordre où on le tourne ; vide : il ne se tourne pas. */
  turns: DecorDef[];
  /** Pas de la grille sur laquelle l'objet s'aligne, en pixels ; 0 = placement libre. */
  grid: number;
  /** Rayon de la lueur nocturne, en pixels ; 0 = aucune. */
  glow: number;
  /** Lueur froide, d'un champignon ou de la mer, plutôt que d'une flamme. */
  light: LightKind;
  /** D'où part cette lueur, depuis le pied du décor ; vide : du haut de son image. */
  lamps: Point[];
  /** Carreaux qui s'allument la nuit, depuis le pied du décor. */
  windows: Rect[];
  harvest: HarvestDef | null;
  /** Types des créatures qui peuvent l'offrir en souvenir ; vide = jamais offerte. */
  giftTypes: string[];
  /** Ce que les créatures en font ; `null` = un simple ornement. */
  use: DecorUse | null;
}

/** Les jeux du ranch : là, l'objet bouge avec celui qui s'en sert. */
export const GAME_ACTIONS = ['slide', 'bounce', 'splash', 'dive', 'dig', 'swing', 'seesaw'] as const;
export type GameAction = (typeof GAME_ACTIONS)[number];
export const LEISURE_ACTIONS = ['nap', 'sit', 'warm', 'dance', 'admire', 'sniff', 'snack', 'eat', 'hide', 'shelter', ...GAME_ACTIONS] as const;
export type LeisureAction = (typeof LEISURE_ACTIONS)[number];

export interface DecorUse {
  action: LeisureAction;
  /** Types que cette décoration attire le plus. */
  types: string[];
  /** Attrait par rapport aux autres décorations (1 = normal). */
  appeal: number;
  /** On vient aussi s'y abriter de la pluie. */
  isShelter: boolean;
  spots: UseSpot[];
  /** Un toboggan : ses marches, puis sa pente. */
  track: { climb: UseSpot[]; glide: UseSpot[] } | null;
  /** Ce qui bouge sous celui qui joue : au bout de la course, de combien sa place s'écarte et monte, et comme il penche. */
  sway: { x: number; z: number; angle: number } | null;
  /** De combien il s'y enfonce, et ce que contient un tas où l'on plonge. */
  dip: number;
  filling: 'straw' | 'leaves' | 'balls';
}

/** Place d'une créature, en pixels depuis le pied de la décoration ; `z` : hauteur de l'assise. */
export interface UseSpot extends Point {
  z: number;
}

/** Baies qui poussent sur un décor. */
export interface HarvestDef {
  /** Nourriture d'items.json, dessinée sur l'arbre. */
  item: string;
  growSeconds: number;
  /** Place de chaque baie, en pixels du PNG de l'arbre depuis son coin haut gauche. */
  spots: Point[];
}

export interface ItemCatalog {
  foods: FoodDef[];
  toys: ToyDef[];
  /** Aspects possibles d'un œuf. */
  eggs: ItemDef[];
  /** Aspects possibles d'un paquet cadeau. */
  gifts: ItemDef[];
  decorations: Map<string, DecorDef>;
}

// ── ranch_config.json ────────────────────────────────────────────────────────

export const TILE_KINDS = ['ground', 'path', 'water'] as const;
export type TileKind = (typeof TILE_KINDS)[number];
/** Ce que dessine un plan : en plus des tuiles, la roche pleine où se creusent les salles d'une grotte. */
export const SOIL_KINDS = [...TILE_KINDS, 'rock', 'spring'] as const;
export type SoilKind = (typeof SOIL_KINDS)[number];

export const EMOTES = ['heart', 'zzz', 'music', 'surprise', 'sulk', 'tear'] as const;
export type EmoteKind = (typeof EMOTES)[number];

export const SOUND_IDS = ['pet', 'pickup', 'drop', 'eat', 'bell', 'evolve', 'hatch', 'rain', 'wind', 'thunder', 'waves', 'splash', 'rustle', 'boing', 'creak', 'shutter', 'firework'] as const;
export type SoundId = (typeof SOUND_IDS)[number];

/** Icônes des menus, dessinées dans scripts/decors/icons.mjs. */
/** Façon de poser une décoration : où l'on veut, ou calée sur les cases du sol. */
export type Placement = 'free' | 'cells';

export const MENU_ICONS = ['explore', 'adoptions', 'mail', 'pokemon', 'photos', 'notebook', 'settings', 'feats', 'shop', 'stands', 'home', 'grow', 'walls', 'locked', 'level', 'place', 'turn', 'tidy', 'mow', 'sow', 'free', 'cells', 'gold', 'silver', 'bronze'] as const;
export type MenuIcon = (typeof MENU_ICONS)[number];
export type UiIcon = `menu_${MenuIcon}` | 'hand' | 'bell' | 'camera' | 'decor' | 'bill' | 'coin' | 'basket' | 'walkers' | 'thought' | 'wish' | 'wish_wide' | 'friends' | FamilySheet;
/** Planche de portraits de familles, une par train de vie. */
export type FamilySheet = 'familyModest' | 'familyAverage' | 'familyWealthy' | 'familyPatron';

/** Zone rectangulaire ou elliptique, en pixels du monde. */
export interface Area extends Rect {
  shape: 'rect' | 'ellipse';
}

export interface DecorPlacement extends Point {
  item: string;
}

/** Ce qu'attend un chantier pour commencer : des Pokémon accueillis en tout, ou des points de réputation. */
export interface WorksStep {
  pokemon: number;
  points: number;
}

/** Un coin des alentours à l'abandon, tant que son chantier n'est pas fait. */
export interface WornGround {
  /** Ce qui est abîmé : l'objet neuf → ce que l'on voit à sa place. */
  worn: ReadonlyMap<string, string>;
  /** Ce qui n'y est pas encore. */
  absent: ReadonlySet<string>;
  /** Les semis où un objet sur deux est abîmé, par leur graine. */
  seeds: number[];
  /** Les herbes et les ronces qui ont tout envahi. */
  wild: DecorPlacement[];
}

/** Ruisseau qui descend du plateau en cascade : ses bords, d'où il vient (0 : du bord de la carte) et où il finit sa course. */
export interface Fall {
  left: number;
  right: number;
  top: number;
  bottom: number;
}

/** Ce qui pousse et de quoi est fait le sol d'une carte : ses couleurs, saison par saison, en dépendent. */
/** Couleur de la lueur d'un décor : flamme, eau claire ou améthyste. */
export const LIGHTS = ['warm', 'cool', 'violet'] as const;
export type LightKind = (typeof LIGHTS)[number];

/** Les salles d'une grotte n'ont pas toutes le même sol ; « meadow » : dehors, au grand jour. */
export const GROUNDS = ['cave', 'earth', 'moss', 'ochre', 'amber', 'slate', 'crystal', 'meadow'] as const;
export type GroundKind = (typeof GROUNDS)[number];
/** Le sol d'une salle gagne jusqu'à mi-chemin de la salle voisine. */
export interface GroundPatch extends Point {
  look: GroundKind;
}
export const LANDS = ['meadow', 'forest', 'beach', 'mountain', 'cave', 'snow', 'volcano'] as const;
export type Land = (typeof LANDS)[number];

/** Ressaut en travers de la carte : une paroi de bord en bord, et les escaliers qui la franchissent. */
export interface Terrace {
  ridge: Point[];
  stairs: { left: number; right: number; /** Une pente de neige damée plutôt que des marches. */ isSlope?: boolean }[];
}

/** Rangée de clôture : horizontale, ou verticale si `from` et `to` ont la même abscisse. */
export interface DecorRow {
  item: string;
  from: Point;
  to: Point;
}

/** Semis automatique et reproductible (forêt, fleurs…) dans une zone. */
export interface DecorScatter extends Rect {
  item: string;
  /** Sol où il pousse. */
  on: 'ground' | 'path';
  spacing: number;
  jitter: number;
  density: number;
  seed: number;
  /** À l'abandon, un objet sur deux est remplacé par celui-ci. */
  worn?: string;
  /** Bandes de terrain insérées par les agrandissements : les objets semés au-delà se décalent. */
  gaps: { axis: 'x' | 'y'; at: number; size: number }[];
}

/** Agrandissement du ranch, à acheter dans l'ordre de la liste. */
export interface ExpansionDef {
  name: string;
  /** Prix en pièces. */
  cost: number;
  /** Niveau de réputation à partir duquel il est en vente ; `null` : mis de côté. */
  reputation: number | null;
  /** Colonnes (`x`) ou lignes (`y`) de cases insérées dans la carte à partir de `at`. */
  insert: { axis: 'x' | 'y'; at: number; count: number };
  /** Places gagnées dans l'enclos. */
  activeCreatures: number;
  /** Sols de la bande ajoutée, ligne par ligne ; `null` : elle prolonge simplement ses voisines. */
  tiles: SoilKind[] | null;
  /** Positions sur la carte agrandie. */
  decor: DecorPlacement[];
  scatter: DecorScatter[];
  mist: Rect[];
  grounds: GroundPatch[];
  shafts: Point[];
  decks: Rect[];
  ponds: Rect[];
  /** Bord du plateau sur la bande ajoutée. */
  cliff: Point[];
  /** Ce que la bande ajoute à chaque ressaut, dans leur ordre : de nouveaux points de son bord, et des escaliers. */
  terraces: Terrace[];
  falls: Fall[];
  /** Les gradins de roche qui montent derrière la falaise : le bord de chacun, d'un côté à l'autre de la carte. */
  summits: Point[][];
  /** Escaliers qui ouvrent l'ancienne falaise du nord : elle devient un ressaut, et `cliff` décrit la nouvelle. Vide : rien ne change. */
  climb: Terrace['stairs'];
  /** Neige éternelle sur tout ce qui s'étend au-dessus de l'ancienne falaise. */
  isSnowy: boolean;
  /** Chemins tracés ailleurs que sur la bande ajoutée, pour y mener. */
  trails: Rect[];
}

export interface Tint {
  hour: number;
  color: [number, number, number];
}

export interface DayNightConfig {
  enabled: boolean;
  dayLengthSeconds: number;
  startHour: number;
  nightFrom: number;
  nightTo: number;
  tints: Tint[];
}

export const RARITIES = ['common', 'uncommon', 'rare', 'legendary'] as const;
export type Rarity = (typeof RARITIES)[number];

/** Passages de créatures sauvages. Les listes contiennent des types, tels qu'écrits dans creatures.json. */
export interface VisitorsConfig {
  enabled: boolean;
  /** Visiteurs présents en même temps. */
  max: number;
  /** Attente entre deux arrivées, au plus court et au plus long. */
  everySeconds: [number, number];
  staySeconds: [number, number];
  nightTypes: string[];
  dayTypes: string[];
  /** Types qui arrivent par l'eau. */
  shoreTypes: string[];
  /** `chance` : part relative des visites ; `trustPerMeal` : confiance gagnée par nourriture, sur 100. */
  rarities: Record<Rarity, { chance: number; trustPerMeal: number }>;
}

export interface EggsConfig {
  enabled: boolean;
  /** Œufs au sol en même temps. */
  max: number;
  /** Bonheur demandé à chacun des deux parents. */
  happiness: number;
  everySeconds: [number, number];
  /** Durée d'incubation d'un œuf laissé seul ; couvé, il éclot deux fois plus vite. */
  hatchSeconds: number;
  /** Multiplie la chance de variante rare d'un nouveau-né. */
  shinyBoost: number;
}

/** Ce qui s'obtient en cours de partie. `toy` : la balle, que donne l'enfant d'à côté ; `ballgame` : le jeu de la balle des Pokémon joueurs ; `company` : les discussions entre pensionnaires les rendent un peu plus heureux ; `charm` : un Charme Chroma. */
export const FEATURES = ['food', 'toy', 'ballgame', 'shovel', 'decor', 'company', 'gifts', 'charm', 'pc'] as const;
export type Feature = (typeof FEATURES)[number];

export interface GiftsConfig {
  enabled: boolean;
  /** Paquets présents en même temps. */
  max: number;
  /** Bonheur à partir duquel une créature offre des cadeaux. */
  happiness: number;
  everySeconds: [number, number];
  /** Baies dans un paquet qui n'a pas de souvenir. */
  berries: [number, number];
  souvenirChance: number;
}

/** Petites images qui traversent l'écran : pluie, neige, feuilles, lucioles… */
export interface ParticleDef extends ItemDef {
  /** Nombre visible sur 640 × 400 pixels du monde. */
  count: number;
  /** Vitesses vers le bas et vers la droite, en pixels par seconde. */
  fall: number;
  drift: number;
  /** Ampleur du balancement, en pixels. */
  sway: number;
  opacity: number;
  when: 'any' | 'day' | 'night';
  /** Brille dans le noir : la teinte de la nuit ne l'assombrit pas. */
  glows: boolean;
  /** Impact au sol. */
  splash: ItemDef | null;
}

export interface SeasonDef {
  id: string;
  name: string;
  icon: string | null;
  message: string;
  /** Types de visiteurs plus fréquents. */
  types: string[];
  tileFiles: Partial<Record<TileKind, string>>;
  /** Sols des biomes : image de toute l'année → image de saison. */
  repaint: Record<string, string>;
  /** Lumière de la saison, heure par heure ; vide = celle de « dayNight ». */
  tints: Tint[];
  /** Part relative de chaque temps. */
  weather: Record<string, number>;
  /** Ce qui flotte dans l'air en temps normal, puis par grand vent. */
  drift: ParticleDef | null;
  gust: ParticleDef | null;
}

export interface WeatherDef {
  id: string;
  name: string;
  icon: string | null;
  nightIcon: string | null;
  message: string;
  /** Types qui adorent ce temps. */
  types: string[];
  tint: [number, number, number];
  growth: number;
  isWet: boolean;
  isCold: boolean;
  /** Le vent emporte ce que la saison lui donne (`gust`). */
  isWindy: boolean;
  hasLightning: boolean;
  sound: SoundId | null;
  particles: ParticleDef | null;
}

/** Le courrier des familles, et les cadeaux qu'il contient parfois. */
export interface MailConfig {
  /** Lettres fermées que la boîte peut contenir : au-delà, le facteur garde les autres. */
  box: number;
  /** Chance qu'une lettre contienne un cadeau, selon les étoiles de l'adoption : une, deux, puis trois. */
  giftChance: number[];
  /** Part des cadeaux qui sont un meuble ; les autres sont des pièces. */
  furnitureShare: number;
  /** Décorations que l'on ne reçoit que par lettre. */
  furniture: string[];
  coins: [number, number];
}

/** Ce que le ciel devient dans un lieu à part : l'hiver sans fin de la neige, la pénombre de la grotte. */
export interface Climate {
  /** Saison qui y règne toute l'année ; `null` : aucune. */
  season: string | null;
  /** Faux là où ni pluie ni neige n'entrent. */
  hasWeather: boolean;
  /** Lumière qui ne dépend pas de l'heure ; `null` : le jour et la nuit s'y suivent. */
  tint: [number, number, number] | null;
  /** Ce qui flotte toujours dans l'air. */
  drift: ParticleDef | null;
}

export interface RanchConfig {
  name: string;
  tileSize: number;
  cols: number;
  rows: number;
  /** Nature de chaque case, ligne par ligne. */
  tiles: SoilKind[];
  tileFiles: Record<TileKind, string>;
  smoothEdges: boolean;
  /** Largeur de la bande de mer où l'on a pied, en pixels ; 0 : l'eau est une mare où l'on n'entre pas. */
  shallows: number;
  land: Land;
  /** L'eau y est prise par la glace : on marche dessus. */
  isFrozen: boolean;
  /** `null` : le même ciel qu'au ranch. */
  climate: Climate | null;
  /** Où se tient quelqu'un que l'on doit voir : rien ne pousse devant lui. */
  clearings?: readonly Point[];
  /** Bord du plateau qui ferme la carte au nord, de point en point ; vide : pas de falaise. */
  cliff: Point[];
  falls: Fall[];
  /** Les gradins de roche qui montent derrière la falaise, là où l'on ne va pas. */
  summits: Point[][];
  /** Vrai si la neige ne fond jamais au-dessus du premier ressaut. */
  isSnowcapped: boolean;
  /** Ressauts plus bas sur la carte, où l'on marche au-dessus comme au-dessous. */
  terraces: Terrace[];
  walkableZones: Area[];
  obstacles: Area[];
  decor: DecorPlacement[];
  fences: DecorRow[];
  scatter: DecorScatter[];
  /** Coins où la brume ne se lève jamais. */
  mist: Rect[];
  /** Les sols propres à chaque salle ; vide : le même partout. */
  grounds: GroundPatch[];
  /** Où un rai de soleil tombe d'une fissure de la voûte. */
  shafts: Point[];
  /** Au sud d'une grotte, le grand jour : la pénombre s'efface de `from` à `to`. */
  daylight: { from: number; to: number } | null;
  /** Planchers au-dessus de l'eau, où l'on marche au sec ; un garde-corps longe leurs deux grands côtés. */
  decks: Rect[];
  spawn: Point;
  /** Point centré par la caméra à l'ouverture du jeu ; les premiers pensionnaires s'installent autour. */
  view: Point;
  /** Hauteur du mur du fond, en pixels ; 0 : on est dehors. */
  indoorWall: number;
  /** Les pièces de la maison et leurs ouvertures ; rien dehors. */
  rooms?: { areas: Rect[]; passages: Rect[] };
  limits: { activeCreatures: number; treatsPerDay: number; playsPerDay: number; petsPerDay: number; comfortsPerDay: number; foods: number; toys: number; decor: number; photos: number };
  expansions: ExpansionDef[];
  /** Le Charme Chroma qui s'achète, une fois la réputation assez grande. */
  charm: { cost: number; reputation: number };
  /** Maison à acheter, niveau de réputation qu'elle demande, et bâtiments du ranch avant (l'auberge) puis après. */
  house: { cost: number; reputation: number; before: DecorPlacement[]; after: DecorPlacement[] };
  /** Travaux de l'auberge : combien de Pokémon il faut pour chaque étape, et les bâtiments du ranch avant la première, avant la deuxième… ; ensuite, `house.before`. `empty` : ce que montrent, une fois réparées, les maisons du hameau où personne ne vit encore. */
  renovation: { steps: WorksStep[]; looks: DecorPlacement[][]; grounds: WornGround[]; empty: WornGround };
  /** Les familles qui viennent : combien attendent au tableau, et minutes entre deux arrivées, au premier puis au dernier niveau de réputation. */
  families: { board: number; minutes: [number, number] };
  mail: MailConfig;
  visitors: VisitorsConfig;
  /** `happiness` : bonheur demandé (sur 100) pour la première évolution d'une lignée, puis pour les suivantes. */
  evolution: { enabled: boolean; happiness: [number, number] };
  eggs: EggsConfig;
  gifts: GiftsConfig;
  /** Niveau de réputation qui donne accès à chaque nouveauté ; `null` tant qu'aucune étape ne la donne. */
  unlocks: Record<Feature, number | null>;
  /** Espèce qui attend le joueur en forêt pendant le tutoriel. */
  firstFriend: string | null;
  /** `days` : durée d'une saison, en jours du ranch. */
  seasons: { enabled: boolean; days: number; list: SeasonDef[] };
  weather: { enabled: boolean; everySeconds: [number, number]; list: WeatherDef[] };
  starters: string[];
  nicknames: string[];
  dayNight: DayNightConfig;
  emotes: Record<EmoteKind, string | null>;
  icons: Record<UiIcon, string | null>;
  sounds: Record<SoundId, string | null>;
}

/** Espèce que l'on croise dans un biome ; sa rareté y remplace celle de creatures.json. */
export interface BiomeSpecies {
  id: string;
  rarity: Rarity;
  /** Ne se montre que la nuit. */
  isNocturnal: boolean;
  /** Vit dans l'eau : elle ne sort jamais au sec. */
  isMarine: boolean;
  /** Niveau du lieu à partir duquel elle s'y installe. */
  level: number;
}

/** Jeu installé à un endroit précis d'un lieu, que l'on fait avec un ami du ranch. */
/** Un étal et celui qui le tient. */
export interface StallDef {
  /** Espèce de celui qui le tient. */
  host: string;
  /** Décoration de l'étal : la toucher vaut toucher celui qui le tient. */
  stand: string | null;
  /** Où il se tient, sur la carte agrandie jusqu'à ce niveau. */
  x: number;
  y: number;
}

/** Quelqu'un qui vit dans un lieu depuis toujours, avec son Pokémon à côté de lui (voir src/secrets/locals.ts). */
export interface ResidentDef extends Point {
  /** Son Pokémon. */
  host: string;
  /** Écart entre les deux, en pixels : à droite, ou à gauche s'il est négatif. */
  side: number;
}

/** Le champion d'un lieu ; son estrade est son étal, à ses pieds. */
export interface ChampionDef extends StallDef {
  game: DuelId;
  /** Niveau du lieu à partir duquel il est là. */
  level: number;
  /** « Champion de la forêt ». */
  title: string;
  /** Hauteur de l'estrade, en pixels. */
  up: number;
}

export interface AttractionDef extends StallDef {
  game: MinigameId;
  /** Niveau du lieu à partir duquel elle ouvre. */
  level: number;
}

/** Ce qu'un lieu devient quand la réputation grandit. */
export interface BiomeLevel {
  /** Niveau de réputation demandé. */
  reputation: number;
  /** Pokémon que l'on trouve en arrivant, de `min` à `max`, et `limit` au plus en même temps quand on reste. */
  population: { min: number; max: number; limit: number };
  /** Ce qui change, annoncé au joueur ; vide pour le premier. */
  news: string;
}

/** Lieu à explorer, hors du ranch. */
/** Sentiers de la poursuite : chacun son nom selon le lieu. */
export const TRAILS = ['wet', 'rocky', 'wild', 'plain'] as const;
export type TrailId = (typeof TRAILS)[number];

/** Décor des mini-jeux dans un lieu. */
export interface Scenery {
  /** Les mini-jeux sont dessinés pour la forêt : ici, tel décor y tient le rôle de tel autre (« pine » → « palm »). */
  swap: Record<string, string>;
  /** Où le sauvage que l'on poursuit se met à l'abri. */
  refuge: string;
  trails: Record<TrailId, string>;
  /** Couleurs de la poussière que l'on soulève. */
  dust: string[];
  /** Les sols du lieu, avec sa piste de course. */
  tileFiles: RanchConfig['tileFiles'];
  /** Il y a la mer. */
  isSeaside: boolean;
}

export interface BiomeDef {
  id: string;
  name: string;
  /** Du premier au dernier ; la carte gagne un agrandissement à chaque niveau suivant. */
  levels: BiomeLevel[];
  species: BiomeSpecies[];
  attractions: AttractionDef[];
  /** Celui qui attend sur son estrade, à battre une fois l'or obtenu dans tous les jeux du lieu. */
  champion: ChampionDef | null;
  /** Boutique du lieu, ouverte dès le premier niveau. */
  shop: StallDef | null;
  /** Celui ou celle qui y vit, et qui a parfois besoin d'un coup de main. */
  resident: ResidentDef | null;
  /** Espèces qui s'y promènent pour le plaisir, sans qu'on puisse les emmener ; vide presque partout. */
  guests: string[];
  /** Les trois jeux propres au lieu : pour les fonceurs, les discrets, puis les gourmands (voir gameOf). */
  games: MinigameId[];
  /** Jeux des caractères à part, et le niveau du lieu où ils apparaissent. */
  extras: { game: MinigameId; level: number }[];
  scenery: Scenery;
  /** Carte du lieu, au même format que celle du ranch. */
  place: RanchConfig;
}

/** Un lieu tel qu'il est à son niveau du moment : sa carte agrandie, et ceux qui y vivent déjà. */
export interface Habitat extends Pick<BiomeDef, 'id' | 'name' | 'species' | 'attractions' | 'champion' | 'shop' | 'resident' | 'guests' | 'games' | 'scenery' | 'place'>, Pick<BiomeLevel, 'population'> {
  extras: MinigameId[];
  level: number;
}

/** Un exploit, récompensé à chaque partie où il est réussi. */
export interface FeatDef {
  id: string;
  name: string;
  bonus: number;
}

/** Ce que comptent les grands succès, d'une partie à l'autre. */
export const FAIR_STATS = ['plays', 'golds', 'feats', 'plushes', 'capsules', 'series', 'bought'] as const;
export type FairStat = (typeof FAIR_STATS)[number];

/** Un grand succès : unique, sa récompense attend dans la liste des succès. */
export interface AchievementDef {
  id: string;
  name: string;
  text: string;
  game: MinigameId | null;
  /** Exploit d'une seule partie (« hoops.master ») ; sinon, un compte à atteindre. */
  mark: string | null;
  stat: FairStat;
  count: number;
  reward: number;
}

/** Jeu qui se paie avant de jouer. */
export interface MachineDef {
  name: string;
  many: string;
  label: string;
  price: number;
}

/** Ce que vend la boutique. */
export interface WareDef {
  item: string;
  price: number;
  /** Un vieil objet de l'auberge, unique : il n'est en vente qu'une fois que papi en a parlé, dans sa réponse à la photo de cet ami. */
  after: OldFriend | null;
}

/** L'économie de la fête foraine (fair.json). */
/** « exclusive » : le ticket d’or de la machine à pièces ; « small » et « golden » : la pince ; « series » : le grand lot des huit médailles. */
export const CAPSULES = ['exclusive', 'small', 'golden', 'series'] as const;
export type CapsuleKind = (typeof CAPSULES)[number];

export interface AisleDef {
  id: string;
  name: string;
  /** L'objet qui sert d'image au rayon. */
  icon: string;
  /** `isTickets` : on y vend aussi les tickets des machines. */
  shelves: { name: string; note: string; items: string[]; isTickets: boolean }[];
}

export interface FairDef {
  money: { one: string; many: string };
  medals: Record<Medal | 'none', number>;
  /** Prix d'une partie aux jeux sans machine, en pièces du ranch. */
  entry: number;
  machines: Partial<Record<MinigameId, MachineDef>>;
  feats: Partial<Record<MinigameId, FeatDef[]>>;
  achievements: AchievementDef[];
  shop: WareDef[];
  /** Les grands rayons de la boutique, puis leurs étagères. Un objet qui va partout peut être sur deux étagères. */
  aisles: AisleDef[];
  /** La pince : nombre de lots, de coups et de lots que l'on peut sortir, puis chances qu'une partie contienne une peluche, une capsule dorée. */
  claw: { items: number; tries: number; prizes: number; plush: number; golden: number };
  capsules: Record<CapsuleKind, string[]>;
  /** La machine à pièces : les pièces d'un seau (bucket), ce que valent ses capsules (bleue, rouge, dorée), en monnaie de la fête, et la chance qu'un lot remis soit un ticket d'or. */
  pusher: { pods: number[]; ticket: number; bucket: number };
  /** Ce que rend un objet introuvable en boutique que l'on possède déjà. */
  refund: number;
}

export interface GameContent {
  fair: FairDef;
  species: Map<string, SpeciesDef>;
  items: ItemCatalog;
  ranch: RanchConfig;
  biomes: BiomeDef[];
  home: HomeDef;
}

// ── Caractère, jeux et adoptions ─────────────────────────────────────────────

export const CHARACTERS = ['fast', 'shy', 'greedy', 'playful', 'wary', 'cheerful', 'curious', 'clever', 'strong', 'anxious'] as const;
/** Tempérament propre à chaque Pokémon, quelle que soit son espèce : il choisit le mini-jeu et compte pour l'adoption. */
export type Character = (typeof CHARACTERS)[number];

export const QUALITIES = ['speed', 'power', 'technique', 'stamina', 'jump'] as const;
/** Qualités sportives, de 1 à 5. */
export type Qualities = Record<(typeof QUALITIES)[number], number>;

/** Les duels des champions : un par lieu sauvage, de la forêt au volcan. */
export const DUELS = ['harvest', 'hunt', 'summit', 'song', 'siege', 'collapse'] as const;
export type DuelId = (typeof DUELS)[number];
export const isDuel = (id: string): id is DuelId => DUELS.some((duel) => duel === id);

export const MINIGAMES = ['race', 'hide', 'berries', 'ball', 'treasure', 'surf', 'fishing', 'vine', 'rings', 'dance', 'smash', 'climb', 'bridge', 'slide', 'cart', 'fight', 'bricks', 'floor', 'arm', 'echo', 'lamp', 'skate', 'herd', 'guess', 'claw', 'whack', 'bumper', 'cans', 'balloons', 'striker', 'cups', 'pinball', 'pusher', 'hoops', ...DUELS] as const;
export type MinigameId = (typeof MINIGAMES)[number];

export const MEDALS = ['bronze', 'silver', 'gold'] as const;
export type Medal = (typeof MEDALS)[number];

export const WEALTHS = ['modest', 'average', 'wealthy', 'patron'] as const;
export type Wealth = (typeof WEALTHS)[number];

export const TEMPERAMENTS = ['calm', 'sporty', 'lively', 'warm'] as const;
/** Groupe de caractères qu'une famille recherche. */
export type Temperament = (typeof TEMPERAMENTS)[number];

/** Une espèce, un type, un trait commun à plusieurs espèces (« mignon »), ou n'importe quel shiny. */
export const WISHES = ['species', 'type', 'trait', 'shiny'] as const;
export interface Wish {
  kind: (typeof WISHES)[number];
  value: string;
}

/** Ceux que l'on connaît déjà, et qui adoptent un jour. */
export const KNOWN = ['neighbour'] as const;

/** De quoi reconnaître une famille, en portrait comme en marche. */
export interface Household {
  /** Graine du portrait. */
  look: number;
  wealth: Wealth;
  /** Quelqu'un que l'on connaît, et non une famille de passage. */
  who?: (typeof KNOWN)[number];
}

/** Famille venue au tableau, et ce qu'elle espère. */
export interface RequestRecord extends Household {
  id: string;
  family: string;
  wish: Wish;
  temperament: Temperament;
  /** Le bonheur qu'il faut pour la troisième étoile, sur 100. */
  target: number;
  message: string;
}

/** Pokémon confié à une famille. */
export interface ConfidedRecord extends Household {
  uid: string;
  speciesId: string;
  nickname: string;
  variant: boolean;
  character: Character;
  family: string;
  stars: number;
  /** Étoiles que sa famille pouvait donner : 3, ou 2 dans les anciennes parties. */
  maxStars: number;
  donation: number;
  confidedAt: number;
  /** Jour du ranch où il est parti ; absent pour une adoption d'avant les journées. */
  confidedOn?: number;
  /** Jour du ranch où il est repassé avec sa famille, la dernière fois. */
  cameBackOn?: number;
  /** Son inséparable, parti avec lui. */
  partner?: string;
  /** Lettres déjà envoyées, et jour du ranch de la prochaine ; `null` quand la famille a tout raconté. */
  letters: number;
  nextLetterAt: number | null;
}

export interface LetterRecord {
  id: string;
  /** Pokémon confié dont elle parle ; « papi » pour une lettre de papi. */
  uid: string;
  text: string;
  /** Saison de la photo jointe ; `null` pour les lettres d'avant les saisons. */
  season: string | null;
  sentAt: number;
  /** Jour du ranch où le facteur l'a déposée ; absent pour une lettre d'avant les journées. */
  day?: number;
  isRead: boolean;
  /** Cadeau glissé dans l'enveloppe, donné à l'ouverture. */
  gift: LetterGift | null;
  /** C'est le journal, et non une lettre : le numéro que l'on y lit. */
  page?: number;
}

/** Un numéro du journal, avec la photo du ranch à la une. */
export interface PageRecord {
  issue: number;
  /** Jour du ranch où l'on a pris la photo, puis celui où il a paru. */
  day: number;
  season: string | null;
  /** La photo, en `data:`, et ce qu'il faut en garder quand on l'encadre. */
  photo: string;
  focus: Rect;
  /** Vrai si le joueur l'a prise. */
  isOurs: boolean;
  headline: string;
  story: string;
  /** Les petites nouvelles, sous la photo. */
  briefs: string[];
  /** De quoi parle l'encart : une remarque du carnet que l'on n'a pas encore faite. */
  lead?: string;
}

export type LetterGift = { kind: 'decor'; item: string } | { kind: 'coins'; amount: number };

/** Pokémon sauvage croisé dans un biome ; sa confiance est l'amitié de sa fiche. */
export interface WildRecord {
  creature: CreatureRecord;
  /** Mini-jeux déjà gagnés avec lui. */
  wins: number;
  /** Il a changé d'envie : le jeu qu'il propose maintenant, au lieu de celui de son caractère. */
  game?: MinigameId;
  /** Heure réelle à laquelle il changera de coin ; 0 dans les anciennes parties. */
  leavesAt: number;
  /** Son inséparable, sauvage lui aussi : on ne les ramène qu'ensemble. */
  mate?: string;
}

export interface WildGroup {
  wild: WildRecord[];
  /** Dernière fois que l'on y était. */
  metAt: number;
  /** Niveau du lieu ce jour-là. */
  level: number;
}

/** Ce que la fête foraine garde d'une partie à l'autre. */
export interface FairRecord {
  /** Festidollars. */
  money: number;
  plays: number;
  /** Tickets et seaux d'avance. */
  tokens: Partial<Record<MinigameId, number>>;
  /** Exploits déjà réussis (« hoops.streak »), et combien de fois. */
  marks: Record<string, number>;
  /** Grands succès dont la récompense est prise. */
  claimed: string[];
  /** Tout ce qui a été gagné ou acheté au moins une fois. */
  owned: string[];
  /** La machine à pièces, telle qu'on l'a laissée. */
  pusher?: PusherRecord | null;
}

/** La machine à pièces d'une partie à l'autre : rien n'y bouge pendant l'absence du joueur. */
export interface PusherRecord {
  /** Tout ce qui est posé dedans, quatre entiers par objet : genre, place en largeur et en profondeur (en dixièmes), étage. */
  pieces: number[];
  /** Pièces qui restent dans le gobelet. */
  cup: number;
  /** Cagnotte des rouleaux, et voyants déjà allumés (en tiers). */
  pot: number;
  charge: number;
  /** Médailles de Miaouss déjà trouvées, par numéro. */
  medals: number[];
  /** Tickets d'or et grands lots tombés, pas encore remis, et ce que valent les capsules. */
  won: CapsuleKind[];
  purse: number;
  /** Pièces versées depuis toujours. */
  poured: number;
}

/** La maison, à l'intérieur. */
/** L'intérieur de la maison ; positions en pixels depuis le coin en haut à gauche. */
/** Une pièce de la maison ; son nom la suit d'un plan à l'autre. */
export interface Room extends Rect {
  id: string;
}

export interface HomeLevel {
  name: string;
  /** Ce que les travaux changent, dit avant de payer. */
  news: string;
  cost: number;
  /** Pokémon qui viennent s'y reposer, et meubles que l'on peut y poser. */
  residents: number;
  decor: number;
  /** Les pièces, mur du fond compris, en pixels ; la première est la principale, où donne la porte. */
  rooms: Room[];
  /** Ouvertures d'une pièce à l'autre. */
  passages: Rect[];
}

export interface HomeDef {
  tileSize: number;
  /** Hauteur du mur du fond. */
  wall: number;
  /** Papier peint et sol d'origine. */
  wallpaper: string;
  floor: string;
  pc: DecorPlacement | null;
  door: string;
  /** La maison à chaque niveau ; le premier est compris dans l'achat. */
  levels: HomeLevel[];
  /** Ce qui s'y trouve en emménageant. */
  start: DecorPlacement[];
}

export interface HomeRecord {
  level: number;
  /** Papier peint et sol en place ; `null` : ceux d'origine. */
  wall: string | null;
  floor: string | null;
  /** Le plan sur lequel `decor` a été posé : si les pièces bougent, les meubles suivent la leur. */
  rooms?: Room[];
  decor: DecorRecord[];
}

/** Tout ce qui concerne le centre d'adoption, tel qu'enregistré. */
export interface CentreRecord {
  money: number;
  /** Maison achetée : l'auberge est devenue un vrai centre d'adoption. */
  hasHouse: boolean;
  /** Charme Chroma acheté. */
  hasCharm: boolean;
  reputation: number;
  requests: RequestRecord[];
  album: ConfidedRecord[];
  letters: LetterRecord[];
  /** Les derniers numéros du journal, et celui que l'on imprime pour demain. */
  pages: PageRecord[];
  proof: PageRecord | null;
  /** Quand la prochaine famille arrivera ; `null` tant que le tableau est plein. */
  nextFamilyAt: number | null;
  /** Meubles exclusifs déjà reçus. */
  keepsakes: string[];
  medals: Partial<Record<MinigameId, Medal>>;
  /** Meilleur score de chaque attraction. */
  records: Partial<Record<MinigameId, number>>;
  /** Et en difficile. */
  hardRecords: Partial<Record<MinigameId, number>>;
  /** `null` : une partie d'avant les festidollars, d'avant l'intérieur de la maison. */
  fair: FairRecord | null;
  home: HomeRecord | null;
  biomes: Record<string, WildGroup>;
}

/** Les quatre Pokémon que papi a confiés à des familles avant de partir. */
export const OLD_FRIEND_IDS = ['marill', 'bulbizarre', 'pikachu', 'roucool'] as const;
export type OldFriend = (typeof OLD_FRIEND_IDS)[number];

/** Le fil des jours au ranch, tel qu'il est sauvegardé (src/days). */
/** Tout ce qui a sa page illustrée la première fois, en plus des niveaux et des travaux de l'auberge. */
export const DISCOVERIES = [
  'adoption', 'rarity', 'shiny', 'wish', 'album', 'works', 'house', 'season',
  'mail', 'lostBall', 'worry', 'reporter', 'family', 'friends', 'carnet', 'helper',
  'undecided', 'hideaway', 'inseparable', 'duo', 'child', 'champion',
  'petals', 'fireflies', 'leaves', 'snowpal',
] as const;
export type DiscoveryId = (typeof DISCOVERIES)[number];

export interface DaysRecord {
  /** Travaux de l'auberge déjà faits. */
  repairs: number;
  /** Chantiers déjà faits autour d'elle ; `null` pour une partie d'avant ces chantiers. */
  grounds: number | null;
  /** Souvenirs de papi déjà vus : un après chaque étape des travaux. */
  memories: number;
  /** L'enfant d'à côté nous a donné sa balle. */
  hasBall: boolean;
  /** Dernier niveau pour lequel papi a écrit. */
  papi: number;
  /** Les Pokémon inséparables, deux par deux : la famille de l'un adoptera l'autre aussi. */
  duos: [string, string][];
  /** Ce qu'a laissé le rendez-vous de cette saison, là où il a eu lieu ; il disparaît avec elle. */
  trace: SeasonTrace | null;
  /** La photo de la fête des retrouvailles, en « data: » : dans la lettre de papi, puis au mur de la maison. */
  photo: string | null;
  /** Ce qui est déjà arrivé : quel jour pour la dernière fois, et combien de fois. */
  seen: Record<string, { day: number; times: number }>;
  /** Ce qui a déjà eu sa page d'explication ; `null` pour une partie d'avant ces pages. */
  learned: DiscoveryId[] | null;
}

export interface SeasonTrace extends Point {
  season: string;
}

/** Le ciel tel qu'il est sauvegardé. */
export interface SkyRecord {
  season: string;
  /** Jour où la saison a commencé. */
  since: number;
  weather: string;
  /** Secondes avant le prochain changement de temps. */
  remaining: number;
  /** Temps déjà rencontrés. */
  known: string[];
}

// ── Créatures du joueur ──────────────────────────────────────────────────────

export type CreatureLocation = 'active' | 'reserve';

/** Tout ce qui est sauvegardé à propos d'une créature, qu'elle soit au ranch ou au PC. */
export interface CreatureRecord {
  uid: string;
  speciesId: string;
  nickname: string;
  variant: boolean;
  /** De 0 à 100. */
  friendship: number;
  /** Gourmandises reçues, et la demi-journée du ranch où elles l'ont été (DayClock.halfDay) : leur nombre est limité. */
  treats: { day: number; count: number };
  /** Parties de balle qui ont compté, et la demi-journée où elles ont eu lieu. */
  plays?: { day: number; count: number };
  /** Caresses de la demi-journée qui lui ont fait du bien. */
  pets?: { day: number; count: number };
  /** Fois où un aménagement du joueur l'a rendue plus heureuse dans la demi-journée. */
  comforts?: { day: number; count: number };
  /** De 0 (épuisée) à 1 (en pleine forme). */
  energy: number;
  /** De 0 à 100, avec ses décimales : soins, jeux et compagnie. C'est lui qui prépare à l'adoption. */
  happiness: number;
  /** Ce que chaque joie lui apporte, de 0,5 à 1,5 fois le gain normal. Ne se montre jamais au joueur. */
  zest: number;
  character: Character;
  qualities: Qualities;
  location: CreatureLocation;
  /** Dernière position connue au ranch ; `null` si elle n'y est jamais allée. */
  position: Point | null;
  adoptedAt: number;
}

/** Visiteur sauvage présent dans l'enclos au moment de l'enregistrement. */
export interface VisitRecord {
  creature: CreatureRecord;
  staysFor: number;
}

/** Ce qui ferait plaisir à un Pokémon en pension : un objet du ranch où l'installer, un copain, la balle ou une caresse. */
export type Fancy = { kind: 'place'; item: string } | { kind: 'friend'; uid: string } | { kind: 'ball' } | { kind: 'pet' };

/** Un Pokémon laissé en pension à l'auberge, jusqu'au lendemain. */
export interface StayRecord {
  creature: CreatureRecord;
  /** Qui l'a laissé : sa ligne sur la planche des marcheurs. */
  owner: number;
  /** Jour de son arrivée : on revient le chercher le lendemain matin. */
  day: number;
  /** Prix du séjour, et ce qu'ajoute chaque envie comblée. */
  fee: number;
  tip: number;
  fancy: Fancy | null;
  /** Envies déjà comblées : l'objet, ou leur genre. */
  granted: string[];
  /** Combien l'ont été sans le joueur, sur les jeux du ranch. */
  alone: number;
}

/** Visiteur reparti avant d'être apprivoisé, avec la confiance qu'il gardait. */
export interface Acquaintance {
  speciesId: string;
  variant: boolean;
  trust: number;
}

export interface EggRecord extends Point {
  itemId: string;
  speciesId: string;
  variant: boolean;
  parents: string[];
  warmth: number;
}

/** Une décoration posée par le joueur. */
export interface DecorRecord extends DecorPlacement {
  /** Combien de fois on l'a tournée ; absent : de face. */
  turn?: number;
}

export interface GardenRecord {
  berries: number;
  harvested: number;
  expansions: number;
  decor: DecorRecord[];
  /** Décor d'origine que le joueur a rangé, déplacé ou fauché, là où il se trouvait. */
  cleared: DecorPlacement[];
  /** Touffes d'herbe qu'il a semées. */
  sown: Point[];
  /** Maturité des baies, de 0 à 1, par arbre (« id@x,y »). */
  trees: Record<string, number[]>;
  /** Souvenirs reçus, et combien attendent d'être posés. */
  souvenirs: Record<string, number>;
}

/** Paquet cadeau pas encore ouvert. */
export interface GiftRecord extends Point {
  itemId: string;
  giverUid: string;
  giverName: string;
  berries: number;
  souvenir: string | null;
}
