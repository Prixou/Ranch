// L'intérieur des stands de la fête foraine : le bois, la pierre et la toile à répéter, et tout ce que l'on touche, tire ou lance.
import { Raster, clamp, cover, INK, lerp, mix, sheet, TAU, valueNoise } from './kit.mjs';
import { WOOD, pixels, ramp } from './art.mjs';
import { boards, hash } from './build.mjs';
import { layer } from './objects.mjs';
import { awning, ball, bulbs, CREAM, medallion, PAINT, SIGNS } from './fair.mjs';

const { coral, blue, green, yellow, violet, pink, teal, orange, navy, gold } = PAINT;
const IRON = ramp('#241f33 #45425c #6d6c88 #9d9fb4 #cdd2da #f1f3f6');
const tone = (colors, value) => colors[clamp(Math.round(value), 0, colors.length - 1)];
/** Étoile à cinq branches : la distance au centre qu'elle atteint dans cette direction. */
const star = (dx, dy, r) => Math.hypot(dx, dy) < r * (0.42 + Math.abs(((((Math.atan2(dx, -dy) / TAU) * 5 + 6) % 1) + 1) % 1 - 0.5) * 1.16);
const each = (w, h, list, draw) => () => sheet(w, h, list.length, 1, (image, i) => draw(image, list[i], i));

const floor = () => cover(new Raster(80, 40), 0, 0, 80, 40, boards(WOOD, { board: 10, top: 0, seed: 9, base: 4 }));
const bulb = each(11, 11, [1, 0], (image, on) => {
  if (on) image.ellipse(5.5, 5.5, 5.5, 5.5, '#ffd45c55');
  image.ellipse(5.5, 5.5, 3.2, 3.2, (x, y, u, v) => (u + v < -0.5 ? '#ffffff' : on ? (u + v > 0.7 ? '#f0a63c' : '#ffe88f') : u + v > 0.7 ? '#8a4a2c' : '#c98545'));
});
const pow = () => {
  const image = new Raster(56, 48);
  layer(image, (one) =>
    cover(one, 0, 0, 56, 48, (x, y) => {
      const [dx, dy] = [(x - 27.5) / 26, (y - 23.5) / 22];
      const k = Math.abs((((Math.atan2(dy, dx) / TAU) * 9 + 9.3) % 1) - 0.5) * 2;
      const d = Math.hypot(dx, dy) / (0.62 + k * 0.38);
      return d > 1 ? null : d > 0.72 ? coral[3] : d > 0.5 ? yellow[3] : CREAM[5];
    }),
  );
  return image;
};

// ── Quel est ce Pokémon ? ────────────────────────────────────────────────────

/** Pancarte : au repos, juste, fausse, écartée. */
const sign = each(108, 34, [CREAM, ramp('#1f5a3a #2f8a4c #5cba62 #a5e08c #cdf2ae #ecffd6'), ramp('#5c1f2a #9c3540 #d9605c #f4a08f #fbc6b6 #ffe6dc'), ramp('#6b5d63 #8d8086 #a89ca0 #bfb4b5 #cfc6c5 #dcd5d3')], (image, paper) => {
  layer(image, (one) => cover(one, 1, 2, 107, 32, (x, y) => ((x === 1 || x === 106) && (y === 2 || y === 31) ? null : y > 28 ? WOOD[2] : boards(WOOD, { board: 7, top: 2, seed: 3, base: 5 })(x, y))));
  cover(image, 6, 6, 102, 26, (x, y) => (y === 6 || x === 6 ? paper[5] : y === 25 || x === 101 ? paper[2] : paper[4]));
  for (const x of [4, 103]) image.set(x, 16, IRON[4]).set(x, 17, IRON[1]);
});

// ── La machine à pinces ──────────────────────────────────────────────────────

/** Trappe de sortie : une caisse ouverte. */
const chute = () => {
  const image = new Raster(64, 64);
  layer(image, (one) => {
    cover(one, 0, 6, 64, 64, (x, y) => (x < 5 || x > 58 ? tone(WOOD, x < 32 ? 5 - x * 0.4 : 3.4 - (x - 59) * 0.4) : y < 14 ? tone(WOOD, 5.6 - (y - 6) * 0.4) : mix('#1b0d17', '#4a2a22', (y - 14) / 90)));
  });
  pixels(image, 26, 24, ['....aaaa....', '....aaaa....', '....aaaa....', 'aaaaaaaaaaaa', '.aaaaaaaaaa.', '..aaaaaaaa..', '...aaaaaa...', '....aaaa....', '.....aa.....'], { a: gold[4] });
  return image;
};

// ── Tape-Taupiqueur ──────────────────────────────────────────────────────────

/** Un trou du plateau, cerclé de bois ; `front` : seulement le bord qui passe devant celui qui sort. */
const burrow = (front) => () => {
  const image = new Raster(64, 34);
  const [cx, cy] = [32, 15];
  const within = (x, y, rx, ry, dy = 0) => ((x + 0.5 - cx) / rx) ** 2 + ((y + 0.5 - cy - dy) / ry) ** 2 < 1;
  const whole = new Raster(64, 34);
  layer(whole, (one) =>
    cover(one, 0, 0, 64, 34, (x, y) => {
      if (within(x, y, 30, 13)) {
        const turn = (Math.atan2(y - cy, (x - cx) / 2) / TAU) * 12 + 12;
        return tone(WOOD, turn % 1 < 0.07 ? 2 : 5 - ((x - cx) / 30) * 0.7 - ((y - cy) / 13) * 0.5 + (hash(Math.floor(turn), 5) - 0.5) * 0.9);
      }
      return within(x, y, 30, 13, 4) ? tone(WOOD, 2.4 - ((x - cx) / 30) * 0.6) : null;
    }),
  );
  cover(whole, 0, 0, 64, 34, (x, y) => (!within(x, y, 24, 9) ? null : !within(x, y, 24, 9, 4) ? WOOD[1] : '#1b0d17'));
  for (let y = 0; y < 34; y++) for (let x = 0; x < 64; x++) if (whole.opaque(x, y) && (!front || (y > cy && !within(x, y, 24, 9)))) image.set(x, y, whole.get(x, y));
  return image;
};
/** L'auvent du stand, le même que sur la carte. */
const canopy = (half, stripes) => () => {
  const image = new Raster(half * 2 + 20, 66);
  awning(image, half + 10, 16, half, 36, green, { stripes, other: yellow, drop: 11, flare: 6 });
  return medallion(image, half + 10, 17, coral, SIGNS.mole, 16);
};
/** Maillet de bois : une bûche cerclée, un manche enrubanné. */
const mallet = () => {
  const image = new Raster(48, 54);
  layer(image, (one) => cover(one, 21, 20, 27, 52, (x, y) => tone(y > 39 && y < 50 ? (Math.floor((y + x * 0.6) / 4) % 2 ? coral : CREAM) : WOOD, 5 - (x - 21) * 0.5)));
  layer(image, (one) => {
    cover(one, 3, 3, 45, 25, (x, y) => {
      const curve = Math.sin(((y - 3) / 22) * Math.PI);
      const hoop = [9, 35].some((at) => x >= at && x < at + 4);
      return hoop ? tone(gold, 1.6 + curve * 2.6 - (y - 3) * 0.06) : tone(WOOD, 2 + curve * 2.8 - (y - 3) * 0.07 + (valueNoise(x / 8, y / 2, 5) > 0.42 ? -1 : 0));
    });
    for (const x of [3, 44]) for (const y of [3, 24]) one.data[(y * one.width + x) * 4 + 3] = 0;
  });
  return image;
};

// ── Les auto-tamponneuses ────────────────────────────────────────────────────

const CARS = [coral, blue, green, violet, orange, gold];
/** Une auto vue de haut, huit caps pour chaque couleur ; `front` : seulement ce qui passe devant le pilote. */
const cars = (front) => () =>
  sheet(52, 46, 8 * CARS.length, 1, (image, frame) => {
    const tint = CARS[Math.floor(frame / 8)];
    const a = ((frame % 8) / 8) * TAU;
    // 0 : vers nous, puis dans le sens des planches de Pokémon (2 : à droite).
    const [hx, hy] = [Math.sin(a), Math.cos(a)];
    const [cx, cy] = [26, 26];
    const whole = new Raster(52, 46);
    layer(whole, (one) => {
      for (let k = 7; k >= 0; k--) one.ellipse(cx, cy + k, 23, 15.5, (x, y, u, v) => (k > 0 ? tone(IRON, 1.6 - u * 0.8) : tone(IRON, 3.2 - u * 0.8 - v)));
      for (let k = 0; k < 6; k++) one.ellipse(cx, cy - k, 19.4 - k * 0.3, 12.6 - k * 0.2, (x, y, u, v) => (k < 5 ? tone(tint, 2 - u * 1.2) : tone(tint, 3.5 - u * 0.7 - v * 0.9)));
      // Bande claire sur le capot, siège, creux du pilote.
      for (let k = 6; k < 18; k++) one.ellipse(cx + hx * k, cy - 5 + hy * k * 0.62, 2.4, 1.8, CREAM[4]);
      one.ellipse(cx - hx * 2, cy - 6 - hy * 1.4, 11.4, 7.4, tint[0]);
    });
    layer(whole, (one) => {
      const [sx, sy] = [cx - hx * 12.5, cy - 7 - hy * 8];
      for (let k = 0; k < 7; k++) one.ellipse(sx, sy - k, 4 + Math.abs(hy) * 5, 2.6 + Math.abs(hx) * 3, tone(tint, k < 6 ? 2 : 4.4));
    });
    for (const s of [-1, 1]) {
      const [x, y] = [Math.round(cx + hx * 16 - hy * s * 7), Math.round(cy - 4 + hy * 10 + hx * s * 4.6)];
      if (hy > -0.5) pixels(whole, x - 1, y - 1, ['ab', 'bc'], { a: '#ffffff', b: '#ffe48d', c: '#f0a63c' });
    }
    for (let y = 0; y < 46; y++)
      for (let x = 0; x < 52; x++) {
        if (!whole.opaque(x, y)) continue;
        const [ox, oy] = [(x + 0.5 - cx + hx * 2) / 11.4, (y + 0.5 - cy + 6 + hy * 1.4) / 7.4];
        const isBefore = y > cy - 6 - hy * 1.4 && ox * ox + oy * oy >= 1;
        if (!front || isBefore) image.set(x, y, whole.get(x, y));
      }
  });
/** Couronne de qui mène la course. */
const crown = () => {
  const image = new Raster(18, 13);
  layer(image, (one) => cover(one, 2, 1, 16, 11, (x, y) => (y >= 7 || Math.abs(((x + 0.5 - 2) % 4.67) - 2.33) < (y - 1) * 0.42 ? (y === 9 && x % 4 === 0 ? coral[3] : tone(gold, 4.8 - (x - 2) * 0.16 - (y > 8 ? 1 : 0))) : null)));
  return image;
};
const bolt = () => {
  const image = new Raster(26, 28);
  layer(image, (one) => one.ellipse(13, 14, 11, 12, ball(teal, 3, 1.4)));
  layer(image, (one) => one.polygon([[15, 4], [7, 15], [12, 15], [10, 24], [19, 11], [14, 11]], yellow[4]), teal[0]);
  return image;
};

// ── Le chamboule-tout ────────────────────────────────────────────────────────

const LEAFY = ramp('#1d5038 #2f7a44 #55a84f #9bd66a');
/** Les fruits des étiquettes : cerises, baie bleue, poire, citron. */
const FRUITS = [
  ['....gg...', '...g..g..', '..g...g..', '.rr...rr.', 'rwrr.rwrr', 'rrrd.rrrd', '.rd...rd.'],
  ['...gg....', '..ggGg...', '.rrrrrr..', 'rwwrrrrr.', 'rwrrrrrd.', 'rrrrrrdd.', '.rrrddd..'],
  ['....g....', '...gG....', '...rr....', '..rwrr...', '.rwrrrd..', '.rrrrrd..', '..rrdd...'],
  ['.....gg..', '..rrrg...', '.rwwrrr..', 'rwrrrrrr.', 'rrrrrrrd.', '.rrrrdd..', '...ddr...'],
];
const JUICE = [
  { r: '#e2434a', w: '#ffc2b0', d: '#9c2438' },
  { r: '#4a78d8', w: '#c4dcff', d: '#2f3f94' },
  { r: '#7fc04a', w: '#e8f7a8', d: '#3f8440' },
  { r: '#f7c33c', w: '#fff3b4', d: '#c9812a' },
];
const BARK = ramp('#3c2430 #5c3630 #7d4b35 #a1683f #c08a50 #dcb27c');
const ROPE = ramp('#7a5236 #a67747 #cda066 #e8c78c #f8e4b4');
const rope = () => cover(new Raster(6, 8), 0, 0, 6, 8, (x, y) => (x === 0 || x === 5 ? INK : tone(ROPE, 3.2 - x * 0.3 - ((y + x) % 4 === 0 ? 1.4 : 0))));
/** Portique : la poutre et ses poteaux, à répéter. */
const beam = () => cover(new Raster(76, 14), 0, 0, 76, 14, (x, y) => (y === 0 || y === 13 ? INK : y === 1 ? WOOD[6] : tone(WOOD, 5 - y * 0.24 + (valueNoise(((x % 76) / 76) * 9, y / 1.8, 8) > 0.4 && x > 2 && x < 73 ? -1 : 0))));
const post = () => cover(new Raster(16, 40), 0, 0, 16, 40, (x, y) => (x === 0 || x === 15 ? INK : tone(WOOD, 5.4 - x * 0.24 + (valueNoise(x / 1.8, y / 9, 4) > 0.42 && y > 3 && y < 36 ? -1 : 0))));
/** Fanions de la fête sur leur ficelle. */
const pennants = () =>
  cover(new Raster(120, 18), 0, 0, 120, 18, (x, y) => {
    const tint = [coral, yellow, teal, blue, orange][Math.floor(x / 24)];
    const k = (x % 24) + 0.5 - 12;
    const reach = (17 - y) * 0.56;
    if (y < 2) return ROPE[y ? 0 : 2];
    return Math.abs(k) > reach ? null : Math.abs(k) > reach - 1.2 ? INK : tone(tint, 3.8 - (y - 2) * 0.06 - (k > 0 ? 0.8 : 0));
  });

// ── Le tir aux ballons ───────────────────────────────────────────────────────

const RAINBOW = [coral, orange, yellow, green, blue, violet];
/** Fléchette, pointe en haut : l'acier, le fût de laiton, l'empennage de couleur. */
const darts = each(18, 34, [coral, blue, green, yellow], (image, tint) => {
  layer(image, (one) => {
    cover(one, 8, 1, 10, 10, (x) => IRON[x === 8 ? 5 : 3]);
    cover(one, 6, 9, 12, 20, (x, y) => tone(gold, 4.6 - (x - 6) * 0.5 - (y % 3 === 0 ? 1.4 : 0)));
    cover(one, 8, 20, 10, 32, (x) => WOOD[x === 8 ? 5 : 3]);
    cover(one, 2, 20, 16, 33, (x, y) => (Math.abs(x + 0.5 - 9) > Math.min((y - 19) * 1.2, 6.6 - Math.max(0, y - 30)) || (y > 30 && Math.abs(x + 0.5 - 9) < 2) ? null : x === 8 || x === 9 ? CREAM[4] : tone(tint, (x < 9 ? 4 : 2.6) - ((y + x) % 5 === 0 ? 0.8 : 0))));
  });
});
/** Planches debout, un peu passées, à répéter dans les deux sens. */
const plank = () =>
  cover(new Raster(96, 96), 0, 0, 96, 96, (x, y) => {
    const n = Math.floor(x / 16);
    const k = x % 16;
    const cut = Math.floor(hash(n, 3) * 96);
    if (k === 15 || y === cut) return BOARD[0];
    if ((k === 4 || k === 11) && (y - cut + 192) % 96 === 5) return BOARD[0];
    const grain = Math.sin((y / 96) * TAU * 2 + n * 2) * 0.5 + valueNoise(k / 1.6 + n * 11, Math.abs(y - 48) / 11, 7);
    return tone(BOARD, 2.6 + (k === 0 ? 1 : 0) + (hash(n, 9) - 0.5) * 0.9 + (grain > 0.75 ? 0.9 : grain < -0.75 ? -0.9 : 0));
  });
/** Drap blanc : des plis à peine marqués, à répéter en largeur comme en hauteur. */
const sheetCloth = () => cover(new Raster(80, 80), 0, 0, 80, 80, (x, y) => {
  const fold = Math.sin((x / 80) * TAU * 2 + Math.sin((y / 80) * TAU) * 0.5) + Math.sin((x / 80) * TAU * 5 + 1) * 0.4;
  return fold < -1.1 ? '#f2e8d4' : fold < -0.6 ? '#f8f0e0' : '#fdf8ec';
});
/** Dalles de pierre grise, à répéter. */
const slab = () => cover(new Raster(80, 64), 0, 0, 80, 64, (x, y) => {
  const row = Math.floor(y / 16);
  const along = (x + row * 13) % 80;
  const cuts = [[0, 22, 50, 80], [0, 30, 54, 80], [0, 18, 46, 80], [0, 26, 58, 80]][row];
  const n = cuts.findLastIndex((cut) => cut <= along);
  const [k, wide, v] = [along - cuts[n], cuts[n + 1] - cuts[n], y % 16];
  if (k === wide - 1 || v === 15 || ((k === 0 || k === wide - 2) && (v === 0 || v === 14))) return SLAB[0];
  return tone(SLAB, 2.2 + (k === 0 || v === 0 ? 1 : 0) - (v === 14 || k === wide - 2 ? 0.9 : 0) + (hash(row, n, 4) - 0.5) * 1.2 + valueNoise(x / 5, y / 3, 6) * 0.5);
});
const SLAB = ramp('#3a3a4c #4c4d60 #5b5d70 #6c6f80 #80838f');
const BOARD = ramp('#5b3a35 #7b5142 #916450 #a67759 #ba8c69');
/** Cible peinte à même les planches, usée par les fêtes. */
const bull = () =>
  cover(new Raster(180, 180), 0, 0, 180, 180, (x, y) => {
    const d = Math.hypot(x - 89.5, y - 89.5);
    if (d > 88 || x % 16 === 9 || valueNoise(x / 2.4, y / 7, 12) > 0.62) return null;
    const ring = Math.floor(d / 17.7);
    return ring % 2 ? '#e2cbaad8' : ring === 0 ? '#c9534bd8' : '#b9564fd8';
  });

// ── La cloche de force ───────────────────────────────────────────────────────

/** Un étage du mât, à empiler : deux rondins, des planches peintes dont la couleur monte avec lui, une glissière de fer. */
const tower = each(56, 32, [blue, teal, green, yellow, orange, coral], (image, tint, i) =>
  cover(image, 0, 0, 56, 32, (x, y) => {
    if (x < 10 || x > 45) {
      const k = x < 10 ? x : x - 46;
      if (k === 0 || k === 9) return INK;
      // Un cerclage de fer à chaque étage.
      if (y > 13 && y < 19) return y === 14 || y === 18 ? IRON[1] : k === 4 && y === 16 ? IRON[5] : tone(IRON, 3.6 - k * 0.22);
      return tone(WOOD, 5.6 - k * 0.42 + (valueNoise(k / 1.6, (y + i * 32) / 8, 4) > 0.4 ? -1 : 0));
    }
    const mid = Math.abs(x - 27.5);
    if (mid < 5) return mid > 4 ? INK : mid > 3 ? IRON[x < 28 ? 4 : 1] : mid > 2 ? IRON[x < 28 ? 2 : 3] : '#1b1626';
    if (y === 31) return tint[0];
    // Peinture usée : le bois revient par endroits.
    const worn = valueNoise(x / 5, (y + i * 37) / 2.4, 11);
    if (worn > 0.6) return tone(WOOD, 3.6);
    if (y % 8 === 0 && (x < 16 || x > 39)) return CREAM[y ? 3 : 5];
    return tone(tint, (y === 1 ? 4.4 : 3.3) - (x < 13 ? 1 : 0) + (worn < -0.35 ? 0.6 : 0) - (x > 28 ? 0.5 : 0));
  }),
);
/** Le petit toit de bois qui abrite la cloche, en haut du mât. */
const belfry = () => {
  const image = new Raster(100, 76);
  for (const x of [22, 68]) layer(image, (one) => cover(one, x, 24, x + 10, 74, (px, y) => tone(WOOD, 5.6 - (px - x) * 0.42 + (valueNoise(px / 1.6, y / 8, 4) > 0.4 ? -1 : 0))));
  for (const side of [0, 1]) layer(image, (one) => one.stroke([side ? 67 : 33, 46], [side ? 63 : 37, 41], [side ? 58 : 42, 38], 3.4, 3.4, (x, y, u) => tone(WOOD, 3.8 - u)));
  layer(image, (one) => cover(one, 14, 32, 86, 40, (x, y) => tone(WOOD, 5.2 - (y - 32) * 0.36 + (valueNoise(x / 9, y / 1.8, 8) > 0.4 ? -1 : 0))));
  // Deux pans de bardeaux.
  layer(image, (one) => cover(one, 4, 6, 96, 33, (x, y) => {
    const slope = Math.abs(x - 49.5) * 0.42;
    const v = y - 9 - slope;
    if (v < 0 || v > 13) return null;
    const row = Math.floor(v / 4.4);
    const at = (Math.abs(x - 49.5) + row * 4) % 9;
    return tone(coral, (x < 50 ? 3.8 : 2.7) + (v % 4.4 < 1 ? 0.8 : 0) - (at < 1 || v % 4.4 > 3.4 ? 1.3 : 0) + (hash(Math.floor((Math.abs(x - 49.5) + row * 4) / 9), row, x < 50 ? 1 : 2) - 0.5) * 0.8);
  }));
  layer(image, (one) => cover(one, 40, 0, 60, 20, (x, y) => (star(x - 49.5, y - 10, 10) ? (x + y < 58 ? gold[5] : gold[3]) : null)));
  return image;
};
/** Cloche de bronze, son anse et son battant. */
const bell = () => {
  const image = new Raster(44, 44);
  layer(image, (one) => one.ellipse(22, 5, 5, 4.4, (x, y, u, v) => (Math.hypot(u, v) < 0.45 ? null : tone(IRON, 3.4 - u - v))));
  layer(image, (one) => one.ellipse(22, 39, 4.6, 4, (x, y, u, v) => tone(IRON, 3 - u - v)));
  layer(image, (one) => cover(one, 2, 8, 42, 39, (x, y) => {
    const t = (y - 8) / 27;
    const wide = t < 0.2 ? lerp(5, 10, Math.sqrt(t / 0.2)) : lerp(10, 18.5, ((t - 0.2) / 0.8) ** 2.4);
    const u = (x + 0.5 - 22) / wide;
    if (Math.abs(u) > 1 || y > 35 + Math.sqrt(1 - u * u) * 2.6) return null;
    const v = y - Math.sqrt(1 - u * u) * 2.6;
    if ((v > 14 && v < 15.6) || (v > 27 && v < 28.6)) return tone(gold, 1.6 - u);
    return tone(gold, 3.3 - u * 1.7 + (Math.abs(u + 0.45) < 0.13 ? 1.4 : 0) + (v > 31 ? 0.6 : 0));
  }));
  return image;
};
/** L'estrade : un plancher sur un muret de pierre, un étai de chaque côté du mât. */
const pad = () => {
  const image = new Raster(150, 78);
  const foot = 97;
  for (const side of [-1, 1]) layer(image, (one) => one.stroke([foot + side * 26, 6], [foot + side * 33, 22], [foot + side * 42, 42], 6, 6, (x, y, u) => tone(WOOD, 4.4 - u * 1.4)));
  layer(image, (one) => {
    cover(one, 2, 30, 148, 57, (x, y) => boards(WOOD, { board: 9, top: 30, seed: 3, base: 5 })(x, y));
    cover(one, 2, 57, 148, 76, (x, y) => {
      const row = Math.floor((y - 57) / 10);
      const at = (x + row * 11) % 23;
      const v = (y - 57) % 10;
      return at === 0 || v === 9 ? '#4a3038' : tone(ramp('#5a3b3a #7a5048 #946655 #ad7e66 #c79a7d'), 2.4 + (v === 0 || at === 1 ? 1.2 : 0) - (v > 6 ? 0.8 : 0) + (hash(Math.floor((x + row * 11) / 23), row, 7) - 0.5) * 1.4);
    });
  });
  cover(image, 2, 55, 148, 58, (x, y) => (y === 55 ? WOOD[6] : y === 56 ? WOOD[3] : INK));
  cover(image, 2, 58, 148, 61, () => '#2a1520aa');
  // L'ombre du mât sur le plancher.
  cover(image, foot - 26, 40, foot + 44, 47, (x, y) => (x < foot + 44 - (y - 40) * 2 ? '#2a152055' : null));
  return image;
};
/** Ce que l'on frappe : une rondelle de tronc coiffée de cuir clouté. */
const target = () => {
  const image = new Raster(44, 30);
  layer(image, (one) => {
    for (let k = 12; k >= 0; k--) one.ellipse(22, 12 + k, 18, 8, (x, y, u) => (k > 9 || k < 3 ? tone(IRON, 3 - u * 1.4) : tone(BARK, 2.8 - u * 1.8 + (valueNoise(x / 1.6, k / 5, 3) > 0.35 ? -1 : 0))));
    one.ellipse(22, 10, 18, 8, (x, y, u, v) => {
      const r = Math.hypot(u, v);
      const nail = (Math.atan2(v, u) / TAU) * 12 + 12;
      return r > 0.8 ? (nail % 1 < 0.4 ? gold[5] : coral[1]) : r > 0.5 ? tone(coral, 3.2 - u - v) : r > 0.28 ? CREAM[4] : tone(coral, 3.4 - v);
    });
  });
  return image;
};
/** Le poids qui grimpe : un curseur de laiton. */
const puck = () => {
  const image = new Raster(34, 20);
  layer(image, (one) => cover(one, 2, 4, 32, 16, (x, y) => ((x < 4 || x > 29) && (y < 6 || y > 13) ? null : tone(gold, 4.6 - (y - 4) * 0.3 + (y === 5 ? 1 : 0)))));
  layer(image, (one) => one.ellipse(17, 10, 7.4, 7.4, (x, y, u, v) => (Math.hypot(u, v) > 0.76 ? tone(IRON, 3.6 - u - v) : tone(coral, 3.2 - (u + v) * 1.7))));
  return image;
};
/** La grosse masse : une bille de bois cerclée de fer, un manche gainé de cuir. */
const hammer = () => {
  const image = new Raster(58, 72);
  layer(image, (one) => cover(one, 26, 24, 32, 70, (x, y) => (y > 50 && y < 68 ? tone(coral, 3.6 - (x - 26) * 0.4 - ((y + Math.floor((x - 26) * 0.7)) % 5 === 0 ? 1.6 : 0)) : tone(WOOD, 5.4 - (x - 26) * 0.6))));
  layer(image, (one) => {
    cover(one, 2, 2, 56, 30, (x, y) => {
      const k = Math.min(x - 2, 55 - x);
      const inset = k < 3 ? 1.6 - k * 0.6 : 0;
      const v = (y + 0.5 - 16) / (14 - inset);
      if (Math.abs(v) > 1) return null;
      const light = 3.7 - v * 1.9 + (Math.abs(v + 0.5) < 0.09 ? 1 : 0);
      if (k < 9) return k === 8 ? IRON[1] : tone(IRON, light + 0.2);
      if (k > 11 && k < 15) return tone(IRON, light - 0.6);
      return tone(WOOD, light + 0.4 + (valueNoise(x / 9, y / 1.9, 5) > 0.38 ? -1 : 0));
    });
    for (const x of [15, 42]) for (const y of [9, 22]) one.set(x, y, IRON[5]);
  });
  layer(image, (one) => cover(one, 21, 8, 37, 25, (x, y) => (star(x - 28.5, y - 16.5, 7.4) ? gold[y < 17 ? 5 : 4] : null)), WOOD[1]);
  return image;
};

// ── Les trois gobelets ───────────────────────────────────────────────────────


// ── Le flipper ───────────────────────────────────────────────────────────────


// ── La machine à pièces ──────────────────────────────────────────────────────

/** Pièce couchée : ordinaire, dorée, étoile, « +5 ». */
/** Chaque pièce en quatre tailles, du fond de la machine vers le bord : elles restent nettes. */
const SIZES = [0.8, 0.87, 0.94, 1];

// ── Le basket ────────────────────────────────────────────────────────────────

/** Socle de pierres où le poteau est planté. */
const footing = () => {
  const image = new Raster(56, 26);
  const stone = (x, y, u, v) => tone(IRON, 2.9 - u * 0.8 - v * 1.3 + valueNoise(x / 3, y / 3, 5) * 0.5);
  for (const [x, y, w, h] of [[16, 11, 10, 7], [40, 11, 10, 7], [28, 9, 9, 6], [10, 17, 8, 6], [46, 17, 8, 6], [22, 18, 10, 6.6], [36, 18, 9, 6.6]]) layer(image, (one) => one.ellipse(x, y, w, h, stone));
  pixels(image, 3, 19, ['..g..g', '.gg.g.', 'gGgGg.'], { g: LEAFY[1], G: LEAFY[3] });
  pixels(image, 47, 18, ['g..g..', '.g.gg.', '.gGgGg'], { g: LEAFY[1], G: LEAFY[3] });
  return image;
};
/** Filet de corde, noué tout autour de l'arceau : la moitié du fond puis celle de devant, au repos, gonflée en haut, puis en bas. */
const net = each(64, 62, [0, 1, 2, 3, 4, 5], (image, cell) => {
  const isFront = cell > 2;
  const pose = cell % 3;
  const long = [40, 42, 45][pose];
  const half = (h) => lerp(27.5, 14.5, Math.min(1, h / long) ** 0.6) + (pose === 1 ? 5 * Math.exp(-(((h - 15) / 9) ** 2)) : pose === 2 ? 5 * Math.exp(-(((h - 33) / 9) ** 2)) : 0);
  const paint = (one) => {
    for (let x = 0; x < 64; x++)
      for (let y = 0; y < 62; y++) {
        // Le milieu de l'arceau est à la hauteur 11 : chaque maille suit le même cercle, vu de biais.
        let h = y - 11;
        for (let k = 0; k < 8; k++) {
          const u = Math.min(1, Math.abs(x + 0.5 - 32) / half(Math.max(0, h)));
          h = y - 11 - (isFront ? 1 : -1) * Math.sqrt(1 - u * u) * half(Math.max(0, h)) * 0.27;
        }
        const u = (x + 0.5 - 32) / half(Math.max(0, h));
        if (h < 0 || h > long || Math.abs(u) > 1) continue;
        const turn = Math.asin(u) * 1.6 + (isFront ? 0 : 0.25);
        const [a, b] = [(((turn + h / 14) % 1) + 1) % 1, (((turn - h / 14) % 1) + 1) % 1];
        const isLoop = h < 3 && Math.min(a, b) < 0.3;
        if (a < 0.17 || b < 0.17 || isLoop) one.set(x, y, isFront ? CREAM[a < 0.2 && b < 0.2 ? 5 : u < 0.2 ? 4 : 3] : '#a98f86');
      }
  };
  if (isFront) layer(image, paint, '#7a5b58');
  else paint(image);
});

/** Identifiant → dessin, dans items/. */
export const STANDS = {
  play_floor: floor, play_bulb: bulb, play_pow: pow,
  play_sign: sign,
  play_chute: chute,
  play_burrow: burrow(false), play_lip: burrow(true), play_canopy: canopy(108, 9), play_canopy_wide: canopy(168, 13), play_mallet: mallet,
  play_car: cars(false), play_car_front: cars(true), play_bolt: bolt, play_crown: crown,
  play_beam: beam, play_post: post, play_rope: rope, play_pennant: pennants,
  play_dart: darts, play_plank: plank, play_sheet: sheetCloth, play_slab: slab, play_bull: bull,
  play_tower: tower, play_belfry: belfry, play_bell: bell, play_pad: pad, play_target: target, play_puck: puck, play_hammer: hammer,
  play_footing: footing, play_mesh: net,
};
