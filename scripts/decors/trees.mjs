// Arbres en vue plongeante : couronne éclairée par le dessus, dessous dans l'ombre, racines étalées sur le sol.
import { Raster, clamp, lerp, random, sheet, valueNoise } from './kit.mjs';
import { BARK, LEAF, outline, pixels } from './art.mjs';

// Les formes, partagées avec leurs ombres (shadows.mjs).
/** Bouquets de feuilles du chêne et de l'érable : milieu, largeur et hauteur. */
export const OAK = [
  [46, 20, 15, 12],
  [29, 25, 14, 12],
  [63, 25, 14, 12],
  [46, 34, 17, 13],
  [17, 39, 12, 11],
  [75, 39, 12, 11],
  [31, 45, 14, 12],
  [61, 45, 14, 12],
  [46, 50, 14, 11],
  [14, 53, 10, 9],
  [78, 53, 10, 9],
  [27, 61, 12, 9],
  [65, 61, 12, 9],
  [46, 65, 13, 9],
];
export const MAPLE = [
  [46, 16, 12, 11],
  [34, 27, 13, 11],
  [58, 27, 13, 11],
  [46, 35, 14, 11],
  [24, 41, 12, 10],
  [68, 41, 12, 10],
  [39, 48, 13, 11],
  [56, 49, 13, 11],
  [15, 56, 11, 9],
  [77, 56, 11, 9],
  [30, 60, 13, 10],
  [62, 60, 13, 10],
  [46, 64, 14, 10],
  [19, 70, 11, 8],
  [73, 70, 11, 8],
  [35, 74, 12, 8],
  [57, 74, 12, 8],
];
/** Jupes du sapin : bas, demi-largeur et hauteur. */
export const SKIRTS = [[94, 36, 25], [79, 32, 24], [64, 27, 22], [50, 22, 20], [37, 17, 17], [26, 11.5, 14], [17, 6.5, 11]];
/** Étages du grand arbre : hauteur, demi-largeur et nombre de bouquets. */
export const BRANCHES = [[24, 34, 3], [40, 62, 5], [58, 86, 6], [76, 104, 7], [94, 114, 8], [112, 110, 7], [128, 92, 6], [140, 60, 4]];

const LEAVES = [
  ['..hh..', '.hbbb.', 'hbbbbd', '.bbbd.', '..dd..'],
  ['.hhh.', 'hbbbb', 'bbbbd', '.ddd.'],
  ['..hh.', '.hbbh', 'hbbbb', 'bbbd.', '.dd..'],
  ['.hh..', 'hbbb.', 'bbbbd', '.bdd.'],
];
/** Feuillage : des bouquets ronds ; chacun a son dessus clair, son dessous sombre, et fait de l'ombre à celui d'en dessous. */
function crown(image, puffs, colors, seed, { gap = 3.6, top = null, under = 0.5, gain = 1 } = {}) {
  const next = random(seed);
  const [x0, x1] = [Math.min(...puffs.map((c) => c[0] - c[2])), Math.max(...puffs.map((c) => c[0] + c[2]))];
  const [y0, y1] = [Math.min(...puffs.map((c) => c[1] - c[3])), Math.max(...puffs.map((c) => c[1] + c[3]))];
  for (const [cx, cy, rx, ry] of [...puffs].sort((a, b) => a[1] - b[1])) {
    // L'ombre du bouquet sur ce qui est derrière lui.
    image.fill(
      cx - rx - 2,
      cy - ry - 2,
      cx + rx + 2,
      cy + ry + 3,
      (px, py) => ((px - cx) / (rx + 1.6)) ** 2 + ((py - cy - 1) / (ry + 1.8)) ** 2 <= 1,
      (x, y) => (image.opaque(x, y) ? colors[1] : null),
    );
    image.ellipse(cx, cy, rx, ry, colors[1]);
    const spots = [];
    const step = gap * 0.8;
    for (let y = cy - ry; y <= cy + ry; y += step)
      for (let x = cx - rx + ((Math.round((y - cy) / step) & 1) * gap) / 2; x <= cx + rx; x += gap) spots.push([x + (next() - 0.5) * 1.6, y + (next() - 0.5) * 1.4]);
    for (const [x, y] of spots.sort((a, b) => a[1] - b[1])) {
      const [u, v] = [(x - cx) / rx, (y - cy) / ry];
      const r2 = u * u + v * v;
      if (r2 > 0.92) continue;
      const own = -0.34 * u - 0.86 * v + 0.34 * Math.sqrt(1 - Math.min(1, r2));
      const [U, V] = [(x - (x0 + x1) / 2) / ((x1 - x0) / 2), (y - (y0 + y1) / 2) / ((y1 - y0) / 2)];
      const whole = -0.3 * U - 0.56 * V - Math.max(0, V - 0.34) * under;
      const light = 0.43 + gain * (own * 0.42 + whole * 0.36) + (next() - 0.5) * 0.12;
      const tone = clamp(Math.round(lerp(1.2, colors.length - 1.5, light)), 1, colors.length - 2);
      const rows = LEAVES[Math.floor(next() * LEAVES.length)];
      const flip = next() < 0.5;
      const palette = top && V < -0.1 + next() * 0.5 ? top : colors;
      rows.forEach((row, dy) =>
        [...row].forEach((mark, i) => {
          if (mark === '.') return;
          const dx = flip ? row.length - 1 - i : i;
          image.set(
            Math.round(x + dx - row.length / 2),
            Math.round(y + dy - rows.length / 2),
            palette[clamp(tone + (mark === 'h' ? 1 : mark === 'd' ? -1 : 0), 1, palette.length - 1)],
          );
        }),
      );
    }
  }
  return image;
}

/** Tronc court, racines en éventail autour du pied. */
function bole(image, cx, top, base, width, seed = 5) {
  const next = random(seed);
  const grain = Array.from({ length: 80 }, () => next());
  const roots = [
    [-1.15, -1.5],
    [-0.5, 2.4],
    [0.42, 3],
    [1.15, -1],
  ];
  for (const [side, drop] of roots) {
    const steps = 16;
    for (let i = 0; i <= steps; i++) {
      const t = i / steps;
      const x = cx + side * width * (0.3 + t * 0.62);
      const y = base - 6 + (drop + 5) * t * t + (1 - t) * -3;
      const r = lerp(width * 0.34, 1.6, t);
      image.ellipse(x, y, r, r * 0.78, (px, py, u, v) => BARK[clamp(Math.round(2.6 - side * 0.8 - v * 1.4 - u * 0.4), 1, 5)]);
    }
  }
  for (let y = top; y < base; y++) {
    const t = (y - top) / (base - top);
    const half = width / 2 + Math.max(0, t - 0.6) ** 2 * width * 0.9;
    for (let x = Math.floor(cx - half); x < Math.ceil(cx + half); x++) {
      const u = (x + 0.5 - cx) / half;
      if (Math.abs(u) > 1) continue;
      const stripe = grain[Math.abs(Math.round(x - cx + Math.sin(y * 0.24 + x * 0.6) * 1.3) + 40) % 80];
      image.set(x, y, BARK[clamp(Math.round((0.6 - u * 0.44 - (1 - t) * 0.5 + (stripe - 0.5) * 0.4) * 5), 1, 5)]);
    }
  }
  return image;
}

const dress = (image, extra, seed, bounds) => {
  const next = random(seed);
  let n = 0,
    tries = 0;
  while (n < extra.count && tries++ < 900) {
    const [x, y] = [Math.floor(lerp(bounds[0], bounds[2], next())), Math.floor(lerp(bounds[1], bounds[3], next()))];
    if (
      ![
        [0, 0],
        [3, 0],
        [0, 3],
        [3, 3],
      ].every(([a, b]) => image.opaque(x + a, y + b))
    )
      continue;
    pixels(image, x, y, extra.rows, extra.colors);
    n++;
  }
  return image;
};

export const BLOSSOM = { count: 26, rows: ['.a.', 'aba', '.a.'], colors: { a: '#ffe3ee', b: '#f58db4' } };

/** Chêne : une grosse boule. */
export function oak(colors, { seed = 3, extra = null, top = null } = {}) {
  const image = new Raster(92, 112);
  bole(image, 46, 66, 105, 15, seed);
  crown(
    image,
    OAK,
    colors,
    seed,
    { top },
  );
  outline(image, colors[0]);
  return extra ? dress(image, extra, seed, [8, 8, 80, 62]) : image;
}

/** Érable : une couronne plus haute, en étages. */
export function maple(colors, { seed = 8, extra = null, top = null } = {}) {
  const image = new Raster(92, 122);
  bole(image, 46, 74, 115, 14, seed);
  crown(
    image,
    MAPLE,
    colors,
    seed,
    { top },
  );
  outline(image, colors[0]);
  return extra ? dress(image, extra, seed, [8, 6, 80, 70]) : image;
}

/** Sapin : des jupes de branches ; on voit le dessus de chacune, et l'ombre qu'elle fait à la suivante. */
export function pine(colors, { seed = 4, snow = false } = {}) {
  const image = new Raster(80, 124);
  const next = random(seed);
  bole(image, 40, 92, 118, 12, seed);
  SKIRTS.forEach(([base, half, height], rank) => {
    const arms = Math.round(half / 2.1);
    const bottomAt = (u) => {
      const a = Math.abs(((((u + 1) / 2) * arms) % 1) - 0.5) * 2;
      return base + Math.sqrt(Math.max(0, 1 - u * u)) * half * 0.26 - a * 5 - Math.abs(u) * 2;
    };
    // Ombre sur l'étage du dessous.
    for (let x = Math.floor(40 - half); x <= 40 + half; x++) {
      const u = (x + 0.5 - 40) / half;
      if (Math.abs(u) > 1) continue;
      const b = Math.round(bottomAt(u));
      for (let k = 0; k < 4; k++) if (image.opaque(x, b + k)) image.set(x, b + k, colors[1]);
    }
    for (let x = Math.floor(40 - half); x <= 40 + half; x++) {
      const u = (x + 0.5 - 40) / half;
      if (Math.abs(u) > 1) continue;
      const [top, bottom] = [base - height * (1 - Math.abs(u) ** 1.12), bottomAt(u)];
      const arm = ((u + 1) / 2) * arms;
      const a = (arm % 1) - 0.5;
      const own = Math.sin(Math.floor(arm) * 7.3 + rank * 3.1) * 0.08;
      for (let y = Math.floor(top); y <= bottom; y++) {
        const v = (y - top) / Math.max(1, bottom - top);
        const needle = valueNoise(x / 1.5 - y * 0.35 * Math.sign(u), y / 2.6, seed + rank) * 0.13;
        const light = 0.56 - u * 0.24 - a * 0.42 - (1 - v) * 0.24 + Math.max(0, v - 0.7) * 0.75 + own + needle;
        let tone = clamp(Math.round(light * (colors.length - 1.2)), 1, colors.length - 2);
        if (snow) {
          const cap = v > 0.34 + a * 0.3 + needle && v < 0.93;
          tone = cap ? clamp(Math.round(5.4 - a * 1.6 - u), 4, 6) : Math.min(3, tone);
        }
        image.set(x, y, colors[tone]);
      }
    }
  });
  return outline(image, colors[0]);
}

export const treeSheet = (list) => {
  const [w, h] = [Math.max(...list.map((i) => i.width)), Math.max(...list.map((i) => i.height))];
  return sheet(w, h, list.length, 1, (image, column) => image.blit(list[column], Math.floor((w - list[column].width) / 2), h - list[column].height));
};

/** Le grand arbre : un géant aux racines étalées, d'où pendent des lianes. */
export function greatTree(colors, vine = LEAF.summer, { snow = false } = {}) {
  const image = new Raster(300, 260);
  const cx = 150;
  const next = random(9);
  const limbPaint = (x, y, u, v) => BARK[clamp(Math.round(3 - u * 1.3 - v * 1.1 + valueNoise(x / 2, y / 8, 3) * 0.9), 1, 5)];
  // Racines : elles courent sur le sol, vers nous et de côté.
  for (const [side, reach, drop, r] of [
    [-1, 78, 4, 13],
    [1, 80, 2, 13],
    [-1, 52, 22, 13],
    [1, 50, 24, 13],
    [-1, 18, 30, 12],
    [1, 22, 29, 12],
  ])
    for (let i = 0; i <= 40; i++) {
      const t = i / 40;
      const x = cx + side * (14 + t * (reach - 14));
      const y = 226 + drop * t + Math.sin(t * 5 + reach) * 2.4 - (1 - t) * 12;
      const w = lerp(r, 2, t ** 0.8);
      image.ellipse(x, y, w, w * 0.72, (px, py, u, v) => BARK[clamp(Math.round(2.8 - v * 1.9 - side * 0.5 + valueNoise(px / 6, py / 2, 5) * 0.6), 1, 5)]);
    }
  for (let y = 120; y < 236; y++) {
    const t = (y - 120) / 116;
    const half = lerp(27, 24, Math.sin(t * 3.1)) + Math.max(0, t - 0.68) ** 2 * 210;
    for (let x = Math.floor(cx - half); x < cx + half; x++) {
      const u = (x + 0.5 - cx) / half;
      if (Math.abs(u) > 1) continue;
      const groove = Math.sin((x - cx) * 0.62 + Math.sin(y * 0.06) * 3) * 0.16 + valueNoise(x / 2.4, y / 12, 4) * 0.2;
      image.set(x, y, BARK[clamp(Math.round((0.6 - u * 0.46 - (1 - t) * 0.42 + groove) * 5), 1, 5)]);
    }
  }
  image.stroke([cx - 12, 156], [cx - 46, 146], [cx - 76, 116], 12, 7, limbPaint);
  image.stroke([cx + 12, 156], [cx + 46, 146], [cx + 76, 116], 12, 7, limbPaint);
  image.ellipse(cx + 3, 196, 8.5, 11, BARK[1]);
  image.ellipse(cx + 3.6, 197, 6.4, 8.6, '#1d1018');
  image.ellipse(cx, 191, 6, 3, BARK[2]);
  if (!snow)
    for (let i = 0; i < 70; i++) {
      const [x, y] = [Math.round(cx + (next() - 0.5) * 130), Math.round(216 + next() * 40)];
      if (image.opaque(x, y) && image.opaque(x + 2, y + 2)) pixels(image, x, y, ['.aa.', 'abbc', '.cc.'], { a: vine[5], b: vine[4], c: vine[3] });
    }
  const hang = (x, y, length, bow) => {
    for (let i = 0; i < length; i++) {
      const at = Math.round(x + Math.sin((i / length) * Math.PI) * bow);
      image.set(at - 1, y + i, vine[1]);
      image.set(at, y + i, vine[i % 6 < 3 ? 4 : 3]);
      image.set(at + 1, y + i, vine[2]);
      image.set(at + 2, y + i, vine[1]);
      if (i % 8 === 4)
        pixels(image, at + (i % 16 === 4 ? 2 : -5), y + i - 1, i % 16 === 4 ? ['.ab.', 'abbc', '.cc.'] : ['.ba.', 'cbba', '.cc.'], { a: vine[5], b: vine[4], c: vine[2] });
    }
    pixels(image, Math.round(x) - 2, y + length - 2, ['.ab.', 'abbc', 'bbcc', '.cc.'], { a: vine[5], b: vine[4], c: vine[2] });
  };
  hang(cx - 62, 128, 66, 3);
  hang(cx + 60, 128, 60, -3);
  const puffs = [];
  for (const [y, half, count] of BRANCHES)
    for (let i = 0; i < count; i++)
      puffs.push([cx + lerp(-half, half, count === 1 ? 0.5 : i / (count - 1)) + (next() - 0.5) * 8, y + (next() - 0.5) * 7, 19 + next() * 5, 15 + next() * 4]);
  crown(image, puffs, colors, 17, { gap: 3.8, under: 0.7 });
  hang(cx - 98, 118, 84, -3);
  hang(cx - 34, 144, 40, 2);
  hang(cx + 36, 146, 48, -2);
  hang(cx + 100, 116, 92, 3);
  hang(cx - 78, 132, 48, 2);
  hang(cx + 80, 132, 56, -2);
  return outline(image, colors[0]);
}
