// Les décorations du jardin : pierre taillée, bois sculpté, fer, paille et toile. Chaque volume se construit tranche par tranche.
import { Raster, clamp, cover, INK, lerp, mix, sheet, TAU, valueNoise } from './kit.mjs';
import { LEAF, foliage, pixels, ramp } from './art.mjs';
import { hash } from './build.mjs';
import { balloon, CREAM, PAINT } from './fair.mjs';
import { layer, ROCKS } from './objects.mjs';
import { snowOn, tuft } from './plants.mjs';
import { Shade } from './shade.mjs';

const { coral, blue, green, yellow, violet, pink, teal, orange, navy, gold } = PAINT;
export const tone = (colors, value) => colors[clamp(Math.round(value), 0, colors.length - 1)];
export const OAK = ramp('#2f1722 #562d28 #7d4730 #a4653a #c78949 #e2b063 #f5d694');
const IRON = ramp('#17131f #2c2838 #474357 #6b6880 #9a99ad #cfd0d9');
const GILT = ramp('#4a2413 #8a4f1d #c47f26 #e8ac38 #f9d264 #ffec9e #fffbe0');
const STRAW = ramp('#4a2618 #7f4a20 #b37429 #d99b38 #f0c159 #fbe08c #fff3c0');
const GREENS = LEAF.summer;

/** Lumière sur un corps rond : la plus vive un peu à gauche du milieu. */
export const round = (u) => Math.cos(Math.asin(clamp(u, -1, 1)) + 0.6) - 0.55;

/**
 * Objet tourné : des tranches rondes empilées, du pied vers le haut. `profile` : [hauteur, rayon]… ;
 * `paint({ u, a, h, slope, x, y })` : `a` fait le tour de l'objet, `slope` est positif là où il se resserre.
 */
export function lathe(image, cx, base, profile, paint, { flat = 0.38, cap = null, ink = INK } = {}) {
  const top = profile.at(-1)[0];
  const radius = (h) => {
    const i = Math.max(1, profile.findIndex(([at]) => at >= h));
    const [[h0, r0], [h1, r1]] = [profile[i - 1], profile[i]];
    return h1 === h0 ? r1 : lerp(r0, r1, clamp((h - h0) / (h1 - h0), 0, 1));
  };
  const middle = base - profile[0][1] * flat;
  layer(
    image,
    (one) => {
      for (let h = 0; h <= top; h++) {
        const r = radius(h);
        const slope = r - radius(Math.min(top, h + 1));
        one.ellipse(cx, middle - h, r, r * flat, (x, y, u, v) => (h === top && cap ? cap(u, v, x, y) : paint({ u, v, a: Math.asin(clamp(u, -1, 1)) / Math.PI + 0.5, h, slope, x, y })));
      }
    },
    ink,
  );
  return { middle, top: middle - top };
}

/** Pierre taillée, assise par assise. `moss` : jusqu'à quelle hauteur la mousse grimpe. */
const masonry =
  (colors, { row = 6, around = 9, seed = 1, base = 3.3, moss = 0 } = {}) =>
  ({ u, a, h, slope, x, y }) => {
    const line = Math.floor(h / row);
    const k = h - line * row;
    const at = a * around + (line % 2) * 0.5;
    const f = at - Math.floor(at);
    if (moss && valueNoise(x / 4, y / 3, seed + 5) > 0.1 + h / moss) return tone(GREENS, 3 + round(u) * 2 + (hash(x, y) - 0.5) * 1.4);
    const seam = k === 0 || f < 0.09 ? -1.6 : k === row - 1 || f < 0.2 ? 0.7 : 0;
    return tone(colors, base + round(u) * 2.6 + seam + (hash(line, Math.floor(at), seed) - 0.5) * 1.3 + valueNoise(x / 2.4, y / 1.8, seed) * 0.55 + clamp(slope, -1, 1));
  };
/** Pierre polie, à peine veinée. */
const carved =
  (colors, { base = 3.4, seed = 2, flutes = 0 } = {}) =>
  ({ u, a, h, slope, x, y }) =>
    tone(colors, base + round(u) * 2.8 + clamp(slope, -1, 1) * 1.1 + valueNoise(x / 3, y / 2.2, seed) * 0.6 - (flutes && (a * flutes) % 1 < 0.3 ? 1 : 0));
/** Bois tourné : fibres couchées le long du cercle. */
export const turned =
  (colors = OAK, { base = 3.4, seed = 1 } = {}) =>
  ({ u, h, slope, x }) =>
    tone(colors, base + round(u) * 2.8 + clamp(slope, -1, 1) + valueNoise(x / 6, h / 1.3, seed) * 0.8);
/** Une boule qui a du grain. */
export const orb =
  (colors, base = 3.3, seed = 1, grain = 0.5) =>
  (x, y, u, v) =>
    tone(colors, base - (u * 0.7 + v * 0.85) * 1.9 + (Math.hypot(u, v) > 0.88 && u + v > 0 ? 0.7 : 0) + valueNoise(x / 2.4, y / 2, seed) * grain);

const grass = (image, spots, colors = GREENS) => spots.forEach(([x, y]) => tuft(image, x, y - 5, colors));
/** Un lierre : quelques touffes serrées, cernées à part. */
const ivy = (image, clumps, seed) => layer(image, (one) => foliage(one, clumps, GREENS, seed, { gap: 2.6 }), GREENS[0]);

// ── La fontaine ──────────────────────────────────────────────────────────────

const WATER = ramp('#1f5f9c #2f82c0 #46a3d8 #74c4ea #b2e4f6 #f2fcff');
const FOUNTAIN = [116, 116];
const fountain = (colors = ROCKS, green = true) => () =>
  sheet(...FOUNTAIN, 4, 1, (image, frame) => {
    const cx = 58;
    const phase = (frame / 4) * TAU;
    /** L'eau d'une vasque : la paroi du fond, puis la surface, ridée autour du milieu. */
    const pool = (cy, r, flat, sunk, rings) => {
      const inside = (x, y, dy = 0, grow = 0) => Math.hypot((x + 0.5 - cx) / (r + grow), (y + 0.5 - cy - dy) / ((r + grow) * flat)) < 1;
      cover(image, cx - r - 2, cy - r, cx + r + 2, cy + r, (x, y) => {
        if (!inside(x, y)) return inside(x, y, 0, 1.4) ? colors[1] : null;
        if (!inside(x, y, sunk)) return tone(colors, 1.6 + (x < cx ? -0.5 : 0.6) + (hash(x >> 3, y >> 2) - 0.5));
        if (!inside(x, y, sunk + 1)) return WATER[4];
        const [u, v] = [(x + 0.5 - cx) / r, (y + 0.5 - cy - sunk) / (r * flat)];
        const d = Math.hypot(u, v);
        const wave = Math.sin(d * rings - phase) * 0.7 + valueNoise(x / 6, y / 2.4, 3) * 0.9 + valueNoise(x / 3, y / 1.6 + Math.sin(phase), 8) * 0.35;
        return tone(WATER, 1.7 + (v + u * 0.5) * 0.7 + (wave > 0.95 ? 2.6 : wave > 0.5 ? 1 : wave < -0.8 ? -0.8 : 0));
      });
    };
    /** Un filet d'eau, du bord d'une vasque à la surface d'en dessous. */
    const fall = ([x0, y0], [x1, y1], wide, seed, arc = 0) => {
      const steps = Math.ceil(Math.abs(y1 - y0) + arc * 2 + Math.abs(x1 - x0));
      for (let i = 0; i <= steps; i++) {
        const t = i / steps;
        const x = Math.round(lerp(x0, x1, Math.sqrt(t) * 0.4 + t * 0.6));
        const y = Math.round(lerp(y0, y1, t * t * 0.6 + t * 0.4) - Math.sin(t * Math.PI) * arc);
        const bright = (y - frame * 3 + seed * 5 + 60) % 12 < 4;
        for (let k = 0; k < wide; k++) image.set(x + k, y, bright ? '#ffffff' : k === 0 ? '#dcf5fc' : k === wide - 1 && wide > 2 ? '#6fbde4' : '#a9def3');
      }
      const splash = (frame + seed) % 4;
      for (const [dx, dy] of [[-2, 0], [-1, 1], [0, 1], [1, 1], [2, 1], [3, 0], [-3 - (splash >> 1), -splash], [4 + (splash >> 1), -splash]]) image.set(x1 + dx, y1 + dy, '#ffffff');
    };
    const spokes = (list, draw) => list.forEach((deg, i) => draw(Math.cos((deg / 180) * Math.PI), Math.sin((deg / 180) * Math.PI), i));

    // Le grand bassin.
    const basin = lathe(image, cx, 113, [[0, 53], [3, 53], [4, 50], [13, 50], [14, 54], [18, 54]], (at) => (at.h > 3 && at.h < 14 ? masonry(colors, { row: 5, around: 13, seed: 4, base: 3, moss: green ? 9 : 0 }) : masonry(colors, { row: 19, around: 9, seed: 7, base: 3.6 }))(at), {
      flat: 0.4,
      cap: (u, v, x, y) => tone(colors, 4.9 - u * 0.5 - v * 0.2 + valueNoise(x / 3, y / 2, 3) * 0.7 - (((Math.atan2(v, u) / TAU) * 18 + 18) % 1 < 0.07 ? 2 : 0)),
    });
    pool(basin.top, 47, 0.38, 5, 21);
    const surface = basin.top + 5;
    if (green) {
      for (const [x, y] of [[24, 7], [88, 9], [32, 12]]) {
        image.ellipse(x, surface + y - 0.4, 5, 2.4, GREENS[1]).ellipse(x, surface + y - 1, 4.4, 1.9, (px) => (px < x ? GREENS[5] : GREENS[4]));
        image.set(x + 2, surface + y - 1, WATER[1]).set(x + 3, surface + y - 1, WATER[1]);
      }
      pixels(image, 86, surface + 3, ['.a.', 'aba', 'cac'], { a: pink[4], b: yellow[4], c: pink[3] });
    }
    // L'eau du fond passe derrière le pied.
    const bowlY = surface - 38;
    spokes([215, 325], (c, s, i) => fall([cx + c * 26, bowlY + s * 9], [Math.round(cx + c * 32), Math.round(surface + s * 9)], 2, i));
    lathe(image, cx, surface + 5, [[0, 13], [3, 13], [4, 10], [6, 8], [12, 6], [18, 6], [21, 9], [23, 9], [24, 7], [27, 12], [30, 19], [33, 26], [35, 28], [38, 28]], (at) => {
      if (at.h > 34) return masonry(colors, { row: 40, around: 7, seed: 2, base: 3.8 })(at);
      if (at.h > 24) return tone(colors, 2.7 + round(at.u) * 2.6 - ((at.a * 13) % 1 < 0.22 ? 1.3 : (at.a * 13) % 1 < 0.45 ? 0.6 : 0));
      return carved(colors, { base: 3.3, seed: 6, flutes: at.h > 5 && at.h < 20 ? 9 : 0 })(at);
    }, { cap: (u, v) => tone(colors, 5 - u * 0.6) });
    const bowl = surface + 5 - 13 * 0.38 - 38;
    pool(bowl, 24, 0.36, 2, 12);
    // Le haut : une colonne, et une Poké Ball sculptée d'où jaillit l'eau.
    lathe(image, cx, bowl + 5, [[0, 8], [2, 8], [3, 5], [9, 4], [12, 7], [14, 7]], carved(colors, { base: 3.7, seed: 9 }));
    const top = bowl - 17;
    layer(image, (one) => one.ellipse(cx, top, 8, 7.8, (x, y, u, v) => {
      const belt = Math.abs(v - 0.16 + u * u * 0.2);
      if (Math.hypot(u, v - 0.16) < 0.2) return colors.at(-1);
      if (belt < 0.12 || Math.hypot(u, v - 0.16) < 0.38) return colors[1];
      return orb(colors, 3.9, 5, 0.4)(x, y, u, v);
    }));
    for (const [side, i] of [[-1, 0], [1, 1]]) fall([cx - 1, top - 9], [cx + side * 15, bowl + 5], 2, i * 3 + 1, 5);
    image.rect(cx - 1, top - 12 - (frame % 2), 3, 5, '#ffffff').rect(cx, top - 14 + (frame % 3), 1, 2, '#c5ebf8');
    spokes([158, 125, 90, 55, 22], (c, s, i) => fall([Math.round(cx + c * 27) - 1, Math.round(bowl + s * 10) + 1], [Math.round(cx + c * 34) - 1, Math.round(surface + s * 12)], i % 2 ? 2 : 3, i * 2));
    if (green) {
      ivy(image, [[14, 97, 7, 5], [10, 90, 5, 4], [20, 103, 6, 4], [12, 83, 3, 3]], 5);
      ivy(image, [[98, 102, 6, 4], [103, 97, 4, 4]], 9);
      for (const [x, y] of [[12, 94], [19, 101], [99, 100]]) pixels(image, x, y, ['.a.', 'aba', '.a.'], { a: '#ffffff', b: yellow[4] });
      grass(image, [[33, 114], [44, 115], [76, 115], [90, 111]]);
    }
    return image;
  });

// ── La statue ────────────────────────────────────────────────────────────────

const statue = (colors = ROCKS, green = true) => () => {
  const image = new Raster(60, 82);
  /** Une dalle : son dessus, puis sa face aux arêtes usées. */
  const slab = (x0, x1, foot, depth, height, seed, face = null) =>
    layer(image, (one) => {
      cover(one, x0, foot - height - depth, x1, foot - height, (x, y) => (((x === x0 || x === x1 - 1) && y === foot - height - depth) ? null : tone(colors, 4.9 - ((x - x0) / (x1 - x0)) * 0.8 + valueNoise(x / 3, y / 2, seed) * 0.8)));
      cover(one, x0, foot - height, x1, foot, (x, y) => {
        const [k, l] = [x - x0, y - foot + height];
        const own = face?.(k, l, x, y);
        if (own) return own;
        const worn = l === 0 ? 1.6 : l === height - 1 ? -1.2 : k === 0 ? 0.9 : k >= x1 - x0 - 2 ? -1.2 : 0;
        if (green && valueNoise(x / 4, y / 3, seed + 3) > 0.25 + (foot - y) / 14) return tone(GREENS, 3.4 - k / 40 + (hash(x, y) - 0.5) * 1.6);
        return tone(colors, 3.1 + worn - (k / (x1 - x0)) * 1.1 + valueNoise(x / 3, y / 2.2, seed) * 0.9 + (hash(x, y, seed) > 0.95 ? -1 : 0));
      });
    });
  slab(5, 55, 80, 11, 10, 3, (k, l) => (l > 1 && l < 9 && (k === 17 || k === 34) ? colors[1] : null));
  slab(11, 49, 65, 8, 15, 6, (k, l) => {
    // Un médaillon de laiton gravé d'une feuille.
    const d = Math.hypot(k + 0.5 - 19, (l + 0.5 - 7.5) * 1.05);
    return d > 6.2 ? null : d > 5 ? INK : d > 4 ? gold[4] : pixelAt(['..a...', '.aaa..', 'aaaaa.', '.aaaa.', '..aa..', '...a..'], k - 16, l - 5) ? gold[1] : tone(gold, 3.4 - (k - 19 + l - 7) * 0.12);
  });
  // L'ombre de la boule sur le socle.
  cover(image, 14, 43, 49, 50, (x, y) => (image.opaque(x, y) && Math.hypot((x - 32) / 15, (y - 46) / 4) < 1 ? mix(image.get(x, y), '#2a1636', 0.42) : null));
  layer(image, (one) => one.ellipse(30, 26, 21, 20.6, (x, y, u, v) => {
    const belt = v - 0.14 + u * u * 0.2;
    const button = Math.hypot(u, v - 0.14);
    if (button < 0.14) return tone(colors, 6 - (u + v) * 4);
    if (button < 0.2) return colors[2];
    if (button < 0.3) return tone(colors, 4.6 - (u + v - 0.14) * 3);
    if (button < 0.37 || Math.abs(belt) < 0.05) return colors[0];
    if (Math.abs(belt) < 0.1) return belt > 0 ? colors[5] : colors[1];
    if (green && v < -0.35 && valueNoise(x / 4, y / 3, 12) > 0.15 - (v + 0.35) * 0.4) return tone(GREENS, 4 - u * 1.2 + (hash(x, y) - 0.5) * 1.6);
    const crack = Math.abs(u - 0.45 - valueNoise(v * 5, 1, 4) * 0.12) < 0.03 && v > 0.3;
    return crack ? colors[1] : orb(colors, 3.5, 7, 0.75)(x, y, u, v);
  }));
  for (const [x, y] of [[17, 16], [18, 15], [19, 14], [17, 17], [20, 13]]) image.set(x, y, colors.at(-1));
  if (green) {
    ivy(image, [[8, 72, 5, 5], [13, 64, 4, 5], [6, 78, 5, 3], [14, 56, 3, 4]], 4);
    pixels(image, 9, 69, ['.a.', 'aba', '.a.'], { a: '#ffffff', b: yellow[4] });
    grass(image, [[20, 81], [37, 81], [50, 81], [55, 80]]);
  }
  return image;
};
const pixelAt = (rows, x, y) => rows[y]?.[x] === 'a';

// ── Trampoline, fanions, ballons ─────────────────────────────────────────────

/** Où les pieds du trampoline touchent le sol : en rond sous le boudin, ceux de devant plus bas que ceux de derrière. */
const TRAMPOLINE_FEET = [200, 340, 160, 20, 122, 58].map((angle) => [Math.cos((angle / 360) * TAU) * 35, Math.sin((angle / 360) * TAU) * 20.5]);
const trampoline = ({ green = true } = {}) => {
  const image = new Raster(92, 76);
  const ground = 50;
  const steel = ({ u, h }) => tone(IRON, h < 2 ? 1 + round(u) * 1.6 : h < 4 ? 4.4 + round(u) : h > 13 ? 1.4 : 2.7 + round(u) * 3);
  // Un cerceau de tube relie les pieds au ras du sol.
  layer(image, (one) => one.fill(8, 26, 84, 75, (x, y) => Math.abs(Math.hypot((x - 46) / 35, (y - ground) / 20.5) - 1) < 0.055, (x, y) => tone(IRON, Math.hypot((x - 46) / 35, (y - ground) / 20.5) < 1 === y > ground ? 4.4 : 2)));
  for (const [x, y] of TRAMPOLINE_FEET) lathe(image, 46 + x, ground + y + 2, [[0, 4], [1, 4], [2, 2.6], [18, 2.6]], steel, { flat: 0.45 });
  const [cx, cy] = [46, 28];
  const R = [43, 25];
  layer(image, (one) => {
    // Le boudin : quatorze coussins cousus, bombés, dont la tranche retombe devant.
    for (let k = 9; k >= 0; k--)
      one.ellipse(cx, cy + k, ...R, (x, y, u, v) => {
        const turn = ((Math.atan2(v, u) / TAU) * 14 + 14) % 14;
        const f = turn % 1;
        const paint = Math.floor(turn) % 2 ? coral : CREAM;
        const seam = f < 0.05 || f > 0.95 ? -1.5 : f < 0.14 || f > 0.86 ? -0.4 : 0;
        if (k > 0) return tone(paint, (paint === CREAM ? 2.6 : 2.1) - u * 0.8 - k * 0.16 + seam);
        const d = Math.hypot(u, v);
        return tone(paint, (paint === CREAM ? 3.7 : 3.2) + (d > 0.93 ? -0.6 : d > 0.8 ? 0.7 : -0.5) - u * 0.55 - v * 0.3 + seam);
      });
  });
  // Le trou, ses ressorts, puis la toile un peu creusée.
  image.ellipse(cx, cy, 32, 18, IRON[0]);
  for (let i = 0; i < 44; i++) {
    const a = (i / 44) * TAU;
    for (let k = 0; k < 4; k++) image.set(Math.round(cx + Math.cos(a) * (28 + k)), Math.round(cy + 0.5 + Math.sin(a) * (15.6 + k * 0.62)), IRON[k % 2 ? 3 : 5]);
  }
  image.ellipse(cx, cy + 0.6, 28, 15.6, (x, y, u, v) => {
    const d = Math.hypot(u, v);
    const thread = (x + y) % 3 === 0 ? 0.55 : (x - y + 90) % 3 === 0 ? -0.35 : 0;
    if (d > 0.93) return navy[0];
    // Une Poké Ball imprimée au milieu.
    if (d < 0.5 && (d > 0.42 || (Math.abs(v) < 0.08 && d > 0.16) || (d < 0.17 && d > 0.1))) return tone(teal, 3.2 + thread);
    return tone(navy, 2.2 + d * d * 1.2 + (u + v > 0.5 ? 0.5 : 0) - (u + v < -0.6 ? 0.9 : 0) + thread);
  });
  if (green) grass(image, [[22, 73], [72, 72], [46, 75], [8, 60]]);
  return image;
};

const flags = ({ green = true } = {}) => {
  const image = new Raster(112, 70);
  for (const x of [5, 101]) {
    layer(image, (one) => cover(one, x, 9, x + 6, 68, (px, y) => {
      const k = px - x;
      if (y > 14 && y < 22) return tone(CREAM, 3 - k * 0.4 + ((y + k) % 3 === 0 ? -1.4 : 0));
      return tone(OAK, [5, 4.6, 4, 3.4, 2.6, 1.6][k] + valueNoise(px * 1.3, y / 6, x) * 1.1 - (y > 62 ? 1 : 0));
    }));
    layer(image, (one) => one.ellipse(x + 3, 6, 4.6, 4.6, orb(GILT, 3.8, x, 0.3)));
  }
  const at = (t) => [lerp(11, 101, t), 17 + Math.sin(t * Math.PI) * 13];
  const tints = [coral, yellow, teal, pink, blue, PAINT.green, orange];
  for (let i = 0; i < 7; i++) {
    const [x, y] = at((i + 0.5) / 7);
    const c = tints[i];
    const swing = [1, 2, 1, 0, 1, 2, 0][i];
    // La toile ondule : deux plis, un ourlet, une broderie au milieu.
    layer(image, (one) => cover(one, x - 7, y - 4, x + 9, y + 23, (px, py) => {
      // Le haut du fanion suit la corde.
      const own = Math.round(at((px - 11) / 90)[1]);
      const t = (py - own) / 18;
      if (t < 0) return null;
      const k = px + 0.5 - x - swing * t * t * 2;
      const half = 6.4 * (1 - t);
      if (Math.abs(k) > half) return null;
      const fold = Math.sin((k + t * 5 + i) * 0.95);
      if (py < own + 3) return tone(CREAM, 3.8 - (k > 2 ? 1 : 0));
      if (Math.abs(k) + Math.abs(py - own - 7.5) < 2.4) return tone(CREAM, 4 - (k > 0 ? 1 : 0));
      return tone(c, 3.1 + fold * 0.85 - t * 0.7 - (half - Math.abs(k) < 1 && k > 0 ? 1 : 0));
    }), c[0]);
  }
  for (let i = 0; i <= 200; i++) {
    const [x, y] = at(i / 200);
    image.set(Math.round(x), Math.round(y) - 1, i % 6 < 3 ? '#f3dfb2' : '#c79a63').set(Math.round(x), Math.round(y), '#6b4030');
  }
  if (green) grass(image, [[4, 69], [12, 69], [99, 69], [108, 69]]);
  return image;
};

/** Des ballons noués à une caissette de fleurs. */
const bunch = () => {
  const image = new Raster(56, 84);
  const spots = [[28, 10, coral], [15, 18, yellow], [41, 17, blue], [28, 25, pink], [11, 34, green], [45, 33, violet], [25, 39, orange], [38, 44, coral]];
  for (const [x, y] of spots) for (let k = 0; k <= 30; k++) { const t = k / 30; image.set(Math.round(lerp(x, 28, t * (2 - t))), Math.round(lerp(y + 8, 69, t)), k % 2 ? '#efe1bd' : '#cdb58c'); }
  for (const [x, y, tint] of spots) balloon(image, x, y, tint, 8);
  layer(image, (one) => foliage(one, [[21, 69, 6, 4], [28, 68, 6, 5], [35, 69, 6, 4]], GREENS, 7, { gap: 2.6 }), GREENS[0]);
  for (const [x, y, c] of [[18, 66, pink], [26, 64, yellow], [33, 66, coral], [38, 68, violet], [22, 69, yellow]]) pixels(image, x, y, ['.a.', 'aba', '.c.'], { a: c[4], b: '#fff6cd', c: c[2] });
  crate(image, 15, 41, 82, 11, 5);
  return image;
};
/** Une caisse de planches clouées. */
const crate = (image, x0, x1, foot, height, seed) =>
  layer(image, (one) => cover(one, x0, foot - height, x1, foot, (x, y) => {
    const l = y - foot + height;
    const isPost = x < x0 + 4 || x >= x1 - 4;
    if (isPost) return (l === 2 || l === height - 3) && (x === x0 + 1 || x === x1 - 3) ? IRON[4] : tone(OAK, 4.6 - (x - x0) / 14 + (x === x0 + 3 || x === x1 - 1 ? -1.4 : 0) + (l === 0 ? 1 : 0));
    const board = l % 5;
    return tone(OAK, board === 4 ? 0.8 : 3.6 + (board === 0 ? 1 : 0) - (x - x0) / 22 + valueNoise(x / 5, l, seed) * 0.9);
  }));

// ── Souvenirs ────────────────────────────────────────────────────────────────

/** Un grand bénitier entrouvert sur sa perle, à demi pris dans le sable. */
const shell = () => {
  const image = new Raster(46, 42);
  const SAND = ramp('#7a5230 #b98a52 #dcb377 #f0d29a #fbe8c0 #fff6df');
  layer(image, (one) => one.ellipse(23, 36, 21, 5.4, (x, y, u, v) => tone(SAND, 3.4 - u - v * 0.9 + (hash(x, y) - 0.5) * 1.3)), SAND[0]);
  // La valve du haut : douze côtes en éventail, et des stries de croissance.
  layer(image, (one) => cover(one, 2, 1, 44, 34, (x, y) => {
    const [dx, dy] = [x + 0.5 - 23, y + 0.5 - 31];
    const a = Math.atan2(dx, -dy);
    const d = Math.hypot(dx * 0.98, dy * 0.93);
    const rib = (a / Math.PI) * 13 + 20;
    const f = rib - Math.floor(rib);
    if (Math.abs(a) > 1.45 || d > 25.5 + Math.sin(f * Math.PI) * 2.4 || d < 2) return null;
    const band = Math.sin(d * 0.85) > 0.72 ? -0.7 : 0;
    return tone(d > 23 ? CREAM : pink, (d > 23 ? 3.8 : 2.4 + d / 15) + (f < 0.16 ? -1.8 : f < 0.5 ? 0.8 : -0.1) + band - a * 0.75);
  }), pink[0]);
  // La valve du bas, sa nacre, sa perle.
  layer(image, (one) => {
    for (let k = 6; k >= 0; k--) one.ellipse(23, 29 + k, 17.5 - k * 0.9, 6 - k * 0.2, (x, y, u) => tone(pink, 2.4 - u * 0.9 + ((x + 60) % 5 === 0 ? -1 : (x + 60) % 5 === 1 ? 0.7 : 0) - k * 0.12));
    one.ellipse(23, 29, 17.5, 6, (x, y, u, v) => tone(CREAM, 4.4 - u * 0.5 - v * 0.6));
    one.ellipse(23, 29.4, 14.6, 4.4, (x, y, u, v) => mix(mix('#c98ac4', '#f7bcd8', clamp(0.5 + u * 0.6, 0, 1)), '#bfe7f2', clamp(v * 0.6 + valueNoise(x / 4, y / 2, 3) * 0.5, 0, 0.8)));
  }, pink[0]);
  image.ellipse(25, 31, 6, 2, '#8a4a84aa');
  layer(image, (one) => one.ellipse(23, 26.5, 5.2, 5.2, (x, y, u, v) => mix('#9fa7d6', '#fffdf6', clamp(0.68 - (u + v) * 0.5, 0, 1))), '#5b4a78');
  image.set(21, 24, '#ffffff').set(20, 25, '#ffffff').set(21, 25, '#ffffff');
  pixels(image, 4, 33, ['..a..', 'aabaa', '.aba.', '.a.a.'], { a: orange[3], b: orange[4] });
  for (const [x, y] of [[36, 37], [39, 35], [12, 38]]) image.set(x, y, CREAM[5]).set(x + 1, y, CREAM[2]);
  return image;
};

/** Un tournesol plus haut que nous, et son bouton. */
const sunflower = () => {
  const image = new Raster(48, 78);
  layer(image, (one) => one.ellipse(24, 73, 13, 4, (x, y, u, v) => tone(OAK, 2.6 - u - v * 0.8 + (hash(x, y) - 0.5) * 1.6)));
  const stalk = (from, bend, to, r) => layer(image, (one) => one.stroke(from, bend, to, r, r * 0.8, (x, y, u) => tone(GREENS, 3.6 - (x - lerp(from[0], to[0], 0.5)) * 0.8 + (y % 5 === 0 ? -0.8 : 0))), GREENS[0]);
  const leafy = (x, y, side, length) => layer(image, (one) => {
    for (let k = 0; k <= length; k++) {
      const t = k / length;
      const half = Math.sin(Math.min(1, t * 1.15) * Math.PI * 0.9) * length * 0.32 + 0.6;
      const mid = y - Math.sin(t * Math.PI * 0.8) * 6 + t * t * 5;
      for (let w = -half; w <= half; w++) one.set(x + side * k, mid + w, Math.abs(w) < 0.6 ? GREENS[5] : tone(GREENS, (w < 0 ? 4.2 : 2.9) - (side > 0 ? 0.4 : 0) - ((k + Math.abs(Math.round(w))) % 4 === 0 ? 1 : 0)));
    }
  }, GREENS[0]);
  stalk([24, 72], [22, 48], [24, 24], 2.2);
  stalk([25, 56], [35, 52], [37, 42], 1.4);
  leafy(23, 60, -1, 17);
  leafy(26, 65, 1, 17);
  leafy(23, 47, -1, 13);
  const head = (cx, cy, r, petals) => {
    for (const [length, shift, base] of [[1, 0.5, 2.5], [0.93, 0, 3.7]])
      layer(image, (one) => cover(one, cx - r - 2, cy - r - 2, cx + r + 2, cy + r + 2, (x, y) => {
        const [dx, dy] = [x + 0.5 - cx, (y + 0.5 - cy) * 1.06];
        const [d, turn] = [Math.hypot(dx, dy) / (r * length), (Math.atan2(dy, dx) / TAU) * petals + petals + shift];
        const f = Math.abs((turn % 1) - 0.5) * 2;
        if (d > 1 - f * f * 0.42 || d < 0.3) return null;
        return tone(f < 0.12 ? gold : yellow, base + (f < 0.12 ? -0.4 : 0) - f * 1.1 - (dx + dy) / r * 0.7 - (d < 0.6 ? 0.8 : 0));
      }), '#7a3d12');
    layer(image, (one) => one.ellipse(cx, cy, r * 0.5, r * 0.47, (x, y, u, v) => {
      const d = Math.hypot(u, v);
      const seed = (x * 2 + y + (y & 1)) % 4 === 0;
      return tone(OAK, (d > 0.76 ? 3.4 : d > 0.45 ? 1.9 : 2.7) - (u + v) * 0.7 + (seed ? 1.2 : 0));
    }), '#2f1722');
  };
  head(38, 37, 8.5, 9);
  head(23, 19, 18, 13);
  grass(image, [[13, 76], [21, 77], [31, 77], [37, 75]]);
  return image;
};

/** Un petit moulin de jardin : pied de pierre, tour de bois, ailes entoilées qui tournent. */
const MILL = [68, 92];
const mill = () =>
  sheet(...MILL, 6, 1, (image, frame) => {
    const cx = 34;
    lathe(image, cx, 89, [[0, 15], [12, 13.4]], masonry(ROCKS, { row: 4, around: 6, seed: 3, base: 3.3, moss: 8 }), { cap: () => ROCKS[3] });
    // La tour : des planches verticales, plus étroites vers le haut.
    lathe(image, cx, 76, [[0, 12.4], [30, 8.4]], ({ u, a, h, x }) => {
      const f = (a * 6) % 1;
      return tone(OAK, 3.7 + round(u) * 2.7 + (f < 0.13 ? -1.8 : f < 0.3 ? 0.6 : 0) + valueNoise(Math.floor(a * 6) * 5 + x * 0.2, h / 5, 4) * 0.9);
    }, { cap: () => OAK[2] });
    // La porte et la lucarne.
    layer(image, (one) => cover(one, 30, 64, 39, 77, (x, y) => (y < 68 && Math.hypot(x + 0.5 - 34.5, y - 68) > 4.5 ? null : tone(teal, 2.8 - (x - 30) * 0.16 + (x % 3 === 0 ? -0.9 : 0)))));
    image.set(37, 72, gold[4]);
    // Le toit de chaume, en cloche.
    lathe(image, cx, 47, [[0, 13], [3, 12.4], [8, 8], [13, 4], [17, 1]], ({ u, a, h }) => tone(coral, 2.6 + round(u) * 2.4 + (h % 4 === 0 ? -1.3 : h % 4 === 3 ? 0.6 : 0) + ((a * 11 + (h >> 2) * 0.5) % 1 < 0.12 ? -0.8 : 0)));
    layer(image, (one) => one.ellipse(cx, 24, 2.4, 2.4, orb(GILT, 4, 1, 0)));
    // Les ailes : une latte, un treillis, une toile tendue d'un côté.
    const hub = [cx, 42];
    const spin = (frame / 6) * (Math.PI / 2) + 0.35;
    layer(image, (one) => {
      for (let i = 0; i < 4; i++) {
        const a = spin + (i * Math.PI) / 2;
        const [c, s] = [Math.cos(a), Math.sin(a)];
        cover(one, 0, 0, 68, 92, (x, y) => {
          const [dx, dy] = [x + 0.5 - hub[0], y + 0.5 - hub[1]];
          const [along, across] = [dx * c + dy * s, dy * c - dx * s];
          if (along < 0 || along > 31) return null;
          if (Math.abs(across) < 1.1) return tone(OAK, across < 0 ? 5 : 3);
          if (along < 9 || across < 0 || across > 8.6) return null;
          if (across > 7.4 || along > 29.8 || along < 10) return OAK[3];
          return Math.floor(along - 10) % 5 === 4 ? tone(CREAM, 2) : tone(CREAM, 3.9 - across * 0.12 + (i % 2 ? -0.5 : 0));
        });
      }
    });
    layer(image, (one) => one.ellipse(...hub, 3.6, 3.6, orb(OAK, 4, 2, 0.3)));
    image.set(cx - 1, 41, gold[5]);
    grass(image, [[21, 90], [29, 91], [45, 90]]);
    pixels(image, 47, 84, ['.a.', 'aba', '.a.'], { a: pink[4], b: yellow[4] });
    return image;
  });

/** Un tronc sculpté : trois visages peints l'un sur l'autre, des ailes tout en haut. */
const totem = () => {
  const image = new Raster(60, 88);
  for (const s of [-1, 1])
    layer(image, (one) => cover(one, 0, 6, 60, 34, (x, y) => {
      const k = s * (x + 0.5 - 30);
      if (k < 8 || k > 28) return null;
      const t = (k - 8) / 20;
      const [upper, lower] = [20 - t * 9, 31 - t * 4 - (Math.floor(k / 4) % 2 ? 0 : 3)];
      if (y < upper || y > lower) return null;
      const feather = (y - upper) / (lower - upper);
      return tone(feather < 0.3 ? teal : feather < 0.62 ? CREAM : coral, 3.3 - (s > 0 ? 0.9 : 0) - (Math.floor(k) % 4 === 0 ? 1.4 : 0) - (feather < 0.08 ? -0.8 : 0));
    }));
  const wood = turned(OAK, { base: 3.5, seed: 8 });
  const body = ({ u, a, h, slope, x, y }) => {
    const bark = valueNoise(a * 26, h / 9, 5);
    if (h % 23 > 20 && h < 70) return tone(h < 24 ? coral : teal, 2.8 + round(u) * 2.4 + (h % 23 === 22 ? 0.8 : 0));
    return bark > 0.62 ? tone(OAK, 1.8 + round(u) * 2) : wood({ u, h, slope, x, y });
  };
  lathe(image, 30, 85, [[0, 15], [2, 13.5], [20, 13.5], [21, 14.5], [23, 14.5], [24, 12.6], [43, 12.6], [44, 13.8], [46, 13.8], [47, 12.4], [62, 12.4], [66, 10], [68, 7]], body, { cap: (u, v) => tone(OAK, 5 - (Math.floor(Math.hypot(u, v) * 5) % 2)) });
  // Chaque visage : des yeux creusés, un bec ou un museau en relief.
  const eyes = (y, gap, r, white, iris) => {
    for (const s of [-1, 1]) {
      layer(image, (one) => one.ellipse(30 + s * gap, y, r, r * 1.05, (x, py, u, v) => tone(white, 3.8 - (u + v) * 0.9)), OAK[0]);
      image.ellipse(30 + s * gap, y + 0.4, r * 0.55, r * 0.6, iris).set(30 + s * gap - 1, y - 1, '#ffffff');
    }
  };
  eyes(24, 5.2, 4.2, CREAM, '#241a2c');
  layer(image, (one) => one.polygon([[26.5, 26], [33.5, 26], [30, 33]], (x) => tone(yellow, x < 30 ? 4 : 2.6)), OAK[0]);
  for (const s of [-1, 1]) layer(image, (one) => one.polygon([[30 + s * 5, 17], [30 + s * 12, 7], [30 + s * 11.5, 19]], (x, y) => tone(OAK, s < 0 ? 4.6 : 2.8)));
  eyes(46, 5, 2.8, yellow, '#3b1720');
  layer(image, (one) => one.ellipse(30, 52, 5.4, 3.6, (x, y, u, v) => tone(OAK, 5.4 - (u + v) * 1.2)), OAK[1]);
  image.rect(28, 50, 4, 2, OAK[0]).rect(30, 52, 1, 2, OAK[1]);
  for (const s of [-1, 1]) for (const k of [0, 3]) image.line(30 + s * 7, 51 + k, 30 + s * 11, 50 + k * 1.3, coral[2]);
  eyes(69, 5.4, 2.6, CREAM, '#241a2c');
  layer(image, (one) => cover(one, 23, 74, 38, 80, (x, y) => (y > 77 && (x < 25 || x > 35) ? null : (x - 23) % 3 === 2 || y === 77 ? OAK[0] : CREAM[4])), OAK[0]);
  for (const s of [-1, 1]) image.line(30 + s * 3, 64, 30 + s * 9, 62, coral[2]).line(30 + s * 3, 65, 30 + s * 9, 63, coral[3]);
  grass(image, [[16, 87], [25, 87], [38, 87], [44, 86]]);
  return image;
};

/** Un brasero de fer forgé dans son cercle de pierres. */
const BRAZIER = [48, 72];
const brazier = () =>
  sheet(...BRAZIER, 4, 1, (image, frame) => {
    const rocks = [[9, 60, 4.6], [16, 56, 4], [32, 56, 4], [39, 60, 4.6], [11, 65, 5], [37, 65, 5], [20, 68, 5], [29, 68.4, 5]];
    layer(image, (one) => one.ellipse(24, 63, 15, 6, (x, y) => tone(['#2a2028', '#43333a', '#5c4746'], 1 + valueNoise(x / 2, y / 2, 3) * 1.4)), null);
    const stone = ([x, y, r], i) => layer(image, (one) => one.ellipse(x, y, r, r * 0.8, orb(ROCKS, 3.4 + (i % 3) * 0.3, i, 0.9)));
    rocks.slice(0, 4).forEach(stone);
    for (const [x, foot, lean] of [[16, 62, -3], [32, 62, 3], [24, 66, 0]]) layer(image, (one) => one.stroke([x - lean * 0.4, 42], [x - lean, 52], [x + lean, foot], 1.5, 1.7, (px) => tone(IRON, 3.4 - (px - x) * 0.7)));
    rocks.slice(4).forEach((one, i) => stone(one, i + 4));
    lathe(image, 24, 50, [[0, 7], [3, 11], [7, 15], [10, 16.4], [13, 16.4]], ({ u, a, h, slope }) => ((h > 9 && (a * 11) % 1 < 0.28 && h === 11) ? IRON[5] : tone(IRON, 1.9 + round(u) * 2.6 + (h === 10 ? -1 : h > 10 ? 0.9 : 0) + clamp(slope, -1, 0) * 0.4 + (h < 9 && Math.floor(a * 7) % 2 ? 0.25 : 0))), { flat: 0.34, cap: () => IRON[3] });
    const rim = 50 - 7 * 0.34 - 13;
    image.ellipse(24, rim, 14, 4.4, (x, y, u, v) => (hash(x >> 1, y, frame) > 0.6 ? '#ffb347' : hash(x, y >> 1) > 0.45 ? '#d9441f' : '#3a1218'));
    for (const [from, to, i] of [[[13, rim + 1], [32, rim - 5], 1], [[35, rim + 1], [17, rim - 5], 2]]) layer(image, (one) => one.stroke(from, [24, rim - 3], to, 2.4, 2, (x, y) => tone(OAK, 2.2 + valueNoise(x / 3, y, i) * 1.4 + (y < rim - 2 ? 1 : 0))));
    const beat = (frame / 4) * TAU;
    for (const [share, color] of [[1, '#d8401f'], [0.8, '#f77b22'], [0.56, '#ffb93a'], [0.3, '#fff0a0']])
      for (const [dx, h, w, seed] of [[-8, 17, 4.6, 1], [8, 19, 4.6, 4], [0, 31, 7.4, 2.4]]) {
        const high = h * share * (0.93 + Math.sin(beat + seed) * 0.07);
        image.fill(2, 0, 46, rim + 3, (x, y) => {
          const t = (rim + 2 - y) / high;
          if (t < 0 || t > 1) return false;
          const sway = Math.sin(beat + seed + t * 3.4) * 2.4 * t;
          return Math.abs(x - 24 - dx * (1 - t * 0.3) - sway) < w * share * Math.pow(1 - t, 0.7) * (0.8 + t * 1.1);
        }, color);
      }
    for (const [i, x] of [15, 33, 27].entries()) image.set(x + ((frame + i) % 2), 12 - ((frame * 3 + i * 4) % 11), '#ffd45c');
    // Le bord de fer passe devant les braises.
    cover(image, 6, rim, 42, rim + 7, (x, y) => { const [d, e] = [Math.hypot((x + 0.5 - 24) / 16.4, (y + 0.5 - rim) / 5.6), Math.hypot((x + 0.5 - 24) / 14.4, (y + 0.5 - rim) / 4.5)]; return d < 1 && e > 1 ? tone(IRON, 4.2 - (x - 24) / 14) : null; });
    return image;
  });

/** Une ruche de paille tressée sur son banc, et ses abeilles. */
const HIVE = [52, 64];
const hive = () =>
  sheet(...HIVE, 2, 1, (image, frame) => {
    for (const [x, foot] of [[12, 57], [38, 57], [8, 62], [41, 62]]) layer(image, (one) => cover(one, x, 46, x + 4, foot, (px, y) => tone(OAK, 4.2 - (px - x) * 0.8 + valueNoise(px, y / 4, x) * 0.8)));
    layer(image, (one) => {
      cover(one, 4, 40, 48, 50, (x, y) => tone(OAK, (y - 40) % 5 === 4 ? 2 : 4.9 - (x - 4) / 40 + valueNoise(x / 6, y, 3) * 0.9));
      cover(one, 4, 50, 48, 54, (x, y) => tone(OAK, 2.8 - (x - 4) / 50 + (y === 50 ? 0.8 : 0)));
    });
    cover(image, 12, 42, 47, 49, (x, y) => (Math.hypot((x - 29) / 18, (y - 45) / 4) < 1 ? mix(image.get(x, y), '#2a1636', 0.42) : null));
    // Les bourrelets de paille, liés de brins en biais.
    const coil = 5;
    const profile = [16, 17, 16.6, 15.4, 13.2, 10, 5.6];
    profile.forEach((r, i) =>
      layer(image, (one) => {
        for (let k = 0; k < coil; k++) {
          const own = r + Math.sin(((k + 0.5) / coil) * Math.PI) * 1.5 - 0.8;
          one.ellipse(26, 41 - i * coil - k, own, own * 0.36, (x, y, u) => tone(STRAW, 3.3 + round(u) * 2.6 + (k === 0 ? -1.4 : k === coil - 2 ? 0.8 : 0) + ((Math.round(Math.asin(clamp(u, -1, 1)) * 9 + k * 0.7) + 40) % 3 === 0 ? -1.1 : 0)));
        }
      }, i === 0 ? INK : STRAW[1]));
    layer(image, (one) => one.ellipse(26, 5, 3, 2.6, orb(STRAW, 4, 1, 0.3)));
    layer(image, (one) => cover(one, 20, 33, 32, 43, (x, y) => (y < 38 && Math.hypot(x + 0.5 - 26, y - 38) > 5.6 ? null : '#1d0f16')), STRAW[1]);
    // Le miel déborde.
    for (const [x, h] of [[21, 5], [22, 8], [23, 8], [24, 4], [29, 3], [30, 6]]) for (let k = 0; k < h; k++) image.set(x, 42 + k, k === h - 1 ? '#c9701a' : k === 0 ? '#ffe28a' : '#f5a623');
    const [a, b] = frame ? [[43, 14], [5, 27]] : [[45, 17], [3, 24]];
    for (const [[x, y], flip] of [[a, false], [b, true]]) pixels(image, x, y, frame ? ['.ww..', 'kykyo', '.yky.'] : ['ww...', 'kykyo', '.yky.'], { w: '#e9f6ff', k: '#2f1722', y: '#ffcf3f', o: '#2f1722' }, flip);
    grass(image, [[7, 63], [44, 63], [24, 59]]);
    return image;
  });

/** Un gros coussin capitonné, posé à plat, brodé d'un cœur. */
const cushion = () => {
  const image = new Raster(52, 33);
  const inside = (u, v) => Math.abs(u) ** 2.7 + Math.abs(v) ** 2.7;
  for (const [x, y] of [[4, 12], [47, 12], [4, 26], [47, 26]]) layer(image, (one) => one.ellipse(x, y, 2.6, 3, orb(GILT, 3.8, x, 0.4)));
  layer(image, (one) => {
    for (let k = 6; k >= 0; k--)
      cover(one, 1, 0, 51, 33, (x, y) => {
        const [u, v] = [(x + 0.5 - 26) / 22.4, (y + 0.5 - 14 - k) / 12.4];
        const d = inside(u, v);
        if (d > 1) return null;
        if (k > 0) return k === 3 ? tone(gold, 3.4 - u) : tone(violet, 2.5 - u * 0.8 - k * 0.12 + ((x + 60) % 7 === 0 ? -0.7 : 0));
        // Le capiton : des losanges bombés, un bouton à chaque croisée.
        const [p, q] = [(u + v * 0.9) * 1.8 + 6, (u - v * 0.9) * 1.8 + 6];
        const [f, g] = [Math.abs((p % 1) - 0.5) * 2, Math.abs((q % 1) - 0.5) * 2];
        const deep = Math.max(f, g);
        return tone(violet, 3.9 - (u + v) * 0.6 - (deep > 0.88 ? 1.7 : deep > 0.7 ? 0.5 : -0.3) - (d > 0.8 ? 0.8 : 0));
      });
  }, violet[0]);
  layer(image, (one) => cover(one, 14, 5, 38, 25, (x, y) => {
    const [u, v] = [(x + 0.5 - 26) / 9.6, (14 - y - 0.5) / 7.6];
    return (u * u + v * v - 0.72) ** 3 - u * u * v * v * v > 0 ? null : tone(coral, 3.6 - u * 0.9 + v * 0.8);
  }), coral[0]);
  image.set(21, 11, '#ffffff').set(22, 10, '#ffffff').set(21, 12, '#ffd0d0');
  return image;
};

export const YARD = {
  yard_fountain: fountain(),
  gold_fountain: fountain(GILT, false),
  yard_statue: statue(),
  gold_statue: statue(GILT, false),
  yard_trampoline: () => trampoline(),
  yard_flags: () => flags(),
  fair_bunch: bunch,
  souvenir_shell: shell,
  souvenir_sunflower: sunflower,
  souvenir_pinwheel: mill,
  souvenir_totem: totem,
  souvenir_brazier: brazier,
  souvenir_hive: hive,
  souvenir_cushion: cushion,
};
export const YARD_SNOW = {
  yard_statue_winter: () => snowOn(statue(ROCKS, false)()),
  yard_flags_winter: () => snowOn(flags({ green: false }), 1),
  yard_trampoline_winter: () => snowOn(trampoline({ green: false }), 1),
};

const cast = (draw, touch) => () => draw(new Shade()).soften(1).touch(touch).image();
export const YARD_SHADOWS = {
  yard_fountain: cast((s) => s.drum(0, 22, 53, 0, 18, 53, 0.4).drum(0, 22, 27, 44, 52, 27, 0.4).drum(0, 22, 7, 0, 84), (t) => t.drum(0, 22, 53, 0, 1, 53, 0.4)),
  yard_statue: cast((s) => s.box([-25, 25], [2, 14], [0, 10]).box([-19, 19], [4, 12], [10, 26]).ball(0, 8, 46, 20, 20), (t) => t.box([-25, 25], [1, 13], [0, 1])),
  yard_trampoline: cast((s) => s.drum(0, 24, 43, 13, 22, 43, 0.58), (t) => { for (const [x, y] of TRAMPOLINE_FEET) t.box([x - 3, x + 3], [23 - y, 26 - y], [0, 13]); return t; }),
  yard_flags: cast((s) => {
    const at = (t) => [lerp(-45, 45, t), 4, 52 - Math.sin(t * Math.PI) * 13];
    for (let i = 0; i < 7; i++) { const [x, d, h] = at((i + 0.5) / 7); s.solid([[x - 6, d, h], [x + 6, d, h], [x + 1, d, h - 18]]); }
    for (let i = 0; i < 14; i++) s.bar(at(i / 14), at((i + 1) / 14), 0.8);
    return s.box([-51, -45], [2, 6], [0, 62]).box([45, 51], [2, 6], [0, 62]);
  }, (t) => t.box([-51, -45], [1, 5], [0, 1]).box([45, 51], [1, 5], [0, 1])),
  fair_bunch: cast((s) => s.ball(0, 8, 58, 23, 26).bar([0, 8, 6], [0, 8, 40], 1).box([-13, 13], [3, 12], [0, 14]), (t) => t.box([-13, 13], [1, 11], [0, 1])),
  souvenir_shell: cast((s) => s.ball(0, 7, 17, 18, 17, 0.4), (t) => t.drum(0, 6, 20, 0, 1, 20, 0.26)),
  souvenir_sunflower: cast((s) => s.bar([0, 4, 0], [0, 4, 54], 2).solid([[-17, 4, 58], [-10, 4, 44], [10, 4, 44], [17, 4, 58], [10, 4, 74], [-10, 4, 74]]).solid([[-17, 4, 18], [0, 4, 10], [17, 4, 15], [0, 4, 16]]), (t) => t.drum(0, 5, 13, 0, 1, 13, 0.3)),
  souvenir_pinwheel: cast((s) => s.drum(0, 8, 15, 0, 12, 13).drum(0, 8, 12, 12, 42, 8).drum(0, 8, 13, 40, 58, 1).ball(0, 5, 48, 24, 24, 0.12), (t) => t.drum(0, 7, 15, 0, 1)),
  souvenir_totem: cast((s) => s.drum(0, 7, 14, 0, 66, 12).solid([[-28, 7, 66], [-8, 7, 54], [8, 7, 54], [28, 7, 66], [28, 7, 74], [-28, 7, 74]]), (t) => t.drum(0, 6, 15, 0, 1)),
  souvenir_brazier: cast((s) => s.drum(0, 9, 19, 0, 6, 17).drum(0, 9, 8, 20, 36, 17), (t) => t.drum(0, 8, 19, 0, 1)),
  souvenir_hive: cast((s) => s.box([-22, 22], [6, 20], [10, 14]).drum(0, 14, 17, 14, 46, 6), (t) => { for (const [x, d] of [[-18, 2], [15, 2], [-14, 7], [14, 7]]) t.box([x - 2, x + 3], [d, d + 3], [0, 1]); return t; }),
  souvenir_cushion: cast((s) => s.mound(0, 13, [23, 12], [21, 11], 8), (t) => t.mound(0, 12, [23, 12], [22, 11], 1)),
};
