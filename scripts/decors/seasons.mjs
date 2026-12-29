// Les rendez-vous de saison : le tas de feuilles de l'automne, le Pikachu de neige de l'hiver, les pétales du printemps.
import { lerp, Raster, TAU, valueNoise } from './kit.mjs';
import { LEAF, ramp } from './art.mjs';
import { hash } from './build.mjs';
import { CREAM, OAK, RED, flip } from './gifts.mjs';
import { ball, both, box, egg, join, stick, torus, turn } from './solid.mjs';
import { cloud } from './works.mjs';

const at = (n, make) => Array.from({ length: n }, (_, i) => make(i));

// ── Les feuilles mortes ──────────────────────────────────────────────────────
const RUST = ramp('#3a1a26 #5f2a24 #8a3f26 #b05c2e #cf8240 #e8ab62 #f8d59a');
const CRIMSON = ramp('#451428 #74202c #a83030 #d14b34 #ee7544 #fba66a #ffd8a4');
/** Une couleur par feuille : beaucoup d'or et d'orange, un peu de rouge, un peu de brun. */
const TINTS = [LEAF.gold, LEAF.autumn, LEAF.gold, CRIMSON, LEAF.autumn, LEAF.gold, RUST];
const tintOf = (a, b = 7) => TINTS[Math.floor(hash(a, b, 13) * TINTS.length)];

/** Le tas, couvert de feuilles qui se chevauchent : la plus proche l'emporte, et son bord fait de l'ombre à la suivante. */
const LEAFLET = 8;
const thatch = (x, y, z, n) => {
  const [u, v] = [x / LEAFLET, (z - y * 1.15) / (LEAFLET * 0.86)];
  let [best, second, own, side] = [9, 9, [0, 0], 0];
  for (let i = -1; i <= 1; i++)
    for (let j = -1; j <= 1; j++) {
      const [a, b] = [Math.floor(u) + i, Math.floor(v) + j];
      const [cx, cy] = [a + hash(a, b, 3), b + hash(b, a, 5)];
      const lean = hash(a, b, 9) * Math.PI;
      const [dx, dy] = [u - cx, v - cy];
      // Chaque feuille est plus longue que large, dans un sens à elle.
      const [p, q] = [dx * Math.cos(lean) + dy * Math.sin(lean), dy * Math.cos(lean) - dx * Math.sin(lean)];
      const d = Math.hypot(p * 0.8, q * 1.35);
      if (d < best) [second, best, own, side] = [best, d, [a, b], Math.abs(q)];
      else if (d < second) second = d;
    }
  const edge = second - best;
  return { colors: tintOf(...own), by: (edge < 0.1 ? -1.9 : edge < 0.2 ? -0.5 : 0.7) + (side < 0.075 && best < 0.45 ? 0.9 : 0) + (hash(own[1], own[0], 25) - 0.5) * 1.4 + (n[1] > 0.7 ? 0.2 : 0) };
};
/** Une feuille posée là, un peu relevée, avec sa nervure et sa queue. */
const leaf = ([x, y, z], size, yaw, tilt, seed) => {
  const blade = (form) => turn(turn(form, tilt, [0, 1], [x, y, z]), yaw, [0, 2], [x, y, z]);
  return [
    { form: blade((a, b, c) => egg([x, y, z], [size, 0.8, size * 0.62])(a, b + Math.abs(c - z) * 0.16, c) * 0.8), colors: tintOf(seed), base: 2.9, seam: 0.9, paint: (px, py, pz) => { const u = (px - x) * Math.cos(yaw) + (pz - z) * Math.sin(yaw); const v = (pz - z) * Math.cos(yaw) - (px - x) * Math.sin(yaw); return Math.abs(v) < 0.45 ? 1.1 : Math.abs(v) < 0.9 && u > 0 ? -0.5 : 0; } },
    { form: blade(stick([x - size, y, z], [x - size - 2.2, y + 0.6, z + 0.4], 0.5, 0.3)), colors: RUST, base: 2.2, seam: 0.7 },
  ];
};
/** Un tas de cette taille : `k` va de 0, quelques feuilles, à 1, de quoi plonger dedans. */
const leaves = (k, { wide, tall, deep, seed = 1 }) => {
  const [rx, ry, rz] = [wide * lerp(0.42, 1, k), tall * lerp(0.12, 1, k), deep * lerp(0.46, 1, k)];
  const mound = (x, y, z) => Math.min(egg([0, -1.5, -1], [rx, ry + 1.5, rz])(x, y, z), egg([-rx * 0.66, -1.5, rz * 0.26], [rx * 0.52, ry * 0.52 + 1.5, rz * 0.62])(x, y, z), egg([rx * 0.7, -1.5, rz * 0.22], [rx * 0.5, ry * 0.44 + 1.5, rz * 0.6])(x, y, z));
  const lift = (x, z) => Math.max(0.8, ry * Math.sqrt(Math.max(0, 1 - (x / rx) ** 2 - (z / rz) ** 2)) - 0.4);
  const on = Math.round(lerp(5, wide * 0.95, k));
  const around = Math.round(lerp(7, wide * 0.4, k));
  return [
    { form: (x, y, z) => mound(x, y, z) - valueNoise(x / 6, (y + z) / 6, 5 + seed) * 2.6 * k, colors: LEAF.gold, base: 1.9, paint: thatch },
    ...at(on, (i) => { const a = i * 2.4 + hash(i, seed, 3) * 0.7; const r = Math.sqrt((i + 0.6) / on) * 0.95; const [x, z] = [Math.cos(a) * rx * r, Math.sin(a) * rz * r]; return leaf([x, lift(x, z), z], 3 + hash(i, seed, 11) * 1.3, hash(i, seed, 5) * TAU, (hash(i, seed, 6) - 0.5) * 1.3, i * 3 + seed); }).flat(),
    ...at(around, (i) => { const a = -0.25 + (i / Math.max(1, around - 1)) * 3.6; const r = 1.08 + hash(i, seed, 21) * lerp(0.7, 0.22, k); return leaf([Math.cos(a) * rx * r, 0.7, Math.sin(a) * (rz * r + 2)], 2.7 + hash(i, seed, 12), hash(i, seed, 15) * TAU, 0.1, i * 5 + seed + 40); }).flat(),
  ];
};
/** Le grand tas grandit à chaque petit tas qu'on lui apporte. */
export const PILE = 5;
const PILE_SIZE = { wide: 36, tall: 30, deep: 23, seed: 4 };
/** Ce qui s'est perdu dans les feuilles : une pomme de pin, deux marrons. */
const lost = [
  { form: egg([-33, 3, 21], [3, 4, 3]), colors: OAK, base: 2.5, seam: 1, paint: (x, y) => (Math.floor(y * 1.1) % 2 ? -1 : 0.7) },
  { form: join(ball([33, 2.2, 21], 2.5), ball([37.4, 1.9, 18.4], 2.1)), colors: RUST, base: 2.9, seam: 0.9, paint: (x, y, z, n) => (n[1] > 0.8 ? 1.2 : 0) },
];
const pile = (stage) => leaves(stage / (PILE - 1), PILE_SIZE);
export const HEAP = 4;
const smallHeap = (stage) => leaves(stage / (HEAP - 1), { wide: 14, tall: 11.5, deep: 9.5, seed: 9 });

// ── La boule de neige qui roule, et le Pikachu de neige ──────────────────────
const SNOW = LEAF.snow;
const FLURRY = ramp('#7f9cca #b3c9e8 #d2e1f4 #e9f2fb #f8fbff #ffffff');
const COAL = ramp('#0f0c18 #1c1826 #2f2a3d #474159 #6a6480 #948fa8 #cbc8d8');
const BERRY = ramp('#4c1226 #86202f #c2343a #ea5648 #fb8a68 #ffc0a0 #ffeada');
/** Ses rayons, de la poignée de neige à la grosse boule ; deux sens, et autant d'images par tour. */
export const ROLL = { radii: [6, 8, 10, 12, 14], ways: 2, turns: 8 };
const rolling = (index) => {
  const { radii, ways, turns } = ROLL;
  const r = radii[Math.floor(index / (ways * turns))];
  const isAway = Math.floor(index / turns) % ways === 1;
  const angle = ((index % turns) / turns) * TAU;
  const [c, s] = [Math.cos(angle), Math.sin(angle)];
  /** Le point de la boule avant qu'elle ne roule : ses creux tournent avec elle. */
  const back = (x, y, z) => (isAway ? [x, (y - r) * c + z * s, z * c - (y - r) * s] : [x * c - (y - r) * s, x * s + (y - r) * c, z]);
  const dents = (x, y, z) => { const [a, b, d] = back(x, y, z); return valueNoise((a + d * 0.7 + 40) / (r * 0.42), (b - d * 0.6 + 40) / (r * 0.42), 6); };
  return [{ form: (x, y, z) => (ball([0, r, 0], r)(x, y, z) + dents(x, y, z) * r * 0.06) * 0.9, colors: SNOW, base: 2.8, paint: (x, y, z) => { const d = dents(x, y, z); return d > 0.72 ? -1.5 : d > 0.6 ? -0.7 : d < 0.2 ? 0.6 : 0; } }];
};

const lumpy = (form, size = 1) => (x, y, z) => (form(x, y, z) + valueNoise(x / 6 + z / 9, y / 6, 4) * 0.5 * size) * 0.86;
/** Il se monte morceau par morceau : le corps, la tête, les oreilles et la queue, le visage, l'écharpe. */
export const PAL = 5;
const BODY = 14;
const HEAD_AT = 34;
const pal = (stage) => [
  // La neige tassée à ses pieds.
  { form: join(egg([0, 0, 3], [19, 3, 11]), egg([-13, 0, 8], [9, 2.2, 5]), egg([14, 0, 6], [8, 2, 5])), colors: SNOW, soft: true, base: 2.8 },
  { form: lumpy(ball([0, BODY - 1, 0], BODY + 0.4)), colors: SNOW, base: 2.6, seam: 1.4 },
  ...(stage < 1 ? [] : [{ form: lumpy(egg([0, HEAD_AT, 0.6], [13.4, 11.6, 12.2])), colors: SNOW, base: 2.8, seam: 1.4, paint: (x, y, z) => {
    if (z < 4 || stage < 3) return 0;
    const u = Math.abs(x);
    // Des yeux de charbon avec leur éclat, un petit nez, et le sourire en deux arcs.
    if (Math.hypot(u - 5.4, (y - 36.6) * 0.92) < 1.95) return Math.hypot(u - 5.4 + (x > 0 ? 0.6 : -0.6), y - 37.6) < 0.75 ? { colors: CREAM, by: 3 } : { colors: COAL, by: -3 };
    if (Math.max(Math.abs(x) - 0.9, Math.abs(y - 34.2) - 0.55) < 0) return { colors: COAL, by: -2 };
    return u < 3.6 && Math.abs(y - 31.9 + Math.sin((u / 3.6) * Math.PI) * 1.1) < 0.55 ? { colors: COAL, by: -1 } : 0;
  } }]),
  ...(stage < 2 ? [] : [
    // Ses longues oreilles, au bout noirci de charbon, et sa queue en éclair.
    { form: flip(lumpy(stick([7, 43, 0.4], [15.4, 61, -0.6], 4.5, 1.9), 0.6)), colors: SNOW, base: 3.3, seam: 1.2, paint: (x, y) => (y > 55 - (Math.floor(Math.abs(x)) % 2) ? { colors: COAL, by: -0.6 } : 0) },
    { form: both(join(stick([11, 8, -8], [19, 12, -9], 2), stick([19, 12, -9], [16.4, 19, -9], 2.4), stick([16.4, 19, -9], [27, 24, -10], 2.8), stick([27, 24, -10], [24, 34, -10], 3.6, 4.4)), box([20, 20, -9], [14, 20, 1.9], 0.6)), colors: SNOW, base: 2.7, seam: 1.2, paint: (x, y) => (y < 12 ? { colors: OAK, by: 0.4 } : 0) },
    // Deux petites pattes sur le ventre, et les pieds.
    { form: flip(lumpy(egg([9.4, 19.6, 9.4], [3.6, 3, 3]), 0.5)), colors: SNOW, base: 2.9, seam: 1.1 },
    { form: flip(lumpy(egg([7.6, 1.8, 12.4], [4.6, 2.6, 4.2]), 0.5)), colors: SNOW, base: 2.9, seam: 1.1 },
  ]),
  // Deux baies bien rouges lui font les joues.
  ...(stage < 3 ? [] : [{ form: flip(egg([9.9, 31.6, 8], [2.7, 2.6, 2])), colors: BERRY, base: 2.8, seam: 1, paint: (x, y) => (Math.hypot(Math.abs(x) - 9.3, y - 32.6) < 0.9 ? 1.6 : 0) }]),
  ...(stage < 4 ? [] : [
    { form: torus([0, 25, 0.8], 9.4, 2.7), colors: RED, base: 2, seam: 1, paint: (x, y, z) => (Math.floor((Math.atan2(x, z) + Math.PI) * 3) % 2 ? { colors: CREAM, by: 0.6 } : 0) },
    { form: join(ball([-6.4, 24.4, 9.8], 2.9), stick([-6.8, 23, 10.4], [-9.6, 11, 14], 2.5, 3)), colors: RED, base: 2.1, seam: 1, paint: (x, y) => (y < 12.4 ? { colors: CREAM, by: 1 } : Math.floor((y + 1) / 3.4) % 2 ? { colors: CREAM, by: 0.6 } : 0) },
  ]),
];
/** L'écharpe roulée, que l'enfant tient à la main. */
const scarf = [
  { form: join(stick([-5, 3.6, 0], [5, 3.6, 0], 3.4)), colors: RED, base: 2.4, paint: (x, y, z, n) => (Math.abs(n[0]) > 0.7 ? (Math.floor(Math.hypot(y - 3.6, z) * 1.3) % 2 ? -1.2 : 0.4) : Math.floor((x + 40) / 2.6) % 2 ? { colors: CREAM, by: 0.6 } : 0) },
  { form: stick([3, 2.6, 2.6], [4, -3, 4], 1.8, 2), colors: RED, base: 2.4, seam: 1, paint: (x, y) => (y < 0.4 ? { colors: CREAM, by: 0.8 } : 0) },
];

// ── Les pétales ──────────────────────────────────────────────────────────────
/** Un pétale vu d'en haut : sa pointe claire, son cœur, son bord dans l'ombre ; et une fleur entière tombée de l'arbre. */
const PETALS = [['.ab', 'abc', 'bc.'], ['aab.', '.bbc'], ['a.', 'ab', '.c'], ['ba.', 'cba', '.cb'], ['.aa', 'bbc']];
const FLOWER = ['.a.a.', 'abbba', '.byb.', 'abcba', '.c.c.'];
const TONES = [{ a: LEAF.blossom[6], b: LEAF.blossom[5], c: LEAF.blossom[3] }, { a: LEAF.blossom[5], b: LEAF.blossom[4], c: LEAF.blossom[2] }, { a: LEAF.blossom[6], b: LEAF.blossom[4], c: LEAF.blossom[3] }];
/** Ce que la ronde des pétales laisse dans l'herbe : le vent les a déposés en longs bras qui tournent. */
const carpet = () => {
  const [w, h] = [134, 78];
  const image = new Raster(w, h);
  const lay = (rows, tones, x, y) => rows.forEach((row, j) => [...row].forEach((key, i) => { if (key !== '.') image.set(x + i, y + j, key === 'y' ? '#f6cf5c' : tones[key]); }));
  const shade = (rows, x, y) => rows.forEach((row, j) => [...row].forEach((key, i) => { if (key !== '.' && !image.opaque(x + i, y + j + 1)) image.set(x + i, y + j + 1, '#1f3d2a66'); }));
  const spots = at(640, (i) => {
    const r = Math.sqrt(hash(i, 3, 41));
    const a = hash(i, 5, 43) * TAU;
    // Trois bras qui s'enroulent, plus serrés au milieu ; le vent en a dispersé le bout.
    const arm = Math.cos((a - r * 3.4) * 3);
    return { keep: arm * 0.62 + 0.62 - r * 0.42 > hash(i, 7, 47) * 0.98, x: w / 2 + Math.cos(a) * r * (w / 2 - 5) + (hash(i, 9, 49) - 0.5) * 6, y: h / 2 + Math.sin(a) * r * (h / 2 - 5) + (hash(i, 11, 51) - 0.5) * 4, i };
  }).filter(({ keep }) => keep).sort((a, b) => a.y - b.y);
  const pieces = spots.map(({ x, y, i }) => ({ rows: hash(i, 2, 53) < 0.05 ? FLOWER : PETALS[Math.floor(hash(i, 1, 57) * PETALS.length)], tones: TONES[Math.floor(hash(i, 4, 59) * TONES.length)], x: Math.round(x - 2), y: Math.round(y - 1) }));
  for (const { rows, x, y } of pieces) shade(rows, x, y);
  for (const { rows, tones, x, y } of pieces) lay(rows, tones, x, y);
  return image;
};

// ── Ce qui vole ──────────────────────────────────────────────────────────────
/** Une feuille qui tourne sur elle-même : de face, penchée, par la tranche, penchée de l'autre côté. */
const TUMBLE = [
  ['..h.h..', '.hlhlh.', 'hllmllh', '.lmmmd.', '..lmd..', '...s...', '...s...'],
  ['....hh.', '..hhlh.', '.hlmld.', '.llmd..', 'slddd..', 's......'],
  ['..h....', '..lh...', '..ml...', '..mld..', '...ld..', '...s...', '...s...'],
  ['.hh....', '.hlhh..', '.dlmlh.', '..dmll.', '..dddls', '......s'],
];
/** Quatre images par sorte, dans l'ordre où elles défilent. */
const strip = (size, kinds) => () => {
  const image = new Raster(size * kinds.length * 4, size);
  kinds.forEach(({ shapes, tones }, k) => shapes.forEach((rows, i) => {
    const [x0, y0] = [(k * 4 + i) * size + Math.floor((size - rows[0].length) / 2), Math.floor((size - rows.length) / 2)];
    rows.forEach((row, y) => [...row].forEach((key, x) => { if (key !== '.') image.set(x0 + x, y0 + y, tones[key]); }));
  }));
  return image;
};
const leafTones = (colors) => ({ h: colors[5], l: colors[4], m: colors[3], d: colors[2], s: RUST[1] });
const FALLING_LEAVES = [LEAF.gold, LEAF.autumn, CRIMSON, RUST].map((colors) => ({ shapes: TUMBLE, tones: leafTones(colors) }));
const FALLING_PETALS = TONES.map((tones) => ({ shapes: PETALS.slice(0, 4), tones }));

const LOW = { plunge: 0.36, punch: 0.6 };
export const SEASONS = [
  { id: 'leaf_pile', parts: () => [...pile(PILE - 1), ...lost], girth: 40 },
  { id: 'leaf_mound', parts: pile, frames: PILE, stages: true, girth: 40 },
  { id: 'leaf_heap', parts: smallHeap, frames: HEAP, flat: true },
  { id: 'snow_roll', parts: rolling, frames: ROLL.radii.length * ROLL.ways * ROLL.turns, flat: true, view: { plunge: 0.5, punch: 0.6 } },
  { id: 'snow_pal', parts: () => pal(PAL - 1), view: LOW, girth: 26 },
  { id: 'snow_pal_stages', parts: pal, frames: PAL, stages: true, view: LOW, girth: 26 },
  { id: 'snow_scarf', parts: () => scarf, flat: true, view: { plunge: 0.6, punch: 0.6 } },
  // La neige qui vole : de quoi cacher tout le bonhomme, ou seulement sa tête.
  { id: 'snow_cloud', draw: cloud(FLURRY, 1.25) },
  { id: 'snow_puff', draw: cloud(FLURRY, 0.7) },
  { id: 'petal_carpet', draw: carpet },
  { id: 'fall_leaves', draw: strip(9, FALLING_LEAVES) },
  { id: 'fall_petals', draw: strip(5, FALLING_PETALS) },
];
