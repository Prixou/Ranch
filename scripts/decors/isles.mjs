// Au large de la plage : le long ponton, les îlots et leurs trouvailles, puis le récif que la marée découvre.
import { Raster, cover, INK, random, sheet, valueNoise } from './kit.mjs';
import { LEAF, pixels, ramp } from './art.mjs';
import { layer, rock, ROCKS } from './objects.mjs';
import { snowOn } from './plants.mjs';
import { Shade } from './shade.mjs';
import { BLEACH, pier, TINTS } from './shore.mjs';
import { shade } from './build.mjs';
import { lathe, round, tone } from './yard.mjs';

const { coral, blue, yellow, violet, green } = TINTS;
const HULL = ramp('#2b1a24 #4d2f30 #6f4639 #8f6144 #ad7f57 #c9a172 #e3c698');
const ROPE = ramp('#5c3b2c #96693f #cfa161 #f2d597');
const SNOW_ROCK = ramp('#2d3a5e #51638f #7c8fb8 #a7b8d6 #d9e6f4 #f4f9fd #ffffff');

/** Le ponton du large, à la suite de la jetée : [longueur, largeur]. */
const PONTOON = [372, 104];
const pontoon = () => pier(...PONTOON, 7);

// ── La passerelle de corde ───────────────────────────────────────────────────
const BRIDGE = [352, 66];
/** Elle relie deux îlots, d'ouest en est : des planches de bout, deux mains courantes de corde, des pieux dans l'eau. */
const bridge = () => {
  const [w, h] = BRIDGE;
  const image = new Raster(w, h);
  const [top, bottom] = [16, 46];
  const sag = (x) => Math.round(Math.sin((x / w) * Math.PI) * 3);
  const posts = Array.from({ length: 6 }, (_, i) => Math.round(6 + (i * (w - 18)) / 5));
  const pole = (one, x, y, tall) => cover(one, x, y - tall, x + 7, y, (px, py) => (py < y - tall + 3 ? BLEACH[6] : tone(BLEACH, 4.4 - (px - x) * 0.45 + valueNoise(px, py / 5, 3) * 0.5)));
  const rope = (y) => {
    for (let i = 0; i + 1 < posts.length; i++)
      for (let x = posts[i] + 3; x <= posts[i + 1] + 3; x++) {
        const t = (x - posts[i] - 3) / (posts[i + 1] - posts[i]);
        const at = y + sag(x) + Math.round(Math.sin(t * Math.PI) * 5);
        image.set(x, at, ROPE[x % 4 < 2 ? 3 : 2]).set(x, at + 1, ROPE[1]).set(x, at + 2, ROPE[0]);
      }
  };
  layer(image, (one) => { for (const x of posts) pole(one, x, top + 6 + sag(x), 19); });
  rope(3);
  layer(image, (one) => {
    cover(one, 0, 0, w, h, (x, y) => {
      const [from, to] = [top + sag(x), bottom + sag(x)];
      if (y < from || y > to + 5) return null;
      const plank = Math.floor(x / 9);
      const own = (((plank * 7919) % 13) / 13 - 0.5) * 1.5;
      const short = plank % 7 === 3 ? 2 : plank % 5 === 1 ? 1 : 0;
      if (y < from + short || y > to + 5 - short) return null;
      if (x % 9 === 8) return y > to ? BLEACH[0] : BLEACH[1];
      if (y > to - short) return tone(BLEACH, 2.3 + own * 0.4);
      return tone(BLEACH, 4.1 + own + (x % 9 === 0 ? 0.8 : 0) + valueNoise(x / 1.6, y / 7, 2) * 0.6);
    });
  });
  // Des pieux descendent dans l'eau, cernés d'écume.
  for (const x of posts.slice(1, -1)) {
    layer(image, (one) => cover(one, x + 1, bottom + 5 + sag(x), x + 6, h - 3, (px) => tone(BLEACH, 2.6 - (px - x) * 0.3)));
    cover(image, x - 2, h - 3, x + 9, h - 1, (px, y) => (valueNoise(px / 2, y, 4) > -0.4 ? '#ffffff' : '#bfe8f4'));
  }
  layer(image, (one) => { for (const x of posts) pole(one, x, bottom + 4 + sag(x), 17); });
  rope(bottom - 11);
  return image;
};

// ── L'épave ──────────────────────────────────────────────────────────────────
const WRECK = { width: 204, height: 128, cx: 98, cy: 58, high: 38 };
const SAIL = ramp('#7d6a78 #a8979c #cdbcb0 #e6d8c4 #f5ecd9 #fffaf0');
/** Le contour du pont, vu d'au-dessus : la poupe carrée à gauche, l'étrave pointue à droite. */
const deckHalf = (u) => (u < -1 || u > 1 ? 0 : u < 0 ? 1 - Math.abs(u) ** 5 * 0.34 : (1 - u ** 2.5) ** 0.85);
/** Le bastingage remonte vers l'étrave et vers la poupe. */
const sheer = (u) => -(Math.max(0, u - 0.2) ** 2 * 26 + Math.max(0, -u - 0.5) ** 2 * 26);
/** Un navire échoué, en vue plongeante : son pont défoncé, son flanc éventré, son mât brisé. */
const wreck = (snow = false) => {
  const { width, height, cx, cy, high } = WRECK;
  const image = new Raster(width, height);
  const inside = (x, y, k = 1, ky = k) => {
    const u = (x + 0.5 - cx) / 88;
    return Math.abs(y + 0.5 - cy - sheer(u)) < 26 * ky * deckHalf(u / k) && Math.abs(u) < k;
  };
  layer(image, (one) => {
    // Le flanc, bordé après bordé, de la quille vers le pont.
    for (let d = high; d >= 0; d--)
      cover(one, 4, 8, 196, 134, (x, y) => {
        if (!inside(x, y - d, 1 - d * 0.0042, 1 - d * 0.006)) return null;
        const u = (x - cx) / 88;
        const hole = Math.hypot((x - 58) / 19, (d - 20) / 11) + valueNoise(x / 4, d / 4, 8) * 0.28;
        if (hole < 0.8) return Math.abs(((x + d * 0.2) % 13) - 6) < 1.8 && hole > 0.24 ? HULL[2] : '#190f1c';
        if (hole < 0.98) return HULL[5];
        const strake = Math.floor(d / 6);
        const joint = d % 6 === 5 ? -1.5 : d % 6 === 0 ? 0.6 : (x + strake * 17) % 37 === 0 ? -1.2 : 0;
        if (d > 7 && d < 11) return tone(blue, 2.7 - u * 0.9 + (d === 8 ? 0.8 : 0) + valueNoise(x / 3, d, 4) * 0.8);
        return tone(HULL, 3.5 - u * 1.1 - d / 24 + joint + valueNoise(x / 8, strake * 3.1, 3) * 0.9);
      });
    // Le plat-bord, puis le pont en contrebas : on voit la paroi du fond, à l'ombre.
    cover(one, 4, 8, 196, 134, (x, y) => (inside(x, y) ? tone(HULL, y < cy ? 5.6 : 4.8) : null));
    cover(one, 4, 8, 196, 134, (x, y) => {
      if (!inside(x, y, 0.955, 0.86)) return null;
      if (!inside(x, y - 10, 0.955, 0.86)) return tone(HULL, 1.6 + (x % 12 < 2 ? 1.2 : 0));
      const row = Math.floor(y / 5);
      const gone = valueNoise(x / 13, row * 1.7, 12) > 0.52 && Math.abs(x - 122) < 34;
      if (gone) return y % 5 === 0 ? HULL[2] : '#1f1420';
      return tone(HULL, 4.3 + (y % 5 === 0 ? -1.5 : 0) + ((x + row * 19) % 43 === 0 ? -1.2 : 0) + valueNoise(x / 9, row * 2.7, 5) * 0.8 + (x > cx ? -0.3 : 0));
    });
  });
  // Le gaillard d'arrière : une dunette, son dessus et sa face, et sa lanterne éteinte.
  layer(image, (one) => {
    cover(one, 17, 24, 47, 74, (x, y) => (inside(x, y + 4, 0.93, 0.84) || (y > 56 && y < 68 && x > 18) ? (y > 57 ? tone(HULL, 2.6 + (x % 7 === 0 ? -1.2 : 0)) : tone(HULL, 4.9 + (y % 5 === 0 ? -1.4 : 0) + valueNoise(x / 7, Math.floor(y / 5), 3) * 0.7)) : null));
    cover(one, 28, 59, 37, 68, () => '#1f1420');
  });
  // L'écoutille, entrouverte sur la cale.
  layer(image, (one) => {
    cover(one, 58, 46, 80, 62, (x, y) => (x < 61 || x > 76 || y < 49 || y > 58 ? tone(HULL, y > 58 ? 3 : 5.4) : '#190f1c'));
    cover(one, 70, 42, 88, 53, (x, y) => tone(HULL, 4.6 + ((x + y) % 6 === 0 ? -1.4 : 0) + (y > 50 ? -1.6 : 0)));
  });
  // Le mât brisé, et sa vergue tombée en travers avec un pan de voile qui pend sur le flanc.
  layer(image, (one) => {
    one.ellipse(101, 55, 8, 4, (x, y, u, v) => tone(HULL, 4.4 - u - v));
    one.stroke([101, 54], [104, 34], [111, 8], 4.6, 3.6, (x, y, u, v) => tone(HULL, 3.7 - u * 1.7 + valueNoise(x / 2, y / 8, 5) * 0.8 + (y % 15 < 2 ? 1.2 : 0)));
    for (const [x, y, h] of [[108, 7, 5], [111, 6, 8], [114, 8, 4]]) cover(one, x, y - h + 3, x + 2, y + 3, () => HULL[6]);
  });
  layer(image, (one) => cover(one, 116, 44, 154, 104, (x, y) => {
    const from = 48 + (x - 116) * 0.24;
    const low = 91 + Math.sin(x / 4.4) * 4 - (x % 13 < 4 ? 9 : 0) - (x - 116) * 0.18;
    if (y < from || y > low) return null;
    const fold = Math.sin((x - 116) / 4.2 + Math.sin(y / 16) * 0.7);
    return tone(SAIL, 3.2 - fold * 1.2 + (y < 78 ? 0.7 : -0.5) + (Math.abs(y - 80) < 1.5 ? 0.8 : 0) - (x - 135) / 50);
  }));
  layer(image, (one) => one.stroke([84, 36], [120, 46], [164, 62], 2.8, 2, (x, y, u, v) => tone(HULL, 4 - v * 1.7)));
  // La figure de proue : un Lokhlass de bois peint.
  layer(image, (one) => {
    one.stroke([180, 46], [193, 38], [188, 20], 5.4, 3.6, (x, y, u, v) => tone(blue, 3.4 - u * 1.4 - v * 0.6));
    one.ellipse(190, 17, 7.4, 5.8, (x, y, u, v) => tone(blue, 3.5 - u * 0.9 - v * 1.5));
    one.stroke([188, 12], [188, 9], [187, 5], 1.5, 0.8, () => CREAM[3]);
    one.stroke([183, 15], [180, 12], [180, 17], 1.6, 1.2, () => blue[2]);
  });
  image.set(192, 16, INK).set(192, 17, INK).set(191, 16, '#ffffff');
  // Le sable a mangé la quille : une congère inégale, qui se fond dans la plage.
  const next = random(12);
  cover(image, 0, 84, width, height, (x, y) => {
    const u = (x - cx) / 100;
    const bank = 101 - (Math.abs(u) ** 2.4) * 24 + Math.sin(x / 11) * 3 + Math.sin(x / 4.6) * 1.3 + (x < 40 ? -5 : 0);
    const low = 121 - Math.abs(u) ** 3 * 34 + Math.sin(x / 8) * 2;
    if (y < bank) return null;
    const isHull = image.opaque(x, y);
    if (!isHull && (y > low || Math.abs(u) > 0.98 || (y > low - 4 && (x + y) % 2))) return null;
    const [crest, dark, light] = snow ? ['#ffffff', '#d5deea', '#e2e9f2'] : ['#fdeab8', '#efce90', '#f6da9f'];
    return y < bank + 2 ? crest : valueNoise(x / 7, y / 3, 6) > 0.4 ? dark : light;
  });
  for (let i = 0; i < 30; i++) {
    const x = 20 + Math.floor(next() * 150);
    const y = Math.round(78 + next() * 24 - Math.abs(x - cx) * 0.12);
    if (image.opaque(x, y) && !inside(x, y - 3) && y < 98) pixels(image, x, y, next() < 0.5 ? ['ab', 'bc'] : ['.a.', 'aba', '.bb'], next() < 0.5 ? { a: '#fff7ea', b: '#d8c5b2', c: '#9d8579' } : { a: LEAF.summer[5], b: LEAF.summer[4], c: LEAF.summer[2] });
  }
  return image;
};
const wreckShade = () => new Shade().solid([[-78, 34, 0], [-78, 62, 0], [60, 34, 0], [60, 64, 0], [88, 46, 0], [-82, 34, 38], [-82, 66, 38], [50, 34, 34], [50, 68, 34], [90, 46, 52]]).bar([5, 46, 30], [14, 46, 92], 4, 3).drum(94, 46, 5, 48, 92).soften(1).without(wreck());

// ── Le portique des anneaux, et la piste de danse ────────────────────────────
/** Un anneau de face. */
const hoop = (image, cx, cy, r, colors, { thick = 4, stripe = null } = {}) =>
  layer(image, (one) => cover(one, cx - r - 3, cy - r - 3, cx + r + 4, cy + r + 5, (x, y) => {
    const [dx, dy] = [x + 0.5 - cx, y + 0.5 - cy];
    // Deux cercles décalés : on voit la tranche de l'anneau, par en dessous en haut, par-dessus en bas.
    const front = Math.abs(Math.hypot(dx, dy) - r + thick / 2) <= thick / 2;
    const back = Math.abs(Math.hypot(dx, dy + 2.5) - r + thick / 2) <= thick / 2;
    if (!front && !back) return null;
    const a = Math.atan2(dy, dx);
    const own = stripe && Math.floor(((a + Math.PI) / (Math.PI * 2)) * 8) % 2 ? stripe : colors;
    return tone(own, front ? 3.3 - (dx + dy) / r + (Math.abs(Math.hypot(dx, dy) - r + 1.4) < 0.8 ? 0.8 : 0) : 1.6 - dy / r);
  }));

const CREAM = ramp('#8b6a63 #c5a691 #e6d0b4 #f7e9cf #fff8e8 #ffffff');
const GATE = { width: 136, height: 128, foot: 122 };
/** Le ponton d'envol : un plancher vu d'au-dessus, deux mâts tournés, et les anneaux pendus à la poutre. */
const gate = () => {
  const { width, height, foot } = GATE;
  const image = new Raster(width, height);
  // Le plancher : des lattes, le chant de devant, et ses pilotis.
  layer(image, (one) => {
    for (const x of [16, 64, 112]) cover(one, x, foot - 8, x + 8, foot, (px) => tone(BLEACH, 2.4 - (px - x) * 0.2));
    cover(one, 6, 72, 130, foot - 4, (x, y) => {
      if (y > foot - 12) return tone(BLEACH, y > foot - 6 ? 1 : 2.5 + (x % 21 === 0 ? -1 : 0) + (y === foot - 11 ? 0.8 : 0));
      const row = Math.floor((y - 72) / 6);
      return tone(BLEACH, 4.5 + ((y - 72) % 6 === 5 ? -1.8 : (y - 72) % 6 === 0 ? 0.7 : 0) + ((x + row * 23) % 47 === 0 ? -1.5 : 0) + valueNoise(x / 9, row * 2.3, 4) * 0.9);
    });
  });
  // La cible d'envol, peinte au sol.
  image.ellipse(68, 93, 25, 11.5, (x, y, u, v) => {
    const r = Math.hypot(u, v);
    const paint = r > 0.72 ? coral : r > 0.4 ? CREAM : r > 0.2 ? coral : CREAM;
    return (y - 72) % 6 === 5 ? paint[1] : paint[3];
  });
  // Les ombres des mâts et des anneaux tombent sur les lattes.
  for (const [x, w] of [[23, 34], [117, 13]]) shade(image, x, 82, x + w, 86, 0.3);
  const mast = (x) => {
    lathe(image, x, 88, [[0, 9], [3, 9], [6, 6.6]], ({ u }) => tone(yellow, 3.2 + round(u) * 2.4), { flat: 0.46, cap: () => yellow[3] });
    lathe(image, x, 84, [[0, 4.6], [62, 4.6]], ({ u, a, h }) => tone(Math.floor((h + a * 22) / 9) % 2 ? coral : CREAM, 3.1 + round(u) * 2.4), { flat: 0.46 });
    layer(image, (one) => one.ellipse(x, 17, 6, 6, (px, y, u, v) => tone(yellow, 3.6 - u * 1.2 - v * 1.4)));
  };
  // La poutre : un gros rondin, son dessus au soleil et son bout coupé.
  layer(image, (one) => {
    cover(one, 10, 22, 126, 34, (x, y) => tone(BLEACH, (y < 26 ? 5.6 : y < 30 ? 4 : 2.4) + valueNoise(x / 9, y / 1.6, 2) * 0.8));
    one.ellipse(126, 28, 3.6, 6, (x, y, u, v) => (Math.hypot(u, v) < 0.45 ? BLEACH[3] : BLEACH[6]));
  });
  mast(19);
  mast(113);
  for (const [cx, cy, r, colors, stripe] of [[41, 60, 15, coral, CREAM], [71, 54, 12, blue, null], [95, 50, 9, yellow, null]]) {
    for (const x of [cx - 1, cx]) image.line(x, 30, x, cy - r, ROPE[x === cx ? 1 : 3]);
    layer(image, (one) => cover(one, cx - 3, 21, cx + 3, 35, (x, y) => ROPE[y % 3 === 0 ? 1 : y < 26 ? 3 : 2]));
    hoop(image, cx, cy, r, colors, { stripe, thick: r > 13 ? 6 : 5 });
  }
  // Un Goélise de bois peint, perché sur la poutre.
  layer(image, (one) => {
    one.ellipse(67, 15, 9, 6.4, (x, y, u, v) => tone(CREAM, 4.4 - u * 0.8 - v * 1.6));
    one.ellipse(76, 9, 5, 5, (x, y, u, v) => tone(CREAM, 4.8 - u * 0.8 - v * 1.3));
    one.stroke([72, 14], [64, 13], [55, 15], 3, 1.2, (x, y, u, v) => tone(blue, 3.6 - v * 1.4));
    one.stroke([80, 10], [83, 10], [86, 11], 2, 1, (x, y, u, v) => tone(yellow, 3.4 - v));
  });
  image.set(77, 8, INK).set(77, 9, INK);
  return image;
};
const gateShade = () => new Shade().box([-62, 62], [2, 48], [0, 7]).bar([-49, 38, 7], [-49, 38, 96], 5).bar([45, 38, 7], [45, 38, 96], 5).bar([-56, 38, 90], [58, 38, 90], 5).soften(1).without(gate());

/** Le sable de la piste, puis la neige : bord, bourrelet, clair, tassé, ombre des pas. */
const RING_SAND = ['#cfa468', '#e3bd7c', '#fbe6b4', '#f6da9f', '#f0cf92', '#d9b173'];
const RING_SNOW = ['#9fb6d8', '#c3d4ea', '#ffffff', '#eaf2fa', '#dbe7f4', '#b7c8e0'];
const danceRing = ([edge, rim, light, packed, worn, step] = RING_SAND) => {
  const image = new Raster(150, 88);
  image.ellipse(75, 44, 72, 40, (x, y, u, v) => {
    const d = Math.hypot(u, v);
    if (d > 0.97) return edge;
    return d > 0.82 ? (d > 0.9 ? rim : light) : valueNoise(x / 6, y / 3.4, 4) > 0.42 ? worn : packed;
  });
  // Des pas de danse dans le sable, et un collier de coquillages tout autour.
  for (let i = 0; i < 22; i++) {
    const a = i * 2.4;
    const r = 0.2 + ((i * 37) % 50) / 100;
    pixels(image, Math.round(75 + Math.cos(a) * 66 * r), Math.round(44 + Math.sin(a) * 36 * r), ['ab', 'aa'], { a: step, b: rim });
  }
  for (let i = 0; i < 26; i++) {
    const a = (i / 26) * Math.PI * 2;
    const tint = [coral, CREAM, blue, CREAM, yellow, CREAM][i % 6];
    pixels(image, Math.round(75 + Math.cos(a) * 68) - 3, Math.round(44 + Math.sin(a) * 37) - 2, ['.abba.', 'abcbca', 'bcbcbd', '.dddd.'], { a: tint[5], b: tint[4], c: tint[3], d: tint[1] });
  }
  return image;
};

/** Un gros pieu, un panier de fer ouvert vers le ciel, et les pierres qui le calent. */
const torch = () => {
  const image = new Raster(36, 84);
  const wood = ({ u, a, h, x, y }) => tone(HULL, 3.8 + round(u) * 2.6 + ((h + a * 5) % 17 < 2 ? -1.5 : 0) + valueNoise(x / 1.6, y / 6, 3) * 0.6);
  rock(image, [18, 71, 13, 6, 4], ROCKS, 4);
  lathe(image, 18, 74, [[0, 4.6], [42, 3.8]], wood);
  lathe(image, 18, 39, [[0, 4], [3, 6], [12, 11], [14, 11.6]], ({ u, a, h }) => ((a * 9) % 1 < 0.34 || h > 11 || h < 3 ? tone(HULL, 3 + round(u) * 2.6 + (h > 12 ? 1 : 0)) : tone(yellow, 1.2 + round(u))), {
    flat: 0.46,
    cap: (u, v, x, y) => (Math.hypot(u, v) > 0.78 ? tone(HULL, 4.6 - u) : (x * 3 + y * 5) % 7 < 3 ? '#ffb13d' : '#7a2a24'),
  });
  layer(image, (one) => cover(one, 5, 0, 32, 27, (x, y) => {
    const half = Math.sin(((y + 1) / 28) ** 0.8 * Math.PI) * 9.5 + 0.5;
    const d = Math.abs(x + 0.5 - 18 - Math.sin(y / 3.4) * 2) / half;
    return d > 1 ? null : d > 0.68 ? '#e2562f' : d > 0.38 ? '#ffab3d' : '#fff0a0';
  }), '#a8332c');
  for (const spec of [[8, 76, 5, 3.4, 4], [28, 77, 5.4, 3.4, 4], [18, 79, 5.6, 3.4, 4]]) rock(image, spec, ROCKS, spec[0]);
  return image;
};

// ── Le récif ─────────────────────────────────────────────────────────────────
/** Corail en buisson : des branches rondes qui fourchent. */
const branchy = (colors) => {
  const image = new Raster(48, 46);
  const grow = (one, x, y, a, length, r, depth) => {
    const [ex, ey] = [x + Math.cos(a) * length, y + Math.sin(a) * length];
    one.stroke([x, y], [(x + ex) / 2 + Math.sin(a) * 1.5, (y + ey) / 2], [ex, ey], r, r * 0.8, (px, py, u, v) => tone(colors, 3.1 - u * 1.4 - v * 0.8 + (depth === 0 ? 0.8 : 0)));
    if (depth === 0) return one.ellipse(ex, ey, r * 0.95, r * 0.95, (px, py, u, v) => tone(colors, 4.6 - u - v));
    for (const turn of depth === 2 ? [-0.62, 0.05, 0.6] : [-0.44, 0.4]) grow(one, ex, ey, a + turn, length * 0.74, r * 0.78, depth - 1);
  };
  for (const [x, a, l] of [[13, -2, 10], [34, -1.15, 10], [23, -1.57, 13]]) layer(image, (one) => grow(one, x, 42, a, l, 3.4, 2), colors[0]);
  rock(image, [24, 42, 15, 3.4, 2], ROCKS, 3);
  return image;
};
/** Gorgone : un grand éventail ajouré. */
const fan = (colors) => {
  const image = new Raster(50, 48);
  layer(image, (one) => {
    cover(one, 2, 2, 48, 42, (x, y) => {
      const [dx, dy] = [x + 0.5 - 25, y - 43];
      const [r, a] = [Math.hypot(dx, dy * 1.06), Math.atan2(dx, -dy)];
      const edge = 38 + Math.sin(a * 9) * 2 - Math.abs(a) * 5;
      if (r > edge || Math.abs(a) > 1.12) return null;
      const rib = Math.abs(Math.sin(a * (r < 18 ? 9 : 18)));
      const lace = r > 8 && rib > 0.62 && (Math.floor(r) % 5 < 3);
      if (lace && r < edge - 2) return null;
      return tone(colors, 3.4 - a * 1.1 + (r > edge - 3 ? 1 : 0) - (rib > 0.5 ? 0.8 : 0));
    });
  }, colors[0]);
  rock(image, [25, 43, 11, 3.2, 2], ROCKS, 6);
  return image;
};
/** Corail cerveau : un dôme aux sillons serrés. */
const brain = (colors) => {
  const image = new Raster(48, 38);
  const dome = (one, cx, cy, rx, ry, seed) => one.ellipse(cx, cy, rx, ry, (x, y, u, v) => {
    const maze = Math.sin(x * 0.9 + valueNoise(x / 5, y / 4, seed) * 5) + Math.sin(y * 1.25 + valueNoise(x / 6, y / 5, seed + 3) * 5);
    return tone(colors, 3.4 - u * 1.2 - v * 1.5 + (Math.abs(maze) < 0.55 ? -1.2 : 0.3));
  });
  layer(image, (one) => { cover(one, 5, 21, 38, 34, (x, y) => (Math.hypot((x - 21) / 17, (y - 24) / 10) <= 1 ? tone(colors, 1.7) : null)); dome(one, 21.5, 19, 17, 14, 2); }, colors[0]);
  layer(image, (one) => dome(one, 38, 28, 8, 7, 5), colors[0]);
  return image;
};
/** Le grand bénitier : deux valves ondulées, et une perle qui luit la nuit. */
const clam = () => {
  const image = new Raster(68, 56);
  const lip = (x) => Math.sin((x - 34) / 4.6) * 3;
  layer(image, (one) => cover(one, 6, 2, 62, 34, (x, y) => {
    const u = (x + 0.5 - 34) / 28;
    const top = 6 + u * u * 16 + lip(x) * (1 - u * u);
    return Math.abs(u) > 1 || y < top || y > 32 ? null : tone(CREAM, y < top + 3 ? 4.4 : 2.7 - u * 0.7 + Math.cos((x - 34) / 4.6) * 0.9);
  }));
  layer(image, (one) => one.ellipse(34, 32, 27, 9, (x, y, u, v) => tone(violet, 2.6 + valueNoise(x / 4, y / 2, 3) * 0.9 - v * 1.2 + (Math.hypot(u, v) > 0.8 ? 1.6 : 0))));
  layer(image, (one) => one.ellipse(34, 28, 6.5, 6.5, (x, y, u, v) => (Math.hypot(u + 0.36, v + 0.4) < 0.34 ? '#ffffff' : Math.hypot(u, v) > 0.8 ? '#c9bfe6' : v > 0.2 ? '#eadcf6' : '#fdf3fb')), '#7d6aa8');
  layer(image, (one) => cover(one, 4, 30, 64, 54, (x, y) => {
    const u = (x + 0.5 - 34) / 30;
    const top = 38 + lip(x) - u * u * 6;
    const low = 52 - u ** 4 * 16;
    return Math.abs(u) > 1 || y < top || y > low ? null : tone(CREAM, y < top + 3 ? 5 : 3.2 - u * 1.1 + Math.cos((x - 34) / 4.6) * 1.1 - (y - top) / 10);
  }));
  return image;
};
/** L'arche : une roche que la mer a percée. */
const arch = (isSnowy) => {
  const image = new Raster(148, 124);
  const colors = isSnowy ? SNOW_ROCK : ROCKS;
  layer(image, (one) => cover(one, 4, 4, 144, 118, (x, y) => {
    const warp = valueNoise(x / 9, y / 9, 3) * 4;
    const outer = Math.hypot((x - 74 + warp * 0.5) / 66, (y - 118) / (108 + warp));
    const inner = Math.hypot((x - 80 + warp) / 34, (y - 122) / (70 + warp));
    if (outer > 1 || inner < 1) return null;
    // Le dessus de l'arche, plat et clair ; le dessous de la voûte, dans l'ombre.
    const top = Math.hypot((x - 74 + warp * 0.5) / 60, (y - 133) / (108 + warp));
    if (top > 1 && y < 62) return tone(colors, 5.3 + valueNoise(x / 4, y / 3, 5) * 0.7 - (x - 74) / 120);
    if (inner < 1.16 && x > 60) return tone(colors, 1.2 + valueNoise(x / 3, y / 5, 2) * 0.5);
    const facet = valueNoise(Math.floor((x + y * 0.3) / 11), Math.floor((y - x * 0.2) / 13), 6);
    return tone(colors, 2.9 - ((x - 74) / 66) * 1.1 + facet * 1.3 + valueNoise(x / 3, y / 4, 8) * 0.5 - (y > 104 ? 1 : 0));
  }), colors[0]);
  for (const spec of [[18, 112, 14, 7, 9], [132, 113, 13, 7, 7]]) rock(image, spec, colors, spec[0]);
  const next = random(9);
  for (let i = 0; i < 40; i++) {
    const [x, y] = [6 + Math.floor(next() * 134), 60 + Math.floor(next() * 58)];
    if (!image.opaque(x, y) || !image.opaque(x + 2, y + 2)) continue;
    const kind = next();
    if (kind < 0.5) pixels(image, x, y, ['.a.', 'aba', '.bb', '.c.'], { a: LEAF.summer[4], b: LEAF.summer[3], c: LEAF.summer[2] });
    else if (kind < 0.8) pixels(image, x, y, ['ab', 'bc'], { a: '#fff7ea', b: '#d8c5b2', c: '#9d8579' });
    else pixels(image, x, y, ['.a.a.', 'abbba', '.bcb.', 'ac.ca'], { a: coral[4], b: coral[3], c: coral[2] });
  }
  return image;
};
const archShade = () => {
  const s = new Shade();
  for (let i = 0; i < 12; i++) {
    const [a, b] = [(i / 12) * Math.PI, ((i + 1) / 12) * Math.PI];
    s.bar([Math.cos(a) * -50, 10, Math.sin(a) * 88], [Math.cos(b) * -50, 10, Math.sin(b) * 88], 14);
  }
  return s.soften(1).touch((t) => t.mound(-52, 10, [20, 9], [16, 6], 1).mound(54, 10, [20, 9], [16, 6], 1));
};
/** Anémone vue d'au-dessus : un pied court, et des tentacules tout autour d'une bouche. */
const anemone = (colors) => {
  const image = new Raster(40, 34);
  lathe(image, 20, 31, [[0, 10], [3, 8], [9, 9]], ({ u, a, h }) => tone(colors, 2.4 + round(u) * 2.2 + ((a * 10) % 1 < 0.3 ? -0.8 : 0) + (h < 2 ? -0.8 : 0)), { flat: 0.5, ink: colors[0], cap: () => colors[2] });
  const [cx, cy] = [20, 17];
  const arms = [];
  for (const [count, r, lift] of [[14, 16, 3], [10, 10.5, 6]]) for (let i = 0; i < count; i++) arms.push([((i + (r < 12 ? 0.5 : 0)) / count) * Math.PI * 2, r, lift]);
  for (const [a, r, lift] of arms.sort(([a, r], [b, q]) => Math.sin(a) * r - Math.sin(b) * q)) {
    const [ex, ey] = [cx + Math.cos(a) * r, cy + Math.sin(a) * r * 0.62 - lift];
    layer(image, (one) => {
      one.stroke([cx + Math.cos(a) * 4, cy + Math.sin(a) * 2.4], [cx + Math.cos(a) * r * 0.7, cy + Math.sin(a) * r * 0.45 - lift - 2], [ex, ey], 1.8, 1.5, (x, y, u) => tone(colors, 3.4 - u - Math.sin(a) * 0.4));
      one.ellipse(ex, ey, 2, 2, (x, y, u, v) => (u + v < 0 ? colors[5] : colors[4]));
    }, colors[1]);
  }
  return image;
};

// ── Pour les jeux : Anneaux et Danse ─────────────────────────────────────────
/** Les anneaux à traverser, du plus large au plus étroit ; le dernier porte des étoiles. */
const HOOPS = [[25, coral, CREAM, 6], [20, blue, null, 6], [15, yellow, null, 5], [18, violet, ramp('#5a1c4a #a03a78 #d766a0 #f398bd #ffc6d4 #fff0ec'), 5]];
const HOOP = 60;
/** On passe entre les deux moitiés : celle du fond (haut), puis celle de devant (bas), sans trait à la coupe. */
const hoops = (isFront) => sheet(HOOP, HOOP, HOOPS.length, 1, (half, kind) => {
  const image = new Raster(HOOP, HOOP);
  const [r, colors, stripe, thick] = HOOPS[kind];
  hoop(image, 30, 30, r, colors, { thick, stripe });
  if (kind === 3) for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2 + 0.3;
    pixels(image, Math.round(30 + Math.cos(a) * 16) - 2, Math.round(28 + Math.sin(a) * 16), ['..a..', 'aabaa', '.aba.', '.a.a.'], { a: '#fff3b8', b: '#ffffff' });
  }
  cover(half, 0, isFront ? 30 : 0, HOOP, isFront ? HOOP : 30, (x, y) => (image.opaque(x, y) ? image.get(x, y) : null));
});
/** Aiguille de roche plantée dans la mer. */
const spire = () => {
  const image = new Raster(52, 92);
  image.ellipse(26, 82, 25, 9, (x, y) => (valueNoise(x / 3, y / 2.4, 4) > -0.3 ? '#ffffff' : '#bfe8f4'));
  layer(image, (one) => cover(one, 4, 2, 48, 86, (x, y) => {
    const t = (y - 4) / 80;
    const half = 5 + t ** 1.3 * 16 + valueNoise(3, y / 7, 5) * 2.4;
    const u = (x + 0.5 - 27 + (1 - t) * 4) / half;
    if (t < 0 || Math.abs(u) > 1 || y > 80 + Math.sqrt(1 - u * u) * 5) return null;
    const facet = valueNoise(Math.floor((x + y * 0.4) / 8), Math.floor((y - x * 0.3) / 10), 6);
    return tone(ROCKS, (y < 12 ? 5.4 : 3) - u * 1.3 + facet * 1.2 - (t > 0.9 ? 1.1 : 0));
  }), ROCKS[0]);
  for (const [x, y] of [[14, 70], [34, 74], [24, 78], [38, 66]]) pixels(image, x, y, ['.a.', 'aba', '.bb', '.c.'], { a: LEAF.summer[4], b: LEAF.summer[3], c: LEAF.summer[2] });
  return image;
};
/** Îlot que l'on survole : le haut-fond, le sable, et un coin d'herbe. */
const islet = () => {
  const image = new Raster(168, 100);
  cover(image, 0, 0, 168, 100, (x, y) => {
    const d = Math.hypot((x - 84) / 80, (y - 50) / 46) + valueNoise(x / 15, y / 11, 3) * 0.07;
    if (d > 1) return null;
    if (d > 0.9) return (x + y) % 2 ? '#5fc1d8' : null;
    if (d > 0.78) return '#6fcfdd';
    if (d > 0.74) return '#ffffff';
    if (d > 0.7) return '#d9b173';
    if (d > 0.4) return valueNoise(x / 6, y / 3, 5) > 0.4 ? '#efce90' : '#f6da9f';
    return d > 0.37 ? LEAF.summer[3] : tone(LEAF.summer, 4.2 + valueNoise(x / 4, y / 3, 6) * 0.9);
  });
  return image;
};
const ARROW = ['.......a.......', '......aaa......', '.....aaaaa.....', '....aaaaaaa....', '...aaaaaaaaa...', '.....aaaaa.....', '.....aaaaa.....', '.....aaaaa.....', '.....aaaaa.....'];
/** Un quart de tour vers la droite. */
const turned = (rows) => Array.from({ length: rows[0].length }, (_, x) => [...rows].reverse().map((row) => row[x]).join(''));
/** Les quatre dalles en coquille de la piste, éteintes puis allumées : haut, gauche, droite, bas. */
const PADS = [coral, blue, yellow, green];
const pads = () => sheet(62, 42, 8, 1, (image, cell) => {
  const [side, isLit] = [cell % 4, cell > 3];
  const colors = PADS[side];
  const [cx, cy] = [31, isLit ? 21 : 18];
  layer(image, (one) => {
    for (let d = isLit ? 2 : 6; d >= 0; d--) one.ellipse(cx, cy + d, 28, 15, (x, y, u, v) => {
      if (d > 0) return colors[1];
      const r = Math.hypot(u, v);
      const rib = Math.cos(Math.atan2(v, u) * 12);
      return tone(colors, (isLit ? 4.4 : 3.1) + (r > 0.86 ? 0.9 : r > 0.62 ? rib * 0.6 : 0) - (u + v) * 0.4);
    });
  }, colors[0]);
  const up = turned(turned(ARROW));
  const rows = [ARROW, turned(up), turned(ARROW), up][side];
  pixels(image, Math.round(cx - rows[0].length / 2), Math.round(cy - rows.length / 2), rows, { a: isLit ? '#ffffff' : '#fff6dc' });
});
const PLAY = { hoops_back: () => hoops(false), hoops_front: () => hoops(true), sea_spire: spire, sea_islet: islet, dance_pads: pads };

const REEF = { coral_red: () => branchy(coral), coral_violet: () => branchy(violet), coral_fan: () => fan(ramp('#5a1840 #96285e #cf4480 #ee6f9e #ffa3bf #ffd3de')), coral_fan_gold: () => fan(yellow), coral_brain: () => brain(green), anemone: () => anemone(ramp('#5a1c4a #a03a78 #d766a0 #f398bd #ffc6d4 #fff0ec')), anemone_blue: () => anemone(blue) };

export const ISLES = {
  pontoon,
  rope_bridge: bridge,
  shipwreck: wreck,
  ring_gate: gate,
  dance_ring: danceRing,
  beach_torch: torch,
  ...REEF,
  ...PLAY,
  giant_clam: clam,
  sea_arch: () => arch(false),
};
export const ISLES_SNOW = {
  dance_ring_winter: () => danceRing(RING_SNOW),
  shipwreck_winter: () => snowOn(wreck(true), 2),
  sea_arch_winter: () => arch(true),
  giant_clam_winter: () => snowOn(clam(), 2),
};

const lump = (w, h) => () => new Shade().mound(0, h * 0.24, [w * 0.4, h * 0.2], [w * 0.36, h * 0.16], h * 0.66).soften(1).image();
export const ISLES_SHADOWS = {
  pontoon: () => new Shade(420).polygon([[-44, -396], [61, -396], [61, -9], [-44, -9]]).soften(1).without(pontoon()).image(),
  rope_bridge: () => new Shade(300).polygon([[-172, -10], [178, -10], [182, 2], [-168, 2]]).soften(1).without(bridge()).image(),
  shipwreck: () => wreckShade().image(),
  ring_gate: () => gateShade().image(),
  beach_torch: () => new Shade().drum(0, 8, 14, 0, 3).bar([0, 8, 0], [0, 8, 46], 4).ball(0, 8, 56, 10, 14).soften(1).image(),
  coral: lump(44, 40),
  anemone: lump(30, 24),
  giant_clam: () => new Shade().mound(0, 14, [31, 12], [27, 8], 22).solid([[-26, 22, 0], [26, 22, 0], [-20, 22, 44], [20, 22, 44]]).soften(1).image(),
  sea_arch: () => archShade().image(),
};
