// La bataille de boules de neige : les remparts des deux camps, les boules, et la neige qui éclabousse.
import { clamp, random, sheet, TAU, valueNoise } from './kit.mjs';
import { BLUE, GOLD, grain, OAK, post, RED } from './gifts.mjs';
import { ball, box, carve, cone, egg, join, stick } from './solid.mjs';
import { drifts, ICE, powder, SNOW } from './summit.mjs';

const wrap = (value, size) => ((value % size) + size) % size;
/** Des briques de neige taillées à la main : le joint se creuse, chacune a son ton. */
const bricks = (wide, tall) => (x, y, z, n) => {
  const row = Math.floor(y / tall);
  const along = x + z * 0.5 + (row % 2) * wide * 0.5 + 300;
  const [u, v] = [wrap(along, wide), wrap(y, tall)];
  // Une brique sur cinq est taillée dans la glace.
  const isIce = valueNoise(Math.floor(along / wide) * 5.1 + 2, row * 7.7, 12) > 0.42;
  const tone = valueNoise(Math.floor(along / wide) * 3.7, row * 5.3, 2) * 0.8 + valueNoise(x / 3, y / 3, 6) * 0.35;
  if (n[1] > 0.6) return 0.5 + tone * 0.4;
  if (v < 1.3 || u < 1.3) return { colors: SNOW, by: -1.9 };
  if (isIce) return { colors: ICE, by: 0.6 + (v > tall - 2 || u < 2.6 ? 1.3 : 0) + ((x + y) % 9 < 1.6 ? 0.9 : 0) };
  return tone + (v > tall - 1.6 ? 0.7 : 0);
};
/** Un rempart qui se courbe vers nous, haut de `tall(x)` : ses créneaux sont émoussés. */
const rampart = (half, deep, bend, tall) => (x, y, z) => {
  const back = bend * (x / half) ** 2;
  return Math.max(Math.abs(z + back) - deep + Math.max(0, y - tall(x) + 5) ** 2 * 0.09, y - tall(x), -y, Math.abs(x) - half + Math.max(0, y - tall(x) + 4) * 0.4) * 0.72;
};
const teeth = (low, high, step, shift = 0) => (x) => low + (high - low) * clamp(Math.sin(((x + shift) / step) * TAU) * 2.4 + 0.5, 0, 1);
const balls = (list, r = 4.6) => powder(join(...list.map(([x, z, y = 0]) => ball([x, y + r - 0.4, z], r))), 2.4, 0.9);
/** Un fanion qui flotte au bout de sa hampe. */
const pennant = (x, z, tall, colors) => [
  { form: stick([x, 0, z], [x, tall, z], 1.4), colors: OAK, base: 2.6, paint: post },
  { form: ball([x, tall + 1.6, z], 2.3), colors: GOLD, base: 3, seam: 0.8 },
  { form: (px, py, pz) => Math.max(x - px, Math.abs(py - tall + 8) - 7.4 + (px - x) * 0.36, Math.abs(pz - z - Math.sin((px - x) / 4) * 1.6) - 1.1) * 0.8, colors, base: 2.7, seam: 1, paint: (px, py) => (Math.abs(py - tall + 8) < 1.5 ? { colors: SNOW, by: 0.4 } : 0) },
];

const wall = () => [
  { form: rampart(38, 9.5, 9, teeth(25, 35, 25, 6)), colors: SNOW, base: 1.5, paint: bricks(13, 8.6) },
  powder(join(...[-24.8, 0.3, 25.3].map((x) => egg([x, 35, -9 * (x / 38) ** 2], [7.4, 2.8, 8.6]))), 2.4, 0.9),
  ...pennant(33, -9, 56, RED),
  drifts([[-27, 2, 17, 6], [-2, 9, 20, 5], [24, 5, 18, 6]]),
];
/** Celui-ci empile des blocs de glace, coiffés de neige. */
const glacier = () => [
  { form: join(...[[-27, 0, 12, 11], [-2, 4, 13, 11], [24, 1, 13, 11], [-28, -1, 9, 8, 21], [27, 0, 9, 7, 21]].map(([x, z, w, h, y = 0]) => box([x, y + h, z - 3], [w, h, 9.6], 2))), colors: ICE, base: 1.7, seam: 1.5, paint: (x, y, z, n) => (wrap(x * 0.8 + y, 19) < 3.4 ? 1.2 : 0) + (n[1] > 0.7 ? 0.9 : 0) + grain(x, y, z, 5, 8) * 0.5 },
  powder(join(egg([-28, 37, -3], [10, 3.6, 8]), egg([27, 35, -2], [10, 3.6, 8]), egg([-3, 22, 1], [13, 2.8, 8]))),
  drifts([[-27, 6, 17, 6], [-1, 11, 20, 4.4], [25, 7, 17, 6]]),
];
/** Notre fort, vu de derrière : le rempart, sa marche pour se hausser, et les munitions. */
const fort = () => [
  { form: rampart(62, 10, -16, (x) => (Math.abs(x) < 21 ? 22 : teeth(30, 40, 27, 13.5)(x))), colors: SNOW, base: 1.5, paint: bricks(15, 9.4) },
  powder(join(...[-59, -33.8, 47.3].map((x) => egg([x, 40, 16 * (x / 62) ** 2], [7.6, 2.8, 9]))), 2.4, 0.9),
  { form: box([0, 5, 14], [19, 5, 8], 2), colors: SNOW, base: 2.6, seam: 1.2, paint: bricks(13, 12) },
  ...pennant(-57, 20, 66, BLUE),
  balls([[-46, 28], [-36, 29], [-41, 35], [-31, 35], [-41, 31, 8], [-35, 32, 7]]),
  balls([[37, 28], [47, 29], [42, 35], [42, 31, 8]]),
  drifts([[-60, 24, 11, 5], [60, 24, 12, 5], [26, 18, 8, 3], [-24, 19, 8, 3]]),
];
/** Un tas où l'on finit la tête la première. */
const heap = () => [powder(join(egg([-4, 0, 0], [19, 13, 12]), egg([10, 0, 4], [13, 9, 9]), egg([-15, 0, 6], [9, 6, 7])), 1.8, 1.2), balls([[20, 10], [-22, 11]], 2.6)];

const rolling = (size, r) => () => sheet(size, size, 4, 1, (image, frame) => {
  const spin = (frame / 4) * TAU;
  image.blit(carve(size, size, [{
    ...powder(ball([0, r, 0], r), 2.7),
    paint: (x, y, z) => {
      const [c, s] = [Math.cos(spin), Math.sin(spin)];
      const [v, w] = [(y - r) * c - z * s, (y - r) * s + z * c];
      const dent = valueNoise(x / (r * 0.5) + 4, v / (r * 0.5), 3) + valueNoise(w / (r * 0.5), x / (r * 0.5), 8);
      return dent > 0.6 ? -0.9 : dent < -0.6 ? 0.6 : 0;
    },
  }], { cx: size / 2, foot: Math.round(size - 1 - r * 0.22), plunge: 0.6, punch: 0.4 }));
});

/** Une étoile de neige écrasée, à plat sur le sol. */
const splat = () => sheet(44, 28, 3, 1, (image, cell) => {
  const next = random(cell * 7 + 3);
  const arms = Array.from({ length: 9 }, (_, i) => [(i / 9) * TAU + next() * 0.4, 0.62 + next() * 0.38]);
  const drops = Array.from({ length: 7 }, () => [next() * TAU, 0.86 + next() * 0.14, 1 + next() * 1.4]);
  for (let y = 0; y < 28; y++) for (let x = 0; x < 44; x++) {
    const [u, v] = [(x - 21.5) / 21, (y - 13.5) / 13];
    const [a, d] = [Math.atan2(v, u), Math.hypot(u, v)];
    const edge = Math.max(0.42, ...arms.map(([at, long]) => long * Math.max(0, 1 - Math.abs(((a - at + 3 * Math.PI) % TAU) - Math.PI) * 3.4) ** 0.6));
    const isDrop = drops.some(([at, far, r]) => Math.hypot(x - 21.5 - Math.cos(at) * far * 20, (y - 13.5 - Math.sin(at) * far * 12) * 1.5) < r);
    if (d > edge && !isDrop) continue;
    image.set(x, y, SNOW[d > edge - 0.09 && v > 0 ? 2 : u + v < -0.1 ? 6 : valueNoise(x / 4, y / 3, cell) > 0.3 ? 4 : 5]);
  }
});
/** Le paquet de neige qui coiffe celui que l'on touche. */
const clump = () => carve(40, 26, [powder(join(egg([0, 4, 0], [15, 9, 9]), egg([-11, 1, 3], [6, 6, 6]), egg([11, 0, 4], [7, 6, 6]), egg([3, 10, -1], [8, 6, 6]), cone([2, 0, 0], 3, 13, 12)), 2.8, 1)], { cx: 20, foot: 22, plunge: 0.55, punch: 0.6 });

const VIEW = { plunge: 0.6, punch: 0.65 };
export const FIGHT_WARES = [
  { id: 'fight_wall', parts: wall, view: VIEW },
  { id: 'fight_glacier', parts: glacier, view: VIEW },
  { id: 'fight_fort', parts: fort, view: VIEW },
  { id: 'fight_heap', parts: heap, view: VIEW },
];
export const FIGHT = { fight_ball: rolling(16, 6), fight_bigball: rolling(34, 15), fight_splat: splat, fight_clump: clump };
