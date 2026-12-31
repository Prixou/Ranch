// La boîte aux lettres du portail, et les meubles que seules les familles offrent, sculptés en volume.
import { clamp, cover, lerp, Raster, sheet, TAU, valueNoise } from './kit.mjs';
import { LEAF, ramp } from './art.mjs';
import { snowOn } from './plants.mjs';
import { ball, both, box, carve, castOf, cone, cut, egg, hoop, join, poseAt, stick, torus, turn } from './solid.mjs';

export const OAK = ramp('#2f1722 #562d28 #7d4730 #a4653a #c78949 #e2b063 #f5d694');
export const DARK = ramp('#2a161f #452428 #6a3830 #8d4f3a #b06c48 #cf925f #ebbd86');
export const STONE = ramp('#2d2842 #4b4866 #65637f #8a89a2 #b2b3c2 #d6d9dc #f4f5f0');
export const ROOF = ramp('#3a1526 #6b2030 #98323a #c14d3f #dd7349 #f0a062 #fbcf94');
export const BLUE = ramp('#1d2b5e #2f4f96 #4279c4 #63a2e2 #94c8f3 #c8e6fb #f3fbff');
export const TEAL = ramp('#0f3844 #1b6068 #2f908c #58bfae #93e0ca #d0f7e6 #f4fffb');
export const RED = ramp('#4c1226 #86202f #bd3438 #e3564a #f78a6c #ffc0a0 #ffe6d2');
export const PINK = ramp('#5a1840 #96285e #cf4480 #ee6f9e #ffa3bf #ffd3de #fff1f4');
export const GOLD = ramp('#4a2413 #8a4f1d #c47f26 #e8ac38 #f9d264 #ffec9e #fffbe0');
export const CREAM = ramp('#6f5058 #a98d80 #d3b99f #ecd9ba #f9eed6 #fffaf0 #ffffff');
export const IRON = ramp('#17131f #2c2838 #474357 #6b6880 #9a99ad #cfd0d9 #f1f3f6');
export const FLAME = ramp('#8a2418 #c73c1c #f0641f #ff9a2e #ffc94a #ffe98c #fffbe0');
export const GREEN = LEAF.summer;

export const grain = (x, y, z, size, seed = 1) => valueNoise((x + z * 0.6) / size, (y - z * 0.4) / size, seed);
export const wood = (x, y, z) => grain(x * 0.6, y, z, 3, 5) * 0.7;
export const post = (x, y, z) => grain(x * 1.6, y * 0.35, z, 2.4, 4) * 0.8;
export const flip = (form) => join(form, (x, y, z) => form(-x, y, z));
export const blades = (list) => ({ form: join(...list.map(([x, z, lean = 0]) => join(stick([x, 0, z], [x + lean, 6, z], 1.1, 0.3), stick([x - 1.6, 0, z], [x - 2.8 + lean, 4, z], 1, 0.3), stick([x + 1.6, 0, z], [x + 3 + lean, 4.4, z], 1, 0.3)))), colors: GREEN, base: 2.8, seam: 1 });
/** Un bouquet : des fleurs rondes, posées une à une. */
export const blossoms = (list) => list.map(([x, y, z, colors, r = 2.2]) => ({ form: ball([x, y, z], r), colors, base: 2.8, seam: 1, paint: (px, py, pz) => (Math.hypot(px - x + 0.4, py - y - 0.6, pz - z - r) < r * 0.7 ? { colors: GOLD, by: 1.4 } : 0) }));

// ── La boîte aux lettres ─────────────────────────────────────────────────────
const MAIL = { width: 38, height: 52, foot: 44, cx: 17 };
const mailParts = (isFull) => {
  /** Une niche couchée : un fond plat, un dessus rond. */
  const tunnel = (r, z0, z1) => (x, y, z) => Math.max((y > 31 ? Math.hypot(x, y - 31) : Math.max(Math.abs(x), 0)) - r, 24 + (7 - r) - y, z0 - z, z - z1);
  return [
    { form: box([0, 11, 0], [2.4, 12, 2.4], 0.5), colors: OAK, base: 2.6, paint: post },
    { form: box([0, 23, 0], [4.6, 1.3, 8.6], 0.4), colors: OAK, base: 2.8, seam: 1 },
    { form: isFull ? cut(tunnel(7.4, -11, 11), tunnel(5.8, 4, 14)) : tunnel(7.4, -11, 11), colors: TEAL, base: 2.2, seam: 1, paint: (x, y, z, n) => (isFull && z < 5.6 && z > 3 && n[1] < 0.6 && Math.abs(x) < 6 && y < 37 && y > 25 && Math.hypot(x, y - 31) < 6 ? '#143038' : Math.abs(z + 5) < 1 || Math.abs(z - 8.4) < 0.9 ? { colors: GOLD, by: 0.4 } : 0) },
    ...(isFull
      ? [
          // La porte rabattue, et trois enveloppes qui dépassent.
          { form: box([0, 23.4, 16], [6.8, 0.9, 5.4], 0.6), colors: TEAL, base: 2.4, seam: 1 },
          ...[[-1, 27, 0.05, CREAM], [0.6, 30, -0.1, PINK], [-0.4, 33, 0.08, CREAM]].map(([x, y, a, colors]) => ({ form: turn(box([x, y, 9.4], [5, 1, 6.4], 0.3), a, [0, 1], [x, y, 9]), colors, base: 3, seam: 0.8, paint: (px, py, z) => (z > 14.6 && Math.abs(px - x) < 1.2 ? { colors: RED, by: 0.6 } : 0) })),
        ]
      : [{ form: both(tunnel(7, 10, 12.4), box([0, 30, 11], [8, 9, 3])), colors: TEAL, base: 2.7, seam: 0.8, paint: (x, y) => (Math.hypot(x, y - 32) < 2.6 ? { colors: CREAM, by: 0.8 } : 0) }, { form: ball([0, 26.6, 12.6], 1.1), colors: GOLD, base: 3.4, seam: 0.8 }]),
    // Le drapeau : levé dès qu'il y a du courrier.
    ...(isFull ? [{ form: join(stick([8.4, 30, -2], [8.4, 45, -2], 1), box([8.4, 43, 1.6], [0.9, 2.8, 4])), colors: RED, base: 2.8, seam: 1 }] : [{ form: join(stick([8.4, 30, 0], [8.4, 30, -10], 1), box([8.4, 32.4, -9], [0.9, 2.8, 2.6])), colors: RED, base: 2.8, seam: 1 }]),
    { form: ball([8.6, 30, isFull ? -2 : 0], 1.6), colors: GOLD, base: 3.2, seam: 1 },
    blades([[-5, 3, -1], [5, 4, 1]]),
    ...blossoms([[-7, 3.6, 4.6, PINK, 1.7], [-3.4, 2.4, 6.6, CREAM, 1.6]]),
  ];
};
const mailbox = (isFull) => () => carve(MAIL.width, MAIL.height, mailParts(isFull), { ...MAIL });

/** La même, oubliée depuis des années : elle penche, sa peinture a passé et sa porte ne ferme plus. */
const OLD_OAK = ramp('#2b1f2a #4b3a3f #6b5753 #8a7568 #a89480 #c4b39b #ddd0ba');
const OLD_TEAL = ramp('#1f2d33 #36494e #51696a #6f8a85 #94aaa0 #bccabd #e0e7da');
const RUST = ramp('#3a1c1a #653024 #8c4a2c #b0683a #cf8c52 #e6b57e #f6dcb4');
const OLD_MAIL = { width: 48, height: 52, foot: 44, cx: 20 };
const oldMailParts = () => {
  const lean = (form) => turn(form, 0.24, [0, 1]);
  const tunnel = (r, z0, z1) => (x, y, z) => Math.max((y > 31 ? Math.hypot(x, y - 31) : Math.abs(x)) - r, 24 + (7 - r) - y, z0 - z, z - z1);
  const worn = (x, y, z) => (grain(x, y, z, 3.4, 8) > 0.34 ? { colors: RUST, by: 0.3 } : grain(x, y, z, 2, 3) * 0.7);
  return [
    { form: lean(box([0, 11, 0], [2.4, 12, 2.4], 0.5)), colors: OLD_OAK, base: 2.6, paint: post },
    { form: lean(box([0, 23, 0], [4.6, 1.3, 8.6], 0.4)), colors: OLD_OAK, base: 2.8, seam: 1 },
    { form: lean(cut(tunnel(7.4, -11, 11), tunnel(5.8, 4, 14))), colors: OLD_TEAL, base: 2.2, seam: 1, paint: (x, y, z, n) => (z > 3 && z < 6 && n[2] > 0.5 ? '#161d24' : worn(x, y, z)) },
    // La porte pend par sa charnière, le drapeau est tombé.
    { form: lean(turn(both((x, y, z) => Math.max((y > 31 ? Math.hypot(x, y - 31) : Math.abs(x)) - 7, 24 - y, 10 - z, z - 12), box([0, 30, 11], [8, 9, 3])), 0.62, [0, 1], [6.6, 25, 11])), colors: OLD_TEAL, base: 2.7, seam: 0.8, paint: worn },
    { form: lean(join(stick([8.4, 29, 0], [9.6, 20, 1], 1), box([9.8, 19.6, 1], [0.9, 2.6, 2.6]))), colors: RUST, base: 2.6, seam: 1 },
    blades([[-7, 4, -1], [-2, 6, 0], [4, 5, 1], [9, 2, 1], [-10, 0, -1], [12, -2, 0]]),
  ];
};
const oldMailbox = () => carve(OLD_MAIL.width, OLD_MAIL.height, oldMailParts(), { ...OLD_MAIL, plunge: 0.56, punch: 0.5 });

// ── Le puits aux souhaits ────────────────────────────────────────────────────
export const wellParts = () => {
  const block = (x, y, z) => { const row = Math.floor(y / 6); const at = (Math.atan2(z, x) / TAU) * 13 + (row % 2) * 0.5 + 40; const f = at - Math.floor(at); return (y - row * 6 < 0.9 || f < 0.08 ? -1.8 : f < 0.2 ? 0.6 : 0) + valueNoise(Math.floor(at) * 3, row * 5, 2) * 1.1 + grain(x, y, z, 2.4, 6) * 0.6; };
  const slope = (x, y, z) => 74 - Math.abs(z) * 0.86 - y;
  return [
    { form: cut(cone([0, 0, 0], 22, 22, 21), cone([0, 10, 0], 20, 15.4, 15.4)), colors: STONE, base: 2.4, paint: (x, y, z, n) => (n[1] > 0.6 ? 0.4 : valueNoise(x / 4, y / 3, 9) > 0.3 + y / 16 ? { colors: GREEN, by: 0.2 } : block(x, y, z)) },
    { form: cut(cone([0, 21, 0], 4, 23, 23), cone([0, 16, 0], 12, 15.4, 15.4)), colors: STONE, base: 2.7, seam: 1, paint: (x, y, z) => ((((Math.atan2(z, x) / TAU) * 12 + 24) % 1) < 0.08 ? -1.6 : grain(x, y, z, 3, 3) * 0.7) },
    { form: cone([0, 12, 0], 1.4, 15.6), colors: BLUE, base: 1.6, seam: 1, paint: (x, y, z) => (Math.sin(Math.hypot(x + 3, z) * 1.1) > 0.8 ? 1.8 : 0) },
    { form: flip(box([19.4, 42, 0], [2, 24, 2.2], 0.5)), colors: OAK, base: 2.6, seam: 1, paint: post },
    // Le toit à deux pans, en bardeaux.
    { form: (x, y, z) => Math.max(Math.abs(slope(x, y, z)) * 0.75 - 1.7, Math.abs(x) - 27, Math.abs(z) - 19), colors: ROOF, base: 2.4, seam: 1.4, paint: (x, y, z) => { const row = Math.floor(Math.abs(z) / 4.2); const at = (x + 60 + (row % 2) * 3.4) % 6.8; return (Math.abs(z) % 4.2 > 3.4 || at < 0.9 ? -1.4 : 0) + valueNoise(Math.floor((x + 60 + (row % 2) * 3.4) / 6.8) * 3, row * 7, 3) * 0.9; } },
    { form: stick([-28, 75.4, 0], [28, 75.4, 0], 2), colors: OAK, base: 2.9, seam: 1, paint: wood },
    // Le treuil, sa corde et son seau.
    { form: join(stick([-21, 46, 0], [25, 46, 0], 1.6), stick([25, 46, 0], [25, 40, 3], 1.1), stick([25, 40, 3], [29.4, 40, 3], 1.2)), colors: OAK, base: 2.8, seam: 1, paint: wood },
    { form: join(stick([-5, 46, 0], [5, 46, 0], 3)), colors: CREAM, base: 2.2, seam: 1, paint: (x) => (Math.floor(x + 40) % 2 ? -0.8 : 0.4) },
    { form: stick([2, 45, 2.6], [2, 36, 2.6], 0.8), colors: CREAM, base: 2.4, seam: 1 },
    { form: cut(cone([2, 26, 2.6], 9, 4.4, 5.6), cone([2, 30, 2.6], 8, 3.6, 4.6)), colors: DARK, base: 2.8, seam: 1, paint: (x, y) => (Math.abs(y - 28.6) < 0.8 || Math.abs(y - 33) < 0.8 ? { colors: IRON, by: 1 } : Math.floor(x * 0.7 + 20) % 2 ? -0.4 : 0.3) },
    blades([[-22, 8, -1], [-14, 18, 0], [16, 17, 1], [23, 6, 1]]),
    ...blossoms([[-19, 4, 13, PINK], [-24, 3, 10, CREAM, 1.8], [11, 3.4, 21, GOLD, 1.8], [19, 4, 14, PINK, 2]]),
  ];
};

// ── Le nichoir ───────────────────────────────────────────────────────────────
const NEST = { width: 48, height: 88, foot: 78, cx: 23 };
const nestParts = () => {
  const gable = (x, y) => 62 - Math.abs(x) * 0.9 - y;
  return [
    { form: stick([0, 0, 0], [0, 40, 0], 2.6, 2.2), colors: OAK, base: 2.6, paint: (x, y, z) => post(x, y, z) },
    { form: box([0, 40.6, 1], [13, 1.4, 12], 0.5), colors: OAK, base: 3, seam: 1, paint: wood },
    { form: (x, y, z) => Math.max(Math.abs(x) - 8.6, Math.abs(z) - 7.4, 42 - y, -gable(x, y) * 0.74 + 0.6), colors: CREAM, base: 2.6, seam: 1, paint: (x, y, z, n) => (n[2] > 0.6 && Math.hypot(x, y - 50.4) < 3.3 ? '#2a1424' : n[2] > 0.6 && Math.hypot(x, y - 50.4) < 4.4 ? { colors: OAK, by: 0.4 } : Math.floor(y) % 4 === 0 ? -0.9 : 0) },
    { form: (x, y, z) => Math.max(Math.abs(gable(x, y)) * 0.74 - 1.4, Math.abs(z) - 10, Math.abs(x) - 13), colors: BLUE, base: 2.4, seam: 1.2, paint: (x, y, z) => (Math.abs(x) % 4 < 0.9 || (z + 40 + (Math.floor(Math.abs(x) / 4) % 2) * 2) % 4 < 0.8 ? -1 : 0) },
    { form: stick([0, 45.4, 7], [0, 45.4, 11.4], 0.9), colors: OAK, base: 3, seam: 1 },
    // Un petit Grenat de bois peint, perché sur le toit.
    { form: join(egg([-3.4, 62.4, 5], [3.6, 3.4, 4.6]), ball([-3.4, 66, 8.2], 2.9)), colors: OAK, base: 2.8, seam: 1.2, paint: (x, y, z) => (y < 62.4 && z > 5 ? { colors: CREAM, by: 0.4 } : Math.hypot(Math.abs(x + 3.4) - 1.7, y - 66.4) < 0.8 && z > 9 ? '#1b1430' : 0) },
    { form: join(stick([-3.4, 65.4, 10.6], [-3.4, 65, 12.4], 1, 0.3)), colors: GOLD, base: 3, seam: 1 },
    // Le lierre monte en spirale.
    { form: join(...Array.from({ length: 15 }, (_, i) => ball([Math.cos(i * 0.9) * 3, 2 + i * 2.5, Math.sin(i * 0.9) * 3], 2.1 - i * 0.06))), colors: GREEN, base: 2.7, seam: 1, paint: (x, y, z) => grain(x, y, z, 1.2, 3) * 1.4 },
    blades([[-5, 4, -1], [6, 3, 1]]),
    ...blossoms([[2.8, 9, 3.4, PINK, 1.6], [-3, 19, 2.6, CREAM, 1.5], [2.4, 29, 3, PINK, 1.5], [-8, 3, 5, GOLD, 1.7]]),
  ];
};
const nest = () => carve(NEST.width, NEST.height, nestParts(), { ...NEST, reach: 160 });

// ── La balancelle ────────────────────────────────────────────────────────────
export const swingParts = () => {
  const awning = (x, z) => 80 - (z * z) / 24 - (x * x) / 420;
  const stripe = (x) => Math.floor((x + 90) / 7.4) % 2;
  const seatY = 24;
  return [
    { form: flip(join(stick([42, 0, 17], [40, 70, 1], 2.2), stick([42, 0, -17], [40, 70, -1], 2.2), stick([41.6, 14, 14], [41.6, 14, -14], 1.5))), colors: OAK, base: 2.7, paint: post },
    { form: stick([-43, 71, 0], [43, 71, 0], 2.2), colors: OAK, base: 2.8, seam: 1, paint: wood },
    // L'auvent bombé, son feston tout autour et ses épis dorés.
    { form: (x, y, z) => Math.max(Math.abs(y - awning(x, z)) * 0.5 - 0.9, Math.abs(x) - 46, Math.abs(z) - 15), colors: RED, base: 2, seam: 1, paint: (x) => ({ colors: stripe(x) ? CREAM : RED, by: stripe(x) ? 0.3 : 0.2 }) },
    { form: (x, y, z) => Math.max(Math.abs(Math.max((Math.abs(x) - 45.4), (Math.abs(z) - 14.4))) - 0.9, y - awning(x, z) - 0.6, awning(x, z) - 6 - Math.abs(Math.sin(((Math.abs(z) > 13 ? x + 90 : z + 74) / 7.4) * Math.PI)) * 2.8 - y) * 0.5, colors: RED, base: 2.2, seam: 1, paint: (x, y, z) => { const lit = Math.abs(z) > 13 ? stripe(x) : stripe(z + 3); return y > awning(x, z) - 1.4 ? { colors: GOLD, by: 0.6 } : { colors: lit ? CREAM : RED, by: lit ? 0.2 : 0 }; } },
    { form: flip(join(ball([44, 79, 0], 2.8), stick([44, 74, 0], [44, 78, 0], 1.4))), colors: GOLD, base: 3, seam: 1 },
    // Deux paniers de fleurs pendent aux montants.
    { form: flip(join(stick([40, 61, 20], [40, 52, 20], 0.6), cone([40, 45, 20], 6, 2.6, 4.6))), colors: OAK, base: 2.8, seam: 1, paint: (x, y) => (Math.floor(y / 1.6) % 2 ? 0.8 : -0.6) },
    { form: flip(join(ball([38, 52, 21], 3.6), ball([42.6, 52, 20], 3.4), ball([40, 53, 23], 3), stick([43, 50, 23], [44, 43, 23.6], 1.4, 0.8))), colors: GREEN, base: 2.7, seam: 1, paint: (x, y, z) => grain(x, y, z, 1.3, 3) * 1.4 },
    ...blossoms([[-41, 54, 24, PINK, 1.7], [-37, 52, 24.6, CREAM, 1.6], [-44, 51.6, 23, GOLD, 1.5], [37, 54, 24, PINK, 1.7], [41, 52, 24.6, CREAM, 1.6], [44.6, 53, 22.6, GOLD, 1.5]]),
    // Les chaînes, l'assise et ses coussins.
    { form: flip(join(stick([31, 70, 0], [31, seatY + 14, 10], 0.8), stick([31, 70, 0], [31, seatY + 24, -9], 0.8))), colors: IRON, base: 3.4, seam: 1, paint: (x, y) => (Math.floor(y / 1.6) % 2 ? 0.8 : -1) },
    { form: join(box([0, seatY, 1], [32, 1.6, 11], 0.6), turn(box([0, seatY + 12, -11], [32, 10, 1.4], 0.6), -0.14, [1, 2], [0, seatY, -11])), colors: OAK, base: 2.6, seam: 1, paint: (x, y, z) => (Math.floor(x + 80) % 8 < 1 ? -1.4 : wood(x, y, z)) },
    { form: flip(join(box([31, seatY + 12, 0], [1.8, 1.4, 11], 0.6), stick([31, seatY, 9], [31, seatY + 12, 9], 1.3))), colors: OAK, base: 3, seam: 1, paint: wood },
    ...[-20, 0, 20].map((x, i) => ({ form: box([x, seatY + 4, 1.6], [9.6, 2.8, 9.6], 2.6), colors: i === 1 ? CREAM : TEAL, base: 2.5, seam: 1, paint: (px, y, z) => (i === 1 && (Math.floor((px + 60) / 3.4) + Math.floor((z + 60) / 3.4)) % 2 ? { colors: TEAL, by: 0 } : 0) })),
    { form: turn(egg([-20, seatY + 14, -6], [8, 7.4, 3.6]), 0.2, [0, 1], [-20, seatY + 14, -6]), colors: PINK, base: 2.6, seam: 1, paint: (x, y) => (Math.hypot(x + 20, y - seatY - 14) < 2.6 ? { colors: CREAM, by: 0.6 } : 0) },
    { form: turn(egg([19, seatY + 14, -6], [8, 7.4, 3.6]), -0.2, [0, 1], [19, seatY + 14, -6]), colors: GOLD, base: 2.4, seam: 1 },
    blades([[-44, 19, -1], [44, 19, 1], [-38, -16, 0]]),
    ...blossoms([[-40, 3.4, 21, PINK], [-46, 3, 16, CREAM, 1.8], [39, 3.4, 21, GOLD, 1.9]]),
  ];
};

export const cartParts = () => {
  const plank = (x, y, z) => (Math.floor(y) % 6 === 0 ? -1.6 : 0) + wood(x, y, z);
  const wheel = (x, z) => {
    const spokes = Array.from({ length: 8 }, (_, i) => { const a = (i / 8) * TAU + 0.2; return stick([x, 13, z], [x + Math.cos(a) * 10.6, 13 + Math.sin(a) * 10.6, z], 0.95); });
    return [
      { form: join(hoop([x, 13, z], 11.4, 1.7), ...spokes), colors: OAK, base: 2.9, seam: 1, paint: (px, y, pz) => grain(px, y, pz, 2, 4) * 0.7 },
      { form: egg([x, 13, z + 0.6], [3, 3, 2.4]), colors: IRON, base: 3, seam: 1 },
    ];
  };
  const tints = [PINK, CREAM, GOLD, RED, PINK, BLUE, GOLD, CREAM];
  const flowers = Array.from({ length: 34 }, (_, i) => { const [u, v] = [valueNoise(i * 3.7, 1, 5) * 2.2, valueNoise(i * 5.3, 9, 7) * 2.2]; const x = lerp(-30, 26, (i % 9) / 8) + u; const z = [-9, -3, 3, 9.4][i % 4] + v; return [x, 38.4 - (z * z) / 40 - ((x + 2) ** 2) / 170 + v, z, tints[(i * 5 + (i >> 2)) % 8], 2.5 + (i % 3) * 0.35]; });
  return [
    ...wheel(-15, -16),
    { form: cut(box([-2, 24, 0], [33, 8, 14.6], 0.6), box([-2, 30, 0], [30.6, 10, 12.2])), colors: OAK, base: 2.5, seam: 1, paint: plank },
    { form: join(...[-34, 30].flatMap((x) => [-14, 14].map((z) => box([x, 25, z], [1.8, 10, 1.8], 0.4)))), colors: DARK, base: 3, seam: 1, paint: post },
    { form: (x, y, z) => egg([-2, 27, 0], [31, 9.4, 12.6])(x, y, z) + grain(x, y, z, 2.4, 3) * 1.4, colors: GREEN, base: 2.5, seam: 1, paint: (x, y, z) => grain(x, y, z, 1.6, 8) * 1.6 },
    ...blossoms(flowers),
    // Le lierre déborde sur le flanc.
    { form: join(...[[-26, 30], [-27, 26], [-24, 22.6], [-28, 21], [8, 31], [9.6, 27], [6.6, 24], [22, 30], [23, 26]].map(([x, y]) => ball([x, y, 15], 2.5))), colors: GREEN, base: 2.9, seam: 1, paint: (x, y, z) => grain(x, y, z, 1.2, 3) * 1.4 },
    ...blossoms([[-26, 26.4, 17.4, PINK, 1.7], [8, 27, 17.4, CREAM, 1.7]]),
    // Les brancards, posés au sol.
    { form: join(stick([30, 20, 10], [50, 3, 10], 1.7, 1.3), stick([30, 20, -10], [50, 3, -10], 1.7, 1.3), stick([45, 7.2, 10], [45, 7.2, -10], 1.3)), colors: OAK, base: 2.8, seam: 1, paint: post },
    ...wheel(-15, 17),
    blades([[-30, 18, -1], [2, 20, 0], [48, 12, 1]]),
  ];
};

export const chairParts = () => {
  const flower = (x, y) => { const [u, v] = [((x + 90) % 9) - 4.5, ((y + 90 + (Math.floor((x + 90) / 9) % 2) * 4.5) % 9) - 4.5]; const d = Math.hypot(u, v); return d < 1 ? { colors: GOLD, by: 1 } : d < 2.7 ? { colors: PINK, by: 0.8 } : 0; };
  return [
    { form: flip(join(cone([15, 0, 14], 7, 1.5, 2.6), cone([15, 0, -13], 7, 1.5, 2.6))), colors: DARK, base: 3 },
    { form: box([0, 14, 0], [17.6, 7.4, 16], 3), colors: TEAL, base: 2.1, seam: 1, paint: (x, y, z, n) => (n[2] > 0.5 ? flower(x, y) : 0) },
    // Le dossier, capitonné, et ses deux oreilles.
    { form: turn((x, y, z) => Math.max(box([0, 36, -13], [16.4, 24, 4.6], 4)(x, y, z), y - 58 + (x * x) / 34), -0.1, [1, 2], [0, 14, -13]), colors: TEAL, base: 2.4, seam: 1, paint: (x, y, z, n) => { if (n[2] < 0.4) return 0; const [u, v] = [((x + 60) % 8) - 4, ((y + 60 + (Math.floor((x + 60) / 8) % 2) * 4) % 8) - 4]; return Math.hypot(u, v) < 1 ? { colors: GOLD, by: 0.4 } : Math.abs(Math.abs(u) - Math.abs(v)) < 0.7 ? -1 : 0.2; } },
    { form: flip((x, y, z) => Math.max(box([17.4, 40, -8], [3.2, 15, 9], 3)(x, y, z), (z + 8) * 0.75 + (y - 46) * 0.7 - 6, 26 - y)), colors: TEAL, base: 2.3, seam: 1, paint: (x, y, z) => flower(z * 1.2, y) },
    { form: flip(join(stick([18.4, 27, -11], [18.4, 27, 13], 4.4), box([18.4, 18, 1], [3.6, 9, 14], 1.6))), colors: TEAL, base: 2.4, seam: 1, paint: (x, y, z, n) => (z > 14 && Math.hypot(Math.abs(x) - 18.4, y - 27) < 2.4 ? { colors: GOLD, by: 0.2 } : n[2] < 0.5 ? flower(z, y) : 0) },
    { form: box([0, 24, 3.4], [14, 4, 13.4], 3.4), colors: TEAL, base: 2.7, seam: 1, paint: (x, y, z) => (Math.abs(y - 24) < 0.7 ? { colors: GOLD, by: 0 } : flower(x, z)) },
    // Un coussin et un plaid jeté sur l'accoudoir.
    { form: turn(box([-3, 35, -5], [7.4, 7.4, 3], 2.8), 0.3, [0, 1], [-3, 35, -5]), colors: CREAM, base: 2.6, seam: 1, paint: (x, y) => (Math.hypot(Math.abs(x + 3) - 1.8, y - 36) < 2 || (Math.abs(x + 3) + Math.abs(y - 33.4) < 3.4 && y < 35.6) ? { colors: RED, by: 0.4 } : 0) },
    { form: (x, y, z) => Math.max(Math.abs(Math.max(Math.hypot(x - 18.4, y - 27) - 5.4, y < 27 ? Math.abs(x - 18.4) - 5.4 : -9)) - 0.8, Math.abs(z - 4) - 6, 11 - y + Math.sin(z) * 0.4) * 0.8, colors: RED, base: 2.6, seam: 1, paint: (x, y, z) => ((Math.floor((z + 60) / 3) + Math.floor((y + 60) / 3)) % 2 ? { colors: CREAM, by: 0 } : 0) },
  ];
};

// ── Le poney à bascule ──────────────────────────────────────────────────────
const MANE = ramp('#3a1a18 #6a2f22 #9a4c2a #c4703a #e29c58 #f5c88a #ffeac4');
const PONY = { width: 88, height: 82, foot: 66, cx: 46 };
/** Il se balance : ses dessins, d'arrière en avant, et l'angle au bout de sa course. */
export const ROCK = { poses: 5, reach: 0.12, radius: 62, room: 10 };
/** Fond plusieurs volumes en un seul, sans arête là où ils se touchent. */
const meld = (soft, ...all) => (x, y, z) => all.reduce((near, one) => {
  const d = one(x, y, z);
  if (near === null) return d;
  return Math.min(near, d) - (Math.max(soft - Math.abs(near - d), 0) ** 2) / (4 * soft);
}, null);
/** Une mèche de laine, de point en point `[x, y, z, épaisseur]` : épaisse à la racine, courbe, et fine au bout. */
const lock = (...spots) => meld(1.6, ...spots.slice(1).map(([x, y, z, r], i) => { const [x0, y0, z0, r0] = spots[i]; return stick([x0, y0, z0], [x, y, z], r0, r); }));
/** Le même des deux côtés de l'animal. */
const twin = (one) => (x, y, z) => one(x, y, Math.abs(z));
export const ponyParts = () => {
  // Les deux arceaux, peints en bleu, se terminent par une volute.
  const rocker = (z) => join((x, y, pz) => Math.max(Math.abs(Math.hypot(x, y - 62) - 59.6) - 2.4, Math.abs(pz - z) - 2, Math.abs(x) - 30, y - 16) * 0.8, both(ball([30, 11.6, z], 3.9), (x, y, pz) => Math.abs(pz - z) - 2.4), both(ball([-30, 11.6, z], 3.9), (x, y, pz) => Math.abs(pz - z) - 2.4));
  const leg = (x0, x1, z) => meld(3, stick([x0, 26, z * 0.62], [(x0 + x1) / 2, 16, z * 0.86], 4.8, 3.3), stick([(x0 + x1) / 2, 16, z * 0.86], [x1, 8, z], 3.3, 3));
  const hoof = (x, z) => cone([x, 3.8, z], 5.2, 4.1, 3.3);
  const head = turn(meld(4, egg([24, 56, 0], [8.8, 7.6, 7.2]), egg([33, 54.6, 0], [6, 5, 5.4])), -0.34, [0, 1], [24, 56, 0]);
  // Dans l'axe de la tête : le long du chanfrein, puis de haut en bas.
  const face = (x, y) => { const [c, s] = [Math.cos(-0.34), Math.sin(-0.34)]; const [u, v] = [x - 24, y - 56]; return [u * c + v * s, v * c - u * s]; };
  /** Les brins de laine, dans le sens où tombe la mèche. */
  const strands = (lean) => (x, y, z) => valueNoise((x - y * lean) / 1.15, (y + x * lean) / 6 + z / 9, 7) * 1.5;
  return [
    { form: join(rocker(8), rocker(-8)), colors: BLUE, base: 2.1, paint: (x, y, z, n) => { const end = Math.hypot(Math.abs(x) - 30, y - 11.6); return end < 4.4 ? (end < 1.5 ? { colors: GOLD, by: 0.8 } : end > 2.5 && end < 3.2 ? { colors: GOLD, by: 0 } : 0) : Math.abs(n[2]) > 0.6 && Math.abs(Math.hypot(x, y - 62) - 59.6) < 0.75 ? { colors: GOLD, by: 0.4 } : 0; } },
    { form: join(box([-15.6, 5.2, 0], [2.4, 1.3, 9], 0.6), box([15.6, 5.2, 0], [2.4, 1.3, 9], 0.6)), colors: OAK, base: 3, seam: 1, paint: wood },
    { form: join(hoof(-15.6, 8), hoof(-15.6, -8), hoof(15.6, 8), hoof(15.6, -8)), colors: IRON, base: 2.6, seam: 1 },
    { form: join(leg(-11, -15.6, 8), leg(-11, -15.6, -8), leg(10.4, 15.6, 8), leg(10.4, 15.6, -8)), colors: CREAM, base: 2.3, seam: 0.7, paint: (x, y, z) => grain(x, y, z, 3, 5) * 0.4 },
    // Le corps, l'encolure, puis la tête : tout en rondeur.
    { form: meld(6, egg([-1, 29.6, 0], [15, 8.6, 8.4]), ball([-10.6, 30.4, 0], 8.7), ball([10, 31.4, 0], 8.4), stick([11.6, 35, 0], [20.6, 52, 0], 6.8, 5.2)), colors: CREAM, base: 2.6, seam: 1, paint: (x, y, z) => grain(x, y * 1.4, z, 5, 5) * 0.4 },
    { form: head, colors: CREAM, base: 2.9, seam: 0.8, paint: (x, y, z) => {
      const [u, v] = face(x, y);
      if (Math.abs(z) > 2.2 && Math.hypot((u - 3.9) / 2.7, (v - 1.2) / 3.5) < 1) return Math.hypot(u - 2.9, v - 2.8) < 1.15 ? '#ffffff' : v < -0.4 ? '#8c3b46' : '#23142c';
      if (Math.abs(z) > 2.4 && Math.hypot(u - 3.4, (v + 3.8) * 1.4) < 2.1) return { colors: PINK, by: 0.9 };
      if (Math.hypot(u - 13.2, v - 0.2, Math.abs(z) - 3) < 1.5) return { colors: DARK, by: 0 };
      if (Math.abs(u - 7.6) < 0.85) return { colors: RED, by: 0.4 };
      return Math.abs(v + 3 - ((u - 12) / 5) ** 2) < 0.6 && u > 9 && Math.abs(z) > 1.6 ? { colors: DARK, by: 0.6 } : 0;
    } },
    { form: twin(meld(1, stick([18, 61.6, 4.4], [15.4, 67, 5.6], 2.5, 1.9), stick([15.4, 67, 5.6], [14.8, 70.6, 5.6], 1.9, 0.4))), colors: CREAM, base: 3, seam: 1, paint: (x, y, z) => (z > 5.4 && y > 63.6 && y < 68.6 ? { colors: PINK, by: 0.2 } : 0) },
    // La crinière et la queue : des mèches de laine, qui retombent des deux côtés de l'encolure.
    { form: twin(meld(1.4, ...[[23, 62.4], [19.4, 57.6], [16, 52], [12.8, 46.4]].map(([x, y], i) => lock([x, y, 1.6, 3.4], [x - 5.6, y - 1.4, 5.8, 3.7], [x - 7.6 + i * 0.5, y - 7.4, 7.4, 2.9], [x - 6 + i * 0.4, y - 13, 7.6, 0.6])))), colors: MANE, base: 2.5, seam: 1, paint: strands(0.35) },
    { form: join(lock([22.6, 63.4, 0, 3.2], [28, 64.4, 1.4, 3], [31.6, 60, 3.4, 2.2], [32, 55.6, 4.4, 0.5]), lock([23, 63, -1, 3], [27.6, 65, -3, 2.4], [31, 61, -4.4, 0.6])), colors: MANE, base: 2.8, seam: 1, paint: strands(-0.5) },
    { form: meld(2, lock([-16, 33, 0, 3], [-23.4, 37, 0, 4.4], [-30, 32.6, 0.6, 5.2], [-32.6, 24, 1, 4.4], [-37.4, 17.4, 1.4, 0.7]), lock([-28, 33, 2.4, 4], [-28.6, 24, 3, 3.4], [-31.4, 15.4, 2.6, 0.6])), colors: MANE, base: 2.5, seam: 1, paint: strands(0.12) },
    { form: join(turn(torus([-19, 35, 0], 3, 1.5), 1.15, [0, 1], [-19, 35, 0]), ...[-1, 1].map((s) => egg([-19.6, 38.6, s * 3.6], [2.2, 1.9, 3]))), colors: RED, base: 2.8, seam: 1 },
    // Le tapis de selle, la selle de cuir, les rênes et la poignée.
    { form: (x, y, z) => Math.max(meld(6, egg([-1, 29.6, 0], [16, 9.7, 9.5]), ball([-10.6, 30.4, 0], 9.6))(x, y, z), 23.4 - y, Math.abs(x + 3) - 9), colors: BLUE, base: 2.4, seam: 1, paint: (x, y) => (Math.abs(Math.abs(x + 3) - 8) < 0.8 || y < 25 ? { colors: GOLD, by: 0.4 } : y < 27.6 && Math.floor((x + 60) / 3) % 2 ? { colors: CREAM, by: 0.4 } : 0) },
    { form: meld(2.4, egg([-3, 38.4, 0], [7.4, 2.6, 5.8]), egg([-9.6, 40.6, 0], [2.4, 3.6, 5.4]), egg([4, 40.4, 0], [2.2, 3.2, 3.6])), colors: RED, base: 2.7, seam: 1 },
    { form: twin(join(stick([-1, 31, 9.8], [-1, 23, 9.8], 0.8), both(hoop([-1, 20.8, 9.8], 2.2, 0.8), (x, y) => y - 23))), colors: GOLD, base: 2.7, seam: 1 },
    { form: twin(join(stick([29.6, 50.4, 5], [22, 45.4, 8.8], 0.75), stick([22, 45.4, 8.8], [5, 41, 4], 0.75))), colors: RED, base: 2.6, seam: 0.8 },
    { form: join(stick([20.4, 48.6, -10.4], [20.4, 48.6, 10.4], 1.5), ball([20.4, 48.6, 11], 2.3), ball([20.4, 48.6, -11], 2.3)), colors: GOLD, base: 2.8, seam: 1 },
  ];
};
/** Un objet qui roule sur ses arceaux, sans glisser. */
const rolled = (parts, a, R) => {
  const [c, s] = [Math.cos(a), Math.sin(a)];
  const back = (x, y, z) => { const [u, v] = [x + R * a, y - R]; return [u * c + v * s, v * c - u * s + R, z]; };
  return parts.map(({ form, paint, ...part }) => ({ ...part, form: (x, y, z) => form(...back(x, y, z)), paint: paint && ((x, y, z, n) => paint(...back(x, y, z), n)) }));
};
/** Le poney à ce moment de son balancement. */
export const ponyRocking = (i) => rolled(ponyParts(), -ROCK.reach * poseAt(i, ROCK.poses), ROCK.radius);
const pony = () => {
  const [width, cx] = [PONY.width + ROCK.room * 2, PONY.cx + ROCK.room];
  return sheet(width, PONY.height, ROCK.poses, 1, (image, i) => image.blit(carve(width, PONY.height, ponyRocking(i), { ...PONY, cx, reach: 150 }), 0, 0));
};

// ── L'horloge de grand-mère ──────────────────────────────────────────────────
export const clockParts = () => {
  const trim = (y, w, d, h = 1.5) => box([0, y, 0], [w, h, d], 0.6);
  return [
    { form: box([0, 12, 0], [13, 12, 9], 0.8), colors: DARK, base: 2.4, paint: (x, y, z, n) => (n[2] > 0.6 && Math.abs(x) < 9.4 && y > 5 && y < 20 ? (Math.abs(x) > 8.4 || y < 6 || y > 19 ? -1.4 : 0.6 + wood(x, y, z)) : wood(x, y, z)) },
    { form: join(trim(25, 14, 10), trim(2, 14.4, 10.4, 2)), colors: DARK, base: 2.9, seam: 1 },
    { form: cut(box([0, 47, 0], [9.4, 22, 7], 0.6), box([0, 47, 6], [6.6, 17.6, 4])), colors: DARK, base: 2.5, seam: 1, paint: (x, y, z) => (z < 3 && Math.abs(x) < 7 ? -1.8 : wood(x, y, z)) },
    // Le balancier de laiton et ses poids.
    { form: join(stick([1.4, 62, 4], [0, 40, 4], 0.7), both(ball([0, 37, 4], 4), (x, y, z) => Math.abs(z - 4) - 1.6)), colors: GOLD, base: 3, seam: 1 },
    { form: join(stick([-4.4, 52, 4], [-4.4, 45, 4], 1.4), stick([-4.4, 62, 4], [-4.4, 52, 4], 0.4), stick([4.8, 56, 4], [4.8, 49, 4], 1.4), stick([4.8, 62, 4], [4.8, 56, 4], 0.4)), colors: GOLD, base: 2.6, seam: 1 },
    { form: join(trim(70, 13, 9.4), box([0, 83, 0], [12, 12, 8.4], 0.8)), colors: DARK, base: 2.6, seam: 1, paint: wood },
    { form: (x, y, z) => Math.max(Math.hypot(x, (y - 83) * 1) - 9.6, Math.abs(z - 8.4) - 1.2), colors: CREAM, base: 3.1, seam: 1, paint: (x, y) => { const [u, v] = [x, y - 83]; const r = Math.hypot(u, v); const a = ((Math.atan2(v, u) / TAU) * 12 + 24) % 1; return r > 8.2 ? { colors: GOLD, by: 0.6 } : r < 1.3 ? { colors: GOLD, by: 1 } : (Math.abs(u) < 0.7 && v > 0 && v < 6.4) || (Math.abs(v - u * 0.5) < 0.8 && u > 0 && u < 4.6) ? '#2a1424' : r > 6.4 && (a < 0.16 || a > 0.84) ? { colors: DARK, by: -1 } : 0; } },
    // Le fronton chantourné, et ses boules dorées.
    { form: (x, y, z) => Math.max(Math.abs(z) - 9, 94.4 - y, y - 97 - 6 * Math.sin(clamp((12 - Math.abs(x)) / 12, 0, 1) * Math.PI * 0.75), Math.abs(x) - 14) * 0.8, colors: DARK, base: 2.8, seam: 1, paint: (x, y, z) => wood(x, y, z) },
    { form: join(ball([0, 105, 0], 2.8), ball([-12, 100, 4], 1.9), ball([12, 100, 4], 1.9)), colors: GOLD, base: 3, seam: 1 },
  ];
};

// ── La courtepointe, au mur ──────────────────────────────────────────────────
/** Neuf carrés cousus par la famille, pendus à une tringle ; la toile ondule et s'arrondit sous les points. */
const quilt = () => {
  const image = new Raster(76, 66);
  const patches = [[RED, 'coeur'], [CREAM, 'patte'], [TEAL, 'fleur'], [GOLD, 'etoile'], [PINK, 'coeur'], [BLUE, 'patte'], [CREAM, 'fleur'], [GREEN, 'etoile'], [RED, 'patte'], [TEAL, 'coeur'], [GOLD, 'fleur'], [PINK, 'etoile']];
  const motif = {
    coeur: (u, v) => Math.hypot(Math.abs(u) - 1.9, v + 1.2) < 2.3 || (Math.abs(u) + Math.max(0, v) < 4.2 && v > -1.4),
    patte: (u, v) => Math.hypot(u, (v - 1.6) * 1.2) < 2.5 || [[-3.2, -1], [-1.2, -3], [1.2, -3], [3.2, -1]].some(([x, y]) => Math.hypot(u - x, v - y) < 1.1),
    fleur: (u, v) => Math.hypot(u, v) < 2.4 + Math.cos(Math.atan2(v, u) * 5) * 1.7,
    etoile: (u, v) => Math.hypot(u, v) < 2.9 + Math.cos(Math.atan2(v, u) * 5 + 1.6) * 1.5,
  };
  const tone = (colors, value) => colors[clamp(Math.round(value), 0, colors.length - 1)];
  cover(image, 4, 5, 72, 64, (x, y) => {
    const sway = Math.sin(x * 0.21) * 1.1;
    const [u, v] = [x - 4, y - 7 - sway];
    const low = 52 + Math.sin(x * 0.4) * 0.8;
    if (v < 0 || v > low) return null;
    const fold = Math.cos(x * 0.21) * 0.8;
    if (u < 3 || u > 64 || v < 3 || v > low - 3) return tone(BLUE, 3 + fold + (u < 1 || v < 1 ? 1 : 0) - (v > low - 1 || u > 66 ? 1.4 : 0));
    const [i, j] = [Math.floor((u - 3) / 15.4), Math.floor((v - 3) / 15.4)];
    const [a, b] = [(u - 3) % 15.4, (v - 3) % 15.4];
    const patch = patches[clamp(j * 4 + i, 0, 11)];
    const puff = Math.sin((a / 15.4) * Math.PI) * Math.sin((b / 15.4) * Math.PI);
    const seam = a < 1 || b < 1;
    if (seam) return tone(patch[0], 1.4 + fold);
    if ((Math.round(a) === 2 || Math.round(b) === 2 || Math.round(a) === 14 || Math.round(b) === 14) && (Math.round(a) + Math.round(b)) % 3 === 0) return tone(CREAM, 4.4 + fold);
    const inside = motif[patch[1]](a - 7.8, b - 7.8);
    const own = inside ? (patch[0] === CREAM ? RED : CREAM) : patch[0];
    return tone(own, 2.6 + puff * 1.2 + fold - (a + b) / 28 + valueNoise(x / 1.6, y / 1.6, 4) * 0.5 + (inside ? 0.4 : 0));
  });
  image.outline(() => [42, 22, 48, 255]);
  // La tringle, ses anneaux de toile et ses pommeaux.
  cover(image, 1, 3, 75, 8, (x, y) => (y > 6 && x > 6 && x < 70 ? null : tone(OAK, [5, 4, 3, 1.4, 1][y - 3] + valueNoise(x / 5, y, 3) * 0.7)));
  for (const x of [8, 22, 36, 50, 64]) cover(image, x, 1, x + 5, 11, (px, y) => tone(BLUE, 4 - (px - x) * 0.4 - (y > 8 ? 1 : 0)));
  for (const x of [2, 74]) image.ellipse(x, 5.4, 2.6, 2.8, (px, y, u, v) => tone(GOLD, 3.8 - u - v));
  return image;
};

export const GIFTS = { mailbox: mailbox(false), mailbox_full: mailbox(true), mailbox_old: oldMailbox, gift_birdhouse: nest, gift_pony: pony, gift_quilt: quilt };
export const GIFTS_SNOW = { mailbox_winter: () => snowOn(mailbox(false)(), 2), mailbox_full_winter: () => snowOn(mailbox(true)(), 2), mailbox_old_winter: () => snowOn(oldMailbox(), 2), gift_birdhouse_winter: () => snowOn(nest(), 3), };
const shadowOf = (parts, { width, height, foot, cx }, options) => () => castOf(parts, { cx: cx - width / 2, foot: height - foot, ...options }).soften(1).image();
export const GIFTS_SHADOWS = {
  mailbox: shadowOf(mailParts(false), MAIL, { wide: 16, tall: 40, deep: 18 }),
  mailbox_old: shadowOf(oldMailParts(), OLD_MAIL, { wide: 24, tall: 40, deep: 18 }),
  gift_birdhouse: shadowOf(nestParts(), NEST, { wide: 20, tall: 70, deep: 18 }),
  gift_pony: shadowOf(ponyParts(), PONY, { wide: 36, tall: 62, deep: 24 }),
};
