// Les fonds du jeu de la liane : troncs à l'écorce creusée, feuillages en bouquets, rochers et eau, noyés dans la brume du lieu.
import { BARK, LEAF, ramp } from './art.mjs';
import { STONE } from './build.mjs';
import { clamp, mix, Raster, valueNoise } from './kit.mjs';
import { crown } from './trees.mjs';

const TALL = 172;
/** Un fond se raccorde à lui-même tous les 240 pixels. */
const LOOP = 240;

/** Une gamme de couleurs prise dans la brume. */
const misty = (colors, mist, amount) => colors.map((color) => mix(color, mist, amount));
const tone = (colors, level) => colors[clamp(Math.round(level), 0, colors.length - 1)];

function scene(turns, sky) {
  const image = new Raster(LOOP * turns, TALL);
  const each = (draw) => Array.from({ length: turns + 2 }, (_, i) => (i - 1) * LOOP).forEach(draw);
  image.fill(0, 0, LOOP * turns, TALL, () => true, (x, y) => tone(sky, (y / TALL) * (sky.length - 1) + ((x + y) % 2 ? 0.25 : -0.25)));
  return { image, each };
}

/** Tronc rond : clair à gauche, sombre à droite, des sillons d'écorce et un pied qui s'évase en racines. */
function trunk({ image, each }, x, half, colors, { lean = 3, moss = null, seed = 1 } = {}) {
  each((shift) => {
    const middle = (y) => x + shift + Math.sin(y / 38 + x) * lean;
    const width = (y) => half + Math.max(0, y - TALL + 30) ** 2 / 95 + Math.max(0, 24 - y) ** 2 / 150;
    image.fill(x + shift - half * 2.6 - 10, 0, x + shift + half * 2.6 + 10, TALL, (px, py) => {
      const u = (px - middle(py)) / width(py);
      return Math.abs(u) < 1 + (py > TALL - 22 ? Math.sin(u * 9 + seed) * 0.06 : 0);
    }, (px, py) => {
      const u = (px - middle(py)) / width(py);
      if (Math.abs(u) > 0.93) return colors[0];
      // Les sillons suivent le tour du tronc : ils se serrent vers les bords.
      const turn = Math.asin(clamp(u, -1, 1)) * half * 0.62;
      const groove = Math.abs(((((turn + valueNoise(turn / 2, py / 13, seed) * 3.4) % 3) + 3) % 3) - 1.5);
      const plate = valueNoise(turn / 1.6, py / 7, seed + 4);
      if (moss && u < 0.35 && valueNoise(px / 7, py / 15, seed + 8) > 0.63 && plate > 0.3) return tone(moss, 3.6 - u * 1.3 + plate * 1.4);
      return tone(colors, 3.4 - u * 1.9 - (u > 0.4 ? 0.6 : 0) + (groove < 0.42 ? -1.4 : 0) + (plate - 0.5) * 1.6);
    });
  });
}

/** Une rangée de bouquets de feuilles. */
const puffs = ({ image, each }, list, colors, seed, gap = 3.6) => each((shift) => crown(image, list.map(([x, y, r]) => [x + shift, y, r, r * 0.78]), colors, seed, { gap, under: 0.2 }));

/** Rayons de lumière entre les troncs, en tramé. */
const rays = ({ image, each }, color) => [[50, 24], [142, 17], [196, 20]].forEach(([x, wide]) => each((shift) => image.fill(x + shift - 48, 0, x + shift + wide, TALL, (px, py) => px > x + shift - (py * 46) / TALL && px < x + shift + wide - (py * 46) / TALL, (px, py) => (py / TALL < 0.45 + (((px | 0) + (py | 0)) % 2) * 0.5 ? color : null))));

const TOP = [[24, 2, 26], [64, -4, 24], [104, 4, 25], [148, -2, 26], [190, 4, 24], [226, -2, 22]];
const LOW = [[0, 166, 22], [36, 170, 19], [70, 164, 24], [106, 170, 18], [140, 165, 23], [178, 170, 19], [210, 164, 22]];
const NEAR = [[18, 178, 24], [60, 180, 20], [98, 177, 26], [150, 180, 22], [186, 178, 20], [228, 179, 24]];

function wood({ sky, haze, leaf = LEAF.summer, bark = BARK, ray, trunks = [44, 134, 192], girth = 11, turns = 1, moss = true }, { behind, front } = {}) {
  const view = scene(turns, ramp(sky));
  behind?.(view);
  const far = misty(leaf, haze, 0.74);
  puffs(view, TOP.map(([x, y, r]) => [x + 14, y + 16, r]), far, 11, 4);
  [18, 74, 112, 168, 214].forEach((x, i) => trunk(view, x, 5 + (i % 2), misty(bark, haze, 0.7), { lean: 2, seed: i }));
  puffs(view, LOW, misty(leaf, haze, 0.6), 23);
  puffs(view, TOP, misty(leaf, haze, 0.46), 31);
  rays(view, ray);
  trunks.forEach((x, i) => trunk(view, x, girth - i, misty(bark, haze, 0.42), { moss: moss ? misty(leaf, haze, 0.3) : null, seed: i + 7 }));
  puffs(view, NEAR, misty(leaf, haze, 0.3), 47);
  front?.(view);
  return view.image;
}

/** Une falaise de blocs, sertis les uns contre les autres. */
function boulders({ image, each }, x0, x1, colors) {
  const spots = Array.from({ length: 60 }, (_, i) => [x0 + ((i % 5) + 0.5 + (valueNoise(i * 3.1, 1, 2) - 0.5) * 0.9) * ((x1 - x0) / 5), (Math.floor(i / 5) + valueNoise(i * 2.3, 4, 6)) * 16]);
  each((shift) => image.fill(x0 + shift, 0, x1 + shift, TALL, () => true, (px, py) => {
    const near = spots.map(([x, y]) => [Math.hypot((px - x - shift) * 1.1, (py - y) * 1.3), x + shift, y]).sort((a, b) => a[0] - b[0]);
    const [[d, x, y], [next]] = near;
    if (next - d < 1.7) return colors[0];
    return tone(colors, 2.7 - (py - y) * 0.13 - (px - x) * 0.07 + (valueNoise(px / 3, py / 3, 5) - 0.5) * 1.3);
  }));
}

const FALL = ramp('#7fbbe0 #a5d5ee #c8e8f7 #e6f6fd #ffffff');
function cascade({ image, each }, x, half) {
  each((shift) => {
    image.fill(x + shift - half, 0, x + shift + half, TALL, (px, py) => Math.abs(px - x - shift) < half - 2 + Math.sin(py / 9 + px) * 1.6, (px, py) => {
      const strand = valueNoise(px / 2.1, 3, 8);
      const run = valueNoise(px / 1.7, py / 26, 12);
      const edge = Math.abs(px - x - shift) / half;
      return tone(FALL, 1.1 + strand * 1.4 + (run > 0.55 ? 1.5 : 0) - (edge > 0.84 ? 1.4 : 0));
    });
    for (let i = 0; i < 13; i++) image.ellipse(x + shift - half - 5 + (i * (half * 2 + 10)) / 12, 157 + ((i * 7) % 5) * 1.6, 9 + (i % 3) * 2, 6.5, (px, py, u, v) => tone(FALL, 3.4 - v * 1.3 - u * 0.5));
  });
}

const GLOWS = [[30, 118, 0], [47, 96, 1], [118, 128, 1], [135, 104, 0], [198, 112, 0], [212, 134, 1], [70, 150, 0], [166, 148, 1]];
/** Champignon qui luit : son halo, son chapeau rond et son pied. */
const glow = ({ image, each }) => GLOWS.forEach(([x, y, kind]) => each((shift) => {
  const [halo, cap] = kind ? ['#ffb3e626', ramp('#7a3a78 #c561b2 #f093d2 #ffc7ec #ffffff')] : ['#9ffff026', ramp('#1f6a78 #35aeb0 #6fe3d6 #bdfff0 #ffffff')];
  image.ellipse(x + shift, y, 12, 10, halo).ellipse(x + shift, y, 8, 6.5, halo);
  image.fill(x + shift - 2, y, x + shift + 1, y + 5, () => true, (px) => (px < x + shift - 0.6 ? '#eefcf6' : '#a9c9cf'));
  image.ellipse(x + shift, y - 1, 5, 3.4, cap[0]).ellipse(x + shift, y - 1.4, 4.2, 2.6, (px, py, u, v) => tone(cap, 2.4 - u - v * 1.2));
}));

const DUSK = ramp('#8a4a86 #b9658f #e2899a #f7b3a0 #ffdcb4');
const cloud = ({ image, each }, x, y, half) => each((shift) => [[-0.55, 1, 0.5], [0, -1.5, 0.62], [0.5, 0.6, 0.46]].forEach(([k, up, r]) => image.ellipse(x + shift + half * k, y + up, half * r, half * 0.2 + 1, (px, py, u, v) => tone(DUSK, 3.2 - v * 1.3 - u * 0.5))));

/** Le plafond de feuilles : une touffe qui se répète tous les 96 pixels. */
function tuft() {
  const image = new Raster(136, 60);
  crown(image, [[22, 25, 20, 17], [114, 25, 20, 17], [46, 19, 20, 16], [90, 19, 20, 16], [68, 27, 23, 19], [34, 38, 16, 13], [102, 38, 16, 13], [68, 43, 15, 12]], LEAF.summer, 5, { gap: 3.4 });
  return image.outline(() => mix(LEAF.summer[0], '#1b2438', 0.35));
}

export const VINES = {
  vine_canopy: tuft,
  vine_backdrop: () => wood({ sky: '#8fc6b4 #a4d2b4 #bbdfb8 #d0eabc #e2f3c4', haze: '#a9d6b4', ray: '#fffad638' }),
  vine_underwood: () => wood({ sky: '#28566c #30677a #3c7c86 #4e9390 #68a99a', haze: '#2f6478', leaf: LEAF.forest ?? LEAF.summer, ray: '#c9fff018', trunks: [40, 126, 204], girth: 14 }, { front: glow }),
  vine_falls: () => wood({ sky: '#8ccbe0 #a0d8e6 #b7e4ea #cdeeec #e2f6ec', haze: '#8fcbd4', ray: '#ffffff2a', trunks: [6, 122], girth: 10 }, {
    behind: (view) => [[62, 26], [176, 34]].forEach(([x, half]) => {
      boulders(view, x - half - 30, x + half + 30, misty(STONE, '#7fb4cc', 0.42));
      cascade(view, x, half);
    }),
  }),
  vine_sunset: () => wood({ sky: '#7a68ae #a873b2 #d9809f #f8a48c #ffc98a #ffe9ac', haze: '#c9789c', ray: '#fff0b02a', trunks: [28, 214], girth: 9, turns: 2, moss: false }, {
    behind: (view) => {
      // Un seul soleil à l'écran, même large.
      view.image.ellipse(120, 112, 46, 46, '#ffe9a830').ellipse(120, 112, 35, 35, '#fff0b850').ellipse(120, 112, 25, 25, '#fff8dc');
      [[52, 52, 26], [70, 44, 18], [184, 34, 24], [208, 40, 17], [16, 88, 20]].forEach(([x, y, half]) => cloud(view, x, y, half));
      puffs(view, [[8, 156, 20], [34, 148, 17], [62, 157, 20], [94, 152, 16], [150, 154, 18], [178, 146, 19], [208, 156, 20], [232, 150, 15]], misty(LEAF.summer, '#cf7f98', 0.68), 61);
    },
  }),
};
