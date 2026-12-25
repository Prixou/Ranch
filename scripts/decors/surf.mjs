import { Raster, clamp, cover, random, sheet, valueNoise } from './kit.mjs';
import { layer } from './objects.mjs';
import { LEAF, ramp } from './art.mjs';

const BOARD = ramp('#7c2340 #b23a4e #e8584f #ff8a72 #ffb79a');
const CREAM = ramp('#c99a6b #ecc995 #fff0cf #fffdf5');
const at = (colors, value) => colors[clamp(Math.round(value), 0, colors.length - 1)];

/** Planche de trois quarts : on voit le pont, sa bande claire et son flanc à l'ombre. */
export const surfBoard = () => {
  const image = new Raster(66, 24);
  const middle = (x) => 10 - (x > 40 ? ((x - 40) / 22) ** 2 * 5 : 0);
  const half = (x) => (x < 14 ? 1.6 + Math.sqrt(Math.max(0, (x - 3) / 11)) * 3.8 : x < 36 ? 5.4 : 5.4 * (1 - ((x - 36) / 27) ** 2) ** 0.75);
  layer(image, (one) => one.polygon([[8, 14], [15, 14], [11, 22], [7, 22]], (x) => (x < 10 ? BOARD[2] : BOARD[1])));
  layer(image, (one) => cover(one, 3, 1, 63, 21, (x, y) => {
    const [m, h] = [middle(x + 0.5), half(x + 0.5)];
    const v = (y + 0.5 - m) / Math.max(0.6, h);
    if (v < -1) return null;
    if (v > 1) return y + 0.5 - m - h < 2.4 ? BOARD[1] : null;
    if (Math.abs(v + 0.05) < 0.16) return CREAM[3];
    if ((x > 14 && x < 18) || (x > 19 && x < 21) || (x > 45 && x < 49)) return v < 0 ? '#ffe27a' : '#f7c23c';
    if (Math.abs(v) < 0.42) return at(CREAM, 2.4 - v * 1.2);
    return at(BOARD, 2.6 - v * 1.3 + (x > 44 ? 0.4 : 0));
  }));
  return image;
};

/** Trois nuages ronds, dodus, ombrés de bleu par-dessous. */
export const surfClouds = () => sheet(112, 44, 3, 1, (image, column) => {
  const tones = ramp('#9cc6e6 #bcdcf1 #dceffa #f6fcff #ffffff');
  const puffs = [
    [[20, 32, 14, 9], [40, 24, 18, 15], [62, 20, 20, 17], [84, 28, 16, 12], [97, 34, 11, 7]],
    [[26, 34, 16, 7], [48, 27, 17, 12], [68, 31, 18, 9], [86, 36, 12, 5]],
    [[36, 33, 14, 8], [54, 27, 15, 12], [72, 33, 14, 8]],
  ][column];
  cover(image, 0, 0, 112, 44, (x, y) => {
    if (y > 38) return null;
    let best = null;
    for (const [cx, cy, rx, ry] of puffs) {
      const [u, v] = [(x + 0.5 - cx) / rx, (y + 0.5 - cy) / ry];
      const d = u * u + v * v;
      if (d < 1) best = Math.max(best ?? 0, 2.7 - v * 1.5 - u * 0.9 + (1 - d) * 0.5);
    }
    return best === null ? null : at(tones, best + valueNoise(x / 6, y / 5, 3) * 0.5 - Math.max(0, y - 33) * 0.35);
  });
});

/** L'île au loin : sa plage claire, sa colline boisée et ses cocotiers. */
export const surfIsland = () => {
  const [width, height] = [220, 86];
  const image = new Raster(width, height);
  const green = ramp('#2c6d74 #35858a #459e8c #63b88b #92d194');
  const next = random(12);
  const hill = (x) => 30 * Math.exp(-(((x - 92) / 34) ** 2)) + 20 * Math.exp(-(((x - 138) / 30) ** 2)) + 7 * Math.exp(-(((x - 60) / 40) ** 2));
  // La plage, puis la colline par-dessus.
  cover(image, 0, 0, width, height, (x, y) => {
    const u = (x + 0.5 - 110) / 106;
    if (Math.abs(u) > 1) return null;
    const top = 74 - Math.sqrt(1 - u * u) * 9;
    if (y < top) return null;
    return y > 82 ? '#d6f3f2' : y > 79 ? '#c9a878' : y < top + 2 ? '#fff0c4' : '#f1d597';
  });
  cover(image, 0, 0, width, height, (x, y) => {
    const h = hill(x) + valueNoise(x / 5, 2, 5) * 2;
    const top = 71 - h;
    if (y < top || y > 71 + valueNoise(x / 6, 9, 2) * 1.5 || h < 2.5 || Math.abs(x - 110) > 88) return null;
    const slope = hill(x + 3) - hill(x - 3);
    return at(green, 2.1 + slope * 0.35 - (y - top) * 0.03 + valueNoise(x / 4, y / 3, 7) * 1.1 + (y - top < 2 ? 1 : 0));
  });
  for (const [x, y, h, lean] of [[36, 72, 23, -5], [48, 73, 17, 4], [164, 73, 26, 6], [178, 73, 19, -4], [188, 74, 14, 4]]) {
    const top = [x + lean, y - h];
    image.stroke([x, y], [x + lean * 0.1, y - h * 0.5], top, 1.5, 1, (px) => (px <= x + lean / 2 ? '#c98d5a' : '#8d5a3f'));
    for (const [dx, dy] of [[-13, 3], [-10, -5], [-3, -8], [5, -8], [11, -4], [13, 4], [-7, 7], [8, 7]]) {
      const tone = dy < -3 ? 4 : dy < 4 ? 3 : 2;
      image.stroke(top, [top[0] + dx * 0.6, top[1] + dy * 0.6 - 3], [top[0] + dx, top[1] + dy], 1.5, 0.6, LEAF.summer[tone] ?? green[tone]);
    }
  }
  for (let i = 0; i < 9; i++) image.set(30 + next() * 160, 76, '#d9b98a');
  return image;
};
