// Les fruits du verger, la pomme de pin, le panier et les lianes : ronds, charnus, sculptés comme le reste.
import { clamp, sheet, TAU, valueNoise } from './kit.mjs';
import { ramp } from './art.mjs';
import { ball, both, box, carve, castOf, cone, cut, egg, join, stick, torus } from './solid.mjs';
import { plump } from './toys.mjs';

const LEAFY = ramp('#164a3c #1f6b3a #30893a #52a843 #84c74f #bfe66f');
const STALK = ramp('#3f2a26 #5f3d2b #835634 #a87647 #cf9f68');
const BLUE = ramp('#1a1f5c #2b4196 #3f6fd0 #629fee #9dcffb #e4f5ff');
const GOLD = ramp('#7a3512 #b9641a #e8992a #fac53f #ffe47e #fff8d0');
const CONE = ramp('#2f1a1e #4f2c26 #7a4a30 #a36c40 #cb9658 #ecc58a');
const HUSK = ramp('#2f1d1c #4b2d24 #6b4430 #8a5e3e #aa7c52 #cfa878');
const WICKER = ramp('#5a3020 #8a4f2a #b97a3e #dda458 #f2c67c #fde6ae');
const VIEW = { plunge: 0.5, punch: 0.45 };
const rich = (parts) => parts.map((part) => ({ ...part, base: (part.base ?? 2.1) - 0.8 }));
const one = (w, h, parts, options) => () => carve(w, h, rich(parts()), { ...VIEW, ...options });
const leaf = (from, to, r = 2.6) => stick(from, to, r, 0.8);

/** La rouge : une fraise joufflue et sa collerette. */
export const strawberry = (k = 0.56, tilt = 0) => plump(k, undefined, tilt).map((part, i) => ({ ...part, base: part.base + (i === 0 ? 0.6 : 0.2) }));
/** La bleue : ronde, givrée d'un voile clair, sa couronne en étoile. */
export const blueberry = (r = 7.4) => [
  { form: egg([0, r, 0], [r, r * 0.94, r]), colors: BLUE, base: 2.7, paint: (x, y, z, n) => {
    if (Math.hypot(n[0] + 0.56, n[1] - 0.5) < 0.2 && n[2] > 0) return '#f4fbff';
    return valueNoise(x / 3, y / 3, 4) > 0.4 && n[1] > -0.2 ? 0.6 : 0;
  } },
  { form: join(...Array.from({ length: 5 }, (_, i) => { const a = (i / 5) * TAU + 0.32; return stick([Math.cos(a) * r * 0.2, r * 1.78, Math.sin(a) * r * 0.2], [Math.cos(a) * r * 0.52, r * 2.02, Math.sin(a) * r * 0.52], r * 0.17, r * 0.08); })), colors: BLUE, base: 2, seam: 0.8 },
  { form: join(leaf([r * 0.3, r * 1.85, -2], [r * 1.05, r * 2.05, -1], r * 0.32)), colors: LEAFY, base: 2.9, seam: 0.8 },
];
/** La dorée : une poire bosselée, dodue, deux feuilles au sommet. */
export const goldberry = (k = 1) => [
  { form: (x, y, z) => { const [a, b] = [egg([0, 6 * k, 0], [7.4 * k, 6.2 * k, 7 * k])(x, y, z), egg([0, 11.4 * k, 0], [4.8 * k, 4.8 * k, 4.8 * k])(x, y, z)]; const h = clamp(0.5 + (b - a) / (5 * k), 0, 1); return b + (a - b) * h - 2.5 * k * h * (1 - h) * 0.5; }, colors: GOLD, base: 2.9, paint: (x, y, z, n) => {
    if (Math.hypot(n[0] + 0.56, n[1] - 0.46) < 0.18 && n[2] > 0) return '#fffef2';
    return Math.abs(((Math.atan2(z, x) / TAU) * 6 + 6) % 1 - 0.5) > 0.42 ? -0.8 : 0;
  } },
  { form: stick([0, 15 * k, 0], [1 * k, 18.6 * k, 0], 1 * k), colors: STALK, base: 2.6 },
  { form: join(leaf([0, 16 * k, 0], [6 * k, 17.4 * k, 2], 1.9 * k), leaf([0, 16 * k, 0], [-5 * k, 17 * k, 2], 1.6 * k)), colors: LEAFY, base: 2.9, seam: 0.8 },
];

// ── La gamelle du ranch ──────────────────────────────────────────────────────
const GLAZE = ramp('#4a1436 #86244f #c23a62 #e8607f #fb94a4 #ffc9cd #fff0ee');
const MILK = ramp('#8a6474 #c29f9f #e4cbb8 #f8e8d2 #fffaf0 #ffffff');
const BAKED = ramp('#4a2320 #7c4227 #b06f34 #d99f50 #f3cb80 #ffeab8');
const DISH = { width: 66, height: 64, foot: 51, cx: 33 };
const HEART = ['.##.##.', '#######', '#######', '.#####.', '..###..', '...#...'];
/** Une terrine de faïence émaillée, son bourrelet crème, et un vrai repas : des croquettes et deux baies. */
const dishParts = () => {
  const [TALL, WIDE] = [20, 23];
  const wall = both(egg([0, 18, 0], [WIDE + 1, 23, WIDE + 1]), box([0, TALL / 2, 0], [40, TALL / 2, 40]));
  const spot = (i, n) => { const [a, r] = [i * 2.4, Math.sqrt((i + 0.5) / n) * 19]; return [Math.cos(a) * r, 19.4 + 8 * (1 - (r / 20) ** 2), Math.sin(a) * r]; };
  const [heaps, COUNT] = [[[], [], []], 46];
  for (let i = 0; i < COUNT; i++) { const [x, y, z] = spot(i, COUNT); heaps[i % 3].push(egg([x, y + (i % 4) * 0.4, z], [2.9, 2.3, 2.7])); }
  // Lu à l'écran, pour que ses pixels restent francs malgré l'arrondi.
  const heart = (x, y, z) => HEART[Math.round(y * -0.847 + z * 0.531) - 0]?.[Math.round(x) + 3] === '#';
  const move = (parts, [dx, dy, dz]) => parts.map(({ form, paint, ...part }) => ({ ...part, form: (x, y, z) => form(x - dx, y - dy, z - dz), paint: paint && ((x, y, z, n) => paint(x - dx, y - dy, z - dz, n)) }));
  return [
    { form: cut(wall, egg([0, 23, 0], [20.6, 14, 20.6])), colors: GLAZE, base: 3.1, paint: (x, y, z, n) => (z > 0 && heart(x, y, z) ? { colors: MILK, by: 0.8 } : n[0] < -0.6 && n[0] > -0.78 && y > 8 && y < 15 && z > 0 ? 1.6 : 0) },
    { form: torus([0, 1.6, 0], 14.4, 1.9), colors: MILK, base: 2, seam: 0.8 },
    { form: torus([0, TALL + 0.4, 0], WIDE - 0.4, 1.9), colors: MILK, base: 2.6, seam: 1 },
    ...heaps.map((heap, i) => ({ form: join(...heap), colors: BAKED, base: [2.1, 2.6, 1.6][i], seam: 1.1, paint: (x, y, z) => (valueNoise(x / 1.3, z / 1.3, 5) > 0.5 ? -0.8 : 0) })),
    { form: egg([0, 17.5, 0], [20.4, 7, 20.4]), colors: BAKED, base: 0.4 },
    ...move(strawberry(0.5, 0.35), [-10, 22.5, 7]),
    ...move(goldberry(0.6), [10.5, 22.5, 7]),
  ];
};
export const dish = () => carve(DISH.width, DISH.height, rich(dishParts()), { ...VIEW, ...DISH });
export const dishShadow = () => castOf(dishParts(), { cx: 0, foot: DISH.height - DISH.foot, plunge: VIEW.plunge }).soften(1).image();

/** La pomme de pin : des écailles en quinconce qui se soulèvent, claires au bord, sombres dessous. */
const pinecone = one(24, 28, () => {
  const [H, R, STEP, AROUND] = [19, 7.6, 4, 7];
  const middle = (row) => row * STEP + 1;
  const scales = [];
  for (let row = 0; row < 6; row++) {
    const y = middle(row);
    const r = R * Math.sin(Math.min(1, (y / H) * 0.8 + 0.24) * Math.PI) ** 0.62;
    const count = Math.max(3, Math.round(AROUND * (r / R)));
    for (let i = 0; i < count; i++) {
      const a = ((i + (row % 2) * 0.5) / count) * TAU + 0.5;
      const [c, d] = [Math.cos(a), Math.sin(a)];
      scales.push(egg([c * r * 0.72, y + 1.4, d * r * 0.72], [2.1 + r * 0.16, 2.6, 2.1 + r * 0.16]), ball([c * (r + 0.5), y + 2.8, d * (r + 0.5)], 1.3));
    }
  }
  return [
    { form: join(...scales), colors: CONE, base: 2.8, seam: 1.2, paint: (x, y, z, n) => { const v = (((y - 1) % STEP) + STEP) % STEP; return n[1] > 0.45 ? 1.3 : v < 1.1 ? -1.6 : 0; } },
    { form: egg([0, H * 0.5, 0], [R * 0.66, H * 0.52, R * 0.66]), colors: CONE, base: 0.8 },
    { form: stick([0, H + 2, 0], [1, H + 6, 0], 1.4), colors: STALK, base: 2.4 },
    { form: join(leaf([1, H + 3, 0], [7, H + 4.6, 1], 1), leaf([1, H + 3, 0], [-6, H + 5, 1], 1)), colors: LEAFY, base: 2.4, seam: 0.8 },
  ];
}, { foot: 24 });
/** La noix de coco : une coque fibreuse et ses trois yeux. */
const coconut = one(26, 26, () => [{ form: ball([0, 10.4, 0], 10.2), colors: HUSK, base: 2.6, paint: (x, y, z, n) => {
  if ([[-0.1, 0.52], [0.3, 0.5], [0.12, 0.16]].some(([u, v]) => Math.hypot(n[0] - u, n[1] - v) < 0.12 && n[2] > 0)) return '#2a1718';
  return valueNoise(x / 1.1 + y * 0.3, y / 5, 3) > 0.3 ? -1 : valueNoise(x / 1.3, y / 6, 9) > 0.5 ? 1 : 0;
} }], { foot: 22 });

/** Le panier d'osier : ses brins se croisent, son bord est tressé ; entier, puis le seul devant ; puis celui du champion, noué d'un ruban rouge. */
const RIBBON = ramp('#4a1026 #8a1c34 #c22e40 #e2524f #f58a72 #ffc4a4');
const basket = () => sheet(56, 42, 4, 1, (image, cell) => {
  const [isFront, hasRibbon] = [cell % 2 === 1, cell > 1];
  const weave = (x, y, z, n) => {
    const a = (Math.atan2(z, x) / TAU) * 26;
    const row = Math.floor(y / 3.1);
    const [u, v] = [((a % 1) + 1) % 1, y / 3.1 - row];
    return (Math.floor(a) + row) % 2 ? (v < 0.25 ? -1.4 : u < 0.2 || u > 0.8 ? -0.4 : 0.8) : (u < 0.24 || u > 0.76 ? -1.5 : -0.3);
  };
  const near = (form) => (isFront ? both(form, (x, y, z) => 1 - z) : form);
  image.blit(carve(56, 42, rich([
    { form: near(cut(cone([0, 0, 0], 17, 17, 22.5), cone([0, 2, 0], 17, 15, 20.6))), colors: WICKER, base: 2.6, paint: (x, y, z, n) => (Math.hypot(x, z) < 15.4 + y * 0.3 && n[2] > 0 && z < 0 ? -1.8 + weave(x, y, z) * 0.4 : hasRibbon && y > 6.4 && y < 12.6 ? { colors: RIBBON, by: y > 11.7 ? 0.9 : y < 7.2 ? -1.2 : 0 } : weave(x, y, z)) },
    // Le nœud, sur le devant.
    ...(hasRibbon ? [
      ...[-1, 1].map((side) => ({ form: egg([side * 5.2, 10, 20.6], [4.6, 2.9, 1.9]), colors: RIBBON, base: 2.6, seam: 1, paint: (x) => (Math.abs(x) < 3 ? -1 : 0.3) })),
      ...[-1, 1].map((side) => ({ form: stick([side * 1, 9, 20.4], [side * 4.4, 3.4, 19.4], 1.7, 1.9), colors: RIBBON, base: 2.1, seam: 1 })),
      { form: ball([0, 9.8, 21.6], 2), colors: RIBBON, base: 3.2, seam: 1 },
    ] : []),
    { form: near(torus([0, 17, 0], 22, 2.3)), colors: WICKER, base: 3, seam: 1, paint: (x, y, z) => (Math.floor((Math.atan2(z, x) / TAU) * 44 + y * 0.9) % 2 ? -1.1 : 0.5) },
    ...(isFront ? [] : [{ form: cone([0, 1, 0], 6, 15, 16), colors: ramp('#3a1d22 #55302a #6b4030 #835038 #9c6644'), base: 1.4 }]),
  ]), { ...VIEW, foot: 31 }));
});

// ── Les lianes ───────────────────────────────────────────────────────────────

const JADE = ramp('#123f3c #1f6a44 #38914a #62b455 #98d468 #d6f394');
const LAGOON = ramp('#10324e #1c5874 #2f8494 #56b0ab #93d8c4 #d4f7e4');
const LIME = ramp('#38541c #5d7f22 #8bb02e #b9d648 #dff07c #f9ffc0');
const DRY = ramp('#3f2622 #6a4230 #94683f #bd9152 #dcb877 #f5dfab');
/** Un tronçon de liane qui se répète tous les 36 pixels : deux tiges enroulées, et ses feuilles charnues ; puis le même, près de casser. */
export const CORDS = [[JADE, 1], [LAGOON, 1], [LIME, 1.2], [DRY, 0.8], [JADE, 1]];
const cord = () => sheet(30, 36, CORDS.length * 2, 1, (image, cell) => {
  const kind = Math.floor(cell / 2);
  const [colors, k] = CORDS[kind];
  const wave = (y, shift) => Math.sin((y / 18) * TAU + shift);
  const strand = (shift) => (x, y, z) => (Math.hypot(x - wave(y, shift) * 1.7 * k, z - wave(y, shift + Math.PI / 2) * 1.7 * k) - 2.5 * k) * 0.8;
  const blade = (y, side, long = 9) => {
    const [a, b] = [[side * 2, y, 1.5], [side * (3 + long), y - 4.6, 4]];
    return (px, py, pz) => { const t = clamp(((px - a[0]) * (b[0] - a[0]) + (py - a[1]) * (b[1] - a[1])) / ((b[0] - a[0]) ** 2 + (b[1] - a[1]) ** 2), 0, 1); const half = 3.6 * Math.sin(Math.PI * (t * 0.86 + 0.1)) ** 0.8 + 0.3; return Math.max(Math.hypot(px - a[0] - (b[0] - a[0]) * t, py - a[1] - (b[1] - a[1]) * t) - half, Math.abs(pz - a[2] - (b[2] - a[2]) * t) - 1) * 0.7; };
  };
  const dead = cell % 2 === 1;
  const tint = dead ? ramp('#5a1f22 #8f3a2a #c4603a #e88a55 #f9b884 #ffe2bd') : colors;
  const parts = [{ form: join(strand(0), strand(Math.PI)), colors: tint, base: 2.7, paint: (x, y, z) => { const near = strand(0)(x, y, z) < strand(Math.PI)(x, y, z); return (near ? 0.4 : -0.7) + (kind === 3 && valueNoise(x, y / 2, 3) > 0.3 ? -1 : 0); } }];
  if (kind === 3) parts.push({ form: join(stick([2, 27, 1], [7, 22, 2], 0.7), stick([-2, 10, 1], [-7, 6, 2], 0.7)), colors: tint, base: 3 });
  else for (const [y, side] of [[29, 1], [11, -1]]) parts.push({ form: blade(y, side, kind === 2 ? 7 : 8.6), colors: LEAFYOF(kind), base: 2.9, seam: 0.9, paint: (px, py) => (Math.abs(py - y + (Math.abs(px) - 2) * 0.52) < 0.6 ? 1.2 : 0) });
  // Trois tours empilés : ceux du dessus et du dessous donnent le raccord, seul celui du milieu est gardé.
  const drawn = carve(30, 108, rich(parts).map((part) => ({ ...part, form: (x, y, z) => { const v = y - 36; return Math.min(...[-36, 0, 36].map((d) => part.form(x, v + d, z))); }, paint: part.paint && ((x, y, z, n) => part.paint(x, (((y - 36) % 36) + 36) % 36, z, n)) })), { plunge: 0.001, punch: 0.3, foot: 107 });
  for (let y = 0; y < 36; y++) for (let x = 0; x < 30; x++) if (drawn.opaque(x, y + 36)) image.set(x, y, drawn.get(x, y + 36));
});
const LEAFYOF = (kind) => [LEAFY, LAGOON, LIME, DRY, LEAFY][kind];

/** Une fleur de liane à cinq pétales, et l'étoile qui montre où lâcher. */
const flower = one(20, 20, () => [
  { form: join(...Array.from({ length: 5 }, (_, i) => { const a = (i / 5) * TAU + Math.PI / 2; return egg([Math.cos(a) * 4.6, 9 + Math.sin(a) * 4.6, 0], [3.5, 3.5, 2]); })), colors: ramp('#7c2f62 #b9508a #ea7fae #fbb0c8 #ffdbe4 #fff5f6'), base: 3, seam: 0.5 },
  { form: ball([0, 9, 1.6], 2.6), colors: GOLD, base: 3 },
], { foot: 17, plunge: 0.1 });
const star = one(26, 26, () => [{ form: (x, y, z) => { const v = y - 12; const w = Math.abs(((((Math.atan2(x, v) / TAU) * 5 + 5.5) % 1) + 1) % 1 - 0.5) * 2; const reach = 12 / (Math.cos((w * Math.PI) / 5) + Math.sin((w * Math.PI) / 5) * 1.35); const r = Math.hypot(x, v); return Math.max((r - reach) * 0.6, (Math.abs(z) - 5 * (1 - r / (reach + 0.01))) * 0.7); }, colors: GOLD, base: 3.2 }], { foot: 25, plunge: 0.05 });

export const FRUITS = {
  food_berry: one(24, 26, () => strawberry(0.66), { foot: 21 }), food_berry_blue: one(24, 26, () => blueberry(8.6), { foot: 21 }), food_berry_gold: one(24, 26, () => goldberry(1.14), { foot: 21 }),
  pinecone, coconut, orchard_basket: basket, vine_cord: cord, vine_flower: flower, vine_star: star,
};
