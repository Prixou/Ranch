// Carreaux de sol, qui se raccordent de tous les côtés : le fond des mini-jeux, et ce qui entoure les cartes.
// Mêmes gammes que src/render/land.ts, qui peint les cartes elles-mêmes.
import { clamp, random, Raster, mix, valueNoise } from './kit.mjs';
import { ramp } from './art.mjs';

const SIDE = 128;
const GRASS = {
  spring: ramp('#1d5038 #2c7336 #41903a #5aa639 #74ba3d #8ecb47 #b9e263'),
  summer: ramp('#173f3b #205d3c #2e7a3a #41933a #57a93e #74bf48 #a0da5c'),
  autumn: ramp('#5a2f2c #84502c #a56d2f #bd8b37 #d0a344 #e2bb58 #f7dc7f'),
  winter: ramp('#7391bf #92aed4 #b0c8e4 #cbdcef #e0ebf6 #f0f6fc #ffffff'),
  forest: ramp('#143a39 #1d553b #296f3a #398537 #4c9a3c #67b046 #93ce57'),
  alpine: ramp('#1f4640 #2f6648 #44824a #5d9f4c #7bb653 #9bca62 #cbe58a'),
};

/** Grotte, cendre et neige tassée. */
const CAVERN = ramp('#241c40 #342a5a #463a74 #574a8c #675a9e #7a6db0 #a89ddc');
const CAVERN_PATH = ramp('#3a2e4a #57475f #75627a #907c90 #aa97a6 #cbbcc4');
const ASH = ramp('#2a2029 #43343c #58464b #6c585a #7d686a #90797a #b8a09a');
const ASH_PATH = ramp('#3a2226 #5a342f #7d4a3b #9b624a #b57c5c #dba988');
const SNOW_PATH = ramp('#7f90bd #a0b2d6 #bccbe6 #d2def0 #e2ebf7 #f8fbff');
const CAVE_BLOOM = [[['.c.', 'cwc', '.s.'], { c: '#4fd8d0', w: '#d8fff4', s: '#8a7cc0' }], [['.a.', 'aba', '.b.'], { a: '#c9a4ff', b: '#8a5fd8' }]];
const EMBERS = [[['.o.', 'oyo', '.o.'], { o: '#e0582a', y: '#ffd25a' }], [['.b.', 'bdb'], { b: '#3a2a30', d: '#241820' }]];

const EARTH = { summer: ramp('#6f3f2f #9b613a #c1874d #dca667 #e9bd80 #f8daa3'), winter: ramp('#6d5b72 #907d8d #b3a0a6 #cdbcb9 #dfd3ce #f3ece6') };
const GRAVEL = ramp('#6a5a5c #8d7a72 #ab9785 #c8b498 #dccbaf #f1e4cb');
const GRANITE = ramp('#2c2740 #47445f #67657f #8d8ca3 #b3b4c4 #dadce3');
const SAND = { summer: ramp('#a9753f #cc9d5f #e6c17d #f5da98 #fbe8b4 #fff6d6'), winter: ramp('#7d86a8 #a5aec8 #c6cfe0 #dfe7f1 #eef3f9 #ffffff') };

const TUFTS = [
  ['3.3', '.3.'],
  ['3...3', '.3.3.', '..3..'],
  ['.5...', '.3.5.', '.3.3.', '3.33.'],
  ['5.', '35', '33'],
  ['..5....', '5.3.5..', '3.3.3.5', '.323.3.', '..2.2..'],
  ['.33.', '3553', '.33.'],
  ['55', '.5'],
  ['...2...', '.2.2.2.', '.23.23.', '2.323.2', '.23332.', '..222..'],
];
const CLODS = [['.44.', '4332', '.22.'], ['22.', '.22'], ['44'], ['.5.', '541', '.1.'], ['.44..', '45431', '.3311'], ['222'], ['2.2', '.2.']];
const DAISY = [['.w.', 'wyw', '.w.'], { w: '#ffffff', y: '#f7c948' }];
const PINK = [['.p.', 'pyp', '.p.'], { p: '#f59ac0', y: '#fff1b8' }];
const YELLOW = [['yy', 'yo'], { y: '#ffe35c', o: '#e8a92f' }];
const FLOWERS = {
  spring: [DAISY, PINK, YELLOW, [['.b.', 'byb', '.b.'], { b: '#7fa8f0', y: '#fff1b8' }]],
  summer: [DAISY, YELLOW],
  autumn: [
    [['.r.', 'rrd', '.d.'], { r: '#d9542b', d: '#9a3328' }],
    [['.g.', 'ggo', '.o.'], { g: '#f9d35a', o: '#d98f2b' }],
    [['pp.', '.pq'], { p: '#a3476a', q: '#6d2c50' }],
  ],
  winter: [[['.w.', 'www', '.w.'], { w: '#ffffff' }]],
};

/** Bruit lissé, de -1 à 1, qui se raccorde au bout du carreau. */
function loop(cols, rows, seed) {
  const next = random(seed);
  const grid = Array.from({ length: cols * rows }, () => next() * 2 - 1);
  const smooth = (t) => t * t * (3 - 2 * t);
  return (x, y) => {
    const [u, v] = [(x / SIDE) * cols, (y / SIDE) * rows];
    const [i, j] = [Math.floor(u), Math.floor(v)];
    const at = (a, b) => grid[(((b % rows) + rows) % rows) * cols + (((a % cols) + cols) % cols)];
    const [s, t] = [smooth(u - i), smooth(v - j)];
    return (at(i, j) * (1 - s) + at(i + 1, j) * s) * (1 - t) + (at(i, j + 1) * (1 - s) + at(i + 1, j + 1) * s) * t;
  };
}

const wrap = (value) => ((value % SIDE) + SIDE) % SIDE;
const stamp = (image, x, y, rows, colors, flip) =>
  rows.forEach((line, dy) =>
    [...line].forEach((mark, k) => {
      if (mark !== '.') image.set(wrap(x + (flip ? line.length - 1 - k : k)), wrap(y + dy), colors[mark]);
    }),
  );
/** Points au hasard, mais bien répartis. */
function strewn(step, seed) {
  const next = random(seed);
  const points = [];
  for (let y = 0; y < SIDE; y += step)
    for (let x = 0; x < SIDE; x += step) points.push([Math.floor(x + next() * step), Math.floor(y + next() * step), next(), next(), next() < 0.5]);
  return points;
}

/** Le gazon : de petits brins serrés, en quinconce. `a` : pointe claire, `b` : brin, `c` : pied à l'ombre. */
const SWARD = [
  ['a...a', '.b.b.', '.cbc.'],
  ['..a..', 'a.b.a', '.bcb.'],
  ['a..', '.b.a', '.cb.'],
  ['.a.a', '.bb.', '..c.'],
  ['a.a', '.b.', '.c.'],
];

function meadow(colors, flowers = FLOWERS.summer, { seed = 5, lush = 0.72, bloom = 0.1 } = {}) {
  const image = new Raster(SIDE, SIDE);
  const [broad, fine, grain] = [loop(2, 3, seed), loop(8, 11, seed + 1), loop(32, 42, seed + 2)];
  image.fill(
    0,
    0,
    SIDE,
    SIDE,
    () => true,
    (x, y) => {
      const patch = broad(x, y) * 1.1 + fine(x, y) * 0.3 + grain(x, y) * 0.14;
      return patch > 0.42 ? mix(colors[4], colors[5], 0.5) : patch < -0.42 ? mix(colors[4], colors[3], 0.45) : colors[4];
    },
  );
  // Le gazon, brin par brin, comme sur les cartes.
  const isSnowy = colors === GRASS.winter;
  const next = random(seed + 9);
  const dense = loop(3, 4, seed + 6);
  for (let row = 0, line = 0; row < SIDE; row += 5, line++)
    for (let column = (line % 2) * 4; column < SIDE; column += 8) {
      const [x, y, luck, pick] = [column + Math.floor(next() * 4), row + Math.floor(next() * 3), next(), next()];
      if (luck > (isSnowy ? 0.2 : 0.66) + dense(x, y) * 0.42) continue;
      const patch = broad(x, y) * 1.1 + fine(x, y) * 0.3;
      const [at, tip] = patch > 0.42 ? [mix(colors[4], colors[5], 0.5), mix(mix(colors[4], colors[5], 0.5), colors[6], 0.6)] : patch < -0.42 ? [mix(colors[4], colors[3], 0.45), mix(colors[3], colors[5], 0.85)] : [colors[4], mix(colors[4], colors[5], 0.95)];
      stamp(image, x, y, SWARD[Math.floor(pick * SWARD.length)], { a: tip, b: mix(at, colors[5], 0.45), c: patch < -0.42 ? mix(at, colors[2], 0.5) : mix(at, colors[3], 0.9) }, false);
    }
  for (const [x, y, roll, pick, flip] of strewn(10, seed + 3)) {
    if (roll < bloom) {
      const [rows, tints] = flowers[Math.floor(pick * flowers.length)];
      stamp(image, x, y, rows, tints, flip);
    } else if (roll < lush) stamp(image, x, y, TUFTS[Math.floor(pick * TUFTS.length)], colors, flip);
  }
  return image;
}

/** Terre battue, ou sable ridé par le vent. */
function soil(colors, { rippled = false, seed = 9 } = {}) {
  const image = new Raster(SIDE, SIDE);
  const [broad, fine] = rippled ? [loop(3, 8, seed), loop(10, 28, seed + 1)] : [loop(5, 9, seed), loop(21, 26, seed + 1)];
  image.fill(
    0,
    0,
    SIDE,
    SIDE,
    () => true,
    (x, y) => {
      const patch = broad(x, y) * (rippled ? 0.85 : 1) + fine(x, y) * (rippled ? 0.42 : 0.34);
      return patch > 0.44 ? mix(colors[3], colors[4], 0.55) : patch < -0.5 ? mix(colors[3], colors[2], 0.45) : colors[3];
    },
  );
  for (const [x, y, roll, pick, flip] of strewn(11, seed + 2)) if (roll < 0.4) stamp(image, x, y, CLODS[Math.floor(pick * CLODS.length)], colors, flip);
  return image;
}

/** Paroi de granit, vue de face : des blocs taillés qui s'emboîtent, éclairés d'en haut à gauche, et un peu de lichen dans les fentes. */
function granite(seed = 3) {
  const image = new Raster(SIDE, SIDE);
  const next = random(seed);
  const cells = Array.from({ length: 30 }, (_, i) => [((i % 5) + 0.2 + next() * 0.6) * (SIDE / 5), (Math.floor(i / 5) + 0.2 + next() * 0.6) * (SIDE / 6), next(), next() * 2 - 1, next() * 2 - 1]);
  const [fine, moss] = [loop(24, 30, seed + 1), loop(6, 7, seed + 2)];
  const gap = (a, b) => { const d = Math.abs(a - b) % SIDE; return Math.min(d, SIDE - d); };
  image.fill(0, 0, SIDE, SIDE, () => true, (x, y) => {
    const near = cells.map((cell) => [Math.hypot(gap(x + fine(x, y) * 2, cell[0]) * 0.85, gap(y, cell[1]) * 1.15), cell]).sort((a, b) => a[0] - b[0]);
    const [[d, cell], [other]] = near;
    const rim = other - d;
    if (rim < 1.5) return moss(x, y) > 0.35 ? GRASS.alpine[1] : GRANITE[0];
    const side = (from, to) => { const k = ((from - to + SIDE * 1.5) % SIDE) - SIDE / 2; return k / 16; };
    const [u, v] = [side(x, cell[0]), side(y, cell[1])];
    // Chaque bloc a deux facettes, de part et d'autre d'une arête de biais.
    const facet = u * cell[3] + v * cell[4] > 0 ? 0.45 : -0.35;
    const light = 2.9 - v * 0.95 - u * 0.5 + facet + (cell[2] - 0.5) * 0.9 + fine(x, y) * 0.5 - (rim < 3.4 && u + v > 0 ? 1 : 0) + (rim < 4 && u + v < -0.4 ? 0.8 : 0);
    if (moss(x, y) > 0.62 && fine(x, y) > 0) return GRASS.alpine[clamp(Math.round(light), 1, 5)];
    return GRANITE[clamp(Math.round(light), 1, 5)];
  });
  return image;
}

/** Promenade en planches, en travers du chemin : la piste de course de la plage. */
export function planks(colors) {
  const image = new Raster(SIDE, SIDE);
  const next = random(41);
  const tall = 8;
  for (let row = 0; row < SIDE / tall; row++) {
    const seams = [Math.floor(next() * SIDE)];
    seams.push(wrap(seams[0] + 46 + Math.floor(next() * 36)));
    const tones = [next(), next()];
    const grain = loop(14, 3, row + 60);
    image.fill(
      0,
      row * tall,
      SIDE,
      (row + 1) * tall,
      () => true,
      (x, y) => {
        const k = y - row * tall;
        if (k === tall - 1) return colors[1];
        if (seams.some((seam) => x === seam)) return colors[1];
        const own = tones[wrap(x - seams[0]) < wrap(seams[1] - seams[0]) ? 0 : 1];
        return colors[clamp(Math.round(4 + (k === 0 ? 1 : 0) - (k === tall - 2 ? 0.7 : 0) + (own > 0.7 ? 0.8 : own < 0.25 ? -0.8 : 0) + grain(x, k * 16) * 0.8), 2, 6)];
      },
    );
    for (const seam of seams) for (const x of [seam - 3, seam + 3]) image.set(wrap(x), row * tall + 3, colors[0]);
  }
  return image;
}

/** Flaque vue d'un peu au-dessus : le bord s'enfonce, le fond se devine, le ciel s'y reflète. */
export function puddle({ rim, deep, water, light, glint }) {
  const image = new Raster(50, 22);
  const reach = (x, y) => Math.hypot((x - 25) / 23.5, (y - 11) / 9.8) + (valueNoise(x / 9, y / 6, 4) - 0.35) * 0.16;
  image.fill(0, 0, 50, 22, () => true, (x, y) => {
    const r = reach(x, y);
    if (r > 1) return null;
    if (r > 0.86) return y < 11 ? mix(rim, '#1d1433', 0.12) : mix(rim, '#ffffff', 0.12);
    // Le bord du haut fait de l'ombre sur l'eau ; celui du bas prend la lumière.
    if (reach(x, y - 3) > 0.86) return deep;
    if (reach(x, y - 5) > 0.86) return mix(deep, water, 0.5);
    const wave = valueNoise(x / 7, y / 2.2, 9);
    return wave > 0.74 ? glint : wave > 0.6 ? (light ?? mix(water, glint, 0.35)) : wave < 0.28 ? mix(water, deep, 0.35) : water;
  });
  return image;
}

export const FLOOR = {
  ground_tile: () => meadow(GRASS.summer),
  forest_ground_tile: () => meadow(GRASS.forest, FLOWERS.summer, { seed: 12, lush: 0.82, bloom: 0.07 }),
  beach_dune_tile: () => meadow(GRASS.summer, FLOWERS.summer, { seed: 21 }),
  path_tile: () => soil(EARTH.summer),
  alp_ground_tile: () => meadow(GRASS.alpine, FLOWERS.spring, { seed: 33, bloom: 0.13 }),
  alp_path_tile: () => soil(GRAVEL, { seed: 27 }),
  alp_wall_tile: () => granite(),
  cave_ground_tile: () => meadow(CAVERN, CAVE_BLOOM, { seed: 45, lush: 0.3, bloom: 0.07 }),
  cave_path_tile: () => soil(CAVERN_PATH, { seed: 47 }),
  ash_ground_tile: () => meadow(ASH, EMBERS, { seed: 51, lush: 0.3, bloom: 0.09 }),
  ash_path_tile: () => soil(ASH_PATH, { seed: 53 }),
  snow_path_tile: () => soil(SNOW_PATH, { seed: 57 }),
  beach_sand_tile: () => soil(SAND.summer, { rippled: true, seed: 17 }),
};

export const SEASONED_FLOOR = {
  ground_tile_spring: () => meadow(GRASS.spring, FLOWERS.spring, { bloom: 0.17 }),
  ground_tile_autumn: () => meadow(GRASS.autumn, FLOWERS.autumn, { bloom: 0.32 }),
  ground_tile_winter: () => meadow(GRASS.winter, FLOWERS.winter, { bloom: 0.05, lush: 0.4 }),
  forest_ground_spring: () => meadow(GRASS.summer, FLOWERS.spring, { seed: 12, bloom: 0.15 }),
  forest_ground_autumn: () => meadow(GRASS.autumn, FLOWERS.autumn, { seed: 12, bloom: 0.36 }),
  forest_ground_winter: () => meadow(GRASS.winter, FLOWERS.winter, { seed: 12, bloom: 0.05, lush: 0.4 }),
  beach_dune_spring: () => meadow(GRASS.spring, FLOWERS.spring, { seed: 21, bloom: 0.15 }),
  beach_dune_autumn: () => meadow(GRASS.autumn, FLOWERS.autumn, { seed: 21, bloom: 0.2 }),
  beach_dune_winter: () => meadow(GRASS.winter, FLOWERS.winter, { seed: 21, bloom: 0.05, lush: 0.4 }),
  alp_ground_spring: () => meadow(GRASS.spring, FLOWERS.spring, { seed: 33, bloom: 0.17 }),
  alp_ground_autumn: () => meadow(GRASS.autumn, FLOWERS.autumn, { seed: 33, bloom: 0.2 }),
  alp_ground_winter: () => meadow(GRASS.winter, FLOWERS.winter, { seed: 33, bloom: 0.05, lush: 0.4 }),
  path_tile_winter: () => soil(EARTH.winter),
  beach_sand_winter: () => soil(SAND.winter, { rippled: true, seed: 17 }),
};

export const MUD = { rim: '#5d3327', deep: '#4a2723', water: '#7a4a35', light: '#8f5c3f', glint: '#e0b184' };
export const SEAWATER = { rim: '#cc9d5f', deep: '#2f8bcb', water: '#45a2d8', light: '#6cbde6', glint: '#eaf9fd' };
