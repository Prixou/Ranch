import type { SpriteBank } from '../assets/bank';
import { lerp, seededRandom } from '../core/math';
import type { Area, DecorDef, DecorScatter, GameContent, Point } from '../core/types';
import type { Diagnostics } from '../data/diagnostics';
import { RANCH_FILE } from '../data/ranch';
import { suggestion } from '../data/suggest';
import { spread } from './expansion';
import type { Terrain } from './terrain';
import type { DecorInstance } from './things';

/** Hauteur d'image, en pixels, à partir de laquelle un décor en cache d'autres. */
const TALL = 60;

/** Part de sa hauteur qu'un arbre garde entre lui et la falaise : il ne pousse pas dedans, et ne la cache pas. */
const CLIFF_GAP = 0.7;

/** Le feuillage d'un arbre, ou le haut d'un bâtiment : ce qui pousse derrière ne se voit pas. */
interface Screen {
  x: number;
  reach: number;
  top: number;
  bottom: number;
}

/** Installe le décor décrit par ranch_config.json : objets placés un à un, clôtures, puis semis. */
export function placeDecor(content: GameContent, bank: SpriteBank, terrain: Terrain, diagnostics: Diagnostics): DecorInstance[] {
  const { ranch, items } = content;
  const placed: DecorInstance[] = [];

  const definition = (id: string): DecorDef | null => {
    const def = items.decorations.get(id);
    if (!def) diagnostics.warn(RANCH_FILE, `décor « ${id} » absent de items.json, ignoré${suggestion(id, items.decorations.keys())}`);
    return def ?? null;
  };

  for (const placement of ranch.decor) {
    const def = definition(placement.item);
    if (def) placed.push({ def, x: placement.x, y: placement.y });
  }

  for (const row of ranch.fences) {
    const def = definition(row.item);
    if (!def) continue;
    if (row.from.x === row.to.x) {
      // En profondeur : un poteau par case environ, dont la traverse rejoint le poteau du fond.
      const length = row.to.y - row.from.y;
      const count = Math.max(1, Math.round(length / ranch.tileSize));
      for (let i = 1; i <= count; i++) placed.push({ def, x: row.from.x, y: Math.round(row.from.y + (i * length) / count) });
      continue;
    }
    // Le pas suit la largeur réelle de l'image : une clôture remplacée se raccorde toujours.
    const step = Math.max(4, bank.item(def).frameWidth * def.scale);
    const count = Math.max(1, Math.round((row.to.x - row.from.x) / step));
    for (let i = 0; i < count; i++) placed.push({ def, x: row.from.x + (i + 0.5) * step, y: row.from.y });
  }

  for (const area of ranch.scatter) {
    const def = definition(area.item);
    if (!def) continue;
    const worn = area.worn ? definition(area.worn) : null;
    let count = 0;
    const random = seededRandom(area.seed * 7919);
    const obstacles = colliders(placed);
    const { frameWidth, frameHeight } = bank.item(def);
    const isTall = frameHeight * def.scale >= TALL;
    const screens = !isTall ? placed.flatMap((decor) => screenOf(decor, bank)) : [];
    const [reach, cover] = isTall ? [frameWidth * def.scale * 0.3, frameHeight * def.scale * CLIFF_GAP] : [frameWidth * def.scale * 0.4, 0];
    const isFree = (point: Point): boolean => !ranch.clearings?.some(({ x, y }) => Math.abs(point.x - x) < 34 && point.y > y - 6 && point.y < y + 12 + frameHeight * def.scale) && !(def.collider && terrain.relief?.hides(point.x, point.y, reach, cover)) && suits(terrain, area.on, point) && !obstacles.some((zone) => covers(zone, point));
    for (let y = area.y + area.spacing / 2; y < area.y + area.height; y += area.spacing) {
      for (let x = area.x + area.spacing / 2; x < area.x + area.width; x += area.spacing) {
        // Tirer les trois nombres dans tous les cas garde le semis stable quand on change la densité.
        const [dx, dy, luck] = [random(), random(), random()];
        const cell = spread(area, { x, y });
        const fallen = {
          x: Math.round(cell.x + lerp(-0.5, 0.5, dx) * area.spacing * area.jitter),
          y: Math.round(cell.y + lerp(-0.5, 0.5, dy) * area.spacing * area.jitter),
        };
        const point = terrain.relief?.settle(fallen) ?? fallen;
        // Une fleur ou un brin d'herbe tombé sur la paroi se perd ; un arbre, lui, trouve sa place au bord.
        const isLost = point.y !== fallen.y && !def.collider;
        if (luck >= area.density || isLost || !isFree(point)) continue;
        const spot = inSight(point, frameWidth * def.scale, screens);
        if (spot === point || (isFree(spot) && inSight(spot, 0, screens) === spot)) placed.push({ def: worn && count++ % 2 === 0 ? worn : def, ...spot, isWild: true });
      }
    }
  }
  return placed;
}

/** Emprises au sol des décors, à soustraire aux zones praticables. */
export function colliders(decor: readonly DecorInstance[]): Area[] {
  return decor.flatMap(({ def, x, y }) =>
    def.collider ? [{ shape: 'rect' as const, x: x - def.collider.width / 2, y: y - def.collider.height, ...def.collider }] : [],
  );
}

function screenOf({ def, x, y }: DecorInstance, bank: SpriteBank): Screen[] {
  const { frameWidth, frameHeight } = bank.item(def);
  const height = frameHeight * def.scale;
  return height < TALL ? [] : [{ x, reach: frameWidth * def.scale * 0.36, top: y - height * 0.8, bottom: y - height * 0.12 }];
}

/** Caché derrière un arbre, un buisson pousse plutôt à côté de lui. */
function inSight(point: Point, width: number, screens: readonly Screen[]): Point {
  const screen = screens.find(({ x, reach, top, bottom }) => Math.abs(point.x - x) < reach && point.y > top && point.y < bottom);
  if (!screen) return point;
  const offset = point.x - screen.x;
  // Du milieu, il s'écarte davantage que du bord : rien ne s'aligne.
  const away = screen.reach * 1.5 - Math.abs(offset) / 2 + width / 2;
  return { x: Math.round(screen.x + (offset < 0 ? -away : away)), y: point.y };
}

/** Un semis ne pousse que sur son sol, jamais dans l'eau ni à cheval sur un bord. */
function suits(terrain: Terrain, on: DecorScatter['on'], { x, y }: Point): boolean {
  const path = terrain.coverage('path', x, y);
  return terrain.coverage('water', x, y) < 0.2 && terrain.coverage('spring', x, y) < 0.05 && !terrain.relief?.isStream(x, y) && !terrain.isWall(x, y) && (on === 'path' ? path > 0.6 : path < 0.25);
}

const covers = (zone: Area, { x, y }: Point): boolean =>
  x > zone.x - 6 && x < zone.x + zone.width + 6 && y > zone.y - 4 && y < zone.y + zone.height + 10;
