import { createCanvas } from '../assets/pixels';
import { clamp, lerp } from '../core/math';

/** Largeur du motif de la vague, qui se répète sans raccord. */
export const TILE = 384;
/** Images de l'animation : l'eau remonte le long de la vague. */
export const FRAMES = 8;
/** Place laissée au-dessus de la crête pour l'écume. */
export const HEADROOM = 18;

type Rgb = readonly [number, number, number];
type Paint = Rgb | readonly [number, number, number, number];
const rgb = (hex: string): Rgb => [parseInt(hex.slice(1, 3), 16), parseInt(hex.slice(3, 5), 16), parseInt(hex.slice(5, 7), 16)];
const ramp = (colors: string): readonly Rgb[] => colors.split(' ').map(rgb);

/** Du creux profond à la lèvre que le soleil traverse. */
const WATER = ramp('#143f7c #17549a #1b6db4 #2188c8 #2fa6d4 #4dc3d6 #7fdcd8 #bdf2e2');
const FOAM = ramp('#7dbfdf #b3dfee #dff4fa #ffffff');
const SEA = ramp('#1f6fb0 #2a82c1 #3a97cf #55aeda #7cc6e5 #a9def0');
const INK = rgb('#1d5a92');

const TAU = Math.PI * 2;
/** Ondulation qui se referme sur elle-même au bout de `span` pixels. */
const waves = (x: number, y: number, terms: readonly (readonly [number, number, number])[], span: number): number =>
  terms.reduce((sum, [turns, tilt, phase]) => sum + Math.sin((x / span) * TAU * turns + y * tilt + phase), 0) / terms.length;

const SHEEN = [[9, 0, 0.4], [17, 0, 2.1], [29, 0, 4.4], [41, 0, 1.2]] as const;
const DRIP = [[3, 0, 1.7], [8, 0, 0.3], [13, 0, 3.9]] as const;

function paint(width: number, height: number, colorAt: (x: number, y: number) => Paint | null): HTMLCanvasElement {
  const [canvas, context] = createCanvas(width, height);
  const image = context.createImageData(canvas.width, canvas.height);
  for (let y = 0; y < canvas.height; y++) for (let x = 0; x < canvas.width; x++) {
    const color = colorAt(x, y);
    if (!color) continue;
    const i = (y * canvas.width + x) * 4;
    image.data[i] = color[0];
    image.data[i + 1] = color[1];
    image.data[i + 2] = color[2];
    image.data[i + 3] = color[3] ?? 255;
  }
  context.putImageData(image, 0, 0);
  return canvas;
}

/** Boules d'écume serrées les unes contre les autres, éclairées d'en haut à gauche : la dernière qui couvre le point est devant. */
interface Puff { x: number; y: number; radius: number }
function foamAt(x: number, y: number, puffs: readonly Puff[]): number | null {
  for (let i = puffs.length - 1; i >= 0; i--) {
    const { x: cx, y: cy, radius } = puffs[i]!;
    const [u, v] = [(x + 0.5 - cx) / radius, (y + 0.5 - cy) / (radius * 0.86)];
    const d = u * u + v * v;
    if (d < 1) return clamp(Math.round(2.3 - v * 1.7 - u * 0.9 - (d > 0.7 && u + v > 0 ? 0.7 : 0)), 0, 3);
  }
  return null;
}

/** Les mêmes, en file tout le long du motif : `at` donne la hauteur, `size` les rayons. */
const garland = (step: number, at: number, [small, spread]: readonly [number, number], turn: number): Puff[] =>
  Array.from({ length: Math.round(TILE / step) + 2 }, (_, i) => {
    const seed = (((i - 1) * 7919) % Math.round(TILE / step) + Math.round(TILE / step)) % Math.round(TILE / step);
    return { x: (i - 1) * step + (seed % 5), y: at + ((seed * 3) % 5) - 2 + Math.sin(turn * TAU + seed) * 1.1, radius: small + ((seed * 13) % 7) / 6 * spread };
  });

/** Dentelle d'écume, qui se répète dans les deux sens : la distance de chaque point aux mailles d'un filet. */
const NET = { width: TILE, height: 48, columns: 16, rows: 4 } as const;
const net = (() => {
  const { width, height, columns, rows } = NET;
  const seat = (i: number, j: number): [number, number] => {
    const seed = Math.sin((((i % columns) + columns) % columns) * 127.1 + (((j % rows) + rows) % rows) * 311.7) * 43758.5453;
    const [a, b] = [seed - Math.floor(seed), seed * 7.3 - Math.floor(seed * 7.3)];
    return [(i + 0.12 + a * 0.76) * (width / columns), (j + 0.12 + b * 0.76) * (height / rows)];
  };
  return Float32Array.from({ length: width * height }, (_, k) => {
    const [x, y] = [k % width, Math.floor(k / width)];
    const [i, j] = [Math.floor(x / (width / columns)), Math.floor(y / (height / rows))];
    let [first, second] = [Infinity, Infinity];
    for (let di = -2; di <= 2; di++) for (let dj = -2; dj <= 2; dj++) {
      const [cx, cy] = seat(i + di, j + dj);
      const d = Math.hypot((x - cx) / 2, y - cy);
      if (d < first) [first, second] = [d, first];
      else if (d < second) second = d;
    }
    return second - first;
  });
})();
const netAt = (x: number, y: number): number => net[(((Math.floor(y) % NET.height) + NET.height) % NET.height) * NET.width + (((Math.floor(x) % NET.width) + NET.width) % NET.width)]!;

/** Une ondulation calculée d'avance pour chaque pixel de large. */
const table = (terms: readonly (readonly [number, number, number])[]): Float32Array => Float32Array.from({ length: TILE }, (_, x) => waves(x, 0, terms, TILE));

/** Une image de la vague : une lèvre épaisse qui surplombe, son ombre, l'eau que le soleil traverse, puis le creux et sa dentelle d'écume. */
function face(height: number, frame: number, [sheens, drips]: readonly Float32Array[]): HTMLCanvasElement {
  const tall = height - HEADROOM;
  const turn = frame / FRAMES;
  const caps = garland(9, HEADROOM - 5, [4, 4.6], turn);
  // Où finit la lèvre, colonne par colonne : un feston qui retombe plus ou moins bas.
  const hems = Float32Array.from({ length: TILE }, (_, x) => {
    const drip = drips![x]!;
    return 13 + drip * 8 + Math.abs(Math.sin((x / TILE) * Math.PI * 23 + drip * 2)) * 3.4 + Math.sin(turn * TAU + drip * 7) * 1.4;
  });
  return paint(TILE, height, (x, y) => {
    const below = y - HEADROOM;
    if (below < 6) {
      const foam = foamAt(x, y, caps);
      if (foam !== null) return FOAM[foam]!;
      if (foamAt(x, y + 1, caps) !== null) return INK;
      if (below < -5) return null;
    }
    const hem = hems[x]!;
    if (below < hem) {
      // La lèvre est un gros boudin d'eau : claire où elle bombe, bordée de mousse où elle se déchire.
      if (below > hem - 3.2) return FOAM[below > hem - 1.4 ? 1 : 3]!;
      const round = (below + 6) / (hem + 6);
      const streak = sheens![(x + Math.floor(below * 0.3)) % TILE]!;
      if (streak > 0.3 && round > 0.3) return FOAM[round > 0.6 ? 2 : 1]!;
      return WATER[clamp(Math.round(7.4 - Math.abs(round - 0.3) * 4.4 + streak * 1.2), 3, 7)]!;
    }
    const v = clamp((below - 8) / (tall - 8), 0, 1);
    // Le fil de l'eau : horizontal en bas, debout à la crête.
    const flow = Math.floor(x + 170 * v * v) % TILE;
    const sheen = sheens![flow]!;
    // L'écume que la vague aspire vers le haut s'étire et se déchire.
    const mesh = netAt(x + 170 * v * v, (v ** 0.8) * tall * 0.95 + turn * NET.height);
    const lace = clamp((v - 0.34) * 2.6, 0, 1) * 1.5 + sheen * 0.9 - 0.35;
    if (mesh < lace) return v > 0.7 ? FOAM[mesh < lace * 0.5 ? 2 : 1]! : WATER[mesh < lace * 0.5 ? 7 : 6]!;
    const shade = clamp((below - hem) / 13, 0, 1);
    const light = v < 0.24 ? lerp(4.4, 6.5, v / 0.24) : v < 0.8 ? lerp(6.5, 0.8, ((v - 0.24) / 0.56) ** 0.85) : lerp(0.8, 2.2, (v - 0.8) / 0.2);
    const run = Math.sin((v * 4 - turn * -1) * TAU + flow * 0.16);
    const glint = sheen > 0.46 && run > 0.2 ? 1.3 : 0;
    return WATER[clamp(Math.round(light - (1 - shade) * 2.6 + sheen * 1.15 + glint), 0, 7)]!;
  });
}

export const paintFaces = (height: number): HTMLCanvasElement[] => {
  const tables = [table(SHEEN), table(DRIP)];
  return Array.from({ length: FRAMES }, (_, frame) => face(height, frame, tables));
};

/** La mer au loin : des rides plates, serrées à l'horizon et plus larges vers nous. */
export const paintSea = (height: number): HTMLCanvasElement =>
  paint(TILE, height, (x, y) => {
    const depth = (y + 1) / height;
    const row = Math.log2(1 + depth * 24) * 5;
    const band = Math.floor(row);
    const ripple = waves(x, 0, [[3 + (band % 5), 0, band * 1.7], [8 + ((band * 3) % 7), 0, band * 2.9], [19 - (band % 4), 0, band * 0.7]], TILE);
    if (ripple > 0.62 && row - band < 0.5 && depth > 0.06) return FOAM[depth > 0.4 ? 3 : 2]!;
    return SEA[clamp(Math.round(4.8 - depth * 4.4 + ripple * 1.1), 0, 5)]!;
  });

/** L'eau devant la vague : un bourrelet de mousse, puis une eau profonde où flottent des mailles d'écume. */
export const paintFront = (height: number): HTMLCanvasElement => {
  const [back, near] = [garland(9, 8, [4, 4], 0), garland(13, 13, [3, 4.4], 0.4)];
  return paint(TILE, height, (x, y) => {
    if (y < 24) {
      const foam = foamAt(x, y, near) ?? foamAt(x, y, back);
      if (foam !== null) return FOAM[foam]!;
      if (y < 13) return null;
    }
    const depth = y / Math.max(1, height);
    const mesh = netAt(x, y * 1.5);
    const lace = 1.15 - depth * 2.3 + waves(x, 0, [[3, 0, 1], [7, 0, 4]], TILE) * 0.9;
    if (mesh < lace) return mesh < lace * 0.45 ? FOAM[1]! : WATER[5]!;
    const band = Math.floor(y / 4);
    const ripple = waves(x, 0, [[3 + (band % 4), 0, band * 2.3], [7 + ((band * 5) % 6), 0, band * 1.1], [15 - (band % 5), 0, band * 3.7]], TILE);
    return WATER[clamp(Math.round(2.7 - depth * 2 + ripple * 0.9 - (y < 20 ? 0.9 : 0)), 0, 4)]!;
  });
};

/** Boule d'écume. */
export const paintPuff = (radius: number): HTMLCanvasElement =>
  paint(radius * 2 + 2, radius * 2 + 2, (x, y) => {
    const [u, v] = [(x + 0.5 - radius - 1) / radius, (y + 0.5 - radius - 1) / radius];
    const d = u * u + v * v;
    return d >= 1 ? null : FOAM[clamp(Math.round(2.5 - v * 1.4 - u * 0.8), 0, 3)]!;
  });

/** Le rouleau qui se referme derrière lui : l'anneau d'eau, l'intérieur du tube et la lumière au bout, puis la mousse où tout retombe. */
const roller = (width: number, height: number, frame: number): HTMLCanvasElement => {
  const turn = (frame / FRAMES) * TAU;
  const [cx, cy, rx, ry] = [width * 0.16, height * 0.5, width * 0.7, height * 0.48];
  const scale = clamp(width / 105, 0.62, 1.15);
  const puffs: Puff[] = Array.from({ length: 21 }, (_, i) => {
    const row = Math.floor(i / 7);
    const along = (i % 7) / 6;
    const swirl = turn + i * 2.4;
    return {
      x: width * (-0.04 + along * (0.9 - row * 0.03)) + Math.cos(swirl) * 2.2,
      y: height * (0.8 + row * 0.075) - Math.sin(along * Math.PI) * height * 0.03 + (along > 0.8 ? 5 : 0) + Math.sin(swirl) * 2.6,
      radius: (10 + ((i * 5) % 7)) * scale * (along > 0.85 ? 0.7 : 1),
    };
  });
  return paint(width, height, (x, y) => {
    const foam = foamAt(x, y, puffs);
    // La mousse du bas passe à l'ombre de celle qui la couvre.
    if (foam !== null) return FOAM[clamp(foam - (y > height * 0.9 && foam < 3 ? 1 : 0), 0, 3)]!;
    const [u, v] = [(x + 0.5 - cx) / rx, (y + 0.5 - cy) / ry];
    const r = Math.hypot(u, v);
    const angle = Math.atan2(v, u);
    const torn = 0.035 * Math.sin(angle * 11 - turn) + 0.022 * Math.sin(angle * 23 + turn * 2);
    const rim = 0.95 + torn;
    if (r > rim + 0.05) return r < rim + 0.17 && y > height * 0.24 && y < height * 0.9 ? [15, 60, 128, 105] : null;
    // L'eau s'arrache du bord en gouttes blanches.
    if (r > rim - 0.045) return FOAM[v > 0.2 || u > 0.7 ? 2 : 3]!;
    if (r > 0.57) {
      const t = (r - 0.57) / 0.36;
      if (t < 0.07) return WATER[0]!;
      const strand = Math.sin(r * 46 + Math.sin(angle * 2) * 2.5) * 0.7 + Math.sin(angle * 7 - turn * 2 + r * 17) * 0.75;
      if (strand > 1.05 && t > 0.3) return FOAM[2]!;
      return WATER[clamp(Math.round(6.4 - Math.abs(t - 0.62) * 6 - v * 0.9 + strand), 1, 7)]!;
    }
    const q = r / 0.57;
    // La sortie du tube, tout au fond.
    const far = Math.hypot(u + 0.02, (v - 0.04) * 0.9);
    if (far < 0.1) return far < 0.066 ? WATER[7]! : WATER[5]!;
    const coil = Math.sin(angle * 2 + q * 13 - turn) * 0.8 + Math.sin(angle * 5 - q * 9 - turn) * 0.35;
    return WATER[clamp(Math.round(q * 3.4 - 0.3 + coil + (v > 0.25 ? 0.7 : 0)), 0, 5)]!;
  });
};
export const paintRoller = (width: number, height: number): HTMLCanvasElement[] => Array.from({ length: FRAMES }, (_, frame) => roller(width, height, frame));

const SKIES = { noon: ramp('#4aa8e4 #63b8ea #80c9f0 #a2daf5 #c8ebf9'), dusk: ramp('#5b8fd6 #8aa6de #c3b7dc #f6c6b4 #ffe0a8') };
/** Une bande du ciel, qui dore à mesure que la journée passe. */
export const skyTone = (band: number, dusk: number): string => {
  const [from, to] = [SKIES.noon[band]!, SKIES.dusk[band]!];
  return `rgb(${from.map((channel, i) => Math.round(lerp(channel, to[i]!, dusk))).join(' ')})`;
};
