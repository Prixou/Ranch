import type { DecorPlacement, HomeDef, ItemCatalog } from '../core/types';
import type { Diagnostics } from './diagnostics';
import { Reader } from './reader';
import { suggestion } from './suggest';

export const HOME_FILE = 'data/home.json';
/** Côté d'une case, comme au ranch. */
const TILE = 32;

/** Lit home.json : la pièce à chaque niveau, et ce qui s'y trouve. */
export function readHomeDef(json: unknown, diagnostics: Diagnostics): HomeDef {
  const root = new Reader(json, HOME_FILE, diagnostics);
  const place = (reader: Reader): DecorPlacement => ({ item: reader.text('item', ''), x: reader.number('x', 1) * TILE, y: reader.number('y', 5) * TILE });
  const levels = root.children('levels').map((reader) => ({
    name: reader.text('name', 'La maison'),
    cols: reader.number('cols', 10, { min: 6, max: 60, integer: true }),
    rows: reader.number('rows', 11, { min: 7, max: 60, integer: true }),
    cost: reader.number('cost', 0, { min: 0, max: 1e6, integer: true }),
    residents: reader.number('residents', 3, { min: 0, max: 30, integer: true }),
  }));
  const home: HomeDef = {
    tileSize: TILE,
    wall: root.number('wallRows', 3, { min: 1, max: 5, integer: true }) * TILE,
    wallpaper: root.text('wall', 'wall_plain'),
    floor: root.text('floor', 'floor_wood'),
    maxDecor: root.number('maxDecor', 60, { min: 0, max: 500, integer: true }),
    pc: root.has('pc') ? place(root.child('pc')) : null,
    door: root.text('door', 'home_door'),
    levels: levels.length > 0 ? levels : [{ name: 'La maison', cols: 10, rows: 11, cost: 0, residents: 3 }],
    start: root.children('start').map(place),
  };
  root.reportUnknownKeys();
  return home;
}

export function checkHome({ wallpaper, floor, pc, door, start }: HomeDef, { decorations }: ItemCatalog, diagnostics: Diagnostics): void {
  for (const id of [wallpaper, floor, door, ...(pc ? [pc.item] : []), ...start.map(({ item }) => item)]) if (!decorations.has(id)) diagnostics.warn(HOME_FILE, `aucune décoration « ${id} » dans items.json${suggestion(id, decorations.keys())}`);
}
