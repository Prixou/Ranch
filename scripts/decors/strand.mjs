// Les trouvailles de la plage : seau et pelle, étoiles de mer, coquillages, conque et château de sable. Et le bonhomme qui le remplace l'hiver.
import { clamp, TAU, valueNoise } from './kit.mjs';
import { ramp } from './art.mjs';
import { BLUE, CREAM, DARK, flip, GOLD, grain, GREEN, OAK, PINK, post, RED } from './gifts.mjs';
import { ball, both, box, cone, cut, egg, hoop, join, stick, torus, turn } from './solid.mjs';

const SAND = ramp('#7a4c30 #a9743f #cf9c58 #e8c07e #f6dba4 #fff0cb #fffaea');
const SHELL = ramp('#6b3f3a #a06a55 #cf9a78 #ecc7a0 #fae3c4 #fff5e4 #ffffff');
const VIOLET = ramp('#2f1a55 #54308a #7d4fc0 #a57de0 #c9acf4 #e6d6ff #faf5ff');
const CORAL = ramp('#5a1c2e #97303c #cf4a48 #ec6e5e #fb9c84 #ffc7b0 #ffe6d6');
const SNOW = ramp('#6d86bd #93aedb #b5cdee #d5e5f8 #ecf4fd #ffffff #ffffff');
const COAL = ramp('#15121f #262234 #3a354c #565069 #7d7890 #b3b0c0 #e8e6ee');
const CARROT = ramp('#6b2412 #a8421a #d9682a #f28f3b #fdb862 #ffdb98 #fff2d0');
const at = (n, make) => Array.from({ length: n }, (_, i) => make(i));
const grit = (x, y, z) => grain(x, y, z, 2, 3) * 0.8;
/** Un petit tas de sable, doux sur les bords. */
const heap = (x, z, rx, h, rz, seed = 1, colors = SAND) => { const mound = egg([x, 0, z], [rx, h, rz]); return { form: (px, y, pz) => mound(px, y, pz) + valueNoise(px / 5, pz / 5, seed) * h * 0.14, colors, base: 2.5, soft: true, paint: colors === SAND ? grit : null }; };

// ── Le seau et sa pelle ──────────────────────────────────────────────────────
const pail = () => {
  const [x0, z0] = [-9, 0];
  const radius = (y) => 9.4 + y * 0.2;
  const tilt = (form) => turn(form, 0.1, [0, 1], [x0, 0, z0]);
  const around = (x, z) => Math.atan2(x - x0, z - z0);
  const star = (x, y, z) => { const [u, v] = [around(x, z) * 12, y - 11.4]; const a = (((Math.atan2(u, v) / TAU) * 5 + 10) % 1) - 0.5; return Math.hypot(u, v) < 2.5 + (1 - Math.abs(a) * 2) * 3.2 && z > z0; };
  return [
    heap(-9, 2, 17, 2.6, 13), heap(17, 4, 11, 3.4, 8, 4),
    { form: tilt(cut(cone([x0, 0, z0], 22, radius(0), radius(22)), cone([x0, 3, z0], 24, radius(3) - 1.5, radius(27) - 1.5))), colors: BLUE, base: 2.3, seam: 1, paint: (x, y, z) => (star(x, y, z) ? { colors: GOLD, by: 0.7 } : y > 2.6 && y < 4.4 ? { colors: CREAM, by: 0 } : y > 18 && y < 19.4 ? -1.2 : 0) },
    { form: tilt(torus([x0, 21.6, z0], radius(22) - 0.2, 1.6)), colors: BLUE, base: 2.8, seam: 1 },
    // Le sable déborde en petite montagne.
    { form: tilt(egg([x0, 19.6, z0], [12.4, 8, 12.4])), colors: SAND, base: 2.6, seam: 1, paint: grit },
    // L'anse retombe devant, avec sa poignée de bois.
    { form: tilt(turn(both(hoop([x0, 21.6, z0], radius(22) + 0.8, 0.85), (x, y) => y - 21.6), 1.25, [1, 2], [0, 21.6, z0])), colors: CREAM, base: 2.8, seam: 1 },
    { form: tilt(join(ball([x0 - radius(22) - 0.6, 20.8, z0 + 1], 1.9), ball([x0 + radius(22) + 0.6, 20.8, z0 + 1], 1.9))), colors: GOLD, base: 2.7, seam: 1 },
    // La pelle est plantée de biais : sa lame creuse, son manche, sa poignée en triangle.
    ...((lean) => [
      { form: lean(cut(egg([17, 8, 2], [7.2, 9.6, 2.6]), egg([17, 9.4, 5], [5.4, 7.8, 2.8]), box([17, 20, 2], [12, 4.6, 8]))), colors: RED, base: 2.5, seam: 1, paint: (x, y) => (Math.abs(x - 17) < 1.1 && y < 11 ? 0.9 : 0) },
      { form: lean(stick([17, 12, 1.4], [17, 28, 1.4], 1.9, 1.6)), colors: RED, base: 2.7, seam: 1 },
      { form: lean(join(stick([17, 27, 1.4], [13, 33.6, 1.4], 1.3), stick([17, 27, 1.4], [21, 33.6, 1.4], 1.3), stick([12.6, 34, 1.4], [21.4, 34, 1.4], 1.9))), colors: GOLD, base: 2.6, seam: 1 },
    ])((form) => turn(turn(form, -0.24, [0, 1], [17, 0, 2]), 0.2, [1, 2], [17, 0, 2])),
  ];
};

// ── L'étoile de mer ──────────────────────────────────────────────────────────
/** Cinq bras dodus, dont un se recourbe ; une arête et des perles claires courent dessus. */
const starfish = (colors, dots, spin = 0.2) => () => {
  const K = 0.84;
  const arms = at(5, (i) => { const a = (i / 5) * TAU + spin; const [c, s] = [Math.sin(a), -Math.cos(a)]; const bend = i === 1 ? 0.34 : i === 3 ? -0.3 : 0.08; const [u, v] = [Math.sin(a + bend), -Math.cos(a + bend)]; return [[c * 8, s * 8], [c * 8 + u * 7, s * 8 + v * 7]]; });
  const body = join(egg([0, 1.6, 0], [6.6, 4.6, 6.6]), ...arms.flatMap(([[x, z], [ex, ez]]) => [stick([0, 2.6, 0], [x, 2, z], 4, 3), stick([x, 2, z], [ex, 1.6, ez], 3, 1.5)]));
  const along = (x, z) => Math.min(...arms.flatMap(([[ax, az], [bx, bz]]) => [[0, 0, ax, az], [ax, az, bx, bz]]).map(([px, pz, qx, qz]) => { const t = clamp(((x - px) * (qx - px) + (z - pz) * (qz - pz)) / ((qx - px) ** 2 + (qz - pz) ** 2), 0, 1); return Math.hypot(x - px - (qx - px) * t, z - pz - (qz - pz) * t); }));
  return [{ form: (x, y, z) => body(x / K, y / K, z / K) * K, colors, base: 2.3, paint: (x, y, z) => (along(x / K, z / K) < 0.85 && Math.floor(Math.hypot(x, z) / 1.4) % 2 === 0 ? { colors: dots, by: 1.4 } : y < 1.6 ? -0.8 : grain(x, y, z, 1.4, 3) * 1.1) }];
};

// ── Les coquillages ──────────────────────────────────────────────────────────
/** Un pétoncle bombé, posé sur le sable : ses côtes partent du talon, son bord ondule. */
const scallop = ([cx, cz], r, spin, colors, seed) => {
  const local = (x, y, z) => { const [dx, dz] = [x - cx, z - cz]; const [c, s] = [Math.cos(spin), Math.sin(spin)]; return [dx * c + dz * s, y, dz * c - dx * s + r * 0.86]; };
  const shape = (x, y, z) => {
    const [u, h, v] = local(x, y, z);
    const a = Math.atan2(u, v);
    const d = Math.hypot(u, v);
    const rib = Math.cos(a * 9);
    const edge = r * 1.8 * (1 - Math.abs(a) ** 3.2 * 0.34) + rib * 0.6;
    const t = clamp(d / edge, 0, 1);
    return Math.max((h - Math.sin(Math.min(1, t * 0.72 + 0.28) * Math.PI) * r * 0.56 * (1 - (a / 1.6) ** 2 * 0.5) - rib * 0.5 * t) * 0.55, d - edge, Math.abs(a) > 1.45 ? 2 : -9);
  };
  return [
    { form: shape, colors, base: 2.4, seam: 1, paint: (x, y, z) => { const [u, , v] = local(x, y, z); const d = Math.hypot(u, v) / r; return Math.cos(Math.atan2(u, v) * 9) * 0.7 + (Math.sin(d * 7 + seed) > 0.7 ? -0.9 : 0) + (d > 1.55 ? 1 : 0); } },
    { form: (x, y, z) => { const [u, h, v] = local(x, y, z); return egg([0, 1.4, 0.6], [r * 0.62, 1.9, 1.7])(u, h, v); }, colors, base: 2, seam: 1 },
  ];
};
/** Un bulot pointu, couché : ses tours s'enroulent en se resserrant. */
const whelk = ([x, y, z], k, a, colors, stripe) => {
  const parts = at(6, (i) => { const t = i / 5; return ball([k * (i * 2.6 - 4), 0, 0], k * 4.4 * (1 - t) ** 1.05 + 0.5); });
  const lie = (form) => (px, py, pz) => { const [dx, dz] = [px - x, pz - z]; const [c, s] = [Math.cos(a), Math.sin(a)]; return form(dx * c + dz * s, py - y, dz * c - dx * s); };
  const mouth = egg([-4.4 * k, -0.4 * k, 3 * k], [3 * k, 2.2 * k, 2.4 * k]);
  return [
    { form: lie(cut(join(...parts), mouth)), colors, base: 2.5, seam: 1, paint: (px, py, pz) => { const u = (px - x) * Math.cos(a) + (pz - z) * Math.sin(a); return Math.sin(u * 2.4 / k + py * 0.5) > 0.35 ? { colors: stripe, by: 0 } : 0; } },
    { form: lie(egg([-4.2 * k, -0.4 * k, 1 * k], [2.4 * k, 1.8 * k, 1.8 * k])), colors: PINK, base: 2, seam: 0.6 },
  ];
};
const seashells = () => [
  ...scallop([-6, 0], 7.4, 0.16, PINK, 0),
  ...whelk([10, 3.4, 5], 0.95, -0.4, SHELL, CORAL),
  ...scallop([7, -6], 4, -0.5, SHELL, 2),
];
/** Le grand coquillage : deux valves bombées à grosses côtes, la nacre au creux, et sa perle. */
const great = () => {
  const ribs = 11;
  const NACRE = ramp('#8a5a92 #b98ac0 #dcb4dc #f0d2ea #fbe8f4 #fffafd #ffffff');
  const PEARL = ramp('#7d6aa8 #a893cc #c9bfe6 #eadcf6 #fdf3fb #ffffff #ffffff');
  /** Une valve en éventail autour de son talon : bombée au dos, creuse devant. */
  const fan = (x, y, z) => {
    const a = Math.atan2(x, y);
    const d = Math.hypot(x, y);
    const rib = Math.cos(a * ribs);
    const edge = 29.4 + rib * 1.9 - Math.max(0, Math.abs(a) - 1.1) * 14;
    const bulge = Math.sin(clamp(d / 34, 0, 1) * Math.PI * 0.86 + 0.2) * 10 * Math.cos(a * 0.8);
    return Math.max(Math.abs(z + bulge + rib * 0.5 * (d / 30)) - 1.7, d - edge, Math.abs(a) - 1.42) * 0.55;
  };
  const stripes = (x, y) => { const d = Math.hypot(x, y); const rib = Math.cos(Math.atan2(x, y) * ribs); return d > 26 ? { colors: CREAM, by: rib < -0.4 ? -0.6 : 0.8 } : (rib < -0.55 ? -1.7 : rib > 0.5 ? 0.8 : 0) + (Math.abs(d - 21) < 0.7 || Math.abs(d - 15) < 0.6 ? -0.7 : 0); };
  const up = (x, y, z) => [x, (y - 6) * 0.97 + (z + 7) * -0.24, (z + 7) * 0.97 + (y - 6) * 0.24];
  const wave = (x, z) => Math.cos(Math.atan2(x, z + 9) * 8) * 0.9;
  const bowl = (k) => (x, y, z) => (Math.hypot(x / (25 - k), (y - 13) / (12.6 - k), (z - 5) / (15.4 - k)) - 1) * (12 - k) * 0.8;
  return [
    heap(0, 6, 28, 3.2, 17, 3),
    { form: (x, y, z) => fan(...up(x, y, z)), colors: PINK, base: 2.6, seam: 1, paint: (x, y, z) => stripes(...up(x, y, z)) },
    { form: (x, y, z) => Math.max(bowl(0)(x, y, z), -bowl(2.4)(x, y, z), y - 12.6 - wave(x, z)), colors: PINK, base: 2.2, seam: 1.2, paint: (x, y, z) => (y > 10.8 ? { colors: CREAM, by: 1 } : wave(x, z) < -0.4 ? -1.3 : 0.2) },
    { form: egg([0, 7.4, 5], [22.4, 4, 13]), colors: NACRE, base: 2.4, seam: 0.8, paint: (x, y, z) => Math.sin(x * 0.3 + z * 0.5) * 0.9 },
    { form: ball([0, 15.4, 8], 7), colors: PEARL, base: 2.4, seam: 1.2, paint: (x, y, z) => (Math.hypot(x + 2.6, y - 19, z - 12.4) < 2.5 ? '#ffffff' : x > 2 && y < 13.6 ? { colors: PINK, by: 1.4 } : 0) },
    ...whelk([24, 4.4, 17], 0.72, 0.5, SHELL, GOLD),
    ...scallop([-23, 17], 3.6, 0.3, VIOLET, 1),
  ];
};

// ── Le château de sable ──────────────────────────────────────────────────────
const castle = () => {
  /** Une tour ronde, son bord et ses créneaux. */
  const tower = (x, z, h, r) => join(cone([x, 0, z], h, r * 1.14, r), cut(cone([x, h - 0.6, z], 6, r + 1.6, r + 1.8), cone([x, h + 1.6, z], 8, r - 0.6), ...at(3, (i) => turn(box([x, h + 5, z], [r + 5, 2.4, 1.5]), (i / 3) * Math.PI + 0.26, [0, 2], [x, 0, z]))));
  const bricks = (x, y, z, n) => { const row = Math.floor(y / 4); const u = Math.abs(n[2]) > 0.4 ? x : z; return grit(x, y, z) + (n[1] < 0.5 && (((y % 4) + 4) % 4 < 0.8 || (((u + 80 + (row % 2) * 3.4) % 6.8) < 0.8)) ? -0.9 : 0); };
  const window = (x, y) => (px, py) => Math.max(Math.abs(px - x) - 1.3, y - py, py - y - 4) < 0;
  const gate = join(box([0, 5, 14], [4.4, 5, 8]), turn(cone([0, 6, 10], 8, 4.4), 0, [0, 1]), (x, y, z) => Math.max(Math.hypot(x, y - 9.6) - 4.4, 6 - z));
  const holes = [window(0, 27), window(-23, 13), window(23, 13)];
  const paint = (x, y, z, n) => (n[2] > 0.3 && holes.some((hole) => hole(x, y)) ? { colors: SAND, by: -5 } : bricks(x, y, z, n));
  return [
    heap(0, 2, 37, 2.4, 22, 3),
    { form: tower(0, -7, 37, 8.6), colors: SAND, base: 2.5, seam: 1.2, paint },
    { form: cut(join(box([0, 9, 2], [22, 9, 8], 0.6), ...at(6, (i) => box([-17.5 + i * 7, 19, 8], [2.1, 2.4, 2], 0.3))), gate), colors: SAND, base: 2.4, seam: 1.2, paint },
    { form: box([0, 8, 4.8], [6, 8, 2]), colors: DARK, base: 0.2, seam: 1 },
    { form: join(tower(-23, 4, 21, 7.4), tower(23, 4, 21, 7.4)), colors: SAND, base: 2.5, seam: 1.2, paint },
    // Trois marches, des coquillages dans les murs, un drapeau dans le vent.
    { form: join(box([0, 1.4, 14], [6, 1.4, 4], 0.4), box([0, 0.8, 18], [7.4, 0.8, 3], 0.3)), colors: SAND, base: 2.8, seam: 1, paint: grit },
    ...[[-10.6, 11, 10, PINK], [10.6, 11, 10, VIOLET], [-26, 8, 12, CREAM], [20, 9, 12, PINK]].map(([x, y, z, colors]) => ({ form: egg([x, y, z], [2.3, 2.1, 1.2]), colors, base: 2.8, seam: 1, paint: (px, py) => (Math.cos(Math.atan2(px - x, py - y + 2.4) * 11) > 0.3 ? -0.9 : 0.5) })),
    { form: stick([0, 38, -7], [0, 60, -7], 1), colors: OAK, base: 2.8, seam: 1, paint: post },
    { form: (x, y, z) => { const t = clamp(x / 14, 0, 1); return Math.max(Math.abs(z + 7 - Math.sin(x * 0.5) * 1.6) - 0.6, -x, x - 14, Math.abs(y - 55.4 + t) - 4.4 * (1 - t * 0.9)) * 0.7; }, colors: RED, base: 2.6, seam: 1, paint: (x) => Math.sin(x * 0.5) * 0.9 },
  ];
};

// ── Le bonhomme de neige ─────────────────────────────────────────────────────
const lumpy = (form) => (x, y, z) => (form(x, y, z) + valueNoise(x / 6 + z / 9, y / 6, 4) * 0.5) * 0.85;
export const snowman = () => [
  heap(0, 1, 21, 3, 14, 2, SNOW),
  { form: lumpy(ball([0, 13, 0], 14.4)), colors: SNOW, base: 2.6, seam: 1.4 },
  { form: lumpy(egg([0, 32, 0], [10.4, 9.4, 10.2])), colors: SNOW, base: 2.7, seam: 1.4 },
  // La tête, ronde et bien dégagée de l'écharpe : deux yeux de charbon, des joues roses, un sourire.
  { form: egg([0, 51, 1], [11.6, 10.6, 11]), colors: SNOW, base: 2.8, seam: 1.4, paint: (x, y, z) => {
    if (z < 4) return 0;
    const u = Math.abs(x);
    if (Math.max(Math.abs(u - 4) - 1.05, Math.abs(y - 53) - 1.9) < 0) return { colors: COAL, by: -3 };
    if (Math.hypot(u - 7.2, (y - 49) * 1.3) < 1.7) return { colors: PINK, by: 1.2 };
    return u < 4.6 && Math.abs(y - 45.8 - u * u * 0.09) < 0.6 ? { colors: COAL, by: -1 } : 0;
  } },
  // Les bras : deux branches, une moufle rouge à chaque bout.
  { form: flip(join(stick([8.6, 32, 1], [18, 38, 3], 1.3, 1), stick([14.6, 35.8, 2.2], [15, 40.6, 2.4], 0.8, 0.6))), colors: OAK, base: 2.5, seam: 1, paint: post },
  { form: flip(join(egg([20, 39.6, 3.4], [3, 3.6, 2.8]), ball([17.6, 40.6, 4.6], 1.5))), colors: RED, base: 2.2, seam: 1, paint: (x, y) => (y < 37.4 ? { colors: CREAM, by: 1 } : 0) },
  // L'écharpe à raies, son nœud et son pan qui pend.
  { form: torus([0, 39.4, 0.6], 8, 2.3), colors: RED, base: 2, seam: 1, paint: (x, y, z) => (Math.floor((Math.atan2(x, z) + Math.PI) * 3.2) % 2 ? { colors: CREAM, by: 0.6 } : 0) },
  { form: join(ball([5.4, 38.6, 8.6], 2.5), stick([6, 37, 9], [8, 24, 11], 2.2, 2.7)), colors: RED, base: 2.1, seam: 1, paint: (x, y) => (Math.floor((y + 1) / 3.2) % 2 ? { colors: CREAM, by: 0.6 } : 0) },
  // Le chapeau haut de forme, un brin de houx au ruban.
  { form: join(cone([0, 58.6, -0.6], 1.5, 11.8, 11.4), cone([0, 59.6, -0.6], 11, 7.4, 8.2)), colors: COAL, base: 1.6, seam: 1 },
  { form: cone([0, 60.4, -0.6], 2.8, 8, 8.1), colors: RED, base: 2.4, seam: 1 },
  { form: join(egg([3.4, 62.6, 7.4], [2.7, 1.5, 1.2]), egg([7.4, 62.8, 5], [2.4, 1.5, 1.3])), colors: GREEN, base: 2.8, seam: 1 },
  { form: ball([5.6, 61.6, 7.4], 1.5), colors: RED, base: 3, seam: 0.8 },
  { form: stick([0, 50, 11], [1, 49, 17], 1.9, 0.6), colors: CARROT, base: 2.9, seam: 1, paint: (x, y, z) => (Math.floor(z * 0.9) % 3 === 0 ? -0.9 : 0) },
  { form: join(ball([0, 34, 10.2], 1.5), ball([0, 28.6, 10.6], 1.5)), colors: COAL, base: 1.2, seam: 0.8 },
];

const LOW = { plunge: 0.6, punch: 0.6, mellow: 0.6, away: 130 };
const LAID = { plunge: 0.86, punch: 0.5, mellow: 0.4 };
export const STRAND = [
  { id: 'bucket', parts: pail, snow: 2, view: { ...LOW, plunge: 0.66 } },
  { id: 'starfish', laid: 2, parts: starfish(CORAL, CREAM), view: LAID },
  { id: 'starfish_violet', laid: 2, parts: starfish(VIOLET, CREAM, 0.7), view: LAID },
  { id: 'seashells', laid: 3, parts: seashells, view: { ...LAID, plunge: 0.86 } },
  { id: 'souvenir_shell', parts: great, view: { ...LOW, plunge: 0.55 } },
  { id: 'sandcastle', parts: castle, view: LOW },
];
