// Les meubles et bibelots les plus travaillés de la maison : tissu capitonné, osier, bois tourné.
import { Raster, clamp, cover, mix, valueNoise } from './kit.mjs';
import { LEAF, ramp } from './art.mjs';
import { hash } from './build.mjs';
import { PAINT } from './fair.mjs';
import { layer } from './objects.mjs';
import { lathe, OAK, round, tone, turned } from './yard.mjs';

const { coral, blue, yellow, violet, pink, teal, orange, navy, gold } = PAINT;
const BRASS = ramp('#4a2413 #8a4f1d #c47f26 #e8ac38 #f9d264 #ffec9e #fffbe0');

  (colors, x0, y0, x1, y1, base = 3, seed = 1) =>
  (x, y) => {
    const [u, v] = [((x + 0.5 - x0) / (x1 - x0)) * 2 - 1, ((y + 0.5 - y0) / (y1 - y0)) * 2 - 1];
    if (u ** 6 + v ** 6 > 1.25) return null;
    const edge = Math.max(Math.abs(u) ** 5, Math.abs(v) ** 5);
    return tone(colors, base - u * 0.45 - v * 0.75 - edge * 1.1 + (v < -0.55 && v > -0.9 ? 0.6 : 0) + valueNoise(x / 5, y / 3.4, seed) * 0.55);
  };

/** Une boule à neige : l'auberge et ses sapins, sur un socle de bois et de laiton. */
const globe = () => {
  const image = new Raster(48, 56);
  lathe(image, 24, 55, [[0, 17], [3, 17], [4, 15], [9, 14], [10, 15.4], [12, 15.4]], (at) => (at.h > 3 && at.h < 10 ? (at.h > 5 && at.h < 8 && Math.round(at.a * 20) % 2 ? BRASS[4] : turned(OAK, { base: 3 })(at)) : tone(BRASS, 3.4 + round(at.u) * 2.8)), { flat: 0.26 });
  const [cx, cy, r] = [24, 22, 20];
  const inside = (x, y, grow = 0) => Math.hypot(x + 0.5 - cx, y + 0.5 - cy) < r - 1.4 + grow;
  layer(image, (one) => one.ellipse(cx, cy, r, r, (x, y, u, v) => mix('#35589f', '#a7daf4', clamp(0.55 - v * 0.45 - (Math.hypot(u, v) > 0.88 ? 0.35 : 0), 0, 1))));
  cover(image, 4, 0, 44, 44, (x, y) => (inside(x, y) && y > 21 + Math.sin(x / 4.4) * 2.4 ? '#6f97c8' : null));
  const SNOW = ramp('#8fb3da #b9d3ec #dbeaf8 #f3f9fe #ffffff');
  cover(image, 4, 24, 44, 44, (x, y) => (inside(x, y) && y > 29 + Math.sin(x / 5) * 1.3 ? tone(SNOW, 3.6 - (y - 29) * 0.16 - (x - 24) * 0.04 + valueNoise(x / 2, y / 2, 4) * 0.5) : null));
  for (const [x, y, s] of [[12, 32, 1], [36, 33, 1.15], [31, 29, 0.75]])
    layer(image, (one) => { one.rect(x - 1, y, 2, 2, OAK[2]); for (const [dy, w] of [[0, 4.6], [-4, 3.6], [-8, 2.5]]) one.polygon([[x - w * s, y + dy * s], [x, y + (dy - 5.4) * s], [x + w * s, y + dy * s]], (px, py) => (py < y + (dy - 3.4) * s ? '#ffffff' : LEAF.summer[px < x ? 4 : 2])); }, LEAF.summer[0]);
  layer(image, (one) => { cover(one, 17, 24, 29, 35, (x, y) => tone(orange, 4.6 - (x - 17) * 0.13 - ((y - 24) % 4 === 3 ? 1 : 0))); one.polygon([[14, 25], [23, 14], [32, 25]], (x, y) => (y < 17 + Math.abs(x - 23) * 0.9 ? '#ffffff' : tone(coral, x < 23 ? 3.6 : 2.6))); });
  image.rect(21, 29, 4, 6, OAK[1]).set(24, 32, BRASS[5]).rect(18, 27, 2, 3, '#ffe88f').rect(26, 27, 2, 3, '#ffe88f').rect(27, 12, 2, 5, OAK[3]);
  for (let i = 0; i < 26; i++) { const [x, y] = [6 + Math.floor(hash(i, 3) * 36), 4 + Math.floor(hash(i, 8) * 26)]; if (inside(x, y, -1)) image.set(x, y, '#ffffff'); }
  for (let i = 0; i < 40; i++) { const a = 2.6 + (i / 40) * 1.6; for (const w of [15.4, 16.4]) image.set(Math.round(cx + Math.cos(a) * w), Math.round(cy + Math.sin(a) * w), i > 8 && i < 32 ? '#ffffffd0' : '#ffffff70'); }
  return image;
};

export const PARLOR = { home_globe: globe, };
