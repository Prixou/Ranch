// La montagne : rochers taillés, chalet, cloche, cairn, abreuvoir, manche à air et névés, puis ce qui sert à ses trois jeux.
import { Raster, clamp, random, sheet, TAU, valueNoise } from './kit.mjs';
import { LEAF, outline, pixels, ramp } from './art.mjs';
import { blossoms, BLUE, CREAM, DARK, FLAME, flip, GOLD, grain, GREEN, IRON, OAK, post, RED, STONE, wood } from './gifts.mjs';
import { ball, both, box, carve, cone, cut, egg, join, stick, torus, turn } from './solid.mjs';

const WATER = ramp('#1f5f9c #2f82c0 #46a3d8 #74c4ea #b2e4f6 #f2fcff #ffffff');
const SLATES = ramp('#241c30 #40324a #5f4c62 #806a78 #a28b90 #c6b2ae #e8dace');
const SNOW = ramp('#8fa9d4 #aec4e4 #c9daef #dfeaf6 #eef5fc #ffffff #ffffff');
const EARTHY = ramp('#3a2028 #5e3830 #80523c #a3704b #c4925f #e0b880 #f5dcac');
const CRYSTAL = ramp('#2c2a78 #4a4fb8 #6d86e6 #92bdf7 #bfe3ff #e8faff #ffffff');

/** Un bloc de roche : un œuf taillé par des plans tirés au sort, toujours les mêmes. */
const crag = ([cx, cy, cz], [rx, ry, rz], seed, cuts = 9) => {
  const next = random(seed);
  const planes = Array.from({ length: cuts }, () => {
    const [a, h] = [next() * TAU, next() * 1.3 - 0.35];
    const flat = Math.sqrt(Math.max(0, 1 - Math.min(1, h * h)));
    return [Math.cos(a) * flat, Math.min(1, h), Math.sin(a) * flat, 0.66 + next() * 0.2];
  });
  const body = egg([cx, cy, cz], [rx, ry, rz]);
  return (x, y, z) => {
    const [u, v, w] = [(x - cx) / rx, (y - cy) / ry, (z - cz) / rz];
    return Math.max(body(x, y, z), ...planes.map(([a, b, c, d]) => (a * u + b * v + c * w - d) * Math.min(rx, ry, rz)));
  };
};
const lichen = (x, y, z, n) => (valueNoise(x / 4, z / 4, 12) + n[1] * 0.35 > 0.85 ? { colors: GREEN, by: 0.6 } : grain(x, y, z, 3, 7) * 0.9 + grain(x, y, z, 1.4, 3) * 0.35);
const stoneOf = (at, size, seed, base = 2) => ({ form: crag(at, size, seed), colors: STONE, base, paint: lichen });
const grassAt = (list) => ({ form: join(...list.flatMap(([x, z]) => [-2.4, 0, 2.4].map((dx, i) => stick([x + dx * 0.6, 0, z], [x + dx * 1.5, 4.5 + (i === 1 ? 2.4 : 0), z], 1.1, 0.4)))), colors: GREEN, base: 2.8, seam: 1 });

const big = () => [stoneOf([-6, 13, -4], [25, 24, 17], 3), stoneOf([19, 7, 5], [14, 13, 11], 8, 2.2), stoneOf([-25, 4, 8], [10, 9, 8], 12, 2.3), grassAt([[-14, 14], [8, 16], [30, 13]])];
const flatRock = () => [stoneOf([0, 3, 0], [27, 10, 15], 21, 2.2), stoneOf([21, 3, 9], [9, 6, 7], 5, 2.4), grassAt([[-20, 13], [6, 16]])];
const small = () => [stoneOf([-4, 5, 0], [12, 10, 9], 30, 2.2), stoneOf([10, 2, 5], [7, 6, 6], 14, 2.4), grassAt([[-12, 8], [2, 10]])];
/** Une aiguille de granit, haute et fendue. */
const spire = () => [stoneOf([-3, 26, -3], [17, 40, 13], 41, 1.9), stoneOf([13, 12, 3], [12, 22, 10], 17, 2.1), stoneOf([-16, 6, 8], [11, 12, 9], 26, 2.2), grassAt([[-6, 15], [19, 13]])];

const cairn = () => [[0, 4, 13, 6, 10, 2], [1, 12, 11, 5.4, 9, 9], [-1.4, 19.6, 9, 4.6, 7.4, 4], [0.8, 26, 7, 4, 6, 13], [-0.4, 31.6, 5, 3.4, 4.4, 6], [0.4, 36.4, 3, 2.6, 2.8, 8]].map(([x, y, rx, ry, rz, seed], i) => ({ form: crag([x, y, 0], [rx, ry * 1.15, rz], seed, 5), colors: i % 2 ? SLATES : STONE, base: 2.3, seam: 1.2, paint: (...at) => grain(at[0], at[1], at[2], 2.4, seed) * 0.9 }));

// ── Le chalet ────────────────────────────────────────────────────────────────
/** Un pignon face à nous : soubassement de pierre, madriers, balcon fleuri, toit de lauzes lesté de cailloux. */
const chalet = () => {
  const [W, D] = [42, 27];
  const slope = 0.58;
  const roofAt = (x) => 68 - Math.abs(x) * slope;
  const front = (z) => z > D - 1.4;
  const course = (x, y, z) => { const k = (((y - 16) % 6) + 6) % 6; return k < 1 ? -1.8 : k < 2 ? 0.8 : wood(x, y * 2, z); };
  const pane = (x, y, cx, cy, w, h) => {
    const [u, v] = [Math.abs(x - cx), Math.abs(y - cy)];
    if (u > w + 6.4 || v > h + 1.6) return null;
    if (u > w + 1.4) return v > h + 0.6 ? null : { colors: RED, by: (Math.floor(y - cy + 50) % 3 === 0 ? -0.9 : 0.4) };
    if (u > w || v > h) return { colors: CREAM, by: 0 };
    return u < 0.7 || v < 0.7 ? { colors: CREAM, by: -0.6 } : { colors: FLAME, by: 2 - (y - cy) * 0.05 };
  };
  return [
    { form: box([0, 8, 0], [W + 1.4, 8.4, D + 1.4], 0.6), colors: STONE, base: 2, paint: (x, y, z, n) => { const row = Math.floor(y / 5.6); const u = (((x + z + row * 5 + 200) % 11) + 11) % 11; return n[1] > 0.7 ? 0.8 : y % 5.6 < 1 || u < 1 ? -1.5 : grain(Math.floor((x + z + row * 5) / 11) * 5, row * 7, 0, 3, 3) * 1.1; } },
    {
      form: both(box([0, 38, 0], [W, 30, D]), (x, y) => (y - roofAt(x) + 3) * 0.86),
      colors: OAK, base: 1.7, seam: 1.4,
      paint: (x, y, z) => {
        if (!front(z)) return course(z, y, x) - 0.2;
        const door = Math.abs(x) < 8 && y < 37;
        if (door) return Math.abs(x) > 6.4 || y > 35 ? { colors: DARK, by: 0.4 } : Math.hypot(x - 4, y - 25) < 1.2 ? { colors: GOLD, by: 1.6 } : { colors: RED, by: (Math.floor(x + 40) % 4 === 0 ? -1.4 : -0.2) };
        return pane(x, y, -25, 27, 5.4, 5.4) ?? pane(x, y, 25, 27, 5.4, 5.4) ?? pane(x, y, 0, 51, 5, 4.6) ?? course(x, y, z);
      },
    },
    // Le balcon et ses géraniums.
    { form: join(box([0, 40.6, D + 5], [32, 1.4, 6], 0.4), flip(stick([28, 24, D], [28, 39, D + 8], 1.6))), colors: DARK, base: 2.6, seam: 1 },
    { form: join(box([0, 48.6, D + 10], [32, 1, 1], 0.3), ...Array.from({ length: 13 }, (_, i) => stick([(i - 6) * 5.2, 41, D + 10], [(i - 6) * 5.2, 48, D + 10], 0.9))), colors: OAK, base: 3, seam: 1 },
    { form: join(...[-20, 0, 20].map((x) => box([x, 48.4, D + 12.4], [7.4, 2, 1.8], 0.4))), colors: DARK, base: 2.4, seam: 1 },
    { form: join(...[-20, 0, 20].flatMap((x) => [-4.6, 0, 4.6].map((dx) => ball([x + dx, 51, D + 12.6], 2.6)))), colors: GREEN, base: 2.6, seam: 1 },
    ...blossoms([-20, 0, 20].flatMap((x, i) => [[-5, 52.4], [-1.4, 53.4], [2.4, 52], [5.6, 53]].map(([dx, y], k) => [x + dx, y, D + 14, (i + k) % 3 ? RED : CREAM, 1.8]))),
    // Le toit : deux pans épais, des lauzes en rangs, et les pierres qui le tiennent.
    {
      form: (x, y, z) => Math.max(Math.abs(y - roofAt(x)) * 0.86 - 2.6, Math.abs(z - 2) - D - 11, Math.abs(x) - W - 11),
      colors: SLATES, base: 2.3, seam: 1.6,
      paint: (x, y, z, n) => {
        if (n[1] < 0.4) return { colors: OAK, by: 0.6 };
        const row = Math.floor(Math.abs(x) / 7);
        const u = (((z + row * 5.3 + 100) % 10) + 10) % 10;
        return Math.abs(x) % 7 < 1.2 || u < 1 ? -1.6 : grain(Math.floor((z + row * 5.3) / 10) * 9, row * 5, 0, 3, 6) * 1.2 + (Math.abs(x) % 7 < 2.4 ? 0.7 : 0);
      },
    },
    { form: box([0, 70, 2], [2.6, 1.8, D + 12], 0.6), colors: DARK, base: 2.8, seam: 1 },
    { form: join(...[-44, -26, 24, 42].flatMap((x, i) => [-20, 2, 24].map((z) => egg([x + (z % 5), roofAt(x) + 3.6, z + i * 2], [3.8, 2.8, 3.6])))), colors: STONE, base: 2.6, seam: 1 },
    { form: box([24, 66, -9], [6, 13, 6], 0.6), colors: STONE, base: 2, paint: (x, y, z) => (y % 5 < 1 || (((x + z + Math.floor(y / 5) * 4 + 60) % 7) + 7) % 7 < 1 ? -1.4 : grain(x, y, z, 3, 2)) },
    { form: box([24, 79.6, -9], [7.6, 1.6, 7.6], 0.4), colors: SLATES, base: 3, seam: 1 },
    // Le perron, et le bois coupé sous l'auvent.
    { form: join(box([0, 5, D + 4], [11, 5, 5], 0.4), box([0, 2.4, D + 9], [13, 2.6, 5], 0.4)), colors: STONE, base: 2.6, seam: 1.2, paint: (x, y, z) => grain(x, y, z, 3, 5) },
    { form: join(...[[0, 0], [1, 0], [2, 0], [3, 0], [0.5, 1], [1.5, 1], [2.5, 1], [1, 2], [2, 2]].map(([i, k]) => stick([18 + i * 6, 3 + k * 5, D + 2], [18 + i * 6, 3 + k * 5, D + 8], 2.8))), colors: OAK, base: 2.8, seam: 0.9, paint: (x, y, z, n) => (n[2] > 0.8 ? 1.3 : -0.5) },
  ];
};

/** Une grosse cloche d'alpage pendue à son portique. */
const bell = () => [
  { form: join(flip(stick([20, 0, 0], [15, 46, 0], 2.8, 2.4)), flip(stick([24, 0, 9], [15, 40, 0], 2, 1.8)), stick([-23, 47, 0], [23, 47, 0], 3)), colors: OAK, base: 2.4, paint: post },
  { form: box([0, 42, 0], [9, 2.6, 2.4], 0.6), colors: RED, base: 2.6, seam: 1, paint: (x) => (Math.floor((x + 40) / 3) % 2 ? { colors: CREAM, by: 0.4 } : 0) },
  { form: cut(both(egg([0, 25, 0], [13, 17, 9.6]), (x, y) => 14 - y), egg([0, 15, 0], [10, 8, 7])), colors: GOLD, base: 2, seam: 1, paint: (x, y) => (Math.abs(y - 18) < 1 ? -1.3 : Math.hypot(x, (y - 27) * 1.1) < 4.2 && Math.abs(Math.atan2(y - 27, x) * 1.9) % 1 < 0.72 ? { colors: CREAM, by: 1 } : 0) },
  { form: join(stick([0, 20, 0], [0, 12, 1], 1.1), ball([0, 10.6, 1], 3)), colors: IRON, base: 3, seam: 1 },
  grassAt([[-22, 6], [22, 7]]),
];

/** Abreuvoir taillé dans un tronc, et la fontaine de bois qui le remplit. */
const trough = () => [
  { form: cut(stick([-24, 8, 3], [22, 8, 3], 9.4), box([-1, 15, 3], [21, 7, 6.6], 1)), colors: OAK, base: 2.2, paint: (x, y, z, n) => (Math.abs(n[0]) > 0.7 ? 1.3 : post(y, x, z)) },
  { form: box([-1, 10.6, 3], [21, 1.6, 6.6]), colors: WATER, base: 2.6, seam: 1, paint: (x, y, z) => (Math.abs(Math.hypot(x - 14, (z - 3) * 1.6) - 4.6) < 0.8 || Math.hypot(x - 14, z - 3) < 1.8 ? 2.4 : grain(x, z * 2, 0, 4, 6)) },
  { form: join(stick([26, 0, -5], [26, 34, -5], 3.6, 3.2), stick([26, 27, -4], [14, 25, 2], 1.9, 1.7)), colors: DARK, base: 2.7, paint: post },
  { form: cone([26, 34, -5], 4, 5.4, 1), colors: SLATES, base: 3, seam: 1 },
  { form: stick([13.6, 25, 2.4], [13.6, 12, 3], 1.1, 1.5), colors: WATER, base: 4, seam: 9 },
  { form: join(...[-16, 14].map((x) => crag([x, 2, 10], [6, 4, 5], x + 40, 5))), colors: STONE, base: 2.4, seam: 1, paint: (...at) => grain(at[0], at[1], at[2], 2.4, 3) },
  grassAt([[-28, 9], [0, 13], [31, 1]]),
];

/** Manche à air : un mât, un cerceau, et la toile rayée qui ondule. */
const sock = (frame) => {
  const wave = (t) => Math.sin(t * 3.4 - (frame / 4) * TAU) * 3.4 * t;
  const spine = Array.from({ length: 8 }, (_, i) => { const t = i / 7; return [4 + t * 34, 54 - t * t * 6 + wave(t), t * 5]; });
  return [
    { form: join(stick([0, 0, 0], [0, 60, 0], 2, 1.5), ball([0, 61, 0], 2.6)), colors: CREAM, base: 2.4, paint: (x, y) => (y > 60 ? { colors: GOLD, by: 0.6 } : Math.floor(y / 8) % 2 && y > 12 ? { colors: RED } : 0) },
    { form: join(...spine.slice(1).map((to, i) => stick(spine[i], to, 7.4 - i * 0.72, 7.4 - (i + 1) * 0.72))), colors: RED, base: 2.4, seam: 1.2, paint: (x) => ({ colors: Math.floor((x - 4) / 7) % 2 ? CREAM : RED, by: 0.2 }) },
    { form: turn(torus([4, 54, 0], 7.4, 1.1), Math.PI / 2, [0, 1], [4, 54, 0]), colors: IRON, base: 3, seam: 0.8 },
    ...[[-4, 3, 6, 5], [5, 2.6, 5, 9], [0, 2, 6, 15]].map(([x, y, r, seed]) => ({ form: crag([x, y, 3], [r, 5, r * 0.8], seed, 5), colors: STONE, base: 2.4, seam: 1, paint: (...at) => grain(at[0], at[1], at[2], 2.4, 3) })),
  ];
};

/** Un reste de neige que l'été n'a pas fondu. */
const snowPatch = () => {
  const image = new Raster(92, 44);
  const edge = (x, y, k) => Math.hypot((x - 46) / (40 * k), (y - 21) / (16 * k)) + valueNoise(x / 11, y / 8, 5) * 0.2 + valueNoise(x / 4, y / 3, 8) * 0.06;
  for (let y = 0; y < 44; y++) for (let x = 0; x < 92; x++) {
    if (edge(x, y, 1) > 1) { if (edge(x, y - 2, 1) <= 1) image.set(x, y, edge(x, y - 1, 1) <= 1 ? SNOW[0] : [44, 72, 60, 110]); continue; }
    const light = 4 + valueNoise(x / 9, y / 4, 3) * 1.3 + (edge(x - 2, y - 2, 1) > 1 ? 1 : 0) - (edge(x + 1, y + 3, 1) > 1 ? 2 : 0);
    image.set(x, y, SNOW[clamp(Math.round(light), 1, 6)]);
  }
  return image;
};

/** Edelweiss, gentianes, arnicas et rhododendrons nains. */
const alpineFlowers = (G = LEAF.summer) => sheet(20, 18, 5, 1, (image, kind) => {
  const put = (x, y, rows, colors) => pixels(image, x - 3, y - 3, rows, colors);
  const base = (x, y) => pixels(image, x - 3, y, ['g..h..g', 'gg.h.gg', '.gghgg.', '..ggg..'], { g: G[4], h: G[2] });
  const edelweiss = (x, y) => { base(x, y + 3); put(x, y, ['..w.w..', '.wwwww.', 'wwsyyww', '.wyoysw', 'wwyysww', '.wswww.', '..w.w..'], { w: '#ffffff', s: '#cfd6ea', y: '#f5dc7a', o: '#c99a3a' }); };
  const gentian = (x, y) => { base(x, y + 3); put(x, y, ['..a.a..', '.aabaa.', 'aabcbaa', '.abwba.', 'aabbbaa', '..a.a..'], { a: '#5f86f2', b: '#3452cf', c: '#1f2f90', w: '#e8f0ff' }); };
  const arnica = (x, y) => { base(x, y + 3); put(x, y, ['.y.y.y.', '..yyy..', 'yyoooyy', '.yoboy.', 'yyoooyy', '..yyy..', '.y.y.y.'], { y: '#ffd84d', o: '#ee9a2a', b: '#a85a1c' }); };
  const rhodo = (x, y) => { base(x, y + 3); for (const [dx, dy] of [[-3, 1], [0, -1], [3, 1], [0, 3]]) put(x + dx + 2, y + dy + 1, ['.a.', 'aba', '.c.'], { a: '#f58db4', b: '#ffd3de', c: '#c4407c' }); };
  [[[edelweiss, 6, 7], [edelweiss, 14, 9]], [[gentian, 6, 9], [gentian, 14, 6]], [[arnica, 7, 6], [gentian, 14, 10]], [[rhodo, 6, 7], [rhodo, 13, 8]], [[edelweiss, 6, 9], [arnica, 14, 6]]][kind].forEach(([draw, x, y]) => draw(x, y));
  outline(image, G === LEAF.summer ? '#1f4a3a' : '#4d6698');
});

/** Les décors de la carte, sculptés par l'établi. */
export const ALPS = [
  { id: 'alp_rock_big', parts: big, snow: 4 },
  { id: 'alp_rock_flat', parts: flatRock, snow: 4 },
  { id: 'alp_rock_small', parts: small, snow: 3 },
  { id: 'alp_spire', parts: spire, snow: 5, view: { plunge: 0.62, punch: 0.9 } },
  { id: 'alp_cairn', parts: cairn, snow: 2 },
  { id: 'alp_chalet', parts: chalet, snow: 6, view: { plunge: 0.6, punch: 0.7 } },
  { id: 'alp_bell', parts: bell, snow: 2 },
  { id: 'alp_trough', parts: trough, snow: 2 },
  { id: 'alp_windsock', parts: sock, frames: 4 },
  { id: 'alp_flowers', draw: () => alpineFlowers() },
  { id: 'alp_snow', draw: snowPatch },
];

// ── Pour les jeux ────────────────────────────────────────────────────────────
/** Les rochers du Casse-rochers, qui roulent vers nous : le simple, le fendu, la géode, et leurs six crans de rotation. */
const ROLLING = [
  { r: 15, colors: STONE, seed: 3, mark: () => null },
  { r: 18, colors: SLATES, seed: 9, mark: (x, y, z) => (Math.abs(Math.sin(x * 0.22 + Math.sin(y * 0.3) * 1.2) * 18 - z) < 1.1 ? { colors: EARTHY, by: -2 } : null) },
  { r: 15, colors: EARTHY, seed: 5, mark: (x, y, z) => (valueNoise(x / 6 + 9, y / 6, 4) + valueNoise(z / 6, x / 6, 8) > 0.42 ? { colors: CRYSTAL, by: 1.2 } : null) },
];
const SPIN = 6;
const rolling = () => sheet(44, 42, ROLLING.length * SPIN, 1, (image, cell) => {
  const { r, colors, seed, mark } = ROLLING[Math.floor(cell / SPIN)];
  const angle = ((cell % SPIN) / SPIN) * TAU;
  const own = crag([0, 0, 0], [r, r, r], seed, 14);
  const back = (x, y, z) => { const [c, s] = [Math.cos(angle), Math.sin(angle)]; return [x, (y - r) * c + z * s, z * c - (y - r) * s]; };
  image.blit(carve(44, 42, [{ form: (x, y, z) => own(...back(x, y, z)), colors, base: 2.1, paint: (x, y, z) => { const at = back(x, y, z); return mark(...at) ?? grain(...at, 3, seed) * 1.1; } }], { foot: 38 }));
});

/** Les prises de l'Escalade : pierre, terre qui s'effrite, champignon qui rebondit, et la corniche où l'on souffle. */
const holds = () => sheet(52, 34, 4, 1, (image, kind) => {
  const ledge = [
    () => [{ form: crag([0, 9, 0], [14, 7, 11], 6, 8), colors: STONE, base: 2.6, paint: lichen }],
    () => [{ form: crag([0, 9, 0], [14, 7, 11], 11, 8), colors: EARTHY, base: 2.5, paint: (x, y, z) => (Math.abs(Math.sin(x * 0.5 + y * 0.7)) < 0.14 ? -2 : grain(x, y, z, 2.4, 3)) }],
    () => [{ form: both(egg([0, 8, 0], [15, 9, 12]), (x, y) => 7 - y), colors: RED, base: 2.6, paint: (x, y, z) => ([[-7, 1], [4, 5], [7, -4], [-1, -4]].some(([a, b]) => Math.hypot(x - a, (z - b) * 0.9) < 3) ? { colors: CREAM, by: 1 } : 0) }, { form: cone([0, 0, -2], 8, 5, 4), colors: CREAM, base: 2.2, seam: 1 }],
    () => [{ form: crag([0, 8, 0], [24, 7, 13], 15, 7), colors: STONE, base: 2.6, paint: (x, y, z, n) => (n[1] > 0.6 ? { colors: GREEN, by: grain(x, y, z, 2, 3) } : lichen(x, y, z, n)) }],
  ][kind]();
  image.blit(carve(52, 34, ledge, { foot: 25 }));
});

/** La voile du Vol plané, vue de derrière et d'un peu haut : une aile gonflée en arc, ses caissons rayés et ses suspentes. */
const wing = () => {
  const arc = (x) => 40 - (x * x) / 62;
  return carve(100, 62, [
    { form: (x, y, z) => { const chord = 13 * Math.sqrt(Math.max(0.02, 1 - (x / 47) ** 2)); return Math.max(Math.hypot((y - arc(x)) / 4.6, (z + 2) / chord) * 4.6 - 4.6, Math.abs(x) - 46) * 0.62; }, colors: RED, base: 2.7, paint: (x, y, z) => { const k = Math.abs(((x + 400) % 9.2) - 4.6); const cell = Math.floor((x + 400) / 9.2) % 3; return { colors: [RED, CREAM, GOLD][cell], by: (k > 4 ? -1.1 : 0.2) + (z > 7 ? -0.6 : 0) }; } },
    { form: join(...[-38, -24, -9, 9, 24, 38].map((x) => stick([x, arc(x) - 4, 0], [x * 0.1, 3, 0], 0.55))), colors: DARK, base: 3, seam: 9, soft: true },
  ], { foot: 56 });
};
const balloons = () => sheet(26, 42, 4, 1, (image, kind) => {
  const colors = [RED, BLUE, GOLD, ramp('#2f1a55 #54308a #7d4fc0 #a57de0 #c9acf4 #e6d6ff #faf5ff')][kind];
  image.blit(carve(26, 42, [
    { form: join(egg([0, 34, 0], [9.6, 11.4, 9.6]), cone([0, 21.4, 0], 2.6, 2.4, 1)), colors, base: 2.4, paint: (x, y, z) => (Math.hypot(x + 3.6, y - 38.4, z - 7) < 2.4 ? 2 : kind === 2 && Math.abs(Math.hypot(x, y - 34) - 4.4) < 1 && z > 0 ? { colors: CREAM, by: 1 } : 0) },
    { form: stick([0, 21, 0], [1.6, 7, 0], 0.5), colors: CREAM, base: 2, seam: 9, soft: true },
  ], { foot: 42 }));
});
/** La cible du Vol plané : une grande toile ronde tendue sur l'herbe. */
const target = () => {
  const image = new Raster(150, 82);
  image.ellipse(75, 43, 73, 38, '#6e1d2c');
  image.ellipse(75, 40, 73, 38, (x, y, u, v) => {
    const r = Math.hypot(u, v);
    const colors = r > 0.94 ? DARK : r > 0.66 ? RED : r > 0.33 ? CREAM : r > 0.1 ? RED : GOLD;
    const fold = Math.abs(((Math.atan2(v, u) / TAU) * 16 + 16) % 1) < 0.06 && r > 0.1 ? -0.9 : 0;
    return colors[clamp(Math.round(3.4 - (u + v) * 0.5 + fold + valueNoise(x / 8, y / 4, 3) * 0.5), 1, 5)];
  });
  for (let i = 0; i < 8; i++) {
    const a = ((i + 0.5) / 8) * TAU;
    pixels(image, Math.round(75 + Math.cos(a) * 70) - 2, Math.round(40 + Math.sin(a) * 36) - 3, ['.ab.', 'abbc', 'abbc', '.cc.'], { a: '#f5d694', b: '#a4653a', c: '#562d28' });
  }
  return image;
};

export const ALPS_PLAY = { climb_holds: holds, smash_rocks: rolling, glider_wing: wing, glide_balloons: balloons, glide_target: target };
export const ALPS_SEASONS = {
  alp_flowers_autumn: () => alpineFlowers(LEAF.autumn),
  alp_flowers_winter: () => alpineFlowers(LEAF.snow),
};
