// Les pièces maîtresses de la fête : le manège, l'arche d'entrée, la cloche de force, le flipper et les guirlandes, sculptés en volume.
import { TAU } from './kit.mjs';
import { ramp } from './art.mjs';
import { VIOLET } from './garden.mjs';
import { BLUE, CREAM, DARK, flip, GOLD, GREEN, IRON, OAK, PINK, RED, STONE, TEAL, wood } from './gifts.mjs';
import { ball, box, cone, egg, join, stick, torus, turn } from './solid.mjs';
import { paw } from './beasts.mjs';

const NIGHT = ramp('#15121f #262234 #3a354c #565069 #7d7890 #b3b0c0 #e8e6ee');
const ORANGE = ramp('#5e2414 #a3441a #d86a1e #f58b2c #ffb04e #ffd488 #fff0c4');
const TINTS = [RED, GOLD, TEAL, BLUE, PINK, GREEN, VIOLET];
const at = (n, make) => Array.from({ length: n }, (_, i) => make(i));
const mod = (a, b) => ((a % b) + b) % b;
/** Rayure torsadée d'un poteau. */
const twist = (colors, cx = 0, pitch = 7) => (x, y, z) => (Math.floor((y + (Math.atan2(z, x - cx) / TAU) * pitch * 2 + 400) / pitch) % 2 ? { colors: CREAM, by: 0.7 } : { colors, by: 0.2 });
/** Un fanion planté : hampe dorée et toile qui ondule. */
const pennon = (x, y, z, colors, size = 1) => [
  { form: stick([x, y, z], [x, y + 17 * size, z], 1), colors: GOLD, base: 2.8, seam: 1 },
  { form: (px, py, pz) => { const u = (px - x) / (13 * size); const mid = y + 12.5 * size + Math.sin(u * 4) * 1.3; return Math.max(-u * 9, (Math.abs(py - mid) - (1 - u) * 4.8 * size) * 0.7, (u - 1) * 9, Math.abs(pz - z - Math.sin(u * 5) * 1.4) - 0.9); }, colors, base: 2.8, seam: 1 },
];

// ── Le manège ────────────────────────────────────────────────────────────────
const [MOUNTS, ORBIT, ROOF, RIM] = [8, 57, 108, 80];
const STEP = TAU / MOUNTS;
const merry = (frame) => {
  const spin = (frame / 16) * STEP * 2;
  const swirl = (x, z) => Math.atan2(z, x) - spin;
  /** Tout tourne ensemble : chaque point se ramène à la monture la plus proche — `u` vers l'avant, `v` vers l'extérieur. */
  let [last, near] = [[], null];
  const seat = (x, z) => {
    if (last[0] === x && last[1] === z) return near;
    last = [x, z];
    const k = Math.round(swirl(x, z) / STEP);
    const a = k * STEP + spin;
    return (near = { i: mod(k, MOUNTS), u: z * Math.cos(a) - x * Math.sin(a), v: x * Math.cos(a) + z * Math.sin(a) - ORBIT });
  };
  const hop = (i) => 7 + Math.sin(((i >> 1) / 2 + frame / 16) * TAU + (i % 2) * Math.PI) * 3.4;
  /** Loin des montures, on se contente d'une distance sûre : le calcul va bien plus vite. */
  const mount = (kind, shape) => (x, y, z) => { const far = Math.max(Math.abs(Math.hypot(x, z) - ORBIT) - 14, y - 50, 4 - y); if (far > 2) return far; const { i, u, v } = seat(x, z); return i % 2 === kind ? shape(u, y - hop(i), v) : Math.max(2.4, (STEP / 2 - Math.abs(u) / ORBIT) * ORBIT * 0.7); };
  const drawn = (paint) => (x, y, z, n) => { const { i, u, v } = seat(x, z); return paint(u, y - hop(i), v, n); };
  const both = (form) => (u, y, v) => form(u, y, Math.abs(v));
  /** Le toit : une toile tendue entre seize baleines, un peu creusée de l'une à l'autre. */
  const tent = (r0, y0, r1, y1, n) => (x, y, z) => {
    const r = Math.hypot(x, z);
    const t = Math.min(1, Math.max(0, (r - r1) / (r0 - r1)));
    const sag = Math.abs(Math.sin((swirl(x, z) * n) / 2)) * 2.4 * t;
    return Math.max((y - (y0 + (y1 - y0) * (1 - t) ** 1.35 + sag)) * 0.75, y0 - 2 - y, r - r0);
  };
  const stripes = (n, colors) => (x, y, z) => { const k = mod((swirl(x, z) / TAU) * n, 2); return k < 1 ? { colors, by: Math.abs(k - 0.5) > 0.42 ? -0.8 : 0.4 } : { colors: CREAM, by: Math.abs(k - 1.5) > 0.42 ? -1 : 0.3 }; };
  const wave = (x, z) => Math.abs(Math.sin((swirl(x, z) * 24) / 2));
  /** Le fronton : panneaux peints, miroirs et cabochons dorés. */
  const frieze = (x, y, z) => {
    const k = mod((swirl(x, z) / TAU) * 16, 1) - 0.5;
    const h = (y - ROOF + 3.5) / 5.4;
    const own = mod(Math.floor((swirl(x, z) / TAU) * 16), 2);
    if (Math.abs(h) > 0.82 || Math.abs(k) > 0.43) return { colors: GOLD, by: Math.abs(k) > 0.43 && Math.abs(h) < 0.4 ? 1.9 : 0.4 };
    const eye = Math.hypot(k * 6.2, h * 1.5);
    return own ? { colors: BLUE, by: eye < 0.62 ? 2.8 : 0.9 + h * 0.8 } : eye < 0.85 ? { colors: GOLD, by: 2 } : { colors: RED, by: 0.5 };
  };
  const pony = [
    { form: mount(0, both(join(egg([0, 15, 0], [11, 6.4, 5.4]), stick([6.6, 17, 0], [11, 27, 0], 4.4, 3.4), stick([11.4, 28, 0], [18, 24.4, 0], 3.7, 2.6), stick([10.6, 30, 1.8], [9.8, 34, 2.2], 1.3, 0.5), stick([7, 12, 3], [13, 8.4, 3], 2.3, 1.7), stick([13, 8.4, 3], [11, 3.4, 3], 1.7, 1.5), stick([-7, 13, 3], [-10, 7.4, 3], 2.7, 1.8), stick([-10, 7.4, 3], [-14, 3.4, 3], 1.7, 1.5)))), colors: CREAM, base: 3, seam: 1.6,
      paint: drawn((u, y, v) => (y < 5 && u !== 0 ? { colors: GOLD, by: 0 } : Math.abs(u - 13.4) < 0.9 && Math.abs(y - 28.2) < 1 ? { colors: DARK, by: -2 } : u > 17.4 ? { colors: PINK, by: 0 } : Math.abs(u - 8.4 + (y - 15) * 0.2) < 0.9 && y < 21 ? { colors: RED, by: 0.4 } : 0)) },
    { form: mount(0, join(egg([0, 17.6, 0], [5.6, 5, 6]), egg([-4.4, 21.6, 0], [1.8, 2.8, 4]))), colors: RED, base: 2.5, seam: 1, paint: drawn((u, y) => (y < 14.6 || Math.abs(u) > 4.6 ? { colors: GOLD, by: 1 } : 0)) },
    { form: mount(0, join(ball([8.4, 31.6, 0], 2.7), ball([5.8, 28, 0], 3), ball([4, 24, 0], 2.8), ball([12, 32, 0], 2), stick([-10, 17, 0], [-16, 15, 0], 2.6, 3.2), stick([-16, 15, 0], [-18, 8, 0], 3, 0.8))), colors: VIOLET, base: 3, seam: 1 },
  ];
  // L'autre monture : un cygne, son coussin entre les ailes, sa petite couronne.
  const swan = [
    { form: mount(1, join(egg([0, 11.8, 0], [12.6, 6.8, 7]), stick([-9, 13.4, 0], [-16.4, 19, 0], 4.4, 1), stick([7.4, 13, 0], [13.6, 19.4, 0], 4.8, 3.3), stick([13.6, 19.4, 0], [11, 27.4, 0], 3.3, 2.6), stick([11, 27.4, 0], [12.6, 31.4, 0], 2.6, 2.8), egg([13.8, 32.2, 0], [4.2, 3.3, 3.3]))), colors: CREAM, base: 3.3, seam: 1.6,
      paint: drawn((u, y, v) => (Math.hypot(u - 15.2, (y - 33) * 0.9) < 0.95 && Math.abs(v) > 1.6 ? { colors: NIGHT, by: -3 } : y < 8 ? -0.8 : 0)) },
    // Les ailes, relevées, avec leurs rangs de plumes.
    { form: mount(1, both(turn(egg([-3.6, 16, 7], [10.4, 5.6, 2]), -0.34, [0, 1], [-3.6, 16, 7]))), colors: CREAM, base: 3.4, seam: 1.2, paint: drawn((u, y) => (mod(u + (y - 16) * 0.7, 4.4) < 0.9 && u < 3 ? -1.5 : 0)) },
    { form: mount(1, join(stick([16.8, 31.6, 0], [21, 29.6, 0], 2, 0.9))), colors: ORANGE, base: 2.8, seam: 1, paint: drawn((u) => (u < 17.6 ? { colors: NIGHT, by: -2.6 } : 0)) },
    { form: mount(1, (u, y, v) => Math.max(Math.abs(Math.hypot(u - 13, v) - 2) - 0.7, 34.4 - y, y - 37 - Math.abs(Math.sin(Math.atan2(v, u - 13) * 2.5)) * 1.8) * 0.8), colors: GOLD, base: 3.2, seam: 1 },
    { form: mount(1, egg([-1, 18, 0], [6, 2.6, 5.6])), colors: PINK, base: 2.9, seam: 1, paint: drawn((u, y) => (y < 17.2 ? { colors: GOLD, by: 0.8 } : 0)) },
    { form: mount(1, join(turn(torus([12.6, 21.6, 0], 3.4, 1.1), 0.36, [0, 1], [12.6, 21.6, 0]), ball([16.2, 20.4, 0], 1.6))), colors: PINK, base: 2.8, seam: 1, paint: drawn((u) => (u > 15.4 ? { colors: GOLD, by: 0.8 } : 0)) },
  ];
  const lamp = (n, r, y) => (x, py, z) => { const a = Math.round((swirl(x, z) / TAU) * n) * (TAU / n) + spin; return Math.hypot(x - Math.cos(a) * r, py - y, z - Math.sin(a) * r) - 1.9; };
  return [
    // Le socle : une marche, un bord peint, puis le plancher qui tourne.
    { form: join(cone([0, 0, 0], 3.4, 83, 82), cone([0, 0, 0], 9, 78)), colors: RED, base: 2.4, paint: (x, y, z, n) => {
      const r = Math.hypot(x, z);
      if (n[1] > 0.7 && r > 77.6) return { colors: OAK, by: 0.6 };
      if (n[1] > 0.7) return r > 74.6 ? { colors: GOLD, by: 0.9 } : r > 38 && r < 40 ? { colors: OAK, by: -1.2 } : { colors: OAK, by: (mod((swirl(x, z) / TAU) * (r > 40 ? 48 : 24), 1) < (r > 40 ? 0.12 : 0.1) ? -1.4 : 0.5) + wood(x, 0, z) * 0.7 };
      const k = mod((Math.atan2(z, x) / TAU) * 32, 2);
      return y < 3.4 ? { colors: DARK, by: 0 } : y > 7.6 ? { colors: GOLD, by: 0.7 } : k < 1 ? 0 : Math.hypot((k - 1.5) * 8, y - 5.4) < 1.4 ? { colors: GOLD, by: 1.4 } : { colors: CREAM, by: 0 };
    } },
    // Le mât : huit miroirs dans leurs cadres dorés.
    { form: join(cone([0, 8, 0], 5, 20, 17), cone([0, 12, 0], 92, 15)), colors: CREAM, base: 2.6, seam: 1.4, paint: (x, y, z) => {
      const k = mod((swirl(x, z) / TAU) * 8, 2);
      const s = Math.abs(mod(k, 1) - 0.5);
      if (y < 15 || s > 0.4 || mod(y - 15, 28) < 2.6) return { colors: GOLD, by: 0.7 };
      return k < 1 ? { colors: BLUE, by: 1.6 + (mod(y + s * 20, 12) < 3 ? 1 : 0) } : { colors: PINK, by: Math.hypot(s * 12, mod(y - 15, 28) - 15) < 4 ? 2 : 0.6 };
    } },
    // Les barres torsadées, de part en part.
    { form: (x, y, z) => { const { u, v } = seat(x, z); return Math.max(Math.hypot(u, v) - 1.3, 8 - y, y - 104); }, colors: GOLD, base: 3, seam: 0.8, paint: (x, y, z) => (mod(y + frame, 6) < 3 ? 0.9 : -0.7) },
    ...pony, ...swan,
    // Le toit et son feston, puis le lanterneau.
    { form: tent(RIM, ROOF + 2, 15, ROOF + 24, 16), colors: RED, base: 1.9, seam: 1.4, paint: stripes(16, RED) },
    { form: (x, y, z) => Math.max(Math.abs(Math.hypot(x, z) - RIM) - 1.6, ROOF - 9 - y, y - ROOF - 2), colors: GOLD, base: 2, seam: 1.4, paint: frieze },
    { form: (x, y, z) => Math.max(Math.abs(Math.hypot(x, z) - RIM + 0.6) - 1, ROOF - 10 - wave(x, z) * 5.6 - y, y - ROOF + 8) * 0.7, colors: RED, base: 2.4, seam: 1, paint: (x, y, z) => (y < ROOF - 8.4 - wave(x, z) * 5.6 ? { colors: GOLD, by: 1 } : mod((swirl(x, z) / TAU) * 24, 2) < 1 ? { colors: CREAM, by: 0.2 } : 0) },
    { form: lamp(16, RIM + 1.6, ROOF + 3), colors: GOLD, base: frame % 2 ? 4.6 : 3.6, seam: 0.8 },
    { form: cone([0, ROOF + 20, 0], 11, 13), colors: CREAM, base: 2.6, seam: 1.2, paint: (x, y, z) => { const k = Math.abs(mod((swirl(x, z) / TAU) * 12, 1) - 0.5); return y > ROOF + 29 ? { colors: GOLD, by: 1 } : k < 0.3 && y > ROOF + 21 ? { colors: GOLD, by: 2.4 } : 0; } },
    { form: tent(18, ROOF + 31, 1.6, ROOF + 43, 8), colors: RED, base: 1.9, seam: 1.2, paint: stripes(8, RED) },
    { form: join(ball([0, ROOF + 44, 0], 3.6), torus([0, ROOF + 31, 0], 18, 1.3)), colors: GOLD, base: 2.9, seam: 1 },
    ...pennon(0, ROOF + 45, 0, TEAL, 0.9),
  ];
};

// ── L'arche d'entrée ─────────────────────────────────────────────────────────
const WORD = ['.........##..............', '........#..#.............', '#####..#####.#####..#####', '#####..#####.#####..#####', '##.....##......#....##...', '####...####....#....####.', '####...####....#....####.', '##.....##......#....##...', '##.....#####...#....#####', '##.....#####...#....#####'];
const arch = () => {
  const BOW = 116;
  const [CY, HALF] = [14, 80];
  const bend = (x, y) => Math.hypot(x, y - CY) - BOW;
  const span = (thick, deep, lift = 0) => (x, y, z) => Math.max(Math.abs(bend(x, y) - lift) - thick, Math.abs(z) - deep, Math.abs(x) - HALF);
  const letter = (x, y) => { const [u, v] = [Math.round((Math.atan2(x, y - CY) * BOW) / 2.4 + 12), Math.round((13.4 - bend(x, y)) / 2.4)]; return WORD[v]?.[u] === '#'; };
  const bulb = (lift, n) => (x, y, z) => { const a = Math.round(Math.atan2(x, y - CY) * n) / n; return Math.abs(a) > 0.66 ? 9 : Math.hypot(x - Math.sin(a) * (BOW + lift), y - CY - Math.cos(a) * (BOW + lift), z - 8) - 1.9; };
  const tower = (s, colors, flag) => {
    const cx = s * 84;
    return [
      { form: join(cone([cx, 0, 0], 8, 17, 16), cone([cx, 8, 0], 6, 14, 12)), colors: STONE, base: 2.6, paint: (x, y, z) => (y < 8 && mod((Math.atan2(z, x - cx) / TAU) * 12 + (y > 4 ? 0.5 : 0), 1) < 0.1 ? -1.4 : 0) },
      { form: cone([cx, 13, 0], 84, 9.6, 9), colors, base: 2, seam: 1.2, paint: twist(colors, cx, 9) },
      { form: join(torus([cx, 15, 0], 10.6, 2.2), torus([cx, 56, 0], 9.8, 1.8), torus([cx, 96, 0], 11, 2.6)), colors: GOLD, base: 2.7, seam: 1 },
      // Une lanterne ajourée, sous un petit toit pointu.
      { form: cone([cx, 97, 0], 17, 10), colors: CREAM, base: 2.7, seam: 1, paint: (x, y, z) => { const k = Math.abs(mod((Math.atan2(z, x - cx) / TAU) * 8, 1) - 0.5); return k < 0.3 && y > 100 && y < 111 - k * 9 ? { colors: GOLD, by: 2.3 } : 0.2; } },
      { form: (x, y, z) => { const r = Math.hypot(x - cx, z); const t = (y - 113) / 27; return Math.max((r - 18 * (1 - t) ** 1.25 * (1 + 0.05 * Math.abs(Math.sin(Math.atan2(z, x - cx) * 5)))) * 0.7, 113 - y, y - 139) - 0.4; }, colors, base: 1.9, seam: 1.2, paint: (x, y, z) => (y < 115.6 ? { colors: GOLD, by: 0.8 } : mod((Math.atan2(z, x - cx) / TAU) * 10, 2) < 1 ? { colors: CREAM, by: 0.4 } : 0.3) },
      { form: ball([cx, 140, 0], 3), colors: GOLD, base: 2.9, seam: 1 },
      ...pennon(cx, 141, 0, flag, 0.9),
    ];
  };
  const drop = (i) => { const a = ((i - 3.5) / 7) * 1.1; return [Math.sin(a) * (BOW - 15), CY + Math.cos(a) * (BOW - 15)]; };
  return [
    { form: span(18, 6), colors: RED, base: 1.8, seam: 1.2, paint: (x, y, z, n) => (n[2] < 0.6 ? 0.2 : letter(x - 1.4, y + 1.4) && !letter(x, y) ? { colors: RED, by: -1.6 } : letter(x, y) ? { colors: CREAM, by: 2.2 } : bend(x, y) > 6 ? 0.5 : 0) },
    { form: join(span(2, 8, 18), span(2, 8, -15)), colors: GOLD, base: 2.6, seam: 1 },
    { form: join(bulb(18, 11.4), bulb(-15, 13)), colors: GOLD, base: 4.4, seam: 0.7 },
    // Des fanions de toile, sous l'arche.
    ...at(8, (i) => { const [x, y] = drop(i); return { form: (px, py, pz) => { const h = y - py; return Math.max((Math.abs(px - x) - 6.4 * (1 - h / 13)) * 0.7, -h, h - 13, Math.abs(pz - 1 - Math.sin(h / 4) * 0.8) - 0.9); }, colors: TINTS[i % 7], base: 2.8, seam: 1 }; }),
    // Au sommet, une étoile entre deux rubans.
    { form: (x, y, z) => { const [u, v] = [x, y - 158]; const k = Math.abs(mod((Math.atan2(u, v) / TAU) * 5, 1) - 0.5) * 2; return Math.max((Math.hypot(u, v) - 5.6 - k * k * 7.4) * 0.5, Math.abs(z - 1) - 3); }, colors: GOLD, base: 3, seam: 1.2, paint: (x, y) => (Math.hypot(x, y - 158) < 4 ? 1 : 0) },
    ...tower(-1, RED, TEAL), ...tower(1, RED, GOLD),
  ];
};

// ── La cloche de force ───────────────────────────────────────────────────────
const LEVELS = [BLUE, TEAL, GREEN, GOLD, ramp('#5e2414 #a3441a #d86a1e #f58b2c #ffb04e #ffd488 #fff0c4'), RED, PINK];
const striker = () => {
  const [low, high] = [30, 171];
  return [
    { form: join(cone([0, 0, 6], 4.6, 45, 44), cone([0, 0, 2], 10, 37)), colors: RED, base: 2.4, paint: (x, y, z, n) => {
      const r = Math.hypot(x, z - (y > 4.8 ? 2 : 6));
      if (n[1] > 0.7) return r > (y > 6 ? 34 : 41.6) ? { colors: GOLD, by: 0.7 } : { colors: OAK, by: (mod(x + 200, 6.4) < 0.9 ? -1.5 : 0.6) + wood(z, 0, x) * 0.7 };
      return mod((Math.atan2(z, x) / TAU) * 24, 2) < 1 ? { colors: CREAM, by: 0.2 } : 0;
    } },
    // Le tampon que l'on frappe.
    { form: cone([0, 10, 22], 4, 12.6, 12), colors: IRON, base: 2.8, seam: 1 },
    { form: cone([0, 13, 22], 4, 10.4, 9.4), colors: RED, base: 2.7, seam: 1, paint: (x, y, z) => { const r = Math.hypot(x, z - 22); return r < 3 || (r > 5.6 && r < 8) ? { colors: CREAM, by: 1 } : 0; } },
    // La tour : un pied mouluré, un fût, et l'échelle peinte entre deux rangs d'ampoules.
    { form: join(box([0, 18, -6], [21, 9, 13], 1), box([0, 28, -6], [18, 2.4, 11], 1)), colors: VIOLET, base: 2.4, seam: 1.2, paint: (x, y, z, n) => (y > 25.6 ? { colors: GOLD, by: 0.7 } : n[2] > 0.7 && Math.hypot(x, (y - 18.4) * 1.1) < 5.4 ? { colors: GOLD, by: Math.hypot(x, y - 18.4) < 3 ? 2 : 0.4 } : 0) },
    { form: box([0, 101, -6], [14.6, 74, 7], 1.4), colors: VIOLET, base: 1.9, seam: 1.2, paint: (x, y, z, n) => {
      if (n[2] < 0.7 || y < low || y > high) return 0.1;
      const [k, h] = [Math.floor((y - low) / 20.2), mod(y - low, 20.2)];
      if (Math.abs(x) < 2.3) return { colors: NIGHT, by: -1 };
      if (Math.abs(x) > 11.4) return { colors: GOLD, by: 0.6 };
      return h < 1.5 ? { colors: CREAM, by: 0.6 } : { colors: LEVELS[Math.min(6, k)], by: Math.abs(x) > 6.5 && mod(h, 5.2) < 1.3 ? 2.6 : 0.8 };
    } },
    { form: flip(join(...at(8, (i) => ball([13, 40 + i * 18.2, 2], 1.9)))), colors: GOLD, base: 4.2, seam: 0.7 },
    { form: box([0, 47, 2.4], [4.6, 2.8, 2.4], 1), colors: IRON, base: 3.2, seam: 1, paint: (x, y) => (Math.abs(y - 47) < 0.8 ? { colors: RED, by: 0.6 } : 0) },
    // Le clocheton : deux montants, la cloche, un toit rayé et son étoile.
    { form: join(box([0, 176, -6], [20, 2.6, 11], 1), flip(stick([17, 177, -6], [17, 214, -6], 2.2))), colors: GOLD, base: 2.6, seam: 1.2 },
    { form: join(ball([0, 197, -5], 7), cone([0, 184, -5], 12, 11, 6.8), torus([0, 185, -5], 11, 1.6), stick([0, 200, -5], [0, 212, -5], 1.4)), colors: GOLD, base: 2.8, seam: 1.4, paint: (x, y) => (Math.abs(y - 189.4) < 0.8 ? -1.4 : x < -3 && x > -6 ? 0.9 : 0) },
    { form: ball([0, 182.4, -4], 3), colors: IRON, base: 2.6, seam: 1 },
    { form: (x, y, z) => { const r = Math.max(Math.abs(x), Math.abs(z + 6) * 1.6) * 0.72 + Math.hypot(x, z + 6) * 0.3; const t = Math.max(0, (y - 215) / 14); return Math.max((r - 23 * (1 - t) ** 1.2) * 0.7, 214.6 - y, y - 228.6); }, colors: RED, base: 1.9, seam: 1.4, paint: (x, y, z, n) => (y < 217 ? { colors: GOLD, by: 0.8 } : mod((Math.abs(n[0]) > Math.abs(n[2]) ? z + 6 : x) + 203, 10) < 5 ? { colors: CREAM, by: 0.4 } : 0.2) },
    { form: (x, y, z) => { const [u, v] = [x, y - 233]; const k = Math.abs(mod((Math.atan2(u, v) / TAU) * 5, 1) - 0.5) * 2; return Math.max((Math.hypot(u, v) - 3.6 - k * k * 5.6) * 0.5, Math.abs(z + 5) - 2.4); }, colors: GOLD, base: 3.2, seam: 1.2 },
    // Le maillet, posé contre la tour.
    { form: stick([28, 8, 12], [19, 47, 1], 1.7), colors: OAK, base: 2.8, seam: 1.2, paint: (x, y) => (y > 36 ? { colors: RED, by: mod(y, 4) < 1.6 ? -0.6 : 0.5 } : wood(y, x, 0)) },
    { form: turn(stick([21, 15, 13], [35, 15, 13], 6), 0.22, [0, 1], [28, 15, 13]), colors: OAK, base: 2.7, seam: 1.2, paint: (x) => (Math.abs(Math.abs(x - 28) - 6) < 1.5 ? { colors: GOLD, by: 0.8 } : wood(x, 0, 0)) },
  ];
};

// ── Le flipper ───────────────────────────────────────────────────────────────
const pinball = (frame) => {
  /** Le plateau penche vers le joueur : `h` est sa hauteur en `z`. */
  const tilt = (z) => 44 - (z - 4) * 0.2;
  const tray = (hx, z0, z1, lift, thick) => (x, y, z) => Math.max(Math.abs(x) - hx, z0 - z, z - z1, Math.abs(y - tilt(z) - lift) - thick);
  const field = (x, z) => {
    const on = (cx, cz, r) => Math.hypot(x - cx, z - cz) < r;
    if (on(-11, -14, 5.6)) return { colors: RED, by: on(-11, -14, 3) ? 3 : 1 };
    if (on(9, -18, 5.6)) return { colors: GOLD, by: on(9, -18, 3) ? 3 : 1 };
    if (on(0, -3, 5.6)) return { colors: GREEN, by: on(0, -3, 3) ? 3 : 1.4 };
    if (Math.abs(Math.hypot(x, z + 10) - 23) < 1.1 && z < 4) return { colors: TEAL, by: 2 };
    if (Math.abs(Math.abs(x) - 16 + (z - 12) * 0.3) < 1.6 && z > 8 && z < 22) return { colors: PINK, by: 1.4 };
    if (Math.abs(z - 27 - (9 - Math.abs(x)) * 0.35) < 1.7 && Math.abs(x) > 2.4 && Math.abs(x) < 13) return { colors: CREAM, by: 1.6 };
    if (on(5, 14, 2.3)) return { colors: IRON, by: 3 };
    if (mod(x * 1.7 + z * 3.1, 29) < 1.2 && mod(z - x, 13) < 2.4) return { colors: GOLD, by: 1.6 };
    return { colors: BLUE, by: -1.4 + (Math.hypot(x, z - 6) < 9 ? 0.8 : 0) };
  };
  const lit = (i) => (i + frame) % 3 === 0;
  return [
    { form: join(...[[-24, 34], [24, 34], [-24, -28], [24, -28]].map(([x, z]) => join(cone([x, 0, z], 3, 4, 3), cone([x, 2, z], 36, 2.2, 3)))), colors: IRON, base: 2.6, seam: 1.2 },
    { form: tray(30, -34, 40, -8, 9), colors: RED, base: 1.9, seam: 1.2, paint: (x, y, z, n) => { if (n[1] > 0.7) return { colors: GOLD, by: 0.4 }; const t = n[2] > 0.6 ? x : z; const band = mod(t + (y - tilt(z)) * 0.8 + 400, 15); return band < 6 ? { colors: GOLD, by: 0.4 } : 0; } },
    { form: tray(26, -31, 35, 0.8, 2.2), colors: BLUE, base: 1.8, seam: 9, paint: (x, y, z, n) => (n[1] > 0.6 ? field(x, z) : 0) },
    { form: join(flip((x, y, z) => tray(2.6, -34, 40, 2, 3.4)(x - 28, y, z)), tray(30, 34.6, 40, 2, 3.4)), colors: GOLD, base: 2.6, seam: 1 },
    // Les champignons, en vrai relief sous la vitre.
    ...[[-11, -14, RED], [9, -18, GOLD], [0, -3, GREEN]].map(([x, z, colors]) => ({ form: join(cone([x, tilt(z), z], 5, 3.4), (a, b, c) => Math.max(ball([x, tilt(z) + 3.4, z], 5.4)(a, b, c), tilt(z) + 4.2 - b)), colors, base: 3, seam: 1, paint: (a, b, c) => (Math.hypot(a - x, c - z) < 2.4 ? { colors: CREAM, by: 1 } : 0) })),
    // Le lance-bille et le monnayeur.
    { form: join(stick([22, 36, 40], [22, 36, 48], 1.4), ball([22, 36, 49], 3)), colors: IRON, base: 3, seam: 1 },
    { form: box([-4, 29, 40.6], [8, 4.6, 1.2], 0.5), colors: NIGHT, base: 2.6, seam: 1, paint: (x, y) => (Math.abs(x + 4) < 1 && Math.abs(y - 29) < 2.6 ? { colors: GOLD, by: 2.4 } : 0) },
    // Le fronton : une empreinte de patte dans un soleil, le score, une couronne d'ampoules.
    { form: box([0, 62, -37], [25, 16, 5], 1), colors: RED, base: 2.2, seam: 1 },
    { form: box([0, 96, -37], [34, 27, 7], 2), colors: VIOLET, base: 1.8, seam: 1.2, paint: (x, y, z, n) => {
      if (n[2] < 0.7) return 0.2;
      if (Math.abs(x) > 30.4 || y > 119 || y < 73) return { colors: GOLD, by: 0.4 };
      if (y < 84) return Math.abs(x) < 22 && y > 75.6 && y < 82.4 ? { colors: NIGHT, by: mod(x + 22, 7.4) > 1.8 && Math.abs(y - 79) < 2.4 ? -1.4 : -1.8, ...(mod(x + 22, 7.4) > 2 && mod(x + 22, 7.4) < 6 && Math.abs(y - 79) < 2.2 && !(mod(x + 22, 7.4) > 3.2 && mod(x + 22, 7.4) < 4.8 && Math.abs(y - 79) < 1) ? { colors: GOLD, by: 2 } : {}) } : { colors: PINK, by: 0.4 };
      const [u, v] = [x, y - 101];
      const r = Math.hypot(u, v);
      if (r < 11.6) return r > 10.4 ? { colors: NIGHT, by: -1 } : paw(u / 8.6, (v + 0.6) / 8.6) < 0 ? { colors: CREAM, by: 2 } : { colors: RED, by: 0.6 - v * 0.03 };
      return mod((Math.atan2(v, u) / TAU) * 14, 1) < 0.5 ? { colors: GOLD, by: 1 } : { colors: PINK, by: 0.8 };
    } },
    ...[0, 1].map((odd) => ({ form: join(...at(8, (i) => i).filter((i) => lit(i) === !!odd).map((i) => ball([(i - 3.5) * 8.4, 121.4, -30], 1.8))), colors: GOLD, base: odd ? 4.8 : 3.2, seam: 0.7 })),
    { form: join(ball([0, 125, -37], 5), flip(ball([31, 124, -37], 3.6))), colors: GOLD, base: 2.8, seam: 1.2 },
  ];
};

// ── Les guirlandes ───────────────────────────────────────────────────────────
/** Deux mâts et leur corde : des fanions de toile qui se gonflent, et des lampions entre eux si la fête est de sortie. */
const garland = ({ half, tall, dip, count, pole, lanterns }) => () => {
  const sag = (x) => tall - dip * (1 - (x / half) ** 2);
  const flags = at(count, (i) => ((i + 0.5) / count) * half * 2 - half);
  return [
    { form: flip(join(cone([half, 0, 0], 5, 9, 7), cone([half, 5, 0], 3, 6, 4))), colors: STONE, base: 2.7, seam: 1 },
    { form: flip(cone([half, 6, 0], tall, 2.9, 2.5)), colors: pole ?? OAK, base: 2.7, seam: 1, paint: pole ? (x, y, z) => twist(pole, Math.sign(x) * half, 6)(x, y, z) : (x, y, z) => wood(y, x, z) },
    { form: flip(join(ball([half, tall + 8.6, 0], 4.2), torus([half, tall + 3.4, 0], 3, 1.3))), colors: GOLD, base: 2.8, seam: 1 },
    { form: (x, y, z) => Math.max(Math.hypot((y - sag(x)) * 0.85, z) - 1, Math.abs(x) - half), colors: OAK, base: 2.6, seam: 0.8 },
    ...flags.map((x, i) => ({ form: (px, py, pz) => { const h = sag(px) - py; const belly = 2 + Math.sin(Math.min(1, h / 13) * Math.PI) * 2.6 + Math.sin(px / 3) * 0.6; return Math.max((Math.abs(px - x) - 6.8 * (1 - h / 14.4)) * 0.7, -h, h - 14.4, Math.abs(pz - belly + 2) - 1); }, colors: TINTS[i % 7], base: 2.7, seam: 1, paint: (px, py) => { const h = sag(px) - py; return h < 2.4 ? { colors: CREAM, by: 0.8 } : Math.hypot(px - x, h - 5.6) < 1.7 ? { colors: CREAM, by: 1 } : 0; } })),
    ...(lanterns ? flags.slice(1).map((x, i) => { const cx = (x + flags[i]) / 2; const y = sag(cx) - 6; return { form: join(egg([cx, y, 2], [3.8, 4.4, 3.8]), cone([cx, y + 3.6, 2], 2.4, 1.6)), colors: i % 2 ? GOLD : ramp('#8a2418 #c73c1c #f0641f #ff9a2e #ffc94a #ffe98c #fffbe0'), base: 3.4, seam: 0.9, paint: (px, py) => (py > y + 3.4 ? { colors: OAK, by: 0 } : Math.abs(py - y) < 0.6 ? -0.8 : 0) }; }) : []),
  ];
};

const RIDE = { plunge: 0.42, punch: 0.6, reach: 190 };
export const RIDES = [
  { id: 'fair_merry', parts: merry, frames: 16, snow: 3, girth: 86, view: RIDE },
  { id: 'fair_arch', parts: arch, snow: 3, view: { plunge: 0.46, punch: 0.6, reach: 190 } },
  { id: 'fair_striker', parts: striker, snow: 3, view: { plunge: 0.42, punch: 0.6, reach: 200 } },
  { id: 'fair_pinball', parts: pinball, frames: 3, snow: 2, view: { plunge: 0.68, punch: 0.8, reach: 180 } },
  { id: 'fair_garland', parts: garland({ half: 72, tall: 62, dip: 17, count: 6, pole: RED, lanterns: true }), view: { plunge: 0.5, punch: 0.5 } },
  { id: 'yard_flags', parts: garland({ half: 46, tall: 52, dip: 13, count: 5 }), snow: 2, view: { plunge: 0.5, punch: 0.5 } },
];
