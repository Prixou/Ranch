// Le patinage : les baies prises dans leur glaçon, et le panneau de la patinoire.
import { mix, rgba, sheet, valueNoise } from './kit.mjs';
import { starry } from './digs.mjs';
import { blueberry, strawberry } from './fruits.mjs';
import { ramp } from './art.mjs';
import { BLUE, GOLD, GREEN, OAK, post, RED, wood } from './gifts.mjs';
import { box, carve, egg, join, stick } from './solid.mjs';
import { drifts, ICE, powder, SNOW } from './summit.mjs';

const GUM = ramp('#3a4a94 #6c8fe0 #9fb8f6 #cbd6fd #eef0ff #ffffff #ffffff');
const STAR = ramp('#8a4312 #c9761c #f0a92c #fdd04e #ffeb94 #fffbe0');
/** Un vrai glaçon : on voit le fruit entier pris dedans, une fêlure, l'arête qui brille et un chapeau de givre. */
const FROZEN = [() => strawberry(0.62), () => blueberry(8), () => [{ form: starry([0, 10, 0], 11.4, 5), colors: STAR, base: 3 }]];
const berries = () => sheet(34, 36, 3, 1, (image, cell) => {
  const block = carve(34, 36, [{
    form: box([0, 11, 0], [12, 11, 9], 2.2), colors: cell === 2 ? GUM : ICE, base: 2, seam: 1,
    paint: (x, y, z, n) => (n[1] > 0.7 ? 1.4 : n[2] > 0.5 && (Math.abs(x) > 9.6 || y < 2.4 || y > 19.4) ? 1.5 : 0),
  }, drifts([[-9, 8, 6, 2.6], [8, 9, 7, 2.8]]), powder(egg([-3, 22, -2], [8, 2.2, 6]), 2.6, 0.7)], { cx: 17, foot: 28, plunge: 0.55, punch: 0.6 });
  const fruit = carve(34, 36, FROZEN[cell]().map((part) => ({ ...part, base: part.base - 0.8 })), { cx: 17, foot: cell === 2 ? 26 : 25, plunge: 0.5, punch: 0.45 });
  image.blit(block);
  for (let y = 0; y < 36; y++) for (let x = 0; x < 34; x++) if (fruit.opaque(x, y) && block.opaque(x, y)) image.set(x, y, mix(fruit.get(x, y), rgba('#bfe6fb'), 0.24));
  // Un reflet en biais passe devant.
  for (let i = 0; i < 9; i++) for (const [dx, wide] of [[8, 2], [12, 1]]) for (let k = 0; k < wide; k++) image.set(dx + k + Math.floor(i / 2), 24 - i, '#f4fcff');
});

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
