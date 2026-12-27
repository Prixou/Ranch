// Les jeux du volcan : colonnes de basalte, blocs du mur, boule de lave et bouclier de pierre.
import { sheet, TAU, valueNoise } from './kit.mjs';
import { ramp } from './art.mjs';
import { FLAME, GOLD, IRON, OAK } from './gifts.mjs';
import { ball, box, both, carve, cone, cut, egg, join } from './solid.mjs';

const BASALT = ramp('#2a2026 #43363c #5c4c50 #786567 #96817f #b6a29b #d8c8bd');
const CRUST = ramp('#1f161c #33262c #493a3e #604e50 #7a6664 #957f79 #b39c92');
const CLAY = ramp('#4c1c22 #7c332a #a94e36 #cc704a #e69a68 #f6c690 #fde8c0');
const MAGMA = ramp('#6e1420 #b02a1c #e25a1c #f8922a #ffc64a #ffe998 #fffbe0');

/** Une colonne à six pans, son dessus craquelé ; brûlante, elle rougeoie avant de couler. */
const column = (isHot) => {
  const side = (x, z) => { let m = -Infinity; for (let k = 0; k < 6; k++) m = Math.max(m, x * Math.cos((k * TAU) / 6) + z * Math.sin((k * TAU) / 6)); return m - 20.4; };
  const crack = (x, z) => Math.abs(valueNoise(x / 9 + 4, z / 9, 5));
  return [{
    form: (x, y, z) => Math.max(side(x, z), y - 34 + Math.max(0, side(x, z) + 2) * 0.7, -y) * 0.92, colors: BASALT, base: 2.5,
    paint: (x, y, z, n) => {
      if (n[1] > 0.6) {
        if (crack(x, z) < (isHot ? 0.075 : 0.035)) return isHot ? { colors: MAGMA, by: 1.6 } : -1.5;
        return 0.5 + valueNoise(x / 5, z / 5, 8) * 0.7 + (side(x, z) > -3 ? 1 : 0);
      }
      // Le pied trempe dans la lave : il en garde la rougeur.
      if (y < 9 + valueNoise(x / 4, z / 4, 2) * 2) return { colors: MAGMA, by: y < 5 ? 0.9 : -0.4 };
      if (isHot && Math.abs(valueNoise(x / 8, y / 8, 3)) < 0.06) return { colors: MAGMA, by: 1 };
      return (Math.floor((y + 2) / 9) % 2 ? 0 : -0.35) + valueNoise(x / 3, y / 7, 4) * 0.5;
    },
  }];
};
const columns = () => sheet(52, 66, 2, 1, (image, cell) => image.blit(carve(52, 66, column(cell === 1), { cx: 26, foot: 53, plunge: 0.62, punch: 0.55 })));

const cracks = (x, y, z) => Math.abs(valueNoise(x / 6 + 3, (y + z) / 6, 7)) < 0.07;
/** Un bloc du mur : terre cuite, basalte, idole d'or, magma ; les deux premiers se fendent avant de céder. */
const block = (kind, isWorn) => {
  const [W, H, D] = [14.4, 17, 9.6];
  const core = box([0, H / 2, 0], [W, H / 2, D], 1.6);
  const paint = {
    clay: (x, y, z, n) => (isWorn && cracks(x, y, z) ? { colors: CRUST, by: -1 } : n[2] > 0.5 && (Math.abs(y - 8.5) < 0.6 || (y > 8.5 ? Math.abs(x) < 0.6 : Math.abs(Math.abs(x) - 7.4) < 0.6)) ? -1.4 : (n[1] > 0.6 ? 0.8 : 0) + valueNoise(x / 3, (y + z) / 3, 1) * 0.5),
    basalt: (x, y, z, n) => (isWorn && cracks(x, y, z) ? { colors: MAGMA, by: 1.4 } : n[2] > 0.5 && Math.max(Math.abs(x) / 1.5, Math.abs(y - 8.5)) > 5.4 && Math.max(Math.abs(x) / 1.5, Math.abs(y - 8.5)) < 6.6 ? -1.2 : (n[1] > 0.6 ? 0.6 : 0) + valueNoise(x / 3, (y + z) / 3, 1) * 0.7),
    idol: (x, y, z, n) => {
      if (n[2] < 0.5) return 0.4;
      if (Math.abs(Math.abs(x) - 4.6) < 2 && Math.abs(y - 11) < 1.3) return { colors: IRON, by: -2 };
      if (Math.abs(x) < 5 && Math.abs(y - 5) < 1.5) return { colors: MAGMA, by: Math.abs(x) % 2.4 < 0.8 ? -1 : 1 };
      return Math.abs(x) < 1.2 && y > 6.6 && y < 11 ? 1.2 : 0;
    },
    magma: (x, y, z, n) => (Math.abs(valueNoise(x / 7 + 9, (y + z) / 7, 3)) < 0.075 ? { colors: MAGMA, by: 1.5 } : n[1] > 0.6 ? 0.8 : 0),
  }[kind];
  const parts = [{ form: core, colors: { clay: CLAY, basalt: BASALT, idol: GOLD, magma: CRUST }[kind], base: 2.6, paint }];
  if (kind === 'idol') parts.push({ form: join(egg([-9, 18, 0], [3, 3, 3]), egg([9, 18, 0], [3, 3, 3])), colors: GOLD, base: 3 });
  if (kind === 'magma') parts.push({ form: egg([0, 17.5, 0], [6, 2.6, 5]), colors: MAGMA, base: 4, seam: 0.6 });
  return parts;
};
const LOOKS = [['clay', false], ['clay', true], ['basalt', false], ['basalt', true], ['idol', false], ['magma', false]];
const blocks = () => sheet(36, 38, LOOKS.length, 1, (image, cell) => image.blit(carve(36, 38, block(...LOOKS[cell]), { cx: 18, foot: 30, plunge: 0.6, punch: 0.6 })));

/** Une boule de roche en fusion qui roule. */
const rolling = (frame) => {
  const a = (frame / 6) * TAU;
  return [{ form: ball([0, 7, 0], 7), colors: CRUST, base: 2.4, paint: (x, y, z) => { const [u, v] = [(y - 7) * Math.cos(a) + z * Math.sin(a), z * Math.cos(a) - (y - 7) * Math.sin(a)]; return Math.abs(valueNoise(x / 5 + 20, u / 5 + v / 6, 5)) < 0.27 ? { colors: MAGMA, by: 1.6 } : 0; } }];
};
const balls = () => sheet(20, 22, 6, 1, (image, frame) => image.blit(carve(20, 22, rolling(frame), { cx: 10, foot: 17, plunge: 0.6, punch: 0.6 })));

/** Le bouclier : un arc de pierre cerclé de bronze, que le Pokémon pousse devant lui. */
const shield = () => {
  const arc = (r0, r1, h, low = 0) => both(cut(cone([0, low, 26], h, r1), cone([0, low - 1, 26], h + 2, r0)), box([0, 10, -9], [29, 20, 13]));
  return [
    { form: arc(33, 38, 13), colors: BASALT, base: 2.8, paint: (x, y, z, n) => (n[1] > 0.6 ? 0.9 : Math.abs((((Math.atan2(x, 26 - z) * 38) % 11) + 11) % 11 - 5.5) < 0.6 ? -1.3 : valueNoise(x / 3, y / 3, 2) * 0.6) },
    { form: arc(32.4, 38.8, 2.6, 10.4), colors: GOLD, base: 2.6, seam: 1 },
    { form: join(egg([0, 8, -13], [5.4, 5.4, 2.6])), colors: MAGMA, base: 3.4, seam: 1 },
    { form: join(ball([-27, 12, 1], 3.4), ball([27, 12, 1], 3.4)), colors: OAK, base: 3, seam: 1 },
  ];
};
const guard = () => carve(68, 40, shield(), { cx: 34, foot: 26, plunge: 0.62, punch: 0.6 });
/** Une petite flamme qui retombe avec les boules de feu. */
const spark = () => sheet(20, 26, 3, 1, (image, frame) => image.blit(carve(20, 26, [{ form: join(egg([0, 8, 0], [6, 7, 5]), egg([[-1.4, 1.6, 0][frame], 15, 0], [3.4, 7, 3])), colors: FLAME, base: 3, paint: (x, y) => (Math.hypot(x, y - 7) < 3.4 ? 2 : 0) }], { cx: 10, foot: 22 })));
const TEAL = ramp('#123a4c #1c5f74 #2b8b9c #46b8ba #7fdccc #bdf3df #f2fff4');
/** Ce que l'idole laisse tomber : un œuf de lave, un bouclier de jade, une flamme, chacun serti dans son anneau de pierre. */
const boon = (cell) => {
  const ring = (x, y, z) => Math.hypot(Math.hypot(x, y - 11) - 8.6, z) - 2.5;
  const heart = [ball([0, 11, 0], 6.2), cut(box([0, 11, 0], [5.6, 5.8, 3.2], 2.4), box([0, 19, 0], [1.6, 3, 8], 0.5)), join(egg([0, 9, 0], [5, 5, 4]), egg([1, 15, 0], [2.6, 6, 2.4]))][cell];
  return [{ form: ring, colors: GOLD, base: 3, paint: (x, y) => (Math.floor((Math.atan2(y - 11, x) / TAU) * 12 + 12) % 3 === 0 ? 1 : 0) }, { form: heart, colors: [MAGMA, TEAL, FLAME][cell], base: 3.4 }];
};
const boons = () => sheet(30, 34, 3, 1, (image, cell) => image.blit(carve(30, 34, boon(cell), { cx: 15, foot: 28, plunge: 0.5, punch: 0.6 })));
export const EMBERS = { brick_boon: boons, floor_column: columns, brick_block: blocks, lava_ball: balls, brick_shield: guard, floor_flame: spark };
