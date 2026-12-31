// L'intérieur : les meubles à tiroirs et à portes, les bibelots, et ce qui s'accroche aux murs, tous sculptés avec leur relief.
import { clamp, mix, Raster, TAU, valueNoise } from './kit.mjs';
import { ramp } from './art.mjs';
import { ART } from './pictures.mjs';
import { blossoms, BLUE, CREAM, DARK, FLAME, flip, GOLD, grain, GREEN, IRON, OAK, PINK, post, RED, ROOF, TEAL, wood } from './gifts.mjs';
import { ball, both, box, cone, cut, egg, hoop, join, stick, torus, turn } from './solid.mjs';
import { paw, placed } from './beasts.mjs';

const VIOLET = ramp('#2f1a55 #54308a #7d4fc0 #a57de0 #c9acf4 #e6d6ff #faf5ff');
const CLAY = ramp('#4a1f1c #84402c #b4623c #d5834f #ecaa73 #f9cf9f #ffeacb');
const WATER = ramp('#1f5f9c #2f82c0 #46a3d8 #74c4ea #b2e4f6 #f2fcff');
const NIGHT = ramp('#15121f #262234 #3a354c #565069 #7d7890 #b3b0c0 #e8e6ee');
const WICKER = ramp('#4a2618 #7d4a26 #aa7036 #cd9549 #e6b96b #f6d999 #fff0cb');
const at = (n, make) => Array.from({ length: n }, (_, i) => make(i));
const leafy = (x, y, z, n = [0, 0.4, 0]) => valueNoise((x + z * 0.5) / 1.9, (y - z * 0.5) / 1.6, 3) * 0.95 + n[1] * 1.1 - 0.1 - Math.max(0, n[0]) * 0.8;
const bush = (form, base = 2.3) => ({ form: (x, y, z) => form(x, y, z) - valueNoise(x / 3 + z / 4, y / 3 - z / 4, 7) * 0.8, colors: GREEN, base, seam: 1.2, paint: leafy });
const cloth = (x, y, z) => valueNoise(x / 6 + y / 5, z / 6 + y / 7, 3) * 0.6;
export const feet = (x, z, h = 5, colors = OAK) => ({ form: flip(join(egg([x, h * 0.45, z], [2.8, h * 0.6, 2.8]), egg([x, h * 0.45, -z], [2.8, h * 0.6, 2.8]))), colors, base: 2.6 });
/** Une façade en relief : chaque panneau `[x, y, demi-largeur, demi-hauteur]` ressort, avec sa moulure creuse. */
export const panels = (list, z, colors, base = 2.7) => ({
  form: join(...list.map(([x, y, w, h]) => box([x, y, z], [w, h, 1.7], 1.4))), colors, base, seam: 0.7,
  paint: (px, py, pz) => { const one = list.find(([x, y, w, h]) => Math.abs(px - x) <= w + 0.6 && Math.abs(py - y) <= h + 0.6); if (!one) return 0; const [x, y, w, h] = one; const edge = Math.min(w - Math.abs(px - x), h - Math.abs(py - y)); return edge > 1.9 && edge < 2.9 && h > 4 ? (px < x - w + 3 || py > y + h - 3 ? -1.5 : 1) : wood(px, py, pz) * 0.9; },
});
export const knobs = (list, z, r = 1.5) => ({ form: join(...list.map(([x, y]) => ball([x, y, z], r))), colors: GOLD, base: 3, seam: 0.8 });

// ── Rangements ───────────────────────────────────────────────────────────────
export const dresser = (colors, top) => () => [
  feet(17, 7, 5),
  { form: box([0, 18, 0], [21, 14, 10], 1.2), colors, base: 1.8, seam: 1, paint: wood },
  { form: box([0, 5.4, 0.4], [22, 1.5, 10.8], 1), colors, base: 2.4, seam: 1 },
  panels([[-10, 25.4, 9, 4], [10, 25.4, 9, 4], [0, 16.6, 19, 4], [0, 9.6, 19, 2.6]], 10.2, colors, 2.6),
  knobs([[-10, 25.4], [10, 25.4], [-9, 16.6], [9, 16.6], [-9, 9.6], [9, 9.6]], 12.6),
  { form: join(box([0, 32.6, 0], [22.8, 1.1, 11.4], 0.8), box([0, 34, 0], [23.8, 1, 12.2], 0.9)), colors: top, base: 2.7, seam: 1, paint: wood },
  // Un napperon, un bouquet, un portrait dans son cadre.
  { form: (x, y, z) => Math.max(Math.hypot(x + 11, z - 1) - 7 - Math.cos(Math.atan2(z - 1, x + 11) * 9) * 0.7, Math.abs(y - 35.3) - 0.4), colors: CREAM, base: 2.6, seam: 0.6 },
  { form: join(egg([-11, 39, 1], [3.7, 4, 3.7]), cone([-11, 41, 1], 3.4, 2, 2.8)), colors: BLUE, base: 2.6, seam: 1, paint: (x, y) => (Math.abs(y - 39) < 0.8 ? { colors: CREAM, by: 1 } : 0) },
  bush(join(ball([-14, 46, 1], 2.4), ball([-8, 46, 1], 2.4))),
  ...blossoms([[-15, 49, 2, PINK, 2.7], [-11, 51.6, 1, CREAM, 2.8], [-7, 49, 2, GOLD, 2.7], [-11, 47.4, 4, RED, 2.5]]),
  { form: turn(box([11, 41, -1], [5.6, 6.4, 1.2], 0.6), 0.2, [1, 2], [11, 35, -1]), colors: GOLD, base: 2.5, seam: 1, paint: (x, y, z, n) => (n[2] > 0.6 && Math.max(Math.abs(x - 11) - 3.9, Math.abs(y - 41) - 4.7) < 0 ? (Math.hypot(x - 11, y - 41) < 2.4 ? { colors: OAK, by: 2 } : Math.hypot((x - 11) / 1.4, y - 37) < 2.4 ? { colors: RED, by: 1 } : { colors: BLUE, by: 1.4 }) : 0) },
];
export const wardrobe = () => [
  feet(18, 7, 5),
  { form: box([0, 34, 0], [22, 30, 11], 1), colors: OAK, base: 1.8, seam: 1, paint: wood },
  { form: join(box([0, 6, 0.4], [23.4, 2, 12], 1.2), flip(stick([22, 8, 11], [22, 62, 11], 1.7))), colors: OAK, base: 2.4, seam: 1, paint: post },
  panels([[-10, 39, 9.2, 20], [10, 39, 9.2, 20], [-10, 12.6, 9.2, 4.2], [10, 12.6, 9.2, 4.2]], 11.2, OAK, 2.5),
  // Une fleur peinte sur chaque porte, avec ses feuilles.
  ...[-10, 10].flatMap((x) => [
    { form: join(egg([x - 3.4, 33, 13], [3, 1.4, 0.7]), egg([x + 3.4, 36, 13], [3, 1.4, 0.7]), stick([x, 29, 13], [x, 42, 13], 0.6)), colors: GREEN, base: 2.8, seam: 0.6 },
    { form: join(...at(5, (i) => ball([x + Math.sin((i / 5) * TAU) * 2.7, 44 + Math.cos((i / 5) * TAU) * 2.7, 12.6], 1.9))), colors: RED, base: 2.8, seam: 0.6 },
    { form: ball([x, 44, 13.4], 1.6), colors: GOLD, base: 3, seam: 0.6 },
  ]),
  knobs([[-2.6, 38], [2.6, 38], [-10, 12.6], [10, 12.6]], 13.6),
  { form: join(box([0, 65, 0], [23.6, 1.2, 12.6], 0.8), box([0, 67.4, 0], [25.4, 1.4, 14], 1)), colors: OAK, base: 2.6, seam: 1, paint: wood },
  { form: both((x, y, z) => (Math.hypot(x / 17, (y - 68) / 9) - 1) * 9, box([0, 73, 12.4], [18, 6, 1.6], 1)), colors: OAK, base: 2.8, seam: 1, paint: (x, y) => (Math.hypot(x / 17, (y - 68) / 9) > 0.8 ? 1 : 0) },
  { form: join(ball([-1.5, 73.4, 14], 1.9), ball([1.5, 73.4, 14], 1.9), stick([0, 72.4, 14], [0, 71, 14], 1.5, 0.6)), colors: RED, base: 2.8, seam: 0.8 },
  // Une valise et un chapeau, posés dessus.
  { form: box([8, 73, -4], [11, 4, 6], 1.6), colors: BLUE, base: 2.3, seam: 1, paint: (x) => (Math.abs(Math.abs(x - 8) - 6) < 1.3 ? { colors: OAK, by: 0.6 } : 0) },
  { form: join(cone([-13, 69, -4], 1.4, 7.6), egg([-13, 70.6, -4], [4.8, 4.4, 4.8])), colors: WICKER, base: 2.6, seam: 1, paint: (x, y) => (y > 70.4 && y < 72 ? { colors: RED, by: 0.6 } : 0) },
];

// ── Cuisine ──────────────────────────────────────────────────────────────────
export const fridge = (colors) => () => [
  { form: flip(join(egg([11, 1.6, 7], [2.6, 2, 2.6]), egg([11, 1.6, -7], [2.6, 2, 2.6]))), colors: IRON, base: 2.6 },
  { form: box([0, 32, -1], [16, 30, 11], 5), colors, base: 1.8, seam: 1 },
  // Deux portes bombées, un joint sombre entre elles.
  { form: join(box([0, 50.6, 9], [15.4, 10, 4.4], 3.6), box([0, 21.6, 9], [15.4, 17, 4.4], 3.6)), colors, base: 2.5, seam: 0.8 },
  { form: join(stick([-10.6, 45, 15], [-10.6, 53, 15], 1.4), stick([-10.6, 27, 15], [-10.6, 36, 15], 1.4)), colors: IRON, base: 3.4, seam: 1 },
  { form: box([4, 53, 13.2], [5, 1.3, 0.8], 0.5), colors: IRON, base: 3.4, seam: 0.8 },
  // Un dessin d'enfant et ses aimants.
  { form: turn(box([4, 24, 13.6], [5.4, 6.2, 0.5], 0.2), 0.08, [0, 1], [4, 24, 13.6]), colors: CREAM, base: 3.2, seam: 0.8, paint: (x, y) => (Math.hypot(x - 6.4, y - 27) < 1.7 ? { colors: GOLD, by: 0.6 } : y < 21.6 ? { colors: GREEN, by: 0.6 } : Math.max(Math.abs(x - 2.6) - 1.8, Math.abs(y - 22.6) - 1.8) < 0 ? { colors: RED, by: 0.4 } : 0) },
  { form: join(ball([4, 30.4, 14.2], 1.2), ball([-4, 17, 13.8], 1.5)), colors: RED, base: 3, seam: 0.6 },
  { form: ball([-1, 13, 13.8], 1.4), colors: GOLD, base: 3, seam: 0.6 },
  // La corbeille de fruits.
  { form: cut(cone([2, 61.6, -1], 5, 5.4, 7.4), cone([2, 63.4, -1], 6, 5.4, 6.4)), colors: WICKER, base: 2.4, seam: 1, paint: (x, y, z) => ((Math.floor(Math.atan2(z, x - 2) * 5) + Math.floor(y)) % 2 ? 0.8 : -0.7) },
  { form: join(ball([-0.6, 68, 0], 3.2), ball([5, 68, -1], 3.2)), colors: RED, base: 2.7, seam: 1 },
  { form: join(ball([2, 69.4, -4], 3.2)), colors: GREEN, base: 3, seam: 1 },
];
export const stove = () => [
  { form: flip(join(egg([14, 1.6, 8], [2.6, 2, 2.6]), egg([14, 1.6, -8], [2.6, 2, 2.6]))), colors: IRON, base: 2.4 },
  { form: box([0, 16, 0], [18, 14, 12.4], 1.6), colors: CREAM, base: 1.9, seam: 1 },
  // La porte du four, sa vitre qui rougeoie, sa barre.
  { form: cut(box([0, 12.4, 12], [15.4, 9, 2.4], 1.8), box([0, 11.4, 15], [10.6, 5.6, 2.4], 1)), colors: CREAM, base: 2.7, seam: 0.8 },
  { form: box([0, 11.4, 12], [10.6, 5.6, 1], 0.6), colors: FLAME, base: 2.6, seam: 0.6, paint: (x, y) => (Math.floor(y + 0.4) % 3 === 0 ? -1.6 : 1.2 - Math.abs(x) * 0.16) },
  { form: join(stick([-11, 20.4, 17], [11, 20.4, 17], 1.3), flip(stick([11, 20.4, 13], [11, 20.4, 17], 1))), colors: IRON, base: 3.4, seam: 1 },
  { form: join(...[-12, -4, 4, 12].map((x) => egg([x, 26, 13.4], [2, 2, 1.8]))), colors: RED, base: 2.8, seam: 0.8, paint: (x, y) => (y > 26 && Math.abs(((x + 44) % 8)) < 0.7 ? { colors: CREAM, by: 1 } : 0) },
  { form: box([0, 30.6, 0], [19, 1.2, 13.4], 0.9), colors: NIGHT, base: 2.2, seam: 1 },
  { form: join(...[[-9, 5], [9, 5], [-9, -5], [9, -5]].map(([x, z]) => torus([x, 32, z], 4, 0.9))), colors: IRON, base: 2.4, seam: 0.8 },
  { form: box([0, 38, -12.6], [18.4, 6.6, 1.8], 1.4), colors: CREAM, base: 2.7, seam: 1, paint: (x, y, z, n) => (n[2] > 0.6 && Math.hypot(x, y - 39) < 3 ? (Math.hypot(x, y - 39) < 2.2 ? { colors: IRON, by: Math.abs(x) < 0.6 && y > 39 ? -2 : 2.6 } : { colors: GOLD, by: 0 }) : 0) },
  // La marmite fume, la bouilloire attend.
  { form: join(cone([-9, 33, 4], 7, 6, 6.6), stick([-17.4, 38, 4], [-0.6, 38, 4], 1.2)), colors: RED, base: 2.4, seam: 1, paint: (x, y) => (y > 38.6 ? 1 : 0) },
  { form: join(egg([-9, 40, 4], [6.2, 2.6, 6.2]), ball([-9, 43.4, 4], 1.6)), colors: GOLD, base: 2.6, seam: 1 },
  { form: join(egg([9, 37, -3], [5.4, 4.8, 5.4]), stick([13, 36.6, -2], [17.6, 41, -1], 1.4, 0.9), both(hoop([9, 40, -3], 4.2, 0.9), (x, y) => 40 - y), ball([9, 42, -3], 1.3)), colors: TEAL, base: 2.6, seam: 1 },
];
export const sink = () => [
  { form: box([0, 14, 0], [24, 13, 12], 1), colors: TEAL, base: 1.8, seam: 1 },
  { form: box([0, 2.4, -1], [23, 2.4, 12], 0.6), colors: NIGHT, base: 1.4 },
  panels([[-16, 15, 6.8, 9.6], [0, 15, 7.4, 9.6], [16, 15, 6.8, 9.6]], 12.2, TEAL, 2.6),
  knobs([[-11, 21], [-4.4, 21], [11, 21]], 14.6),
  { form: cut(box([0, 29.4, 0], [25.8, 2, 13.8], 1.2), box([-6, 32, 1], [11, 6, 8], 2)), colors: CREAM, base: 2.6, seam: 1, paint: (x, y, z) => cloth(x * 1.4, y, z) * 0.7 },
  { form: box([-6, 27, 1], [11.4, 0.6, 8.4]), colors: WATER, base: 1.8, seam: 0.6, paint: (x, y, z) => (Math.sin(Math.hypot(x + 6, z + 3) * 1.4) > 0.7 ? 1.4 : 0) },
  ...at(5, (i) => ({ form: ball([-13 + ((i * 5) % 15), 28.4, 2 + ((i * 3) % 6)], 1.9 + (i % 2) * 0.7), colors: CREAM, base: 3.8, seam: 0.8 })),
  { form: join(stick([-6, 31, -10], [-6, 40, -10], 1.6), both(hoop([0, 0, 0], 4, 1.4), () => 9), turn(both(hoop([-10, 40, -10], 4, 1.4), (x, y) => 40 - y), Math.PI / 2, [0, 2], [-6, 40, -10]), stick([-6, 40, -2], [-6, 38, -2], 1.4)), colors: IRON, base: 3.4, seam: 1 },
  { form: join(ball([-11, 32.6, -10], 1.8), ball([-1, 32.6, -10], 1.8)), colors: GOLD, base: 2.8, seam: 1 },
  // Une pile d'assiettes, et une tasse retournée.
  ...at(4, (i) => ({ form: cone([15, 31.4 + i * 1.5, -3], 1.2, 5.6 - (i % 2) * 0.5, 6.4 - (i % 2) * 0.5), colors: i % 2 ? BLUE : CREAM, base: 2.9, seam: 0.8 })),
  { form: join(cone([19, 31.4, 7], 4.6, 3.2, 2.6), hoop([22.4, 33.6, 7], 1.7, 0.7)), colors: PINK, base: 2.8, seam: 1 },
];

// ── Sièges, plantes et lumières ──────────────────────────────────────────────
export const stool = () => [
  { form: join(...at(4, (i) => { const a = ((i + 0.5) / 4) * TAU; return stick([Math.cos(a) * 14, 0, Math.sin(a) * 10], [Math.cos(a) * 12, 8, Math.sin(a) * 9], 1.8, 2.6); })), colors: OAK, base: 2.6, paint: post },
  { form: (x, y, z) => { const a = Math.atan2(z, x); return egg([0, 16, 0], [20 - Math.abs(Math.cos(a * 6)) * -1, 11, 16])(x, y, z) + (1 - Math.abs(Math.cos(a * 6)) ** 0.5) * 1.1; }, colors: PINK, base: 2.4, seam: 1, paint: (x, y, z) => (Math.abs(Math.cos(Math.atan2(z, x) * 6)) < 0.14 ? -1.6 : cloth(x, y, z)) },
  { form: (x, y, z) => Math.hypot((Math.hypot(x / 19.6, z / 15.6) - 1) * 16, y - 12) - 1.5, colors: GOLD, base: 2.6, seam: 1, paint: (x, y, z) => (Math.floor(Math.atan2(z, x) * 14) % 2 ? 0.8 : -0.7) },
  { form: egg([0, 26.6, 0], [2.8, 1.6, 2.4]), colors: GOLD, base: 2.8, seam: 1 },
];
const oval = (rx, rz, k = 1) => (x, z) => (Math.hypot(x / rx, z / rz) - 1) * Math.min(rx, rz) * k;
export const basket = () => [
  { form: (x, y, z) => { const t = clamp(y / 17, 0, 1); const wall = oval(27 + t * 5, 17 + t * 3.4)(x, z); const inside = oval(24 + t * 5, 14 + t * 3.4)(x, z); return Math.max(wall, y - 17 + Math.max(0, z - 6) * 0.3, -Math.max(inside, 3 - y)) * 0.8; }, colors: WICKER, base: 2.1, paint: (x, y, z) => { const k = Math.floor((Math.atan2(z, x) + 4) * 13); const row = Math.floor(y / 2.7); return (k + row) % 2 ? 0.9 : ((y % 2.7) + 2.7) % 2.7 < 0.7 ? -1.6 : -0.5; } },
  { form: (x, y, z) => { const lip = 17 - Math.max(0, z - 6) * 0.3; return (Math.hypot(oval(30.6, 19)(x, z), y - lip) - 2.3) * 0.8; }, colors: WICKER, base: 2.7, seam: 1, paint: (x, y, z) => (Math.sin(Math.atan2(z, x) * 26 + y * 1.6) > 0.1 ? 0.8 : -1) },
  { form: (x, y, z) => egg([0, 8, 0], [27, 6.4, 16])(x, y, z) + Math.exp(-((x + 2) ** 2 + z * z) / 90) * 3, colors: VIOLET, base: 2.5, seam: 1, paint: (x, y, z) => cloth(x, y, z) + (Math.abs(Math.sin((Math.atan2(z, x + 2)) * 4)) < 0.12 && Math.hypot(x + 2, z) < 13 ? -1 : 0) },
  // Un plaid à carreaux jeté sur le bord.
  { form: (x, y, z) => { const lip = 17 - Math.max(0, z - 6) * 0.3; const over = Math.abs(Math.max(oval(31, 19.4)(x, z), y - lip - 2.4) - 0.8) - 0.9; const fall = Math.max(Math.abs(x - 14) - 9, 5 - y + Math.sin(x) * 0.5, -z + 4); return Math.max(over, fall) * 0.7; }, colors: RED, base: 2.6, seam: 1, paint: (x, y, z) => ((Math.floor(x / 3) + Math.floor((y - z) / 3)) % 2 ? { colors: CREAM, by: 0.7 } : 0) },
  { form: turn(box([-15, 18.6, -4], [6.4, 4.6, 2.8], 2.6), 0.24, [0, 1], [-15, 18, -4]), colors: CREAM, base: 2.7, seam: 1, paint: (x, y) => (Math.hypot(x + 15, y - 18.6) < 2 ? { colors: PINK, by: 0.6 } : 0) },
];
export const plant = () => [
  { form: cut(cone([0, 0, 0], 15, 7.4, 10), cone([0, 12, 0], 6, 8.6, 9)), colors: CLAY, base: 2.2, paint: (x, y, z) => (Math.abs(y - 6.6) < 1.8 ? (Math.floor(Math.atan2(z, x) * 5 + y * 0.2) % 2 ? { colors: CREAM, by: 0.8 } : 0) : 0) },
  { form: torus([0, 15, 0], 9.6, 1.7), colors: CLAY, base: 2.8, seam: 1 },
  { form: cone([0, 12, 0], 1.6, 8.8), colors: DARK, base: 1.2, seam: 0.8, paint: (x, y, z) => grain(x, y, z, 1.4, 3) * 1.6 },
  { form: join(stick([0, 12, 0], [-1, 34, 0], 1.6, 1.2), stick([-0.6, 24, 0], [-8, 38, 2], 1, 0.7), stick([-0.6, 27, 0], [8, 42, 1], 1, 0.7)), colors: OAK, base: 2.2, seam: 1, paint: post },
  // De larges feuilles, chacune avec sa nervure.
  ...at(13, (i) => { const [a, h, r] = [i * 2.4, 27 + i * 2.5, 13 - i * 0.62]; const [x, z] = [Math.cos(a) * r, Math.sin(a) * r * 0.8]; const lean = Math.cos(a) * 0.55; return { form: turn(turn(egg([x, h, z], [7.4, 1.3, 4.6]), -lean * 0.9, [0, 1], [x, h, z]), -a, [0, 2], [x, h, z]), colors: GREEN, base: 2.5 + (i % 3) * 0.25, seam: 1, paint: (px, py, pz) => (Math.abs((px - x) * Math.sin(a) - (pz - z) * Math.cos(a)) < 0.6 ? 1.1 : 0) }; }),
];
export const lamp = () => [
  { form: join(cone([0, 0, 0], 2.4, 11, 9.4), cone([0, 2.4, 0], 3, 6, 2.6), stick([0, 4, 0], [0, 50, 0], 2), torus([0, 14, 0], 2.2, 1.5), torus([0, 40, 0], 2, 1.3)), colors: OAK, base: 2.6, paint: post },
  { form: (x, y, z) => { const r = Math.hypot(x, z); const t = clamp((y - 48) / 25, 0, 1); const pleat = Math.abs(Math.sin(Math.atan2(z, x) * 11)) * 0.8; return Math.max(r - (19.6 - t * 9) - pleat, 48 + Math.sin(Math.atan2(z, x) * 11) * 0.6 - y, y - 73) * 0.86; }, colors: GOLD, base: 3.1, seam: 1, paint: (x, y, z, n) => (n[1] > 0.7 ? { colors: CREAM, by: 0.6 } : y < 50.6 || y > 71 ? { colors: RED, by: 0 } : (Math.abs(Math.sin(Math.atan2(z, x) * 11)) < 0.3 ? -0.9 : 0.4) + (Math.abs(y - 58) < 7 && Math.abs(x) < 9 ? 1 : 0)) },
  { form: join(ball([0, 75, 0], 2)), colors: GOLD, base: 2.8, seam: 1 },
  { form: join(stick([8, 49, 13], [8, 41, 13], 0.5), ball([8, 40, 13], 1.5)), colors: GOLD, base: 2.8, seam: 1 },
];
/** Le gros coussin capitonné au cœur brodé. */
export const heartCushion = () => {
  const heart = (x, z) => { const [u, v] = [x / 9, -(z + 0.6) / 9 + 0.12]; return (u * u + v * v - 1) ** 3 - u * u * v ** 3; };
  const seams = (x, z) => { const [p, q] = [((x + z * 1.3 + 90) % 11) - 5.5, ((x - z * 1.3 + 90) % 11) - 5.5]; return Math.min(Math.abs(Math.abs(p) - 5.5), Math.abs(Math.abs(q) - 5.5)); };
  return [
    { form: (x, y, z) => ((Math.abs(x / 24) ** 2.8 + Math.abs((y - 7) / 7.4) ** 2.2 + Math.abs(z / 17) ** 2.8) ** (1 / 2.5) - 1) * 7 + (y > 8 ? Math.exp(-seams(x, z) * 1.3) * 0.9 : 0), colors: VIOLET, base: 2.3, paint: (x, y, z, n) => (Math.abs(y - 6) < 0.9 ? { colors: GOLD, by: 0.4 } : n[1] > 0.4 && seams(x, z) < 0.6 ? -1.3 : cloth(x, y, z)) },
    { form: (x, y, z) => Math.max(Math.sign(heart(x, z)) * Math.abs(heart(x, z)) ** 0.5 * 3, y - 16.4, 11 - y) * 0.6, colors: RED, base: 2.6, seam: 1, paint: (x, y, z) => (Math.hypot(x + 3.4, z + 4) < 1.8 ? 1.6 : 0) },
    { form: flip(join(...[14.4, -14.4].map((z) => ball([20.4, 4.4, z * 0.9], 2.6)))), colors: GOLD, base: 2.7, seam: 1 },
  ];
};

// ── Bibelots ─────────────────────────────────────────────────────────────────
export const gumball = () => {
  const candy = [RED, GOLD, BLUE, GREEN, PINK, VIOLET];
  const [R, H] = [15, 47];
  /** Les bonbons se devinent derrière le verre : chacun sa boule, chacun son éclat. */
  const sweets = at(74, (i) => { const y = 1 - ((i + 0.5) / 74) * 2; const a = i * 2.4; const r = Math.sqrt(1 - y * y); return [Math.cos(a) * r * R, H + y * R, Math.sin(a) * r * R, candy[(i * i * 7 + i * 3 + (i >> 3)) % 6]]; });
  const seen = (x, y, z) => {
    if (Math.hypot(x + 6, y - H - 7) < 2.4 || Math.hypot(x + 8.6, y - H - 1) < 1.2) return '#ffffff';
    if (y > H + 7 + Math.sin(x * 0.5)) return -0.8;
    const [d, one] = sweets.map((sweet) => [Math.hypot(x - sweet[0], y - sweet[1], z - sweet[2]), sweet]).sort((p, q) => p[0] - q[0])[0];
    return { colors: one[3], by: d > 3 ? -1.5 : x < one[0] - 0.3 && y > one[1] + 0.3 && d < 2 ? 1.4 : 0.1 };
  };
  return [
    { form: join(cone([0, 0, 0], 3, 12.6, 11), cone([0, 3, 0], 3, 9, 4.6)), colors: RED, base: 2.4 },
    { form: cone([0, 5, 0], 10, 3.4), colors: IRON, base: 2.8, seam: 1 },
    { form: cone([0, 14, 0], 20, 12.4, 9), colors: RED, base: 2.4, seam: 1, paint: (x, y) => (y < 16 || y > 33.4 ? 1 : 0) },
    { form: join(egg([0, 26, 10], [4.2, 4.2, 1.8]), box([0, 26, 12], [3.2, 0.8, 1], 0.3)), colors: IRON, base: 3.4, seam: 1 },
    { form: box([0, 18.6, 11.4], [3.6, 2.4, 1.4], 0.8), colors: NIGHT, base: 1.6, seam: 1 },
    // Le globe : on voit les bonbons au travers, et le ciel dans le verre.
    { form: ball([0, H, 0], R), colors: ramp('#5b93c0 #7db4d8 #a4d3ea #c6e7f5 #e4f6fc #ffffff'), base: 2.2, seam: 1, paint: seen },
    { form: join(cone([0, 60, 0], 3, 8.4, 7.8), egg([0, 63, 0], [7.2, 3, 7.2]), ball([0, 67, 0], 2.2)), colors: RED, base: 2.6, seam: 1 },
  ];
};
/** Le chat porte-bonheur, une pièce à la patte serrée contre lui : `frame` lève l'autre patte. */
export const luckyCat = (isGold) => (frame) => {
  const [fur, cloak] = isGold ? [GOLD, GOLD] : [CREAM, RED];
  /** Un chat blanc a ses taches : une rousse sur l'œil gauche, une brune sur l'oreille droite. */
  const coat = (x, y, z) => (isGold ? 0 : Math.hypot((x + 9) * 0.9, y - 41, z * 0.5) < 7.6 ? { colors: OAK, by: 1 } : Math.hypot(x - 11, y - 44, z * 0.5) < 6.4 ? { colors: DARK, by: 0.2 } : 0);
  const lift = frame ? 3.4 : 0;
  const ink = { colors: NIGHT, by: -1.6 };
  return [
    { form: join(cone([0, 0, 0], 5, 17, 16), torus([0, 5, 0], 15.4, 1.4)), colors: cloak, base: isGold ? 1.8 : 2.2, paint: (x, y) => (Math.abs(y - 2.4) < 0.7 ? { colors: GOLD, by: 0.8 } : 0) },
    { form: join(egg([0, 15, 0], [13, 12, 11]), flip(egg([8, 7.4, 8], [5, 3.4, 5]))), colors: fur, base: 3.2, seam: 1 },
    { form: egg([0, 34, 1], [14, 11, 11]), colors: fur, base: 3.3, seam: 1.2, paint: (x, y, z) => { if (z < 4) return 0; const u = Math.abs(x); return Math.abs(Math.hypot(u - 5.4, (y - 33.4) * 1.1) - 2.4) < 0.6 && y > 33.6 ? ink : Math.hypot(x, y - 31) < 1 ? { colors: PINK, by: 0 } : Math.abs(Math.hypot(u - 1.6, y - 29.4) - 1.6) < 0.5 && y < 29.4 ? ink : Math.hypot(u - 9, y - 29.6) < 1.7 ? { colors: PINK, by: 0.8 } : coat(x, y, z); } },
    { form: flip((x, y, z) => Math.max((Math.abs(x - 9.4) + (y - 42) * 0.6 - 5.4) * 0.8, Math.abs(z) - 2.4, 40 - y)), colors: fur, base: 2.9, seam: 1, paint: (x, y, z, n) => (n[2] > 0.4 && Math.abs(Math.abs(x) - 9.4) + (y - 42) * 0.6 < 3.1 ? { colors: isGold ? OAK : PINK, by: isGold ? 0 : 0.4 } : coat(x, y, z)) },
    { form: flip(join(stick([12, 33, 8], [19, 34.6, 8], 0.5), stick([12, 31, 8], [19, 30, 8], 0.5))), colors: NIGHT, base: 1.4, seam: 0.6 },
    // Le collier et son grelot, la patte qui salue, la grosse pièce serrée contre lui.
    { form: torus([0, 24, 1], 9.4, 1.7), colors: RED, base: 2.5, seam: 1 },
    { form: ball([0, 22, 11.4], 2.6), colors: GOLD, base: 2.9, seam: 1, paint: (x, y) => (Math.abs(y - 21.4) < 0.5 ? -1.6 : 0) },
    { form: join(stick([13, 18, 4], [17.6, 27, 5], 3.6, 3.8), egg([17.4 - lift * 0.4, 33 + lift, 6.4 + lift * 0.4], [4.8, 5, 4.4]), stick([17.6, 27, 5], [17.4 - lift * 0.4, 33 + lift, 6], 3.8)), colors: fur, base: 2.7, seam: 1 },
    { form: (x, y, z) => Math.max(Math.hypot(x + 6.4, y - 13.4) - 7.6, Math.abs(z - 13.4) - 1.3) - 0.3, colors: GOLD, base: 2.8, seam: 1, paint: (x, y) => (Math.hypot(x + 6.4, y - 13.4) > 6.3 ? 0.9 : paw((x + 6.4) / 5.6, (y - 12.8) / 6) < 0 ? -1.9 : 0) },
    { form: egg([-13, 13, 14.4], [3.4, 3, 2.8]), colors: fur, base: 2.8, seam: 1 },
  ];
};
/** La boîte à musique : une petite souris en tutu tourne sur son plateau de velours. */
export const musicBox = () => [
  feet(17, 8, 4, GOLD),
  { form: cut(box([0, 11, 0], [22, 8, 12], 1.2), box([0, 20, 0], [19.6, 6, 9.6], 0.4)), colors: VIOLET, base: 2.1, seam: 1, paint: (x, y, z, n) => { if (n[2] < 0.6) return 0; const u = ((x + 77) % 11) - 5.5; return Math.hypot(u, y - 10) < 1.2 ? { colors: GOLD, by: 1 } : Math.hypot(Math.abs(u) - 1.6, Math.abs(y - 10) - 1.6) < 1.5 ? { colors: PINK, by: 0.8 } : 0; } },
  { form: join(box([0, 4.4, 0], [23, 1.3, 13], 0.8), flip(join(stick([22, 5, 12], [22, 19, 12], 1.3)))), colors: GOLD, base: 2.5, seam: 1 },
  { form: box([0, 15, 0], [19.6, 1, 9.6]), colors: RED, base: 1.8, seam: 0.8, paint: (x, y, z) => cloth(x * 2, y, z * 2) },
  { form: turn(box([0, 31, -13], [22, 12, 1.8], 1.4), -0.12, [1, 2], [0, 19, -12]), colors: VIOLET, base: 2.5, seam: 1, paint: (x, y, z, n) => { if (n[2] < 0.6) return 0; const e = Math.min(20 - Math.abs(x), 10.4 - Math.abs(y - 31)); return e < 0 ? 0 : e < 1.3 ? { colors: GOLD, by: 0.8 } : (Math.abs(x + y) % 13 < 3 ? { colors: BLUE, by: 2.4 } : { colors: BLUE, by: 1.4 }); } },
  { form: cone([0, 15.6, 1], 1.6, 6.4), colors: GOLD, base: 2.8, seam: 1 },
  // Sur une pointe, les bras en couronne, le tutu qui s'ouvre.
  ...placed([
    { form: join(stick([0, 0, 0], [0.4, 8, 0], 1.1, 1.5), stick([0.8, 8, 1], [4.4, 5, 3.4], 1.5, 1.2), stick([4.4, 5, 3.4], [2, 2.6, 3], 1.2, 0.9)), colors: CREAM, base: 3, seam: 0.8 },
    { form: (x, y, z) => { const r = Math.hypot(x, z); return Math.max(Math.abs(y - 9.4 + r * 0.24 - Math.sin(Math.atan2(z, x) * 9) * r * 0.06) - 1.3, r - 8.6) * 0.7; }, colors: PINK, base: 3, seam: 1, paint: (x, y, z) => (Math.hypot(x, z) > 7.2 ? 1.2 : Math.sin(Math.atan2(z, x) * 9) > 0.5 ? -0.9 : 0) },
    { form: egg([0, 12.4, 0], [2.8, 3.4, 2.4]), colors: PINK, base: 2.6, seam: 0.9 },
    { form: flip(join(stick([2.4, 14, 0.4], [6.8, 17.6, 1.4], 1, 0.9), stick([6.8, 17.6, 1.4], [5, 24.6, 1.2], 0.9, 0.9))), colors: CREAM, base: 3, seam: 0.8 },
    { form: flip(egg([4, 22.2, -0.6], [2.9, 3, 1.1])), colors: CREAM, base: 2.8, seam: 0.9, paint: (x, y, z, n) => (n[2] > 0.3 && Math.hypot(Math.abs(x) - 4, y - 22) < 1.9 ? { colors: PINK, by: 0.6 } : 0) },
    { form: join(ball([0, 18.4, 0.6], 3.7), egg([0, 17.4, 3.4], [1.8, 1.5, 1.6])), colors: CREAM, base: 3.1, seam: 1, paint: (x, y, z) => (z > 1.6 && Math.hypot(Math.abs(x) - 1.7, (y - 19) * 0.8) < 0.75 ? { colors: NIGHT, by: -3 } : z > 4.4 && Math.hypot(x, y - 17.8) < 0.8 ? { colors: RED, by: 0 } : 0) },
  ], [0, 17, 1], 1.16),
  { form: join(egg([0, 13.4, 12.6], [2.6, 3, 1.4])), colors: GOLD, base: 3, seam: 1 },
  { form: join(stick([22, 11, 2], [27, 11, 2], 1), stick([27, 11, 2], [27, 15.6, 2], 1), ball([27, 16.4, 2], 1.8)), colors: GOLD, base: 2.8, seam: 1 },
];

// ── Aux murs ─────────────────────────────────────────────────────────────────
/** Un cadre mouluré autour d'une image peinte. */
export const frame = (w, h, colors, art) => () => {
  const [hx, hy] = [w / 2 - 1, h / 2 - 1];
  return [
    { form: cut(join(box([0, hy, 2], [hx, hy, 2.6], 1.4), box([0, hy, 3.6], [hx - 1.6, hy - 1.6, 2.4], 1.2)), box([0, hy, 6], [hx - 4.4, hy - 4.4, 4.6], 0.3)), colors, base: 2.6, paint: (x, y, z, n) => (Math.abs(n[2]) > 0.7 ? wood(x, y, z) * 0.6 : 0) },
    { form: box([0, hy, 0.8], [hx - 3.4, hy - 3.4, 0.9]), colors: CREAM, base: 2, seam: 0.8, paint: (x, y) => { const [W, H] = [w - 10, h - 10]; const [px, py] = [Math.round(x + W / 2 - 0.5), Math.round(hy + H / 2 - y - 0.5)]; return art(px, py, W, H); } },
  ];
};
const cuckoo = () => [
  { form: box([0, 25, 4], [10.6, 11, 5], 0.8), colors: DARK, base: 2.4, paint: (x, y, z) => (Math.abs((y + 40) % 5) < 0.8 ? -1.2 : wood(x, y, z)) },
  { form: (x, y, z) => Math.max(Math.abs(y - 46 + Math.abs(x) * 0.86) * 0.76 - 1.6, Math.abs(x) - 16, Math.abs(z - 4.6) - 8), colors: ROOF, base: 2.5, seam: 1, paint: (x, y, z) => ((Math.abs(x) + 1) % 4 < 0.9 || (z + 40 + (Math.floor((Math.abs(x) + 1) / 4) % 2) * 2) % 4 < 0.8 ? -1.1 : 0) },
  { form: (x, y, z) => Math.max(y - 44 + Math.abs(x) * 0.86, 35 - y, Math.abs(z - 4) - 5) * 0.75, colors: DARK, base: 2.7, seam: 1, paint: wood },
  // Le coucou est à sa fenêtre.
  { form: box([0, 38, 9], [2.8, 2.8, 0.8], 0.4), colors: NIGHT, base: 0.6, seam: 0.8 },
  { form: join(ball([0, 38, 10.6], 2.1), stick([0, 37.6, 12], [0, 37.2, 14.6], 0.9, 0.3)), colors: GOLD, base: 2.9, seam: 0.8 },
  { form: egg([0, 25.4, 9], [8.2, 8.2, 1.8]), colors: GOLD, base: 2.6, seam: 1 },
  { form: egg([0, 25.4, 10.2], [6.6, 6.6, 1.6]), colors: CREAM, base: 3, seam: 0.8, paint: (x, y) => { const [u, v] = [x, y - 25.4]; const d = Math.hypot(u, v); return (Math.abs(u) < 0.7 && v > -0.6 && v < 4.4) || (Math.abs(v) < 0.7 && u > -0.6 && u < 3.4) || (d > 4.6 && d < 5.7 && Math.min(Math.abs(u), Math.abs(v)) < 0.7) ? { colors: NIGHT, by: -1.6 } : 0; } },
  { form: flip(join(egg([9.6, 13.4, 8], [4, 1.8, 1.2]), egg([5, 12.4, 8.6], [4, 1.8, 1.2]))), colors: GREEN, base: 2.7, seam: 0.8 },
  { form: join(stick([-5, 14, 5], [-5, 5, 5], 0.6), stick([5, 14, 5], [5, 8, 5], 0.6)), colors: GOLD, base: 2.4, seam: 0.8, paint: (x, y) => (Math.floor(y) % 2 ? 0.9 : -1) },
  { form: join(egg([-5, 3.2, 5], [1.9, 3.2, 1.9]), egg([5, 6.4, 5], [1.9, 3.2, 1.9])), colors: OAK, base: 2.8, seam: 1, paint: (x, y) => (Math.floor(y * 0.9 + x * 0.6 + 20) % 2 ? -1 : 0.6) },
];
/** La fenêtre : un vrai encadrement, un rebord fleuri, des rideaux qui tombent en plis. */
/** `isOpen` : rien derrière les carreaux, on voit au travers. */
export const casement = (isOpen = false) => [
  { form: cut(box([0, 28, 1], [19, 19, 3], 0.6), flip(box([8.2, 28, 4], [7, 15.6, isOpen ? 20 : 6]))), colors: OAK, base: 2.8, paint: post },
  ...(isOpen ? [] : [{ form: box([0, 28, -0.6], [17, 17, 1]), colors: BLUE, base: 2, seam: 0.8, paint: (x, y) => { const hill = 20 + Math.sin(x / 5) * 2.2; return y < hill ? (y > hill - 2 ? '#8fd062' : '#5fae48') : Math.hypot((x + 9) / 5, (y - 36) / 2) < 1 || Math.hypot((x - 9) / 4, (y - 31) / 1.6) < 1 ? '#ffffff' : (x + y * 1.4 + 60) % 34 < 3 ? '#e4f7fd' : { colors: WATER, by: 1.9 - (y - 16) * 0.05 }; } }]),
  { form: join(box([0, 28, 2], [17, 1.1, 1.6], 0.4)), colors: OAK, base: 3, seam: 0.8 },
  { form: box([0, 8, 4.6], [22, 1.6, 6], 0.8), colors: OAK, base: 3, seam: 1, paint: wood },
  // Les rideaux, retenus par une embrasse.
  { form: flip((x, y, z) => { const t = clamp((y - 6) / 42, 0, 1); const tie = Math.exp(-((y - 19) ** 2) / 60); const inner = 13.6 - t * 5 + tie * 3.4; const fold = Math.sin(x * 1.5) * 1.3; return Math.max(Math.abs(z - 6.4 - fold) - 1.1, inner - x, x - 24 + tie * 1.4, 5 + Math.sin(x * 1.5) * 0.5 - y, y - 48) * 0.55; }), colors: RED, base: 3.4, seam: 1, paint: (x, y) => { const f = Math.sin(Math.abs(x) * 1.5); return (y < 7.6 ? { colors: CREAM, by: f * 0.8 } : f * 1.1); } },
  { form: flip(box([20, 19, 7.4], [4, 1.3, 2.4], 0.9)), colors: GOLD, base: 2.8, seam: 1 },
  { form: join(stick([-26, 48.6, 6], [26, 48.6, 6], 1.5), flip(ball([27, 48.6, 6], 2.4))), colors: GOLD, base: 2.8, seam: 1 },
  { form: box([0, 11.4, 7], [8, 2.4, 2.4], 0.6), colors: CLAY, base: 2.6, seam: 1 },
  bush(join(...at(5, (i) => ball([-7 + i * 3.5, 14.6 + (i % 2), 7], 2.4)))),
  ...blossoms([[-6, 17, 8.6, PINK, 1.8], [-1, 17.8, 9, CREAM, 1.8], [4, 17, 9, PINK, 1.8], [7.4, 15.6, 8.6, GOLD, 1.7]]),
];
const lookingGlass = () => {
  const ring = (rx, ry) => (x, y) => (Math.hypot(x / rx, (y - 22) / ry) - 1) * rx;
  return [
    { form: (x, y, z) => { const a = Math.atan2(y - 22, x); return (Math.hypot(ring(14, 19)(x, y), z - 2) - 2.5 - Math.cos(a * 14) * 0.4) * 0.8; }, colors: GOLD, base: 2.6, paint: (x, y) => (Math.cos(Math.atan2(y - 22, x) * 14) < -0.5 ? -0.9 : 0) },
    { form: (x, y, z) => Math.max(ring(13.6, 18.6)(x, y), Math.abs(z - 1) - 0.8), colors: BLUE, base: 2.6, seam: 0.8, paint: (x, y) => { const k = (x + y * 0.7 + 60) % 21; return k < 4 || (k > 6 && k < 7.4) ? '#ffffff' : ring(13.6, 18.6)(x, y) > -2 ? '#7fb2cf' : { colors: BLUE, by: 0.4 + y * 0.025 }; } },
    { form: join(egg([0, 43, 3], [4, 3.4, 2]), flip(egg([5.4, 41.4, 3], [4, 2, 1.6]))), colors: GOLD, base: 3, seam: 0.8 },
    { form: ball([0, 43, 5], 1.7), colors: RED, base: 3, seam: 0.6 },
  ];
};
const wallShelf = () => [
  { form: flip(join(stick([19, 0, 1], [19, 8, 1], 1.4), stick([19, 1.4, 1], [19, 8, 9], 1.4))), colors: OAK, base: 2.4, paint: post },
  { form: box([0, 9.6, 5], [28, 1.6, 6.6], 0.8), colors: OAK, base: 2.8, seam: 1, paint: wood },
  ...[[-24, 6.4, 2.2, RED, 0], [-19.4, 8, 2.2, BLUE, 0], [-15, 5.8, 2, GOLD, 0], [-9.6, 7.4, 2.2, TEAL, -0.24]].map(([x, h, w, colors, a]) => ({ form: turn(box([x, 11.2 + h, 5], [w, h, 4.6], 0.6), a, [0, 1], [x, 11.2, 5]), colors, base: 2.6, seam: 1, paint: (px, y) => (Math.abs(y - 11.2 - h * 1.5) < 0.8 || Math.abs(y - 11.2 - h * 0.4) < 0.5 ? { colors: GOLD, by: 1.4 } : 0) })),
  // Une pelote, dont un brin pend du bord.
  { form: ball([4, 16.4, 5], 5.2), colors: RED, base: 2.6, seam: 1, paint: (x, y, z) => { const [u, v] = [x - 4, y - 16.4]; const wound = Math.hypot(u + 3, v - 2) < 4.4 ? u * 0.5 + v * 1.1 : u * 1.1 - v * 0.5 + z * 0.2; return ((wound % 1.9) + 1.9) % 1.9 < 0.7 ? -1.2 : 0.4; } },
  { form: join(stick([7, 12.4, 9], [9, 11.4, 11.8], 0.7), stick([9, 11.4, 11.8], [10, 4, 12.2], 0.7), stick([10, 4, 12.2], [8, 1.4, 12.2], 0.7)), colors: RED, base: 2.8, seam: 0.7 },
  { form: join(cone([19, 11.2, 5], 6.4, 3.6, 5), torus([19, 17.6, 5], 4.8, 0.9)), colors: CLAY, base: 2.6, seam: 1 },
  bush(join(ball([19, 23, 5], 5), ball([14, 20.6, 6], 3.2), ball([24, 20.6, 6], 3.4), stick([24.6, 20, 9], [27, 6, 12], 1.9, 1.1), stick([14, 19, 10], [12.6, 11, 12], 1.6, 1))),
];
const sconce = (colors) => () => [
  { form: join(egg([0, 11, 1], [4.4, 7, 1.8])), colors: GOLD, base: 2.6 },
  { form: join(stick([0, 9, 2], [0, 6.4, 7], 1.3), stick([0, 6.4, 7], [0, 14, 9], 1.3), cone([0, 13, 9], 2, 2, 3.4), ball([0, 3.6, 7], 1.6)), colors: GOLD, base: 2.8, seam: 1 },
  { form: (x, y, z) => { const t = clamp((y - 15) / 14, 0, 1); return Math.max(Math.hypot(x, z - 8) - 11 + t * 4.4 - Math.abs(Math.sin(Math.atan2(z - 8, x) * 9)) * 0.5, 15 - y, y - 29) * 0.86; }, colors: CREAM, base: 2.7, seam: 1, paint: (x, y, z, n) => (y < 17 || (y > 27.4 && n[1] < 0.7) ? { colors, by: 0.4 } : n[1] > 0.7 ? { colors: FLAME, by: 2 } : Math.hypot(x / 1.4, y - 20) < 4.4 ? { colors: FLAME, by: 2.6 } : Math.abs(Math.sin(Math.atan2(z - 8, x) * 9)) < 0.24 ? -0.8 : 0) },
];
const bunting = () => {
  const sag = (x) => 22 - Math.cos((x / 42) * (Math.PI / 2)) * 7;
  return [
    ...[RED, GOLD, BLUE, GREEN, PINK, VIOLET].map((colors, i) => { const x0 = -32.5 + i * 13; const top = sag(x0); const swing = (i % 2 ? 1 : -1) * 0.22; return { form: turn((x, y, z) => Math.max(Math.abs(z - 2 - Math.sin((x - x0) * 0.7) * 0.9) - 0.9, (Math.abs(x - x0) + (y - top) * -0.42 - 5.8) * 0.9, y - top) * 0.8, swing, [0, 2], [x0, top, 2]), colors, base: 2.6, seam: 1, paint: (x, y) => (y > top - 2.6 ? { colors: CREAM, by: 1 } : Math.hypot(x - x0, y - top + 5.4) < 1.5 ? { colors: CREAM, by: 1.2 } : Math.sin((x - x0) * 0.7) * -0.8) }; }),
    { form: join(...at(12, (i) => { const [a, b] = [-42 + i * 7, -35 + i * 7]; return stick([a, sag(a), 2.4], [b, sag(b), 2.4], 0.9); })), colors: OAK, base: 3, seam: 0.8 },
    { form: flip(ball([41.6, 22, 2.6], 1.9)), colors: GOLD, base: 3, seam: 0.8 },
  ];
};
const hangingPlant = () => {
  const vine = (x, z, end, sway) => at(Math.ceil((38 - end) / 3.2), (i) => ball([x + Math.sin(i * 0.9 + sway) * 1.7, 38 - i * 3.2, z], 2.9 - i * 0.12));
  return [
    { form: join(stick([0, 52, 1], [0, 52, 7], 1), flip(stick([0, 51, 7], [10.4, 38, 7], 0.6))), colors: IRON, base: 3 },
    { form: cut(cone([0, 20, 7], 17, 6.6, 11), cone([0, 34, 7], 6, 9, 10)), colors: CREAM, base: 2.5, seam: 1, paint: (x, y, z) => (Math.abs(y - 30) < 1.8 ? { colors: (Math.floor(Math.atan2(z - 7, x) * 5) % 2 ? BLUE : CREAM), by: 0.4 } : 0) },
    { form: torus([0, 37, 7], 10.8, 1.4), colors: CREAM, base: 3, seam: 1 },
    bush(join(ball([-6, 40, 7], 5), ball([5.6, 40.4, 7], 5), ball([0, 43, 6], 5.4), ball([-10.4, 38.6, 8], 3.6), ball([10.4, 38.6, 8], 3.6), ...vine(-14, 9, 5, 0), ...vine(-9.6, 14, 21, 1), ...vine(14, 9, 13, 3)), 2.6),
  ];
};

// ── Tapis ────────────────────────────────────────────────────────────────────
/** Un tapis qui a de l'épaisseur : une tranche sombre dessous, un bord bombé, un pli de lumière qui le traverse. */
export const thick = (draw, depth = 3) => () => {
  const flat = draw();
  const image = new Raster(flat.width, flat.height + depth);
  for (let k = depth; k > 0; k--)
    for (let y = 0; y < flat.height; y++) for (let x = 0; x < flat.width; x++) if (flat.opaque(x, y)) { const [r, g, b] = flat.get(x, y); image.set(x, y + k, k === depth ? '#33203a' : mix([r, g, b], '#3b2742', 0.42)); }
  for (let y = 0; y < flat.height; y++)
    for (let x = 0; x < flat.width; x++) {
      if (!flat.opaque(x, y)) continue;
      const [r, g, b] = flat.get(x, y);
      const roll = Math.sin(x / 13 + y / 6 + Math.sin(y / 9) * 1.3);
      const isEdge = (dx, dy) => !flat.opaque(x + dx, y + dy);
      const lit = isEdge(-2, -2) ? 0.3 : roll > 0.72 ? 0.08 : 0;
      const dim = isEdge(2, 2) ? 0.2 : roll < -0.8 ? 0.1 : 0;
      const isInk = isEdge(1, 0) || isEdge(-1, 0) || isEdge(0, 1) || isEdge(0, -1);
      image.set(x, y, isInk ? [r, g, b] : lit ? mix([r, g, b], '#fff6e0', lit) : dim ? mix([r, g, b], '#3b2742', dim) : [r, g, b]);
    }
  return image;
};

/** Ce qui s'accroche se voit de face, d'un rien au-dessus, et jette son ombre sur le mur. */
const WALL = { view: { plunge: 0.34, punch: 0.6, mellow: 0.6 }, flat: true, hung: true };
export const HANGINGS = [
  ['home_picture', frame(44, 36, GOLD, ART.valley)], ['picture_sea', frame(44, 36, GOLD, ART.sea)], ['picture_woods', frame(44, 36, OAK, ART.woods)], ['picture_paw', frame(34, 34, BLUE, ART.paw)], ['wall_map', frame(54, 40, DARK, ART.map)],
  ['home_clock', cuckoo], ['home_window', () => casement()], ['wall_mirror', lookingGlass], ['wall_shelf', wallShelf], ['sconce_red', sconce(RED)], ['sconce_blue', sconce(BLUE)], ['wall_pennants', bunting], ['wall_ivy', hangingPlant],
].map(([id, parts]) => ({ id, parts, ...WALL }));
export const FURNITURE = [
  { id: 'home_stool', parts: stool }, { id: 'home_basket', parts: basket }, { id: 'home_plant', parts: plant, view: { plunge: 0.6, punch: 0.6 } }, { id: 'home_lamp', parts: lamp, view: { plunge: 0.5, punch: 0.6 } },
  { id: 'souvenir_cushion', parts: heartCushion }, { id: 'home_gumball', parts: gumball, view: { plunge: 0.5, punch: 0.6 } }, { id: 'home_musicbox', parts: musicBox, view: { plunge: 0.6, punch: 0.7 } },
  { id: 'home_luckycat', parts: luckyCat(false), frames: 2, view: { plunge: 0.45, punch: 0.5 } }, { id: 'gold_luckycat', parts: luckyCat(true), frames: 2, view: { plunge: 0.45, punch: 0.5 } },
];
