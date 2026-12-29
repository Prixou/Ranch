// La fête des retrouvailles : la grande table dressée devant l'auberge, les plats que l'on y apporte, le fauteuil d'honneur, et la photo dans son cadre.
import { sheet, TAU, valueNoise } from './kit.mjs';
import { ramp } from './art.mjs';
import { BLUE, blossoms, CREAM, DARK, FLAME, flip, GOLD, GREEN, IRON, OAK, PINK, post, RED, TEAL, wood } from './gifts.mjs';
import { frame } from './interior.mjs';
import { ball, box, cone, cut, egg, join, stick, torus, turn } from './solid.mjs';

const CRUST = ramp('#5b2b1a #8f4b22 #c07a33 #dfa24c #f3c674 #ffe2a6 #fff3d0');
const LINEN = ramp('#7a6473 #ab93a0 #d0bdbf #ebdcd2 #f8efe2 #fffaf0 #ffffff');
const TOP = 21;
const LONG = 97;
const WIDE = 15;

/** Une bougie allumée, la flamme penchée d'un souffle à chaque image. */
const candle = (x, y, z, tall, frame) => [
  { form: stick([x, y, z], [x, y + tall, z], 1.2), colors: LINEN, base: 3.4, seam: 0.9 },
  { form: egg([x + [0, 0.5, -0.4][frame], y + tall + 3, z], [1.4, [2.6, 2.2, 2.9][frame], 1.4]), colors: FLAME, base: 4.4, soft: true, paint: (px, py) => (py > y + tall + 3.6 ? -0.9 : 0.6) },
];
const candelabra = (x, z, frame) => [
  { form: join(cone([x, TOP, z], 1.6, 3.6, 2), stick([x, TOP, z], [x, TOP + 10, z], 0.9), stick([x - 5.4, TOP + 7.4, z], [x + 5.4, TOP + 7.4, z], 0.9), ball([x, TOP + 5, z], 1.5), ...[-5.4, 0, 5.4].map((dx) => cone([x + dx, TOP + (dx ? 7 : 9.4), z], 1.4, 1.3, 2))), colors: GOLD, base: 2.6, seam: 0.9 },
  ...[-5.4, 0, 5.4].flatMap((dx) => candle(x + dx, TOP + (dx ? 8 : 10.4), z, 4.6, frame)),
];
/** Une assiette au bord peint, et ce qu'il y a dedans : une part de tarte, une salade, une grosse baie. */
const plate = (x, z, colors, food) => [
  { form: cone([x, TOP - 0.4, z], 1.5, 3.6, 5.6), colors, base: 2.3, seam: 0.9, paint: (px, y, pz) => (Math.hypot(px - x, pz - z) < 4 ? { colors: LINEN, by: 0.6 } : 0) },
  { form: join(ball([x - 1, TOP + 1.6, z + 0.4], 2.2), ball([x + 1.5, TOP + 1.4, z - 0.4], 1.8)), colors: food, base: 2.3, seam: 0.8 },
];
const cup = (x, z, colors) => ({ form: cut(cone([x, TOP - 0.3, z], 4.4, 1.7, 2.3), cone([x, TOP + 2.6, z], 4, 1.1, 1.6)), colors, base: 2.8, seam: 0.8 });

/** La nappe tombe en plis, l'ourlet en festons ; un chemin de table la traverse. */
const cloth = {
  form: (x, y, z) => {
    const drop = Math.max(0, TOP - 1.5 - y) / 12;
    const fold = drop * (Math.sin(x / 2.9) * 0.9 + Math.sin(x / 7.3 + 2) * 0.7);
    const hem = 7.4 + Math.abs(Math.sin((x / LONG) * Math.PI * 6)) * 2.4;
    return Math.max(Math.abs(x) - LONG - drop * Math.sin(z / 2.4) * 0.8, Math.abs(z) - WIDE - fold, hem - y, y - TOP) * 0.68;
  },
  colors: LINEN,
  base: 2.6,
  paint: (x, y, z, n) => {
    if (n[1] > 0.6) {
      const run = Math.abs(z - 2);
      if (run < 5) return run > 4 ? { colors: GOLD, by: 0.2 } : { colors: RED, by: Math.abs((((x + 200) % 12) + 12) % 12 - 6) + run * 1.3 < 3.2 ? 1 : -0.7 };
      return valueNoise(x / 9, z / 5, 4) * 0.7 - 0.1;
    }
    const hem = 7.4 + Math.abs(Math.sin((x / LONG) * Math.PI * 6)) * 2.4;
    if (y < hem + 1.7) return { colors: RED, by: 0.7 };
    return y < hem + 3 ? { colors: GOLD, by: 0.4 } : Math.sin(x / 2.9) * 0.55;
  },
};
const legs = { form: flip(join(...[-1, 1].map((s) => box([LONG - 9, 10, s * (WIDE - 4)], [2.6, 10, 2.4], 0.7)), ...[-1, 1].map((s) => box([30, 10, s * (WIDE - 4)], [2.4, 10, 2.4], 0.7)))), colors: OAK, base: 2.4, paint: post };
/** Une corbeille de petits pains ronds. */
const rolls = (x, z) => [
  { form: cut(cone([x, TOP, z], 4, 6, 8), cone([x, TOP + 2.4, z], 4, 5.4, 6.8)), colors: DARK, base: 3, seam: 1, paint: (px, y, pz) => (Math.floor(y * 0.9 + Math.atan2(pz - z, px - x) * 5) % 2 ? 0.8 : -0.5) },
  { form: join(ball([x - 3.4, TOP + 4.2, z + 1.4], 2.9), ball([x + 3.2, TOP + 4.2, z + 1.8], 2.9), ball([x, TOP + 5, z - 2.2], 3)), colors: CRUST, base: 3, seam: 0.9, paint: (px, y) => (y > TOP + 6 && Math.abs(((px - x + 20) % 3.3) - 1.6) < 0.5 ? 1 : 0) },
];
const jug = (x, z, colors) => ({ form: join(cone([x, TOP, z], 5, 3.4, 4), cone([x, TOP + 5, z], 4.4, 4, 2.2), cone([x, TOP + 9, z], 1.4, 2.2, 3), stick([x + 3, TOP + 9, z], [x + 6, TOP + 6, z], 0.8), stick([x + 6, TOP + 6, z], [x + 3.8, TOP + 3, z], 0.8)), colors, base: 2.6, seam: 1, paint: (px, y) => (Math.abs(y - TOP - 5) < 0.7 ? { colors: CREAM, by: 1 } : 0) });
/** Une coupe basse, où flottent des fleurs. */
const posy = (x, z) => [{ form: cone([x, TOP - 0.3, z], 3, 2.6, 4), colors: BLUE, base: 2.8, seam: 0.9 }, ...blossoms([[x - 2.6, TOP + 3.8, z + 1, PINK, 2.1], [x + 2.4, TOP + 3.8, z + 1.2, CREAM, 2.1], [x, TOP + 5, z - 1, GOLD, 2.1]])];

const PLACES = [-78, -52, -26, 0, 26, 52, 78];
const table = (tick) => [
  legs,
  cloth,
  ...PLACES.flatMap((x, i) => plate(x, -9.2, [BLUE, TEAL, BLUE, RED, BLUE, TEAL, BLUE][i], [CRUST, GREEN, RED, GOLD, CRUST, RED, GREEN][i])),
  ...PLACES.map((x, i) => cup(x + (x > 0 ? -8 : 8), -8.6, [TEAL, PINK, BLUE, GOLD, PINK, TEAL, RED][i])),
  ...[-39, 39].flatMap((x) => candelabra(x, -3, tick)),
  ...[-13, 13].flatMap((x) => posy(x, -0.6)),
  ...rolls(-26, 7.4),
  jug(26, 7, TEAL),
  jug(-86, 4, PINK),
  ...rolls(84, 6),
];

/** Le fauteuil d'honneur : un haut dossier, un coussin, et une guirlande de fleurs tressée pour celui que l'on attend. */
const bloom = (x, y, z, colors, r) => ({ form: ball([x, y, z], r), colors, base: 1.9, seam: 1, paint: (px, py) => (Math.hypot(px - x, py - y) < r * 0.42 ? { colors: CREAM, by: 1.4 } : 0) });
const GARLAND = Array.from({ length: 9 }, (_, i) => { const t = i / 8 - 0.5; return [t * 21, 41 - (t * t) * 15, -7 + (i % 2) * 0.8]; });
const seat = () => [
  { form: flip(join(stick([10.6, 0, 9], [10.6, 24, 9], 1.8), stick([10.6, 0, -9], [11.4, 40, -11.6], 2))), colors: OAK, base: 2.6, paint: post },
  { form: box([0, 12.4, 0], [11.4, 1.8, 10.4], 0.6), colors: OAK, base: 2.4, seam: 1, paint: wood },
  { form: join(box([0, 27, -11], [10.4, 12, 1.4], 0.8), cone([0, 0, 0], 0.01, 0.01)), colors: RED, base: 2.4, seam: 1, paint: (x, y) => ((Math.abs(((x + 30) % 6) - 3) + Math.abs(((y + 3) % 6) - 3)) < 1.2 ? { colors: GOLD, by: 0.8 } : 0) },
  { form: (x, y, z) => Math.max(Math.abs(Math.hypot(x * 0.86, y - 30) - 11.4) - 1.7, Math.abs(z + 11.4) - 1.6, 34 - y) * 0.8, colors: OAK, base: 2.9, seam: 1, paint: wood },
  { form: flip(box([11, 24, -1], [2, 1.4, 11], 0.6)), colors: OAK, base: 2.9, seam: 1, paint: wood },
  { form: box([0, 16, 0.4], [9.8, 2.8, 9.2], 2.2), colors: RED, base: 2.6, seam: 1, paint: (x, y, z) => (Math.hypot(x, z) < 1.1 ? -1.5 : 0) },
  { form: join(...GARLAND.map(([x, y, z], i) => egg([x + 1, y + (i % 2 ? 1.4 : -1.2), z - 0.6], [2.4, 1.6, 1.4]))), colors: GREEN, base: 2.8, seam: 1, paint: (x, y) => (Math.floor(x + y) % 2 ? 0.7 : -0.5) },
  ...GARLAND.flatMap(([x, y, z], i) => (i % 2 ? [] : [bloom(x, y, z + 1.2, [PINK, GOLD, BLUE][(i / 2) % 3], 2.7)])),
];

// ── Les plats, portés sur la tête jusqu'à la table ───────────────────────────
const heap = (list) => list.map(([x, y, z, colors, r = 3]) => ({ form: ball([x, y, z], r), colors, base: 2.6, seam: 0.9 }));
/** Une part, entre deux angles vus du dessus : 0 à droite, un quart de tour vers nous. */
const slice = (from, to) => (x, y, z) => Math.max(x * Math.sin(from) - z * Math.cos(from), z * Math.cos(to) - x * Math.sin(to));
/** Ce qu'il reste du même plat, une fois ces parts mangées. */
const eaten = (parts, ...parted) => parts.map((part) => ({ ...part, form: cut(part.form, ...parted) }));
const DISHES = [
  // La soupe de papi : la soupière à fleurs bleues, sa louche.
  () => [
    { form: join(cone([0, 0, 0], 2, 6, 5), cut(egg([0, 7, 0], [12, 6.6, 10.4]), egg([0, 10.6, 0], [10.4, 6.6, 8.8])), torus([0, 9.6, 0], 11, 1)), colors: LINEN, base: 2.6, paint: (x, y, z) => { const a = Math.atan2(z, x) * 3.2; return Math.abs(y - 9.6) < 1.1 ? { colors: BLUE, by: 0.6 } : Math.hypot(((a + 20) % 2) - 1, (y - 5.4) * 0.42) < 0.5 ? { colors: BLUE, by: 0.8 } : 0; } },
    { form: egg([0, 8, 0], [10.4, 1.4, 8.8]), colors: FLAME, base: 1.5, seam: 0.8, paint: (x, y, z) => ([[-4.4, 1], [0, -4.4], [1.6, 4]].some(([a, b]) => Math.hypot(x - a, (z - b) * 0.8) < 1.7) ? { colors: GREEN, by: 0.8 } : valueNoise(x / 2.4, z / 2.4, 6) > 0.62 ? 1.1 : 0) },
    { form: join(stick([4.4, 11, 1], [12.4, 19.4, -4], 1), ball([12.8, 19.8, -4.2], 1.5)), colors: IRON, base: 3.4, seam: 1 },
    { form: flip(join(stick([11.4, 8, 0], [14.6, 9, 0], 1.3), stick([14.6, 9, 0], [14.6, 6, 0], 1.3))), colors: LINEN, base: 2.6, seam: 0.8 },
  ],
  // La tarte aux baies, sa croûte pincée du bout des doigts.
  () => [
    { form: cone([0, 0, 0], 4.6, 10, 13), colors: CRUST, base: 2.4, paint: (x, y, z) => (Math.floor(Math.atan2(z, x) * 5 + 40) % 2 ? -0.8 : 0.4) },
    { form: join(...Array.from({ length: 18 }, (_, i) => ball([Math.cos((i / 18) * TAU) * 12, 5.2, Math.sin((i / 18) * TAU) * 12], 1.9))), colors: CRUST, base: 3.2, seam: 0.8 },
    { form: cone([0, 4.6, 0], 1, 11.4), colors: RED, base: 1.6, seam: 0.8 },
    { form: join(...[[-6, -4], [0, -7], [6, -4], [-7.4, 2], [0, 0], [7.4, 2], [-4, 7], [4, 7]].map(([x, z]) => ball([x, 5.8, z], 2.7))), colors: RED, base: 2.7, seam: 0.9 },
    { form: join(ball([-3.4, 5.8, -2.6], 2.2), ball([3.6, 5.8, 3.6], 2.2), ball([3.4, 5.8, -4], 2)), colors: BLUE, base: 2.8, seam: 0.9 },
  ],
  // Une coupe de baies du ranch, empilées.
  () => [
    { form: join(cone([0, 0, 0], 2.4, 6.4, 3), cone([0, 2.4, 0], 5.6, 4.6, 12.4)), colors: TEAL, base: 2.4, paint: (x, y) => (y > 6.4 ? { colors: GOLD, by: 1 } : 0) },
    ...heap([[-7, 9.6, 1, RED, 3.6], [7, 9.4, 1.4, BLUE, 3.6], [0, 9.4, 6, GOLD, 3.7], [-4, 10, -5, GOLD, 3.4], [4.4, 10, -5, RED, 3.4], [-2.6, 14, 0.6, BLUE, 3.4], [3.6, 14.2, 1, RED, 3.3]]),
    { form: join(egg([5.6, 17.8, 0.6], [2.6, 1.1, 1.6]), egg([-0.8, 17.4, 0.4], [2.4, 1, 1.5])), colors: GREEN, base: 3, seam: 0.9 },
  ],
  // Le gâteau : trois étages, un glaçage qui coule, et ses bougies.
  () => [
    { form: join(cone([0, 0, 0], 1.6, 7.4, 6), cone([0, 1.6, 0], 1.6, 15.4, 15.4)), colors: GOLD, base: 2.6 },
    ...[[3.2, 13, 9, 0], [12.2, 8.6, 8, 1], [20.2, 4.8, 6.4, 2]].flatMap(([y, r, tall, i]) => [
      { form: cone([0, y, 0], tall, r), colors: CREAM, base: 2.1, seam: 0.9, paint: (x, py) => (Math.abs(py - y - tall * 0.3) < 0.8 ? { colors: RED, by: 0.4 } : 0) },
      { form: (x, py, z) => Math.max(Math.hypot(x, z) - r - 0.8, y + tall - 1 - Math.abs(Math.sin(Math.atan2(z, x) * (6 - i))) * 2 - py, py - y - tall - 0.8) * 0.7, colors: PINK, base: 2.2, seam: 0.8 },
    ]),
    ...heap([[-10.4, 13.4, 4.6, RED, 1.9], [0, 13.4, 11, RED, 1.9], [10.4, 13.4, 4.6, RED, 1.9], [-5.6, 21.4, 4, GOLD, 1.6], [5.6, 21.4, 4, GOLD, 1.6]]),
    ...[-2.4, 2.4].flatMap((x) => candle(x, 26.8, 0.4, 4.6, 0)),
  ],
  // Et ce qu'il en reste, tard dans la soirée : la soupière vide, une demi-tarte, un gâteau bien entamé.
  () => {
    const [tureen, , ladle, handles] = DISHES[0]();
    return [tureen, { form: egg([0, 4.4, 0], [6, 1.4, 5]), colors: FLAME, base: 1.6, seam: 0.8 }, ladle, handles];
  },
  () => eaten(DISHES[1](), slice(-0.35, 1.9)),
  () => {
    const [stand, ...rest] = DISHES[3]();
    // Le dernier étage et ses bougies ont disparu les premiers.
    const part = slice(0.25, 1.55);
    return [stand, ...eaten(rest.slice(0, 2), part), ...eaten(rest.slice(2, 4), part, slice(1.5, 2.7)), ...heap([[-10.4, 13.4, 4.6, RED, 1.9], [6, 4.4, 9, RED, 1.7]])];
  },
];

// ── La photo de la soirée ────────────────────────────────────────────────────
/** Du papier nu : le jeu y glisse la photo que l'on a vraiment prise. */
const print = () => '#f3e5c3';
const photo = () => [
  ...frame(94, 70, GOLD, print)(),
  // Une guirlande passée autour du coin.
  { form: join(...[[-45, 58], [-44, 64], [-39, 68], [-32, 69], [45, 58], [44, 64], [39, 68], [32, 69]].map(([x, y], i) => turn(egg([x, y, 6], [3.4, 1.7, 1.4]), i * 0.9, [0, 1], [x, y, 6]))), colors: GREEN, base: 2.4, seam: 1 },
  bloom(-43, 66, 7.6, PINK, 3.2), bloom(-36.4, 69, 7, CREAM, 2.4), bloom(-46, 59.6, 7, GOLD, 2.4),
  bloom(43, 66, 7.6, PINK, 3.2), bloom(36.4, 69, 7, CREAM, 2.4), bloom(46, 59.6, 7, GOLD, 2.4),
];

// ── Du monde aux fenêtres ────────────────────────────────────────────────────
/** Des ombres derrière les carreaux, qui bavardent : deux images pour la fenêtre de gauche, deux pour celle de droite. */
const PANES = [
  ['..###.....##..', '.#####...####.', '..###....####.', '..###.....##..', '.#####...####.', '#######.######'],
  ['..............', '.###......##..', '#####....####.', '.###.....####.', '.###......##..', '#####...######'],
  ['..##.......#..', '.####.....###.', '.####....#####', '..##......###.', '.####.....###.', '######...#####'],
  ['...##.........', '..####.....#..', '..####....###.', '...##....#####', '..####....###.', '.######..#####'],
];
const guests = () =>
  sheet(15, 17, PANES.length, 1, (picture, frame) => {
    PANES[frame].forEach((line, dy) =>
      [...line].forEach((mark, dx) => {
        // Le bois de la fenêtre reste devant.
        if (mark === '#' && dx > 0 && dx !== 6 && dx !== 7) picture.set(dx, 9 + dy, '#3b1c12');
      }),
    );
  });

const LOW = { plunge: 0.62, punch: 0.7 };
export const FEAST = [
  { id: 'feast_table', parts: table, frames: 3, view: { plunge: 0.8, punch: 0.8 }, girth: 22 },
  { id: 'feast_seat', parts: seat, view: LOW },
  { id: 'feast_dish', parts: (rank) => DISHES[rank](), frames: DISHES.length, flat: true, view: LOW },
  { id: 'feast_guests', draw: guests },
  { id: 'feast_photo', parts: photo, view: { plunge: 0.34, punch: 0.6, mellow: 0.6 }, flat: true, hung: true },
];
