// La neige : le sapin de fête, la piste de luge et ses fanions, le télésiège, le fort de neige, et le palais de glace du lac gelé.
import { random, TAU, valueNoise } from './kit.mjs';
import { prism } from './cave.mjs';
import { BLUE, CREAM, DARK, FLAME, flip, GOLD, grain, GREEN, IRON, OAK, PINK, post, RED, TEAL, wood } from './gifts.mjs';
import { ball, both, box, cone, cut, egg, hoop, join, stick, torus, turn } from './solid.mjs';
import { capped, chalet, drifts, ICE, powder, SNOW } from './summit.mjs';
import { crag } from './alps.mjs';
import { ramp } from './art.mjs';

const NEEDLE = ramp('#143240 #1d4c50 #2a6a5c #3f8a68 #62ab78 #95cc92 #cbe8b8');
const glassy = (x, y, z, n) => (valueNoise((x + y * 0.6) / 7, (y - x * 0.4) / 12, 3) > 0.42 ? 1.1 : 0) + (n[1] > 0.8 ? 0.8 : 0) + grain(x, y, z, 4, 8) * 0.4;
const ice = (form, base = 2.4, seam = 1.1) => ({ form, colors: ICE, base, seam, paint: glassy });

/** Un grand sapin : des étages de branches chargées de neige, des guirlandes de boules et une étoile. */
const feast = (frame) => {
  const tiers = [[12, 42, 44], [38, 36, 38], [63, 28, 32], [86, 19, 28]];
  const lamps = tiers.flatMap(([y, r], t) => Array.from({ length: 11 - t * 2 }, (_, i) => { const a = (i / (11 - t * 2)) * TAU + t * 0.7; return [Math.cos(a) * r * 0.86, y + 5 + Math.sin(a * 3) * 2, Math.sin(a) * r * 0.86, (i + t) % 4]; }));
  return [
    { form: cone([0, 0, 0], 16, 7, 6), colors: DARK, base: 2, paint: post },
    ...tiers.map(([y, r, h], t) => ({
      form: (px, py, pz) => { const k = Math.min(1, Math.max(0, (py - y) / h)); const a = Math.atan2(pz, px); return Math.max((Math.hypot(px, pz) - r * (1 - k) ** 0.86 - Math.sin(a * 9 + t * 2) * 2.4 * (1 - k)) * 0.6, y + Math.sin(a * 9 + t * 2) * -2 - py, py - y - h); },
      colors: NEEDLE, base: 2, seam: 1.3,
      paint: (x, py, z, n) => { const k = (py - y) / h; return valueNoise(Math.atan2(z, x) * 5, py / 6, t + 3) + n[1] * 0.7 - (k < 0.2 ? 0.45 : 0) > 0.52 ? { colors: SNOW, by: 0.9 } : grain(x, py, z, 2.4, 6) * 0.9 - (k < 0.12 ? 1 : 0); },
    })),
    ...lamps.map(([x, y, z, c], i) => ({ form: ball([x, y, z], 2.7), colors: [RED, GOLD, BLUE, PINK][c], base: (i + frame) % 3 === 0 ? 4 : 2.7, seam: 0.7 })),
    { form: (x, y, z) => { const [u, v] = [x, y - 119]; const a = Math.atan2(u, v); const r = Math.hypot(u, v); const w = Math.abs(((a / TAU) * 5 + 5.5) % 1 - 0.5) * 2; return Math.max((r - 3.6 - (1 - w) ** 1.3 * 6.4) * 0.6, Math.abs(z) - 2.4 + r * 0.16); }, colors: GOLD, base: 3.4 + (frame % 2) * 0.5, seam: 1 },
    drifts([[-18, 8, 16, 5], [16, 10, 20, 6], [0, 16, 16, 4]]),
    ...[[-24, 20, 8, 7, RED, GOLD], [-9, 26, 6, 9, BLUE, CREAM], [24, 21, 9, 6, GREEN, RED]].flatMap(([x, z, w, h, a, b]) => [{ form: box([x, h, z], [w, h, w * 0.8], 1), colors: a, base: 2.4, paint: (px) => (Math.abs(px - x) < 1.6 ? { colors: b, by: 0.8 } : 0) }, { form: flip((px, py, pz) => Math.min(9, torus([0, 0, 0], 2.4, 1)(px - x - 2.6, (py - h * 2 - 2) * 0.9, pz - z))), colors: b, base: 3, seam: 0.6 }].slice(0, 1)),
  ];
};

/** Le départ de la piste : deux mâts, une banderole et une horloge de course. */
const banner = () => [
  { form: flip(stick([48, 0, 0], [48, 78, 0], 3.6, 3)), colors: OAK, base: 2.2, paint: (x, y, z) => (Math.floor(y / 9) % 2 ? { colors: RED, by: 0.2 } : { colors: CREAM, by: 0 }) },
  { form: flip(ball([48, 81, 0], 5)), colors: GOLD, base: 2.8, seam: 1 },
  { form: (x, y, z) => { const drop = (x / 48) ** 2 * 5; return Math.max(Math.abs(x) - 45, Math.abs(y - 62 - drop) - 11, Math.abs(z - Math.sin(x / 9) * 1.4) - 1.4) * 0.8; }, colors: RED, base: 2.6, seam: 1.2, paint: (x, y) => {
    const v = y - 62 - (x / 48) ** 2 * 5;
    if (Math.abs(v) > 8.4) return { colors: CREAM, by: 0.4 };
    if (Math.abs(x) > 27) return (Math.floor((x + 90) / 5) + Math.floor((v + 20) / 5)) % 2 ? { colors: CREAM, by: 0.4 } : { colors: DARK, by: 0 };
    // Une montagne et sa trace de luge.
    if (v < Math.max(8 - Math.abs(x + 7) * 0.9, 4 - Math.abs(x - 10) * 0.7) - 3) return { colors: v > 0 ? SNOW : BLUE, by: 0.6 };
    return 0;
  } },
  powder(join(egg([0, 73.6, 0], [30, 2.2, 3.4]), flip(egg([48, 1, 0], [13, 5, 9])))),
];
const flag = (colors, seed) => () => [
  { form: stick([0, 0, 0], [0, 40, 0], 1.5), colors: IRON, base: 3, paint: (x, y) => (Math.floor(y / 7) % 2 ? { colors: CREAM, by: 0.4 } : { colors, by: 0.4 }) },
  { form: (x, y, z) => Math.max(-x, Math.abs(y - 32) - 8 + x * 0.36, Math.abs(z - Math.sin(x / 4 + seed) * 1.6) - 1.1, x - 20) * 0.8, colors, base: 2.7, seam: 1, paint: (x) => (x > 5 && x < 8 ? { colors: CREAM, by: 0.6 } : Math.sin(x / 4 + seed) * 0.6) },
  powder(egg([0, 0, 0], [8, 3.6, 5.4])),
];
/** Un râtelier : trois paires de skis, des bâtons et une luge ronde. */
const skis = () => [
  { form: join(flip(join(stick([25, 0, 5], [25, 30, -1], 2.2), stick([25, 0, -9], [25, 30, -1], 2.2))), stick([-28, 28, -1], [28, 28, -1], 2)), colors: OAK, base: 2.2, paint: post },
  ...[[-19, RED], [-13, RED], [-3, TEAL], [3, TEAL], [12, GOLD], [18, GOLD]].map(([x, colors], i) => ({ form: turn(both(box([x, 27, 3], [2.4, 26, 0.9], 0.8), (a, b) => Math.hypot(a - x, Math.max(0, b - 50)) - 2.4), 0.14, [1, 2], [x, 0, 3]), colors, base: 2.7, seam: 1, paint: (px, y) => (Math.abs(y - 22) < 4 ? { colors: DARK, by: 0.4 } : Math.abs(y - 40) < 1.2 || Math.abs(y - 43) < 0.8 ? { colors: CREAM, by: 1 } : i % 2 ? 0.2 : 0) })),
  { form: turn(both(egg([34, 14, 8], [15, 15, 4.4]), box([34, 14, 9], [20, 20, 3])), 0.1, [1, 2], [34, 0, 8]), colors: BLUE, base: 2.5, paint: (x, y) => { const r = Math.hypot(x - 34, y - 14); return r > 11.6 ? 1 : Math.abs(r - 7) < 1 ? { colors: CREAM, by: 1 } : -0.2; } },
  powder(join(egg([-24, 0, 6], [11, 4, 7]), egg([24, 0, 9], [15, 4, 7]))),
];
/** Un pylône du télésiège, ses câbles et sa banquette. */
const lift = () => [
  { form: stick([0, 0, -4], [0, 104, -4], 5, 3.6), colors: IRON, base: 2.4, paint: (x, y) => (y % 13 < 1.4 ? 0.9 : 0) },
  { form: join(box([0, 102, -4], [36, 2.6, 2.6], 1), flip(stick([22, 101, -4], [2, 84, -4], 1.6))), colors: BLUE, base: 2.4, seam: 1.2 },
  { form: flip(join(hoop([31, 97, 0], 4, 1.4), hoop([22, 97, 0], 4, 1.4))), colors: IRON, base: 2.8, seam: 0.8 },
  { form: join(box([0, 93.4, 0], [66, 0.7, 0.7])), colors: IRON, base: 1.7, seam: 0.8 },
  { form: join(stick([-29, 93, 2], [-29, 52, 2], 1.2), stick([-43, 52, 0], [-15, 52, 0], 1.2), stick([-43, 52, 0], [-43, 34, 4], 1.2), stick([-15, 52, 0], [-15, 34, 4], 1.2)), colors: IRON, base: 2.6, seam: 0.9 },
  { form: join(box([-29, 33, 6], [15, 1.8, 7], 0.8), box([-29, 42, 0], [15, 7, 1.4], 0.8)), colors: OAK, base: 2.5, seam: 1, paint: (x, y, z) => ((x + 60) % 6 < 0.9 ? -1.3 : 0) + wood(x, y, z) },
  { form: join(stick([-43, 40, 10], [-15, 40, 10], 1)), colors: RED, base: 2.8, seam: 0.8 },
  powder(join(egg([0, 105.4, -4], [35, 2.4, 3.6]), egg([-29, 50, 0], [14, 1.6, 2]))), capped([0, 5, -3], [14, 9, 11], 6), drifts([[-13, 6, 13, 5], [13, 6, 15, 6]]),
];

/** Un fort de neige : des créneaux, un fanion et son tas de munitions. */
const fort = () => [
  { form: cut(join(box([0, 14, 0], [44, 14, 9], 3), ...[-36, -12, 12, 36].map((x) => box([x, 30, 0], [8, 7, 9], 2.4)), flip(join(cone([46, 0, 2], 36, 13, 11.6), ...[0, 1, 2, 3, 4].map((i) => box([46 + Math.cos(i * 1.257) * 9, 39, 2 + Math.sin(i * 1.257) * 9], [3.6, 5, 3.6], 1.4))))), both(cone([0, -10, 0], 32, 9, 9), box([0, 0, 0], [9, 24, 30]))), colors: SNOW, base: 1.7, paint: (x, y, z, n) => { const row = Math.floor(y / 8); const u = (((x + z * 0.7 + row * 7 + 300) % 15) + 15) % 15; return n[1] < 0.6 && (y % 8 < 1.1 || u < 1.1) ? -1.4 : valueNoise(Math.floor((x + z * 0.7 + row * 7) / 15) * 3, row * 5, 2) * 0.7; } },
  { form: both(box([0, 9, -4], [9, 13, 3]), box([0, 9, 0], [30, 13, 5])), colors: BLUE, base: 0.4, seam: 1 },
  { form: stick([-46, 34, 0], [-46, 66, 0], 1.3), colors: OAK, base: 2.6, paint: post },
  { form: (x, y, z) => Math.max(-46 - x, Math.abs(y - 58) - 7 + (x + 46) * 0.4, Math.abs(z - Math.sin(x / 4)) - 1.1) * 0.8, colors: RED, base: 2.7, seam: 1 },
  balls([[22, 15], [30, 16], [26, 21], [26, 17, 6]]), drifts([[-30, 12, 14, 5], [54, 10, 12, 4]]),
];
const balls = (list) => powder(join(...list.map(([x, z, y = 0]) => ball([x, y + 4, z], 4.4))), 2.3, 0.8);
const munitions = () => [balls([[-9, 0], [0, 0], [9, 0], [-4.5, 7], [4.5, 7], [-4.5, 3, 7], [4.5, 3, 7], [0, 4, 13.4]]), drifts([[0, 4, 17, 3]])];

// ── Le lac gelé ──────────────────────────────────────────────────────────────
/** Un toit de flèche : évasé au bas, effilé en haut, côtelé, saupoudré de neige. */
const spire = (x, y, z, r, h) => [
  { form: (px, py, pz) => { const k = Math.min(1, Math.max(0, (py - y) / h)); return Math.max((Math.hypot(px - x, pz - z) - r * 1.3 * (1 - k) ** 1.35 - 0.5) * 0.72, y - py, py - y - h); }, colors: BLUE, base: 2.3, seam: 1.3, paint: (px, py, pz, n) => {
    const a = (Math.atan2(pz - z, px - x) / TAU) * 12 + (py - y) * 0.02;
    return valueNoise(px / 5, py / 9, r) + (1 - (py - y) / h) * 0.5 > 0.86 ? { colors: SNOW, by: 0.9 } : (Math.abs(((a % 1) + 1) % 1 - 0.5) > 0.4 ? 1.3 : 0) + ((py - y) % 11 < 1 ? -0.8 : 0) + n[0] * -0.4;
  } },
  { form: join(ball([x, y + h + 2, z], 3), cone([x, y + h, z], 13, 1.2, 0.3)), colors: GOLD, base: 3, seam: 0.8 },
];
/** Une tour ronde : cristal strié, étages de fenêtres en ogive, couronne en encorbellement, et sa flèche. */
const turret = (x, z, r, y, h, top, lit, floors = 2) => [
  { form: cone([x, y, z], h, r, r * 0.9), colors: ICE, base: 2.2, seam: 1.2, paint: (px, py, pz, n) => {
    const u = (px - x) / r; const v = ((py - y - 14) / (h - 20)) * floors; const w = (v % 1) * ((h - 20) / floors);
    if (pz > z && v > 0 && v < floors) { const d = Math.max(Math.abs(u) * r - 3.4, w > 15 ? Math.hypot(u * r, (w - 15) * 0.6) - 3.4 : -9, 3 - w, w - 22); if (d < 0) return { colors: FLAME, by: lit + (Math.floor(v) % 2 ? 0.3 : 0) }; if (d < 1.8) return { colors: SNOW, by: 0.8 }; }
    return (py - y) % 26 < 1.2 ? -1 : glassy(px, py, pz, n);
  } },
  ice(cone([x, y + h - 5, z], 6, r * 0.9, r * 1.22), 2.8), powder(cone([x, y + h, z], 3.6, r * 1.28, r * 1.22), 3),
  ...spire(x, y + h + 3, z, r, top),
];
/** Le palais de la banquise : un perron, une porte monumentale sous sa rosace, des ailes crénelées, un donjon et onze flèches. */
const palace = (frame) => {
  const lit = 1.7 + Math.sin((frame / 6) * TAU) * 0.45;
  const Y = 18;
  const windowed = (step, from, tall, z0) => (x, y, z, n) => {
    if (z < z0) return glassy(x, y, z, n);
    const u = ((x % step) + step * 1.5) % step - step / 2; const v = y - from;
    const d = Math.max(Math.abs(u) - 4.4, v > tall - 7 ? Math.hypot(u, (v - tall + 7) * 0.62) - 4.4 : -9, -v);
    if (d < 0) return Math.abs(u) < 0.7 || Math.abs(v - tall * 0.45) < 0.7 ? { colors: ICE, by: 1 } : { colors: FLAME, by: lit };
    return d < 2 ? { colors: SNOW, by: 0.9 } : (y % 15 < 1 || (x + Math.floor(y / 15) * 11 + 300) % 22 < 1) ? -1 : glassy(x, y, z, n);
  };
  const crenels = (from, to, y, z) => powder(join(...Array.from({ length: Math.floor((to - from) / 13) + 1 }, (_, i) => box([from + i * 13, y, z], [4, 5, 3.4], 0.9))), 2.7);
  return [
    // Le socle de glace vive et son perron.
    { form: (x, y, z) => Math.max((Math.hypot(x / 156, z / 58) - 1 - valueNoise(Math.atan2(z, x) * 6, 2, 5) * 0.05) * 44, y - Y, -y) * 0.85, colors: ICE, base: 2, seam: 1.3, paint: (x, y, z, n) => (n[1] > 0.6 ? { colors: SNOW, by: 0.6 + valueNoise(x / 9, z / 6, 4) * 0.5 } : valueNoise(x / 5, y / 16, 8) > 0.2 ? 1.1 : glassy(x, y, z, n)) },
    ...Array.from({ length: 6 }, (_, i) => powder(box([0, (Y / 6) * (6 - i) - 1.5, 46 + i * 6], [36 + i * 2.4, 1.6, 6], 0.6), 3 - (i % 2) * 0.3, 1.1)),
    ...[-1, 1].flatMap((k) => [ice(box([k * 44, 13, 60], [5, 13, 18], 1.6), 2.5), powder(egg([k * 44, 27, 60], [6, 2.6, 18.6]), 3), ice(cone([k * 44, 26, 74], 9, 3, 5), 2.7), { form: ball([k * 44, 40, 74], 6), colors: FLAME, base: 2.8 + lit * 0.4, seam: 1 }]),
    // Le donjon et ses flèches, du fond vers nous.
    ...turret(0, -30, 26, Y, 206, 96, lit, 5), ...turret(-46, -24, 17, Y, 158, 74, lit, 4), ...turret(46, -24, 17, Y, 158, 74, lit, 4),
    { form: box([0, Y + 66, -14], [50, 66, 18], 1.6), colors: ICE, base: 2.2, paint: windowed(24, 104, 32, -6) }, crenels(-45.5, 46, Y + 135, 2),
    ...turret(-86, -10, 14, Y, 112, 60, lit, 3), ...turret(86, -10, 14, Y, 112, 60, lit, 3),
    // Les ailes.
    { form: join(box([-72, Y + 30, 10], [50, 30, 14], 1.6), box([72, Y + 30, 10], [50, 30, 14], 1.6)), colors: ICE, base: 2.2, paint: windowed(24, 34, 32, 22) },
    crenels(-120, -30, Y + 63, 21), crenels(30, 121, Y + 63, 21),
    ...turret(-124, 10, 16, Y - 6, 92, 58, lit, 2), ...turret(124, 10, 16, Y - 6, 92, 58, lit, 2),
    // La porte sous sa rosace, entre deux tourelles.
    { form: (x, y, z) => Math.max(box([0, Y + 58, 20], [28, 62, 18], 1.4)(x, y, z), (y - Y - 118 + Math.abs(x) * 1.25) * 0.62), colors: ICE, base: 2.6, seam: 1.4, paint: (x, y, z, n) => {
      if (z < 35) return n[1] > 0.4 ? { colors: SNOW, by: 0.9 } : glassy(x, y, z, n);
      const [u, v] = [Math.abs(x), y - Y]; const arch = v < 34 ? u - 15 : Math.max(Math.hypot(u + 12, v - 34) - 27, -99);
      if (arch < 0) return u < 0.9 ? { colors: BLUE, by: -2.2 } : Math.hypot(u - 4, v - 24) < 1.8 ? { colors: GOLD, by: 1.2 } : { colors: BLUE, by: -0.7 + (v % 11 < 1.2 ? 1 : 0) + (Math.abs(u - 8) < 0.7 ? -0.9 : 0) };
      if (arch < 3) return { colors: SNOW, by: 1 };
      const r = Math.hypot(x, v - 80); const a = Math.atan2(v - 80, x);
      if (r < 12) return r < 3 ? { colors: GOLD, by: 1 } : Math.abs((((a / TAU) * 8 + 8) % 1) - 0.5) > 0.4 || Math.abs(r - 7.6) < 0.7 ? { colors: SNOW, by: 0.6 } : { colors: r < 7.6 ? PINK : FLAME, by: lit * 0.7 };
      return r < 14 ? { colors: SNOW, by: 1 } : v % 15 < 1 ? -1 : glassy(x, y, z, n);
    } },
    ...turret(-33, 30, 8.6, Y, 92, 44, lit, 2), ...turret(33, 30, 8.6, Y, 92, 44, lit, 2),
    // Des étendards qui ondulent.
    ...[-96, -48, 48, 96].map((at, i) => ({ form: (x, y, z) => { const v = Y + 58 - y; return Math.max(Math.abs(x - at) - 6, -v, v - 34 + Math.abs(x - at) * -0.9, Math.abs(z - 25.6 - Math.sin(v / 8 - (frame / 6) * TAU + i) * 0.9) - 0.8) * 0.8; }, colors: i % 2 ? BLUE : PINK, base: 2.5, seam: 1, paint: (x, y) => (Math.abs(x - at) > 4.6 ? { colors: GOLD, by: 0.4 } : Math.hypot(x - at, y - Y - 42) < 3 ? { colors: SNOW, by: 1 } : 0) })),
    ...[[-146, 30, 34, 7, -0.16], [-134, 40, 22, 5, 0.1], [146, 30, 34, 7, 0.16], [134, 40, 22, 5, -0.1], [-62, 50, 18, 4.4, -0.1], [62, 50, 18, 4.4, 0.1]].map(([x, z, h, r, lean], i) => ({ ...prism([x, z], h, r, ICE, [lean, 0.05], i + 2) })),
    drifts([[-108, 46, 30, 9], [108, 46, 30, 9], [-150, 16, 18, 8], [150, 16, 18, 8], [-72, 56, 16, 6], [72, 56, 16, 6]]),
  ];
};

/** Un tremplin : la rampe de neige damée se relève, et montre sa tranche bleutée. */
const kicker = () => {
  const lip = (z) => 5 + 25 * Math.min(1, Math.max(0, (z + 44) / 66)) ** 1.7;
  const [HALF, FRONT] = [40, 22];
  return [
    { form: (x, y, z) => Math.max(Math.abs(x) - HALF - (30 - y) * 0.14, y - lip(z), -y, z - FRONT, -44 - z) * 0.7, colors: SNOW, base: 1.9, seam: 1.4, paint: (x, y, z, n) => {
      if (n[2] > 0.6) {
        // La face : de gros blocs de glace appareillés, sous un bandeau rayé.
        if (y > 24) return Math.floor((x + 60) / 7.5) % 2 ? { colors: RED, by: 0.9 } : { colors: CREAM, by: 1.4 };
        const row = Math.floor(y / 8.2); const u = (((x + row * 8 + 200) % 16) + 16) % 16; const v = y - row * 8.2;
        if (u < 1.3 || v < 1.3) return { colors: ICE, by: -1.5 };
        return { colors: ICE, by: (u < 3 || v > 6.8 ? 1.4 : 0) + ((x + y * 1.4 + 200) % 23 < 3 ? 0.9 : 0) - (y < 8 ? 0.5 : 0) };
      }
      // Le dessus : damé, trois chevrons bleus qui montent vers le saut.
      const w = (z + Math.abs(x) * 0.55 + 60) % 17;
      if (Math.abs(x) < 17 && z > -34 && z < 17 && w > 1 && w < 6) return { colors: BLUE, by: -0.4 };
      return Math.floor((x + 100) / 3) % 2 ? -0.35 : 0.25;
    } },
    powder(join(...[-1, 1].map((k) => stick([k * (HALF + 3), 3, -40], [k * (HALF + 1), 26, FRONT - 2], 4.4, 4.8))), 2.2, 1.2),
    ...[-1, 1].flatMap((k) => [
      { form: stick([k * 49, 0, 18], [k * 49, 44, 18], 1.6), colors: OAK, base: 2.4, seam: 0.9, paint: post }, { form: ball([k * 49, 45.6, 18], 2.6), colors: GOLD, base: 2.7, seam: 0.8 },
      { form: (x, y, z) => { const t = (x - k * 49) * k; return Math.max(-t, t - 17, Math.abs(y - 36 + t * 0.1) - 7.4 + t * 0.42, Math.abs(z - 18 - Math.sin(t / 3.6) * 1.8) - 1.1) * 0.75; }, colors: RED, base: 2.4, seam: 1, paint: (x) => (Math.abs((x - k * 49) * k - 6) < 1.6 ? { colors: CREAM, by: 0.8 } : 0) },
    ]),
    drifts([[-46, 22, 13, 6], [46, 22, 13, 6], [-46, -22, 11, 5], [46, -22, 11, 5], [-16, 25, 11, 3], [20, 25, 12, 3.4]]),
  ];
};
/** Des bosses, à la file sur la piste. */
const moguls = () => [drifts([[-26, -12, 17, 10], [8, -14, 16, 9], [-8, 4, 18, 11], [27, 3, 16, 10], [-30, 16, 15, 9], [10, 18, 17, 10]])];
/** Un cygne de glace sur son socle. */
const swan = () => [
  ice(cone([0, 0, 0], 9, 24, 21), 2), powder(torus([0, 9, 0], 20, 1.8), 2.5, 0.8),
  ice(join(egg([3, 21, 0], [19, 10.4, 11]), stick([17, 25, 0], [27, 37, 0], 5, 1)), 2.6),
  ice(join(...Array.from({ length: 9 }, (_, i) => { const a = 0.2 + i * 0.19; return stick([-12 + Math.sin(a) * 8, 26 + Math.sin(a) * 6, 0], [-12 + Math.sin(a + 0.19) * 8, 26 + Math.sin(a + 0.19) * 6, 0], 0.1); }).slice(0, 0), stick([-13, 24, 0], [-22, 38, 1], 5, 3.8), stick([-22, 38, 1], [-17, 51, 2], 3.8, 3.4), stick([-17, 51, 2], [-22, 58, 3], 3.4, 4.6), stick([-24, 57, 4], [-33, 54, 5], 3, 0.7)), 2.8),
  ...[-1, 1].map((k) => ({ ...ice(join(stick([-4, 25, k * 10], [17, 33, k * 9], 6, 1), stick([-3, 22, k * 11], [15, 26, k * 11], 5, 1), stick([-2, 19, k * 11], [12, 20, k * 11], 4, 1)), 2.8), paint: (x, y, z, n) => glassy(x, y, z, n) + (Math.abs(((y * 1.2 - x * 0.4) % 5 + 5) % 5) < 1 ? -0.9 : 0) })), { form: ball([-24, 59.4, 7.4], 1.1), colors: IRON, base: 0.6, seam: 0.4 },
];
/** Un trou de pêche : l'eau sombre, un tabouret, une canne et un seau. */
const hole = () => [
  { form: cut(cone([-6, 0, 4], 2.4, 17, 15.6), cone([-6, -1, 4], 6, 12.4, 12.4)), colors: SNOW, base: 2.4, paint: (x, y, z) => grain(x, y, z, 3, 2) * 0.8 },
  { form: cone([-6, 0, 4], 0.9, 12.6, 12.6), colors: ICE, base: 0.3, seam: 0.8, paint: (x, y, z) => (Math.abs(Math.hypot(x + 6, z - 4) - 6) < 0.8 ? 1.6 : 0) },
  { form: join(box([17, 12, -7], [8, 1.7, 6], 1), ...[[11, -11], [23, -11], [11, -3], [23, -3]].map(([x, z]) => stick([x, 0, z], [x + (17 - x) * 0.15, 12, z], 1.3))), colors: OAK, base: 2.5, seam: 1, paint: wood },
  { form: box([17, 14.4, -7], [7, 1.4, 5], 1.2), colors: RED, base: 2.7, seam: 0.8 },
  { form: join(stick([12, 10, 0], [-5, 33, 4], 1.2, 0.6), stick([-5, 33, 4], [-6, 1, 4], 0.35)), colors: DARK, base: 3, seam: 0.8 },
  { form: ball([-6, 3, 4], 2), colors: RED, base: 3, seam: 0.6, paint: (x, y) => (y > 3.4 ? { colors: CREAM, by: 1 } : 0) },
  { form: cut(cone([31, 0, 6], 12, 5.6, 7), cone([31, 9, 6], 5, 5.4, 5.8)), colors: BLUE, base: 2.4, paint: (x, y) => (Math.abs(y - 9) < 1 ? 1.2 : 0) },
];
const lantern = () => [
  ice(join(cone([0, 0, 0], 4, 9, 8), cone([0, 4, 0], 12, 6.6, 6.6)), 2.6), { form: (x, y, z) => egg([0, 10, 0], [4.8, 5.4, 9])(x, y, z), colors: FLAME, base: 3.8, seam: 0.4 }, ice(cone([0, 16, 0], 3, 8, 7), 3), powder(egg([0, 20, 0], [7, 4, 7]), 2.6, 0.8),
];
const arch = () => {
  const vault = (x, y, z) => { const r = Math.hypot(x, Math.max(0, y - 34)); return Math.max(Math.abs(r - 34 - valueNoise(x / 6, y / 6, 4) * 2.4) - 6.4 - valueNoise(x / 9, y / 7, 8) * 2, Math.abs(z) - 8) * 0.8; };
  const next = random(5);
  return [ice(vault, 2.3), { form: join(...Array.from({ length: 9 }, () => { const a = 0.5 + next() * 2.1; const x = Math.cos(a) * 28; const y = 34 + Math.sin(a) * 28; return stick([x, y + 2, 5], [x, y - 7 - next() * 8, 5], 1.7, 0.2); })), colors: ICE, base: 3.4, seam: 0.8 }, powder((x, y, z) => both((a, b, c) => vault(a, b - 3.4, c), (a, b) => 58 - b)(x, y, z), 2.6), ...[[-37, 8, 24, 5], [38, 8, 20, 4.6], [-29, 12, 14, 3.6]].map(([x, z, h, r], i) => prism([x, z], h, r, ICE, [x < 0 ? -0.2 : 0.2, 0.2], i + 1)), drifts([[-34, 6, 14, 5], [34, 6, 15, 5]])];
};
const shards = () => [...[[0, -2, 44, 7, 0.05], [13, 1, 30, 5.6, 0.34], [-13, 1, 33, 6, -0.3], [4, 8, 17, 4, 0.1, 0.3], [-8, 9, 14, 3.6, -0.3, 0.3]].map(([x, z, h, r, a, b = 0], i) => prism([x, z], h, r, ICE, [a, b], i + 1)), drifts([[-13, 9, 13, 4], [14, 8, 13, 4]])];
const cocoa = () => [
  { form: join(cone([0, 0, 0], 17, 10, 10.6)), colors: OAK, base: 2.2, paint: (x, y, z, n) => (n[1] > 0.7 ? 0.5 : (Math.abs(y - 4) < 1 || Math.abs(y - 13) < 1 ? { colors: IRON, by: 0.6 } : Math.floor(Math.atan2(z, x) * 4) % 2 ? 0.4 : -0.3)) },
  { form: cut(cone([-3, 17, 2], 8, 4, 4.4), cone([-3, 23, 2], 4, 3.4, 3.4)), colors: RED, base: 2.6, seam: 0.9, paint: (x, y) => (Math.abs(y - 21) < 0.9 ? { colors: CREAM, by: 1 } : 0) },
  { form: (x, y, z) => torus([0, 0, 0], 2.4, 0.9)(x + 8.4, z - 2, y - 21), colors: RED, base: 2.6, seam: 0.7 }, { form: join(egg([-4, 24.6, 2], [1.8, 1.5, 1.8]), egg([-1.6, 24.6, 2.6], [1.7, 1.4, 1.7])), colors: SNOW, base: 3, seam: 0.5 },
  { form: join(cone([5, 17, -1], 13, 3.4, 3), cone([5, 30, -1], 3, 2.4, 2.2)), colors: TEAL, base: 2.4, seam: 0.9 }, drifts([[-8, 8, 9, 3], [9, 7, 9, 3]]),
];

/** Un iceberg : des pans de glace bleue dressés, la neige sur tout ce qui regarde le ciel. */
const berg = (list) => () => list.map(([x, y, z, rx, ry, rz, seed], i) => ({ form: both(crag([x, y, z], [rx, ry, rz], seed, 11), (a, b) => -b), colors: ICE, base: 2 + (i % 2) * 0.2, seam: 1.2, paint: (a, b, c, n) => (n[1] + valueNoise((a + c) / 9, b / 9, seed) * 0.2 > 0.5 ? { colors: SNOW, by: 1.2 } : b < 4 ? 1.6 : glassy(a, b, c, n) + (Math.abs(valueNoise((a - c) / 14, b / 5, seed + 3)) < 0.08 ? 1 : 0)) })).concat([powder(join(...list.map(([x, , z, rx, , rz]) => (a, b, c) => egg([x, 0, z], [rx * 1.12, 3, rz * 1.2])(a, b, c))), 3, 0.8)]);
const BERG = [[-8, 26, -8, 50, 74, 30, 4], [42, 12, 4, 34, 42, 24, 9], [-50, 8, 8, 26, 30, 20, 13]];
const BERG_SMALL = [[-6, 10, 0, 28, 32, 19, 21], [20, 4, 6, 17, 17, 13, 26]];

const TALL = { plunge: 0.6, punch: 0.7 };
export const FROST = [
  { id: 'frost_feast', parts: feast, frames: 3, view: { plunge: 0.45, punch: 0.7, reach: 190 } },
  { id: 'frost_banner', parts: banner, view: { plunge: 0.5, punch: 0.6 } },
  { id: 'frost_flag_red', parts: flag(RED, 0), view: TALL },
  { id: 'frost_flag_blue', parts: flag(BLUE, 2), view: TALL },
  { id: 'frost_skis', parts: skis, view: TALL },
  { id: 'frost_lift', parts: lift, girth: 10, view: { plunge: 0.45, punch: 0.6, reach: 190 } },
  { id: 'frost_fort', parts: fort, view: TALL },
  { id: 'frost_balls', parts: munitions, view: TALL },
  { id: 'frost_palace', parts: palace, frames: 6, girth: 66, room: { width: 380, height: 460, foot: 390 }, view: { plunge: 0.45, punch: 0.65, reach: 420 } },
  { id: 'frost_kicker', parts: kicker, view: { plunge: 0.62, punch: 0.7 } },
  { id: 'frost_moguls', parts: moguls, view: { plunge: 0.62, punch: 0.75 } },
  { id: 'frost_swan', parts: swan, view: TALL },
  { id: 'frost_hole', parts: hole, view: { plunge: 0.75, punch: 0.6 } },
  { id: 'frost_lantern', parts: lantern, view: TALL },
  { id: 'frost_arch', parts: arch, view: { plunge: 0.5, punch: 0.7 } },
  { id: 'frost_shards', parts: shards, view: TALL },
  { id: 'frost_chalet', parts: chalet(GREEN, RED, 44), frames: 4, view: { plunge: 0.5, punch: 0.65, reach: 190 } },
  { id: 'frost_lodge', parts: chalet(BLUE, TEAL, 61), frames: 4, view: { plunge: 0.5, punch: 0.65, reach: 210 } },
  { id: 'frost_berg', parts: berg(BERG), view: { plunge: 0.45, punch: 0.8, reach: 190 } },
  { id: 'frost_berg_small', parts: berg(BERG_SMALL), view: TALL },
  { id: 'frost_cocoa', parts: cocoa, view: TALL },
];
