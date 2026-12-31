// Le col et l'éboulis : bergerie, murets de pierre sèche, arche, chaos de rochers, drapeaux du col, wagonnet et cristaux.
import { random, TAU, valueNoise } from './kit.mjs';
import { ramp } from './art.mjs';
import { crag } from './alps.mjs';
import { BLUE, CREAM, DARK, FLAME, flip, GOLD, grain, GREEN, IRON, OAK, post, RED, STONE, wood } from './gifts.mjs';
import { ball, both, box, cone, cut, egg, hoop, join, stick, turn } from './solid.mjs';

const SLATES = ramp('#241c30 #40324a #5f4c62 #806a78 #a28b90 #c6b2ae #e8dace');
/** La peau claire d'un museau de mouton. */
const MUZZLE = ramp('#5a3034 #94595a #c98f84 #eabfac #fadccb #fff0e4 #ffffff');
const THATCH = ramp('#4a2a20 #7a4a2a #a8743a #cf9f50 #e9c574 #f8e2a0 #fff5cf');
const CRYSTAL = ramp('#2c2a78 #4a4fb8 #6d86e6 #92bdf7 #bfe3ff #e8faff #ffffff');
const ROSE = ramp('#5a1c5e #92308a #c95cb4 #ee93d2 #ffc4ea #ffe6f8 #ffffff');
const mossy = (x, y, z, n) => (valueNoise(x / 4, z / 4, 12) + n[1] * 0.35 > 0.85 ? { colors: GREEN, by: 0.6 } : grain(x, y, z, 3, 7) * 0.9 + grain(x, y, z, 1.4, 3) * 0.35);
const rock = (at, size, seed, base = 2, colors = STONE) => ({ form: crag(at, size, seed), colors, base, paint: mossy });
const tufts = (list) => ({ form: join(...list.flatMap(([x, z]) => [-2.4, 0, 2.4].map((dx, i) => stick([x + dx * 0.6, 0, z], [x + dx * 1.5, 4.5 + (i === 1 ? 2.4 : 0), z], 1.1, 0.4)))), colors: GREEN, base: 2.8, seam: 1 });

// ── Les murets ───────────────────────────────────────────────────────────────
/** Des pierres posées l'une sur l'autre, deux rangs et des couvertines, le long d'un axe ; le bout se raccorde au suivant. */
const stack = (half, along, seed) => {
  const next = random(seed);
  const stones = [];
  for (const [row, y, tall, wide] of [[0, 4, 5, 10.4], [1, 11, 4.6, 9.2], [2, 17, 3.2, 8]]) {
    const count = row === 2 ? 3 : 4;
    for (let i = 0; i < count; i++) {
      const at = -half + ((i + 0.5 + (row % 2) * 0.12) / count) * half * 2 + (next() - 0.5) * 1.6;
      const long = (half / count) * 1.32 + next();
      const size = along === 0 ? [long, tall * 1.2, wide * 0.72] : [wide * 0.72, tall * 1.2, long];
      stones.push({ form: crag(along === 0 ? [at, y, next() - 0.5] : [next() - 0.5, y, at], size, seed * 5 + stones.length, 6), colors: next() < 0.3 ? SLATES : STONE, base: 2 + next() * 0.7, seam: 1.1, paint: mossy });
    }
  }
  return stones;
};
const drystone = () => [...stack(17, 0, 3), tufts([[-10, 9], [8, 9]])];
const drystoneSide = () => stack(24, 2, 8);
/** Un pilier d'entrée : pierres, chapeau, et une clochette de mouton. */
const gate = () => [
  ...[[0, 4, 9], [1, 12, 8.4], [2, 20, 8], [3, 27, 7.4]].map(([i, y, r]) => ({ form: crag([i % 2 ? 0.6 : -0.4, y, 0], [r * 1.12, 5.6, r], 60 + i, 6), colors: i % 2 ? SLATES : STONE, base: 2.3, seam: 1.1, paint: mossy })),
  { form: crag([0, 33, 0], [9.6, 3, 8], 66, 6), colors: STONE, base: 2.4, seam: 1.2, paint: mossy },
  { form: join(stick([0, 34, 0], [0, 45, 0], 1.6), stick([0, 45, 0], [9, 45, 3], 1.3)), colors: OAK, base: 2.6, seam: 1 },
  { form: both(egg([8, 38, 3], [4.2, 5.4, 4]), (x, y) => 34.6 - y), colors: GOLD, base: 2.4, seam: 1, paint: (x, y) => (Math.abs(y - 36) < 0.7 ? -1.2 : 0) },
];

// ── La bergerie ──────────────────────────────────────────────────────────────
/** Des murs de pierre bas, un grand toit de chaume, et une porte à deux battants. */
const fold = () => {
  const [W, D] = [46, 24];
  const roofAt = (z) => 72 - Math.abs(z) * 0.86;
  const course = (x, y, z) => { const row = Math.floor(y / 6); const u = (((x + z + row * 5 + 300) % 12) + 12) % 12; return y % 6 < 1 || u < 1 ? -1.6 : grain(Math.floor((x + z + row * 5) / 12) * 5, row * 7, 0, 3, 3) * 1.2; };
  return [
    {
      form: both(box([0, 32, 0], [W, 34, D], 0.6), (x, y, z) => (y - roofAt(z) + 3) * 0.75), colors: STONE, base: 1.9,
      paint: (x, y, z) => {
        if (z < D - 1.4) return course(z, y, x);
        const [u, v] = [Math.abs(x + 12), y];
        if (u < 13 && v < 27) return u > 11 || v > 25 ? { colors: DARK, by: 0.5 } : Math.abs(v - 14) < 0.8 || u < 0.7 ? { colors: DARK, by: -1.4 } : v > 14 && x > -12 ? { colors: DARK, by: -2 + (v - 14) * 0.02 } : { colors: OAK, by: (Math.floor(x + 80) % 4 === 0 ? -1.4 : 0.4) };
        const [a, b] = [Math.abs(x - 25), Math.abs(y - 18)];
        if (a < 8 && b < 7) return a > 6 || b > 5 ? { colors: OAK, by: 0.6 } : a < 0.7 || b < 0.7 ? { colors: OAK, by: -0.4 } : { colors: FLAME, by: 1.7 };
        return course(x, y, z);
      },
    },
    {
      // Le chaume : épais, peigné vers le bas, un peu moussu.
      form: (x, y, z) => Math.max(Math.abs(y - roofAt(z) - 1 + Math.abs(valueNoise(x / 5, z / 9, 3)) * 1.2) * 0.72 - 3.4, Math.abs(x) - W - 7, Math.abs(z) - D - 9),
      colors: THATCH, base: 2.2, seam: 1.6,
      paint: (x, y, z) => { const row = Math.abs(Math.abs(z) + valueNoise(x / 6, 1, 4) * 1.6) % 9; return valueNoise(x / 6, z / 6, 9) > 0.68 ? { colors: GREEN, by: 0.4 } : (row < 1.2 ? -1.5 : row < 3 ? 0.6 : 0) + valueNoise(x / 0.9, z / 7, 7) * 0.9; },
    },
    { form: join(stick([-W - 6, 75, 0], [W + 6, 75, 0], 3.6)), colors: THATCH, base: 3, seam: 1, paint: (x) => (Math.floor((x + 90) / 7) % 2 ? -0.9 : 0.4) },
    // L'enseigne : une tête de mouton dans sa laine.
    { form: join(...[[-5, 0], [5, 0], [0, 5.4], [-4.4, 4], [4.4, 4], [0, -2]].map(([x, y]) => ball([-12 + x * 1.2, 42 + y * 1.2, D + 11], 5))), colors: CREAM, base: 2.8, seam: 1.2 },
    { form: (x, y, z) => join(...[-1, 1].map((side) => turn(egg([-12 + side * 9.4, 42.6, D + 14], [4.8, 2.4, 1.8]), side * -0.42, [0, 1], [-12 + side * 6, 43.6, D + 14])))(x, y, z), colors: MUZZLE, base: 2.8, seam: 1 },
    { form: join(egg([-12, 42.8, D + 15.4], [4.9, 6, 3.4]), egg([-12, 39.6, D + 16.6], [3.6, 3, 3])), colors: MUZZLE, base: 2.9, seam: 1, paint: (x, y) => { const u = Math.abs(x + 12); return Math.abs(u - 2.6) < 0.9 && Math.abs(y - 44.2) < 1.3 ? { colors: IRON, by: -3 } : Math.hypot(u / 1.6, y - 40) < 0.9 ? { colors: IRON, by: -2 } : 0; } },
    { form: join(...[[-3.4, 0], [0, 1], [3.4, 0]].map(([x, y]) => ball([-12 + x, 48.6 + y, D + 14.6], 2.9))), colors: CREAM, base: 3.1, seam: 1 },
    // Du foin contre le mur, un seau, un banc de pierre.
    { form: join(egg([44, 4, D + 7], [10, 9, 7]), egg([36, 2, D + 10], [7, 6, 5])), colors: THATCH, base: 3, seam: 1.2, paint: (x, y, z) => grain(x * 2, y * 0.7, z, 2, 6) * 1.4 },
    { form: cut(cone([10, 0, D + 9], 9, 4.4, 5.6), cone([10, 6, D + 9], 9, 4, 5)), colors: OAK, base: 2.8, seam: 1, paint: (x, y) => (Math.abs(y - 6) < 0.9 ? { colors: IRON, by: 1 } : 0) },
    tufts([[-40, D + 3], [-32, D + 5], [22, D + 5]]),
  ];
};

// ── Le relief du col ─────────────────────────────────────────────────────────
/** Une arche naturelle, assez large pour y passer. */
const arch = () => [
  rock([-50, 24, 0], [22, 36, 17], 71, 1.9), rock([51, 22, 0], [21, 34, 17], 77, 2),
  { form: both(cut(egg([0, 34, 0], [60, 43, 16]), egg([0, 20, 0], [37, 34, 40])), crag([0, 40, 0], [64, 46, 26], 83, 14)), colors: STONE, base: 2.1, paint: mossy },
  rock([-20, 71, 1], [20, 10, 13], 88, 2.4), rock([22, 72, -1], [23, 9, 12], 93, 2.4), rock([-66, 8, 10], [13, 12, 10], 97, 2.2), rock([68, 6, 9], [12, 10, 9], 99, 2.3),
  tufts([[-40, 18], [38, 18], [-72, 19], [60, 18]]),
];
/** L'éboulis : un chaos de blocs tombés de la paroi. */
const boulders = () => [
  rock([-16, 17, -12], [25, 26, 18], 101, 1.9), rock([19, 14, -9], [22, 21, 16], 104, 2.1), rock([-39, 8, 1], [15, 14, 12], 107, 2.3), rock([43, 7, 2], [14, 13, 12], 110, 2, SLATES),
  rock([0, 8, 9], [17, 14, 12], 113, 2.3), rock([-22, 4, 15], [11, 9, 8], 116, 2.5, SLATES), rock([24, 4, 14], [12, 9, 8], 119, 2.4), rock([5, 34, -10], [12, 9, 10], 122, 2.5),
  tufts([[-34, 16], [12, 21], [38, 17]]),
];
/** Des drapeaux de toutes les couleurs entre deux perches, qui claquent au vent du col. */
const flags = (frame) => {
  const rope = (x) => 50 - (1 - (x / 44) ** 2) * 9;
  const cloth = [BLUE, CREAM, RED, GREEN, GOLD];
  return [
    { form: flip(join(stick([45, 0, 0], [44, 56, 0], 2.2, 1.7), ball([44, 57, 0], 2.8))), colors: OAK, base: 2.5, paint: post },
    { form: join(...Array.from({ length: 11 }, (_, i) => { const [a, b] = [-44 + i * 8, -36 + i * 8]; return stick([a, rope(a), 0], [b, rope(b), 0], 0.9); })), colors: CREAM, base: 2.4, seam: 0.8 },
    ...Array.from({ length: 9 }, (_, i) => {
      const x = -34 + i * 8.5;
      const top = rope(x) - 1;
      const wave = (y) => Math.sin((top - y) * 0.42 - (frame / 4) * TAU + i * 0.9) * (top - y) * 0.16;
      return { form: (px, py, pz) => box([x + 0.4, top - 6, 0], [3.5, 6, 0.9], 0.3)(px, py, pz - wave(py)) * 0.8, colors: cloth[i % 5], base: 2.7, seam: 1, paint: (px, py) => Math.sin((top - py) * 0.42 - (frame / 4) * TAU + i * 0.9) * 0.9 + (Math.hypot(px - x - 0.4, py - top + 6) < 1.6 ? 1.2 : 0) };
    }),
    ...[-45, 45].flatMap((x, i) => [[-5, 5], [5, 4], [0, 7]].map(([dx, dz], k) => rock([x + dx, 2.4, dz], [6, 5, 5], 130 + i * 5 + k, 2.4))),
  ];
};
/** Une grappe de cristaux qui sort de la roche. */
const shard = ([x, z], tall, r, lean, colors, seed) => {
  const next = random(seed);
  const planes = Array.from({ length: 6 }, (_, i) => { const a = (i / 6) * TAU + next() * 0.5; return [Math.cos(a), Math.sin(a), r * (0.82 + next() * 0.24)]; });
  return {
    form: (px, py, pz) => {
      const [u, v] = [px - x - py * lean, pz - z];
      return Math.max(...planes.map(([c, s, d]) => u * c + v * s - d * Math.min(1, Math.max(0, (tall - py) / (r * 2.4)))), py - tall, -py) * 0.72;
    },
    colors, base: 2.6, seam: 1, paint: (px, py, pz) => (py > tall - 3 ? 1.2 : 0) + valueNoise(py / 3, (px + pz) / 4, seed) * 0.6,
  };
};
const crystals = () => [
  rock([-13, 3, 2], [14, 9, 10], 141, 2.2), rock([13, 3, 3], [13, 8, 9], 144, 2.1),
  shard([0, -2], 38, 7, 0.04, CRYSTAL, 3), shard([-11, 1], 26, 5.4, -0.24, CRYSTAL, 5), shard([11, 0], 28, 5.6, 0.26, ROSE, 7), shard([4, 7], 18, 4.4, 0.12, CRYSTAL, 9), shard([-6, 8], 14, 3.8, -0.2, ROSE, 11),
];
/** Un wagonnet oublié sur son bout de voie, plein de cristaux. */
const cart = () => {
  const wheel = (x, z) => ({ form: join(both(hoop([x, 6.4, z], 4.6, 1.7), (px, py, pz) => Math.abs(pz - z) - 1.6), ball([x, 6.4, z + 1], 2)), colors: IRON, base: 2.8, seam: 1 });
  const flare = (y) => (y - 12) * 0.22;
  return [
    { form: join(...[-26, -9, 9, 26].map((x) => box([x, 1, 2], [3.6, 1.4, 17], 0.5))), colors: DARK, base: 2.5, paint: wood },
    { form: join(box([0, 3, 14], [35, 1.3, 1.3], 0.3), box([0, 3, -10], [35, 1.3, 1.3], 0.3)), colors: IRON, base: 3.2, seam: 0.8 },
    { form: cut((x, y, z) => Math.max(Math.abs(x) - 21 - flare(y), Math.abs(z - 2) - 11 - flare(y), y - 33, 11 - y) * 0.9, (x, y, z) => Math.max(Math.abs(x) - 18 - flare(y), Math.abs(z - 2) - 8 - flare(y), 24 - y) * 0.9), colors: OAK, base: 2.1, seam: 1.2, paint: (x, y, z) => (Math.floor(y) % 7 === 4 ? -1.5 : wood(x, y * 2, z)) },
    { form: join(...[31.6, 13].map((y) => (x, py, z) => Math.max(Math.abs(Math.max(Math.abs(x) - 21 - flare(py), Math.abs(z - 2) - 11 - flare(py))) - 1.2, Math.abs(py - y) - 1.4) * 0.9)), colors: IRON, base: 3, seam: 0.8, paint: (x) => (Math.abs(((x + 60) % 9) - 4.5) < 0.8 ? 1.4 : 0) },
    wheel(-13, 14), wheel(13, 14),
    { form: join(...[[-13, 2], [-4, 6], [6, 3], [14, 1], [0, -4], [-9, -3], [10, -4]].map(([x, z], i) => crag([x, 29 + (i % 3), z], [6.4, 6, 6], 150 + i, 5))), colors: SLATES, base: 2, seam: 1 },
    ...[[-9, 5, 16, CRYSTAL], [4, 3, 20, ROSE], [13, 3, 14, CRYSTAL], [-2, -3, 18, CRYSTAL]].map(([x, z, tall, colors], i) => { const { form, ...part } = shard([x, z], tall, 4, (i % 2 ? 1 : -1) * 0.16, colors, 20 + i); return { ...part, form: (px, py, pz) => form(px, py - 26, pz), paint: undefined }; }),
  ];
};

/** Les décors de la carte, sculptés par l'établi. */
export const PASS = [
  { id: 'alp_drystone', parts: drystone, snow: 2 },
  { id: 'alp_drystone_side', parts: drystoneSide, snow: 2 },
  { id: 'alp_gate', parts: gate, snow: 2 },
  { id: 'alp_fold', parts: fold, snow: 6, view: { plunge: 0.62, punch: 0.6 } },
  { id: 'alp_arch', parts: arch, snow: 6, view: { plunge: 0.5 } },
  { id: 'alp_boulders', parts: boulders, snow: 5 },
  { id: 'alp_flags', parts: flags, frames: 4 },
  { id: 'alp_crystals', parts: crystals, snow: 2 },
  { id: 'alp_cart', parts: cart, snow: 3 },
];
