// L'intérieur des stands de la fête foraine : tentures à répéter, et tout ce que l'on touche, tire ou lance.
import { Raster, clamp, cover, INK, lerp, mix, sheet, TAU, valueNoise } from './kit.mjs';
import { WOOD, pixels, ramp } from './art.mjs';
import { boards, hash } from './build.mjs';
import { layer } from './objects.mjs';
import { ball, bulbs, CREAM, PAINT } from './fair.mjs';

const { coral, blue, green, yellow, violet, pink, teal, orange, navy, gold } = PAINT;
const IRON = ramp('#241f33 #45425c #6d6c88 #9d9fb4 #cdd2da #f1f3f6');
const tone = (colors, value) => colors[clamp(Math.round(value), 0, colors.length - 1)];
/** Ordre des couleurs dans les tentures : voir TINT dans src/minigames/booth.ts. */
const CLOTHS = [coral, teal, violet, orange, green, pink, blue, yellow, navy];
/** Étoile à cinq branches : la distance au centre qu'elle atteint dans cette direction. */
const star = (dx, dy, r) => Math.hypot(dx, dy) < r * (0.42 + Math.abs(((((Math.atan2(dx, -dy) / TAU) * 5 + 5.5) % 1) + 1) % 1 - 0.5) * 1.16);
const each = (w, h, list, draw) => () => sheet(w, h, list.length, 1, (image, i) => draw(image, list[i], i));

// ── Tentures et boiseries, à répéter ─────────────────────────────────────────

/** Auvent vu de face : une rayure de couleur, une rayure crème. */
const awning = each(40, 40, CLOTHS, (image, tint) =>
  cover(image, 0, 0, 40, 40, (x, y) => {
    const colors = x < 20 ? tint : CREAM;
    const k = x % 20;
    if (y < 26) return y === 25 ? colors[1] : tone(colors, 4.4 - y * 0.07 + (k === 0 ? 0.8 : k > 17 ? -0.9 : 0));
    const low = 30 + 8 * Math.sqrt(1 - ((k + 0.5) / 10 - 1) ** 2);
    return y > low ? null : y > low - 1.5 ? INK : tone(colors, y < 28 ? 1.6 : 2.7);
  }),
);

/** Rideau plissé, à répéter dans les deux sens. */
const drape = each(40, 40, CLOTHS, (image, tint) => cover(image, 0, 0, 40, 40, (x) => tone(tint, 2 + Math.sin((x / 20) * TAU) * 1 + Math.sin((x / 40) * TAU + 1) * 0.6)));

/** Lambrequin : un drapé qui retombe entre deux embrasses, frangé d'or. */
const swag = each(60, 40, CLOTHS, (image, tint) =>
  cover(image, 0, 0, 60, 40, (x, y) => {
    const u = (x + 0.5) / 30 - 1;
    const low = 13 + 18 * Math.sqrt(1 - u * u);
    if (y > low + 6) return null;
    if (y > low + 5) return INK;
    if (y > low) return y < low + 2 ? gold[4] : (x + y) % 2 ? gold[3] : gold[2];
    if (y < 5) return y < 2 ? gold[5] : y < 4 ? gold[3] : gold[1];
    return tone(tint, 2.3 + Math.sin((y - 5) / (low - 4) * 9 + u * u * 3) * 1.1 - Math.abs(u) * 0.5);
  }),
);

/** Comptoir : le plateau vu d'en haut, puis la façade à panneaux. */
const counter = each(48, 56, CLOTHS, (image, tint) => {
  cover(image, 0, 0, 48, 16, (x, y) => (y === 0 ? WOOD[6] : y > 13 ? WOOD[2] : boards(WOOD, { board: 5, top: 0, seed: 5, base: 5 })(x, y)));
  cover(image, 0, 16, 48, 56, (x, y) => {
    const inside = x > 6 && x < 42 && y > 24 && y < 50;
    const edge = inside && (x === 7 || y === 25);
    return y < 20 ? tint[1] : edge ? tint[1] : inside && (x === 41 || y === 49) ? tint[4] : tone(tint, inside ? 2.6 : 3.2);
  });
  layer(image, (one) => cover(one, 14, 27, 34, 47, (x, y) => (star(x - 23.5, y - 37.5, 9) ? tone(CREAM, 4.6 - (y - 30) * 0.1) : null)), tint[1]);
});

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

/** Pince ouverte, à demi fermée, fermée : trois griffes sous une calotte. */
const claw = each(56, 48, [1, 0.62, 0.3], (image, open) => {
  const c = 28;
  layer(image, (one) => {
    for (const s of [-1, 1]) {
      const [knee, tip] = [c + s * (9 + 14 * open), c + s * (3 + 15 * open)];
      one.stroke([c + s * 6, 14], [knee + s * 3, 18], [knee, 30], 3, 2.6, (x) => IRON[x < knee ? 4 : 3]);
      one.stroke([knee, 30], [knee, 38], [tip, 44], 2.6, 1.6, IRON[s < 0 ? 4 : 3]);
    }
    one.stroke([c, 14], [c, 24], [c, 36 - open * 2], 2.2, 1.6, IRON[2]);
  });
  layer(image, (one) => {
    one.rect(c - 3, 0, 6, 8, IRON[3]);
    one.fill(c - 11, 4, c + 11, 18, (x, y) => ((x + 0.5 - c) / 10.5) ** 2 + ((y - 17) / 12) ** 2 < 1, (x, y, u) => tone(coral, 3.3 - u * 1.4 - (y - 8) * 0.06));
    cover(one, c - 11, 16, c + 11, 19, (x) => tone(gold, 3.8 - (x - c) * 0.1));
  });
});
/** Trappe de sortie. */
const chute = () => {
  const image = new Raster(64, 64);
  layer(image, (one) => {
    one.fill(0, 6, 64, 64, (x, y) => (x < 4 || x > 59) && y > 6, (x) => tone(gold, x < 32 ? 4 : 2.5));
    cover(one, 0, 6, 64, 14, (x, y) => tone(gold, 4.6 - (y - 6) * 0.4));
    cover(one, 4, 14, 60, 64, (x, y) => mix('#160a1c', violet[1], (y - 14) / 80));
  });
  pixels(image, 26, 24, ['....aaaa....', '....aaaa....', '....aaaa....', 'aaaaaaaaaaaa', '.aaaaaaaaaa.', '..aaaaaaaa..', '...aaaaaa...', '....aaaa....', '.....aa.....'], { a: gold[4] });
  return image;
};
const ribbon = () => pixels(new Raster(15, 11), 1, 1, ['aa.....aa....', 'abba.abba....', 'abbbabbba....', 'abbaaabba....', 'aa.aaa.aa....', '..ab.ba......', '..a...a......'], { a: pink[2], b: pink[4] });

// ── Tape-Taupiqueur ──────────────────────────────────────────────────────────

const EARTH = ramp('#4a2a22 #6e4229 #93592f #b87b45 #d6a262 #eccb8e');
/** Une taupinière bosselée ; `front` : seulement le bourrelet qui passe devant celui qui sort. */
const burrow = (front) => () => {
  const image = new Raster(70, 40);
  const [cx, cy] = [35, 19];
  // Le contour fait des mottes ; le trou, lui, reste bien rond.
  const lumps = (a) => 1 + 0.05 * Math.sin(a * 7 + 1) + 0.04 * Math.sin(a * 11 + 4);
  const inHole = (x, y) => ((x + 0.5 - cx) / 21) ** 2 + ((y + 0.5 - cy) / 7.5) ** 2 < 1;
  const whole = new Raster(70, 40);
  layer(whole, (one) =>
    cover(one, 0, 0, 70, 40, (x, y) => {
      const [dx, dy] = [(x + 0.5 - cx) / 31, (y + 0.5 - cy - 3) / (y > cy + 3 ? 14.5 : 12)];
      const edge = lumps(Math.atan2(dy, dx));
      const d = Math.hypot(dx, dy) / edge;
      if (d > 1) return null;
      const clod = Math.sin(x * 0.9 + Math.sin(y * 0.8) * 2) * Math.sin(y * 1.1 + x * 0.25) > 0.55 ? 0.9 : 0;
      return tone(EARTH, 4.7 - d * 2.3 - dy * 0.7 - dx * 0.5 + clod);
    }),
  );
  cover(whole, 0, 0, 70, 40, (x, y) => {
    if (!inHole(x, y)) return null;
    // La paroi du fond prend encore un peu de jour.
    return inHole(x, y + 4) ? (y < cy ? '#2a1520' : '#1b0d17') : y < cy ? '#5a3226' : '#1b0d17';
  });
  for (const [x, y, w] of [[9, 24, 3], [57, 27, 3], [24, 32, 4], [47, 31, 2]]) cover(whole, x, y, x + w, y + 2, (_, py) => EARTH[py === y ? 5 : 2]);
  for (let y = 0; y < 40; y++) for (let x = 0; x < 70; x++) if (whole.opaque(x, y) && (!front || (y > cy && !inHole(x, y)))) image.set(x, y, whole.get(x, y));
  return image;
};
/** Talus de pierre, à répéter en largeur : trois rangées de blocs ronds, comme les falaises de la carte. */
const ROCK = ramp('#351f2c #553337 #78493d #9c6748 #bf8b59 #dcb27c');
const bank = () => {
  const width = 192;
  const rows = [0, 1, 2].map((r) => {
    const starts = [0];
    while (width - starts.at(-1) > 24) starts.push(starts.at(-1) + 12 + Math.floor(hash(r, starts.length, 6) * 9));
    return starts;
  });
  return cover(new Raster(width, 42), 0, 0, width, 42, (x, y) => {
    const r = Math.floor(y / 14);
    const along = (x + r * 7) % width;
    const n = rows[r].findLastIndex((start) => start <= along);
    const [a, b] = [rows[r][n], rows[r][n + 1] ?? width];
    const [u, v] = [((along - a + 0.5) / (b - a)) * 2 - 1, (((y % 14) + 0.5) / 14) * 2 - 1];
    const round = Math.abs(u) ** 3.4 + Math.abs(v) ** 3.4;
    if (round > 1) return ROCK[0];
    if (round > 0.78 && (u > 0.2 || v > 0.2)) return ROCK[1];
    const light = 0.62 - v * 0.34 - u * 0.2 + valueNoise(along / 4.5 + r * 9, y / 3.4, 2) * 0.16 + (hash(a, r) - 0.5) * 0.16;
    return ROCK[clamp(Math.round(light * 5) - (y < 6 ? 2 : 0), 0, 5)];
  });
};
/** Maillet de bois : une bûche cerclée, un manche enrubanné. */
const mallet = () => {
  const image = new Raster(64, 72);
  layer(image, (one) => {
    cover(one, 28, 28, 36, 70, (x, y) => tone(y > 54 && y < 66 ? (Math.floor((y + x * 0.6) / 4) % 2 ? coral : CREAM) : WOOD, 5 - (x - 28) * 0.42));
  });
  layer(image, (one) => {
    cover(one, 5, 5, 59, 33, (x, y) => {
      const curve = Math.sin(((y - 5) / 28) * Math.PI);
      const hoop = [13, 47].some((at) => x >= at && x < at + 5);
      const grain = valueNoise(x / 9, y / 2.2, 5) > 0.42 ? -1 : 0;
      return hoop ? tone(gold, 1.6 + curve * 2.6 - (y - 5) * 0.05) : tone(WOOD, 2 + curve * 2.7 - (y - 5) * 0.06 + grain);
    });
    for (const x of [5, 58]) for (const y of [5, 32]) one.data[(y * one.width + x) * 4 + 3] = 0;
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
/** Garde-fou de la piste, à répéter. */
const rail = () => cover(new Raster(32, 20), 0, 0, 32, 20, (x, y) => (y === 0 || y === 19 ? INK : y < 3 ? CREAM[y === 1 ? 5 : 3] : (Math.floor((x + y) / 8) % 2 ? yellow : navy)[y > 15 ? 2 : 3]));
const bolt = () => {
  const image = new Raster(26, 28);
  layer(image, (one) => one.ellipse(13, 14, 11, 12, ball(teal, 3, 1.4)));
  layer(image, (one) => one.polygon([[15, 4], [7, 15], [12, 15], [10, 24], [19, 11], [14, 11]], yellow[4]), teal[0]);
  return image;
};

// ── Le chamboule-tout ────────────────────────────────────────────────────────

const cans = each(26, 30, [coral, blue, green, yellow, gold, violet], (image, tint, i) => {
  layer(image, (one) => {
    cover(one, 2, 5, 24, 26, (x, y) => {
      const u = (x + 0.5 - 13) / 11;
      return y < 8 || y > 23 ? tone(IRON, 3.8 - u * 1.4) : tone(tint, 3.4 - u * 1.4 + (i === 4 && Math.abs(u + 0.4) < 0.12 ? 1.5 : 0));
    });
    one.ellipse(13, 26, 11, 2.6, (x, y, u) => (y > 25 ? tone(IRON, 2.8 - u) : null));
    one.ellipse(13, 5, 11, 3.4, (x, y, u, v) => (Math.hypot(u, v) > 0.78 ? IRON[5] : tone(IRON, 3.4 + v)));
  });
  if (i === 4) layer(image, (one) => cover(one, 5, 9, 21, 24, (x, y) => (star(x - 12.5, y - 16, 7) ? CREAM[5] : null)), gold[1]);
  else image.ellipse(13, 15.5, 6, 6, (x, y, u, v) => (Math.abs(v) < 0.16 ? tint[0] : Math.hypot(u, v) < 0.32 ? CREAM[5] : v < 0 ? tint[1] : CREAM[4]));
});
/** Fourche du lance-pierre. */
const sling = () => {
  const image = new Raster(72, 64);
  layer(image, (one) => {
    const wood = (x, y, u) => tone(WOOD, 4.6 - u * 1.6);
    one.stroke([36, 64], [36, 46], [36, 40], 6, 5.4, wood);
    one.stroke([36, 42], [14, 38], [10, 8], 5.4, 4.6, wood);
    one.stroke([36, 42], [58, 38], [62, 8], 5.4, 4.6, wood);
  });
  for (const x of [10, 62]) layer(image, (one) => cover(one, x - 6, 6, x + 6, 14, (px, y) => tone(coral, 3.4 - (y - 6) * 0.2)));
  return image;
};
/** L'étagère, ses deux cordes nouées aux bouts. */
const shelf = () => {
  const image = new Raster(204, 24);
  layer(image, (one) => {
    cover(one, 2, 5, 202, 12, (x, y) => boards(WOOD, { board: 8, top: 5, seed: 12, base: 5 })(x, y));
    cover(one, 2, 12, 202, 18, (x, y) => tone(WOOD, 2.8 - (y - 12) * 0.2 + (valueNoise(x / 8, y / 2, 3) > 0.4 ? -1 : 0)));
  });
  for (const x of [14, 184]) layer(image, (one) => cover(one, x, 0, x + 6, 22, (px, y) => tone(ROPE, 3.4 - (px - x) * 0.35 - ((y + px) % 4 === 0 ? 1.4 : 0))));
  return image;
};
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
const softball = () => {
  const image = new Raster(24, 24);
  layer(image, (one) => one.ellipse(12, 12, 10, 10, (x, y, u, v) => (Math.abs(Math.abs(u) - 0.72 + v * v * 0.5) < 0.1 ? coral[3] : tone(CREAM, 4 - u * 0.8 - v * 1.2))));
  return image;
};

// ── Le tir aux ballons ───────────────────────────────────────────────────────

const RAINBOW = [coral, orange, yellow, green, blue, violet];
const balloons = each(34, 56, [coral, blue, green, yellow, pink, gold, null], (image, tint) => {
  for (let k = 0; k < 14; k++) image.set(17 + Math.round(Math.sin(k * 0.6)), 41 + k, CREAM[2]);
  layer(image, (one) => {
    one.fill(1, 2, 33, 40, (x, y) => ((x + 0.5 - 17) / (15 - Math.max(0, y - 22) * 0.22)) ** 2 + ((y - 20) / 18) ** 2 < 1, (x, y, u, v) => tone(tint ?? RAINBOW[clamp(Math.floor((u + v * 0.4 + 1.1) * 2.8), 0, 5)], 3.1 - (u * 0.62 + v * 0.7) * 1.7));
    one.polygon([[17, 37], [13, 42], [21, 42]], (tint ?? coral)[2]);
  }, (tint ?? violet)[0]);
  image.ellipse(11, 12, 3, 4.6, '#ffffffcc');
  image.set(9, 19, '#ffffffcc');
  if (tint === gold) layer(image, (one) => cover(one, 8, 12, 28, 32, (x, y) => (star(x - 17.5, y - 22, 8) ? CREAM[5] : null)), gold[2]);
});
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

/** Un étage de la tour, à empiler : sa couleur monte avec lui. */
const tower = each(56, 32, [blue, teal, green, yellow, orange, pink], (image, tint) =>
  cover(image, 0, 0, 56, 32, (x, y) => {
    if (x < 9 || x > 46) return x === 0 || x === 55 ? INK : Math.floor((y + (x < 9 ? x : 55 - x)) / 8) % 2 ? tone(coral, x % 47 < 4 ? 4 : 3) : tone(CREAM, x % 47 < 4 ? 5 : 3.4);
    if (x === 9 || x === 46) return INK;
    if (Math.abs(x - 27.5) < 4) return Math.abs(x - 27.5) < 3 ? '#241f33' : IRON[x < 28 ? 2 : 4];
    if (y === 0) return CREAM[5];
    return y % 8 === 0 && (x < 15 || x > 40) ? CREAM[4] : tone(tint, x < 28 ? 3.6 : 2.7);
  }),
);
const bell = () => {
  const image = new Raster(72, 64);
  layer(image, (one) => cover(one, 8, 14, 64, 60, (x, y) => {
    const t = (y - 14) / 44;
    const u = (x + 0.5 - 36) / lerp(9, 26, t ** 1.9);
    return Math.abs(u) > 1 ? null : t > 0.86 ? gold[u < -0.2 ? 4 : 2] : tone(gold, 3.5 - u * 1.5 + (Math.abs(u + 0.45) < 0.12 ? 1 : 0));
  }));
  layer(image, (one) => one.ellipse(36, 60, 5, 4, gold[1]));
  layer(image, (one) => cover(one, 18, 0, 54, 32, (x, y) => (star(x - 35.5, y - 14, 14) ? (x + y < 48 ? yellow[5] : yellow[3]) : null)));
  return image;
};
const pad = () => {
  const image = new Raster(140, 52);
  layer(image, (one) => {
    cover(one, 2, 8, 138, 34, (x, y) => boards(WOOD, { board: 7, top: 8, seed: 3, base: 5 })(x, y));
    cover(one, 2, 34, 138, 50, (x, y) => tone(coral, 3.1 - (y - 34) * 0.08 + ((x - 2) % 17 === 0 ? -1 : 0)));
  });
  bulbs(image, Array.from({ length: 11 }, (_, i) => [10 + i * 12, 43]));
  return image;
};
const target = () => {
  const image = new Raster(40, 24);
  layer(image, (one) => {
    for (let k = 6; k >= 0; k--) one.ellipse(20, 10 + k, 17, 8, (x, y, u, v) => (k ? coral[1] : Math.hypot(u, v) < 0.35 ? coral[3] : Math.hypot(u, v) < 0.68 ? CREAM[4] : coral[3]));
  });
  return image;
};
const puck = () => {
  const image = new Raster(26, 16);
  layer(image, (one) => cover(one, 2, 2, 24, 14, (x, y) => (x < 9 || x > 16 ? tone(IRON, 4.6 - (y - 2) * 0.2) : tone(coral, 3.6 - (y - 2) * 0.12))));
  return image;
};
const hammer = () => {
  const image = new Raster(44, 60);
  layer(image, (one) => cover(one, 20, 16, 25, 58, (x) => tone(WOOD, x < 21 ? 6 : x > 23 ? 3 : 5)));
  layer(image, (one) => cover(one, 4, 3, 40, 24, (x, y) => (x < 9 || x > 34 ? tone(IRON, 4 - (y - 3) * 0.12) : tone(WOOD, 5 - (y - 3) * 0.14 + ((x * 3) % 7 === 0 ? -1 : 0)))));
  return image;
};

// ── Les trois gobelets ───────────────────────────────────────────────────────

const cup = () => {
  const image = new Raster(56, 62);
  layer(image, (one) => {
    cover(one, 2, 4, 54, 62, (x, y) => {
      const t = (y - 6) / 48;
      const u = (x + 0.5 - 28) / lerp(16, 25, clamp(t, 0, 1));
      if (Math.abs(u) > 1 || y > 54 + Math.sqrt(1 - u * u) * 5 || y < 9 - Math.sqrt(1 - u * u) * 4) return null;
      if (y < 9 + Math.sqrt(1 - u * u) * 3.4) return tone(coral, 4 - u);
      const k = y - Math.sqrt(1 - u * u) * 5;
      return k > 46 || (k > 14 && k < 17) ? tone(gold, 3.7 - u * 1.4) : tone(coral, 3 - u * 1.5);
    });
  });
  layer(image, (one) => cover(one, 14, 22, 42, 50, (x, y) => (star(x - 27.5, y - 36, 11) ? tone(gold, 4.4 - (x - 28) * 0.1) : null)), coral[1]);
  return image;
};

// ── Le flipper ───────────────────────────────────────────────────────────────

/** Champignon, au repos puis allumé. */
const mushroom = each(48, 44, [coral, yellow], (image, tint, i) => {
  layer(image, (one) => {
    for (let k = 7; k >= 0; k--) one.ellipse(24, 20 + k, 21, 18, (x, y, u, v) => (k ? tone(IRON, 2.4 - u) : Math.hypot(u, v) > 0.72 ? tone(tint, 3.4 - u - v) : tone(CREAM, i ? 5 : 4 - v)));
  });
});
/** Batteur, pointe à droite. */
const flipper = () => {
  const image = new Raster(52, 18);
  layer(image, (one) => one.stroke([9, 9], [26, 9], [45, 9], 7, 3.4, (x, y, u) => tone(yellow, 3.6 - u * 1.4)));
  layer(image, (one) => one.ellipse(9, 9, 4, 4, ball(coral, 3)));
  return image;
};
const steel = () => {
  const image = new Raster(15, 15);
  layer(image, (one) => one.ellipse(7.5, 7.5, 6, 6, (x, y, u, v) => (Math.abs(v) < 0.14 ? INK : Math.hypot(u, v) < 0.36 ? CREAM[5] : v < 0 ? tone(coral, 3.2 - u - v * 0.6) : tone(CREAM, 4.4 - u * 1.2))));
  return image.set(7, 7, '#ffffff');
};

// ── La machine à pièces ──────────────────────────────────────────────────────

/** Pièce couchée : ordinaire, dorée, étoile, « +5 ». */
const coins = each(24, 20, [ramp('#4a2a1c #8a4b2a #c17a3f #e0a05a #f3c98a #ffe9c2'), gold, violet, teal], (image, tint, i) => {
  layer(image, (one) => {
    for (let k = 3; k >= 0; k--) one.ellipse(12, 8 + k, 10, 7, (x, y, u, v) => (k ? tone(tint, 1.8 - u) : Math.hypot(u, v) > 0.76 ? tone(tint, 4.2 - u * 0.8 - v) : tone(tint, 3 + u * 0.5 + v * 0.6)));
  }, tint[0]);
  const marks = [['.aa.', 'a..a', '.aa.'], ['..aa..', 'aaaaaa', '.aaaa.', '.a..a.'], ['..aa..', 'aaaaaa', '.aaaa.', '.a..a.'], ['..a..', '..a..', 'aaaaa', '..a..', '..a..']][i];
  pixels(image, 12 - (marks[0].length >> 1), marks.length > 4 ? 5 : 6, marks, { a: tint[5] });
});
const nugget = () => {
  const image = new Raster(44, 40);
  layer(image, (one) => cover(one, 0, 0, 44, 40, (x, y) => (star(x - 21.5, y - 20, 20) ? tone(yellow, 4.4 - (x + y - 40) * 0.07) : null)));
  for (const x of [17, 25]) image.rect(x, 16, 2, 6, INK);
  return image;
};

// ── Le basket ────────────────────────────────────────────────────────────────

const board = () => {
  const image = new Raster(112, 84);
  layer(image, (one) => {
    cover(one, 2, 2, 110, 74, (x, y) => (x < 7 || x > 104 || y < 7 || y > 68 ? tone(coral, 3.6 - (y - 2) * 0.012) : tone(CREAM, 4.6 - (x + y) * 0.006)));
    cover(one, 50, 74, 62, 84, (x) => IRON[x < 56 ? 3 : 2]);
  });
  cover(image, 38, 32, 74, 58, (x, y) => (x < 41 || x > 70 || y < 35 || y > 54 ? coral[2] : null));
  return image;
};
/** Arceau : le fond, puis le devant qui passe par-dessus la balle. */
const rim = each(64, 22, [0, 1], (image, front) =>
  layer(image, (one) => one.fill(0, 0, 64, 22, (x, y) => Math.abs(Math.hypot((x + 0.5 - 32) / 28, (y + 0.5 - 11) / 7.6) - 1) < 0.13 && (front ? y >= 11 : y < 11), (x) => tone(orange, 3.8 - x * 0.03)), orange[0]),
);
/** Filet, au repos puis gonflé par la balle. */
const net = each(64, 44, [0, 1], (image, swish) => {
  for (let y = 0; y < 42; y++)
    for (let x = 0; x < 64; x++) {
      const half = lerp(27, 16, Math.sqrt(y / 42)) + (swish ? Math.sin((y / 42) * Math.PI) * 5 : 0);
      const u = (x + 0.5 - 32) / half;
      if (Math.abs(u) > 1) continue;
      const k = u * 3;
      const [a, b] = [(((k + y / 11) % 1) + 1) % 1, (((k - y / 11) % 1) + 1) % 1];
      if (a < 0.2 || b < 0.2) image.set(x, y, CREAM[u < 0 ? 5 : 3]);
    }
});
const basketball = () => {
  const image = new Raster(36, 36);
  layer(image, (one) => one.ellipse(18, 18, 16, 16, (x, y, u, v) => (Math.abs(u) < 0.05 || Math.abs(v) < 0.05 || Math.abs(Math.abs(u) - 0.68 + v * v * 0.34) < 0.06 ? '#6d2c1a' : tone(orange, 3 - u * 0.8 - v * 1.2))));
  return image;
};

/** Identifiant → dessin, dans items/. */
export const STANDS = {
  play_awning: awning, play_drape: drape, play_swag: swag, play_counter: counter, play_floor: floor, play_bulb: bulb, play_pow: pow,
  play_sign: sign,
  play_claw: claw, play_chute: chute, play_ribbon: ribbon,
  play_burrow: burrow(false), play_lip: burrow(true), play_bank: bank, play_mallet: mallet,
  play_car: cars(false), play_car_front: cars(true), play_rail: rail, play_bolt: bolt,
  play_can: cans, play_sling: sling, play_shelf: shelf, play_beam: beam, play_post: post, play_rope: rope, play_pennant: pennants, play_softball: softball,
  play_balloon: balloons, play_dart: darts, play_plank: plank, play_bull: bull,
  play_tower: tower, play_bell: bell, play_pad: pad, play_target: target, play_puck: puck, play_hammer: hammer,
  play_cup: cup,
  play_mushroom: mushroom, play_flipper: flipper, play_steel: steel,
  play_coin: coins, play_nugget: nugget,
  play_board: board, play_rim: rim, play_mesh: net, play_basketball: basketball,
};
