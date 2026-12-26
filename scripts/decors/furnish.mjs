// Ce que l'on gagne et achète à la fête foraine : décorations du jardin, meubles de la maison, papiers peints et sols.
import { Raster, clamp, cover, INK, lerp, mix, sheet, TAU, valueNoise } from './kit.mjs';
import { LEAF, WOOD, foliage, pixels, ramp } from './art.mjs';
import { boards, hash, STONE, stones, windowPane } from './build.mjs';
import { ball, CREAM, PAINT } from './fair.mjs';
import { layer } from './objects.mjs';
import { Shade } from './shade.mjs';

const { coral, blue, green, yellow, violet, pink, teal, orange, navy, gold } = PAINT;
const IRON = ramp('#241f33 #45425c #6d6c88 #9d9fb4 #cdd2da #f1f3f6');
const DARK = ramp('#2a161f #452428 #6a3830 #8d4f3a #b06c48 #cf925f #ebbd86');
const GLASS = ramp('#5b8fc0 #86b9de #b7dbef #dff3fa #ffffff');
const tone = (colors, value) => colors[clamp(Math.round(value), 0, colors.length - 1)];

/** Un volume droit : son dessus, puis sa face ; `y` est son pied. */
function block(image, x, y, w, depth, height, top, face, ink = INK) {
  return layer(image, (one) => {
    cover(one, x, y - height - depth, x + w, y - height, (px, py) => top(px - x, py - (y - height - depth), px, py));
    cover(one, x, y - height, x + w, y, (px, py) => face(px - x, py - (y - height), px, py));
  }, ink);
}
/** Bois ciré : clair au bord de lumière, sombre à droite et en bas. */
const wood = (colors, w, h, { base = 3, step = 0, seed = 1 } = {}) => (x, y) => {
  const seam = step && y % step === step - 1 ? -1.2 : 0;
  return tone(colors, base + (y === 0 ? 1.2 : y >= h - 1 ? -1.2 : 0) + (x === 0 ? 0.6 : x >= w - 2 ? -1 : 0) + seam + (valueNoise(x / 7 + seed * 3, y / 1.6, seed) - 0.1) * 0.7);
};
const disc = (image, cx, cy, rx, ry, paint) => layer(image, (one) => one.ellipse(cx, cy, rx, ry, paint));

// ── La maison : au sol ───────────────────────────────────────────────────────

const rug = () => {
  const image = new Raster(112, 62);
  layer(image, (one) =>
    one.ellipse(56, 31, 54, 29, (x, y, u, v) => {
      const d = Math.hypot(u, v);
      const petal = Math.cos(Math.atan2(v, u) * 8);
      const weave = (x + y) % 3 === 0 ? -0.4 : 0;
      if (d > 0.93) return tone(coral, 2.2 + weave);
      if (d > 0.84) return tone(CREAM, 4 + weave);
      if (d > 0.62) return tone(coral, 3.2 + weave);
      if (d > 0.57) return gold[3];
      if (d > 0.2) return petal > 0.1 + d ? tone(CREAM, 3.6 + weave) : tone(teal, 2.6 + weave);
      return tone(gold, 3 + weave);
    }), coral[0]);
  return image;
};
const mat = () => {
  const image = new Raster(100, 58);
  layer(image, (one) => {
    for (let y = 4; y < 54; y += 3) one.rect(1, y, 98, 1, CREAM[3]);
    cover(one, 5, 2, 95, 56, (x, y) => {
      const edge = Math.min(x - 5, 94 - x, (y - 2) * 1.2, (55 - y) * 1.2);
      const weave = (x + y) % 3 === 0 ? -0.4 : 0;
      if (edge < 3) return tone(navy, 2 + weave);
      if (edge < 6) return tone(CREAM, 3.8 + weave);
      const diamond = Math.abs(((x - 5) % 22) - 11) / 11 + Math.abs(((y - 2) % 18) - 9) / 9;
      return diamond < 0.35 ? tone(yellow, 3.4 + weave) : diamond < 0.75 ? tone(blue, 3.4 + weave) : tone(blue, 2.4 + weave);
    });
  }, navy[0]);
  return image;
};
const plant = () => {
  const image = new Raster(42, 62);
  layer(image, (one) => cover(one, 12, 42, 31, 60, (x, y) => {
    const half = lerp(9, 6.4, (y - 42) / 18);
    const u = (x + 0.5 - 21) / half;
    return Math.abs(u) > 1 ? null : y < 46 ? tone(orange, 4 - u) : y > 48 && y < 52 && (x + y) % 5 < 3 ? CREAM[4] : tone(orange, 2.9 - u * 1.2);
  }));
  image.ellipse(21, 43, 7.4, 2.2, '#4a2723');
  foliage(image, [[21, 26, 13, 12], [12, 33, 9, 8], [30, 32, 10, 8], [21, 14, 9, 9]], LEAF.summer, 12, { gap: 3 });
  image.outline(() => [21, 44, 58, 255]);
  return image;
};
const shelf = () => {
  const image = new Raster(72, 88);
  block(image, 4, 86, 64, 10, 68, wood(DARK, 64, 10, { base: 4.4 }), wood(DARK, 64, 68, { base: 3 }));
  const tints = [coral, blue, green, yellow, violet, teal, orange];
  for (const [row, y] of [21, 43, 65].entries()) {
    cover(image, 9, y, 63, y + 18, (x, py) => tone(DARK, py < y + 3 ? 0 : 1));
    let x = 10;
    for (let i = 0; x < 58; i++) {
      const luck = hash(i, row, 7);
      if ((row === 0 && i === 5) || (row === 1 && i === 2) || (row === 2 && i === 6)) {
        // Entre les livres : une plante, une Poké Ball, un coquillage doré.
        if (row === 0) { image.rect(x + 2, y + 12, 7, 6, orange[3]); image.ellipse(x + 5, y + 8, 5, 5, LEAF.summer[4]); image.ellipse(x + 4, y + 6, 2.4, 2.4, LEAF.summer[5]); }
        else if (row === 1) image.ellipse(x + 5.5, y + 12.5, 5, 5, (px, py, u, v) => (Math.abs(v) < 0.16 ? INK : v < 0 ? coral[3] : CREAM[4])).set(x + 5, y + 12, '#ffffff');
        else image.ellipse(x + 5, y + 13, 5, 4, (px, py, u, v) => tone(gold, 3.6 - u - v));
        x += 12;
        continue;
      }
      const w = 4 + Math.floor(luck * 3);
      const h = 11 + Math.floor(hash(i, row, 9) * 5);
      const c = tints[Math.floor(hash(i, row, 3) * tints.length)];
      cover(image, x, y + 18 - h, x + w, y + 18, (px, py) => (px === x + w - 1 ? c[1] : py === y + 21 - h || py === y + 14 ? c[4] : c[px === x ? 4 : 3]));
      x += w;
    }
    cover(image, 7, y + 18, 65, y + 21, (px, py) => tone(DARK, py === y + 18 ? 5 : 3));
  }
  return image;
};
const HEARTH = [88, 96];
const fireplace = () =>
  sheet(...HEARTH, 4, 1, (image, frame) => {
    block(image, 6, 93, 76, 8, 62, (x) => tone(STONE, 4.4 - (x > 70 ? 1 : 0)), (x, y, px, py) => stones(STONE, { top: 31, row: 8, seed: 5 })(px, py));
    layer(image, (one) => cover(one, 14, 4, 74, 26, (x, y) => stones(STONE, { top: 4, row: 8, seed: 8 })(x, y)));
    // Le manteau : une grosse poutre.
    layer(image, (one) => { cover(one, 1, 24, 87, 32, (x, y) => tone(WOOD, 5 - (y > 29 ? 1 : 0) - (x > 80 ? 1 : 0))); cover(one, 1, 32, 87, 39, (x, y) => tone(WOOD, 3 - (x > 80 ? 1 : 0) + (valueNoise(x / 8, y, 4) - 0.2) * 0.8)); });
    layer(image, (one) => cover(one, 23, 48, 65, 90, (x, y) => (y < 58 && ((x + 0.5 - 44) / 21) ** 2 + ((y - 60) / 12) ** 2 > 1 ? null : mix('#160b14', '#5a2618', clamp((y - 56) / 60, 0, 1)))));
    const glow = 0.9 + Math.sin((frame / 4) * TAU) * 0.1;
    for (const [dx, h, w, seed] of [[-9, 15, 5.4, 1], [8, 17, 5.6, 5], [0, 25, 7.4, 3]]) {
      const sway = Math.sin((frame / 4) * TAU + seed) * 2;
      for (const [share, color] of [[1, '#e8552d'], [0.72, '#ff9a34'], [0.42, '#ffe37a']])
        image.fill(20, 40, 68, 88, (x, y) => {
          const t = (86 - y) / (h * share * glow);
          if (t < 0 || t > 1) return false;
          return Math.abs(x + 0.5 - (44 + dx + sway * t * t)) < w * share * Math.sqrt(1 - t) * (0.75 + t * 0.5);
        }, color);
    }
    for (const [x, y] of [[32, 87], [46, 88]]) layer(image, (one) => cover(one, x, y - 4, x + 13, y, (px) => tone(DARK, px < x + 3 ? 5 : 2)));
    // Sur le manteau : un vase et une horloge dorée.
    disc(image, 20, 19, 4.4, 5, ball(blue, 3.2));
    disc(image, 66, 18, 5.6, 5.6, (x, y, u, v) => (Math.hypot(u, v) > 0.66 ? gold[3] : CREAM[5]));
    image.set(66, 17, INK).set(66, 16, INK).set(67, 18, INK);
    return image;
  });

// ── La maison : au mur ───────────────────────────────────────────────────────

const picture = () => {
  const image = new Raster(44, 36);
  layer(image, (one) => cover(one, 2, 2, 42, 34, (x, y) => tone(gold, x < 4 || y < 4 ? 4.4 : x > 39 || y > 31 ? 1.6 : 3)));
  cover(image, 6, 6, 38, 30, (x, y) => {
    if ((x - 30) ** 2 + (y - 12) ** 2 < 11) return '#ffe873';
    const hill = 21 + Math.sin(x / 5.5) * 2.4;
    return y > hill + 4 ? LEAF.summer[4] : y > hill ? LEAF.summer[3] : y > 17 - Math.abs(x - 16) * 0.55 ? '#7f8fc4' : y < 12 ? '#8fd0f0' : '#bfe6f6';
  });
  image.set(15, 9, '#ffffff').set(16, 8, '#ffffff').set(16, 9, '#ffffff').set(17, 9, '#ffffff');
  return image;
};
const clock = () => {
  const image = new Raster(32, 46);
  layer(image, (one) => cover(one, 5, 12, 27, 32, wood(DARK, 60, 60, { base: 3.2 })));
  layer(image, (one) => one.polygon([[16, 1], [31, 14], [1, 14]], (x, y) => tone(coral, 3.6 - (x > 16 ? 1.2 : 0) + (y % 4 === 0 ? -1 : 0))));
  disc(image, 16, 22, 7.6, 7.6, (x, y, u, v) => (Math.hypot(u, v) > 0.8 ? gold[3] : CREAM[5]));
  for (const [x, y] of [[16, 17], [16, 18], [16, 19], [16, 20], [16, 21], [17, 22], [18, 22], [19, 22]]) image.set(x, y, INK);
  for (const [x, h] of [[11, 10], [20, 7]]) {
    for (let k = 0; k < h; k++) image.set(x, 33 + k, gold[k % 2 ? 2 : 4]);
    disc(image, x + 0.5, 34 + h, 2.6, 2.6, ball(gold, 3));
  }
  return image;
};
const pane = () => {
  const image = new Raster(56, 54);
  windowPane(image, 10, 6, 36, 34, { lit: false, box: null });
  // Un ciel de jour derrière les carreaux, et deux rideaux.
  cover(image, 13, 9, 43, 37, (x, y) => (Math.abs(x - 27.5) < 1.6 || Math.abs(y - 22) < 1.4 ? null : y > 31 ? LEAF.summer[y > 33 ? 3 : 4] : mix('#79c4ec', '#d9f2fb', (y - 9) / 24)));
  for (const s of [-1, 1])
    layer(image, (one) => cover(one, s < 0 ? 4 : 39, 4, s < 0 ? 17 : 52, 46, (x, y) => {
      const u = s < 0 ? x - 4 : 51 - x;
      return u > 12 - Math.max(0, y - 14) * 0.18 ? null : tone(coral, 3.4 + (u % 4 === 1 ? 0.9 : u % 4 === 3 ? -0.9 : 0) - (y > 42 ? 0.7 : 0));
    }), coral[0]);
  layer(image, (one) => cover(one, 1, 1, 55, 5, (x, y) => tone(WOOD, y < 3 ? 5 : 3)));
  return image;
};
const lights = () => {
  const image = new Raster(96, 34);
  const at = (t) => [lerp(3, 93, t), 5 + Math.abs(Math.sin(t * Math.PI * 2)) * 15];
  for (let i = 0; i <= 120; i++) { const [x, y] = at(i / 120); image.set(Math.round(x), Math.round(y), '#3a4a3a'); }
  const tints = [coral, yellow, teal, pink, blue];
  for (let i = 0; i < 11; i++) {
    const [x, y] = at((i + 0.5) / 11);
    const c = tints[i % 5];
    image.ellipse(x, y + 6, 6.4, 6.6, `${c[4]}44`);
    layer(image, (one) => one.ellipse(x, y + 5.4, 3.2, 4.2, (px, py, u, v) => tone(c, 4.4 - u * 0.7 - v)), c[1]);
    image.rect(Math.round(x) - 1, Math.round(y) + 0, 3, 2, IRON[2]).set(Math.round(x) - 1, Math.round(y) + 4, '#ffffff');
  }
  return image;
};

// ── Dans les capsules ────────────────────────────────────────────────────────

const gumball = () => {
  const image = new Raster(42, 72);
  layer(image, (one) => { for (let k = 4; k >= 0; k--) one.ellipse(21, 64 + k, 13, 5.4, tone(coral, k ? 1.8 : 3.4)); });
  layer(image, (one) => cover(one, 17, 52, 25, 65, (x) => tone(IRON, 4.4 - (x - 17) * 0.35)));
  layer(image, (one) => cover(one, 9, 38, 33, 54, (x, y) => { const half = lerp(12, 9, (y - 38) / 16); return Math.abs(x + 0.5 - 21) > half ? null : tone(coral, 3.8 - (x - 9) * 0.09 - (y < 40 ? -0.6 : 0)); }));
  disc(image, 21, 45, 4, 4, (x, y, u, v) => (Math.abs(u) < 0.25 ? IRON[5] : IRON[3]));
  disc(image, 21, 23, 16.4, 16.4, GLASS[2]);
  const tints = [coral, yellow, blue, green, pink, orange, violet];
  for (let i = 0; i < 40; i++) {
    const [x, y] = [21 + (hash(i, 1) - 0.5) * 26, 35 - hash(i, 2) ** 1.3 * 17];
    if (Math.hypot(x - 21, y - 23) > 13) continue;
    image.ellipse(x, y, 3.4, 3.4, tints[i % 7][1]).ellipse(x, y, 2.6, 2.6, tints[i % 7][3]).set(x - 1, y - 1, tints[i % 7][5]);
  }
  for (const [x, y] of [[11, 15], [12, 13], [13, 12], [15, 11], [11, 16], [12, 14]]) image.set(x, y, '#ffffff');
  layer(image, (one) => cover(one, 11, 4, 31, 9, (x, y) => (y < 6 && (x < 15 || x > 26) ? null : tone(coral, 4 - (x - 11) * 0.1))));
  return image;
};
const JUKE = [60, 80];
const jukebox = () =>
  sheet(...JUKE, 4, 1, (image, frame) => {
    const arch = (x, y, half, top) => Math.abs(x + 0.5 - 30) < half && (y > top + half || Math.hypot(x + 0.5 - 30, y + 0.5 - top - half) < half);
    layer(image, (one) => cover(one, 3, 3, 57, 77, (x, y) => (arch(x, y, 26, 4) ? tone(DARK, 3.6 - (x - 3) / 26) : null)));
    // Le néon court autour de l'arche.
    const neon = [pink, yellow, teal, violet];
    cover(image, 6, 6, 54, 74, (x, y) => {
      if (!arch(x, y, 23, 7) || arch(x, y, 18.4, 11.6)) return null;
      const c = neon[(Math.floor(y / 9) + frame) % 4];
      return arch(x, y, 21.6, 8.4) && !arch(x, y, 19.8, 10.2) ? c[5] : c[3];
    });
    cover(image, 11, 11, 49, 74, (x, y) => (arch(x, y, 18.4, 11.6) ? (y < 36 ? mix('#3a2b6e', '#ff9ac0', (y - 11) / 40) : tone(DARK, 2.4)) : null));
    disc(image, 30, 26, 9, 5, (x, y, u, v) => (Math.hypot(u, v) < 0.3 ? coral[3] : Math.hypot(u, v) > 0.6 && (Math.atan2(v, u) + frame * 0.8 + 9) % 1.6 < 0.4 ? '#6d6c88' : '#1c1628'));
    layer(image, (one) => cover(one, 14, 38, 46, 46, (x, y) => (y > 42 && x % 4 === 1 ? coral[3] : x % 8 === 7 ? DARK[2] : CREAM[4])));
    layer(image, (one) => cover(one, 15, 51, 45, 72, (x, y) => ((x + y) % 4 === 0 || (x - y + 80) % 4 === 0 ? gold[4] : gold[1])));
    const [nx, ny] = [[7, 14], [51, 8], [8, 6], [50, 16]][frame];
    pixels(image, nx, ny - 5, ['.aa', '.a.', 'aa.', 'aa.'], { a: '#ffffff' });
    return image;
  });
/** Miaouss porte-bonheur : une patte qui salue, une pièce dans l'autre. */
const luckycat = () =>
  sheet(44, 54, 2, 1, (image, wave) => {
    layer(image, (one) => { for (let k = 5; k >= 0; k--) one.ellipse(22, 45 + k, 17, 5.6, tone(coral, k ? 2 : 3.6)); });
    layer(image, (one) => one.ellipse(22, 36, 12, 11, ball(CREAM, 4.2, 0.9)));
    layer(image, (one) => {
      for (const s of [-1, 1]) one.polygon([[22 + s * 14, 3], [22 + s * 14, 16], [22 + s * 4, 10]], (x, y) => (Math.abs(x - 22 - s * 11) < 2 && y > 7 ? pink[3] : '#3b2742'));
      one.ellipse(22, 18, 15, 11.6, ball(CREAM, 4.2, 0.9));
    });
    layer(image, (one) => one.ellipse(22, 8, 4, 5.4, ball(gold, 3.6)));
    for (const x of [15, 26]) pixels(image, x, 17, ['.kk', 'k..'], { k: INK });
    pixels(image, 19, 22, ['k..k..k', '.kk.kk.'], { k: INK });
    for (const s of [-1, 1]) for (const dy of [0, 4]) image.line(22 + s * 9, 22 + dy, 22 + s * 17, 20 + dy * 1.6, '#8b6a63');
    layer(image, (one) => cover(one, 13, 28, 31, 32, (x, y) => tone(coral, 3.4 - (x - 13) * 0.07)));
    disc(image, 22, 33, 2.6, 2.6, ball(gold, 3.4));
    const [px, py] = wave ? [37, 21] : [36, 26];
    layer(image, (one) => { one.stroke([31, 36], [38, 34], [px, py + 3], 4, 4, CREAM[4]); one.ellipse(px, py, 5, 5, ball(CREAM, 4.4, 0.8)); });
    layer(image, (one) => one.ellipse(12, 39, 6, 7, (x, y, u, v) => (Math.hypot(u, v) > 0.74 ? gold[2] : Math.abs(u) < 0.2 ? gold[2] : gold[4])));
    return image;
  });

// ── Murs et sols : des carreaux à répéter ────────────────────────────────────

const tile = (paint, w = 32, h = 32) => () => cover(new Raster(w, h), 0, 0, w, h, paint);
const papered = (paper, motif) => tile((x, y) => motif(x % 16, y % 16, (x >> 4) + (y >> 4)) ?? paper[(x >> 3) % 2]);
const WALLS = {
  wall_plain: papered(['#f3e0b8', '#efd8aa'], (x, y, k) => (k % 2 === 0 && Math.abs(x - 8) + Math.abs(y - 8) < 2 ? '#dcb67c' : null)),
  wall_sky: papered(['#a9d8f0', '#a9d8f0'], (x, y, k) => (k % 2 === 0 ? (Math.hypot(x - 5, y - 8) < 3.2 || Math.hypot(x - 9.5, y - 7) < 4 || Math.hypot(x - 13, y - 9) < 2.6) && y < 11 ? (y > 8 ? '#dceff8' : '#ffffff') : null : x === 8 && y === 8 ? '#fff3b0' : null)),
  wall_leaf: papered(['#cfe3b4', '#c6dcaa'], (x, y, k) => {
    const [dx, dy] = k % 2 ? [x - 8, y - 8] : [8 - x, y - 8];
    const leaf = Math.abs(dx - dy) < 5 - Math.abs(dx + dy) * 0.45 && Math.abs(dx + dy) < 11;
    return leaf ? (Math.abs(dx - dy) < 1 ? '#6d9f4a' : '#8fbc62') : null;
  }),
  wall_rose: papered(['#f8d3da', '#f4c6d0'], (x, y, k) => {
    if (k % 2) return x === 8 && y === 8 ? '#e79bb0' : null;
    const [dx, dy] = [x - 8, y - 8];
    const d = Math.hypot(dx, dy);
    if (d < 1.4) return '#ffe48d';
    if (d < 4.6 + Math.cos(Math.atan2(dy, dx) * 5) * 1.2) return d > 3 ? '#d9607f' : '#ee8ba2';
    return Math.abs(dx - dy) < 1.5 && d < 8 && dy > 0 ? '#7fae5c' : null;
  }),
};
const plank = (colors, base) => tile(boards(colors, { board: 8, top: 0, seed: 9, base }), 64, 32);
const FLOORS = {
  floor_wood: plank(WOOD, 4),
  floor_light: plank(ramp('#8a6a4c #a98762 #c5a47a #d9bd93 #e8d1ab #f3e2c3 #fbf1dc'), 4),
  floor_tiles: tile((x, y) => {
    const [i, j] = [x >> 4, y >> 4];
    const [k, l] = [x % 16, y % 16];
    const isDark = (i + j) % 2;
    if (k === 15 || l === 15) return '#8a7f9a';
    return isDark ? (k === 0 || l === 0 ? '#8fc4c9' : '#6fa9b3') : k === 0 || l === 0 ? '#ffffff' : '#ece5dc';
  }),
  floor_carpet: tile((x, y) => {
    const n = hash(x, y, 3);
    const dot = Math.hypot((x % 16) - 8, (y % 16) - 8) < 1.6 && ((x >> 4) + (y >> 4)) % 2 === 0;
    return dot ? '#f3b7cd' : n > 0.8 ? '#b06a92' : n < 0.2 ? '#985679' : '#a45f86';
  }),
};

/** Une capsule : une moitié de couleur, l'autre transparente ; la dernière est toute en or. */
export const capsule = () => sheet(34, 31, 5, 1, (image, cell) => {
  const [color, dome] = [[violet, GLASS], [coral, GLASS], [teal, GLASS], [orange, GLASS], [gold, gold]][cell];
  disc(image, 17, 15.5, 14.6, 14.2, (x, y, u, v) => {
    const slant = v + u * 0.25;
    if (Math.abs(slant) < 0.09) return CREAM[4];
    if (slant > 0) return tone(color, 3.4 - u - v * 0.8);
    return tone(dome, 3 - u * 0.8 - v);
  });
  image.ellipse(16, 10, 5, 4, gold[1]).ellipse(16, 10, 4, 3, gold[4]).rect(15, 7, 2, 7, coral[3]);
  image.set(8, 9, '#ffffff').set(9, 8, '#ffffff').set(10, 7, '#ffffff').set(8, 10, '#ffffff');
  return image;
});

/** Le même objet, coulé dans l'or ; l'eau et les contours restent. */
const gilded = (draw) => () => {
  const image = draw();
  for (let y = 0; y < image.height; y++)
    for (let x = 0; x < image.width; x++) {
      const [r, g, b, a] = image.get(x, y);
      const light = (r * 0.3 + g * 0.59 + b * 0.11) / 255;
      if (a === 255 && light > 0.17 && !(b > r + 45)) image.set(x, y, light > 0.975 ? '#fff6c8' : tone(gold, light * 5.2 - 0.8));
    }
  return image;
};

/** Un festidollar : un petit billet rose, plié d'un clin d'œil. */
export const bill = () => {
  const image = new Raster(16, 16);
  layer(image, (one) => {
    cover(one, 3, 2, 15, 9, (x) => tone(pink, 2.4));
    cover(one, 1, 5, 14, 13, (x, y) => (x === 1 || x === 13 || y === 5 || y === 12 ? pink[4] : tone(pink, 3.2)));
  });
  image.ellipse(7.5, 9, 2.8, 2.8, CREAM[4]);
  pixels(image, 6, 7, ['.a.', 'aaa', 'aaa', 'a.a'], { a: pink[1] });
  return image;
};

/** Le PC : un écran sur son meuble, une Poké Ball au repos. */
const PC = [52, 74];
const pc = () =>
  sheet(...PC, 4, 1, (image, frame) => {
    block(image, 5, 72, 42, 12, 20, (x) => tone(IRON, 4.6 - (x > 38 ? 1 : 0)), (x, y) => (y > 5 && y < 16 && x > 5 && x < 36 ? (y === 6 || x === 6 ? IRON[1] : tone(coral, 3 - x / 40)) : tone(IRON, 3.6 - x / 30 - (y > 17 ? 1 : 0))));
    image.rect(24, 62, 4, 2, gold[4]);
    // Clavier, puis l'écran allumé.
    layer(image, (one) => cover(one, 11, 43, 41, 50, (x, y) => ((x + y) % 3 === 0 ? IRON[2] : IRON[5])));
    layer(image, (one) => cover(one, 6, 4, 46, 40, (x, y) => (y < 7 ? tone(coral, 4) : tone(coral, 3.4 - (x - 6) / 24))));
    cover(image, 10, 9, 42, 34, (x, y) => (x === 10 || y === 9 ? INK : (y + frame * 2) % 8 === 0 ? '#5fb8d8' : mix('#2d6f9e', '#57b3d6', (x + y - 19) / 57)));
    image.ellipse(26, 21, 8, 8, (x, y, u, v) => (Math.hypot(u, v) > 0.86 ? '#eafaff' : Math.hypot(u, v) < 0.3 ? (frame % 4 === 3 ? '#ffe873' : '#eafaff') : Math.abs(v) < 0.14 ? '#eafaff' : v < 0 ? '#ff9a9a' : '#bfe9f6'));
    image.rect(39, 36, 3, 2, frame % 2 ? '#8dffa5' : '#3f8f58').rect(12, 36, 8, 1, coral[1]);
    return image;
  });
/** La sortie : un paillasson, au bas de la pièce. */
const door = () => {
  const image = new Raster(56, 26);
  layer(image, (one) => cover(one, 2, 2, 54, 26, (x, y) => (x < 5 || x > 50 || y < 5 ? tone(green, 2 + ((x + y) % 2) * 0.6) : tone(green, 3 + ((x * 3 + y) % 4 === 0 ? 0.8 : 0)))), green[0]);
  pixels(image, 20, 9, ['.......aa.......', '.......aa.......', '.......aa.......', '.......aa.......', '....a..aa..a....', '....aaaaaaaa....', '.....aaaaaa.....', '......aaaa......', '.......aa.......'], { a: CREAM[4] });
  return image;
};

/** Identifiant → dessin, dans environment/. */
export const FURNISH = {
  gold_luckycat: gilded(luckycat),
  home_pc: pc,
  home_door: door,
  home_rug: rug,
  home_mat: mat,
  home_plant: plant,
  home_shelf: shelf,
  home_fireplace: fireplace,
  home_picture: picture,
  home_clock: clock,
  home_window: pane,
  home_lights: lights,
  home_gumball: gumball,
  home_jukebox: jukebox,
  home_luckycat: luckycat,
  ...WALLS,
  ...FLOORS,
};

const cast = (draw, half, back) => () => draw(new Shade()).soften(1).touch((t) => t.box([-half, half], [1, back], [0, 1])).image();
export const FURNISH_SHADOWS = {
  home_pc: cast((s) => s.box([-21, 21], [2, 16], [0, 22]).box([-19, 19], [8, 18], [22, 62]), 20, 14),
  home_plant: cast((s) => s.drum(0, 5, 8, 0, 18).ball(0, 6, 32, 15, 15), 7, 8),
  home_stool: cast((s) => s.drum(0, 8, 19, 8, 20), 14, 14),
  home_table: cast((s) => s.box([-38, 38], [2, 26], [15, 23]).drum(-31, 5, 3, 0, 18).drum(31, 5, 3, 0, 18), 33, 22),
  home_lamp: cast((s) => s.drum(0, 4, 11, 0, 3).bar([0, 4, 0], [0, 4, 48], 2).drum(0, 4, 18, 44, 74, 9), 10, 8),
  home_shelf: cast((s) => s.box([-32, 32], [2, 14], [0, 74]), 32, 12),
  home_basket: cast((s) => s.drum(0, 13, 26, 0, 13, 32), 24, 24),
  home_sofa: cast((s) => s.box([-49, 49], [2, 26], [4, 32]).box([-43, 43], [20, 28], [4, 52]), 44, 24),
  home_bed: cast((s) => s.box([-36, 36], [4, 66], [4, 18]).box([-34, 34], [64, 72], [0, 42]), 36, 64),
  home_fireplace: cast((s) => s.box([-38, 38], [2, 14], [0, 62]), 38, 12),
  home_globe: cast((s) => s.drum(0, 5, 17, 0, 12).ball(0, 5, 32, 20, 20), 15, 9),
  home_gumball: cast((s) => s.drum(0, 6, 13, 0, 5).bar([0, 6, 0], [0, 6, 16], 4).drum(0, 6, 11, 16, 32).ball(0, 6, 46, 16, 16), 11, 10),
  home_jukebox: cast((s) => s.box([-26, 26], [2, 16], [0, 48]).ball(0, 9, 48, 25, 25), 26, 14),
  home_luckycat: cast((s) => s.drum(0, 6, 16, 0, 6).ball(0, 6, 15, 12, 11).ball(0, 6, 33, 14, 11), 14, 11),
  home_musicbox: cast((s) => s.box([-24, 24], [2, 14], [0, 15]).box([-22, 22], [12, 14], [15, 42]), 24, 12),
};
