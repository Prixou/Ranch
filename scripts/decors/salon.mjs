// Les gros meubles du salon et la grande roue, sculptés en volume : on voit leur dessus et leur épaisseur, pas seulement leur face.
import { TAU, valueNoise } from './kit.mjs';
import { hash } from './build.mjs';
import { ramp } from './art.mjs';
import { VIOLET } from './garden.mjs';
import { BLUE, CREAM, DARK, FLAME, flip, GOLD, GREEN, IRON, OAK, PINK, RED, STONE, TEAL, wood } from './gifts.mjs';
import { ball, box, cone, cut, egg, join, stick, turn } from './solid.mjs';

const NIGHT = ramp('#15121f #262234 #3a354c #565069 #7d7890 #b3b0c0 #e8e6ee');
const ORANGE = ramp('#5e2414 #a3441a #d86a1e #f58b2c #ffb04e #ffd488 #fff0c4');
const at = (n, make) => Array.from({ length: n }, (_, i) => make(i));

// ── Bibliothèque ─────────────────────────────────────────────────────────────
const TINTS = [RED, BLUE, GOLD, GREEN, VIOLET, TEAL, PINK, ORANGE];
const SHELVES = [9, 31, 53];
/** Des livres debout, serrés ou penchés, entre `from` et `to`. */
const row = (from, to, floor, seed) => {
  const books = [];
  for (let x = from, i = 0; x < to - 2; i++) {
    const [thick, high] = [1.7 + hash(i, seed) * 1.1, 6.4 + hash(i, seed, 3) * 2];
    books.push({ form: box([x + thick, floor + high, 3], [thick - 0.2, high, 6], 0.5), colors: TINTS[Math.floor(hash(i, seed, 7) * 8)], base: 2.8, seam: 0.9, paint: (px, py) => (Math.abs(py - floor - high * 1.5) < 0.7 || Math.abs(py - floor - 2.6) < 0.6 ? { colors: GOLD, by: 0.8 } : 0) });
    x += thick * 2;
  }
  return books;
};
const shelf = () => [
  { form: cut(box([0, 38, 0], [33, 38, 11], 0.6), ...SHELVES.map((y) => box([0, y + 9, 6], [29, 9, 12]))), colors: OAK, base: 2.2, paint: (x, y, z, n) => (z < -4 && n[2] > 0.6 ? { colors: DARK, by: -1.6 } : wood(x, y, z)) },
  { form: join(box([0, 77.6, 0], [35.4, 1.8, 12.8], 0.7), box([0, 3, 1], [34.6, 3, 11.6], 0.6)), colors: OAK, base: 2.7, seam: 1, paint: wood },
  ...row(-28, 2, 53, 2), ...row(14, 28, 53, 5), ...row(-28, -14, 31, 8), ...row(1, 28, 31, 11), ...row(-28, 8, 9, 14),
  // Ce que l'on glisse entre les livres : un pot, une Poké Ball, un coquillage doré.
  { form: cone([8, 53, 4], 6, 2.8, 3.6), colors: ORANGE, base: 2.6, seam: 1 },
  { form: join(ball([8, 62, 4], 4), ball([4.6, 61, 5], 2.8), ball([11.4, 61, 5], 2.8)), colors: GREEN, base: 2.8, seam: 1 },
  { form: ball([-7, 36.4, 4], 5.4), colors: RED, base: 2.7, seam: 1, paint: (x, y, z) => (Math.hypot(x + 7, y - 36.4) < 1.6 && z > 4 ? { colors: CREAM, by: 1.6 } : Math.abs(y - 36.4) < 0.8 ? { colors: NIGHT, by: 0 } : y < 36.4 ? { colors: CREAM, by: 1 } : 0) },
  { form: join(egg([18, 13, 4], [5.4, 4, 4.4]), egg([18, 10, 5], [7, 1.6, 5])), colors: GOLD, base: 2.8, seam: 1 },
  // Sur le dessus : une plante qui retombe et une pile de livres.
  { form: cone([-20, 79, 0], 7, 4, 5.4), colors: BLUE, base: 2.6, seam: 1 },
  { form: join(ball([-20, 89, 0], 5.6), ball([-26, 86, 3], 3.8), ball([-14, 86.6, 3], 4), stick([-26, 85, 6], [-29, 72, 12], 2, 1.2)), colors: GREEN, base: 2.6, seam: 1, paint: (x, y, z, n) => valueNoise((x + z) / 1.8, y / 1.6, 3) * 1.2 + n[1] * 0.6 },
  ...at(3, (i) => ({ form: turn(box([17, 81 + i * 3, 0], [8 - i, 1.4, 6 - i * 0.6], 0.4), 0.12 * (i - 1), [0, 2], [17, 80, 0]), colors: [RED, TEAL, GOLD][i], base: 2.8, seam: 0.9 })),
];

// ── Cheminée ─────────────────────────────────────────────────────────────────
const blocks = (x, y, z, n) => {
  if (n[1] > 0.7) return 0.5 + valueNoise(x / 4, z / 4, 3) * 0.7;
  const r = Math.floor(y / 6.4);
  const u = (((x + z + r * 6 + 220) % 13) + 13) % 13;
  return y % 6.4 < 1.1 || u < 1.1 ? -1.5 : valueNoise(Math.floor((x + z + r * 6 + 220) / 13) * 7, r * 5, 3) * 1.1 + (y % 6.4 > 5.2 ? 0.6 : 0);
};
const fireplace = (frame) => {
  const flick = (cx, size, k) => ({ form: (x, y, z) => { const h = (y - 7) / (size * 2.3); const bend = Math.sin(h * 4 + (frame / 4) * TAU + k) * size * 0.22 * h; return h < 0 || h > 1 ? 9 : (Math.hypot(x - cx - bend, z - 6) - size * (0.9 - h * 0.9) * (0.8 + 0.4 * Math.sin(h * 3 + 0.5))) * 0.6; }, colors: FLAME, base: 2.2, soft: true, paint: (x, y) => 1.7 - ((y - 7) / size) * 1.1 - (Math.abs(x - cx) / size) * 0.9 });
  const hole = (x, y, z) => Math.max(y < 26 ? Math.abs(x) - 22 : Math.hypot(x / 22, (y - 26) / 13) * 13 - 13, 2 - y, -6 - z);
  return [
    { form: box([0, 1.6, 12], [42, 1.8, 16], 0.8), colors: STONE, base: 2.7, paint: (x, y, z) => (((x + 200) % 14) < 0.9 ? -1.3 : valueNoise(x / 5, z / 5, 2) * 0.6) },
    { form: cut(box([0, 26, 0], [38, 26, 13], 0.8), hole), colors: STONE, base: 2.2, paint: (x, y, z, n) => (hole(x, y, z) < 0.8 && z < 12 ? { colors: NIGHT, by: z < -4 ? -0.6 + (y < 16 ? 1.2 : 0) : -0.3 } : Math.abs(hole(x, y, 0) - 2.8) < 2.4 && n[2] > 0.6 && y > 3 ? { colors: ORANGE, by: Math.floor(Math.atan2(y - 20, x) * 6.5 + 40) % 2 ? -0.4 : -1.4 } : blocks(x, y, z, n)) },
    { form: box([0, 74, -5], [28, 24, 7], 0.8), colors: STONE, base: 2.3, seam: 1, paint: blocks },
    { form: box([0, 54.6, 2], [43, 3, 16], 0.8), colors: OAK, base: 2.5, seam: 1.4, paint: wood },
    { form: flip(box([32, 48, 14], [3.4, 4.4, 3], 0.8)), colors: OAK, base: 2.2, seam: 1 },
    { form: join(stick([-13, 5, 9], [12, 6, 5], 3), stick([13, 5, 9], [-10, 6, 4], 3), stick([-9, 9.4, 7], [10, 10, 6], 2.6)), colors: DARK, base: 2.6, seam: 1, paint: (x) => (Math.abs(x) > 11 ? { colors: OAK, by: 1 } : 0) },
    flick(-7, 5.4, 1), flick(7, 5.8, 3), flick(0, 8, 0),
    // Le manteau : pendule, vase et bougies ; au-dessus, un cadre.
    { form: box([0, 76, 2.4], [14, 11, 1.2], 0.5), colors: GOLD, base: 2.6, seam: 1, paint: (x, y, z, n) => (n[2] < 0.6 || Math.max(Math.abs(x) - 11.4, Math.abs(y - 76) - 8.4) > 0 ? 0 : y < 72 + Math.sin(x / 3) * 1.6 ? { colors: GREEN, by: 1 } : Math.hypot(x - 5, y - 80) < 2.4 ? { colors: GOLD, by: 2 } : { colors: BLUE, by: 1.8 }) },
    { form: join(cone([26, 57.6, 6], 13, 6, 5), ball([26, 71, 6], 4.6)), colors: OAK, base: 2.6, seam: 1, paint: (x, y, z) => (z > 8 && Math.hypot(x - 26, y - 65) < 4 ? { colors: CREAM, by: Math.hypot(x - 26, y - 65) < 1 || (Math.abs(x - 26) < 0.6 && y > 65) || (Math.abs(y - 65) < 0.6 && x > 26) ? -3 : 1.4 } : 0) },
    { form: join(egg([-28, 63, 6], [5, 5.4, 5]), cone([-28, 66, 6], 5, 2.4, 3.6)), colors: BLUE, base: 2.6, seam: 1, paint: (x, y) => (Math.abs(y - 63) < 1 ? { colors: CREAM, by: 1 } : 0) },
    { form: join(...at(3, (i) => cone([-39 + i * 3, 57.6, 8 + (i % 2) * 3], 7 + i * 2, 1.6))), colors: CREAM, base: 3, seam: 1 },
  ];
};

// ── Juke-box ─────────────────────────────────────────────────────────────────
const NEON = [RED, ORANGE, GOLD, GREEN, BLUE, VIOLET];
const jukebox = (frame) => {
  /** Distance au bord d'une arche : un cintre posé sur deux montants. */
  const arch = (x, y, r) => (y > 46 ? Math.hypot(x, y - 46) - r : Math.abs(x) - r);
  const tube = (R, r, z) => (x, y, pz) => Math.max(Math.hypot(arch(x, y, R), pz - z) - r, 8 - y);
  return [
    { form: (x, y, z) => Math.max(arch(x, y, 26), Math.abs(z) - 13, y > 80 ? 1 : -99), colors: DARK, base: 2.2, paint: wood },
    { form: box([0, 3.4, 1], [28, 3.6, 15], 1), colors: DARK, base: 2.6, seam: 1, paint: wood },
    { form: tube(23, 2.6, 13), colors: GOLD, base: 3, seam: 1, paint: (x, y) => ({ colors: NEON[(Math.floor((y + (x > 0 ? 6 : 0)) / 9) + frame) % 6], by: 1 }) },
    { form: tube(17.6, 1.2, 13.6), colors: IRON, base: 3.2, seam: 1 },
    // La vitre, son disque, puis le clavier et la grille.
    { form: (x, y, z) => Math.max(arch(x, y, 17), Math.abs(z - 13) - 0.7, 42 - y), colors: VIOLET, base: 1, seam: 1, paint: (x, y) => { const r = Math.hypot(x, (y - 53) * 1.4); return r < 2.6 ? { colors: RED, by: 2 } : r < 10.5 ? { colors: NIGHT, by: Math.floor(r + frame * 0.5) % 3 === 0 ? 2 : 0 } : y > 58 && Math.abs(x + y - 62) < 1.4 ? 3 : (y - 44) * 0.05; } },
    { form: turn(box([0, 38, 15], [17, 3.6, 3], 0.6), -0.5, [1, 2], [0, 38, 15]), colors: CREAM, base: 2.8, seam: 1, paint: (x, y, z, n) => (n[1] + n[2] > 0.8 && (x + 60) % 4 < 0.9 ? { colors: RED, by: 0.6 } : 0) },
    { form: box([0, 20, 13.4], [16, 11.4, 0.9], 0.4), colors: GOLD, base: 2.2, seam: 1, paint: (x, y) => ((Math.floor(x + 60) + Math.floor(y)) % 3 === 0 ? { colors: DARK, by: -0.4 } : Math.abs(Math.abs(x) - Math.abs(y - 20) * 1.3) < 1.2 ? 1.6 : 0) },
    { form: join(flip(ball([27, 9, 8], 3)), ball([0, 71, 14], 2.6)), colors: GOLD, base: 3, seam: 1 },
  ];
};

// ── PC ───────────────────────────────────────────────────────────────────────
const pc = (frame) => [
  { form: join(box([0, 13, 0], [22, 13, 13], 1.4), box([0, 27, 5], [22, 2, 9], 0.8)), colors: CREAM, base: 2.4, paint: (x, y, z, n) => (n[2] > 0.6 && Math.max(Math.abs(x) - 17, Math.abs(y - 10) - 6) < 0 ? (Math.max(Math.abs(x) - 16, Math.abs(y - 10) - 5) < 0 ? { colors: RED, by: Math.hypot(x - 10, y - 10) < 1.4 ? 3 : 0.2 } : { colors: NIGHT, by: 0 }) : 0) },
  { form: turn(box([0, 30, 8], [17, 1.2, 6], 0.4), 0.16, [1, 2], [0, 30, 8]), colors: IRON, base: 2.8, seam: 1, paint: (x, y, z, n) => (n[1] > 0.5 ? ((x + 60) % 3.4 < 0.9 || (z + 60) % 3.6 < 0.9 ? -1.8 : (Math.floor(x + z * 3) + frame) % 11 === 0 ? { colors: GOLD, by: 1 } : 1) : 0) },
  { form: box([0, 52, -5], [21, 20, 9], 2.6), colors: RED, base: 2.4, seam: 1.2 },
  { form: box([0, 53, 4], [17.4, 15, 1], 0.8), colors: NIGHT, base: 1.6, seam: 1, paint: (x, y, z, n) => {
    if (n[2] < 0.6 || (Math.abs(x) / 15.6) ** 6 + (Math.abs(y - 53) / 13) ** 6 > 1) return 0;
    const [u, v] = [x, y - 53];
    const r = Math.hypot(u, v);
    if (r < 7.6) return r > 6.6 || Math.abs(v) < 0.8 ? (r < 2.4 ? { colors: CREAM, by: 2.6 } : { colors: NIGHT, by: 1 }) : r < 2.4 ? { colors: r > 1.5 ? NIGHT : CREAM, by: 2 } : v > 0 ? { colors: RED, by: 2 } : { colors: CREAM, by: 3 };
    return { colors: BLUE, by: 1.6 + (Math.floor(y + frame * 2) % 5 === 0 ? 1 : 0) + (u + v < -14 ? 1 : 0) };
  } },
  { form: join(cone([13, 71, -5], 3, 2.6, 2), stick([13, 73, -5], [13, 79, -5], 0.8), ball([13, 80, -5], 2)), colors: GOLD, base: 2.8, seam: 1, paint: (x, y) => (y > 78 ? { colors: frame % 2 ? FLAME : RED, by: 1.4 } : 0) },
  { form: ball([-14, 38.6, 5], 1.6), colors: GREEN, base: 3, seam: 1 },
];

// ── La grande roue ───────────────────────────────────────────────────────────
const CARS = 12;
/** Rayon de la roue, hauteur de l'essieu, demi-écart entre ses deux jantes ; en hauteur, elle s'étire de ce que la vue l'aplatit. */
const [R, AXLE, GAP, TALL] = [78, 126, 13, 1.12];
const CABINS = [RED, BLUE, GOLD, GREEN, PINK, VIOLET];
const wheel = (frame) => {
  const spin = (frame / 8) * (TAU / CARS);
  /** Tout se répète d'une nacelle à l'autre : on ramène chaque point à la plus proche. */
  const nearest = (x, y) => Math.round((Math.atan2((y - AXLE) / TALL, x) - spin) / (TAU / CARS));
  const post = (i, r = R) => { const a = i * (TAU / CARS) + spin; return [Math.cos(a) * r, AXLE + Math.sin(a) * r * TALL]; };
  const rim = (r, thick) => (x, y, z) => Math.hypot(Math.hypot(x, (y - AXLE) / TALL) - r, Math.abs(z) - GAP) - thick;
  const spoke = (x, y, z) => { const [px, py] = post(nearest(x, y)); return stick([0, AXLE, GAP], [px, py, GAP], 1.15)(x, y, Math.abs(z)); };
  const rung = (x, y, z) => { const [px, py] = post(nearest(x, y)); return Math.max(Math.hypot(x - px, y - py) - 1.3, Math.abs(z) - GAP); };
  /** Une nacelle pend droite sous son essieu : on cherche la plus proche parmi ses voisines. */
  const car = (shape) => (x, y, z) => {
    let best = 99;
    const near = nearest(x, y + 11);
    for (const i of [near - 1, near, near + 1]) { const [px, py] = post(i); best = Math.min(best, shape(x - px, y - py, z)); }
    return best;
  };
  const tintAt = (x, y) => { const near = nearest(x, y + 11); const own = [near - 1, near, near + 1].map((i) => [Math.hypot(x - post(i)[0], y + 12 - post(i)[1]), i]).sort((a, b) => a[0] - b[0])[0][1]; return CABINS[((own % 6) + 6) % 6]; };
  const bulb = (x, y) => { const k = (((Math.atan2((y - AXLE) / TALL, x) - spin) / TAU) * CARS * 3 + 72) % 1; return Math.abs(k - 0.5) < 0.17; };
  const pier = (hx, hz) => (x, y, z) => Math.max(Math.abs(x) - hx, Math.abs(z) - hz, (Math.abs(x) / hx + Math.abs(z) / hz - 1.62) * hz * 0.7);
  return [
    // Le quai et ses marches.
    { form: (x, y, z) => Math.max(pier(88, 40)(x, y, z), y - 9), colors: VIOLET, base: 2.4, paint: (x, y, z, n) => (n[1] > 0.7 ? { colors: OAK, by: ((z + 200) % 6 < 0.9 ? -1.5 : 0.7) + wood(x, y, z) } : y > 6.6 ? { colors: GOLD, by: 0.8 } : Math.abs(((x + 200) % 14) - 7) < 1.7 && Math.abs(y - 3.6) < 1.6 ? { colors: GOLD, by: (Math.floor((x + 200) / 14) + frame) % 2 ? 2.6 : 1.2 } : 0) },
    { form: join(box([0, 3, 43], [20, 3, 5], 0.4), box([0, 1.4, 49], [20, 1.5, 4], 0.4)), colors: OAK, base: 2.8, seam: 1, paint: wood },
    // Quatre pieds, deux devant et deux derrière, et leurs traverses.
    { form: (x, y, z) => join(stick([44, 8, 25], [3, AXLE, 20], 3.6, 3), stick([33, 38, 24], [-33, 38, 24], 1.7))(Math.abs(x), y, z), colors: BLUE, base: 2.4, seam: 1.4 },
    { form: (x, y, z) => stick([44, 8, -25], [3, AXLE, -20], 3.4, 2.8)(Math.abs(x), y, z), colors: BLUE, base: 1.2, seam: 1.4 },
    { form: rim(R, 2.1), colors: RED, base: 2.3, seam: 1.2, paint: (x, y, z) => (z < 0 ? { colors: VIOLET, by: -0.4 } : bulb(x, y) ? { colors: GOLD, by: frame % 2 ? 2.4 : 1.6 } : 0.3) },
    { form: rim(R * 0.55, 1.5), colors: GOLD, base: 2.4, seam: 1.2, paint: (x, y, z) => (z < 0 ? -1 : 0) },
    { form: spoke, colors: CREAM, base: 2.6, seam: 1.2, paint: (x, y, z) => (z < 0 ? { colors: VIOLET, by: 0 } : 0) },
    { form: rung, colors: IRON, base: 2.4, seam: 1.2 },
    { form: join((x, y, z) => Math.max(Math.hypot(x, (y - AXLE) / 1.06) - 6, Math.abs(z) - 24)), colors: IRON, base: 2.4, seam: 1.2 },
    { form: (x, y, z) => Math.max(Math.hypot(x, (y - AXLE) / 1.08) - 13, Math.abs(z - 25) - 2), colors: GOLD, base: 2.4, seam: 1.2, paint: (x, y, z, n) => { if (n[2] < 0.6) return 0; const [u, v] = [x, (y - AXLE) / 1.08]; const r = Math.hypot(u, v); const k = Math.abs((((Math.atan2(u, v) / TAU) * 5 + 5) % 1) - 0.5); return r < 3 + k * 10 ? { colors: GOLD, by: 2 } : r < 10.6 ? { colors: RED, by: 0.4 } : 1; } },
    // Les nacelles : une coque ronde, un vide sombre où l'on s'assoit, un toit rayé.
    { form: car((x, y, z) => cut(egg([0, -17, 0], [9.6, 8.4, 9.6]), (a, b) => -12.4 - b)(x, y, z)), colors: RED, base: 2.5, seam: 1.4, paint: (x, y, z, n) => ({ colors: n[1] > 0.8 ? NIGHT : tintAt(x, y), by: n[1] > 0.8 ? 0 : 0.2 }) },
    { form: car((x, y, z) => stick([7.6, -13, 0], [7.6, -4, 0], 0.9)(Math.abs(x), y, z)), colors: CREAM, base: 2.6, seam: 1 },
    { form: car((x, y, z) => join(cone([0, -5.4, 0], 6, 10.6, 3), ball([0, 1, 0], 2.2))(x, y, z)), colors: CREAM, base: 2.9, seam: 1.4, paint: (x, y, z) => { const near = nearest(x, y); const [px] = post(near); return Math.floor((Math.atan2(z, x - px) / TAU) * 10 + 20) % 2 ? { colors: tintAt(x, y - 8), by: 0.6 } : 0.6; } },
  ];
};

/** Meubles hauts : la vue plonge un peu moins, pour que leur face reste lisible. */
const STANDING = { plunge: 0.66, punch: 0.9 };
export const SALON = [
  { id: 'home_shelf', parts: shelf, view: STANDING },
  { id: 'home_fireplace', parts: fireplace, frames: 4, view: STANDING },
  { id: 'home_jukebox', parts: jukebox, frames: 6, view: STANDING },
  { id: 'home_computer', parts: pc, frames: 4, view: STANDING },
  { id: 'fair_wheel', parts: wheel, frames: 8, snow: 2, view: { plunge: 0.5, punch: 0.6, reach: 170 } },
];
