// Ce qui se cache au ranch, au hameau et dans les poches des gens d'ici : l'Oberge en carton, les trésors de Nuance, le sel d'Odette, les as de Lucette, sculptés en volume.
import { Raster, sheet, TAU, valueNoise } from './kit.mjs';
import { LEAF, ramp, TURF } from './art.mjs';
import { blades as sprigs, BLUE, blossoms, CREAM, DARK, FLAME, flip, GOLD, grain, GREEN, IRON, OAK, PINK, post, RED, STONE, TEAL, wood } from './gifts.mjs';
import { frame } from './interior.mjs';
import { line } from './reunion.mjs';
import { ball, both, box, carve, cone, cut, egg, hoop, join, stick, torus, turn } from './solid.mjs';

const PLUNGE = 0.56;
const LOW = { plunge: PLUNGE, punch: 0.5 };
const CARD = ramp('#42261c #74492c #a3703f #c8955a #e2b87c #f3d8a4 #fdf0cf');
const EARTH = ramp('#24161c #3d2626 #573730 #735040 #916b52 #b08c6c #d2b390');
const PAPER = ramp('#7d5636 #b18a57 #d9b980 #f3dfb0 #fff3d4 #fffdf0 #ffffff');
const WICKER = ramp('#4a2a1c #7c4a28 #ab7038 #cf9850 #e8bd74 #f8dda2 #fff3d0');
const COURGETTE = ramp('#10301f #1b4d2a #2c6e35 #4a9142 #74b155 #a8d077 #dff0b4');
const TILE = ramp('#4a1a22 #86302c #b84a34 #dc6d3f #f0935a #fbbd86 #ffe3bd');
const PLUM = ramp('#2b1740 #46285f #60397e #7d529c #9b71b8 #bd96d4 #dfbfec');
const SALT = ramp('#5d6d9a #93a6c8 #c3d0e3 #e3eaf3 #f6f8fb #ffffff #ffffff');
const INKY = '#2a1a2c';

const mod = (a, b) => ((a % b) + b) % b;
const blades = (list) => ({ ...sprigs(list), colors: TURF });
const shift = (parts, dx, dy, dz = 0) => parts.map((part) => ({ ...part, form: (x, y, z) => part.form(x - dx, y - dy, z - dz), paint: part.paint && ((x, y, z, n) => part.paint(x - dx, y - dy, z - dz, n)) }));

// ── De toutes petites lettres, au pixel près sur une face qui nous regarde ──────
const FONT = {
  O: ['###', '#.#', '#.#', '#.#', '###'], B: ['##.', '#.#', '##.', '#.#', '##.'], E: ['###', '#..', '##.', '#..', '###'], R: ['##.', '#.#', '##.', '#.#', '#.#'],
  G: ['###', '#..', '#.#', '#.#', '###'], S: ['###', '#..', '###', '..#', '###'], L: ['#..', '#..', '#..', '#..', '###'], A: ['.#.', '#.#', '###', '#.#', '#.#'],
};
/** `x` : le milieu du mot ; `y` : le haut des lettres. Vrai là où il faut de l'encre. */
const written = (word, x, y, plunge = PLUNGE) => {
  const left = x - (word.length * 4 - 1) / 2;
  return (px, py) => {
    const [column, row] = [Math.floor(px - left), Math.floor((y - py) * Math.cos(plunge))];
    return column >= 0 && row >= 0 && row < 5 && FONT[word[Math.floor(column / 4)]]?.[row][column % 4] === '#';
  };
};

// ── Au ranch ────────────────────────────────────────────────────────────────────
/** Une feuille en cœur, couchée vers nous, son chevron pâle dessus. */
const leaflet = ([x, y, z], angle, r, tilt) => {
  const [c, s] = [Math.cos(angle), Math.sin(angle)];
  const at = (out, side) => [x + c * out - s * side, y + s * out + c * side, z];
  const heart = join(ball(at(r * 1.5, r * 0.58), r * 0.6), ball(at(r * 1.5, -r * 0.58), r * 0.6), stick(at(0.4, 0), at(r * 1.05, 0), r * 0.14, r * 0.62));
  return { form: turn((px, py, pz) => Math.max(heart(px, py, z), Math.abs(pz - z) - 0.9), tilt, [1, 2], [x, y, z]), out: (px, py) => (px - x) * c + (py - y) * s };
};
const clover = () => {
  const plant = (at, leaves, r, turned, base) => {
    const all = Array.from({ length: leaves }, (_, i) => leaflet(at, turned + (i / leaves) * TAU, r, -PLUNGE));
    return [
      { form: stick([at[0] * 0.8, 0, at[2] + 1], at, 0.7), colors: TURF, base: 2.4 },
      ...all.map(({ form, out }) => ({ form, colors: leaves === 4 ? LEAF.summer : TURF, base, seam: 0.8, paint: (x, y) => (Math.abs(out(x, y) - r * 1.2) < 0.55 ? 2.2 : out(x, y) < r * 0.62 ? -1.8 : 0) })),
    ];
  };
  return [
    ...plant([-6.6, 3.6, 3], 3, 1.6, 0.5, 2), ...plant([6.8, 3.2, 4], 3, 1.5, 1.7, 2),
    ...plant([0.4, 7, 1], 4, 2.9, 0.785, 3),
  ];
};

/** Une étoile qui scintille : dans l'eau, ou tout au bout du ciel. */
const TWINKLES = [
  ['......1......', '......1......', '......2......', '......2......', '.....232.....', '....23332....', '112223332221.', '....23332....', '.....232.....', '......2......', '......2......', '......1......', '......1......'],
  ['.............', '......1......', '......1......', '......2......', '.....131.....', '....13331....', '.11223332211.', '....13331....', '.....131.....', '......2......', '......1......', '......1......', '.............'],
  ['.............', '.............', '......1......', '......1......', '.....121.....', '....12321....', '..112333211..', '....12321....', '.....121.....', '......1......', '......1......', '.............', '.............'],
];
const twinkle = () => sheet(13, 13, 4, 1, (image, frame) => TWINKLES[[0, 1, 2, 1][frame]].forEach((row, y) => [...row].forEach((mark, x) => { if (mark !== '.') image.set(x, y, ['#fff3b055', '#fff0a8c8', '#fffdf0'][mark - 1]); })));

/** Un petit tas de terre bien rebouché, puis un trou de plus en plus profond. */
const mound = (depth) => {
  const h = [8.6, 7, 6, 5.6][depth];
  const heap = (x, y, z) => egg([0, 0, 0], [16 + depth, h, 10.4 + depth * 0.8])(x, y, z) + valueNoise(x / 3, z / 2.6 + y / 3, 4) * 1.1;
  const hole = egg([0, 5 + depth * 0.4, 1.4], [5 + depth * 1.9, 3.2 + depth * 1.6, 3.6 + depth * 1.5]);
  const clods = [[-15, 2, 7, 2.2], [13, 2, 8, 2.6], [17, 1.6, 2, 1.8], [-18, 1.6, 1, 1.7], [6, 1.6, 12, 2]].slice(0, depth + 1 + (depth > 1 ? 1 : 0));
  const print = (x, z) => Math.hypot(x, (z - 5.4) * 0.8) < 2.7 || [[-3.9, 1.2], [-1.4, -0.6], [1.4, -0.6], [3.9, 1.2]].some(([a, b]) => Math.hypot(x - a, (z - b) * 0.8) < 1.25);
  return [
    { form: depth ? cut(heap, hole) : heap, colors: EARTH, base: 2.7, paint: (x, y, z, n) => {
      if (depth && hole(x, y, z) < 0.5 && y < 2.4 + depth * 0.3) return -2.2;
      // Une patte, bien appuyée sur le dessus : c'est fermé.
      if (!depth && n[1] > 0.3 && print(x, z)) return -2.6;
      return valueNoise(x / 1.8, z / 1.8 + y / 2, 6) * 1.3;
    } },
    { form: join(...clods.map(([x, y, z, r]) => ball([x, y - 0.6, z], r))), colors: EARTH, base: 3, seam: 1 },
    ...(depth ? [{ form: egg([0, 0, 1.4], [6 + depth * 2, 1.4, 4 + depth * 1.6]), colors: EARTH, base: -1 }] : []),
    blades([[-17, -4, -1], [16, -5, 1], [-12, 9, -1]]),
  ];
};

/** Papi sur la photo, au pixel près. */
const SKIN = ramp('#7a4034 #b06a4c #d8946a #f0b98c #fbd6ae #ffe9cd #fff6ea');
const SNAPSHOT = ['....yyyyy.....', '...yyyyyyy....', '...rrrrrrr....', '.yyyyyyyyyyy..', '...sssssss....', '...skssksss...', '...sssnssss...', '...wwwwwww....', '....wssssw....', '...cbcccbc....', '..ccbcccbcc...', '..scbbbbbcs...', '...cbbbbbc....', '....bb.bb.....', '....dd.dd.....'];
const SNAP = { y: { colors: GOLD, by: 0.6 }, r: { colors: RED, by: -0.6 }, s: { colors: SKIN, by: 0.6 }, n: { colors: SKIN, by: -0.8 }, k: INKY, w: { colors: CREAM, by: 2 }, c: { colors: CREAM, by: 0.4 }, b: { colors: BLUE, by: -1 }, d: { colors: DARK, by: 0 } };

/** Ce que Nuance avait enterré. */
const FINDS = [
  // Trois boutons, une cuillère et un bouchon.
  () => {
    const button = (x, y, z, r, colors) => ({ form: turn(cut(cone([x, y - 1, z], 2.2, r), cone([x, y + 0.5, z], 2, r * 0.66)), 0.9, [1, 2], [x, y, z]), colors, base: 2.8, seam: 1, paint: (px, py, pz, n) => (n[2] > 0.3 && [[-1, -1], [1, -1], [-1, 1], [1, 1]].some(([a, b]) => Math.hypot(px - x - a * 1.3, py - y - b * 1.1 - 0.4) < 0.75) ? -2.6 : 0) });
    return [
      { form: join(stick([-11, 3, 0], [3, 19, -2], 1.1, 0.9), turn(egg([6, 23, -2], [3.6, 5.4, 1.5]), -0.7, [0, 1], [6, 23, -2])), colors: ramp('#2d3048 #565b78 #8088a4 #aab4ca #d3dce8 #ffffff #ffffff'), base: 2.6, seam: 1, paint: (x, y, z, n) => (Math.hypot(x - 6, y - 23) < 2.6 && n[2] > 0.4 ? -1.1 : 0) },
      button(-7, 13, 3, 5.4, RED), button(7, 8, 5, 5, BLUE), button(-3, 4.6, 8, 4.2, GOLD),
      { form: cone([13.6, 0, 2], 8, 2.8, 3.6), colors: CARD, base: 2.9, seam: 1, paint: (x, y, z) => (valueNoise(x, y, z + 3) > 0.35 ? -1.2 : 0) },
    ];
  },
  // La pantoufle gauche de papi, de profil : un tissu à carreaux, un col de laine, et des coups de dents.
  () => {
    const plaid = (x, y, z) => { const [a, b] = [mod(x + y * 0.3 + 40, 5.4) < 1.8, mod(y + 40, 4.6) < 1.5]; return a && b ? { colors: DARK, by: -1 } : a || b ? { colors: RED, by: -1.5 } : { colors: RED, by: 0.7 }; };
    const upper = (x, y, z) => Math.max(join(egg([8, 4, 0], [10, 8.6, 6.6]), egg([-6, 5, 0], [10, 7.4, 6]))(x, y, z), 2 - y);
    const mouth = egg([-6.4, 12.6, 0], [7.2, 6.6, 4.4]);
    const bites = join(ball([-16.6, 7.6, 3], 2.6), ball([17.4, 9.4, 3], 2.4));
    const tilt = (one) => turn(one, -0.16, [0, 1], [0, 0, 0]);
    return [
      { form: tilt(cut((x, y, z) => Math.max((Math.hypot(x / 18.4, z / 7.2) - 1) * 6, Math.abs(y - 1.6) - 1.5), bites)), colors: DARK, base: 2.7 },
      { form: tilt(cut(upper, mouth, bites)), colors: RED, base: 2.5, seam: 1, paint: (x, y, z) => (mouth(x, y, z) < 0.7 ? { colors: DARK, by: -1.4 } : plaid(x, y, z)) },
      { form: tilt((x, y, z) => Math.abs(Math.hypot((x + 6.2) / 8.4, z / 5.4) - 1) * 4.6 + Math.abs(y - 10.4 - Math.abs(x + 6.2) * 0.12) * 0.62 - 1.7 + valueNoise(x, z + y, 5) * 0.5), colors: CREAM, base: 2.7, seam: 1, paint: (x, y, z) => valueNoise(x / 1.2, z / 1.2 + y, 5) * 1.4 },
    ];
  },
  // Une photo pliée en quatre, déjà jaune : papi, bien plus jeune, son chapeau de paille et ses bretelles.
  () => {
    const crease = (x, y) => Math.abs(x) * 0.12 + Math.abs(y - 14) * 0.1;
    const bites = [[-15, 27, 2.3], [15, 21, 1.9], [11, -1, 2.1], [-14, 5, 1.8], [3, 29, 1.6]];
    const [turned, top] = [Math.cos(PLUNGE), 24];
    return [{
      form: (x, y, z) => Math.max(Math.abs(x) - 14.4, Math.abs(y - 14) - 14, (Math.abs(z - crease(x, y)) - 0.9) * 0.9, ...bites.map(([a, b, r]) => r - Math.hypot(x - a, y - b))), colors: PAPER, base: 3.2,
      paint: (x, y) => {
        if (Math.abs(x) > 12 || y < 3 || y > 25.4) return 0.6;
        const mark = SNAPSHOT[Math.floor((top - y) * turned)]?.[Math.floor(x + 7)];
        const own = mark && SNAP[mark];
        if (own) return own;
        if (Math.abs(x) < 0.6 || Math.abs(y - 14) < 0.6) return -1.2;
        return y < 8.6 ? { colors: LEAF.summer, by: 1.4 } : { colors: BLUE, by: 2.2 };
      },
    }];
  },
];

/** L'Oberge de l'enfant d'à côté : une boîte à chaussures, puis un étage, puis un vrai écriteau. */
const oberge = (story) => () => {
  const [W, D, H] = [21, 13, 26];
  const up = story > 1 ? 21 : 0;
  // Le petit étage est un peu en retrait, et pas tout à fait droit.
  const loft = 15;
  const wide = up ? loft : W;
  const [eave, slope] = [H + up, 0.72];
  const roofAt = (x) => eave + 4 + (wide + 5 - Math.abs(x)) * slope;
  const corrugated = (x, y, z, n) => (n[1] > 0.7 ? 0.4 : Math.abs(n[0]) > 0.7 ? (mod(y, 2.4) < 0.9 ? -0.8 : 0) : grain(x * 0.4, y, z, 5, 8) * 0.8);
  // Les fenêtres au crayon bleu, jamais bien droites.
  const pane = (x, y, [cx, cy, w, h]) => { const [u, v] = [Math.abs(x - cx - (y - cy) * 0.06), Math.abs(y - cy)]; return u > w + 1 || v > h + 1 ? null : u > w || v > h || u < 0.6 || v < 0.6 ? { colors: BLUE, by: -0.2 } : { colors: FLAME, by: 2.4 }; };
  const title = written('OBERGE', 0, H - 1.6);
  const scotch = (x, y, list) => list.some(([a, b, w, h]) => Math.abs(x - a) < w && Math.abs(y - b) < h);
  const jar = [28, 0, 7];
  return [
    { form: cut(box([0, H / 2, 0], [W, H / 2, D], 0.5), box([-3, 8, D], [5.4, 9.4, 7])), colors: CARD, base: 2.3, paint: (x, y, z, n) => {
      if (n[2] > 0.5 && z < D - 2) return { colors: FLAME, by: -0.6 + y * 0.06 };
      if (n[2] < 0.6) return corrugated(x, y, z, n);
      if (story < 3 && title(x, y)) return { colors: RED, by: -1 };
      return pane(x, y, [13, 11, 3.8, 4.4]) ?? pane(x, y, [-15.4, 11, 2.6, 4]) ?? (scotch(x, y, [[-19, 23, 3, 1.4], [19, 2.6, 3, 1.4]]) ? { colors: PAPER, by: 0.6 } : corrugated(x, y, z, n));
    } },
    // La porte découpée, ouverte sur le côté, un bouton en guise de poignée.
    { form: turn(box([-13.4, 8.8, D + 0.4], [5, 8.6, 0.8], 0.3), 0.72, [0, 2], [-8.6, 8, D]), colors: CARD, base: 2.9, seam: 1, paint: (x, y, z, n) => (Math.hypot(x + 14.6, y - 8) < 1.6 ? { colors: RED, by: 0.4 } : mod(y, 4) < 0.7 ? -0.6 : 0) },
    ...(up ? [
      { form: box([0, H + 0.8, 0], [W + 1.6, 1, D + 1.6], 0.3), colors: CARD, base: 3, seam: 1 },
      { form: box([1, H + up / 2 + 1, -1.4], [loft, up / 2, 9.6], 0.5), colors: CREAM, base: 2.2, seam: 1.2, paint: (x, y, z, n) => (n[2] < 0.6 ? 0 : pane(x, y, [-4.6, H + 10.6, 3.2, 4]) ?? pane(x, y, [7.4, H + 10.6, 3.2, 4]) ?? (mod(x + 40, 6) < 3 ? { colors: TEAL, by: 1 } : { colors: CREAM, by: 1 })) },
      // Une échelle en bâtons de glace.
      { form: join(stick([-27, 0, 19], [-23, H + 7, 11.4], 0.9), stick([-21, 0, 19], [-17, H + 7, 11.4], 0.9), ...[4, 9.6, 15.2, 20.8, 26.4].map((y) => stick([-27.4 + y * 0.12, y, 19 - y * 0.24], [-20.6 + y * 0.12, y, 19 - y * 0.24], 0.7))), colors: OAK, base: 3.6, seam: 1 },
    ] : []),
    // Le couvercle, plié en deux, colorié au feutre rouge.
    { form: (x, y, z) => Math.max(Math.abs(y - roofAt(x)) * 0.81 - 1.5, Math.abs(z) - D - 3.4, Math.abs(x) - wide - 6), colors: RED, base: 2.2, seam: 1.4, paint: (x, y, z, n) => (n[2] > 0.8 ? { colors: CARD, by: 1 } : mod(z + Math.abs(x) * 0.18 + 40, 4.6) < 1.2 ? { colors: RED, by: 1.4 } : valueNoise(x / 5, z / 2, 7) > 0.42 ? { colors: CARD, by: 1.2 } : 0) },
    { form: both(box([0, eave + 7, 0], [wide - 0.6, 11, D - 1.4]), (x, y) => (y - roofAt(x) + 1) * 0.8, (x, y) => eave - 1 - y), colors: CARD, base: 2.3, seam: 1.2, paint: (x, y, z, n) => (n[2] > 0.6 && Math.hypot(x, y - eave - 9) < 2.8 ? { colors: BLUE, by: Math.hypot(x, y - eave - 9) < 1.6 ? 1.8 : -0.4 } : corrugated(x, y, z, n)) },
    // Un pot de confiture pour lanterne, pendu à une branche.
    { form: join(stick([jar[0] + 4, 0, jar[2] - 3], [jar[0] + 3, 33, jar[2] - 3], 1.3, 0.9), stick([jar[0] + 3, 32, jar[2] - 3], [jar[0] - 2, 35, jar[2]], 0.9, 0.7), stick([jar[0] - 1.6, 34, jar[2]], [jar[0] - 1.6, 29, jar[2]], 0.4)), colors: DARK, base: 2.8, seam: 1 },
    { form: cone([jar[0] - 1.6, 19, jar[2]], 8, 3.9, 3.6), colors: GOLD, base: 2.7, seam: 1, paint: (x, y) => (Math.abs(x - jar[0] + 1.6) < 1.2 && y < 24.6 ? { colors: FLAME, by: 2.6 } : x < jar[0] - 3.6 ? 2 : 0.4) },
    { form: cone([jar[0] - 1.6, 26.6, jar[2]], 2, 3.7), colors: RED, base: 2.8, seam: 0.8, paint: (x, y, z) => (mod(x + z, 3) < 1.4 ? { colors: CREAM, by: 0.4 } : 0) },
    // Le lit : un coussin à carreaux, juste devant la porte.
    { form: (x, y, z) => box([-3, 1.6, 21], [8.6, 2, 5.4], 1.8)(x, y, z) - Math.max(0, 1 - Math.hypot((x + 3) / 9, (z - 21) / 6)) * 1.1, colors: BLUE, base: 2.6, seam: 1, paint: (x, y, z) => (mod(x + 40, 5) < 2.4 === mod(z + 40, 4.4) < 2.2 ? { colors: CREAM, by: 0.4 } : 0.2) },
    ...(story > 2 ? [
      // Le bel écriteau, pendu à deux ficelles, et sa palissade en bâtons de glace.
      { form: flip(stick([12.6, H + 3, D + 2.4], [11.4, H - 1.4, D + 3], 0.5)), colors: CARD, base: 3.2, seam: 0.8 },
      { form: turn(box([0, H - 4.4, D + 3], [15.4, 4.4, 1], 0.5), 0.05, [0, 1], [0, H - 4.4, D]), colors: BLUE, base: 1.8, seam: 1.2, paint: (x, y, z, n) => (n[2] > 0.6 && title(x, y) ? { colors: CREAM, by: 2.4 } : Math.abs(y - H + 4.4) > 3.6 || Math.abs(x) > 14.4 ? { colors: GOLD, by: 0.6 } : 0) },
      { form: join(...[12, 16.6, 21.2, 25.8].map((x) => turn(box([x, 5, 23], [1.3, 5.6, 0.7], 0.6), (x - 18) * 0.012, [0, 1], [x, 0, 23]))), colors: OAK, base: 3.7, seam: 1 },
      { form: stick([10.6, 5.6, 23.8], [27.4, 6.2, 23.8], 0.8), colors: OAK, base: 3.2, seam: 1 },
      // Des fanions, du toit jusqu'à la branche.
      ...[0, 1, 2, 3].map((i) => { const t = (i + 0.6) / 4; const [x, y] = [wide + 4 + (jar[0] + 3 - wide - 4) * t, eave + 4 + (33 - eave - 4) * t - Math.sin(t * Math.PI) * 4]; return { form: (px, py, pz) => Math.max(Math.abs(px - x) - 2.4 - (py - y) * 0.5, py - y, y - 5 - py, Math.abs(pz - 6) - 0.7) * 0.8, colors: [GOLD, PINK, TEAL, RED][i], base: 3, seam: 0.8 }; }),
    ] : []),
    blades([[-27, 4, -1], [-31, 8, -1], [27, 15, 1], [35, 5, 1]]),
    ...blossoms([[-31, 2.6, 12, PINK, 1.8], [-34, 3, 6, CREAM, 1.7], [33, 2.4, 13, GOLD, 1.7]]),
  ];
};

/** Onze paquets de sel qui n'ont jamais servi. */
const salt = (isOpen) => {
  const [W, D, H] = [18, 11, 20];
  const planks = (x, y, z, n) => { if (n[1] > 0.7) return mod(z + 30, 5.6) < 0.9 ? -1.6 : wood(x, y, z) + 0.2; const u = Math.abs(n[0]) > 0.7 ? z : x; return mod(y, 6.8) < 0.9 ? -1.8 : (Math.floor(y / 6.8) % 2) * 0.4 - 0.2 + wood(u, y, z); };
  const title = written('SEL', 0, 14.4);
  const lid = box([0, H + 1, 0], [W + 1.4, 1.5, D + 1.4], 0.4);
  const packet = (x, z, y, i) => [
    { form: box([x, y, z], [3.7, 6, 3], 0.8), colors: SALT, base: 2.6, seam: 1, paint: (px, py, pz, n) => (n[2] > 0.6 && Math.abs(py - y - 0.6) < 2 ? { colors: BLUE, by: Math.abs(px - x) < 1.6 && Math.abs(py - y - 0.6) < 0.7 ? 3 : 0 } : 0) },
    { form: turn(box([x, y + 6.6, z], [3.6, 1.3, 0.9], 0.4), (i % 3 - 1) * 0.12, [0, 1], [x, y + 6, z]), colors: SALT, base: 3, seam: 0.8 },
  ];
  return [
    { form: isOpen ? cut(box([0, H / 2, 0], [W, H / 2, D], 0.5), box([0, H / 2 + 3, 0], [W - 2, H / 2 + 1, D - 2])) : box([0, H / 2, 0], [W, H / 2, D], 0.5), colors: OAK, base: 2.2, paint: (x, y, z, n) => (n[2] > 0.6 && z > D - 1 && title(x, y) ? { colors: CREAM, by: 0.6 } : planks(x, y, z, n)) },
    { form: flip(box([W - 1.6, H / 2, D + 0.7], [1.8, H / 2, 0.9], 0.3)), colors: DARK, base: 2.8, seam: 1, paint: (x, y) => (Math.abs(mod(y, 6.8) - 4) < 0.8 && Math.abs(Math.abs(x) - W + 1.6) < 0.8 ? { colors: IRON, by: 1.6 } : post(x, y, 0)) },
    // Deux poignées de corde.
    { form: flip(both(torus([W + 0.4, 13, 0], 4, 1.1), (x) => W - x)), colors: WICKER, base: 3, seam: 1 },
    isOpen
      ? { form: turn(turn(lid, -1.24, [1, 2], [0, H + 1, -D]), 0.05, [0, 1], [0, H, -D]), colors: OAK, base: 2.5, seam: 1.2, paint: (x, y) => (mod(x + 60, 7) < 0.9 ? -1.4 : wood(y, x, 0)) }
      : { form: lid, colors: OAK, base: 2.7, seam: 1.2, paint: (x, y, z, n) => (n[1] > 0.7 && Math.hypot(Math.abs(x) - 12, Math.abs(z) - 9.4) < 1.1 ? { colors: IRON, by: 2 } : n[1] > 0.7 && valueNoise(x / 5, z / 3, 4) > 0.3 ? 1 : planks(x, y, z, n)) },
    ...(isOpen ? [...[-12, -4, 4, 12].flatMap((x, i) => packet(x, -4.4, 16.6, i)), ...[-12, -4, 4, 12].flatMap((x, i) => packet(x, 3.8, 12.6, i + 1))] : []),
    blades([[-20, 9, -1], [20, 8, 1], [14, 14, 1]]),
  ];
};

/** La clé de la chambre du fond. */
const key = () => [
  { form: join(torus([-9.6, 1.4, 0], 4.8, 1.3), stick([-5, 1.4, 0], [10, 1.4, 0], 1.2), box([9.4, 1.4, 2.6], [0.9, 1.1, 2.6], 0.2), box([6, 1.4, 2.2], [0.9, 1.1, 2.2], 0.2), torus([-3.6, 1.4, 0], 1.6, 0.6)), colors: GOLD, base: 2.7, paint: (x) => (x < -12 ? 0.8 : 0) },
  // Le lacet qui la tenait autour du cou de Basile.
  { form: join(...[[-12, -2], [-16, -5], [-19, -2.4], [-18, 3], [-14, 6.4], [-9, 8.4], [-3, 7.6]].map(([x, z], i, all) => (i ? stick([all[i - 1][0], 0.9, all[i - 1][1]], [x, 0.9, z], 0.7) : ball([x, 1.6, z], 1.1)))), colors: DARK, base: 2.8, seam: 0.8 },
];

/** Un terrier au pied des arbres ; un bout de laine rouge en dépasse. */
const burrow = (isEmpty) => {
  const mouth = egg([0, 7, 12], [9.4, 9.6, 12]);
  return [
    { form: cut((x, y, z) => egg([0, 0, 0], [25, 19, 14])(x, y, z) + valueNoise(x / 4, y / 3 + z / 4, 5) * 1.6, mouth), colors: EARTH, base: 2.5, paint: (x, y, z, n) => {
      const d = mouth(x, y, z);
      if (d < 0.7) return z < 9 || y < 1.6 ? -2.6 : -1.4;
      if (n[1] > 0.42 && y > 11 + valueNoise(x / 3, z / 3, 8) * 3) return { colors: TURF, by: 0.3 + valueNoise(x / 1.7, z / 1.7, 3) * 1.3 };
      return valueNoise(x / 2, y / 2 + z / 2, 6) * 1.4;
    } },
    // Des racines pendent devant l'entrée.
    { form: join(stick([-9, 16, 9], [-7.4, 9, 13], 1.2, 0.5), stick([4, 18, 8], [5.6, 12.6, 12], 1, 0.4), stick([10, 14, 9], [13, 5, 13], 1.4, 0.6)), colors: DARK, base: 2.6, seam: 1 },
    { form: join(egg([-18, 2.4, 11], [5, 3.6, 4]), egg([20, 2, 9], [4.4, 3, 3.6]), egg([14, 1.6, 14], [3, 2.2, 2.6])), colors: STONE, base: 2.5, seam: 1, paint: (x, y, z) => grain(x, y, z, 2.4, 2) },
    ...(isEmpty ? [] : [{ form: join(egg([-1, 3.2, 12], [5.4, 3.2, 3.4]), ...[[0, 0], [1, 1], [2, 0.4], [3, 1.6], [4, 0.6]].map(([i, k]) => stick([2 + i * 2.2, 1.8 + k * 0.4, 14 + k * 1.6], [4.2 + i * 2.2, 1.6 + (1.6 - k) * 0.4, 14.6 + (i % 2 ? 0 : 2)], 1))), colors: RED, base: 2.9, seam: 1, paint: (x, y, z) => (mod(x + y * 1.2 + z, 2.4) < 0.9 ? -1.1 : 0.4) }]),
    leafy([[-23, 5, 2, 5], [24, 4.6, 0, 5], [-15, 15, -4, 4.4]]),
    blades([[-12, 15, -1], [9, 16, 1], [23, 12, 1], [-25, 9, -1]]),
    ...blossoms([[-21, 9, 5, CREAM, 1.7], [22, 9, 4, PINK, 1.7]]),
  ];
};
const leafy = (list, colors = TURF) => ({ form: (x, y, z) => join(...list.map(([cx, cy, cz, r]) => ball([cx, cy, cz], r)))(x, y, z) + valueNoise(x / 2.6, y / 2.2 + z / 2.6, 7) * 1.4, colors, base: 2.3, seam: 1, paint: (x, y, z) => valueNoise(x / 2.2, y / 1.9 + z / 2, 4) * 1.4 });

// ── Au hameau ───────────────────────────────────────────────────────────────────
/** Une chaussette de laine rouge pendue par sa pince ; et la même, en tout petit. */
const sock = (isTiny) => {
  const k = isTiny ? 0.6 : 1;
  const top = 21;
  const form = join(box([-0.6, 12, 0], [3.3, 8, 1.7], 1.4), turn(egg([2.2, 4, 0], [6, 3.4, 1.9]), 0.12, [0, 1], [2, 4, 0]));
  const own = [
    { form: (x, y, z) => form(x / k, top - (top - y) / k, z / k) * k, colors: isTiny ? PINK : RED, base: 2.7, paint: (px, py) => {
      const [x, y] = [px / k, top - (top - py) / k];
      if (y > 17.4) return { colors: CREAM, by: mod(x, 2) < 0.9 ? -0.8 : 0.4 };
      if (x > 5 || (x < -1 && y < 5.4)) return { colors: CREAM, by: 0.2 };
      return Math.abs(y - 13.4) < 1 ? { colors: CREAM, by: 0.4 } : mod(y * 1.1 + x * 0.6, 2.6) < 0.8 ? -0.9 : 0.2;
    } },
    { form: box([-0.6 * k, top + 0.4, 0], [1, 2.6, 1.6], 0.4), colors: OAK, base: 3.6, seam: 0.8 },
  ];
  return own;
};
/** La salière d'Odette. */
const shaker = () => [
  { form: cone([0, 0, 0], 8, 3.7, 2.9), colors: SALT, base: 2.6, paint: (x, y, z) => (x < -2 ? 1.4 : y > 5.4 ? { colors: BLUE, by: 2.4 } : 0) },
  { form: join(cone([0, 7.6, 0], 2, 3.2), egg([0, 9.6, 0], [3.2, 2.5, 3.2])), colors: IRON, base: 3.3, seam: 0.8, paint: (x, y, z, n) => (n[1] > 0.6 && Math.hypot(mod(x + 0.8, 1.6) - 0.8, mod(z + 0.8, 1.6) - 0.8) < 0.5 ? -2.4 : 0) },
];

/** Le même potager, arrosé une fois, deux fois : les courgettes sortent, fleurissent, puis débordent. */
const garden = (age) => () => {
  const rows = [-20, 0, 20];
  const courgette = (x, z, long, turned) => { const [c, s] = [Math.cos(turned) * long, Math.sin(turned) * long]; return [
    { form: join(stick([x - c, 5.2, z - s * 0.6], [x + c, 6.4, z + s * 0.6], 2.5, 3)), colors: COURGETTE, base: 2.6, seam: 1, paint: (px, y, pz) => (valueNoise(px / 1.1, pz / 1.1 + y, 9) > 0.44 ? 1.8 : 0.1) },
    { form: stick([x + c, 6.4, z + s * 0.6], [x + c * 1.3, 7.4, z + s * 0.78], 1.5, 1.1), colors: LEAF.summer, base: 4, seam: 0.8 },
  ]; };
  /** De larges feuilles découpées, sur leurs tiges. */
  const plant = (x, z, r, h, seed) => {
    const leaves = Array.from({ length: 5 }, (_, i) => { const a = seed + (i / 5) * TAU; return [x + Math.cos(a) * r, h - (i % 2) * 1.8, z + Math.sin(a) * r * 0.72, a]; });
    return [
      { form: join(...leaves.map(([a, b, c]) => stick([x, 3, z], [a, b, c], 1, 0.8))), colors: LEAF.summer, base: 3.6, seam: 0.8 },
      { form: join(...leaves.map(([a, b, c, angle]) => (px, py, pz) => (Math.hypot((px - a) / (r * 0.72), (py - b - Math.hypot(px - a, pz - c) * -0.16) / 1.7, (pz - c) / (r * 0.62)) - 1 - Math.sin(Math.atan2(pz - c, px - a) * 5 + angle) * 0.09) * 1.6)), colors: TURF, base: 2.6, seam: 1.2, paint: (px, py, pz) => { const [a, , c] = leaves.reduce((best, one) => (Math.hypot(px - one[0], pz - one[2]) < Math.hypot(px - best[0], pz - best[2]) ? one : best)); return Math.abs(Math.sin(Math.atan2(pz - c, px - a) * 2.5)) < 0.13 || Math.hypot(px - a, pz - c) < 0.9 ? 1.4 : valueNoise(px / 1.5, pz / 1.5, 5) * 0.8; } },
    ];
  };
  const flower = (x, y, z) => [
    { form: (px, py, pz) => { const a = Math.atan2(pz - z, px - x); return Math.max(Math.hypot(px - x, pz - z) - 2.3 - (py - y) * 0.55 - Math.abs(Math.cos(a * 2.5)) * 1.5, y - 2.4 - py, py - y - 2.6) * 0.7; }, colors: GOLD, base: 3, seam: 1, paint: (px, py, pz) => (Math.hypot(px - x, pz - z) < 1.6 ? { colors: FLAME, by: 1 } : 0.2) },
  ];
  const spots = [[-32, -18], [0, -20], [31, -18], [-17, 2], [16, 1]];
  const r = age === 2 ? 8.4 : 6.6;
  return [
    { form: join(...rows.map((z) => (x, y, pz) => Math.max(egg([0, 0, z], [48, 6, 8.4])(x, y, pz), Math.abs(x) - 46) + valueNoise(x / 4, pz / 3, 4) * 0.7)), colors: EARTH, base: age === 1 ? 1.9 : 2.2, paint: (x, y, z) => valueNoise(x / 1.8, z / 1.8, 6) * 1.3 },
    ...spots.flatMap(([x, z], i) => plant(x, z, r, age === 2 ? 15 : 10.4, i * 1.3)),
    ...(age === 1 ? [flower(-32, 13, -16), flower(16, 13.4, 3), flower(2, 13, -18)].flat() : [
      ...flower(-20, 18.6, 3), ...flower(33, 18, -16),
      ...courgette(-31, -8, 7, 0.2), ...courgette(-3, -8, 8, -0.16), ...courgette(28, -8, 7, 0.1), ...courgette(-16, 13, 8, -0.1), ...courgette(15, 13, 8.4, 0.14),
    ]),
    // Devant, les citrouilles ont grossi elles aussi.
    ...[[-34, 22, 7 + age], [1, 23, 6.4 + age], [35, 22, 6.6 + age]].flatMap(([x, z, size]) => [
      { form: (px, py, pz) => { const a = Math.atan2(pz - z, px - x); return egg([x, 4 + size * 0.7, z], [size, size * 0.76, size])(px, py, pz) + Math.abs(Math.cos(a * 4)) * -0.9; }, colors: TILE, base: 2.8, seam: 1, paint: (px, py, pz) => (Math.abs(Math.sin(Math.atan2(pz - z, px - x) * 4)) > 0.9 ? -1.2 : 0.3) },
      { form: stick([x, 4 + size * 1.4, z], [x + 1.6, 7 + size * 1.5, z], 1.1, 0.8), colors: GREEN, base: 2.6, seam: 1 },
    ]),
    { form: join(...[-46, -46, 46].map((x, i) => stick([x, 0, rows[i]], [x, 13, rows[i]], 1.4))), colors: OAK, base: 2.8, seam: 1 },
    leafy([[-18, 5, 24, 3], [18, 5, 23, 3.2]], GREEN),
  ];
};

/** Une caisse de courgettes pour tout le ranch. */
const crate = () => {
  const [W, D, H] = [18, 11, 13];
  const slats = (x, y, z, n) => (n[1] > 0.7 ? wood(x, y, z) + 0.6 : mod(y, 6.4) < 1.3 ? -3 : wood(Math.abs(n[0]) > 0.7 ? z : x, y, z) + 0.2);
  /** Debout, en éventail, comme des baguettes : on voit chacune. */
  const pile = [[-10, -4, -0.2, 25], [-3.6, -5, -0.06, 28], [3.6, -5, 0.08, 27], [10, -4, 0.22, 24], [-12, 3, -0.3, 20.4], [-6, 3.4, -0.12, 22], [0.2, 3, 0.02, 23], [6.4, 3.4, 0.14, 21.6], [12, 3, 0.3, 19.6]];
  return [
    { form: cut(box([0, H / 2, 0], [W, H / 2, D], 0.4), box([0, H / 2 + 4, 0], [W - 1.8, H / 2 + 2, D - 1.8])), colors: OAK, base: 2.7, paint: slats },
    { form: flip(join(box([W - 1, H / 2 + 0.6, D + 0.4], [1.6, H / 2 + 0.6, 1], 0.3), box([W - 1, H / 2 + 0.6, -D], [1.6, H / 2 + 0.6, 1], 0.3))), colors: DARK, base: 3, seam: 1, paint: post },
    { form: box([0, H - 3, 0], [W - 2, 1, D - 2]), colors: EARTH, base: 1.4 },
    ...pile.flatMap(([x, z, lean, top], i) => {
      const at = (y) => [x + lean * (y - 8), y, z - (y - 8) * 0.12];
      return [
        { form: stick(at(8), at(top - 3), 3, 2.6), colors: COURGETTE, base: [2.7, 3.3, 2.4][i % 3], seam: 0.7, paint: (px, py, pz, n) => (Math.abs(n[0] + 0.5) < 0.12 ? 1.2 : valueNoise(px / 1.1, py / 1.3, 9) > 0.44 ? 1.4 : n[0] > 0.6 ? -1 : 0) },
        { form: join(cone([at(top - 2)[0], top - 2, at(top)[2]], 2.4, 2.5, 1.5), stick(at(top), at(top + 1.4), 1.3)), colors: CARD, base: 3.4, seam: 0.6 },
      ];
    }),
    ...blossoms([[-15, 14.6, 9, GOLD, 2.6], [15.4, 14, 9, GOLD, 2.3]]),
    leafy([[-18, 12.6, 7, 3], [18, 12.4, 6, 2.8]], GREEN),
  ];
};

/** La pièce de Pépite : une tête de chat d'un côté, une patte de l'autre. */
const COIN = 15;
const cat = (u, v) => {
  const ear = [-1, 1].some((side) => { const [a, b] = [u * side - 5.6, v - 5.4]; return b > -2 && b < 5.6 && Math.abs(a - b * 0.2) < 3.4 - b * 0.55; });
  const head = Math.hypot(u / 8.6, (v + 0.6) / 6.8) < 1;
  if (!head && !ear) return 0;
  if (Math.hypot(u, (v - 4.6) * 0.8) < 2) return 2;
  if ([-1, 1].some((side) => Math.hypot((u * side - 3.6) / 1.3, (v - 0.4) / 2) < 1)) return 3;
  return Math.abs(v + 3.2 - Math.abs(Math.abs(u) - 1.7) * 0.7) < 0.7 && Math.abs(u) < 3.6 ? 3 : (Math.abs(u) > 5.4 && Math.abs(Math.abs(v + 2) - 1.2) < 0.55) ? 3 : 1;
};
const paw = (u, v) => (Math.hypot(u / 5, (v + 3) / 4) < 1 || [[-6, 1.4], [-2.2, 5], [2.2, 5], [6, 1.4]].some(([a, b]) => Math.hypot((u - a) / 1.9, (v - b) / 2.4) < 1) ? 1 : 0);
const coin = () => sheet(36, 36, 4, 1, (image, i) => {
  const side = i % 2 === 1;
  const lean = side ? 1.22 : 0.16;
  const form = turn((x, y, z) => Math.max(Math.hypot(x, y - 17) - COIN + Math.max(0, Math.abs(z) - 1.4) * 0.6, Math.abs(z) - 2.4), i === 3 ? -lean : lean, [1, 2], [0, 17, 0]);
  const paint = (x, y, z, n) => {
    const [c, s] = [Math.cos(i === 3 ? -lean : lean), Math.sin(i === 3 ? -lean : lean)];
    const [v, w] = [(y - 17) * c + z * s, z * c - (y - 17) * s];
    if (Math.abs(w) < 1.7) return Math.floor(Math.atan2(v, x) * 14) % 2 ? -1.2 : 0.4;
    const d = Math.hypot(x, v);
    if (d > 13.2) return 0.9;
    if (d > 12) return -1.6;
    const mark = i === 0 || i === 1 ? cat(x, v) : paw(x, v);
    return mark === 1 ? 1.2 : mark === 2 ? { colors: CREAM, by: 2 } : mark === 3 ? -2.4 : -0.5;
  };
  image.blit(carve(36, 36, [{ form, colors: GOLD, base: 2.5, paint }], { plunge: 0.1, punch: 0.4, foot: 35 }));
});

/** Un ballon à deux grandes oreilles. */
const balloon = () => {
  const [Y, R] = [72, 27];
  const skin = (x, y, z) => Math.min(ball([0, Y, 0], R)(x, y, z), cone([0, Y - 36, 0], 22, 7, 21)(x, y, z) + 0.6);
  const charm = (x, y) => Math.hypot(x / 4.4, (y - Y - 15) / 6.4);
  return [
    { form: skin, colors: CREAM, base: 2.3, paint: (x, y, z, n) => {
      const [u, v] = [Math.abs(x), y - Y];
      if (y < Y - 25) return { colors: DARK, by: mod(Math.atan2(z, x) * 5, 1) < 0.2 ? -1.4 : 0.6 };
      if (n[2] > 0.1) {
        // De grands yeux fendus, un sourire de chat, des moustaches.
        const eye = Math.hypot((u - 9.4) / 5, (v - 2) / 6.4);
        if (eye < 1) return u > 8.6 && u < 10.4 ? INKY : eye > 0.82 ? INKY : { colors: CREAM, by: 3 };
        if (Math.abs(v + 8.6 - Math.abs(u - 4) * 0.6) < 0.9 && u < 8) return INKY;
        if (u > 17 && u < 25 && (Math.abs(v + 3 - (u - 17) * 0.16) < 0.7 || Math.abs(v + 7.4 + (u - 17) * 0.1) < 0.7)) return INKY;
      }
      return Math.abs(mod(Math.atan2(z, x) * 3.2 + 0.5, 1) - 0.5) < 0.03 ? -1 : 0;
    } },
    ...[-1, 1].map((side) => ({ form: turn((x, y, z) => Math.max(Math.hypot((x - side * 19) / 1, z / 0.62) - 10 + (y - Y - 14) * 0.42, Y + 10 - y, y - Y - 37) * 0.78, side * -0.32, [0, 1], [side * 16, Y + 16, 0]), colors: DARK, base: 2.4, seam: 1.6, paint: (x, y, z, n) => (n[2] > 0.4 && Math.abs(x - side * 21) < 3.6 - (y - Y - 20) * 0.16 && y < Y + 32 ? { colors: PINK, by: 0.6 } : 0) })),
    { form: turn(egg([0, Y + 15, 21], [4.6, 7, 2.4]), -0.5, [1, 2], [0, Y + 15, 21]), colors: GOLD, base: 3, seam: 1.4, paint: (x, y) => (charm(x, y) > 0.72 ? -0.9 : 0.6) },
    // Les cordages et la nacelle d'osier.
    { form: join(...[[-8, 5], [8, 5], [-8, -5], [8, -5]].map(([x, z]) => stick([x, 14, z], [x * 0.7, Y - 34, z * 0.7], 0.6))), colors: DARK, base: 3, seam: 0.8 },
    { form: cut(box([0, 8, 0], [10.4, 7.4, 7.4], 1.6), box([0, 13, 0], [8.6, 6, 5.8], 1)), colors: WICKER, base: 2.5, seam: 1, paint: (x, y, z, n) => { const u = Math.abs(n[0]) > 0.7 ? z : x; return (Math.floor((u + 40) / 2.6) + Math.floor(y / 2.4)) % 2 ? -0.9 : 0.6; } },
    { form: both(box([0, 15, 0], [11.4, 1.6, 8.4], 1.4), (x, y, z) => -box([0, 15, 0], [8.8, 4, 5.8], 1)(x, y, z)), colors: DARK, base: 3, seam: 1 },
    { form: flip(join(egg([12.4, 8, 3], [2.6, 3.8, 2.6]), stick([12, 11, 3], [11.6, 14.6, 3], 0.5))), colors: CARD, base: 2.6, seam: 1 },
  ];
};

/** Un caillou par tour du monde : peints, usés, et bien rangés. */
const PEBBLES = [[0, 3, 0, 6.4, 3.6, 5, STONE], [-9.4, 2.4, 3, 4.6, 3, 4, CARD], [9, 2.6, 2.6, 5, 3.2, 4.2, BLUE], [-3.4, 7.4, 0.6, 4.6, 2.8, 3.8, TEAL], [3.6, 8, 0.4, 4, 2.6, 3.4, RED]];
const pebbles = (last) => PEBBLES.slice(0, last + 1).map(([x, y, z, rx, ry, rz, colors], i) => ({
  form: egg([x, y, z], [rx, ry, rz]), colors, base: 2.6, seam: 1,
  paint: (px, py, pz, n) => (i === 0 ? (n[2] > 0.1 && Math.abs(px - 0.4) < 0.7 && py > 2 && py < 5 ? -1.6 : grain(px, py, pz, 2.4, 6)) : i > 1 && Math.hypot(px - x + 0.6, (py - y - 0.8) * 1.2, pz - z - rz * 0.7) < 1.7 ? { colors: CREAM, by: 1.4 } : grain(px, py, pz, 2, i) * 0.7),
}));

/** La dernière page d'un livre, un peu déchirée. */
const page = () => [{
  form: (x, y, z) => Math.max(Math.abs(x) - 6.6 - (x < 0 ? Math.abs(Math.sin(y * 1.5)) * 0.9 : 0), Math.abs(y - 10) - 9, (Math.abs(z - Math.sin(x * 0.34) * 1.3 - (y > 15 && x > 2 ? (y - 15 + x - 2) * 0.4 : 0)) - 0.9) * 0.8), colors: PAPER, base: 3.4,
  paint: (x, y) => (Math.abs(x) > 5 || y < 3 || y > 17 ? 0 : y > 13.8 && y < 15.6 ? (Math.abs(x) < 3 ? { colors: RED, by: 0 } : 0) : mod(y, 2.4) < 1 && x < (Math.floor(y / 2.4) === 1 ? 0 : 4.6) ? { colors: DARK, by: 0.8 } : 0),
}];

/** Un panier d'osier plein de draps propres, porté à la hanche. */
/** Le même objet, en plus petit. */
const smaller = (parts, k) => parts.map(({ form, paint, ...rest }) => ({ ...rest, form: (x, y, z) => form(x / k, y / k, z / k) * k, ...(paint && { paint: (x, y, z, n) => paint(x / k, y / k, z / k, n) }) }));

const basket = () => {
  const weave = (x, y, z) => { const a = (Math.atan2(z, x) / TAU) * 26; const row = Math.floor(y / 2.4); return (Math.floor(a + 40) + row) % 2 ? (mod(y, 2.4) < 0.7 ? -1.2 : 0.7) : -0.6; };
  const oval = (y, R, r) => (x, py, z) => Math.hypot((Math.hypot(x, z * 1.45) - R) * 0.86, py - y) - r;
  const linen = (y, w, colors, i) => ({ form: (x, py, z) => box([i % 2 ? 0.8 : -0.6, y, 0], [w, 1.7, 5.8], 1.5)(x, py, z) + valueNoise(x / 4, z / 3 + y, 5) * 0.4, colors, base: 2.9, seam: 1, paint: (x, py, z, n) => (n[2] > 0.5 && Math.abs(py - y) < 0.5 ? -1.4 : 0) });
  return [
    { form: (x, y, z) => Math.max((Math.hypot(x, z * 1.45) - 10.4 - y * 0.3) * 0.72, -y, y - 9), colors: WICKER, base: 2.4, paint: weave },
    { form: oval(9, 13.2, 1.5), colors: WICKER, base: 3, seam: 1, paint: (x, y, z) => (Math.floor((Math.atan2(z, x) / TAU) * 34 + 40) % 2 ? -0.9 : 0.5) },
    { form: flip(both(hoop([13.6, 9, 0], 3.2, 1), (x) => 13 - x)), colors: WICKER, base: 3, seam: 1 },
    linen(10.4, 10.2, CREAM, 0), linen(13.4, 9.6, BLUE, 1), linen(16.2, 9, CREAM, 2),
  ];
};

// ── Les quatre as de Lucette ────────────────────────────────────────────────────
const PIPS = {
  heart: (u, v) => { const [a, b] = [Math.abs(u), v]; return Math.min(Math.hypot(a - 2.3, b - 1.6) - 2.7, Math.max((a - (b + 5.6) * 0.86) * 0.76, b - 1.6)); },
  club: (u, v) => Math.min(Math.hypot(u, v - 2.8) - 2.5, Math.hypot(Math.abs(u) - 2.9, v + 0.8) - 2.5, Math.max(Math.abs(u) - 0.7 - Math.max(0, -v - 3) * 0.6, Math.abs(v + 2.8) - 2.8)),
  diamond: (u, v) => Math.abs(u) * 0.78 + Math.abs(v) * 0.6 - 3.5,
  spade: (u, v) => { const [a, b] = [Math.abs(u), v]; return Math.min(Math.hypot(a - 2.3, b + 0.8) - 2.7, Math.max((a - (6 - b) * 0.86) * 0.76, -b - 0.6), Math.max(a - 0.7 - Math.max(0, -b - 3) * 0.6, Math.abs(b + 3.6) - 2.6)); },
};
const BLACK = ramp('#150f22 #1f1730 #2c2140 #3f3157 #5b4b77 #8a7ba4 #c5bcd6');
const SUITS = [['heart', RED], ['club', BLACK], ['diamond', RED], ['spade', BLACK]];
const LETTER_A = ['.#.', '#.#', '###', '#.#', '#.#'];
const card = ([suit, colors], [cx, cy, cz] = [0, 0, 0], lean = 0) => ({
  form: turn(box([cx, cy + 20, cz], [13.6, 19, 1.3], 1.2), lean, [0, 1], [cx, cy + 2, cz]), colors: PAPER, base: 3.6, seam: 1,
  paint: (px, py, pz, n) => {
    const [c, s] = [Math.cos(lean), Math.sin(lean)];
    const [dx, dy] = [px - cx, py - cy - 2];
    const [x, y] = [dx * c + dy * s, dy * c - dx * s + 2 - 20];
    if (n[2] < 0.5) return -1;
    if (PIPS[suit](x / 1.45, y / 1.45) < 0) return { colors, by: x < -1 && y > 1 ? -0.7 : -1.7 };
    for (const side of [1, -1]) {
      const [u, v] = [Math.floor(x * side + 11.4), Math.floor(16.4 - y * side)];
      if (LETTER_A[v]?.[u] === '#') return { colors, by: -1.7 };
    }
    // Des coins un peu usés, et une trace de truffe.
    return Math.abs(x) > 12.2 || Math.abs(y) > 17.6 ? -0.9 : suit === 'heart' && Math.hypot(x - 8.4, y + 12) < 2.2 ? -1.2 : 0;
  },
});
const aces = (rank) => [card(SUITS[rank])];
const ACE_VIEW = { plunge: 0.2, punch: 0.4 };
const felt = (x, y) => ({ colors: LEAF.summer, by: valueNoise(x / 2, y / 2, 5) * 0.7 + 0.2 });
const acesFrame = () => [
  ...frame(74, 56, GOLD, felt)(),
  // Les quatre as en éventail, sur du feutre de table à jeu.
  ...SUITS.map((suit, i) => { const own = card(suit, [0, 0, 0], 0); const k = 0.66; const [x, lean] = [(i - 1.5) * 11.4, (1.5 - i) * 0.16]; const at = [x, 14 - Math.abs(i - 1.5) * 1.6, 4.4 + i * 0.7]; const local = (px, py, pz) => { const [c, s] = [Math.cos(lean), Math.sin(lean)]; const [dx, dy] = [px - at[0], py - at[1]]; return [(dx * c + dy * s) / k, (dy * c - dx * s) / k + 2, (pz - at[2]) / k]; }; return { ...own, form: (px, py, pz) => own.form(...local(px, py, pz)) * k, paint: (px, py, pz, n) => own.paint(...local(px, py, pz), n) }; }),
];

// ── De petites lueurs ───────────────────────────────────────────────────────────
/** Une lampe que l'on ne voit pas : seulement ce qu'elle éclaire. */
const tiny = () => new Raster(3, 3).set(1, 1, '#fff3b022');
const GLOW = ['...1111...', '..122221..', '.12333321.', '1233443321', '1234444321', '1234444321', '1233443321', '.12333321.', '..122221..', '...1111...'];
const firefly = () => { const image = new Raster(10, 10); GLOW.forEach((row, y) => [...row].forEach((mark, x) => { if (mark !== '.') image.set(x, y, ['#ffe98a33', '#ffe98a77', '#fff1a8cc', '#fffdf0'][mark - 1]); })); return image; };

export const SECRETS = [
  { id: 'clover', parts: clover, turf: true, view: LOW },
  { id: 'pond_star', draw: twinkle },
  { id: 'nuance_mound', parts: mound, frames: 4, turf: true, view: LOW },
  { id: 'nuance_finds', parts: (find) => FINDS[find](), frames: 3, flat: true, view: LOW },
  { id: 'oberge_1', parts: oberge(1), turf: true, snow: 2, view: LOW },
  { id: 'oberge_2', parts: oberge(2), turf: true, snow: 2, view: LOW },
  { id: 'oberge_3', parts: oberge(3), turf: true, snow: 2, view: LOW },
  { id: 'salt_crate', parts: (open) => salt(open === 1), frames: 2, turf: true, snow: 1, view: LOW },
  { id: 'inn_key', parts: key, flat: true, view: LOW },
  { id: 'burrow', parts: (open) => burrow(open === 1), frames: 2, turf: true, snow: 2, view: LOW },
  { id: 'lone_sock', parts: (rank) => sock(rank === 1), frames: 2, flat: true, view: LOW },
  { id: 'salt_shaker', parts: shaker, flat: true, view: LOW },
  { id: 'veg_patch_2', parts: garden(1), turf: true, snow: 2, view: LOW },
  { id: 'veg_patch_3', parts: garden(2), turf: true, snow: 2, view: LOW },
  { id: 'courgette_crate', parts: crate, view: LOW },
  { id: 'toss_coin', draw: coin },
  { id: 'masked_balloon', parts: balloon, flat: true, view: { plunge: 0.3, punch: 0.6 } },
  { id: 'hamlet_line', parts: () => [...line(), ...shift([{ form: box([0, 0, 0], [1, 2.6, 1.6], 0.4), colors: OAK, base: 3.6, seam: 0.8 }], 13, 36.6)], turf: true, snow: 1, view: LOW },
  { id: 'pebbles', parts: pebbles, frames: 5, flat: true, view: LOW },
  { id: 'torn_page', parts: page, flat: true, view: { plunge: 0.3, punch: 0.4 } },
  { id: 'laundry_basket', parts: () => smaller(basket(), 0.72), flat: true, view: LOW },
  { id: 'lucette_aces', parts: aces, frames: 4, flat: true, view: ACE_VIEW },
  { id: 'aces_frame', parts: acesFrame, view: { plunge: 0.34, punch: 0.6, mellow: 0.6 }, flat: true, hung: true },
  { id: 'tiny_light', draw: tiny },
  { id: 'firefly_glow', draw: firefly },
];
