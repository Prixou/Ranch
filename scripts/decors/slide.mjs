// La Glissade : la luge et ses cinq caps, la boule de neige qui roule, et le front de l'avalanche.
import { clamp, random, sheet, TAU, valueNoise } from './kit.mjs';
import { CREAM, GOLD, IRON, OAK, RED, wood } from './gifts.mjs';
import { ball, box, carve, facing, join, stick } from './solid.mjs';
import { powder, SNOW } from './summit.mjs';

/** Du virage à gauche au virage à droite. */
const YAWS = [0.72, 0.36, 0, -0.36, -0.72];
const runner = (x) => join(stick([x, 2, -19], [x, 2, 10], 1.7), stick([x, 2, 10], [x, 5, 17], 1.7), stick([x, 5, 17], [x, 11, 20], 1.7), stick([x, 11, 20], [x, 15, 17], 1.6));
/** L'assise et les patins, sous le Pokémon. */
const seat = () => [
  { form: join(runner(-13), runner(13)), colors: IRON, base: 2.6, seam: 0.9 },
  { form: join(...[-13, 13].flatMap((x) => [-13, 4].map((z) => stick([x, 2, z], [x * 0.94, 9, z], 1.8)))), colors: OAK, base: 1.8, seam: 0.9 },
  ...[-12, -6, 0, 6, 12].map((x, i) => ({ form: box([x, 10.4, -4], [2.5, 1.3, 16], 0.7), colors: OAK, base: 2.6 + (i % 2) * 0.3, seam: 0.7, paint: (a, b, c) => wood(c, a, b) })),
  { form: box([0, 12.6, -5], [11.4, 1.6, 10.5], 1.4), colors: RED, base: 1.4, seam: 1, paint: (x, y, z) => (Math.abs(Math.abs(x) - 8.6) < 0.8 || Math.abs(Math.abs(z + 5) - 7.8) < 0.8 ? { colors: GOLD, by: 0.4 } : 0) },
];
/** L'avant recourbé, devant ses pattes : la traverse, ses grelots et la corde. */
const bow = () => [
  { form: join(...[-13, 13].map((x) => join(stick([x, 5, 17], [x, 11, 20], 1.9), stick([x, 11, 20], [x, 16, 17], 1.9)))), colors: IRON, base: 3, seam: 0.9 },
  { form: stick([-15, 13, 19], [15, 13, 19], 2.4), colors: OAK, base: 2.9, seam: 1, paint: (x) => (Math.abs(Math.abs(x) - 8) < 1.3 ? { colors: CREAM, by: 0.6 } : wood(x, 0, 0)) },
  { form: join(...[-8, 0, 8].map((x) => ball([x, 9.6, 20], 1.9))), colors: GOLD, base: 3.2, seam: 0.7 },
  { form: join(stick([-13, 16, 17], [-7, 17.5, 9], 0.8), stick([13, 16, 17], [7, 17.5, 9], 0.8)), colors: CREAM, base: 2.4, seam: 0.6 },
];
const sled = () => sheet(56, 48, YAWS.length * 2, 1, (image, cell) => image.blit(carve(56, 48, facing(cell < YAWS.length ? seat() : bow(), YAWS[cell % YAWS.length]), { cx: 28, foot: 34, plunge: 0.62, punch: 0.5 })));

/** Une grosse boule qui roule vers nous : ses creux descendent sur sa face. */
const snowball = () => sheet(56, 56, 8, 1, (image, frame) => {
  const spin = (frame / 8) * TAU;
  image.blit(carve(56, 56, [{
    ...powder(ball([0, 23, 0], 23), 2.3),
    paint: (x, y, z) => {
      const [c, s] = [Math.cos(spin), Math.sin(spin)];
      const [v, w] = [(y - 23) * c - z * s, (y - 23) * s + z * c];
      const dent = valueNoise(x / 6 + 4, v / 6, 3) + valueNoise(w / 6, x / 7, 8);
      return dent > 0.75 ? -1.3 : dent > 0.55 ? 0.9 : dent < -0.8 ? 0.8 : valueNoise(x / 2.4, (v + w) / 2.6, 5) * 0.5;
    },
  }], { cx: 28, foot: 50, plunge: 0.62, punch: 0.5 }));
});

/** Le front de l'avalanche, qui se répète en largeur : des bouffées serrées les unes contre les autres, le bas devant. */
const [WIDE, TALL, STEPS] = [256, 120, 4];
const avalanche = () => sheet(WIDE, TALL, STEPS, 1, (image, frame) => {
  const next = random(17);
  const puffs = [];
  for (let row = 0; row < 7; row++) for (let i = 0; i < 13 - row; i++) {
    const [r, turn, lift] = [9 + row * 1.8 + next() * 7, next() * TAU, 2 + next() * 3];
    const beat = (frame / STEPS) * TAU + turn;
    puffs.push([((i + (row % 2) * 0.5 + (next() - 0.5) * 0.6) / (13 - row)) * WIDE, 8 + row * 13 + next() * 8 + Math.sin(beat) * lift, r + Math.cos(beat) * 1.2]);
  }
  for (const [cx, cy, r] of puffs) for (let dy = -Math.ceil(r); dy <= r; dy++) for (let dx = -Math.ceil(r); dx <= r; dx++) {
    const [u, v] = [dx / r, dy / (r * 0.9)];
    const d = u * u + v * v + valueNoise((cx + dx) / 3, (cy + dy) / 3, 4) * 0.12;
    const [x, y] = [(((Math.round(cx) + dx) % WIDE) + WIDE) % WIDE, Math.round(cy) + dy];
    if (d > 1 || y < 0 || y >= TALL) continue;
    const tone = d > 0.9 && v > -0.2 ? 0 : clamp(Math.round(3.6 - v * 2.1 - u * 1.1 - (d > 0.68 && u + v > 0 ? 0.8 : 0) + valueNoise((cx + dx) / 4.5, (cy + dy) / 3.5, 9) * 0.9), 1, 6);
    image.set(x, y, SNOW[tone]);
  }
  // Plus de trou derrière les bouffées : la neige pleine monte jusqu'au bord de l'image.
  for (let x = 0; x < WIDE; x++) for (let y = 0; y < 34; y++) if (!image.opaque(x, y)) image.set(x, y, SNOW[4]);
});

export const SLIDE = { slide_sled: sled, slide_snowball: snowball, slide_avalanche: avalanche };
