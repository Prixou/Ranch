// La carte du monde de la fenêtre « Explorer » : une seule terre dessinée sur un vieux parchemin. Falaises, terrasses,
// rivière et chemins sont calculés d'un seul tenant, puis chaque pixel va sur le calque de son lieu : mis bout à bout,
// les calques redonnent l'image entière.
import { clamp, mix, random, Raster, TAU, valueNoise } from './kit.mjs';
import { LEAF, NEEDLE, ramp } from './art.mjs';
import { crag } from './alps.mjs';
import { prism } from './cave.mjs';
import { FROST } from './frost.mjs';
import { BLUE, CREAM, DARK, GOLD, OAK, PINK, RED, ROOF, STONE, TEAL } from './gifts.mjs';
import { ball, both, box, carve, castOf, cone, cut, egg, hoop, join, stick, turn } from './solid.mjs';
import { SNOW, SUMMIT } from './summit.mjs';
import { VOLCANO, mount } from './volcano.mjs';

/** Taille de la carte ; l'eau déborde de `spill` tout autour. */
export const ATLAS = { width: 440, height: 400, spill: 50 };
const { width: W, height: H } = ATLAS;

const SOIL = ramp('#2e1b28 #4a2c3a #6b4342 #8d5c4a #ad7a57 #c99a6c #e0b98a');
const VIOLET = ramp('#3c1a78 #6a36b8 #9a62e2 #c493f6 #e4c6ff #f8ecff #ffffff');
const BASALT = ramp('#1a121c #33232e #4e3840 #6b5054 #8d6e6c #b59590 #dcc6bc');
const EARTH = ramp('#4a2c3a #6b4342 #8d5c4a #ad7a57 #c99a6c #e0b98a');
/** Un pays : son sol, la roche de ses falaises, son cœur, son altitude, et son poids face à ses voisins. */
const LANDS = {
  snow: { colors: ramp('#8ea9d8 #b3caea #d2e1f5 #e6f0fb #f5faff #ffffff'), rock: ramp('#3c4a80 #5a6fa8 #7f98c8 #a5bde0 #cadcf0 #eef6fd'), at: [84, 138], tall: 24, pull: 4 },
  mountain: { colors: ramp('#3f6a4c #568a50 #72a457 #8fba66 #aed080 #cfe5a2'), rock: ramp('#3d3a55 #59566f #7b788d #9e9ba9 #bfbcc3 #dedbdc'), at: [218, 122], tall: 32, pull: 4 },
  volcano: { colors: ramp('#3a2731 #533b43 #6b4f52 #836462 #9c7c74 #b8988a'), rock: ramp('#20161f #35252f #4c3740 #664c50 #826464 #a08078'), at: [356, 128], tall: 24 },
  forest: { colors: ramp('#1f5a40 #2f7644 #439048 #5ba84d #7cc05a #a4d673'), rock: EARTH, at: [78, 234], tall: 16 },
  ranch: { colors: ramp('#2f7442 #46923f #62ad45 #7fc452 #a0d766 #c6e98a'), rock: EARTH, at: [212, 230], tall: 8, pull: 10 },
  cave: { colors: ramp('#2a2450 #3d3570 #514a8c #6761a4 #827dbc #a8a4d8'), rock: ramp('#1d1638 #30265a #483b7c #64569c #8678ba #aea2d6'), at: [360, 226], tall: 16 },
  beach: { colors: ramp('#c48d56 #dcb06e #edcb88 #f7dfa2 #fdedbe #fff8dc'), rock: EARTH, at: [118, 326], tall: 0, pull: 4 },
  fair: { colors: ramp('#4c8a3e #6ba645 #8abd4f #abd061 #cbe07c #e6efa2'), rock: EARTH, at: [312, 322], tall: 8 },
};

/** Une miniature : les morceaux d'un décor, réduits de `k`. */
const shrink = (parts, k) => parts.map(({ form, paint, ...part }) => ({ ...part, seam: (part.seam ?? 2.2) * k, form: (x, y, z) => form(x / k, y / k, z / k) * k, paint: paint && ((x, y, z, n) => paint(x / k, y / k, z / k, n)) }));
/** Place laissée sous le pied, pour ce qui avance vers nous. */
const apron = (wide) => Math.max(12, Math.ceil(wide * 0.62));
const sculpt = (parts, wide, tall) => carve(wide * 2, tall + 4 + apron(wide), parts, { foot: tall + 4, reach: 120, plunge: 0.55, punch: 0.5, ink: '#2a1c33' });
const parts = (list, id, k) => shrink(list.find((ware) => ware.id === id).parts(0), k);

const leafy = (x, y, z) => valueNoise((x + z) / 2, (y - z * 0.5) / 1.8, 5) * 1.1;
const oak = (colors, r = 7) => [
  { form: stick([0, 0, 0], [0, r, 0], 1.7, 1.3), colors: DARK, base: 2.4 },
  { form: join(ball([0, r * 1.75, 0], r), ball([-r * 0.7, r * 1.35, 1], r * 0.66), ball([r * 0.75, r * 1.3, 1], r * 0.62)), colors, base: 2.5, paint: leafy },
];
const fir = (colors, h = 20, isWhite = false) => [
  { form: stick([0, 0, 0], [0, 4, 0], 1.6, 1.4), colors: DARK, base: 2.4 },
  ...[[0.14, 0.46, 0.34], [0.36, 0.42, 0.27], [0.58, 0.42, 0.19]].map(([y, tall, r]) => ({ form: cone([0, y * h, 0], tall * h, r * h, 0.3), colors, base: 2.3, seam: 0.8, paint: (x, py, z) => (isWhite && valueNoise((x + z) / 2.4, py / 2.4, 7) > -0.15 ? { colors: SNOW, by: 1 } : leafy(x, py, z) * 0.7) })),
];
const palm = (lean = 5) => [
  { form: join(stick([0, 0, 0], [lean * 0.4, 9, 0], 1.8, 1.4), stick([lean * 0.4, 9, 0], [lean, 18, 0], 1.4, 1.1)), colors: OAK, base: 3, paint: (x, y) => (Math.floor(y / 2) % 2 ? 0.5 : -0.5) },
  { form: join(...Array.from({ length: 7 }, (_, i) => { const a = (i / 7) * TAU + 0.3; const [c, s] = [Math.cos(a), Math.sin(a)]; return join(stick([lean, 18, 0], [lean + c * 6, 20.4, s * 6], 1.2, 1.7), stick([lean + c * 6, 20.4, s * 6], [lean + c * 11, 15.6, s * 11], 1.7, 0.5)); })), colors: LEAF.summer, base: 3, seam: 1 },
];
/** Une maisonnette : murs clairs, toit à deux pans qui déborde, porte et fenêtres allumées. */
const cottage = (roof, [w, h, d], wall = CREAM) => {
  const pitch = (y, x) => (y - h - w * 0.86) * 0.74 + Math.abs(x) * 0.7;
  return [
    { form: box([0, h / 2, 0], [w, h / 2, d], 0.4), colors: wall, base: 2.8, paint: (x, y, z, n) => (n[2] < 0.6 ? 0 : Math.abs(x) < w * 0.22 && y < h * 0.72 ? { colors: DARK, by: 0.4 } : Math.abs(Math.abs(x) - w * 0.62) < w * 0.18 && y > h * 0.34 && y < h * 0.72 ? { colors: GOLD, by: 1.6 } : y < 1.6 ? { colors: STONE, by: 0 } : 0) },
    { form: both((x, y) => pitch(y, x), box([0, h + w * 0.4, 0], [w + 2.4, w, d + 2], 0), (x, y) => h - 1.4 - y), colors: roof, base: 2.7, seam: 1, paint: (x, y, z, n) => (n[2] > 0.7 ? { colors: Math.abs(pitch(y, x)) < 1.6 ? roof : wall, by: Math.hypot(x, y - h - w * 0.28) < w * 0.17 ? 3 : 0 } : Math.floor((y + 40) / 2.2) % 2 ? 0.4 : -0.5) },
  ];
};
const tent = (one, two, r = 10, h = 11) => [
  { form: cone([0, 0, 0], h, r, r * 0.96), colors: CREAM, base: 2.9, paint: (x, y, z) => (Math.floor((Math.atan2(z, x) / TAU + 1) * 14) % 2 ? { colors: one, by: 0.5 } : 0) },
  { form: cone([0, h - 1, 0], h * 0.95, r * 1.2, 0.6), colors: CREAM, base: 2.8, seam: 1, paint: (x, y, z) => (Math.floor((Math.atan2(z, x) / TAU + 1) * 14) % 2 ? { colors: one, by: 0.3 } : 0) },
  { form: stick([0, h * 1.9, 0], [0, h * 2.4, 0], 0.7), colors: DARK },
  { form: egg([2.6, h * 2.32, 0], [2.8, 1.6, 0.8]), colors: two, base: 3 },
];
const wheel = () => {
  const [y, r] = [27, 20];
  const cabins = Array.from({ length: 8 }, (_, i) => [Math.cos((i / 8) * TAU + 0.2) * r, y + Math.sin((i / 8) * TAU + 0.2) * r, [RED, GOLD, TEAL, PINK][i % 4]]);
  return [
    { form: join(stick([-11, 0, 4], [0, y, 4], 1.5), stick([11, 0, 4], [0, y, 4], 1.5), stick([-11, 0, -4], [0, y, -4], 1.4), stick([11, 0, -4], [0, y, -4], 1.4)), colors: CREAM, base: 2.6 },
    { form: join(hoop([0, y, 0], r, 1.3), hoop([0, y, 0], r * 0.55, 0.7), ...cabins.map(([x, cy]) => stick([0, y, 0], [x, cy, 0], 0.6))), colors: ROOF, base: 3.4, seam: 1 },
    { form: ball([0, y, 5], 3), colors: GOLD, base: 3 },
    ...cabins.map(([x, cy, colors]) => ({ form: join(box([x, cy - 3.4, 1.6], [2.8, 2.2, 2.4], 1), egg([x, cy - 0.6, 1.6], [3.4, 1.6, 2.8])), colors, base: 3, seam: 0.8 })),
    { form: box([0, 1.2, 1], [15, 1.4, 7], 0.6), colors: OAK, base: 3 },
  ];
};
const DUSK = ramp('#1a1434 #2f2656 #463a78 #5f5096 #7d6cb4 #a392d2 #cfc4ee');
const GLOW = ramp('#120c2c #1f1a4c #2c3c84 #3c74b8 #5cb8dc #a4ecf4 #f0ffff');
const lift = (part, x0, y0, z0) => ({ ...part, form: (x, y, z) => part.form(x - x0, y - y0, z - z0), paint: part.paint && ((x, y, z, n) => part.paint(x - x0, y - y0, z - z0, n)) });
/** L'entrée de la grotte : une falaise en aiguilles, une gueule à stalactites d'où monte une lueur, et la mine avec son wagonnet. */
const cavern = () => {
  // Des gradins de roche : chacun sa falaise claire à l'arête, sombre au pied, et sa mousse sur le dessus.
  const step = ([cx, cy, cz], size, seed) => { const body = crag([cx, cy, cz], size, seed, 7); return (x, y, z) => (body(x, y, z) + Math.max(0, valueNoise((x + z * 0.5) / 5, y / 40, seed)) * 2.2) * 0.75; };
  const mouth = (x, y, z) => Math.max(Math.hypot(x - 3, Math.max(0, y - 11) * 1.05) - 17.5 + valueNoise(x / 4, y / 4, 6) * 1.6, 2 - z);
  const adit = (x, y, z) => Math.max(Math.abs(x + 38) - 6, y - 12, 8 - z);
  const rockPaint = (x, y, z, n) => {
    if (mouth(x, y, z) < 0.9) {
      if (z > 13) return 1.5;
      // Le fond : noir en haut, une lueur bleue qui monte du sol.
      return { colors: GLOW, by: clamp(1.2 - Math.hypot((x - 3) / 8, y / 8) * 1.6 + valueNoise(x / 3, y / 3, 8) * 0.6, -3, 2) };
    }
    if (adit(x, y, z) < 0.8) return { colors: GLOW, by: -3 };
    if (n[1] > 0.8) return { colors: ramp('#1c2f52 #27506e #35797f #4fa88f #82d0a4 #bcebc0'), by: valueNoise(x / 4, z / 4, 4) * 0.6 };
    return valueNoise((x + z) / 3, y / 16, 6) * 0.9 + (Math.abs(valueNoise((x + z * 0.5) / 5, y / 40, 9)) < 0.08 ? -1.3 : 0) - (n[0] > 0.35 ? 0.7 : 0);
  };
  const rock = (form) => ({ form: cut(form, mouth, adit), colors: DUSK, base: 2.7, seam: 1.6, paint: rockPaint });
  const teeth = (list, isUp) => ({ form: join(...list.map(([x, y, h, w]) => (isUp ? stick([x, 0, 15], [x, h, 15], w, 0.3) : stick([x, y, 13], [x, y - h, 13], w, 0.3)))), colors: DUSK, base: 3, seam: 0.8 });
  const gem = (x, y, z, h, w, a, colors, seed) => lift(prism([0, 0], h, w, colors, [a, 0.12], seed), x, y, z);
  return [
    rock(step([3, 16, 0], [31, 25, 22], 5)),
    rock(step([-36, 9, 2], [17, 15, 17], 8)),
    rock(step([38, 10, 0], [16, 18, 18], 11)),
    rock(step([-10, 36, -10], [21, 21, 14], 14)),
    rock(step([19, 33, -11], [18, 16, 13], 17)),
    rock(step([-3, 55, -16], [11, 15, 9], 19)),
    rock(step([-31, 24, -9], [11, 13, 10], 23)),
    teeth([[-8, 27, 6, 2.1], [-3, 30, 9, 2.4], [3, 31, 5, 2], [9, 30, 10, 2.5], [14, 27, 6, 2]], false),
    teeth([[-12, 0, 6, 2.6], [18, 0, 8, 2.8]], true),
    gem(-3, 0, 9, 10, 2.8, -0.24, BLUE, 1), gem(3, 0, 6, 15, 3.4, 0.06, VIOLET, 2), gem(9, 0, 9, 9, 2.6, 0.36, PINK, 3),
    gem(29, 25, 4, 21, 4.4, 0.26, VIOLET, 4), gem(23, 26, 6, 13, 3.2, -0.12, BLUE, 5), gem(-24, 22, 8, 17, 3.8, -0.26, PINK, 6), gem(-30, 21, 9, 10, 2.8, -0.6, VIOLET, 7), gem(46, 0, 16, 15, 3.4, 0.24, BLUE, 8), gem(41, 0, 18, 9, 2.6, -0.2, PINK, 9),
    // La mine : son cadre de bois, une lanterne, des rails et un wagonnet plein de cristaux.
    ...[
      { form: join(box([-39, 7, 14], [1.6, 7, 1.8], 0.2), box([-25, 7, 14], [1.6, 7, 1.8], 0.2), box([-32, 14.6, 14], [9.6, 1.7, 2], 0.2)), colors: OAK, base: 3, seam: 1 },
      { form: ball([-32, 11, 16], 1.7), colors: GOLD, base: 4.6, seam: 0.6 },
      { form: join(stick([-35, 0.6, 8], [-33, 0.6, 44], 0.7), stick([-29, 0.6, 8], [-26, 0.6, 44], 0.7)), colors: STONE, base: 3.4, seam: 0.5 },
      { form: join(...[14, 20, 26, 32, 38].map((z, i) => box([-31.6 + i * 0.5, 0.2, z], [5, 0.6, 1], 0.1))), colors: OAK, base: 2.4, seam: 0.5 },
      { form: join(box([-31, 5.4, 27], [5.4, 3, 4], 0.8), ball([-34, 1.8, 31], 1.7), ball([-28, 1.8, 31], 1.7)), colors: ROOF, base: 2.8, seam: 1 },
      { form: join(ball([-33, 9, 27], 2.4), ball([-29, 9.4, 26], 2.6), ball([-31, 9.4, 29], 2)), colors: BLUE, base: 3.6, seam: 0.7 },
    ].map((part) => lift(part, -6, 0, 4)),
  ];
};

/** Un pic : des arêtes vives qui se dédoublent vers le bas, des couloirs de neige, des bancs de roche, des alpages au pied. */
const peak = ([cx, cz], tall, r, seed) => {
  const next = random(seed);
  const [twist, count] = [next() * TAU, 5 + Math.floor(next() * 2)];
  const fold = (t) => Math.abs((((t % 1) + 1) % 1) * 2 - 1);
  const around = (x, y, z) => Math.atan2((z - cz) * 1.2, x - cx) + twist + valueNoise(y / 17, x / 40, seed) * 0.32;
  const form = (x, y, z) => {
    const t = clamp(y / tall, 0, 1);
    const a = (around(x, y, z) / TAU) * count;
    const ridge = 0.6 + 0.5 * fold(a) + 0.2 * fold(a * 2 + 0.3 + y / 60) * (1 - t);
    const rough = valueNoise((x + z) / 6, y / 8, seed) * 1.9 + valueNoise((x - z) / 2.6, y / 3.6, seed + 4) * 0.8;
    return Math.max((Math.hypot(x - cx, (z - cz) * 1.2) - (1 - t) ** 0.86 * r * ridge - rough * Math.min(1, (1 - t) * 3)) * 0.5, y - tall, -y);
  };
  return {
    form, colors: CRAG, base: 2, seam: 1.4,
    paint: (x, y, z, n) => {
      const t = y / tall;
      const a = (around(x, y, z) / TAU) * count;
      const line = 0.5 - fold(a * 2 + 0.3) * 0.24 + valueNoise((x - z) / 4, y / 6, seed + 2) * 0.12 - n[1] * 0.12;
      // Le versant à l'ombre est franchement bleu ; la roche perce la neige là où c'est raide.
      const dusk = n[0] > 0.12 ? -1.7 : n[0] > -0.12 ? -0.5 : 0.5;
      const bare = valueNoise((x + z) / 3.4, (y - (x - cx) * 0.8) / 7, seed + 9) > 0.34 + t * 0.12;
      if (tall > 50 && t > line && !bare) return { colors: SNOW, by: dusk + valueNoise((x + z) / 3, y / 9, seed) * 0.4 + (t - line < 0.03 ? -0.8 : 0) };
      if (y < 7 + valueNoise(x / 4, z / 4, seed + 7) * 6 + n[1] * 7) return { colors: LEAF.summer, by: valueNoise(x / 2.4, y / 2.4, 3) * 0.9 - 0.2 };
      const bed = (y + (x - cx) * 0.34) / 5.5 + valueNoise(x / 10, z / 10, 5) * 0.7;
      return dusk * 0.6 + valueNoise((x + z) / 1.9, y / 9, seed + 1) * 0.9 + (((bed % 1) + 1) % 1 < 0.2 ? -1.1 : Math.floor(bed) % 2 ? 0.35 : -0.15);
    },
  };
};
const CRAG = ramp('#2a2744 #434261 #5f607f #81839d #a7a8ba #cfced6 #f1eff0');
/** Le massif : sept pics, un drapeau au sommet, et la cascade où naît la rivière. */
const massif = () => [
  peak([2, -2], 104, 38, 4), peak([-34, -8], 82, 31, 9), peak([36, -8], 74, 30, 12), peak([-60, 2], 46, 21, 3), peak([60, 2], 43, 20, 7), peak([-20, 17], 42, 20, 15), peak([40, 16], 34, 17, 20),
  ...[[[17, 38, 16], [18, 27, 21], 1.3, 1.9], [[19, 25, 22], [17.6, 13, 26], 1.9, 2.5], [[18.4, 11, 27], [19, 0, 32], 2.4, 3.6]].map(([from, to, w, v]) => ({ form: stick(from, to, w, v), colors: ramp('#2a7dc4 #3f9ad6 #5fb9e4 #8ad6ee #c4f0fa #f2fdff #ffffff'), base: 2.8, paint: (x, y) => valueNoise(x / 0.9, y / 6, 5) * 2 })),
  { form: join(ball([15.5, 0.6, 33], 2.2), ball([19, 0.8, 34], 2.6), ball([22.6, 0.6, 33], 2.1)), colors: SNOW, base: 4 },
  { form: stick([2, 102, -2], [2, 113, -2], 0.6), colors: DARK, base: 3 },
  { form: box([5.4, 110.4, -2], [3, 2, 0.5], 0.2), colors: RED, base: 3.2 },
];
const parasol = (colors) => [{ form: stick([0, 0, 0], [1.4, 11, 0], 0.8), colors: CREAM, base: 3 }, { form: both(egg([1.6, 10, 0], [8, 6, 8]), (x, y) => 10 - y), colors: CREAM, base: 3, paint: (x, y, z) => (Math.floor((Math.atan2(z, x - 1.6) / TAU + 1) * 8) % 2 ? { colors, by: 0.4 } : 0) }];
const jetty = () => [{ form: join(box([0, 3, 0], [5, 0.9, 17], 0.2), ...[-14, -4, 6, 15].flatMap((z) => [stick([-5, 0, z], [-5, 5.4, z], 1.1), stick([5, 0, z], [5, 5.4, z], 1.1)])), colors: OAK, base: 3, paint: (x, y, z) => (Math.abs(((z % 3) + 3) % 3) < 0.8 ? -1 : 0) }];
const boat = () => [{ form: cut(egg([0, 2, 0], [10, 4.4, 5]), egg([0, 4.6, 0], [8, 3.4, 3.6]), (x, y) => y - 5), colors: ROOF, base: 3 }, { form: stick([0, 1, 0], [0, 20, 0], 0.7), colors: DARK }, { form: both(turn((x, y, z) => Math.abs(z) - 0.8, 0.2, [0, 2]), (x, y) => Math.max(1 - x, x - 1 + (y - 18) * 0.62, 6 - y)), colors: CREAM, base: 3.4 }];
const rockery = (colors, seed) => [{ form: join(crag([0, 3, 0], [7, 6, 5], seed), crag([6, 1, 3], [4, 4, 3], seed + 3)), colors, base: 2.4 }];

const inn = () => {
  const [w, h, d] = [15, 14, 11];
  return [
    ...cottage(ROOF, [w, h, d]),
    { form: box([w + 7, 5.5, 1], [8, 5.5, 8], 0.4), colors: CREAM, base: 2.6, paint: (x, y, z, n) => (n[2] > 0.6 && Math.abs(x - w - 8) < 2.6 && y > 3 && y < 8 ? { colors: GOLD, by: 1.6 } : 0) },
    { form: both(turn(box([w + 7, 12.6, 1], [10, 1.2, 10], 0.4), 0, [0, 1])), colors: ROOF, base: 2.8, seam: 1, paint: (x, y, z) => (Math.floor((z + 40) / 2.4) % 2 ? 0.4 : -0.5) },
    { form: box([-8, h + 13, -4], [2.2, 6, 2.2], 0.3), colors: STONE, base: 2.6 },
    { form: join(egg([-8, h + 22, -4], [2.6, 2.2, 2.2]), egg([-5.4, h + 26, -4], [3.4, 2.8, 2.8])), colors: CREAM, base: 3.6, seam: 1 },
    { form: box([0, 0.8, d + 3], [6, 0.9, 2.6], 0.2), colors: OAK, base: 3 },
  ];
};
const lighthouse = () => [
  { form: crag([0, 1, 0], [13, 6, 9], 7), colors: STONE, base: 2.3 },
  { form: cone([0, 4, 0], 26, 5.4, 3.6), colors: CREAM, base: 2.8, paint: (x, y) => (Math.floor((y - 4) / 5.2) % 2 ? { colors: RED, by: 0.2 } : 0) },
  { form: cone([0, 30, 0], 1.4, 5.4), colors: DARK, base: 2.6 },
  { form: cone([0, 31, 0], 5, 2.9), colors: GOLD, base: 4 },
  { form: cone([0, 36, 0], 4.6, 4.6, 0.3), colors: RED, base: 2.8 },
];
const bales = () => [[-5, 0], [5, 1], [0, -5, 6]].map(([x, z, y = 0]) => ({ form: box([x, y + 3, z], [4.4, 3, 3.4], 1), colors: GOLD, base: 2.6, seam: 1, paint: (px, py) => (Math.abs(px - x) < 0.7 ? -1 : (Math.floor(py) % 2) * 0.4) }));
const fence = (n) => [{ form: join(...Array.from({ length: n + 1 }, (_, i) => stick([(i - n / 2) * 7, 0, 0], [(i - n / 2) * 7, 5, 0], 0.9)), box([0, 3.6, 0], [n * 3.5, 0.7, 0.5], 0)), colors: OAK, base: 3.6 }];

// ── Le relief ────────────────────────────────────────────────────────────────
/** Hauteur d'une terrasse. */
const STEP = 8;
/** De petites îles au large : x, y, rayon, lieu. */
const ISLETS = [[44, 372, 15, 'beach'], [424, 190, 9, 'cave'], [404, 356, 15, 'fair'], [428, 66, 10, 'volcano']];
const near = (x, y) => ISLETS.reduce((best, islet) => { const c = (islet[2] - Math.hypot(x - islet[0], (y - islet[1]) * 1.5)) * 0.9 + valueNoise(x / 6, y / 5, 3) * 3; return c > best[0] ? [c, islet[3]] : best; }, [-Infinity, null]);
/** Distance à la côte : positive sur la terre. */
const shore = (x, y) => {
  const [u, v] = [(x - 218) / 196, (y - 226) / 152];
  const a = Math.atan2(v, u);
  const bays = Math.exp(-(((x - 214) / 22) ** 2 + ((y - 384) / 40) ** 2)) * 0.34 + Math.exp(-(((x - 8) / 40) ** 2 + ((y - 282) / 16) ** 2)) * 0.26 + Math.exp(-(((x - 432) / 44) ** 2 + ((y - 276) / 15) ** 2)) * 0.24;
  const cape = Math.exp(-(((x - 420) / 38) ** 2 + ((y - 132) / 40) ** 2)) * 0.11;
  return (1 + cape - Math.hypot(u, v) * (1 - 0.11 * Math.abs(Math.sin(a * 2))) - bays + valueNoise(Math.cos(a) * 3.2, Math.sin(a) * 3.2, 21) * 0.09 + valueNoise(Math.cos(a) * 11, Math.sin(a) * 11, 4) * 0.045) * 130;
};
const coast = (x, y) => Math.max(shore(x, y), near(x, y)[0]);

/** Une ligne souple passant par tous ses points. */
const flow = (points) => points.slice(1).flatMap((b, i) => {
  const [p, a, q] = [points[i - 1] ?? points[i], points[i], points[i + 2] ?? b];
  return Array.from({ length: 10 }, (_, k) => { const t = k / 10; return [0, 1].map((n) => 0.5 * (2 * a[n] + (b[n] - p[n]) * t + (2 * p[n] - 5 * a[n] + 4 * b[n] - q[n]) * t * t + (3 * a[n] - p[n] - 3 * b[n] + q[n]) * t ** 3)); });
}).concat([points.at(-1)]);
const away = (line, x, y) => { let best = Infinity; for (const [a, b] of line) best = Math.min(best, Math.hypot(x - a, (y - b) * 1.25)); return best; };
const RIVER = flow([[241, 137], [242, 150], [238, 176], [252, 204], [250, 238], [238, 268], [222, 300], [214, 340], [214, 400]]);
const ROADS = [
  [[200, 246], [160, 252], [122, 240], [92, 250], [58, 244]],
  [[186, 249], [170, 276], [150, 296], [134, 322], [126, 346]],
  [[200, 246], [226, 252], [250, 250], [276, 252], [312, 246], [350, 254]],
  [[276, 252], [284, 278], [298, 300], [306, 330]],
  [[200, 246], [212, 222], [206, 196], [192, 172], [176, 160]],
  [[192, 174], [150, 170], [134, 164], [116, 162]],
  [[290, 252], [306, 222], [316, 192], [340, 166]],
].map(flow);
const pathAt = (x, y) => { let best = Infinity; for (const road of ROADS) best = Math.min(best, away(road, x, y)); return best + valueNoise(x / 6, y / 5, 8) * 0.9; };
const riverAt = (x, y) => away(RIVER, x, y) - 3.4 - clamp((y - 200) / 60, 0, 2.6) + valueNoise(x / 8, y / 7, 12) * 1.2;
const pondAt = (x, y) => Math.min(...[[168, 226, 15, 6.5], [92, 168, 17, 6]].map(([a, b, rx, ry]) => (Math.hypot((x - a) / rx, (y - b) / ry) - 1) * ry + valueNoise(x / 7, y / 6, 6) * 1.4));

/** Le terrain : lieu, altitude et distance à la côte de chaque point du sol, relevés au demi-pixel. */
const survey = () => {
  const rows = (H + 50) * 2;
  const [tall, who, edge] = [new Float32Array(W * rows), new Array(W * rows).fill(null), new Float32Array(W * rows)];
  for (let j = 0; j < rows; j++)
    for (let x = 0; x < W; x++) {
      const y = j / 2;
      const c = coast(x, y);
      const i = j * W + x;
      edge[i] = c;
      if (c <= 0) continue;
      const [isle, at] = near(x, y);
      // Les frontières ondulent : le pays d'un point est celui du cœur le plus proche d'un point voisin tiré par le bruit.
      const [px, py] = [x + valueNoise(x / 90, y / 17, 31) * 19 + valueNoise(x / 40, y / 5, 71) * 4, (y + valueNoise(x / 18, y / 90, 47) * 13 + valueNoise(x / 5, y / 40, 72) * 3.4) * 1.12];
      let [best, land] = [Infinity, null];
      const gaps = Object.entries(LANDS).map(([id, { at: [a, b], pull = 0 }]) => { const d = Math.hypot(px - a, py - b * 1.12) - pull; if (d < best) [best, land] = [d, id]; return d; });
      let [sum, weight] = [0, 0];
      Object.values(LANDS).forEach((one, k) => { const w = Math.exp((best - gaps[k]) / 9); sum += one.tall * w; weight += w; });
      if (isle > 0) land = at;
      const rise = isle > 0 ? (at === 'beach' ? 0 : 5) : Math.max(0, Math.floor((sum / weight + valueNoise(x / 17, y / 14, 88) * 3.4) / STEP + 0.5) * STEP);
      who[i] = land;
      tall[i] = rise + Math.min(c * 0.45, 4) - (Math.min(riverAt(x, y), pondAt(x, y)) < 0 ? 2 : 0);
    }
  // Un grain de terre perdu au large n'est pas une île.
  const seen = new Uint8Array(W * rows);
  for (let start = 0; start < W * rows; start++) {
    if (seen[start] || !who[start]) continue;
    const patch = [start];
    seen[start] = 1;
    for (let k = 0; k < patch.length; k++) for (const i of [patch[k] - 1, patch[k] + 1, patch[k] - W, patch[k] + W]) if (who[i] && !seen[i]) { seen[i] = 1; patch.push(i); }
    if (patch.length < 260) for (const i of patch) { who[i] = null; tall[i] = 0; edge[i] = -9; }
  }
  return { rows, tall, who, edge };
};

/** Ce qui se dresse sur la terre : [pays, morceaux, x, y du pied au sol, demi-largeur, hauteur]. `sea` : posé sur l'eau. */
const scenes = () => {
  const list = [];
  const put = (land, shapes, x, y, wide, tall) => list.push({ land, shapes, x, y, wide, tall });
  const memo = new Map();
  const kind = (key, make) => memo.get(key) ?? memo.set(key, make()).get(key);
  const firs = [16, 19, 22].map((h) => [fir(NEEDLE.summer, h), h]);
  const whites = [16, 19, 23].map((h) => [fir(NEEDLE.summer, h, true), h]);
  const oaks = [[6, LEAF.summer], [7.4, LEAF.summer], [8.6, LEAF.summer], [7, ramp('#1b4a3a #2a6a44 #3f8a4a #5ca652 #84c062 #b0d880 #dcf0a8')]].map(([r, colors]) => [oak(colors, r), r * 3]);
  const pinks = [[oak(PINK, 6.4), 20]];
  const palms = [5, -5, 3].map((lean) => [palm(lean), 24]);
  const tree = (land, [shapes, tall], x, y) => put(land, shapes, x, y, 17, Math.ceil(tall) + 8);

  put('snow', parts(FROST, 'frost_palace', 0.29), 92, 134, 44, 86);
  put('snow', parts(SUMMIT, 'alp_pal', 0.4), 128, 160, 13, 24);
  put('snow', parts(SUMMIT, 'alp_igloo', 0.42), 56, 160, 22, 24);
  put('mountain', massif(), 222, 124, 86, 124);
  put('mountain', parts(SUMMIT, 'alp_refuge', 0.32), 188, 160, 22, 32);
  put('volcano', shrink(mount(0), 0.6), 356, 140, 58, 104);
  put('volcano', parts(VOLCANO, 'volc_organ_small', 0.46), 308, 142, 17, 26);
  put('volcano', parts(VOLCANO, 'volc_organ_small', 0.4), 404, 158, 15, 22);
  put('volcano', parts(VOLCANO, 'volc_tree', 0.3), 322, 160, 16, 28);
  put('volcano', parts(VOLCANO, 'volc_skull', 0.22), 330, 176, 13, 18);
  put('volcano', rockery(BASALT, 4), 428, 66, 14, 14);
  put('forest', oak(LEAF.summer, 15), 84, 226, 26, 48);
  put('ranch', inn(), 198, 238, 42, 50);
  put('ranch', bales(), 152, 254, 13, 14);
  put('ranch', fence(9), 190, 262, 36, 9);
  put('home', cottage(BLUE, [11, 11, 9]), 282, 242, 22, 36);
  put('cave', cavern(), 368, 230, 62, 78);
  for (const [x, y, colors] of [[406, 254, BLUE], [424, 191, BLUE]]) put('cave', [prism([0, 0], 14, 2.8, colors, [0.1, 0], 3), prism([5, 2], 9, 2.2, colors, [0.34, 0], 5), prism([-5, 1], 8, 2.2, colors, [-0.34, 0], 6)], x, y, 13, 20);
  put('beach', shrink(jetty(), 1.15), 122, 382, 12, 26);
  put('beach', parasol(RED), 112, 330, 13, 18);
  put('beach', parasol(BLUE), 150, 338, 13, 18);
  put('beach', parasol(GOLD), 78, 344, 13, 18);
  put('fair', shrink(wheel(), 1.24), 322, 322, 36, 68);
  put('fair', shrink(tent(RED, GOLD), 1.3), 276, 324, 22, 42);
  put('fair', shrink(tent(TEAL, RED, 8, 9), 1.2), 362, 334, 18, 34);
  put('fair', shrink(tent(GOLD, BLUE, 7, 8), 1.2), 298, 348, 16, 30);
  put('fair', shrink(tent(PINK, TEAL, 6, 7), 1.2), 340, 350, 14, 27);
  put('fair', lighthouse(), 404, 357, 17, 46);
  put('sea', shrink(boat(), 1.2), 74, 392, 17, 30);
  put('sea', shrink(boat(), 0.95), 424, 300, 14, 24);
  for (const [x, y, k] of [[22, 96, 0.34], [40, 74, 0.2]]) put('sea', parts(FROST, 'frost_berg_small', k), x, y, 26, 30);

  /** Des arbres semés au hasard, toujours les mêmes, loin des chemins, de l'eau et des bâtiments. */
  const grove = (land, kinds, [x0, y0, x1, y1], count, gap, seed) => {
    const next = random(seed);
    for (let i = 0; i < count * 14 && count > 0; i++) {
      const [x, y, pick] = [x0 + next() * (x1 - x0), y0 + next() * (y1 - y0), Math.floor(next() * kinds.length)];
      const isFree = GROUND.who[Math.round(y * 2) * W + Math.round(x)] === land && [[0, 5], [7, 0], [-7, 0], [0, -4]].every(([dx, dy]) => coast(x + dx, y + dy) > 4) && pathAt(x, y) > 7 && riverAt(x, y) > 6 && pondAt(x, y) > 5
        && list.every((one) => (one.isTree ? Math.hypot(one.x - x, (one.y - y) * 1.5) > gap : Math.abs(one.x - x) > one.wide * 0.72 + 4 || y < one.y - 16 || y > one.y + Math.max(8, Math.min(20, one.wide * 0.45))));
      if (!isFree) continue;
      tree(land, kinds[pick], x, y);
      list.at(-1).isTree = true;
      count--;
    }
  };
  grove('forest', [...oaks, ...firs, oaks[1], oaks[2]], [0, 165, 170, 310], 78, 9.5, 5);
  grove('snow', whites, [10, 80, 170, 200], 24, 13, 8);
  grove('mountain', firs, [130, 120, 310, 200], 22, 12, 3);
  grove('ranch', [...oaks, pinks[0], pinks[0]], [130, 180, 300, 310], 20, 17, 11);
  grove('fair', [oaks[0], oaks[1], pinks[0]], [220, 270, 400, 342], 13, 17, 2);
  const slabs = [4, 9, 15].map((seed) => [rockery(ramp('#1a1434 #2f2656 #463a78 #5f5096 #7d6cb4 #a392d2 #cfc4ee'), seed), 12]);
  const shards = [BLUE, PINK].map((colors, i) => [[prism([0, 0], 9, 2, colors, [0.1, 0], 3), prism([3.4, 1.4], 6, 1.7, colors, [0.34, 0], 5 + i)], 12]);
  const caps = [TEAL, PINK].map((colors) => [[[0, 0, 7, 4.6], [6, 2, 4, 3], [-5, 3, 3, 2.6]].flatMap(([x, z, h, r]) => [{ form: stick([x, 0, z], [x, h, z], 1.1), colors: CREAM, base: 2.6 }, { form: both(egg([x, h, z], [r, r * 0.8, r]), (px, y) => h - 0.6 - y), colors, base: 3.4, seam: 1 }]), 12]);
  grove('cave', [...slabs, ...shards, ...caps, slabs[0]], [290, 170, 432, 290], 17, 19, 4);
  const basalt = [6, 11].map((seed) => [rockery(BASALT, seed), 12]);
  grove('volcano', basalt, [290, 80, 430, 200], 11, 17, 9);
  const granite = [2, 7].map((seed) => [rockery(STONE, seed), 12]);
  grove('mountain', granite, [130, 80, 310, 200], 6, 16, 12);
  grove('beach', granite, [30, 280, 210, 390], 4, 22, 5);
  grove('beach', palms, [30, 280, 210, 390], 13, 18, 6);
  tree('beach', palms[0], 44, 372);
  tree('beach', palms[1], 50, 376);
  return list;
};

const RUN = ramp('#2a7dc4 #3f9ad6 #5fb9e4 #8ad6ee #f2fdff');
const PATHS = { snow: ramp('#8ba6d4 #a9c1e6 #bfd3ef'), volcano: ramp('#5a3a3a #8e6152 #ab7c62'), cave: ramp('#5a4a70 #8f7a92 #ab97a8'), other: ramp('#a87345 #dcb074 #ecca92') };
const HAZE = '#1d1a55';

/** Ce qui pousse à même le sol : brins, fleurs, coquillages, éclats. */
const speck = (land, x, y, colors) => {
  const seedAt = (k) => (Math.sin(x * 12.9898 * k + y * 78.233) * 43758.5453) % 1;
  const chance = Math.abs(seedAt(1));
  const tint = Math.floor(Math.abs(seedAt(1.7)) * 3);
  if (chance > 0.985 && valueNoise(x / 12, y / 10, 60) > 0.05) return { ranch: ['#fff6d8', '#ff9fbe', '#ffd95e'], fair: ['#fff6d8', '#ff8f7a', '#ffe36a'], forest: ['#f7f0c2', '#d6a5ff', '#a4d673'], mountain: ['#ffffff', '#b9a2ff', '#ffe27a'], beach: ['#ffffff', '#f7a08a', '#c48d56'], cave: ['#d8c8ff', '#8fd3ff', '#b0a3dc'], volcano: ['#ff9a3e', '#b8988a', '#ff6a2e'], snow: ['#ffffff', '#ffffff', '#b3caea'] }[land][tint];
  return chance > 0.93 && !['snow', 'beach'].includes(land) ? colors[1] : chance > 0.86 ? colors[4] : null;
};

let GROUND = null;
let WORLD = null;
/** Peint la carte entière, et retient à quel lieu appartient chaque pixel. */
function paintWorld() {
  if (WORLD) return WORLD;
  GROUND = survey();
  const { rows, tall, who, edge } = GROUND;
  const things = scenes().sort((a, b) => a.y - b.y);
  const heightAt = (x, y) => { const [i, j] = [Math.round(x), Math.round(y * 2)]; return i < 0 || j < 0 || i >= W || j >= rows ? 0 : tall[j * W + i]; };

  // Les ombres d'abord, à même le sol : celles des terrasses, puis celles de tout ce qui se dresse.
  const dim = new Uint8Array(W * rows);
  for (let j = 0; j < rows; j++) for (let x = 0; x < W; x++) for (let k = 2; k < 40; k += 2) if (heightAt(x - k * 0.45, j / 2 - k * 0.14) > tall[j * W + x] + k + 1) { dim[j * W + x] = 1; break; }
  const casts = new Map();
  for (const { shapes, x, y, wide, tall: high, land } of things) {
    if (!casts.has(shapes)) casts.set(shapes, castOf(shapes, { wide, tall: high, deep: Math.min(62, wide), step: high > 50 ? 1.6 : 1, plunge: 0.55 }));
    const { tone, size, reach } = casts.get(shapes);
    const span = Math.ceil(wide + high * 0.6);
    for (let v = -span; v < span; v++) for (let u = -span; u < span; u++) {
      const [i, j] = [Math.round(x) + u, Math.round((y + v) * 2)];
      if (tone[(v + reach) * size + u + reach] && i >= 0 && i < W && j >= 0 && j + 1 < rows && (land === 'sea' || who[j * W + i])) dim[j * W + i] = dim[(j + 1) * W + i] = 1;
    }
  }

  const image = new Raster(W, H);
  const owner = new Array(W * H).fill('sea');
  const depth = new Float32Array(W * H).fill(-1);
  const dot = (x, y, color, land, far) => { if (x < 0 || y < 0 || x >= W || y >= H) return; image.set(x, y, color); owner[y * W + x] = land; depth[y * W + x] = far; };
  // Du fond vers nous : chaque point du sol, puis la marche ou la falaise qui descend devant lui.
  for (let j = 0; j < rows - 1; j++)
    for (let x = 0; x < W; x++) {
      const i = j * W + x;
      const land = who[i];
      if (!land) continue;
      const y = j / 2;
      const up = tall[i];
      const top = Math.round(y - up);
      const { colors, rock } = LANDS[land];
      const isRim = !who[i + W];
      const water = Math.min(riverAt(x, y), pondAt(x, y));
      const road = pathAt(x, y);
      const drop = Math.round(y + 0.5 - (isRim ? 0 : tall[i + W])) - top;
      let color;
      if (water < 0) {
        const streak = valueNoise(x / 5, y / 2, 9);
        color = land === 'snow' ? ['#a8d8f2', '#c4e8fa', '#e9f8ff'][streak > 0.35 ? 2 : streak > -0.2 ? 1 : 0] : RUN[water > -1.2 ? 3 : streak > 0.5 ? 4 : streak > 0 ? 2 : 1];
        // Le pont : des planches en travers du chemin.
        if (road < 3.4 && land !== 'snow') color = road > 2.2 ? OAK[1] : OAK[x % 3 === 0 ? 2 : 4];
      } else {
        const tone = 2.9 + valueNoise(x / 22, y / 15, 17) * 1.1 + valueNoise(x / 6, y / 4, 18) * 0.7 + ((x + top) % 2 ? 0.16 : -0.16);
        // L'arête d'une terrasse accroche la lumière ; le pied d'une falaise reste dans l'ombre.
        const isLip = drop > 2 || heightAt(x, y + 1.5) < up - 3;
        const isFoot = heightAt(x, y - 2.5) > up + 4;
        const [dark, middle, light] = PATHS[land] ?? PATHS.other;
        color = road < 3.6 && land !== 'beach' ? (road > 2.6 ? dark : valueNoise(x / 3, y / 2, 3) > 0.1 ? light : middle)
          : land === 'beach' && edge[i] < 5 ? (edge[i] < 2.4 ? '#d9b27a' : '#e8c88f')
          : water < 1.6 ? colors[1]
          : isLip ? colors[5] : isFoot ? colors[1] : speck(land, x, Math.round(y), colors) ?? colors[clamp(Math.round(tone), 1, 5)];
      }
      dot(x, top, dim[i] ? mix(color, HAZE, 0.34) : color, land, y);
      for (let k = 1; k < drop; k++) {
        if (water < 0 && land !== 'snow') {
          const streak = valueNoise(x / 1.3, k / 7, 5);
          dot(x, top + k, RUN[streak > 0.15 ? 4 : streak > -0.3 ? 3 : 2], land, y);
          continue;
        }
        const crack = valueNoise(x / 2.6, (top + k) / 9, 41) + valueNoise(x / 6, (top + k) / 3, 42) * 0.7;
        const bend = (heightAt(x + 2, y) < up - 5 ? 1 : 0) - (heightAt(x - 2, y) < up - 5 ? 1 : 0);
        const tone = 3.4 - (k / drop) * 1.6 + crack * 1.25 - bend;
        dot(x, top + k, road < 3.6 ? EARTH[k % 2 ? 2 : 5] : k === 1 ? colors[1] : k === 2 ? colors[0] : rock[clamp(Math.round(tone), 0, 5)], land, y);
      }
    }

  const looks = new Map();
  for (const { land, shapes, x, y, wide, tall: high } of things) {
    if (!looks.has(shapes)) looks.set(shapes, sculpt(shapes, wide, high));
    const sprite = looks.get(shapes);
    const [left, top] = [Math.round(x) - wide, Math.round(y - heightAt(x, y)) - high - 4];
    for (let v = 0; v < sprite.height; v++) for (let u = 0; u < sprite.width; u++) {
      const [i, j] = [left + u, top + v];
      if (!sprite.opaque(u, v) || i < 0 || j < 0 || i >= W || j >= H || depth[j * W + i] > y + Math.max(7, wide * 0.7)) continue;
      image.set(i, j, sprite.get(u, v));
      owner[j * W + i] = land;
      depth[j * W + i] = Math.max(depth[j * W + i], y);
    }
  }
  return (WORLD = { image, owner, dim });
}

/** L'eau autour des côtes : un lavis qui se perd dans le papier, et ses lignes gravées. */
export function atlasWash() {
  const { dim } = paintWorld();
  const { spill } = ATLAS;
  const image = new Raster(W + spill * 2, H + spill * 2);
  for (let v = 0; v < image.height; v++) for (let u = 0; u < image.width; u++) {
    const [x, y] = [u - spill, v - spill];
    const c = Math.min(-1, coast(x, y)) + valueNoise(x / 10, y / 7, 3) * 2.4;
    const grain = (u + v) % 2 ? 1 : -1;
    const line = [6, 12, 19, 27].some((far, k) => Math.abs(c + far) < 0.62 - k * 0.07 && valueNoise(x / 9, y / 9, 17 + k) > -0.5 + k * 0.16);
    const color = c > -2.4 ? '#f7f1d6' : line ? '#4f7f86' : c + grain * 1.2 > -9 ? '#7fbdbb' : c + grain * 1.6 > -17 ? '#9cc4b2' : c + grain * 2.4 > -26 ? '#b9c7a2' : c + grain * 4 > -33 ? '#cbc698' : null;
    if (color) image.set(u, v, x >= 0 && x < W && y >= 0 && dim[y * 2 * W + x] ? mix(color, HAZE, 0.3) : color);
  }
  return image;
}

/** Le calque d'un lieu, transparent partout ailleurs. */
export function atlasLand(id) {
  const { image, owner } = paintWorld();
  const layer = new Raster(W, H);
  owner.forEach((land, i) => { if (land === id) for (let k = 0; k < 4; k++) layer.data[i * 4 + k] = image.data[i * 4 + k]; });
  return layer;
}

// ── Le parchemin ─────────────────────────────────────────────────────────────
const PAPER = ramp('#5a4028 #7d5f38 #9c7d4c #b59860 #c9b078 #d9c590 #e8d8a8');
/** Un bruit qui se répète sans raccord tous les `size` pixels. */
const loop = (x, y, size, cells, seed) => {
  const [u, v] = [x / size, y / size].map((t) => ((t % 1) + 1) % 1);
  const at = (a, b) => valueNoise(a * cells, b * cells, seed);
  const [p, q] = [u * u * (3 - 2 * u), v * v * (3 - 2 * v)];
  return (at(u, v) * (1 - p) + at(u - 1, v) * p) * (1 - q) + (at(u, v - 1) * (1 - p) + at(u - 1, v - 1) * p) * q;
};
/** Le papier : un carreau qui se répète, taché et piqué. */
export function atlasPaper() {
  const size = 160;
  const image = new Raster(size, size);
  const next = random(5);
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) image.set(x, y, PAPER[clamp(Math.round(4.6 + loop(x, y, size, 5, 3) * 0.9 + loop(x, y, size, 22, 8) * 0.35 + (next() - 0.5) * 0.7), 3, 6)]);
  return image;
}
/** Le bord déchiré et roussi, découpé en neuf pour border n'importe quel écran. */
export function atlasFrame() {
  const [size, band] = [192, 48];
  const image = new Raster(size, size);
  const ragged = (t) => 7 + loop(t, 0, size - band * 2, 9, 4) * 4 + loop(t, 0, size - band * 2, 30, 6) * 2.4;
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    const [u, v] = [Math.min(x, size - 1 - x), Math.min(y, size - 1 - y)];
    const d = Math.min(u - ragged(y - band), v - ragged(x - band));
    const speckle = (((x * 7 + y * 13) % 5) - 2) * 0.9;
    if (d < 0) image.set(x, y, d > -1.4 ? '#4a2c20' : '#24150f');
    else if (d + speckle < 3) image.set(x, y, '#4a2816b8');
    else if (d + speckle < 8) image.set(x, y, '#603a1e6b');
    else if (d + speckle * 2 < 18) image.set(x, y, '#6e48263d');
    else if (d + speckle * 2 < 32) image.set(x, y, '#78542e1f');
  }
  return image;
}
/** Les lignes d'une vieille carte marine : cercles gradués et longs rayons. */
export function atlasRose() {
  const size = 560;
  const image = new Raster(size, size);
  const c = size / 2;
  const ink = '#60422257';
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    const [u, v] = [x + 0.5 - c, y + 0.5 - c];
    const [r, a] = [Math.hypot(u, v), Math.atan2(v, u)];
    const spoke = Math.abs(Math.sin(a * 8)) * r / 8;
    const tick = Math.abs(((a / TAU) * 96) % 1);
    if (Math.abs(r - 268) < 0.6 || Math.abs(r - 256) < 0.6 || Math.abs(r - 150) < 0.6 || (r > 256 && r < 268 && Math.abs(tick - 0.5) < 0.12) || (spoke < 0.55 && r < 268)) image.set(x, y, ink);
  }
  return image;
}
/** Le soleil gravé et ses flammes, ou la lune. */
export function atlasLight(isSun) {
  const size = isSun ? 104 : 76;
  const image = new Raster(size, size);
  const c = size / 2;
  const disc = isSun ? 22 : 18;
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    const [u, v] = [x + 0.5 - c, y + 0.5 - c];
    const [r, a] = [Math.hypot(u, v), Math.atan2(v, u)];
    const stain = valueNoise(x / 5, y / 5, 7) + valueNoise(x / 2, y / 2, 3) * 0.5;
    if (isSun) {
      const beam = ((a / TAU) * 12 + 12.5) % 1 - 0.5;
      const tongue = Math.abs(beam + Math.sin(r / 4.2) * 0.07) * r * (TAU / 12);
      const isLong = Math.round((a / TAU) * 12 + 12) % 2 === 0;
      const reach = isLong ? 50 : 41;
      const width = r > disc + 5 && r < reach ? 4 * (1 - (r - disc - 5) / (reach - disc - 5)) ** 0.7 : 0;
      if (r < disc) image.set(x, y, r > disc - 1.6 ? '#8a5a20' : r > disc - 3.4 ? '#fff0b4' : ['#e2ac34', '#f0c548', '#f8d968', '#fdeb94'][clamp(Math.round(1.6 + stain * 1.3 - (u + v) / 34), 0, 3)]);
      else if (tongue < width) image.set(x, y, tongue > width - 1.1 ? '#8a5f2c' : '#f1dc9a');
      else if (Math.abs(r - 28) < 0.5) image.set(x, y, '#60422280');
    } else {
      const isMoon = r < disc && Math.hypot(u - 9, v + 4) > disc - 2;
      if (isMoon) image.set(x, y, r > disc - 1.5 || Math.hypot(u - 9, v + 4) < disc - 0.6 ? '#8a5a20' : stain > 0.4 ? '#fdf0b8' : stain > -0.4 ? '#f3d978' : '#e2bb4e');
      else if (Math.abs(r - 26) < 0.5 || (Math.abs(r - 34) < 0.5 && Math.floor(a * 8) % 3)) image.set(x, y, '#60422280');
    }
  }
  return image;
}
/** Des nuages gravés en volutes, pour garnir les coins. */
export function atlasScroll() {
  const [w, h] = [170, 130];
  const image = new Raster(w, h);
  const next = random(17);
  const curls = [];
  for (let k = 0; k < 40; k++) { const [t, s] = [next(), next()]; const [x, y] = [t * w * 0.94, s * h * 0.9]; if (x / w + y / h < 0.98) curls.push([x, y, 11 + next() * 11 * (1 - (x / w + y / h) * 0.4), next() < 0.5 ? 1 : -1]); }
  curls.sort((a, b) => b[0] / w + b[1] / h - a[0] / w - a[1] / h);
  for (const [cx, cy, r, way] of curls)
    image.fill(cx - r, cy - r, cx + r, cy + r, (x, y) => Math.hypot(x - cx, y - cy) < r, (x, y) => {
      const [u, v] = [(x + 0.5 - cx) * way, y + 0.5 - cy];
      const q = Math.hypot(u, v);
      const a = Math.atan2(v, u);
      const coil = (((q / r) * 1.7 - (a + Math.PI) / TAU) % 1 + 1) % 1;
      if (q > r - 1.2) return '#86643a';
      if (q > r - 2.4 && v < r * 0.3) return '#e6d29c';
      return q < r * 0.78 && q > r * 0.12 && coil * r * 0.58 < 1.15 ? '#8f6d42' : v > r * 0.35 ? '#b08f58' : '#c2a46c';
    });
  return image;
}

/** Un nuage qui passe, et le même en ombre. */
export function atlasCloud(seed) {
  const next = random(seed);
  const puffs = Array.from({ length: 7 }, (_, i) => egg([(i - 3) * 9, 9 + next() * 5 - Math.abs(i - 3) * 1.4, next() * 8 - 4], [11 - Math.abs(i - 3), 9 - Math.abs(i - 3) * 1.3 + next() * 2, 9]));
  return carve(92, 40, [{ form: join(...puffs), colors: ramp('#b79a64 #cfb680 #e2cf9c #efe0b6 #f8edcc #fff8e2'), base: 1.9, soft: true }], { foot: 34, plunge: 0.55, punch: 0.4 });
}

/** L'étoile d'un niveau, gagnée ou encore creuse. */
export function atlasStar(isWon) {
  const rows = ['....a....', '...aba...', '...aba...', 'aaabbbaaa', 'abbbbbbca', '.abbbbca.', '.abbbbca.', 'abbcaccba', 'aaa...aaa'];
  const image = new Raster(9, 9);
  const tint = isWon ? { a: '#7a3f1c', b: '#ffd24a', c: '#eb9a2c' } : { a: '#b08f6c', b: '#dcc49c', c: '#cdb189' };
  rows.forEach((row, y) => [...row].forEach((k, x) => k !== '.' && image.set(x, y, tint[k])));
  if (isWon) image.set(3, 4, '#fff6c8').set(4, 3, '#fff6c8');
  return image;
}

/** L'épingle qui montre où l'on est. */
export const atlasPin = () => carve(18, 26, [
  { form: join(ball([0, 15, 0], 6.4), cone([0, 1, 0], 12, 0.6, 5.2)), colors: RED, base: 2.7 },
  { form: ball([0, 15.4, 4.6], 2.9), colors: CREAM, base: 4, seam: 0.8 },
], { foot: 23, plunge: 0.3, punch: 0.3 });

export const ATLAS_LANDS = [...Object.keys(LANDS), 'home'];
/** Fichier → dessin, comme DECORS. */
export const ATLAS_FILES = Object.fromEntries([['wash', atlasWash], ['paper', atlasPaper], ['frame', atlasFrame], ['rose', atlasRose], ['sun', () => atlasLight(true)], ['moon', () => atlasLight(false)], ['scroll', atlasScroll], ['cloud_1', () => atlasCloud(3)], ['cloud_2', () => atlasCloud(8)], ['star', () => atlasStar(true)], ['star_off', () => atlasStar(false)], ['pin', atlasPin], ...['sea', ...ATLAS_LANDS].map((id) => [id, () => atlasLand(id)])].map(([id, draw]) => [`ui/map_${id}.png`, draw]));
