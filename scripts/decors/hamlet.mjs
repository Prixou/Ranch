// Le hameau d'à côté et sa route, sculptés en volume : le pont, l'arbre tombé en travers, trois maisons habitées, vides ou à l'abandon, l'étal du marchand, le lavoir, le potager.
import { mix, random, TAU, valueNoise } from './kit.mjs';
import { BARK, LEAF, ramp, TURF } from './art.mjs';
import { blades as sprigs, BLUE, CREAM, DARK, FLAME, flip, GOLD, grain, GREEN, IRON, OAK, PINK, post, RED, STONE, TEAL, wood } from './gifts.mjs';
import { laundry, line } from './reunion.mjs';
import { ball, both, box, cone, cut, egg, join, stick, torus, turn } from './solid.mjs';

const VIEW = { plunge: 0.6, punch: 0.65, reach: 190 };
const LOW = { plunge: 0.56, punch: 0.5 };
/** Le bois et la pierre que la pluie a délavés, et la mousse. */
const GREY = ramp('#2b1f2a #4d3c3e #6e5a52 #907a68 #b09a82 #ccb99e #e6d9c2');
const SPLIT = ramp('#4b2f2a #8a5a3c #b98656 #dcb27c #f0d3a4 #fbebca #fffaf0');
const MOSS = ramp('#1c3a32 #2b5a38 #417a3c #63983f #8cb84c #b9d66c #e2efa2');
const EARTH = ramp('#24161c #3d2626 #573730 #735040 #916b52 #b08c6c #d2b390');
const WATER = ramp('#1f4f8f #2f6fb4 #3f8fd2 #62aee6 #95d0f5 #d6f2ff #ffffff');
const TILE = ramp('#4a1a22 #86302c #b84a34 #dc6d3f #f0935a #fbbd86 #ffe3bd');
const PLUM = ramp('#2b1740 #46285f #60397e #7d529c #9b71b8 #bd96d4 #dfbfec');
const STRAW = ramp('#4c2c22 #7f5128 #ad7a34 #d3a149 #ebc26a #f8df99 #fff5cf');
const PLASTER = ramp('#6d4a43 #a87f68 #d1aa86 #ecd0a8 #f8e6c6 #fff5e2 #ffffff');
const CHALK = ramp('#5a5570 #8d8aa2 #b9b7c6 #dcdadf #f0eeeb #fbfaf5 #ffffff');

const mod = (x, k) => ((x % k) + k) % k;
const blades = (list) => ({ ...sprigs(list), colors: TURF });
/** Des fleurs rondes, au cœur clair, posées une à une. */
const blossoms = (list) => list.map(([x, y, z, colors, r = 2.2]) => ({ form: ball([x, y, z], r), colors, base: colors === CREAM ? 3 : 1.7, seam: 1, paint: (px, py, pz) => (Math.hypot(px - x + 0.3, py - y - 0.5, pz - z - r) < 1.1 ? { colors: colors === GOLD ? CREAM : GOLD, by: 1.8 } : 0) }));
const leafy = (list, colors = TURF, more = {}) => ({ form: (x, y, z) => join(...list.map(([cx, cy, cz, r]) => ball([cx, cy, cz], r)))(x, y, z) + valueNoise(x / 2.6, y / 2.2 + z / 2.6, 7) * 1.5, colors, base: 2.2, seam: 1, paint: (x, y, z) => valueNoise(x / 2.2, y / 1.9 + z / 2, 4) * 1.5, ...more });

/** Des pierres maçonnées, leurs joints en creux. */
const masonry = (row = 7, wide = 13, seed = 3) => (x, y, z, n) => {
  if (n[1] > 0.7) return 0.8;
  const u = Math.abs(n[0]) > 0.7 ? z : x;
  const line = Math.floor(y / row);
  const at = mod(u + line * 5.7, wide);
  return y - line * row < 1 || at < 1 ? -1.6 : grain(Math.floor((u + line * 5.7) / wide) * 9, line * 7, 0, 3, seed) * 1.1 + 0.2;
};
/** Une fenêtre à petits bois, entre ses volets ; fermée, ce sont eux que l'on voit. */
const pane = (x, y, [cx, cy, w, h], shutters, isShut = false) => {
  const [u, v] = [Math.abs(x - cx), Math.abs(y - cy)];
  if (u > w * 2 + 3 || v > h + 1.6) return null;
  if (isShut) return u > w + 1.6 ? null : u < 0.8 ? { colors: DARK, by: -1 } : { colors: shutters, by: mod(y - cy, 3.4) < 1 ? -1.4 : u > w ? -0.6 : 0.2 };
  if (u > w + 1.6) return { colors: shutters, by: mod(y - cy, 3.4) < 1 ? -1 : u > w * 2 + 1.8 ? -0.5 : 0.5 };
  if (u > w || v > h) return { colors: CREAM, by: 0.6 };
  return u < 0.8 || v < 0.8 ? { colors: CREAM, by: 0 } : { colors: FLAME, by: 2 - (y - cy) * 0.05 };
};
/** Une porte de planches, ferrures et bouton, dans son cadre arrondi. */
const door = (x, y, [cx, w, h], colors) => {
  const [u, v] = [Math.abs(x - cx), y - h + w];
  const out = v > 0 ? Math.hypot(u, v) - w : u - w;
  if (y > h + 3 || out > 2.6) return null;
  if (out > 0) return { colors: DARK, by: 1 };
  if (Math.hypot(x - cx - w * 0.55, y - h * 0.42) < 1.5) return { colors: GOLD, by: 1.8 };
  return { colors, by: mod(x - cx + 0.5, 5.4) < 1 ? -1.4 : Math.abs(y - h * 0.24) < 1.2 || Math.abs(y - h * 0.66) < 1.2 ? -1 : 0.1 };
};
/** Une jardinière pleine de fleurs, sous une fenêtre. */
const boxOf = ([cx, y, z], wide, colors) => [
  { form: box([cx, y, z], [wide, 2.4, 2.2], 0.5), colors: DARK, base: 2.6, seam: 1 },
  { form: join(...Array.from({ length: 5 }, (_, i) => ball([cx + (i - 2) * wide * 0.42, y + 3.4, z + 0.4], 2.7))), colors: GREEN, base: 2.6, seam: 1 },
  ...blossoms(Array.from({ length: 5 }, (_, i) => [cx + (i - 2) * wide * 0.42 + (i % 2 ? 1 : -1), y + 5.4 + (i % 2), z + 2, i % 2 ? CREAM : colors, 1.9])),
];
const flue = ([x, y, z], h, seed) => [
  { form: box([x, y + h / 2, z], [6.4, h / 2, 6.4], 0.6), colors: STONE, base: 2.1, paint: masonry(5, 7, seed) },
  { form: box([x, y + h + 1, z], [8, 1.8, 8], 0.5), colors: STONE, base: 3, seam: 1 },
  { form: join(...[-2.6, 2.6].map((dx) => cone([x + dx, y + h + 2, z], 5, 2.6, 2.2))), colors: TILE, base: 2.6, seam: 1 },
];

// ── Fermée depuis des années : tout a passé, la mousse a gagné les toits, le lierre monte ──
const faded = new Map();
const fade = (colors) => {
  if (!faded.has(colors)) faded.set(colors, colors.map((tone, i) => mix(tone, GREY[Math.min(i, GREY.length - 1)], 0.5)));
  return faded.get(colors);
};
const forsaken = (parts, seed, holes = 0.62) => parts.map((part) => ({
  ...part,
  colors: fade(part.colors),
  paint: (x, y, z, n) => {
    const own = part.paint?.(x, y, z, n) ?? 0;
    const { colors, by } = typeof own === 'object' ? { colors: part.colors, by: 0, ...own } : { colors: part.colors, by: own };
    if (n[1] > 0.3 && valueNoise(x / 9 + seed, y / 8 - z / 11, seed) + valueNoise(x / 3, y / 2.6 - z / 3, seed + 2) * 0.35 > 0.3) return { colors: MOSS, by: by * 0.6 + valueNoise(x / 2, z / 2 + y / 3, seed + 3) * 0.9 };
    if (part.isRoof && valueNoise(x / 8, y / 7 + z / 9, seed + 5) > holes) return { colors: IRON, by: -2 };
    const streak = valueNoise(x / 2.4, y / 16, seed + 1);
    return { colors: fade(colors), by: by - (y < 9 + streak * 6 ? 0.9 : 0) - Math.max(0, streak) * 0.9 };
  },
}));
const nailed = (list) => ({ form: join(...list.map(([a, b, z]) => { const [dx, dy] = [b[0] - a[0], b[1] - a[1]]; const angle = Math.atan2(dy, dx); const [cx, cy] = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2]; return turn(box([cx, cy, z], [Math.hypot(dx, dy) / 2, 2.6, 1.3], 0.3), angle, [0, 1], [cx, cy, z]); })), colors: GREY, base: 2.7, seam: 1, paint: wood });
/** Du lierre, touffe après touffe, le long d'une ligne brisée. */
const ivy = (path, r, seed) => {
  const next = random(seed);
  const spots = path.slice(1).flatMap((to, i) => { const from = path[i]; const long = Math.hypot(...to.map((v, k) => v - from[k])); const count = Math.ceil(long / (r * 0.9)); return Array.from({ length: count }, (_, k) => [...to.map((v, q) => from[q] + (v - from[q]) * (k / count) + (next() - 0.5) * r * 1.3), r * (0.7 + next() * 0.6)]); });
  return leafy(spots);
};

// ── La maison de l'enfant d'à côté : crépi doré, toit de tuiles, une lucarne ─
const childHouse = () => {
  const [W, D] = [56, 30];
  const roofAt = (z) => 106 - Math.abs(z) * 1.1;
  const eave = D + 9;
  const shingle = (x, y, z) => {
    const row = Math.floor((Math.abs(z) + 60) / 6.4);
    const u = mod(x + (row % 2) * 4.6 + 100, 9.2) - 4.6;
    const v = mod(Math.abs(z) + 60, 6.4);
    return v > 4 + (u * u) / 12 ? -1.9 : v < 1.4 ? 1 : grain(Math.floor((x + (row % 2) * 4.6 + 100) / 9.2) * 9, row * 7, 0, 3, 6) * 1.1;
  };
  return [
    { form: box([0, 5, 0], [W + 1.4, 6, D + 1.4], 0.6), colors: STONE, base: 2, paint: masonry(6, 13) },
    {
      form: both(box([0, 48, 0], [W, 46, D]), (x, y, z) => (y - roofAt(z) + 3) * 0.67), colors: PLASTER, base: 1.9, seam: 1.4,
      paint: (x, y, z) => {
        if (z < D - 1.4) return Math.abs(z) > D - 5 ? { colors: OAK, by: wood(x, y, z) } : 0;
        const own = door(x, y, [-30, 11, 42], TEAL) ?? pane(x, y, [6, 32, 7.4, 8.4], TEAL) ?? pane(x, y, [38, 32, 6.4, 8.4], TEAL);
        if (own) return own;
        if (Math.abs(x) > W - 4.4 || Math.abs(x + 12.5) < 1.9 || Math.abs(y - 53) < 2) return { colors: OAK, by: wood(x, y, z) + 0.2 };
        return grain(x, y, z, 7, 5) * 0.8 - (y > 50 ? 0.8 : 0);
      },
    },
    { isRoof: true, form: (x, y, z) => Math.max((Math.abs(y - roofAt(z)) * 0.67) - 2.6, Math.abs(z) - eave, Math.abs(x) - W - 9 + (y - 60) * 0.13), colors: TILE, base: 1.9, seam: 1.6, paint: (x, y, z, n) => (n[2] > 0.95 || Math.abs(x) > W + 7 - (y - 60) * 0.13 ? { colors: OAK, by: 1.1 } : shingle(x, y, z)) },
    { form: stick([-W - 1, 108, 0], [W + 1, 108, 0], 3), colors: TILE, base: 3, seam: 1, paint: (x) => (mod(x, 8) < 1 ? -1.6 : 0.4) },
    // La lucarne, et sa fenêtre ronde.
    {
      form: both(box([4, 84, 12], [14, 20, 17]), (x, y) => (y - 101 + Math.abs(x - 4) * 0.9) * 0.74), colors: PLASTER, base: 2.2, seam: 1.2,
      paint: (x, y, z) => { const d = Math.hypot(x - 4, y - 84); return z < 27 ? 0 : d < 5.4 ? (Math.abs(x - 4) < 0.7 || Math.abs(y - 84) < 0.7 ? { colors: CREAM, by: 0.4 } : { colors: FLAME, by: 2 }) : d < 7.4 ? { colors: OAK, by: 0.8 } : 0.3; },
    },
    { isRoof: true, form: (x, y, z) => Math.max(Math.abs(y - 104 + Math.abs(x - 4) * 0.9) * 0.74 - 2.3, Math.abs(z - 12) - 21, Math.abs(x - 4) - 20), colors: TILE, base: 2.5, seam: 1.4, paint: (x, y, z, n) => (n[2] > 0.8 ? { colors: OAK, by: 0.9 } : shingle(z, y, Math.abs(x - 4))) },
    ...flue([-34, 92, -8], 24, 5),
    { form: join(box([-30, 2.4, D + 6], [14, 2.6, 5.6], 0.5)), colors: STONE, base: 2.8, seam: 1.2, paint: (x, y, z) => grain(x, y, z, 3, 5) },
    ...boxOf([6, 20.4, D + 3], 9, RED), ...boxOf([38, 20.4, D + 3], 8, GOLD),
    // Un rosier au coin, un arrosoir d'enfant et un cerf-volant posé contre le mur.
    leafy([[54, 6, D + 4, 8], [60, 14, D + 2, 7], [57, 24, D + 1, 6.4], [60, 34, D, 5.4], [56, 43, D, 4.4]], GREEN),
    ...blossoms([[52, 12, D + 11, PINK, 2.4], [62, 19, D + 8, PINK, 2.4], [56, 28, D + 7, PINK, 2.2], [63, 36, D + 5, PINK, 2.1], [57, 5, D + 12, PINK, 2.4], [55, 46, D + 4, PINK, 2]]),
    { form: turn(box([-9, 13, D + 5], [7.6, 7.6, 0.9], 0.3), 0.785, [0, 1], [-9, 13, D + 5]), colors: RED, base: 2.7, seam: 1, paint: (x, y) => (x + 9 > 0 === y - 13 > 0 ? { colors: GOLD, by: 0.6 } : 0.2) },
    { form: join(stick([-12, 4, D + 6], [-17, 1.4, D + 11], 0.8), box([-15, 1.6, D + 9], [1.6, 1.2, 1.6], 0.2), box([-19, 1.2, D + 12], [1.6, 1.2, 1.6], 0.2)), colors: BLUE, base: 3, seam: 1 },
    blades([[-56, D + 5, -1], [-46, D + 6, 1], [22, D + 5, 0], [44, D + 9, 1]]),
  ];
};

// ── La chaumière : un pignon à colombages sous un toit de paille épais ───────
const thatch = (isShut) => {
  const [W, D] = [44, 31];
  const roofAt = (x) => 104 - Math.abs(x) * 1.06;
  const beam = (x, y) => Math.abs(x) > W - 4 || Math.abs(y - 47) < 2 || Math.abs(y - 72) < 1.8 || (y > 47 && Math.abs(Math.abs(x) - 9) < 1.7) || (y > 47 && y < 72 && Math.abs(Math.abs(x) - 11 - (y - 47) * 0.62) < 1.8) || (y < 47 && Math.abs(x + 9) < 1.8);
  return [
    { form: box([0, 6, 0], [W + 1.6, 7, D + 1.6], 0.6), colors: STONE, base: 2, paint: masonry(6.4, 12, 8) },
    {
      form: both(box([0, 56, 0], [W, 54, D]), (x, y) => (y - roofAt(x) + 4) * 0.69), colors: PLASTER, base: 1.9, seam: 1.4,
      paint: (x, y, z) => {
        if (z < D - 1.4) return mod(z + 60, 15) < 3 || Math.abs(y - 47) < 2 ? { colors: DARK, by: wood(z, y, x) } : 0;
        const own = door(x, y, [18, 11.4, 41], GREEN) ?? pane(x, y, [-25, 31, 6.4, 8], GREEN, isShut) ?? pane(x, y, [0, 59.6, 5.4, 6], GREEN, isShut);
        return own ?? (beam(x, y) ? { colors: DARK, by: wood(x, y, z) + 0.2 } : grain(x, y, z, 7, 9) * 0.8);
      },
    },
    // La paille : épaisse, ronde, peignée vers le bas, un faîtage tressé.
    {
      isRoof: true,
      form: (x, y, z) => { const end = Math.max(0, Math.abs(z) - D - 6) ** 2 * 0.09 + Math.max(0, Math.abs(x) - W - 4) ** 2 * 0.09; return Math.max(Math.abs(y - roofAt(x) - 2 + end) * 0.69 - 5.4 + end * 0.3, Math.abs(z) - D - 11, Math.abs(x) - W - 10) + valueNoise(z / 1.7, Math.abs(x) / 9, 5) * 0.45; },
      colors: STRAW, base: 2.4, seam: 1.8,
      paint: (x, y, z, n) => (n[2] > 0.8 ? -0.4 + valueNoise(x / 1.4, y / 5, 3) * 1.3 : valueNoise(z / 1.5, Math.abs(x) / 10, 6) * 1.7 - (mod(Math.abs(x), 17) < 1.5 && Math.abs(x) > 12 ? 1.2 : 0)),
    },
    { form: (x, y, z) => Math.max(Math.hypot(x / 1.5, y - 107) - 4.8, Math.abs(z) - D - 12), colors: STRAW, base: 2.8, seam: 1.2, paint: (x, y, z) => (Math.abs(mod(z + x * 1.4, 10) - 5) < 1.1 || Math.abs(mod(z - x * 1.4, 10) - 5) < 1.1 ? { colors: DARK, by: 1.2 } : 0.5) },
    ...flue([-24, 84, -12], 26, 9),
    { form: join(box([18, 2.6, D + 6], [14, 2.8, 5.4], 0.5)), colors: STONE, base: 2.8, seam: 1.2, paint: (x, y, z) => grain(x, y, z, 3, 2) },
    // Un petit auvent sur la porte.
    { form: (x, y, z) => Math.max(Math.abs(y - 52 + (z - D) * 0.5 + Math.abs(x - 18) * 0.24) * 0.85 - 2, Math.abs(x - 18) - 15, D - 1 - z, z - D - 11), colors: STRAW, base: 2.7, seam: 1.4, paint: (x, y, z) => valueNoise(x / 1.5, z / 6, 2) * 1.5 },
    { form: join(stick([6, 40, D], [6, 46, D + 8], 1.3), stick([30, 40, D], [30, 46, D + 8], 1.3)), colors: DARK, base: 2.8, seam: 1 },
  ];
};
/** Ce qui fait la vie d'une maison : des fleurs, un banc, du bois rentré. */
const thatchLife = () => {
  const D = 31;
  return [
    ...boxOf([-25, 19.6, D + 3], 9, PINK),
    { form: join(box([-26, 8, D + 9], [13, 1.4, 4], 0.4), ...[-36, -16].map((x) => box([x, 4, D + 9], [1.6, 4, 3], 0.3))), colors: OAK, base: 2.8, seam: 1, paint: wood },
    leafy([[-46, 7, D + 5, 8], [-54, 6, D + 1, 7], [-50, 13, D + 1, 6]], GREEN),
    leafy([[42, 6, D + 5, 7.6], [50, 6, D + 1, 7]], GREEN),
    ...blossoms([[-48, 15, D + 8, GOLD], [-55, 11, D + 7, CREAM], [-43, 10, D + 12, GOLD], [40, 11, D + 11, CREAM], [48, 11, D + 8, GOLD], [45, 5, D + 13, CREAM]]),
    blades([[-8, D + 6, -1], [34, D + 9, 1]]),
  ];
};

/** Remise à neuf, mais personne n'y vit encore : un écriteau planté devant la porte, une clé dessinée dessus. */
const isKey = (u, v) => { const ring = Math.hypot(u + 4, v); return (ring > 1.2 && ring < 3.2) || (Math.abs(v) < 1 && u > -1.4 && u < 6.4) || (v < 0 && v > -3.4 && (Math.abs(u - 5.4) < 1 || Math.abs(u - 2.4) < 0.9)); };
const toLet = (x, z) => [
  { form: box([x, 10, z - 1.4], [1.7, 10, 1.5], 0.5), colors: DARK, base: 2.6, paint: post },
  { form: box([x, 20, z], [10.4, 6.6, 1.3], 0.6), colors: OAK, base: 2.8, seam: 1.4, paint: (px, y, pz, n) => (n[2] > 0.6 && isKey(px - x, y - 20) ? { colors: DARK, by: -0.8 } : Math.abs(y - 20) > 5.4 || Math.abs(px - x) > 9.2 ? { colors: OAK, by: -1.2 } : wood(px, y, pz) + 0.8) },
  blades([[x - 5, z + 2, -1], [x + 4, z + 3, 1]]),
];
const thatchEmpty = () => [
  ...thatch(true),
  leafy([[-46, 7, 36, 8], [-54, 6, 32, 7], [-37, 5, 38, 6]], GREEN), leafy([[42, 6, 36, 7.6], [50, 6, 32, 7]], GREEN),
  ...toLet(-17, 40), blades([[-4, 37, 1], [34, 40, 1]]),
];

// ── La maison haute : deux étages chaulés, un toit d'ardoise en pointe, un appentis ──
const tower = (isShut) => {
  const [W, D] = [35, 28];
  const top = (x, z) => 126 - Math.max(Math.abs(x) * 1.02, Math.abs(z) * 1.16);
  const slate = (u, y) => { const row = Math.floor(y / 5.6); const at = mod(u + (row % 2) * 4, 8); return mod(y, 5.6) < 1.1 || at < 1 ? -1.6 : grain(Math.floor((u + (row % 2) * 4) / 8) * 9, row * 5, 0, 3, 4) * 1.2 + (mod(y, 5.6) > 4.2 ? 0.6 : 0); };
  return [
    { form: box([0, 6, 0], [W + 1.4, 7, D + 1.4], 0.6), colors: STONE, base: 2, paint: masonry(6.2, 11, 12) },
    {
      form: box([0, 46, 0], [W, 45, D]), colors: CHALK, base: 1.9, seam: 1.4,
      paint: (x, y, z, n) => {
        if (n[2] < 0.6) return 0;
        const own = door(x, y, [-9, 11, 41], BLUE) ?? pane(x, y, [19, 30, 5.4, 7.4], BLUE, isShut) ?? pane(x, y, [-15, 68, 5.4, 7], BLUE, isShut) ?? pane(x, y, [15, 68, 5.4, 7], BLUE, isShut);
        // Des pierres d'angle, et un bandeau entre les étages.
        return own ?? (Math.abs(y - 51) < 2 ? { colors: STONE, by: 1 } : Math.abs(x) > W - (mod(y, 14) < 7 ? 7 : 4.4) ? { colors: STONE, by: mod(y, 7) < 1 ? -1.2 : 0.8 } : grain(x, y, z, 8, 3) * 0.7);
      },
    },
    { isRoof: true, form: (x, y, z) => Math.max((y - top(x, z)) * 0.68, 84 - y, Math.abs(x) - W - 7, Math.abs(z) - D - 7), colors: PLUM, base: 2.5, seam: 1.6, paint: (x, y, z, n) => (y < 86.6 ? { colors: DARK, by: 0.9 } : Math.abs(Math.abs(x) * 1.02 - Math.abs(z) * 1.16) < 2 ? 1.2 : slate(Math.abs(n[0]) > Math.abs(n[2]) ? z : x, y)) },
    { form: join(stick([0, 122, 0], [0, 142, 0], 1.1), ball([0, 127, 0], 2.6), stick([-7, 134, 0], [7, 134, 0], 0.8)), colors: IRON, base: 3, seam: 1 },
    // La girouette : un coq en tôle, qui regarde d'où vient le vent.
    { form: join(egg([0, 144.8, 0], [6, 4.3, 1.6]), stick([3.6, 146, 0], [5.8, 150.6, 0], 2.6, 1.9), stick([-4, 146, 0], [-8.6, 152.4, 0], 1.7, 0.9), stick([-4.6, 145, 0], [-11, 149.4, 0], 1.7, 0.9), stick([-4.6, 143.6, 0], [-10.6, 145, 0], 1.4, 0.8)), colors: RED, base: 2.6, seam: 1, paint: (x, y) => (Math.hypot(x - 6.2, y - 151) < 0.8 ? { colors: CREAM, by: 2 } : x < -5.4 || (x > 0 && y > 146.6 && y < 148) ? { colors: GOLD, by: 1 } : 0) },
    { form: join(stick([7.4, 150.6, 0], [9.8, 149.8, 0], 1, 0.4), ball([4.6, 153, 0], 1.1), ball([6.4, 153.4, 0], 1.1), stick([7, 148.6, 0], [7, 147, 0], 0.9)), colors: GOLD, base: 3, seam: 0.8 },
    ...flue([19, 92, -10], 22, 14),
    // L'appentis, plein de bois et de tonneaux.
    { form: both(box([49, 18, -3], [15, 18, 22]), (x, y) => (y - 45 + (x - 35) * 0.5) * 0.9), colors: OAK, base: 1.7, seam: 1.4, paint: (x, y, z, n) => (n[2] < 0.6 ? (mod(z + 40, 6) < 1 ? -1.4 : wood(z, y, x)) : x > 38 && x < 60 && y < 27 ? { colors: IRON, by: -1.2 } : mod(x, 6) < 1 ? -1.4 : wood(x, y, z)) },
    { isRoof: true, form: (x, y, z) => Math.max(Math.abs(y - 48 + (x - 35) * 0.5) * 0.89 - 2, 34 - x, x - 70, Math.abs(z + 3) - 27), colors: PLUM, base: 2.7, seam: 1.4, paint: (x, y, z) => slate(z, x) },
    { form: join(box([-9, 2.6, D + 6], [14, 2.8, 5.4], 0.5)), colors: STONE, base: 2.8, seam: 1.2, paint: (x, y, z) => grain(x, y, z, 3, 7) },
  ];
};
const towerLife = () => {
  const D = 28;
  const logs = [[0, 0], [1, 0], [2, 0], [0.5, 1], [1.5, 1], [1, 2]];
  return [
    { form: join(...logs.map(([i, k]) => stick([42 + i * 6.4, 3.4 + k * 5.6, 14], [42 + i * 6.4, 3.4 + k * 5.6, 23], 3.1))), colors: OAK, base: 2.8, seam: 0.9, paint: (x, y, z) => (z > 25 ? { colors: SPLIT, by: 0.8 - mod(Math.hypot(mod(x - 38.8, 6.4) - 3.2, mod(y - 0.6, 5.6) - 2.8), 1.6) } : wood(z, y, x)) },
    ...boxOf([19, 19.8, D + 3], 8, RED),
    { form: (x, y, z) => { const t = (y - 9) / 9; return Math.max(Math.hypot(x + 30, z - D - 7) - 7 - (1 - t * t) * 1.6, Math.abs(y - 9) - 9) * 0.9; }, colors: OAK, base: 2.4, seam: 1.2, paint: (x, y, z, n) => (n[1] > 0.7 ? { colors: WATER, by: 0.6 } : Math.abs(y - 4) < 1.2 || Math.abs(y - 14) < 1.2 ? { colors: IRON, by: 1 } : mod(Math.atan2(z - D - 7, x + 30) * 5, 1.2) < 0.2 ? -1.4 : 0.2) },
    leafy([[2, 90, D + 5, 0.1]], GREEN),
    leafy([[70, 6, 20, 7.6], [76, 5, 14, 6]], GREEN),
    ...blossoms([[68, 12, 26, BLUE], [75, 10, 20, CREAM], [72, 5, 28, BLUE]]),
    blades([[10, D + 7, 1], [31, D + 6, -1], [-40, D + 4, -1]]),
  ];
};

const towerEmpty = () => [
  ...tower(true),
  leafy([[-42, 6, 32, 7.4], [-34, 5, 36, 6]], GREEN), leafy([[70, 6, 20, 7.6], [76, 5, 14, 6]], GREEN),
  ...toLet(20, 37), blades([[2, 36, 1], [34, 34, -1]]),
];

const HOUSE = { width: 164, height: 162, foot: 136 };
const old = (parts, seed, more) => [...forsaken(parts, seed), ...more];
const thatchOld = () => old(thatch(true), 4, [
  nailed([[[-36, 24], [-14, 38], 34], [[-36, 38], [-14, 25], 35.4], [[4, 16], [32, 27], 34]]),
  ivy([[44, 2, 30], [46, 40, 30], [34, 58, 33], [24, 70, 33]], 5, 6), ivy([[46, 30, 30], [50, 46, 10], [44, 62, 0]], 5.4, 9),
  leafy([[-48, 6, 34, 9], [-38, 5, 40, 7], [40, 6, 37, 8], [52, 6, 30, 9]]),
  blades([[-26, 40, -1], [-14, 42, 1], [6, 41, -1], [16, 45, 1], [27, 42, 0], [-4, 38, 1]]),
]);
const towerOld = () => old(tower(true), 7, [
  nailed([[[-22, 18], [4, 30], 31.4], [[-22, 32], [4, 20], 32.6], [[10, 24], [29, 36], 31.4]]),
  ivy([[-35, 2, 27], [-36, 44, 27], [-30, 60, 30], [-34, 80, 28]], 5, 3), ivy([[-34, 50, 29], [-14, 53, 30], [2, 50, 30]], 3.6, 5),
  leafy([[-42, 6, 30, 9], [-32, 5, 36, 7], [62, 6, 24, 9], [72, 5, 16, 7]]),
  blades([[-18, 38, -1], [-6, 41, 1], [12, 36, -1], [24, 38, 1], [44, 26, 0], [52, 28, 1]]),
]);

// ── Le pont : un tablier de chêne en dos d'âne, ses garde-corps, quatre dés de pierre ──
const [SOUTH, NORTH] = [-4, -160];
const hump = (z) => 7 + Math.sin(((z - NORTH) / (SOUTH - NORTH)) * Math.PI) * 9;
const HALF = 31;
const along = (x, up, r, from = NORTH, to = SOUTH) => { const count = Math.ceil((to - from) / 12); return Array.from({ length: count }, (_, i) => { const [a, b] = [from + ((to - from) * i) / count, from + ((to - from) * (i + 1)) / count]; return stick([x, hump(a) + up, a], [x, hump(b) + up, b], r); }); };
const PILLARS = [NORTH + 6, NORTH + 42, NORTH + 78, NORTH + 114, SOUTH - 6];
const block = (x, z) => box([x, 9, z], [6.4, 10, 6.4], 1);
const bridge = () => [
  { form: flip(join(...along(26, -5, 3.6))), colors: DARK, base: 1.8, paint: wood },
  { form: (x, y, z) => Math.max(Math.abs(y - hump(z)) * 0.94 - 1.9, Math.abs(x) - HALF, NORTH - z, z - SOUTH), colors: OAK, base: 2.6, seam: 1, paint: (x, y, z, n) => { const row = Math.floor((z - NORTH) / 8.2); const at = mod(z - NORTH, 8.2); return n[2] > 0.7 ? -0.8 : at < 1.7 ? { colors: DARK, by: -0.4 } : at < 3.4 ? 1 : Math.abs(Math.abs(x) - 26) < 1 && Math.abs(mod(z - NORTH, 8.2) - 4) < 1.1 ? { colors: IRON, by: 0.6 } : grain(x * 0.5, row * 9, 0, 3, 5) * 0.9 + (row % 3 === 1 ? 0.5 : row % 5 === 2 ? -0.5 : 0) + valueNoise(x / 9, z / 1.3, row) * 0.5; } },
  { form: flip(join(...PILLARS.slice(1, -1).map((z) => stick([HALF + 1, hump(z) - 6, z], [HALF + 1, hump(z) + 22, z], 2.3)))), colors: OAK, base: 2.4, seam: 1, paint: post },
  { form: flip(join(...along(HALF + 1, 21, 2.2), ...along(HALF + 1, 11, 1.5))), colors: OAK, base: 2.9, seam: 1, paint: wood },
  { form: flip(join(block(HALF + 3, NORTH + 4), block(HALF + 3, SOUTH - 4))), colors: STONE, base: 2.2, seam: 1.4, paint: masonry(6, 9, 3) },
  { form: flip(join(...[NORTH + 4, SOUTH - 4].map((z) => box([HALF + 3, 20, z], [8, 1.8, 8], 0.7)))), colors: STONE, base: 3, seam: 1 },
  { form: flip(join(...[NORTH + 4, SOUTH - 4].map((z) => ball([HALF + 3, 25.4, z], 4.4)))), colors: STONE, base: 2.8, seam: 1, paint: (x, y, z) => grain(x, y, z, 3, 6) * 0.6 },
  blades([[-HALF - 12, SOUTH + 1, -1], [HALF + 12, SOUTH + 2, 1], [HALF + 11, NORTH + 2, 1], [-HALF - 11, NORTH + 3, -1]]),
];
/** Le même, crevé : au milieu, de quoi passer l'un derrière l'autre ; des deux côtés, l'eau. */
const GAPS = [[-12, [2, 3]], [9, [6]], [-20, [8, 9, 10]], [14, [11, 12]], [-8, [15]], [6, [17]]];
const bridgeOld = () => {
  const next = random(9);
  const count = Math.floor((SOUTH - NORTH) / 8.2);
  const deck = [];
  for (let i = 0; i < count; i++) {
    const z = NORTH + 4.4 + i * 8.2;
    const own = GAPS.find(([, rows]) => rows.includes(i));
    if (i === 5 || i === 13) continue;
    let one = turn(box([0, hump(z), z], [HALF - 1 - next() * 4, 1.8, 3.4], 0.4), (next() - 0.5) * 0.09, [0, 1], [0, hump(z), z]);
    one = turn(one, (next() - 0.5) * 0.07, [0, 2], [0, 0, z]);
    if (own) { const [x] = own; const base = one; one = cut(base, (px, py, pz) => (x < 0 ? px - x - 2 : x + 2 - px) + valueNoise(pz / 1.3, i, 4) * 3.4); }
    deck.push({ form: one, colors: GREY, base: 2.5, seam: 1, paint: (x, y, pz, n) => (n[1] > 0.5 && valueNoise(x / 6, pz / 4 + i, 5) > 0.3 ? { colors: MOSS, by: valueNoise(x / 2, pz / 2, 2) } : Math.abs(n[0]) > 0.6 ? { colors: SPLIT, by: 0.4 } : grain(x * 0.5, i * 9, 0, 3, 5) * 1.1) });
  }
  const pole = (x, z, h, lean) => turn(stick([x, hump(z) - 6, z], [x, hump(z) + h, z], 2.3), lean, [0, 1], [x, hump(z), z]);
  const tired = (form, more = {}) => ({ form, colors: GREY, base: 2.5, seam: 1, paint: (x, y, z, n) => (n[1] > 0.5 && valueNoise(x / 3, z / 5, 2) > 0.15 ? { colors: MOSS, by: 0 } : wood(x, y, z)), ...more });
  return [
    tired(flip(join(...along(26, -5, 3.4))), { base: 1.6 }),
    ...deck,
    tired(join(pole(-HALF - 1, PILLARS[1], 22, 0.05), pole(-HALF - 1, PILLARS[2], 9, 0.3), pole(HALF + 1, PILLARS[1], 21, -0.12), pole(HALF + 1, PILLARS[3], 20, -0.3))),
    tired(join(...along(-HALF - 1, 20, 2, NORTH, PILLARS[1] + 14), ...along(HALF + 1, 20, 2, NORTH, PILLARS[1] + 3))),
    // Une lisse pend dans l'eau, une autre est tombée sur le tablier.
    tired(join(stick([HALF + 2, hump(PILLARS[1]) + 18, PILLARS[1] + 4], [HALF + 13, 1, PILLARS[2] + 12], 2), stick([-HALF - 1, hump(PILLARS[3]) + 3, PILLARS[3] - 8], [-HALF + 12, hump(SOUTH) + 4, SOUTH - 4], 1.9))),
    { form: join(block(-HALF - 3, NORTH + 4), block(HALF + 3, NORTH + 4), turn(block(HALF + 3, SOUTH - 4), -0.13, [0, 1], [HALF + 3, 0, SOUTH - 4]), both(block(-HALF - 3, SOUTH - 4), (x, y, z) => y - 11 + x * 0.12 + valueNoise(x / 2, z / 2, 4) * 3)), colors: STONE, base: 2, seam: 1.4, paint: (x, y, z, n) => (n[1] > 0.5 || valueNoise(x / 3, y / 3 + z / 4, 7) > 0.34 ? { colors: MOSS, by: valueNoise(x / 2, z / 2 + y, 3) } : masonry(6, 9, 3)(x, y, z, n)) },
    { form: join(egg([-HALF - 12, 3, SOUTH + 5], [5.4, 4, 4.4]), egg([-HALF - 3, 2.4, SOUTH + 9], [4, 3, 3.4])), colors: STONE, base: 2.2, seam: 1, paint: (x, y, z) => grain(x, y, z, 3, 2) },
    blades([[-HALF - 13, SOUTH - 6, -1], [-HALF - 6, SOUTH + 6, 0], [HALF + 11, SOUTH + 3, 1], [HALF + 4, SOUTH + 5, -1], [HALF + 12, NORTH + 2, 1], [-HALF - 12, NORTH + 3, -1], [-HALF - 7, NORTH, 0]]),
  ];
};

// ── L'arbre tombé en travers de la route, sa souche arrachée ─────────────────
const fallen = () => {
  const next = random(21);
  const [from, to] = [[-54, 13, 40], [34, 11, -46]];
  const at = (t) => from.map((v, i) => v + (to[i] - v) * t);
  const root = Array.from({ length: 11 }, (_, i) => { const a = (i / 11) * TAU + next() * 0.3; const long = 15 + next() * 9; return stick([-56, 14, 42], [-60 - next() * 6 + Math.cos(a) * long * 0.62, Math.max(2, 15 + Math.sin(a) * long), 45 + Math.cos(a) * long * 0.7], 3.4, 0.9); });
  const limb = (t, dx, dy, dz, r) => stick(at(t), at(t).map((v, i) => v + [dx, dy, dz][i]), r, r * 0.4);
  const limbs = [limb(0.62, -22, 24, -10, 3.6), limb(0.74, 30, 18, 4, 3.8), limb(0.84, -16, 20, -22, 3), limb(0.92, 26, 10, -20, 3), limb(1, 8, 16, -22, 3)];
  const crown = [];
  for (const [cx, cy, cz, spread, count] of [[36, 16, -52, 26, 12], [62, 18, -44, 14, 6], [8, 26, -66, 16, 6], [54, 10, -74, 16, 6]]) for (let i = 0; i < count; i++) { const a = next() * TAU; const d = Math.sqrt(next()) * spread; crown.push([cx + Math.cos(a) * d, cy + (next() - 0.2) * 14, cz + Math.sin(a) * d * 0.8, 6.4 + next() * 4.6]); }
  return [
    { form: (x, y, z) => stick(from, to, 11, 7.4)(x, y, z) + valueNoise(x / 7 + z / 7, y / 2, 3) * 0.7, colors: BARK, base: 2.5, paint: (x, y, z, n) => (n[1] > 0.55 && valueNoise(x / 6, z / 6, 8) > 0.12 ? { colors: MOSS, by: valueNoise(x / 2, z / 2, 3) } : valueNoise((x + z) / 9, y / 1.6, 6) * 1.5) },
    { form: join(...root, egg([-57, 14, 43], [6, 13, 12])), colors: EARTH, base: 2.4, seam: 1, paint: (x, y, z) => valueNoise(x / 2, y / 2 + z / 3, 5) * 1.4 },
    { form: join(...limbs), colors: BARK, base: 2.6, seam: 1, paint: (x, y, z) => valueNoise(x / 3, y / 3 + z, 2) },
    // Une branche a cassé : son cœur est clair.
    { form: join(stick([-16, 14, 6], [-24, 30, -2], 3.6, 2.6)), colors: BARK, base: 2.6, seam: 1, paint: (x, y) => (y > 28 ? { colors: SPLIT, by: 0.8 } : 0) },
    leafy(crown, TURF, { base: 2.3 }),
    { form: join(...[[-30, 58, 0.4], [-6, 40, -0.5], [14, 24, 0.9]].map(([x, z, a]) => stick([x, 1.8, z], [x + Math.cos(a) * 15, 2.4, z + Math.sin(a) * 15], 1.6, 0.8))), colors: BARK, base: 2.8, seam: 1 },
    blades([[-44, 56, -1], [-66, 50, 1], [-20, 32, 0], [4, 18, 1], [70, -26, 1], [-34, 20, -1]]),
  ];
};

// ── Le carrefour : un poteau et ses flèches, un dessin sur chacune ───────────
const arrow = ([x, y, z], way, wide = 17) => (px, py, pz) => { const [u, v] = [(px - x) * way, Math.abs(py - y)]; return Math.max(Math.abs(pz - z) - 1.9, v - 5, -u - 4, u - wide, (u - wide + v * 0.9) * 0.74) - 0.3; };
const EMBLEMS = {
  home: (u, v) => (v > 0.4 ? Math.abs(u) + (v - 0.4) * 1.2 < 4.4 : Math.abs(u) < 3 && v > -3.4),
  heart: (u, v) => (u / 4) ** 2 + ((v + 0.4 - Math.abs(u) * 0.62) / 3.8) ** 2 < 1,
  star: (u, v) => Math.abs(u) + Math.abs(v) < 1.9 || (Math.abs(u) < 0.8 && Math.abs(v) < 3.6) || (Math.abs(v) < 0.8 && Math.abs(u) < 3.6),
  wave: (u, v) => Math.abs(v - 1.6 - Math.sin(u * 0.9) * 1.1) < 0.9 || Math.abs(v + 1.8 - Math.sin(u * 0.9 + 1) * 1.1) < 0.9,
};
const signpost = (isOld) => {
  const boards = [[[2, 48, 4], 1, 'home', RED], [[-2, 36, 4], -1, 'heart', PINK], [[2, 24, 4], 1, 'wave', BLUE]];
  const lean = (one) => (isOld ? turn(one, 0.14, [0, 1]) : one);
  const parts = boards.map(([at, way, name, colors], i) => {
    const own = arrow(at, way);
    const form = isOld && i === 1 ? turn(own, 0.5, [0, 1], at) : isOld && i === 2 ? turn(turn(arrow([22, 3, 12], 1), 1.35, [1, 2], [22, 3, 12]), 0.3, [0, 2], [22, 3, 12]) : own;
    return { form: isOld && i === 2 ? form : lean(form), colors: OAK, base: 2.6, seam: 1.2, paint: (x, y, z, n) => (n[2] > 0.6 && !(isOld && i > 0) && EMBLEMS[name](x - at[0] - way * 5, y - at[1]) ? { colors, by: isOld ? -0.8 : 0.5 } : wood(x, y, z) + (Math.abs(y - at[1]) > 4 ? -0.7 : 0)) };
  });
  const own = [
    { form: lean(box([0, 29, 0], [3, 29, 2.8], 0.8)), colors: OAK, base: 2.4, paint: post },
    { form: lean(cone([0, 57, 0], 5, 5.4, 0.6)), colors: isOld ? OAK : TILE, base: 2.8, seam: 1 },
    ...parts,
    // Une flèche de trop, tout en haut : elle montre le ciel.
    ...(isOld ? [] : [{ form: turn(arrow([0, 60, 5], 1, 13), 1.12, [0, 1], [0, 60, 5]), colors: OAK, base: 2.8, seam: 1.2, paint: (x, y, z, n) => { const [c, s] = [Math.cos(1.12), Math.sin(1.12)]; const [u, v] = [x * c + (y - 60) * s, (y - 60) * c - x * s]; return n[2] > 0.6 && EMBLEMS.star(u - 5, v) ? { colors: STRAW, by: 2.6 } : wood(x, y, z) + (Math.abs(v) > 4 ? -0.7 : 0); } }]),
  ];
  return [...(isOld ? forsaken(own, 5) : own), { form: join(egg([-6, 2, 4], [5, 3.6, 4]), egg([5, 2, 5], [4.4, 3, 3.6]), egg([0, 1.6, 7], [4, 2.6, 3])), colors: STONE, base: 2.4, seam: 1, paint: (x, y, z) => grain(x, y, z, 3, 2) }, blades(isOld ? [[-10, 3, -1], [9, 5, 1], [0, 10, 0], [16, 8, 1]] : [[-11, 4, -1], [10, 5, 1]])];
};

// ── L'étal du marchand : fermé, une bâche ; ouvert, des cageots pleins ───────
const stall = (isOpen) => {
  const [W, D] = [40, 17];
  const drape = (x, z) => 96 - (z + D) * 0.3;
  const crate = (x, colors, seed) => {
    const next = random(seed);
    return [
      { form: cut(turn(box([x, 14, D + 4], [10.4, 4.6, 7.4], 0.4), -0.34, [1, 2], [x, 12, D + 4]), turn(box([x, 18, D + 4], [8.8, 5.4, 5.8]), -0.34, [1, 2], [x, 12, D + 4])), colors: OAK, base: 2.8, seam: 1, paint: (px, y) => (mod(y, 4) < 0.9 ? -1.4 : 0.4) },
      { form: join(...Array.from({ length: 9 }, (_, i) => ball([x - 7.4 + (i % 5) * 3.8 + (i > 4 ? 1.9 : 0), 19.6 - (i > 4 ? 1.4 : 0) + next(), D + (i > 4 ? 5 : 0)], 2.5))), colors, base: 1.5, seam: 0.5 },
    ];
  };
  return [
    { form: flip(join(box([W - 1, 47, -D], [2, 47, 2], 0.5), box([W - 1, 42, D], [2, 42, 2], 0.5))), colors: OAK, base: 2.4, paint: post },
    { form: box([0, 6.4, 6], [W - 3, 6.2, 8], 0.6), colors: OAK, base: 2, seam: 1.2, paint: (x, y, z, n) => (n[2] > 0.6 ? (mod(x + 60, 9) < 1 ? -1.6 : grain(Math.floor((x + 60) / 9) * 8, y * 0.4, z, 3, 4)) : wood(x, y, z)) },
    { form: box([0, 13, 6], [W, 1.5, 11], 0.5), colors: OAK, base: 3, seam: 1, paint: wood },
    ...(isOpen
      ? [...crate(-25, RED, 3), ...crate(0, BLUE, 5), ...crate(25, GOLD, 7),
        { form: join(cone([-29, 14, 1], 7, 3.2, 2.8), cone([29, 14, 0], 7, 3.2, 2.8)), colors: TEAL, base: 3, seam: 1 },
        { form: join(ball([-29, 22, 1], 2.5), ball([29, 22, 0], 2.5)), colors: CREAM, base: 2.8, seam: 1 },
        { form: join(stick([-31, 82, D + 2], [-31, 72, D + 2], 0.7), egg([-31, 68, D + 2], [4, 5, 4])), colors: GOLD, base: 3, seam: 1 }]
      : [{ form: (x, y, z) => Math.max(Math.abs(x) - W - 1 + valueNoise(y / 5, z / 5, 3), Math.abs(z - 6) - 12.6 + Math.sin(x / 4.6) * 0.8, y - 18 - valueNoise(x / 9, z / 9, 5) * 3, 4 + valueNoise(x / 7, 2, 4) * 3 - y) * 0.8, colors: TEAL, base: 2.3, seam: 1.2, paint: (x, y, z, n) => Math.sin(x / 4.6) * 0.6 * n[2] + grain(x, y, z, 5, 2) * 0.6 },
        { form: join(stick([-W - 1, 11, 19], [W + 1, 11, 19], 0.9)), colors: STRAW, base: 3, seam: 1 }]),
    // La toile rayée, tendue vers nous, et son feston.
    { form: (x, y, z) => Math.max(Math.abs(y - drape(x, z) + Math.cos((x / W) * 1.4) * 1.2) * 0.94 - 1.3, Math.abs(x) - W - 5, -z - D - 4, z - D - 5), colors: RED, base: 1.9, seam: 1.4, paint: (x) => (mod(x + 45, 20) < 10 ? { colors: CREAM, by: 0.1 } : 0) },
    { form: (x, y, z) => { const top = drape(x, D + 5) - 1; const lip = Math.sqrt(Math.max(0, 25 - (mod(x + 45, 10) - 5) ** 2)); return Math.max(Math.abs(z - D - 5) - 1, Math.abs(x) - W - 5, y - top, top - 5 - lip - y) * 0.8; }, colors: RED, base: 2.4, seam: 1, paint: (x) => (mod(x + 45, 20) < 10 ? { colors: CREAM, by: 0 } : 0) },
    blades([[-W - 3, D - 2, -1], [W + 3, D, 1], [-12, D + 3, 0]]),
  ];
};

// ── Le lavoir : une auge de pierre, son eau qui coule ────────────────────────
const trough = (frame) => {
  const t = (frame / 4) * TAU;
  const isIn = (x, z) => Math.abs(x) < 27 && Math.abs(z) < 9;
  return [
    { form: cut(box([0, 9, 0], [32, 9.4, 14], 1.4), box([0, 15, 0], [27, 6, 9], 1)), colors: STONE, base: 2.2, paint: masonry(7, 13, 6) },
    { form: box([0, 12.4, 0], [28, 1, 10]), colors: WATER, base: 2.4, soft: true, paint: (x, y, z) => { const d = Math.hypot(x, (z + 3) * 1.5); return isIn(x, z) && Math.sin(d * 0.9 - t) > 0.72 && d < 20 ? 2 : Math.sin(x / 3 + z + t) > 0.93 ? 1.6 : 0.2; } },
    { form: box([0, 23, -15], [8, 23, 5], 1), colors: STONE, base: 2.3, seam: 1.2, paint: masonry(7, 9, 9) },
    { form: join(box([0, 47, -15], [10, 2, 7], 0.8), ball([0, 52, -15], 4)), colors: STONE, base: 3, seam: 1 },
    { form: join(stick([0, 34, -11], [0, 33, -3], 2.2), torus([0, 38, -10], 1, 0.8)), colors: IRON, base: 3, seam: 1 },
    { form: join(stick([0, 32, -3], [0, 13, -1], 1.7, 2.3)), colors: WATER, base: 3.4, seam: 0.6, paint: (x, y) => (mod(y + frame * 2.2, 8.8) < 3 ? 1.6 : 0) },
    { form: join(...[0, 1, 2].map((i) => ball([Math.cos(t + i * 2.1) * 4.4, 13.6 + Math.abs(Math.sin(t + i)) * 1.6, -1 + Math.sin(t + i * 2.1) * 3], 1.3))), colors: WATER, base: 5, seam: 0.4 },
    blades([[-34, 11, -1], [34, 12, 1], [-20, 16, 0], [16, 16, 1]]),
    ...blossoms([[-37, 5, 9, CREAM, 1.9], [37, 5, 10, GOLD, 1.9]]),
  ];
};

// ── Le potager : trois sillons, des choux, des carottes, des citrouilles ─────
const patch = () => {
  const cabbage = (x, z) => [
    { form: (px, py, pz) => { const a = Math.atan2(pz - z, px - x); return egg([x, 7, z], [6.4, 4.4, 5.4])(px, py, pz) + Math.cos(a * 5) * 0.7; }, colors: TURF, base: 2.6, seam: 1, paint: (px, py, pz) => (Math.abs(Math.sin(Math.atan2(pz - z, px - x) * 2.5)) < 0.16 ? 1.5 : 0) },
    { form: ball([x, 9, z], 3.9), colors: LEAF.summer, base: 3.8, seam: 1, paint: (px, py, pz) => valueNoise(px / 1.4, pz / 1.4, 3) },
  ];
  const carrot = (x, z) => [{ form: join(...[-1, 0, 1].map((d) => stick([x, 5, z], [x + d * 4, 13 - Math.abs(d) * 2, z - 1], 1.1, 0.6))), colors: LEAF.summer, base: 3, seam: 1 }, { form: ball([x, 5, z], 2.2), colors: TILE, base: 3, seam: 1 }];
  const pumpkin = (x, z, r) => [{ form: (px, py, pz) => { const a = Math.atan2(pz - z, px - x); return egg([x, 4 + r * 0.7, z], [r, r * 0.76, r])(px, py, pz) + Math.abs(Math.cos(a * 4)) * -0.9; }, colors: TILE, base: 2.8, seam: 1, paint: (px, py, pz) => (Math.abs(Math.sin(Math.atan2(pz - z, px - x) * 4)) > 0.9 ? -1.2 : 0.3) }, { form: stick([x, 4 + r * 1.4, z], [x + 1.6, 7 + r * 1.5, z], 1.1, 0.8), colors: GREEN, base: 2.6, seam: 1 }];
  const rows = [-20, 0, 20];
  return [
    { form: join(...rows.map((z) => (x, y, pz) => Math.max(egg([0, 0, z], [48, 6, 8.4])(x, y, pz), Math.abs(x) - 46) + valueNoise(x / 4, pz / 3, 4) * 0.7)), colors: EARTH, base: 2.6, paint: (x, y, z) => valueNoise(x / 1.8, z / 1.8, 6) * 1.3 },
    ...[-36, -18, 0, 18, 36].flatMap((x) => carrot(x, -20)), ...[-34, -12, 11, 33].flatMap((x) => cabbage(x, 0)), ...pumpkin(-30, 20, 7), ...pumpkin(2, 21, 8.4), ...pumpkin(31, 20, 6.4),
    { form: join(...[-46, -46, 46].map((x, i) => stick([x, 0, rows[i]], [x, 13, rows[i]], 1.4))), colors: OAK, base: 2.8, seam: 1 },
    leafy([[-16, 5, 23, 3], [16, 5, 22, 3.2]], GREEN),
  ];
};

// ── Le linge du hameau, qui balance sur sa corde ─────────────────────────────
const shift = (parts, dx, dy) => parts.map((part) => ({ ...part, form: (x, y, z) => part.form(x - dx, y - dy, z), paint: part.paint && ((x, y, z, n) => part.paint(x - dx, y - dy, z, n)) }));
const washing = (frame) => [...line(), ...[['towel', -37, 12.6], ['shirt', -9, 10.4], ['johns', 19, 10.8], ['towel', 41, 13.2]].flatMap(([name, x, y], i) => shift(laundry(name)(4 + ((frame + i) % 4)), x, y))];

// ── La fumée d'une cheminée : des bouffées qui montent, gonflent et s'effacent ──
const PUFFS = 6;
const smoke = (frame) => Array.from({ length: 3 }, (_, i) => {
  const t = mod(frame / PUFFS + i, 3) / 3;
  const drift = Math.sin(t * 5 + 0.6) * 2.4 + t * 11;
  const r = Math.min(1, t * 6) * (2.8 + t * 5.4) * (t > 0.74 ? Math.max(0, 1 - (t - 0.74) * 3.6) : 1);
  return { form: join(ball([drift, 4 + t * 38, 0], r), ball([drift + r * 0.8, 3 + t * 38, 0], r * 0.62), ball([drift - r * 0.7, 3 + t * 38, 0], r * 0.56)), colors: CHALK, base: 3.3 - t * 0.2, seam: 1 };
});

export const HAMLET = [
  { id: 'hamlet_child', parts: childHouse, cell: HOUSE, turf: true, snow: 5, view: VIEW, girth: 60 },
  { id: 'hamlet_thatch', parts: () => [...thatch(false), ...thatchLife()], cell: HOUSE, turf: true, snow: 5, view: VIEW, girth: 60 },
  { id: 'hamlet_thatch_old', parts: thatchOld, cell: HOUSE, turf: true, snow: 5, view: VIEW, girth: 60 },
  { id: 'hamlet_thatch_empty', parts: thatchEmpty, cell: HOUSE, turf: true, snow: 5, view: VIEW, girth: 60 },
  { id: 'hamlet_tower', parts: () => [...tower(false), ...towerLife()], cell: HOUSE, turf: true, snow: 5, view: VIEW, girth: 60 },
  { id: 'hamlet_tower_old', parts: towerOld, cell: HOUSE, turf: true, snow: 5, view: VIEW, girth: 60 },
  { id: 'hamlet_tower_empty', parts: towerEmpty, cell: HOUSE, turf: true, snow: 5, view: VIEW, girth: 60 },
  { id: 'road_bridge', trodden: true, parts: bridge, turf: true, snow: 1, cell: { width: 104, height: 142, foot: 128 }, girth: 170, view: { ...LOW, reach: 220 } },
  { id: 'road_bridge_old', trodden: true, parts: bridgeOld, turf: true, snow: 1, cell: { width: 104, height: 142, foot: 128 }, girth: 170, view: { ...LOW, reach: 220 } },
  { id: 'tree_fallen', parts: fallen, turf: true, snow: 3, girth: 90, view: { ...LOW, reach: 180 } },
  { id: 'signpost', parts: () => signpost(false), turf: true, snow: 2, view: LOW },
  { id: 'signpost_old', parts: () => signpost(true), turf: true, snow: 2, view: LOW },
  { id: 'market_stall', parts: () => stall(false), turf: true, snow: 3, cell: { width: 102, height: 116, foot: 100 }, view: LOW },
  { id: 'market_stall_open', parts: () => stall(true), turf: true, snow: 3, cell: { width: 102, height: 116, foot: 100 }, view: LOW },
  { id: 'village_trough', parts: trough, frames: 4, turf: true, snow: 2, view: LOW },
  { id: 'veg_patch', parts: patch, turf: true, snow: 2, view: LOW },
  { id: 'hamlet_washing', parts: washing, frames: 4, turf: true, view: LOW },
  { id: 'chimney_smoke', parts: smoke, frames: PUFFS, flat: true, cell: { width: 48, height: 56, foot: 54 }, view: { plunge: 0, punch: 0.3 } },
];
