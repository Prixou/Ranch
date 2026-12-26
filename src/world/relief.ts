import { clamp, lerp, valueNoise } from '../core/math';
import type { Fall, Point } from '../core/types';

/** Hauteur de roche d'une falaise, en pixels du monde. */
export const CLIFF = 46;
/** Au ras de la paroi, en haut comme en bas, rien ne tient et l'on ne marche pas. */
const TOE = 5;
/** De combien le ruisseau serpente sur le plateau ; il file droit à l'approche de la chute. */
const BEND = 16;
const STRAIGHT = 18;

/** Le plateau qui ferme une carte au nord : une falaise au bord irrégulier, et parfois des cascades. */
export class Relief {
  private readonly edges = new Map<number, number>();

  constructor(
    /** Bord du plateau, de point en point, de gauche à droite. */
    private readonly ridge: readonly Point[],
    private readonly falls: readonly Fall[],
  ) {}

  /** Ordonnée du bord du plateau à cette abscisse ; la paroi occupe les `CLIFF` pixels qui suivent. */
  edgeAt(x: number): number {
    const column = Math.floor(x);
    let edge = this.edges.get(column);
    if (edge === undefined) {
      const { ridge } = this;
      const next = ridge.findIndex((point) => point.x >= column);
      const to = ridge[next < 0 ? ridge.length - 1 : next]!;
      const from = ridge[Math.max(0, next < 0 ? ridge.length - 1 : next - 1)]!;
      const t = to.x > from.x ? clamp((column - from.x) / (to.x - from.x), 0, 1) : 1;
      edge = Math.round(lerp(from.y, to.y, t) + valueNoise(column / 37, 5) * 6 + valueNoise(column / 11, 8) * 2.5);
      this.edges.set(column, edge);
    }
    return edge;
  }

  /** Vrai sur le plateau. */
  isHigh(x: number, y: number): boolean {
    return y < this.edgeAt(x);
  }

  /** Vrai là où l'on ne marche pas : le plateau, sa paroi, et le lit du ruisseau. */
  isBlocked(x: number, y: number): boolean {
    return y < this.edgeAt(x) + CLIFF + TOE || this.isStream(x, y);
  }

  /** Rien ne pousse sur la paroi : ce qui y tomberait remonte au bord du plateau, ou descend à son pied. */
  settle({ x, y }: Point): Point {
    const edge = this.edgeAt(x);
    const below = y - edge;
    if (below <= -TOE || below > CLIFF + TOE) return { x, y };
    return { x, y: below < CLIFF * 0.6 ? edge - 7 : edge + CLIFF + 9 };
  }

  /** Vrai si un décor posé là, large de deux fois `reach`, mordrait sur la paroi ou la couvrirait de ses `cover` pixels du haut. */
  hides(x: number, y: number, reach: number, cover: number): boolean {
    for (let dx = -reach; dx <= reach; dx += 6) {
      const below = y - this.edgeAt(x + dx);
      if (below > -TOE && below < CLIFF + TOE + cover) return true;
    }
    return false;
  }

  /** Faux dans les colonnes où ne passe aucun ruisseau. */
  isNearStream(x: number): boolean {
    return this.falls.some(({ left, right }) => x > left - BEND - 2 && x < right + BEND + 2);
  }

  /** Vrai dans le courant d'un ruisseau, du plateau jusqu'à la mare où il se jette. */
  isStream(x: number, y: number): boolean {
    return this.falls.some(({ left, right, bottom }) => {
      if (y > bottom) return false;
      const bend = valueNoise(3, y / 40) * BEND * clamp((this.edgeAt((left + right) / 2) - STRAIGHT - y) / 60, 0, 1);
      return x > left + bend + valueNoise(y / 9, 1) * 2 && x < right + bend + valueNoise(y / 9, 7) * 2;
    });
  }
}
