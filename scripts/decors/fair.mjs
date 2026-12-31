// La fête foraine en vue plongeante : ses enseignes, ses couleurs et ses confettis.
import { clamp, cover, lerp, random, sheet, TAU } from './kit.mjs';
import { pixels, ramp } from './art.mjs';
import { layer } from './objects.mjs';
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

/** Le pelage de velours des taupes. */
export const VELVET = ramp('#1b172a #302c48 #474367 #65608c #8a85b2 #b6b2d6');
/** Les dessins des médaillons, centrés sur (cx, cy). */
export const SIGNS = {
  mole: (one, cx, cy) => {
    one.fill(cx - 7, cy - 8, cx + 7, cy + 6, (x, y) => Math.hypot((x - cx) / 6, (Math.min(y, cy) - cy) / 7.4) < 1 && y < cy + 5, (x, y, u) => tone(VELVET, 3.3 - u * 1.4 + (cy - y) * 0.14));
    pixels(one, cx - 4, cy - 3, ['wk....wk', 'kk....kk', '..pPPp..', '...PP...', '...dd...'], { k: '#14101f', w: '#ffffff', p: '#ffc0bc', P: '#f58f9c', d: '#a34f63' });
    one.rect(cx - 9, cy + 5, 18, 3, '#6d4a2a');
    for (const s of [-1, 1]) one.ellipse(cx + s * 6.6, cy + 5, 2.8, 2.2, (x, y, u, v) => (v > 0.4 ? '#fff6ea' : u + v < 0 ? '#ffd2c8' : '#f7a8a4'));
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

export const FAIR = { fair_confetti: confetti };
