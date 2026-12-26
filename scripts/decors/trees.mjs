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
/** Masses de feuillage du grand arbre, du fond vers l'avant : milieu, demi-largeur et demi-hauteur. */
export const CANOPY = [[150, 50, 58, 40], [84, 72, 50, 36], [218, 68, 52, 37], [150, 84, 60, 36], [46, 112, 41, 29], [256, 108, 40, 30], [106, 120, 42, 26], [196, 118, 44, 27]];
/** Les bouquets d'une masse : un cœur, puis une couronne de bouquets inégaux. */
export const clumps = ([cx, cy, rx, ry], next) => {
  const count = Math.round(rx / 5.6);
  const ring = Array.from({ length: count }, (_, i) => {
    const turn = ((i + next() * 0.6) / count) * Math.PI * 2;
    const r = 11 + next() * 8;
    return [cx + Math.cos(turn) * (rx - r * 0.8), cy + Math.sin(turn) * (ry - r * 0.62), r, r * 0.82];
  });
  return [...ring, [cx - rx * 0.24, cy - ry * 0.12, rx * 0.44, ry * 0.52], [cx + rx * 0.28, cy + ry * 0.1, rx * 0.42, ry * 0.5]];
};

const LEAVES = [
  ['..hh..', '.hbbb.', 'hbbbbd', '.bbbd.', '..dd..'],
  ['.hhh.', 'hbbbb', 'bbbbd', '.ddd.'],
  ['..hh.', '.hbbh', 'hbbbb', 'bbbd.', '.dd..'],
  ['.hh..', 'hbbb.', 'bbbbd', '.bdd.'],
];
/** Feuillage : des bouquets ronds ; chacun a son dessus clair, son dessous sombre, et fait de l'ombre à celui d'en dessous. */
export function crown(image, puffs, colors, seed, { gap = 3.6, top = null, under = 0.5, gain = 1 } = {}) {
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
export function bole(image, cx, top, base, width, seed = 5) {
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

/** Le grand arbre : un géant noueux et moussu, creusé d'une tanière, d'où pendent des lianes fleuries. */
export function greatTree(colors, vine = LEAF.summer, { snow = false } = {}) {
  const image = new Raster(300, 260);
  const cx = 150;
  const next = random(9);
  const bark = (light) => BARK[clamp(Math.round(light), 1, 5)];
  /** Écorce d'une branche ou d'une racine : des côtes qui filent dans sa longueur. */
  const limb = (seed) => (x, y, u, v) => bark(3 - u * 1.5 - v * 0.5 + valueNoise(x / 2.2 + seed, y / 7, 3) * 1.1);
  const root = (from, bend, to, r, seed) => {
    image.stroke([from[0] + 2, from[1] + 4], [bend[0] + 2, bend[1] + 4], [to[0] + 2, to[1] + 3], r, 1.6, BARK[0]);
    image.stroke(from, bend, to, r, 1.4, (x, y, u, v) => bark(3.2 - v * 1.4 - u * 0.8 + valueNoise(x / 7 + seed, y / 2.2, 5) * 1));
  };
  // Les racines du fond, le tronc torsadé, puis celles qui viennent vers nous.
  root([134, 208], [104, 224], [64, 222], 11, 1);
  root([128, 216], [110, 236], [72, 240], 9, 7);
  root([168, 208], [196, 224], [240, 218], 11, 2);
  root([174, 216], [196, 238], [234, 236], 9, 8);
  image.stroke([118, 150], [92, 134], [70, 108], 11, 6, limb(4));
  image.stroke([182, 150], [212, 134], [232, 104], 11, 6, limb(5));
  image.stroke([150, 150], [156, 120], [150, 84], 15, 9, limb(6));
  for (let y = 128; y < 238; y++) {
    const t = (y - 128) / 110;
    const lean = Math.sin(t * 2.6 + 0.4) * 5 - 2;
    const half = 33 - Math.sin(t * Math.PI) * 6 + Math.max(0, 0.22 - t) * 60 + Math.max(0, t - 0.62) ** 2 * 170;
    for (let x = Math.floor(cx + lean - half); x < cx + lean + half; x++) {
      const u = (x + 0.5 - cx - lean) / half;
      if (Math.abs(u) > 1 || (t > 0.9 && Math.abs(u) > 1 - (t - 0.9) * 3)) continue;
      // Des côtes qui tournent autour du tronc, chacune éclairée d'un côté.
      const turn = Math.asin(u) * 2.6 + t * 1.5 + Math.sin(y * 0.05) * 0.3;
      const rib = turn - Math.floor(turn);
      const light = 2.9 - u * 1.7 - Math.max(0, 0.3 - t) * 5 + (rib < 0.16 ? -1.5 : rib < 0.36 ? 0.9 : 0) + valueNoise(x / 2, y / 9, 4) * 0.8;
      image.set(x, y, bark(light));
    }
  }
  root([128, 224], [118, 246], [92, 252], 11, 3);
  root([174, 224], [182, 248], [212, 251], 11, 4);
  root([144, 230], [146, 248], [128, 257], 9, 5);
  root([162, 230], [160, 246], [172, 257], 9, 6);
  // La tanière, son bourrelet d'écorce et une lueur au fond.
  image.ellipse(cx - 1, 198, 15.5, 20, (x, y, u, v) => bark(3.6 - u * 1.2 - v * 1.6));
  image.ellipse(cx, 200, 11.5, 16, (x, y, u, v) => (Math.hypot(u, v) > 0.84 ? BARK[0] : v > 0.35 ? '#3a1f2c' : '#1a0e18'));
  for (const x of [145, 152]) image.rect(x, 196, 3, 3, '#ffe48d').set(x, 196, '#fffbe0');
  // Mousse sur les racines et les côtes, champignons au pied.
  const moss = snow ? LEAF.snow : vine;
  for (let y = 140; y < 258; y++)
    for (let x = 60; x < 244; x++) {
      const thick = valueNoise(x / 11, y / 6, 21) + valueNoise(x / 3, y / 3, 8) * 0.35 - (y > 210 ? 0.3 : 0.62);
      if (thick < 0 || !image.opaque(x, y) || !image.opaque(x, y + 2) || Math.hypot((x - 150) / 17, (y - 199) / 22) < 1) continue;
      image.set(x, y, moss[clamp(Math.round((snow ? 5 : 2.4) + thick * 4), 2, 6)]);
    }
  if (!snow)
    for (const [x, y, w] of [[112, 206, 7], [118, 214, 5], [190, 196, 6], [186, 205, 5]]) {
      image.ellipse(x, y + 2, w, 2.6, '#8a2c32');
      image.ellipse(x, y, w, 3, (px, py, u, v) => (Math.abs(u + 0.3) < 0.18 && v < 0.3 ? '#fff3e0' : v < -0.2 ? '#f0665a' : '#cf3f47'));
    }
  /** Une liane souple, plus fine vers le bas, feuillue des deux côtés, parfois fleurie. */
  const hang = (x, y, length, bow, petal = null) => {
    const path = (i) => x + Math.sin((i / length) * 2.6) * bow + Math.sin(i / 9 + x) * 0.8;
    for (let i = 0; i < length; i++) {
      const at = Math.round(path(i));
      if (i < length * 0.7) image.set(at - 1, y + i, vine[1]).set(at + 1, y + i, vine[2]);
      image.set(at, y + i, vine[i % 7 < 3 ? 4 : 3]);
    }
    for (let i = 5; i < length; i += 5 + Math.floor(next() * 4)) {
      const isLeft = next() < 0.5;
      const at = Math.round(path(i));
      const leaf = i < length * 0.6 ? ['.aab.', 'abbbc', '.bcc.'] : ['.ab', 'abc'];
      pixels(image, isLeft ? at - leaf[0].length : at + 1, y + i - 1, leaf, { a: vine[5], b: vine[4], c: vine[2] }, isLeft);
    }
    // Elle sort d'une touffe, pas du vide.
    pixels(image, Math.round(path(0)) - 4, y - 3, ['..ab.ab..', '.abbabbc.', 'abbcbbbcc', '.bccbcc..', '...cc....'], { a: colors[5], b: colors[3], c: colors[2] });
    const [bx, by] = [Math.round(path(length)), y + length];
    if (petal && !snow) pixels(image, bx - 3, by - 2, ['..pp...', '.pPPp..', 'pPyyPp.', 'pPyyPd.', '.dPPd..', '..dd...'], { p: petal[1], P: petal[2], y: '#ffe48d', d: petal[0] });
    else pixels(image, bx - 1, by - 1, ['.a.', 'abc', '.c.'], { a: vine[5], b: vine[4], c: vine[2] });
  };
  const pink = ['#a8407a', '#ef7fb6', '#ffc4df'];
  const gold = ['#b86a22', '#f7a83c', '#ffd987'];
  hang(78, 116, 70, 4);
  hang(224, 112, 78, -4, pink);
  hang(118, 128, 40, 3);
  hang(184, 130, 36, -3);
  // Le feuillage, masse après masse : chacune fait de l'ombre à celles de derrière.
  CANOPY.forEach((mass, i) => {
    const [mx, my, rx, ry] = mass;
    image.fill(mx - rx - 4, my - ry, mx + rx + 4, my + ry + 8, (x, y) => image.opaque(x, y) && ((x - mx) / (rx - 3)) ** 2 + ((y - my - 4) / (ry + 3)) ** 2 < 1, () => colors[1]);
    crown(image, clumps(mass, next), colors, 17 + i * 3, { gap: 3.4, under: 0.55, gain: 1.15 });
  });
  hang(26, 128, 62, 3, gold);
  hang(52, 134, 88, -4);
  hang(96, 140, 46, 3, pink);
  hang(204, 138, 52, -3, gold);
  hang(246, 132, 84, 4);
  hang(274, 126, 58, -3, pink);
  return outline(image, colors[0]);
}
