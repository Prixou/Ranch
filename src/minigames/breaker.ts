import { createCanvas } from '../assets/pixels';
import { clamp, lerp } from '../core/math';
import { BOIL, FOAM, HEADROOM, lipTable, TILE, WATER, waves } from './waveArt';

const TAU = Math.PI * 2;
/** Hauteur du motif de l'eau qui tombe, et sa vitesse, en pixels par seconde. */
const FALL_HEIGHT = 64;
const FALL_SPEED = 105;
/** Écart entre deux bouillons, en pixels. */
const PUFF_STEP = 1.05;

const wrap = (value: number, span: number): number => ((value % span) + span) % span;
const pseudo = (i: number, k: number): number => {
  const s = Math.sin(wrap(i, 9973) * 127.1 + k * 311.7) * 43758.5453;
  return s - Math.floor(s);
};
const table = (terms: readonly (readonly [number, number, number])[]): Float32Array => Float32Array.from({ length: TILE }, (_, x) => waves(x, 0, terms, TILE));

/** Filets d'eau, festons de la lèvre et frisson de son bord, tout le long de la vague. */
const RIBBONS = table([[23, 0, 0], [11, 0, 1.3], [37, 0, 3.1]]);
const LIPS = lipTable();
const LOBES = table([[9, 0, 0.6], [14, 0, 2.4], [5, 0, 4.1]]);
const FRAY = table([[34, 0, 0.9], [53, 0, 2.2]]);
/** Des traits d'eau de longueurs inégales, un par filet : ils tombent sans jamais se raccorder à vue. */
const FALLS = (() => {
  const strands = Array.from({ length: TILE }, (_, x) => Math.floor(x / 4));
  return Float32Array.from({ length: TILE * FALL_HEIGHT }, (_, i) => {
    const strand = strands[i % TILE]!;
    const y = Math.floor(i / TILE) / FALL_HEIGHT;
    return Math.sin((y + pseudo(strand, 5)) * TAU) * 0.55 + Math.sin((y * (2 + (strand % 2)) + pseudo(strand, 6)) * TAU) * 0.45;
  });
})();

/** Une image repeinte à chaque instant, pixel par pixel. */
class Plate {
  readonly canvas: HTMLCanvasElement;
  private readonly context: CanvasRenderingContext2D;
  private readonly image: ImageData;
  /** Un entier par pixel : 0xAABBGGRR. */
  readonly pixels: Uint32Array;

  constructor(readonly width: number, readonly height: number) {
    [this.canvas, this.context] = createCanvas(width, height);
    this.image = this.context.createImageData(width, height);
    this.pixels = new Uint32Array(this.image.data.buffer);
  }

  show(): HTMLCanvasElement {
    this.context.putImageData(this.image, 0, 0);
    return this.canvas;
  }
}

type Rgb = readonly [number, number, number];
const pack = ([r, g, b]: Rgb, alpha = 255): number => ((alpha << 24) | (b << 16) | (g << 8) | r) >>> 0;
const WATERS = WATER.map((color) => pack(color));
const FOAMS = FOAM.map((color) => pack(color));
const BOILS = BOIL.map((color) => pack(color));
const SHADE = [190, 125, 60].map((alpha) => pack([14, 84, 158], alpha));

/**
 * Le rouleau qui suit le surfeur. L'endroit où la lèvre bascule avance avec lui ; l'eau, elle, reste où elle est :
 * chaque feston se détache, tombe, s'écrase en mousse et s'éloigne derrière à l'allure de la vague.
 */
export class Breaker {
  private readonly curtain: Plate;
  private readonly boil: Plate;
  private readonly tones: Int8Array;

  /** `reach` : jusqu'où vont le rideau et sa mousse, depuis le bord gauche ; `tall` : leurs hauteurs. */
  constructor(private readonly reach: { curtain: number; boil: number }, tall: { curtain: number; boil: number }) {
    this.curtain = new Plate(reach.curtain + 18, tall.curtain);
    this.boil = new Plate(reach.boil + 24, tall.boil);
    this.tones = new Int8Array(this.boil.width * this.boil.height);
  }

  /** Le rouleau gagne du terrain, puis en reperd un peu. */
  private surge(time: number): number {
    return Math.sin(time * 1.3) * 7 + Math.sin(time * 2.9 + 1) * 3;
  }

  /** Le rideau d'eau, accroché à la crête, et l'ombre creusée dessous. */
  paintCurtain(distance: number, time: number): HTMLCanvasElement {
    const { width, height, pixels } = this.curtain;
    const front = this.reach.curtain + this.surge(time);
    const shift = Math.floor(distance);
    const drop = Math.floor(time * FALL_SPEED);
    pixels.fill(0);
    for (let x = 0; x < width; x++) {
      const along = wrap(x + shift, TILE);
      const since = (front - x) / front;
      if (since <= 0) continue;
      const u = clamp(since * 1.3 - 0.13 - LOBES[along]! * 0.2, 0, 1);
      if (u === 0) continue;
      const lip = HEADROOM + LIPS[along]!;
      const hem = lip + (height - lip + 6) * u ** 1.8 + FRAY[along]! * Math.min(1, u * 5) * (2 + u * 5);
      // Il prolonge d'abord la lèvre de la vague, puis la remplace jusqu'à la crête.
      const top = Math.round(lerp(lip - 5, HEADROOM - 1, clamp(u * 4 - 0.4, 0, 1)));
      const ribbon = RIBBONS[along]! * 1.5;
      const end = Math.min(height, Math.ceil(hem + 8 + u * 26));
      for (let y = top; y < end; y++) {
        const at = y * width + x;
        if (y >= hem) {
          // Sous le rideau, la vague est à l'ombre.
          const deep = (y - hem) / (7 + u * 26);
          if (deep < 1) pixels[at] = SHADE[Math.min(2, Math.floor((deep + Math.max(0, 0.2 - u)) * 3))]!;
          continue;
        }
        const q = (y - HEADROOM + 1) / (hem - HEADROOM);
        const fall = FALLS[wrap(y - drop, FALL_HEIGHT) * TILE + along]! * Math.min(1, u * 3);
        const torn = (hem - y) / 5 + ribbon * 0.5 + fall * 0.4;
        if (torn < 1) {
          pixels[at] = FOAMS[torn < 0.3 ? 2 : 3]!;
          continue;
        }
        const white = ribbon * 0.8 + fall + q * 0.75;
        pixels[at] = white > 1.15 ? FOAMS[white > 1.5 ? 3 : 2]! : WATERS[clamp(Math.round(6.3 - q * 2.4 + ribbon * 1.2 + fall * 0.8), 3, 7)]!;
      }
    }
    return this.curtain.show();
  }

  /** Là où il s'écrase : des bouillons qui naissent à l'avant, gonflent et roulent vers l'arrière. */
  paintBoil(distance: number, time: number): HTMLCanvasElement {
    const { tones } = this;
    const { width, height, pixels } = this.boil;
    const front = this.reach.boil + this.surge(time - 0.25);
    const mound = (x: number): number => clamp(1 - x / front, 0, 1) ** 0.9;
    // Sous les bouillons, une masse déjà blanche : on ne voit jamais au travers.
    for (let x = 0; x < width; x++) {
      const top = height - 6 - (height - 22) * mound(x * 1.25) * 0.64;
      for (let y = 0; y < height; y++) tones[y * width + x] = y > top && y < height - 13 ? 2 : -1;
    }
    const puffs: { cx: number; cy: number; radius: number; rise: number; size: number }[] = [];
    const first = Math.floor((distance - 20) / PUFF_STEP);
    const last = Math.ceil((distance + front) / PUFF_STEP);
    for (let i = first; i < last; i++) {
      const [rise, size] = [pseudo(i, 2), pseudo(i, 3)];
      const cx = i * PUFF_STEP - distance;
      // Plus il jaillit haut, plus il naît près du rideau.
      const born = front * (1 - rise * 0.12 - pseudo(i, 4) * 0.12);
      const grown = clamp((born - cx) / 16, 0, 1);
      if (grown <= 0) continue;
      const hill = mound(cx);
      const churn = Math.sin(time * (4 + size * 3) + size * 40);
      const radius = (3 + size * 6 + hill * 4.6 + churn * 0.7) * grown ** 0.6;
      const cy = height - 6 - rise * (height - 22) * hill * 0.8 - Math.sin(grown * Math.PI) * 6 - churn * 1.6;
      // Posé sur l'eau, jamais coupé par le bas.
      puffs.push({ cx, cy: Math.min(cy, height - radius), radius, rise, size });
    }
    puffs.sort((a, b) => b.rise - a.rise);
    for (const { cx, cy, radius, size } of puffs) {
      if (radius < 1.2) continue;
      // Le dessus prend la lumière, le pied de la masse reste bleuté.
      const depth = clamp((cy - height * 0.35) / (height * 0.65), 0, 1);
      const [right, bottom] = [Math.min(width, cx + radius), Math.min(height, cy + radius)];
      for (let y = Math.max(0, Math.floor(cy - radius)); y < bottom; y++) for (let x = Math.max(0, Math.floor(cx - radius)); x < right; x++) {
        const [a, b] = [(x + 0.5 - cx) / radius, (y + 0.5 - cy) / radius];
        const rough = Math.sin((x - cx) * 0.8 + (y - cy) * 0.6 + size * 9) * 0.1;
        if (a * a + b * b + rough > 1) continue;
        tones[y * width + x] = clamp(Math.round(3 - b * 1.7 - a * 1 - depth * 0.6 + rough * 2), 0, 4);
      }
    }
    for (let i = 0; i < pixels.length; i++) pixels[i] = tones[i]! < 0 ? 0 : BOILS[tones[i]!]!;
    return this.boil.show();
  }

  /** Gouttes projetées par l'écrasement, qui retombent derrière. */
  drops(distance: number, time: number): { x: number; y: number; size: number; tone: number }[] {
    const front = this.reach.boil + this.surge(time - 0.25);
    const { height } = this.boil;
    const found = [];
    for (let i = Math.floor(distance / 6); i * 6 < distance + front; i++) {
      const x = i * 6 - distance;
      const run = (front * (0.55 + pseudo(i, 7) * 0.45) - x) / (45 + pseudo(i, 8) * 40);
      if (run <= 0 || run >= 1) continue;
      const base = 6 + (height - 22) * clamp(1 - x / front, 0, 1) ** 0.9 * (0.5 + pseudo(i, 9) * 0.45);
      found.push({ x, y: base + Math.sin(run * Math.PI) * (12 + pseudo(i, 10) * 24), size: run > 0.6 ? 1 : 2, tone: wrap(i, 3) });
    }
    return found;
  }
}
