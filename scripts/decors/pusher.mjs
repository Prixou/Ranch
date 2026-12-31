// La machine à pièces de Pépite : l'intérieur vu en vraie perspective, le meuble laqué, et tout ce qui roule dedans. Tout est sculpté en volume.
import { sheet, TAU, valueNoise } from './kit.mjs';
import { pixels, ramp } from './art.mjs';
import { CREAM, PAINT } from './fair.mjs';
import { ball, both, box, carve, cone, cut, egg, join, stick, torus, turn } from './solid.mjs';
import { paw } from './beasts.mjs';

const { coral, blue, yellow, violet, pink, teal, orange, gold, green } = PAINT;
const STEEL = ramp('#241f33 #45425c #6d6c88 #9d9fb4 #cdd2da #f1f3f6');
const SILVER = ramp('#2d3048 #565b78 #8c93ab #b9c0cf #dde2ea #ffffff');
const NIGHT = ramp('#0b0d22 #141736 #1e2350 #2c3470 #46509a #8c9ade');
const LACQUER = ramp('#062019 #0c3a2c #125740 #1b7756 #35a077 #8fdcb0');
const WINE = ramp('#2a0a14 #4a1220 #741d2c #a5303c #d9545c #f4a08f');
/** Le pelage doré de Pépite. */
const FUR = ramp('#5a2c14 #a0561f #d8862f #f5ad4c #ffcd7a #ffe8b4');
const VIEW = { plunge: 0.56, punch: 0.5 };
const rich = (parts) => parts.map((part) => ({ ...part, base: (part.base ?? 2.1) - 0.8 }));
const mod = (a, b) => ((a % b) + b) % b;
const flip = (form) => (x, y, z) => form(Math.abs(x), y, z);
/** Étoile à cinq branches, dans le plan de deux coordonnées. */
const star = (u, v, r) => Math.hypot(u, v) < r * (0.44 + Math.abs(mod((Math.atan2(u, v) / TAU) * 5, 1) - 0.5) * 1.12);

// ── Le regard ────────────────────────────────────────────────────────────────

/**
 * L'œil, au-dessus et devant la machine : `src/minigames/fair/pusherArt.ts` projette les pièces avec les mêmes nombres.
 * La tablette est à `FLOOR` de haut, large de 200, profonde de 170 ; x = 0 au milieu, z = 0 au pied du fond.
 */
export const [WIDE, TALL, FLOOR, DEPTH] = [226, 340, 40, 170];
const [FOCAL, SIN, COS, EYE, MIDDLE] = [293, 0.796, 0.6053, [0, 351.9, 243.8], 140];
const lens = (left, top) => (px, py) => {
  const [u, v] = [(px + left - WIDE / 2) / FOCAL, (MIDDLE - py - top) / FOCAL];
  const way = [u, -SIN + v * COS, -COS - v * SIN];
  const long = Math.hypot(...way);
  return [EYE, way.map((one) => one / long)];
};

// ── L'intérieur ──────────────────────────────────────────────────────────────

/** Le morceau visible de l'intérieur dans l'image du meuble. */
export const DEN = { x: 6, y: 78, width: 214, height: 214 };
/** Où les parois s'ouvrent sur les côtés, et où s'avancent les cloisons. */
const [GUTTER, FIN] = [114, 26];
/** Demi-largeur de la tablette une fois les côtés ouverts. */
const NARROW = 78;
const inside = () => {
  const lattice = (u, v) => {
    const [a, b] = [mod(u + v, 1), mod(u - v, 1)];
    if (Math.hypot(Math.min(a, 1 - a), Math.min(b, 1 - b)) < 0.13) return { colors: gold, by: 2.2 };
    return a < 0.07 || b < 0.07 ? -1.6 : (1 - a) * 0.7 + (1 - b) * 0.5 - 0.4;
  };
  const wall = flip(cut(box([106, 105, 84], [6, 105, 96]), box([100, 26, 152], [16, 40, 32], 2)));
  return [
    // La tablette : des dalles bleu nuit, un listel d'or au bord.
    { form: join(box([0, FLOOR - 3, 53], [100, 3, 61]), box([0, FLOOR - 3, 100], [NARROW, 3, 70])), colors: NIGHT, base: 1.7, paint: (x, y, z, n) => (z > 165 || n[2] > 0.6 ? { colors: gold, by: n[2] > 0.6 ? 0.2 : 0.7 } : z > 111 && Math.abs(x) > NARROW - 4 ? { colors: gold, by: 0.6 } : mod(x + 10, 20) < 0.9 || mod(z, 20) < 0.9 ? -1.2 : (Math.floor((x + 10) / 20) + Math.floor(z / 20)) % 2 ? 0.35 : 0) },
    { form: join(box([0, 16, 53], [99, 17, 59]), box([0, 16, 100], [NARROW - 1, 17, 66])), colors: NIGHT, base: 1.2 },
    // Le fond : un velours de nuit clouté, un soleil d'or qui rayonne, un listel au pied.
    { form: box([0, 100, -6], [108, 100, 6]), colors: NIGHT, base: 2.2, paint: (x, y) => {
      if (y < FLOOR + 13) return { colors: gold, by: y > FLOOR + 11 ? 1.6 : mod(x, 8) < 4 ? 0.3 : -0.8 };
      const ray = mod((Math.atan2(x, y - 20) / TAU) * 36, 1) < 0.5 ? 0.7 : -0.2;
      const row = Math.floor(y / 9);
      return Math.hypot(mod(x + (row % 2) * 7, 14) - 7, mod(y, 9) - 4.5) < 1.15 ? { colors: gold, by: 1.6 } : ray;
    } },
    // Les parois capitonnées, ouvertes devant : ce qui y glisse est perdu.
    { form: wall, colors: LACQUER, base: 2.4, paint: (x, y, z) => {
      if (z < 5 || Math.abs(z - GUTTER + 2) < 3.5) return { colors: gold, by: 0.8 };
      if (y < FLOOR + 7) return { colors: gold, by: y > FLOOR + 5 ? 1.4 : 0 };
      return lattice(z / 27, (y - FLOOR) / 34);
    } },
    { form: flip(box([128, 26, 152], [12, 40, 32])), colors: WINE, base: 2.3 },
    { form: flip(box([98, 4, 148], [20, 4, 36])), colors: WINE, base: 2.4, paint: (x, y, z) => { const [u, v] = [(Math.abs(x) - 90) * 1.3, z - 150]; return Math.abs(Math.abs(u) - Math.abs(v) * 0.7) < 1.5 && Math.abs(v) < 8 ? { colors: coral, by: 1.4 } : mod(u + v, 8) < 1 ? -0.8 : 0; } },
    // Le bac devant : un feutre vert, trois couloirs gagnants.
    { form: box([0, 4, 192], [NARROW, 4, 26]), colors: LACQUER, base: 2.6, paint: (x, y, z) => { const u = mod(x + 26, 52) - 26; const v = z - 186; return star(u, v * 1.1, 9) ? { colors: gold, by: 0.8 } : mod(x + z, 6) < 0.8 ? -0.5 : 0; } },
    // Ce qui passe devant les pièces : barres, cloisons, joues du bac.
    { front: true, form: flip(join(stick([101, FLOOR + 5, 84], [NARROW + 1, FLOOR + 5, 114], 3.2), ball([NARROW + 1, FLOOR + 5, 114], 4.6), ball([101, FLOOR + 5, 84], 4))), colors: gold, base: 2.1, seam: 1 },
    { front: true, form: flip(join(box([FIN, 30, 186], [2.6, 26, 26], 1.6), ball([FIN, 58, 162], 4.4))), colors: gold, base: 2, seam: 1, paint: (x, y, z, n) => (n[1] < 0.4 && Math.abs(y - 34) < 14 && z > 170 ? { colors: WINE, by: 0.8 } : 0) },
    { front: true, form: flip(join(box([NARROW + 2.6, 26, 170], [2.6, 24, 38], 1.6), ball([NARROW + 2.6, 52, 133], 4.2))), colors: gold, base: 2, seam: 1 },
  ];
};
let den = null;
const interior = (isFront) => () => {
  den ??= [false, true].map((front) => carve(DEN.width, DEN.height, rich(inside()), { ...VIEW, lens: lens(DEN.x, DEN.y), keep: (part) => !!part.front === front }));
  return den[isFront ? 1 : 0];
};

// ── Le poussoir ──────────────────────────────────────────────────────────────

/** Positions dessinées du poussoir, du plus rentré au plus sorti ; `RAM` : le cadre de chaque image dans le meuble. */
export const RAMS = 34;
export const RAM = { x: 18, y: 120, width: 190, height: 94, near: 20, far: 86 };
const ram = () => sheet(RAM.width, RAM.height, RAMS, 1, (image, i) => {
  const edge = RAM.near + (i / (RAMS - 1)) * (RAM.far - RAM.near);
  image.blit(carve(RAM.width, RAM.height, rich([{
    form: box([0, FLOOR + 5, edge / 2 - 20], [99.4, 5, edge / 2 + 20], 0.8), colors: gold, base: 1.7,
    paint: (x, y, z, n) => {
      if (n[2] > 0.5) return Math.hypot(mod(x + 8, 16) - 8, (y - FLOOR - 5) * 1.1) < 2.4 ? { colors: coral, by: x < 0 ? 0.6 : 0.2 } : y < FLOOR + 1.4 ? -1.6 : 0;
      const back = edge - z;
      if (back < 3) return 1.2;
      // Des chevrons laqués avancent avec lui.
      return mod(back + Math.abs(mod(x + 12.5, 25) - 12.5) * 0.7, 15) < 5 && back > 5 ? { colors: LACQUER, by: 0.4 } : 0;
    },
  }]), { ...VIEW, lens: lens(RAM.x, RAM.y) }));
});

// ── Le meuble ────────────────────────────────────────────────────────────────

/** Les ouvertures du meuble, dans son image. */
export const WINDOW = { x: 11, y: 82, width: 204, height: 206 };
export const REEL = { x: 72, y: 45, size: 24, gap: 5 };
const [LOOK, FACE] = [0.3, 14];
/** Une hauteur dans l'image, ramenée à la face du meuble. */
const lift = (row) => (TALL - 2 - row + FACE * Math.sin(LOOK)) / Math.cos(LOOK);
const frame = ({ x, y, width, height }, deep, r = 1) => box([x + width / 2 - WIDE / 2, (lift(y) + lift(y + height)) / 2, FACE], [width / 2, (lift(y) - lift(y + height)) / 2, deep], r);
const grow = ({ x, y, width, height }, by) => ({ x: x - by, y: y - by, width: width + by * 2, height: height + by * 2 });
const rim = (area, by, deep) => cut(frame(grow(area, by), deep, 1.4), frame(area, 60));
const cabinet = () => {
  const reels = [0, 1, 2].map((i) => ({ x: REEL.x + i * (REEL.size + REEL.gap), y: REEL.y, width: REEL.size, height: REEL.size }));
  const screens = [16, 164].map((x) => ({ x, y: REEL.y, width: 46, height: REEL.size }));
  const holes = [frame(WINDOW, 60), ...reels.map((area) => frame(area, 60))];
  const seal = (x, y, z) => Math.max(Math.hypot(x, y - lift(15)) - 13, Math.abs(z - FACE - 3) - 3) * 0.9;
  return [
    { form: cut(join(box([0, (lift(26) + lift(334)) / 2, 2], [112, (lift(26) - lift(334)) / 2, FACE - 2], 5), box([0, 5, 2], [109, 6, 13], 2)), ...holes), colors: LACQUER, base: 2.5, paint: (x, y, z, n) => {
      if (n[2] < 0.6) return n[1] > 0.6 ? 0.8 : 0;
      const row = Math.abs(x) > 102 ? 0.2 : valueNoise(x / 14, y / 5, 3) > 0.35 ? 0.4 : 0;
      return y < lift(290) && y > lift(330) ? { colors: LACQUER, by: mod(x + y, 9) < 0.9 ? -0.9 : 0.2 } : row;
    } },
    // Le fronton : deux oreilles de hamster, un bandeau d'enseigne, une pièce frappée d'une patte au milieu.
    { form: flip((x, y, z) => Math.max(Math.hypot(x - 78, y - lift(22.6)) - 16, lift(36) - y, Math.abs(z - 5) - 6) * 0.9), colors: FUR, base: 2.4, seam: 1, paint: (x, y, z, n) => (n[2] > 0.4 && Math.hypot(Math.abs(x) - 78, y - lift(23.6)) < 10 ? { colors: pink, by: 0.2 - (y > lift(18) ? 0.7 : 0) } : 0) },
    { form: (x, y, z) => { const top = lift(27) + 9 * Math.cos((x / 112) * 1.5); return Math.max(Math.abs(x) - 108, y - top, lift(42) - y, Math.abs(z - 6) - 11) * 0.8; }, colors: WINE, base: 2.4, seam: 1, paint: (x, y, z, n) => { if (n[2] < 0.5) return { colors: gold, by: -0.2 }; const top = lift(27) + 9 * Math.cos((x / 112) * 1.5); return top - y < 2.6 || y < lift(39.6) || Math.abs(x) > 105 ? { colors: gold, by: top - y < 2.6 ? 0.6 : 0 } : mod(x + y, 7) < 0.8 || mod(x - y, 7) < 0.8 ? 0.7 : 0; } },
    { form: seal, colors: gold, base: 2.4, seam: 1, paint: (x, y, z, n) => { const v = y - lift(15); const r = Math.hypot(x, v); return n[2] < 0.5 ? 0 : r > 11.6 ? 0.8 : r > 10.2 ? -1.4 : paw(x / 8.6, (v + 0.6) / 8.6) < 0 ? -1.8 : 0.2; } },
    // Les encadrements d'or, les bagues des montants.
    { form: join(rim(WINDOW, 4, 4), ...reels.map((area) => rim(area, 2.6, 4)), ...screens.map((area) => rim(area, 2.6, 3))), colors: gold, base: 2.1, seam: 1 },
    { form: join(...screens.map((area) => frame(area, 1.6))), colors: ramp('#030a08 #06130f #0a1c18 #10302a #1b4a40 #2f6e60'), base: 1.8, seam: 1, paint: (x, y) => (mod(y, 2.2) < 0.7 ? -0.6 : 0) },
    { form: flip(join(...[96, 134, 172, 210, 248].map((row) => box([108, lift(row), 4], [6, 3.4, 13], 1.6)))), colors: gold, base: 2.2, seam: 1 },
    { form: join(box([0, lift(292), 4], [111, 1.6, 13], 1), box([0, lift(332), 4], [111, 1.6, 13], 1)), colors: gold, base: 1.9, seam: 1 },
    // Dix logements d'ampoule au-dessus de la vitre.
    { form: join(...Array.from({ length: 10 }, (_, i) => ball([(i - 4.5) * 17, lift(76), FACE + 3], 2.6))), colors: ramp('#1a0f14 #2e1a1c #4a2a22 #6b3f2e #8d5a3c #b57a4b'), base: 2, seam: 0.6 },
  ];
};
const casing = () => {
  const image = carve(WIDE, TALL, rich(cabinet()), { ...VIEW, plunge: LOOK, foot: TALL - 2, reach: 160 });
  // Les fenêtres des rouleaux restent vides : on les voit tourner derrière.
  for (let i = 0; i < 3; i++) for (let y = 0; y < REEL.size; y++) for (let x = 0; x < REEL.size; x++) image.data[((REEL.y + y) * WIDE + REEL.x + i * (REEL.size + REEL.gap) + x) * 4 + 3] = 0;
  return image;
};

// ── Ce qui roule dedans ──────────────────────────────────────────────────────

/** Tailles dessinées, du fond vers le bord : de plus en plus grand, de plus en plus vu d'en haut. */
export const SIZES = 5;
const sizeOf = (i) => 0.76 + (i / (SIZES - 1)) * 0.24;
const plungeOf = (i) => 0.92 + (i / (SIZES - 1)) * 0.3;
/** Un jeton : une tranche striée, un cordon, et son motif ; à plat, ou penché sur ses voisins. */
const token = ([tint, kind, tilt], k) => {
  const lean = (form) => (tilt === 0 ? form : turn(form, tilt * 0.3, [0, 1], [0, 1.4, 0]));
  return [{ form: lean(cone([0, 0.5, 0], 1.9, 5 * k)), colors: tint, base: kind ? 2.1 : 1.8, paint: (x, y, z, n) => {
    if (n[1] < 0.7) return Math.floor((Math.atan2(z, x) + 7) * 6) % 2 ? -1.2 : 0.3;
    const r = Math.hypot(x, z) / k;
    if (r > 3.7) return 0.8;
    if (r > 2.7) return -1.1;
    return kind ? 1.5 : r < 1.2 ? -1.3 : 0.5;
  } }];
};
const COINS = [[SILVER, 0, 0], [SILVER, 0, -1], [SILVER, 0, 1], [gold, 1, 0], [gold, 1, -1], [gold, 1, 1]];
const coins = () => sheet(20, 20, COINS.length * SIZES, 1, (image, cell) => {
  const i = cell % SIZES;
  // Une ombre courte, en bas à droite : c'est elle qui empile les pièces.
  image.ellipse(11, 11.2, 5.8 * sizeOf(i), 5 * sizeOf(i), '#0b0d2266');
  image.blit(carve(20, 20, rich(token(COINS[Math.floor(cell / SIZES)], sizeOf(i))), { foot: 10, plunge: plungeOf(i), punch: 0.4 }));
});
const lots = (w, h, list, parts, options) => () => sheet(w, h, list.length, 1, (image, i) => image.blit(carve(w, h, rich(parts(list[i], i)), { ...VIEW, plunge: 0.72, ...options })));

/** Les gemmes, taillées à facettes. */
const facet = (x, y, z) => { const a = Math.round((Math.atan2(z, x) / TAU) * 8) / 8 * TAU; const r = x * Math.cos(a) + z * Math.sin(a); return Math.max(r * 0.72 + y * 0.7 - 11.6, r * 0.8 - y * 0.6 - 3.2, y - 10.4, -y); };
const gem = lots(24, 24, [teal, coral, violet], (tint) => [{ form: facet, colors: tint, base: 2.2, paint: (x, y, z, n) => (n[1] > 0.95 ? 0.6 : Math.hypot(n[0] + 0.5, n[1] - 0.7) < 0.3 ? 2 : 0) }], { foot: 19 });
/** Les huit médailles de Pépite, en bronze émaillé : un emblème par lieu (feuille, vague, montagne, cristal, flocon, flamme), puis un cœur et une patte. Couleur, emblème couché, emblème accroché. */
const EMBLEMS = [
  [green, ['......####.', '....######.', '...###.###.', '..###.####.', '.###.####..', '.##.####...', '.#.####....', '..#........', '.#.........'], ['....##.', '..####.', '.###.#.', '.##.##.', '.#.##..', '.###...', '#......']],
  [blue, ['...####....', '..######...', '.##...###..', '.#..##..#..', '##..#......', '##...##...#', '###########', '.#########.', '..#######..'], ['..##...', '.####..', '##..##.', '#..#.#.', '##.....', '#######', '.#####.']],
  [orange, ['....#......', '...###.....', '..#####....', '..##.##.#..', '.#..#..###.', '.#####.#.#.', '###########', '###########'], ['...#...', '..###..', '..###..', '.#.#.#.', '.#####.', '#######']],
  [violet, ['..#######..', '.#.#.#.#.#.', '###########', '.##.###.##.', '..##.#.##..', '...##.##...', '....###....', '.....#.....'], ['.#####.', '#.#.#.#', '#######', '.##.##.', '..###..', '...#...']],
  [teal, ['....#....', '.#..#..#.', '..#.#.#..', '...###...', '#########', '...###...', '..#.#.#..', '.#..#..#.', '....#....'], ['#..#..#', '.#.#.#.', '..###..', '#######', '..###..', '.#.#.#.', '#..#..#']],
  [coral, ['....#....', '...##....', '...###...', '..#####..', '.###.###.', '.##...##.', '.##...##.', '.###.###.', '..#####..'], ['...#...', '..##...', '..###..', '.##.##.', '.#...#.', '.##.##.', '..###..']],
  [pink, ['.##...##.', '####.####', '#########', '#########', '.#######.', '..#####..', '...###...', '....#....'], ['.##.##.', '#######', '#######', '.#####.', '..###..', '...#...']],
  [yellow, ['...#.#...', '..##.##..', '#..#.#..#', '##.....##', '...###...', '..#####..', '.#######.', '..##.##..'], ['..#.#..', '#.#.#.#', '#.....#', '..###..', '.#####.', '.##.##.']],
];
const medal = (w, h, k, lying) => () => sheet(w, h, EMBLEMS.length, 1, (image, i) => {
  const [tint, ...drawings] = EMBLEMS[i];
  const disc = lying ? cone([0, 0.6, 0], 4 * k, 9.6 * k, 9 * k) : both((x, y, z) => Math.hypot(x, y - 10 * k) - 9.6 * k, (x, y, z) => Math.abs(z) - 2);
  image.blit(carve(w, h, rich([{ form: disc, colors: ramp('#4a2418 #7a3f22 #b06a30 #dd9a48 #f6cb7c #fff0c4'), base: lying ? 2 : 2.6, paint: (x, y, z, n) => {
    if ((lying ? n[1] : n[2]) < 0.6) return 0;
    const r = Math.hypot(x, lying ? z : y - 10 * k) / k;
    return r > 8 ? 0.8 : r > 7 ? -1.4 : { colors: tint, by: lying ? -0.6 : 0.2 };
  } }]), { ...VIEW, ...(lying ? { foot: h / 2 + 1, plunge: 1.05 } : { foot: h - 3, plunge: 0.15 }) }));
  const rows = drawings[lying ? 0 : 1];
  pixels(image, Math.round((w - rows[0].length) / 2), Math.round((lying ? 11 : 9) - rows.length / 2), rows, { '#': '#fffdf5' });
});

/** Capsules : la petite, l'exclusive et la dorée. */
const capsule = lots(34, 32, [[blue, '#3f63b8 #6f97e0 #9dc0f5 #c4dcfd #e4f0ff #ffffff', yellow], [coral, '#b8504c #e08a7e #f5b6a8 #fcd6cc #fff0ea #ffffff', violet], [gold, '#b8791c #e0a83a #f6cc62 #fde59a #fff6d4 #ffffff', coral]], ([tint, glass, heart], i) => [
  { form: ball([0, 13, 0], 12.2), colors: tint, base: 2.6, paint: (x, y, z, n) => {
    if (y < 13.4) return 0;
    if (Math.hypot(n[0] + 0.5, n[1] - 0.62) < 0.2 && n[2] > 0) return '#ffffff';
    return star(x, (y - 19) * 1.05, i === 0 ? 5.6 : 7.4) ? { colors: heart, by: -0.2 } : { colors: ramp(glass), by: -0.7 };
  } },
  { form: torus([0, 13.4, 0], 12, 1.5), colors: i === 2 ? CREAM : gold, base: 3 },
], { foot: 27, plunge: 0.6 });
/** L'étoile de la chance : bombée, joufflue, deux petits yeux. */
const lucky = lots(34, 32, [0], () => {
  const arms = Array.from({ length: 5 }, (_, i) => { const a = (i / 5) * TAU + Math.PI / 2; return stick([0, 13, 0], [Math.cos(a) * 11.6, 13 + Math.sin(a) * 11.6, 0], 5.6, 2.2); });
  return [{ form: join(egg([0, 13, 0], [8.2, 8.2, 6]), ...arms), colors: yellow, base: 2.9, paint: (x, y, z, n) => (n[2] > 0.3 && Math.abs(Math.abs(x) - 2.7) < 1 && Math.abs(y - 13.4) < 2.2 ? '#3b2742' : n[2] > 0.3 && Math.hypot(Math.abs(x) - 5.4, y - 10) < 1.4 ? { colors: coral, by: 1.4 } : 0) }];
}, { foot: 27, plunge: 0.45 });

/** Le ticket d'or : une épaisse feuille d'or gondolée, ses bords crantés, une étoile en relief dans un cadre rouge. */
const ticket = lots(42, 34, [0], () => {
  const lean = (form) => turn(turn(form, -0.5, [1, 2], [0, 8, 0]), -0.16, [0, 1], [0, 8, 0]);
  const wave = (x) => Math.sin(x * 0.2) * 1.1;
  const edge = (x, y) => Math.max(Math.abs(x) - 15.4, Math.abs(y - 8) - 9.4, 3.2 - Math.hypot(Math.abs(x) - 15.4, y - 8), 1.2 - Math.hypot(Math.abs(x) - 15.4, mod(y - 8 + 2.2, 4.4) - 2.2));
  const back = (x, y, z) => { const [c, s] = [Math.cos(-0.16), Math.sin(-0.16)]; const [u, v] = [x * c + (y - 8) * s, (y - 8) * c - x * s]; const [c2, s2] = [Math.cos(-0.5), Math.sin(-0.5)]; return [u, v * c2 + z * s2]; };
  return [
    { form: lean((x, y, z) => Math.max(edge(x, y), Math.abs(z - wave(x)) - 1.3) * 0.8), colors: gold, base: 2.8, paint: (x, y, z) => { const [u, v] = back(x, y, z); return Math.abs(Math.abs(u) - 10.4) < 0.7 || (Math.abs(Math.abs(v) - 7) < 0.7 && Math.abs(u) < 11) ? { colors: coral, by: -0.4 } : Math.abs(u) > 11 ? 0.9 : 0; } },
    { form: lean((x, y, z) => Math.max(-5.6 + Math.hypot(x, y - 8) * (1 + 0.42 * Math.cos(Math.atan2(y - 8, x) * 5 - Math.PI / 2 + Math.PI)), Math.abs(z - 1.4) - 1.6) * 0.5), colors: CREAM, base: 3.4, seam: 1 },
  ];
}, { foot: 25, plunge: 0.5 });
/** Le prisme : un cristal taillé, pendu à son cordon violet ; la lumière s'y ouvre en arc-en-ciel. */
const ICE = ramp('#4a4f8c #7f8fce #b3c4f0 #d9e6fc #f0f7ff #ffffff');
const SPECTRUM = [coral, orange, yellow, green, blue, violet];
const prism = lots(46, 56, [0], () => {
  const side = (x, z) => (Math.round((Math.atan2(z, x) / TAU) * 8) / 8) * TAU;
  const cutStone = (x, y, z) => { const a = side(x, z); const r = x * Math.cos(a) + z * Math.sin(a); return Math.max(r * 0.868 - y * 0.496 + 0.5, r * 0.844 + y * 0.537 - 21.9, y - 32) * 0.9; };
  return [
    { form: cutStone, colors: ICE, base: 2.7, paint: (x, y, z, n) => {
      const face = Math.round((side(x, z) / TAU) * 8);
      if (n[1] > 0.4) return face === 2 ? 1.4 : face === 3 ? 2 : 0.2;
      if (face === 2) return Math.abs(x + 2.6 - y * 0.1) < 0.8 ? '#ffffff' : y < 9 ? { colors: ICE, by: -0.6 } : 0.5;
      const band = Math.floor((21.5 - y + Math.abs(x) * 0.35) / 3.4);
      return face < 2 ? { colors: SPECTRUM[Math.min(5, Math.max(0, band))], by: 0.9 } : band % 2 ? { colors: SPECTRUM[Math.min(5, Math.max(0, 5 - band))], by: 1.9 } : 1.2;
    } },
    { form: join(cone([0, 31, 0], 4.6, 6.2, 3), (x, y, z) => torus([0, 0, 0], 2.6, 1.2)(x, z, y - 37.4)), colors: gold, base: 2.8, seam: 1, paint: (x, y) => (Math.abs(y - 32.4) < 0.6 ? -1.2 : 0) },
    { form: join(stick([0, 38.6, 0], [-5.4, 45, 0], 1.6), stick([-5.4, 45, 0], [0, 50, 0], 1.6), stick([0, 50, 0], [5.4, 45, 0], 1.6), stick([5.4, 45, 0], [0, 38.6, 0], 1.6)), colors: violet, base: 2.8, paint: (x, y) => (mod(y + x * 0.6, 4) < 1.3 ? 0.9 : 0) },
  ];
}, { foot: 53, plunge: 0.12 });
/** Un anneau de laiton sur le fond : éteint, puis allumé. */
const ring = lots(38, 28, [false, true], (isLit) => [
  { form: torus([0, 6, 0], 11.4, 2.1), colors: isLit ? yellow : STEEL, base: isLit ? 3 : 2, paint: (x, y, z) => (mod((Math.atan2(z, x) / TAU) * 8, 1) < 0.24 ? { colors: isLit ? CREAM : gold, by: 0.8 } : 0) },
  { form: box([0, 6, -13], [5, 3, 2], 1), colors: gold, base: 2.4 },
], { foot: 20, plunge: 0.8 });
/** Le bec : un entonnoir d'or ventru sur son chariot. */
const spout = lots(46, 40, [0], () => [
  { form: (x, y, z) => Math.max((Math.hypot(x, z) - (y > 12 ? 13 : 5.4 + Math.max(0, y - 3) * 0.84)) * 0.7, y - 22, 1 - y), colors: gold, base: 2.8, paint: (x, y, z) => (Math.abs(y - 14) < 0.9 ? -1.4 : y < 4 ? -1.2 : z > 0 && star(x, y - 18, 4.4) ? { colors: coral, by: 1.2 } : 0) },
  { form: torus([0, 22, 0], 13, 2.2), colors: gold, base: 3.2 },
  { form: join(box([0, 28, 0], [17, 3.4, 7], 1.6), box([0, 25, 0], [5, 3, 5], 1)), colors: WINE, base: 2.8 },
  { form: flip(join(ball([12, 28, 7], 1.7))), colors: gold, base: 3.4 },
], { foot: 36, plunge: 0.35 });

// ── Les rouleaux et le pupitre ───────────────────────────────────────────────

/** Les symboles : pluie de pièces, étoile du gros lot, bouclier des parois, médaille, capsule. */
const SYMBOLS = [
  () => [{ form: join(...[[-4, 2, 1], [4, 2.4, 2], [0, 7, 0]].map(([x, y, z]) => cone([x, y, z], 3.4, 6.4))), colors: gold, base: 3, paint: (x, y, z, n) => (n[1] > 0.6 ? 0.9 : 0) }],
  () => { const arms = Array.from({ length: 5 }, (_, i) => { const a = (i / 5) * TAU + Math.PI / 2; return stick([0, 9.4, 0], [Math.cos(a) * 8, 9.4 + Math.sin(a) * 8, 0], 4, 1.6); }); return [{ form: join(egg([0, 9.4, 0], [5.8, 5.8, 4]), ...arms), colors: yellow, base: 3.1 }]; },
  () => [{ form: (x, y, z) => Math.max((Math.abs(x) - (y > 9 ? 7.6 : 7.6 * Math.sqrt(Math.max(0, y - 0.4) / 8.6))) * 0.7, y - 17, 0.4 - y, Math.abs(z) - 2.6 + Math.abs(x) * 0.18), colors: blue, base: 2.8, paint: (x, y) => (Math.abs(x) < 1.6 || Math.abs(y - 11) < 1.6 ? { colors: CREAM, by: 1 } : 0) }],
  () => [{ form: join(both((x, y) => Math.hypot(x, y - 7) - 6.6, (x, y, z) => Math.abs(z) - 2)), colors: orange, base: 3, paint: (x, y, z, n) => (n[2] > 0.5 && star(x, y - 7, 4.6) ? '#fffdf5' : 0) }, { form: join(stick([-4, 18, -1], [0, 12, -1], 1.9), stick([4, 18, -1], [0, 12, -1], 1.9)), colors: violet, base: 2.8 }],
  () => [{ form: ball([0, 9, 0], 8), colors: blue, base: 2.7, paint: (x, y, z, n) => (y < 8 ? 0 : Math.hypot(n[0] + 0.5, n[1] - 0.6) < 0.22 ? '#ffffff' : star(x, y - 12.4, 4.4) ? { colors: yellow, by: 0.6 } : { colors: blue, by: 1.7 }) }, { form: torus([0, 9, 0], 7.9, 1.2), colors: gold, base: 3 }],
];
const symbol = lots(24, 24, SYMBOLS, (make) => make(), { foot: 21, plunge: 0.35 });
/** Les gros boutons du pupitre, levés puis enfoncés. */
const key = (w, h, tint, half) => lots(w, h, [0, 1], (isDown) => [
  { form: box([0, 2, 0], [half, 2, 13], 1.8), colors: gold, base: 2.3 },
  { form: box([0, isDown ? 3 : 6.4, 0], [half - 3, isDown ? 2.4 : 5, 10.4], 2.6), colors: tint, base: isDown ? 1.5 : 1.9, paint: (x, y, z, n) => (n[1] > 0.7 && z < -6.4 ? 1 : 0) },
], { foot: h - 13, plunge: 0.85 });

/** Identifiant → dessin, dans items/. */
export const PUSHER = {
  play_den: interior(false), play_den_front: interior(true), play_ram: ram, play_casing: casing,
  play_chip: coins, play_gem: gem, play_medal: medal(26, 24, 1, true), play_medal_small: medal(16, 18, 0.62, false), play_pod: capsule, play_lucky: lucky, play_prism: prism, play_ticket: ticket,
  play_ring: ring, play_nozzle: spout, play_symbol: symbol, play_go: key(102, 38, yellow, 48), play_ten: key(46, 38, coral, 20),
};
