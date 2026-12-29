import { MAX_LEVEL } from '../centre/reputation';
import {
  EMOTES,
  FEATURES,
  GROUNDS,
  LANDS,
  MENU_ICONS,
  SOUND_IDS,
  RARITIES,
  SOIL_KINDS,
  type Area,
  type DayNightConfig,
  type EggsConfig,
  type GroundPatch,
  type GiftsConfig,
  type MailConfig,
  type EmoteKind,
  type DecorPlacement,
  type DecorScatter,
  type ExpansionDef, type Fall,
  type MenuIcon,
  type Point,
  type Terrace,
  type RanchConfig,
  type Rect,
  type SoundId,
  type SoilKind,
  type UiIcon,
  type VisitorsConfig,
  type WornGround,
} from '../core/types';
import type { Diagnostics } from './diagnostics';
import { Reader } from './reader';
import { readClimate, readSeasons, readTints, readWeather } from './sky';

export const RANCH_FILE = 'data/ranch_config.json';

/** Côté maximal de la carte en pixels : au-delà, certains navigateurs refusent de créer l'image du sol. */
const MAX_MAP_SIDE = 4096;
const DEFAULT_LEGEND: Record<string, SoilKind> = { '.': 'ground', '=': 'path', '~': 'water', '#': 'rock', 'o': 'spring' };
const UI_ICONS: Record<UiIcon, string> = {
  ...(Object.fromEntries(MENU_ICONS.map((name) => [`menu_${name}`, `ui/menu_${name}.png`])) as Record<`menu_${MenuIcon}`, string>),
  hand: 'ui/tool_hand.png',
  bell: 'items/tool_bell.png',
  camera: 'ui/tool_camera.png',
  decor: 'ui/tool_decorate.png',
  bill: 'ui/bill.png',
  coin: 'ui/coin.png',
  basket: 'items/basket.png',
  familyModest: 'ui/families_modest.png',
  familyAverage: 'ui/families_average.png',
  familyWealthy: 'ui/families_wealthy.png',
  familyPatron: 'ui/families_patron.png',
  walkers: 'ui/walkers.png',
  thought: 'ui/thought.png',
  wish: 'ui/wish.png',
  wish_wide: 'ui/wish_wide.png',
  friends: 'ui/friends.png',
};

/**
 * Lit ranch_config.json. Dans le fichier, toutes les positions sont exprimées en cases (tuiles) ;
 * elles sont converties ici, une fois pour toutes, en pixels du monde.
 */
export function readRanchConfig(json: unknown, diagnostics: Diagnostics, file = RANCH_FILE): RanchConfig {
  const root = new Reader(json, file, diagnostics);
  const map = root.child('map');
  const tileSize = map.number('tileSize', 32, { min: 4, max: 512, integer: true });
  const mapSize = { min: 4, max: Math.max(4, Math.floor(MAX_MAP_SIDE / tileSize)), integer: true };
  const cols = map.number('cols', 30, mapSize);
  const rows = map.number('rows', 18, mapSize);
  const files = map.child('tiles');
  const limits = root.child('limits');
  const house = root.child('house');
  const charm = root.child('charm');
  // Débord permis autour de la carte.
  const across = { min: -cols, max: cols * 2 };
  const down = { min: -rows, max: rows * 2 };
  const px = (value: number): number => value * tileSize;
  const point = (reader: Reader, x: number, y: number): Point => ({ x: px(reader.number('x', x)), y: px(reader.number('y', y)) });

  const walkableZones = root.children('walkableZones').map((zone) => readArea(zone, tileSize));
  if (walkableZones.length === 0) {
    if (json !== undefined) root.warn('aucune « walkableZones » : toute la carte devient l’enclos');
    walkableZones.push({ shape: 'rect', x: px(1), y: px(1), width: px(cols - 2), height: px(rows - 2) });
  }

  const config: RanchConfig = {
    name: root.text('name', 'La Clairière'),
    tileSize,
    cols,
    rows,
    tiles: readLayout(map, cols, rows),
    tileFiles: {
      ground: files.text('ground', 'environment/ground_tile.png'),
      path: files.text('path', 'environment/path_tile.png'),
      water: files.text('water', 'environment/water_tile.png'),
    },
    smoothEdges: map.flag('smoothEdges', true),
    shallows: px(map.number('shallows', 0, { min: 0, max: 20 })),
    land: map.choice('land', LANDS, 'meadow'),
    isFrozen: map.flag('frozen', false),
    climate: root.has('climate') ? readClimate(root.child('climate')) : null,
    cliff: map.children('cliff').map((reader) => point(reader, 0, 0)),
    falls: readFalls(map, tileSize),
    summits: readSummits(map, tileSize),
    isSnowcapped: false,
    terraces: readTerraces(map, tileSize),
    walkableZones,
    obstacles: root.children('obstacles').map((zone) => readArea(zone, tileSize)),
    decor: root.children('decor').map((reader) => ({ item: reader.text('item', ''), ...point(reader, 0, 0) })),
    fences: root.children('fences').map((reader) => {
      const isColumn = reader.has('x');
      const x = isColumn ? reader.number('x', 0, across) : 0;
      const y = isColumn ? 0 : reader.number('y', 0, down);
      const from = isColumn ? { x, y: reader.number('fromY', 0, down) } : { x: reader.number('fromX', 0, across), y };
      const to = isColumn ? { x, y: reader.number('toY', rows, down) } : { x: reader.number('toX', cols, across), y };
      return { item: reader.text('item', isColumn ? 'fence_side' : 'fence'), from: { x: px(from.x), y: px(from.y) }, to: { x: px(to.x), y: px(to.y) } };
    }),
    scatter: readScatter(root, cols, rows, tileSize),
    mist: readZones(root, 'mist', tileSize),
    grounds: readGrounds(root, tileSize),
    shafts: readPoints(root, 'shafts', tileSize),
    daylight: root.has('daylight') ? { from: px(root.child('daylight').number('from', 0)), to: px(root.child('daylight').number('to', 1)) } : null,
    decks: readZones(root, 'decks', tileSize),
    spawn: point(root.child('spawn'), cols / 2, rows / 2),
    view: point(root.child('view'), cols / 2, rows / 2),
    indoorWall: 0,
    limits: {
      activeCreatures: limits.number('activeCreatures', 24, { min: 1, max: 200, integer: true }),
      foods: limits.number('foods', 24, { min: 1, max: 200, integer: true }),
      treatsPerDay: limits.number('treatsPerDay', 3, { min: 0, max: 100, integer: true }),
      playsPerDay: limits.number('playsPerDay', 3, { min: 0, max: 100, integer: true }),
      petsPerDay: limits.number('petsPerDay', 4, { min: 0, max: 100, integer: true }),
      comfortsPerDay: limits.number('comfortsPerDay', 4, { min: 0, max: 100, integer: true }),
      toys: limits.number('toys', 3, { min: 1, max: 30, integer: true }),
      decor: limits.number('decor', 120, { min: 0, max: 1000, integer: true }),
      photos: limits.number('photos', 100, { min: 0, max: 1000, integer: true }),
    },
    expansions: readExpansions(root, cols, rows, tileSize),
    charm: { cost: charm.number('cost', 50000, { min: 0, max: 1e6, integer: true }), reputation: charm.number('reputation', 10, { min: 1, max: MAX_LEVEL, integer: true }) },
    house: { cost: house.number('cost', 3000, { min: 0, max: 1e6, integer: true }), reputation: house.number('reputation', 1, { min: 1, max: MAX_LEVEL, integer: true }), before: readPlacements(house, 'before', tileSize), after: readPlacements(house, 'after', tileSize) },
    renovation: readRenovation(root.child('renovation'), tileSize),
    families: readFamilies(root.child('families')),
    mail: readMail(root.child('mail')),
    visitors: readVisitors(root.child('visitors')),
    evolution: readEvolution(root.child('evolution')),
    eggs: readEggs(root.child('eggs')),
    gifts: readGifts(root.child('gifts')),
    unlocks: readUnlocks(root.child('unlocks')),
    firstFriend: root.optionalText('firstFriend'),
    seasons: readSeasons(root.child('seasons')),
    weather: readWeather(root.child('weather'), (reader) => readSpan(reader, [90, 210])),
    starters: root.texts('starters'),
    nicknames: root.texts('nicknames'),
    dayNight: readDayNight(root.child('dayNight')),
    emotes: readPaths<EmoteKind>(root.child('emotes'), EMOTES, (kind) => `ui/emote_${kind}.png`),
    icons: readPaths<UiIcon>(root.child('icons'), Object.keys(UI_ICONS) as UiIcon[], (icon) => UI_ICONS[icon]),
    sounds: readPaths<SoundId>(root.child('sounds'), SOUND_IDS, (sound) => `audio/${sound}.wav`),
  };
  root.reportUnknownKeys();
  return config;
}

/** Les agrandissements s'achètent dans l'ordre : le premier qui dépasse la taille permise écarte aussi les suivants. */
function readExpansions(root: Reader, cols: number, rows: number, tileSize: number): ExpansionDef[] {
  const side = { x: cols, y: rows };
  const expansions: ExpansionDef[] = [];
  for (const reader of root.children('expansions')) {
    const expansion = readExpansion(reader, side.x, side.y, tileSize);
    side[expansion.insert.axis] += expansion.insert.count;
    if (Math.max(side.x, side.y) * tileSize > MAX_MAP_SIDE) {
      reader.warn(`la carte dépasserait ${MAX_MAP_SIDE} pixels de côté : agrandissement ignoré, ainsi que les suivants`);
      break;
    }
    expansions.push(expansion);
  }
  return expansions;
}

/** Dans le fichier, les positions d'un agrandissement s'expriment sur la carte déjà agrandie. */
function readExpansion(reader: Reader, cols: number, rows: number, tileSize: number): ExpansionDef {
  const insert = reader.child('insert');
  const px = (from: Reader, key: string): number => from.number(key, 0) * tileSize;
  const axis = insert.choice('direction', ['columns', 'rows'], 'columns') === 'columns' ? 'x' : 'y';
  const count = insert.number('count', 8, { min: 1, max: 60, integer: true });
  return {
    name: reader.text('name', 'Nouveau terrain'),
    cost: reader.number('cost', 1500, { min: 0, max: 1e6, integer: true }),
    reputation: reader.optionalNumber('reputation', { min: 1, max: MAX_LEVEL, integer: true }),
    insert: { axis, at: insert.number('at', 0, { min: 0, max: 1000, integer: true }), count },
    activeCreatures: reader.number('activeCreatures', 0, { min: 0, max: 200, integer: true }),
    tiles: reader.has('layout') ? readLayout(reader, axis === 'x' ? count : cols, axis === 'x' ? rows : count) : null,
    decor: readPlacements(reader, 'decor', tileSize),
    mist: readZones(reader, 'mist', tileSize),
    grounds: readGrounds(reader, tileSize),
    shafts: readPoints(reader, 'shafts', tileSize),
    decks: readZones(reader, 'decks', tileSize),
    scatter: readScatter(reader, cols + (axis === 'x' ? count : 0), rows + (axis === 'x' ? 0 : count), tileSize),
    ponds: reader.children('ponds').map((pond) => ({ x: px(pond, 'x'), y: px(pond, 'y'), width: pond.number('width', 4, { min: 1 }) * tileSize, height: pond.number('height', 3, { min: 1 }) * tileSize })),
    cliff: reader.children('cliff').map((edge) => ({ x: px(edge, 'x'), y: px(edge, 'y') })),
    terraces: readTerraces(reader, tileSize),
    falls: readFalls(reader, tileSize),
    summits: readSummits(reader, tileSize),
    climb: readStairs(reader, 'climb', tileSize),
    isSnowy: reader.flag('snowy', false),
    trails: readZones(reader, 'trails', tileSize),
  };
}

const readFalls = (root: Reader, tileSize: number): Fall[] =>
  root.children('falls').map((reader) => ({ left: reader.number('fromX', 0) * tileSize, right: reader.number('toX', 0) * tileSize, top: 0, bottom: reader.number('toY', 0) * tileSize }));

const readRidge = (root: Reader, tileSize: number): Point[] => root.children('ridge').map((edge) => ({ x: edge.number('x', 0) * tileSize, y: edge.number('y', 0) * tileSize }));

const readSummits = (root: Reader, tileSize: number): Point[][] => root.children('summits').map((reader) => readRidge(reader, tileSize));

const readTerraces = (root: Reader, tileSize: number): Terrace[] =>
  root.children('terraces').map((reader) => ({
    ridge: readRidge(reader, tileSize),
    stairs: readStairs(reader, 'stairs', tileSize),
  }));

const readStairs = (root: Reader, key: string, tileSize: number): Terrace['stairs'] =>
  root.children(key).map((stair) => ({ left: stair.number('fromX', 0) * tileSize, right: stair.number('toX', 0) * tileSize, isSlope: stair.flag('slope', false) }));

function readScatter(root: Reader, cols: number, rows: number, tileSize: number): DecorScatter[] {
  // Large débord permis autour de la carte, mais une faute de frappe ne doit pas semer des millions d'objets.
  const across = { min: -cols, max: cols * 2 };
  const down = { min: -rows, max: rows * 2 };
  return root.children('scatter').map((reader, index) => ({
    item: reader.text('item', ''),
    x: reader.number('x', 0, across) * tileSize,
    y: reader.number('y', 0, down) * tileSize,
    width: reader.number('width', cols, { ...across, min: 0 }) * tileSize,
    height: reader.number('height', rows, { ...down, min: 0 }) * tileSize,
    spacing: reader.number('spacing', 2, { min: 0.25 }) * tileSize,
    jitter: reader.number('jitter', 0.35, { min: 0, max: 1 }),
    density: reader.number('density', 1, { min: 0, max: 1 }),
    seed: reader.number('seed', index + 1, { integer: true }),
    on: reader.choice('on', ['ground', 'path'], 'ground'),
    gaps: [],
  }));
}

const readZones = (reader: Reader, key: 'mist' | 'decks' | 'trails', tileSize: number): Rect[] =>
  reader.children(key).map((zone) => ({ x: zone.number('x', 0) * tileSize, y: zone.number('y', 0) * tileSize, width: zone.number('width', 8, { min: 0.5 }) * tileSize, height: zone.number('height', 8, { min: 0.5 }) * tileSize }));

const readPoints = (reader: Reader, key: string, tileSize: number): Point[] => reader.children(key).map((spot) => ({ x: spot.number('x', 0) * tileSize, y: spot.number('y', 0) * tileSize }));

const readGrounds = (reader: Reader, tileSize: number): GroundPatch[] => reader.children('grounds').map((spot) => ({ look: spot.choice('look', GROUNDS, 'cave'), x: spot.number('x', 0) * tileSize, y: spot.number('y', 0) * tileSize }));

const readPlacements = (reader: Reader, key: string, tileSize: number): DecorPlacement[] =>
  reader.children(key).map((place) => ({ item: place.text('item', ''), x: place.number('x', 0) * tileSize, y: place.number('y', 0) * tileSize }));

function readRenovation(reader: Reader, tileSize: number): RanchConfig['renovation'] {
  const [stages, grounds] = [reader.children('stages'), reader.children('grounds')];
  return {
    steps: [
      ...stages.map((stage, i) => ({ pokemon: stage.number('pokemon', i + 1, { min: 1, max: 1000, integer: true }), points: 0 })),
      ...grounds.map((ground) => ({ pokemon: 0, points: ground.number('points', 1, { min: 1, max: 100000, integer: true }) })),
    ],
    looks: [...stages.map((stage) => readPlacements(stage, 'before', tileSize)), readPlacements(reader, 'after', tileSize)],
    grounds: grounds.map((ground) => readWorn(ground, tileSize)),
    empty: readWorn(reader.child('empty'), tileSize),
  };
}

function readWorn(reader: Reader, tileSize: number): WornGround {
  const worn = reader.child('worn');
  return { worn: new Map(worn.keys().map((item) => [item, worn.text(item, item)])), absent: new Set(reader.list('absent').map(String)), seeds: reader.list('seeds').map(Number), wild: readPlacements(reader, 'wild', tileSize) };
}

function readArea(reader: Reader, tileSize: number): Area {
  return {
    shape: reader.choice('shape', ['rect', 'ellipse'], 'rect'),
    x: reader.number('x', 0) * tileSize,
    y: reader.number('y', 0) * tileSize,
    width: reader.number('width', 1, { min: 0 }) * tileSize,
    height: reader.number('height', 1, { min: 0 }) * tileSize,
  };
}

/** Convertit le plan « dessiné au clavier » (une lettre par case) en natures de sol. */
function readLayout(map: Reader, cols: number, rows: number): SoilKind[] {
  const legend = new Map(Object.entries(DEFAULT_LEGEND));
  const custom = map.child('legend');
  for (const symbol of custom.keys()) legend.set(symbol, custom.choice(symbol, SOIL_KINDS, 'ground'));

  const lines = map.list('layout').map(String);
  if (lines.length > 0 && lines.length !== rows) map.warn(`« layout » compte ${lines.length} lignes au lieu de ${rows}`);
  const uneven = lines.flatMap((line, index) => ([...line].length === cols ? [] : [`ligne ${index + 1} (${[...line].length})`]));
  if (uneven.length > 0) {
    map.warn(`« layout » attend ${cols} caractères par ligne ; à corriger : ${uneven.slice(0, 5).join(', ')}${uneven.length > 5 ? '…' : ''}. Une case manquante devient de l'herbe`);
  }
  const unknown = new Set<string>();
  const tiles: SoilKind[] = [];
  for (let row = 0; row < rows; row++) {
    const symbols = [...(lines[row] ?? '')];
    for (let col = 0; col < cols; col++) {
      const symbol = symbols[col];
      const kind = symbol === undefined ? 'ground' : legend.get(symbol);
      if (!kind && symbol) unknown.add(symbol);
      tiles.push(kind ?? 'ground');
    }
  }
  if (unknown.size > 0) map.warn(`symboles absents de « legend » : ${[...unknown].join(' ')}`);
  return tiles;
}

/** Valeurs d'usine : une ancienne ranch_config.json, sans « visitors », reçoit aussi des visites. */
const VISITOR_DEFAULTS: VisitorsConfig = {
  enabled: true,
  max: 2,
  everySeconds: [60, 150],
  staySeconds: [180, 300],
  nightTypes: ['Spectre', 'Ténèbres'],
  dayTypes: ['Insecte', 'Plante', 'Feu'],
  shoreTypes: ['Eau'],
  rarities: {
    common: { chance: 58, trustPerMeal: 34 },
    uncommon: { chance: 28, trustPerMeal: 25 },
    rare: { chance: 12, trustPerMeal: 17 },
    legendary: { chance: 2, trustPerMeal: 10 },
  },
};

/** Durée au hasard entre `min` et `max`, en secondes. */
function readSpan(range: Reader, [min, max]: readonly [number, number]): [number, number] {
  const seconds = { min: 1, max: 86400 };
  const shortest = range.number('min', min, seconds);
  return [shortest, Math.max(shortest, range.number('max', Math.max(max, shortest), seconds))];
}

function readEvolution(reader: Reader): RanchConfig['evolution'] {
  const points = { min: 0, max: 100 };
  const first = reader.number('firstHappiness', 60, points);
  return { enabled: reader.flag('enabled', true), happiness: [first, reader.number('nextHappiness', Math.max(first, 100), points)] };
}

function readEggs(reader: Reader): EggsConfig {
  return {
    enabled: reader.flag('enabled', true),
    max: reader.number('max', 2, { min: 1, max: 10, integer: true }),
    happiness: reader.number('happiness', 60, { min: 0, max: 100 }),
    everySeconds: readSpan(reader.child('everySeconds'), [150, 360]),
    hatchSeconds: reader.number('hatchSeconds', 300, { min: 5, max: 86400 }),
    shinyBoost: reader.number('shinyBoost', 4, { min: 0, max: 1000 }),
  };
}

function readGifts(reader: Reader): GiftsConfig {
  return {
    enabled: reader.flag('enabled', true),
    max: reader.number('max', 3, { min: 1, max: 20, integer: true }),
    happiness: reader.number('happiness', 40, { min: 0, max: 100 }),
    everySeconds: readSpan(reader.child('everySeconds'), [100, 220]),
    berries: readSpan(reader.child('berries'), [4, 9]),
    souvenirChance: reader.number('souvenirChance', 0.4, { min: 0, max: 1 }),
  };
}

function readUnlocks(reader: Reader): RanchConfig['unlocks'] {
  return Object.fromEntries(FEATURES.map((feature) => [feature, reader.optionalNumber(feature, { min: 1, max: MAX_LEVEL, integer: true })])) as RanchConfig['unlocks'];
}

function readFamilies(reader: Reader): RanchConfig['families'] {
  const minutes = reader.child('minutes');
  const wait = (key: string, fallback: number): number => minutes.number(key, fallback, { min: 0, max: 10_080 });
  return { board: reader.number('board', 3, { min: 1, max: 12, integer: true }), minutes: [wait('first', 8), wait('last', 4)] };
}

function readMail(reader: Reader): MailConfig {
  const chance = reader.child('giftChance');
  return {
    box: reader.number('box', 8, { min: 1, max: 50, integer: true }),
    giftChance: ['one', 'two', 'three'].map((key) => chance.number(key, 0, { min: 0, max: 1 })),
    furnitureShare: reader.number('furnitureShare', 0.6, { min: 0, max: 1 }),
    furniture: reader.texts('furniture'),
    coins: readSpan(reader.child('coins'), [150, 400]),
  };
}

function readVisitors(reader: Reader): VisitorsConfig {
  const types = (key: 'nightTypes' | 'dayTypes' | 'shoreTypes'): string[] => (reader.has(key) ? reader.texts(key) : VISITOR_DEFAULTS[key]);
  const rarities = reader.child('rarities');
  return {
    enabled: reader.flag('enabled', VISITOR_DEFAULTS.enabled),
    max: reader.number('max', VISITOR_DEFAULTS.max, { min: 1, max: 10, integer: true }),
    everySeconds: readSpan(reader.child('everySeconds'), VISITOR_DEFAULTS.everySeconds),
    staySeconds: readSpan(reader.child('staySeconds'), VISITOR_DEFAULTS.staySeconds),
    nightTypes: types('nightTypes'),
    dayTypes: types('dayTypes'),
    shoreTypes: types('shoreTypes'),
    rarities: Object.fromEntries(
      RARITIES.map((name) => {
        const rarity = rarities.child(name);
        const standard = VISITOR_DEFAULTS.rarities[name];
        return [name, { chance: rarity.number('chance', standard.chance, { min: 0 }), trustPerMeal: rarity.number('trustPerMeal', standard.trustPerMeal, { min: 1, max: 100 }) }];
      }),
    ) as VisitorsConfig['rarities'],
  };
}

function readDayNight(reader: Reader): DayNightConfig {
  const hour = { min: 0, max: 24 };
  const night = reader.child('night');
  return {
    enabled: reader.flag('enabled', true),
    dayLengthSeconds: reader.number('dayLengthSeconds', 1200, { min: 10, max: 86400 }),
    startHour: reader.number('startHour', 9, hour),
    nightFrom: night.number('from', 21, hour),
    nightTo: night.number('to', 6, hour),
    tints: readTints(reader),
  };
}

/** Table nom → fichier. `null` désactive explicitement une entrée ; une clé absente garde le nom standard. */
function readPaths<Key extends string>(reader: Reader, keys: readonly Key[], standard: (key: Key) => string): Record<Key, string | null> {
  return Object.fromEntries(
    keys.map((key) => [key, reader.raw(key) === null ? null : reader.text(key, standard(key))]),
  ) as Record<Key, string | null>;
}
