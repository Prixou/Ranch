// L'aire de jeu du ranch, bricolée avec ce qui restait du chantier : des planches, une corde, un vieux pneu, un demi-tonneau et de la paille.
// Avec elle, les jeux de la boutique qui bougent pour de vrai : la bascule et le bac à sable.
import { TAU, clamp, lerp, valueNoise } from './kit.mjs';
import { TURF, ramp } from './art.mjs';
import { hash } from './build.mjs';
import { BLUE, CREAM, DARK, GOLD, GREEN, IRON, OAK, RED, TEAL, blades, blossoms, flip, grain, post, wood } from './gifts.mjs';
import { ball, both, box, cone, cut, egg, join, poseAt, stick, torus, turn } from './solid.mjs';

const PINE = ramp('#5b3326 #96592f #c4853f #e0aa5a #f0c778 #fbdf9d #fff3cc');
const STRAW = ramp('#6a3f1a #9c6a24 #c8942f #e4b444 #f5cf68 #ffe795 #fff6cf');
const RUBBER = ramp('#14121d #242231 #37354a #524f6a #77758f #a6a5b9 #d8d8e2');
const WATER = ramp('#1c4f8f #2a71b4 #3f95d0 #62b6e4 #92d6f2 #c9effb #ffffff');
const SAND = ramp('#8d5d3a #b8844f #d9ab6b #edc888 #f8dda6 #fdeec8 #fffbea');
const ROPE = ramp('#4a3226 #7d5f43 #a98b5f #cdb181 #e6d0a3 #f6e8c6 #fffaea');
const FOAM = ramp('#7fa9cf #a9cbe6 #cfe5f4 #e6f3fb #f6fbfe #ffffff #ffffff');
const at = (n, make) => Array.from({ length: n }, (_, i) => make(i));
const tuft = (list) => ({ ...blades(list), colors: TURF });

/** Une ligature : trois tours de corde autour d'un assemblage. */
const lash = ([x, y, z], r = 2.4) => ({ form: join(torus([x, y - 1.5, z], r, 0.8), torus([x, y, z], r + 0.2, 0.8), torus([x, y + 1.5, z], r, 0.8)), colors: ROPE, base: 2.6, seam: 1, paint: (px, py) => (Math.floor(py * 1.4 + px * 0.6) % 2 ? -0.9 : 0.4) });
/** Un bout de rondin scié : ses cernes. */
const rings = (d, r) => (d < 1.1 ? { colors: OAK, by: -0.6 } : Math.floor(d * 1.1) % 2 ? { colors: PINE, by: 0.4 } : { colors: PINE, by: d > r - 1.2 ? -1.4 : -0.3 });

// ── Le toboggan de planches ──────────────────────────────────────────────────
/** Hauteur de la glissière, de la plateforme jusqu'à l'herbe. */
export const chute = (x) => 34 / (1 + Math.exp((x - 5) / 6.6)) + 2.4;
const slideParts = () => {
  const DEEP = 13;
  const nail = (x, z, step = 13) => Math.hypot(((x + 91) % step) - step / 2, Math.abs(Math.abs(z) - 5.6) - 3.1) < 0.8;
  return [
    { form: join(...[-DEEP, DEEP].flatMap((z) => [stick([-42, 0, z], [-22, 47, z], 2.1, 1.7), stick([-9, 0, z], [-12.6, 47, z], 2.1, 1.7)])), colors: OAK, base: 2.3, paint: post },
    { form: join(...at(5, (i) => box([-38.6 + i * 3.1, 6 + i * 7, 0], [3.4, 1.1, DEEP + 2.4], 0.4))), colors: PINE, base: 2.4, seam: 1, paint: (x, y, z, n) => (Math.abs(Math.abs(z) - DEEP) < 0.9 && n[1] > 0.6 ? { colors: IRON, by: 0.6 } : wood(z, y, x) + (n[1] > 0.6 ? 0.4 : -0.6)) },
    // La glissière : trois planches cirées, clouées bord à bord.
    { form: (x, y, z) => Math.max(Math.abs(y - chute(x)) - 1.3, Math.abs(z) - DEEP, -23 - x, x - 36) * 0.6, colors: PINE, base: 2.5, seam: 1, paint: (x, y, z) => (Math.abs(Math.abs(z) - 4.4) < 0.55 ? -1.8 : nail(x, z) ? { colors: IRON, by: 0.4 } : wood(x, y, z) + (Math.abs(z) < 3.2 ? 0.7 : 0.2) + (x > 2 && x < 9 ? 0.5 : 0)) },
    // Les rebords, en deux longueurs dépareillées : la seconde vient d'une planche repeinte.
    { form: (x, y, z) => Math.max(Math.abs(Math.abs(z) - DEEP - 0.4) - 1.5, Math.abs(y - chute(x) - 2.8) - 4.2, -23 - x, x - 34) * 0.6, colors: OAK, base: 2.7, seam: 1, paint: (x, y, z, n) => (Math.abs(x - 11) < 0.6 ? -2 : Math.hypot(Math.min(Math.abs(x - 8), Math.abs(x - 14), Math.abs(x + 18), Math.abs(x - 30)), y - chute(x) - 3) < 1 && n[2] > 0.3 ? { colors: IRON, by: 1 } : x > 11 ? { colors: TEAL, by: wood(x, y, z) * 0.7 + (grain(x, y, z, 3.4, 8) > 0.62 ? -1 : 0) } : wood(x, y, z)) },
    { form: join(stick([15, 0, -10], [13, chute(13) - 1, -10], 1.8), stick([15, 0, 10], [13, chute(13) - 1, 10], 1.8)), colors: OAK, base: 2.2, seam: 1, paint: post },
    // La rambarde de la plateforme, et un fanion taillé dans la bâche du chantier.
    { form: join(stick([-22, 47, -DEEP], [-22, 47, DEEP], 1.4), stick([-24, 46, DEEP], [-11, 46, DEEP], 1.4), stick([-24, 46, -DEEP], [-11, 46, -DEEP], 1.4)), colors: PINE, base: 2.8, seam: 1, paint: wood },
    lash([-22.4, 44.6, DEEP], 2), lash([-12.6, 44.6, DEEP], 2),
    { form: stick([-22, 45, -DEEP], [-22, 72, -DEEP], 1.2, 1), colors: PINE, base: 2.8, seam: 1 },
    { form: (x, y, z) => Math.max(Math.abs(y - 65 + (x + 22) * 0.08) - 6.4 * clamp(1 - (x + 21) / 21, 0, 1), -21 - x, x + 2, Math.abs(z + DEEP + Math.sin((x + 22) * 0.42) * 1.5) - 0.8) * 0.7, colors: BLUE, base: 2.6, seam: 1, paint: (x) => Math.sin((x + 22) * 0.42 + 1) * 0.9 },
    // De la paille à l'arrivée.
    { form: (x, y, z) => egg([39, 0, 2], [11, 3.6, 13])(x, y, z) - valueNoise(x / 2, z / 2, 5) * 1.3, colors: STRAW, base: 2.6, seam: 1, paint: (x, y, z) => (hash(Math.floor(x * 0.8 + z * 0.5), Math.floor(z * 0.4), 3) > 0.7 ? 1.1 : valueNoise(x / 1.6, z / 3, 7) * 1.4 - 0.9) },
    { form: join(stick([31, 2, 11], [40, 3.4, 16], 0.7, 0.3), stick([44, 2, 9], [53, 1, 13], 0.7, 0.3), stick([45, 3, -4], [53, 2.6, -7], 0.7, 0.3), stick([37, 4, 3], [33, 8, 6], 0.7, 0.3)), colors: STRAW, base: 3.4, seam: 0.8 },
    tuft([[-45, 14, -1], [-10, 17, 0], [10, 14, 1]]),
    ...blossoms([[-32, 3, 18, GOLD, 1.7], [-27, 2.6, 19.6, CREAM, 1.6]]),
  ];
};

// ── La balançoire en pneu ────────────────────────────────────────────────────
export const TYRE = { poses: 7, reach: 0.42, beam: 66, seat: 15 };
const tyreParts = (frame) => {
  const { poses, reach, beam, seat } = TYRE;
  const angle = reach * poseAt(frame, poses);
  const swing = (form) => turn(form, angle, [0, 1], [0, beam, 0]);
  const knot = seat + 25;
  return [
    { form: flip(join(stick([48, 0, 17], [39, beam + 3, 1.4], 2.7, 2), stick([48, 0, -17], [39, beam + 3, -1.4], 2.7, 2), stick([45, 21, 12], [45, 21, -12], 1.7))), colors: OAK, base: 2.4, paint: post },
    { form: stick([-47, beam, 0], [47, beam, 0], 3), colors: OAK, base: 2.8, seam: 1, paint: (x, y, z, n) => (Math.abs(n[0]) > 0.7 ? rings(Math.hypot(y - beam, z), 3) : wood(x, y, z)) },
    lash([-39.2, beam - 3.4, 1.4], 2.9), lash([39.2, beam - 3.4, 1.4], 2.9),
    { form: join(box([0, beam, 0], [3.4, 3.8, 3.8], 1.6)), colors: ROPE, base: 2.6, seam: 1, paint: (x) => (Math.floor((x + 40) * 0.75) % 2 ? -0.9 : 0.4) },
    { form: swing(join(stick([0, beam - 2, 0], [0, knot, 0], 1.3), ball([0, knot, 0], 2.7), stick([0, knot, 0], [-13, seat + 3, -2], 1), stick([0, knot, 0], [13, seat + 3, -2], 1), stick([0, knot, 0], [0, seat + 3, -14], 1))), colors: ROPE, base: 2.6, seam: 1, paint: (x, y) => (Math.floor(y * 0.8 + x * 0.3) % 2 ? -0.7 : 0.4) },
    // Le pneu, ses crampons, et la bande que l'on a repeinte.
    { form: swing((x, y, z) => { const a = Math.atan2(z, x); const d = Math.hypot(x, z); return torus([0, seat, 0], 14.6, 5.6)(x, y, z) + (d > 17 && Math.cos(a * 22) > 0.35 ? 0.9 : 0); }), colors: RUBBER, base: 2.3, seam: 1, paint: (x, y, z) => { const [u, v] = [x * Math.cos(angle) + (y - beam) * Math.sin(angle), (y - beam) * Math.cos(angle) - x * Math.sin(angle)]; const d = Math.hypot(u, z); return v + beam > seat + 1 && Math.abs(d - 14.4) < 1.7 ? { colors: CREAM, by: 0.4 } : d > 17 && Math.cos(Math.atan2(z, u) * 22) > 0.35 ? -0.8 : 0; } },
    // Le coussin, au creux.
    { form: swing(egg([0, seat - 1, 0], [10.4, 3.4, 10.4])), colors: RED, base: 2.4, seam: 1, paint: (x, y, z) => ((Math.floor((x + 60) / 3.6) + Math.floor((z + 60) / 3.6)) % 2 ? { colors: CREAM, by: 0 } : 0) },
    tuft([[-50, 19, -1], [-44, -16, 0], [49, 19, 1], [43, -15, 0]]),
    ...blossoms([[-45, 3, 21, CREAM, 1.7], [45, 3, 20, GOLD, 1.7]]),
  ];
};

// ── Le baquet ────────────────────────────────────────────────────────────────
const tubParts = (frame) => {
  const R = 28;
  const stave = (x, z) => ((Math.atan2(z, x) / TAU) * 22 + 44) % 1;
  const wave = (frame * TAU) / 4;
  const bob = [0, 0.7, 1, 0.5][frame];
  return [
    { form: cut(cone([0, 0, 0], 18, R - 2.4, R), cone([0, 4, 0], 16, R - 5, R - 3)), colors: OAK, base: 2.4, paint: (x, y, z, n) => (n[1] > 0.7 ? { colors: PINE, by: stave(x, z) < 0.1 ? -1.6 : grain(x, y, z, 2, 4) * 0.6 } : stave(x, z) < 0.1 ? -1.8 : hash(Math.floor((Math.atan2(z, x) / TAU) * 22 + 44), 3, 1) * 0.9 - 0.3 + post(x, y, z)) },
    { form: join(torus([0, 4.4, 0], R - 1.7, 1), torus([0, 13.4, 0], R - 0.4, 1)), colors: IRON, base: 2.8, seam: 0.8, paint: (x, y, z) => (Math.abs((Math.atan2(z, x) / TAU) * 8 % 1) < 0.06 ? { colors: GOLD, by: 0.6 } : 0) },
    { form: cone([0, 0, 0], 13.4, R - 3.2), colors: WATER, base: 1.4, seam: 0.8, paint: (x, y, z) => { const a = Math.sin(x / 3.2 + wave + valueNoise(x / 7, z / 7, 3) * 3) + Math.sin(z / 3.8 - wave); return a > 1.55 ? 2.2 : a > 0.9 ? 1 : a < -1.3 ? -0.8 : 0.1; } },
    // De la mousse contre le bord, et des bulles.
    { form: join(ball([-19, 13.4, -9], 4), ball([-14, 13.6, -14], 4.6), ball([-20.4, 13.2, -2], 2.8), ball([-8, 13.4, -18], 3.4), ball([17, 13.2, 11], 3), ball([20.6, 13.2, 5], 2.4)), colors: FOAM, base: 2.6, seam: 0.8, paint: (x, y, z) => (hash(Math.floor(x), Math.floor(z), frame) > 0.8 ? 0.8 : 0) },
    // Un petit bateau d'écorce, sa voile taillée dans une feuille.
    { form: both(egg([13, 14.6 + bob, -10], [6.4, 3.6, 3.4]), (x, y) => y - 15.6 - bob), colors: DARK, base: 2.8, seam: 1, paint: (x, y, z, n) => (n[1] > 0.7 ? { colors: PINE, by: 0 } : wood(x, y, z)) },
    { form: stick([13, 15 + bob, -10], [13, 26 + bob, -10], 0.6), colors: OAK, base: 3, seam: 1 },
    { form: (x, y, z) => Math.max(Math.abs(z + 10) - 0.8, Math.hypot((x - 15.4) / 4.4, (y - 21 - bob) / 5) * 4 - 4, 13.2 - x) * 0.8, colors: GREEN, base: 2.8, seam: 1, paint: (x, y) => (Math.abs(y - 21 - bob - (x - 15) * 0.4) < 0.6 ? 0.9 : 0) },
    // Une serviette rayée pend au bord ; un seau attend à côté.
    { form: (x, y, z) => { const a = Math.atan2(z, x); const d = Math.hypot(x, z); return Math.max(Math.abs(Math.max(d - R - 0.8, R - 5.4 - d, y - 19)) - 0.9, Math.abs(a - 0.5) - 0.24, 6 - y + Math.sin(a * 60) * 0.5) * 0.7; }, colors: RED, base: 2.6, seam: 1, paint: (x, y, z) => (Math.floor((Math.atan2(z, x) + 6) * 17) % 2 ? { colors: CREAM, by: 0 } : 0) },
    { form: cut(cone([-33, 0, 16], 10, 4.8, 6.2), cone([-33, 4, 16], 8, 4, 5)), colors: PINE, base: 2.4, seam: 1, paint: (x, y, z) => (Math.abs(y - 3) < 0.7 || Math.abs(y - 7.4) < 0.7 ? { colors: IRON, by: 0.8 } : Math.cos(Math.atan2(z - 16, x + 33) * 12) > 0.85 ? -1.4 : 0) },
    { form: cone([-33, 0, 16], 7.6, 4.6), colors: WATER, base: 2.4, seam: 0.8 },
    { form: (x, y, z) => Math.max(Math.abs(Math.hypot(x + 33, y - 9) - 6) - 0.6, Math.abs(z - 16) - 0.7, 9 - y), colors: IRON, base: 3, seam: 1 },
    tuft([[-26, 20, -1], [6, 30, 0], [27, 15, 1]]),
  ];
};

// ── Le tas de paille ─────────────────────────────────────────────────────────
const strands = (x, y, z, n) => {
  // Des brins couchés dans tous les sens : trois couches de traits qui se croisent.
  const lay = (a, k, w) => { const u = x * Math.cos(a) + (z - y) * Math.sin(a); const v = (z - y) * Math.cos(a) - x * Math.sin(a); const row = Math.floor(u / w); return hash(row, Math.floor(v / 13 + hash(row, k, 2) * 5), k); };
  const [a, b, c] = [lay(1.15, 4, 1.7), lay(2.05, 9, 1.7), lay(1.6, 6, 2.2)];
  return (a > 0.83 ? 1.5 : b > 0.85 ? 1.2 : a < 0.12 ? -1.5 : b < 0.1 ? -1.3 : c > 0.8 ? 0.6 : c < 0.2 ? -0.5 : 0) + (n[1] > 0.7 ? 0.2 : 0);
};
const heap = (x, y, z) => Math.min(egg([0, -2, -1], [31, 27, 22])(x, y, z), egg([-23, -2, 7], [17, 13, 13])(x, y, z), egg([24, -2, 6], [16, 11, 12])(x, y, z));
const strawParts = () => [
  { form: (x, y, z) => heap(x, y, z) - valueNoise(x / 5, (y + z) / 5, 5) * 2.4 - valueNoise((x + (z - y) * 0.35) / 1.5, (z - y) / 5, 8) * 1.7 - valueNoise((x - (z - y) * 0.6) / 1.5, (z - y) / 5, 3) * 1.3, colors: STRAW, base: 1.9, paint: strands },
  { form: join(...at(26, (i) => { const a = (i / 26) * TAU + hash(i, 1, 3); const r = 0.5 + hash(i, 2, 3) * 0.5; const [x, z] = [Math.cos(a) * 33 * r, Math.sin(a) * 19 * r]; const y = Math.max(1, 25 * Math.sqrt(Math.max(0, 1 - (x / 33) ** 2 - (z / 23) ** 2)) - 2); const lean = hash(i, 5, 7) - 0.5; return stick([x, y, z], [x + Math.cos(a) * 6 + lean * 5, y + 2 + hash(i, 6, 1) * 5, z + Math.sin(a) * 5], 0.8, 0.3); })), colors: STRAW, base: 3.2, seam: 0.9 },
  { form: join(...at(12, (i) => { const a = 0.2 + (i / 11) * 2.8; const x = Math.cos(a) * (37 + (i % 3) * 3); const z = 6 + Math.sin(a) * (17 + (i % 2) * 4); return stick([x, 0.4, z], [x + (hash(i, 3, 5) - 0.5) * 12, 1.2, z + (hash(i, 4, 5) - 0.5) * 6], 0.7, 0.3); })), colors: STRAW, base: 3, seam: 0.8 },
  // La fourche, plantée derrière.
  { form: stick([19, 14, -9], [31, 58, -15], 1.5, 1.3), colors: OAK, base: 2.8, seam: 1, paint: post },
  { form: join(stick([29.4, 57, -15], [33.4, 59, -15], 1.4), egg([31.4, 59, -15], [2.6, 1.6, 1.6])), colors: OAK, base: 3, seam: 1 },
  // Une pomme oubliée.
  { form: egg([-30, 3.4, 19], [3.8, 3.6, 3.6]), colors: RED, base: 2.7, seam: 1 },
  { form: join(stick([-30, 6.4, 19], [-29, 9, 19], 0.6), egg([-27.4, 8.6, 19.4], [2, 0.8, 1.2])), colors: GREEN, base: 2.8, seam: 0.8 },
];
// ── La bascule ───────────────────────────────────────────────────────────────
export const PLANK = { poses: 5, reach: 0.2, axle: 14, seat: 29 };
const seesawParts = (frame) => {
  const { poses, reach, axle, seat } = PLANK;
  const lean = (form) => turn(form, lerp(-reach, reach, frame / (poses - 1)), [0, 1], [0, axle, 0]);
  return [
    // Un gros rondin couché, calé par deux pierres.
    { form: (x, y, z) => stick([0, 7.4, -13], [0, 7.4, 13], 7.4)(x, y, z) + Math.max(0, Math.abs(z) - 14) * 3, colors: OAK, base: 2.2, paint: (x, y, z, n) => (n[2] > 0.7 ? rings(Math.hypot(x, y - 7.4), 7) : Math.floor(z * 0.4 + grain(x, y, z, 3, 2) * 3) % 3 === 0 ? -1 : wood(z, y, x)) },
    { form: lean(box([0, axle + 2, 0], [39, 2.2, 8.4], 0.9)), colors: PINE, base: 2.6, seam: 1.2, paint: (x, y, z) => (Math.abs(z) < 0.55 ? -1.8 : Math.abs(Math.abs(x) - 3) < 0.9 || Math.abs(Math.abs(x) - 37) < 1.6 ? { colors: RED, by: 0 } : wood(x, y, z) + (Math.hypot(Math.abs(x) - 9, Math.abs(z) - 5) < 0.9 ? -2 : 0)) },
    { form: lean(flip(join(stick([16, axle + 3, -5.4], [15, axle + 14, -5.4], 1.2), stick([16, axle + 3, 5.4], [15, axle + 14, 5.4], 1.2), stick([15, axle + 14, -7], [15, axle + 14, 7], 1.4)))), colors: IRON, base: 3, seam: 1, paint: (x, y, z) => (Math.abs(z) > 5 && y > axle + 10 ? { colors: GOLD, by: 0.4 } : 0) },
    { form: lean(box([seat, axle + 6, 0], [6.6, 2.2, 7.4], 1.8)), colors: TEAL, base: 2.6, seam: 1, paint: (x, y, z) => (Math.abs(z) < 0.8 ? 0.8 : 0) },
    { form: lean(box([-seat, axle + 6, 0], [6.6, 2.2, 7.4], 1.8)), colors: RED, base: 2.6, seam: 1, paint: (x, y, z) => (Math.abs(z) < 0.8 ? 0.8 : 0) },
    { form: ball([0, axle + 2, 9.4], 2.4), colors: GOLD, base: 3, seam: 1 },
    { form: join(egg([-10, 0, 14], [4.4, 3.4, 3.6]), egg([10.4, 0, 13], [4, 3, 3.4])), colors: IRON, base: 3.2, seam: 1, paint: (x, y, z) => grain(x, y, z, 2, 3) * 0.8 },
    tuft([[-14, 17, -1], [3, 18, 0], [15, 16, 1]]),
  ];
};

// ── Le bac à sable ───────────────────────────────────────────────────────────
const sandpitParts = () => {
  const [W, D] = [37, 25];
  const log = (x, y, z, n) => (Math.abs(n[0]) > 0.8 || Math.abs(n[2]) > 0.9 ? 0.6 : wood(x, y, z));
  const tower = (x, z, h, r) => [
    { form: join(cone([x, 4, z], h, r + 1.3, r), torus([x, 4 + h, z], r, 0.9), ...at(6, (i) => box([x + Math.cos((i / 6) * TAU + 0.5) * (r - 0.3), 4 + h + 1.8, z + Math.sin((i / 6) * TAU + 0.5) * (r - 0.3)], [1.4, 1.9, 1.4], 0.3))), colors: SAND, base: 2, seam: 1, paint: (px, y, pz) => (Math.hypot(px - x, y - 4 - h * 0.62) < 1.3 && pz > z ? -2.4 : Math.floor(y / 2.6) % 2 && hash(Math.floor(px), Math.floor(y), 3) > 0.7 ? -0.8 : 0) },
  ];
  return [
    { form: join(stick([-W, 4.6, D], [W, 4.6, D], 5), stick([-W, 4.6, -D], [W, 4.6, -D], 5)), colors: OAK, base: 2.5, paint: log },
    { form: join(stick([-W, 5.6, -D - 3], [-W, 5.6, D + 3], 5), stick([W, 5.6, -D - 3], [W, 5.6, D + 3], 5)), colors: OAK, base: 2.7, seam: 1, paint: (x, y, z, n) => (n[2] > 0.8 ? rings(Math.hypot(Math.abs(x) - W, y - 5.6), 5) : wood(z, y, x)) },
    { form: (x, y, z) => box([0, 2, 0], [W, 3, D])(x, y, z) - valueNoise(x / 9, z / 8, 3) * 1.4 - 2.6 * Math.exp(-((x - 16) ** 2) / 120 - ((z + 6) ** 2) / 90), colors: SAND, base: 1.9, soft: true, paint: (x, y, z) => (hash(Math.floor(x), Math.floor(z), 2) > 0.88 ? -1 : Math.sin(z * 0.9 + valueNoise(x / 6, z / 6, 9) * 5) * 0.5) },
    ...tower(-25, -13, 21, 6), ...tower(-7, -15, 16, 5), ...tower(-15, -4, 9, 4.2),
    { form: box([-16, 9, -15], [7, 6, 2.6], 0.6), colors: SAND, base: 1.8, seam: 1, paint: (x, y) => (Math.hypot(x + 16, Math.max(0, y - 8)) < 3 ? -2.2 : 0) },
    { form: join(stick([-25, 25, -13], [-25, 39, -13], 0.8), box([-20.6, 36, -13], [4, 2.8, 0.8], 0.2)), colors: RED, base: 2.8, seam: 1 },
    { form: cut(cone([25, 4, 12], 11, 5, 6.8), cone([25, 8, 12], 9, 4.4, 5.8)), colors: BLUE, base: 2.4, seam: 1, paint: (x, y) => (Math.abs(y - 12.6) < 1.1 ? { colors: GOLD, by: 0.6 } : 0) },
    { form: egg([25, 13.6, 12], [5.4, 1.8, 5.4]), colors: SAND, base: 2.8, seam: 0.8 },
    { form: (x, y, z) => Math.max(Math.abs(Math.hypot(x - 25, y - 14) - 6.6) - 0.6, Math.abs(z - 12) - 0.7, 14 - y), colors: IRON, base: 3, seam: 1 },
    { form: join(stick([17, 6, -8], [22, 21, -12], 1.2), stick([20, 21.6, -12], [24, 20.6, -12], 1.2)), colors: RED, base: 2.7, seam: 1 },
    { form: join(egg([-29, 4.6, 16], [3.2, 1.4, 2.6]), egg([10, 4.8, -18], [2.4, 1.2, 2])), colors: CREAM, base: 3, seam: 0.8, paint: (x) => (Math.floor(x * 1.2) % 2 ? -0.8 : 0) },
    tuft([[-41, 26, -1], [40, 27, 1], [0, 32, 0]]),
  ];
};

const BALLS = [RED, BLUE, GOLD, GREEN, TEAL, CREAM];
/** Celles qui roulent devant qui plonge dans le bassin. */
const ballWave = () => at(7, (i) => ({ form: ball([-15 + i * 5, 2.6 + (i % 2) * 2.4, (i % 3) * 1.5], 4.7), colors: BALLS[(i * 5) % 6], base: 2.6, seam: 1 }));

const WAVE = { plunge: 0.8, punch: 0.9 };
export const PLAYGROUND = [
  { id: 'plank_slide', turf: true, parts: slideParts, snow: 2, girth: 44 },
  { id: 'tyre_swing', turf: true, parts: tyreParts, frames: TYRE.poses, snow: 2, girth: 40, view: { plunge: 0.62, punch: 0.7, reach: 170 } },
  { id: 'tub', turf: true, snow: 1, parts: tubParts, frames: 4, girth: 40 },
  { id: 'straw_pile', parts: strawParts, snow: 2, girth: 40 },
  { id: 'ball_wave', parts: ballWave, flat: true, view: WAVE },
  { id: 'seesaw', turf: true, parts: seesawParts, frames: PLANK.poses, snow: 2, girth: 36 },
  { id: 'sandpit', turf: true, snow: 1, parts: sandpitParts, girth: 44, view: { plunge: 0.68, punch: 0.8 } },
];
