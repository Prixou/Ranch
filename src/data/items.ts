import { around } from '../ai/leisure';
import { DECOR_SHELVES, HOMES, LEISURE_ACTIONS, LIGHTS, type DecorDef, type DecorShelf, type DecorUse, type FoodDef, type HarvestDef, type HomeId, type ItemCatalog, type ItemDef, type ToyDef, type UseSpot } from '../core/types';
import type { Diagnostics } from './diagnostics';
import { Reader } from './reader';
import { readSprite } from './sprites';

export const ITEMS_FILE = 'data/items.json';

/** Lit items.json : nourritures, jouets, œufs, cadeaux et décorations. */
export function readItemCatalog(json: unknown, diagnostics: Diagnostics): ItemCatalog {
  const root = new Reader(json, ITEMS_FILE, diagnostics);
  const catalog: ItemCatalog = {
    foods: readList(root, 'foods', readFood),
    toys: readList(root, 'toys', readToy),
    eggs: readList(root, 'eggs', (_reader, base) => base),
    gifts: readList(root, 'gifts', (_reader, base) => base),
    decorations: new Map(readList(root, 'decorations', readDecor).flatMap(copies).map((decor) => [decor.id, decor])),
  };
  root.reportUnknownKeys();
  return catalog;
}

function readList<Item extends ItemDef>(root: Reader, key: string, read: (reader: Reader, base: ItemDef) => Item): Item[] {
  const items = new Map<string, Item>();
  for (const reader of root.children(key)) {
    const id = reader.optionalText('id');
    if (!id) {
      reader.reject('« id » manquant, objet ignoré');
      continue;
    }
    if (items.has(id)) reader.warn(`« ${id} » est défini deux fois : la dernière définition l'emporte`);
    items.set(id, read(reader, readBase(reader, id)));
  }
  return [...items.values()];
}

export function readBase(reader: Reader, id: string): ItemDef {
  return {
    id,
    name: reader.text('name', id),
    plush: reader.optionalText('plush'),
    page: reader.has('pages') ? reader.number('pages', 1, { min: 1, max: 40, integer: true }) : null,
    sprite: readSprite(reader, `items/${id}.png`),
    scale: reader.number('scale', 1, { min: 0.01, max: 50 }),
    offsetY: reader.number('offsetY', 0, { min: -4096, max: 4096 }),
    shadowRadius: reader.number('shadowRadius', 0, { min: 0, max: 1000 }),
    hueShift: reader.number('hueShift', 0, { min: -360, max: 360 }),
    seasonal: readSeasonal(reader, 'seasonal'),
    shadow: reader.optionalText('shadow'),
    seasonalShadow: readSeasonal(reader, 'seasonalShadow'),
  };
}

/** Table saison → fichier ; une saison absente garde l'image de toute l'année. */
function readSeasonal(reader: Reader, key: string): Record<string, string> {
  if (!reader.has(key)) return {};
  const files = reader.child(key);
  return Object.fromEntries(
    files.keys().flatMap((season): [string, string][] => {
      const file = files.optionalText(season);
      return file ? [[season, file]] : [];
    }),
  );
}

/** Un cadre de journal en vaut autant qu'il y a de numéros à garder : `front_page_1`, `front_page_2`… */
const copies = (decor: DecorDef): DecorDef[] => (decor.page === null ? [decor] : Array.from({ length: decor.page }, (_, i) => ({ ...decor, id: `${decor.id}_${i + 1}`, page: i + 1 })));

function readFood(reader: Reader, base: ItemDef): FoodDef {
  return {
    ...base,
    happiness: reader.number('happiness', 6, { min: 0, max: 100 }),
  };
}

function readToy(reader: Reader, base: ItemDef): ToyDef {
  return {
    ...base,
    radius: reader.number('radius', 7, { min: 1, max: 200 }),
    bounce: reader.number('bounce', 0.68, { min: 0, max: 0.95 }),
    friction: reader.number('friction', 0.9, { min: 0.05, max: 20 }),
  };
}

function readDecor(reader: Reader, base: ItemDef): DecorDef {
  const size = reader.child('collider');
  const collider = reader.has('collider') ? { width: size.number('width', 16, { min: 0, max: 4096 }), height: size.number('height', 8, { min: 0, max: 4096 }) } : null;
  const def: DecorDef = {
    ...base,
    shelf: 'pretty',
    turns: [],
    isFixed: reader.flag('fixed', false),
    isFlat: reader.flag('flat', false),
    isJoined: reader.flag('joins', false),
    isLoose: reader.flag('loose', false),
    collider,
    room: reader.choice('room', ['ranch', 'house', 'any'], 'ranch'),
    mount: reader.choice('mount', ['ground', 'wall', 'wallpaper', 'floor'], 'ground'),
    grid: reader.number('grid', 0, { min: 0, max: 512 }),
    glow: reader.number('glow', 0, { min: 0, max: 1000 }),
    light: reader.choice('light', LIGHTS, 'warm'),
    lamps: reader.children('lamps').map((lamp) => ({ x: lamp.number('x', 0), y: lamp.number('y', 0) })),
    windows: reader.children('windows').map((pane) => ({ x: pane.number('x', 0), y: pane.number('y', 0), width: pane.number('width', 8), height: pane.number('height', 8) })),
    harvest: reader.has('harvest') ? readHarvest(reader.child('harvest')) : null,
    giftHomes: readHomes(reader, 'giftHomes'),
    use: reader.has('use') ? readUse(reader.child('use'), collider) : null,
  };
  def.shelf = reader.choice('shelf', DECOR_SHELVES, usualShelf(def));
  def.turns = reader.children('turns').map((turn) => readTurn(turn, def));
  return def;
}

/** Le rayon d'un objet qui n'en nomme aucun. */
function usualShelf({ plush, mount, harvest, glow, room, use }: DecorDef): DecorShelf {
  if (plush) return 'plush';
  if (mount !== 'ground') return mount === 'wall' ? 'wall' : 'paper';
  return harvest ? 'nature' : glow > 0 ? 'light' : use ? 'cosy' : room === 'house' ? 'furniture' : 'pretty';
}

/** Un autre côté du même objet : `home_sofa.png` vu de droite est `home_sofa_right.png`, son ombre et ses images de saison aussi. */
function readTurn(reader: Reader, def: DecorDef): DecorDef {
  const stem = def.sprite.file.replace(/^.*\/|\.png$/g, '');
  const name = reader.optionalText('image') ?? `${stem}_${reader.choice('side', ['right', 'back', 'left'], 'right')}`;
  const seen = (file: string): string => file.replace(`/${stem}`, `/${name}`);
  const size = reader.child('collider');
  const collider = reader.has('collider') ? { width: size.number('width', 16, { min: 0, max: 4096 }), height: size.number('height', 8, { min: 0, max: 4096 }) } : def.collider;
  return {
    ...def,
    sprite: { ...def.sprite, file: seen(def.sprite.file), ...(reader.has('frameWidth') && { frameWidth: reader.number('frameWidth', 16, FRAME), frameHeight: reader.number('frameHeight', 16, FRAME) }) },
    seasonal: Object.fromEntries(Object.entries(def.seasonal).map(([season, file]) => [season, seen(file)])),
    shadow: def.shadow && seen(def.shadow),
    collider,
    use: def.use && { ...def.use, spots: reader.has('spots') ? readSpots(reader) : around({ collider }), ...(reader.has('sway') && { sway: readSway(reader) }) },
  };
}

/** Dimensions acceptées pour l'image d'un objet, et écarts acceptés autour de son pied. */
const FRAME = { min: 1, max: 4096, integer: true };
const OFFSET = { min: -200, max: 200 };

function readSpots(reader: Reader, key = 'spots'): UseSpot[] {
  return reader.children(key).map((spot) => ({ x: spot.number('x', 0, OFFSET), y: spot.number('y', 1, OFFSET), z: spot.number('z', 0, { min: 0, max: 200 }) }));
}

function readSway(reader: Reader): DecorUse['sway'] {
  if (!reader.has('sway')) return null;
  const sway = reader.child('sway');
  return { x: sway.number('x', 0, OFFSET), z: sway.number('z', 0, OFFSET), angle: sway.number('angle', 0, { min: -2, max: 2 }) };
}

/** Des lieux où vivent des animaux, par leur identifiant. */
function readHomes(reader: Reader, key: 'homes' | 'giftHomes'): HomeId[] {
  const known = reader.texts(key).filter((id): id is HomeId => HOMES.some((home) => home === id));
  if (known.length < reader.list(key).length) reader.warn(`« ${key} » : valeurs possibles : ${HOMES.join(', ')}`);
  return known;
}

function readTrack(reader: Reader): DecorUse['track'] {
  if (!reader.has('track')) return null;
  const track = reader.child('track');
  const [climb, glide] = [readSpots(track, 'climb'), readSpots(track, 'glide')];
  return climb.length > 0 && glide.length > 1 ? { climb, glide } : null;
}

function readUse(reader: Reader, collider: DecorDef['collider']): DecorUse {
  const spots = readSpots(reader);
  return {
    action: reader.choice('action', LEISURE_ACTIONS, 'admire'),
    homes: readHomes(reader, 'homes'),
    appeal: reader.number('appeal', 1, { min: 0, max: 100 }),
    isShelter: reader.flag('shelter', false),
    spots: spots.length > 0 ? spots : around({ collider }),
    track: readTrack(reader),
    sway: readSway(reader),
    dip: reader.number('dip', 0, { min: 0, max: 64 }),
    filling: reader.choice('filling', ['straw', 'leaves', 'balls'], 'straw'),
  };
}

function readHarvest(reader: Reader): HarvestDef {
  return {
    item: reader.text('item', 'food_berry'),
    growSeconds: reader.number('growSeconds', 240, { min: 1, max: 86400 }),
    spots: reader.children('spots').map((spot) => ({ x: spot.number('x', 0), y: spot.number('y', 0) })),
  };
}
