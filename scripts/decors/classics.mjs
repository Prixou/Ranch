// Les grands classiques du ranch et de la plage, sculptés en volume comme le reste : table, foin, panneau, horloge, puits, cabines, portique.
import { TAU, valueNoise } from './kit.mjs';
import { ramp } from './art.mjs';
import { blades, blossoms, BLUE, clockParts, CREAM, DARK, flip, GOLD, grain, GREEN, OAK, post, RED, TEAL, wellParts, wood } from './gifts.mjs';
import { ball, box, cone, cut, egg, hoop, join, stick, torus } from './solid.mjs';

const STRAW = ramp('#5e3a1a #946324 #c08a2e #dfae40 #f3cc62 #ffe592 #fff6cc');
const BLEACH = ramp('#4c3a3a #7f675a #a98d74 #cbb290 #e6d3af #f8ecd0 #ffffff');

// ── À la ferme ───────────────────────────────────────────────────────────────
const straw = (x, y, z, n) => (n[1] > 0.7 ? valueNoise(x / 5, z / 1.2, 4) : valueNoise(x / 5, y / 1.1, 7)) * 1.8 + (n[1] > 0.7 ? 0.9 : -0.9);
const hay = () => [
  { form: (x, y, z) => box([0, 13, 0], [23, 13, 15], 3.4)(x, y, z) - valueNoise(x / 3, (y + z) / 2, 5) * 0.7 + (Math.abs(Math.abs(x) - 10) < 1.4 ? 0.8 : 0), colors: STRAW, base: 2.2, paint: straw },
  { form: flip(cut(box([10, 13, 0], [1.1, 13.6, 15.6], 3), box([10, 13, 0], [3, 12, 14]))), colors: RED, base: 2.4, seam: 0.8 },
  { form: join(...[[-22, 13, 1], [-15, 16, 0.6], [17, 16, -0.8], [23, 11, -1], [3, 17, 1]].map(([x, z, lean]) => stick([x, 0.4, z], [x + lean * 7, 1.4, z + 3], 0.8, 0.3))), colors: STRAW, base: 3, seam: 0.8 },
  { form: join(stick([-6, 26, 4], [-10, 29, 6], 0.8, 0.3), stick([5, 26, -4], [8, 29.4, -2], 0.8, 0.3), stick([17, 25, 8], [21, 28, 9], 0.8, 0.3)), colors: STRAW, base: 3, seam: 0.8 },
];
const HEART = (x, y) => (x / 5) ** 2 + ((y - Math.abs(x) * 0.62) / 5) ** 2 < 1;
const sign = () => [
  { form: box([0, 15, -1], [2.6, 15, 2.4], 0.7), colors: OAK, base: 2.3, paint: post },
  { form: join(box([0, 33.6, 2], [18, 3.6, 2.2], 0.7), box([-0.8, 26, 2], [19, 3.6, 2.2], 0.7), box([0.6, 18.6, 2], [18, 3.4, 2.2], 0.7)), colors: OAK, base: 2.7, seam: 1, paint: (x, y, z, n) => (n[2] > 0.6 && HEART(x * 0.72, (y - 24.6) * 0.8) ? { colors: RED, by: 0.4 } : Math.abs(Math.abs(x) - 14.6) < 0.8 && Math.abs(((y + 3.7) % 7.4) - 3.7) < 0.9 && n[2] > 0.6 ? { colors: DARK, by: -1.4 } : wood(x, y, z)) },
  { form: box([0, 38.4, 1], [21, 1.5, 4.6], 0.6), colors: DARK, base: 2.8, seam: 1.2, paint: wood },
  blades([[-6, 3, -1], [6, 4, 1]]),
  ...blossoms([[9, 3, 7, CREAM, 1.7]]),
];

// ── À la maison ──────────────────────────────────────────────────────────────
const table = () => [
  { form: box([0, 25, 0], [39, 2, 22], 1), colors: OAK, base: 2.5, seam: 1, paint: (x, y, z, n) => (n[1] > 0.6 && (z + 220) % 8.8 < 0.9 ? -1.5 : wood(x, y, z)) },
  { form: box([0, 20.6, 0], [34, 2.6, 17], 0.6), colors: DARK, base: 2.6, seam: 1, paint: wood },
  { form: flip(join(...[-16, 16].flatMap((z) => [cone([32, 0, z], 20, 2.4, 3.2), ball([32, 13, z], 4), ball([32, 3, z], 3.4)]))), colors: OAK, base: 2.4, seam: 1 },
  // Le chemin de table retombe devant.
  { form: join(box([0, 27.3, 0], [13, 0.6, 22.4], 0.3), box([0, 22, 22.6], [13, 5.6, 0.6], 0.3)), colors: CREAM, base: 2.8, seam: 1, paint: (x, y, z) => (Math.abs(x) > 11.4 || y < 18 ? { colors: RED, by: 1 } : Math.hypot(((x + 60) % 8) - 4, ((z + y + 60) % 9) - 4.5) < 1.6 ? { colors: RED, by: 1.4 } : 0) },
  { form: join(egg([-1, 33, -4], [5, 5.4, 5]), cone([-1, 36, -4], 6, 2.6, 3.6)), colors: BLUE, base: 2.6, seam: 1, paint: (x, y) => (Math.abs(y - 33) < 1 ? { colors: CREAM, by: 1 } : 0) },
  { form: join(ball([-5, 44, -4], 3.6), ball([3, 44, -3], 3.6), ball([-1, 47, -5], 4)), colors: GREEN, base: 2.4, seam: 1 },
  ...blossoms([[-7, 47, -1, GOLD, 3], [-1, 51, -3, RED, 3.2], [5, 48, -1, BLUE, 3], [-1, 45.6, 1, CREAM, 2.8], [6, 43, 0, GOLD, 2.4]]),
  { form: cone([23, 27, 4], 1.6, 7, 8.6), colors: CREAM, base: 3, seam: 1 },
  { form: join(egg([20.4, 30, 4], [3.4, 2.4, 2.8]), egg([26, 30, 3], [3.4, 2.4, 2.8]), egg([23, 31, 6], [3.4, 2.4, 2.8])), colors: STRAW, base: 2.6, seam: 1 },
  { form: join(cone([-25, 27, 6], 6, 3.2, 4), torus([-20.6, 30, 6], 2, 0.8)), colors: TEAL, base: 2.7, seam: 1 },
];

// ── À la plage ───────────────────────────────────────────────────────────────
const cabin = (colors) => () => {
  const pitch = (x, y) => Math.abs(x) * 0.68 + y * 0.73 - 52;
  return [
    { form: join(box([0, 2.4, 4], [32, 2.6, 27], 0.6), box([0, 1.2, 33], [15, 1.4, 5], 0.5)), colors: BLEACH, base: 2.6, paint: (x, y, z, n) => (n[1] > 0.6 && (z + 200) % 6 < 0.9 ? -1.5 : grain(x * 0.5, y, z, 3, 5) * 0.8) },
    { form: (x, y, z) => Math.max(Math.abs(x) - 27, Math.abs(z) - 21, 4 - y, pitch(x, y)) * 0.9, colors, base: 2.4, seam: 1.2, paint: (x, y, z, n) => (n[2] > 0.6 ? (Math.floor((x + 121.5) / 9) % 2 ? { colors: CREAM, by: 0.6 } : 0.1) : Math.floor((z + 121) / 7) % 2 ? { colors: CREAM, by: 0 } : -0.4) },
    // La porte, son cœur et sa poignée, sous un petit cadre.
    { form: box([0, 23, 21.6], [10.6, 18, 1.2], 0.5), colors: BLEACH, base: 3.4, seam: 1 },
    { form: box([0, 22.6, 22.6], [8.6, 16.6, 1], 0.4), colors: BLEACH, base: 2.5, seam: 1, paint: (x, y) => (HEART(x * 1.1, (y - 30.4) * 1.2) ? { colors: DARK, by: -2 } : (x + 60) % 4.4 < 0.8 ? -1.2 : 0) },
    { form: ball([6, 21, 24.6], 1.4), colors: GOLD, base: 3, seam: 1 },
    // Le toit à deux pans, tuile à tuile, bordé de blanc.
    { form: (x, y, z) => Math.max(Math.abs(pitch(x, y) - 2) - 1.9, Math.abs(z - 1) - 27, 30 - y, Math.abs(x) - 36) * 0.9, colors, base: 2.2, seam: 1.4, paint: (x, y, z) => { if (z > 25.4) return { colors: CREAM, by: 1 }; const row = Math.floor(Math.abs(x) / 6.6); return Math.abs(x) % 6.6 > 5.6 || (z + 80 + (row % 2) * 4.5) % 9 < 1 ? -1.3 : valueNoise(row * 5, Math.floor((z + 80) / 9) * 3 + (x > 0 ? 40 : 0), 3) * 0.9; } },
    { form: stick([0, 74, -26], [0, 74, 28.4], 2.1), colors: CREAM, base: 2.8, seam: 1 },
    { form: ball([0, 75, 29], 3.4), colors: GOLD, base: 2.8, seam: 1 },
    { form: flip(join(egg([25, 6, 29], [3, 2.6, 3]), egg([20, 6, 28], [2, 1.8, 2]))), colors: BLEACH, base: 3.6, seam: 1 },
  ];
};
const ringGate = () => {
  const swirl = (colors) => (x, y, z, n) => (Math.floor((y + Math.atan2(n[2], n[0]) * 3.4 + 90) / 7) % 2 ? { colors: CREAM, by: 0.8 } : { colors, by: 0.2 });
  const lifebuoy = (x, y, R, r, colors, striped) => ({ form: hoop([x, y, 1], R, r), colors, base: 2.6, seam: 1.2, paint: (px, py) => (striped && Math.floor((Math.atan2(py - y, px - x) / TAU) * 8 + 8.5) % 2 ? { colors: CREAM, by: 1 } : 0) });
  return [
    { form: join(...[-50, 0, 50].map((x) => box([x, 2, 0], [4, 2, 30], 0.5))), colors: BLEACH, base: 1.4 },
    { form: box([0, 6, 0], [62, 3, 33], 0.8), colors: BLEACH, base: 2.5, seam: 1, paint: (x, y, z, n) => { const r = Math.hypot(x, z * 1.05); if (n[1] > 0.6 && r < 22) return { colors: r > 16 || (r < 10.4 && r > 5) ? RED : CREAM, by: (z + 200) % 6.6 < 0.9 ? -0.8 : 0.8 }; return n[1] > 0.6 ? ((z + 200) % 6.6 < 0.9 || ((x + 200 + Math.floor((z + 200) / 6.6) * 23) % 47) < 0.9 ? -1.4 : valueNoise(x / 9, Math.floor((z + 200) / 6.6) * 2.3, 4) * 0.9) : -0.2; } },
    { form: flip(join(cone([52, 8, 0], 5, 9, 6.4))), colors: GOLD, base: 2.6, seam: 1.2 },
    { form: flip(cone([52, 12, 0], 78, 4.6, 4.2)), colors: RED, base: 2.6, seam: 1, paint: swirl(RED) },
    { form: stick([-62, 84, 0], [62, 84, 0], 5), colors: BLEACH, base: 2.6, seam: 1.2, paint: (x, y, z) => grain(x * 0.35, y, z, 2, 4) * 1.2 },
    { form: flip(join(torus([52, 90, 0], 4, 1.4), ball([52, 96, 0], 6))), colors: GOLD, base: 2.7, seam: 1.2 },
    { form: join(...[[-26, 74], [2, 72], [28, 74]].map(([x, y]) => stick([x, 86, 4.6], [x, y, 2], 1.6)), ...[-26, 2, 28].map((x) => torusX(x))), colors: OAK, base: 2.6, seam: 1 },
    lifebuoy(-26, 58, 12, 4.4, RED, true), lifebuoy(2, 61, 9.4, 3.8, BLUE, false), lifebuoy(28, 66, 6.6, 3.2, GOLD, false),
    // La mouette de garde.
    { form: join(egg([4, 95, 0], [9.4, 4.4, 4.6]), ball([12.4, 100, 1], 3.8)), colors: CREAM, base: 3.2, seam: 1.2 },
    { form: egg([1, 97, 1], [8, 2.6, 5]), colors: BLUE, base: 2.8, seam: 1 },
    { form: stick([15, 99.6, 2], [20, 98.6, 3], 1.4, 0.5), colors: GOLD, base: 3, seam: 1 },
    { form: ball([13.4, 101, 4.2], 0.9), colors: DARK, base: 0, seam: 0.6 },
  ];
};
/** Une corde enroulée autour de la traverse, en `x`. */
const torusX = (cx) => (x, y, z) => Math.max(Math.hypot(y - 84, z) - 5.9, Math.abs(x - cx) - 2);

/** La valise du grand-père : du cuir usé, deux sangles, des coins de laiton. */
const LEATHER = ramp('#3c1c18 #6b3324 #984f2e #bd7040 #da955a #f0bd82 #ffe2b4');
const luggage = () => [
  { form: box([0, 9, 0], [14, 9, 5], 2), colors: LEATHER, base: 2.5, paint: (x, y, z) => (Math.abs(y - 11.4) < 0.6 ? -1.6 : valueNoise(x / 4, y / 3, 5) * 0.8 - 0.4) },
  { form: flip(box([7.4, 9, 0], [1.4, 9.5, 5.6], 0.8)), colors: DARK, base: 2.6, seam: 0.8, paint: (x, y, z, n) => (n[2] > 0.5 && Math.abs(y - 11.4) < 1.5 ? { colors: GOLD, by: 1 } : 0) },
  { form: flip(join(ball([12.6, 1.6, 4], 2), ball([12.6, 16.6, 4], 2))), colors: GOLD, base: 2.6, seam: 0.8 },
  { form: join(stick([-4, 18, 0], [-3, 21.4, 0], 1), stick([-3, 21.4, 0], [3, 21.4, 0], 1.3), stick([3, 21.4, 0], [4, 18, 0], 1)), colors: DARK, base: 3, seam: 0.8 },
];

const TALL = { plunge: 0.64, punch: 0.9 };
export const CLASSICS = [
  { id: 'hay_bale', parts: hay, snow: 3 },
  { id: 'luggage', parts: luggage },
  { id: 'sign', parts: sign, snow: 3, view: { plunge: 0.6, punch: 0.8 } },
  { id: 'home_table', parts: table },
  { id: 'gift_clock', parts: clockParts, view: TALL },
  { id: 'gift_well', parts: wellParts, snow: 4, view: { plunge: 0.74, punch: 0.8 } },
  ...[['beach_cabin', RED], ['beach_cabin_blue', BLUE], ['beach_cabin_green', GREEN]].map(([id, colors]) => ({ id, parts: cabin(colors), snow: 2, view: { plunge: 0.68, punch: 0.8 } })),
  { id: 'ring_gate', parts: ringGate, view: { plunge: 0.6, punch: 0.7 } },
];
