// Arbres en vue plongeante : couronne éclairée par le dessus, dessous dans l'ombre, racines étalées sur le sol.
import { Raster, clamp, lerp, random, sheet, valueNoise } from './kit.mjs';
import { BARK, LEAF, NEEDLE, outline, pixels } from './art.mjs';

// Les formes, partagées avec leurs ombres (shadows.mjs).
/** Bouquets de feuilles du chêne et de l'érable : milieu, largeur et hauteur. De grosses masses, et de petites au bord. */
export const OAK = [[45, 21, 19, 15], [24, 30, 16, 13], [68, 30, 16, 13], [13, 45, 11, 10], [80, 46, 10, 9], [46, 40, 20, 14], [27, 53, 17, 12], [66, 53, 17, 12], [46, 62, 17, 10]];
export const MAPLE = [[46, 14, 13, 12], [32, 27, 14, 12], [60, 29, 14, 12], [46, 38, 16, 12], [19, 46, 13, 11], [73, 48, 13, 11], [38, 54, 16, 12], [62, 61, 16, 11], [16, 65, 12, 9], [79, 66, 11, 8], [37, 71, 17, 10], [60, 75, 13, 8]];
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

/** Feuilles, de la plus grande à la plus petite : `h` accroche la lumière, `d` reste à l'ombre. */
const LEAVES = [
  ['..hhh.', '.hbbbb', 'hbbbbb', 'bbbbd.', '.bdd..'],
  ['.hh...', 'hbbbb.', 'bbbbbb', '.bbbbd', '...dd.'],
  ['..hh..', '.hbbh.', 'hbbbbb', '.bbbd.', '..dd..'],
  ['.hhb.', 'hbbbb', 'bbbbd', '.dd..'],
];
/**
 * Feuillage : des bouquets ronds. La lumière tombe d'en haut à gauche sur l'arbre entier, puis sur chaque bouquet : une calotte
 * claire, un ventre sombre et bleuté, et une ombre franche sur le bouquet de derrière. Les feuilles suivent ces masses.
 */
export function crown(image, puffs, colors, seed, { gap = 3.6, top = null, under = 0.5, gain = 1, leaves = LEAVES } = {}) {
  const next = random(seed);
  const [x0, x1] = [Math.min(...puffs.map((c) => c[0] - c[2])), Math.max(...puffs.map((c) => c[0] + c[2]))];
  const [y0, y1] = [Math.min(...puffs.map((c) => c[1] - c[3])), Math.max(...puffs.map((c) => c[1] + c[3]))];
  const step = gap * 0.94;
  for (const [cx, cy, rx, ry] of [...puffs].sort((a, b) => a[1] + a[3] * 0.3 - b[1] - b[3] * 0.3)) {
    // L'ombre du bouquet sur ce qui est derrière lui : elle suit ses feuilles, un peu plus bas à droite.
    image.fill(cx - rx - 3, cy - ry - 3, cx + rx + 4, cy + ry + 4, (px, py) => ((px - cx - 0.8) / (rx + 2 + Math.sin(px * 0.9 + py) * 0.8)) ** 2 + ((py - cy - 0.6) / (ry + 2.2)) ** 2 <= 1, (x, y) => (image.opaque(x, y) ? colors[1] : null));
    image.ellipse(cx, cy, rx - 0.6, ry - 0.6, colors[1]);
    const spots = [];
    for (let y = cy - ry + 0.6; y <= cy + ry; y += step)
      for (let x = cx - rx + ((Math.round((y - cy) / step) & 1) * gap * 1.16) / 2; x <= cx + rx; x += gap * 1.16) spots.push([x + (next() - 0.5) * 2, y + (next() - 0.5) * 1.6]);
    for (const [x, y] of spots.sort((a, b) => a[1] - b[1])) {
      const [u, v] = [(x - cx) / rx, (y - cy) / ry];
      const r2 = u * u + v * v;
      if (r2 > 0.98) continue;
      const own = -0.46 * u - 0.86 * v + 0.42 * Math.sqrt(1 - Math.min(1, r2));
      const [U, V] = [(x - (x0 + x1) / 2) / ((x1 - x0) / 2), (y - (y0 + y1) / 2) / ((y1 - y0) / 2)];
      const whole = -0.36 * U - 0.62 * V - Math.max(0, V - 0.3) * under;
      const light = 0.43 + gain * (own * 0.5 + whole * 0.3) + (next() - 0.5) * 0.06;
      const tone = clamp(Math.round(lerp(1, colors.length - 1.3, light)), 1, colors.length - 2);
      const rows = leaves[Math.floor(next() * leaves.length)];
      const flip = u > 0.2 ? next() < 0.8 : next() < 0.3;
      const palette = top && V < -0.1 + next() * 0.5 ? top : colors;
      rows.forEach((row, dy) =>
        [...row].forEach((mark, i) => {
          if (mark === '.') return;
          const dx = flip ? row.length - 1 - i : i;
          // Un reflet ne se voit que dans la lumière, un creux que dans l'ombre : le reste garde ses aplats.
          const by = mark === 'h' ? (light > 0.4 ? 1 : 0) : mark === 'd' ? -1 : 0;
          image.set(Math.round(x + dx - row.length / 2), Math.round(y + dy - rows.length / 2), palette[clamp(tone + by, 1, palette.length - 1)]);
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

/** Ce qui fait vivre un arbre : deux branches qui s'ouvrent sous la couronne, l'ombre du feuillage sur le tronc, l'herbe au pied. */
export const limbs = (image, cx, top, spread) => {
  for (const side of [-1, 1]) image.stroke([cx + side * 3, top + 16], [cx + side * 8, top + 6], [cx + side * spread, top - 6], 4.6, 2.6, (x, y, u) => BARK[clamp(Math.round(2.9 - u * 1.3 - side * 0.5 + valueNoise((x - side * y * 0.4) / 1.6, y / 7, 6) * 1.5), 1, 5)]);
  return image;
};
export const shaded = (image, cx, top) => {
  for (let y = top; y < top + 14; y++) for (let x = cx - 26; x < cx + 26; x++) { const tone = image.opaque(x, y) ? BARK.indexOf(image.get(x, y)) : -1; if (tone > 0 && y < top + 9 + Math.sin(x * 0.9) * 2) image.set(x, y, BARK[Math.max(1, tone - 2)]); }
  return image;
};
/** Quelques brins d'herbe entre les racines, sans contour, pour que l'arbre pousse de la prairie ; l'hiver, un bourrelet de neige. */
export const foot = (image, cx, base, colors) => {
  const isSnowy = colors === LEAF.snow || colors === NEEDLE.snow;
  for (const [dx, dy, flip] of [[-20, 0, false], [-8, 3, true], [5, 2, false], [16, 1, true]])
    pixels(image, cx + dx, base - 5 + dy, isSnowy ? ['.......', '..aaa..', '.aaaaa.', 'babbbab'] : ['..a....', 'a.b..a.', 'b.ba.b.', '.cbbcb.', '..cbc..'], isSnowy ? { a: '#ffffff', b: '#cfe2f3' } : { a: '#a5d65f', b: '#5fb04a', c: '#2f8240' }, flip);
  return image;
};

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
export function oak(colors, { seed = 3, extra = null, top = null, puffs = OAK } = {}) {
  const image = new Raster(92, 112);
  limbs(bole(image, 46, 62, 105, 15, seed), 46, 66, 21);
  shaded(image, 46, 66);
  crown(
    image,
    puffs,
    colors,
    seed,
    { top },
  );
  foot(outline(image, colors[0]), 46, 107, colors);
  return extra ? dress(image, extra, seed, [8, 8, 80, 62]) : image;
}

/** Érable : une couronne plus haute, en étages. */
export function maple(colors, { seed = 8, extra = null, top = null, puffs = MAPLE } = {}) {
  const image = new Raster(92, 122);
  limbs(bole(image, 46, 72, 115, 14, seed), 46, 77, 19);
  shaded(image, 46, 78);
  crown(
    image,
    puffs,
    colors,
    seed,
    { top },
  );
  foot(outline(image, colors[0]), 46, 117, colors);
  return extra ? dress(image, extra, seed, [8, 6, 80, 70]) : image;
}

/** Sapin : des rameaux lourds, étage par étage ; chacun retombe vers sa pointe, qui prend la lumière, et ombre l'étage d'en dessous. */
export function pine(colors, { seed = 4, snow = false } = {}) {
  const image = new Raster(80, 124);
  const next = random(seed);
  bole(image, 40, 92, 118, 12, seed);
  shaded(image, 40, 96);
  SKIRTS.forEach(([base, half, height], rank) => {
    // L'ombre de l'étage sur celui d'en dessous, puis son cœur sombre.
    const hem = (u) => base + Math.sqrt(Math.max(0, 1 - u * u)) * half * 0.27;
    for (let x = Math.floor(40 - half); x <= 40 + half; x++) {
      const u = (x + 0.5 - 40) / half;
      if (Math.abs(u) > 1) continue;
      for (let y = Math.floor(base - height * (1 - Math.abs(u) ** 1.1) * 0.9); y < hem(u) + 3; y++) if (y < hem(u) - 3 || image.opaque(x, y)) image.set(x, y, colors[1]);
    }
    const arms = Math.max(5, Math.round(half / 3.2));
    const boughs = Array.from({ length: arms }, (_, i) => Math.PI * ((i + 0.5) / arms)).sort((a, b) => Math.sin(a) - Math.sin(b));
    for (const a of boughs) {
      const reach = half * (0.95 + next() * 0.12);
      const [tx, ty] = [40 + Math.cos(a) * reach, base + Math.sin(a) * reach * 0.27 + next() * 1.5];
      const [sx, sy] = [40 + Math.cos(a) * half * 0.12, base - height * 0.86];
      const wide = 2 + half * 0.115;
      const steps = Math.ceil(Math.hypot(tx - sx, ty - sy) * 1.4);
      for (let k = 0; k <= steps; k++) {
        const s = k / steps;
        const [x, y] = [lerp(sx, tx, s ** 0.9), lerp(sy, ty, s ** 1.25)];
        const w = wide * Math.min(1, 0.35 + s * 0.9) * (s > 0.82 ? 1 - (s - 0.82) * 4.4 : 1);
        for (let d = -Math.ceil(w); d <= w; d++) {
          const edge = Math.abs(d) / Math.max(0.6, w);
          if (edge > 1) continue;
          const comb = (k + Math.abs(d) * 1.4) % 5 < 1.5 ? -0.9 : 0.25;
          const light = 0.5 + s * 2.6 + (s > 0.78 ? 1.1 : 0) - (d / wide) * 1.7 - Math.cos(a) * 0.7 + comb * 0.7 + rank * 0.1;
          const [px, py] = [Math.round(x + d), Math.round(y + Math.abs(d) * 0.75)];
          let tone = clamp(Math.round(light), 1, colors.length - 2);
          if (snow) tone = s > 0.3 && d < wide * 0.45 && s < 0.93 ? clamp(Math.round(4.2 + s - (d / wide) - Math.cos(a) * 0.7), 4, 6) : Math.min(3, tone);
          image.set(px, py, colors[tone]);
        }
      }
    }
  });
  return foot(outline(image, colors[0]), 40, 119, snow ? LEAF.snow : LEAF.summer);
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
