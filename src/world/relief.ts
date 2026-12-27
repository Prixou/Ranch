import { clamp, lerp, valueNoise } from '../core/math';
import type { Fall, Point, Terrace } from '../core/types';

/** Hauteur de roche d'une falaise, en pixels du monde. */
export const CLIFF = 46;
/** Au ras de la paroi, en haut comme en bas, rien ne tient et l'on ne marche pas. */
export const TOE = 5;
/** Hauteur de roche d'un gradin, loin derrière : là, c'est la montagne elle-même. */
export const STEEP = 84;
/** Bordure de pierre d'un escalier, et place à laisser devant et derrière lui. */
export const RAIL = 7;
const DOORSTEP = 40;
/** De combien le ruisseau serpente sur le plateau ; il file droit à l'approche de la chute. */
const BEND = 16;
const STRAIGHT = 18;

/** À l'approche d'un escalier, le bord devient droit sur cette distance. */
const LANDING = 26;
/** Là où son bord file loin au nord de la carte, une paroi n'existe pas ; elle s'enfonce dans le sol sur cette distance avant d'y disparaître. */
const ABSENT = -640;
const TAPER = 120;
/** Plus bas que cela, ce n'est plus une paroi. */
const SILL = 5;

/** Le plateau qui ferme une carte au nord : une falaise au bord irrégulier, et parfois des cascades. Plus bas, d'autres ressauts, que des escaliers franchissent. */
export class Relief {
  private readonly edges: Map<number, number>[];
  /** Les abscisses où chaque paroi commence ou s'arrête. */
  private readonly ends: number[][];
  private readonly walls: readonly Terrace[];
  /** Nombre de parois au pied desquelles on marche, du nord au sud ; les gradins portent les numéros suivants. */
  readonly count: number;

  constructor(
    /** Bord du plateau, de point en point, de gauche à droite. */
    ridge: readonly Point[],
    private readonly falls: readonly Fall[],
    terraces: readonly Terrace[] = [],
    /** Les gradins du plateau, que l'on ne fait que voir. */
    summits: readonly (readonly Point[])[] = [],
  ) {
    this.walls = [{ ridge: [...ridge], stairs: [] }, ...terraces, ...summits.map((summit) => ({ ridge: [...summit], stairs: [] }))];
    this.count = this.walls.length - summits.length;
    this.edges = this.walls.map(() => new Map());
    this.ends = this.walls.map(({ ridge: line }) => line.flatMap(({ x, y }, i) => { const next = line[i + 1]; return next && y < ABSENT !== next.y < ABSENT ? [y < ABSENT ? next.x : x] : []; }));
  }

  /** Nombre de parois, gradins compris. */
  get total(): number {
    return this.walls.length;
  }

  /** Ordonnée du bord du plateau à cette abscisse, ou d'un ressaut plus bas ; la paroi occupe les `CLIFF` pixels qui suivent. */
  edgeAt(x: number, wall = 0): number {
    const column = Math.floor(x);
    const edges = this.edges[wall]!;
    let edge = edges.get(column);
    if (edge === undefined) {
      const { ridge, stairs } = this.walls[wall]!;
      const next = ridge.findIndex((point) => point.x >= column);
      const to = ridge[next < 0 ? ridge.length - 1 : next]!;
      const from = ridge[Math.max(0, next < 0 ? ridge.length - 1 : next - 1)]!;
      const t = to.x > from.x ? clamp((column - from.x) / (to.x - from.x), 0, 1) : 1;
      const rough = stairs.reduce((least, { left, right }) => Math.min(least, clamp(Math.max(left - column, column - right) / LANDING, 0, 1)), 1);
      edge = Math.round(lerp(from.y, to.y, t) + (valueNoise(column / 37, 5 + wall * 7) * 6 + valueNoise(column / 11, 8 + wall * 7) * 2.5) * (wall < this.count ? rough : 1.8));
      if (edge > ABSENT) edge += this.fullHeight(wall) - this.heightOf(wall, column);
      edges.set(column, edge);
    }
    return edge;
  }

  /** Vrai sur la largeur d'un escalier de cette paroi ; `spare` l'élargit d'autant de chaque côté. */
  isStair(x: number, wall: number, spare = 0): boolean {
    return this.walls[wall]!.stairs.some(({ left, right }) => x >= left - spare && x < right + spare);
  }

  /** Vrai si ce passage est une pente de neige, et non des marches. */
  isSlope(x: number, wall: number): boolean {
    return this.besideSlope(x, wall) === 0;
  }

  /** De combien ce point est à côté d'une pente de neige : négatif à sa gauche, positif à sa droite, 0 dessus, infini s'il n'y en a pas. */
  besideSlope(x: number, wall: number): number {
    return this.walls[wall]!.stairs.reduce((least, { left, right, isSlope }) => {
      const gap = x < left ? x - left : x >= right ? x - right + 1 : 0;
      return isSlope && Math.abs(gap) < Math.abs(least) ? gap : least;
    }, Infinity);
  }

  /** Vrai là où l'on ne marche pas : le plateau, sa paroi, celles des ressauts hors des escaliers, et le lit du ruisseau. */
  isBlocked(x: number, y: number): boolean {
    if (y < this.edgeAt(x) + CLIFF + TOE || this.isStream(x, y)) return true;
    for (let wall = 1; wall < this.count; wall++) {
      const below = y - this.edgeAt(x, wall);
      const height = this.heightOf(wall, x);
      if (height > SILL && below > -TOE && below < height + TOE && !this.isStair(x, wall, -RAIL)) return true;
    }
    return false;
  }

  /** Rien ne pousse sur une paroi : ce qui y tomberait remonte à son bord, ou descend à son pied. */
  settle({ x, y }: Point): Point {
    for (let wall = 0; wall < this.total; wall++) {
      const edge = this.edgeAt(x, wall);
      const below = y - edge;
      const height = this.heightOf(wall, x);
      if (below > -TOE && below <= height + TOE) return { x, y: below < height * 0.6 ? edge - 7 : edge + height + 9 };
    }
    return { x, y };
  }

  /** Vrai si un décor posé là, large de deux fois `reach`, mordrait sur une paroi ou la couvrirait de ses `cover` pixels du haut, ou s'il encombrerait un escalier. */
  hides(x: number, y: number, reach: number, cover: number): boolean {
    for (let wall = 0; wall < this.total; wall++)
      for (let dx = -reach; dx <= reach; dx += 6) {
        const below = y - this.edgeAt(x + dx, wall);
        if (below > -TOE && below < this.heightOf(wall, x + dx) + TOE + cover) return true;
        if (wall > 0 && below > -DOORSTEP && below < CLIFF + DOORSTEP + cover && this.isStair(x + dx, wall, 12)) return true;
      }
    return false;
  }

  /** La paroi que dévale un ruisseau : la plus basse, de celles d'où il peut encore gagner sa mare. */
  wallOf({ left, right, bottom }: Fall): number {
    let wall = 0;
    while (wall + 1 < this.count && this.edgeAt((left + right) / 2, wall + 1) < bottom) wall++;
    return wall;
  }

  /** Hauteur de roche d'une paroi à cette abscisse : à ses bouts, elle s'enfonce dans le sol. */
  heightOf(wall: number, x: number): number {
    const near = this.ends[wall]!.reduce((least, end) => Math.min(least, Math.abs(Math.floor(x) - end)), TAPER) / TAPER;
    return Math.round(this.fullHeight(wall) * Math.sin((near * Math.PI) / 2));
  }

  private fullHeight(wall: number): number {
    return wall < this.count ? CLIFF : STEEP;
  }

  /** Toutes les parois que dévale un ruisseau, gradins compris. */
  wallsOf(fall: Fall): number[] {
    return [this.wallOf(fall), ...Array.from({ length: this.total - this.count }, (_, i) => this.count + i)];
  }

  /** Faux dans les colonnes où ne passe aucun ruisseau. */
  isNearStream(x: number): boolean {
    return this.falls.some(({ left, right }) => x > left - BEND - 2 && x < right + BEND + 2);
  }

  /** Vrai dans le courant d'un ruisseau, du plateau jusqu'à la mare où il se jette. */
  isStream(x: number, y: number): boolean {
    return this.falls.some((fall) => {
      const { left, right, top, bottom } = fall;
      if (y > bottom || y < top) return false;
      const middle = (left + right) / 2;
      const calm = clamp((this.edgeAt(middle, this.wallOf(fall)) - STRAIGHT - y) / 60, 0, 1);
      const bend = this.total > this.count ? 0 : valueNoise(3, y / 40) * BEND * calm;
      return x > left + bend + valueNoise(y / 9, 1) * 2 && x < right + bend + valueNoise(y / 9, 7) * 2;
    });
  }
}
