// Le bois ancien, au bout de la forêt : arbres noueux, autel oublié, pierres et champignons qui luisent.
import { Raster, clamp, cover, lerp, random, sheet, valueNoise } from './kit.mjs';
import { LEAF, outline, ramp } from './art.mjs';
import { layer, rock, ROCKS } from './objects.mjs';
import { snowOn, tuft } from './plants.mjs';
import { Shade, shadeSheet } from './shade.mjs';
import { clumps, crown } from './trees.mjs';
import { lathe, round, tone } from './yard.mjs';

const OLD = {
  summer: ramp('#0c1f30 #10363d #174c47 #22654b #3a8350 #67a558 #a9cc70'),
  spring: ramp('#0e2433 #134040 #1c5b48 #2c7749 #4b974f #7cb956 #bfdd77'),
  autumn: ramp('#2a1730 #4d2136 #75303a #9c4a37 #c0703a #dc9a48 #f3c96e'),
  snow: LEAF.snow,
};
const OLD_BARK = ramp('#21172a #3b2a35 #574044 #745a53 #937766 #b79c80');
const MOSS = ramp('#112c3a #17463b #25663c #3f8a42 #68ad4c #9ccc62 #d2ea8f');
const bark = (light) => tone(OLD_BARK, clamp(light, 1, 5));

/** Mousse qui coule sur le dessus de ce qui est déjà peint. */
const mossy = (image, colors, seed, { from = 0, to = image.height, much = 0 } = {}) =>
  cover(image, 0, from, image.width, to, (x, y) => {
    if (!image.opaque(x, y) || !image.opaque(x, y + 1)) return null;
    const thick = valueNoise(x / 9, y / 6, seed) + valueNoise(x / 2.6, y / 2.6, seed + 3) * 0.4 - 0.35 + much;
    return thick > 0 ? tone(colors, clamp(2.6 + thick * 3.6, 2, 6)) : null;
  });

// ── Les vieux arbres ─────────────────────────────────────────────────────────
/** Deux silhouettes : le tronc penché, ses branches, et ses masses de feuilles. */
const ELDERS = [
  { lean: -6, limbs: [[[66, 96], [40, 92], [26, 68], 8, 4], [[82, 92], [104, 86], [120, 62], 8, 4], [[74, 92], [70, 70], [76, 46], 9, 5]], crowns: [[76, 32, 36, 24], [34, 54, 28, 20], [116, 50, 28, 20], [74, 58, 36, 19]] },
  { lean: 7, limbs: [[[70, 98], [46, 88], [36, 58], 8, 4], [[86, 94], [112, 92], [122, 72], 8, 4], [[80, 90], [86, 66], [80, 44], 9, 5]], crowns: [[84, 30, 34, 23], [42, 46, 29, 21], [120, 62, 25, 18], [80, 60, 35, 19]] },
];
const ELDER = { width: 152, height: 164, foot: 156 };

const elder = (kind, colors, moss, isBare) => (image) => {
  const { lean, limbs, crowns } = ELDERS[kind];
  const next = random(31 + kind * 7);
  const root = (from, bend, to, r, seed) => {
    image.stroke([from[0] + 1, from[1] + 3], [bend[0] + 1, bend[1] + 3], [to[0] + 1, to[1] + 2], r, 1.4, OLD_BARK[0]);
    image.stroke(from, bend, to, r, 1.2, (x, y, u, v) => bark(3.1 - v * 1.4 - u * 0.8 + valueNoise(x / 6 + seed, y / 2.2, 5)));
  };
  root([66, 136], [48, 142], [28, 141], 7, 1);
  root([86, 136], [106, 142], [124, 140], 7, 2);
  for (const [from, bend, to, r0, r1] of limbs) image.stroke(from, bend, to, r0, r1, (x, y, u, v) => bark(2.9 - u * 1.5 - v * 0.5 + valueNoise(x / 2.2, y / 7, 3)));
  for (let y = 84; y < 150; y++) {
    const t = (y - 84) / 66;
    const cx = 76 + Math.sin(t * 3.1) * lean;
    const half = 16 - Math.sin(t * Math.PI) * 4 + Math.max(0, t - 0.6) ** 2 * 85;
    for (let x = Math.floor(cx - half); x < cx + half; x++) {
      const u = (x + 0.5 - cx) / half;
      if (Math.abs(u) > 1) continue;
      // Le tronc se tord sur lui-même : ses côtes tournent en montant.
      const turn = Math.asin(u) * 1.9 + t * 2.4 * Math.sign(lean) + Math.sin(y * 0.09) * 0.3;
      const rib = turn - Math.floor(turn);
      image.set(x, y, bark(3 - u * 1.6 - Math.max(0, 0.25 - t) * 5 + (rib < 0.2 ? -1.5 : rib < 0.42 ? 0.9 : 0) + valueNoise(x / 2, y / 8, 4) * 0.7));
    }
  }
  root([70, 142], [62, 152], [44, 153], 7, 3);
  root([82, 142], [90, 153], [108, 152], 7, 4);
  root([76, 146], [76, 154], [70, 158], 6, 5);
  // Un creux sombre dans le tronc.
  image.ellipse(77, 122, 6.4, 8.4, (x, y, u, v) => bark(3.5 - u - v * 1.4));
  image.ellipse(77.5, 123, 4.4, 6.4, (x, y, u, v) => (v > 0.4 ? '#33202c' : '#160d18'));
  if (moss) mossy(image, moss, 21 + kind, { from: 92, much: -0.05 });
  const hang = (x, y, length) => {
    for (let i = 0; i < length; i++) {
      const at = Math.round(x + Math.sin(i / 7 + x) * 1.2);
      image.set(at, y + i, tone(moss ?? colors, i % 5 < 2 ? 5 : 3.4));
      if (i % 3 === 0 && i < length - 3) image.set(at + (i % 2 ? 1 : -1), y + i, tone(moss ?? colors, 3));
    }
  };
  crowns.forEach((mass, i) => {
    const [mx, my, rx, ry] = mass;
    image.fill(mx - rx - 3, my - ry, mx + rx + 3, my + ry + 6, (x, y) => image.opaque(x, y) && ((x - mx) / (rx - 2)) ** 2 + ((y - my - 3) / (ry + 2)) ** 2 < 1, () => colors[1]);
    crown(image, clumps(mass, next), colors, 41 + i * 3 + kind, { gap: 3.4, under: 0.55, gain: 1.1 });
    // De la barbe de lichen pend sous chaque masse.
    if (!isBare) for (let k = 0; k < 4; k++) hang(mx - rx * 0.75 + ((k + next() * 0.6) * rx) / 2.4, my + Math.round(ry * 0.78), 9 + Math.floor(next() * 14));
  });
  outline(image, colors[0]);
};
const elders = (colors, moss = MOSS, isBare = false) => sheet(ELDER.width, ELDER.height, ELDERS.length, 1, (image, kind) => elder(kind, colors, moss, isBare)(image));

const elderShade = ({ limbs, crowns }) => {
  const at = (x, y) => [x - ELDER.width / 2, 8, Math.max(0, ELDER.foot - 8 - y)];
  const s = new Shade().mound(0, 14, [26, 10], [13, 6], 14).drum(0, 14, 14, 0, 70, 11);
  for (const [from, , to, r0, r1] of limbs) s.bar(at(...from), at(...to), r0, r1);
  for (const [x, y, rx, ry] of crowns) s.ball(x - ELDER.width / 2, 14, ELDER.foot - 8 - y, rx, ry);
  return s.leafy(5).close().soften(1).touch((t) => t.mound(0, 13, [27, 10], [20, 8], 1));
};

// ── L'autel ──────────────────────────────────────────────────────────────────
const SHRINE = { width: 136, height: 122, cx: 68, foot: 114 };
const RUNE = ramp('#14514f #1f8a7c #3fd0a8 #9df5c6 #f0fff0');
/** Pierres dressées autour de l'autel : place, hauteur ; celles du fond d'abord. */
const STANDING = [[-37, 32, 30], [37, 32, 26], [-50, 14, 22], [50, 14, 15]];
/** Une grande dalle ronde à deux marches, des pierres dressées en cercle, et la vasque où dort une lueur. */
const shrine = (moss = MOSS) => {
  const image = new Raster(SHRINE.width, SHRINE.height);
  const { cx, foot } = SHRINE;
  const blocks = (row, around, seed) => ({ u, a, h, slope, x, y }) => {
    const line = Math.floor(h / row);
    const at = a * around + (line % 2) * 0.5;
    const f = at - Math.floor(at);
    const seam = h % row === 0 || f < 0.07 ? -1.5 : f < 0.16 || h % row === row - 1 ? 0.6 : 0;
    return tone(ROCKS, 2.7 + round(u) * 2.4 + seam + valueNoise(Math.floor(at) * 3.7, line * 2.3, seed) * 0.8 + valueNoise(x / 2.4, y / 2, seed) * 0.5 + clamp(slope, -1, 1));
  };
  // Le dessus pavé : deux rangs de dalles en éventail, et un cercle de runes entre les deux.
  const paved = (around, glows) => (u, v, x, y) => {
    const r = Math.hypot(u, v);
    const turn = (Math.atan2(v, u) / (Math.PI * 2) + 1) % 1;
    if (glows && r > 0.7 && r < 0.79) {
      const f = (turn * 18) % 1;
      return f > 0.2 && f < 0.68 ? tone(RUNE, 2.2 + valueNoise(x / 5, y / 4, 3) * 1.4) : ROCKS[2];
    }
    const at = turn * (r > 0.79 ? around : Math.round(around * 0.6)) + (r > 0.79 ? 0 : 0.4);
    const joint = at - Math.floor(at) < (r > 0.79 ? 0.08 : 0.1) || Math.abs(r - 0.7) < 0.025 || Math.abs(r - 0.79) < 0.02;
    return tone(ROCKS, 4.5 - u * 0.35 + valueNoise(Math.floor(at) * 2.9, r > 0.79 ? 1 : 7, 5) * 0.8 + valueNoise(x / 3, y / 2, 7) * 0.5 + (joint ? -1.7 : 0) + (r > 0.96 ? 0.8 : 0));
  };
  const step = (base, radius, high, around, glows) => lathe(image, cx, base, [[0, radius], [high, radius]], blocks(high, around, radius), { flat: 0.46, cap: paved(around, glows) });
  step(foot, 62, 8, 20, false);
  step(foot - 15, 47, 7, 16, true);
  if (moss) mossy(image, moss, 5, { from: 44, much: -0.12 });

  const stone = ([dx, depth, high], i) => {
    const [x, y] = [cx + dx, foot - 14 - depth];
    lathe(image, x, y + 4, [[0, 9.5], [high * 0.55, 8.6], [high, 6.4]], ({ u, a, h, x: px, y: py }) => tone(ROCKS, 2.9 + round(u) * 2.4 + (Math.floor(a * 5 + h * 0.03) % 2 ? 0.5 : -0.3) + valueNoise(px / 2.6, py / 3.4, i + 2) * 0.8), { flat: 0.5, cap: (u, v, px, py) => tone(ROCKS, 4.8 + valueNoise(px / 2, py / 2, i) * 0.9) });
    // Une rune gravée brille sur chaque pierre.
    if (high > 20) for (const [ox, oy] of [[0, 0], [0, 1], [0, 2], [-1, 3], [1, 3], [-2, 4], [2, 4], [0, 5], [0, 6]]) image.set(x + ox - 1, Math.round(y - high * 0.55) + oy, RUNE[oy > 4 ? 2 : 3]);
  };
  STANDING.slice(0, 2).forEach(stone);
  // Le pied sculpté et sa vasque, vus d'au-dessus : on y voit dormir l'eau qui luit.
  const middle = foot - 33;
  lathe(image, cx, middle + 7, [[0, 15], [4, 15], [6, 10], [17, 8], [20, 11], [26, 21], [30, 22]], ({ u, a, h, slope, x, y }) => tone(ROCKS, 3.3 + round(u) * 2.5 + (h > 6 && h < 20 && (a * 9) % 1 < 0.3 ? -1.2 : 0) + (h === 4 || h === 29 ? 0.9 : 0) + valueNoise(x / 2.6, y / 2, 6) * 0.6 + clamp(slope, -1, 1) * 0.8), {
    flat: 0.46,
    cap: (u, v, x, y) => {
      const r = Math.hypot(u, v);
      if (r > 0.8) return tone(ROCKS, 5 - u * 0.6 - v * 0.3 + valueNoise(x / 3, y / 2, 1) * 0.5);
      // Le bord du fond fait de l'ombre sur l'eau.
      if (r > 0.68 && v < 0.1) return ROCKS[1];
      return tone(RUNE, 3.7 - r * 2.4 + valueNoise(x / 4, y / 1.8, 9) * 0.9);
    },
  });
  // Au milieu, une graine endormie, son bourgeon et ses deux feuilles.
  const top = middle - 35;
  layer(image, (one) => {
    one.ellipse(cx, top + 5, 6, 6.6, (x, y, u, v) => tone(moss ?? LEAF.snow, 4.4 - u * 1.3 - v * 1.5 + (Math.hypot(u + 0.3, v + 0.4) < 0.3 ? 1 : 0)));
    for (const way of [-1, 1]) one.stroke([cx, top], [cx + way * 4, top - 6], [cx + way * 10, top - 5], 1.4, 2.6, (x, y, u, v) => tone(moss ?? LEAF.snow, 4.2 - v * 1.4 - way * 0.5));
  });
  STANDING.slice(2).forEach(stone);
  if (moss) mossy(image, moss, 12, { to: 62, much: -0.2 });
  // Le lierre et l'herbe reprennent la première marche.
  const green = moss ?? LEAF.snow;
  for (const [x, y] of [[5, 92], [16, 103], [40, 113], [88, 114], [116, 105], [129, 92]]) tuft(image, x, y - 4, green);
  return image;
};
const shrineShade = () => {
  const s = new Shade().drum(0, 36, 62, 0, 8, 62, 0.46).drum(0, 36, 47, 8, 15, 47, 0.46).drum(0, 36, 11, 15, 40).drum(0, 36, 22, 40, 46, 22, 0.46);
  for (const [dx, depth, high] of STANDING) s.drum(dx, 20 + depth, 9, 8, 14 + high, 6);
  return s.soften(1).touch((one) => one.drum(0, 36, 63, 0, 1, 63, 0.46));
};

// ── Colonnes, pierres et champignons ─────────────────────────────────────────
const PILLARS = [[44, 1], [26, -1]];
const pillar = (moss = MOSS) =>
  sheet(48, 76, PILLARS.length, 1, (image, kind) => {
    const [high, way] = PILLARS[kind];
    const drum = ({ u, a, h, slope, x, y }) => {
      const flute = (a * 8) % 1;
      return tone(ROCKS, 3.2 + round(u) * 2.3 + (h > 12 && flute < 0.22 ? -1.3 : flute < 0.44 && h > 12 ? 0.6 : 0) + (h % 17 === 0 ? -1.5 : 0) + valueNoise(x / 2.2, y / 2, 4) * 0.5 + clamp(slope, -1, 1));
    };
    lathe(image, 22, 70, [[0, 17], [6, 17], [7, 14], [11, 14], [12, 11], [high, 10]], drum, { cap: (u, v, x, y) => tone(ROCKS, 4.6 + valueNoise(x / 2, y / 2, kind) * 1.4) });
    // La cassure, de biais.
    cover(image, 8, 60 - high, 38, 66 - high, (x, y) => (image.opaque(x, y) && (x - 22) * way * 0.35 + (y - 62 + high) < -1 ? tone(ROCKS, 5 + valueNoise(x / 2, y / 2, 9)) : null));
    rock(image, [39, 69, 7, 4.4, 5], ROCKS, 4 + kind);
    if (moss) mossy(image, moss, 15 + kind, { much: 0.02 });
    for (const [x, y] of [[1, 67], [27, 71]]) tuft(image, x, y, moss ?? LEAF.snow);
  });

const mossRock = (moss = MOSS) => {
  const image = new Raster(84, 72);
  for (const [spec, seed] of [[[34, 40, 25, 15, 24], 2], [[60, 50, 17, 11, 14], 6], [[14, 54, 11, 7.4, 8], 9]]) rock(image, spec, ROCKS, seed);
  if (moss) mossy(image, moss, 33, { to: 46, much: 0.3 });
  for (const [x, y] of [[3, 58], [30, 57], [66, 57]]) tuft(image, x, y, moss ?? LEAF.snow);
  return image;
};

const GLOW = ramp('#123a5c #1f6f96 #35b3c4 #74e6d8 #c4fff0 #ffffff');
const CAPS = [[13, 14, 9, 15], [30, 20, 8, 11], [21, 28, 5.6, 6], [38, 30, 4.4, 5]];
const glowShrooms = (moss = MOSS) => {
  const image = new Raster(46, 42);
  for (const [cx, cy, rx, h] of CAPS)
    layer(
      image,
      (one) => {
        const ry = rx * 0.7;
        cover(one, cx - 1, cy, cx + 3, cy + h, (x) => (x > cx + 1 ? '#8fb9c9' : '#e9fbf5'));
        one.ellipse(cx + 0.5, cy + ry * 0.4, rx * 0.86, ry * 0.6, (x) => (x % 2 ? '#a8f7e6' : '#4fc4c6'));
        one.ellipse(cx + 0.5, cy - ry * 0.2, rx, ry, (x, y, u, v) => tone(GLOW, 2.5 - u * 0.8 - v * 1.4));
        for (const [a, b] of [[-0.45, -0.4], [0.3, -0.6], [0.45, 0.1], [-0.05, 0.15]]) one.set(Math.round(cx + a * rx), Math.round(cy + b * ry), GLOW[5]).set(Math.round(cx + a * rx) + 1, Math.round(cy + b * ry), GLOW[4]);
      },
      GLOW[0],
    );
  for (const [x, y] of [[1, 34], [18, 38], [32, 37]]) tuft(image, x, y, moss ?? LEAF.snow);
  return image;
};

export const WILDS = {
  old_tree: () => elders(OLD.summer),
  old_shrine: () => shrine(),
  old_pillar: () => pillar(),
  moss_rock: () => mossRock(),
  glow_mushrooms: () => glowShrooms(),
};
export const WILDS_SEASONS = {
  old_tree_spring: () => elders(OLD.spring),
  old_tree_autumn: () => elders(OLD.autumn),
  old_tree_winter: () => elders(OLD.snow, null),
  old_shrine_winter: () => snowOn(shrine(null), 2),
  old_pillar_winter: () => pillar(null),
  moss_rock_winter: () => snowOn(mossRock(null), 5),
  glow_mushrooms_winter: () => snowOn(glowShrooms(null), 2),
};
export const WILDS_SHADOWS = {
  old_tree: () => shadeSheet(ELDERS.map(elderShade)),
  old_shrine: () => shrineShade().image(),
  old_pillar: () => shadeSheet(PILLARS.map(([high]) => new Shade().drum(-2, 12, 17, 0, 7).drum(-2, 12, 11, 7, high).mound(15, 6, [7, 4], [5, 3], 5).soften(1).touch((t) => t.drum(-2, 12, 17, 0, 1)))),
  glow_mushrooms: () => CAPS.reduce((s, [x, y, r, h]) => s.ball(x - 22, 42 - y - h, h, r, r * 0.6).drum(x - 22, 42 - y - h, 2, 0, h), new Shade()).soften(1).image(),
};
