import type { DecorPlacement, HomeDef, HomeLevel, ItemCatalog, Rect, Room } from '../core/types';
import type { Diagnostics } from './diagnostics';
import { Reader } from './reader';
import { suggestion } from './suggest';

export const HOME_FILE = 'data/home.json';
/** Côté d'une case, comme au ranch. */
const TILE = 32;

/** Lit home.json : les pièces à chaque niveau, et ce qui s'y trouve. */
export function readHomeDef(json: unknown, diagnostics: Diagnostics): HomeDef {
  const root = new Reader(json, HOME_FILE, diagnostics);
  const place = (reader: Reader): DecorPlacement => ({ item: reader.text('item', ''), x: reader.number('x', 1) * TILE, y: reader.number('y', 5) * TILE });
  const area = (least: number) => (reader: Reader): Rect => {
    const side = (key: string, fallback: number): number => reader.number(key, fallback, { min: least, max: 60, integer: true }) * TILE;
    const start = (key: string): number => reader.number(key, 0, { min: 0, max: 200, integer: true }) * TILE;
    return { x: start('x'), y: start('y'), width: side('cols', 10), height: side('rows', 11) };
  };
  const room = (reader: Reader): Room => ({ id: reader.text('id', 'main'), ...area(6)(reader) });
  const levels = root.children('levels').map((reader): HomeLevel => ({
    name: reader.text('name', 'La maison'),
    news: reader.text('news', ''),
    rooms: reader.children('rooms').map(room),
    passages: reader.has('passages') ? reader.children('passages').map(area(1)) : [],
    decor: reader.number('decor', 60, { min: 0, max: 500, integer: true }),
    cost: reader.number('cost', 0, { min: 0, max: 1e6, integer: true }),
    residents: reader.number('residents', 3, { min: 0, max: 30, integer: true }),
  }));
  const home: HomeDef = {
    tileSize: TILE,
    wall: root.number('wallRows', 3, { min: 1, max: 5, integer: true }) * TILE,
    wallpaper: root.text('wall', 'wall_plain'),
    floor: root.text('floor', 'floor_wood'),
    computer: root.has('computer') ? place(root.child('computer')) : null,
    door: root.text('door', 'home_door'),
    levels: levels.length > 0 && levels.every(({ rooms }) => rooms.length > 0) ? levels : [{ name: 'La maison', news: '', cost: 0, residents: 3, decor: 60, rooms: [{ id: 'main', x: 0, y: 0, width: 10 * TILE, height: 11 * TILE }], passages: [] }],
    start: root.children('start').map(place),
  };
  root.reportUnknownKeys();
  return home;
}

export function checkHome({ wallpaper, floor, computer, door, start }: HomeDef, { decorations }: ItemCatalog, diagnostics: Diagnostics): void {
  for (const id of [wallpaper, floor, door, ...(computer ? [computer.item] : []), ...start.map(({ item }) => item)]) if (!decorations.has(id)) diagnostics.warn(HOME_FILE, `aucune décoration « ${id} » dans items.json${suggestion(id, decorations.keys())}`);
}
