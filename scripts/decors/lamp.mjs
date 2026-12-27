// La lampe et les cristaux chantants de la grotte.
import { sheet, TAU, valueNoise } from './kit.mjs';
import { ramp } from './art.mjs';
import { prism } from './cave.mjs';
import { FLAME, GOLD, IRON } from './gifts.mjs';
import { ball, box, carve, cone, egg, hoop, join, stick, torus } from './solid.mjs';

const ROCK = ramp('#1f1736 #3a2d5c #55477e #74659e #978abe #bfb5de #e6e0f6');
/** Une lanterne de mineur : sa cage de fer, sa flamme, son anse. */
const lantern = (frame) => [
  { form: join(cone([0, 0, 0], 3, 9, 8), cone([0, 21, 0], 5, 9, 3.4), cone([0, 26, 0], 2, 3, 3)), colors: GOLD, base: 2.3, seam: 1 },
  { form: join(...[0.4, 1.97, 3.54, 5.11].map((a) => stick([Math.cos(a) * 7.4, 2, Math.sin(a) * 7.4], [Math.cos(a) * 7.4, 22, Math.sin(a) * 7.4], 0.9))), colors: IRON, base: 3, seam: 0.8 },
  { form: egg([Math.sin(frame * 2.1) * 0.8, 11 + (frame % 2), 0], [5.6, 8.6, 5.6]), colors: FLAME, base: 3.2, seam: 0.6, paint: (x, y) => (Math.hypot(x, y - 9) < 4 ? 2 : y > 15 ? -0.8 : 0.6) },
  { form: hoop([0, 31, 0], 5, 0.9), colors: IRON, base: 3, seam: 0.8 },
];
const lamp = () => sheet(28, 42, 3, 1, (image, frame) => image.blit(carve(28, 42, lantern(frame), { cx: 14, foot: 38, plunge: 0.4, punch: 0.5 })));

const TINTS = [
  ramp('#123a78 #1f66b0 #37a0dc #6fd0f2 #aaeafb #dcfaff #ffffff'), ramp('#3a1a78 #6030b4 #8c58de #b688f6 #d8b6ff #f0e0ff #ffffff'),
  ramp('#0f4a44 #1c7a68 #34b08c #72dcae #aef2ce #defcea #ffffff'), ramp('#6a3a10 #a8661c #e0a02c #f9cc58 #ffe59a #fff6d4 #ffffff'),
  ramp('#6a1650 #a82c78 #e0559c #f88cba #ffbcd6 #ffe2ee #ffffff'), ramp('#3c3848 #5a5468 #7c768c #9a94aa #b8b2c6 #d4d0de #f0eef6'),
];
/** Un cristal chantant sur son socle, éteint puis allumé. */
const singer = (colors, isLit) => {
  const tones = isLit ? colors : [colors[0], colors[0], colors[1], colors[1], colors[2], colors[3], colors[4]];
  return [
    prism([0, -2], 44, 8.4, tones, [0, 0], 1), prism([-12, 2], 27, 6, tones, [-0.26, 0.05], 4), prism([12, 2], 31, 6.4, tones, [0.24, 0.05], 7), prism([5, 9], 17, 4.6, tones, [0.12, 0.2], 9), prism([-6, 9], 14, 4.2, tones, [-0.14, 0.2], 12),
    { form: join(egg([0, 0, 2], [21, 5, 13]), egg([-15, 0, 8], [8, 4, 6]), egg([16, 0, 7], [8, 4, 6])), colors: ROCK, base: 2.2, seam: 1.2, paint: (x, y, z) => valueNoise(x / 4, z / 4, 3) * 0.9 },
  ];
};
/** Cinq couleurs, éteintes puis allumées ; la dernière, grise, est fêlée. */
const crystals = () => sheet(56, 66, TINTS.length * 2, 1, (image, cell) => image.blit(carve(56, 66, singer(TINTS[cell % TINTS.length], cell >= TINTS.length), { cx: 28, foot: 56, plunge: 0.55, punch: 0.75 })));
/** Une estrade de pierre ronde, gravée d'ondes. */
const stand = () => [
  { form: cone([0, 0, 0], 8, 31, 28), colors: ROCK, base: 2.4, paint: (x, y, z, n) => (n[1] > 0.6 ? (Math.abs((Math.hypot(x, z) % 9) - 4) < 0.9 ? { colors: TINTS[0], by: 0.6 } : 0.5) : 0) + 0 || valueNoise(Math.atan2(z, x) * 6, y / 3, 2) * 0.8 },
  { form: torus([0, 8, 0], 28.4, 1.5), colors: ROCK, base: 3.2, seam: 1 },
  { form: join(...Array.from({ length: 6 }, (_, i) => ball([Math.cos((i / 6) * TAU + 0.5) * 30, 5, Math.sin((i / 6) * TAU + 0.5) * 30], 2.6))), colors: TINTS[0], base: 3, seam: 1 },
  { form: box([0, 1, 33], [9, 2.4, 5], 1.2), colors: ROCK, base: 2.8, seam: 1 },
];
export const LAMP_WARES = [{ id: 'echo_stand', parts: stand, view: { plunge: 0.6, punch: 0.6 } }];
export const LAMP = { lamp_lantern: lamp, echo_crystal: crystals };
