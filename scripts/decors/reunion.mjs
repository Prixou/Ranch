// Les quatre amis de papi : ce qu'il faut ramasser, planter, rallumer ou rattraper chez eux, sculpté en volume.
import { TAU, clamp, valueNoise } from './kit.mjs';
import { TURF, ramp } from './art.mjs';
import { parasol } from './charms.mjs';
import { cloth } from './garden.mjs';
import { BLUE, CREAM, GREEN, OAK, RED, blades, flip, post } from './gifts.mjs';
import { ball, both, box, cone, cut, egg, join, stick, torus } from './solid.mjs';

const WICKER = ramp('#4a2a1c #7c4a28 #ab7038 #cf9850 #e8bd74 #f8dda2 #fff3d0');
const ROPE = ramp('#5d4030 #8d6641 #b98d57 #d9b176 #edd09b #fae7c2 #fff8e6');
const BERRY = ramp('#5a1028 #96203a #cf3448 #ee5c5c #ff8e7c #ffc6ae #fff0e2');
const LAGOON = ramp('#1c2f6e #2f55a8 #4a82d8 #74acf0 #a6cffa #d6ecff #ffffff');
const HONEY = ramp('#7a4414 #b8721e #eaa52c #ffcb4a #ffe07e #fff0b4 #fffbe4');
const BOLT = ramp('#8a4f10 #d08a14 #f8c21c #ffe24a #fff08a #fff9c8 #ffffff');
const HOLLOW = ramp('#3a1d22 #55302a #6b4030 #835038 #9c6644');
const mod = (a, b) => ((a % b) + b) % b;

// ── Le panier du pique-nique ─────────────────────────────────────────────────
/** L'osier tressé : les brins passent dessus, dessous ; `turnings` : combien font le tour. */
const weave = (x, y, z, turnings = 24) => {
  const a = (Math.atan2(z, x) / TAU) * turnings;
  const row = Math.floor(y / 2.6);
  const [u, v] = [mod(a, 1), y / 2.6 - row];
  return (Math.floor(a) + row) % 2 ? (v < 0.28 ? -1.3 : u < 0.2 || u > 0.8 ? -0.4 : 0.8) : u < 0.24 || u > 0.76 ? -1.4 : -0.2;
};
const gingham = (u, v) => (mod(u, 6) < 3 ? 1 : 0) + (mod(v, 6) < 3 ? 1 : 0);
const checked = (u, v) => { const k = gingham(u, v); return k === 2 ? { colors: RED, by: 0.2 } : k === 1 ? { colors: RED, by: 2 } : { colors: CREAM, by: 0.4 }; };
/** Debout, l'anse relevée, un torchon à carreaux qui déborde. */
const basketForms = () => ({
  shell: cut(cone([0, 0, 0], 13, 12, 15.4), cone([0, 2, 0], 13, 10.4, 13.8)),
  rim: torus([0, 13, 0], 15.4, 1.7),
  handle: both((x, y, z) => Math.hypot(Math.hypot(x, (y - 13) * 0.94) - 15, z * 0.8) - 1.6, (x, y) => 13 - y),
});
const FRUIT = [[-6, 13.6, 1.5, BERRY], [1.6, 14.4, 4.6, LAGOON], [7.6, 13.6, 0.4, BERRY], [-1.4, 15, -3.4, HONEY], [2.4, 18, 0.6, BERRY]];
const berry = ([x, y, z, colors]) => [
  { form: egg([x, y, z], [4.2, 4.4, 4.2]), colors, base: 2.6, seam: 1, paint: (px, py, pz) => (Math.hypot(px - x + 1.4, py - y - 1.8, pz - z - 2.6) < 1.5 ? 1.8 : 0) },
  { form: join(stick([x, y + 3.4, z], [x + 1, y + 6, z], 0.6), egg([x - 1.4, y + 4, z + 0.8], [2, 0.8, 1.3]), egg([x + 1.8, y + 4, z + 0.8], [1.8, 0.8, 1.2])), colors: GREEN, base: 2.9, seam: 0.8 },
];
const picnicBasket = (frame) => {
  const { shell, rim, handle } = basketForms();
  const own = [
    { form: shell, colors: WICKER, base: 2.5, paint: (x, y, z) => weave(x, y, z) },
    { form: rim, colors: WICKER, base: 3, seam: 1, paint: (x, y, z) => (Math.floor((Math.atan2(z, x) / TAU) * 36 + y) % 2 ? -1 : 0.6) },
    { form: handle, colors: WICKER, base: 2.9, seam: 1.2, paint: (x, y) => (Math.floor(Math.atan2(y - 13, x) * 9) % 2 ? -0.9 : 0.5) },
  ];
  // Le torchon dépasse du bord, plus long d'un côté.
  const cloth = { form: both((x, y, z) => Math.abs(Math.hypot(x, z) - 16.6 - (13 - y) * 0.05 - Math.sin(Math.atan2(z, x) * 9) * 0.6) - 0.7, (x, y, z) => Math.max(y - 14.6, 14.6 - 5.4 - Math.cos((Math.atan2(z, x) - 0.9) * 2) * 2.6 - y), (x, y, z) => Math.abs(Math.atan2(z, x) - Math.PI / 2) - 1.15), colors: CREAM, base: 2.7, seam: 0.8, paint: (x, y, z) => checked(Math.atan2(z, x) * 15, y) };
  if (frame === 0) {
    // Renversé sur le côté : son ouverture nous regarde, et le torchon a coulé dans l'herbe.
    return [
      ...own.map(({ form, paint, ...part }) => ({ ...part, form: (x, y, z) => form(...tipped(x, y, z)), paint: (x, y, z) => paint(...tipped(x, y, z)) })),
      { form: (x, y, z) => { const [X, Y, Z] = tipped(x, y, z); return Math.max(Math.hypot(X, Z) - 10.6 - Y * 0.24, 1.9 - Y, Y - 7); }, colors: HOLLOW, base: 0.9 },
      { form: (x, y, z) => { const [u, v] = [(x - 14) / 11, (z - 12) / 7.4]; const edge = Math.hypot(u, v) - 1 - Math.sin(Math.atan2(v, u) * 5) * 0.09; return Math.max(Math.abs(y - 1.2 - fold(x, z)) - 0.9, edge * 6) * 0.7; }, colors: CREAM, base: 2.5, seam: 0.8, paint: (x, y, z) => checked(x * 0.8 + z * 0.6, z * 0.8 - x * 0.6) },
    ];
  }
  return [...own, cloth, { form: cone([0, 2, 0], 8, 10, 12.6), colors: HOLLOW, base: 1.6 }, ...FRUIT.slice(0, frame - 1).flatMap(berry)];
};
/** Du panier couché au panier debout : son axe file vers la droite et vers nous, et il a roulé jusqu'à son anse. */
const [ALONG, ROLL] = [[Math.cos(0.72), Math.sin(0.72)], [Math.cos(0.95), Math.sin(0.95)]];
const tipped = (x, y, z) => {
  const [dx, dy, dz] = [x + 11, y - 14.4, z + 6];
  const [far, across] = [dx * ALONG[0] + dz * ALONG[1], dz * ALONG[0] - dx * ALONG[1]];
  return [across * ROLL[0] + dy * ROLL[1], far, dy * ROLL[0] - across * ROLL[1]];
};
const fold = (x, z) => Math.max(0, valueNoise(x / 4, z / 4, 7)) * 1.6 + clamp((9 - x) / 6, 0, 1) * 2;

// ── Le parasol qui s'ouvre ───────────────────────────────────────────────────
/** 0 : fermé, dans la main ; 1 : fermé, planté ; puis il s'ouvre, jusqu'au parasol de la plage. */
const parasolOpening = (frame) => parasol(RED, [0, 0, 0.3, 0.6, 0.86, 1.08, 1][frame], frame > 0)();

// ── Les étincelles de Pikachu ────────────────────────────────────────────────
/** Un petit éclair : épais au milieu, pointu aux deux bouts. */
const zigzag = (points, r = 1.5) => {
  const last = points.length - 1;
  const wide = (i) => r * (0.25 + 0.75 * Math.sin((i / last) * Math.PI));
  return join(...points.slice(1).map((to, i) => stick(points[i], to, wide(i), wide(i + 1))));
};
const glint = { colors: BOLT, base: 1.7, seam: 9 };
const SPARKS = [
  [[[-19, 30], [-12, 26], [-17, 22], [-10, 15]], [[12, 38], [17, 31], [11, 29], [16, 21]]],
  [[[-13, 42], [-9, 35], [-15, 33], [-11, 25]], [[20, 24], [13, 21], [18, 16], [11, 10]]],
  [[[-20, 18], [-13, 15], [-17, 10], [-10, 4]], [[2, 48], [7, 42], [1, 40], [5, 34]], [[20, 36], [13, 32], [18, 28], [12, 23]]],
  [[[-9, 47], [-4, 41], [-10, 39], [-6, 33]], [[20, 14], [13, 11], [17, 6], [10, 2]], [[-20, 35], [-13, 31], [-18, 28], [-12, 21]]],
];
const sparks = (frame) => SPARKS[frame].map((points) => ({ ...glint, form: zigzag(points.map(([x, y]) => [x, y, 0])) }));
/** L'éclair qui file jusqu'à la roue : couché, il se tourne vers là où il va. */
const arc = (frame) => {
  const seed = [[0, 6, -5, 7, -6, 4, 0], [0, -6, 6, -4, 7, -5, 0], [0, 5, -7, 3, -5, 6, 0]][frame];
  const main = seed.map((y, i) => [-30 + i * 10, 14 + y, 0]);
  const fork = ([x, y], up) => zigzag([[x, y, 0], [x + 5, y + up * 6, 0], [x + 4, y + up * 9, 0], [x + 10, y + up * 13, 0]], 0.9);
  return [{ ...glint, form: zigzag(main, 2.2) }, { ...glint, form: join(fork(main[2], seed[2] > 0 ? 1 : -1), fork(main[4], seed[4] > 0 ? 1 : -1)) }];
};

// ── Le linge du chalet ───────────────────────────────────────────────────────
const SPAN = 58;
const sag = (x) => 42 - (1 - (x / SPAN) ** 2) * 6;
/** Deux poteaux en croix, plantés dans l'herbe, et la corde entre eux. */
export const line = () => [
  { form: flip(join(stick([SPAN + 2, 0, 0], [SPAN, 46, 0], 2.6, 2.1), stick([SPAN, 41, -8], [SPAN, 41, 8], 1.7))), colors: OAK, base: 2.5, paint: post },
  { form: flip(join(ball([SPAN, 47, 0], 2.6))), colors: OAK, base: 3, seam: 1 },
  { form: flip(stick([SPAN + 1.6, 34, 0], [SPAN + 11, 0, 3], 0.7)), colors: ROPE, base: 2.8, seam: 1 },
  { form: (x, y, z) => (Math.abs(x) > SPAN ? 9 : Math.hypot(y - sag(x), z) - 0.8), colors: ROPE, base: 3, seam: 1, paint: (x) => (Math.floor(x + 80) % 3 === 0 ? -1.1 : 0.2) },
  { ...blades([[-SPAN - 3, 4, -1], [-SPAN + 4, 5, 1], [SPAN - 5, 4, -1], [SPAN + 4, 4, 1], [SPAN + 11, 6, 0], [-SPAN - 12, 5, 0]]), colors: TURF },
];
/** Les contours du linge, à plat : ce qui est négatif est du tissu ; `v` descend depuis la corde. */
const CUTS = {
  shirt: (u, v) => Math.min(Math.max(Math.abs(u) - 7.6, -v, v - 20), Math.max(Math.abs(u) - 13.6, Math.abs(v - 4 - Math.max(0, Math.abs(u) - 7) * 0.62) - 3.6), 9) + Math.max(0, 2.6 - Math.hypot(u, v + 0.4)) * 2,
  towel: (u, v) => Math.max(Math.abs(u) - 9.4, -v, v - 21),
  johns: (u, v) => Math.max(Math.abs(u) - 6.6 - Math.max(0, v - 8) * 0.12, -v, v - 27, v > 9 ? 1.1 - Math.abs(u) + (v - 9) * 0.1 : -9),
};
const CLOTHS = {
  shirt: { colors: RED, tint: (u, v) => { const [a, b] = [mod(u + 60, 6) < 2.4, mod(v, 6) < 2.4]; return Math.abs(u) < 0.7 ? (mod(v, 4) < 1.4 ? { colors: CREAM, by: 1.4 } : { colors: RED, by: -0.8 }) : a && b ? { colors: RED, by: -2.2 } : a || b ? { colors: RED, by: -1 } : { colors: RED, by: 0.8 }; } },
  towel: { colors: BLUE, tint: (u, v) => (v > 19.4 ? { colors: CREAM, by: mod(u, 2) < 1 ? -1 : 1 } : mod(v, 7) < 3 ? { colors: CREAM, by: 0.8 } : { colors: BLUE, by: 0.4 }) },
  johns: { colors: CREAM, tint: (u, v) => (v > 24.6 || v < 2.4 ? { colors: CREAM, by: -0.9 } : Math.hypot(u - 4, v - 7) < 2.7 ? { colors: RED, by: 0.4 } : Math.abs(u) < 0.6 && v < 8 ? { colors: CREAM, by: -1.2 } : 0) },
};
const CLOTH_THICKNESS = 0.9;
/** Accroché, il pend et ondule à peine ; envolé, il se tord en l'air. Images 0 à 3 : au vent ; 4 à 7 : sur la corde. */
export const laundry = (name) => (frame) => {
  const { colors, tint } = CLOTHS[name];
  const shape = CUTS[name];
  const t = ((frame % 4) / 4) * TAU;
  if (frame >= 4) {
    const wave = (u, v) => Math.sin(v / 6 - t + u / 9) * (v / 21) * 1.7;
    const local = (x, y, z) => [x - Math.sin(t) * ((25 - y) / 21) * 0.9, 25 - y, z];
    return [
      { form: (x, y, z) => { const [u, v] = local(x, y, z); return Math.max(shape(u, v), (Math.abs(z - wave(u, v)) - CLOTH_THICKNESS) * 0.7); }, colors, base: 2.5, paint: (x, y, z) => { const [u, v] = local(x, y, z); return tint(u, v); } },
      ...[-6, 6].map((x) => ({ form: box([x, 25.4, 0], [1, 2.4, 1.5], 0.4), colors: OAK, base: 3.4, seam: 0.8 })),
    ];
  }
  // Une aile de tissu : penchée vers nous, elle bat d'un bord à l'autre.
  const tilt = 0.9 + Math.sin(t) * 0.22;
  const roll = Math.cos(t) * 0.3 - 0.1;
  const [c, s, C, S] = [Math.cos(tilt), Math.sin(tilt), Math.cos(roll), Math.sin(roll)];
  const local = (x, y, z) => {
    const [X, Y] = [x * C + (y - 15) * S, (y - 15) * C - x * S];
    return [X, 11 - (Y * c - z * s), z * c + Y * s];
  };
  const wave = (u, v) => Math.sin(u / 4.6 + t) * 2.3 + Math.sin(v / 5 - t) * 1.6;
  return [{ form: (x, y, z) => { const [u, v, w] = local(x, y, z); return Math.max(shape(u, v), Math.abs(w - wave(u, v)) - CLOTH_THICKNESS) * 0.62; }, colors, base: 2.7, paint: (x, y, z) => { const [u, v] = local(x, y, z); return tint(u, v); } }];
};

const FLAT = { plunge: 0.56, punch: 0.5 };
export const REUNION = [
  { id: 'picnic_spread', parts: cloth(RED, false), flat: true, view: { plunge: 0.76, punch: 0.4 } },
  { id: 'picnic_basket', parts: picnicBasket, frames: 7, view: { plunge: 0.62, punch: 0.6 } },
  { id: 'parasol_opening', parts: parasolOpening, frames: 7, view: { plunge: 0.62, punch: 0.7, reach: 170 } },
  { id: 'sparks', parts: sparks, frames: 4, flat: true, view: { plunge: 0, punch: 0 } },
  { id: 'spark_arc', parts: arc, frames: 3, flat: true, view: { plunge: 0, punch: 0 } },
  { id: 'laundry_line', parts: line, turf: true, snow: 1, view: FLAT },
  ...Object.keys(CUTS).map((name) => ({ id: `laundry_${name}`, parts: laundry(name), frames: 8, flat: true, view: FLAT })),
];
