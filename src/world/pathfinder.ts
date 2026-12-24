import type { Point } from '../core/types';

/** Taille d'une case de navigation, en pixels du monde. */
const CELL = 16;
const SQRT2 = Math.SQRT2;
/** Voisins : quatre directions droites puis quatre diagonales. */
const NEIGHBOURS = [
  [1, 0], [-1, 0], [0, 1], [0, -1],
  [1, 1], [1, -1], [-1, 1], [-1, -1],
] as const;

/**
 * Recherche de chemin A* sur une grille grossière, suivie d'un lissage : les créatures contournent
 * la mare et les bâtiments, puis coupent en ligne droite dès que la voie est libre.
 */
export class PathFinder {
  /** Nombre de cases de la plus grande zone d'un seul tenant. */
  mainRegionSize = 0;
  private readonly cols: number;
  private readonly rows: number;
  private readonly region: Int32Array;
  private mainRegion = 0;
  private readonly cost: Float32Array;
  private readonly cameFrom: Int32Array;
  /** Numéro de la dernière recherche ayant touché chaque case : évite de tout effacer à chaque appel. */
  private readonly visited: Uint32Array;
  private readonly closed: Uint32Array;
  private search = 0;

  constructor(
    width: number,
    height: number,
    private readonly isFree: (x: number, y: number) => boolean,
  ) {
    this.cols = Math.max(1, Math.ceil(width / CELL));
    this.rows = Math.max(1, Math.ceil(height / CELL));
    const size = this.cols * this.rows;
    this.region = new Int32Array(size);
    this.cost = new Float32Array(size);
    this.cameFrom = new Int32Array(size);
    this.visited = new Uint32Array(size);
    this.closed = new Uint32Array(size);
  }

  /** Numérote les zones d'un seul tenant (0 = bloqué) et retient la plus grande. */
  rebuild(): void {
    this.region.fill(-1);
    for (let cell = 0; cell < this.region.length; cell++) {
      const { x, y } = this.center(cell);
      if (!this.isFree(x - 3, y - 3) || !this.isFree(x + 3, y - 3) || !this.isFree(x - 3, y + 3) || !this.isFree(x + 3, y + 3)) this.region[cell] = 0;
    }
    this.mainRegion = 0;
    this.mainRegionSize = 0;
    let label = 0;
    for (let cell = 0; cell < this.region.length; cell++) {
      if (this.region[cell] !== -1) continue;
      const size = this.flood(cell, ++label);
      if (size > this.mainRegionSize) {
        this.mainRegionSize = size;
        this.mainRegion = label;
      }
    }
  }

  /** Vrai si l'on peut rejoindre la zone principale en ligne droite depuis ce point. */
  isInMainRegion(point: Point): boolean {
    const cell = this.nearestFreeCell(point, 1);
    return cell >= 0 && this.region[cell] === this.mainRegion && this.isLineFree(point, this.center(cell));
  }

  find(from: Point, to: Point): Point[] | null {
    const target = { x: to.x, y: to.y };
    if (this.isLineFree(from, target)) return [target];
    const start = this.nearestFreeCell(from, 3);
    const goal = this.nearestFreeCell(target, 3);
    if (start < 0 || goal < 0 || this.region[start] !== this.region[goal]) return null;
    if (!this.explore(start, goal)) return null;

    const points: Point[] = [];
    for (let cell = goal; cell !== start; cell = this.cameFrom[cell]!) points.push(this.center(cell));
    points.reverse();
    if (points.length > 0) points[points.length - 1] = target;
    else points.push(target);
    return this.smooth(from, points);
  }

  private explore(start: number, goal: number): boolean {
    this.search++;
    const goalCol = goal % this.cols;
    const goalRow = Math.floor(goal / this.cols);
    const estimate = (cell: number): number => {
      const dx = Math.abs((cell % this.cols) - goalCol);
      const dy = Math.abs(Math.floor(cell / this.cols) - goalRow);
      return Math.max(dx, dy) + (SQRT2 - 1) * Math.min(dx, dy);
    };
    const queue = new PriorityQueue();
    this.cost[start] = 0;
    this.visited[start] = this.search;
    queue.push(start, estimate(start));

    for (let cell = queue.pop(); cell !== null; cell = queue.pop()) {
      if (cell === goal) return true;
      if (this.closed[cell] === this.search) continue;
      this.closed[cell] = this.search;
      const col = cell % this.cols;
      const row = Math.floor(cell / this.cols);
      for (const [dx, dy] of NEIGHBOURS) {
        if (!this.isOpen(col + dx, row + dy)) continue;
        // Pas de diagonale entre deux obstacles : les coins ne se traversent pas.
        if (dx !== 0 && dy !== 0 && (!this.isOpen(col + dx, row) || !this.isOpen(col, row + dy))) continue;
        const next = (row + dy) * this.cols + col + dx;
        const cost = this.cost[cell]! + (dx !== 0 && dy !== 0 ? SQRT2 : 1);
        if (this.visited[next] === this.search && cost >= this.cost[next]!) continue;
        this.visited[next] = this.search;
        this.cost[next] = cost;
        this.cameFrom[next] = cell;
        queue.push(next, cost + estimate(next));
      }
    }
    return false;
  }

  /** Supprime les étapes inutiles tant que la ligne droite reste praticable. */
  private smooth(from: Point, points: Point[]): Point[] {
    const result: Point[] = [];
    let anchor = from;
    for (let index = 0; index < points.length; index++) {
      let farthest = index;
      for (let candidate = points.length - 1; candidate > index; candidate--) {
        if (this.isLineFree(anchor, points[candidate]!)) {
          farthest = candidate;
          break;
        }
      }
      anchor = points[farthest]!;
      result.push(anchor);
      index = farthest;
    }
    return result;
  }

  /** Vrai si l'on peut marcher tout droit d'un point à l'autre. */
  isLineFree(from: Point, to: Point): boolean {
    const steps = Math.ceil(Math.hypot(to.x - from.x, to.y - from.y) / 3);
    for (let step = 1; step <= steps; step++) {
      const t = step / steps;
      if (!this.isFree(from.x + (to.x - from.x) * t, from.y + (to.y - from.y) * t)) return false;
    }
    return true;
  }

  private flood(origin: number, label: number): number {
    const stack = [origin];
    this.region[origin] = label;
    let size = 0;
    for (let cell = stack.pop(); cell !== undefined; cell = stack.pop()) {
      size++;
      const col = cell % this.cols;
      const row = Math.floor(cell / this.cols);
      for (let i = 0; i < 4; i++) {
        const [dx, dy] = NEIGHBOURS[i]!;
        const c = col + dx;
        const r = row + dy;
        if (c < 0 || r < 0 || c >= this.cols || r >= this.rows) continue;
        const next = r * this.cols + c;
        if (this.region[next] !== -1) continue;
        this.region[next] = label;
        stack.push(next);
      }
    }
    return size;
  }

  private isOpen(col: number, row: number): boolean {
    return col >= 0 && row >= 0 && col < this.cols && row < this.rows && this.region[row * this.cols + col]! > 0;
  }

  private center(cell: number): Point {
    return { x: ((cell % this.cols) + 0.5) * CELL, y: (Math.floor(cell / this.cols) + 0.5) * CELL };
  }

  private nearestFreeCell(point: Point, reach: number): number {
    const col = Math.floor(point.x / CELL);
    const row = Math.floor(point.y / CELL);
    if (this.isOpen(col, row)) return row * this.cols + col;
    let best = -1;
    let bestDistance = Infinity;
    for (let r = row - reach; r <= row + reach; r++) {
      for (let c = col - reach; c <= col + reach; c++) {
        if (!this.isOpen(c, r)) continue;
        const gap = Math.hypot((c + 0.5) * CELL - point.x, (r + 0.5) * CELL - point.y);
        if (gap < bestDistance) {
          bestDistance = gap;
          best = r * this.cols + c;
        }
      }
    }
    return best;
  }
}

/** File de priorité (tas binaire) : ressort toujours la case au score le plus faible. */
class PriorityQueue {
  private readonly cells: number[] = [];
  private readonly scores: number[] = [];

  push(cell: number, score: number): void {
    let index = this.cells.length;
    this.cells.push(cell);
    this.scores.push(score);
    while (index > 0) {
      const parent = (index - 1) >> 1;
      if (this.scores[parent]! <= this.scores[index]!) break;
      this.swap(index, parent);
      index = parent;
    }
  }

  pop(): number | null {
    const first = this.cells[0];
    if (first === undefined) return null;
    const lastCell = this.cells.pop()!;
    const lastScore = this.scores.pop()!;
    if (this.cells.length > 0) {
      this.cells[0] = lastCell;
      this.scores[0] = lastScore;
      this.sink();
    }
    return first;
  }

  private sink(): void {
    let index = 0;
    for (;;) {
      const left = index * 2 + 1;
      const right = left + 1;
      let smallest = index;
      if (left < this.cells.length && this.scores[left]! < this.scores[smallest]!) smallest = left;
      if (right < this.cells.length && this.scores[right]! < this.scores[smallest]!) smallest = right;
      if (smallest === index) return;
      this.swap(index, smallest);
      index = smallest;
    }
  }

  private swap(a: number, b: number): void {
    [this.cells[a], this.cells[b]] = [this.cells[b]!, this.cells[a]!];
    [this.scores[a], this.scores[b]] = [this.scores[b]!, this.scores[a]!];
  }
}
