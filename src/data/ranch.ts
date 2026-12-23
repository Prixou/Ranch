import {
  EMOTES,
  SOUND_IDS,
  TILE_KINDS,
  type Area,
  type DayNightConfig,
  type EmoteKind,
  type Point,
  type RanchConfig,
  type SoundId,
  type TileKind,
  type Tint,
  type UiIcon,
} from '../core/types';
import type { Diagnostics } from './diagnostics';
import { Reader } from './reader';

export const RANCH_FILE = 'data/ranch_config.json';

/** Côté maximal de la carte en pixels : au-delà, certains navigateurs refusent de créer l'image du sol. */
const MAX_MAP_SIDE = 4096;
const DEFAULT_LEGEND: Record<string, TileKind> = { '.': 'ground', '=': 'path', '~': 'water' };
const UI_ICONS: Record<UiIcon, string> = { hand: 'ui/tool_hand.png', bell: 'items/tool_bell.png', camera: 'ui/tool_camera.png' };

/**
 * Lit ranch_config.json. Dans le fichier, toutes les positions sont exprimées en cases (tuiles) ;
 * elles sont converties ici, une fois pour toutes, en pixels du monde.
 */
export function readRanchConfig(json: unknown, diagnostics: Diagnostics): RanchConfig {
  const root = new Reader(json, RANCH_FILE, diagnostics);
  const map = root.child('map');
  const tileSize = map.number('tileSize', 32, { min: 4, max: 512, integer: true });
  const mapSize = { min: 4, max: Math.max(4, Math.floor(MAX_MAP_SIDE / tileSize)), integer: true };
  const cols = map.number('cols', 30, mapSize);
  const rows = map.number('rows', 18, mapSize);
  const files = map.child('tiles');
  const limits = root.child('limits');
  // Large débord permis autour de la carte, mais une faute de frappe ne doit pas semer des millions d'objets.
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
    walkableZones,
    obstacles: root.children('obstacles').map((zone) => readArea(zone, tileSize)),
    decor: root.children('decor').map((reader) => ({ item: reader.text('item', ''), ...point(reader, 0, 0) })),
    fences: root.children('fences').map((reader) => ({
      item: reader.text('item', 'fence'),
      fromX: px(reader.number('fromX', 0, across)),
      toX: px(reader.number('toX', cols, across)),
      y: px(reader.number('y', 0, down)),
    })),
    scatter: root.children('scatter').map((reader, index) => ({
      item: reader.text('item', ''),
      x: px(reader.number('x', 0, across)),
      y: px(reader.number('y', 0, down)),
      width: px(reader.number('width', cols, { ...across, min: 0 })),
      height: px(reader.number('height', rows, { ...down, min: 0 })),
      spacing: px(reader.number('spacing', 2, { min: 0.25 })),
      jitter: reader.number('jitter', 0.35, { min: 0, max: 1 }),
      density: reader.number('density', 1, { min: 0, max: 1 }),
      seed: reader.number('seed', index + 1, { integer: true }),
    })),
    spawn: point(root.child('spawn'), cols / 2, rows / 2),
    view: point(root.child('view'), cols / 2, rows / 2),
    limits: {
      activeCreatures: limits.number('activeCreatures', 24, { min: 1, max: 200, integer: true }),
      foods: limits.number('foods', 24, { min: 1, max: 200, integer: true }),
      toys: limits.number('toys', 3, { min: 1, max: 30, integer: true }),
    },
    starters: root.texts('starters'),
    nicknames: root.texts('nicknames'),
    dayNight: readDayNight(root.child('dayNight')),
    emotes: readPaths<EmoteKind>(root.child('emotes'), EMOTES, (kind) => `ui/emote_${kind}.png`),
    icons: readPaths<UiIcon>(root.child('icons'), ['hand', 'bell', 'camera'], (icon) => UI_ICONS[icon]),
    sounds: readPaths<SoundId>(root.child('sounds'), SOUND_IDS, (sound) => `audio/${sound}.wav`),
  };
  root.reportUnknownKeys();
  return config;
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
function readLayout(map: Reader, cols: number, rows: number): TileKind[] {
  const legend = new Map(Object.entries(DEFAULT_LEGEND));
  const custom = map.child('legend');
  for (const symbol of custom.keys()) legend.set(symbol, custom.choice(symbol, TILE_KINDS, 'ground'));

  const lines = map.list('layout').map(String);
  if (lines.length > 0 && lines.length !== rows) map.warn(`« layout » compte ${lines.length} lignes au lieu de ${rows}`);
  const uneven = lines.flatMap((line, index) => ([...line].length === cols ? [] : [`ligne ${index + 1} (${[...line].length})`]));
  if (uneven.length > 0) {
    map.warn(`« layout » attend ${cols} caractères par ligne ; à corriger : ${uneven.slice(0, 5).join(', ')}${uneven.length > 5 ? '…' : ''}. Une case manquante devient de l'herbe`);
  }
  const unknown = new Set<string>();
  const tiles: TileKind[] = [];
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

function readDayNight(reader: Reader): DayNightConfig {
  const hour = { min: 0, max: 24 };
  const night = reader.child('night');
  const tints = reader.children('tints').map((tint): Tint => {
    const color = /^#([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})$/i.exec(tint.text('color', '#ffffff'));
    if (!color) tint.warn('« color » doit s’écrire "#rrggbb"');
    const channel = (index: number): number => parseInt(color?.[index] ?? 'ff', 16);
    return { hour: tint.number('hour', 0, hour), color: [channel(1), channel(2), channel(3)] };
  });
  return {
    enabled: reader.flag('enabled', true),
    dayLengthSeconds: reader.number('dayLengthSeconds', 600, { min: 10, max: 86400 }),
    startHour: reader.number('startHour', 9, hour),
    nightFrom: night.number('from', 21, hour),
    nightTo: night.number('to', 6, hour),
    tints: tints.sort((a, b) => a.hour - b.hour),
  };
}

/** Table nom → fichier. `null` désactive explicitement une entrée ; une clé absente garde le nom standard. */
function readPaths<Key extends string>(reader: Reader, keys: readonly Key[], standard: (key: Key) => string): Record<Key, string | null> {
  return Object.fromEntries(
    keys.map((key) => [key, reader.raw(key) === null ? null : reader.text(key, standard(key))]),
  ) as Record<Key, string | null>;
}
