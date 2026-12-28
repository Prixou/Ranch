// Ce que l'on gagne et achète à la fête foraine : décorations du jardin, meubles de la maison, papiers peints et sols.
import { Raster, clamp, cover, INK, lerp, sheet } from './kit.mjs';
import { WOOD, pixels, ramp } from './art.mjs';
import { boards, hash } from './build.mjs';
import { ball, CREAM, PAINT } from './fair.mjs';
import { thick } from './interior.mjs';
import { layer } from './objects.mjs';
import { Shade } from './shade.mjs';

const { coral, blue, green, yellow, violet, pink, teal, orange, navy, gold } = PAINT;
const IRON = ramp('#241f33 #45425c #6d6c88 #9d9fb4 #cdd2da #f1f3f6');
const tone = (colors, value) => colors[clamp(Math.round(value), 0, colors.length - 1)];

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
// ── La maison : au mur ───────────────────────────────────────────────────────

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

/** La sortie : un paillasson, au bas de la pièce. */
const door = () => {
  const image = new Raster(56, 26);
  layer(image, (one) => cover(one, 2, 2, 54, 26, (x, y) => (x < 5 || x > 50 || y < 5 ? tone(green, 2 + ((x + y) % 2) * 0.6) : tone(green, 3 + ((x * 3 + y) % 4 === 0 ? 0.8 : 0)))), green[0]);
  pixels(image, 20, 9, ['.......aa.......', '.......aa.......', '.......aa.......', '.......aa.......', '....a..aa..a....', '....aaaaaaaa....', '.....aaaaaa.....', '......aaaa......', '.......aa.......'], { a: CREAM[4] });
  return image;
};

/** Identifiant → dessin, dans environment/. */
export const FURNISH = {
  home_door: thick(door, 2),
  home_rug: thick(rug),
  home_mat: thick(mat),
  home_lights: lights,
  ...WALLS,
  ...FLOORS,
};

const cast = (draw, half, back) => () => draw(new Shade()).soften(1).touch((t) => t.box([-half, half], [1, back], [0, 1])).image();
export const FURNISH_SHADOWS = {
  home_globe: cast((s) => s.drum(0, 5, 17, 0, 12).ball(0, 5, 32, 20, 20), 15, 9),
};
