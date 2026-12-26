// Le bois ancien, au bout de la forêt : arbres noueux, autel oublié, pierres et champignons qui luisent.
import { Raster, clamp, cover, INK, lerp, mix, random, sheet, valueNoise } from './kit.mjs';
import { BARK, LEAF, outline, pixels, ramp, WOOD } from './art.mjs';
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
const SHRINE = [84, 100];
const shrine = (moss = MOSS) => {
  const image = new Raster(...SHRINE);
  const [cx, stoneTop] = [42, 72];
  // Deux marches de pierre : le dessus, puis la face.
  for (const [half, y, depth, high] of [[38, 84, 9, 8], [30, 75, 8, 8]])
    layer(image, (one) => {
      cover(one, cx - half, y - depth, cx + half, y + high, (x, py) => {
        const isTop = py < y;
        const block = Math.floor((x + (isTop ? 0 : 5)) / 13);
        const seam = (x + (isTop ? 0 : 5)) % 13 === 0 ? -1.4 : 0;
        return tone(ROCKS, (isTop ? 4.6 : 2.6) + seam + valueNoise(block * 3.1, y) * 0.7 + valueNoise(x / 3, py / 2, 7) * 0.5 - ((x - cx) / half) * 0.5 - (py === y + high - 1 ? 1 : 0));
      });
    });
  // La cabane de bois : flanc, façade, et ses deux portes entrouvertes sur une lueur.
  layer(image, (one) => {
    cover(one, 22, 38, 62, stoneTop, (x, y) => tone(WOOD, 2.9 - ((x - cx) / 20) * 0.8 + (x % 6 === 0 ? -1.3 : 0) + valueNoise(x / 1.4, y / 7, 3) * 0.7 - (y < 45 ? 1.4 : 0)));
    for (const x of [21, 59]) cover(one, x, 36, x + 4, stoneTop + 1, (px) => tone(WOOD, 4.4 - (px - x) * 0.8));
    cover(one, 21, 68, 63, stoneTop + 1, (x, y) => tone(WOOD, 4.4 - (y - 68)));
  });
  layer(image, (one) => {
    cover(one, 31, 46, 53, 68, (x, y) => (Math.hypot((x - 41.5) / 9, (y - 58) / 9) < 0.55 ? '#fff6c4' : Math.hypot((x - 41.5) / 9, (y - 58) / 10) < 1 ? '#ffdf7e' : '#c98236'));
    for (const [x0, x1] of [[29, 36], [48, 55]]) cover(one, x0, 45, x1, 69, (x, y) => tone(WOOD, 3.6 - (x - x0) * 0.25 + (y === 45 || y === 57 || y === 68 ? -1.6 : 0) + ((x === x0 + 3 && y % 11 > 3) ? 1 : 0)));
  });
  // Un petit gardien de pierre, au fond, tout en feuille et en bourgeon.
  pixels(image, 38, 53, ['...a....', '.a.a.a..', '..aba...', '.abbba..', '.abkbk..', '.abbba..', '..aba...', '.a.a.a..'], { a: '#5f9a4c', b: '#a9d873', k: '#24423a' });
  // Le toit à deux pans, vu d'au-dessus : la pente de devant, large et moussue.
  layer(image, (one) => {
    cover(one, 6, 12, 78, 43, (x, y) => {
      const t = (y - 12) / 28;
      const half = lerp(23, 35, clamp(t, 0, 1));
      const u = (x + 0.5 - cx) / half;
      const sag = 40 + Math.abs(u) ** 2.4 * -3 + 2;
      if (Math.abs(u) > 1 || y > sag) return null;
      const row = Math.floor((y - 12) / 5);
      const board = Math.floor((x + (row % 2) * 4) / 8);
      return tone(OLD_BARK, 2.7 + (1 - t) * 1.2 - u * 0.7 + ((y - 12) % 5 === 4 ? -1.5 : 0) + ((x + (row % 2) * 4) % 8 === 0 ? -0.8 : 0) + valueNoise(board * 2.7, row * 3.3, 2) * 0.8);
    });
    cover(one, 16, 8, 68, 14, (x, y) => tone(OLD_BARK, 5 - (y - 8) * 0.7));
    for (const [x, way] of [[17, -1], [66, 1]]) one.stroke([x, 12], [x + way * 3, 6], [x + way * 7, 3], 2.4, 1.2, (px, y, u, v) => tone(OLD_BARK, 4 - v - u * 0.6));
  });
  if (moss) mossy(image, moss, 12, { from: 6, to: 40, much: 0.24 });
  if (moss) mossy(image, moss, 5, { from: 64, much: -0.1 });
  // La corde sacrée et ses papiers.
  for (let x = 20; x <= 64; x++) {
    const y = Math.round(42 + Math.sin(((x - 20) / 44) * Math.PI) * 5);
    image.set(x, y, x % 4 < 2 ? '#f6e3b0' : '#c79a55').set(x, y + 1, x % 4 < 2 ? '#d5ab62' : '#94642f');
  }
  for (const x of [27, 41, 55]) pixels(image, x - 1, Math.round(44 + Math.sin(((x - 20) / 44) * Math.PI) * 5), ['www', '.ww', 'ww.', '.ww', 'ww.'], { w: '#fffaf0' });
  const grass = moss ?? LEAF.snow;
  for (const [x, y] of [[2, 88], [12, 92], [66, 92], [77, 87]]) tuft(image, x, y, grass);
  return image;
};
const shrineShade = () =>
  new Shade()
    .box([-38, 38], [8, 24], [0, 8])
    .box([-30, 30], [16, 32], [0, 17])
    .box([-20, 20], [26, 44], [17, 54])
    .solid([-1, 1].flatMap((side) => [[side * 35, 18, 50], [side * 35, 52, 50], [side * 24, 35, 78]]))
    .soften(1)
    .touch((t) => t.box([-39, 39], [7, 14], [0, 1]));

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
  old_shrine_winter: () => snowOn(shrine(null), 4),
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
