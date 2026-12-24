import { clamp, lerp, valueNoise } from '../core/math';

/** Finesse du relevé, en pixels du monde. */
const CELL = 4;
/** Pas du relevé d'une case à sa voisine, tout droit et en diagonale. */
const STEP = CELL;
const DIAGONAL = CELL * Math.SQRT2;
/** Tout près du bord, la part d'eau donne directement la distance ; plus loin, on la propage de proche en proche. */
const NEAR = CELL * 2.5;
/** Le trait de côte est la moyenne des cases à la ronde, en cases : le plan en escalier devient une longue courbe. */
const BLUR = 2.3;
/** Petites irrégularités du bord, en pixels. */
const JAGGED = 3;
/** Sur une carte sans rivage, tout en est très loin. */
const FAR = 1e4;

/**
 * Rivage en pente douce : à quelle distance du bord de l'eau se trouve chaque point, en pixels, positive dans
 * l'eau et négative au sec. C'est elle qui dit où l'on a pied, de quelle couleur est l'eau et jusqu'où montent les vagues.
 */
export class Shore {
  private readonly cols: number;
  private readonly rows: number;
  private readonly field: Float32Array;

  constructor(width: number, height: number, tileSize: number, isWater: (col: number, row: number) => 0 | 1) {
    this.cols = Math.ceil(width / CELL) + 1;
    this.rows = Math.ceil(height / CELL) + 1;
    this.field = new Float32Array(this.cols * this.rows);
    // Pour un bord droit, la part d'eau passe de 0 à 1 à ce rythme, en pixels.
    const slope = (BLUR * tileSize) / 1.02;
    for (let row = 0; row < this.rows; row++) {
      for (let col = 0; col < this.cols; col++) {
        const [x, y] = [col * CELL, row * CELL];
        const share = shareAround(x / tileSize, y / tileSize, isWater);
        const distance = (share - 0.5) * slope + valueNoise(x / 13, y / 13) * JAGGED;
        this.field[row * this.cols + col] = share > 0 && share < 1 && Math.abs(distance) < NEAR ? distance : share >= 0.5 ? Infinity : -Infinity;
      }
    }
    this.spread(1);
    this.spread(-1);
    for (const [index, value] of this.field.entries()) if (!Number.isFinite(value)) this.field[index] = value > 0 ? FAR : -FAR;
  }

  at(x: number, y: number): number {
    const u = clamp(x / CELL, 0, this.cols - 1.001);
    const v = clamp(y / CELL, 0, this.rows - 1.001);
    const [col, row] = [Math.floor(u), Math.floor(v)];
    const corner = row * this.cols + col;
    const { field, cols } = this;
    return lerp(lerp(field[corner]!, field[corner + 1]!, u - col), lerp(field[corner + cols]!, field[corner + cols + 1]!, u - col), v - row);
  }

  /** Un balayage de toute la carte, vers l'avant (`way` = 1) puis vers l'arrière : chaque point apprend sa distance de ses voisins déjà vus. */
  private spread(way: 1 | -1): void {
    const { field, cols, rows } = this;
    const neighbours = [[-way, 0, STEP], [0, -way, STEP], [-way, -way, DIAGONAL], [way, -way, DIAGONAL]] as const;
    for (let j = 0; j < rows; j++) {
      const row = way === 1 ? j : rows - 1 - j;
      for (let i = 0; i < cols; i++) {
        const col = way === 1 ? i : cols - 1 - i;
        const index = row * cols + col;
        let value = field[index]!;
        for (const [dx, dy, step] of neighbours) {
          if (col + dx < 0 || col + dx >= cols || row + dy < 0 || row + dy >= rows) continue;
          const other = field[index + dy * cols + dx]!;
          if (!Number.isFinite(other)) continue;
          value = value > 0 ? Math.min(value, other + step) : Math.max(value, other - step);
        }
        field[index] = value;
      }
    }
  }
}

/** Part d'eau parmi les cases à la ronde, les plus proches comptant davantage ; positions en cases. */
function shareAround(u: number, v: number, isWater: (col: number, row: number) => 0 | 1): number {
  let [wet, total] = [0, 0];
  for (let row = Math.floor(v - BLUR); row <= v + BLUR; row++) {
    for (let col = Math.floor(u - BLUR); col <= u + BLUR; col++) {
      const near = 1 - ((col + 0.5 - u) ** 2 + (row + 0.5 - v) ** 2) / BLUR ** 2;
      if (near <= 0) continue;
      total += near * near;
      wet += near * near * isWater(col, row);
    }
  }
  return wet / total;
}
