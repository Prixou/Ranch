// Ce que l'on ne voit que sur les photos des lettres : la fenêtre ouverte sur le dehors, le compartiment du train, et de quoi raconter une journée.
import { Raster, TAU, clamp, valueNoise } from './kit.mjs';
import { ramp } from './art.mjs';
import { BLUE, CREAM, DARK, FLAME, GOLD, GREEN, IRON, OAK, PINK, RED, ROOF, TEAL, flip, grain, post, wood } from './gifts.mjs';
import { casement, dresser, feet, frame, knobs, panels } from './interior.mjs';
import { ART } from './pictures.mjs';
import { ball, box, carve, cone, cut, egg, hoop, join, stick, torus, turn } from './solid.mjs';
import { build } from './workshop.mjs';

const VIOLET = ramp('#2f1a55 #54308a #7d4fc0 #a57de0 #c9acf4 #e6d6ff #faf5ff');
const STEEL = ramp('#1f2433 #3f465c #67708a #97a1b8 #c4ccdb #e6ebf2 #ffffff');
const CREPE = ramp('#6b3414 #a05a22 #cd8a38 #e9b558 #f8d584 #ffeab4 #fff7dc');
const VELVET = ramp('#173a34 #1f5a48 #2f7d5a #4ba06c #79c088 #aedcac #e0f4d2');
const EARTH = ramp('#3a2420 #573628 #774b33 #976343 #b57f57 #cfa07a');
const FELT = ramp('#123b2c #1c5a3e #2c7c4f #45a062 #74c07c #a9dba0 #def3cd');
const at = (n, make) => Array.from({ length: n }, (_, i) => make(i));

/** Accroché au mur, comme les cadres de la boutique. */
const WALL = { hung: true, view: { plunge: 0.34, punch: 0.6, mellow: 0.6 } };
const LOW = { plunge: 0.62, punch: 0.7 };

// ── Aux murs ─────────────────────────────────────────────────────────────────
const portraitFrame = () => [
  { form: cut(join(box([0, 29, 2], [31, 29, 2.6], 1.6), box([0, 29, 3.8], [28.6, 26.6, 2.6], 1.4)), box([0, 29, 3], [24.4, 22.4, 12], 0.6)), colors: GOLD, base: 2.4, paint: (x, y, z, n) => (Math.abs(n[2]) > 0.7 ? wood(x, y, z) * 0.5 + (Math.cos((Math.abs(x) > Math.abs(y - 29) * 1.07 ? y : x) * 0.9) > 0.72 ? -0.9 : 0) : 0) },
  { form: flip(join(egg([28, 55, 6], [3.4, 3.4, 2]), egg([28, 3, 6], [3.4, 3.4, 2]))), colors: GOLD, base: 3, seam: 1 },
];
const innerDoor = () => [
  { form: cut(box([0, 33, 1], [21, 34, 2.6], 0.8), box([0, 30, 3], [17, 32, 6])), colors: OAK, base: 2.7, paint: post },
  { form: box([0, 31, 0.8], [17, 31, 1.4]), colors: ROOF, base: 2, seam: 1, paint: wood },
  panels([[-8, 46, 6.2, 11.4], [8, 46, 6.2, 11.4], [-8, 17, 6.2, 12.6], [8, 17, 6.2, 12.6]], 2.4, ROOF, 2.5),
  knobs([[13.6, 31.4]], 5, 1.8),
];
const jar = (x, colors, tall) => [
  { form: join(cone([x, 11.2, 5], tall, 4, 4.2), cone([x, 11.2 + tall, 5], 1.4, 4, 3)), colors, base: 2.8, seam: 1, paint: (px, y, z, n) => (n[2] > 0.5 && Math.abs(px - x) < 2.6 && Math.abs(y - 11.2 - tall * 0.45) < 2 ? { colors: CREAM, by: 1 } : px < x - 1.6 && y > 13 ? 0.8 : 0) },
  { form: (px, y, z) => { const r = Math.hypot(px - x, z - 5); const fold = Math.sin(Math.atan2(z - 5, px - x) * 7) * 0.5; return Math.max(r - 4.6 - fold, Math.abs(y - 13.6 - tall) - 1.5) * 0.8; }, colors: colors === RED ? CREAM : RED, base: 3, seam: 1, paint: (px, y, z) => ((Math.floor((px + 40) / 1.6) + Math.floor((z + 40) / 1.6)) % 2 ? 0.8 : -0.5) },
];
const jamShelf = () => [
  { form: flip(join(stick([19, 0, 1], [19, 8, 1], 1.4), stick([19, 1.4, 1], [19, 8, 9], 1.4))), colors: OAK, base: 2.4, paint: post },
  { form: box([0, 9.6, 5], [28, 1.6, 6.6], 0.8), colors: OAK, base: 2.8, seam: 1, paint: wood },
  ...[[-22, RED, 8], [-11.4, GOLD, 9], [0, VIOLET, 7.4], [11.4, PINK, 9], [22, GREEN, 8]].flatMap(([x, colors, tall]) => jar(x, colors, tall)),
];

// ── Posé par terre ou sur une table ──────────────────────────────────────────
/** Les tiroirs sont restés ouverts, et tout dépasse. */
const openDresser = () => {
  const [, chest, plinth, , , top, mat, vase, leaves, ...rest] = dresser(OAK, DARK)();
  const drawer = (y, h, z) => [
    { form: cut(box([0, y, 9 + z / 2], [18, h, z], 0.8), box([0, y + 3, 9 + z / 2], [16, h + 1, z - 2])), colors: OAK, base: 2.1, seam: 1, paint: wood },
    { form: box([0, y - 0.4, 9 + z * 1.5], [19.4, h + 0.4, 1.4], 0.9), colors: OAK, base: 2.8, seam: 1, paint: wood },
    knobs([[-9, y - 0.4], [9, y - 0.4]], 11.4 + z * 1.5),
  ];
  const cloth = (x, y, z, colors, a = 0, r = [6, 3, 3.6]) => ({ form: (px, py, pz) => turn(egg([x, y, z], r), a, [0, 1], [x, y, z])(px, py, pz) - Math.sin(px * 1.1 + pz) * 0.5, colors, base: 2.9, seam: 1, paint: (px, py, pz) => (Math.floor(px * 0.4 + pz * 0.3 + 40) % 2 ? -0.7 : 0.4) });
  return [
    feet(17, 7, 5), chest, plinth, top, mat, vase, leaves, ...rest,
    { form: join(box([0, 25.4, 9.6], [18, 4, 1.4]), box([0, 13, 9.6], [18, 5.4, 1.4])), colors: DARK, base: 0.4, seam: 1 },
    ...drawer(24.6, 3.6, 5), ...drawer(12, 5, 8),
    cloth(-9, 28, 14, RED, 0.3), cloth(5, 28.4, 13.4, BLUE, -0.2), cloth(-7, 18, 20, GOLD, -0.3, [7, 3.4, 4]), cloth(7, 18.4, 20.6, VIOLET, 0.24, [6.4, 3.4, 4]),
    // Une manche pend devant.
    { form: join(stick([12, 17.6, 25], [14, 12, 26.6], 2.4, 2.2), stick([14, 12, 26.6], [13, 5.4, 26.2], 2.2, 2.6)), colors: VIOLET, base: 2.8, seam: 1, paint: (x, y) => (y < 7 ? { colors: CREAM, by: 0.4 } : 0) },
  ];
};
/** La table de la cuisine, sous sa nappe à carreaux. */
const table = () => [
  { form: flip(join(stick([34, 0, 9], [33, 20, 8], 2, 2.2), stick([34, 0, -9], [33, 20, -8], 2, 2.2))), colors: OAK, base: 2.4, paint: post },
  {
    form: (x, y, z) => Math.max(Math.abs(x) - 38 - Math.sin(z * 0.7) * (25 - y) * 0.09, Math.abs(z) - 12.6 - Math.sin(x * 0.52) * (25 - y) * 0.13, y - 25, 12.6 + Math.sin(x * 0.52) * 0.7 - y) * 0.8,
    colors: CREAM, base: 2.6, seam: 1,
    paint: (x, y, z, n) => {
      const [a, b] = [Math.floor((x + 200) / 4) % 2, Math.floor(((n[1] > 0.6 ? z : y) + 200) / 4) % 2];
      const fold = n[1] > 0.6 ? 0 : Math.sin(x * 0.52) * 0.9;
      return a && b ? { colors: RED, by: 0.5 + fold } : a || b ? { colors: PINK, by: 1.3 + fold } : 0.8 + fold;
    },
  },
];
/** Un gâteau à deux étages, dont il manque déjà la moitié. */
const cake = () => {
  const slice = (form) => cut(form, (x, y, z) => Math.max(-(x - 1.5), -(z + x * 0.24 + 0.5)));
  const crumb = (x, y, z, n, y0, tall) => {
    const isInside = Math.abs(n[1]) < 0.6 && Math.hypot(x, z) < 12.4 * (y0 > 9 ? 0.62 : 1);
    if (!isInside) return Math.sin(Math.atan2(z, x) * 12) * 1.2 + (y0 + tall - y) * 0.7 < 2.4 ? { colors: PINK, by: 1 } : 0;
    const k = (y - y0) / tall;
    return Math.abs(k - 0.5) < 0.12 ? { colors: RED, by: 0.6 } : { colors: CREPE, by: 0.8 + grain(x, y, z, 1.6, 6) };
  };
  const strawberry = (x, y, z) => [
    { form: egg([x, y + 1.6, z], [2, 2.5, 2]), colors: RED, base: 2.9, seam: 1, paint: (px, py) => ((Math.round(px * 1.4) + Math.round(py * 1.4)) % 3 === 0 ? 1.2 : 0) },
    { form: cone([x, y + 3.6, z], 0.8, 1.7, 0.6), colors: GREEN, base: 3, seam: 0.6 },
  ];
  return [
    { form: join(cone([0, 0, 0], 1.2, 7, 7), cone([0, 1.2, 0], 1.6, 15, 18)), colors: BLUE, base: 3.2, paint: (x, y, z, n) => (n[1] > 0.6 && Math.abs(Math.hypot(x, z) - 15.4) < 0.9 ? { colors: GOLD, by: 0.8 } : 0.6) },
    { form: slice(cone([0, 2.8, 0], 8, 13, 13)), colors: CREAM, base: 2.6, seam: 1, paint: (x, y, z, n) => crumb(x, y, z, n, 2.8, 8) },
    { form: slice(cone([0, 10.8, 0], 7, 8, 8)), colors: CREAM, base: 2.8, seam: 1, paint: (x, y, z, n) => crumb(x, y, z, n, 10.8, 7) },
    ...[[-10, 10.8, 3], [-9.4, 10.8, -5], [-3, 10.8, 9.8], [-5.2, 17.8, 1.8], [-1, 17.8, -5]].flatMap((one) => strawberry(...one)),
    { form: stick([-2, 17.8, 1], [-2, 25, 1], 1.1), colors: BLUE, base: 3, seam: 1, paint: (x, y) => (Math.floor(y + x) % 3 === 0 ? { colors: CREAM, by: 1 } : 0) },
    { form: join(ball([-2, 27, 1], 1.6), stick([-2, 27.4, 1], [-2, 30.4, 1], 1.2, 0.3)), colors: FLAME, base: 4.4, seam: 0.6 },
    // Quelques miettes, et une part servie.
    { form: join(ball([9, 3.2, 4], 0.9), ball([12, 3.2, 1], 0.7), ball([7, 3.2, 8], 0.8)), colors: CREPE, base: 3.4, seam: 0.6 },
  ];
};
const vacuum = () => [
  // Le corps, tout rond, ses roues, et le tuyau qui serpente jusqu'à la brosse.
  { form: join(egg([-12, 9.6, 0], [12, 8.6, 10])), colors: RED, base: 2.7, paint: (x, y, z, n) => (y < 6 ? { colors: IRON, by: 0.2 } : Math.abs(y - 7) < 0.9 ? { colors: CREAM, by: 1 } : n[1] > 0.5 && Math.hypot((x + 15) / 1.5, z) < 3 ? { colors: CREAM, by: 1.4 } : 0) },
  { form: join(cone([-12, 17, 0], 2.4, 4, 3.2)), colors: IRON, base: 2.8, seam: 1 },
  { form: join(...[[-20, 7], [-5, 8.4]].map(([x, z]) => (px, y, pz) => Math.max(Math.hypot(px - x, y - 3.4) - 3.4, Math.abs(pz - z) - 1.4))), colors: IRON, base: 2.2, seam: 1, paint: (x, y, z, n) => (n[2] > 0.6 && (Math.hypot(x + 20, y - 3.4) < 1.4 || Math.hypot(x + 5, y - 3.4) < 1.4) ? { colors: CREAM, by: 0.6 } : 0) },
  { form: join(...at(9, (i) => { const [a, b] = [i / 9, (i + 1) / 9]; const p = (t) => [-4 + t * 23, 9 + Math.sin(t * Math.PI) * 20 + t * 14, 4 - t * 4]; return stick(p(a), p(b), 1.8); })), colors: STEEL, base: 2.4, seam: 1, paint: (x, y) => (Math.sin((x * 0.8 + y) * 2) > 0.2 ? 0.9 : -0.8) },
  { form: stick([18, 24, 0], [25, 3, 6], 1.6, 1.8), colors: STEEL, base: 3, seam: 1 },
  { form: stick([18.6, 25, -0.6], [21, 18, 1.6], 2.4), colors: RED, base: 2.8, seam: 1 },
  { form: box([25.4, 2, 7.4], [8, 1.9, 3.4], 1.2), colors: IRON, base: 2.8, seam: 1, paint: (x, y, z, n) => (n[1] > 0.6 && Math.abs(z - 7.4) < 1 ? { colors: RED, by: 0.6 } : 0) },
];
const sock = (colors, trim) => () => [
  { form: (x, y, z) => join(stick([-3.4, 2, -6], [-3, 2, 2.4], 2.9, 3), stick([-3, 2, 2.4], [5, 2, 4.4], 3.1, 2.7))(x, y, z) + valueNoise(x / 2, z / 2, 4) * 0.5, colors, base: 2.8, paint: (x, y, z) => (z < -5.4 ? { colors: trim, by: 0.8 } : x > 4.4 ? { colors: trim, by: 0.2 } : Math.hypot(x + 4.4, z - 4.4) < 2.3 ? { colors: trim, by: 0 } : z < 0.4 && Math.abs(((z + 40) % 3.2) - 1.6) < 0.7 ? { colors: trim, by: 0.6 } : 0) },
];
const key = () => [
  { form: torus([-6, 1.4, 0], 3.6, 1.2), colors: GOLD, base: 3 },
  { form: join(stick([-2.4, 1.4, 0], [8, 1.4, 0], 1.1), box([5, 1.2, 2], [0.9, 0.9, 2], 0.3), box([8, 1.2, 2.2], [0.9, 0.9, 2.4], 0.3), ball([-1.6, 1.4, 0], 1.6)), colors: GOLD, base: 3.2, seam: 0.8 },
];

// ── Chez papi, à la maison de retraite ───────────────────────────────────────
const CUP = (x, y, z, colors = CREAM) => [
  { form: cone([x, y, z], 0.8, 3.6, 4), colors, base: 2.8, seam: 1 },
  { form: join(cone([x, y + 0.8, z], 3.6, 1.8, 2.7), hoop([x + 3.2, y + 2.8, z], 1.3, 0.5)), colors, base: 3, seam: 1, paint: (px, py, pz, n) => (n[1] > 0.6 && Math.hypot(px - x, pz - z) < 2 ? { colors: DARK, by: 1 } : 0) },
];
/** Une carte à jouer, retournée ou non. */
const card = (x, y, z, a, face) => ({
  form: turn(box([x, y, z], [2.5, 0.35, 3.5], 0.3), a, [0, 2], [x, y, z]), colors: CREAM, base: 3.3, seam: 0.5,
  paint: (px, py, pz, n) => {
    if (n[1] < 0.6) return 0;
    const [c, s] = [Math.cos(a), Math.sin(a)];
    const [u, v] = [(px - x) * c + (pz - z) * s, (pz - z) * c - (px - x) * s];
    return face ? (Math.abs(u) + Math.abs(v) * 0.8 < 1.7 ? face : 1) : Math.max(Math.abs(u) - 1.7, Math.abs(v) - 2.6) < 0 ? (Math.floor(u + v + 40) % 2 ? '#3f6cc0' : '#6f9fe4') : 1;
  },
});
const cardTable = () => [
  { form: join(cone([0, 0, 0], 3, 13, 9), cone([0, 3, 0], 17, 3.6, 3), torus([0, 10, 0], 3.2, 1.4)), colors: OAK, base: 2.5, paint: post },
  { form: cone([0, 20, 0], 2.8, 27), colors: OAK, base: 2.4, seam: 1, paint: (x, y, z, n) => (n[1] > 0.6 ? (Math.hypot(x, z) < 23.4 ? { colors: FELT, by: grain(x, z, 0, 1.4, 3) * 0.7 } : 0.4 + wood(x, y, z)) : 0) },
  // La main de papi, étalée ; celle de Lucette, bien cachée ; la pioche au milieu, et l'as qui dépasse.
  ...at(5, (i) => card(-15 + i * 1.5, 23.2 + i * 0.36, 4 + Math.abs(i - 2) * 0.8 + i * 0.9, 0.5 - i * 0.24, i % 2 ? '#2b2540' : '#c8323a')),
  ...at(4, (i) => card(13 + i * 1.3, 23.2 + i * 0.36, -3 - i * 0.4, -0.3 - i * 0.2, null)),
  ...at(4, (i) => card(0.4, 23.2 + i * 0.5, -5, 0.08, null)),
  card(2.4, 23.4, 8, -0.36, '#c8323a'), card(7.6, 23.6, 7.4, 0.2, '#2b2540'),
  ...CUP(-9, 22.8, -12), ...CUP(12, 22.8, 14, PINK),
];
const trolley = () => [
  // Quatre roulettes, deux plateaux, une poignée pour pousser.
  { form: join(...[-19, 19].flatMap((x) => [-7, 8].map((z) => (px, y, pz) => Math.max(Math.hypot(px - x, y - 2.6) - 2.6, Math.abs(pz - z) - 1.1)))), colors: IRON, base: 2.4, seam: 1, paint: (x, y, z, n) => (n[2] > 0.6 && Math.hypot(Math.abs(x) - 19, y - 2.6) < 1 ? { colors: CREAM, by: 0.4 } : 0) },
  { form: join(...[-19, 19].flatMap((x) => [-7, 8].map((z) => stick([x, 5, z], [x, 34, z], 1.2)))), colors: GOLD, base: 2.6, seam: 1 },
  { form: join(stick([19, 34, -7], [26, 38, -7], 1.2), stick([19, 34, 8], [26, 38, 8], 1.2), stick([26, 38, -7], [26, 38, 8], 1.6)), colors: GOLD, base: 2.8, seam: 1 },
  { form: join(box([0, 9, 0.5], [21.4, 1.3, 9.6], 0.8), box([0, 27.6, 0.5], [21.4, 1.3, 9.6], 0.8)), colors: OAK, base: 2.8, seam: 1, paint: wood },
  // Un napperon qui retombe devant.
  { form: (x, y, z) => Math.max(Math.abs(x) - 17, Math.abs(z - 10.4) - 0.6, 24.4 - Math.abs(Math.sin(x * 0.55)) * 2.2 - y, y - 29.6) * 0.8, colors: CREAM, base: 2.8, seam: 1, paint: (x, y) => (Math.abs(y - 26.6) < 0.7 ? { colors: PINK, by: 0.8 } : 0) },
  { form: box([0, 29.2, 0.5], [17, 0.5, 9.8], 0.3), colors: CREAM, base: 2.9, seam: 0.8 },
  // En haut : la théière, une tasse, et les petits gâteaux.
  { form: join(egg([-9, 34.6, 1], [6, 5, 5.4]), stick([-4, 34, 3], [0.8, 38.6, 5], 1.4, 0.9), hoop([-15, 35, 1], 2.8, 0.8), cone([-9, 39, 1], 1.4, 3, 1.6), ball([-9, 41.2, 1], 1.2)), colors: BLUE, base: 2.9, seam: 1, paint: (x, y, z) => (Math.hypot(x + 9, y - 34) < 2.2 && z > 4 ? { colors: CREAM, by: 1 } : Math.abs(y - 38.6) < 0.6 ? { colors: GOLD, by: 0.6 } : 0) },
  ...CUP(4, 29.6, 5.6),
  { form: join(cone([12, 29.6, 0], 1, 5, 6.4)), colors: PINK, base: 3, seam: 1 },
  ...[[9.4, 1.6, RED], [14.4, 1.8, GREEN], [12, -2, GOLD]].flatMap(([x, z, colors]) => [{ form: egg([x, 31.9, z], [2.4, 1.3, 2.3]), colors: CREPE, base: 2.8, seam: 0.8 }, { form: egg([x, 33.4, z], [2.1, 1.4, 2]), colors, base: 3, seam: 0.6 }]),
  { form: ball([12, 34.8, 0.4], 1.3), colors: RED, base: 3.2, seam: 0.6 },
  // En bas : une pile d'assiettes et une boîte à biscuits.
  ...at(4, (i) => ({ form: cone([-9, 10.4 + i * 1.5, 1], 1.1, 4.4, 6.2), colors: i % 2 ? CREAM : BLUE, base: 3, seam: 0.8 })),
  { form: join(cone([9, 10.4, 1], 8, 5.4, 5.8), cone([9, 18.4, 1], 1.8, 6, 5)), colors: TEAL, base: 2.7, seam: 1, paint: (x, y, z, n) => (n[2] > 0.4 && Math.hypot(x - 9, y - 14.4) < 2.4 ? { colors: CREAM, by: 1 } : 0) },
];
const pancakes = () => [
  { form: join(cone([0, 0, 0], 1, 7, 7), cone([0, 1, 0], 1.4, 13, 15)), colors: BLUE, base: 3.4, paint: (x, y, z, n) => (n[1] > 0.6 && Math.abs(Math.hypot(x, z) - 13) < 0.8 ? { colors: BLUE, by: -1.6 } : 1) },
  ...at(7, (i) => ({ form: (x, y, z) => Math.max(Math.hypot(x - Math.sin(i * 2.4) * 0.9, z - Math.cos(i * 1.9) * 0.7) - 11.6 + (i % 3) * 0.6, Math.abs(y - 3.1 - i * 1.36 + Math.hypot(x, z) * 0.05) - 0.6) * 0.86, colors: CREPE, base: 2.4, seam: 0.8, paint: (x, y, z, n) => (n[1] > 0.6 ? grain(x, z, i, 2.6, 8 + i) * 2.2 - (Math.hypot(x, z) > 9.6 ? 0.9 : 0) : -0.4) })),
  // Une noix de beurre, et la confiture qui coule.
  { form: (x, y, z) => { const a = Math.atan2(z, x); return Math.max(Math.hypot(x + 1, z - 1) - 5.4 - Math.sin(a * 3) * 1.8, Math.abs(y - 12.4) - 0.7) * 0.7; }, colors: RED, base: 2.9, seam: 0.6 },
  { form: turn(box([-1, 14, 0.6], [2.3, 1.2, 1.9], 0.5), 0.4, [0, 2], [-1, 14, 0.6]), colors: GOLD, base: 4, seam: 0.8 },
];
/** Le trou d'Évoli : de la terre fraîche partout, et deux tulipes les racines en l'air. */
const dugHole = () => {
  const tulip = (x, z, lean, colors) => [
    { form: stick([x, 4, z], [x + lean, 6.4, z + 5], 0.9, 0.7), colors: GREEN, base: 2.8, seam: 0.8 },
    { form: join(egg([x + lean * 0.4 - 2, 5, z + 3], [2.6, 0.9, 1.4]), egg([x - lean * 0.2, 4.6, z + 1], [2.2, 0.9, 1.6])), colors: GREEN, base: 3, seam: 0.8 },
    { form: egg([x + lean * 1.6, 6.6, z + 7], [2.6, 2.3, 3]), colors, base: 3, seam: 1 },
  ];
  return [
    { form: (x, y, z) => torus([0, 0, 0], 14, 4.4)(x, y * 1.1, z * 1.1) + valueNoise(x / 3, z / 3, 2) * 1.7, colors: EARTH, base: 2.3, paint: (x, y, z) => (valueNoise(x / 1.4, z / 1.4, 5) > 0.5 ? -0.9 : 0) },
    { form: cone([0, 0, 0], 0.4, 11.4), colors: EARTH, base: 0.4, paint: (x, y, z) => (z < -1 ? -1.4 : z > 5 ? 0.6 : 0) },
    { form: join(...[[19, 4, 2.6], [22, -2, 1.8], [-19, 5, 2.2], [17, 9, 1.7], [-15, 11, 1.8]].map(([x, z, r]) => ball([x, r * 0.4, z], r))), colors: EARTH, base: 2.6, seam: 0.8 },
    ...tulip(-15, -4, -4, PINK), ...tulip(14, 2, 5, GOLD),
  ];
};
/** Une léchouille d'Évoli, séchée sur le papier. */
const lick = () => {
  const image = new Raster(58, 30);
  for (let y = 0; y < 30; y++)
    for (let x = 0; x < 58; x++) {
      const [u, v] = [(x - 28.5) / 25, (y - 15) / 10.5];
      const d = Math.hypot(u, v) + (valueNoise(x / 7, y / 6, 12) - 0.5) * 0.34 + u * 0.06;
      if (d > 0.98) continue;
      image.set(x, y, d > 0.9 ? '#8d683c88' : d > 0.8 ? '#a77f4c5e' : d > 0.5 && valueNoise(x / 4, y / 4, 5) > 0.62 ? '#b48c5848' : '#b48c5832');
    }
  // Deux gouttes, à côté.
  for (const [cx, cy, r] of [[53, 24, 2.6], [5, 6, 1.8]]) for (let y = -4; y <= 4; y++) for (let x = -4; x <= 4; x++) if (Math.hypot(x, y) < r) image.set(cx + x, cy + y, Math.hypot(x, y) > r - 1.1 ? '#8d683c80' : '#b48c5838');
  return image;
};

// ── Le compartiment du train ─────────────────────────────────────────────────
const TRAIN = { width: 176, height: 124 };
const compartment = () => {
  const pane = [0, 80, -11];
  const rail = 122;
  return [
    { form: cut(box([0, 74, -13], [98, 78, 2]), box(pane, [62, 27, 9], 9)), colors: OAK, base: 2.9, paint: (x, y, z, n) => (n[2] < 0.6 ? 0 : (y < 46 ? -1.2 : 0) + (Math.abs((x + 200) % 14) < 0.9 ? -1.3 : Math.abs((x + 199) % 14) < 0.9 ? 0.7 : wood(x * 0.4, y, z) * 0.8)) },
    { form: cut(box(pane, [65.6, 30.6, 4.4], 10), box(pane, [61.4, 26.4, 12], 8)), colors: GOLD, base: 2.5, seam: 1 },
    { form: box([0, 49.4, -7], [70, 1.8, 5], 0.8), colors: DARK, base: 2.8, seam: 1, paint: wood },
    // Les rideaux, retenus par une embrasse.
    { form: flip((x, y, z) => { const t = clamp((y - 52) / 60, 0, 1); const tie = Math.exp(-((y - 72) ** 2) / 90); const inner = 57 - t * 11 + tie * 5; const fold = Math.sin(x * 1.3) * 1.4; return Math.max(Math.abs(z + 4 - fold) - 1.2, inner - x, x - 72 + tie * 2, 51 + Math.sin(x * 1.3) * 0.6 - y, y - 112) * 0.55; }), colors: RED, base: 3.2, seam: 1, paint: (x, y) => { const f = Math.sin(Math.abs(x) * 1.3); return y < 54 ? { colors: GOLD, by: f * 0.7 } : f * 1.1; } },
    { form: flip(box([65.4, 72, -3], [6, 1.5, 2.6], 1)), colors: GOLD, base: 2.9, seam: 1 },
    { form: join(stick([-76, 113, -4], [76, 113, -4], 1.7), flip(ball([77, 113, -4], 2.8))), colors: GOLD, base: 2.8, seam: 1 },
    // Le filet à bagages, une valise dessus.
    { form: join(stick([-98, rail, 4], [98, rail, 4], 1.5), ...at(9, (i) => stick([-84 + i * 21, rail, 4], [-84 + i * 21, rail - 6, -10], 1.1))), colors: GOLD, base: 2.7, seam: 1 },
    // La banquette : un dossier capitonné, une assise bien rebondie.
    { form: box([0, 31, -4], [96, 14, 5], 4), colors: VELVET, base: 2.4, seam: 1, paint: (x, y, z, n) => { if (n[2] < 0.3) return 0.6; const [u, v] = [(((x + 200) % 16) - 8) / 8, (((y - 18) % 13) - 6.5) / 6.5]; return Math.hypot(u * 8, v * 6.5) < 1.3 ? { colors: GOLD, by: 0.8 } : -Math.max(0, 1 - Math.abs(Math.abs(u) + Math.abs(v) - 1) * 6) * 1.2 + 0.5 - v * 0.2; } },
    { form: stick([-98, 45.6, -4], [98, 45.6, -4], 2.6), colors: OAK, base: 2.7, seam: 1, paint: (x, y, z) => wood(x, y, z) },
    { form: box([0, 13, 9], [96, 5.4, 12], 4.4), colors: VELVET, base: 2.7, seam: 1, paint: (x, y, z, n) => (Math.abs((x + 200) % 48) < 1 ? -1.6 : grain(x, y, z, 2, 6) * 0.6 + (n[1] > 0.6 ? 0.3 : 0)) },
    { form: box([0, 4, 6], [96, 5, 11], 0.8), colors: DARK, base: 2.4, seam: 1, paint: wood },
  ];
};
const train = () => carve(TRAIN.width, TRAIN.height, compartment(), { cx: TRAIN.width / 2, foot: TRAIN.height - 4, plunge: 0.36, punch: 0.6, reach: 180 });

const MADE = [
  { id: 'fenetre', parts: () => casement(true), ...WALL }, { id: 'cadre', parts: portraitFrame, ...WALL },
  // Le mur de papi : quatre cadres, et ce qui les remplit un par un.
  ...[['vide', DARK, ART.blank], ['marill', OAK, ART.glade], ['bulbizarre', OAK, ART.shore], ['pikachu', OAK, ART.wheel], ['roucool', OAK, ART.chalet]].map(([id, colors, art]) => ({ id: `ami_${id}`, parts: frame(40, 38, colors, art), ...WALL })),
  { id: 'porte', parts: innerDoor, ...WALL }, { id: 'confitures', parts: jamShelf, ...WALL },
  { id: 'commode_ouverte', parts: openDresser }, { id: 'table', parts: table }, { id: 'gateau', parts: cake, view: LOW }, { id: 'aspirateur', parts: vacuum, view: LOW },
  { id: 'chaussette', parts: sock(RED, CREAM) }, { id: 'chaussette_bleue', parts: sock(BLUE, CREAM) }, { id: 'cle', parts: key },
  { id: 'cartes', parts: cardTable }, { id: 'chariot', parts: trolley, view: LOW }, { id: 'crepes', parts: pancakes, view: LOW }, { id: 'trou', parts: dugHole },
].map((one) => ({ ...one, made: build(one) }));

/** Dans public/assets/photos/, et l'ombre de ce qui se pose par terre. */
export const SNAPSHOTS = { ...Object.assign({}, ...MADE.map(({ id, made }) => made.images(id))), train, lechouille: lick };
export const SNAPSHOT_SHADOWS = Object.assign({}, ...MADE.filter(({ hung }) => !hung).map(({ id, made }) => made.shadows(id)));
