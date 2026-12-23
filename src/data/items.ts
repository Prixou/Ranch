import type { DecorDef, FoodDef, HarvestDef, ItemCatalog, ItemDef, ToyDef } from '../core/types';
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
    decorations: new Map(readList(root, 'decorations', readDecor).map((decor) => [decor.id, decor])),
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

function readBase(reader: Reader, id: string): ItemDef {
  return {
    id,
    name: reader.text('name', id),
    sprite: readSprite(reader, `items/${id}.png`),
    scale: reader.number('scale', 1, { min: 0.01, max: 50 }),
    offsetY: reader.number('offsetY', 0, { min: -4096, max: 4096 }),
    shadowRadius: reader.number('shadowRadius', 0, { min: 0, max: 1000 }),
    hueShift: reader.number('hueShift', 0, { min: -360, max: 360 }),
  };
}

function readFood(reader: Reader, base: ItemDef): FoodDef {
  return {
    ...base,
    nutrition: reader.number('nutrition', 0.35, { min: 0, max: 1 }),
    friendship: reader.number('friendship', 2, { min: 0, max: 100 }),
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
  const collider = reader.child('collider');
  return {
    ...base,
    collider: reader.has('collider') ? { width: collider.number('width', 16, { min: 0, max: 4096 }), height: collider.number('height', 8, { min: 0, max: 4096 }) } : null,
    cost: reader.optionalNumber('cost', { min: 0, max: 1e6, integer: true }),
    grid: reader.number('grid', 0, { min: 0, max: 512 }),
    glow: reader.number('glow', 0, { min: 0, max: 1000 }),
    harvest: reader.has('harvest') ? readHarvest(reader.child('harvest')) : null,
    giftTypes: reader.has('giftTypes') ? reader.texts('giftTypes') : [],
  };
}

function readHarvest(reader: Reader): HarvestDef {
  return {
    item: reader.text('item', 'food_berry'),
    growSeconds: reader.number('growSeconds', 240, { min: 1, max: 86400 }),
    spots: reader.children('spots').map((spot) => ({ x: spot.number('x', 0), y: spot.number('y', 0) })),
  };
}
