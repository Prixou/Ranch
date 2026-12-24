import { valueNoise } from '../core/math';
import type { Terrain } from './terrain';

/** Bord sud du plateau qui ferme chaque carte au nord : ordonnées en cases, de point en point. */
const RIDGES: Record<string, readonly [number, number][]> = {
  'environment/ground_tile.png': [[-3, 2.5], [5, 2.5], [6.5, 3.3], [15, 3.3], [16.2, 2.3], [24, 2.3], [25.4, 3.1], [33, 3.1], [34.4, 2.2], [43, 2.2]],
  'environment/forest_ground_tile.png': [[-3, 5.6], [7, 5.6], [8.4, 6.5], [19.6, 6.5], [21, 8.6], [31, 8.6], [32.4, 6.3], [43.6, 6.3], [45, 3], [58, 3], [59.4, 4.2], [70, 4.2], [71.4, 3], [82, 3], [83.4, 5], [91, 5]],
  'environment/beach_sand_tile.png': [[-3, 4.6], [6, 4.6], [7.4, 5.3], [21, 5.3], [22.6, 4.4], [26.4, 4.4], [28.6, -3], [34.6, -3], [36.8, 4.2], [43, 4.2], [44.4, 5.4], [55, 5.4], [56.6, 4.3], [67, 4.3]],
};

export function highGround(terrain: Terrain): (x: number, y: number) => boolean {
  const ridge = RIDGES[terrain.tileFiles.ground];
  if (!ridge) return () => false;
  const edges = new Map<number, number>();
  const edgeAt = (x: number): number => {
    const column = Math.floor(x);
    let edge = edges.get(column);
    if (edge === undefined) {
      const at = x / 32;
      const next = Math.max(1, ridge.findIndex(([col]) => col >= at));
      const [[x0, y0], [x1, y1]] = [ridge[next - 1]!, ridge[next]!];
      const t = Math.min(1, Math.max(0, (at - x0) / (x1 - x0)));
      edge = Math.round((y0 + (y1 - y0) * t) * 32 + valueNoise(x / 37, 5) * 6 + valueNoise(x / 11, 8) * 2.5);
      edges.set(column, edge);
    }
    return edge;
  };
  return (x, y) => y < edgeAt(x);
}

/** Ruisseaux qui descendent du plateau en cascade : bord gauche, bord droit et fin du courant, en cases. */
const FALLS: Record<string, readonly (readonly [number, number, number])[]> = { 'environment/forest_ground_tile.png': [[12.9, 15.1, 9.4]] };

export function streamOf(terrain: Terrain): (x: number, y: number) => boolean {
  const falls = FALLS[terrain.tileFiles.ground] ?? [];
  return (x, y) => falls.some(([left, right, end]) => {
    if (y > end * 32) return false;
    const bend = valueNoise(3, y / 40) * 16 * Math.min(1, Math.max(0, (190 - y) / 60));
    return x > left * 32 + bend + valueNoise(y / 9, 1) * 2 && x < right * 32 + bend + valueNoise(y / 9, 7) * 2;
  });
}
