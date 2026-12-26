// Le verger : trois baies que l'on reconnaît à leur forme, et l'arbre de chacune.
import { Raster, clamp, random, valueNoise } from './kit.mjs';
import { LEAF, outline, pixels, ramp } from './art.mjs';
import { layer } from './objects.mjs';
import { bole, crown } from './trees.mjs';

const GREEN = ramp('#164a3c #1f6b3a #30893a #52a843 #84c74f #bfe66f');
const RED = ramp('#6b1430 #a01f3c #d33349 #f0585a #ff8d7c #ffd0bd');
const BLUE = ramp('#1f2560 #2e4796 #3f70c8 #5d9ce8 #92c8f8 #dcf2ff');
const GOLD = ramp('#7a3a18 #b9681f #e59a2a #f9c43f #ffe27a #fff6c8');
const tone = (colors, value) => colors[clamp(Math.round(value), 0, colors.length - 1)];

/** Un fruit rond, éclairé d'en haut à gauche, un reflet du sol en bas à droite. */
const flesh = (colors, base = 2.9) => (x, y, u, v) => tone(colors, base - u * 1.25 - v * 1.35 + (u + v > 1 ? 0.8 : 0) + (Math.hypot(u, v) > 0.86 && u + v > -0.4 && u + v < 0.9 ? -0.6 : 0));

/** La rouge : une grosse fraise joufflue, ses graines et sa collerette de feuilles. */
const red = () => {
  const image = new Raster(16, 16);
  layer(image, (one) => {
    one.fill(1, 4, 15, 16, (x, y) => ((x - 8) / (6.2 * Math.sqrt(1 - Math.max(0, (y - 8) / 7.2) ** 2 * 0.72))) ** 2 + ((y - 9) / 5.9) ** 2 < 1, (x, y) => flesh(RED)(x, y, (x + 0.5 - 8) / 6.2, (y + 0.5 - 9) / 5.9));
    for (const [x, y] of [[5, 9], [9, 8], [12, 10], [7, 12], [10, 12]]) one.set(x, y, '#ffe48d').set(x, y - 1, RED[1]);
  }, RED[0]);
  image.set(4, 7, '#fff4ec').set(3, 8, '#fff4ec').set(4, 6, '#fff4ec');
  pixels(image, 2, 1, ['......bb....', '..aa..bc.aa.', '.abbabbbabbc', '..bcbbcbbcc.', '..c..bc..c..'], { a: GREEN[5], b: GREEN[3], c: GREEN[1] });
  return image;
};
/** La bleue : toute ronde, givrée, avec sa petite couronne et deux feuilles. */
const blue = () => {
  const image = new Raster(16, 16);
  layer(image, (one) => one.ellipse(7.6, 9.2, 6, 5.8, (x, y, u, v) => {
    const crown = Math.hypot(u * 1.05 - 0.02, (v + 0.52) * 1.9);
    if (crown < 0.24) return BLUE[0];
    if (crown < 0.56 && (Math.floor(((Math.atan2(v + 0.52, u) + 4) / 6.283) * 10) % 2 || crown < 0.38)) return BLUE[1];
    return flesh(BLUE, 2.8)(x, y, u, v);
  }), BLUE[0]);
  image.set(3, 8, '#ffffff').set(3, 9, '#ffffff').set(4, 7, '#ffffff');
  pixels(image, 8, 0, ['..aab...', '.abbbbc.', 'cbbbbc..', 'k.cc....'], { a: GREEN[5], b: GREEN[3], c: GREEN[1], k: '#6d4426' });
  return image;
};
/** La dorée : une poire bosselée, comme une petite lune. */
const gold = () => {
  const image = new Raster(16, 16);
  layer(image, (one) => {
    one.ellipse(8, 6.4, 3.7, 3.7, flesh(GOLD, 3.2));
    one.ellipse(7.6, 10.2, 5.9, 4.9, flesh(GOLD, 3));
    one.ellipse(7.8, 7.6, 3.2, 2.6, (x, y, u) => tone(GOLD, 3.6 - u * 1.2));
    for (const [x, y] of [[9, 10], [6, 12], [11, 12], [9, 7]]) one.set(x, y, GOLD[2]);
  }, GOLD[0]);
  image.set(4, 9, '#ffffff').set(4, 10, '#ffffff').set(5, 8, '#ffffff').set(6, 5, '#ffffff');
  pixels(image, 6, 0, ['....aa..', 'k..abbc.', '.kabbc..', '.kkcc...'], { a: GREEN[5], b: GREEN[3], c: GREEN[1], k: '#6d4426' });
  return image;
};
export const BERRIES = { food_berry: red, food_berry_blue: blue, food_berry_gold: gold };

// ── Les arbres ───────────────────────────────────────────────────────────────
/** Un pommier bas et large ; un arbre en deux nuages ; un poirier haut et pointu. */
export const SHAPES = {
  berry_tree: [[46, 32, 17, 13], [27, 38, 15, 12], [65, 38, 15, 12], [14, 50, 12, 10], [78, 50, 12, 10], [46, 48, 18, 13], [30, 58, 15, 11], [62, 58, 15, 11], [46, 65, 15, 9]],
  berry_tree_blue: [[46, 20, 14, 11], [33, 28, 13, 10], [59, 28, 13, 10], [46, 34, 15, 10], [22, 50, 14, 10], [70, 50, 14, 10], [46, 52, 17, 12], [12, 59, 10, 8], [80, 59, 10, 8], [32, 64, 14, 9], [60, 64, 14, 9]],
  berry_tree_gold: [[46, 13, 9, 9], [39, 23, 11, 10], [54, 24, 11, 10], [46, 34, 14, 11], [31, 40, 12, 11], [61, 40, 12, 11], [46, 50, 15, 11], [26, 56, 13, 10], [66, 56, 13, 10], [38, 66, 14, 9], [55, 66, 14, 9]],
};
const TEAL = ramp('#10263e #16424b #1c6258 #2a8365 #4ba678 #83cb90 #c2ecb4');
const OLIVE = ramp('#1f2c2c #36502c #557a2e #7da136 #a7c247 #cfdd68 #f0f2a0');
const LEAVES = { berry_tree: LEAF.summer, berry_tree_blue: TEAL, berry_tree_gold: OLIVE };
const PETALS = { berry_tree: ['#ffffff', '#ffb7cf'], berry_tree_blue: ['#ece6ff', '#a9a0f0'], berry_tree_gold: ['#fffbe6', '#ffd76a'] };
const AUTUMN = { berry_tree: LEAF.autumn, berry_tree_blue: ramp('#321a3a #562a52 #83386a #b04f78 #d6757f #f0a78c #ffd9ab'), berry_tree_gold: LEAF.gold };

const draw = (id, colors, petals = null) => () => {
  const image = new Raster(92, 112);
  const seed = id.length;
  // Deux grosses branches s'ouvrent sous la couronne.
  bole(image, 46, 64, 104, 14, seed);
  crown(image, SHAPES[id], colors, seed, { gap: 3.4 });
  if (petals) {
    const next = random(seed * 5);
    for (let n = 0; n < 34; ) {
      const [x, y] = [Math.floor(next() * 86) + 2, Math.floor(next() * 66) + 5];
      n += 0.2;
      if (!image.opaque(x, y) || !image.opaque(x + 2, y + 2)) continue;
      pixels(image, x, y, next() < 0.5 ? ['.a.', 'aba', '.a.'] : ['aa', 'ab'], { a: petals[0], b: petals[1] });
      n += 0.8;
    }
  }
  outline(image, colors[0]);
  // Quelques feuilles tombées au pied, pour l'asseoir dans l'herbe.
  for (const [x, y] of [[28, 106], [64, 107], [36, 110], [57, 103]]) if (valueNoise(x, y, seed) > -0.6) pixels(image, x, y, ['ab', 'b.'], { a: colors[5], b: colors[3] });
  return image;
};
const all = (make) => Object.fromEntries(Object.keys(SHAPES).map(make));
export const ORCHARD = all((id) => [id, draw(id, LEAVES[id])]);
export const ORCHARD_SEASONS = {
  ...all((id) => [`${id}_spring`, draw(id, id === 'berry_tree' ? LEAF.spring : LEAVES[id], PETALS[id])]),
  ...all((id) => [`${id}_autumn`, draw(id, AUTUMN[id])]),
  ...all((id) => [`${id}_winter`, draw(id, LEAF.snow)]),
};
