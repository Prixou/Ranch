// Les roches de la mer et les champignons des bois, sculptés en volume.
import { TAU, valueNoise } from './kit.mjs';
import { ramp } from './art.mjs';
import { crag } from './alps.mjs';
import { CREAM, GREEN, grain, RED, STONE, swingParts } from './gifts.mjs';
import { ball, both, cone, egg, join, stick, torus } from './solid.mjs';

const GLOW = ramp('#123a5c #1f6f96 #35b3c4 #74e6d8 #c4fff0 #ffffff');
const FOAM = ramp('#5fb4dc #8fd0ec #b8e6f6 #dcf5fc #ffffff #ffffff');
const at = (n, make) => Array.from({ length: n }, (_, i) => make(i));

/** La roche battue par la mer : strates usées, mousse au soleil, algues et balanes au pied. */
const washed = (tide) => (x, y, z, n) => {
  const patch = valueNoise(x / 7, (y + z) / 7, 21);
  if (y < tide && patch > 0.5) return { colors: GREEN, by: -1.1 + grain(x, y, z, 1.6, 4) };
  if (y < tide * 1.5 && valueNoise(x / 1.7, (y + z) / 1.7, 9) > 0.86) return { colors: CREAM, by: 1 };
  if (n[1] > 0.55 && patch > 0.66) return { colors: GREEN, by: 0.3 + grain(x, y, z, 2, 6) };
  const layer = Math.sin((y + valueNoise(x / 14, z / 14, 3) * 9) * 0.62);
  return (layer > 0.86 ? -1.2 : layer < -0.8 ? 0.5 : 0) + grain(x, y, z, 2.6, 5) * 1.1 + (n[1] > 0.5 ? 0.6 : 0);
};
const boulder = (place, size, seed, tide = 10) => ({ form: crag(place, size, seed), colors: STONE, base: 2.1, seam: 1.2, paint: washed(tide) });

/** Les pierres de la voûte, posées une à une le long de l'arc. */
const VAULT = at(11, (i) => {
  const a = Math.PI * (i / 10);
  const thick = 1 - Math.sin(a) * 0.26;
  return [[Math.cos(a) * -54, 8 + Math.sin(a) * 88, Math.sin(i * 2.1) * 3], [21 * thick, 20 * thick, 19 * thick], 30 + i * 7];
});
const arch = () => [
  { form: join(...VAULT.map(([place, size, seed]) => crag(place, size, seed, 8))), colors: STONE, base: 2.1, paint: washed(16) },
  boulder([-66, 6, 12], [13, 13, 11], 12),
  boulder([-34, 3, 17], [9, 8, 8], 5),
  boulder([64, 6, 13], [14, 14, 12], 26),
  boulder([38, 3, 16], [8, 7, 7], 19),
  // Des herbes salées accrochées au sommet.
  { form: join(...[[-18, 108, 3], [3, 112, 5], [24, 104, 4]].flatMap(([x, y, z]) => [-3, 0, 3].map((d) => stick([x + d * 0.5, y - 4, z], [x + d * 1.6, y + 5 - Math.abs(d), z + 2], 1.2, 0.4)))), colors: GREEN, base: 3, seam: 1 },
];

const spire = () => [
  { form: join(crag([0, 14, 0], [17, 22, 13], 41), crag([-2, 38, -1], [11, 26, 9], 17), crag([-1, 58, -2], [7, 17, 6], 8)), colors: STONE, base: 2.1, paint: washed(12) },
  boulder([12, 5, 7], [9, 9, 8], 26),
  boulder([-13, 4, 8], [8, 7, 7], 12),
  { form: join(torus([0, 0.4, 2], 21, 1.8), torus([11, 0.4, 9], 11, 1.4), torus([-12, 0.4, 9], 10, 1.4)), colors: FOAM, base: 3.4, seam: 0, paint: (x, y, z) => (Math.sin(Math.atan2(z, x) * 7) > 0.5 ? -1 : 0.4) },
];

/** Un bouquet de champignons : [x, z, rayon, hauteur], chapeau bombé à pois, lamelles et pied galbé. */
const CLUMP = [[-6, -3, 8.6, 15], [8, 0, 7, 10.5], [0, 8, 5, 6], [13, 8, 3.2, 4]];
const caps = (colors, dots, base) => () => CLUMP.flatMap(([x, z, r, h], i) => [
  { form: join(cone([x, 0, z], h, r * 0.36, r * 0.27), torus([x, h * 0.62, z], r * 0.3, 0.8)), colors: CREAM, base: 2.7, seam: 1, paint: (px) => (px - x > r * 0.12 ? -0.8 : 0) },
  {
    form: both(egg([x, h, z], [r, r * 0.86, r]), (px, py) => h - 1 - py),
    colors, base, seam: 1.1,
    paint: (px, py, pz, n) => {
      if (n[1] < -0.4) return { colors: CREAM, by: Math.sin(Math.atan2(pz - z, px - x) * 14) > 0 ? -1.4 : -0.4 };
      const [u, w] = [(px - x) / r, (pz - z) / r];
      return at(5, (k) => (k ? [Math.cos(k * 1.57 + i) * 0.7, Math.sin(k * 1.57 + i) * 0.7, 0.2] : [0.05, 0.12, 0.26])).some(([a, b, size]) => Math.hypot(u - a, w - b) < size) ? { colors: dots, by: colors === dots ? 2.6 : 1.4 } : 0;
    },
  },
]);
const tufts = { form: join(...at(9, (i) => { const [x, z] = [Math.cos(i * 0.7 * TAU) * 13 + 2, 7 + Math.sin(i * 0.7 * TAU) * 5]; return stick([x, 0, z], [x + (i % 3) - 1, 3.4 + (i % 2) * 1.6, z], 0.9, 0.3); })), colors: GREEN, base: 2.8, seam: 0.8 };
const moss = { form: join(ball([-8, -1, 3], 5), ball([3, -2, 6], 6), ball([11, -1, 2], 4)), colors: GREEN, base: 2.2, seam: 1, paint: (...p) => grain(p[0], p[1], p[2], 1.4, 3) * 1.4 };

const EYE = { plunge: 0.58, punch: 0.7 };
export const ROCKERY = [
  { id: 'sea_arch', parts: arch, snow: 4, girth: 30, view: { plunge: 0.46, punch: 0.8, reach: 200 } },
  { id: 'sea_spire', parts: spire, flat: true, view: { plunge: 0.46, punch: 0.7, reach: 170 } },
  { id: 'mushrooms', parts: () => [...caps(RED, CREAM, 2.1)(), tufts], snow: 2, view: EYE },
  { id: 'glow_mushrooms', parts: () => [...caps(GLOW, GLOW, 1.1)(), moss, tufts], snow: 2, view: EYE },
  { id: 'gift_swing', parts: swingParts, turns: true, snow: 4, view: { plunge: 0.42, punch: 0.6, reach: 190 } },
];
