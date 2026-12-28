// Les décorations du jardin, sculptées en volume. x : vers la droite, y : vers le haut, z : vers nous.
import { TAU, valueNoise } from './kit.mjs';
import { hash } from './build.mjs';
import { ramp } from './art.mjs';
import { blossoms, BLUE, CREAM, DARK, FLAME, flip, GOLD, grain, GREEN, IRON, OAK, PINK, post, RED, ROOF, STONE, TEAL, wood } from './gifts.mjs';
import { snowman } from './strand.mjs';
import { ball, both, box, cone, cut, egg, hoop, join, stick, torus, turn } from './solid.mjs';

export const VIOLET = ramp('#2f1a55 #54308a #7d4fc0 #a57de0 #c9acf4 #e6d6ff #faf5ff');
export const CLAY = ramp('#4a1f1c #84402c #b4623c #d5834f #ecaa73 #f9cf9f #ffeacb');
export const WATER = ramp('#1f5f9c #2f82c0 #46a3d8 #74c4ea #b2e4f6 #f2fcff');
export const SAND = ramp('#8a6238 #b98d50 #d9b26c #eccf8d #f7e3ad #fdf3d0 #ffffff');
export const DIRT = ramp('#2a1a1c #45292a #623c33 #7d5240 #986a50 #b18564 #caa27d');
const SNOW = ramp('#6f8dbd #a3bfe0 #c4d7ee #dce9f6 #eef5fc #ffffff #ffffff');
const PUMPKIN = ramp('#5e2414 #a3441a #d86a1e #f58b2c #ffb04e #ffd488 #fff0c4');
const NIGHT = ramp('#15121f #262234 #3a354c #565069 #7d7890 #b3b0c0 #e8e6ee');

/** Feuillage : clair dessus, sombre dessous, et des touffes plutôt que du bruit. */
const leafy = (x, y, z, n = [0, 0.4, 0]) => valueNoise((x + z * 0.5) / 1.9, (y - z * 0.5) / 1.6, 3) * 0.95 + valueNoise((x + z) / 5, (y - z) / 4, 9) * 0.7 + n[1] * 1.1 - 0.1 - Math.max(0, n[0]) * 0.8;
/** Un buisson taillé : la forme, un peu ébouriffée. */
export const shrub = (form, base = 2.2) => ({ form: (x, y, z) => form(x, y, z) - valueNoise(x / 3 + z / 4, y / 3 - z / 4, 7) * 0.8, colors: GREEN, base, seam: 1.4, paint: leafy });
const at = (n, make) => Array.from({ length: n }, (_, i) => make(i));
const around = (n, r, make, from = 0) => at(n, (i) => make(Math.cos(((i + from) / n) * TAU) * r, Math.sin(((i + from) / n) * TAU) * r, i));
const stripes = (step, a, b, key = (x) => x) => (x, y, z) => ({ colors: Math.floor(key(x, y, z) / step + 100) % 2 ? a : b });

// ── Chemins et parterres ─────────────────────────────────────────────────────
const pebble = (x, y, z) => valueNoise(x / 3, z / 5, 6) * 0.9;
const slabs = () => [[-8, -20, 8, 11], [9, -17, 7, 12], [-9, 6, 7, 13], [7, 9, 9, 12], [-7, 26, 8, 6], [10, 27, 6, 5]].map(([x, z, rx, rz], i) => ({ form: both(egg([x, -1, z], [rx, 4, rz]), box([x, 0, z], [20, 1.8, 30])), colors: STONE, base: 1.5 + (i % 2) * 0.3, seam: 1, paint: (px, y, pz) => (valueNoise(px / 2.6, pz / 4, 9) > 0.55 ? { colors: GREEN, by: 0.4 } : pebble(px, y, pz)) }));
const slices = () => [[-8, -20, 8.4], [9, -14, 7], [-6, 8, 7.4], [8.6, 14, 8], [-9, 27, 5.4]].map(([x, z, r]) => ({ form: cone([x, 0, z], 2.4, r + 0.6, r), colors: OAK, base: 2, seam: 1, paint: (px, y, pz, n) => { const d = Math.hypot(px - x, pz - z); return n[1] < 0.6 ? -1 : d > r - 1.4 ? { colors: DARK, by: 0 } : d % 2.6 < 0.8 ? -0.9 : 0.8; } }));
const bricks = () => [{ form: box([0, 0, 0], [16, 1.6, 31], 0.2), colors: ROOF, base: 1.4, paint: (x, y, z) => { const row = Math.floor((z + 60) / 7.6); const k = (z + 60) % 7.6; const u = (((x + 64 + (row % 2) * 5.4) % 10.8) + 10.8) % 10.8; return k < 1.7 || u < 1 ? { colors: SAND, by: -0.6 } : hash(row, Math.floor((x + 64 + (row % 2) * 5.4) / 10.8), 3) * 1.4 - 0.6; } }];
const gravel = () => [{ form: box([0, 0, 0], [16, 1.4, 31], 0.2), colors: SAND, base: 1.4, paint: (x, y, z) => { const n = hash(Math.floor(x / 1.6), Math.floor(z / 2.8), 4); return n > 0.8 ? { colors: STONE, by: 0.8 } : n < 0.22 ? -1.4 : (n - 0.5) * 1.2; } }];
const petals = () => at(46, (i) => { const [a, b] = [hash(i, 3, 5), hash(i, 7, 9)]; return { form: egg([(a - 0.5) * 30, 0.4, (b - 0.5) * 60], [2 + a, 0.9, 2.6 + b]), colors: [PINK, CREAM, PINK, VIOLET][i % 4], base: 2.6 + (i % 2) * 0.6, soft: true }; });

const trough = () => [
  { form: cut(box([0, 5, 0], [23, 5.4, 9], 0.8), box([0, 10, 0], [21, 4, 7])), colors: OAK, base: 2.4, paint: (x, y, z) => (Math.abs(y - 5.4) < 0.5 ? -1.4 : wood(x, y, z)) },
  { form: box([0, 6.6, 0], [21, 2, 7]), colors: DIRT, base: 2, seam: 1 },
  { form: flip(box([22, 5.6, 9], [1.6, 6, 1.2], 0.4)), colors: DARK, base: 2.6, seam: 1 },
];
const BED = at(9, (i) => [(i - 4) * 4.9, 13 + ((i * 7) % 4), i % 3 === 0 ? -3.6 : i % 3 === 1 ? 3.4 : 0]);
const greens = { form: join(...BED.map(([x, y, z]) => join(stick([x, 6, z], [x, y, z], 0.7), egg([x - 1.4, 10, z], [1, 3.6, 1.4]), egg([x + 1.6, 9.6, z + 0.6], [1, 3.4, 1.4])))), colors: GREEN, base: 2.6, seam: 1 };
const tulips = () => [...trough(), greens, ...BED.map(([x, y, z], i) => ({ form: both(egg([x, y + 2, z], [2.7, 3.9, 2.7]), (px, py) => py - y - 4.2 - Math.abs(Math.sin((px - x) * 1.2)) * 1.6), colors: [RED, GOLD, PINK][i % 3], base: 2.6, seam: 1 }))];
const daisies = () => [...trough(), greens, ...BED.map(([x, y, z]) => ({ form: egg([x, y + 1, z + 1], [3.3, 3.3, 1.6]), colors: CREAM, base: 3.4, seam: 1, paint: (px, py) => { const d = Math.hypot(px - x, py - y - 1); return d < 1.4 ? { colors: GOLD, by: 0 } : Math.cos(Math.atan2(py - y - 1, px - x) * 7) < -0.5 && d > 2 ? -1.4 : 0; } }))];
const lavender = () => [...trough(), { form: join(...at(15, (i) => stick([(i - 7) * 2.8, 6, (i % 3) * 3 - 3], [(i - 7) * 3.1, 13, (i % 3) * 3.4 - 3], 0.8))), colors: GREEN, base: 2.8, seam: 1 }, ...at(15, (i) => ({ form: stick([(i - 7) * 3.1, 13, (i % 3) * 3.4 - 3], [(i - 7) * 3.4, 21 + ((i * 5) % 4), (i % 3) * 3.6 - 3], 1.7, 0.9), colors: VIOLET, base: 2.4, seam: 1, paint: (x, y) => (Math.floor(y * 0.9 + x) % 2 ? 0.8 : -0.4) }))];
const pansies = () => [...trough(), greens, ...BED.map(([x, y, z], i) => ({ form: join(...around(3, 1.7, (dx, dy) => ball([x + dx, y + dy, z], 1.9), 0.25)), colors: [BLUE, VIOLET, CREAM][i % 3], base: 2.6, seam: 1, paint: (px, py) => (Math.hypot(px - x, py - y) < 1 ? { colors: GOLD, by: 1 } : 0) }))];

// ── Pots ─────────────────────────────────────────────────────────────────────
const pot = (colors = CLAY, r = 8) => [
  { form: join(cone([0, 0, 0], 11, r * 0.68, r * 0.94), cone([0, 9.6, 0], 3.6, r * 1.12)), colors, base: 2.3, seam: 1 },
  { form: cone([0, 12, 0], 1.6, r * 0.96), colors: DIRT, base: 2, seam: 1 },
];
const geranium = () => [...pot(), shrub(join(ball([-3.4, 18, 0], 5.6), ball([4, 18, 1], 5.4), ball([0, 21, -1], 5.8))), ...blossoms([[-6, 21, 4, RED, 2.4], [0, 25, 3.4, PINK, 2.4], [6, 21, 4, RED, 2.3], [-1, 18.6, 6, PINK, 2.3], [-8, 16.6, 3, PINK, 1.8], [8, 16.4, 4, RED, 1.9]])];
const ribbed = ([cx, cz]) => (x, y, z) => (Math.cos(Math.atan2(z - cz, x - cx) * 9) > 0.6 ? 0.9 : Math.cos(Math.atan2(z - cz, x - cx) * 9) < -0.6 ? (Math.floor(y) % 4 === 0 ? { colors: CREAM, by: 1.4 } : -0.9) : 0);
const cactus = () => [...pot(CLAY, 9), { form: egg([0, 25, 0], [6.4, 13, 6.4]), colors: GREEN, base: 1.9, seam: 1, paint: ribbed([0, 0]) }, { form: join(stick([4, 21, 0], [11, 22, 0], 2.6), stick([11, 22, 0], [11.4, 30, 0], 2.9), stick([-4, 25, 0], [-10, 26, 0], 2.4), stick([-10, 26, 0], [-10.4, 32, 0], 2.7)), colors: GREEN, base: 2.1, seam: 1, paint: (x, y) => (Math.floor(y) % 4 === 0 && Math.floor(x) % 3 === 0 ? { colors: CREAM, by: 1.4 } : 0) }, ...blossoms([[1, 38, 2, PINK, 3], [11.4, 33, 1.6, PINK, 2]])];
const fernPot = () => [...pot(TEAL, 8), ...at(11, (i) => { const a = (i / 11) * TAU; const [c, s] = [Math.cos(a), Math.sin(a)]; const r = 10 + (i % 3) * 2; return { form: join(stick([0, 13, 0], [c * r * 0.55, 25 + (i % 2) * 3, s * r * 0.5], 1.3, 1.9), stick([c * r * 0.55, 25 + (i % 2) * 3, s * r * 0.5], [c * r * 1.25, 17 + (i % 3), s * r], 1.9, 0.5)), colors: GREEN, base: 2.5 + (i % 2) * 0.4, seam: 1, paint: (x, y) => (Math.floor(x * 0.8 + y * 0.8) % 2 ? 0.7 : -0.5) }; })];
const bonsai = () => [{ form: join(box([0, 4.6, 0], [15, 3.4, 9], 1.6), flip(box([10, 1, 0], [2.4, 1.4, 6], 0.4))), colors: BLUE, base: 1.9 }, { form: egg([0, 8, 0], [13, 2.2, 7.4]), colors: GREEN, base: 2.6, seam: 1, paint: leafy }, { form: join(stick([-2, 7, 0], [4, 15, 0], 3, 2.2), stick([4, 15, 0], [-3, 24, 0], 2.2, 1.6), stick([4, 15, 0], [12, 20, 1], 1.6, 1.1)), colors: DARK, base: 2.6, seam: 1, paint: post }, shrub(egg([-5, 28, 0], [12, 6, 8]), 2.4), shrub(egg([13, 23, 1], [8, 4.6, 6]), 2.4), shrub(egg([2, 35, -1], [7.6, 4.4, 6]), 2.5)];

// ── Buis taillés, haies et arches ────────────────────────────────────────────
const tub = () => [{ form: box([0, 6, 0], [9.4, 6, 9.4], 0.8), colors: CREAM, base: 1.9, paint: (x, y, z, n) => (n[1] < 0.5 && Math.max(Math.abs(x), 0) < 6.6 && Math.abs(y - 6) < 3.6 ? -0.8 : 0) }, { form: flip(join(ball([8.4, 13, 8.4], 1.7), ball([8.4, 13, -8.4], 1.7))), colors: GOLD, base: 3, seam: 1 }];
const trunk = (top) => ({ form: stick([0, 11, 0], [0, top, 0], 2), colors: OAK, base: 2.4, seam: 1, paint: post });
const topBalls = () => [...tub(), trunk(24), shrub(ball([0, 28, 0], 11)), trunk(42), shrub(ball([0, 46, 0], 7.6), 2.4)];
const topCone = () => [...tub(), shrub((x, y, z) => { const a = Math.atan2(z, x) / TAU; const h = (y - 14) / 44; const r = (1 - h) * 12.5 + 0.6; const f = (((y / 11 - a) % 1) + 1) % 1; return Math.max((Math.hypot(x, z) - r + (f < 0.24 ? 3.4 : 0)) * 0.55, 13 - y, y - 57); }), { form: ball([0, 58, 0], 2.4), colors: GOLD, base: 3, seam: 1 }];
const topEars = () => [...tub(), shrub(join(egg([0, 25, 0], [11, 12, 9.6]), egg([0, 42, 1], [10, 9, 9]))), ...[-1, 1].map((s) => ({ ...shrub(turn(egg([s * 8, 57, 0], [2.8, 11, 2.6]), -s * 0.42, [0, 1], [s * 5, 48, 0]), 2.4), paint: (x, y) => (y > 61 ? { colors: NIGHT, by: 0.6 } : leafy(x, y, 0)) })), { form: flip(ball([5.4, 40, 9.6], 2)), colors: RED, base: 2.6, seam: 1 }, { form: flip(ball([3.6, 44.4, 9.4], 1.3)), colors: NIGHT, base: 0.6, seam: 1 }];
const topWing = () => [...tub(), shrub(join(egg([0, 24, 0], [12, 10, 10]), stick([8, 28, 0], [10, 44, 2], 4.4, 3.4), ball([11, 46, 2], 5.2), turn(egg([-15, 30, 0], [9, 4.4, 5]), -0.7, [0, 1], [-10, 28, 0]))), { form: stick([15, 45, 3], [21, 43.6, 4], 1.9, 0.6), colors: GOLD, base: 2.6, seam: 1 }, { form: ball([12.6, 47.6, 6.6], 1.1), colors: NIGHT, base: 0.6, seam: 1 }];
const hedge = (blooms) => () => [shrub(box([0, 11, 0], [16, 11, 8], 1.4), 2), ...(blooms ? blossoms([[-12, 17, 8.4, PINK, 2.2], [-4, 21, 5, CREAM, 2.2], [3, 14, 8.6, PINK, 2.3], [11, 19, 8, CREAM, 2.2], [-8, 8, 8.8, CREAM, 2], [12, 7, 8.8, PINK, 2], [9, 23, 0, PINK, 2.1], [-12, 23, -2, CREAM, 2]]) : [])];
const arch = (colors) => () => {
  const R = 25;
  const leaves = at(17, (i) => { const a = (i / 16) * Math.PI; return [Math.cos(a) * R, 40 + Math.sin(a) * R, i]; });
  return [
    { form: join(...[-5, 5].flatMap((z) => [flip(box([R, 20, z], [1.6, 20, 1.4], 0.3)), both(hoop([0, 40, z], R, 1.5), (x, y) => 40 - y)]), ...at(4, (i) => flip(stick([R, 6 + i * 10, -5], [R, 6 + i * 10, 5], 0.9)))), colors: CREAM, base: 2.6 },
    shrub(join(...leaves.map(([x, y, i]) => egg([x, y, (i % 3) * 2 - 1], [5.4, 4.6, 6])), ...[-1, 1].flatMap((s) => [[8, 4.4], [20, 5], [31, 4.6]].map(([y, r]) => egg([s * R, y, 2], [r, r * 1.2, 5]))))),
    ...blossoms([...leaves.filter(([, , i]) => i % 2 === 0).map(([x, y, i]) => [x * 1.06, y + 1, 6, i % 4 ? CREAM : colors, 2.9]), ...[-1, 1].flatMap((s) => [[s * 28, 30, 6, colors, 2.8], [s * 23, 20, 7, colors, 2.7], [s * 27, 10, 7, CREAM, 2.4]])]),
  ];
};

// ── Grandes balls ────────────────────────────────────────────────────────────
const giant = (top, under, extra = null, belt = NIGHT) => () => {
  const [cy, r] = [18, 18];
  return [
    { form: ball([0, cy, 0], r), colors: under, base: 2.4, paint: (x, y, z) => { const h = y - cy; const front = Math.hypot(x, h) ; if (z > 0 && front < 6.6) return { colors: NIGHT, by: -1 }; if (Math.abs(h) < 1.7) return { colors: belt, by: belt === NIGHT ? -1 : 0.4 }; return h > 0 ? (extra?.(x, h, z) ?? { colors: top }) : 0; } },
    { form: ball([0, cy, 15.4], 4), colors: CREAM, base: 3.4, seam: 1, paint: (x, y) => (Math.hypot(x, y - cy) < 1.9 ? -1.4 : 0) },
  ];
};
const superMark = (x, h, z) => (Math.abs(Math.abs(x) - 9) < 2.6 && h > 5 && z > -6 ? { colors: RED } : null);
const hyperMark = (x, h, z) => (Math.abs(Math.abs(x) - 8) < 2.3 || (h > 13 && Math.abs(x) < 8 && z > -4) ? { colors: GOLD } : null);
const masterMark = (x, h, z) => (Math.hypot(Math.abs(x) - 11, h - 9) < 4.4 && z > 0 ? { colors: PINK } : z > 6 && h > 7 && h < 14 && Math.abs(x) < 5 && (Math.abs(x) > 3.4 || Math.abs(h - 14 + (3.4 - Math.abs(x)) * 1.2) < 1.3) ? { colors: CREAM, by: 1 } : null);

// ── Lumières ─────────────────────────────────────────────────────────────────
const glass = (x, y, z, n) => ({ colors: FLAME, by: 2.4 - Math.hypot(x, z) * 0.1 + n[2] * 0.4 });
const streetlamp = (colors, second) => () => [
  { form: join(cone([0, 0, 0], 3, 7, 6.4), cone([0, 3, 0], 6, 5, 2.6), stick([0, 6, 0], [0, 58, 0], 1.7), torus([0, 22, 0], 2, 1.4), torus([0, 50, 0], 2, 1.3), stick([-8, 53, 0], [8, 53, 0], 1), flip(ball([8.6, 53, 0], 1.6))), colors, base: 2.4 },
  { form: cone([0, 58, 0], 2, 3.4, 5.4), colors: second, base: 2.8, seam: 1 },
  { form: cone([0, 60, 0], 11, 4.8, 6.8), colors: FLAME, base: 3, seam: 1, paint: (x, y, z, n) => (Math.abs(Math.cos(Math.atan2(z, x) * 2.5 + 0.6)) > 0.96 ? { colors, by: 0.4 } : glass(x, y, z, n)) },
  { form: join(cone([0, 71, 0], 6, 8.6, 2.4), ball([0, 78.6, 0], 2)), colors: second, base: 2.6, seam: 1 },
];
const stonelamp = () => [
  { form: join(cone([0, 0, 0], 4, 11, 9.6), cone([0, 4, 0], 16, 4.6, 4), cone([0, 20, 0], 4, 4.6, 10)), colors: STONE, base: 2.3, paint: (x, y, z) => (valueNoise(x / 3, y / 3, 12) > 0.35 + y / 40 ? { colors: GREEN, by: 0.2 } : grain(x, y, z, 2, 3) * 0.9) },
  { form: box([0, 33, 0], [7.4, 9, 7.4], 0.6), colors: STONE, base: 2.5, seam: 1, paint: (x, y, z, n) => (Math.max(Math.min(Math.abs(x), Math.abs(z)), Math.abs(y - 31) * 0.8) < 4.2 && Math.min(Math.abs(x), Math.abs(z)) > 0.7 && n[1] < 0.5 ? { colors: FLAME, by: 2.2 } : grain(x, y, z, 2, 3) * 0.9) },
  { form: join((x, y, z) => Math.max((Math.max(Math.abs(x), Math.abs(z)) - 11.6 + (y - 42) * 1.05) * 0.68, 42 - y, y - 52), ball([0, 53, 0], 2.6)), colors: STONE, base: 2.6, seam: 1, paint: (x, y, z) => (valueNoise(x / 3, z / 3, 5) > 0.45 ? { colors: GREEN, by: 0.4 } : grain(x, y, z, 2, 3) * 0.9) },
];
const lampion = (colors) => () => [
  { form: join(stick([-9, 0, 0], [-9, 54, 0], 1.9, 1.5), stick([-10, 52, 0], [9, 55, 0], 1.4, 1), stick([-9, 42, 0], [-1, 53, 0], 1)), colors: OAK, base: 2.6, paint: post },
  { form: stick([7, 54, 0], [7, 48, 0], 0.7), colors: DARK, base: 2, seam: 1 },
  { form: egg([7, 37, 0], [9.6, 9.6, 9.6]), colors, base: 3, seam: 1, paint: (x, y) => ({ colors, by: (Math.floor(y) % 4 === 0 ? -1.1 : 0.5) + (Math.abs(x - 7) < 5 ? 0.8 : 0) }) },
  { form: join(cone([7, 45.6, 0], 2.4, 4.4), cone([7, 26.4, 0], 2.4, 4.4)), colors: GOLD, base: 2.6, seam: 1 },
  { form: join(stick([7, 26, 0], [7, 18, 0], 1.4, 2)), colors: GOLD, base: 2.4, seam: 1 },
];
const fireflies = () => [
  { form: join(cone([0, 0, 0], 17, 8.6, 8.6), torus([0, 17, 0], 6.6, 2)), colors: TEAL, base: 1.3, paint: (x, y, z, n) => (n[1] > 0.7 ? 1 : [[-3, 6], [3, 10], [-1, 13], [5, 4], [-5, 11]].some(([a, b]) => Math.hypot(x - a, y - b) < 1.3) && z > 0 ? { colors: GOLD, by: 3 } : [[-3, 6], [3, 10], [-1, 13], [5, 4], [-5, 11]].some(([a, b]) => Math.hypot(x - a, y - b) < 2.8) && z > 0 ? { colors: GOLD, by: 0.4 } : Math.abs(x + 5.6) < 0.8 ? 2.6 : 0) },
  { form: cone([0, 18, 0], 4, 7), colors: GOLD, base: 2.2, seam: 1, paint: (x) => (Math.floor(x + 40) % 3 ? 0 : -0.9) },
  { form: egg([0, 1, 7], [6, 2, 4]), colors: GREEN, base: 2.4, seam: 1, paint: leafy },
];

// ── Pique-nique et repos ─────────────────────────────────────────────────────
/** La nappe : elle ondule sur l'herbe, ses bords festonnent, un coin s'est replié. */
const cloth = (colors) => () => {
  const wave = (x, z) => 1.7 + Math.sin(x * 0.21 + z * 0.07) * 0.9 + Math.sin(z * 0.19 - x * 0.05) * 0.8;
  const hem = (x, z) => Math.max(Math.abs(x) - 30.4 - Math.sin(z * 0.42) * 0.7, Math.abs(z) - 37.4 - Math.sin(x * 0.42) * 0.7);
  const corner = (x, z) => (z - x - 51) * 0.7;
  const check = (x, z) => {
    const [a, b] = [Math.floor((x + 98) / 7) % 2, Math.floor((z + 130) / 10) % 2];
    return hem(x, z) > -2.4 ? { colors, by: 0.3 } : a && b ? { colors, by: -0.1 } : a || b ? { colors, by: 1.5 } : { colors: CREAM, by: 0.9 };
  };
  const slope = (x, z) => (Math.cos(x * 0.21 + z * 0.07) * 0.8 + Math.cos(z * 0.19 - x * 0.05)) * 0.55;
  return [
    { form: (x, y, z) => Math.max(hem(x, z), corner(x, z), y - wave(x, z), -y) * 0.8, colors: CREAM, base: 1.9, paint: (x, y, z, n) => { if (n[1] < 0.5) return { colors, by: -0.6 }; const one = check(x, z); return { ...one, by: one.by + slope(x, z) }; } },
    // Le coin rabattu montre l'envers.
    { form: (x, y, z) => Math.max(corner(x, z) - 0.4, (Math.abs(z + x - 7) - 16.4) * 0.7 - corner(x, z), Math.abs(y - 3.8 - corner(x, z) * 0.1) - 1.1) * 0.7, colors, base: 2.7, seam: 1 },
    { form: cut(egg([17, 5, -18], [9, 8, 8]), box([17, 15, -18], [12, 6, 12])), colors: OAK, base: 2.6, seam: 1, paint: (x, y, z) => ((Math.floor(x / 2) + Math.floor(y / 2)) % 2 ? 0.7 : -0.7) },
    { form: hoop([17, 8, -18], 7.6, 1), colors: DARK, base: 2.8, seam: 1 },
    { form: join(ball([14, 10, -17], 3), ball([20, 10, -16], 3)), colors: RED, base: 2.6, seam: 1 },
    // Un goûter servi : une assiette de tartines, une limonade.
    { form: cone([-15, 2, -18], 1.6, 6, 7.4), colors: CREAM, base: 3, seam: 1, paint: (x, y, z) => (Math.hypot(x + 15, z + 18) > 6.2 ? { colors: BLUE, by: 0.6 } : 0) },
    { form: join(turn(box([-17, 5, -17], [3.4, 1.2, 3], 0.8), 0.3, [0, 2], [-17, 5, -17]), turn(box([-12.6, 5.6, -19], [3.2, 1.2, 3], 0.8), -0.5, [0, 2], [-12.6, 5, -19])), colors: OAK, base: 3.2, seam: 1, paint: (x, y, z, n) => (n[1] > 0.7 ? { colors: RED, by: 0.8 } : 0) },
    { form: join(cone([1, 2, -26], 9, 2.9, 2.7), cone([1, 11, -26], 4, 2.6, 1.1)), colors: TEAL, base: 2.9, seam: 1, paint: (x, y) => (y > 4.6 && y < 8.6 ? { colors: CREAM, by: 1 } : 0) },
    { form: ball([1, 15.6, -26], 1.5), colors: GOLD, base: 3, seam: 1 },
  ];
};
const picnicTable = () => [
  { form: join(...at(4, (i) => box([0, 24, -9.6 + i * 6.4], [31, 1.3, 2.9], 0.4))), colors: OAK, base: 2.5, seam: 0.8, paint: wood },
  { form: join(box([0, 12.6, -23], [31, 1.3, 4], 0.4), box([0, 12.6, 23], [31, 1.3, 4], 0.4)), colors: OAK, base: 2.4, seam: 1, paint: wood },
  { form: flip(join(stick([22, 0, 17], [22, 23, -6], 1.7), stick([22, 0, -17], [22, 23, 6], 1.7), stick([22, 11, -24], [22, 11, 24], 1.5))), colors: DARK, base: 2.6, paint: post },
  { form: join(cone([-12, 25, 0], 6, 3.4, 4.2), torus([-7.6, 28, 0], 2, 0.8)), colors: TEAL, base: 2.6, seam: 1 },
  { form: cone([10, 25, 1], 1.4, 7, 8), colors: CREAM, base: 3, seam: 1 },
  { form: join(ball([8, 28, 1], 2.6), ball([12.6, 28, 2], 2.6), ball([10.4, 28, -2], 2.6)), colors: RED, base: 2.6, seam: 1 },
];
const chair = (colors) => () => [
  { form: join(flip(stick([9.6, 0, 9], [9.6, 21, 9], 1.6)), flip(stick([9.6, 0, -9], [10.4, 37, -12], 1.7))), colors: OAK, base: 2.6, paint: post },
  { form: box([0, 12, 0], [10.6, 1.5, 10], 0.5), colors: OAK, base: 2.4, seam: 1, paint: (x, y, z) => (Math.floor((x + 30) / 4) % 4 && Math.abs(((x + 30) % 5) - 2.5) > 2 ? -1.4 : wood(x, y, z)) },
  { form: join(box([0, 35, -11.8], [10.4, 2.2, 1.2], 0.6), box([0, 26, -11], [9.6, 1.4, 1], 0.5), flip(stick([4, 14, -9.6], [4, 34, -11.6], 1.1)), stick([0, 14, -9.6], [0, 34, -11.6], 1.1)), colors: OAK, base: 2.7, seam: 1, paint: wood },
  { form: flip(box([10.6, 22, -1], [1.6, 1.2, 11], 0.5)), colors: OAK, base: 2.8, seam: 1, paint: wood },
  { form: box([0, 15.4, 0.4], [9.2, 2.6, 9], 2), colors, base: 2.4, seam: 1, paint: (x, y, z) => (Math.hypot(x, z) < 1 ? -1.4 : Math.abs(((x + 30) % 6) - 3) < 0.7 ? { colors: CREAM, by: 0.6 } : 0) },
];
const teaTable = () => [
  { form: join(cone([0, 0, 0], 2, 8, 6), stick([0, 1, 0], [0, 21, 0], 1.8), torus([0, 11, 0], 2, 1.3)), colors: IRON, base: 2.4 },
  { form: join(cone([0, 20, 0], 2.4, 18.4)), colors: CREAM, base: 2.3, seam: 1, paint: (x, y, z, n) => (n[1] > 0.6 ? (Math.hypot(x, z) > 15.6 ? { colors: BLUE, by: 1 } : 0.6) : { colors: BLUE, by: 0.4 }) },
  { form: join(egg([-5, 27, -1], [5, 4.4, 5]), stick([-10, 26, -1], [-14, 30, -1], 1.4, 0.9), ball([-5, 32, -1], 1.4), hoop([0.6, 27, -1], 2.6, 0.8)), colors: PINK, base: 2.8, seam: 1 },
  { form: join(cone([8, 22.4, 5], 4, 2, 3), cone([8, 22.4, -7], 4, 2, 3)), colors: PINK, base: 3, seam: 1, paint: (x, y, z, n) => (n[1] > 0.7 ? { colors: DARK, by: 1 } : 0) },
];
const hammock = (colors) => () => [
  { form: flip(join(stick([42, 0, 0], [45, 40, 0], 2.8, 2.2), stick([37, 0, 0], [44, 13, 0], 1.6))), colors: OAK, base: 2.6, paint: post },
  { form: flip(join(...[-9, 0, 9].map((z) => stick([44.6, 36, 0], [31, 25.4, z], 0.7)))), colors: CREAM, base: 2, seam: 1 },
  { form: flip(box([31, 25.4, 0], [1.2, 1.2, 13], 0.4)), colors: OAK, base: 3, seam: 1 },
  { form: (x, y, z) => Math.max(Math.abs(y - 11.6 - (x / 31) ** 2 * 13 - (z / 13) ** 2 * 3.4) - 1, Math.abs(x) - 31, Math.abs(z) - 13) * 0.7, colors, base: 2.1, seam: 1, paint: (x) => (Math.floor((x + 90) / 6) % 2 ? { colors: CREAM, by: 1 } : 0.3) },
  { form: turn(box([-20, 21, 0], [5, 3, 9.6], 2.4), -0.5, [0, 1], [-20, 21, 0]), colors: GOLD, base: 2.4, seam: 1 },
];

// ── Petits ouvrages ──────────────────────────────────────────────────────────
const birdbath = () => [
  { form: join(cone([0, 0, 0], 3, 11, 9), cone([0, 3, 0], 5, 7, 4), cone([0, 8, 0], 14, 4, 3.4), cone([0, 22, 0], 7, 5, 18)), colors: STONE, base: 2.4, paint: (x, y, z) => (valueNoise(x / 3, y / 3, 11) > 0.4 + y / 40 ? { colors: GREEN, by: 0.2 } : grain(x, y, z, 2, 4) * 0.8) },
  { form: torus([0, 29, 0], 17, 1.9), colors: STONE, base: 2.8, seam: 1 },
  { form: cone([0, 27, 0], 2.4, 16.4), colors: WATER, base: 1, seam: 0.8, paint: (x, y, z) => (Math.abs(Math.sin(Math.hypot(x - 4, z) * 0.9)) > 0.93 ? 2 : valueNoise(x / 4, z / 4, 3) * 0.8) },
  { form: join(egg([-10, 36, 7], [5, 4.4, 4.2]), ball([-6.6, 41, 8], 3.4), turn(egg([-16, 37, 6], [4, 1.4, 2]), 0.4, [0, 1], [-14, 36, 6])), colors: BLUE, base: 2.4, seam: 1, paint: (x, y, z) => (z > 9.6 && y < 37 ? { colors: CREAM, by: 1 } : 0) },
  { form: stick([-3.6, 41, 10], [-0.6, 40.4, 11], 1.1, 0.4), colors: GOLD, base: 3, seam: 1 },
  { form: ball([-5, 42, 11], 0.8), colors: NIGHT, base: 0, seam: 0.6 },
];
const sundial = () => [
  { form: join(box([0, 2, 0], [11, 2, 11], 0.6), cone([0, 4, 0], 4, 7, 5), cone([0, 8, 0], 14, 4.6, 4), cone([0, 22, 0], 3, 5, 13)), colors: STONE, base: 2.4, paint: (x, y, z) => (y < 24 && Math.cos(Math.atan2(z, x) * 8) < -0.7 && y > 8 ? -1 : grain(x, y, z, 2, 4) * 0.8) },
  { form: cone([0, 25, 0], 1.6, 13.4), colors: GOLD, base: 1.8, seam: 1, paint: (x, y, z) => { const r = Math.hypot(x, z); const a = (Math.atan2(z, x) / TAU) * 12; return r > 8.6 && r < 12 && Math.abs(a - Math.round(a)) < 0.12 ? -2 : r > 12.2 ? 1 : 0; } },
  { form: both(box([0, 32, 0], [0.9, 7, 9]), (x, y, z) => (y - 26 - (z + 9) * 0.7) * 0.8), colors: GOLD, base: 2.8, seam: 1 },
];
const scarecrow = () => [
  { form: join(stick([0, 0, 0], [0, 44, 0], 1.8), stick([-21, 33, 0], [21, 33, 0], 1.5)), colors: OAK, base: 2.4, paint: post },
  { form: join(cone([0, 17, 0], 19, 9, 6.6), flip(stick([5, 33, 0], [17, 32, 0], 4, 4.4))), colors: BLUE, base: 2, seam: 1, paint: (x, y) => (Math.floor((x + 40) / 4) % 2 === Math.floor((y + 40) / 4) % 2 ? { colors: RED, by: 0.4 } : 0) },
  { form: join(...at(6, (i) => stick([-7 + i * 2.8, 18, 3], [-8 + i * 3.2, 12, 4], 1, 0.4)), flip(join(stick([20, 32, 0], [25, 34, 1], 1, 0.4), stick([20, 32, 0], [25.6, 31, 1], 1, 0.4), stick([20, 32, 0], [24, 28, 1], 1, 0.4)))), colors: GOLD, base: 2.4, seam: 1 },
  { form: egg([0, 44, 0], [7.6, 7.6, 7]), colors: SAND, base: 2.2, seam: 1, paint: (x, y, z) => (z > 0 && Math.abs(y - 41 - (x / 5) ** 2 * 1.6) < 0.7 && Math.abs(x) < 4.4 ? { colors: DARK, by: -1.4 } : 0) },
  { form: flip(ball([3, 45.4, 6], 1.4)), colors: NIGHT, base: 0.4, seam: 1 },
  { form: join(cone([0, 48.6, 0], 1.6, 12.6), cone([0, 50, 0], 8, 7.4, 4.6)), colors: OAK, base: 2.8, seam: 1, paint: (x, y) => (y > 50 && y < 52.6 ? { colors: RED, by: 0.4 } : Math.floor(x + y) % 3 ? 0.3 : -0.6) },
];
const barrow = () => [
  { form: cut((x, y, z) => box([2, 15, 0], [17 - (22 - y) * 0.35, 7, 11 - (22 - y) * 0.25], 1)(x, y, z) * 0.9, box([2, 21, 0], [14.6, 5, 8.8])), colors: GREEN, base: 1.9 },
  { form: join(stick([-10, 6, 5], [-10, 14, 7], 1.2), stick([-10, 6, -5], [-10, 14, -7], 1.2), stick([-22, 17, 7], [12, 8, 4], 1.3), stick([-22, 17, -7], [12, 8, -4], 1.3), stick([-10, 0, 7], [-9, 10, 7], 1.3), stick([-10, 0, -7], [-9, 10, -7], 1.3)), colors: OAK, base: 2.6, seam: 1 },
  { form: both(join(torusX([19, 6.4, 0], 4.8, 1.6)), box([19, 7, 0], [9, 8, 9])), colors: NIGHT, base: 2, seam: 1 },
  { form: ball([19, 6.4, 0], 1.9), colors: RED, base: 2.8, seam: 1 },
  { form: egg([2, 19, 0], [14.6, 4, 8.6]), colors: DIRT, base: 2.2, seam: 1 },
  shrub(join(ball([-6, 24, 0], 4.6), ball([3, 25, -2], 5), ball([10, 23.6, 1], 4.4))),
  ...blossoms([[-7, 28, 3, PINK, 2.4], [-1, 26, 5, GOLD, 2.2], [4, 30, 1, RED, 2.5], [9, 27, 4, CREAM, 2.3], [13, 24, 3, PINK, 2], [-11, 24, 2, CREAM, 2]]),
];
function torusX([cx, cy, cz], R, r) {
  return (x, y, z) => Math.hypot(Math.hypot(x - cx, y - cy) - R, z - cz) - r;
}
const can = () => [
  { form: join(cone([0, 0, 0], 15, 8.6, 7.4), torus([0, 15, 0], 6.4, 1.2)), colors: TEAL, base: 2.2, paint: (x, y) => (Math.abs(y - 4) < 0.8 || Math.abs(y - 11.6) < 0.8 ? { colors: GOLD, by: 0.4 } : 0) },
  { form: join(stick([7, 4, 0], [17, 16, 0], 2, 1.3), turn(cone([17.4, 15, 0], 3, 1.6, 4), -0.8, [0, 1], [17.4, 15, 0])), colors: TEAL, base: 2.5, seam: 1 },
  { form: join(hoop([-8.4, 9, 0], 5.6, 1.3), both(hoop([0, 15, 0], 6.8, 1.1), (x, y) => 15 - y)), colors: GOLD, base: 2.4, seam: 1 },
  { form: cone([0, 13.4, 0], 0.8, 6.4), colors: WATER, base: 1.4, seam: 0.6 },
  ...blossoms([[-4, 17, 2, PINK, 2.6], [1, 19, -1, CREAM, 2.6], [4, 16.6, 3, PINK, 2.2]]),
];
const windmill = () => [
  { form: cone([0, 0, 0], 40, 14, 8.6), colors: CREAM, base: 2, paint: (x, y, z) => (z > 0 && Math.abs(x) < 4 && y < 13 - Math.abs(x) * 0.5 ? { colors: DARK, by: -0.4 } : z > 0 && Math.hypot(x, y - 25) < 3 ? { colors: BLUE, by: 0.4 } : y < 4 ? { colors: STONE, by: 0.2 } : grain(x, y, z, 3, 5) * 0.6) },
  { form: join(cone([0, 40, 0], 10, 10.6, 2.6), ball([0, 51, 0], 2)), colors: RED, base: 2.4, seam: 1, paint: (x, y, z) => (Math.floor(y / 2.6) % 2 ? 0.5 : -0.5) },
  { form: join(...at(4, (i) => { const a = (i / 4) * TAU + 0.42; const [c, s] = [Math.cos(a), Math.sin(a)]; return stick([0, 40, 14], [c * 25, 40 + s * 25, 14], 1); })), colors: OAK, base: 2.6, seam: 1 },
  ...at(4, (i) => ({ form: turn(box([15.4, 43, 14], [9, 3, 0.8], 0.3), (i / 4) * TAU + 0.42, [0, 1], [0, 40, 14]), colors: CREAM, base: 3, seam: 1, paint: (x, y) => { const a = -((i / 4) * TAU + 0.42); const [u, v] = [x * Math.cos(a) - (y - 40) * Math.sin(a), x * Math.sin(a) + (y - 40) * Math.cos(a)]; return Math.floor(u) % 5 === 0 || Math.abs(v - 3) < 0.6 ? { colors: OAK, by: -0.6 } : 0; } })),
  { form: join(ball([0, 40, 14.6], 2.4), stick([0, 40, 6], [0, 40, 14], 1.4)), colors: GOLD, base: 2.8, seam: 1 },
];
const pump = () => [
  { form: box([0, 1.6, 0], [17, 1.8, 13], 0.6), colors: STONE, base: 2.2, paint: grainy },
  { form: join(cone([-6, 3, -2], 28, 4.2, 3.6), torus([-6, 9, -2], 4, 1.3), torus([-6, 26, -2], 3.8, 1.3), cone([-6, 31, -2], 4, 4.6, 1.6), ball([-6, 36, -2], 2), stick([-6, 22, -2], [4, 22, 1], 2.2), stick([4, 22, 1], [5, 18, 1.4], 2)), colors: GREEN, base: 2, seam: 1 },
  { form: join(stick([-6, 31, -2], [-17, 35, -2], 1.2), stick([-17, 35, -2], [-19, 20, -1], 1.3)), colors: IRON, base: 2.6, seam: 1 },
  { form: cut(cone([8, 3, 4], 10, 5, 6.6), cone([8, 5, 4], 12, 4, 5.4)), colors: OAK, base: 2.4, seam: 1, paint: (x, y) => (Math.abs(y - 6) < 0.8 || Math.abs(y - 11) < 0.8 ? { colors: IRON, by: 0.4 } : Math.floor(x + 40) % 3 ? 0 : -0.9) },
  { form: cone([8, 9, 4], 2, 5.4), colors: WATER, base: 1.6, seam: 0.6 },
];
function grainy(x, y, z) {
  return grain(x, y, z, 2.2, 4) * 0.9;
}
const flameAt = (cx, cy, cz, size, frame) => [
  { form: (x, y, z) => { const h = (y - cy) / (size * 2.3); const bend = Math.sin(h * 4 + frame * TAU / 4) * size * 0.2 * h; return h < 0 || h > 1 ? 9 : (Math.hypot(x - cx - bend, z - cz) - size * (0.9 - h * 0.9) * (0.8 + 0.4 * Math.sin(h * 3 + 0.5))) * 0.6; }, colors: FLAME, base: 2, soft: true, paint: (x, y, z) => 2.6 - ((y - cy) / size) * 1.1 - (Math.abs(x - cx) / size) * 0.9 },
  { form: join(...at(2, (i) => ball([cx + (i ? 5 : -5) + Math.sin(frame * 2 + i) * 1.6, cy + size * 1.4 + ((frame * 4 + i * 7) % 14), cz], 0.8))), colors: FLAME, base: 4, soft: true },
];
const campfire = (frame) => [
  ...around(9, 15, (x, z, i) => ({ form: egg([x, 1.6, z], [4.8, 3.8 + (i % 2), 4.6]), colors: STONE, base: 2.2, seam: 1, paint: grainy })),
  { form: join(stick([-9, 2, 6], [6, 6, -4], 2.3), stick([10, 2, 5], [-5, 6, -5], 2.3), stick([0, 2, 9], [1, 7, -6], 2.2)), colors: DARK, base: 2.6, seam: 1, paint: post },
  ...flameAt(0, 4, 2, 7.4, frame),
  { form: join(stick([-17, 0, 6], [0, 47, 0], 1.3), stick([17, 0, 6], [0, 47, 0], 1.3), stick([0, 0, -16], [0, 47, 0], 1.3), stick([0, 47, 0], [0, 36, 0], 0.7)), colors: OAK, base: 2.4, seam: 1 },
  { form: join(egg([0, 30, 0], [8.4, 6.6, 8.4]), torus([0, 34.6, 0], 6, 1.2)), colors: NIGHT, base: 1.9, seam: 1 },
];
const tent = (colors) => () => {
  const wall = (x, y) => Math.abs(x) * 0.86 + y * 0.72 - 27.4;
  const inside = (x, y, z) => Math.max(Math.abs(x) * 0.86 + y * 0.72 - 24, 6 - z);
  return [
    { form: cut((x, y, z) => Math.max(wall(x, y), Math.abs(z) - 21) * 0.8, (x, y, z) => Math.max(Math.abs(x) - (27 - y) * 0.42, 10 - z), ), colors, base: 2, paint: (x, y, z, n) => (n[2] > 0.6 ? (inside(x, y, z) < 0 && z < 14 ? { colors: DARK, by: -1.6 } : 0.4) : Math.floor((z + 70) / 7) % 2 ? { colors: CREAM, by: 0.6 } : 0) },
    { form: join(stick([0, 0, 22], [0, 41, 22], 1.4), stick([0, 38, -23], [0, 38, 23], 1.3)), colors: OAK, base: 2.8, seam: 1 },
    { form: ball([0, 42.6, 22], 2.2), colors: GOLD, base: 3, seam: 1 },
    { form: egg([0, 1, 22], [11, 2, 9]), colors: GOLD, base: 2.6, seam: 1, paint: (x) => (Math.floor(x + 40) % 4 < 1 ? -1 : 0) },
  ];
};
const kennel = (colors) => () => {
  /** Le toit : trois rangs de tuiles rondes par pente, qui se chevauchent. */
  const slope = (x, y) => Math.abs(x) * 0.62 + y * 0.79;
  const tile = (x, z) => { const row = Math.floor(Math.abs(x) / 6.4); return [Math.abs(x) % 6.4, (((z + (row % 2) * 3.4 + 60) % 6.8) + 6.8) % 6.8 - 3.4]; };
  return [
    { form: join(box([0, 1.4, 1], [19, 1.6, 18], 0.4), box([0, 1, 19], [10, 1.2, 4], 0.4)), colors: STONE, base: 2.4, paint: pebble },
    { form: cut(box([0, 14, 0], [17, 12.6, 16], 0.5), (x, y, z) => Math.max(y < 12 ? Math.abs(x) - 8 : Math.hypot(x, y - 12) - 8, 4 - z)), colors: OAK, base: 2.3, seam: 1, paint: (x, y, z, n) => (z > 2 && z < 15 && Math.abs(x) < 8.8 ? -1.7 : n[2] > 0.6 && Math.abs((y < 12 ? Math.abs(x) : Math.hypot(x, y - 12)) - 9.4) < 1.4 ? { colors: CREAM, by: 0.3 } : Math.abs(((y + 30) % 6.4) - 0.4) < 0.5 ? -1.4 : wood(x, y, z)) },
    { form: (x, y, z) => { const [u, w] = tile(x, z); return Math.max(Math.abs(slope(x, y) - 33) - 1.4 - (u / 6.4) * 1.5 + (Math.abs(w) / 3.4) ** 2 * 0.7, Math.abs(z) - 20, 21 - y) * 0.75; }, colors, base: 2, seam: 1, paint: (x, y, z) => { const [u, w] = tile(x, z); return Math.abs(z) > 18.6 ? { colors: CREAM, by: 0.4 } : Math.abs(w) > 3 || u > 5.6 + (w / 3.4) ** 2 * -1.6 ? -1.5 : hash(Math.floor(Math.abs(x) / 6.4) + (x > 0 ? 9 : 0), Math.floor((z + 60) / 6.8), 5) * 1.3 - 0.3; } },
    { form: stick([0, 43.4, -20], [0, 43.4, 20], 2.2), colors, base: 2.8, seam: 1, paint: (x, y, z) => (Math.abs(((z + 60) % 8) - 4) < 0.6 ? -1.4 : 0) },
    { form: (x, y, z) => Math.max(slope(x, y) - 31, Math.abs(z) - 15.6, 25 - y), colors: OAK, base: 2.1, seam: 1, paint: wood },
    // Un os doré en guise d'enseigne, un coussin moelleux et une gamelle.
    { form: join(stick([-3.4, 30, 16.4], [3.4, 30, 16.4], 1.5), ball([-4.6, 31.4, 16.4], 1.9), ball([-4.6, 28.6, 16.4], 1.9), ball([4.6, 31.4, 16.4], 1.9), ball([4.6, 28.6, 16.4], 1.9)), colors: GOLD, base: 3, seam: 1 },
    { form: egg([0, 2.4, 14], [8.4, 1.5, 7.4]), colors, base: 2.6, seam: 1, paint: (x, y, z) => (Math.hypot(x, z - 15) < 3 ? { colors: CREAM, by: 0.6 } : 0) },
    { form: cut(cone([14, 2.6, 21], 4, 4.8, 4), cone([14, 4.4, 21], 4, 3, 3.6)), colors: IRON, base: 3, seam: 1 },
  ];
};

// ── Jeux ─────────────────────────────────────────────────────────────────────
const slide = (colors) => () => {
  const drop = (x) => 33 / (1 + Math.exp((x - 4) / 6.4)) + 3;
  return [
    { form: join(...[-8, 8].flatMap((z) => [stick([-26, 0, z], [-18, 50, z], 1.6), stick([-10, 0, z], [-12, 50, z], 1.6)]), stick([-18, 50, -8], [-18, 50, 8], 1.3), stick([-12, 50, -8], [-12, 50, 8], 1.3), stick([-18, 50, 8], [-12, 50, 8], 1.3), stick([-18, 50, -8], [-12, 50, -8], 1.3)), colors: GOLD, base: 2.3 },
    { form: join(...at(5, (i) => box([-25 + i * 1.2, 6 + i * 6.4, 0], [2, 1, 8], 0.3))), colors: CREAM, base: 2.6, seam: 1 },
    { form: (x, y, z) => Math.max(Math.min(Math.abs(y - drop(x)) - 1.4, Math.max(Math.abs(Math.abs(z) - 9.4) - 1.6, Math.abs(y - drop(x) - 2.4) - 4)) * 0.62, Math.abs(z) - 11, -19 - x, x - 32), colors, base: 2.2, seam: 1, paint: (x, y, z) => (Math.abs(z) < 7.6 ? 0.8 : 0) },
    { form: join(stick([14, 0, -8], [14, 6, -8], 1.6), stick([14, 0, 8], [14, 6, 8], 1.6)), colors: GOLD, base: 2.2, seam: 1 },
  ];
};
const seesaw = () => {
  const lean = (form) => turn(form, 0.2, [0, 1], [0, 13, 0]);
  return [
    { form: (x, y, z) => Math.max(Math.abs(x) * 0.8 + y * 0.6 - 8.4, Math.abs(z) - 7, -y), colors: TEAL, base: 2.2 },
    { form: lean(box([0, 14, 0], [36, 1.6, 5], 0.8)), colors: RED, base: 2.5, seam: 1, paint: (x) => (Math.floor((x + 72) / 9) % 2 ? { colors: GOLD, by: 0 } : 0) },
    { form: lean(flip(join(stick([21, 15, -4], [21, 23, -4], 1.1), stick([21, 15, 4], [21, 23, 4], 1.1), stick([21, 23, -4], [21, 23, 4], 1.2)))), colors: IRON, base: 3, seam: 1 },
    { form: lean(flip(egg([30, 17, 0], [5.4, 2.4, 5.4]))), colors: BLUE, base: 2.6, seam: 1 },
    { form: ball([0, 13, 7], 2.2), colors: GOLD, base: 3, seam: 1 },
  ];
};
const sandpit = () => [
  { form: cut(box([0, 4, 0], [34, 4, 30], 1), box([0, 6, 0], [30, 6, 26])), colors: OAK, base: 2.4, paint: wood },
  { form: (x, y, z) => box([0, 1.6, 0], [30, 2.6, 26])(x, y, z) - valueNoise(x / 8, z / 9, 3) * 1.1, colors: SAND, base: 2, soft: true, paint: (x, y, z) => (hash(Math.floor(x), Math.floor(z), 2) > 0.86 ? -0.9 : valueNoise(x / 6, z / 8, 9) * 0.8) },
  { form: join(cone([-13, 2, -8], 11, 8, 5.6), cone([-13, 13, -8], 5, 4, 3.4), ...around(5, 4.6, (x, z) => box([-13 + x, 13.6, -8 + z], [1.1, 1.8, 1.1]))), colors: OAK, base: 3.4, seam: 1 },
  { form: join(stick([-13, 17, -8], [-13, 25, -8], 0.6), box([-10.4, 23.4, -8], [2.6, 1.8, 0.6])), colors: RED, base: 2.8, seam: 1 },
  { form: cut(cone([13, 3, 6], 10, 4.8, 6.2), cone([13, 6, 6], 9, 4, 5)), colors: BLUE, base: 2.4, seam: 1, paint: (x, y) => (Math.abs(y - 8) < 1 ? { colors: GOLD, by: 0.6 } : 0) },
  { form: join(stick([-2, 5, 14], [6, 5, 12], 1.1), egg([-5, 5, 14.6], [3.8, 1.2, 3])), colors: RED, base: 2.6, seam: 1 },
];
const BALLS = [RED, BLUE, GOLD, GREEN, PINK, VIOLET];
const ballpit = () => [
  { form: cut(cone([0, 0, 0], 13, 29, 29), cone([0, 3, 0], 14, 25)), colors: CREAM, base: 2.3, paint: (x, y, z, n) => (n[1] > 0.6 ? 0.6 : { colors: BALLS[(Math.floor((Math.atan2(z, x) / TAU) * 12 + 24) % 2) * 2 + 1], by: 0.2 }) },
  ...[[0, 1], [9.4, 6], [18, 11]].flatMap(([r, n], k) => around(n, r, (x, z, i) => ({ form: ball([x, 10.4 + ((i * 5 + k) % 3) * 1.2, z], 4.9), colors: BALLS[(i * 5 + k * 2) % 6], base: 2.5, seam: 1 }), k * 0.4)),
];
const pool = (a, b) => (frame) => [
  { form: join(torus([0, 5, 0], 28, 5), torus([0, 12, 0], 27.4, 4.4)), colors: a, base: 2.3, paint: (x, y, z) => ({ colors: y > 8.6 ? a : b, by: Math.floor((Math.atan2(z, x) / TAU) * 16 + 32) % 2 ? 0 : 0.8 }) },
  { form: cone([0, 0, 0], 11, 25.6), colors: WATER, base: 1, seam: 0.8, paint: (x, y, z) => { const wave = Math.sin(x / 3.4 + (frame * TAU) / 4 + valueNoise(x / 7, z / 7, 3) * 3) + Math.sin(z / 4.4 - (frame * TAU) / 4); return wave > 1.35 ? 2.4 : wave > 0.8 ? 0.9 : wave < -1.4 ? -0.8 : 0; } },
  { form: join(egg([-7, 14 + (frame % 2) * 0.6, 3], [5.4, 4, 4.4]), ball([-4, 20 + (frame % 2) * 0.6, 3.6], 3.8)), colors: GOLD, base: 2.7, seam: 1 },
  { form: stick([-1.4, 19.6 + (frame % 2) * 0.6, 6], [1, 19.2 + (frame % 2) * 0.6, 7], 1.3, 0.9), colors: FLAME, base: 2, seam: 1 },
  { form: ball([-2.8, 21.4 + (frame % 2) * 0.6, 6.8], 0.8), colors: NIGHT, base: 0, seam: 0.6 },
];

// ── Saisons et récoltes ──────────────────────────────────────────────────────
const gourd = ([cx, cy, cz], r, face) => {
  const groove = (x, z) => Math.cos(Math.atan2(z - cz, x - cx) * 9);
  return [
    { form: (x, y, z) => egg([cx, cy + r * 0.76, cz], [r, r * 0.78, r])(x, y, z) + (0.5 - groove(x, z) * 0.5) * 0.9, colors: PUMPKIN, base: 2.3, seam: 1, paint: (x, y, z) => { const [u, v] = [Math.abs(x - cx) / r, (y - cy - r * 0.76) / r]; if (face && z > cz && ((v > 0.06 && v < 0.42 && Math.abs(u - 0.4) < (0.42 - v) * 0.6) || (v < -0.06 && v > -0.4 + u * u * 0.6 && u < 0.66 && !(Math.abs(u - 0.26) < 0.09 && v > -0.18)))) return { colors: FLAME, by: 2.6 }; return groove(x, z) < -0.7 ? -1.2 : groove(x, z) > 0.5 ? 0.4 : 0; } },
    { form: stick([cx, cy + r * 1.4, cz], [cx + r * 0.2, cy + r * 1.8, cz], r * 0.16, r * 0.12), colors: GREEN, base: 2, seam: 1 },
  ];
};
const pumpkins = () => [...gourd([-5, 0, 0], 13, false), ...gourd([13, 0, 6], 7.6, false), { form: join(egg([-16, 1.4, 9], [6, 2, 4]), egg([4, 1.4, 14], [6, 1.8, 4])), colors: GREEN, base: 2.6, seam: 1, paint: leafy }];
const jack = () => gourd([0, 0, 0], 14, true);
const crate = (fruit, leaf) => () => [
  { form: cut(box([0, 8, 0], [18, 8, 11], 0.4), box([0, 13, 0], [16.4, 9, 9.4])), colors: OAK, base: 2.4, paint: (x, y, z) => (Math.abs(y - 5.4) < 0.7 || Math.abs(y - 10.8) < 0.7 ? { colors: DARK, by: -1.4 } : wood(x, y, z)) },
  { form: flip(join(box([17, 8, 11], [1.8, 8.4, 0.9], 0.3), box([17, 8, -11], [1.8, 8.4, 0.9], 0.3))), colors: OAK, base: 2.8, seam: 1 },
  ...[[-11, 15, -4], [-3.6, 16, -5], [4, 15.4, -4.6], [11.4, 15, -4], [-8, 17, 4], [0, 18, 3.4], [8, 17, 4]].flatMap(([x, y, z], i) => [{ form: egg([x, y, z], [4.7, 4.8, 4.7]), colors: fruit, base: 2.5, seam: 1, paint: (px, py) => (fruit === RED && Math.floor(px * 1.1 + i) % 3 === 0 && Math.floor(py) % 3 === 0 ? { colors: GOLD, by: 1 } : 0) }, { form: join(egg([x - 1.4, y + 4.6, z], [2, 0.9, 1.4]), egg([x + 1.4, y + 4.8, z], [2, 0.9, 1.4])), colors: leaf, base: 3, seam: 1 }]),
];
const milk = () => [
  { form: join(cone([0, 0, 0], 20, 9, 9), cone([0, 20, 0], 6, 9, 5), cone([0, 26, 0], 5, 5, 5.6), torus([0, 4, 0], 8.8, 1), torus([0, 18, 0], 8.8, 1)), colors: IRON, base: 2.7 },
  { form: join(cone([0, 31, 0], 2.4, 6.6), ball([0, 34, 0], 1.8)), colors: IRON, base: 3, seam: 1 },
  { form: flip(torusX([10, 24, 0], 3.4, 1)), colors: IRON, base: 2.4, seam: 1 },
  { form: both(cone([0, 7, 0], 9, 9.6), box([0, 11, 8], [6, 6, 4])), colors: PINK, base: 2.6, seam: 0.8, paint: (x, y) => (Math.min(Math.hypot(Math.abs(x) - 1.6, y - 12.4) - 1.9, Math.abs(x) + Math.abs(y - 10.6) - 2.8) < 0 ? { colors: CREAM, by: 1 } : 0) },
  ...blossoms([[-5, 35, 3, CREAM, 2.3], [4, 36, 2, PINK, 2.3]]),
];
const vane = () => [
  { form: join(cone([0, 0, 0], 4, 8, 5), stick([0, 3, 0], [0, 58, 0], 1.6, 1.2)), colors: IRON, base: 2.4 },
  { form: join(stick([-13, 40, 0], [13, 40, 0], 1), stick([0, 40, -14], [0, 40, 14], 1), ball([0, 40, 0], 2.4)), colors: IRON, base: 2.8, seam: 1 },
  { form: flip(ball([13.6, 40, 0], 2.2)), colors: GOLD, base: 2.8, seam: 1 },
  { form: join(stick([-18, 55, 0], [16, 55, 0], 1.2), (x, y, z) => Math.max(Math.abs(y - 55) - (22 - x) * 0.7, 15 - x, x - 22, Math.abs(z) - 1.2) * 0.7, box([-18, 55, 0], [4, 4, 1], 0.4)), colors: GOLD, base: 2.4, seam: 1 },
  { form: join(egg([-2, 65, 0], [8, 6, 3]), egg([5, 71, 0], [3.6, 4.4, 2.6]), turn(egg([-10, 70, 0], [3.4, 8, 2]), 0.4, [0, 1], [-9, 66, 0]), stick([0, 55, 0], [0, 61, 0], 1.2)), colors: RED, base: 2.4, seam: 1, paint: (x, y) => (x < -7 ? { colors: Math.floor(y / 3) % 2 ? GOLD : TEAL, by: 0.2 } : 0) },
  { form: join(stick([8, 71, 0], [12, 70, 0], 1.3, 0.5), ball([5, 76, 0], 1.9)), colors: GOLD, base: 3, seam: 1 },
];

const SIT = (z) => ({ action: 'sit', spots: [{ x: 0, z }] });
const w = (id, name, price, parts, box, more = {}) => ({ id, name, price, parts, box, ...more });
const path = (id, name, price, parts) => w(id, name, price, parts, null, { flat: true, grid: 32 });
const tints = (id, name, price, make, box, more, list) => list.map(([suffix, label, ...colors]) => w(`${id}_${suffix}`, `${name} ${label}`, price, make(...colors), box, more));

/** Une entrée par décoration : nom, prix à la boutique de la fête, volumes, place au sol, et ce que les Pokémon en font. */
export const GARDEN = [
  path('path_slabs', 'Pas japonais', 4, slabs),
  path('path_logs', 'Chemin de rondins', 4, slices),
  path('path_bricks', 'Chemin de briques', 5, bricks),
  path('path_gravel', 'Allée de gravier', 3, gravel),
  path('path_petals', 'Chemin de pétales', 6, petals),
  w('bed_tulips', 'Bac de tulipes', 14, tulips, [46, 16], { deep: 1.5, use: { action: 'sniff', types: ['Plante', 'Insecte'] } }),
  w('bed_daisies', 'Bac de marguerites', 14, daisies, [46, 16], { deep: 1.5, use: { action: 'sniff', types: ['Plante', 'Fée'] } }),
  w('bed_lavender', 'Bac de lavande', 16, lavender, [46, 16], { deep: 1.5, use: { action: 'sniff', types: ['Poison', 'Insecte'] } }),
  w('bed_pansies', 'Bac de pensées', 14, pansies, [46, 16], { deep: 1.5, use: { action: 'sniff', types: ['Fée', 'Psy'] } }),
  w('pot_geranium', 'Géranium en pot', 10, geranium, [18, 8], { room: 'any', use: { action: 'sniff', types: ['Plante'] } }),
  w('pot_cactus', 'Cactus fleuri', 12, cactus, [18, 8], { room: 'any', use: { action: 'admire', types: ['Plante', 'Sol'] } }),
  w('pot_fern', 'Fougère en pot', 12, fernPot, [16, 8], { room: 'any', use: { action: 'sniff', types: ['Plante', 'Insecte'] } }),
  w('pot_bonsai', 'Bonsaï', 30, bonsai, [30, 10], { deep: 1.35, room: 'any', use: { action: 'admire', types: ['Plante', 'Combat'] } }),
  w('topiary_balls', 'Buis en boules', 25, topBalls, [20, 10], { snow: 2 }),
  w('topiary_spiral', 'Buis en spirale', 28, topCone, [20, 10], { snow: 2 }),
  w('topiary_ears', 'Buis Pikachu', 45, topEars, [20, 10], { snow: 2, use: { action: 'admire', types: ['Électrik', 'Plante'] } }),
  w('topiary_bird', 'Buis oiseau', 40, topWing, [22, 10], { snow: 2, use: { action: 'admire', types: ['Vol', 'Plante'] } }),
  w('hedge', 'Haie taillée', 8, hedge(false), [32, 10], { deep: 1.5, grid: 16, snow: 3 }),
  w('hedge_bloom', 'Haie fleurie', 12, hedge(true), [32, 10], { deep: 1.5, grid: 16, snow: 3 }),
  ...tints('rose_arch', 'Arche de roses', 60, arch, [60, 8], { deep: 1.5, snow: 3 }, [['pink', 'roses', PINK], ['red', 'rouges', RED], ['gold', 'jaunes', GOLD]]),
  ...[['poke', 'Poké Ball', RED, CREAM], ['great', 'Super Ball', BLUE, CREAM, superMark], ['ultra', 'Hyper Ball', NIGHT, CREAM, hyperMark], ['master', 'Master Ball', VIOLET, CREAM, masterMark], ['premier', 'Honor Ball', CREAM, CREAM, null, RED]].map(([id, name, ...args], i) => w(`giant_${id}`, `${name} géante`, [50, 60, 80, 150, 60][i], giant(...args), [34, 14], { room: 'any', snow: 2, use: { action: 'admire' } })),
  ...tints('streetlamp', 'Réverbère', 35, streetlamp, [14, 6], { glow: 96, lamps: [{ x: 0, y: -58 }], snow: 2 }, [['black', 'noir', NIGHT, IRON], ['white', 'blanc', CREAM, GOLD]]),
  w('lamp_stone', 'Lanterne de pierre', 40, stonelamp, [24, 10], { glow: 74, lamps: [{ x: 0, y: -28 }], snow: 3, use: { action: 'admire', types: ['Roche', 'Spectre'] } }),
  ...tints('lampion', 'Lampion', 22, lampion, [12, 6], { glow: 72, lamps: [{ x: 7, y: -34 }], snow: 1 }, [['red', 'rouge', RED], ['gold', 'jaune', GOLD], ['blue', 'bleu', BLUE]]),
  w('firefly_jar', 'Bocal à lucioles', 28, fireflies, [18, 8], { room: 'any', glow: 62, lamps: [{ x: 0, y: -10 }], use: { action: 'admire', types: ['Insecte', 'Électrik'] } }),
  ...tints('picnic', 'Nappe de pique-nique', 18, cloth, null, { flat: true, near: { away: 250 }, use: { action: 'nap', spots: [{ x: -10, y: -10 }] } }, [['red', 'rouge', RED], ['blue', 'bleue', BLUE], ['green', 'verte', TEAL]]),
  w('picnic_table', 'Table de pique-nique', 45, picnicTable, [62, 34], { deep: 1.35, snow: 2, use: { action: 'eat', spots: [{ x: -12, y: 3 }, { x: 13, y: 3 }] } }),
  ...tints('garden_chair', 'Chaise de jardin', 18, chair, [22, 14], { deep: 1.2, turns: 14, snow: 2, use: SIT(14) }, [['red', 'rouge', RED], ['blue', 'bleue', BLUE], ['green', 'verte', TEAL]]),
  w('tea_table', 'Table à thé', 30, teaTable, [34, 16], { room: 'any', use: { action: 'admire', types: ['Fée', 'Normal'] } }),
  ...tints('hammock', 'Hamac', 55, hammock, [88, 10], { deep: 1.6, snow: 2, use: { action: 'nap', spots: [{ x: 0, z: 12 }] } }, [['red', 'rouge', RED], ['blue', 'bleu', BLUE], ['green', 'vert', TEAL]]),
  w('birdbath', 'Bain d’oiseaux', 40, birdbath, [24, 12], { snow: 2, use: { action: 'admire', types: ['Vol', 'Eau'] } }),
  w('sundial', 'Cadran solaire', 45, sundial, [24, 12], { deep: 1.2, snow: 2, use: { action: 'admire', types: ['Psy', 'Feu'] } }),
  w('scarecrow', 'Épouvantail', 30, scarecrow, [16, 8], { snow: 2, use: { action: 'dance', types: ['Vol', 'Spectre'] } }),
  w('barrow', 'Brouette fleurie', 35, barrow, [42, 16], { deep: 1.35, snow: 2, use: { action: 'sniff', types: ['Plante', 'Sol'] } }),
  w('watering_can', 'Arrosoir fleuri', 14, can, [20, 8], { deep: 1.2, room: 'any', use: { action: 'sniff', types: ['Eau', 'Plante'] } }),
  w('windmill', 'Petit moulin', 90, windmill, [30, 16], { snow: 2, use: { action: 'admire', types: ['Vol', 'Dragon'] } }),
  w('water_pump', 'Pompe à eau', 45, pump, [36, 18], { deep: 1.2, snow: 2, use: { action: 'admire', types: ['Eau', 'Sol'] } }),
  w('campfire', 'Feu de camp', 50, campfire, [40, 22], { frames: 4, fps: 7, glow: 100, lamps: [{ x: 0, y: -14 }], use: { action: 'warm', types: ['Feu'] } }),
  ...tints('tent', 'Tente', 70, tent, [58, 30], { deep: 1.25, snow: 3, use: { action: 'shelter', shelter: true, spots: [{ x: 0, y: 7 }] } }, [['red', 'rouge', RED], ['blue', 'bleue', BLUE], ['green', 'verte', TEAL]]),
  ...tints('kennel', 'Niche', 45, kennel, [36, 26], { deep: 1.3, snow: 4, use: { action: 'shelter', shelter: true, spots: [{ x: 0, y: 7 }] } }, [['red', 'rouge', RED], ['blue', 'bleue', BLUE], ['gold', 'jaune', GOLD]]),
  ...tints('slide', 'Toboggan', 80, slide, [58, 18], { deep: 1.6, snow: 2, use: { action: 'dance', types: ['Normal', 'Eau'] } }, [['red', 'rouge', RED], ['blue', 'bleu', BLUE]]),
  w('seesaw', 'Balançoire à bascule', 50, seesaw, [66, 10], { deep: 1.7, snow: 2, use: { action: 'dance', types: ['Normal', 'Combat'] } }),
  w('sandpit', 'Bac à sable', 45, sandpit, [68, 32], { snow: 0, use: { action: 'dance', types: ['Sol', 'Roche'] } }),
  w('ball_pit', 'Bassin de balles', 65, ballpit, [58, 30], { room: 'any', use: { action: 'dance', types: ['Normal', 'Fée'], spots: [{ x: 0, y: 1, z: 12 }] } }),
  ...tints('pool', 'Piscine gonflable', 70, pool, [64, 34], { frames: 4, fps: 5, use: { action: 'admire', types: ['Eau', 'Glace'], spots: [{ x: 12, y: 1, z: 14 }] } }, [['blue', 'bleue', BLUE, CREAM], ['pink', 'rose', PINK, GOLD]]),
  w('snowman', 'Bonhomme de neige', 35, snowman, [26, 12], { use: { action: 'admire', types: ['Glace'] } }),
  w('pumpkins', 'Citrouilles', 18, pumpkins, [40, 16], { snow: 2, use: { action: 'sniff', types: ['Plante', 'Spectre'] } }),
  w('jack_lantern', 'Citrouille-lanterne', 26, jack, [28, 12], { room: 'any', glow: 60, lamps: [{ x: 0, y: -10 }], use: { action: 'admire', types: ['Spectre', 'Ténèbres'] } }),
  ...tints('crate', 'Cageot de baies', 16, crate, [36, 14], { deep: 1.45, room: 'any', use: { action: 'eat' } }, [['red', 'rouges', RED, GREEN], ['blue', 'bleues', BLUE, GREEN], ['gold', 'dorées', GOLD, GREEN]]),
  w('milk_can', 'Pot à lait fleuri', 20, milk, [18, 8], { snow: 2, use: { action: 'sniff', types: ['Normal', 'Fée'] } }),
  w('weather_vane', 'Girouette', 40, vane, [14, 6], { snow: 1, use: { action: 'admire', types: ['Vol', 'Électrik'] } }),
];
