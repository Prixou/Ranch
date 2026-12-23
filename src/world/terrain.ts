import { clamp, distance, lerp, valueNoise } from '../core/math';
import type { Area, Point, RanchConfig, Rect, TileKind } from '../core/types';
import { PathFinder } from './pathfinder';

/** Finesse du masque de collision, en pixels du monde. */
const CELL = 4;
/** Espace laissé entre les pieds d'une créature et un obstacle. */
const CLEARANCE_X = 8;
const CLEARANCE_Y = 5;
/** Couverture d'eau à partir de laquelle on ne marche plus (la rive visible commence à 0,5). */
const SHORE_LIMIT = 0.32;
/** Irrégularité des berges et des bords de chemin. */
const EDGE_NOISE = 0.11;
const EDGE_NOISE_SIZE = 11;

/**
 * Le sol du ranch : nature de chaque point (herbe, chemin, eau), zones praticables et chemins.
 * Un point est praticable s'il est dans une « walkableZone », hors de l'eau et hors de tout obstacle.
 */
export class Terrain {
  readonly width: number;
  readonly height: number;
  private readonly cols: number;
  private readonly rows: number;
  private readonly free: Uint8Array;
  private readonly finder: PathFinder;

  constructor(private readonly config: RanchConfig) {
    this.width = config.cols * config.tileSize;
    this.height = config.rows * config.tileSize;
    this.cols = Math.ceil(this.width / CELL);
    this.rows = Math.ceil(this.height / CELL);
    this.free = new Uint8Array(this.cols * this.rows);
    for (const zone of config.walkableZones) {
      this.stamp(zone, (x, y) => (this.coverage('water', x, y) < SHORE_LIMIT ? 1 : 0));
    }
    this.finder = new PathFinder(this.width, this.height, (x, y) => this.isWalkable(x, y));
    this.block(config.obstacles);
  }

  /** Rend infranchissables des zones supplémentaires, puis recalcule les chemins possibles. */
  block(areas: readonly Area[]): void {
    for (const area of areas) {
      const inflated = { ...area, x: area.x - CLEARANCE_X, y: area.y - CLEARANCE_Y, width: area.width + CLEARANCE_X * 2, height: area.height + CLEARANCE_Y * 2 };
      this.stamp(inflated, () => 0);
    }
    this.finder.rebuild();
  }

  /** Vrai si la configuration laisse au moins un endroit où marcher. */
  get hasWalkableArea(): boolean {
    return this.finder.mainRegionSize > 0;
  }

  /** Ouvre toute la carte : dernier recours si la configuration n'offre aucun passage. */
  openEverything(): void {
    this.stamp({ shape: 'rect', x: CELL * 2, y: CELL * 2, width: this.width - CELL * 4, height: this.height - CELL * 4 }, () => 1);
    this.finder.rebuild();
  }

  /**
   * Part d'eau ou de chemin en un point, de 0 à 1 ; le bord visible est à 0,5. Interpoler entre
   * les cases voisines arrondit les angles du plan et donne des contours naturels.
   */
  coverage(kind: Exclude<TileKind, 'ground'>, x: number, y: number): number {
    const { tileSize, smoothEdges } = this.config;
    if (!smoothEdges) return this.isTile(kind, Math.floor(x / tileSize), Math.floor(y / tileSize));
    const u = x / tileSize - 0.5;
    const v = y / tileSize - 0.5;
    const col = Math.floor(u);
    const row = Math.floor(v);
    const topLeft = this.isTile(kind, col, row);
    const topRight = this.isTile(kind, col + 1, row);
    const bottomLeft = this.isTile(kind, col, row + 1);
    const bottomRight = this.isTile(kind, col + 1, row + 1);
    if (topLeft === topRight && topLeft === bottomLeft && topLeft === bottomRight) return topLeft;
    const blend = lerp(lerp(topLeft, topRight, u - col), lerp(bottomLeft, bottomRight, u - col), v - row);
    return clamp(blend + valueNoise(x / EDGE_NOISE_SIZE, y / EDGE_NOISE_SIZE) * EDGE_NOISE, 0, 1);
  }

  isWalkable(x: number, y: number): boolean {
    if (x < 0 || y < 0 || x >= this.width || y >= this.height) return false;
    return this.free[Math.floor(y / CELL) * this.cols + Math.floor(x / CELL)] === 1;
  }

  /** Praticable et relié au reste de l'enclos : une créature posée ici ne sera jamais piégée. */
  isReachable(x: number, y: number): boolean {
    return this.isWalkable(x, y) && this.finder.isInMainRegion(x, y);
  }

  /** Point accessible le plus proche, en cherchant par anneaux de plus en plus larges. */
  nearestReachable(target: Point): Point {
    if (this.isReachable(target.x, target.y)) return { x: target.x, y: target.y };
    const col = clamp(Math.floor(target.x / CELL), 0, this.cols - 1);
    const row = clamp(Math.floor(target.y / CELL), 0, this.rows - 1);
    for (let ring = 1; ring < Math.max(this.cols, this.rows); ring++) {
      let best: Point | null = null;
      for (let dy = -ring; dy <= ring; dy++) {
        const step = Math.abs(dy) === ring ? 1 : ring * 2;
        for (let dx = -ring; dx <= ring; dx += step) {
          const point = { x: (col + dx + 0.5) * CELL, y: (row + dy + 0.5) * CELL };
          if (this.isReachable(point.x, point.y) && (!best || distance(point, target) < distance(best, target))) best = point;
        }
      }
      if (best) return best;
    }
    return { x: this.width / 2, y: this.height / 2 };
  }

  /** Point accessible au hasard, autour de `center` si on le précise ; `null` après trop d'essais. */
  randomReachable(center?: Point, minRadius = 0, maxRadius = 0): Point | null {
    for (let attempt = 0; attempt < 30; attempt++) {
      let point: Point;
      if (center) {
        const angle = Math.random() * Math.PI * 2;
        const radius = lerp(minRadius, maxRadius, Math.random());
        point = { x: center.x + Math.cos(angle) * radius, y: center.y + Math.sin(angle) * radius };
      } else {
        point = { x: Math.random() * this.width, y: Math.random() * this.height };
      }
      if (this.isReachable(point.x, point.y)) return point;
    }
    return null;
  }

  /** Suite de points à rejoindre en ligne droite, ou `null` si la cible est hors d'atteinte. */
  findPath(from: Point, to: Point): Point[] | null {
    return this.finder.find(from, to);
  }

  private isTile(kind: TileKind, col: number, row: number): 0 | 1 {
    const { cols, rows, tiles } = this.config;
    return tiles[clamp(row, 0, rows - 1) * cols + clamp(col, 0, cols - 1)] === kind ? 1 : 0;
  }

  private stamp(area: Area, value: (x: number, y: number) => 0 | 1): void {
    const bounds = this.cellBounds(area);
    for (let row = bounds.y; row < bounds.y + bounds.height; row++) {
      for (let col = bounds.x; col < bounds.x + bounds.width; col++) {
        const x = (col + 0.5) * CELL;
        const y = (row + 0.5) * CELL;
        if (contains(area, x, y)) this.free[row * this.cols + col] = value(x, y);
      }
    }
  }

  private cellBounds(area: Rect): Rect {
    const x = clamp(Math.floor(area.x / CELL), 0, this.cols);
    const y = clamp(Math.floor(area.y / CELL), 0, this.rows);
    return {
      x,
      y,
      width: clamp(Math.ceil((area.x + area.width) / CELL), 0, this.cols) - x,
      height: clamp(Math.ceil((area.y + area.height) / CELL), 0, this.rows) - y,
    };
  }
}

function contains(area: Area, x: number, y: number): boolean {
  if (area.shape === 'ellipse') {
    const u = (x - area.x - area.width / 2) / (area.width / 2);
    const v = (y - area.y - area.height / 2) / (area.height / 2);
    return u * u + v * v <= 1;
  }
  return x >= area.x && x <= area.x + area.width && y >= area.y && y <= area.y + area.height;
}
