// Les prés du troupeau : la passerelle de rondins sur le ruisseau, et les balles de foin rondes.
import { TAU, valueNoise } from './kit.mjs';
import { ramp } from './art.mjs';
import { DARK, flip, GREEN, OAK, post, wood } from './gifts.mjs';
import { both, facing, join, stick } from './solid.mjs';

const STRAW = ramp('#5e3a1a #946324 #c08a2e #dfae40 #f3cc62 #ffe592 #fff6cc');

/** Des rondins posés en travers, un peu usés, entre deux longues poutres. */
const planks = Array.from({ length: 11 }, (_, i) => {
  const z = -40 + i * 8;
  const [left, right] = [-25 - valueNoise(i * 3.1, 2) * 2.4, 25 + valueNoise(i * 2.7, 9) * 2.4];
  return { form: stick([left, 5 + valueNoise(i, 4) * 0.7, z], [right, 5 + valueNoise(i, 7) * 0.7, z], 4.1, 3.8), colors: i % 4 === 2 ? DARK : OAK, base: 2.9 + valueNoise(i * 1.9, 5) * 0.8, seam: 1.2, paint: (x, y, at) => (Math.abs(Math.abs(x) - 20) < 0.9 && Math.abs(at - z) < 1.2 ? -2 : x > right - 2.2 || x < left + 2.2 ? 1.1 : wood(x * 0.4, y, at)) };
});
const bridge = () => [
  { form: flip(stick([24, 1.5, -44], [24, 1.5, 44], 3)), colors: DARK, base: 2, seam: 1, paint: post },
  ...planks,
  { form: flip(join(stick([27, 0, -41], [27, 12, -41], 2.6), stick([27, 0, 41], [27, 12, 41], 2.6))), colors: OAK, base: 2.6, seam: 1.2, paint: post },
  { form: join(...[[-31, 42], [31, 40], [-31, -38], [32, -40]].flatMap(([x, z]) => [-2, 0.4, 2.6].map((dx) => stick([x + dx * 0.6, 0, z], [x + dx * 1.5, 6, z], 1.1, 0.4)))), colors: GREEN, base: 2.8, seam: 1 },
];

/** Une balle ronde vue par le bout : la spirale du foin s'y enroule. */
const roll = () => {
  const drum = both((x, y) => Math.hypot(x, y - 15) - 15, (x, y, z) => Math.abs(z) - 15);
  return [
    { form: (x, y, z) => drum(x, y, z) - valueNoise((x + y) / 2, z / 3, 5) * 0.8, colors: STRAW, base: 2.6, paint: (x, y, z, n) => {
      if (n[2] < 0.6) return valueNoise(z / 1.1, Math.atan2(x, y - 15) * 6, 4) * 1.6;
      const [r, a] = [Math.hypot(x, y - 15), Math.atan2(y - 15, x)];
      return Math.abs((((r - (a / TAU) * 4.4) % 4.4) + 4.4) % 4.4 - 2.2) < 0.8 ? -1.5 : valueNoise(x / 2, y / 2, 3) * 0.9 + 0.3;
    } },
    { form: join(...[[-15, 13, -0.6], [-5, 17, 0.6], [7, 17, -0.5], [16, 13, 0.6]].map(([x, z, lean]) => stick([x, 0.4, z], [x + lean * 8, 1.6, z + 3], 0.9, 0.3))), colors: STRAW, base: 3, seam: 0.8 },
  ];
};
export const PASTURE = [
  { id: 'herd_bridge', parts: bridge, snow: 2, view: { plunge: 0.74, punch: 0.55 } },
  { id: 'herd_roll', parts: () => facing(roll(), 0.62), snow: 3 },
  { id: 'herd_roll_front', parts: roll, snow: 3 },
];
