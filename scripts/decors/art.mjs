import { Raster, clamp, lerp, mix, random, rgba, valueNoise, TAU } from './kit.mjs';

export const ramp = (text) => text.split(' ');

// ── Palettes, du contour à la lumière ────────────────────────────────────────
export const LEAF = {
  spring: ramp('#15323b #1c5237 #2b7a33 #4a9f35 #77c03d #abdc52 #dcf383'),
  summer: ramp('#112c3a #164a3c #1f6b3a #30893a #52a843 #84c74f #bfe66f'),
  autumn: ramp('#3d1a2b #6b2427 #a13b22 #cf6124 #e88b2e #f6b545 #ffe07a'),
  gold: ramp('#40221f #734020 #a96420 #d38d26 #ebb236 #f8d254 #fff09a'),
  blossom: ramp('#4a1f4c #84346b #bd5490 #e07fb0 #f3a8c9 #fccfe0 #fff0f4'),
  snow: ramp('#2c3a63 #4d6698 #7c9bc8 #a9c5e4 #cfe2f3 #ebf5fc #ffffff'),
};
export const NEEDLE = {
  spring: ramp('#102a38 #14433f #1b5f44 #2a7d49 #469a4c #74b956 #a9d76b'),
  summer: ramp('#0e2637 #123d40 #185645 #23714a #3a8d4e #63ab56 #97cb68'),
  autumn: ramp('#15253a #1d3b41 #2a5244 #3f6b47 #5e854b #86a153 #b3bf66'),
  snow: ramp('#0f2740 #16404c #215c58 #3a7d72 #9fc3dc #dcebf7 #ffffff'),
};
export const BARK = ramp('#2f1b26 #4f2c28 #77472d #9c663a #bf8a4e #dcb070');
export const WOOD = ramp('#3a1f28 #63352a #8d522d #b4753a #d39a4d #ebc172 #fbe2a2');
export const ROCK = ramp('#2f2b40 #4a4760 #6c6b80 #90909c #b3b4b6 #d3d4cb #efeede');
export const DIRT = ramp('#6d3c2c #95593a #bd8049 #d9a25f #e9bc7c #f6d79c');

/** Une feuille, éclairée en haut à gauche. `tone` : rang de sa couleur dans la gamme. */
const LEAVES = [
  ['..h..', '.hbb.', 'hbbbd', '.bbd.', '..d..'],
  ['.hh..', 'hbbb.', '.bbbd', '..dd.'],
  ['..hh.', '.bbbh', 'dbbb.', '.dd..'],
  ['.hb.', 'hbbd', 'bbd.', '.d..'],
];

function leaf(image, x, y, tone, colors, rows, flip) {
  rows.forEach((row, dy) => [...row].forEach((mark, i) => {
    if (mark === '.') return;
    const dx = flip ? row.length - 1 - i : i;
    const rank = clamp(tone + (mark === 'h' ? 1 : mark === 'd' ? -1 : 0), 1, colors.length - 1);
    image.set(Math.round(x + dx - row.length / 2), Math.round(y + dy - rows.length / 2), colors[rank]);
  }));
}

/** Feuillage : des touffes rondes, du fond vers l'avant, couvertes de feuilles en écailles. */
export function foliage(image, clumps, colors, seed, { gap = 3, contrast = 1, top = null } = {}) {
  const next = random(seed);
  const [x0, x1] = [Math.min(...clumps.map((c) => c[0] - c[2])), Math.max(...clumps.map((c) => c[0] + c[2]))];
  const [y0, y1] = [Math.min(...clumps.map((c) => c[1] - c[3])), Math.max(...clumps.map((c) => c[1] + c[3]))];
  for (const [cx, cy, rx, ry] of [...clumps].sort((a, b) => a[1] + a[3] * 0.4 - b[1] - b[3] * 0.4)) {
    image.ellipse(cx, cy + 0.6, rx, ry, colors[1]);
    const spots = [];
    for (let y = cy - ry; y <= cy + ry; y += gap * 0.86) for (let x = cx - rx + ((Math.round((y - cy) / (gap * 0.86)) & 1) * gap) / 2; x <= cx + rx; x += gap) spots.push([x + (next() - 0.5) * 1.8, y + (next() - 0.5) * 1.6]);
    for (const [x, y] of spots.sort((a, b) => a[1] - b[1])) {
      const [u, v] = [(x - cx) / rx, (y - cy) / ry];
      const r2 = u * u + v * v;
      if (r2 > 0.94) continue;
      // Lumière propre à la touffe, puis à toute la couronne.
      const own = -0.42 * u - 0.72 * v + 0.46 * Math.sqrt(1 - Math.min(1, r2));
      const whole = -0.3 * ((x - (x0 + x1) / 2) / ((x1 - x0) / 2)) - 0.5 * ((y - (y0 + y1) / 2) / ((y1 - y0) / 2));
      const light = 0.42 + (own * 0.44 + whole * 0.3) * contrast + (next() - 0.5) * 0.17;
      const tone = clamp(Math.round(lerp(1.4, colors.length - 1.7, light)), 1, colors.length - 2);
      leaf(image, x, y, tone, top && v < -0.25 + next() * 0.3 ? top : colors, LEAVES[Math.floor(next() * LEAVES.length)], next() < 0.5);
    }
  }
  return image;
}

export const outline = (image, color) => image.outline(typeof color === 'string' ? () => rgba(color) : color);

/** Tronc à l'écorce striée, évasé en racines. */
export function trunk(image, cx, top, base, width, colors = BARK, seed = 5) {
  const next = random(seed);
  const grain = Array.from({ length: 64 }, () => next());
  for (let y = top; y < base; y++) {
    const t = (y - top) / (base - top);
    const flare = Math.max(0, t - 0.62) / 0.38;
    const half = width / 2 + flare * flare * width * 0.42 + Math.max(0, 0.12 - t) * 8;
    for (let x = Math.floor(cx - half); x < Math.ceil(cx + half); x++) {
      const u = (x + 0.5 - cx) / half;
      if (Math.abs(u) > 1) continue;
      // Entre les racines, le pied se creuse.
      if (y >= base - 2 && Math.abs(Math.sin(u * 4.4 + 0.6)) < 0.34 && Math.abs(u) > 0.2) continue;
      const stripe = grain[Math.abs(Math.round((x - cx) + Math.sin(y * 0.22 + x * 0.7) * 1.2) + 32) % 64];
      const light = 0.62 - u * 0.42 - (1 - t) * 0.34 + (stripe - 0.5) * 0.42;
      image.set(x, y, colors[clamp(Math.round(light * (colors.length - 1)), 1, colors.length - 1)]);
    }
  }
  return image;
}

/** Quelques pixels de lumière ou de fleurs semés sur un feuillage. */
export function sprinkle(image, count, seed, rows, colors, inside) {
  const next = random(seed);
  const placed = [];
  for (let attempt = 0; attempt < count * 40 && placed.length < count; attempt++) {
    const [x, y] = [Math.floor(next() * image.width), Math.floor(next() * image.height)];
    if (!inside(x, y) || !image.opaque(x, y) || placed.some(([a, b]) => Math.hypot(a - x, b - y) < 7)) continue;
    placed.push([x, y]);
    pixels(image, x - 1, y - 1, rows, colors);
  }
  return image;
}

/** Dessin pixel par pixel : une lettre par couleur, un point pour rien. */
export function pixels(image, x, y, rows, colors, flip = false) {
  rows.forEach((row, dy) => [...row].forEach((mark, i) => {
    if (mark !== '.' && mark !== ' ' && colors[mark]) image.set(x + (flip ? row.length - 1 - i : i), y + dy, colors[mark]);
  }));
  return image;
}

// ── Arbres ───────────────────────────────────────────────────────────────────
export function oak(colors = LEAF.spring, { seed = 3, extra = null, top = null } = {}) {
  const image = new Raster(76, 104);
  trunk(image, 38, 62, 102, 13, BARK, seed);
  // Ombre de la couronne sur le tronc.
  for (let y = 62; y < 80; y++) for (let x = 24; x < 54; x++) if (image.opaque(x, y) && y < 77 + Math.sin(x) * 2) image.set(x, y, mix(image.get(x, y), '#23142a', 0.42));
  foliage(image, [[38, 17, 16, 13], [23, 26, 14, 12], [53, 25, 15, 12], [38, 32, 17, 13], [14, 41, 12, 11], [62, 41, 12, 11], [28, 46, 15, 13], [49, 47, 15, 13], [18, 57, 11, 9], [58, 57, 12, 9], [38, 60, 15, 10]], colors, seed, { top });
  outline(image, colors[0]);
  if (extra) sprinkle(image, extra.count, seed + 9, extra.rows, extra.colors, (x, y) => y > 8 && y < 64 && x > 6 && x < 70);
  return image;
}

export function maple(colors = LEAF.spring, { seed = 8, top = null } = {}) {
  const image = new Raster(84, 108);
  trunk(image, 42, 66, 106, 12, BARK, seed);
  for (const side of [-1, 1]) image.stroke([42 + side * 3, 80], [42 + side * 8, 72], [42 + side * 15, 64], 3, 2, (x) => BARK[side < 0 ? 3 : 2]);
  for (let y = 60; y < 84; y++) for (let x = 22; x < 62; x++) if (image.opaque(x, y) && y < 80 + Math.sin(x) * 2) image.set(x, y, mix(image.get(x, y), '#23142a', 0.42));
  foliage(image, [[42, 15, 13, 12], [30, 24, 13, 11], [55, 24, 14, 11], [42, 32, 16, 12], [19, 36, 13, 11], [66, 36, 13, 11], [30, 45, 15, 12], [55, 45, 15, 12], [12, 50, 10, 9], [73, 50, 10, 9], [22, 59, 13, 9], [62, 59, 13, 9], [42, 58, 15, 11]], colors, seed, { top });
  return outline(image, colors[0]);
}

/** Conifère : des étages de branches tombantes, frangées d'aiguilles. */
export function pine(colors = NEEDLE.spring, { seed = 4, snow = false } = {}) {
  const image = new Raster(66, 112);
  const next = random(seed);
  trunk(image, 33, 88, 110, 10, BARK, seed);
  for (let y = 88; y < 97; y++) for (let x = 20; x < 46; x++) if (image.opaque(x, y)) image.set(x, y, mix(image.get(x, y), '#23142a', 0.45));
  const tiers = [[96, 30, 27], [80, 27, 25], [65, 23, 23], [50, 19, 21], [36, 14, 18], [23, 9, 15]];
  tiers.forEach(([base, half, height], rank) => {
    const teeth = Array.from({ length: 200 }, (_, i) => 1.5 + 4.5 * Math.abs(Math.sin(i * 0.9 + rank * 1.7)) * (0.55 + next() * 0.45));
    for (let x = 33 - half; x <= 33 + half; x++) {
      const u = (x + 0.5 - 33) / (half + 0.5);
      // Le bas de l'étage pend davantage au milieu ; chaque dent est le bout d'une branche.
      const bottom = base - Math.abs(u) ** 1.5 * 7 - teeth[x + rank * 13];
      const top = base - height + Math.abs(u) ** 0.86 * height * 0.98;
      for (let y = Math.floor(top); y <= bottom; y++) {
        const v = (y - top) / Math.max(1, bottom - top);
        const strand = Math.sin(x * 1.25 + y * 0.5 * Math.sign(u || 1) + rank) * 0.13 + (valueNoise(x / 2.2, y / 3.2, seed + rank) * 0.12);
        const light = 0.66 - u * 0.24 - v * 0.52 + strand + (v > 0.8 ? 0.12 : 0);
        let tone = clamp(Math.round(light * (colors.length - 1.4)), 1, colors.length - 2);
        if (snow && v < 0.42 + strand) tone = clamp(Math.round(4.4 + (0.5 - v) * 3 - u * 0.8), 4, 6);
        else if (snow) tone = Math.min(tone, 3);
        image.set(x, y, colors[tone]);
      }
      // Liseré sombre sous chaque étage.
      if (rank > 0) { const shade = Math.round(bottom); for (let k = 1; k <= 3; k++) if (image.opaque(x, shade + k)) image.set(x, shade + k, colors[1]); }
    }
  });
  return outline(image, colors[0]);
}

export function bush(colors = LEAF.spring, { seed = 6, berries = null, top = null } = {}) {
  const image = new Raster(44, 36);
  foliage(image, [[22, 13, 13, 10], [11, 20, 10, 9], [33, 20, 10, 9], [22, 24, 14, 10]], colors, seed, { gap: 3, top });
  outline(image, colors[0]);
  if (berries) sprinkle(image, 7, seed + 3, berries.rows, berries.colors, (x, y) => y > 5 && y < 29 && x > 5 && x < 39);
  return image;
}
