import { clamp, distance, lerp, valueNoise } from '../core/math';
import type { Area, Point, RanchConfig, Rect, SoilKind } from '../core/types';
import { PathFinder } from './pathfinder';
import { CLIFF, Relief, TOE } from './relief';
import { Shore } from './shore';

/** Finesse du masque de collision, en pixels du monde. */
const CELL = 4;
/** Espace laissé entre les pieds d'une créature et un obstacle. */
const CLEARANCE_X = 8;
const CLEARANCE_Y = 5;
/** Couverture d'eau à partir de laquelle on ne marche plus (la rive visible commence à 0,5). */
const SHORE_LIMIT = 0.32;
/** Cases peintes tout autour de la carte. */
const MARGIN = 3;
/** Irrégularité des berges et des bords de chemin. */
const EDGE_NOISE = 0.11;
const EDGE_NOISE_SIZE = 11;
/** Près de la mer, l'herbe des dunes gagne et recule sur le sable : son bord ondule davantage. */
const DUNE_NOISE = 0.34;
const DUNE_NOISE_SIZE = 37;

/**
 * Le sol du ranch : nature de chaque point (herbe, chemin, eau), zones praticables et chemins.
 * Un point est praticable s'il est dans une « walkableZone », hors de l'eau et de tout obstacle, et
 * relié au reste de l'enclos : aucune créature ne peut donc s'y retrouver piégée.
 */
/** Ce qui dépasse de l'eau chez qui nage dans une mare. */
const POOL_DEPTH = 0.75;

export class Terrain {
  readonly width: number;
  readonly height: number;
  /** Largeur de la bande peinte hors de la carte ; au-delà, le sol se répète en miroir. */
  readonly margin: number;
  /** Bord de mer en pente douce, où l'on a pied ; `null` au bord d'une simple mare. */
  readonly shore: Shore | null;
  /** Plateau et falaise qui ferment la carte au nord, s'il y en a. */
  readonly relief: Relief | null;
  /** Relevé de la roche pleine d'une grotte, pixel par pixel et marge comprise ; ses parois occupent les `CLIFF` pixels qui suivent. */
  readonly rock: Uint8Array | null;
  /** Ce dans quoi l'on nage : l'eau des mares ou, au volcan, celle des sources chaudes. */
  private readonly liquid: 'water' | 'spring';
  private readonly cols: number;
  private readonly rows: number;
  private readonly free: Uint8Array;
  private readonly finder: PathFinder;
  /** Où va qui sait nager : la terre ferme et le large ou, là où il n'y a que des mares, le milieu de l'eau ; `null` s'il n'y a pas de quoi nager. */
  private readonly sea: Uint8Array | null;
  private readonly swimmerFinder: PathFinder | null;

  constructor(private readonly config: RanchConfig) {
    this.width = config.cols * config.tileSize;
    this.height = config.rows * config.tileSize;
    this.margin = MARGIN * config.tileSize;
    this.cols = Math.ceil(this.width / CELL);
    this.rows = Math.ceil(this.height / CELL);
    this.free = new Uint8Array(this.cols * this.rows);
    this.shore = config.shallows > 0 ? new Shore(this.width, this.height, config.tileSize, (col, row) => this.isTile('water', col, row)) : null;
    this.relief = config.cliff.length > 0 ? new Relief(config.cliff, config.falls, config.terraces, config.summits) : null;
    this.rock = config.tiles.includes('rock') ? this.mask('rock') : null;
    this.liquid = config.tiles.includes('spring') ? 'spring' : 'water';
    const hasPool = !config.isFrozen && (this.liquid === 'spring' || (config.land !== 'volcano' && config.tiles.includes('water')));
    this.sea = this.shore || hasPool ? new Uint8Array(this.cols * this.rows) : null;
    for (const zone of config.walkableZones) {
      this.stamp(this.free, zone, (x, y) => (this.hasFooting(x, y) ? 1 : 0));
      if (this.sea) this.stamp(this.sea, zone, (x, y) => ((this.shore ? !this.relief?.isBlocked(x, y) : this.isPool(x, y)) ? 1 : 0));
    }
    this.finder = new PathFinder(this.width, this.height, (x, y) => this.isWalkable(x, y));
    this.swimmerFinder = this.sea && new PathFinder(this.width, this.height, (x, y) => this.isWalkable(x, y, true));
    this.block([...config.obstacles, ...config.decks.flatMap(railsOf)]);
  }

  get tileFiles(): RanchConfig['tileFiles'] {
    return this.config.tileFiles;
  }

  get falls(): RanchConfig['falls'] {
    return this.config.falls;
  }

  get mist(): RanchConfig['mist'] {
    return this.config.mist;
  }

  get grounds(): RanchConfig['grounds'] {
    return this.config.grounds;
  }

  get shafts(): RanchConfig['shafts'] {
    return this.config.shafts;
  }

  get daylight(): RanchConfig['daylight'] {
    return this.config.daylight;
  }

  /** Vrai dans la roche pleine, paroi non comprise. */
  isRock(x: number, y: number): boolean {
    const { rock, margin } = this;
    const [wide, tall, column, row] = [this.width + margin * 2, this.height + margin * 2, Math.floor(x) + margin, Math.floor(y) + margin];
    return !!rock && (column < 0 || row < 0 || column >= wide || row >= tall || rock[row * wide + column] === 1);
  }

  get isFrozen(): boolean {
    return this.config.isFrozen;
  }

  /** Vrai si la neige ne fond jamais au-dessus du premier ressaut. */
  get isSnowcapped(): boolean {
    return this.config.isSnowcapped;
  }

  get land(): RanchConfig['land'] {
    return this.config.land;
  }

  /** Rend infranchissables des zones supplémentaires, puis recalcule les chemins possibles. */
  block(areas: readonly Area[]): void {
    for (const area of areas) {
      const inflated = { ...area, x: area.x - CLEARANCE_X, y: area.y - CLEARANCE_Y, width: area.width + CLEARANCE_X * 2, height: area.height + CLEARANCE_Y * 2 };
      this.stamp(this.free, inflated, () => 0);
      if (this.sea) this.stamp(this.sea, inflated, () => 0);
    }
    for (const [free, finder] of [[this.free, this.finder], [this.sea, this.swimmerFinder]] as const) if (free && finder) this.sealPockets(free, finder);
  }

  /** Vrai si la configuration laisse au moins un endroit où marcher. */
  get hasWalkableArea(): boolean {
    return this.finder.mainRegionSize > 0;
  }

  /** Ouvre toute la carte : dernier recours si la configuration n'offre aucun passage. */
  openEverything(): void {
    this.stamp(this.free, { shape: 'rect', x: CELL * 2, y: CELL * 2, width: this.width - CELL * 4, height: this.height - CELL * 4 }, () => 1);
    this.finder.rebuild();
  }

  /**
   * Part d'eau ou de chemin en un point, de 0 à 1 ; le bord visible est à 0,5. Interpoler entre
   * les cases voisines arrondit les angles du plan et donne des contours naturels.
   */
  coverage(kind: Exclude<SoilKind, 'ground'>, x: number, y: number): number {
    const { tileSize, smoothEdges } = this.config;
    if (kind === 'water' && this.shore) return clamp(0.5 + this.shore.at(x, y) / tileSize, 0, 1);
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
    const wave = this.shore ? valueNoise(x / DUNE_NOISE_SIZE, y / DUNE_NOISE_SIZE) * DUNE_NOISE : 0;
    return clamp(blend + valueNoise(x / EDGE_NOISE_SIZE, y / EDGE_NOISE_SIZE) * EDGE_NOISE + wave, 0, 1);
  }

  /** Relevé, pixel par pixel et marge comprise, de ce qui est couvert d'une mare ou d'un chemin. */
  mask(kind: Exclude<SoilKind, 'ground'>): Uint8Array {
    const { margin } = this;
    const { tileSize } = this.config;
    const [width, height] = [this.width + margin * 2, this.height + margin * 2];
    const mask = new Uint8Array(width * height);
    // Par carrés à cheval sur quatre cases : quand elles sont pareilles, tout le carré l'est aussi.
    const start = (tile: number, limit: number): number => clamp(Math.ceil((tile + 0.5) * tileSize + margin - 0.5), 0, limit);
    for (let row = -MARGIN - 1; start(row, height) < height; row++) {
      for (let col = -MARGIN - 1; start(col, width) < width; col++) {
        const corners = this.isTile(kind, col, row) + this.isTile(kind, col + 1, row) + this.isTile(kind, col, row + 1) + this.isTile(kind, col + 1, row + 1);
        if (corners === 0) continue;
        const [left, right] = [start(col, width), start(col + 1, width)];
        for (let y = start(row, height); y < start(row + 1, height); y++) {
          if (corners === 4) mask.fill(1, y * width + left, y * width + right);
          else for (let x = left; x < right; x++) mask[y * width + x] = this.coverage(kind, x - margin + 0.5, y - margin + 0.5) >= 0.5 ? 1 : 0;
        }
      }
    }
    return mask;
  }

  /** Vrai dans la roche d'une grotte, sur la paroi qui la borde et au ras de son pied. */
  isWall(x: number, y: number): boolean {
    const { rock, margin } = this;
    if (!rock) return false;
    const [wide, column, row] = [this.width + margin * 2, Math.floor(x) + margin, Math.floor(y) + margin];
    for (let up = 0; up <= CLIFF + TOE; up += TOE) if (rock[Math.max(0, row - up) * wide + column]) return true;
    return false;
  }

  /** Vrai là où l'on tient debout dans l'enclos, qu'un décor s'y trouve ou non. */
  isLand(x: number, y: number): boolean {
    const { walkableZones, obstacles } = this.config;
    const isInside = (area: Area): boolean => contains(area, x, y);
    return walkableZones.some(isInside) && !obstacles.some(isInside) && this.hasFooting(x, y);
  }

  get hasSprings(): boolean {
    return this.liquid === 'spring';
  }

  /** Vrai si des mares assez larges s'ouvrent aux poissons. */
  get hasPools(): boolean {
    return !this.shore && (this.swimmerFinder?.mainRegionSize ?? 0) > 0;
  }

  /** L'eau d'une mare, loin de ses berges : celle du haut en cache le bord. */
  private isPool(x: number, y: number): boolean {
    return [[0, this.liquid === 'spring' ? -20 : -34], [0, 14], [-18, 0], [18, 0]].every(([dx, dy]) => this.coverage(this.liquid, x + dx!, y + dy!) > 0.5) && !this.relief?.isBlocked(x, y) && !this.isWall(x, y);
  }

  /** Profondeur de l'eau là où l'on a pied : 0 au sec, 1 à la limite. */
  depthAt(x: number, y: number): number {
    if (!this.shore) return this.hasPools && this.isWalkable(x, y, true) ? POOL_DEPTH : 0;
    return this.shore && !this.isOnDeck(x, y) ? clamp(this.shore.at(x, y) / this.config.shallows, 0, 1) : 0;
  }

  /** Vrai à plus de `margin` pixels de tout bord de l'enclos. */
  isInside({ x, y }: Point, margin: number): boolean {
    const corners = [[-margin, -margin], [margin, -margin], [-margin, margin], [margin, margin]] as const;
    return corners.every(([dx, dy]) => this.config.walkableZones.some((zone) => contains(zone, x + dx, y + dy)));
  }

  /** `swims` : sait nager, et va donc aussi au large. */
  isWalkable(x: number, y: number, swims = false): boolean {
    if (x < 0 || y < 0 || x >= this.width || y >= this.height) return false;
    return ((swims && this.sea) || this.free)[Math.floor(y / CELL) * this.cols + Math.floor(x / CELL)] === 1;
  }

  /** Point praticable le plus proche, en cherchant par anneaux de plus en plus larges. */
  nearestWalkable(target: Point, swims = false): Point {
    if (this.isWalkable(target.x, target.y, swims)) return { x: target.x, y: target.y };
    const col = clamp(Math.floor(target.x / CELL), 0, this.cols - 1);
    const row = clamp(Math.floor(target.y / CELL), 0, this.rows - 1);
    for (let ring = 1; ring < Math.max(this.cols, this.rows); ring++) {
      let best: Point | null = null;
      for (let dy = -ring; dy <= ring; dy++) {
        const step = Math.abs(dy) === ring ? 1 : ring * 2;
        for (let dx = -ring; dx <= ring; dx += step) {
          const point = { x: (col + dx + 0.5) * CELL, y: (row + dy + 0.5) * CELL };
          if (this.isWalkable(point.x, point.y, swims) && (!best || distance(point, target) < distance(best, target))) best = point;
        }
      }
      if (best) return best;
    }
    return { x: this.width / 2, y: this.height / 2 };
  }

  /** Point praticable au hasard, autour de `center` si on le précise ; `null` après trop d'essais. */
  randomWalkable(center: Point, minRadius: number, maxRadius: number, swims = false): Point | null {
    for (let attempt = 0; attempt < 30; attempt++) {
      const angle = Math.random() * Math.PI * 2;
      const radius = lerp(minRadius, maxRadius, Math.random());
      const point = { x: center.x + Math.cos(angle) * radius, y: center.y + Math.sin(angle) * radius };
      if (this.isWalkable(point.x, point.y, swims)) return point;
    }
    return null;
  }

  /** Vrai si rien ne sépare les deux points : on peut aller de l'un à l'autre tout droit. */
  isLineFree(from: Point, to: Point): boolean {
    return this.finder.isLineFree(from, to);
  }

  /** Suite de points à rejoindre en ligne droite, ou `null` si la cible est hors d'atteinte. */
  findPath(from: Point, to: Point, swims = false): Point[] | null {
    return ((swims && this.swimmerFinder) || this.finder).find(from, to);
  }

  private isOnDeck(x: number, y: number): boolean {
    return this.config.decks.some((deck) => contains({ shape: 'rect', ...deck }, x, y));
  }

  private hasFooting(x: number, y: number): boolean {
    if (this.isOnDeck(x, y)) return true;
    if (this.relief?.isBlocked(x, y) || this.isWall(x, y)) return false;
    if (this.liquid === 'spring' && this.coverage('spring', x, y) > SHORE_LIMIT / 2) return false;
    return this.config.isFrozen || (this.shore ? this.shore.at(x, y) < this.config.shallows : this.coverage('water', x, y) < SHORE_LIMIT);
  }

  /** Hors de la carte, le plan se prolonge : un chemin qui mène au bord ne s'y arrête pas net. */
  private isTile(kind: SoilKind, col: number, row: number): 0 | 1 {
    const { cols, rows, tiles } = this.config;
    return tiles[clamp(row, 0, rows - 1) * cols + clamp(col, 0, cols - 1)] === kind ? 1 : 0;
  }

  /** Ferme les recoins sans issue (îlot, fente derrière un bâtiment), où l'on entrerait sans pouvoir ressortir. */
  private sealPockets(free: Uint8Array, finder: PathFinder): void {
    finder.rebuild();
    const linked = free.map((isFree, cell) => {
      const point = { x: ((cell % this.cols) + 0.5) * CELL, y: (Math.floor(cell / this.cols) + 0.5) * CELL };
      return isFree === 1 && finder.isInMainRegion(point) ? 1 : 0;
    });
    free.set(linked);
    finder.rebuild();
  }

  private stamp(free: Uint8Array, area: Area, value: (x: number, y: number) => 0 | 1): void {
    const bounds = this.cellBounds(area);
    for (let row = bounds.y; row < bounds.y + bounds.height; row++) {
      for (let col = bounds.x; col < bounds.x + bounds.width; col++) {
        const x = (col + 0.5) * CELL;
        const y = (row + 0.5) * CELL;
        if (contains(area, x, y)) free[row * this.cols + col] = value(x, y);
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

/** Les garde-corps d'un plancher, le long de ses deux grands côtés. */
function railsOf({ x, y, width, height }: Rect): Area[] {
  const rail = 2;
  return width > height
    ? [{ shape: 'rect', x, y: y - rail, width, height: rail }, { shape: 'rect', x, y: y + height, width, height: rail }]
    : [{ shape: 'rect', x: x - rail, y, width: rail, height }, { shape: 'rect', x: x + width, y, width: rail, height }];
}

function contains(area: Area, x: number, y: number): boolean {
  if (area.shape === 'ellipse') {
    const u = (x - area.x - area.width / 2) / (area.width / 2);
    const v = (y - area.y - area.height / 2) / (area.height / 2);
    return u * u + v * v <= 1;
  }
  return x >= area.x && x <= area.x + area.width && y >= area.y && y <= area.y + area.height;
}
