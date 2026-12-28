import type { DecorInstance } from '../world/things';

/** Côté d'une case de chemin, et rang des coins rentrants sur la planche (`scripts/decors/paving.mjs`). */
const CELL = 32;
const CORNERS = 64;
const SIDES = [[0, -1], [1, 0], [0, 1], [-1, 0]] as const;

const keyOf = ({ id }: { id: string }, x: number, y: number): string => `${id}/${x}/${y}`;
const isOdd = (value: number): boolean => Math.abs(Math.round(value / CELL)) % 2 === 1;

/** Les chemins posés, case par case : chaque morceau prend le dessin qui le raccorde à ses voisins. */
export class Paths {
  private readonly laid = new Set<string>();

  constructor(decor: readonly DecorInstance[]) {
    for (const { def, x, y } of decor) if (def.isJoined) this.laid.add(keyOf(def, x, y));
  }

  /** Les images à poser l'une sur l'autre : la case, puis les coins rentrants de sa bordure. */
  framesOf({ def, x, y }: DecorInstance): number[] {
    const has = (dx: number, dy: number): boolean => this.laid.has(keyOf(def, x + dx * CELL, y + dy * CELL));
    const near = SIDES.map(([dx, dy]) => has(dx, dy));
    const mask = near.reduce((sum, isThere, i) => sum + (isThere ? 1 << i : 0), 0);
    const corners = SIDES.flatMap(([, up], i) => {
      const next = (i + 1) % 4;
      const [dx, dy] = [SIDES[i]![0] + SIDES[next]![0], up + SIDES[next]![1]];
      return near[i] && near[next] && !has(dx, dy) ? [CORNERS + i] : [];
    });
    return [(isOdd(x) ? 16 : 0) + (isOdd(y) ? 32 : 0) + mask, ...corners];
  }
}
