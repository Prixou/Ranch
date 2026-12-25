import { Raster, clamp, cover } from './kit.mjs';
import { layer } from './objects.mjs';
import { outline, ramp } from './art.mjs';

const LEATHER = ramp('#7a4327 #a8653a #cf8f4e #e8b26b #f7d59a #ffeec4');
const CUFF = ramp('#0f5a6b #1b8b94 #37bbb4 #8ae6d8');
const RED = ramp('#a01c45 #dd3358 #ff8f9b');
const at = (colors, value) => colors[clamp(Math.round(value), 0, colors.length - 1)];

/** Doigt rembourré, du pli (`x0`, `y0`) au bout (`x1`, `y1`). */
const finger = (image, [x0, y0], [x1, y1], r0, r1) =>
  layer(image, (one) => cover(one, 0, 0, image.width, image.height, (x, y) => {
    const [dx, dy] = [x1 - x0, y1 - y0];
    const t = clamp(((x + 0.5 - x0) * dx + (y + 0.5 - y0) * dy) / (dx * dx + dy * dy), 0, 1);
    const r = r0 + (r1 - r0) * t;
    const [u, v] = [(x + 0.5 - x0 - dx * t) / r, (y + 0.5 - y0 - dy * t) / r];
    if (u * u + v * v > 1) return null;
    // Une couture en travers, à la jointure.
    if (Math.abs(t - 0.42) < 0.035) return LEATHER[1];
    return at(LEATHER, 3 - u * 1.5 - v * 1.1);
  }), LEATHER[0]);

/** Le gant du ranch, vu de dos, doigts ouverts : c'est lui qui renvoie la balle. */
export const playGlove = () => {
  const image = new Raster(48, 54);
  finger(image, [15, 36], [6.5, 25.5], 6, 4.6);
  finger(image, [38, 30], [41, 18.5], 4.8, 4);
  finger(image, [16.5, 26], [13.5, 10], 5, 4.4);
  finger(image, [31.5, 26], [33.6, 9.6], 5, 4.4);
  finger(image, [24, 25], [23.6, 6.4], 5.2, 4.6);
  // Le dos de la main, et trois renforts sous les doigts.
  layer(image, (one) => cover(one, 8, 20, 45, 47, (x, y) => {
    const [u, v] = [(x + 0.5 - 26) / 16.4, (y + 0.5 - 33) / 12.6];
    if (Math.abs(u) ** 2.6 + Math.abs(v) ** 2.6 > 1) return null;
    return at(LEATHER, 3.2 - u * 1.3 - v * 1.1);
  }), LEATHER[0]);
  for (const [x, y] of [[17, 27], [24, 26], [31, 27], [37, 29.4]]) image.ellipse(x, y, 2.9, 2, (px, py, u, v) => at(LEATHER, 4.3 - v * 1.4 - u * 0.6));
  // Un cœur cousu.
  ['.rr.rr.', 'rprrrrr', 'rrrrrrR', '.rrrrR.', '..rrR..', '...R...'].forEach((row, dy) => [...row].forEach((key, dx) => key !== '.' && image.set(21 + dx, 32 + dy, RED[key === 'p' ? 2 : key === 'r' ? 1 : 0])));
  // Le revers, bordé de clair.
  layer(image, (one) => cover(one, 11, 42, 41, 52, (x, y) => {
    const [u, v] = [(x + 0.5 - 26) / 15, (y + 0.5 - 47.4 - ((x - 26) / 15) ** 2 * -1.4) / 4.6];
    if (Math.abs(u) > 1 || Math.abs(v) > 1) return null;
    return v < -0.55 ? '#fff4d6' : at(CUFF, 2.2 - u * 1.2 - v * 0.7 + (x % 5 === 0 ? -0.9 : 0));
  }), CUFF[0]);
  return outline(image, '#3b2038');
};

const ICON = [
  '................', '.......ll.ll....', '....ll.lm.lm....', '....lm.lm.lm.ll.', '....lm.lm.lm.lm.', '....lm.lm.lm.lm.', '....lmmlmmlmmmd.', '.ll.lmmmmmmmmmd.',
  '.lmmlmmrrmrrmmd.', '.lmmmmmrprrRmmd.', '..mmmmmrrrrRmdd.', '...dmmmmrrRmdd..', '....ddmmmRmdd...', '....wwwwwwwwww..', '....tcccccccct..', '................',
];
/** Le même gant, en petit, pour la barre d'outils. */
export const toolGlove = () => {
  const image = new Raster(16, 16);
  const tones = { l: LEATHER[5], m: LEATHER[3], d: LEATHER[2], r: RED[1], p: RED[2], R: RED[0], w: '#fff4d6', c: CUFF[2], t: CUFF[1] };
  ICON.forEach((row, y) => [...row].forEach((key, x) => tones[key] && image.set(x, y, tones[key])));
  return outline(image, '#3b2038');
};
