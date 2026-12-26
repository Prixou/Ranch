// La fête foraine en vue plongeante : ses onze stands, la grande roue, le manège et tout ce qui brille.
import { Raster, clamp, cover, INK, lerp, mix, random, sheet, TAU, valueNoise } from './kit.mjs';
import { LEAF, WOOD, pixels, ramp } from './art.mjs';
import { boards, shade } from './build.mjs';
import { square } from './lodge.mjs';
import { layer } from './objects.mjs';
import { Shade } from './shade.mjs';
import { snowOn } from './plants.mjs';
import { TINTS } from './shore.mjs';

export const CREAM = ramp('#8b6a63 #c5a691 #e6d0b4 #f7e9cf #fff8e8 #ffffff');
const IRON = ramp('#241f33 #45425c #6d6c88 #9d9fb4 #cdd2da #f1f3f6');
export const PAINT = {
  ...TINTS,
  pink: ramp('#5c1d4a #9c2f73 #d94f98 #f47fb4 #fcb0cf #ffdcea'),
  teal: ramp('#12404f #1a6b78 #2c9c9c #58c6b8 #97e3cf #d3f7e7'),
  orange: ramp('#5f2a1a #a3471f #de7026 #f79a3c #fdc26c #ffe5ae'),
  navy: ramp('#171a3f #262d62 #3a458c #5566b5 #8496d8 #c0cdf2'),
  gold: ramp('#5f3a1c #a5692a #dda13a #f7c955 #ffe48d #fff6cd'),
};
const { coral, blue, green, yellow, violet, pink, teal, orange, navy, gold } = PAINT;

const tone = (colors, value) => colors[clamp(Math.round(value), 0, colors.length - 1)];
/** Bille éclairée du haut à gauche. */
export const ball = (colors, base = 2.8, force = 1.7) => (x, y, u, v) => tone(colors, base - (u * 0.62 + v * 0.8) * force);

/** Ampoules allumées, une par point. */
export const bulbs = (image, points, colors = ['#fff6cd', '#ffd45c', '#d9862a']) => {
  for (const [x, y] of points) pixels(image, Math.round(x) - 1, Math.round(y) - 1, ['ab.', 'bbc', '.c.'], { a: colors[0], b: colors[1], c: colors[2] });
  return image;
};
const row = (x0, x1, y, step) => Array.from({ length: Math.floor((x1 - x0) / step) + 1 }, (_, i) => [x0 + i * step, y]);

/** Auvent rayé : la toile descend vers nous, plus large devant, puis retombe en festons. */
export function awning(image, cx, top, half, depth, tint, { stripes = 9, drop = 9, flare = 6, other = CREAM } = {}) {
  return layer(image, (one) =>
    cover(one, cx - half - flare - 1, top, cx + half + flare + 1, top + depth + drop + 1, (x, y) => {
      const t = Math.min(1, (y + 0.5 - top) / depth);
      const u = (x + 0.5 - cx) / (half + flare * t);
      if (Math.abs(u) >= 1) return null;
      const across = ((u + 1) / 2) * stripes;
      const inside = across % 1;
      const colors = Math.floor(across) % 2 ? other : tint;
      const k = y - top - depth;
      if (k < 0) return tone(colors, y === top ? 5 : 4.3 - t * 1.3 - u * 0.45 + (inside < 0.12 ? 0.5 : inside > 0.88 ? -0.7 : 0));
      const low = drop - 4 + 4 * Math.sqrt(1 - (inside * 2 - 1) ** 2);
      if (k > low) return null;
      return colors[k === 0 ? 1 : k > low - 1.6 ? 1 : k < 3 ? 3 : 2];
    }),
  );
}

/** Médaillon doré, cerclé d'ampoules, avec le dessin du stand en son milieu. */
export function medallion(image, cx, cy, tint, draw, r = 14) {
  layer(image, (one) => one.ellipse(cx, cy, r, r, (x, y, u, v) => tone(gold, 2.9 - (u * 0.6 + v * 0.8) * 1.5)));
  image.ellipse(cx, cy, r - 3, r - 3, (x, y, u, v) => (Math.hypot(u, v) > 0.86 ? tint[0] : tone(tint, 2.6 + u * 0.5 + v * 0.8)));
  bulbs(
    image,
    Array.from({ length: 8 }, (_, i) => [cx + Math.cos((i / 8) * TAU + 0.39) * (r - 1.6), cy + Math.sin((i / 8) * TAU + 0.39) * (r - 1.6)]),
    ['#ffffff', '#fff1a8', '#f0a63c'],
  );
  layer(image, (one) => draw(one, cx, cy), tint[0]);
  return image;
}

/** Les dessins des médaillons, centrés sur (cx, cy). */
export const SIGNS = {
  mole: (one, cx, cy) => {
    one.fill(cx - 6, cy - 6, cx + 6, cy + 6, (x, y) => Math.hypot((x - cx) / 5.5, (Math.min(y, cy) - cy) / 6.4) < 1 && y < cy + 5, (x, y, u) => tone(ramp('#5a2c1d #8a4a28 #b56a35 #d68f4f'), 2.4 - u));
    pixels(one, cx - 3, cy - 2, ['k....k', 'k.pp.k', '..pp..'], { k: '#2a1520', p: '#f58f9c' });
    one.rect(cx - 8, cy + 4, 16, 3, '#6d4a2a');
  },
  can: (one, cx, cy) => {
    for (const [x, y] of [
      [cx - 5, cy + 6],
      [cx + 5, cy + 6],
      [cx, cy - 2],
    ])
      cover(one, x - 4, y - 8, x + 4, y, (px, py) => (py === y - 8 || py === y - 1 ? IRON[4] : py === y - 5 || py === y - 4 ? CREAM[4] : tone(coral, 3.4 - (px - x + 4) * 0.25)));
  },
  balloon: (one, cx, cy) => {
    one.ellipse(cx - 3, cy - 1, 4.4, 5.4, ball(yellow));
    one.ellipse(cx + 3.6, cy - 2.6, 4.4, 5.4, ball(pink));
    for (let k = 0; k < 4; k++) one.set(cx - 3 + (k > 1 ? 1 : 0), cy + 5 + k, CREAM[4]).set(cx + 3 - (k > 1 ? 1 : 0), cy + 4 + k, CREAM[4]);
  },
  cup: (one, cx, cy) =>
    cover(one, cx - 7, cy - 7, cx + 8, cy + 8, (x, y) => {
      const half = lerp(4, 6.6, (y - cy + 7) / 14);
      const u = (x + 0.5 - cx) / half;
      if (Math.abs(u) > 1) return null;
      return y > cy + 4 && y < cy + 7 ? tone(gold, 3.4 - u) : tone(coral, 3.2 - u * 1.3);
    }),
  basket: (one, cx, cy) =>
    one.ellipse(cx, cy, 8.4, 8.4, (x, y, u, v) => {
      const seam = Math.abs(u) < 0.08 || Math.abs(v) < 0.08 || Math.abs(Math.abs(u) - 0.62 + v * v * 0.3) < 0.08;
      return seam ? '#6d2c1a' : tone(orange, 3 - u * 0.8 - v * 1.1);
    }),
  quiz: (one, cx, cy) => pixels(one, cx - 5, cy - 8, ['..aaaaa...', '.aaaaaaa..', 'aaa...aaa.', 'aa.....aa.', '......aaa.', '....aaaa..', '...aaa....', '...aa.....', '...aa.....', '..........', '..........', '...aa.....', '...aa.....'], { a: '#fff6cd' }),
};

const LEFT = 18;
/** Stand de foire : quatre poteaux, un auvent, un comptoir peint, et `fill` pour ce qu'il montre. */
function stall({ tint, second = CREAM, sign, fill, wall = navy, counter = 30, stripes = 9, panel = true }) {
  const image = new Raster(136, 130);
  const cx = 68;
  const [L, R, foot] = [LEFT, 136 - LEFT, 126];
  const top = foot - counter;
  // Fond du stand, à l'ombre de la toile.
  cover(image, L, 42, R, foot - 4, (x, y) => tone(wall, 1.5 + valueNoise(x / 5, y / 24, 3) * 0.5 + ((x - L) % 10 === 0 ? -1 : 0)));
  fill?.(image, { L: L + 6, R: R - 6, top: 56, base: top, cx });
  shade(image, L, 42, R, 64, 0.42);
  for (const x of [L - 1, R - 5]) square(image, x, 42, 6, foot - 43);
  // Comptoir : son plateau vu d'en haut, puis sa façade.
  if (panel)
    layer(image, (one) => {
      cover(one, L - 6, top - 1, R + 6, top + 8, (x, y) => (y === top - 1 ? WOOD[6] : y > top + 5 ? WOOD[2] : boards(WOOD, { board: 4, top: top - 1, seed: 5, base: 5 })(x, y)));
      cover(one, L - 2, top + 8, R + 2, foot, (x, y) => {
        const n = Math.floor((x - L + 2) / 8);
        const k = (x - L + 2) % 8;
        if (y === top + 8) return tint[1];
        if (y > foot - 4) return tint[1];
        return tone(tint, 2.9 + (k === 0 ? -1.4 : k === 1 ? 0.7 : 0) + ((n * 7) % 3 === 0 ? 0.3 : 0) - (x > R - 14 ? 0.8 : 0));
      });
      // Fanions le long du comptoir.
      for (let i = 0; i < 9; i++) {
        const x = L + 1 + i * 11.3;
        const colors = [CREAM, gold, second === CREAM ? teal : second][i % 3];
        for (let k = 0; k < 7; k++) cover(one, x + k * 0.7, top + 9 + k, x + 10 - k * 0.7, top + 10 + k, (px) => colors[px < x + 4 ? 4 : 3]);
      }
    });
  awning(image, cx, 16, 52, 28, tint, { stripes, other: second });
  medallion(image, cx, 15, tint === coral ? navy : coral, SIGNS[sign] ?? sign);
  return image;
}

/** Planches de l'étagère, au fond d'un stand. */
const shelf = (image, x0, x1, y) => layer(image, (one) => cover(one, x0, y, x1, y + 4, (x, py) => WOOD[py === y ? 6 : py === y + 1 ? 4 : 2]));
export const tin = (image, x, y, tint, { w = 9, h = 11 } = {}) =>
  layer(image, (one) => {
    cover(one, x, y - h, x + w, y, (px, py) => {
      const u = (px + 0.5 - x) / w - 0.5;
      const k = py - y + h;
      return k < 2 ? IRON[u < 0 ? 5 : 4] : k > h - 2 ? IRON[u < 0 ? 3 : 2] : k > 3 && k < h - 3 && Math.abs(u + 0.06) < 0.24 ? CREAM[4] : tone(tint, 3.5 - u * 2.2);
    });
  });
export const balloon = (image, x, y, colors, r = 6) => {
  layer(image, (one) => {
    one.ellipse(x, y, r, r * 1.18, ball(colors, 3, 1.6));
    one.rect(x - 1.5, y + r * 1.18 - 0.5, 3, 2, colors[2]);
  }, colors[0]);
  return image.set(x - r * 0.45, y - r * 0.55, '#ffffff').set(x - r * 0.45 + 1, y - r * 0.55 - 1, '#ffffff');
};

// ── La boutique ──────────────────────────────────────────────────────────────

/** La boutique : des étagères pleines d'objets, et une étiquette de prix en enseigne. */
const shop = () =>
  stall({
    tint: teal,
    second: CREAM,
    wall: ramp('#3a1f28 #63352a #8d522d #b4753a'),
    sign: (one, cx, cy) => {
      one.polygon([[cx - 8, cy], [cx - 1, cy - 7], [cx + 8, cy - 7], [cx + 8, cy + 2], [cx + 1, cy + 8]], (x, y) => tone(gold, 3.6 - (x + y - cx - cy) * 0.1));
      one.ellipse(cx + 4.4, cy - 3.4, 1.8, 1.8, coral[1]);
      one.rect(cx - 3, cy, 5, 1.4, coral[2]);
    },
    fill: (image, { L, R, base }) => {
      shelf(image, L, R, base - 22);
      shelf(image, L, R, base - 4);
      // En haut : un vase, une boule à neige, une peluche ronde, un coffret.
      layer(image, (one) => one.ellipse(L + 9, base - 28, 5, 6, ball(blue, 3.2)));
      image.ellipse(L + 9, base - 36, 5, 4, LEAF.summer[4]).set(L + 7, base - 38, pink[4]).set(L + 11, base - 36, yellow[4]).set(L + 9, base - 34, coral[4]);
      layer(image, (one) => { one.ellipse(L + 28, base - 31, 7, 7, ball(ramp('#4b72b8 #7faede #b7dbef #dff3fa #ffffff'), 2.4)); one.rect(L + 22, base - 26, 12, 4, WOOD[3]); });
      layer(image, (one) => { for (const s of [-1, 1]) one.ellipse(L + 49 + s * 5, base - 35, 2.6, 5, pink[2]); one.ellipse(L + 49, base - 29, 8, 7, ball(pink, 3.6)); });
      image.set(L + 46, base - 30, INK).set(L + 52, base - 30, INK);
      layer(image, (one) => cover(one, L + 66, base - 34, L + 82, base - 22, (x, y) => (y === base - 29 ? gold[4] : tone(violet, 3.2 - (x - L - 66) * 0.08))));
      // En bas : des coussins, une lampe, un tapis roulé.
      for (const [dx, c] of [[8, yellow], [24, green], [16, coral]]) layer(image, (one) => one.ellipse(L + dx, base - (c === coral ? 14 : 8), 8, 4.6, ball(c, 3.2, 1.2)));
      layer(image, (one) => { one.polygon([[L + 40, base - 9], [L + 44, base - 17], [L + 51, base - 17], [L + 55, base - 9]], '#ffe28a'); one.rect(L + 46, base - 9, 3, 5, WOOD[3]); });
      layer(image, (one) => cover(one, L + 62, base - 13, L + 86, base - 4, (x, y) => (Math.floor((x - L) / 5) % 2 ? tone(coral, 3.4 - (y - base + 13) * 0.2) : tone(CREAM, 4 - (y - base + 13) * 0.2))));
    },
  });

// ── Les stands ───────────────────────────────────────────────────────────────

const cans = () =>
  stall({
    tint: coral,
    sign: 'can',
    wall: teal,
    fill: (image, { L, R, base }) => {
      shelf(image, L, R, base - 8);
      const tints = [coral, yellow, blue, green];
      for (const [n, count] of [
        [0, 4],
        [1, 3],
        [2, 2],
      ])
        for (let i = 0; i < count; i++) tin(image, 48 + n * 5.5 + i * 11, base - 8 - n * 11, tints[(i + n) % 4]);
    },
  });

const balloons = () =>
  stall({
    tint: teal,
    sign: 'balloon',
    wall: violet,
    fill: (image, { L, base }) => {
      const tints = [coral, yellow, blue, green, pink];
      for (let j = 0; j < 3; j++) for (let i = 0; i < 6 + (j % 2); i++) balloon(image, L + 8 + i * 14 - (j % 2) * 5, base - 34 + j * 14, tints[(i * 2 + j * 3) % 5]);
    },
  });

const cups = () =>
  stall({
    tint: violet,
    second: ramp('#6d4a12 #a5692a #dda13a #f7c955 #ffe48d #fff6cd'),
    sign: 'cup',
    wall: navy,
    fill: (image, { L, R, base }) => {
      const next = random(8);
      for (let i = 0; i < 26; i++) image.set(L + next() * (R - L), 60 + next() * 30, next() < 0.5 ? '#ffe48d' : '#c0cdf2');
      for (const x of [41, 68, 95])
        layer(image, (one) =>
          cover(one, x - 13, base - 25, x + 13, base + 3, (px, py) => {
            const t = (py - base + 25) / 27;
            const u = (px + 0.5 - x) / lerp(7, 11.4, t);
            if (Math.abs(u) > 1) return null;
            return t < 0.12 ? coral[4] : t > 0.7 && t < 0.86 ? tone(gold, 3.6 - u) : tone(coral, 3.1 - u * 1.4);
          }),
        );
    },
  });

const hoops = () =>
  stall({
    tint: orange,
    sign: 'basket',
    wall: navy,
    fill: (image, { base }) => {
      for (const x of [42, 94]) {
        layer(image, (one) => cover(one, x - 13, 54, x + 14, 73, (px, py) => (px < x - 11 || px > x + 11 || py < 56 || py > 70 ? coral[3] : Math.abs(px - x) < 6 && py > 62 && (Math.abs(px - x) > 4 || py < 64) ? coral[2] : CREAM[py < 60 ? 5 : 4])));
        for (let i = -6; i <= 6; i++) for (let k = 0; k < 10; k++) if ((i + k) % 3 === 0 || (i - k) % 3 === 0) if (Math.abs(i) < 7 - k * 0.3) image.set(x + i, 73 + k, CREAM[4]);
        layer(image, (one) => one.fill(x - 8, 70, x + 8, 76, (px, py) => Math.abs(Math.hypot((px - x) / 7, (py - 73) / 2.6) - 1) < 0.3, orange[3]), orange[0]);
      }
      for (const x of [58, 68, 78]) layer(image, (one) => SIGNS.basket(one, x, base - 6), orange[0]);
    },
  });

/** La silhouette du drap : un petit Pokémon à grandes oreilles. */
const EARS = ['.kk..............kk.....', '.kkk............kkk.....', '.kkkk..........kkkk..kkk', '..kkk..........kkk..kkkk', '..kkkk........kkkk.kkkkk', '...kkkkkkkkkkkkkk..kkkkk', '....kkkkkkkkkkkk....kkkk', '...kkkkkkkkkkkkkk..kkkk.', '..kkkkkkkkkkkkkkkk.kkk..', '..kkkkkkkkkkkkkkkk.kkkk.', '..kkkkkkkkkkkkkkkk..kkkk', '..kkkkkkkkkkkkkkkk.kkkk.', '...kkkkkkkkkkkkkk.kkkk..', '....kkkkkkkkkkkk..kkk...', '...kkkkkkkkkkkkkkkkk....', '..kkkkkkkkkkkkkkkkk.....', '..kkkkkkkkkkkkkkkkk.....', '.kk.kkkkkkkkkkkk.kk.....', '....kkkkkkkkkkkk........', '....kkkkkkkkkkkk........', '...kkkkk....kkkkk.......'];
const theatre = () =>
  stall({
    tint: pink,
    sign: 'quiz',
    wall: coral,
    counter: 22,
    fill: (image, { base, cx }) => {
      layer(image, (one) => cover(one, cx - 33, 54, cx + 34, base + 2, (x, y) => (Math.hypot((x - cx) / 29, (y - 80) / 23) < 1 ? CREAM[5] : CREAM[x < cx ? 3 : 2])));
      pixels(image, cx - 11, 72, EARS, { k: '#3b2742' });
      for (const side of [-1, 1])
        layer(image, (one) =>
          cover(one, side < 0 ? 24 : cx + 21, 50, side < 0 ? cx - 20 : 113, base + 2, (x, y) => {
            const far = Math.abs(x + 0.5 - cx);
            const hang = 29 + Math.sin(((y - 50) / (base - 50)) * Math.PI * 0.9) * -4 + (y > base - 12 ? 5 : 0);
            return far < hang - 2 ? null : tone(coral, 2.6 + Math.sin(far * 0.95) * 1.2 - (y > base - 2 ? 1 : 0));
          }),
        );
    },
  });

/** Stand du marteau : sa façade est la pelouse à trous, vue d'en haut. */
const whack = () => {
  const image = stall({ tint: green, second: gold, sign: 'mole', wall: blue, panel: false });
  const [L, R] = [12, 124];
  layer(image, (one) => {
    cover(one, L, 66, R, 112, (x, y) => {
      const blade = (x * 7 + y * 13) % 23 === 0;
      return y === 66 || x === L ? LEAF.summer[5] : mix(LEAF.summer[4], LEAF.summer[Math.floor((x - L) / 14) % 2 ? 5 : 3], blade ? 0.75 : 0.25);
    });
    cover(one, L, 112, R, 126, (x, y) => (y === 112 ? LEAF.summer[2] : tone(orange, 3.1 - (y - 112) * 0.13 + ((x - L) % 16 < 2 ? -0.9 : 0))));
  });
  for (const [x, y, up] of [
    [36, 82, 1],
    [68, 82, 0],
    [100, 82, 1],
    [52, 102, 0],
    [84, 102, 1],
  ]) {
    image.ellipse(x, y, 11, 5.4, (px, py, u, v) => (v < -0.3 ? '#2a1a14' : '#4a2f20'));
    if (!up) continue;
    layer(image, (one) => one.fill(x - 8, y - 14, x + 8, y + 1, (px, py) => Math.hypot((px - x) / 7, (Math.min(py, y - 6) - y + 6) / 8) < 1, (px, py, u) => tone(ramp('#5a2c1d #8a4a28 #b56a35 #d68f4f'), 2.4 - u)));
    pixels(image, x - 3, y - 9, ['k....k', 'k.pp.k', '..pp..'], { k: '#2a1520', p: '#f58f9c' });
  }
  bulbs(image, row(L + 6, R - 6, 119, 12));
  // Le maillet, posé contre le stand.
  layer(image, (one) => {
    for (let k = 0; k < 24; k++) one.rect(116 + k * 0.32, 122 - k, 3, 2, WOOD[k % 7 === 0 ? 3 : 5]);
    cover(one, 112, 84, 134, 98, (x, y) => (x < 114 || x > 131 ? CREAM[4] : tone(yellow, 3.6 - (y - 84) * 0.14)));
  });
  return image;
};

/** Borne d'arcade : une vitrine sur un coffre, sous une enseigne lumineuse. */
function cabinet({ tint, second, glass, front, sign, w = 74 }) {
  const image = new Raster(w + 12, 128);
  const cx = (w + 12) / 2;
  const [L, R, foot] = [cx - w / 2, cx + w / 2, 124];
  layer(image, (one) => {
    // Dessus, vitrine, tablette, coffre.
    cover(one, L + 2, 22, R - 2, 32, (x, y) => tone(tint, 4.3 - (y - 22) * 0.12));
    cover(one, L, 32, R, 88, (x, y) => tone(tint, x < L + 3 ? 4 : x > R - 5 ? 1.6 : 3));
    cover(one, L - 3, 86, R + 3, 98, (x, y) => (y > 95 ? second[1] : tone(second, 4.4 - (y - 86) * 0.12)));
    cover(one, L, 98, R, foot, (x, y) => (y > foot - 4 ? tint[0] : tone(tint, (x < L + 3 ? 3.8 : x > R - 6 ? 1.5 : 2.6) - (y < 101 ? 1 : 0))));
  });
  const pane = [L + 5, 36, R - 6, 84];
  cover(image, pane[0] - 1, pane[1] - 1, pane[2] + 1, pane[3] + 1, () => INK);
  const inside = new Raster(image.width, image.height);
  glass(inside, pane, cx);
  cover(image, ...pane, (x, y) => (inside.opaque(x, y) ? inside.get(x, y) : null));
  // Reflet de la vitre.
  cover(image, ...pane, (x, y) => ([0, 1, 2, 6, 7].includes(x - pane[0] + y - pane[1] - 22) ? mix(image.get(x, y), '#ffffff', 0.4) : null));
  front?.(image, { L, R, cx, foot });
  // Enseigne.
  layer(image, (one) => one.fill(L + 6, 2, R - 6, 26, (x, y) => ((x - cx) / (w / 2 - 6)) ** 4 + ((y - 14) / 12) ** 4 < 1, (x, y, u, v) => tone(second, 2.8 - v * 0.9)));
  layer(image, (one) => sign(one, cx, 14), second[0]);
  bulbs(image, [...row(L + 12, R - 11, 4, 10), ...row(L + 12, R - 11, 23, 10)]);
  return image;
}

/** Petites peluches rondes : la couleur, les oreilles, deux yeux. */
const plush = (image, x, y, colors, ears = 'round', r = 6) => {
  layer(image, (one) => {
    if (ears === 'round') for (const s of [-1, 1]) one.ellipse(x + s * r * 0.7, y - r * 0.8, r * 0.4, r * 0.4, colors[2]);
    if (ears === 'long') for (const s of [-1, 1]) one.stroke([x + s * r * 0.4, y - r * 0.5], [x + s * r * 0.6, y - r * 1.2], [x + s * r * 0.9, y - r * 1.7], 1.6, 1, colors[3]);
    one.ellipse(x, y, r, r * 0.92, ball(colors, 3, 1.3));
  }, colors[0]);
  return image.set(x - 3, y - 1, INK).set(x + 2, y - 1, INK).set(x - 1, y + 1, colors[0]);
};
const claw = () =>
  cabinet({
    tint: pink,
    second: teal,
    sign: (one, cx, cy) => pixels(one, cx - 6, cy - 6, ['.....aa.....', '.....aa.....', '....aaaa....', '..aaaaaaaa..', '.aa..aa..aa.', 'aa...aa...aa', 'aa...aa...aa', '.a...aa...a.', '..a..aa..a..', '.....aa.....'], { a: '#ffffff' }),
    glass: (image, [x0, y0, x1, y1], cx) => {
      cover(image, x0, y0, x1, y1, (x, y) => tone(blue, 2 + (y - y0) / 24));
      cover(image, x0, y0 + 3, x1, y0 + 6, (x, y) => IRON[y === y0 + 3 ? 5 : 2]);
      for (let k = 0; k < 12; k++) image.set(cx + 6, y0 + 6 + k, IRON[4]).set(cx + 7, y0 + 6 + k, IRON[2]);
      layer(image, (one) => pixels(one, cx, y0 + 17, ['....aaaaaa....', '...abbbbbbc...', '..aa..bb..cc..', '.aa...bb...cc.', '.a....bb....c.', '.aa........cc.'], { a: IRON[5], b: IRON[4], c: IRON[2] }));
      const tints = [yellow, coral, green, violet, blue, pink, orange];
      const kinds = ['long', 'round', 'none'];
      for (let j = 0; j < 2; j++) for (let i = 0; i < 6; i++) plush(image, x0 + 5 + i * 11 + (j % 2) * 4, y1 - 12 + j * 9, tints[(i * 3 + j * 2) % 7], kinds[(i + j) % 3]);
    },
    front: (image, { L, cx, foot }) => {
      // Manette, bouton, trappe.
      layer(image, (one) => one.rect(L + 14, 82, 3, 9, IRON[4]).ellipse(L + 15.5, 81, 4, 4, ball(coral)));
      layer(image, (one) => one.ellipse(cx + 17, 91, 5, 3, ball(yellow, 3.6)));
      layer(image, (one) => cover(one, cx - 13, 104, cx + 13, foot - 5, (x, y) => (y < 107 ? CREAM[4] : mix(pink[0], '#160a1c', 0.5))));
    },
  });
const pusher = () =>
  cabinet({
    tint: navy,
    second: gold,
    sign: (one, cx, cy) => one.ellipse(cx, cy, 7, 7, (x, y, u, v) => (Math.hypot(u, v) > 0.72 ? gold[4] : Math.abs(u) < 0.2 ? gold[5] : gold[2])),
    glass: (image, [x0, y0, x1, y1]) => {
      cover(image, x0, y0, x1, y1, (x, y) => tone(violet, 1.6 + (y - y0) / 40));
      cover(image, x0, y0 + 10, x1, y0 + 20, (x, y) => tone(IRON, 4.6 - (y - y0 - 10) * 0.12));
      cover(image, x0, y0 + 20, x1, y0 + 24, () => IRON[1]);
      const next = random(4);
      const pile = Array.from({ length: 74 }, () => [x0 + next() * (x1 - x0), y0 + 25 + next() ** 0.7 * 22]).sort((a, b) => a[1] - b[1]);
      for (const [x, y] of pile) {
        image.ellipse(x, y + 1.5, 4.4, 3, gold[1]);
        image.ellipse(x, y, 4.4, 3, (px, py, u, v) => tone(gold, 3.4 - u - v));
      }
    },
    front: (image, { cx, foot }) => {
      layer(image, (one) => cover(one, cx - 20, 103, cx + 20, foot - 6, (x, y) => (y < 105 ? gold[4] : '#1b1230')));
      for (let i = 0; i < 7; i++) image.ellipse(cx - 14 + i * 4.6, foot - 8 - (i % 2) * 2, 4, 2.6, (x, y, u, v) => tone(gold, 3.4 - u - v));
      layer(image, (one) => one.rect(cx + 18, 89, 7, 3, IRON[4]));
    },
  });

const pinball = () => {
  const image = new Raster(84, 128);
  const cx = 42;
  // Table inclinée : elle monte vers le fond.
  layer(image, (one) => {
    cover(one, cx - 30, 36, cx + 30, 108, (x, y) => {
      const half = lerp(24, 30, (y - 36) / 72);
      const u = Math.abs(x + 0.5 - cx);
      if (u > half) return null;
      return u > half - 3 ? IRON[x < cx ? 5 : 2] : tone(navy, 2.2 + valueNoise(x / 6, y / 6, 4) * 0.7);
    });
    cover(one, cx - 30, 108, cx + 30, 120, (x, y) => tone(coral, 3.6 - (y - 108) * 0.14));
  });
  for (const s of [-1, 1]) layer(image, (one) => cover(one, cx + s * 24 - 3, 118, cx + s * 24 + 3, 126, (x) => IRON[x < cx + s * 24 ? 4 : 2]));
  for (const [x, y, c] of [
    [32, 58, coral],
    [53, 56, yellow],
    [42, 70, green],
  ])
    layer(image, (one) => {
      one.ellipse(x, y + 2, 7, 5, c[1]);
      one.ellipse(x, y, 7, 5, (px, py, u, v) => (Math.hypot(u, v) > 0.6 ? c[3] : CREAM[4]));
    });
  for (const s of [-1, 1]) {
    layer(image, (one) => one.polygon([[cx + s * 20, 78], [cx + s * 20, 90], [cx + s * 13, 94]], pink[3]));
    layer(image, (one) => one.stroke([cx + s * 16, 98], [cx + s * 11, 100], [cx + s * 5, 103], 2.6, 1.4, yellow[4]));
  }
  layer(image, (one) => one.ellipse(50, 84, 3.4, 3.4, (x, y, u, v) => (Math.abs(v) < 0.2 ? INK : v < 0 ? coral[3] : CREAM[4])));
  // Fronton : une Poké Ball et des ampoules.
  layer(image, (one) => cover(one, cx - 28, 4, cx + 28, 38, (x, y) => (y < 7 || x < cx - 25 || x > cx + 24 ? gold[y < 7 ? 5 : 3] : tone(violet, 3 - (y - 7) * 0.05))));
  layer(image, (one) => one.ellipse(cx, 20, 10, 10, (x, y, u, v) => (Math.abs(v) < 0.13 && Math.hypot(u, v) > 0.3 ? INK : Math.hypot(u, v) < 0.22 ? '#ffffff' : Math.hypot(u, v) < 0.36 ? INK : v < 0 ? tone(coral, 3.2 - u - v * 0.6) : tone(CREAM, 4.6 - u))));
  bulbs(image, [...row(cx - 23, cx + 22, 10, 9), ...row(cx - 23, cx + 22, 33, 9)]);
  return image;
};

/** Piste d'autos tamponneuses : un plancher sombre, son garde-fou, et trois autos. */
export function car(image, x, y, tint, { face = 0 } = {}) {
  image.ellipse(x + 4, y + 8, 20, 10, '#151833aa');
  layer(image, (one) => {
    for (let k = 5; k >= 0; k--) one.ellipse(x, y + k, 19, 11.6, (px, py, u, v) => tone(IRON, k > 0 ? 1.4 - u : 3 - u - v));
    for (let k = 5; k >= 0; k--) one.ellipse(x, y - k * 1.1, 15.6 - k * 0.3, 9 - k * 0.2, (px, py, u, v) => tone(tint, k < 5 ? 2.2 - u * 1.3 : 3.5 - u * 0.7 - v));
    one.ellipse(x - face * 1.5, y - 6, 9, 5, tint[0]);
    one.ellipse(x - face * 9, y - 8, 4.4, 6, (px, py, u, v) => tone(tint, 3.8 - u - v));
    one.ellipse(x + face * 3, y - 7, 2.6, 2, IRON[4]);
  });
  for (const dy of [-4, 1]) pixels(image, Math.round(x + face * 14) - 1, y + dy, ['ab', 'bc'], { a: '#ffffff', b: '#ffe48d', c: '#f0a63c' });
  return image;
}
const bumper = () => {
  const image = new Raster(236, 172);
  const [L, R, back, front] = [10, 226, 44, 146];
  const rail = (y, h) =>
    layer(image, (one) =>
      cover(one, L - 4, y, R + 4, y + h, (x, py) => {
        const k = py - y;
        if (k < 3) return k === 0 ? '#ffffff' : CREAM[3];
        if (k > h - 3) return INK;
        return (Math.floor((x + py) / 10) % 2 ? yellow : navy)[x > R - 20 ? 2 : 3];
      }),
    );
  rail(back - 14, 18);
  layer(image, (one) =>
    cover(one, L, back, R, front, (x, y) => {
      const [i, j] = [Math.floor((x - L) / 24), Math.floor((y - back) / 17)];
      const seam = (x - L) % 24 === 0 || (y - back) % 17 === 0;
      return seam ? '#2b3158' : mix(navy[(i + j) % 2 ? 2 : 1], navy[3], (y - back) / 420 + ((x - L) % 24 < 2 || (y - back) % 17 < 2 ? 0.25 : 0));
    }),
  );
  // Une étoile peinte au milieu du plancher.
  image.fill(80, 60, 156, 132, (x, y) => {
    const [dx, dy] = [(x - 118) / 34, (y - 95) / 24];
    const turn = (((Math.atan2(dx, -dy) / TAU) * 5 + 5) % 1) - 0.5;
    return Math.hypot(dx, dy) < 0.5 / Math.max(0.3, 1 - Math.abs(turn) * 1.1 + 0.02) * (0.62 + Math.abs(turn));
  }, (x, y) => mix(image.get(x, y), '#8496d8', 0.35));
  shade(image, L, back, R, back + 7, 0.4);
  shade(image, L, back, L + 6, front, 0.25);
  car(image, 180, 74, green, { face: -1 });
  car(image, 54, 86, coral, { face: 1 });
  car(image, 126, 118, yellow, { face: 1 });
  for (const x of [L - 5, R - 3]) cover(image, x, back, x + 8, front, (px, y) => (px === x || px === x + 7 ? INK : px === x + 1 ? '#ffffff' : (Math.floor(y / 10) % 2 ? yellow : navy)[3]));
  rail(front - 4, 22);
  for (const [x, y, h] of [
    [L - 8, 6, 44],
    [R - 2, 6, 44],
    [L - 8, 98, 70],
    [R - 2, 98, 70],
  ])
    square(image, x, y, 10, h, [coral[0], coral[1], coral[1], coral[2], coral[3], coral[4], coral[5]]);
  // Guirlandes d'ampoules entre les poteaux.
  const swag = (x0, x1, y, deep) => {
    for (let i = 0; i <= 200; i++) {
      const t = i / 200;
      image.set(lerp(x0, x1, t), y + Math.sin(t * Math.PI) * deep, INK);
    }
    bulbs(image, Array.from({ length: 13 }, (_, i) => [lerp(x0, x1, (i + 0.5) / 13), y + Math.sin(((i + 0.5) / 13) * Math.PI) * deep + 2]));
  };
  swag(L + 2, R - 2, 12, 10);
  return image;
};

const striker = () => {
  const image = new Raster(84, 214);
  const cx = 42;
  // Socle de bois, et la cible où tombe le marteau.
  layer(image, (one) => {
    cover(one, 6, 172, 78, 192, (x, y) => boards(WOOD, { board: 5, top: 172, seed: 3, base: 5 })(x, y));
    cover(one, 6, 192, 78, 208, (x, y) => tone(coral, 3 - (y - 192) * 0.08 + ((x - 6) % 12 < 1 ? -1 : 0)));
  });
  // Tour : une réglette graduée entre deux montants.
  layer(image, (one) => {
    cover(one, cx - 15, 34, cx + 15, 176, (x, y) => (x < cx - 10 || x > cx + 9 ? tone(coral, x < cx - 13 ? 4 : x > cx + 12 ? 1.6 : 3) : null));
    cover(one, cx - 10, 34, cx + 10, 176, (x, y) => {
      const k = Math.floor((y - 34) / 24);
      const colors = [pink, orange, yellow, green, teal, blue][clamp(k, 0, 5)];
      return (y - 34) % 24 === 23 ? CREAM[4] : (y - 34) % 6 === 0 && Math.abs(x - cx) > 5 ? CREAM[5] : Math.abs(x + 0.5 - cx) < 2.5 ? IRON[x < cx ? 1 : 0] : tone(colors, x < cx ? 3.4 : 2.7);
    });
  });
  layer(image, (one) => one.rect(cx - 5, 160, 10, 6, IRON[4]));
  // La cloche, sous une étoile.
  layer(image, (one) => cover(one, cx - 13, 14, cx + 13, 36, (x, y) => {
    const t = (y - 14) / 21;
    const u = (x + 0.5 - cx) / lerp(5, 12.4, t ** 1.6);
    return Math.abs(u) > 1 ? null : t > 0.84 ? gold[u < 0 ? 4 : 2] : tone(gold, 3.5 - u * 1.5);
  }));
  layer(image, (one) => one.ellipse(cx, 11, 8, 8, (x, y) => {
    const [dx, dy] = [x + 0.5 - cx, y + 0.5 - 11];
    const turn = Math.abs((((Math.atan2(dx, -dy) / TAU) * 5 + 5) % 1) - 0.5);
    return Math.hypot(dx, dy) < 3.4 + turn * 9 ? (dx + dy < 0 ? yellow[5] : yellow[3]) : null;
  }));
  // Patin de frappe et marteau.
  layer(image, (one) => {
    one.ellipse(cx, 185, 11, 5, coral[1]);
    one.ellipse(cx, 182, 11, 5, (x, y, u, v) => (Math.hypot(u, v) < 0.5 ? CREAM[4] : coral[3]));
  });
  layer(image, (one) => {
    for (let k = 0; k < 30; k++) one.rect(70 - k * 0.1, 200 - k, 3, 2, WOOD[5]);
    cover(one, 59, 158, 80, 172, (x, y) => (x < 62 || x > 76 ? IRON[3] : tone(WOOD, 5 - (y - 158) * 0.2)));
  });
  return image;
};

// ── La grande roue et le manège ──────────────────────────────────────────────

const WHEEL = { width: 212, height: 236, cx: 106, cy: 100, r: 82, cars: 12, frames: 8 };
const wheel = () =>
  sheet(WHEEL.width, WHEEL.height, WHEEL.frames, 1, (image, frame) => {
    const { cx, cy, r, cars } = WHEEL;
    const turn = (frame / WHEEL.frames) * (TAU / cars);
    const at = (i, radius) => [cx + Math.cos((i / cars) * TAU + turn) * radius, cy + Math.sin((i / cars) * TAU + turn) * radius];
    const hoop = (radius, dx, colors, thick = 1.6) => {
      layer(image, (one) => {
        const steps = Math.ceil(radius * 7);
        for (let i = 0; i < steps; i++) {
          const a = (i / steps) * TAU;
          one.ellipse(cx + dx + Math.cos(a) * radius, cy + dx * -0.6 + Math.sin(a) * radius, thick, thick, tone(colors, 3 - Math.sin(a) * 0.8 - Math.cos(a) * 0.6));
        }
      });
    };
    const beam = (x0, y0, x1, y1, colors, thick = 1) => {
      const steps = Math.ceil(Math.hypot(x1 - x0, y1 - y0));
      for (let i = 0; i <= steps; i++) image.rect(lerp(x0, x1, i / steps) - thick / 2, lerp(y0, y1, i / steps) - thick / 2, thick, thick, colors);
    };
    // Pieds arrière, jante du fond, puis celle de devant.
    for (const s of [-1, 1]) layer(image, (one) => one.stroke([cx + 6, cy - 4], [cx + 6 + s * 22, cy + 60], [cx + 6 + s * 44, 206], 3, 3.6, navy[2]));
    hoop(r, 7, violet, 1.4);
    for (let i = 0; i < cars; i++) {
      const [x, y] = at(i, r);
      beam(cx + 7, cy - 4, x + 7, y - 4, violet[2]);
    }
    for (let i = 0; i < cars; i++) {
      const [x, y] = at(i, r);
      beam(x, y, x + 7, y - 4, IRON[2], 2);
    }
    hoop(r, 0, coral);
    hoop(r * 0.62, 0, gold, 1.1);
    for (let i = 0; i < cars; i++) {
      const [x, y] = at(i, r);
      beam(cx, cy, x, y, CREAM[3], 2);
      beam(cx + 1, cy + 1, x + 1, y + 1, CREAM[1], 1);
    }
    bulbs(image, Array.from({ length: cars * 2 }, (_, i) => [cx + Math.cos(((i + 0.5) / (cars * 2)) * TAU + turn) * r, cy + Math.sin(((i + 0.5) / (cars * 2)) * TAU + turn) * r]), (frame % 2 ? ['#ffffff', '#fff1a8', '#f0a63c'] : ['#fff6cd', '#ffd45c', '#d9862a']));
    // Nacelles : elles pendent toujours droites.
    const tints = [coral, blue, yellow, green, pink, violet];
    Array.from({ length: cars }, (_, i) => [...at(i, r), tints[i % 6]])
      .sort((a, b) => a[1] - b[1])
      .forEach(([x, y, tint]) =>
        layer(image, (one) => {
          one.rect(x - 0.5, y, 1.5, 6, IRON[3]);
          cover(one, x - 10, y + 5, x + 10, y + 13, (px, py) => {
            const u = (px + 0.5 - x) / 9.5;
            const v = (py + 0.5 - y - 12.5) / 7.5;
            if (u * u + v * v > 1) return null;
            return (Math.floor((u + 1) * 2.5) % 2 ? CREAM : tint)[clamp(Math.round(4 - u - v * 0.3 - 0.6), 1, 5)];
          });
          cover(one, x - 7, y + 13, x + 7, y + 17, (px) => ([x - 7, x + 6].some((e) => Math.abs(px - Math.floor(e)) < 1) ? tint[3] : '#3b2742'));
          cover(one, x - 8, y + 17, x + 8, y + 24, (px, py) => {
            const u = (px + 0.5 - x) / 8;
            return py > y + 21 && Math.abs(u) > 0.8 ? null : tone(tint, 3.4 - u * 1.1 - (py - y - 17) * 0.16);
          });
        }),
      );
    // Moyeu et pieds de devant.
    for (const s of [-1, 1]) layer(image, (one) => one.stroke([cx, cy], [cx + s * 28, cy + 62], [cx + s * 54, 214], 3.6, 4.6, (x, y, u) => tone(blue, 3.2 - u * 2)));
    layer(image, (one) => cover(one, cx - 36, 172, cx + 36, 177, (x, y) => blue[y === 172 ? 4 : 2]));
    layer(image, (one) => one.ellipse(cx, cy, 13, 13, (x, y, u, v) => (Math.hypot(u, v) > 0.78 ? tone(gold, 3 - u - v) : tone(coral, 3 - u * 0.8 - v))));
    layer(image, (one) => one.ellipse(cx, cy, 8, 8, (x, y) => {
      const [dx, dy] = [x + 0.5 - cx, y + 0.5 - cy];
      const k = Math.abs((((Math.atan2(dx, -dy) / TAU) * 5 + 5) % 1) - 0.5);
      return Math.hypot(dx, dy) < 3 + k * 9 ? yellow[dx + dy < 0 ? 5 : 3] : null;
    }), coral[1]);
    // Quai d'embarquement.
    layer(image, (one) => {
      cover(one, 26, 208, 186, 222, (x, y) => boards(WOOD, { board: 5, top: 208, seed: 6, base: 5 })(x, y));
      cover(one, 26, 222, 186, 232, (x, y) => tone(violet, 3 - (y - 222) * 0.12 + ((x - 26) % 14 < 1 ? -1 : 0)));
    });
    bulbs(image, row(34, 180, 227, 12));
  });

const PONY = ['...............b.b...', '..............bbaa...', '.............bbaaaa..', '............bbaakaaa.', '...........bbbaaaaaaa', '..........bbbaaaaa.aa', '..b......bbaaaaaa....', '.bbb.aaaaabaaaaa.....', 'bbbbaassssssaaaaa....', 'bbb.aassssssaaaaa....', 'bb..aaassssaaaaaa....', '.b..aaaagggaaaaaaa...', '....aaaaaaaaaa.aaaa..', '...aaaa......aaa.aah.', '..aaaa........aaa.h..', '..aa..........aaa....', '.hh.............aa...', '................hh...'];
const merry = () =>
  sheet(176, 172, 8, 1, (image, frame) => {
    const cx = 88;
    const floor = 128;
    const [rx, ry] = [74, 26];
    const turn = frame / 8;
    layer(image, (one) => {
      cover(one, cx - rx - 6, floor - ry - 2, cx + rx + 6, floor + ry + 16, (x, y) => {
        const u = (x + 0.5 - cx) / (rx + 4);
        if (Math.abs(u) > 1) return null;
        const edge = Math.sqrt(1 - u * u) * (ry + 2);
        if (y < floor - edge) return null;
        if (y <= floor + edge) return tone(WOOD, 4.8 - (Math.floor(Math.atan2((y - floor) / ry, u) * 7 + 40 + turn * 5.5) % 2) * 0.8);
        const k = y - floor - edge;
        if (k > 12) return null;
        return k < 2 ? gold[4] : k > 10 ? coral[1] : tone(Math.floor((Math.asin(u) + 2) * 6) % 2 ? CREAM : coral, 3.4 - u);
      });
    });
    const poles = Array.from({ length: 8 }, (_, i) => {
      const a = ((i - turn) / 8) * TAU;
      return { x: cx + Math.cos(a) * 58, y: floor + Math.sin(a) * 19, i, front: Math.sin(a), hop: Math.sin((i * 0.5 + turn) * TAU) * 4 };
    }).sort((a, b) => a.y - b.y);
    const rider = ({ x, y, i, front, hop }) => {
      const tint = [coral, blue, yellow, green, pink, violet, orange, teal][i];
      cover(image, x - 1, 52, x + 1, y, (px) => gold[px < x - 0.5 ? 4 : 2]);
      const coat = front < 0 ? CREAM[2] : CREAM[4];
      layer(image, (one) => pixels(one, Math.round(x - 11), Math.round(y - 27 + hop), PONY, { a: coat, b: tint[front < 0 ? 2 : 3], s: gold[front < 0 ? 2 : 3], g: gold[1], h: IRON[2], k: INK }, front < 0));
    };
    poles.filter(({ front }) => front <= 0).forEach(rider);
    // Le mât, avec ses miroirs.
    layer(image, (one) => cover(one, cx - 15, 48, cx + 15, floor + 4, (x, y) => {
      const u = (x + 0.5 - cx) / 15;
      const low = floor + Math.sqrt(1 - u * u) * 4;
      if (y > low) return null;
      const panel = Math.floor((Math.asin(u) / Math.PI + 1) * 6 + turn * 6) % 2;
      return (y - 48) % 26 < 3 ? gold[4] : tone(panel ? blue : CREAM, 3.6 - u * 1.4);
    }));
    poles.filter(({ front }) => front > 0).forEach(rider);
    // Le toit, une toile qui rayonne autour de sa pointe.
    layer(image, (one) => cover(one, 4, 4, 172, 76, (x, y) => {
      const [u, v] = [(x + 0.5 - cx) / 80, (y + 0.5 - 40) / 26];
      const around = Math.atan2(v, u);
      const share = ((around / TAU + 1 + turn / 8) * 16) % 2;
      const scallop = 1 + Math.abs(Math.sin((around + turn * TAU / 8) * 8)) * 0.035;
      const hem = Math.hypot(u, v);
      const low = Math.hypot(u, (y + 0.5 - 50) / 26);
      if (hem > 1 && (v < 0 || low > scallop)) return null;
      const colors = share < 1 ? coral : CREAM;
      if (hem > 1) return tone(colors, 2.2);
      const lean = v + 0.6 * (1 - hem);
      const wedge = (((Math.atan2(lean, u) / TAU + 1 + turn / 8) * 16) % 2) < 1 ? coral : CREAM;
      return tone(wedge, 3.5 - u * 0.8 - lean * 0.5 - (hem > 0.95 ? 1 : 0));
    }));
    bulbs(image, Array.from({ length: 13 }, (_, i) => {
      const a = ((i + 0.5) / 13) * Math.PI;
      return [cx + Math.cos(a) * 77, 44 + Math.sin(a) * 25];
    }), frame % 2 ? ['#ffffff', '#fff1a8', '#f0a63c'] : ['#fff6cd', '#ffd45c', '#d9862a']);
    layer(image, (one) => one.ellipse(cx, 16, 6, 5, ball(gold, 3.2)).ellipse(cx, 8, 3.4, 3.4, ball(coral, 3.2)));
  });

// ── L'ambiance ───────────────────────────────────────────────────────────────

/** Lettres de cinq pixels de haut, doublées à la pose. */
const LETTERS = { F: ['aaa', 'a..', 'aa.', 'a..', 'a..'], 'Ê': ['aaa', 'a..', 'aa.', 'a..', 'aaa'], T: ['aaa', '.a.', '.a.', '.a.', '.a.'], E: ['aaa', 'a..', 'aa.', 'a..', 'aaa'] };
const arch = () => {
  const image = new Raster(196, 150);
  const cx = 98;
  for (const x of [12, 170]) {
    layer(image, (one) => {
      cover(one, x, 44, x + 14, 146, (px, y) => {
        const band = Math.floor((y + (px - x) * 0.7) / 12) % 2;
        return tone(band ? CREAM : coral, 3.7 - (px - x) * 0.17);
      });
      cover(one, x - 3, 136, x + 17, 147, (px, y) => (y < 140 ? gold[4] : tone(gold, 2.6 - (px - x) * 0.05)));
    });
    layer(image, (one) => one.ellipse(x + 7, 40, 9, 8, ball(gold, 3)));
  }
  // Le bandeau en arc.
  layer(image, (one) =>
    cover(one, 10, 2, 186, 66, (x, y) => {
      const u = (x + 0.5 - cx) / 88;
      if (Math.abs(u) > 1) return null;
      const top = 6 + u * u * 24;
      const k = y - top;
      if (k < 0 || k > 32) return null;
      return k < 3 || k > 29 ? gold[k < 3 ? 5 : 2] : tone(coral, 3.4 - k * 0.05 - u * 0.4);
    }),
  );
  [...'FÊTE'].forEach((letter, i) => {
    const x = cx - 38 + i * 20;
    const y = Math.round(18 + ((x + 7 - cx) / 88) ** 2 * 24);
    layer(image, (one) => {
      LETTERS[letter].forEach((line, dy) => [...line].forEach((mark, dx) => mark === 'a' && one.rect(x + dx * 4, y + dy * 3, 4, 3, CREAM[dy < 2 ? 5 : 4])));
      if (letter === 'Ê') pixels(one, x + 2, y - 6, ['...aa...', '..aaaa..', '.aa..aa.'], { a: CREAM[5] });
    }, coral[0]);
  });
  bulbs(image, Array.from({ length: 16 }, (_, i) => {
    const u = -0.94 + (i / 15) * 1.88;
    return [cx + u * 88, 7.5 + u * u * 24];
  }));
  bulbs(image, Array.from({ length: 16 }, (_, i) => {
    const u = -0.94 + (i / 15) * 1.88;
    return [cx + u * 88, 37 + u * u * 24];
  }));
  return image;
};

/** Mât de fête : une guirlande de fanions et d'ampoules part vers le mât suivant. */
const garland = () => {
  const image = new Raster(180, 92);
  for (const x of [4, 170]) {
    square(image, x, 14, 5, 74, [coral[0], coral[1], coral[1], coral[2], CREAM[3], CREAM[4], CREAM[5]]);
    layer(image, (one) => one.ellipse(x + 2.5, 11, 4, 4, ball(gold, 3.2)));
  }
  const y = (t) => 18 + Math.sin(t * Math.PI) * 18;
  for (let i = 0; i <= 330; i++) image.set(lerp(9, 170, i / 330), y(i / 330), INK);
  for (let i = 0; i < 12; i++) {
    const t = (i + 0.5) / 12;
    const [px, py] = [lerp(9, 170, t), y(t) + 1];
    const tint = [coral, yellow, teal, pink, blue, green][i % 6];
    if (i % 2) bulbs(image, [[px, py + 2]]);
    else layer(image, (one) => one.polygon([[px - 5, py], [px + 5, py], [px, py + 11]], (x) => tint[x < px ? 4 : 2]), tint[0]);
  }
  return image;
};

const cart = () => {
  const image = new Raster(74, 92);
  // Barbes à papa, piquées dans le comptoir de la charrette.
  layer(image, (one) => {
    cover(one, 14, 52, 62, 58, (x, y) => (y < 55 ? WOOD[6] : WOOD[3]));
    cover(one, 12, 58, 64, 78, (x, y) => tone(Math.floor((x - 12) / 7) % 2 ? CREAM : pink, 3.5 - (y - 58) * 0.05 - (x > 54 ? 0.8 : 0)));
  });
  for (const [x, c] of [
    [24, pink],
    [38, blue],
    [52, pink],
  ]) {
    cover(image, x - 1, 44, x + 1, 54, () => CREAM[3]);
    layer(image, (one) => one.fill(x - 9, 26, x + 9, 48, (px, py) => Math.hypot((px - x) / (7.6 + Math.sin(px * 1.3 + py) * 0.7), (py - 37) / 9.6) < 1, (px, py, u, v) => tone(c, 3.8 - u * 0.8 - v + valueNoise(px / 3, py / 2, 7) * 0.8)), c[1]);
  }
  for (const x of [14, 59]) cover(image, x, 22, x + 3, 56, (px) => (px === x ? CREAM[5] : CREAM[2]));
  awning(image, 38, 6, 26, 16, pink, { stripes: 7, drop: 7, flare: 4 });
  for (const x of [22, 54]) layer(image, (one) => one.fill(x - 9, 72, x + 9, 90, (px, py) => Math.hypot(px - x, py - 81) < 8.4, (px, py, u, v) => {
    const d = Math.hypot(u, v);
    return d > 0.74 ? gold[2] : d < 0.24 ? gold[4] : Math.abs(((Math.atan2(v, u) / TAU) * 8 + 8) % 1 - 0.5) < 0.2 ? gold[3] : mix(pink[1], '#241f33', 0.5);
  }));
  return image;
};

const bunch = () => {
  const image = new Raster(54, 86);
  const tints = [coral, yellow, blue, pink, green, violet, orange];
  const spots = [
    [27, 14],
    [14, 22],
    [40, 21],
    [27, 28],
    [10, 37],
    [44, 36],
    [24, 42],
    [36, 47],
  ];
  for (const [x, y] of spots) for (let i = 0; i <= 40; i++) image.set(lerp(x, 27, i / 40), lerp(y + 8, 74, i / 40), CREAM[2]);
  spots.forEach(([x, y], i) => balloon(image, x, y, tints[i % 7], 8));
  layer(image, (one) => one.fill(19, 70, 35, 82, (x, y) => ((x - 27) / 8) ** 4 + ((y - 76) / 6) ** 4 < 1, (x, y, u, v) => tone(coral, 3 - u - v * 0.7)));
  return image;
};

/** Confettis tombés au sol, en quatre semis. */
const confetti = () =>
  sheet(40, 24, 4, 1, (image, column) => {
    const next = random(70 + column);
    for (let i = 0; i < 13; i++) {
      const tint = [coral, yellow, blue, pink, green, violet][Math.floor(next() * 6)];
      const [x, y] = [3 + next() * 34, 3 + next() * 18];
      if (next() < 0.5) image.rect(x, y, 2, 2, tint[3]).set(x, y, tint[4]);
      else image.set(x, y, tint[4]).set(x + 1, y, tint[3]).set(x + 2, y + 1, tint[2]);
    }
  });

/** Tous les décors de la fête : identifiant → dessin. */
export const FAIR = {
  fair_shop: shop,
  fair_theatre: theatre,
  fair_claw: claw,
  fair_whack: whack,
  fair_bumper: bumper,
  fair_cans: cans,
  fair_balloons: balloons,
  fair_striker: striker,
  fair_cups: cups,
  fair_pinball: pinball,
  fair_pusher: pusher,
  fair_hoops: hoops,
  fair_wheel: wheel,
  fair_merry: merry,
  fair_arch: arch,
  fair_garland: garland,
  fair_cart: cart,
  fair_bunch: bunch,
  fair_confetti: confetti,
};

/** Ceux que l'hiver couvre de neige ; les autres sont trop légers pour la retenir. Chaque image d'une animation porte la même. */
const FRAMES = { fair_wheel: WHEEL.frames, fair_merry: 8 };
const snowy = (id) => () => {
  const image = FAIR[id]();
  const count = FRAMES[id] ?? 1;
  if (count === 1) return snowOn(image, 4);
  const width = image.width / count;
  return sheet(width, image.height, count, 1, (one, frame) => snowOn(one.fill(0, 0, width, image.height, (x, y) => image.opaque(x + frame * width, y), (x, y) => image.get(x + frame * width, y)), id === 'fair_wheel' ? 2 : 4));
};
export const FAIR_SNOW = Object.fromEntries(
  Object.keys(FAIR)
    .filter((id) => !['fair_bunch', 'fair_confetti', 'fair_garland'].includes(id))
    .map((id) => [`${id}_winter`, snowy(id)]),
);

// ── Les ombres ───────────────────────────────────────────────────────────────

const under = (half, back) => (t) => t.box([-half, half], [4, back], [0, 1]);
const stallShade = () =>
  new Shade()
    .box([-50, 50], [4, 14], [0, 30])
    .box([-50, 50], [34, 40], [0, 80])
    .box([-51, -45], [6, 12], [0, 76])
    .box([45, 51], [6, 12], [0, 76])
    .solid([[-58, 5, 70], [58, 5, 70], [-52, 38, 84], [52, 38, 84]])
    .soften(1)
    .touch(under(50, 14));
const cabinetShade = () => new Shade().box([-37, 37], [4, 22], [0, 96]).box([-31, 31], [8, 18], [90, 108]).soften(1).touch(under(37, 14));
const wheelShade = () => {
  const { width, height, cy, r, cars } = WHEEL;
  const s = new Shade(300);
  const [d, h0] = [14, height - cy - 14];
  const at = (i, count, radius) => [Math.cos((i / count) * TAU) * radius, d, h0 - Math.sin((i / count) * TAU) * radius];
  for (let i = 0; i < 48; i++) s.bar(at(i, 48, r), at(i + 1, 48, r), 2).bar(at(i, 48, r * 0.62), at(i + 1, 48, r * 0.62), 1);
  for (let i = 0; i < cars; i++) {
    const [x, , h] = at(i, cars, r);
    s.bar([0, d, h0], [x, d, h], 1).ball(x, d, h - 15, 8, 8);
  }
  for (const side of [-1, 1]) s.bar([0, d, h0], [side * 54, d, 10], 4);
  return s.box([-width / 2 + 26, width / 2 - 26], [4, 28], [0, 10]).soften(1).touch(under(80, 26));
};
const merryShade = () => new Shade(300).drum(0, 32, 78, 0, 12, 78, 0.36).drum(0, 32, 80, 84, 98, 14, 0.36).drum(0, 32, 15, 0, 90).soften(1).touch((t) => t.drum(0, 32, 78, 0, 1, 78, 0.36));
const archShade = () => {
  const s = new Shade(300);
  const edge = (u) => [u * 88, 112 - 24 * u * u + 24];
  for (let i = 0; i < 8; i++) s.solid([i, i + 1].flatMap((k) => { const [x, h] = edge(-1 + k / 4); return [[x, 6, h - 32], [x, 6, h], [x, 12, h]]; }));
  return s.box([-86, -72], [4, 12], [0, 100]).box([72, 86], [4, 12], [0, 100]).soften(1).touch((t) => t.box([-89, -69], [3, 12], [0, 1]).box([69, 89], [3, 12], [0, 1]));
};
const bumperShade = () =>
  new Shade(300).box([-112, 112], [6, 12], [0, 20]).box([-112, 112], [120, 128], [0, 16]).box([106, 112], [8, 128], [0, 16]).box([-115, -105], [4, 10], [0, 66]).box([105, 115], [4, 10], [0, 66]).box([-115, -105], [122, 128], [0, 42]).box([105, 115], [122, 128], [0, 42]).soften(1).touch(under(114, 10));
const strikerShade = () => new Shade(300).box([-36, 36], [6, 30], [0, 16]).box([-15, 15], [24, 30], [0, 158]).drum(0, 27, 12, 156, 178, 4).ball(0, 27, 186, 7, 7).soften(1).touch(under(36, 22));
const pinballShade = () => new Shade().box([-30, 30], [6, 68], [10, 22]).box([-28, 28], [62, 68], [20, 56]).box([-27, -21], [3, 9], [0, 12]).box([21, 27], [3, 9], [0, 12]).soften(1).touch((t) => t.box([-27, -21], [3, 8], [0, 1]).box([21, 27], [3, 8], [0, 1]));
const garlandShade = () => {
  const s = new Shade(200);
  const at = (t) => [lerp(-81, 80, t), 6, 68 - Math.sin(t * Math.PI) * 18];
  for (let i = 0; i < 24; i++) s.bar(at(i / 24), at((i + 1) / 24), 0.8);
  for (let i = 0; i < 12; i += 2) {
    const [x, d, h] = at((i + 0.5) / 12);
    s.solid([[x - 5, d, h], [x + 5, d, h], [x, d, h - 11]]);
  }
  return s.box([-86, -81], [4, 8], [0, 74]).box([80, 85], [4, 8], [0, 74]).soften(1).touch((t) => t.box([-86, -81], [3, 8], [0, 1]).box([80, 85], [3, 8], [0, 1]));
};
const cartShade = () => new Shade().box([-26, 26], [6, 18], [10, 36]).drum(-15, 8, 8, 0, 14).drum(17, 8, 8, 0, 14).solid([[-30, 4, 66], [30, 4, 66], [-26, 20, 76], [26, 20, 76]]).ball(-14, 12, 48, 8, 9).ball(0, 12, 48, 8, 9).ball(14, 12, 48, 8, 9).soften(1).touch((t) => t.box([-23, -7], [3, 9], [0, 1]).box([9, 25], [3, 9], [0, 1]));
const bunchShade = () => new Shade().ball(0, 8, 52, 21, 23).bar([0, 8, 6], [0, 8, 40], 1).box([-8, 8], [4, 11], [0, 11]).soften(1).touch((t) => t.box([-8, 8], [4, 11], [0, 1]));

export const FAIR_SHADOWS = {
  fair_stall: () => stallShade().image(),
  fair_cabinet: () => cabinetShade().image(),
  fair_wheel: () => wheelShade().image(),
  fair_merry: () => merryShade().image(),
  fair_arch: () => archShade().image(),
  fair_bumper: () => bumperShade().image(),
  fair_striker: () => strikerShade().image(),
  fair_pinball: () => pinballShade().image(),
  fair_garland: () => garlandShade().image(),
  fair_cart: () => cartShade().image(),
  fair_bunch: () => bunchShade().image(),
};
