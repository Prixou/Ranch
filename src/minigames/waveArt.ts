import { createCanvas } from '../assets/pixels';
import { clamp, lerp } from '../core/math';

/** Largeur du motif de la vague, qui se répète sans raccord. */
export const TILE = 384;
/** Images de l'animation : l'eau remonte le long de la vague. */
export const FRAMES = 6;
/** Place laissée au-dessus de la crête pour l'écume. */
export const HEADROOM = 16;

type Rgb = readonly [number, number, number];
const rgb = (hex: string): Rgb => [parseInt(hex.slice(1, 3), 16), parseInt(hex.slice(3, 5), 16), parseInt(hex.slice(5, 7), 16)];
const ramp = (colors: string): readonly Rgb[] => colors.split(' ').map(rgb);

/** Du creux profond à la lèvre que le soleil traverse. */
const WATER = ramp('#164a86 #1a5c9c #1f72b3 #268ac6 #35a5d3 #52c0d8 #82d9dc #b6ede2');
const FOAM = ramp('#7dbfdf #b3dfee #dff4fa #ffffff');
const SEA = ramp('#1f6fb0 #2a82c1 #3a97cf #55aeda #7cc6e5 #a9def0');
const INK = rgb('#1d5a92');

const TAU = Math.PI * 2;
/** Ondulation qui se referme sur elle-même au bout de `span` pixels. */
const waves = (x: number, y: number, terms: readonly (readonly [number, number, number])[], span: number): number =>
  terms.reduce((sum, [turns, tilt, phase]) => sum + Math.sin((x / span) * TAU * turns + y * tilt + phase), 0) / terms.length;

const SHEEN = [[9, 0, 0.4], [17, 0, 2.1], [29, 0, 4.4], [41, 0, 1.2]] as const;
const DRIP = [[7, 0, 1.7], [13, 0, 0.3], [31, 0, 3.9]] as const;
const PULSE = [[5, 0, 0], [11, 0, 2.4], [3, 0, 5]] as const;
/** Décalage de chacune, en pixels, du haut en bas de la vague. */
const SLIDE = [176, 151, -228] as const;

function paint(width: number, height: number, colorAt: (x: number, y: number) => Rgb | null): HTMLCanvasElement {
  const [canvas, context] = createCanvas(width, height);
  const image = context.createImageData(canvas.width, canvas.height);
  for (let y = 0; y < canvas.height; y++) for (let x = 0; x < canvas.width; x++) {
    const color = colorAt(x, y);
    if (!color) continue;
    const i = (y * canvas.width + x) * 4;
    image.data[i] = color[0];
    image.data[i + 1] = color[1];
    image.data[i + 2] = color[2];
    image.data[i + 3] = 255;
  }
  context.putImageData(image, 0, 0);
  return canvas;
}

/** Rouleaux d'écume le long de la crête : des boules éclairées d'en haut à gauche. */
function lipAt(x: number, y: number, frame: number): number | null {
  let best: number | null = null;
  const near = Math.floor(x / 12);
  for (let i = near - 1; i <= near + 1; i++) {
    const seed = ((i + 32) % 32) * 7;
    const radius = 6.6 + (seed % 5) * 0.9 + Math.sin((frame / FRAMES) * TAU + seed) * 0.7;
    const [cx, cy] = [i * 12 + (seed % 4), HEADROOM + (seed % 3) - 1.5];
    const [u, v] = [(x + 0.5 - cx) / (radius * 1.25), (y + 0.5 - cy) / radius];
    const d = u * u + v * v;
    if (d < 1) best = Math.max(best ?? 0, 2.6 - v * 1.5 - u * 0.5);
  }
  return best;
}

/** Une ondulation calculée d'avance pour chaque pixel de large. */
const table = (terms: readonly (readonly [number, number, number])[]): Float32Array => Float32Array.from({ length: TILE }, (_, x) => waves(x, 0, terms, TILE));

/** Une image de la vague : des filets d'eau partent à plat du creux et se redressent jusqu'à la lèvre. */
function face(height: number, frame: number, [sheens, drips, ...pulses]: readonly Float32Array[]): HTMLCanvasElement {
  const tall = height - HEADROOM;
  const turn = frame / FRAMES;
  // La lèvre ne dépend que des premières lignes : on n'y revient pas plus bas.
  return paint(TILE, height, (x, y) => {
    if (y < HEADROOM + 12) {
      const lip = lipAt(x, y, frame);
      if (lip !== null) return FOAM[clamp(Math.round(lip), 0, 3)]!;
      if (y < HEADROOM) return y > 4 && lipAt(x, y + 1, frame) !== null ? INK : null;
    }
    const v = (y - HEADROOM) / tall;
    // Le fil de l'eau : horizontal en bas, debout à la crête.
    const flow = Math.floor(x + 150 * v * v) % TILE;
    const sheen = sheens![flow]!;
    let pulse = 0;
    for (let i = 0; i < pulses.length; i++) pulse += pulses[i]![(flow + Math.round(v * SLIDE[i]!) + TILE) % TILE]! / pulses.length;
    const run = Math.sin((v * 5 + turn + pulse * 0.6) * TAU);
    // Voiles d'écume qui pendent de la lèvre, puis se déchirent.
    const drip = drips![flow]!;
    const reach = 0.1 + Math.max(0, drip) * 0.42;
    if (v < reach && sheen > -0.12 + v * 1.5 + run * 0.12) return FOAM[v < reach * 0.45 ? 2 : 1]!;
    const light = v < 0.16 ? lerp(4.6, 7, v / 0.16) : v < 0.8 ? lerp(7, 0.7, ((v - 0.16) / 0.64) ** 0.8) : lerp(0.7, 2.4, (v - 0.8) / 0.2);
    const glint = sheen > 0.42 && run > 0.1 ? 1.5 : 0;
    return WATER[clamp(Math.round(light + sheen * 1.5 + run * 0.22 + glint), 0, 7)]!;
  });
}

export const paintFaces = (height: number): HTMLCanvasElement[] => {
  const tables = [table(SHEEN), table(DRIP), ...PULSE.map((term) => table([term]))];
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

/** L'eau devant la vague, ourlée de mousse. */
export const paintFront = (height: number): HTMLCanvasElement =>
  paint(TILE, height, (x, y) => {
    const hem = 5 + waves(x, 0, [[2, 0, 0], [5, 0, 2], [11, 0, 4]], TILE) * 5;
    if (y < hem) return null;
    const crumb = waves(x, 0, [[23, 0, 1], [37, 0, 3]], TILE);
    if (y < hem + 2.6 + crumb * 1.6) return FOAM[3]!;
    if (y < hem + 5 + crumb * 2) return FOAM[1]!;
    // Des lambeaux de mousse couchés, de plus en plus rares, sur une eau profonde.
    const depth = y / Math.max(1, height);
    const band = Math.floor(y / 4);
    const ripple = waves(x, 0, [[3 + (band % 4), 0, band * 2.3], [7 + ((band * 5) % 6), 0, band * 1.1], [15 - (band % 5), 0, band * 3.7]], TILE);
    if (ripple > 0.55 + depth * 0.35 && y % 4 < 2) return FOAM[y % 4 === 0 ? 2 : 1]!;
    return WATER[clamp(Math.round(2.6 - depth * 1.9 + ripple * 1.1), 0, 4)]!;
  });

/** Boule d'écume. */
export const paintPuff = (radius: number): HTMLCanvasElement =>
  paint(radius * 2 + 2, radius * 2 + 2, (x, y) => {
    const [u, v] = [(x + 0.5 - radius - 1) / radius, (y + 0.5 - radius - 1) / radius];
    const d = u * u + v * v;
    return d >= 1 ? null : FOAM[clamp(Math.round(2.5 - v * 1.4 - u * 0.8), 0, 3)]!;
  });

/** Le tube : on regarde au fond de la vague qui se referme derrière lui. */
export const paintTube = (width: number, height: number): HTMLCanvasElement =>
  paint(width, height, (x, y) => {
    const [u, v] = [(x + 0.5) / width, ((y + 0.5) / height) * 2 - 1];
    // Une ouverture en amande, couchée vers l'arrière.
    const d = Math.hypot(u * (1 + v * 0.16), v);
    if (d > 1) return null;
    if (d > 0.93) return WATER[7]!;
    const swirl = Math.sin(Math.atan2(v, u) * 9 + d * 16) * 0.6;
    return WATER[clamp(Math.round(d * 6.6 - 1.4 + swirl + (v < -0.2 ? 0.7 : 0)), 0, 6)]!;
  });

const SKIES = { noon: ramp('#4aa8e4 #63b8ea #80c9f0 #a2daf5 #c8ebf9'), dusk: ramp('#5b8fd6 #8aa6de #c3b7dc #f6c6b4 #ffe0a8') };
/** Une bande du ciel, qui dore à mesure que la journée passe. */
export const skyTone = (band: number, dusk: number): string => {
  const [from, to] = [SKIES.noon[band]!, SKIES.dusk[band]!];
  return `rgb(${from.map((channel, i) => Math.round(lerp(channel, to[i]!, dusk))).join(' ')})`;
};
