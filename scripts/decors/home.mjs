// Les meubles et bibelots de la maison en vente à la boutique, sculptés en volume ; puis ce qui s'accroche, se déroule ou se colle.
import { clamp, cover, Raster, TAU, valueNoise } from './kit.mjs';
import { hash } from './build.mjs';
import { foliage, pixels, ramp } from './art.mjs';
import { layer } from './objects.mjs';
import { CLAY, SAND, shrub, VIOLET, WATER } from './garden.mjs';
import { blossoms, BLUE, CREAM, DARK, FLAME, flip, GOLD, GREEN, IRON, OAK, PINK, post, RED, TEAL, wood } from './gifts.mjs';
import { ball, both, box, cone, cut, egg, hoop, join, stick, torus, turn } from './solid.mjs';

const NIGHT = ramp('#15121f #262234 #3a354c #565069 #7d7890 #b3b0c0 #e8e6ee');
const PALE = ramp('#7a5a44 #a8845f #ccaa7d #e3c79b #f3dfb8 #fdf1d6 #ffffff');
const at = (n, make) => Array.from({ length: n }, (_, i) => make(i));
const around = (n, r, make, from = 0) => at(n, (i) => make(Math.cos(((i + from) / n) * TAU) * r, Math.sin(((i + from) / n) * TAU) * r, i));
const plush = (x, y, z) => valueNoise(x / 6 + y / 5, z / 6 + y / 7, 3) * 0.6;
const legs = (x, z, h, r = 1.7, colors = OAK) => ({ form: flip(join(stick([x, 0, z], [x, h, z], r * 0.8, r), stick([x, 0, -z], [x, h, -z], r * 0.8, r))), colors, base: 2.5, paint: post });
/** Le trait qui dessine tiroirs et portes. */
const line = (...values) => values.some((value) => Math.abs(value) < 0.55);

// ── Sièges et tables ─────────────────────────────────────────────────────────
const armchair = (colors) => () => [
  legs(13, 11, 6),
  { form: box([0, 10, 1], [16, 5, 14], 2), colors, base: 1.8, seam: 1, paint: plush },
  { form: (x, y, z) => box([0, 26, -11], [16.4, 17, 5], 4.6)(x, y, z), colors, base: 2, seam: 1, paint: (x, y, z, n) => (n[2] > 0.4 && Math.hypot(((x + 40) % 9) - 4.5, ((y + 40) % 9) - 4.5) < 0.9 ? -1.4 : plush(x, y, z)) },
  { form: flip(box([16, 16, 1], [4.4, 9, 14], 4)), colors, base: 2.1, seam: 1, paint: plush },
  { form: box([0, 17, 3], [11.4, 3.4, 11], 3), colors, base: 2.7, seam: 1, paint: plush },
  { form: turn(box([-4, 25, -3], [6.4, 6.4, 2.6], 2.4), 0.3, [0, 1], [-4, 25, -3]), colors: CREAM, base: 2.6, seam: 1, paint: (x, y) => (Math.abs(x + 4) + Math.abs(y - 25) < 3 ? { colors: GOLD, by: 0.4 } : 0) },
];
const diningChair = (colors) => () => [
  { form: join(flip(stick([8.4, 0, 7], [8.4, 14, 7], 1.4)), flip(stick([8.4, 0, -7], [9, 38, -9.6], 1.5))), colors: OAK, base: 2.6, paint: post },
  { form: box([0, 14, 0], [9.8, 1.4, 9], 0.5), colors: OAK, base: 2.4, seam: 1, paint: wood },
  { form: box([0, 16.4, 0.4], [8.8, 1.9, 8], 1.7), colors, base: 2.6, seam: 1, paint: (x, y, z) => (Math.hypot(x, z) < 1.1 ? -1.4 : 0) },
  { form: join(box([0, 36, -9.6], [9, 3, 1.1], 0.8), stick([0, 16, -8], [0, 35, -9.6], 1.2), flip(stick([4.4, 16, -8], [4.4, 35, -9.6], 1))), colors: OAK, base: 2.8, seam: 1, paint: (x, y) => (y > 33 && Math.abs(x) + Math.abs(y - 36) < 2 ? { colors, by: 0.6 } : 0) },
];
const roundTable = (dressed) => () => [
  { form: join(cone([0, 0, 0], 3, 12, 8), cone([0, 3, 0], 17, 3.4, 2.8), torus([0, 10, 0], 3, 1.3)), colors: OAK, base: 2.5, paint: post },
  dressed
    ? { form: (x, y, z) => { const r = Math.hypot(x, z); const fold = Math.sin(Math.atan2(z, x) * 14) * (22 - y) * 0.12; return Math.max(r - 23 - fold, 11 + Math.sin(Math.atan2(z, x) * 7) * 1.4 - y, y - 22.4) * 0.8; }, colors: CREAM, base: 2.2, seam: 1, paint: (x, y, z, n) => (n[1] > 0.6 ? (Math.abs(Math.hypot(x, z) - 18) < 1 ? { colors: RED, by: 1 } : 0.8) : y < 14.4 ? { colors: RED, by: 0.4 } : 0) }
    : { form: cone([0, 20, 0], 2.6, 23.4), colors: OAK, base: 2.4, seam: 1, paint: (x, y, z, n) => (n[1] > 0.6 ? 0.6 + wood(x, y, z) - (Math.hypot(x, z) > 21 ? 1 : 0) : 0) },
  { form: join(cone([0, 22.6, 0], 7, 3, 4)), colors: BLUE, base: 2.6, seam: 1 },
  ...blossoms([[-3, 32, 0, PINK, 2.8], [3, 32, 0, CREAM, 2.8], [0, 35, -1, GOLD, 2.8]]),
];
const coffee = () => [
  legs(24, 9, 10, 1.9),
  { form: box([0, 11, 0], [28, 1.6, 13], 1), colors: OAK, base: 2.4, seam: 1, paint: wood },
  { form: box([-11, 13.8, 1], [7, 1.2, 5.4], 0.3), colors: RED, base: 2.6, seam: 1 },
  { form: turn(box([-10.4, 16, 1], [6, 1.1, 5], 0.3), 0.3, [0, 2], [-10, 16, 1]), colors: TEAL, base: 2.6, seam: 1 },
  { form: join(cone([11, 12.6, 2], 5, 2.6, 3.4), hoop([15, 15.4, 2], 1.9, 0.7)), colors: CREAM, base: 2.8, seam: 1, paint: (x, y, z, n) => (n[1] > 0.7 && Math.hypot(x - 11, z - 2) < 2.6 ? { colors: DARK, by: 0.6 } : 0) },
];
const desk = () => [
  legs(25, 9, 20, 1.8),
  { form: box([0, 21, 0], [29, 1.7, 13], 0.6), colors: OAK, base: 2.5, seam: 1, paint: wood },
  { form: box([15, 14, 0], [11, 6, 11], 0.4), colors: OAK, base: 2.1, seam: 1, paint: (x, y, z, n) => (n[2] > 0.6 ? (line(y - 14) ? -1.6 : Math.hypot(x - 15, Math.abs(y - 14) - 3) < 1.1 ? { colors: GOLD, by: 1 } : 0) : 0) },
  { form: join(cone([-19, 22.6, -4], 1.6, 4.4), stick([-19, 23, -4], [-22, 33, -4], 0.9), stick([-22, 33, -4], [-15, 40, -2], 0.9)), colors: GOLD, base: 2.4, seam: 1 },
  { form: turn(cone([-14, 34, -1], 6, 6, 2.4), -0.4, [0, 1], [-14, 38, -1]), colors: TEAL, base: 2.6, seam: 1 },
  { form: box([1, 23, 3], [6, 0.6, 5], 0.2), colors: CREAM, base: 2.8, seam: 1, paint: (x, y, z) => (Math.floor(z) % 3 === 0 && Math.abs(x - 1) < 4 ? { colors: BLUE, by: 0 } : 0) },
  ...[[RED, 11, 8], [BLUE, 14.4, 9], [GOLD, 17.8, 7.4], [GREEN, 21, 8.6]].map(([colors, x, h]) => ({ form: box([x, 22.6 + h / 2, -6], [1.5, h / 2, 4], 0.3), colors, base: 2.6, seam: 1 })),
];

// ── Rangements et cuisine ────────────────────────────────────────────────────
const dresser = (colors, top) => () => [
  legs(17, 7, 5),
  { form: box([0, 17, 0], [21, 13, 10], 0.8), colors, base: 2.1, seam: 1, paint: (x, y, z, n) => (n[2] < 0.6 ? wood(x, y, z) : line(y - 12.4, y - 20.8, Math.abs(x) - 18.6) ? -1.7 : [8, 16.6, 25].some((h) => Math.hypot(Math.abs(x) - 8, y - h) < 1.3) ? { colors: GOLD, by: 1.2 } : wood(x, y, z)) },
  { form: box([0, 31, 0], [22.6, 1.5, 11.4], 0.6), colors: top, base: 2.6, seam: 1, paint: wood },
  { form: join(cone([-12, 32, 0], 6, 2.4, 3.6)), colors: PINK, base: 2.6, seam: 1 },
  ...blossoms([[-14, 40, 1, CREAM, 2.5], [-10, 40.6, 1, GOLD, 2.4], [-12, 43, 0, CREAM, 2.4]]),
  { form: turn(box([10, 38, 0], [5.4, 6, 0.9], 0.4), 0.16, [1, 2], [10, 33, 0]), colors: GOLD, base: 2.4, seam: 1, paint: (x, y, z, n) => (n[2] > 0.6 && Math.max(Math.abs(x - 10) - 4, Math.abs(y - 38) - 4.6) < 0 ? (Math.hypot(x - 10, y - 37) < 2.6 ? { colors: GOLD, by: 1.6 } : { colors: BLUE, by: 1.4 }) : 0) },
];
const wardrobe = () => [
  legs(17, 7, 4, 2),
  { form: box([0, 34, 0], [22, 30, 11], 0.8), colors: OAK, base: 2.2, seam: 1, paint: (x, y, z, n) => (n[2] < 0.6 ? wood(x, y, z) : line(x) || line(y - 15) || (y > 19 && y < 60 && line(Math.max(Math.abs(Math.abs(x) - 11) - 7, Math.abs(y - 39.6) - 17))) ? -1.7 : y > 19 && Math.hypot(Math.abs(x) - 2.6, y - 36) < 1.3 ? { colors: GOLD, by: 1.4 } : Math.hypot(Math.abs(x) - 9, y - 9.6) < 1.3 ? { colors: GOLD, by: 1.4 } : Math.hypot(Math.abs(x) - 11, y - 45) < 4 ? { colors: Math.cos(Math.atan2(y - 45, Math.abs(x) - 11) * 5) > 0 ? RED : CREAM, by: 0.4 } : wood(x, y, z)) },
  { form: join(box([0, 65, 0], [23.6, 1.3, 12.6], 0.6), box([0, 67.6, 0], [25, 1.3, 13.8], 0.6)), colors: OAK, base: 2.6, seam: 1, paint: (x, y, z, n) => (n[1] > 0.6 ? wood(x, z, y) - 0.4 : 0.5) },
  { form: both((x, y, z) => (Math.hypot(x / 15, (y - 68) / 7.6) - 1) * 7, box([0, 72, 12.4], [16, 5, 1.2])), colors: OAK, base: 3, seam: 1, paint: (x, y) => (Math.hypot(x, y - 71.4) < 2 ? { colors: RED, by: 0.6 } : Math.hypot(x / 15, (y - 68) / 7.6) > 0.8 ? 0.8 : 0) },
  { form: box([5, 72, -3], [12, 3.6, 6], 1), colors: BLUE, base: 2.4, seam: 1, paint: (x, y, z) => (Math.abs(Math.abs(x - 5) - 7) < 1.2 ? { colors: OAK, by: 0.6 } : 0) },
];
const stove = () => [
  { form: box([0, 15, 0], [18, 15, 13], 0.8), colors: CREAM, base: 2, paint: (x, y, z, n) => (n[2] < 0.6 ? 0 : Math.max(Math.abs(x) - 13, Math.abs(y - 12) - 7) < 0 ? (Math.max(Math.abs(x) - 10, Math.abs(y - 11) - 4.4) < 0 ? { colors: FLAME, by: 0.6 - Math.abs(x) * 0.1 } : { colors: NIGHT, by: 0 }) : y > 21 && y < 26 && Math.abs(((x + 40) % 8) - 4) < 1.7 ? { colors: RED, by: 0.6 } : 0) },
  { form: stick([-12, 20, 14], [12, 20, 14], 1), colors: IRON, base: 3, seam: 1 },
  { form: box([0, 30.6, 0], [18.8, 1, 13.6], 0.4), colors: NIGHT, base: 2, seam: 1, paint: (x, y, z, n) => (n[1] > 0.6 && Math.abs(Math.hypot(Math.abs(x) - 9, Math.abs(z) - 5.6) - 3.6) < 0.7 ? { colors: FLAME, by: 0.6 } : 0) },
  { form: box([0, 36, -12.4], [18, 5, 1.4], 0.6), colors: CREAM, base: 2.6, seam: 1 },
  { form: join(cone([-9, 32, 4], 6.4, 5.6, 6), flip(ball([0, 0, 0], 0.1)), stick([-17, 37, 4], [-1, 37, 4], 1)), colors: RED, base: 2.4, seam: 1 },
  { form: join(cone([-9, 38.4, 4], 1.4, 5.4, 4), ball([-9, 41, 4], 1.5)), colors: GOLD, base: 2.6, seam: 1 },
  { form: join(egg([9, 36, -3], [5, 4.4, 5]), stick([13, 36, -3], [17, 40, -3], 1.2, 0.8), hoop([9, 40, -3], 3.6, 0.8)), colors: TEAL, base: 2.6, seam: 1 },
];
const fridge = (colors) => () => [
  { form: box([0, 32, 0], [16, 31, 12], 3), colors, base: 2.1, paint: (x, y, z, n) => (n[2] > 0.6 && line(y - 42) ? -1.8 : n[2] > 0.6 && Math.hypot(x - 6, y - 28) < 2 ? { colors: RED, by: 0.6 } : n[2] > 0.6 && Math.max(Math.abs(x - 3) - 3, Math.abs(y - 21) - 3.4) < 0 ? { colors: CREAM, by: 0.8 } : 0) },
  { form: join(stick([-11, 46, 13], [-11, 54, 13], 1.2), stick([-11, 28, 13], [-11, 38, 13], 1.2)), colors: IRON, base: 3.2, seam: 1 },
  { form: flip(box([10, 0.8, 4], [2.4, 1.6, 5])), colors: NIGHT, base: 2 },
  { form: cut(cone([3, 63, 1], 5, 4, 6), cone([3, 65, 1], 6, 4.6)), colors: OAK, base: 2.6, seam: 1 },
  { form: join(ball([1, 68, 2], 2.6), ball([5, 68, 2], 2.6)), colors: RED, base: 2.6, seam: 1 },
];
const sink = () => [
  { form: box([0, 14, 0], [24, 14, 12], 0.6), colors: TEAL, base: 2, paint: (x, y, z, n) => (n[2] < 0.6 ? 0 : line(x - 8, x + 8, y - 21.4) || y < 2.4 ? -1.5 : Math.hypot(((x + 24) % 16) - 13, y - 17) < 1.2 ? { colors: GOLD, by: 1.2 } : 0) },
  { form: cut(box([0, 29, 0], [25.4, 1.7, 13.4], 0.5), box([-6, 31, 1], [11, 5, 8], 1)), colors: CREAM, base: 2.5, seam: 1 },
  { form: box([-6, 27.4, 1], [11, 0.6, 8]), colors: WATER, base: 1.8, seam: 0.6, paint: (x, y, z) => (Math.hypot(x + 8, z - 3) < 3.4 || Math.hypot(x + 2, z) < 2.6 ? { colors: CREAM, by: 2 } : 0) },
  { form: join(stick([-6, 30, -9.6], [-6, 40, -9.6], 1.3), stick([-6, 40, -9.6], [-6, 38, -2], 1.3)), colors: IRON, base: 3, seam: 1 },
  ...at(3, (i) => ({ form: cone([13 + (i % 2) * 5, 30.6, -4 + i * 4], 5 + i, 2, 2.6), colors: [PINK, GOLD, BLUE][i], base: 2.6, seam: 1 })),
];
const tub = () => [
  { form: flip(join(egg([17, 2.4, 9], [2.4, 2.8, 2.4]), egg([17, 2.4, -9], [2.4, 2.8, 2.4]))), colors: GOLD, base: 2.6 },
  { form: cut(egg([0, 17, 0], [31, 15, 17]), box([0, 34, 0], [40, 12, 24])), colors: CREAM, base: 2.2, seam: 1, paint: (x, y, z) => (y < 11 ? { colors: PINK, by: 0.4 } : 0) },
  { form: (x, y, z) => Math.hypot((Math.hypot(x / 30, z / 16) - 1) * 14, y - 21.6) - 2, colors: CREAM, base: 2.9, seam: 1 },
  { form: (x, y, z) => Math.max((Math.hypot(x / 28, z / 14) - 1) * 12, y - 21, 12 - y), colors: WATER, base: 2, seam: 0.8 },
  ...at(12, (i) => ({ form: ball([-20 + ((i * 13) % 34), 22 + (i % 3), -8 + ((i * 7) % 15)], 3.4 + (i % 3)), colors: CREAM, base: 3.6, seam: 1 })),
  { form: join(egg([16, 24, 4], [4.4, 3.2, 3.6]), ball([18.6, 28.6, 4.6], 3)), colors: GOLD, base: 2.7, seam: 1 },
  { form: stick([21, 28, 6], [23, 27.6, 7], 1.1, 0.7), colors: FLAME, base: 2, seam: 1 },
  { form: join(stick([-31, 20, 0], [-31, 34, 0], 1.3), stick([-31, 34, 0], [-24, 33, 1], 1.3)), colors: GOLD, base: 2.6, seam: 1 },
];

// ── Loisirs ──────────────────────────────────────────────────────────────────
const aquarium = (frame) => [
  { form: box([0, 9, 0], [24, 9, 10], 0.6), colors: OAK, base: 2.2, paint: (x, y, z, n) => (n[2] > 0.6 && (line(x, y - 16) || line(Math.max(Math.abs(Math.abs(x) - 12) - 9, Math.abs(y - 8) - 5.4))) ? -1.6 : wood(x, y, z)) },
  { form: box([0, 32, 0], [23, 14, 9], 0.6), colors: WATER, base: 1.7, seam: 1, paint: (x, y, z, n) => {
    if (Math.abs(x) > 21.8) return { colors: IRON, by: 1.4 };
    if (n[2] < 0.6) return 0.6;
    if (y < 21.4 + valueNoise(x / 4, 2, 3)) return { colors: SAND, by: 1 + (hash(Math.floor(x), Math.floor(y)) > 0.7 ? -1 : 0) };
    for (const [fx, fy, dir, colors, k] of [[-8, 37, 1, RED, 0], [7, 31, -1, GOLD, 1.6], [-3, 27, -1, PINK, 3]]) {
      const [u, v] = [(x - fx - Math.sin((frame / 4) * TAU + k) * 2.4) * dir, y - fy - Math.cos((frame / 4) * TAU + k) * 0.6];
      if (Math.hypot(u / 3.6, v / 2.2) < 1 || (u < -2.6 && u > -6 && Math.abs(v) < (-u - 2) * 0.6)) return { colors: u > 1.4 && Math.abs(v - 0.6) < 0.6 ? NIGHT : colors, by: 1 };
    }
    const sway = Math.sin(y / 3 + (frame / 4) * TAU) * 0.9;
    if ([[-17, 38], [-13.6, 32], [15, 36], [18, 30]].some(([a, top]) => Math.abs(x - a - sway) < 1.1 && y < top)) return { colors: GREEN, by: 1 };
    if ([[12, (frame * 4) % 17], [1, (frame * 4 + 8) % 17]].some(([a, h]) => Math.hypot(x - a, y - 24 - h) < 1.1)) return { colors: CREAM, by: 2 };
    return y > 41 ? 2 : (y - 32) * 0.05;
  } },
  { form: box([0, 46.4, 0], [24.4, 2.6, 10.4], 1.2), colors: OAK, base: 2.6, seam: 1, paint: (x, y, z, n) => (n[1] > 0.6 && Math.max(Math.abs(x) - 9, Math.abs(z) - 4) < 0 ? (Math.max(Math.abs(x) - 8, Math.abs(z) - 3) < 0 ? { colors: DARK, by: 0.4 } : -1.4) : wood(x, y, z)) },
  { form: join(cone([-16, 49, 0], 4.6, 3, 3.6)), colors: CLAY, base: 2.6, seam: 1 },
  shrub(join(ball([-17.6, 56, 0], 3.4), ball([-14, 56.6, 0], 3.2), ball([-16, 58.6, -1], 3)), 2.6),
];
const tv = () => [
  { form: join(flip(stick([12, 0, 5], [10, 8, 4], 1.4)), flip(stick([12, 0, -5], [10, 8, -4], 1.4))), colors: DARK, base: 2.4 },
  { form: box([0, 21, 0], [19, 13.6, 10], 2.4), colors: OAK, base: 2.2, seam: 1, paint: (x, y, z, n) => {
    if (n[2] < 0.6) return wood(x, y, z);
    if (x > 10) return Math.hypot(x - 14, y - 27) < 1.9 || Math.hypot(x - 14, y - 21) < 1.9 ? { colors: GOLD, by: 1 } : line((y % 2) - 1) && y < 17 ? -1.6 : 0;
    const [u, v] = [x + 4, y - 21];
    const edge = (u / 12) ** 4 + (v / 9.6) ** 4;
    if (edge > 1) return 0;
    if (edge > 0.7) return { colors: NIGHT, by: -0.6 };
    if (v < -4 + Math.sin(u / 3) * 1) return { colors: GREEN, by: 1.2 };
    if (Math.hypot(u - 5, v - 3.6) < 2) return { colors: GOLD, by: 2 };
    if (Math.hypot(u + 3, v + 1) < 3.4) return { colors: Math.hypot(Math.abs(u + 3) - 1.4, v) < 0.7 ? NIGHT : RED, by: 1 };
    return { colors: BLUE, by: 2 };
  } },
  { form: join(stick([0, 34, 0], [-8, 46, 0], 0.7), stick([0, 34, 0], [9, 45, 0], 0.7), ball([-8, 46, 0], 1.4), ball([9, 45, 0], 1.4), cone([0, 34, 0], 2, 3.6, 2)), colors: IRON, base: 3, seam: 1 },
];
const piano = () => [
  { form: join(box([0, 19, -6], [29, 19, 7], 0.8), flip(box([27, 10, 4], [1.8, 10, 4], 0.5))), colors: DARK, base: 1.8, paint: (x, y, z, n) => (n[2] > 0.6 && line(Math.max(Math.abs(x) - 22, Math.abs(y - 31) - 3.6)) ? { colors: GOLD, by: 0 } : wood(x, y, z) * 0.6) },
  { form: box([0, 38.6, -6], [30.4, 1.4, 8.4], 0.6), colors: DARK, base: 2.6, seam: 1 },
  { form: box([0, 20, 5], [28.6, 2, 6.4], 0.5), colors: DARK, base: 2.2, seam: 1 },
  { form: box([0, 22.4, 6], [25, 1, 4.6]), colors: CREAM, base: 3, seam: 0.8, paint: (x, y, z) => { const k = Math.floor((x + 60) / 3); return ((x + 60) % 3) < 0.7 ? { colors: NIGHT, by: 0.4 } : z < 5.6 && [0, 1, 3, 4, 5].includes(k % 7) && ((x + 60) % 3) > 1.8 ? { colors: NIGHT, by: -1 } : 0; } },
  { form: turn(box([0, 30, 1.6], [9, 5, 0.6], 0.2), -0.3, [1, 2], [0, 26, 1]), colors: CREAM, base: 3, seam: 1, paint: (x, y) => (Math.floor(y * 0.9) % 2 && Math.abs(x) > 1 && hash(Math.floor(x), Math.floor(y)) > 0.4 ? { colors: NIGHT, by: 0 } : Math.abs(x) < 0.6 ? -1.6 : 0) },
  { form: join(cone([-20, 40, -6], 5, 2, 2.8)), colors: GOLD, base: 2.6, seam: 1 },
  ...blossoms([[-22, 47, -5, RED, 2.6], [-18, 47.6, -5, PINK, 2.6]]),
  { form: join(cone([0, 9, 21], 3.4, 9), ), colors: RED, base: 2.4, seam: 1 },
  { form: join(...around(4, 6, (x, z) => stick([x, 0, 21 + z], [x * 0.8, 9, 21 + z * 0.8], 1.2), 0.5)), colors: DARK, base: 2.4, seam: 1 },
];
const guitar = () => {
  const lean = (form) => turn(form, 0.16, [0, 1], [0, 4, 0]);
  return [
    { form: join(stick([-9, 0, 6], [-5, 14, 0], 1.1), stick([9, 0, 6], [5, 14, 0], 1.1), stick([0, 0, -9], [0, 30, -3], 1.1), stick([-7, 6, 5], [7, 6, 5], 1.2)), colors: IRON, base: 2.4 },
    { form: lean(join(cone2([0, 14, 2], 10.6, 2.6), cone2([0, 26, 2], 7.8, 2.6))), colors: GOLD, base: 1.8, seam: 1, paint: (x, y, z, n) => { const [u, v] = unlean(x, y); return n[2] < 0.6 ? { colors: OAK, by: -0.4 } : Math.hypot(u, v - 22) < 3.4 ? { colors: DARK, by: -1 } : Math.hypot(u, v - 22) < 4.4 ? { colors: RED, by: 0.4 } : Math.abs(v - 11) < 1 && Math.abs(u) < 4 ? { colors: DARK, by: 0 } : 0; } },
    { form: lean(join(box([0, 42, 3.4], [1.7, 14, 1.3], 0.3), box([0, 58, 3.2], [3, 4, 1.4], 0.6))), colors: DARK, base: 2.6, seam: 1, paint: (x, y) => (Math.floor(y) % 4 === 0 ? { colors: GOLD, by: 0.4 } : 0) },
    { form: lean(box([0, 32, 5], [0.7, 22, 0.4])), colors: CREAM, base: 3, seam: 0.8 },
  ];
};
/** Disque debout, face à nous. */
function cone2([cx, cy, cz], r, half) {
  return (x, y, z) => Math.max(Math.hypot(x - cx, y - cy) - r, Math.abs(z - cz) - half);
}
function unlean(x, y) {
  const [c, s] = [Math.cos(0.16), Math.sin(0.16)];
  return [x * c + (y - 4) * s, (y - 4) * c - x * s + 4];
}
const gramophone = () => [
  { form: box([0, 5, 0], [12, 5, 11], 0.8), colors: OAK, base: 2.3, paint: (x, y, z, n) => (n[2] > 0.6 && line(Math.max(Math.abs(x) - 8.6, Math.abs(y - 5) - 2.6)) ? { colors: GOLD, by: 0.6 } : wood(x, y, z)) },
  { form: cone([0, 10, 0], 1.6, 9.4), colors: NIGHT, base: 1.6, seam: 1, paint: (x, y, z) => { const r = Math.hypot(x, z); return r < 3 ? { colors: RED, by: 1 } : Math.floor(r) % 2 ? 0.8 : 0; } },
  { form: join(stick([-9, 10, -8], [-10, 22, -8], 1.3, 1.6), stick([-10, 22, -8], [-3, 27, -5], 1.7, 2.4)), colors: GOLD, base: 2.2, seam: 1 },
  { form: (x, y, z) => { const [ax, ay, az] = [0.62, 0.52, 0.59]; const [dx, dy, dz] = [x + 4, y - 26, z + 6]; const t = dx * ax + dy * ay + dz * az; const r = Math.sqrt(Math.max(0, dx * dx + dy * dy + dz * dz - t * t)); const want = 2 + clamp(t / 17, 0, 1) ** 2 * 11; return Math.max(Math.abs(r - want) - 0.9, -t, t - 17) * 0.55; }, colors: GOLD, base: 2.4, seam: 1, paint: (x, y, z, n) => (n[2] < 0.2 ? 0 : Math.floor((Math.atan2(y - 34, x - 6) / TAU) * 14 + 14) % 2 ? 0.5 : -0.6) },
];
const telescope = () => [
  { form: join(...around(3, 14, (x, z) => stick([x, 0, z], [0, 27, 0], 1.3), 0.25), cone([0, 26, 0], 4, 3.4, 2.4)), colors: OAK, base: 2.5, paint: post },
  { form: join(stick([-13, 25, 0], [-3, 31, 0], 2.4, 3), stick([-3, 31, 0], [11, 39.4, 0], 3.6, 4)), colors: BLUE, base: 2, seam: 1 },
  { form: join(stick([10, 38.8, 0], [15, 41.8, 0], 5), stick([-3.6, 30.6, 0], [-2, 31.6, 0], 4.2), stick([-15, 23.8, 0], [-13, 25, 0], 3)), colors: GOLD, base: 2.5, seam: 1 },
];
const easel = () => [
  { form: join(stick([-13, 0, 8], [-3, 50, 0], 1.4), stick([13, 0, 8], [3, 50, 0], 1.4), stick([0, 0, -12], [0, 48, -1], 1.3), box([0, 15, 7], [15, 1.3, 2.6], 0.4)), colors: OAK, base: 2.6, paint: post },
  { form: turn(box([0, 30, 6], [15, 12.6, 1], 0.3), -0.12, [1, 2], [0, 17, 6]), colors: CREAM, base: 3, seam: 1, paint: (x, y, z, n) => { if (n[2] < 0.5 || Math.max(Math.abs(x) - 13.4, Math.abs(y - 30) - 11) > 0) return -0.6; return y < 25 + Math.sin(x / 4) * 2 ? { colors: GREEN, by: 1 } : Math.hypot(x - 6, y - 36) < 3 ? { colors: GOLD, by: 1.4 } : y < 31 + Math.abs(((x + 30) % 14) - 7) * 0.8 ? { colors: VIOLET, by: 1 } : { colors: BLUE, by: 1.8 }; } },
  { form: join(egg([-18, 1.4, 14], [5.4, 1.4, 5])), colors: OAK, base: 3, seam: 1, paint: (x, y, z) => { const dots = [[-21, 12, RED], [-18, 16, BLUE], [-15, 12, GOLD]].find(([a, b]) => Math.hypot(x - a, (z - b) * 0.7) < 1.4); return dots ? { colors: dots[2], by: 0.6 } : 0; } },
];

// ── Petits objets ────────────────────────────────────────────────────────────
const cushion = (colors, mark) => () => [
  { form: (x, y, z) => box([0, 6, 0], [17, 5.4, 16], 5)(x, y, z) - Math.min(1.2, Math.abs(x * z) * 0.006), colors, base: 2.2, paint: (x, y, z) => (Math.abs(y - 6) < 0.6 ? -1.3 : mark(x, z) ? { colors: CREAM, by: 0.8 } : plush(x, y, z)) },
  { form: flip(join(ball([17, 5, 15], 2), ball([17, 5, -15], 2))), colors: GOLD, base: 2.6, seam: 1 },
];
const tableLamp = (colors, shade) => () => [
  { form: box([0, 9, 0], [10, 1.2, 9], 0.5), colors: OAK, base: 2.6, paint: wood },
  legs(8, 7, 9, 1.4),
  { form: join(cone([0, 10, 0], 1.6, 4.6, 4), egg([0, 16, 0], [4.4, 5, 4.4]), stick([0, 20, 0], [0, 25, 0], 1)), colors, base: 2.4, seam: 1 },
  { form: cone([0, 23, 0], 12, 10, 5.6), colors: shade, base: 3.1, seam: 1, paint: (x, y) => (y < 24.6 || y > 33.6 ? { colors, by: 0.6 } : 0.6 - Math.abs(x) * 0.06) },
];
const vase = (colors, bloom) => () => [
  { form: (x, y, z) => { const h = clamp(y / 18, 0, 1); const r = 4 + Math.sin(h * Math.PI * 0.92 + 0.25) * 5.4 - h * 0.8 + Math.max(0, h - 0.88) * 14; return Math.max(Math.hypot(x, z) - r, y - 18) * 0.8; }, colors, base: 2.4, paint: (x, y, z) => (Math.abs(y - 8 - Math.sin(Math.atan2(z, x) * 6) * 1.6) < 1 ? { colors: CREAM, by: 1 } : 0) },
  { form: join(...at(5, (i) => stick([0, 16, 0], [(i - 2) * 4, 27 + ((i * 3) % 5), (i % 2) * 3], 0.8))), colors: GREEN, base: 2.4, seam: 1 },
  shrub(join(egg([-5, 21, 1], [4, 2.4, 3]), egg([5, 20.6, 1], [4, 2.4, 3])), 2.6),
  ...blossoms(at(5, (i) => [(i - 2) * 4.2, 29 + ((i * 3) % 5), (i % 2) * 3 + 1, i % 2 ? CREAM : bloom, 3.2])),
];
const toyChest = () => [
  { form: cut(box([0, 8, 0], [20, 8, 12], 0.8), box([0, 14, 0], [18, 8, 10])), colors: BLUE, base: 2.1, paint: (x, y, z, n) => (n[2] > 0.6 && Math.cos(Math.atan2(y - 8, x) * 5) * 1.6 + 3.6 > Math.hypot(x, y - 8) ? { colors: GOLD, by: 0.8 } : y > 14 || y < 1.6 ? { colors: OAK, by: 0.6 } : 0) },
  { form: turn(box([0, 25, -13], [20, 9, 1.6], 0.8), -0.16, [1, 2], [0, 16, -12]), colors: BLUE, base: 2.6, seam: 1, paint: (x, y) => (line(Math.max(Math.abs(x) - 16, Math.abs(y - 25) - 6)) ? { colors: OAK, by: 1 } : 0) },
  { form: ball([-10, 17, 0], 5.6), colors: RED, base: 2.6, seam: 1, paint: (x, y) => (y < 16.4 ? { colors: CREAM, by: 1 } : line(y - 17) ? { colors: NIGHT, by: 0 } : 0) },
  { form: join(ball([2, 19, 1], 5.4), flip(ball([0, 0, -100], 0.1)), ball([-2, 24, 0], 2.2), ball([6, 24, 0], 2.2)), colors: OAK, base: 2.8, seam: 1, paint: (x, y, z) => (Math.hypot(x - 2, y - 18) < 2 && z > 4 ? { colors: CREAM, by: 1 } : Math.hypot(Math.abs(x - 2) - 2, y - 21) < 0.8 ? { colors: NIGHT, by: -1 } : 0) },
  { form: turn(box([12, 18, 0], [4, 4, 4], 0.4), 0.3, [0, 1], [12, 18, 0]), colors: GREEN, base: 2.6, seam: 1 },
];
const blocks = () => [[-9, 5.4, 2, RED, 0], [3, 5.4, 4, GOLD, 0.1], [-3, 16, 2, BLUE, -0.12], [14, 5, -2, GREEN, 0.3]].map(([x, y, z, colors, a], i) => ({ form: turn(box([x, y, z], [5.4, 5.4, 5.4], 0.8), a, i === 2 ? [0, 1] : [0, 2], [x, y, z]), colors, base: 2.4, seam: 1, paint: (px, py, pz, n) => (n[2] > 0.6 && [(u, v) => Math.hypot(u, v) < 2.6, (u, v) => Math.abs(u) + Math.abs(v) < 3, (u, v) => Math.max(Math.abs(u), Math.abs(v)) < 2.2, (u, v) => v < 2.4 && v > -2 && Math.abs(u) < (2.6 - v) * 0.6][i](px - x, py - y) ? { colors: CREAM, by: 1.4 } : 0) }));
const train = () => {
  const wheels = (xs) => ({ form: join(...xs.flatMap((x) => [cone2([x, 3, 5.4], 3, 1), cone2([x, 3, -5.4], 3, 1)])), colors: NIGHT, base: 2.2, seam: 1, paint: (x, y) => (xs.some((c) => Math.hypot(x - c, y - 3) < 1.1) ? { colors: GOLD, by: 1 } : 0) });
  return [
    wheels([-22, -15, -4, 3, 13, 20]),
    { form: join(box([14, 6, 0], [10, 2, 5], 0.4), stick([12, 11, 0], [22, 11, 0], 4)), colors: RED, base: 2.4, seam: 1 },
    { form: join(box([8, 13, 0], [4, 7, 5], 0.4)), colors: BLUE, base: 2.4, seam: 1, paint: (x, y, z, n) => (n[2] > 0.6 && Math.max(Math.abs(x - 8) - 2, Math.abs(y - 15) - 2) < 0 ? { colors: CREAM, by: 1.4 } : 0) },
    { form: join(box([8, 20.6, 0], [5.4, 1, 6.2], 0.5), cone([19, 14, 0], 6, 1.4, 2.6), ball([24.6, 11, 0], 1.7)), colors: GOLD, base: 2.7, seam: 1 },
    { form: cut(box([-1, 8.6, 0], [6, 4, 5], 0.4), box([-1, 12, 0], [5, 3, 4])), colors: GREEN, base: 2.4, seam: 1 },
    { form: join(ball([-3.4, 12, 0], 2.8), ball([1.6, 12, 1], 2.8)), colors: PINK, base: 2.8, seam: 1 },
    { form: cut(box([-19, 8.6, 0], [6.4, 4, 5], 0.4), box([-19, 12, 0], [5.4, 3, 4])), colors: GOLD, base: 2.2, seam: 1 },
    { form: join(...[-22, -19, -16].map((x) => stick([x, 11.6, -4], [x, 11.6, 4], 1.7))), colors: DARK, base: 2.8, seam: 1 },
    { form: join(stick([-13, 5, 0], [-6, 5, 0], 0.8), stick([4, 5, 0], [7, 5, 0], 0.8)), colors: IRON, base: 2.6, seam: 1 },
  ];
};
const coatRack = () => [
  { form: join(...around(4, 9, (x, z) => stick([x, 0, z], [0, 7, 0], 1.6), 0.5), stick([0, 5, 0], [0, 62, 0], 1.8, 1.4), ...around(4, 9, (x, z) => stick([0, 53, 0], [x, 59, z], 1.1), 0.12), ball([0, 63, 0], 2.4)), colors: OAK, base: 2.6, paint: post },
  { form: join(cone([9.4, 26, 3], 28, 5.4, 2.4), stick([12, 50, 4], [14.6, 34, 5], 2, 2.2)), colors: GOLD, base: 2.3, seam: 1, paint: (x, y, z) => (line(x - 9.4 - (y - 40) * 0.02) && z > 4 ? -1.4 : 0) },
  { form: join(cone([-8.6, 57, 4], 1.4, 8), cone([-8.6, 58, 4], 6, 5, 3.6)), colors: DARK, base: 2.8, seam: 1, paint: (x, y) => (y > 58.4 && y < 60.4 ? { colors: RED, by: 0.6 } : 0) },
  { form: join(stick([-8, 54, 4], [-9, 34, 6], 1.8, 2.4)), colors: RED, base: 2.4, seam: 1, paint: (x, y) => (Math.floor(y / 3) % 2 ? { colors: CREAM, by: 0.8 } : 0) },
];
const umbrellas = () => [
  { form: cut(cone([0, 0, 0], 20, 6.4, 7.6), cone([0, 4, 0], 20, 5.6, 6.4)), colors: TEAL, base: 2.1, paint: (x, y) => (Math.abs(y - 5) < 1 || Math.abs(y - 15) < 1 ? { colors: GOLD, by: 0.6 } : 0) },
  ...[[-3, -0.22, RED], [3.4, 0.2, BLUE], [0.4, 0.02, GOLD]].map(([x, a, colors], i) => ({ form: turn(join(cone([x, 12, i * 2 - 2], 20, 3, 1.6)), -a, [0, 1], [x, 12, 0]), colors, base: 2.4, seam: 1, paint: (px) => (Math.floor(px + 40) % 3 ? 0 : -0.8) })),
  ...[[-3, -0.22], [3.4, 0.2], [0.4, 0.02]].map(([x, a], i) => ({ form: turn(join(stick([x, 30, i * 2 - 2], [x, 38, i * 2 - 2], 0.9), both(hoop([x + 2.4, 38, i * 2 - 2], 2.4, 0.9), (px, y) => 38 - y)), -a, [0, 1], [x, 12, 0]), colors: OAK, base: 3, seam: 1 })),
];
const books = () => [
  ...[[0, 2.2, 0, 13, 9, RED, 0.06], [1, 6.4, 0, 12, 8.4, BLUE, -0.12], [-1, 10.4, 0, 11.4, 8, GOLD, 0.1], [0.4, 14.2, 0, 10, 7.6, GREEN, -0.2]].map(([x, y, z, w, d, colors, a]) => ({ form: turn(box([x, y, z], [w, 1.9, d], 0.4), a, [0, 2], [x, y, z]), colors, base: 2.3, seam: 1, paint: (px, py, pz, n) => (n[0] > 0.6 ? { colors: CREAM, by: 0.4 } : n[2] > 0.6 && Math.abs(Math.abs(px - x) - w * 0.6) < 0.8 ? { colors: GOLD, by: 1.4 } : 0) })),
  { form: turn((x, y, z) => Math.max(Math.abs(y - 18 - Math.abs(x) * 0.24 + (Math.abs(x) / 9) ** 3 * 1.4) - 0.9, Math.abs(x) - 9, Math.abs(z) - 6.6), 0.16, [0, 2]), colors: CREAM, base: 2.9, seam: 1, paint: (x, y, z) => (Math.abs(x) < 0.7 ? -1.6 : Math.floor((z + 20) / 1.8) % 2 && Math.abs(x) > 2 && Math.abs(x) < 7.4 ? -0.9 : 0) },
];
const candles = () => [
  { form: join(cone([0, 0, 0], 3, 8, 5), stick([0, 3, 0], [0, 24, 0], 1.7), torus([0, 12, 0], 2, 1.4), both(hoop([0, 24, 0], 10, 1.3), (x, y) => y - 24), flip(cone([10, 23, 0], 3, 2, 3.4)), cone([0, 24, 0], 6, 2, 3.4)), colors: GOLD, base: 2.4 },
  { form: join(flip(cone([10, 26, 0], 9, 1.9)), cone([0, 30, 0], 10, 1.9)), colors: CREAM, base: 2.8, seam: 1 },
  { form: join(flip(egg([10, 38, 0], [1.6, 3, 1.6])), egg([0, 43, 0], [1.6, 3, 1.6])), colors: FLAME, base: 3.6, seam: 0.8 },
];

// ── Tapis ────────────────────────────────────────────────────────────────────
const TILT = 0.54;
/** Un tapis découpé : `inside(u, v)` négatif dedans, en pixels vus de dessus. */
const rug = (w, h, inside, paint) => () => {
  const image = new Raster(w, Math.round(h * TILT));
  layer(image, (one) => cover(one, 1, 1, image.width - 1, image.height - 1, (x, y) => {
    const [u, v] = [x + 0.5 - w / 2, (y + 0.5) / TILT - h / 2];
    const d = inside(u, v);
    if (d > 0) return null;
    const weave = (x + y) % 3 === 0 ? -0.5 : 0;
    const { colors, by = 0 } = d > -3 ? { colors: CREAM, by: 0.6 } : paint(u, v, d);
    return colors[clamp(Math.round(3.4 + by + weave + valueNoise(x / 4, y / 3, 2) * 0.4), 0, 6)];
  }));
  return image;
};
const starAt = (r, inner) => (u, v) => { const a = (((Math.atan2(u, -v) / TAU) * 5 + 10) % 1) - 0.5; const k = 1 - Math.abs(a) * 2; return Math.hypot(u, v) - (inner + (r - inner) * Math.abs(a) * 2) + k * 0; };
const heart = (s) => (u, v) => { const [x, y] = [u / s, -v / s + 0.1]; const k = (x * x + y * y - 1) ** 3 - x * x * y ** 3; return Math.sign(k) * Math.abs(k) ** 0.5 * s * 0.45; };
const cloud = (u, v) => Math.min(Math.hypot(u + 24, v - 8) - 20, Math.hypot(u, v + 8) - 28, Math.hypot(u - 26, v - 6) - 20, Math.max(Math.abs(u) - 34, Math.abs(v - 16) - 12));
const leaf = (u, v) => { const [a, b] = [(u + v) * 0.707, (u - v) * 0.707]; return Math.abs(b) - (1 - (a / 50) ** 2) * 26; };

// ── Aux murs ─────────────────────────────────────────────────────────────────
const LIT = (colors, u, v) => colors[clamp(Math.round(3.2 - u * 0.8 - v * 1), 0, 6)];
const framed = (w, h, colors, view) => () => {
  const image = new Raster(w, h + 2);
  layer(image, (one) => cover(one, 1, 1, w - 1, h - 1, (x, y) => {
    const edge = Math.min(x - 1, w - 2 - x, y - 1, h - 2 - y);
    if (edge > 4) return view(x - 5, y - 5, w - 11, h - 11);
    if (edge === 4) return colors[0];
    return colors[edge === 0 ? 2 : y - 1 === edge || x - 1 === edge ? 5 : h - 2 - y === edge ? 2 : 3];
  }));
  for (let x = 3; x < w - 1; x++) image.set(x, h, '#3b274255').set(x, h + 1, '#3b274230');
  return image;
};
const sea = (x, y, w, h) => (y > h * 0.55 ? ((x + y * 3) % 9 < 3 && y % 3 === 0 ? '#c8f0fa' : y > h * 0.86 ? '#f3dc9e' : y > h * 0.72 ? '#4fb6dc' : '#2f8fc8') : Math.hypot(x - w * 0.72, y - h * 0.3) < 4.4 ? '#fff0a8' : Math.abs(x - w * 0.32) < (y - h * 0.18) * 0.4 && y < h * 0.5 ? '#ffffff' : Math.abs(x - w * 0.32) < 6 && y > h * 0.5 ? '#b0503c' : y < h * 0.3 ? '#8fd4f4' : '#bfe8f8');
const woods = (x, y, w, h) => { const ridge = h * 0.42 + Math.sin(x / 4) * 3; const tree = Math.abs(((x + 2) % 11) - 5) < (y - h * 0.4) * 0.34 && y < h * 0.8; return tree ? (x % 11 < 6 ? '#4a9c4c' : '#2c7440') : y > h * 0.76 ? '#7fc050' : y > ridge ? '#8fb7a4' : Math.hypot(x - 7, y - 6) < 3.4 ? '#fff3b0' : '#ffd9a6'; };
const ballArt = (x, y, w, h) => { const [u, v] = [(x + 0.5 - w / 2) / (h * 0.38), (y + 0.5 - h / 2) / (h * 0.38)]; const d = Math.hypot(u, v); return d > 1 ? ((x + y) % 8 < 4 ? '#ffe9a8' : '#ffdf8c') : d < 0.18 ? '#ffffff' : d < 0.32 || Math.abs(v) < 0.1 || d > 0.92 ? '#3b2742' : v < 0 ? LIT(RED, u, v) : LIT(CREAM, u, v); };
const map = (x, y, w, h) => { const land = valueNoise(x / 7, y / 6, 14) + valueNoise(x / 3, y / 3, 4) * 0.25 - Math.hypot((x - w / 2) / w, (y - h / 2) / h) * 0.9; const path = Math.abs(y - h * 0.5 - Math.sin(x / 6) * 5) < 0.8 && x % 4 < 2; return path ? '#c2385a' : (x === 8 || x === 9) && y > 7 && y < 12 ? '#c2385a' : land > -0.1 ? (land > 0.25 ? '#8fb56a' : '#b7cf83') : land > -0.2 ? '#8a6a4c' : '#f0dcae'; };
const mirror = () => {
  const image = new Raster(34, 46);
  layer(image, (one) => {
    one.ellipse(17, 22, 15.6, 20.6, (x, y, u, v) => (Math.hypot(u, v) > 0.78 ? LIT(GOLD, u * 1.4, v * 1.4) : null));
    one.ellipse(17, 22, 12.2, 16.4, (x, y, u, v) => ((x + y) % 17 < 4 || (x + y) % 17 === 6 ? '#ffffff' : v < -0.2 ? '#cfeaf4' : '#a9d3e6'));
  });
  pixels(image, 13, 0, ['...a....', '.abbba..', 'abcccba.', '.abbba..'], { a: GOLD[2], b: GOLD[4], c: RED[3] });
  return image;
};
const wallShelf = () => {
  const image = new Raster(58, 36);
  layer(image, (one) => cover(one, 1, 24, 57, 29, (x, y) => (y < 26 ? OAK[5] : OAK[x % 9 === 0 ? 2 : 3])));
  layer(image, (one) => { for (const x of [8, 47]) one.polygon([[x, 29], [x + 4, 29], [x + 2, 35]], OAK[3]); });
  for (const [x, w, h, colors] of [[4, 4, 14, RED], [9, 5, 17, BLUE], [15, 4, 13, GOLD], [20, 5, 16, GREEN]]) layer(image, (one) => cover(one, x, 24 - h, x + w, 24, (px, y) => (y === 24 - h + 3 ? CREAM[4] : colors[px === x ? 4 : 3])));
  layer(image, (one) => { one.ellipse(33, 18.4, 5, 5.2, (x, y, u, v) => (Math.abs(v) < 0.14 ? NIGHT[1] : v < 0 ? LIT(RED, u, v) : LIT(CREAM, u, v))); });
  layer(image, (one) => cover(one, 43, 17, 52, 24, (x, y) => (y < 19 ? OAK[4] : OAK[3])));
  layer(image, (one) => foliage(one, [[44, 12, 4.4, 4], [51, 12, 4.4, 4], [47.5, 9, 5, 4.4]], GREEN, 3, { gap: 2.2 }), GREEN[0]);
  return image;
};
const sconce = (colors) => () => {
  const image = new Raster(26, 34);
  layer(image, (one) => { one.ellipse(13, 24, 5, 7, (x, y, u, v) => LIT(GOLD, u, v)); one.stroke([13, 25], [13, 20], [13, 16], 2, 2, GOLD[4]); });
  layer(image, (one) => cover(one, 2, 2, 24, 17, (x, y) => { const half = 6 + (y - 2) * 0.36; const u = (x + 0.5 - 13) / half; return Math.abs(u) > 1 ? null : y < 4 || y > 14 ? colors[4] : y % 40 && Math.abs(u) < 0.45 ? '#fffbe0' : CREAM[u > 0.6 ? 3 : 4]; }));
  return image;
};
const pennants = () => {
  const image = new Raster(84, 26);
  const sag = (x) => 3 + Math.sin((x / 84) * Math.PI) * 6;
  [RED, GOLD, BLUE, GREEN, PINK, VIOLET].forEach((colors, i) => layer(image, (one) => { const x0 = 4 + i * 13; cover(one, x0, 0, x0 + 12, 26, (x, y) => { const v = y - sag(x); const u = Math.abs(x + 0.5 - x0 - 6); return v < 0 || u > 5.8 - v * 0.38 ? null : v < 3 ? CREAM[4] : colors[x < x0 + 6 ? 4 : 3]; }); }));
  for (let x = 0; x < 84; x++) image.set(x, Math.round(sag(x)), OAK[1]);
  return image;
};
const ivyShelf = () => {
  const image = new Raster(44, 52);
  layer(image, (one) => cover(one, 11, 10, 33, 22, (x, y) => (Math.abs(x + 0.5 - 22) > 10.6 - (y - 10) * 0.24 ? null : y < 13 ? CREAM[5] : CREAM[x < 18 ? 4 : x > 28 ? 2 : 3])));
  layer(image, (one) => {
    // Une touffe qui déborde, et des lianes de longueurs inégales.
    foliage(one, [[12, 9, 6, 5], [32, 9, 6, 5], [22, 6.6, 9, 4.6], ...[[9, 34], [15, 24], [29, 27], [35, 42]].flatMap(([x, end]) => Array.from({ length: Math.ceil((end - 12) / 4) }, (_, i) => [x + Math.sin(i + x) * 1.2, 13 + i * 4, 3.4 - i * 0.12, 3]))], GREEN, 4, { gap: 2.4 });
  }, GREEN[0]);
  return image;
};

// ── Papiers peints et sols : des carreaux à répéter ──────────────────────────
const tile = (paint) => () => cover(new Raster(32, 32), 0, 0, 32, 32, paint);
const mod = (value, by) => ((value % by) + by) % by;
const planks = (x, y) => { const row = y >> 3; const seam = mod(x + row * 11, 32) === 0 || y % 8 === 7; return seam ? '#8a5a3c' : y % 8 === 0 ? '#d9a36c' : valueNoise(x / 6, y / 1.4 + row * 7, 3) > 0.3 ? '#b87c50' : '#c68a5a'; };
export const WALLPAPERS = {
  wall_stripes: ['Papier peint rayé', tile((x) => (x % 16 < 8 ? (x % 16 === 0 || x % 16 === 7 ? '#8cc3ae' : '#a8d8c4') : '#f3f0dc'))],
  wall_stars: ['Papier peint étoilé', tile((x, y) => { const [i, j] = [x >> 4, y >> 4]; const [u, v] = [Math.abs((x % 16) - 8), Math.abs((y % 16) - 8)]; const big = (i + j) % 2; return u + v < (big ? 4 : 2) && Math.min(u, v) < (big ? 2 : 1) ? '#ffe48d' : (x * 7 + y * 13) % 61 === 0 ? '#8f8fd0' : '#3f4486'; })],
  wall_bricks: ['Mur de briques', tile((x, y) => { const row = y >> 3; const u = mod(x + (row % 2) * 8, 16); return y % 8 === 7 || u === 15 ? '#e6cfb2' : y % 8 === 0 || u === 0 ? '#dd8a6a' : hash((x + (row % 2) * 8) >> 4, row, 6) > 0.5 ? '#c86d53' : '#b95f4a'; })],
  wall_planks: ['Lambris de bois', tile((x, y) => (x % 8 === 7 ? '#7d5136' : x % 8 === 0 ? '#d8a874' : valueNoise(x / 1.4, y / 7, 5) > 0.3 ? '#b9855a' : '#c79465'))],
  wall_pokeball: ['Papier peint Poké Ball', tile((x, y) => { if (((x >> 4) + (y >> 4)) % 2) return '#fbe6c4'; const [u, v] = [(x % 16) - 7.5, (y % 16) - 7.5]; const d = Math.hypot(u, v); return d > 5.6 ? '#fbe6c4' : d < 1.4 ? '#ffffff' : Math.abs(v) < 1 || d < 2.4 ? '#6b4a58' : v < 0 ? '#e8737a' : '#ffffff'; })],
};
export const FLOORS = {
  floor_chess: ['Damier noir et blanc', tile((x, y) => (((x >> 4) + (y >> 4)) % 2 ? (x % 16 === 0 || y % 16 === 0 ? '#6a6480' : '#4a4560') : x % 16 === 0 || y % 16 === 0 ? '#ffffff' : '#ece8e2'))],
  floor_stone: ['Dalles de pierre', tile((x, y) => { const row = y >> 4; const u = mod(x + row * 8, 16); return y % 16 === 15 || u === 15 ? '#77738a' : y % 16 === 0 || u === 0 ? '#c9c8d3' : valueNoise(x / 3, y / 3, 8) > 0.3 ? '#a09fb1' : '#adacbc'; })],
  floor_tatami: ['Tatami', tile((x, y) => (y % 32 < 2 || x % 32 === 0 ? '#5f7f4a' : (x + (y >> 1)) % 4 === 0 ? '#c3c27c' : y % 2 ? '#d9d592' : '#cfcb86'))],
  floor_grass: ['Tapis de gazon', tile((x, y) => { const n = hash(x, y, 5); return (x * 5 + y * 11) % 97 === 0 ? '#fff3b0' : n > 0.82 ? '#a5dc6a' : n < 0.2 ? '#57a24a' : '#76bf55'; })],
  floor_herringbone: ['Parquet à chevrons', tile((x, y) => { const v = (x >> 3) % 2 ? y + (x % 8) : y - (x % 8) + 8; const k = mod(v, 8); return k === 7 || x % 8 === 7 ? '#8a5836' : k === 0 ? '#e6bb80' : mod(v >> 3, 2) ? '#c58e58' : '#d29c64'; })],
};

const w = (id, name, price, parts, box, more = {}) => ({ id, name, price, parts, box, room: 'house', ...more });
const tints = (id, name, price, make, box, more, list) => list.map(([suffix, label, ...args]) => w(`${id}_${suffix}`, `${name} ${label}`, price, make(...args), box, more));
/** Ce qui est dessiné à plat : un tapis, un cadre, un papier peint. */
const drawn = (id, name, price, draw, more) => ({ id, name, price, draw, room: 'house', ...more });
const RUG = { flat: true };
const WALL = { mount: 'wall' };

export const HOME = [
  ...tints('armchair', 'Fauteuil', 35, armchair, [40, 26], { deep: 1.2, turns: 20, use: { action: 'nap', types: ['Normal'], spots: [{ x: 0, z: 18 }] } }, [['red', 'rouge', RED], ['green', 'vert', TEAL], ['violet', 'violet', VIOLET]]),
  ...tints('chair', 'Chaise', 14, diningChair, [20, 14], { deep: 1.2, turns: 14, use: { action: 'sit', spots: [{ x: 0, z: 15 }] } }, [['red', 'rouge', RED], ['blue', 'bleue', BLUE], ['gold', 'jaune', GOLD]]),
  w('table_round', 'Table ronde', 30, roundTable(false), [44, 22], { use: { action: 'eat' } }),
  w('table_cloth', 'Table nappée', 38, roundTable(true), [46, 24], { use: { action: 'eat' } }),
  w('table_low', 'Table basse', 24, coffee, [56, 22], { deep: 1.4 }),
  w('desk', 'Bureau', 45, desk, [58, 22], { deep: 1.35, glow: 56, lamps: [{ x: -14, y: -36 }], use: { action: 'admire', types: ['Psy', 'Normal'] } }),
  w('dresser_oak', 'Commode en bois', 40, dresser(OAK, DARK), [44, 18], { deep: 1.45 }),
  w('dresser_blue', 'Commode bleue', 40, dresser(BLUE, PALE), [44, 18], { deep: 1.45 }),
  w('wardrobe', 'Armoire fleurie', 60, wardrobe, [46, 20], { deep: 1.35, use: { action: 'hide', types: ['Spectre', 'Ténèbres'] } }),
  w('stove', 'Cuisinière', 65, stove, [38, 24], { deep: 1.2, glow: 48, lamps: [{ x: 0, y: -14 }], use: { action: 'warm', types: ['Feu', 'Normal'] } }),
  w('fridge_mint', 'Réfrigérateur menthe', 60, fridge(TEAL), [34, 20], { deep: 1.3, use: { action: 'snack', types: ['Glace', 'Normal'] } }),
  w('fridge_pink', 'Réfrigérateur rose', 60, fridge(PINK), [34, 20], { deep: 1.3, use: { action: 'snack', types: ['Glace', 'Fée'] } }),
  w('sink', 'Évier', 45, sink, [52, 22], { deep: 1.3, use: { action: 'admire', types: ['Eau'] } }),
  w('bathtub', 'Baignoire', 85, tub, [64, 26], { deep: 1.15, use: { action: 'nap', types: ['Eau'], spots: [{ x: -4, y: 1, z: 20 }] } }),
  w('aquarium', 'Aquarium', 95, aquarium, [50, 18], { deep: 1.45, frames: 4, fps: 3, glow: 60, light: "cool", lamps: [{ x: 0, y: -28 }], use: { action: 'admire', types: ['Eau', 'Psy'] } }),
  w('television', 'Télévision', 80, tv, [40, 18], { deep: 1.35, glow: 54, light: "cool", lamps: [{ x: -4, y: -18 }], use: { action: 'admire', types: ['Électrik', 'Normal'] } }),
  w('piano', 'Piano droit', 140, piano, [60, 26], { deep: 1.35, use: { action: 'dance', types: ['Fée', 'Normal'] } }),
  w('guitar', 'Guitare', 45, guitar, [22, 14], { use: { action: 'dance', types: ['Roche', 'Électrik'] } }),
  w('gramophone', 'Gramophone', 70, gramophone, [26, 18], { deep: 1.2, use: { action: 'dance', types: ['Fée', 'Psy'] } }),
  w('telescope', 'Télescope', 75, telescope, [30, 18], { use: { action: 'admire', types: ['Psy', 'Dragon'] } }),
  w('easel', 'Chevalet', 40, easel, [30, 16], { use: { action: 'admire', types: ['Fée', 'Plante'] } }),
  ...tints('cushion', 'Coussin', 16, cushion, [32, 16], { deep: 1.1, use: { action: 'nap', spots: [{ x: 0, z: 9 }] } }, [['red', 'à pois', RED, (x, z) => Math.hypot(((x + 40) % 10) - 5, ((z + 40) % 13) - 6.5) < 2.4], ['blue', 'étoilé', BLUE, (x, z) => starAt(9, 4)(x, z * 0.9) < 0], ['gold', 'soleil', GOLD, (x, z) => Math.abs(Math.hypot(x, z) - 7) < 1.2 || Math.hypot(x, z) < 3], ['violet', 'lune', VIOLET, (x, z) => Math.hypot(x, z) < 8 && Math.hypot(x - 4, z + 2) > 7]]),
  ...tints('bedlamp', 'Lampe de chevet', 22, tableLamp, [20, 12], { deep: 1.15, glow: 72, lamps: [{ x: 0, y: -27 }] }, [['blue', 'bleue', BLUE, CREAM], ['red', 'rouge', RED, CREAM], ['violet', 'violette', VIOLET, PINK]]),
  ...tints('vase', 'Vase', 16, vase, [16, 8], { use: { action: 'sniff', types: ['Plante', 'Fée'] } }, [['blue', 'bleu', BLUE, PINK], ['red', 'rouge', RED, GOLD], ['violet', 'violet', VIOLET, BLUE]]),
  w('toy_chest', 'Coffre à jouets', 45, toyChest, [42, 20], { deep: 1.25, use: { action: 'dance', types: ['Normal', 'Fée'] } }),
  w('toy_blocks', 'Cubes de couleur', 12, blocks, [34, 14], { use: { action: 'dance', types: ['Normal', 'Combat'] } }),
  w('toy_train', 'Petit train', 30, train, [54, 12], { deep: 1.4, use: { action: 'admire', types: ['Acier', 'Normal'] } }),
  w('coat_rack', 'Portemanteau', 26, coatRack, [20, 12]),
  w('umbrella_stand', 'Porte-parapluies', 20, umbrellas, [16, 10]),
  w('book_pile', 'Pile de livres', 14, books, [26, 14], { deep: 1.2, use: { action: 'admire', types: ['Psy'] } }),
  w('candelabra', 'Chandelier', 30, candles, [18, 8], { glow: 70, lamps: [{ x: 0, y: -36 }], use: { action: 'admire', types: ['Spectre', 'Feu'] } }),
  drawn('rug_star', 'Tapis étoile', 22, rug(100, 100, starAt(48, 27), (u, v, d) => (d < -9 && d > -13 ? { colors: CREAM, by: 1 } : { colors: GOLD, by: d < -13 ? 0.8 : 0 })), RUG),
  drawn('rug_heart', 'Tapis cœur', 22, rug(100, 92, heart(38), (u, v, d) => (heart(27)(u, v) < 0 ? { colors: PINK, by: 1 } : { colors: RED, by: 0 })), RUG),
  drawn('rug_cloud', 'Tapis nuage', 20, rug(96, 76, cloud, (u, v, d) => ({ colors: BLUE, by: d < -8 ? 2 : 1 })), RUG),
  drawn('rug_leaf', 'Tapis feuille', 20, rug(88, 88, leaf, (u, v) => (Math.abs(u - v) < 2 || (Math.abs((((u + v) * 0.7 - Math.abs(u - v) * 0.7 + 200) % 14) - 7) < 1.1) ? { colors: GREEN, by: 2 } : { colors: GREEN, by: 0 })), RUG),
  drawn('rug_ball', 'Tapis Poké Ball', 26, rug(100, 100, (u, v) => Math.hypot(u, v) - 48, (u, v) => { const d = Math.hypot(u, v); return d < 8 ? { colors: CREAM, by: 1.4 } : d < 14 || Math.abs(v) < 4 ? { colors: NIGHT, by: -1.4 } : v < 0 ? { colors: RED, by: 0 } : { colors: CREAM, by: 0.8 }; }), RUG),
  drawn('picture_sea', 'Tableau de la mer', 18, framed(44, 32, GOLD, sea), WALL),
  drawn('picture_woods', 'Tableau de la forêt', 18, framed(44, 32, OAK, woods), WALL),
  drawn('picture_ball', 'Tableau Poké Ball', 18, framed(32, 32, BLUE, ballArt), WALL),
  drawn('wall_map', 'Carte au trésor', 24, framed(52, 36, DARK, map), WALL),
  drawn('wall_mirror', 'Miroir doré', 30, mirror, WALL),
  drawn('wall_shelf', 'Étagère murale', 26, wallShelf, WALL),
  drawn('sconce_red', 'Applique rouge', 22, sconce(RED), { ...WALL, glow: 64 }),
  drawn('sconce_blue', 'Applique bleue', 22, sconce(BLUE), { ...WALL, glow: 64 }),
  drawn('wall_pennants', 'Fanions en guirlande', 18, pennants, WALL),
  drawn('wall_ivy', 'Plante suspendue', 18, ivyShelf, WALL),
  ...Object.entries(WALLPAPERS).map(([id, [name, draw]]) => drawn(id, name, 45, draw, { mount: 'wallpaper' })),
  ...Object.entries(FLOORS).map(([id, [name, draw]]) => drawn(id, name, 45, draw, { mount: 'floor' })),
];
