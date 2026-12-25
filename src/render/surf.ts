import { createCanvas } from '../assets/pixels';
import { clamp, lerp, seededRandom, TAU, valueNoise } from '../core/math';
import type { Shore } from '../world/shore';
import type { Terrain } from '../world/terrain';
import type { Camera } from './camera';
import { drawMirrored } from './mirror';

/** Images par seconde du ressac : assez pour qu'il coule, pas plus. */
const RATE = 14;
/** Secondes entre deux vagues, et pixels qu'une vague parcourt pendant ce temps. */
const PERIOD = 5.2;
const STRIDE = 58;
/** Bande dessinée de part et d'autre du bord de l'eau, en pixels. */
const DRY_SIDE = 24;
const WET_SIDE = 120;
/** Part d'une vague où elle monte sur le sable, puis où elle a fini de redescendre. */
const TOP = 0.26;
const BACK = 0.74;
/** Secondes que met le sable à sécher. */
const DRYING = 5.5;
const LACE = 64;

/** Fond marin : jusqu'à quelle distance du bord, part d'eau claire mêlée au sable, et opacité par-dessus les vagues. */
const SEABED: readonly { until: number; tint: number; alpha: number }[] = [
  { until: 7, tint: 0.34, alpha: 0.84 },
  { until: 22, tint: 0.62, alpha: 0.72 },
  { until: 46, tint: 0.8, alpha: 0.56 },
  { until: 80, tint: 0.92, alpha: 0.36 },
  { until: 122, tint: 1, alpha: 0.18 },
];

/** Couche du fond marin en un point ; `null` au large, où l'on ne voit plus le sable. */
export function seabedAt(distance: number, x: number, y: number): (typeof SEABED)[number] | null {
  const wavy = distance + (valueNoise(x / 26, y / 15) * 0.22 + valueNoise(x / 7, y / 5) * 0.08) * Math.min(distance, 60);
  return SEABED.find(({ until }) => wavy < until) ?? null;
}

/** Le ressac : des crêtes d'écume qui viennent du large, montent sur le sable et s'en retirent en le laissant mouillé. */
export class Surf {
  /** Distance au bord de l'eau de chaque pixel, entre les lignes `top` et `bottom` où elle compte. */
  private readonly distances: Int8Array;
  private readonly left: number;
  private readonly top: number;
  private readonly bottom: number;
  private readonly width: number;
  /** Retard de la vague d'un bout à l'autre de la plage, en part de vague. */
  private readonly lag: Float32Array;
  /** Dentelle d'écume : un bruit fin qui se répète, de 0 à 1. */
  private readonly lace: Float32Array;
  private readonly canvas: HTMLCanvasElement;
  private readonly context: CanvasRenderingContext2D;
  private image: ImageData | null = null;
  private drawn = '';

  constructor(terrain: Terrain, private readonly shore: Shore) {
    this.left = -terrain.margin;
    this.width = terrain.width + terrain.margin * 2;
    const isNear = (x: number, y: number): boolean => {
      const distance = shore.at(x, y);
      return distance > -DRY_SIDE - 8 && distance < WET_SIDE + 8;
    };
    const rows = Array.from({ length: Math.ceil(terrain.height / 8) }, (_, row) => row * 8).filter((y) => {
      for (let x = 0; x < this.width; x += 8) if (isNear(this.left + x, y)) return true;
      return false;
    });
    this.top = Math.max(0, (rows[0] ?? 0) - 8);
    this.bottom = Math.min(terrain.height, (rows.at(-1) ?? 0) + 16);
    this.distances = new Int8Array(this.width * (this.bottom - this.top));
    for (let y = this.top, index = 0; y < this.bottom; y++) {
      for (let x = 0; x < this.width; x++, index++) this.distances[index] = Math.round(clamp(shore.at(this.left + x + 0.5, y + 0.5), -127, 127));
    }
    this.lag = Float32Array.from({ length: this.width }, (_, column) => {
      const x = this.left + column;
      return valueNoise(x / 230, 3.1) * 0.3 + valueNoise(x / 52, 9.4) * 0.07;
    });
    this.lace = laceTexture();
    [this.canvas, this.context] = createCanvas(1, 1);
  }

  draw(context: CanvasRenderingContext2D, camera: Camera, time: number): void {
    const view = camera.visibleArea();
    const left = Math.max(this.left, Math.floor(view.x));
    const top = Math.max(this.top, Math.floor(view.y));
    const width = Math.min(this.left + this.width, Math.ceil(view.x + view.width) + 1) - left;
    const height = Math.min(this.bottom, Math.ceil(view.y + view.height) + 1) - top;
    this.drawGlints(context, camera, time);
    if (width <= 0 || height <= 0) return;
    const tick = Math.floor(time * RATE);
    const drawn = [left, top, width, height, tick].join();
    if (drawn !== this.drawn) this.paint(left, top, width, height, tick / RATE);
    this.drawn = drawn;
    drawMirrored(context, camera, this.canvas, left, top, { isWide: true });
  }

  private paint(left: number, top: number, width: number, height: number, time: number): void {
    if (this.image?.width !== width || this.image.height !== height) {
      this.canvas.width = width;
      this.canvas.height = height;
      this.image = this.context.createImageData(width, height);
    }
    const { data } = this.image;
    data.fill(0);
    const waves = Array.from({ length: width }, (_, column) => this.waveAt(left + column, time));
    const put = (index: number, r: number, g: number, b: number, alpha: number): void => {
      data[index] = r;
      data[index + 1] = g;
      data[index + 2] = b;
      data[index + 3] = alpha;
    };
    for (let row = 0; row < height; row++) {
      const y = top + row;
      const line = (y - this.top) * this.width + left - this.left;
      for (let column = 0; column < width; column++) {
        const distance = this.distances[line + column]!;
        if (distance < -DRY_SIDE || distance > WET_SIDE) continue;
        const wave = waves[column]!;
        const index = (row * width + column) * 4;
        const lace = this.lace[(y % LACE) * LACE + ((left + column - this.left) % LACE)]!;
        if (distance < wave.front) {
          const wet = Math.max(wetness(distance, wave.reach, wave.age), wetness(distance, wave.lastReach, wave.age + 1));
          if (wet > 0) put(index, 146, 104, 74, wet * 78);
          continue;
        }
        const behind = distance - wave.front;
        if (behind < wave.foam || (behind < wave.foam + 11 && lace > 0.5 + behind * 0.045)) {
          put(index, 255, 255, 255, behind < wave.foam ? 238 : 150);
          continue;
        }
        if (distance < 0) {
          put(index, 178, 232, 232, 128);
          continue;
        }
        for (const { at, strength } of wave.crests) {
          const past = distance - at;
          if (past < -4 || past > 13) continue;
          const thickness = 1 + strength * 1.7;
          if (past < 0) put(index, 34, 116, 158, 46 * strength);
          else if (past < thickness) put(index, 255, 255, 255, 60 + 180 * strength);
          else if (lace > 1.02 - strength * 0.5 + past * 0.03) put(index, 255, 255, 255, 120 * strength);
          break;
        }
      }
    }
    this.context.putImageData(this.image, 0, 0);
  }

  /** Où en est la vague en cette colonne de la plage, et celles qui arrivent derrière. */
  private waveAt(x: number, time: number): { front: number; foam: number; age: number; reach: number; lastReach: number; crests: { at: number; strength: number }[] } {
    const turn = time / PERIOD + this.lag[x - this.left]! + 8;
    const count = Math.floor(turn);
    const age = turn - count;
    const [reach, lastReach] = [reachOf(x, count), reachOf(x, count - 1)];
    const back = clamp((age - TOP) / (BACK - TOP), 0, 1);
    const front = age < TOP ? -reach * Math.sin((age / TOP) * (Math.PI / 2)) : -reach * (1 - back * back * (3 - 2 * back));
    const crests = [1, 2, 3].map((rank) => {
      const at = (rank - age) * STRIDE + valueNoise(x / 19, (count + rank) * 2.3) * 3;
      const swell = clamp(0.62 + valueNoise(x / 58, (count + rank) * 3.7) * 1.1, 0, 1);
      return { at, strength: swell * clamp(1.15 - at / 118, 0, 1) };
    });
    return { front, foam: age < TOP ? 2.4 : lerp(2, 0.8, back), age, reach, lastReach, crests };
  }

  /** Éclats de soleil sur l'eau, là où elle est plus profonde. */
  private drawGlints(context: CanvasRenderingContext2D, camera: Camera, time: number): void {
    const view = camera.visibleArea();
    context.fillStyle = '#ffffff';
    for (let row = Math.floor(view.y / GLINT_Y); row * GLINT_Y < view.y + view.height; row++) {
      for (let col = Math.floor(view.x / GLINT_X); col * GLINT_X < view.x + view.width; col++) {
        const random = seededRandom(row * 4099 + col * 131);
        const age = time / lerp(1.4, 2.6, random()) + random();
        const spot = seededRandom(Math.floor(age) * 7919 + row * 613 + col);
        const [x, y] = [Math.round((col + spot()) * GLINT_X), Math.round((row + spot()) * GLINT_Y)];
        if (this.shore.at(x, y) < 26) continue;
        const shine = Math.sin((age % 1) * TAU * 0.5);
        const length = 1 + Math.round(shine * (2 + spot() * 4));
        const at = camera.toScreen({ x: x - Math.floor(length / 2), y });
        context.globalAlpha = 0.2 + shine * 0.5;
        context.fillRect(at.x, at.y, length * camera.zoom, camera.zoom);
      }
    }
    context.globalAlpha = 1;
  }
}

/** Un éclat par case de cette taille, en pixels. */
const GLINT_X = 44;
const GLINT_Y = 26;

/** Jusqu'où cette vague monte sur le sable, en pixels. */
const reachOf = (x: number, wave: number): number => 10 + valueNoise(x / 76, wave * 5.3) * 6 + valueNoise(x / 15, wave * 1.7) * 1.6;

/** Ce qui reste d'eau dans le sable, de 0 à 1, `age` vagues après la montée de celle qui l'a mouillé. */
function wetness(distance: number, reach: number, age: number): number {
  // Tant qu'elle monte, elle n'a encore rien mouillé au-dessus d'elle.
  if (distance < -reach || age < TOP) return 0;
  const left = lerp(TOP, BACK, clamp(1 + distance / reach, 0, 1));
  return clamp(1 - ((age - left) * PERIOD) / DRYING, 0, 1);
}

function laceTexture(): Float32Array {
  const random = seededRandom(77);
  const grid = (cells: number): ((x: number, y: number) => number) => {
    const values = Array.from({ length: cells * cells }, random);
    const at = (x: number, y: number): number => values[(y % cells) * cells + (x % cells)]!;
    return (x, y) => {
      const [u, v] = [(x / LACE) * cells, (y / LACE) * cells];
      const [col, row] = [Math.floor(u), Math.floor(v)];
      return lerp(lerp(at(col, row), at(col + 1, row), u - col), lerp(at(col, row + 1), at(col + 1, row + 1), u - col), v - row);
    };
  };
  const [broad, fine] = [grid(12), grid(26)];
  return Float32Array.from({ length: LACE * LACE }, (_, i) => clamp(0.5 + (broad(i % LACE, Math.floor(i / LACE)) - 0.5) * 0.9 + (fine(i % LACE, Math.floor(i / LACE)) - 0.5) * 0.9, 0, 1));
}
