import { clamp, lerp, random, rgba } from './kit.mjs';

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

/** L'herbe au pied des objets : sa propre gamme, à un cheveu de celle de l'été, pour qu'on la retrouve et qu'elle suive les saisons ; sèche en automne, givrée en hiver. */
export const TURF = ramp('#112c3b #164a3d #1f6b3b #30893b #52a844 #84c750 #bfe670');
export const DRY = ramp('#5a2f2c #84502c #a56d2f #bd8b37 #d0a344 #e2bb58 #f7dc7f');

export const NEEDLE = {
  spring: ramp('#102a38 #14433f #1b5f44 #2a7d49 #469a4c #74b956 #a9d76b'),
  summer: ramp('#0e2637 #123d40 #185645 #23714a #3a8d4e #63ab56 #97cb68'),
  autumn: ramp('#15253a #1d3b41 #2a5244 #3f6b47 #5e854b #86a153 #b3bf66'),
  snow: ramp('#0f2740 #16404c #215c58 #3a7d72 #9fc3dc #dcebf7 #ffffff'),
};

export const BARK = ramp('#2f1b26 #4f2c28 #77472d #9c663a #bf8a4e #dcb070');
export const WOOD = ramp('#3a1f28 #63352a #8d522d #b4753a #d39a4d #ebc172 #fbe2a2');

/** Une feuille, éclairée en haut à gauche. `tone` : rang de sa couleur dans la gamme. */
const LEAVES = [
  ['..h..', '.hbb.', 'hbbbd', '.bbd.', '..d..'],
  ['.hh..', 'hbbb.', '.bbbd', '..dd.'],
  ['..hh.', '.bbbh', 'dbbb.', '.dd..'],
  ['.hb.', 'hbbd', 'bbd.', '.d..'],
];

function leaf(image, x, y, tone, colors, rows, flip) {
  rows.forEach((row, dy) =>
    [...row].forEach((mark, i) => {
      if (mark === '.') return;
      const dx = flip ? row.length - 1 - i : i;
      const rank = clamp(tone + (mark === 'h' ? 1 : mark === 'd' ? -1 : 0), 1, colors.length - 1);
      image.set(Math.round(x + dx - row.length / 2), Math.round(y + dy - rows.length / 2), colors[rank]);
    }),
  );
}

/** Feuillage : des touffes rondes, du fond vers l'avant, couvertes de feuilles en écailles. */
export function foliage(image, clumps, colors, seed, { gap = 3, contrast = 1, top = null } = {}) {
  const next = random(seed);
  const [x0, x1] = [Math.min(...clumps.map((c) => c[0] - c[2])), Math.max(...clumps.map((c) => c[0] + c[2]))];
  const [y0, y1] = [Math.min(...clumps.map((c) => c[1] - c[3])), Math.max(...clumps.map((c) => c[1] + c[3]))];
  for (const [cx, cy, rx, ry] of [...clumps].sort((a, b) => a[1] + a[3] * 0.4 - b[1] - b[3] * 0.4)) {
    image.ellipse(cx, cy + 0.6, rx, ry, colors[1]);
    const spots = [];
    for (let y = cy - ry; y <= cy + ry; y += gap * 0.86)
      for (let x = cx - rx + ((Math.round((y - cy) / (gap * 0.86)) & 1) * gap) / 2; x <= cx + rx; x += gap) spots.push([x + (next() - 0.5) * 1.8, y + (next() - 0.5) * 1.6]);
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
  rows.forEach((row, dy) =>
    [...row].forEach((mark, i) => {
      if (mark !== '.' && mark !== ' ' && colors[mark]) image.set(x + (flip ? row.length - 1 - i : i), y + dy, colors[mark]);
    }),
  );
  return image;
}
