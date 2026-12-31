// Le volcan : cônes et fumerolles, orgues de basalte, obsidienne, arbres calcinés, bains fumants, et l'autel du cratère.
import { TAU, valueNoise } from './kit.mjs';
import { ramp } from './art.mjs';
import { crag } from './alps.mjs';
import { flame, prism } from './cave.mjs';
import { BLUE, CREAM, DARK, FLAME, flip, GOLD, grain, IRON, post, RED, STONE } from './gifts.mjs';
import { ball, both, box, cone, cut, egg, join, stick } from './solid.mjs';

const BASALT = ramp('#1a121c #33232e #4e3840 #6b5054 #8d6e6c #b59590 #dcc6bc');
const GLASS = ramp('#0e0a18 #1d1530 #33264e #524076 #7f69a8 #b9a6da #f2eaff');
const CHAR = ramp('#16101a #2a1e26 #40302f #5a443c #7a5f50 #a08670 #cdb79c');
const LAVA = ramp('#6a1418 #a82a1a #e0561f #ff8a2a #ffc04a #ffe88a #fffbe0');
const STEAM = ramp('#a08c9a #b8a6b0 #cfc0c8 #e2d8dc #f1ebee #fcfafb #ffffff');
const SPRING = ramp('#1f6a88 #2f8fa6 #4fb4bc #82d4d0 #b6ebe0 #e0faf2 #ffffff');

const rough = (x, y, z) => grain(x, y, z, 3, 7) * 0.9 + grain(x, y, z, 1.4, 3) * 0.4;
/** Des fissures où luit la lave. */
const crack = (seed, share = 0.06) => (x, y, z) => { const v = Math.abs(valueNoise((x + z * 0.7) / 9, (y - z * 0.6) / 8, seed)); return v < share ? { colors: LAVA, by: 0.5 - v * 12 } : v < share * 1.8 ? -1 : rough(x, y, z); };
const rock = (at, size, seed, cracked = 0, base = 2.1) => ({ form: crag(at, size, seed), colors: BASALT, base, paint: cracked ? crack(seed, cracked) : rough });
/** Des bouffées qui montent, grossissent et s'effacent. */
const puffs = ([x, y, z], frame, frames, { n = 4, rise = 34, r0 = 3, r1 = 9, drift = 6, colors = STEAM } = {}) => Array.from({ length: n }, (_, i) => {
  const t = (frame / frames + i / n) % 1; const r = r0 + (r1 - r0) * t;
  const at = [x + Math.sin(t * 5 + i * 2) * drift * t, y + rise * t, z];
  return { form: join(ball(at, r), ball([at[0] + r * 0.8, at[1] - r * 0.2, z], r * 0.66), ball([at[0] - r * 0.8, at[1] + r * 0.1, z], r * 0.6)), colors, base: 3 + t * 0.6, seam: 0.8, soft: true, fade: t };
}).filter(({ fade }) => fade < 0.86);

/** Un petit volcan : le flanc strié de coulées, un cratère qui crache. */
export const mount = (frame) => {
  const [H, R] = [104, 74];
  const lean = (y) => R * (1 - y / H) ** 1.5 + 15;
  const flank = (x, y, z) => { const a = Math.atan2(z * 1.2, x); return Math.max((Math.hypot(x, z * 1.2) - lean(Math.min(H, Math.max(0, y))) - Math.sin(a * 7) * 2.4 * (1 - y / H) - valueNoise((x + z) / 12, y / 12, 6) * 4) * 0.56, y - H + valueNoise(x / 6, z / 6, 2) * 4); };
  const flows = [[1.6, 0.24], [2.5, 0.16], [0.75, 0.15]];
  const spit = Array.from({ length: 6 }, (_, i) => { const t = (frame / 8 + i * 0.37) % 1; const way = (i - 2.5) * 11; return [way * t, H + 4 + Math.sin(t * Math.PI) * (26 + (i % 3) * 8) - t * 10, 4, 3.4 * (1 - t * 0.5)]; });
  return [
    { form: cut(flank, egg([0, H + 6, 0], [13, 17, 11])), colors: BASALT, base: 1.9, paint: (x, y, z, n) => {
      const a = Math.atan2(z, x);
      for (const [at, wide] of flows) { const bend = at + valueNoise(y / 14, at * 5, 3) * 0.24; const w = wide * (0.5 + (1 - y / H) * 0.5) * Math.min(1, y / 16 + 0.3); const d = Math.abs(a - bend); if (d < w && y < H - 2) return { colors: LAVA, by: d > w * 0.72 ? -1.4 : -0.2 + valueNoise(x / 3, y / 5 + frame * 0.8, 4) * 1.2 }; if (d < w + 0.07) return -1.2; }
      return rough(x, y, z) + (Math.floor(y / 11 + valueNoise(x / 9, z / 9, 5)) % 2 ? 0.35 : -0.35);
    } },
    { form: egg([0, H - 5, 0], [14, 5, 12]), colors: LAVA, base: 2.8, seam: 0.8, paint: (x, y, z) => valueNoise(x / 4 + frame, z / 4, 7) },
    { form: join(...spit.map(([x, y, z, r]) => ball([x, y, z], r))), colors: LAVA, base: 3.2, seam: 0.8 },
    ...puffs([0, H + 8, -6], frame, 8, { n: 4, rise: 34, r0: 7, r1: 13, drift: 10, colors: ramp('#5a4650 #725c64 #8d767c #a89298 #c4b2b4 #dccfd0 #f0e8e8') }),
    rock([-62, 6, 26], [17, 13, 12], 5, 0.05), rock([58, 6, 28], [18, 12, 12], 9, 0.05),
  ];
};
const vent = (frame) => [{ form: cut((x, y, z) => (Math.hypot(x, z) - 17 * (1 - Math.min(1, y / 15)) ** 0.7 - 5.4 - valueNoise(x / 4, z / 4, 3) * 1.6) * 0.6, (x, y, z) => egg([0, 17, 0], [5.4, 10, 5])(x, y, z), (x, y) => 14 - y).valueOf(), colors: BASALT, base: 2.1, paint: crack(8, 0.05) }].map((part) => ({ ...part, form: both(part.form, (x, y) => y - 15) })).concat([{ form: cone([0, 12, 0], 3.4, 4.4, 4.4), colors: LAVA, base: 3, seam: 0.8 }], puffs([0, 18, 0], frame, 6, { rise: 32 }));

/** Orgues de basalte : des colonnes à six pans, de hauteurs inégales. */
const organ = (list) => () => list.map(([x, z, h, r], i) => { const twist = 0.26; const hex = (px, pz) => { let m = -Infinity; for (let k = 0; k < 6; k++) m = Math.max(m, (px - x) * Math.cos(twist + (k * TAU) / 6) + (pz - z) * Math.sin(twist + (k * TAU) / 6)); return m - r; }; return { form: (px, py, pz) => Math.max(hex(px, pz), py - h, -py) * 0.96, colors: BASALT, base: 2.1 + (i % 3) * 0.16, seam: 1, paint: (px, py, pz, n) => (n[1] > 0.7 ? 0.5 + (hex(px, pz) > -1.6 ? 0.8 : 0) : ((py + i * 5) % 17 < 1 ? -1.3 : 0) + grain(px * 2, py * 0.4, pz, 3, i) * 0.7 + (hex(px, pz) > -0.8 && valueNoise(py / 7, i, 2) > 0.2 ? 0.4 : 0)) }; });
const organBig = organ([[-30, -4, 46, 8], [-16, -10, 82, 8], [-2, -4, 104, 8.4], [13, -10, 88, 8], [26, -3, 60, 8], [-23, 8, 30, 8], [-9, 8, 56, 8], [6, 9, 40, 8], [20, 9, 24, 8], [36, 7, 18, 7.4], [-37, 9, 14, 7]]);
const organSmall = organ([[-10, -3, 30, 6.4], [2, -6, 44, 6.4], [13, -1, 26, 6.4], [-4, 6, 18, 6.4], [8, 8, 10, 6]]);

const rockBig = () => [rock([-6, 14, -4], [27, 25, 17], 3, 0.055), rock([20, 7, 5], [15, 14, 11], 8, 0.05), rock([-27, 4, 8], [11, 9, 8], 12)];
const rockSmall = () => [rock([-4, 5, 0], [12, 10, 9], 30), rock([10, 2, 5], [7, 6, 6], 14)];
const obsidian = () => [[-2, -3, 54, 9, 0.08], [15, 0, 36, 7, 0.36], [-16, 1, 40, 7.6, -0.3], [4, 9, 20, 5, 0.1, 0.36], [-9, 10, 16, 4.6, -0.3, 0.3]].map(([x, z, h, r, a, b = 0], i) => { const p = prism([x, z], h, r, GLASS, [a, b], i + 2); return { ...p, base: 1.5 }; }).concat([rock([-20, 1, 9], [9, 6, 7], 4), rock([19, 1, 11], [10, 5, 6], 11)]);

/** Un arbre calciné où couvent des braises. */
const tree = () => {
  const limbs = [[[0, 0, 0], [-3, 30, 0], 7.4, 5.6], [[-3, 30, 0], [4, 56, 0], 5.6, 3.8], [[4, 56, 0], [-2, 78, 0], 3.8, 1.4], [[-3, 30, 0], [-22, 48, 3], 4, 2.6], [[-22, 48, 3], [-29, 66, 3], 2.6, 1], [[-22, 48, 3], [-36, 51, 6], 2.2, 0.8], [[4, 50, 0], [23, 62, 3], 3.4, 2.2], [[23, 62, 3], [27, 80, 3], 2.2, 0.8], [[23, 62, 3], [37, 64, 6], 1.9, 0.7], [[1, 66, 0], [12, 78, -3], 2, 0.8], [[-12, 0, 6], [-2, 9, 0], 2.6, 4], [[13, 0, 5], [2, 9, 0], 2.6, 4]];
  return [{ form: join(...limbs.map(([a, b, r, q]) => stick(a, b, r, q))), colors: CHAR, base: 2.1, paint: (x, y, z) => { const v = Math.abs(valueNoise(x / 5 + z / 6, y / 11, 5)); return v < 0.07 && y < 58 ? { colors: LAVA, by: 1.2 } : post(x, y, z) - (v < 0.14 ? 0.8 : 0); } }, rock([9, 1, 11], [8, 5, 6], 6)];
};
/** Un sapin que le feu a pris : le tronc, des branches tombantes à demi nues, et des braises au bout. */
const burntPine = (high, wide, seed) => () => {
  const tiers = Math.round(high / 15);
  const boughs = Array.from({ length: tiers }, (_, k) => {
    const t = k / (tiers - 1);
    const [y, reach] = [high * (0.2 + 0.7 * t), wide * (1 - t * 0.84)];
    const count = 11 - Math.round(t * 4);
    return Array.from({ length: count }, (_, i) => {
      const a = (i / count) * TAU + k * 0.7 + seed;
      const far = reach * (0.74 + 0.36 * Math.abs(Math.sin(i * 2.3 + k * 1.7 + seed)));
      const [c, s] = [Math.cos(a), Math.sin(a)];
      const [mid, tip] = [[c * far * 0.6, y - 3, s * far * 0.6], [c * far, y - 5 - far * 0.42, s * far]];
      return { mid, y, tip, far, form: join(stick([0, y + 4, 0], mid, 3.4, 3), stick(mid, tip, 3.2, 0.7), stick(mid, [mid[0] - s * far * 0.22, mid[1] - 6, mid[2] + c * far * 0.22], 2.2, 0.5), stick(mid, [mid[0] + s * far * 0.22, mid[1] - 6, mid[2] - c * far * 0.22], 2.2, 0.5)) };
    });
  });
  return [
    { form: join(stick([0, 0, 0], [0, high * 0.6, 0], 5, 3.4), stick([0, high * 0.6, 0], [1.4, high + 8, 0], 3.4, 0.6), stick([0, 4, 0], [-10, -1, 6], 3.4, 1.2), stick([0, 4, 0], [10, -1, 5], 3.4, 1.2)), colors: CHAR, base: 2.3, paint: (x, y, z) => (Math.abs(valueNoise(x / 4 + z / 5, y / 9, seed)) < 0.08 && y < high * 0.4 ? { colors: LAVA, by: 1 } : post(x, y, z)) },
    ...boughs.map((tier, k) => ({ form: join(...tier.map(({ form }) => form)), colors: CHAR, base: 1.9 + (k % 2) * 0.25, seam: 1.4, paint: (x, y, z, n) => {
      const away = Math.hypot(x, z) / (wide * (1 - (k / (tiers - 1)) * 0.84));
      if (away > 0.86 && valueNoise(x / 4, z / 4 + y / 6, seed + 3) > 0.32) return { colors: LAVA, by: 0.6 };
      return grain(x, y, z, 2.4, 5) * 0.9 + (n[1] > 0.6 ? 0.7 : 0);
    } })),
    rock([12, 1, 9], [6, 4, 5], 5), rock([-13, 1, 7], [5, 3.4, 4], 8),
  ];
};
const stump = () => [{ form: cut(join(cone([0, 0, 0], 17, 10, 8), stick([-13, 0, 5], [-3, 8, 0], 2.4, 4), stick([13, 0, 6], [3, 8, 0], 2.4, 4), stick([5, 14, -3], [8, 26, -4], 4, 0.6)), egg([-1, 19, 1], [5.6, 6, 5])), colors: CHAR, base: 2.1, paint: (x, y, z, n) => (n[1] > 0.6 && Math.hypot(x, z) < 7 && y < 18 ? { colors: LAVA, by: 0.8 } : post(x, y, z)) }];
/** Des fleurs de feu qui poussent dans la cendre. */
const blaze = () => [[-9, 0, 20, -3], [1, -3, 27, 1], [10, 2, 18, 4], [3, 7, 11, 1], [-5, 7, 9, -2]].flatMap(([x, z, h, lean], i) => [
  { form: join(stick([x, 0, z], [x + lean, h, z], 1.1, 0.8), stick([x, h * 0.3, z], [x + 5, h * 0.55, z + 1], 1, 0.3), stick([x, h * 0.4, z], [x - 5, h * 0.62, z + 1], 1, 0.3)), colors: ramp('#2a2a1e #4a4a26 #74702e #a09840 #c8bc5c #e8de90 #fbf6cc'), base: 2.4, seam: 0.8 },
  { form: join(...Array.from({ length: 6 }, (_, k) => { const a = (k / 6) * TAU; return stick([x + lean, h, z], [x + lean + Math.cos(a) * 4.6, h + 3.4, z + Math.sin(a) * 4], 1.6, 0.9); }), stick([x + lean, h, z], [x + lean, h + 7, z], 2.4, 0.5)), colors: i % 2 ? LAVA : RED, base: 2.9, seam: 0.8, paint: (px, py) => (py > h + 4 ? 1.4 : 0) },
]);

/** Le portique rouge des bains, ses lanternes de papier et son rideau. */
const gate = () => [
  { form: flip(stick([36, 0, 0], [33, 76, 0], 4.4, 3.6)), colors: RED, base: 2.1, paint: (x, y, z) => (y < 9 ? { colors: BASALT, by: 0.2 } : post(x, y, z) * 0.6) },
  { form: (x, y, z) => box([0, 80 + (x / 52) ** 2 * 5, 0], [53, 4, 5.4], 1)(x, y, z) * 0.9, colors: RED, base: 2.5, seam: 1.2 },
  { form: (x, y, z) => box([0, 86 + (x / 52) ** 2 * 6, 0], [57, 2.6, 7], 1)(x, y, z) * 0.9, colors: IRON, base: 2.3, seam: 1.2 },
  { form: box([0, 63, 0], [42, 2.8, 3.4], 0.6), colors: RED, base: 2.4, seam: 1.2 }, { form: box([0, 71, 1], [6, 6, 3.4], 0.6), colors: DARK, base: 2.4, seam: 1, paint: (x, y, z) => (z > 3 && Math.abs(x) < 4 && Math.abs(y - 71) < 4 ? { colors: Math.hypot(x, y - 71) < 2.6 ? RED : CREAM, by: 0.6 } : 0) },
  { form: (x, y, z) => { const slit = Math.abs(((x + 60) % 14) - 7); return Math.max(Math.abs(x) - 28, Math.abs(y - 52) - 9, Math.abs(z - Math.sin(x / 5) * 1.2) - 1, 0.7 - slit * 1 + (y > 56 ? -9 : 0)) * 0.8; }, colors: BLUE, base: 2.2, seam: 1, paint: (x, y) => { const u = Math.abs(((x + 14) % 28 + 28) % 28 - 14); const w = Math.hypot(u, y - 50); return (w < 5 && w > 3.4) || (u < 0.9 && y > 50 && y < 57) ? { colors: CREAM, by: 1 } : 0; } },
  ...[-1, 1].flatMap((k) => [{ form: egg([k * 46, 58, 4], [6, 8, 6]), colors: FLAME, base: 3.2, seam: 1, paint: (x, y) => (Math.abs((y % 4) - 2) > 1.6 ? -0.9 : 0.3) }, { form: join(cone([k * 46, 65, 4], 2.4, 3.6, 3.6), cone([k * 46, 49, 4], 2, 3.4, 3.4), stick([k * 46, 67, 4], [k * 46, 82, 1], 0.6)), colors: DARK, base: 2.4, seam: 0.7 }]),
];
const stoneLamp = () => [
  { form: join(cone([0, 0, 0], 5, 9, 8), cone([0, 5, 0], 16, 4, 3.4), cone([0, 21, 0], 4, 6, 9)), colors: STONE, base: 2.1, paint: rough },
  { form: box([0, 31, 0], [7, 7.4, 7], 0.8), colors: STONE, base: 2.2, seam: 1, paint: (x, y, z) => (Math.abs(x) < 4.4 && Math.abs(y - 29.6) < 4.8 && z > 5 ? { colors: FLAME, by: 2 } : 0) },
  { form: (x, y, z) => Math.max((Math.max(Math.abs(x), Math.abs(z)) - 11 + (y - 38) * 1.05) * 0.68, 38 - y), colors: STONE, base: 2.4, seam: 1.1, paint: rough }, { form: ball([0, 48.6, 0], 3), colors: STONE, base: 2.8, seam: 0.8 },
];
/** Un geyser : le souffle monte, retombe, puis recommence. */
const geyser = (frame) => {
  const power = [0.1, 0.4, 0.85, 1, 0.95, 0.7, 0.4, 0.15][frame];
  const h = 10 + 74 * power;
  const rim = (x, y) => y - 11;
  return [
    { form: cut(both((x, y, z) => (Math.hypot(x, z) - 20 * (1 - Math.min(1, y / 11)) ** 0.6 - 9 - valueNoise(x / 5, z / 5, 6)) * 0.6, rim), egg([0, 13, 0], [8, 9, 7])), colors: ramp('#5a4a50 #84706c #ae988a #d0bca4 #e6d6bc #f6ecd8 #ffffff'), base: 2.1, paint: (x, y, z) => (Math.floor(Math.hypot(x, z) / 3) % 2 ? 0.5 : -0.3) + grain(x, y, z, 2.4, 4) * 0.6 },
    { form: cone([0, 4, 0], 2, 8, 8), colors: SPRING, base: 2.6, seam: 0.8 },
    { form: join(stick([0, 6, 0], [0, h, 0], 4, 6 * power + 2), ball([0, h, 0], 6 * power + 2.4), ...[-1, 1].map((k) => stick([k * 2, h * 0.7, 0], [k * (9 + power * 6), h * 0.55, 2], 3 * power + 0.6, 1.2))), colors: SPRING, base: 3.4, seam: 0.8, paint: (x, y) => (valueNoise(x / 1.8, y / 12 + frame, 2) > 0.2 ? 1.4 : 0) },
    ...puffs([0, Math.max(16, h - 6), -4], frame, 8, { n: 3, rise: 26, r0: 5, r1: 11 }),
  ].map((part) => ({ ...part, form: both(part.form, (x, y) => y - 128) }));
};

// ── Le cratère ───────────────────────────────────────────────────────────────
/** L'autel du cratère : des gradins, quatre crocs de pierre, une flamme qui ne s'éteint pas. */
const altar = (frame) => [
  { form: join(cone([0, 0, 0], 7, 48, 46), cone([0, 7, 0], 7, 37, 35), cone([0, 14, 0], 6, 25, 23)), colors: BASALT, base: 2.2, paint: (x, y, z, n) => { const a = ((Math.atan2(z, x) / TAU) * 20 + 20) % 1; const r = Math.hypot(x, z); return n[1] > 0.7 ? (Math.abs(r - 41) < 1.3 || Math.abs(r - 30) < 1.2 ? { colors: LAVA, by: 1.4 } : 0.2 + rough(x, y, z) * 0.4) : a < 0.07 ? -1.2 : rough(x, y, z); } },
  ...[[-1, -1], [1, -1], [-1, 1], [1, 1]].map(([a, b], i) => ({ form: join(stick([a * 34, 5, b * 22], [a * 40, 32, b * 24], 6.4, 5), stick([a * 40, 32, b * 24], [a * 31, 55, b * 19], 5, 0.8)), colors: BASALT, base: 2.2, seam: 1.2, paint: (x, y, z) => (Math.abs(((y + 40) % 13) - 6) < 0.9 ? { colors: LAVA, by: 0.8 } : rough(x, y, z) + (i % 2) * 0.1) })),
  { form: cut(cone([0, 20, 0], 13, 9, 15), cone([0, 30, 0], 6, 12, 12.6)), colors: IRON, base: 2.4, seam: 1.1, paint: (x, y) => (Math.abs(y - 30) < 1.4 ? { colors: GOLD, by: 0.6 } : 0) },
  ...[[0, 0, 2.5], [-6, 3, 1.5], [6, 3, 1.6]].flatMap(([x, z, k], i) => flame(x, 31, z, (frame + i * 2) % 6, k)),
];
/** Le crâne d'un dragon d'un autre âge, à demi pris dans la cendre. */
const BONE = ramp('#4a3638 #7a6058 #a88c78 #cfb698 #e8d6b8 #f8eed8 #ffffff');
const skull = () => [
  { form: cut(join(egg([0, 24, -12], [24, 16, 20]), egg([0, 13, 14], [15, 10, 24]), flip(egg([15, 23, 2], [9, 6, 10])), stick([0, 22, 20], [0, 30, 27], 4.4, 1)), flip(egg([16, 23, 10], [6, 5, 7])), flip(egg([5.6, 17, 36], [2, 2.4, 4]))), colors: BONE, base: 2.1, paint: (x, y, z) => grain(x, y, z, 4, 6) * 0.8 + (Math.abs(x) < 1 && y > 20 ? -0.7 : 0) },
  { form: flip(ball([15.6, 23, 6], 5)), colors: LAVA, base: 2.4, seam: 0.4 },
  { form: flip(join(stick([18, 38, -12], [35, 53, -18], 6, 4), stick([35, 53, -18], [37, 71, -14], 4, 0.8))), colors: CHAR, base: 2.6, seam: 1.1, paint: (x, y) => ((y + x) % 7 < 1.4 ? -1 : 0.2) },
  { form: flip(join(...[[4, 36], [9, 32], [12.6, 24], [14, 15]].map(([x, z]) => stick([x, 9, z], [x, 0.5, z + 1], 2.4, 0.6)))), colors: CREAM, base: 2.6, seam: 0.8 },
  rock([-27, 3, 10], [12, 8, 8], 7), rock([28, 2, 6], [12, 7, 8], 13),
];
/** Une grande tête de pierre qui veille, la lave dans la bouche. */
export const idol = (isBlank = false) => [
  { form: cut(join(box([0, 34, 0], [21, 34, 16], 6), box([0, 53, 8], [23, 4, 13], 2), ...(isBlank ? [] : [box([0, 38, 15], [4.4, 13, 7], 2.4)]), flip(box([22, 40, 0], [4, 12, 8], 2)), box([0, 12, 11], [15, 9, 9], 3)), ...(isBlank ? [] : [box([0, 16, 20], [10, 3.6, 9], 1)])), colors: BASALT, base: 2.2, paint: (x, y, z) => (!isBlank && z > 8 && Math.abs(y - 44) < 3 && Math.abs(Math.abs(x) - 11) < 5 ? { colors: LAVA, by: 1.8 } : Math.abs(y - 62) < 1.4 || (Math.abs(y - 62) < 4 && Math.abs(((x + z + 60) % 10) - 5) < 0.8) ? { colors: LAVA, by: 0.6 } : rough(x, y, z)) },
  ...(isBlank ? [] : [{ form: box([0, 16, 13], [11, 4, 3]), colors: LAVA, base: 3.4, seam: 0.6 }]), rock([-24, 3, 12], [11, 8, 8], 5), rock([24, 2, 13], [10, 7, 7], 16),
];
export const brazier = (frame, isLit = true) => [
  { form: join(stick([-11, 0, 7], [2, 27, 0], 1.7), stick([11, 0, 7], [-2, 27, 0], 1.7), stick([0, 0, -11], [0, 27, 0], 1.7)), colors: DARK, base: 2.4, paint: post },
  { form: cut(cone([0, 24, 0], 9, 6, 11), cone([0, 30, 0], 5, 9, 9.4)), colors: IRON, base: 2.4, seam: 1 }, ...(isLit ? [...flame(0, 31, 0, frame, 1.7), ...flame(-4, 31, 3, (frame + 2) % 6, 1), ...flame(5, 31, 2, (frame + 4) % 6, 1.1)] : []),
];

/** La porte du volcan : deux faisceaux de basalte fendus de lave, un linteau gravé d'une flamme, des vasques allumées. */
const portal = (frame) => [
  ...[-1, 1].flatMap((k) => [[60, 0, 86, 12, 0], [78, 4, 58, 10, 2], [46, 6, 44, 8, 4], [66, 14, 30, 9, 6]].map(([x, z, h, r, seed]) => ({ ...prism([k * x, z], h, r, BASALT, [0, 0], seed + k + 3), paint: crack(seed + k + 5, 0.05) }))),
  { form: (x, y, z) => box([0, 92 + Math.cos(x / 50) * 5, 0], [78, 9, 11], 2)(x, y, z) * 0.9, colors: BASALT, base: 2.5, seam: 1.5, paint: (x, y, z) => (Math.abs(((x + 200) % 26) - 13) > 12.2 ? -1.4 : z > 9 && Math.abs(Math.abs(x) - 44) < 13 && Math.abs(Math.sin(x / 4) * 3 - (y - 92 - Math.cos(x / 50) * 5)) < 1.2 ? { colors: LAVA, by: 0.6 } : rough(x, y, z)) },
  { form: (x, y, z) => Math.max(Math.hypot(x, y - 97) - 19, Math.abs(z - 9) - 5) * 0.9, colors: STONE, base: 2.4, seam: 1.4, paint: (x, y, z) => {
    if (z < 12) return rough(x, y, z);
    const [u, v] = [Math.abs(x), y - 86]; const wide = 9 * Math.sin(Math.min(1, Math.max(0, v / 26)) ** 0.62 * Math.PI) ;
    return v > 0 && u < wide * 0.45 ? { colors: LAVA, by: 2 } : v > 0 && u < wide ? { colors: LAVA, by: 0.4 } : Math.hypot(x, y - 97) > 15.6 ? { colors: GOLD, by: -0.2 } : -1;
  } },
  ...[-1, 1].flatMap((k) => [{ form: cut(cone([k * 60, 100, 0], 9, 6, 13), cone([k * 60, 106, 0], 5, 9, 11)), colors: IRON, base: 2.6, seam: 1.2 }, ...[flame(k * 60, 107, 0, frame + (k > 0 ? 2 : 0), 1.7)].flat()]),
  ...[[-94, 12, 10], [92, 14, 11], [-44, 18, 6], [42, 20, 6]].map(([x, z, r], i) => rock([x, 2, z], [r, r * 0.8, r * 0.8], i + 21, 0.05)),
];

/** Un pont de basalte au-dessus de la lave, de gauche à droite ou du nord au sud : de grandes dalles, une bordure basse. */
const slabs = (x, z, n) => { const row = Math.floor((z + 200) / 13); const u = (((x + row * 11 + 400) % 25) + 25) % 25; return n[1] > 0.6 && ((z + 200) % 13 < 1.2 || u < 1.2) ? -1.7 : grain(Math.floor((x + row * 11 + 400) / 25) * 7, row * 5, 3, 3, 3) * 1.1 + grain(x, 0, z, 2, 6) * 0.5; };
const curbs = (at, along) => at.map(([x, z], i) => ({ form: box([x, 12 + (i % 3 === 0 ? 1 : 0), z], along ? [8.4, 4.6, 3.4] : [3.4, 4.6, 8.4], 1.6), colors: BASALT, base: 2.5 + (i % 2) * 0.3, seam: 1, paint: rough }));
const bridge = () => [
  { form: cut(box([0, -4, 0], [104, 13, 36], 2), ...[-68, 0, 68].map((x) => (a, b) => Math.hypot(a - x, (b + 20) * 1.1) - 25)), colors: BASALT, base: 2.2, paint: (x, y, z, n) => (n[1] > 0.6 ? 0.5 + slabs(x, z, n) : y < -6 ? { colors: LAVA, by: -1.4 } : rough(x, y, z)) },
  ...curbs([-34, 34].flatMap((z) => Array.from({ length: 11 }, (_, i) => [-95 + i * 19, z])), true),
];
const bridgeLong = () => [
  { form: box([0, -4, 0], [36, 13, 98], 2), colors: BASALT, base: 2.2, paint: (x, y, z, n) => (n[1] > 0.6 ? 0.5 + slabs(z, x, n) : y < -6 ? { colors: LAVA, by: -1.4 } : rough(x, y, z)) },
  ...curbs([-34, 34].flatMap((x) => Array.from({ length: 10 }, (_, i) => [x, -90 + i * 20])), false),
];

/** De la croûte refroidie qui dérive sur la lave : des plaques noires, rouges au bord. */
const crust = (list) => () => list.map(([x, z, r, seed]) => { const plate = (a, c, k) => { const w = Math.atan2(c - z, a - x); return (Math.hypot(a - x, c - z) - (r - 5) * (0.86 + Math.abs(((w * 1.1 + seed) % 1.3) - 0.65) * 0.36) + k) * 0.8; }; return { form: (a, b, c) => Math.max(plate(a, c, 0), Math.abs(b) - 3), colors: BASALT, base: 1.6, seam: 1.1, paint: (a, b, c) => (plate(a, c, 0) > -2.6 ? { colors: LAVA, by: 0.2 } : plate(a, c, 0) > -4.4 ? { colors: LAVA, by: -1.4 } : crack(seed, 0.05)(a, b, c)) }; });

const TALL = { plunge: 0.6, punch: 0.75 };
const HIGH = { plunge: 0.42, punch: 0.8, reach: 210 };
export const VOLCANO = [
  { id: 'volc_vent', parts: vent, frames: 6, view: TALL },
  { id: 'volc_organ', parts: organBig, view: HIGH },
  { id: 'volc_organ_small', parts: organSmall, view: TALL },
  { id: 'volc_rock_big', parts: rockBig },
  { id: 'volc_rock_small', parts: rockSmall },
  { id: 'volc_obsidian', parts: obsidian, view: TALL },
  { id: 'volc_tree', parts: tree, girth: 12, view: TALL },
  { id: 'volc_pine', parts: burntPine(96, 33, 2), girth: 16, view: TALL },
  { id: 'volc_pine_small', parts: burntPine(68, 26, 5), girth: 12, view: TALL },
  { id: 'volc_stump', parts: stump, view: TALL },
  { id: 'volc_blaze', parts: blaze, view: TALL },
  { id: 'volc_portal', parts: portal, frames: 6, view: { plunge: 0.5, punch: 0.65, reach: 200 } },
  { id: 'volc_bridge', parts: bridge, flat: true, view: { plunge: 0.8, punch: 0.5, reach: 230 } },
  { id: 'volc_bridge_long', parts: bridgeLong, flat: true, view: { plunge: 0.8, punch: 0.5, reach: 230 } },
  { id: 'volc_crust', parts: crust([[-22, -8, 30, 1], [22, 6, 26, 2], [-14, 22, 14, 3], [50, -12, 12, 4]]), flat: true, view: { plunge: 0.6, punch: 0.4 } },
  { id: 'volc_crust_small', parts: crust([[-9, 0, 19, 5], [15, 5, 13, 6]]), flat: true, view: { plunge: 0.6, punch: 0.4 } },
  { id: 'volc_gate', parts: gate, view: { plunge: 0.5, punch: 0.65 } },
  { id: 'volc_lamp', parts: stoneLamp, view: TALL },
  { id: 'volc_geyser', parts: geyser, frames: 8, view: { plunge: 0.55, punch: 0.6 } },
  { id: 'volc_altar', parts: altar, frames: 6, view: { plunge: 0.58, punch: 0.7 } },
  { id: 'volc_skull', parts: skull, view: { plunge: 0.55, punch: 0.75 } },
  { id: 'volc_idol', parts: idol, view: TALL },
  { id: 'volc_brazier', parts: brazier, frames: 6, view: TALL },
];
