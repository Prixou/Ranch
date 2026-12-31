// La grotte : concrétions, cristaux qui luisent, champignons géants, vieille mine, barque du lac et cœur de cristal.
import { random, TAU, valueNoise } from './kit.mjs';
import { ramp } from './art.mjs';
import { crag } from './alps.mjs';
import { CREAM, DARK, FLAME, flip, GOLD, grain, IRON, OAK, post, wood } from './gifts.mjs';
import { ball, both, box, cone, cut, egg, facing, hoop, join, stick, torus, turn } from './solid.mjs';

/** Un gris à peine mauve : il va avec le sol de toutes les salles. */
const ROCK = ramp('#221c30 #3e374e #5b526c #7c728c #a198ae #c8c1d0 #ece8f0');
const AZURE = ramp('#123a78 #1f66b0 #37a0dc #6fd0f2 #aaeafb #dcfaff #ffffff');
const VIOLET = ramp('#3a1a78 #6030b4 #8c58de #b688f6 #d8b6ff #f0e0ff #ffffff');
const ROSE = ramp('#6a1650 #a82c78 #e0559c #f88cba #ffbcd6 #ffe2ee #ffffff');
const CAP = ramp('#123f58 #1a6a80 #2ba0a4 #58d0c0 #9af0d8 #d4fff0 #ffffff');
const STEM = ramp('#4b4570 #746d98 #a29cbf #cbc6de #e6e2f0 #f8f6fc #ffffff');
const MOSS = ramp('#173a44 #235a5c #35807a #55a890 #84cca8 #bfeccb #eafff0');

const rough = (x, y, z) => grain(x, y, z, 3, 7) * 0.9 + grain(x, y, z, 1.4, 3) * 0.35;
export const boulder = (at, size, seed, base = 2.1) => ({ form: crag(at, size, seed), colors: ROCK, base, paint: (x, y, z, n) => (n[1] * 0.5 + valueNoise(x / 5, z / 5, seed) > 0.95 ? { colors: MOSS, by: 0.5 } : rough(x, y, z)) });
/** Une chandelle de calcaire : des bourrelets qui s'amincissent, luisants d'eau. */
const drip = (x, y, z, n, cy = 0) => Math.sin((y - cy) / 2.6 + valueNoise(x / 5, z / 5, 4) * 3) * 0.55 + grain(x * 2, y * 0.3, z, 3, 9) * 0.8 + (n[0] < -0.5 && valueNoise(x / 3, y / 9, 2) > 0.2 ? 0.8 : 0);
const candle = (list) => ({
  form: join(...list.map(([x, z, h, r, lean = 0]) => (px, py, pz) => {
    const t = Math.min(1, Math.max(0, py / h));
    const wide = r * ((1 - t) ** 0.72 * 0.94 + 0.06) + Math.sin(py / 3.2 + x) * 0.7 * (1 - t);
    return Math.max((Math.hypot(px - x - lean * t, pz - z) - wide) * 0.62, py - h);
  })), colors: ROCK, base: 2.2, seam: 1.2, paint: (x, y, z, n) => drip(x, y, z, n),
});
/** Un prisme à six pans taillé en pointe, planté de biais ; il s'éclaire vers le haut. */
export const prism = ([bx, bz], h, r, colors, [ax, az] = [0, 0], seed = 1) => {
  const long = Math.hypot(ax, 1, az);
  const [dx, dy, dz] = [ax / long, 1 / long, az / long];
  const twist = seed * 0.7;
  const local = (x, y, z) => {
    const [u, v, w] = [x - bx, y, z - bz];
    const t = u * dx + v * dy + w * dz;
    return [u - t * dx, w - t * dz, t];
  };
  const form = (x, y, z) => {
    const [u, w, t] = local(x, y, z);
    let hex = -Infinity;
    for (let i = 0; i < 6; i++) hex = Math.max(hex, u * Math.cos(twist + (i * TAU) / 6) + w * Math.sin(twist + (i * TAU) / 6));
    return Math.max(hex - r, (hex + (t - h) * 0.55) * 0.87, -t - 4);
  };
  return {
    form, colors, base: 2.3, seam: 1,
    paint: (x, y, z) => {
      const [u, w, t] = local(x, y, z);
      const a = (((Math.atan2(w, u) - twist) / (TAU / 6)) % 1 + 1.5) % 1;
      const edge = Math.abs(a - 0.5) > 0.42 ? 0.9 : 0;
      const vein = valueNoise((u * 2 + t) / 5, (t - u) / 4, seed) > 0.62 ? 0.7 : 0;
      return (t / h) * 1.5 - 0.5 + edge + vein;
    },
  };
};
const cluster = (colors, list) => list.map(([x, z, h, r, ax = 0, az = 0], i) => prism([x, z], h, r, colors, [ax, az], i + 1));

const stalagmite = () => [candle([[-3, -2, 58, 12, 2], [13, 4, 34, 8, -1], [-17, 5, 25, 7, 1], [5, 11, 14, 5]]), boulder([-22, 2, 10], [8, 5, 6], 5), boulder([22, 2, 9], [7, 4, 5], 9)];
const stalagmites = () => [candle([[-20, -4, 84, 15, 3], [8, -8, 108, 18, -3], [30, 2, 56, 12, 1], [-4, 9, 38, 10], [-38, 6, 34, 9, 1], [20, 13, 20, 7]]), boulder([-48, 3, 10], [12, 7, 8], 3), boulder([44, 3, 11], [12, 8, 9], 8)];
const mites = () => [candle([[-8, 0, 20, 6, 1], [3, -2, 28, 7], [12, 4, 14, 5, -1], [-2, 7, 9, 4]])];
/** Une colonne du sol à la voûte. */
const pillar = () => [
  {
    form: (x, y, z) => (Math.hypot(x + Math.sin(y / 21) * 3, z) - (17 + 13 * (1 - Math.min(1, y / 44)) ** 1.6 + 16 * Math.max(0, (y - 96) / 56) ** 1.5 + Math.sin(y / 5) * 1.1 + valueNoise(Math.atan2(z, x) * 3, y / 40, 3) * 3)) * 0.6,
    colors: ROCK, base: 2.1, paint: (x, y, z, n) => drip(x, y, z, n) + (y > 148 ? -9 : y > 118 ? -(y - 118) / 9 : 0),
  },
  candle([[-32, 8, 30, 9, 1], [30, 9, 22, 8], [18, 16, 14, 5]]), boulder([-22, 2, 18], [9, 5, 6], 12),
].map((part) => ({ ...part, form: both(part.form, (x, y) => y - 150) }));

const azure = () => [...cluster(AZURE, [[-2, -4, 62, 8, 0.05], [12, 1, 42, 6.5, 0.32], [-15, 1, 46, 7, -0.3], [4, 9, 26, 5, 0.12, 0.3], [-9, 10, 20, 4.4, -0.35, 0.3], [21, 7, 19, 4, 0.6, 0.1]]), boulder([-20, 1, 9], [9, 6, 7], 4), boulder([18, 1, 12], [10, 5, 6], 11)];
const violet = () => [...cluster(VIOLET, [[4, -8, 98, 13, 0.08], [-18, -2, 72, 10, -0.28], [26, 0, 62, 10, 0.34], [-4, 11, 42, 7.4, -0.06, 0.24], [14, 13, 30, 6, 0.3, 0.3], [-34, 7, 34, 6.4, -0.6, 0.1], [40, 9, 26, 5.4, 0.62, 0.1]]), boulder([-28, 2, 15], [14, 8, 9], 6), boulder([32, 2, 17], [13, 7, 8], 15), boulder([4, 0, 21], [10, 4, 6], 18)];
const rose = () => cluster(ROSE, [[0, -1, 30, 5.4, 0.04], [9, 2, 20, 4.4, 0.42], [-9, 2, 22, 4.6, -0.38], [2, 7, 12, 3.2, 0.1, 0.4]]);

/** Un champignon : un pied, un chapeau bombé à pastilles, des lamelles qui éclairent dessous. */
export const shroom = (x, z, h, r, lean = 0, seed = 1) => {
  const top = [x + lean, h, z];
  const tall = r * 0.66;
  const cap = (px, py, pz) => { const k = Math.hypot((px - top[0]) / r, (py - h) / tall, (pz - z) / r); return Math.max((k - 1) * tall * 0.9, h - 1.5 - py + Math.hypot(px - top[0], pz - z) * 0.08); };
  return [
    { form: stick([x, 0, z], [top[0], h, z], r * 0.24, r * 0.17), colors: STEM, base: 2.2, seam: 1, paint: (px, py, pz) => post(px, py, pz) + (py > h - r * 0.5 ? 0.9 : -0.2) },
    { form: torus([x + lean * 0.7, h * 0.72, z], r * 0.2, r * 0.07), colors: STEM, base: 3, seam: 1 },
    { form: cap, colors: CAP, base: 1.35, seam: 1.2, paint: (px, py, pz, n) => {
      if (n[1] < -0.3) return { colors: CAP, by: 2.8 + (Math.floor(Math.atan2(pz - z, px - top[0]) * 7) % 2 ? -0.7 : 0.4) };
      const a = Math.atan2(pz - z, px - top[0]) * 2.2 + seed; const b = ((py - h) / tall) * 3.4 + seed;
      const dot = Math.hypot(((a % 1.6) + 1.6) % 1.6 - 0.8, ((b % 1.2) + 1.2) % 1.2 - 0.6);
      return dot < 0.36 && py > h + 1 ? { colors: STEM, by: 2 } : py < h + 1.6 ? 1.3 : valueNoise(px / 5, pz / 5, seed) * 0.4;
    } },
  ];
};
const shroomGiant = () => [...shroom(-2, -6, 74, 34, 4, 1), ...shroom(-32, 4, 40, 18, -5, 2), ...shroom(28, 6, 32, 16, 4, 3), ...shroom(10, 13, 13, 8, 1, 4), boulder([-14, 1, 12], [10, 5, 6], 21)];
const shrooms = () => [...shroom(-9, 0, 18, 9, -2, 1), ...shroom(5, -3, 25, 11, 2, 2), ...shroom(15, 5, 11, 6.4, 1, 3), ...shroom(-1, 8, 8, 5, 0, 4)];

const rockBig = () => [boulder([-6, 14, -4], [27, 25, 17], 3), boulder([20, 7, 5], [15, 14, 11], 8), boulder([-27, 4, 8], [11, 9, 8], 12)];
const rockSmall = () => [boulder([-4, 5, 0], [12, 10, 9], 30), boulder([10, 2, 5], [7, 6, 6], 14)];

// ── La vieille mine ──────────────────────────────────────────────────────────
export const flame = (x, y, z, frame, size = 1) => {
  const sway = Math.sin((frame / 6) * TAU) * 1.4;
  const tongue = (h, r, k) => join(egg([x, y + r * 0.7, z], [r, r * 1.05, r]), stick([x, y + r, z], [x + sway * k, y + h, z], r * 0.72, 0.3));
  return [{ form: tongue((13 + Math.sin((frame / 6) * TAU * 2) * 1.6) * size, 4.6 * size, 1), colors: FLAME, base: 3.4, seam: 0.5, paint: (px, py) => 1.6 - ((py - y) / (13 * size)) * 2.4 }];
};
export const torch = (frame, isLit = true) => [
  { form: stick([0, 0, 0], [0, 38, 0], 2.8, 2.4), colors: OAK, base: 2.1, paint: post },
  { form: join(cone([0, 34, 0], 9, 3.4, 6.4), torus([0, 43, 0], 6, 1.2), torus([0, 34, 0], 3.4, 1.1)), colors: IRON, base: 2.6, seam: 1 },
  ...(isLit ? flame(0, 43, 0, frame, 1.15) : []), boulder([-6, 2, 3], [6, 5, 5], 6), boulder([6, 2, 4], [6, 4, 5], 13),
];
/** Un portique de mine, sa lanterne et ses planches clouées. */
const beams = () => [
  { form: flip(join(box([37, 38, 0], [5.4, 38, 5.4], 1), box([37, 3, 0], [8, 3.4, 7.6], 1))), colors: OAK, base: 2.1, paint: (x, y, z) => post(x, y, z) + (y % 26 < 1.4 ? -1.2 : 0) },
  { form: box([0, 80, 0], [52, 6, 6.6], 1), colors: OAK, base: 2.3, seam: 1.4, paint: (x, y, z) => wood(x * 0.5, y * 2, z) + (Math.abs(Math.abs(x) - 37) < 1.4 ? 0.9 : 0) },
  { form: flip(turn(box([24, 62, 0], [2.6, 15, 3], 0.6), 0.78, [0, 1], [24, 62, 0])), colors: DARK, base: 2.4, seam: 1.2, paint: wood },
  { form: flip(join(...[-1, 1].map((k) => box([37, 76, k * 7], [6.6, 1.6, 0.8])))), colors: IRON, base: 2.7, seam: 0.8 },
  { form: stick([0, 74, 2], [0, 66, 2], 0.8), colors: IRON, base: 2.4, seam: 0.8 },
  { form: join(cone([0, 63, 2], 4, 5, 1.6), cone([0, 49, 2], 2, 5, 5)), colors: IRON, base: 2.6, seam: 1 },
  { form: cone([0, 51, 2], 12, 4, 4.2), colors: FLAME, base: 4.2, seam: 0.8, paint: (x) => (Math.abs(Math.abs(x) - 2.4) < 0.6 ? { colors: IRON, by: 0 } : 0.4) },
  boulder([-47, 4, 5], [11, 9, 8], 7), boulder([47, 3, 6], [10, 7, 8], 17),
];
const STEELY = ramp('#1d1a30 #3a3a58 #5c6080 #828aa6 #aeb6c8 #d8dde6 #f8fafc');
const RUST = ramp('#3a1a1a #5e2f26 #8a4a30 #b06a3e #cf9058 #e8b880 #f8dcb0');
const wagon = () => [
  { form: cut((x, y, z) => { const k = 1 + (y - 24) * 0.011; return box([0, 24, 0], [27, 14, 16], 2.4)(x / k, y, z / k) * 0.86; }, box([0, 36, 0], [25.4, 8, 14.4], 1)), colors: STEELY, base: 2.2, paint: (x, y, z) => (y > 35.4 ? 1.2 : valueNoise((x + z) / 6, y / 4, 8) > 0.5 ? { colors: RUST, by: 0 } : (Math.abs(y - 17) < 1.3 || Math.abs(Math.abs(x) - 17) < 1.6 ? 1 : 0) + grain(x, y, z, 2.6, 5) * 0.8) },
  ...[...cluster(VIOLET, [[-10, 0, 54, 6, -0.12], [3, -4, 60, 6.6, 0.06], [15, 2, 50, 5.6, 0.16]]), ...cluster(AZURE, [[-3, 7, 48, 5, -0.05, 0.05], [9, 8, 44, 4.6, 0.1, 0.05], [-18, 5, 44, 4.6, -0.12]])].map((part) => ({ ...part, form: both(part.form, (x, y) => 30 - y) })),
  { form: join(...[-15, 15].flatMap((x) => [15, -15].map((z) => join(hoop([x, 7, z], 5.4, 1.7), box([x, 7, z], [5, 0.9, 0.9]), box([x, 7, z], [0.9, 5, 0.9]), ball([x, 7, z], 2))))), colors: IRON, base: 2.7, seam: 1 },
  { form: box([0, 9.4, 0], [24, 1.6, 12]), colors: DARK, base: 1.8 },
];


/** Le butoir au bout de la voie : deux poteaux, une traverse ferrée et un tas de pierres. */
const buffer = () => [
  { form: join(...[-13, 13].flatMap((z) => [box([0, 11, z], [3, 11, 3], 0.8), stick([4, 16, z], [16, 1, z], 2.2, 2.2)])), colors: OAK, base: 2.2, paint: post },
  { form: box([-3.4, 16, 0], [2.6, 4, 19], 0.8), colors: OAK, base: 2.6, seam: 1.2, paint: (x, y, z) => (Math.abs(Math.abs(z) - 13) < 2.4 ? { colors: IRON, by: 0.6 } : wood(z * 0.5, y * 2, x)) },
  boulder([13, 4, 0], [8, 7, 9], 6), boulder([18, 3, 12], [6, 5, 6], 11), boulder([17, 3, -11], [6, 5, 6], 15),
];
/** Un bout de voie : deux rails sur leurs traverses. */
const rails = () => [
  { form: join(...[-54, -36, -18, 0, 18, 36, 54].map((x, i) => box([x, 0.6, (i % 2) * 0.8], [4, 1.4, 21], 0.6))), colors: OAK, base: 2.3, paint: (x, y, z) => wood(z * 0.5, x, y) },
  { form: join(...[-13, 13].map((z) => box([0, 3.4, z], [63.5, 1.8, 1.5], 0.4))), colors: STEELY, base: 3, seam: 1, paint: (x, y) => (y > 4.6 ? 1.4 : 0) },
];
const tools = () => [
  { form: cone([-14, 0, -2], 24, 10.4, 10.4), colors: OAK, base: 2.2, paint: (x, y, z, n) => (n[1] > 0.7 ? { colors: DARK, by: -0.6 } : Math.floor(Math.atan2(z + 2, x + 14) * 4) % 2 ? 0.5 : -0.3) },
  { form: join(...[4, 12, 20].map((y) => torus([-14, y, -2], 10.6, 1.1))), colors: IRON, base: 2.8, seam: 0.9 },
  { form: join(box([14, 8, 4], [13, 8, 9.5], 0.8)), colors: DARK, base: 2.4, paint: (x, y, z, n) => (n[1] > 0.7 ? 0.4 : y % 5.4 < 0.9 ? -1.2 : Math.abs(Math.abs(x - 14) - 11) < 1 ? 0.8 : 0) + wood(x, y, z) },
  ...cluster(AZURE, [[8, 2, 30, 4, -0.1], [16, 4, 34, 4.6, 0.08], [21, 7, 27, 3.8, 0.15]]).map((part) => ({ ...part, form: both(part.form, (x, y) => 15 - y) })),
  { form: stick([-3, 0, 12], [-9, 40, 2], 1.6), colors: OAK, base: 2.8, seam: 1, paint: post },
  { form: (x, y, z) => { const a = Math.hypot(x + 9, y - 12, (z - 2) * 1) - 28; return Math.max(Math.abs(a) - 1.8 + Math.abs(x + 9) * 0.075, Math.abs(z - 2) - 2, 30 - y); }, colors: STEELY, base: 3, seam: 1, paint: (x) => (Math.abs(x + 9) > 12 ? 1.2 : 0) },
];

// ── Le lac ───────────────────────────────────────────────────────────────────
/** Une barque tirée au bord, sa lanterne à la proue et ses rames. */
const boat = () => {
  const hull = (grow, lift, over = 0) => (x, y, z) => { const wide = 17 * (1 - Math.min(1, Math.abs(x / 47) ** 2.6)) + grow; const keel = Math.abs(x / 47) ** 3 * 9; return Math.max((Math.abs(z) - Math.max(0.2, wide) * (0.6 + Math.min(1, Math.max(0, y - keel) / 16) * 0.4)) * 0.7, keel + lift - y, y - 16 - over - Math.abs(x / 47) ** 3 * 8, (Math.abs(x) - 47 - grow) * 0.8); };
  return [
    { form: cut(hull(0, 0), hull(-2.6, 3, 9)), colors: OAK, base: 2.3, paint: (x, y, z) => { const rise = Math.abs(x / 47) ** 3 * 8; return y - rise > 14 ? 1.2 : ((y - rise * 0.8) % 4.6 + 4.6) % 4.6 < 0.9 ? -1.4 : wood(x * 0.6, y, z); } },
    { form: both(join(...[-20, 4, 26].map((x) => box([x, 11.5, 0], [3.4, 1.4, 15.4]))), hull(-1.4, 2)), colors: DARK, base: 2.8, seam: 1.2, paint: wood },
    { form: join(stick([-34, 15, 9], [22, 15.4, 13], 1.2), egg([28, 15.4, 13.6], [9, 1, 3.4])), colors: CREAM, base: 2, seam: 1, paint: wood },
    { form: join(stick([-45, 20, 0], [-47, 44, 0], 1.3), stick([-47, 44, 0], [-39, 45, 0], 1.1)), colors: IRON, base: 2.6, seam: 1 },
    { form: join(cone([-39, 40, 0], 3, 4, 1.2), cone([-39, 29, 0], 1.6, 4, 4)), colors: IRON, base: 2.7, seam: 0.8 },
    { form: cone([-39, 30.6, 0], 9.4, 3.2, 3.4), colors: FLAME, base: 4.4, seam: 0.6 },
  ];
};
/** Des nénuphars de grotte : feuilles rondes et fleur de lumière. */
const lilies = () => [
  { form: join(...[[-13, 2, 11], [9, -5, 9], [14, 8, 7], [-3, 10, 6]].map(([x, z, r]) => cut((px, py, pz) => Math.max(Math.hypot(px - x, pz - z) - r, py - 1.6), (px, py, pz) => Math.abs(pz - z - 1) * 1.6 - (px - x)))), colors: MOSS, base: 1.5, paint: (x, y, z) => (valueNoise(x / 3, z / 3, 2) > 0.3 ? 0.7 : 0) },
  ...[[-13, 2, 1], [10, -5, 0.8]].flatMap(([x, z, k]) => [
    { form: join(...Array.from({ length: 7 }, (_, i) => egg([x + Math.cos((i / 7) * TAU) * 4 * k, 4 * k, z + Math.sin((i / 7) * TAU) * 4 * k], [2.6 * k, 3.6 * k, 2.6 * k]))), colors: AZURE, base: 3, seam: 0.8, paint: (px, py) => py / 4 },
    { form: ball([x, 5 * k, z], 2.6 * k), colors: CREAM, base: 4, seam: 0.6 },
  ]),
];

// ── La salle des cristaux ────────────────────────────────────────────────────
/** Une géode ouverte, plus haute que le joueur, tapissée d'améthyste. */
const geode = () => {
  const [cy, R] = [36, 40];
  const next = random(9);
  const teeth = Array.from({ length: 34 }, () => { const [a, k] = [next() * TAU, 0.34 + next() * 0.56]; return [Math.cos(a) * k * 30, cy + Math.sin(a) * k * 30, k, next()]; });
  return [
    { form: cut(both(egg([0, cy, -4], [R + 6, R, 26]), crag([0, cy, -4], [R + 9, R + 4, 30], 44, 12)), egg([0, cy, 24], [R - 3, R - 7, 31])), colors: ROCK, base: 2, paint: (x, y, z, n) => { const rim = Math.hypot(x / (R - 3), (y - cy) / (R - 7)); return z > 5 && rim < 1.06 ? { colors: CREAM, by: 0.2 } : rough(x, y, z); } },
    { form: egg([0, cy, -5], [R - 5, R - 9, 8]), colors: VIOLET, base: 1.4, seam: 0.8, paint: (x, y, z) => valueNoise(x / 3, y / 3, 6) * 1.4 },
    ...teeth.map(([x, y, k, luck], i) => { const len = 9 + luck * 9; const at = [x * 0.62, cy + (y - cy) * 0.62, 6 + len - k * 8]; return { form: (px, py, pz) => { const b = [x, y, -2]; const d = at.map((v, j) => v - b[j]); const l = d.reduce((s, v) => s + v * v, 0); const t = Math.min(1.2, Math.max(0, ((px - b[0]) * d[0] + (py - b[1]) * d[1] + (pz - b[2]) * d[2]) / l)); const q = [px - b[0] - d[0] * t, py - b[1] - d[1] * t, pz - b[2] - d[2] * t]; return (Math.max(Math.abs(q[0]) + Math.abs(q[1]) * 0.5, Math.abs(q[1]) + Math.abs(q[2]) * 0.6) - 4.6 * (1 - t * 0.95)) * 0.62; }, colors: i % 5 === 0 ? ROSE : VIOLET, base: 2.4 + luck * 0.7, seam: 0.8 }; }),
    boulder([-38, 3, 14], [13, 9, 9], 4), boulder([38, 3, 15], [12, 8, 9], 10),
  ];
};
/** Le cœur de la grotte : un cristal qui flotte et tourne lentement au-dessus de sa couronne. */
const heart = (frame) => {
  const phase = (frame / 8) * TAU;
  const lift = 66 + Math.sin(phase) * 2.6;
  const spin = phase / 6;
  const gem = (x, y, z) => { let hex = -Infinity; for (let i = 0; i < 6; i++) hex = Math.max(hex, x * Math.cos(spin + (i * TAU) / 6) + z * Math.sin(spin + (i * TAU) / 6)); const v = y - lift; return Math.max(hex - 17, (hex + (v > 0 ? v * 0.62 : -v * 0.5) - 21) * 0.84); };
  return [
    { form: join(cone([0, 0, 0], 6, 44, 42), cone([0, 6, 0], 6, 34, 32)), colors: ROCK, base: 2.2, paint: (x, y, z, n) => { const a = Math.atan2(z, x); return n[1] > 0.7 ? (Math.abs(Math.hypot(x, z) - 27) < 1.6 || (Math.hypot(x, z) < 26 && Math.abs(((a / TAU) * 6 + 6.5) % 1 - 0.5) < 0.05) ? { colors: AZURE, by: 1.6 } : rough(x, y, z) * 0.6) : Math.abs(((a / TAU) * 18 + 18) % 1) < 0.08 ? -1.2 : rough(x, y, z); } },
    ...Array.from({ length: 6 }, (_, i) => { const a = (i / 6) * TAU + 0.5; return prism([Math.cos(a) * 36, Math.sin(a) * 30], 27 + (i % 2) * 9, 5.4, i % 2 ? VIOLET : AZURE, [Math.cos(a) * 0.34, Math.sin(a) * 0.3], i + 2); }),
    { form: gem, colors: AZURE, base: 2.6, seam: 1.2, paint: (x, y, z) => { const a = (((Math.atan2(z, x) - spin) / (TAU / 6)) % 1 + 1.5) % 1; return (Math.abs(a - 0.5) > 0.44 ? 1.2 : 0) + (y - lift) * 0.03 + (valueNoise((x + y) / 7, (y - x) / 9, 3) > 0.5 ? 0.8 : 0); } },
    ...[0, 1, 2].map((i) => { const a = phase / 1 + (i / 3) * TAU; return { form: egg([Math.cos(a) * 27, lift - 8 + Math.sin(a * 2) * 3, Math.sin(a) * 27], [2.6, 5, 2.6]), colors: [ROSE, VIOLET, GOLD][i], base: 3.6, seam: 0.8 }; }),
  ];
};
/** Une paroi où dort le fossile d'une ammonite. */
const fossil = () => [
  { form: both(crag([0, 24, 0], [36, 32, 15], 25, 11), box([0, 24, -3], [40, 40, 13])), colors: ROCK, base: 2.1, paint: (x, y, z) => {
    const [u, v] = [x + 1, y - 26]; const r = Math.hypot(u, v); const a = Math.atan2(v, u);
    if (z < 3 || r > 19) return rough(x, y, z);
    const coil = ((Math.sqrt(r) * 0.95 - a / TAU) % 1 + 1) % 1;
    return { colors: CREAM, by: coil < 0.24 ? -2.6 : (((a * 26) / TAU + r * 0.09 + 99) % 1 < 0.22 ? -1.3 : 0) - 0.3 + coil };
  } }, boulder([-31, 3, 9], [10, 8, 7], 3), boulder([30, 3, 10], [11, 7, 7], 6), ...shroom(23, 14, 9, 5.4, 0, 2),
];
const tealMoss = () => [{ form: join(...[[-9, 0, 12, 3.6], [6, -3, 11, 3], [3, 6, 10, 2.6]].map(([x, z, r, h]) => egg([x, 0, z], [r, h, r * 0.66]))), colors: MOSS, base: 1.1, soft: true, paint: (x, y, z) => (valueNoise(x / 2, z / 2, 5) > 0.35 ? 1 : 0) }, ...[[-10, 1], [2, 5], [9, -3]].map(([x, z]) => ({ form: join(stick([x, 0, z], [x, 7, z], 0.6), ball([x, 7.6, z], 1.6)), colors: CAP, base: 3.4, seam: 0.6 }))];

const TALL = { plunge: 0.6, punch: 0.75 };
const HIGH = { plunge: 0.42, punch: 0.8, reach: 210 };
/** L'entrée de la grotte : une arche de roche ouverte sur le jour, étayée de bois, avec ses lierres et quelques marches qui descendent vers nous. */
const DAY = ramp('#4d8a5a #6fb06a #9ccf7e #bfe6c0 #d8f2ec #f2fbf0 #fffff4');
const IVY = ramp('#143a34 #1f5a40 #34804a #56a452 #86c45e #bcdf80 #eaf6b0');
const mouth = () => {
  const hole = (x, y) => (y < 66 ? Math.abs(x) - 43 - Math.sin(y / 9) * 1.4 : Math.hypot(x, (y - 66) * 1.25) - 43);
  const next = random(8);
  const strands = Array.from({ length: 13 }, (_, i) => { const x = -44 + i * 7.4 + next() * 4; return [x, 66 + Math.sqrt(Math.max(0, 43 * 43 - x * x)) / 1.25 + 5, 12 + next() * 30 * (Math.abs(x) / 60 + 0.35), i]; });
  return [
    // Dehors : le ciel, les bois au loin, la prairie.
    { form: box([0, 58, -13], [46, 58, 1]), colors: DAY, base: 3, seam: 0, paint: (x, y) => {
      const far = 46 + valueNoise(x / 9, 2, 3) * 9 + (Math.abs(((x + 90) % 13) - 6.5) < 3 ? 4 : 0); const near = 33 + valueNoise(x / 13, 5, 8) * 6;
      const sun = Math.hypot(x - 14, y - 60);
      return y > far ? 2.2 + (sun < 9 ? 1 : 0) + (valueNoise(x / 14, y / 5, 4) > 0.42 ? 0.8 : 0) : y > near ? -2.2 + (far - y < 3 ? 0.8 : 0) : (Math.abs(x + (y - 12) * 0.5) < 15 - (y - 12) * 0.5 ? { colors: CREAM, by: 0.6 } : -1 + valueNoise(x / 5, y / 3, 6) * 0.8);
    } },
    { form: (x, y, z) => Math.max(join(crag([-56, 40, -4], [44, 64, 26], 4), crag([56, 42, -4], [44, 66, 26], 9), crag([0, 104, -6], [62, 40, 24], 14), crag([-34, 92, -4], [40, 40, 24], 17), crag([36, 92, -4], [42, 40, 26], 23))(x, y, z), -hole(x, y) * 0.85), colors: ROCK, base: 2.1, seam: 1.5, paint: (x, y, z, n) => {
      const rim = hole(x, y);
      return rim < 5 ? { colors: ROCK, by: 1.7 - rim * 0.2 } : n[1] > 0.62 && valueNoise(x / 9, z / 7, 4) > 0 ? { colors: IVY, by: 0.3 + grain(x, y, z, 2, 6) } : rough(x, y, z) + (Math.floor(y / 14 + valueNoise(x / 14, z / 9, 5)) % 2 ? 0.3 : -0.3);
    } },
    // Les marches, baignées de jour.
    ...Array.from({ length: 4 }, (_, i) => ({ form: box([0, 16 - i * 4 - 2, 2 + i * 10], [41 + i * 3, 2 + (i ? 0 : 1), 7], 1), colors: ROCK, base: 4 - i * 0.45, seam: 1.4, paint: (x, y, z, n) => (n[1] > 0.5 ? { colors: CREAM, by: 0.6 - i * 0.8 - (Math.abs(x) > 34 - i * 2 ? 1 : 0) } : -1) })),
    // Les étais et leurs lanternes.
    { form: flip(join(box([47, 40, 15], [5, 40, 5], 1), box([47, 3, 15], [7, 3.4, 7], 1))), colors: OAK, base: 2.3, paint: (x, y, z) => post(x, y, z) + (y % 26 < 1.4 ? -1.2 : 0) },
    { form: box([0, 84, 16], [60, 5.6, 5.6], 1), colors: OAK, base: 2.6, seam: 1.4, paint: (x, y, z) => wood(x * 0.5, y * 2, z) },
    { form: flip(turn(box([35, 71, 15], [2.4, 14, 2.6], 0.6), 0.78, [0, 1], [35, 71, 15])), colors: DARK, base: 2.4, seam: 1.2, paint: wood },
    ...[-1, 1].flatMap((k) => [{ form: join(stick([k * 47, 70, 20], [k * 47, 70, 28], 1), cone([k * 47, 64, 28], 5, 5.4, 1.4), cone([k * 47, 49, 28], 2, 5, 5)), colors: IRON, base: 2.6, seam: 1 }, { form: cone([k * 47, 51, 28], 13, 4.2, 4.4), colors: FLAME, base: 4.2, seam: 0.8 }]),
    // Les lierres et les herbes du seuil.
    ...strands.map(([x, y, long, i]) => ({ form: join(...Array.from({ length: Math.ceil(long / 5) }, (_, k) => egg([x + Math.sin(k * 1.1 + i) * 1.8, y - k * 5, 17], [3.4 - k * 0.16, 3, 2]))), colors: IVY, base: 2.5 + (i % 3) * 0.4, seam: 1 })),
    { form: join(...Array.from({ length: 22 }, (_, i) => { const x = (i % 2 ? 1 : -1) * (48 + ((i * 17) % 44)); return stick([x, 0, 22 + ((i * 7) % 12)], [x + ((i * 5) % 7) - 3, 9 + (i % 5) * 1.6, 23 + ((i * 7) % 12)], 1.5, 0.3); })), colors: IVY, base: 2.9, seam: 0.9 },
    boulder([-80, 5, 22], [15, 13, 11], 7), boulder([82, 4, 20], [14, 12, 11], 17), boulder([64, 2, 30], [8, 6, 7], 21),
  ];
};

// ── L'entrée, vue du dehors ───────────────────────────────────────────────────
const CLIFFSIDE = ramp('#241b26 #463842 #68565e #8c787c #b2a09f #ded0c8 #f6eee6');
/** Une arche de roche dans la falaise : à travers elle, on voit la galerie où l'on s'enfonce. */
const gate = () => {
  const hole = (x, y) => (y < 52 ? Math.abs(x) - 50 - Math.sin(y / 8) * 1.8 - valueNoise(y / 7, x > 0 ? 3 : 8) * 2.4 : Math.hypot(x, (y - 52) * 1.18) - 50 - valueNoise(x / 8, 4) * 2.4);
  const next = random(5);
  const arch = (x) => 52 + Math.sqrt(Math.max(0, 50 * 50 - x * x)) / 1.18;
  const vines = Array.from({ length: 15 }, (_, i) => { const x = -47 + i * 6.7 + next() * 3; return [x, arch(x) + 6, 8 + next() * 20 + Math.abs(x) * 0.34, i]; });
  const mass = join(crag([-80, 30, -4], [38, 58, 25], 4, 13), crag([82, 32, -4], [40, 60, 25], 9, 13), crag([-58, 78, -5], [42, 40, 24], 17, 12), crag([56, 82, -5], [46, 40, 24], 23, 12), crag([-4, 106, -5], [56, 30, 22], 14, 12), crag([-112, 14, 0], [24, 30, 18], 31), crag([114, 12, 0], [24, 28, 18], 37));
  return [
    { form: (x, y, z) => Math.max(mass(x, y, z), -hole(x, y) * 0.85), colors: CLIFFSIDE, base: 2.2, seam: 1.5, paint: (x, y, z, n) => {
      const rim = hole(x, y);
      if (z < 2 && rim < 3) return { colors: CLIFFSIDE, by: -1.6 };
      if (rim < 6) return 1 - rim * 0.12 + grain(x, y, z, 3, 7) * 0.6;
      if (n[1] > 0.5 && valueNoise(x / 10, z / 7, 4) > -0.25) return { colors: IVY, by: 0.7 + grain(x, y, z, 2, 6) };
      return rough(x, y, z) + (valueNoise(x / 6, y / 26, 9) > 0.45 ? -0.9 : 0) + (Math.floor(y / 15 + valueNoise(x / 14, z / 9, 5)) % 2 ? 0.35 : -0.25);
    } },
    // Des touffes d'herbe et de fleurs en haut de l'arche.
    { form: join(...Array.from({ length: 34 }, (_, i) => { const x = -88 + i * 5.4 + next() * 3; const y = Math.abs(x) < 40 ? 130 : Math.abs(x) < 70 ? 112 : 84; return stick([x, y - 8, 4 + next() * 8], [x + next() * 8 - 4, y + 4 + next() * 7, 6], 1.7, 0.3); })), colors: IVY, base: 3, seam: 0.8 },
    ...vines.map(([x, y, long, i]) => ({ form: join(...Array.from({ length: Math.ceil(long / 5) }, (_, k) => egg([x + Math.sin(k * 1.1 + i) * 1.9, y - k * 5, 20], [3.6 - k * 0.14, 3.1, 2.2]))), colors: IVY, base: 2.4 + (i % 3) * 0.5, seam: 1 })),
    // Deux lanternes accrochées à la roche.
    ...[-1, 1].flatMap((k) => [{ form: join(stick([k * 66, 62, 18], [k * 66, 63, 31], 1.3), cone([k * 66, 55, 31], 5, 6, 1.4), cone([k * 66, 38, 31], 2, 5.6, 5.6)), colors: IRON, base: 2.6, seam: 1 }, { form: cone([k * 66, 40, 31], 15, 4.7, 5), colors: FLAME, base: 4.2, seam: 0.8, paint: (x) => (Math.abs(Math.abs(x - k * 66) - 2.8) < 0.6 ? { colors: IRON, by: 0 } : 0.4) }]),
    { form: join(...Array.from({ length: 40 }, (_, i) => { const x = (i % 2 ? 1 : -1) * (50 + ((i * 17) % 78)); return stick([x, 0, 20 + ((i * 7) % 14)], [x + ((i * 5) % 7) - 3, 8 + (i % 5) * 1.8, 22 + ((i * 7) % 14)], 1.6, 0.3); })), colors: IVY, base: 2.9, seam: 0.9 },
    ...[[-66, 5, 24, 13, 7], [70, 4, 24, 12, 17], [-104, 5, 22, 14, 21], [98, 5, 23, 15, 27]].map(([x, y, z, size, seed]) => ({ ...boulder([x, y, z], [size, size * 0.8, size * 0.8], seed), colors: CLIFFSIDE })),
  ];
};

// ── Les pièces maîtresses des salles ───────────────────────────────────────────
const STREAM = ramp('#1f4f86 #2f7cb8 #58abd8 #8fd0ec #c0e8f8 #e8f8ff #ffffff');
/** Une source jaillit d'une faille de la paroi et tombe dans l'eau. */
const spring = (frame) => {
  const LOOP = 32;
  const slide = (x, y, k) => { const v = (((y + (frame / 8) * LOOP) % LOOP) + LOOP) % LOOP; const t = v / LOOP; return valueNoise(x, v / 9, k) * (1 - t) + valueNoise(x, (v - LOOP) / 9, k) * t; };
  const wide = (y) => 17 + (1 - y / 56) * 7 + Math.sin(y / 9) * 1.2;
  return [
    { form: cut(join(crag([-26, 48, -6], [17, 17, 11], 3), crag([26, 47, -6], [18, 18, 11], 8), crag([0, 66, -6], [30, 12, 12], 12)), box([0, 48, 4], [17, 9, 12], 4)), colors: ROCK, base: 2.1, paint: (x, y, z, n) => (n[1] > 0.55 && valueNoise(x / 6, z / 5, 4) > 0 ? { colors: MOSS, by: 0.6 } : rough(x, y, z)) },
    { form: box([0, 48, -7], [18, 9, 1]), colors: ROCK, base: -1.6 },
    { form: (x, y, z) => Math.max(Math.abs(x) - wide(y), Math.abs(z - 4 - (1 - Math.min(1, y / 52)) * 8 - Math.cos(x / 5) * 1.6) - 2.6, y - 52, -y) * 0.7, colors: STREAM, base: 2.5, seam: 0.6, paint: (x, y) => { const strand = slide(x / 2.1, y, 2) + slide(x / 5, y, 7) * 0.7; return (strand > 0.42 ? 1.8 : strand > 0.1 ? 0.8 : strand > -0.4 ? 0 : -0.9) + (y < 12 ? (12 - y) / 7 : 0) - (Math.abs(x) > wide(y) - 2 ? 1 : 0); } },
    { form: join(...Array.from({ length: 11 }, (_, i) => { const a = (i / 10) * Math.PI; const beat = Math.sin((frame / 8) * TAU + i * 2.1); return egg([Math.cos(a) * 27, 1.4 + beat * 1.2, 12 + Math.sin(a) * 9], [6 + beat, 4 + beat, 5]); })), colors: STREAM, base: 4.4, seam: 0.6, paint: (x, y, z) => valueNoise(x / 3, z / 3 + frame, 4) * 1.3 },
    boulder([-33, 3, 10], [10, 8, 8], 5), boulder([33, 3, 11], [11, 7, 8], 9),
  ];
};
const FOSSIL = ramp('#4a3440 #7a5c56 #a88870 #cfb292 #e8d2b0 #f8ecd2 #fffaf0');
/** Un très grand Pokémon d'autrefois, endormi dans le sable : crâne, échine, côtes et queue. */
const skeleton = () => {
  const spine = Array.from({ length: 22 }, (_, i) => { const t = i / 21; const x = -44 + t * 128; return [x, 30 + Math.sin(t * Math.PI * 0.9) * 17 - t * t * 38, Math.sin(t * 3.2) * -7, 5.4 - Math.abs(t - 0.32) * 5]; });
  const rib = (x, top, z, R, k) => (px, py, pz) => { const [u, v] = [pz - z, (py - top + R * 0.92) * 0.94]; const lean = (px - x) + (top - py) * 0.16; return Math.max(Math.hypot(Math.hypot(u, v) - R, lean) - 2.5 + Math.max(0, top - py) * 0.02 * k, py - top - 1); };
  const skull = [-72, 21, 6];
  return facing([
    { form: join(...spine.map(([x, y, z, r]) => egg([x, y, z], [r * 0.72, r, r]))), colors: FOSSIL, base: 2.6, seam: 1, paint: (x, y, z) => grain(x, y, z, 2, 4) * 0.7 },
    { form: join(...spine.slice(1, 17).map(([x, y, z, r]) => stick([x, y + r * 0.6, z], [x + 3, y + r * 2.1, z], 1.6, 0.8))), colors: FOSSIL, base: 2.7, seam: 1 },
    ...spine.slice(2, 11).map(([x, y, z], i) => ({ form: rib(x, y, z, 24 - Math.abs(i - 3) * 2.2, 1), colors: FOSSIL, base: 2.5, seam: 1.2, paint: (px, py, pz) => grain(px, py, pz, 2, 4) * 0.7 + (py < 5 ? -0.8 : 0) })),
    { form: join(stick([-46, 28, 1], [-60, 24, 4], 4.4, 4)), colors: FOSSIL, base: 2.4, seam: 1 },
    { form: cut(join(egg(skull, [17, 14, 14]), egg([-90, 14, 8], [16, 8.4, 10]), egg([-73, 7, 7], [18, 5, 11])), ball([-77, 25, 19], 5.4), ball([-70, 25, -8], 5), ball([-101, 17, 14], 2.2), box([-92, 9.4, 8], [18, 1.2, 16])), colors: FOSSIL, base: 2.8, seam: 1.4, paint: (x, y, z) => grain(x, y, z, 2.4, 4) * 0.8 + (Math.hypot(x + 77, y - 25) < 6.4 ? -1.6 : 0) + (valueNoise(x / 7, y / 3, 12) > 0.6 ? -0.7 : 0) },
    { form: join(...[-104, -99, -94, -89, -84].map((x) => cone([x, 6.6, 15.4 + Math.abs(x + 92) * -0.12], 4.6, 1.7, 0.4))), colors: CREAM, base: 4, seam: 0.8 },
    { form: join(stick([-62, 32, 14], [-50, 47, 20], 3.6, 0.6), stick([-62, 32, -3], [-49, 47, -8], 3.4, 0.6)), colors: FOSSIL, base: 3, seam: 1.2 },
    { form: join(stick([-26, 26, 14], [-34, 8, 26], 3.4, 2.6), stick([-34, 8, 26], [-44, 1, 30], 2.8, 2), stick([46, 20, 8], [42, 5, 24], 3.6, 2.6), stick([42, 5, 24], [32, 1, 30], 2.8, 2)), colors: FOSSIL, base: 2.6, seam: 1.2 },
    // Le sable où il dort encore à moitié.
    { form: join(egg([6, -3, 6], [66, 7, 25]), egg([-78, -4, 10], [32, 7, 18]), egg([74, -4, 0], [28, 6, 14])), colors: ramp('#69524f #8c7261 #ab9075 #c3aa8a #d8c3a2 #f0dfbe #fbf0d8'), base: 1.7, soft: true, paint: (x, y, z) => valueNoise(x / 9, z / 4, 3) * 0.9 },
  ], 0.42);
};
/** Des racines percent la voûte et descendent le long de la paroi. */
const roots = () => {
  const next = random(12);
  const strand = (x, long, thick, k) => { const points = Array.from({ length: 9 }, (_, i) => [x + Math.sin(i * 0.9 + k) * (2 + i * 0.7), 74 - (i / 8) * long, -1 + Math.cos(i * 0.7 + k) * 2.4]); return join(...points.slice(1).map((to, i) => stick(points[i], to, thick * (1 - i / 9), thick * (1 - (i + 1) / 9)))); };
  return [
    ...[[-24, 48, 3.4], [-13, 70, 4.4], [-2, 56, 3.6], [8, 72, 4.8], [19, 44, 3.2], [28, 60, 3.6]].map(([x, long, thick], k) => ({ form: strand(x, long, thick, k * 1.7), colors: OAK, base: 2.1 + (k % 3) * 0.3, seam: 1, paint: (px, py, pz) => post(px, py, pz) * 0.8 })),
    { form: join(...Array.from({ length: 52 }, (_, i) => { const x = -36 + (i % 26) * 2.9 + next() * 2; return egg([x, 76 - next() * (8 + 13 * Math.abs(Math.sin(x / 6 + 1))), 4 + next() * 3], [4.4, 3.2, 2.8]); })), colors: IVY, base: 2.8, seam: 0.9, paint: (x, y, z) => grain(x, y, z, 2, 5) },
  ];
};

export const CAVERNS = [
  { id: 'cave_gate', parts: gate, girth: 44, view: { plunge: 0.42, punch: 0.65, reach: 230 } },
  { id: 'cave_spring', parts: spring, frames: 8, view: { plunge: 0.42, punch: 0.6 } },
  { id: 'cave_skeleton', parts: skeleton, girth: 30, view: { plunge: 0.62, punch: 0.75, reach: 200 } },
  { id: 'cave_roots', parts: roots, view: { plunge: 0.3, punch: 0.6 } },
  { id: 'cave_mouth', parts: mouth, girth: 40, view: { plunge: 0.42, punch: 0.6, reach: 210 } },
  { id: 'cave_stalagmite', parts: stalagmite, view: TALL },
  { id: 'cave_stalagmites', parts: stalagmites, view: HIGH },
  { id: 'cave_mites', parts: mites, view: TALL },
  { id: 'cave_pillar', parts: pillar, girth: 32, view: HIGH },
  { id: 'cave_azure', parts: azure, view: TALL },
  { id: 'cave_violet', parts: violet, view: HIGH },
  { id: 'cave_rose', parts: rose, view: TALL },
  { id: 'cave_shroom_giant', parts: shroomGiant, girth: 20, view: { plunge: 0.5, punch: 0.75 } },
  { id: 'cave_shrooms', parts: shrooms, view: TALL },
  { id: 'cave_rock_big', parts: rockBig },
  { id: 'cave_rock_small', parts: rockSmall },
  { id: 'cave_torch', parts: torch, frames: 6, view: TALL },
  { id: 'cave_beams', parts: beams, view: { plunge: 0.55, punch: 0.7 } },
  { id: 'cave_wagon', parts: wagon, view: TALL },
  { id: 'cave_buffer', parts: buffer, view: TALL },
  { id: 'cave_rails', parts: rails, flat: true },
  { id: 'cave_tools', parts: tools, view: TALL },
  { id: 'cave_boat', parts: boat, view: TALL },
  { id: 'cave_lilies', parts: lilies, flat: true },
  { id: 'cave_geode', parts: geode, view: { plunge: 0.5, punch: 0.75 } },
  { id: 'cave_heart', parts: heart, frames: 8, view: { plunge: 0.58, punch: 0.7 } },
  { id: 'cave_fossil', parts: fossil, view: TALL },
  { id: 'cave_moss', parts: tealMoss, flat: true },
];
