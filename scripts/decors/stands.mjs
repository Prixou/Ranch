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
/** Trappe de sortie : une caisse ouverte. */
const chute = () => {
  const image = new Raster(64, 64);
  layer(image, (one) => {
    cover(one, 0, 6, 64, 64, (x, y) => (x < 5 || x > 58 ? tone(WOOD, x < 32 ? 5 - x * 0.4 : 3.4 - (x - 59) * 0.4) : y < 14 ? tone(WOOD, 5.6 - (y - 6) * 0.4) : mix('#1b0d17', '#4a2a22', (y - 14) / 90)));
  });
  pixels(image, 26, 24, ['....aaaa....', '....aaaa....', '....aaaa....', 'aaaaaaaaaaaa', '.aaaaaaaaaa.', '..aaaaaaaa..', '...aaaaaa...', '....aaaa....', '.....aa.....'], { a: gold[4] });
  return image;
};
const ribbon = () => pixels(new Raster(15, 11), 1, 1, ['aa.....aa....', 'abba.abba....', 'abbbabbba....', 'abbaaabba....', 'aa.aaa.aa....', '..ab.ba......', '..a...a......'], { a: pink[2], b: pink[4] });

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
/** Conserves de fruits : du fer-blanc cannelé, une étiquette de papier, le couvercle vu de dessus. */
const cans = each(26, 30, [coral, blue, green, yellow, gold], (image, tint, i) => {
  const metal = i === 4 ? gold : IRON;
  const curve = (x) => Math.sqrt(Math.max(0, 1 - ((x + 0.5 - 13) / 11) ** 2)) * 3.6;
  layer(image, (one) => {
    cover(one, 2, 5, 24, 30, (x, y) => {
      const v = y - curve(x);
      if (v > 24.6 || v < 4) return null;
      const u = (x + 0.5 - 13) / 11;
      // La lumière vient de la gauche ; un filet clair la souligne.
      const light = 3.7 - u * 1.7 - (u < -0.86 ? 1 : 0) + (Math.abs(u + 0.55) < 0.07 ? 0.9 : 0);
      if (i === 4) return tone(gold, light - 0.3 + (Math.floor(v) % 4 === 0 ? -0.9 : 0));
      if (v < 8 || v > 21.6) return tone(IRON, light + (Math.floor(v) % 2 ? -0.5 : 0.4));
      return v < 9.4 || v > 20.2 ? tone(tint, light - 1.5) : ((x - 12.5) / 7.4) ** 2 + ((v - 14.8) / 5) ** 2 < 1 ? tone(CREAM, light + 1) : tone(tint, light - 0.3);
    });
    // Le couvercle : son rebord, son creux et l'anneau.
    one.ellipse(13, 5.4, 11, 4.4, (x, y, u, v) => {
      const r = Math.hypot(u, v);
      return r > 0.84 ? metal[5] : r > 0.66 ? tone(metal, v < 0 ? 1.8 : 3.2) : tone(metal, 3.7 + v * 0.8 - u * 0.4);
    });
  });
  for (const [x, y] of [[12, 4], [13, 4], [11, 5], [14, 5], [12, 6], [13, 6]]) image.set(x, y, metal[1]);
  if (i === 4) layer(image, (one) => cover(one, 5, 11, 21, 26, (x, y) => (star(x - 12.5, y - 18, 7) ? CREAM[5] : null)), gold[0]);
  else pixels(image, 9, 14, FRUITS[i], { ...JUICE[i], g: LEAFY[1], G: LEAFY[3] });
});
const BARK = ramp('#3c2430 #5c3630 #7d4b35 #a1683f #c08a50 #dcb27c');
/** Caisse ouverte de la taille d'une boîte : un Voltorbe y dort. */
const crate = () => {
  const image = new Raster(28, 30);
  layer(image, (one) => {
    cover(one, 2, 2, 26, 30, (x, y) => (y < 6 ? tone(WOOD, 5.6 - (y - 2) * 0.3) : y > 25 || y === 6 ? tone(WOOD, 3.6 - (y > 25 ? (y - 26) * 0.4 : 1.6)) : x < 5 ? tone(WOOD, 5 - (x - 2) * 0.6) : x > 22 ? tone(WOOD, 3.6 - (x - 23) * 0.6) : y < 10 ? '#1b0d17' : '#38202a'));
  });
  for (const x of [3, 24]) for (const y of [4, 27]) image.set(x, y, WOOD[1]);
  return image;
};
/** Le lance-pierre : une vraie fourche de branche, ligaturée, les bouts coupés net. */
const sling = () => {
  const image = new Raster(72, 64);
  const wood = (x, y, u) => tone(BARK, 3.5 - u * 1.8 + (valueNoise(x / 2.2, y / 7, 9) > 0.36 ? -1.1 : 0) + (valueNoise(x / 6, y / 3, 4) - 0.5) * 0.8);
  layer(image, (one) => {
    one.stroke([37, 66], [34, 54], [36, 42], 8, 6.6, wood);
    one.stroke([35, 46], [13, 42], [10, 10], 6.6, 4.8, wood);
    one.stroke([37, 46], [59, 41], [62, 10], 6.6, 4.8, wood);
    // Un rameau coupé, et sa feuille.
    one.stroke([56, 36], [62, 34], [66, 30], 2.6, 2, wood);
  });
  for (const x of [10, 62]) layer(image, (one) => one.ellipse(x, 7, 5.4, 3, (px, y, u, v) => (Math.hypot(u, v) > 0.72 ? BARK[4] : Math.hypot(u, v) > 0.34 ? '#f6dca4' : '#dcb27c')));
  pixels(image, 63, 21, ['.....ll', '...llll', '..lLlld', '.lLlld.', '.llld..', '.dd....'], { l: LEAFY[2], L: LEAFY[3], d: LEAFY[1] });
  // Les ligatures de cuir et la corde autour de la fourche.
  for (const x of [10, 62])
    layer(image, (one) => cover(one, x - 6, 13, x + 7, 21, (px, y) => tone(coral, 3.6 - (px - x + 6) * 0.17 - ((y - 13) % 3 === 2 ? 1.3 : 0))));
  layer(image, (one) => cover(one, 28, 45, 45, 55, (x, y) => tone(ROPE, 3.6 - (x - 28) * 0.13 - ((y + Math.floor(x / 5)) % 3 === 0 ? 1.4 : 0))));
  return image;
};
/** La poche de cuir où se loge la balle. */
const pouch = () => {
  const image = new Raster(30, 18);
  layer(image, (one) => one.ellipse(15, 8, 13, 7.6, (x, y, u, v) => (v < -0.45 && Math.abs(u) < 0.8 ? null : Math.hypot(u, v) > 0.8 && (x + y) % 3 === 0 ? '#f6dca4' : tone(BARK, 3.4 - u - v * 0.9))));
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

/** Gobelet de magicien, retourné : émail bleu nuit semé d'étoiles, bourrelets de laiton. */
const cup = () => {
  const image = new Raster(58, 64);
  const NIGHT = ramp('#1b1746 #2a2768 #3a3d92 #4f60ba #7c94dc #c2d4fb');
  layer(image, (one) => {
    cover(one, 2, 2, 56, 64, (x, y) => {
      const t = clamp((y - 9) / 46, 0, 1);
      const rim = y > 49 && y < 63;
      const u = (x + 0.5 - 29) / (rim ? 26.4 : lerp(16.5, 24, t ** 1.25));
      if (Math.abs(u) > 1) return null;
      const round = Math.sqrt(1 - u * u);
      const v = y - round * 5.4;
      if (v > 56.4 || y < 9 - round * 5) return null;
      // Le fond, creusé et bordé de laiton.
      const [a, b] = [(x + 0.5 - 29) / 16.5, (y + 0.5 - 9) / 5];
      const r = Math.hypot(a, b);
      if (r < 1) return r > 0.8 ? tone(gold, 4.2 - a - b * 0.6) : tone(NIGHT, r > 0.62 && b < 0 ? 0.8 : 2.4 + b * 1.6);
      const light = 2.7 - u * 1.8 + (Math.abs(u + 0.56) < 0.08 ? 1.6 : 0) + (u > 0.86 ? 1.2 : 0);
      if (v > 48) return tone(gold, 4.9 - (v - 48) * 0.46 - u * 1.2);
      if (v > 46.6) return NIGHT[0];
      if (v > 15 && v < 18.4) return tone(gold, 4.6 - (v - 15) * 0.6 - u * 1.3);
      return tone(NIGHT, light + (v < 21 && v > 18 ? -0.8 : 0));
    });
  });
  layer(image, (one) => cover(one, 15, 25, 43, 52, (x, y) => (star(x - 28.5, y - 38.5, 11.5) ? tone(gold, 4.7 - (x - 28) * 0.09 - (y - 38) * 0.07) : null)), '#1b1746');
  for (const [x, y] of [[12, 33], [46, 32], [44, 50], [13, 49]]) pixels(image, x - 1, y - 1, ['.a.', 'aba', '.a.'], { a: gold[3], b: gold[5] });
  return image;
};
/** La baie : bien ronde, luisante, coiffée de feuilles. */
const berry = () => {
  const image = new Raster(38, 40);
  layer(image, (one) =>
    cover(one, 2, 8, 36, 40, (x, y) => {
      const v = (y + 0.5 - 23) / 15.5;
      const u = (x + 0.5 - 19) / (15.6 * (v > 0 ? Math.sqrt(1 - v * v * 0.55) : 1));
      if (u * u + v * v > 1) return null;
      const light = 3 - u * 1.3 - v * 1.2 + (u > 0.72 || v > 0.86 ? 0.7 : 0);
      // Les graines, dans leurs petits creux.
      const row = Math.floor((y - 10) / 6);
      const [gx, gy] = [(x + (row % 2) * 4 + 1) % 8, (y - 10) % 6];
      if (gx === 3 && (gy === 2 || gy === 3)) return gy === 2 ? '#ffe48d' : '#e0a040';
      if (gx === 3 && gy === 1) return tone(coral, light - 1.3);
      return tone(ramp('#6b1430 #a01f3c #d33349 #f0585a #ff8d7c #ffd0bd'), light);
    }),
  );
  pixels(image, 9, 17, ['.ww..', 'www..', 'ww...', 'w....'], { w: '#fff4ec' });
  layer(image, (one) => {
    one.stroke([19, 11], [20, 6], [24, 2], 3, 2.4, () => LEAFY[1]);
    for (const [x, y, w, h] of [[9, 12, 8, 3.6], [29, 12, 8, 3.6], [14, 15, 4, 5], [24, 15, 4, 5], [19, 11, 7, 4]]) one.ellipse(x, y, w, h, (px, py, u, v) => tone(LEAFY, Math.abs(v) < 0.18 ? 1 : 2.4 - u * 0.4 - v * 1.1));
  });
  return image;
};

// ── Le flipper ───────────────────────────────────────────────────────────────

/** Champignon, au repos puis allumé : une souche cerclée, un bourrelet de caoutchouc clouté. */
const mushroom = each(52, 46, [coral, yellow], (image, tint, i) => {
  layer(image, (one) => {
    for (let k = 12; k >= 0; k--) one.ellipse(26, 18 + k, k > 8 || k < 2 ? 21 : 20, 15, (x, y, u) => (k > 8 ? tone(IRON, 3 - u * 1.5) : tone(BARK, 3 - u * 1.9 + (valueNoise(x / 1.7, k / 5, 3) > 0.35 ? -1 : 0))));
    one.ellipse(26, 17, 22.6, 15.6, (x, y, u, v) => {
      const r = Math.hypot(u, v);
      const nail = (Math.atan2(v, u) / TAU) * 16 + 16;
      if (r > 0.74) return r > 0.82 && r < 0.93 && nail % 1 < 0.34 ? gold[5] : tone(tint, 3.4 - u * 0.9 - v * 1.1 + (r < 0.8 ? -1 : 0));
      return r > 0.66 ? CREAM[1] : tone(CREAM, (i ? 5 : 3.9) - v * 0.8 - (r > 0.34 && r < 0.42 ? 1 : 0));
    });
  });
});
/** Batteur : une pagaie de bois, sa bande de caoutchouc et son pivot de laiton. */
const flipper = () => {
  const image = new Raster(52, 20);
  layer(image, (one) => one.stroke([10, 10], [26, 10], [45, 10], 8, 4, (x, y, u, v) => (Math.abs(v) > 0.66 ? tone(coral, v < 0 ? 4 : 2) : tone(WOOD, 4.8 - v * 1.6 + (valueNoise(x / 7, y / 1.6, 6) > 0.4 ? -1 : 0)))));
  layer(image, (one) => one.ellipse(10, 10, 5, 5, ball(gold, 3.2)));
  image.set(10, 10, gold[0]).set(9, 10, gold[0]).set(11, 10, gold[0]);
  return image;
};
/** Rebond triangulaire : un coin de bois, sa lanière rouge ; gauche puis droite, au repos puis touché. */
const kicker = each(34, 62, [[0, 0], [0, 1], [1, 0], [1, 1]], (image, [side, lit]) => {
  const inside = (x, y, grow = 0) => {
    const px = side ? 33 - x : x;
    return px >= 7 - grow && y <= 40 + (px - 7) * 0.72 + grow && y >= 6 + (px - 7) * 2.1 - grow * 2;
  };
  layer(image, (one) => cover(one, 0, 0, 34, 62, (x, y) => {
    if (inside(x, y - 5) && !inside(x, y)) return tone(BARK, 2.2);
    if (!inside(x, y)) return null;
    const px = side ? 33 - x : x;
    const edge = y - (6 + (px - 7) * 2.1);
    if (edge < 9) return tone(lit ? yellow : coral, (lit ? 4.6 : 3.8) - edge * 0.18);
    if (edge < 11) return WOOD[1];
    return tone(WOOD, 4.6 + (valueNoise(x / 1.8, y / 8, 6) > 0.4 ? -1 : 0));
  }));
  for (const [px, y] of [[9, 14], [9, 40], [25, 51]]) image.ellipse(side ? 33 - px : px, y, 2.2, 2.2, (x, py, u, v) => tone(gold, 4 - u - v));
});
/** Piquet : petit pour les glissières, grand entre les étoiles. */
const peg = each(14, 30, [0, 1], (image, tall) => {
  const top = tall ? 5 : 16;
  layer(image, (one) => {
    cover(one, 3, top, 11, 28, (x, y) => (tall && y > 13 && y < 18 ? tone(coral, 3.6 - (x - 3) * 0.24) : tone(WOOD, 5.2 - (x - 3) * 0.42 + (valueNoise(x / 1.5, y / 6, 4) > 0.4 ? -1 : 0))));
    one.ellipse(7, top, 4, 2.6, (x, y, u, v) => (Math.hypot(u, v) < 0.5 ? '#dcb27c' : '#f6dca4'));
  });
});
/** Tanière au bord du plateau : un tertre moussu, des pierres autour du trou ; une grosse pierre le bouche quand elle est fermée. */
const den = each(62, 50, [0, 1], (image, shut) => {
  const earth = ramp('#4a2a26 #6b3f2e #8f5a3a #b57a4b #d39c62 #ecc18a');
  layer(image, (one) => one.ellipse(29, 28, 27, 20, (x, y, u, v) => (y > 46 ? null : v < -0.1 + valueNoise(x / 4, y / 4, 3) * 0.3 - Math.abs(u) * 0.2 ? tone(ramp('#1f5a34 #2f7a3c #4c9a43 #74bd4c #a4dc66'), 2.4 - u - v * 1.1 + valueNoise(x / 2, y / 2) * 0.7) : tone(earth, 2.8 - u * 1.2 - v + valueNoise(x / 4, y / 3, 6) * 0.8))));
  for (const [x, y, w, h] of [[13, 33, 6, 6], [15, 23, 6, 6], [23, 16, 7, 5.4], [35, 16, 7, 5.4], [43, 23, 6, 6], [45, 33, 6, 6]]) layer(image, (one) => one.ellipse(x, y, w, h, (px, py, u, v) => tone(IRON, 3 - u * 0.8 - v * 1.4)));
  image.ellipse(29, 32, 13, 13, (x, y) => (y > 42 ? null : y < 22 ? '#0d0710' : '#1b0e18'));
  image.ellipse(29, 42, 14, 3.6, (x, y, u, v) => (v < 0 ? '#3a2128' : earth[3]));
  if (shut) layer(image, (one) => one.ellipse(29, 33, 11, 10.5, (x, y, u, v) => tone(IRON, 3.1 - u * 1.1 - v * 1.4 + valueNoise(x / 3, y / 3, 9) * 0.7)));
});
/** La rampe : des planches entre deux rondins, sur pilotis, qui montent le long du bord. */
const climb = () => {
  const image = new Raster(76, 160);
  // Du plateau à l'image : le pied est en (174, 214), le bout en (192, 90).
  const at = (t) => {
    const [a, b] = [[lerp(174, 196, t), lerp(214, 176, t)], [lerp(196, 192, t), lerp(176, 90, t)]];
    return [lerp(a[0], b[0], t) - 142, lerp(a[1], b[1], t) - 66 - t * 7];
  };
  const dots = Array.from({ length: 141 }, (_, i) => at(i / 140));
  for (const [x, y] of dots) image.fill(x - 9, y + 6, x + 17, y + 13, () => true, (px, py) => (image.opaque(px, py) ? null : '#1d143346'));
  for (const [i, h] of [[60, 14], [100, 18], [138, 20]]) for (const side of [-10, 8]) layer(image, (one) => cover(one, dots[i][0] + side - 2, dots[i][1], dots[i][0] + side + 4, dots[i][1] + h, (x) => tone(WOOD, 4 - (x - dots[i][0] - side) * 0.5)));
  layer(image, (one) => {
    dots.forEach(([x, y], i) => cover(one, Math.round(x) - 10, Math.round(y), Math.round(x) + 11, Math.round(y) + 2, (px) => (i % 9 < 1 ? WOOD[1] : tone(WOOD, 4.7 - (i % 9) * 0.12 + (hash(Math.floor(i / 9), 3) - 0.5) * 1.4 - (px - x > 5 ? 0.8 : 0)))));
  });
  // Des flèches peintes montrent le chemin.
  for (const i of [22, 52, 82, 112]) {
    const [x, y] = dots[i].map(Math.round);
    pixels(image, x - 5, y - 3, ['.....a.....', '....aaa....', '...aaaaa...', '..aaa.aaa..', '.aaa...aaa.'], { a: yellow[4] });
  }
  for (const side of [-11, 11]) layer(image, (one) => dots.forEach(([x, y], i) => i % 2 || cover(one, Math.round(x + side) - 3, Math.round(y) - 3, Math.round(x + side) + 3, Math.round(y) + 3, (px, py) => tone(WOOD, 5.4 - (px - x - side + 3) * 0.55 + (valueNoise(px / 1.6, py / 6, 4) > 0.42 ? -1 : 0)))));
  for (const [i, tint] of [[0, coral], [140, gold]]) for (const side of [-11, 11]) layer(image, (one) => one.ellipse(dots[i][0] + side, dots[i][1], 4.4, 4.4, ball(tint, 3)));
  return image;
};
/** Étoile des couloirs du haut : gravée dans une rondelle de bois, puis dorée. */
const token = each(28, 28, [0, 1], (image, lit) => {
  layer(image, (one) => one.ellipse(14, 14, 12, 11, (x, y, u, v) => (Math.hypot(u, v) > 0.84 ? tone(lit ? gold : BARK, 3 - u - v) : tone(lit ? gold : WOOD, (lit ? 1.6 : 3.8) - u * 0.3 - v * 0.5))));
  layer(image, (one) => cover(one, 3, 3, 25, 25, (x, y) => (star(x - 13.5, y - 14, 9) ? (lit ? gold[y < 14 ? 5 : 4] : WOOD[1]) : null)), lit ? gold[0] : WOOD[2]);
});
const steel = () => {
  const image = new Raster(15, 15);
  layer(image, (one) => one.ellipse(7.5, 7.5, 6, 6, (x, y, u, v) => (Math.abs(v) < 0.14 ? INK : Math.hypot(u, v) < 0.36 ? CREAM[5] : v < 0 ? tone(coral, 3.2 - u - v * 0.6) : tone(CREAM, 4.4 - u * 1.2))));
  return image.set(7, 7, '#ffffff');
};

// ── La machine à pièces ──────────────────────────────────────────────────────

/** Pièce couchée : ordinaire, dorée, étoile, « +5 ». */
/** Chaque pièce en quatre tailles, du fond de la machine vers le bord : elles restent nettes. */
const SIZES = [0.8, 0.87, 0.94, 1];
const coins = each(16, 14, [ramp('#2d3048 #565b78 #8c93ab #b9c0cf #dde2ea #ffffff'), gold, violet, green].flatMap((tint, kind) => SIZES.map((size) => [tint, kind, size])), (image, [tint, kind, size]) => {
  const [w, h] = [5.4 * size, 4 * size];
  const cy = 11 - h;
  layer(image, (one) => {
    for (let k = 2; k >= 0; k--)
      one.ellipse(8, cy + k, w, h, (x, y, u, v) => {
        // La tranche est striée ; dessus, un cordon, un creux, le motif.
        if (k) return tone(tint, (x % 2 ? 2.2 : 1.2) - u);
        const r = Math.hypot(u, v);
        return r > 0.72 ? tone(tint, 4.2 - u * 0.8 - v) : tone(tint, 2.7 - u * 0.5 - v * 0.6);
      });
  }, tint[0]);
  const marks = [['aa'], ['.aa.', 'aaaa', '.aa.'], ['.aa.', 'aaaa', '.aa.'], ['.aa.', 'aaaa', '.aa.']][kind];
  pixels(image, 8 - (marks[0].length >> 1), Math.round(cy - marks.length / 2), marks, { a: tint[kind ? 5 : 1] });
});
/** Le bec d'or qui lâche les pièces. */
const spout = () => {
  const image = new Raster(38, 26);
  layer(image, (one) => cover(one, 5, 9, 33, 24, (x, y) => (Math.abs(x + 0.5 - 19) > 14 - (y - 9) * 0.34 ? null : tone(gold, 3.8 - (x - 5) * 0.07 - (y > 20 ? 1.4 : 0)))));
  layer(image, (one) => cover(one, 2, 2, 36, 11, (x, y) => tone(gold, 5 - (y - 2) * 0.4 - (x > 30 ? 0.8 : 0))));
  cover(image, 12, 19, 26, 23, () => '#2a1520');
  pixels(image, 16, 12, ['..a..', '.aaa.', 'aaaaa', '.a.a.'], { a: coral[2] });
  return image;
};
const nugget = () => {
  const image = new Raster(34, 31);
  layer(image, (one) => cover(one, 0, 0, 34, 31, (x, y) => (star(x - 16.5, y - 15.5, 15) ? tone(yellow, 4.4 - (x + y - 31) * 0.09) : null)));
  for (const x of [13, 19]) image.rect(x, 13, 2, 4, INK);
  return image;
};

// ── Le basket ────────────────────────────────────────────────────────────────

/** Panneau de planches peintes, encadré de rondins, et son équerre de fer. */
const board = () => {
  const image = new Raster(124, 98);
  layer(image, (one) => cover(one, 50, 76, 74, 97, (x, y) => tone(IRON, (x < 54 || x > 69 ? 3.6 : 2) - (y - 76) * 0.04)));
  layer(image, (one) => {
    cover(one, 8, 8, 116, 82, (x, y) => {
      const plank = Math.floor((x - 8) / 18);
      const k = (x - 8) % 18;
      const worn = valueNoise(x / 2.4, y / 8 + plank * 5);
      if (k === 17) return '#a98e80';
      // La peinture s'écaille vers le bas.
      if (worn > 0.78 - (y - 8) * 0.004) return tone(WOOD, 4);
      return tone(CREAM, 3.9 + (k === 0 ? 0.8 : 0) - (y < 13 ? 1.4 : 0) + (hash(plank, 3) - 0.5) * 0.9 + worn * 0.4);
    });
    // Le carré de visée, peint au pochoir.
    cover(one, 40, 36, 84, 66, (x, y) => (x < 44 || x > 79 || y < 40 || y > 61 ? (valueNoise(x / 2, y / 3) > 0.68 ? null : tone(coral, 3.4 - (y - 36) * 0.03)) : null));
  });
  for (const x of [3, 111]) layer(image, (one) => cover(one, x, 4, x + 10, 86, (px, y) => tone(WOOD, 5.6 - (px - x) * 0.42 + (valueNoise(px / 1.6, y / 8, 4) > 0.4 ? -1 : 0))));
  for (const y of [3, 77]) layer(image, (one) => cover(one, 2, y, 122, y + 10, (x, py) => tone(WOOD, 5.4 - (py - y) * 0.36 + (valueNoise(x / 9, py / 1.8, 8) > 0.4 ? -1 : 0))));
  // Une corde noue chaque angle.
  for (const x of [3, 111]) for (const y of [3, 77]) layer(image, (one) => cover(one, x + 1, y + 1, x + 9, y + 9, (px, py) => (Math.abs(px - x - 4.5 - (py - y - 4.5)) < 2 || Math.abs(px - x - 4.5 + (py - y - 4.5)) < 2 ? tone(ROPE, 3.2) : null)));
  return image;
};
/** Socle de pierres où le poteau est planté. */
const footing = () => {
  const image = new Raster(56, 26);
  const stone = (x, y, u, v) => tone(IRON, 2.9 - u * 0.8 - v * 1.3 + valueNoise(x / 3, y / 3, 5) * 0.5);
  for (const [x, y, w, h] of [[16, 11, 10, 7], [40, 11, 10, 7], [28, 9, 9, 6], [10, 17, 8, 6], [46, 17, 8, 6], [22, 18, 10, 6.6], [36, 18, 9, 6.6]]) layer(image, (one) => one.ellipse(x, y, w, h, stone));
  pixels(image, 3, 19, ['..g..g', '.gg.g.', 'gGgGg.'], { g: LEAFY[1], G: LEAFY[3] });
  pixels(image, 47, 18, ['g..g..', '.g.gg.', '.gGgGg'], { g: LEAFY[1], G: LEAFY[3] });
  return image;
};
/** Arceau de fer épais : le fond, puis le devant qui passe par-dessus la balle. */
const rim = each(64, 24, [0, 1], (image, front) =>
  layer(image, (one) => one.fill(0, 0, 64, 24, (x, y) => {
    const [dx, dy] = [(x + 0.5 - 32) / 28, (y + 0.5 - 11) / 7.6];
    return Math.abs(Math.hypot(dx, dy) - 1) < 0.15 + (front ? 0.05 : 0) && (front ? y >= 11 : y < 11);
  }, (x, y) => {
    const r = Math.hypot((x + 0.5 - 32) / 28, (y + 0.5 - 11) / 7.6);
    return tone(orange, 3.4 - (x - 20) * 0.03 + (front ? (r < 0.98 ? 1.3 : -0.7) : r > 1 ? 0.8 : -0.4));
  }), orange[0]),
);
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
/** Ballon de cuir : ses coutures, son grain, un reflet en haut à gauche. */
const basketball = () => {
  const image = new Raster(40, 40);
  const leather = ramp('#7a2f1c #a8441f #cf6326 #ea8433 #f9a951 #ffd58c');
  layer(image, (one) =>
    one.ellipse(20, 20, 18, 18, (x, y, u, v) => {
      // Tournée d'un huitième : les coutures donnent le volume.
      const [a, b] = [u * 0.92 + v * 0.38, v * 0.92 - u * 0.38];
      const seam = Math.min(Math.abs(b + a * a * 0.16 - 0.06), Math.abs(a - b * b * 0.2 + 0.04), Math.abs(Math.hypot(a - 1.25, b) - 0.82), Math.abs(Math.hypot(a + 1.25, b) - 0.82));
      const light = 3.1 - u * 1.2 - v * 1.5 + (Math.hypot(u, v) > 0.86 && u + v > 0.4 ? 0.9 : 0);
      if (seam < 0.045) return '#4a1a1c';
      if (seam < 0.1 && light < 4) return tone(leather, light - 0.9);
      if (Math.hypot(u + 0.42, v + 0.46) < 0.17) return leather[5];
      return tone(leather, light + ((x * 2 + y * 3) % 7 === 0 ? -0.6 : 0));
    }),
  );
  return image;
};

/** Identifiant → dessin, dans items/. */
export const STANDS = {
  play_floor: floor, play_bulb: bulb, play_pow: pow,
  play_sign: sign,
  play_claw: claw, play_chute: chute, play_ribbon: ribbon,
  play_burrow: burrow(false), play_lip: burrow(true), play_canopy: canopy(108, 9), play_canopy_wide: canopy(168, 13), play_mallet: mallet,
  play_car: cars(false), play_car_front: cars(true), play_bolt: bolt, play_crown: crown,
  play_can: cans, play_sling: sling, play_pouch: pouch, play_crate: crate, play_shelf: shelf, play_beam: beam, play_post: post, play_rope: rope, play_pennant: pennants, play_softball: softball,
  play_balloon: balloons, play_dart: darts, play_plank: plank, play_sheet: sheetCloth, play_slab: slab, play_bull: bull,
  play_tower: tower, play_belfry: belfry, play_bell: bell, play_pad: pad, play_target: target, play_puck: puck, play_hammer: hammer,
  play_cup: cup, play_berry: berry,
  play_mushroom: mushroom, play_flipper: flipper, play_kicker: kicker, play_peg: peg, play_token: token, play_den: den, play_ramp: climb, play_steel: steel,
  play_coin: coins, play_spout: spout, play_nugget: nugget,
  play_board: board, play_footing: footing, play_rim: rim, play_mesh: net, play_basketball: basketball,
};
