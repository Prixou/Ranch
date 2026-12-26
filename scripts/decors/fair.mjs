// La fête foraine en vue plongeante : ses onze stands, le manège et tout ce qui brille.
import { clamp, cover, INK, lerp, random, sheet, TAU } from './kit.mjs';
import { WOOD, pixels, ramp } from './art.mjs';
import { shade } from './build.mjs';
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

/** Une auto tamponneuse. */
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
// ── Le manège ──────────────────────────────────────────────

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
  fair_merry: merry,
  fair_confetti: confetti,
};

/** Ceux que l'hiver couvre de neige ; les autres sont trop légers pour la retenir. Chaque image d'une animation porte la même. */
const FRAMES = { fair_merry: 8 };
const snowy = (id) => () => {
  const image = FAIR[id]();
  const count = FRAMES[id] ?? 1;
  if (count === 1) return snowOn(image, 4);
  const width = image.width / count;
  return sheet(width, image.height, count, 1, (one, frame) => snowOn(cover(one, 0, 0, width, image.height, (x, y) => (image.opaque(x + frame * width, y) ? image.get(x + frame * width, y) : null)), 4));
};
export const FAIR_SNOW = Object.fromEntries(
  Object.keys(FAIR)
    .filter((id) => !['fair_confetti', 'fair_garland'].includes(id))
    .map((id) => [`${id}_winter`, snowy(id)]),
);

// ── Les ombres ───────────────────────────────────────────────────────────────

const merryShade = () => new Shade(300).drum(0, 32, 78, 0, 12, 78, 0.36).drum(0, 32, 80, 84, 98, 14, 0.36).drum(0, 32, 15, 0, 90).soften(1).touch((t) => t.drum(0, 32, 78, 0, 1, 78, 0.36));

export const FAIR_SHADOWS = {
  fair_merry: () => merryShade().image(),
};
