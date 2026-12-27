// Le patinage : les baies prises dans leur glaçon, et le panneau de la patinoire.
import { sheet, valueNoise } from './kit.mjs';
import { ramp } from './art.mjs';
import { BLUE, GOLD, GREEN, OAK, post, RED, wood } from './gifts.mjs';
import { box, carve, egg, join, stick } from './solid.mjs';
import { drifts, ICE, SNOW } from './summit.mjs';

const GUM = ramp('#2a4a8c #6ca6e0 #97cbf2 #c4e6fb #e9f8ff #ffffff #ffffff');
/** Le fruit se voit au travers de la face : rond, son reflet, sa feuille. */
const frozen = (colors, isStar) => (x, y) => {
  const [u, v] = [x / 7.4, (y - 9.6) / 7];
  if (isStar) {
    const a = Math.atan2(v, u);
    const reach = 0.62 + 0.38 * Math.cos(a * 5 - Math.PI / 2);
    return Math.hypot(u, v) < reach * 1.12 ? { colors, by: 1.3 - v * 0.2 } : null;
  }
  if (Math.hypot(u, v) < 0.92) return { colors, by: Math.hypot(u + 0.34, v - 0.36) < 0.26 ? 2.4 : 0.5 + v * 0.7 - u * 0.4 };
  if (v > 0.6 && v < 1.35 && Math.abs(u) < 0.62 - (v - 0.6) * 0.5) return { colors: GREEN, by: 0.9 };
  return null;
};
const cube = (colors, isStar) => [{
  form: box([0, 10, 0], [10.5, 10, 8], 2.6), colors: isStar ? GUM : ICE, base: 2.5, seam: 1,
  paint: (x, y, z, n) => (n[2] > 0.5 && frozen(colors, isStar)(x, y)) || ((((x + y) % 17) + 17) % 17 < 2.6 ? 1.3 : 0) + (n[1] > 0.7 ? 1 : 0),
}, drifts([[-7, 7, 6, 2.4], [6, 8, 7, 2.6]])];
const berries = () => sheet(30, 30, 3, 1, (image, cell) => image.blit(carve(30, 30, cube([RED, BLUE, GOLD][cell], cell === 2), { cx: 15, foot: 24, plunge: 0.55, punch: 0.6 })));

/** Un panneau de bois : un patin d'argent peint sur fond bleu. */
const sign = () => [
  { form: join(stick([-15, 0, 0], [-15, 34, 0], 2), stick([15, 0, 0], [15, 34, 0], 2)), colors: OAK, base: 2.5, paint: post },
  { form: box([0, 25, 1.5], [21, 11, 1.8], 1), colors: OAK, base: 2.8, paint: (x, y, z) => (Math.abs(x) < 18.6 && Math.abs(y - 25) < 8.6 ? skate(x, y - 25) : wood(x, y, z)) },
  { form: egg([0, 37, 1], [22, 2.8, 4]), colors: SNOW, base: 2.7, seam: 1 },
  drifts([[-15, 2, 9, 4], [15, 2, 9, 4]]),
];
const skate = (x, y) => {
  if (y < -4.6 && y > -6.4 && x > -9 && x < 10) return { colors: SNOW, by: 1 };
  if ((x > -7 && x < 0 && y > -3.4 && y < 6) || (x >= 0 && x < 8 && y > -3.4 && y < 1.6 - x * 0.2)) return { colors: RED, by: valueNoise(x / 3, y / 3, 4) * 0.4 + 0.6 };
  if (y > 6 && y < 7.6 && x > -8 && x < 1) return { colors: SNOW, by: 1 };
  if ((Math.abs(x + 5) < 0.8 || Math.abs(x - 5) < 0.8) && y <= -3.4 && y > -5) return { colors: SNOW, by: -0.5 };
  return { colors: BLUE, by: 0.2 };
};
export const SKATE_WARES = [{ id: 'skate_sign', parts: sign, view: { plunge: 0.55, punch: 0.65 } }];
export const SKATE = { skate_berry: berries };
