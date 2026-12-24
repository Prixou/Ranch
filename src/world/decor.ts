import type { SpriteBank } from '../assets/bank';
import { lerp, seededRandom } from '../core/math';
import type { Area, DecorDef, DecorScatter, GameContent, Point } from '../core/types';
import type { Diagnostics } from '../data/diagnostics';
import { RANCH_FILE } from '../data/ranch';
import { suggestion } from '../data/suggest';
import { spread } from './expansion';
import { CLIFF } from '../render/land';
import { highGround } from './cliffs';
import type { Terrain } from './terrain';
import type { DecorInstance } from './things';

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
    const random = seededRandom(area.seed * 7919);
    const obstacles = colliders(placed);
    for (let y = area.y + area.spacing / 2; y < area.y + area.height; y += area.spacing) {
      for (let x = area.x + area.spacing / 2; x < area.x + area.width; x += area.spacing) {
        // Tirer les trois nombres dans tous les cas garde le semis stable quand on change la densité.
        const [dx, dy, luck] = [random(), random(), random()];
        const cell = spread(area, { x, y });
        const point = {
          x: Math.round(cell.x + lerp(-0.5, 0.5, dx) * area.spacing * area.jitter),
          y: Math.round(cell.y + lerp(-0.5, 0.5, dy) * area.spacing * area.jitter),
        };
        if (luck < area.density && suits(terrain, area.on, point) && !obstacles.some((zone) => covers(zone, point))) placed.push({ def, ...point });
      }
    }
  }
  // Rien ne pousse sur une paroi : ce qui y tomberait remonte au bord du plateau, ou descend à son pied.
  const isHigh = highGround(terrain);
  return placed.flatMap((thing) => {
    const { x, y, def } = thing;
    if (y > 420 || isHigh(x, y + 5) || !isHigh(x, y - CLIFF - 6)) return [thing];
    let edge = y;
    while (!isHigh(x, edge)) edge--;
    return def.shadowRadius === 0 || def.id === 'mushrooms' ? [] : [{ ...thing, y: y - edge < CLIFF * 0.6 ? edge - 7 : edge + CLIFF + 9 }];
  });
}

/** Emprises au sol des décors, à soustraire aux zones praticables. */
export function colliders(decor: readonly DecorInstance[]): Area[] {
  return decor.flatMap(({ def, x, y }) =>
    def.collider ? [{ shape: 'rect' as const, x: x - def.collider.width / 2, y: y - def.collider.height, ...def.collider }] : [],
  );
}

/** Un semis ne pousse que sur son sol, jamais dans l'eau ni à cheval sur un bord. */
function suits(terrain: Terrain, on: DecorScatter['on'], { x, y }: Point): boolean {
  const path = terrain.coverage('path', x, y);
  return terrain.coverage('water', x, y) < 0.2 && (on === 'path' ? path > 0.6 : path < 0.25);
}

const covers = (zone: Area, { x, y }: Point): boolean =>
  x > zone.x - 6 && x < zone.x + zone.width + 6 && y > zone.y - 4 && y < zone.y + zone.height + 10;
