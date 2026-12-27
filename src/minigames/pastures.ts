import { createCanvas } from '../assets/pixels';
import { chance, clamp, distance, pick, randomBetween, valueNoise } from '../core/math';
import type { Point } from '../core/types';

/** Le pré : `x` part du milieu, `y` du haut de l'écran ; la clôture et son entrée sont en haut. */
export interface Ground {
  half: number;
  fence: number;
  height: number;
  /** Jusqu'où le troupeau vient brouter. */
  deep: number;
}
export interface Obstacle extends Point {
  id: string;
  cell: number;
  /** Assez haut pour cacher un Wattouat : il s'efface quand il y en a un derrière. */
  isTall: boolean;
}
interface Solid extends Point {
  rx: number;
  ry: number;
}
type Kind = 'rocks' | 'brook' | 'pond' | 'walls' | 'woods' | 'hay';

const PASTURES: Record<Kind, { name: string; advice: string }> = {
  rocks: { name: 'L’éboulis', advice: 'Contournez les rochers : personne ne passe à travers' },
  brook: { name: 'Le ruisseau', advice: 'L’eau les arrête : faites-les passer par un pont' },
  pond: { name: 'L’étang', advice: 'Choisissez une rive et faites le tour de l’étang' },
  walls: { name: 'Les vieux murets', advice: 'Cherchez les brèches dans les murets' },
  woods: { name: 'La sapinière', advice: 'Faufilez-vous entre les troncs' },
  hay: { name: 'Les foins', advice: 'Remontez les allées entre les balles de foin' },
};
/** Emprise au sol de chaque obstacle : demi-largeur et demi-profondeur. */
const FOOT: Record<string, readonly [number, number]> = { alp_boulders: [52, 15], alp_rock_big: [29, 11], alp_rock_flat: [25, 9], alp_rock_small: [14, 6], alp_drystone: [17, 7], pine: [9, 5], stump: [14, 6], log: [24, 9], hay_bale: [23, 11], herd_roll: [21, 11], herd_roll_front: [16, 11], reeds: [0, 0] };
/** Place que prend une bête autour de ses pieds. */
const BODY = { x: 7, y: 5 } as const;
const CELL = 8;
const FAR = 1e9;
/** Détours essayés quand la voie est bouchée. */
const TURNS = [0, 0.4, 0.8, 1.2, 1.5] as const;
const STEPS = [[1, 0, 2], [-1, 0, 2], [0, 1, 2], [0, -1, 2], [1, 1, 3], [1, -1, 3], [-1, 1, 3], [-1, -1, 3]] as const;
const BRIDGE = 24;
/** Dans une fenêtre très basse, seuls les prés sans grande barrière laissent assez de place. */
const SHORT = 175;
const COMPACT: readonly Kind[] = ['rocks', 'woods', 'hay'];

type Rgb = readonly [number, number, number];
const ramp = (colors: string): readonly Rgb[] => colors.split(' ').map((hex) => [parseInt(hex.slice(1, 3), 16), parseInt(hex.slice(3, 5), 16), parseInt(hex.slice(5, 7), 16)]);
const WATER = ramp('#2f78b8 #3b8cca #4094d1 #469cd8 #7cc6ec #d6f2fb');
const BANK = ramp('#3d2a38 #6a4a42 #8f6a50 #b08a62');
const TURF = ramp('#3f7a4a #5b9a55');

let last: Kind | null = null;

/** Un des six prés, tiré au sort, jamais deux fois le même de suite : ses obstacles, ce qui bloque, et le chemin pour en faire le tour. */
export class Pasture {
  readonly name: string;
  readonly advice: string;
  readonly obstacles: Obstacle[] = [];
  readonly bridges: Point[] = [];
  /** Les nageurs de l'étang en font le tour. */
  readonly pool: Solid | null = null;
  private readonly solids: Solid[] = [];
  private readonly columns: number;
  private readonly rows: number;
  private readonly open: Uint8Array;
  private readonly homeward: Int32Array;
  private towards: { cell: number; field: Int32Array } | null = null;
  private readonly shift = randomBetween(0, 400);
  /** Milieu du ruisseau, s'il y en a un. */
  private readonly stream: number | null = null;

  constructor(private readonly land: Ground) {
    const { half, fence, height, deep } = land;
    const kinds = deep - fence < SHORT ? COMPACT : (Object.keys(PASTURES) as Kind[]);
    const kind = pick(kinds.filter((one) => one !== last))!;
    last = kind;
    ({ name: this.name, advice: this.advice } = PASTURES[kind]);
    const side = pick([-1, 1] as const)!;
    const isWide = half > 160;
    const isLong = deep - fence > 230;
    const middle = fence + (deep - fence) * 0.52;
    if (kind === 'rocks') this.scree(isWide);
    if (kind === 'brook') {
      this.stream = middle + 2;
      for (const way of [-1, 1]) this.bridges.push({ x: Math.round(way * half * 0.48 + randomBetween(-0.08, 0.08) * half), y: 0 });
      for (const bridge of this.bridges) bridge.y = Math.round(this.current(bridge.x));
      this.add('alp_rock_small', -side * half * 0.05, middle - 34);
      this.add('alp_rock_flat', side * half * 0.05, middle + 58);
    }
    if (kind === 'pond') {
      this.pool = { x: side * half * 0.06, y: middle + 8, rx: half * (isWide ? 0.44 : 0.42), ry: isWide ? 36 : 44 };
      this.add('alp_rock_flat', -side * half * 0.74, fence + (deep - fence) * 0.3);
      if (isWide) this.add('alp_rock_big', side * half * 0.8, deep - 20);
    }
    if (kind === 'walls') {
      const gap = isWide ? 40 : 33;
      const rows = isWide ? [[-0.6 * side, 0.34 * side], [0.66 * side, -0.1 * side]] : [[-0.42 * side], [0.42 * side], [-0.42 * side]];
      if (!isLong && rows.length > 2) rows.pop();
      rows.forEach((gaps, row) => {
        const y = Math.round(fence + (deep - fence) * (isLong && rows.length > 2 ? 0.29 + row * 0.25 : row === 0 ? 0.36 : 0.72));
        for (let x = -half - 8; x <= half + 8; x += 33) if (!gaps.some((at) => Math.abs(x - at! * half) < gap + 12)) this.add('alp_drystone', x + randomBetween(-1, 1), y);
      });
    }
    if (kind === 'woods') {
      const across = isWide ? 6 : 3;
      for (let row = 0; row < (isLong ? 4 : 3); row++) for (let i = 0; i < across; i++) {
        const x = ((i + (row % 2 ? 0.78 : 0.28) - across / 2) / across) * 2 * half + randomBetween(-9, 9);
        const y = fence + (deep - fence) * (0.36 + row * (isLong ? 0.19 : 0.24)) + randomBetween(-7, 7);
        if (Math.abs(x) < half - 10 && !(row === 0 && Math.abs(x) < 34)) this.add(chance(0.22) ? pick(['stump', 'log'])! : 'pine', x, y, Math.floor(randomBetween(0, 4)));
      }
    }
    if (kind === 'hay') {
      const lanes = isWide ? 5 : 3;
      const rows = isLong ? 5 : 3;
      for (let i = 1; i < lanes; i++) {
        const x = ((i / lanes) * 2 - 1) * half;
        const skipped = Math.floor(randomBetween(0, rows));
        for (let row = 0; row < rows; row++) if (row !== skipped) this.add(pick(['herd_roll', 'herd_roll_front', 'herd_roll_front', 'hay_bale'])!, x + randomBetween(-5, 5), fence + (deep - fence) * (isLong ? 0.3 : 0.4) + row * 33 + (i % 2) * 16);
      }
    }
    if (this.pool) this.plant();

    this.columns = Math.ceil((half * 2) / CELL) + 1;
    this.rows = Math.ceil((height + 70 - fence) / CELL) + 1;
    this.open = new Uint8Array(this.columns * this.rows);
    for (let cell = 0; cell < this.open.length; cell++) {
      const { x, y } = this.centre(cell);
      this.open[cell] = this.isFree(x, y) ? 1 : 0;
    }
    this.homeward = this.spread(this.cellOf({ x: 0, y: fence + 6 }));
  }

  // ── Ce qui bloque ──────────────────────────────────────────────────────────

  private add(id: string, x: number, y: number, cell = 0): void {
    this.obstacles.push({ id, x: Math.round(x), y: Math.round(y), cell, isTall: id === 'pine' });
    const [rx, ry] = FOOT[id]!;
    // Les pieds de l'image sont au bord avant de l'objet.
    if (rx > 0) this.solids.push({ x: Math.round(x), y: Math.round(y) - ry, rx, ry });
  }

  private scree(isWide: boolean): void {
    const { half, fence, deep } = this.land;
    const wanted = isWide ? ['alp_boulders', 'alp_boulders', 'alp_rock_big', 'alp_rock_big', 'alp_rock_big', 'alp_rock_flat', 'alp_rock_flat', 'alp_rock_small', 'alp_rock_small'] : ['alp_boulders', 'alp_rock_big', 'alp_rock_flat', 'alp_rock_small', 'alp_rock_small'];
    for (const id of wanted) for (let tries = 0; tries < 60; tries++) {
      const [x, y] = [randomBetween(-half + 20, half - 20), randomBetween(fence + 66, deep + 4)];
      const [rx, ry] = FOOT[id]!;
      if (Math.abs(x) < 34 + rx && y < fence + 96) continue;
      // Il reste toujours la place de passer à deux de front.
      if (this.solids.some((other) => Math.abs(other.x - x) < other.rx + rx + 34 && Math.abs(other.y - y) < other.ry + ry + 24)) continue;
      this.add(id, x, y);
      break;
    }
  }

  /** Roseaux autour de l'étang. */
  private plant(): void {
    const { x, y, rx, ry } = this.pool!;
    for (const [angle, cell] of [[2.5, 0], [2.85, 1], [0.35, 1], [-2.6, 0], [-0.4, 1]] as const) this.obstacles.push({ id: 'reeds', x: Math.round(x + Math.cos(angle) * rx * 0.97), y: Math.round(y + Math.sin(angle) * ry * 0.97 + 5), cell, isTall: false });
  }

  private current(x: number): number {
    return this.stream! + valueNoise((x + this.shift) / 58, 3) * 13;
  }

  isWet(x: number, y: number): boolean {
    if (this.stream !== null) return Math.abs(y - this.current(x)) < 15 + valueNoise((x + this.shift) / 24, 40) * 3;
    if (!this.pool) return false;
    const { pool } = this;
    return Math.hypot((x - pool.x) / pool.rx, (y - pool.y) / pool.ry) < 1 + valueNoise((x + this.shift) / 34, y / 26) * 0.14;
  }

  isFree(x: number, y: number): boolean {
    for (const solid of this.solids) if (((x - solid.x) / (solid.rx + BODY.x)) ** 2 + ((y - solid.y) / (solid.ry + BODY.y)) ** 2 < 1) return false;
    if (this.stream === null && !this.pool) return true;
    if (this.bridges.some((bridge) => Math.abs(x - bridge.x) < BRIDGE && Math.abs(y - bridge.y) < 32)) return true;
    return !(this.isWet(x - BODY.x, y) || this.isWet(x + BODY.x, y) || this.isWet(x, y - BODY.y) || this.isWet(x, y + 2));
  }

  isClear(from: Point, to: Point): boolean {
    const steps = Math.ceil(distance(from, to) / 4);
    for (let i = 1; i <= steps; i++) if (!this.isFree(from.x + ((to.x - from.x) * i) / steps, from.y + ((to.y - from.y) * i) / steps)) return false;
    return true;
  }

  /** Avance, en longeant ce qui gêne ; entre deux détours, celui qui va vers `lean`. */
  glide(body: Point, dx: number, dy: number, lean?: Point): void {
    const step = Math.hypot(dx, dy);
    if (step === 0) return;
    if (!this.isFree(body.x, body.y)) {
      const out = this.nearest(body);
      const gap = distance(body, out) || 1;
      body.x += ((out.x - body.x) / gap) * Math.max(step, 0.6);
      body.y += ((out.y - body.y) / gap) * Math.max(step, 0.6);
      return;
    }
    const heading = Math.atan2(dy, dx);
    const first = lean && dx * lean.y - dy * lean.x < 0 ? -1 : 1;
    for (const turn of TURNS) for (const way of turn === 0 ? [1] : [first, -first]) {
      const angle = heading + turn * way;
      // Un peu ralenti en longeant, sans jamais s'arrêter net.
      const stride = step * (1 - turn * 0.3);
      const [x, y] = [body.x + Math.cos(angle) * stride, body.y + Math.sin(angle) * stride];
      if (!this.isFree(x, y)) continue;
      body.x = x;
      body.y = y;
      return;
    }
  }

  // ── Trouver son chemin ─────────────────────────────────────────────────────

  private cellOf({ x, y }: Point): number {
    const [column, row] = [clamp(Math.round((x + this.land.half) / CELL), 0, this.columns - 1), clamp(Math.round((y - this.land.fence) / CELL), 0, this.rows - 1)];
    return row * this.columns + column;
  }

  private centre(cell: number): Point {
    return { x: (cell % this.columns) * CELL - this.land.half, y: Math.floor(cell / this.columns) * CELL + this.land.fence };
  }

  /** Le point libre le plus proche. */
  nearest(point: Point): Point {
    if (this.isFree(point.x, point.y)) return point;
    let [best, reach] = [point, FAR];
    for (let cell = 0; cell < this.open.length; cell++) {
      if (!this.open[cell]) continue;
      const at = this.centre(cell);
      const gap = distance(at, point);
      if (gap < reach) [best, reach] = [at, gap];
    }
    return best;
  }

  /** Distance de chaque case jusqu'à `goal`, obstacles contournés. */
  private spread(goal: number): Int32Array {
    const { columns, rows, open } = this;
    const field = new Int32Array(open.length).fill(FAR);
    field[goal] = 0;
    let front = [goal];
    while (front.length > 0) {
      const next: number[] = [];
      for (const cell of front) for (const [dx, dy, cost] of STEPS) {
        const [column, row] = [(cell % columns) + dx, Math.floor(cell / columns) + dy];
        if (column < 0 || row < 0 || column >= columns || row >= rows) continue;
        const at = row * columns + column;
        const length = field[cell]! + cost;
        if (!open[at] || length >= field[at]!) continue;
        field[at] = length;
        next.push(at);
      }
      front = next;
    }
    return field;
  }

  /** Le point le plus lointain du chemin que l'on voit d'ici : on coupe les virages. */
  private along(field: Int32Array, from: Point): Point | null {
    let cell = this.cellOf(from);
    let seen: Point | null = null;
    for (let i = 0; i < 26 && field[cell]! > 0; i++) {
      let next = cell;
      for (const [dx, dy] of STEPS) {
        const at = cell + dy * this.columns + dx;
        const column = (cell % this.columns) + dx;
        if (column >= 0 && column < this.columns && at >= 0 && at < field.length && field[at]! < field[next]!) next = at;
      }
      if (next === cell) break;
      cell = next;
      const at = this.centre(cell);
      if (i > 0 && !this.isClear(from, at)) break;
      seen = at;
    }
    return seen;
  }

  /** Où marcher tout de suite pour aller de `from` à `to`. */
  route(from: Point, to: Point): Point {
    if (this.isClear(from, to)) return to;
    const cell = this.cellOf(to);
    if (this.towards?.cell !== cell) this.towards = { cell, field: this.spread(cell) };
    return this.along(this.towards.field, from) ?? to;
  }

  /** Direction de l'enclos en contournant les obstacles, de longueur 1. */
  home(from: Point): Point {
    const { fence } = this.land;
    const goal = this.along(this.homeward, from) ?? { x: 0, y: fence - 10 };
    const gap = distance(from, goal) || 1;
    return { x: (goal.x - from.x) / gap, y: (goal.y - from.y) / gap };
  }

  // ── L'eau ──────────────────────────────────────────────────────────────────

  /** Le ruisseau ou l'étang vus d'un peu au-dessus : la berge du fond tombe dans l'eau, l'herbe borde celle de devant. */
  paintWater(width: number, height: number): HTMLCanvasElement | null {
    if (this.stream === null && !this.pool) return null;
    const [canvas, context] = createCanvas(width, height);
    const image = context.createImageData(canvas.width, canvas.height);
    const { fence } = this.land;
    for (let column = 0; column < canvas.width; column++) {
      const x = column - width / 2;
      let since = 99;
      for (let y = Math.round(fence) + 20; y < canvas.height; y++) {
        const isIn = this.isWet(x, y);
        since = isIn ? since + 1 : -1;
        const color = isIn ? this.waterAt(x, y, since) : this.shoreOf(x, y);
        if (!color) continue;
        const i = (y * canvas.width + column) * 4;
        [image.data[i], image.data[i + 1], image.data[i + 2]] = color;
        image.data[i + 3] = 255;
      }
    }
    context.putImageData(image, 0, 0);
    return canvas;
  }

  private shoreOf(x: number, y: number): Rgb | null {
    if (this.isWet(x, y + 1)) return TURF[0]!;
    if (this.isWet(x, y + 2) || this.isWet(x - 1, y) || this.isWet(x + 1, y)) return TURF[1]!;
    // De ce côté-ci, un peu de terre humide, mangée par l'herbe.
    if (this.isWet(x, y - 1)) return BANK[1]!;
    return this.isWet(x, y - 3 - Math.round(valueNoise(x / 5, 8) * 1.6)) ? BANK[3]! : null;
  }

  private waterAt(x: number, y: number, since: number): Rgb {
    const drip = Math.round(valueNoise(x / 4, 12) * 1.4);
    if (since < 5 + drip) return BANK[since < 1 ? 0 : since > 3 + drip ? 0 : valueNoise(x / 3, y / 2) > 0.1 ? 2 : 1]!;
    if (since < 7 + drip) return WATER[5]!;
    if (since < 11 + drip) return WATER[0]!;
    if (!this.isWet(x, y + 2) || !this.isWet(x - 2, y) || !this.isWet(x + 2, y)) return WATER[4]!;
    const ripple = valueNoise(x / 9 + this.shift, y / 1.7);
    if (ripple > 0.52) return WATER[ripple > 0.68 ? 5 : 4]!;
    const deep = valueNoise(x / 26, y / 13 + 60);
    return WATER[deep > 0.3 ? 3 : deep < -0.3 ? 1 : 2]!;
  }
}
