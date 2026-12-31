// Les images des menus et des outils : de petits objets posés devant nous, sculptés en volume comme les décorations du jeu.
import { TAU } from './kit.mjs';
import { ramp } from './art.mjs';
import { PAINT } from './fair.mjs';
import { ball, both, box, carve, cone, cut, egg, facing, hoop, join, stick, turn } from './solid.mjs';

/** Côté d'un dessin de menu, et d'un outil. */
const [SIZE, TOOL] = [48, 24];
const { coral, blue, yellow, green, orange, pink, teal, gold } = PAINT;
const CREAM = ramp('#8a6658 #c3a284 #e2cba6 #f4e5c6 #fdf6e4 #ffffff');
const PAPER = ramp('#a08c92 #cbbcb8 #e6dcd2 #f7f0e6 #fffdf8 #ffffff');
const WOOD = ramp('#3d2119 #6a3a26 #96582f #bd7a40 #dca35c #f3ca86');
const STEEL = ramp('#2d3048 #565b78 #8088a4 #aab4ca #d3dce8 #ffffff');
const BERRY = ramp('#4c1030 #861c44 #bf3557 #e55a72 #f98f9a #ffc9cb');
const LEAF = ramp('#17402f #276a3c #3f9146 #69b655 #9ed672 #d9f2a4');
const SOIL = ramp('#241618 #40261f #613a29 #845237 #a8704a #c99566');
const BRONZE = ramp('#40201c #74382a #a65a38 #d08350 #eeb07a #ffdcb0');
const DARK = '#2a1a2c';

const mod = (a, b) => ((a % b) + b) % b;
const flip = (form) => (x, y, z) => form(Math.abs(x), y, z);
/** Une silhouette plate `(x, y) → distance`, gonflée sur une épaisseur `deep`, bords adoucis. */
const slab = (shape, deep, round = 1.4) => (x, y, z) => { const [a, b] = [shape(x, y) + round, Math.abs(z) - deep + round]; return Math.hypot(Math.max(a, 0), Math.max(b, 0)) + Math.min(Math.max(a, b), 0) - round; };
const heart = (cx, cy, r) => (x, y) => { const [u, v] = [Math.abs(x - cx), y - cy]; return Math.max(Math.min(Math.hypot(u - r * 0.48, v - r * 0.3) - r * 0.56, Math.max((u - (v + r) * 0.86) * 0.76, v - r * 0.34)), -v - r); };
const star = (cx, cy, r) => (x, y) => { const a = Math.abs(mod((Math.atan2(x - cx, y - cy) / TAU) * 5 + 0.5, 1) - 0.5) * (TAU / 5); const [u, v] = [Math.hypot(x - cx, y - cy) * Math.cos(a), Math.hypot(x - cx, y - cy) * Math.sin(a)]; const [px, py] = [r * 0.52 * Math.cos(TAU / 10), r * 0.52 * Math.sin(TAU / 10)]; const long = Math.hypot(px - r, py); return ((u - r) * py - v * (px - r)) / long; };
const paw = (cx, cy, k) => (x, y) => Math.hypot((x - cx) * 0.86, y - cy + 2.4 * k) < 3.9 * k || [[-5.4, 1.6], [-2, 4.6], [2, 4.6], [5.4, 1.6]].some(([a, b]) => Math.hypot((x - cx - a * k) * 1.15, (y - cy - b * k) * 0.9) < 1.7 * k);

// ── Les menus ────────────────────────────────────────────────────────────────

/** Une carte dépliée, ses plis en accordéon, et l'épingle plantée dedans. */
const map = () => {
  const fold = (x) => Math.abs(mod(x + 6, 24) - 12) * 0.42;
  return [
    { form: (x, y, z) => Math.max(Math.abs(x) - 18, Math.abs(y - 16) - 14, (Math.abs(z - fold(x)) - 1.1) * 0.8), colors: LEAF, base: 2.6, paint: (x, y, z, n) => {
      const light = n[0] < -0.1 ? 0.5 : -0.5;
      if (Math.abs(x) > 16.4 || y < 3.6 || y > 28.4) return { colors: CREAM, by: light + 0.4 };
      if (Math.hypot((x + 12) * 0.8, y - 9 - Math.sin(x * 0.5)) < 5.4) return { colors: blue, by: light + 0.6 };
      if (Math.abs(y - 12 - Math.sin(x * 0.28) * 5) < 1.2 && x > -7) return mod(x, 4) < 2.6 ? { colors: CREAM, by: light + 0.6 } : light;
      return Math.hypot(x + 9, y - 22) < 3.6 || Math.hypot(x - 11, y - 7) < 3 ? { colors: LEAF, by: light - 1.2 } : light;
    } },
    { form: join(ball([6, 33, 9], 6.4), cone([6, 18, 9], 12, 0.8, 5.2)), colors: coral, base: 2.6, seam: 1, paint: (x, y, z, n) => (n[2] > 0.5 && Math.hypot(x - 6, y - 33) < 2.8 ? { colors: PAPER, by: 1.4 } : 0) },
  ];
};
/** Un cœur bombé, une patte en relief dessus. */
const adopted = () => {
  // Deux boules qui descendent jusqu'à la pointe en s'affinant : un cœur bombé, sans arête.
  const shape = flip(join(...Array.from({ length: 9 }, (_, i) => { const t = i / 8; return egg([8.6 * (1 - t) ** 0.8, 26 - 20 * t ** 1.25, 0], [10.4 - 7.6 * t, 10.4 - 7.6 * t, 7.6 - 4 * t]); })));
  return [
    { form: shape, colors: BERRY, base: 2.8, paint: (x, y, z, n) => (n[2] > 0.2 && paw(0, 20, 1.36)(x, y) ? { colors: PAPER, by: 1 } : Math.hypot(n[0] + 0.55, n[1] - 0.55) < 0.24 ? 1.6 : 0) },
  ];
};
const letter = () => [
  { form: box([0, 22, -1], [13, 15, 1.4], 0.8), colors: PAPER, base: 3, paint: (x, y, z, n) => (n[2] > 0.5 && heart(0, 27, 6.4)(x, y) < 0 ? { colors: BERRY, by: 0 } : n[2] > 0.5 && y < 21 && mod(y, 4) < 1.2 && Math.abs(x) < 9 ? -1.6 : 0) },
  { form: box([0, 12, 0], [19, 12, 4.6], 1.6), colors: CREAM, base: 2.4, seam: 1.4, paint: (x, y, z, n) => { if (n[2] < 0.5) return 0; const k = y - 13 - Math.abs(x) * 0.62; return k > 0 ? { colors: coral, by: Math.abs(k) < 1.2 ? -1 : -0.4 } : y < 12 - Math.abs(x) * 0.1 && Math.abs(y - (11 - Math.abs(x) * 0.55)) < 0.8 ? -1 : 0; } },
  { form: slab(heart(0, 12.4, 6), 2.2), at: 5, colors: BERRY, base: 2.9, seam: 1 },
].map(({ at = 0, form, ...part }) => ({ ...part, form: at ? (x, y, z) => form(x, y, z - at) : form }));
/** Une bonne grosse patte, ses coussinets roses tournés vers nous. */
const velvet = () => {
  const toes = [[-13, 24.6], [-4.9, 31], [4.9, 31], [13, 24.6]];
  return [
    { form: join(egg([0, 13.6, 0], [15.6, 13.4, 6.4]), ...toes.map(([x, y]) => egg([x, y, 0], [6.4, 7.4, 5.6]))), colors: orange, base: 2.7, paint: (x, y, z, n) => (n[1] > 0.8 ? 0.6 : 0) },
    { form: join(egg([0, 12.6, 5.4], [8.8, 5.8, 3]), flip(egg([5.4, 9.6, 5.2], [4.8, 4.2, 2.8]))), colors: pink, base: 3, seam: 1 },
    { form: join(...toes.map(([x, y]) => egg([x * 0.98, y + 0.6, 4.8], [3, 4, 2.2]))), colors: pink, base: 3, seam: 1 },
  ];
};
/** Deux tirages cornés, l'un devant l'autre ; sur le premier, une prairie au soleil. */
const photos = () => [
  { form: turn(box([-3, 22, -4], [15, 15, 1.2], 0.6), -0.22, [0, 1], [-3, 22, -4]), colors: PAPER, base: 2.2, paint: (x, y, z, n) => (n[2] > 0.5 && Math.abs(x + 3) < 12 && y > 14 && y < 34 ? { colors: orange, by: 0.4 } : 0) },
  { form: turn(box([3, 17, 1], [16, 17, 1.6], 0.8), 0.1, [0, 1], [3, 17, 1]), colors: PAPER, base: 3, seam: 1.4, paint: (x, y, z, n) => {
    const [u, v] = [x - 3 - (y - 17) * 0.1, y + (x - 3) * 0.1];
    if (n[2] < 0.5 || Math.abs(u) > 12.8 || v < 9.6 || v > 30.8) return 0;
    if (v < 15.4 + Math.sin(u * 0.4) * 2) return { colors: LEAF, by: -0.2 + v * 0.03 };
    if (v < 18.6 - Math.sin(u * 0.36 + 1) * 3) return { colors: LEAF, by: -1.2 };
    return Math.hypot(u - 6, v - 25.6) < 3.2 ? { colors: yellow, by: 1 } : Math.hypot((u + 6) * 0.6, v - 25) < 2 ? { colors: PAPER, by: 1 } : { colors: blue, by: 0.6 };
  } },
];
/** Un carnet de cuir bien rempli, son élastique, son marque-page et un crayon. */
const notebook = () => [
  { form: box([0, 19, -3], [13.6, 17, 1.3], 1.2), colors: teal, base: 2 },
  { form: box([1, 19, 0], [12.8, 15.6, 2.6], 0.7), colors: PAPER, base: 3, seam: 0.8, paint: (x, y, z, n) => (n[2] < 0.6 && mod(z + 0.4, 1.3) < 0.5 ? -1.6 : 0) },
  { form: box([0, 19, 3], [13.6, 17, 1.3], 1.2), colors: teal, base: 2.6, seam: 1, paint: (x, y, z, n) => {
    if (n[2] < 0.5) return 0;
    if (x < -10) return -1.3;
    if (Math.abs(x) > 9.6 && Math.abs(y - 19) > 12.6 && Math.abs(x) + Math.abs(y - 19) > 24.6) return { colors: gold, by: 0.4 };
    return paw(-0.6, 21, 1.3)(x, y) ? { colors: gold, by: 1 } : mod(x * 0.7 + y * 1.3, 5) < 0.6 ? -0.5 : 0;
  } },
  // L'élastique, et le ruban qui dépasse.
  { form: box([9.4, 19, 3.6], [0.9, 17.4, 1.6], 0.4), colors: BERRY, base: 2.7, seam: 0.8 },
  { form: join(box([-4, 1.6, 0.4], [1.6, 3, 0.8], 0.3)), colors: BERRY, base: 3, seam: 0.8 },
  // Le crayon, posé en travers.
  { form: stick([-15, 5, 8], [6, 14.6, 8], 1.9), colors: yellow, base: 2.7, seam: 1.4, paint: (x, y) => (x < -12.6 ? { colors: pink, by: 0.4 } : x < -11 ? { colors: STEEL, by: 1 } : 0) },
  { form: stick([6.8, 15, 8], [11, 16.9, 8], 1.8, 0.3), colors: CREAM, base: 2.8, seam: 1, paint: (x) => (x > 9.4 ? DARK : 0) },
];
const gear = () => {
  const cog = (x, y) => { const [r, a] = [Math.hypot(x, y - 20), Math.atan2(y - 20, x)]; return r - 15 - Math.max(-1, Math.min(1, Math.cos(a * 8) * 2.4)) * 2.8; };
  return [
    { form: cut(slab(cog, 5, 1.6), (x, y) => Math.hypot(x, y - 20) - 5.4), colors: STEEL, base: 2.4, paint: (x, y, z, n) => { const r = Math.hypot(x, y - 20); return n[2] > 0.6 && Math.abs(r - 10.6) < 1.2 ? -1.1 : 0; } },
    { form: hoop([0, 20, 4.6], 7, 1.7), colors: gold, base: 2.7, seam: 1 },
  ];
};
const trophy = () => [
  { form: join(box([0, 3, 0], [11, 3, 8], 1), box([0, 7.4, 0], [8, 1.8, 6], 0.8)), colors: WOOD, base: 2.3, paint: (x, y, z, n) => (n[2] > 0.6 && Math.abs(x) < 4.6 && Math.abs(y - 3) < 1.4 ? { colors: gold, by: 0.8 } : 0) },
  { form: join(cone([0, 8, 0], 4, 5.4, 2.4), cone([0, 11, 0], 7, 2.2, 3), ball([0, 14, 0], 3.2)), colors: gold, base: 2.4 },
  { form: flip(turn(hoop([14, 29, 0], 5.4, 1.6), 0.2, [0, 1], [14, 29, 0])), colors: gold, base: 2.4, seam: 1 },
  { form: cut(both(egg([0, 34, 0], [13.6, 19, 12]), (x, y) => y - 38), egg([0, 37, 0], [11.4, 14, 10])), colors: gold, base: 2.6, seam: 1, paint: (x, y, z, n) => (n[2] > 0.3 && heart(0, 28, 6.4)(x, y) < 0 ? { colors: BERRY, by: 0.4 } : y > 36 ? 1 : Math.hypot(n[0] + 0.6, n[1]) < 0.3 ? 1.2 : 0) },
];
/** Une médaille au bout de son ruban croisé : un disque épais, son rebord, et l'étoile en relief. */
const medal = (metal) => () => [
  ...[-1, 1].map((side) => ({ form: turn(box([side * 6, 33, -2 - side], [5.4, 11, 1.4], 0.6), side * 0.5, [0, 1], [side * 6, 33, 0]), colors: coral, base: side < 0 ? 1.9 : 2.6, seam: 1, paint: (x, y) => (Math.abs(Math.abs(x) - 6.4 - (y - 33) * 0.52) < 1.5 ? { colors: PAPER, by: 0.4 } : 0) })),
  { form: join((x, y, z) => Math.max(Math.hypot(x, y - 14) - 14, Math.abs(z) - 2.6), hoop([0, 14, 2], 12.6, 1.9)), colors: metal, base: 2.7, seam: 1.4, paint: (x, y, z, n) => { const r = Math.hypot(x, y - 14); return n[2] > 0.4 && r > 9.6 && r < 11 ? -1.2 : Math.hypot(n[0] + 0.5, n[1] - 0.5) < 0.3 ? 1.2 : 0; } },
  { form: (x, y, z) => { const d = star(0, 14, 9.6)(x, y); return Math.max(d * 0.9 - 0.4, (Math.abs(z - 2.6) - 1.2 + d * 0.5) * 0.8); }, colors: metal, base: 3.4, seam: 0.8 },
];
const bag = () => [
  { form: (x, y, z) => Math.max(Math.abs(x) - 17 + y * 0.08, Math.abs(z) - 8 + y * 0.05, y - 27, -y) * 0.9, colors: BERRY, base: 2.4, paint: (x, y, z, n) => (n[1] > 0.7 ? { colors: BERRY, by: -2.4 } : n[2] > 0.5 && heart(0, 14, 7.4)(x, y) < 0 ? { colors: CREAM, by: 1 } : n[2] > 0.5 && y > 23.6 ? 0.8 : 0) },
  { form: both(hoop([0, 27, 6], 7.4, 1.6), (x, y) => 26 - y), colors: WOOD, base: 2.7, seam: 1 },
  { form: both(hoop([0, 27, -5], 7.4, 1.6), (x, y) => 26 - y), colors: WOOD, base: 1.6, seam: 1 },
  { form: slab((x, y) => Math.max(Math.abs(x - 10.6) - 2.6, Math.abs(y - 18) - 4.4), 1.2, 0.8), colors: yellow, base: 3 },
].map((part, i) => (i === 3 ? { ...part, form: ((form) => (x, y, z) => form(x, y, z - 8))(part.form), seam: 1 } : part));
/** Un chapiteau rond à lés rouges et crème, son fanion au vent. */
const tent = () => {
  const lap = (x, z) => mod((Math.atan2(x, z) / TAU) * 12 + 0.5, 2) < 1;
  return [
    { form: cone([0, 0, 0], 16, 14.6, 14), colors: coral, base: 2.4, paint: (x, y, z) => (Math.abs(x) < 4.6 - Math.max(0, y - 6) * 0.45 && z > 0 ? DARK : lap(x, z) ? 0 : { colors: CREAM, by: 0 }) },
    { form: (x, y, z) => { const t = Math.max(0, Math.min(1, (y - 16) / 17)); return Math.max((Math.hypot(x, z) - 18.4 * (1 - t) ** 1.35 - 0.8) * 0.72, 15.4 - y - (Math.abs(mod((Math.atan2(x, z) / TAU) * 12, 1) - 0.5) < 0.34 ? 1.4 : 0), y - 34); }, colors: coral, base: 2.8, seam: 1.2, paint: (x, y, z) => (y < 17.6 ? { colors: gold, by: 0.2 } : lap(x, z) ? 0 : { colors: CREAM, by: 0.4 }) },
    { form: join(stick([0, 32, 0], [0, 43, 0], 0.9), ball([0, 43.4, 0], 1.5)), colors: gold, base: 3, seam: 0.8 },
    { form: slab((x, y) => Math.max(-x + 0.6, Math.abs(y - 39.4 - Math.sin(x * 0.5) * 0.8) - 3 + x * 0.24, x - 9.6), 1, 0.4), colors: yellow, base: 2.9, seam: 0.8 },
  ];
};
const cottage = () => [
  { form: both(box([0, 11, 0], [14, 12, 10], 0.8), (x, y) => y - 32 + Math.abs(x)), colors: CREAM, base: 2.5, paint: (x, y, z, n) => {
    if (n[2] < 0.5) return n[0] > 0.6 && Math.hypot(z, 0) < 4 && Math.abs(y - 12) < 4 ? { colors: yellow, by: 1 } : 0;
    if (Math.abs(x + 5) < 3.8 && y < 11.6 - Math.max(0, Math.abs(x + 5) - 2)) return { colors: WOOD, by: Math.hypot(x + 3, y - 5) < 0.9 ? 2.4 : mod(x + 5, 2.6) < 0.6 ? -1 : 0 };
    if (Math.abs(x - 6) < 3.8 && Math.abs(y - 10) < 3.8) return Math.abs(x - 6) > 2.9 || Math.abs(y - 10) > 2.9 || Math.abs(x - 6) < 0.6 ? { colors: WOOD, by: 0.4 } : { colors: yellow, by: 1 };
    return y < 2.4 ? { colors: STEEL, by: -0.4 } : 0;
  } },
  { form: (x, y, z) => Math.max(Math.abs((y - 33 + Math.abs(x) * 0.92) * 0.73) - 1.9, Math.abs(z) - 12.6, 16.4 - y), colors: BERRY, base: 2.6, seam: 1.2, paint: (x, y, z) => { const row = Math.floor(Math.abs(x) / 4.6); return mod(Math.abs(x), 4.6) < 0.9 || mod(z + (row % 2) * 3, 6) < 0.9 ? -1 : 0.2; } },
  { form: box([8.6, 30, -3], [2.8, 7, 2.8], 0.4), colors: coral, base: 2.2, seam: 1, paint: (x, y) => (y > 34 ? { colors: CREAM, by: 0 } : mod(y, 3) < 0.8 ? -1 : 0) },
  { form: slab(heart(0, 25, 4.2), 1), colors: BERRY, base: 2.8 },
].map((part, i) => (i === 3 ? { ...part, form: ((form) => (x, y, z) => form(x, y, z - 10.4))(part.form), seam: 0.8 } : part));
const hammer = () => { const lean = (form) => turn(form, -0.62, [0, 1], [0, 20, 0]); return [
  { form: lean(join(stick([0, -1, 0], [0, 34, 0], 2.7, 2.2), stick([0, -1, 0], [0, 8, 0], 3.3))), colors: WOOD, base: 2.7, paint: (x, y) => (mod(x * 0.4 + y, 7) < 1 ? -0.7 : 0) },
  { form: lean(join(box([0, 34, 0], [10, 5, 5], 1.2), box([-12, 34, 0], [3, 6.2, 6.2], 1.4))), colors: STEEL, base: 2.5, seam: 1.2 },
  { form: lean(box([0, 34, 0], [3, 5.6, 5.6], 0.8)), colors: gold, base: 2.4, seam: 1 },
]; };
const roller = () => [
  { form: join(stick([0, 24, 0], [17, 24, 0], 1.5), stick([17, 24, 0], [17, 36, 0], 1.5), stick([13, 36, 0], [17, 36, 0], 1.5), stick([0, 24, 0], [0, 14, 0], 1.5)), colors: STEEL, base: 2.5 },
  { form: join(stick([0, 0, 0], [0, 13, 0], 3.2, 2.4), ball([0, 1, 0], 3.4)), colors: WOOD, base: 2.7, seam: 1 },
  { form: (x, y, z) => Math.max(Math.hypot(y - 36, z) - 6.8, Math.abs(x + 2) - 15), colors: blue, base: 2.6, seam: 1.2, paint: (x, y, z, n) => (Math.abs(n[0]) > 0.7 ? { colors: CREAM, by: 0 } : mod(x + y * 0.6, 5) < 1 ? 0.7 : 0) },
  { form: join(stick([-11, 32, 5.6], [-11, 26, 5.6], 1.7, 2), stick([-6, 32, 5.6], [-6, 29, 5.6], 1.4, 1.7)), colors: blue, base: 3, seam: 0.8 },
];
const lock = () => [
  { form: join(both(hoop([0, 25, 0], 8.6, 2.6), (x, y) => 24 - y), stick([-8.6, 18, 0], [-8.6, 25, 0], 2.6), stick([8.6, 18, 0], [8.6, 25, 0], 2.6)), colors: STEEL, base: 2.6 },
  { form: box([0, 11, 0], [15.4, 11, 7], 2.6), colors: gold, base: 2.5, seam: 1.2, paint: (x, y, z, n) => (n[2] < 0.5 ? 0 : Math.hypot(x, y - 13) < 3 || (Math.abs(x) < 1.5 && y > 5.6 && y < 13) ? DARK : Math.abs(x) > 12 && Math.abs(Math.abs(y - 11) - 7.4) < 1.4 ? 1.4 : 0) },
];
const lucky = () => [{ form: (x, y, z) => { const d = star(0, 19, 22)(x, y); return Math.max(d * 0.9 - 1.4, (Math.abs(z) - 2.4 + d * 0.62) * 0.8); }, colors: gold, base: 3, paint: (x, y, z, n) => (Math.hypot(n[0] + 0.5, n[1] - 0.5) < 0.24 ? 1 : 0) }];
const petals = (x, y, z, k = 1) => join(...Array.from({ length: 6 }, (_, i) => { const a = (i / 6) * TAU + 0.4; return egg([x + Math.cos(a) * 5.4 * k, y + Math.sin(a) * 5.4 * k, z], [4 * k, 4 * k, 2.4 * k]); }));
const pot = () => [
  { form: join(cone([0, 0, 0], 11, 7.4, 10.4), cone([0, 11, 0], 4.4, 12, 12)), colors: orange, base: 2.2, paint: (x, y) => (Math.abs(y - 11) < 0.8 ? -1.2 : Math.abs(y - 5) < 1 ? { colors: CREAM, by: 0 } : 0) },
  { form: cone([0, 14.6, 0], 1.2, 10), colors: SOIL, base: 1.8 },
  { form: join(stick([0, 14, 0], [0, 28, 0], 1.5), turn(egg([7, 20, 1], [6, 2, 3]), 0.5, [0, 1], [2, 18, 0]), turn(egg([-7, 21, 1], [6, 2, 3]), -0.5, [0, 1], [-2, 18, 0])), colors: LEAF, base: 2.8, seam: 1 },
  { form: petals(0, 33, 2), colors: pink, base: 2.7, seam: 1.2 },
  { form: ball([0, 33, 4], 3.6), colors: yellow, base: 3, seam: 0.8 },
];
/** Une flèche qui fait le tour, en ruban épais. */
const around = () => {
  const arc = (x, y) => { const a = mod(Math.atan2(y - 20, x) / TAU + 0.02, 1); return a > 0.86 ? 9 : Math.abs(Math.hypot(x, y - 20) - 13) - 3.8; };
  const head = (x, y) => { const [u, v] = [x - 13, y - 17.4]; return Math.max(-v - 1, (Math.abs(u) - (9.4 + v * -0.94)) * 0.73, v - 30); };
  return [{ form: join(slab(arc, 4), slab((x, y) => head(x, 34.8 - y), 4)), colors: LEAF, base: 2.8, paint: (x, y, z, n) => (n[2] > 0.6 && Math.abs(Math.hypot(x, y - 20) - 13) < 0.8 && y > 17 ? 1 : 0) }];
};
const crate = () => [
  { form: cut(box([0, 11, 0], [18, 11, 12], 1), box([0, 20, 0], [15.4, 9, 9.4])), colors: WOOD, base: 2.4, paint: (x, y, z, n) => (n[1] > 0.6 ? 0.8 : mod(y, 7.3) < 0.9 ? -1.4 : Math.abs(Math.abs(x) - 15) < 2 ? 0.8 : mod(x * 0.2 + y * 2, 9) < 1 ? -0.4 : 0) },
  { form: slab((x, y) => Math.min(Math.max(Math.abs(x) - 3.4, 25 - y, y - 38), Math.max(y - 28, (Math.abs(x) - (y - 17)) * 0.71)), 3, 1), colors: LEAF, base: 2.9, seam: 1.2 },
];
const sickle = () => [
  { form: (x, y, z) => { const outer = Math.hypot(x + 1, y - 24) - 16; const inner = Math.hypot(x + 5, y - 21) - 14; return Math.max(outer, -inner, Math.abs(z) - 1.8 + Math.max(0, -inner) * 0.02, -(x + y * 0.62 - 13) * 0.8 - (x < 0 ? 12 : 0)) * 0.9; }, colors: STEEL, base: 2.7, paint: (x, y, z, n) => (n[2] > 0.5 && Math.hypot(x + 5, y - 21) < 15.6 ? 1.6 : 0) },
  { form: join(stick([13, 13, 0], [4, 1, 0], 2.6, 3.2)), colors: WOOD, base: 2.8, seam: 1.2, paint: (x, y) => (Math.abs(x * 0.6 + y * 0.8 - 17) < 1.4 ? { colors: gold, by: 0.6 } : 0) },
  { form: join(...[[-15, 13, -0.2], [-11, 17, 0], [-7, 12, 0.24]].map(([x, h, lean]) => stick([x, 0, 3], [x + lean * h, h, 3], 1.9, 0.4))), colors: LEAF, base: 3, seam: 0.8 },
];
const seeds = () => [
  { form: (x, y, z) => Math.max((Math.hypot(Math.max(0, Math.abs(x) - 9), z * 1.1) - 6.2 + Math.abs(y - 15) * 0.1) * 0.9, -y, y - 31), colors: CREAM, base: 2.5, paint: (x, y, z, n) => {
    if (y > 25) return { colors: green, by: mod(x, 3) < 0.8 ? -0.8 : 0.2 };
    if (n[2] < 0.2) return 0;
    if (Math.abs(x) < 1.1 && y > 6 && y < 17) return { colors: LEAF, by: -0.4 };
    if (Math.hypot((x - 4) * 0.7, (y - 18) - (x - 4) * 0.4) < 2.6 || Math.hypot((x + 4) * 0.7, (y - 15) + (x + 4) * 0.4) < 2.6) return { colors: LEAF, by: 0.6 };
    return y < 6.4 && Math.abs(x) < 8 ? { colors: SOIL, by: 0.6 } : 0;
  } },
  { form: join(egg([-13, 2, 9], [2.8, 2, 2]), egg([12, 2, 10], [2.8, 2, 2]), egg([6, 2, 12], [2.6, 1.9, 2])), colors: WOOD, base: 3, seam: 0.8 },
];

/** Quatre flèches en croix, épaisses : dans tous les sens. */
const anywhere = () => {
  const cross = (x, y) => { const [u, v] = [Math.abs(x), Math.abs(y - 19)]; const [far, near] = [Math.max(u, v), Math.min(u, v)]; return Math.min(Math.max(near - 2.6, far - 14), Math.max(12.4 - far, (near - (20.4 - far) * 0.84) * 0.76)); };
  return [
    { form: slab(cross, 4), colors: blue, base: 2.8, paint: (x, y, z, n) => (n[2] > 0.6 && Math.min(Math.abs(x), Math.abs(y - 19)) < 0.8 && Math.max(Math.abs(x), Math.abs(y - 19)) > 5 ? 1 : 0) },
    { form: ball([0, 19, 4], 4), colors: gold, base: 3, seam: 1 },
  ];
};
/** Neuf carreaux bien rangés sur leur plateau de bois ; celui que l'on vise se soulève. */
const board = () => [
  { form: box([0, 2.4, 0], [19, 2.4, 19], 1), colors: WOOD, base: 2.4, seam: 1.2 },
  ...[-1, 0, 1].flatMap((column) => [-1, 0, 1].map((row) => {
    const isUp = column === 0 && row === 0;
    return { form: box([column * 11.8, isUp ? 11 : 6, row * 11.8], [5, isUp ? 6 : 1.8, 5], 0.9), colors: isUp ? gold : (column + row) % 2 ? CREAM : LEAF, base: isUp ? 3 : 2.6, seam: 1 };
  })),
];

/** Un appareil photo de fête, pour la barre d'outils. */
const camera = () => [
  { form: join(box([0, 7, 0], [10, 6.6, 3.6], 1.6), box([0, 14, 0], [4, 1.8, 2.6], 0.8)), colors: BERRY, base: 2.6, paint: (x, y) => (y > 10.4 || y < 2 ? { colors: CREAM, by: 0.4 } : 0) },
  { form: turn(cone([0, 0, 0], 4, 5, 4.6), Math.PI / 2, [1, 2], [0, 0, 0]), colors: STEEL, base: 2.8 },
  { form: ball([-6.6, 14, 0.6], 1.3), colors: yellow, base: 3.2, seam: 0.6 },
].map((part, i) => (i === 1 ? { form: (x, y, z) => Math.max(Math.hypot(x, y - 6.8) - 4.9, Math.abs(z - 4) - 2.4), colors: STEEL, base: 2.8, seam: 0.8, paint: (x, y, z, n) => (n[2] > 0.5 && Math.hypot(x, y - 6.8) < 3.5 ? (Math.hypot(x + 1.2, y - 8) < 1.1 ? '#ffffff' : { colors: teal, by: 0 }) : 0) } : part));

/** Le même objet, `k` fois plus grand. */
const scaled = (k, parts) => parts.map(({ form, paint, ...part }) => ({ ...part, form: (x, y, z) => form(x / k, y / k, z / k) * k, paint: paint && ((x, y, z, n) => paint(x / k, y / k, z / k, n)) }));
const draw = (size, parts, { yaw = 0.42, foot = size - 4, plunge = 0.36, k = 1, ...options } = {}) => () => {
  const image = carve(size, size, facing(scaled(k, parts()), yaw).map((part) => ({ ...part, base: (part.base ?? 2.4) - 0.4 })), { foot, plunge, punch: 0.6, ...options }).outline(DARK);
  return size === SIZE ? image.outline('#fffaf0') : image;
};
const MENUS = {
  explore: [map, { yaw: 0.2 }], adoptions: [adopted, { yaw: 0.3 }], mail: [letter, { yaw: 0.3 }], animals: [velvet, { yaw: 0.24 }], photos: [photos, { yaw: 0.3 }], notebook: [notebook, { yaw: 0.34 }], settings: [gear], feats: [trophy, { yaw: 0.25 }], shop: [bag, { foot: SIZE - 7 }], stands: [tent, { k: 0.86, foot: SIZE - 8 }],
  home: [cottage, { yaw: 0.5, k: 0.94, foot: SIZE - 8 }], grow: [hammer, { yaw: 0.35 }], walls: [roller, { yaw: 0.3, k: 0.94 }], locked: [lock, { foot: SIZE - 7 }], level: [lucky, { yaw: 0.25 }], place: [pot, { yaw: 0 }], turn: [around, { yaw: 0.3 }], tidy: [crate, { yaw: 0.3, k: 0.92, foot: SIZE - 8 }], mow: [sickle, { yaw: 0.25 }], sow: [seeds, { yaw: 0.3, foot: SIZE - 9 }],
  gold: [medal(gold), { yaw: 0.18 }], silver: [medal(STEEL), { yaw: 0.18 }], bronze: [medal(BRONZE), { yaw: 0.18 }],
  free: [anywhere, { yaw: 0.25 }], cells: [board, { yaw: 0.5, k: 0.8, foot: SIZE - 17, plunge: 0.66 }],
};
export const ICONS = {
  ...Object.fromEntries(Object.entries(MENUS).map(([name, [parts, options]]) => [`ui/menu_${name}.png`, [SIZE, SIZE, draw(SIZE, parts, options)]])),
  'ui/tool_camera.png': [TOOL, TOOL, draw(TOOL, camera, { foot: TOOL - 4, yaw: 0.3 })],
  'ui/tool_decorate.png': [TOOL, TOOL, draw(TOOL, pot, { foot: TOOL - 2, yaw: 0, k: 0.5 })],
};
