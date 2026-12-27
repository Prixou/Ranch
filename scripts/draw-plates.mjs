/**
 * Dessine les plaques de l'interface : panneaux, cartes, boutons, bulles, dans le parchemin de la carte d'Explorer.
 * Chacune est une petite image découpée en neuf, que `border-image` étire ; ses coins, mordus comme ceux d'un vieux cadre,
 * ne s'étirent jamais. Les images vont dans src/styles/plates/, et plates.css les nomme.
 *   node scripts/draw-plates.mjs
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { Raster, encodePng, mix, rgba } from './decors/kit.mjs';

const OUTPUT = 'src/styles/plates/';
/** Une unité du dessin vaut un pixel d'écran, dessiné trois fois plus grand : net sur un téléphone. */
const DENSITY = 3;
/** Points de mesure par côté de pixel, pour lisser les courbes. */
const SMOOTH = 4;
/** Partie du milieu, celle qui s'étire. */
const MIDDLE = 8;
/** Place laissée autour d'une plaque qui porte une ombre. */
const SHADOW_ROOM = 12;

/** Un rectangle posé en `at`, dont chaque coin est mordu par un cercle de rayon `bite` centré en `heart`. */
const notched = (at, side, bite, heart = at) => (x, y) => {
  if (x < at || y < at || x > at + side || y > at + side) return false;
  const span = side + (at - heart) * 2;
  return Math.hypot(Math.min(x - heart, heart + span - x), Math.min(y - heart, heart + span - y)) >= bite;
};

/** Flou gaussien d'un masque carré, une direction après l'autre. */
function blur(mask, side, sigma) {
  const reach = Math.ceil(sigma * 3);
  const weights = Array.from({ length: reach * 2 + 1 }, (_, i) => Math.exp(-((i - reach) ** 2) / (2 * sigma ** 2)));
  const total = weights.reduce((sum, weight) => sum + weight, 0);
  const pass = (from, step) => from.map((_, i) => {
    const along = Math.floor(i / step) % side;
    const start = i - along * step;
    return weights.reduce((sum, weight, k) => {
      const at = along + k - reach;
      return at < 0 || at >= side ? sum : sum + weight * from[start + at * step];
    }, 0) / total;
  });
  return pass(pass(mask, 1), side);
}

/** `face` : une teinte, ou deux de haut en bas ; `rim` : contour ; `line` : filet intérieur, à `inset` du bord ; `shadow` : force de l'ombre portée. */
function plate({ bite, face, rim, line, shadow }) {
  const room = shadow ? SHADOW_ROOM : 0;
  const border = rim?.width ?? 0;
  const inset = line?.inset ?? 0;
  const corner = Math.ceil(bite + (line ? line.width + inset : 0) + border + 1) + room;
  const side = corner * 2 + MIDDLE;
  const outer = side - room * 2;
  const [top, bottom = top] = [face].flat();
  const at = room + border;
  const ring = line && at + inset + line.width / 2;
  const half = line && line.width / 2;
  const outline = notched(room, outer, bite + border);
  const layers = [
    rim && { holds: outline, paint: () => rim.color },
    { holds: notched(at, side - at * 2, bite), paint: (y) => (top === bottom ? top : mix(top, bottom, (y - at) / (side - at * 2))) },
    line && {
      holds: (x, y) => notched(ring - half, side - (ring - half) * 2, bite - inset - half, ring)(x, y) && !notched(ring + half, side - (ring + half) * 2, bite - inset + half, ring)(x, y),
      paint: () => line.color,
    },
  ].filter(Boolean);

  /** Part d'un point de l'image couverte par une forme, pour des courbes sans escalier. */
  const cover = (holds, x, y) => {
    let hits = 0;
    for (let i = 0; i < SMOOTH; i++) for (let j = 0; j < SMOOTH; j++) if (holds((x + (i + 0.5) / SMOOTH) / DENSITY, (y + (j + 0.5) / SMOOTH) / DENSITY)) hits++;
    return hits / SMOOTH ** 2;
  };
  const size = side * DENSITY;
  const image = new Raster(size, size);
  const points = Array.from({ length: size * size }, (_, i) => [i % size, Math.floor(i / size)]);
  if (shadow) {
    const mask = blur(points.map(([x, y]) => cover(outline, x, y - 3 * DENSITY)), size, 3.4 * DENSITY);
    mask.forEach((value, i) => image.set(...points[i], [0, 0, 0, value * shadow * 255]));
  }
  for (const { holds, paint } of layers) for (const [x, y] of points) {
    const share = cover(holds, x, y);
    const [r, g, b, a = 255] = rgba(paint((y + 0.5) / DENSITY));
    if (share > 0) image.set(x, y, [r, g, b, a * share]);
  }
  return { image, slice: corner * DENSITY, corner, room };
}

const INK = '#5a3a20';
const PARCHMENT = ['#efe0b6', '#d9c08a'];
const SHEET = { color: '#4a2c16', width: 2 };
const GOLD_LINE = { color: '#f0c874', width: 1.5, inset: 2.5 };

const PLATES = {
  panel: { bite: 14, face: PARCHMENT, rim: { ...SHEET, width: 2.5 }, line: { color: '#8a6638', width: 1.4, inset: 5 }, shadow: 0.5 },
  card: { bite: 7, face: '#f8edcb', line: { color: '#a98a55', width: 1.3 } },
  chosen: { bite: 7, face: '#f6d98f', line: { color: '#8e2f22', width: 1.6 } },
  dim: { bite: 7, face: '#96734133' },
  well: { bite: 7, face: '#6e4b2340' },
  field: { bite: 6, face: '#fff3d2', line: { color: '#7d5f40', width: 1.4 } },
  button: { bite: 7, face: ['#f7e9c0', '#dfc48c'], line: { color: INK, width: 1.8 } },
  berry: { bite: 7, face: ['#a83b2b', '#7e2419'], line: GOLD_LINE },
  honey: { bite: 7, face: ['#f3c766', '#d99a2b'], line: { color: INK, width: 1.8 } },
  leaf: { bite: 7, face: ['#5f7a42', '#43592d'], line: GOLD_LINE },
  hud: { bite: 9, face: PARCHMENT, rim: SHEET, shadow: 0.4 },
  bubble: { bite: 9, face: PARCHMENT, rim: SHEET, shadow: 0.4 },
};

mkdirSync(OUTPUT, { recursive: true });
const lines = Object.entries(PLATES).map(([name, parts]) => {
  const { image, slice, corner, room } = plate(parts);
  writeFileSync(`${OUTPUT}${name}.png`, encodePng(image));
  return `  --plate-${name}: url('./${name}.png?inline') ${slice} fill / ${corner}px${room ? ` / ${room}px` : ''};`;
});
writeFileSync(`${OUTPUT}plates.css`, `/* Écrit par scripts/draw-plates.mjs : ne pas modifier à la main. */\n:root {\n${lines.join('\n')}\n}\n`);
console.log(Object.keys(PLATES).join(', '));
