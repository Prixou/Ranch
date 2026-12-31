// Les trois grands lots de la machine à pièces : on ne les gagne qu'en réunissant ses huit médailles.
import { TAU } from './kit.mjs';
import { ramp } from './art.mjs';
import { VIOLET } from './garden.mjs';
import { BLUE, CREAM, DARK, GOLD, PINK, RED, TEAL } from './gifts.mjs';
import { ball, box, cone, cut, egg, hoop, join, stick, torus, turn } from './solid.mjs';
import { paw } from './beasts.mjs';

const LACQUER = ramp('#062019 #0c3a2c #125740 #1b7756 #35a077 #8fdcb0 #dff8e8');
const NIGHT = ramp('#141736 #1e2350 #2c3470 #46509a #6f7cc8 #a9b5ee #e4eaff');
const FUR = ramp('#5a2c14 #a0561f #d8862f #f5ad4c #ffcd7a #ffe8b4 #fffaf0');
const mod = (a, b) => ((a % b) + b) % b;
const flip = (form) => (x, y, z) => form(Math.abs(x), y, z);

/** La machine de Pépite : on y voit le tas de pièces, et le poussoir va et vient. `isBig` : le stand de la fête, garni de bien plus de pièces. */
const machine = (isBig) => (frame) => {
  const push = 1.6 - Math.cos((frame / 4) * TAU) * 2;
  const heap = isBig ? Array.from({ length: 58 }, (_, i) => { const [a, b] = [mod(i * 0.618, 1), mod(i * 0.755, 1)]; return [a * 32 - 16, (1 - b) * 9 + mod(i * 0.41, 1) * 2, b * 14 - 1]; }) : [[-13, 5, 9], [-6, 6, 10], [2, 5, 9], [9, 6, 10], [15, 5, 8], [-10, 8, 6], [-1, 9, 6], [7, 8.6, 6], [-15, 8, 4], [13, 9, 5], [4, 11, 4], [-6, 11, 4]];
  const token = ([x, y, z], i) => turn(cone([x, 23 + y * 0.5, z - 3], isBig ? 1.1 : 1.6, isBig ? 2.3 : 3.8), (i % 3 - 1) * 0.25, [0, 1], [x, 23 + y * 0.5, z - 3]);
  return [
    { form: cut(join(box([0, 33, 0], [24, 32, 13], 3), box([0, 2.4, 0], [26, 2.4, 15], 1.4)), box([0, 36, 14], [18, 15, 20], 2)), colors: LACQUER, base: 2.5, paint: (x, y, z, n) => (n[2] > 0.6 && y < 17 ? (mod(x + y, 6) < 1 ? -0.8 : 0.2) : y < 5 ? { colors: GOLD, by: -0.4 } : 0) },
    { form: box([0, 36, -6], [17.8, 14.8, 1]), colors: NIGHT, base: 1.9, paint: (x, y) => (mod((Math.atan2(x, y - 14) / TAU) * 26, 1) < 0.5 ? 0.8 : 0) },
    { form: box([0, 25.4, -4 + push], [17.4, 2, 5], 0.6), colors: GOLD, base: 2.2, paint: (x, y, z, n) => (n[1] > 0.6 && mod(x, 7) < 3 ? { colors: RED, by: 0 } : 0) },
    { form: join(...heap.filter((_, i) => i % 3).map(token)), colors: ramp('#2d3048 #565b78 #8c93ab #b9c0cf #dde2ea #ffffff #ffffff'), base: 2.6, seam: 0.8 },
    { form: join(...heap.filter((_, i) => i % 3 === 0).map(token)), colors: GOLD, base: 2.8, seam: 0.8 },
    // Un petit cadeau posé sur les pièces.
    { form: box([-3, 29.4, 8], [3.2, 2.8, 3], 0.6), colors: RED, base: 2.8, seam: 1, paint: (x) => (Math.abs(x + 3) < 0.9 ? { colors: CREAM, by: 1 } : 0) },
    { form: join(ball([-4.6, 33, 8.4], 1.5), ball([-1.4, 33, 8.4], 1.5)), colors: CREAM, base: 3.6, seam: 0.8 },
    // Le cadre d'or, le pupitre et ses deux boutons.
    { form: cut(box([0, 36, 13.4], [20.4, 17.4, 1.6], 1), box([0, 36, 14], [17.4, 14.4, 20], 1.4)), colors: GOLD, base: 2.4, seam: 1 },
    { form: box([-5, 11.6, 14], [9, 3, 2.4], 1.4), colors: GOLD, base: 3, seam: 1 },
    { form: box([12, 11.6, 14], [4.4, 3, 2.4], 1.4), colors: RED, base: 2.8, seam: 1 },
    // L'enseigne, les ampoules, deux oreilles de hamster et une pièce frappée d'une patte.
    { form: box([0, 59.4, 2], [23, 5, 13], 2.4), colors: RED, base: 2.2, seam: 1, paint: (x, y, z, n) => (n[2] > 0.6 && (y > 62.4 || y < 56) ? { colors: GOLD, by: 0.2 } : 0) },
    ...[-15, -9, 9, 15].map((x, i) => ({ form: ball([x, 59.4, 15.4], 1.7), colors: GOLD, base: (i + frame) % 2 ? 5.4 : 2, seam: 0.8 })),
    { form: flip((x, y, z) => Math.max(Math.hypot(x - 16, y - 67) - 7, 62 - y, Math.abs(z) - 3) * 0.9), colors: FUR, base: 2.6, seam: 1, paint: (x, y, z, n) => (n[2] > 0.6 && Math.hypot(Math.abs(x) - 16, y - 66.4) < 4.4 ? { colors: PINK, by: 0.8 } : 0) },
    { form: (x, y, z) => Math.max(Math.hypot(x, y - 61) - 6.8, Math.abs(z - 16) - 1.6), colors: GOLD, base: 2.9, seam: 1, paint: (x, y, z, n) => (n[2] < 0.5 ? 0 : Math.hypot(x, y - 61) > 5.6 ? 0.8 : paw(x / 5, (y - 60.6) / 5) < 0 ? -2 : 0.2) },
  ];
};

/** Une tirelire en forme de cochon, ronde et brillante, sur un coussin. */
const piggy = () => [
  { form: join(box([0, 4, 0], [22, 3.6, 13], 3.4), ...[[-21, -12], [21, -12], [-21, 12], [21, 12]].map(([x, z]) => ball([x, 3.4, z], 2.4))), colors: VIOLET, base: 2.4, paint: (x, y, z) => (Math.abs(y - 4) < 0.9 ? { colors: GOLD, by: 0.4 } : Math.hypot(Math.abs(x) - 21, Math.abs(z) - 12) < 3 ? { colors: GOLD, by: 0.4 } : 0) },
  { form: join(...[[-10, 6], [10, 6], [-10, -6], [10, -6]].map(([x, z]) => cone([x, 6, z], 8, 3.6, 4))), colors: GOLD, base: 2.4 },
  { form: cut(egg([0, 21, 0], [17.4, 13.6, 13]), box([0, 35, 0], [5.4, 3, 1.1])), colors: GOLD, base: 2.8, paint: (x, y, z, n) => {
    if (Math.abs(x) < 5.6 && Math.abs(z) < 1.4 && y > 31) return -2.6;
    if (n[2] < 0.1) return 0;
    if (Math.hypot(Math.abs(x) - 7, y - 24) < 1.7) return DARK[0];
    if (Math.hypot(Math.abs(x) - 11, y - 19.4) < 2.2) return { colors: PINK, by: 0.4 };
    return Math.hypot(n[0] + 0.5, n[1] - 0.6) < 0.2 ? 2 : 0;
  } },
  { form: egg([0, 20, 12.4], [5.4, 4, 3.4]), colors: PINK, base: 3, seam: 1, paint: (x, y) => (Math.hypot((Math.abs(x) - 2) * 1.3, y - 20) < 1.2 ? -2.2 : 0) },
  { form: flip(turn(egg([11, 34, 2], [4.4, 5.6, 2]), -0.5, [0, 1], [11, 34, 2])), colors: GOLD, base: 2.6, seam: 1, paint: (x, y, z, n) => (n[2] > 0.5 && Math.hypot(Math.abs(x) - 11, y - 33.4) < 2.4 ? { colors: PINK, by: 0.6 } : 0) },
  { form: torus([18.4, 23, -3], 2.6, 1), colors: GOLD, base: 2.8, seam: 1 },
  // Un nœud rouge, une pièce qui dépasse de la fente.
  { form: join(egg([-3.4, 10, 13], [3.4, 2.4, 1.6]), egg([3.4, 10, 13], [3.4, 2.4, 1.6]), ball([0, 10, 13.6], 1.7)), colors: RED, base: 2.9, seam: 1 },
  { form: hoop([0, 36, 0], 2.6, 1.7), colors: ramp('#2d3048 #565b78 #8c93ab #b9c0cf #dde2ea #ffffff #ffffff'), base: 3.2, seam: 1 },
];

/** La grande pièce de Pépite, dressée sur son socle de laque : sa bonne tête en relief, une étoile de chaque côté. */
const coin = () => [
  { form: join(box([0, 3, 0], [22, 3, 12], 1.4), box([0, 8, 0], [17, 3, 9], 1.2)), colors: DARK, base: 2.4, paint: (x, y) => (Math.abs(y - 5.6) < 0.8 || Math.abs(y - 10.4) < 0.7 ? { colors: GOLD, by: 0.2 } : 0) },
  { form: join((x, y, z) => Math.max(Math.hypot(x, y - 32) - 21, Math.abs(z) - 2.8), hoop([0, 32, 1.4], 19.4, 2.4)), colors: GOLD, base: 2.5, paint: (x, y, z, n) => {
    const r = Math.hypot(x, y - 32);
    if (r > 20) return mod(Math.atan2(y - 32, x) * 14, 1) < 0.35 ? -0.8 : 0.4;
    // Le fond est martelé, un peu plus sombre que le relief.
    return n[2] > 0.6 && r < 17 ? -0.9 - (Math.sin(x * 1.3 + y * 0.4) * Math.sin(y * 1.3 - x * 0.4) > 0.55 ? 0.7 : 0) : 0;
  } },
  { form: flip(egg([10, 42.4, 2.4], [4.6, 4.6, 2.2])), colors: GOLD, base: 3, seam: 0.7, paint: (x, y) => (Math.hypot(Math.abs(x) - 10, y - 42.2) < 2.6 ? -1.6 : 0) },
  { form: join(egg([0, 34, 2.4], [13.6, 10.4, 4.6]), flip(egg([7, 30.4, 3], [7.6, 7.4, 4.4]))), colors: GOLD, base: 3.1, seam: 0.8, paint: (x, y) => (Math.abs(y - 29 - Math.abs(Math.abs(x) - 1.6) * 0.7) < 0.55 && Math.abs(x) < 3.2 ? -2.6 : Math.hypot(x / 5, (y - 30.6) / 3.4) < 1 ? 0.9 : Math.hypot((Math.abs(x) - 9.6) / 2.4, (y - 30.4) / 1.6) < 1 ? -0.8 : 0) },
  { form: flip(egg([5.6, 35.4, 6.4], [1.6, 2.1, 1])), colors: GOLD, base: 0, seam: 99, paint: (x, y) => (y > 36.2 && x - Math.sign(x) * 5.6 < 0 ? 5 : -3) },
  { form: egg([0, 32.2, 7], [1.7, 1.2, 1.2]), colors: GOLD, base: 0, seam: 99, paint: () => -2 },
  { form: join(egg([0, 21.8, 4], [3.6, 3.2, 2.4]), flip(egg([4.4, 22.6, 4], [2.4, 2.2, 2]))), colors: GOLD, base: 3.4, seam: 0.8, paint: (x, y) => (Math.hypot(x, y - 21.8) < 3 ? 0.9 : 0) },
  { form: flip(join(egg([6, 12.6, 9], [5.6, 3.6, 2.4]), stick([2, 11.4, 9.6], [6, 4, 11.6], 1.5))), colors: RED, base: 2.6, seam: 1 },
  { form: ball([0, 12.4, 10], 2.6), colors: TEAL, base: 3.2, seam: 1 },
  { form: join(...[[-14, 7, 11], [15, 7, 10.4], [18, 7, 7]].map(([x, y, z]) => cone([x, y, z], 1.7, 3.8))), colors: GOLD, base: 3, seam: 0.8 },
  { form: join(cone([-18, 7, 7], 1.7, 3.8), cone([-16, 8.7, 8], 1.7, 3.8)), colors: BLUE, base: 3, seam: 0.8 },
];

/** Le même objet, `k` fois plus grand. */
const larger = (k, parts) => (frame) => parts(frame).map((part) => ({ ...part, form: (x, y, z) => part.form(x / k, y / k, z / k) * k, paint: part.paint && ((x, y, z, n) => part.paint(x / k, y / k, z / k, n)) }));

export const PRIZES = [
  { id: 'fair_pusher', parts: larger(1.9, machine(true)), snow: 3, view: { plunge: 0.42, punch: 0.6, reach: 170 } },
  { id: 'prize_pusher', parts: machine(false), frames: 4, view: { plunge: 0.5, punch: 0.6 } },
  { id: 'prize_piggy', parts: piggy, view: { plunge: 0.55, punch: 0.6 } },
  { id: 'prize_coin', parts: coin, view: { plunge: 0.45, punch: 0.6 } },
];
