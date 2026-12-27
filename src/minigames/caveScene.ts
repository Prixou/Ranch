import { createCanvas } from '../assets/pixels';
import { clamp, valueNoise } from '../core/math';
import type { Point } from '../core/types';
import { hash, type Rgb } from './slideScene';
import type { Stage } from './stage';

const ramp = (colors: string): readonly Rgb[] => colors.split(' ').map((hex) => [parseInt(hex.slice(1, 3), 16), parseInt(hex.slice(3, 5), 16), parseInt(hex.slice(5, 7), 16)]);
const FLOOR = ramp('#4a3f74 #574b84 #655893 #7568a2 #877ab2 #a196c6 #c4bbde');
const WALL = ramp('#251b42 #372a59 #4b3e74 #61538d #7a6ca6 #998dc0 #c9c0e2');
const TOP = ramp('#150e29 #1b1334 #221940 #2b2050');

/** Une salle ou une galerie : tout ce qui est à moins de `r` du segment. */
export interface Hollow {
  ax: number;
  ay: number;
  bx: number;
  by: number;
  r: number;
}

/** Côté d'un morceau de grotte, peint d'un coup, et hauteur des parois que l'on voit. */
const CHUNK = 64;
const FACE = 30;

/** Une grotte creusée dans la roche, vue d'un peu au-dessus et peinte point par point, morceau par morceau. */
export class CaveScene {
  private readonly chunks = new Map<string, HTMLCanvasElement>();

  constructor(private readonly hollows: readonly Hollow[]) {}

  /** Distance à la paroi : négative là où l'on marche. */
  distance(x: number, y: number, near: readonly Hollow[] = this.hollows): number {
    let best = 60;
    for (const { ax, ay, bx, by, r } of near) {
      const [dx, dy] = [bx - ax, by - ay];
      const long = dx * dx + dy * dy;
      const t = long > 0 ? clamp(((x - ax) * dx + (y - ay) * dy) / long, 0, 1) : 0;
      best = Math.min(best, Math.hypot(x - ax - dx * t, (y - ay - dy * t) * 1.12) - r);
    }
    return best + valueNoise(x / 27, y / 23) * 8 + valueNoise(x / 9, y / 8 + 40) * 2.6;
  }

  /** `left`, `top` : le point de la grotte au coin de l'écran. */
  draw(stage: Stage, left: number, top: number): void {
    for (let cy = Math.floor(top / CHUNK); cy * CHUNK < top + stage.height; cy++) for (let cx = Math.floor(left / CHUNK); cx * CHUNK < left + stage.width; cx++) stage.slice(this.chunk(cx, cy), { x: 0, y: 0, width: CHUNK, height: CHUNK }, cx * CHUNK - left, cy * CHUNK - top);
  }

  /** Peint d'avance un morceau encore à venir, pour que rien ne saccade. */
  prepare(left: number, top: number, width: number, height: number): void {
    for (let cy = Math.floor(top / CHUNK) - 1; cy * CHUNK < top + height + CHUNK; cy++) for (let cx = Math.floor(left / CHUNK) - 1; cx * CHUNK < left + width + CHUNK; cx++) if (!this.chunks.has(`${cx},${cy}`)) return void this.chunk(cx, cy);
  }

  private chunk(cx: number, cy: number): HTMLCanvasElement {
    const key = `${cx},${cy}`;
    let made = this.chunks.get(key);
    if (!made) this.chunks.set(key, (made = this.paint(cx * CHUNK, cy * CHUNK)));
    return made;
  }

  private paint(left: number, top: number): HTMLCanvasElement {
    const [canvas, context] = createCanvas(CHUNK, CHUNK);
    const image = context.createImageData(CHUNK, CHUNK);
    const reach = CHUNK + FACE + 70;
    const near = this.hollows.filter(({ ax, ay, bx, by, r }) => Math.min(ax, bx) - r < left + reach && Math.max(ax, bx) + r > left - 70 && Math.min(ay, by) - r < top + reach && Math.max(ay, by) + r > top - 70);
    for (let column = 0; column < CHUNK; column++) {
      const x = left + column;
      // De bas en haut : on sait ainsi à quelle hauteur de paroi l'on est.
      let above = FACE + 1;
      let since = 0;
      for (let row = CHUNK + FACE; row >= 0; row--) {
        const y = top + row;
        const d = this.distance(x, y, near);
        const isFloor = d < 0;
        above = isFloor ? 0 : above + 1;
        since = isFloor ? since + 1 : 0;
        if (row >= CHUNK) continue;
        const color = isFloor ? floor(x, y, d) : above <= FACE ? face(x, y, above) : roof(x, y, above, d);
        const i = (row * CHUNK + column) * 4;
        image.data[i] = color[0];
        image.data[i + 1] = color[1];
        image.data[i + 2] = color[2];
        image.data[i + 3] = 255;
      }
    }
    context.putImageData(image, 0, 0);
    return canvas;
  }
}

function floor(x: number, y: number, d: number): Rgb {
  // Des galets et des creux ; l'ombre s'amasse au pied des parois.
  const row = Math.floor(y / 17);
  const slide = x + hash(row, 91) * 60;
  const cell = Math.floor(slide / 19);
  const seed = hash(cell, row);
  if (seed > 0.8 && d < -8) {
    const wide = 1.9 + hash(cell + 7, row) * 2.2;
    const [u, v] = [(slide - cell * 19 - 5 - hash(cell, row + 31) * 9) / wide, (y - row * 17 - 4 - hash(cell + 13, row) * 9) / (wide * 0.72)];
    const r = u * u + v * v;
    if (r < 1) return FLOOR[v < -0.2 && u < 0.3 ? 6 : v > 0.4 ? 2 : 5]!;
    if (r < 1.9 && v > 0) return FLOOR[0]!;
  }
  const soft = valueNoise(x / 30, y / 20) * 1.1 + valueNoise(x / 10, y / 7 + 12) * 0.7 + valueNoise(x / 2.4, y / 2) * 0.4;
  return FLOOR[clamp(Math.round(2.7 + soft + (d > -5 ? -2 : d > -11 ? -1 : 0)), 0, 5)]!;
}

/** La paroi, de son pied à son bord : des feuillets de roche. */
function face(x: number, y: number, above: number): Rgb {
  if (above > FACE - 2) return WALL[6]!;
  if (above > FACE - 5 - valueNoise(x / 5, 3) * 2) return WALL[5]!;
  const fold = valueNoise(x / 6.5, y / 30) * 1.7 + valueNoise(x / 2.6, y / 7) * 0.7;
  const ledge = (above + valueNoise(x / 14, 8) * 4 + 30) % 11 < 1.6 ? -1.3 : 0;
  return WALL[clamp(Math.round(2.4 + fold + ledge + above / FACE - (above < 4 ? 1.4 : 0)), 0, 5)]!;
}

/** Le dessus de la roche, sombre : on n'y va pas. */
function roof(x: number, y: number, above: number, d: number): Rgb {
  if (above < FACE + 6 || d < 5) return TOP[3]!;
  return TOP[clamp(Math.round(1.2 + valueNoise(x / 19, y / 15) * 1.2 + valueNoise(x / 5, y / 4) * 0.5), 0, 2)]!;
}

/** Une lumière : ce qu'elle éclaire autour d'elle. */
export interface Light extends Point {
  r: number;
}

/** Le noir, percé par des lumières rondes aux bords tramés. */
export class Darkness {
  private readonly canvas: HTMLCanvasElement;
  private readonly context: CanvasRenderingContext2D;
  private readonly halos = new Map<number, HTMLCanvasElement>();

  constructor(private readonly color = '9 6 26', private readonly depth = 0.94) {
    [this.canvas, this.context] = createCanvas(1, 1);
  }

  draw(stage: Stage, lights: readonly Light[], depth = this.depth): void {
    const { canvas, context } = this;
    const [width, height] = [Math.ceil(stage.width) + 1, Math.ceil(stage.height) + 1];
    if (canvas.width !== width) canvas.width = width;
    if (canvas.height !== height) canvas.height = height;
    context.globalCompositeOperation = 'copy';
    context.fillStyle = `rgb(${this.color} / ${depth})`;
    context.fillRect(0, 0, width, height);
    context.globalCompositeOperation = 'destination-out';
    for (const { x, y, r } of lights) {
      if (r < 4 || x < -r || y < -r || x > width + r || y > height + r) continue;
      const halo = this.halo(Math.round(r / 2) * 2);
      context.drawImage(halo, Math.round(x - halo.width / 2), Math.round(y - halo.height / 2));
    }
    stage.slice(canvas, { x: 0, y: 0, width, height }, 0, 0);
  }

  /** La lueur dorée d'une flamme, posée par-dessus la scène. */
  warm(stage: Stage, { x, y, r }: Light): void {
    const halo = this.halo(Math.round(r / 2) * 2, [255, 168, 70], [0, 14, 26, 40, 52]);
    stage.slice(halo, { x: 0, y: 0, width: halo.width, height: halo.height }, x - halo.width / 2, y - halo.height / 2);
  }

  private halo(r: number, [red, green, blue]: Rgb = [0, 0, 0], steps: readonly number[] = [0, 70, 140, 205, 255]): HTMLCanvasElement {
    const key = red + r;
    let made = this.halos.get(key);
    if (made) return made;
    const [w, h] = [r * 2, Math.round(r * 1.7)];
    const [canvas, context] = createCanvas(w, h);
    const image = context.createImageData(w, h);
    const dots = [0.06, 0.56, 0.81, 0.31];
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const d = Math.hypot((x + 0.5 - r) / r, (y + 0.5 - h / 2) / (h / 2));
      const band = clamp((1 - d) * 7, 0, 4);
      const level = Math.min(4, Math.floor(band) + (band % 1 > dots[(x % 2) + (y % 2) * 2]! ? 1 : 0));
      image.data.set([red, green, blue, steps[level]!], (y * w + x) * 4);
    }
    context.putImageData(image, 0, 0);
    this.halos.set(key, (made = canvas));
    return made;
  }
}
