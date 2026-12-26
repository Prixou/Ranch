// Petits objets du ranch et de la forêt, vus d'en haut : chacun montre son dessus, sa face, et un flanc à l'ombre.
import { Raster, clamp, lerp, random, valueNoise, cover, INK } from './kit.mjs';
import { BARK, LEAF, WOOD, foliage, outline, pixels, ramp } from './art.mjs';
import { boards, shade, STONE } from './build.mjs';
import { barrel, hedge, ledge, square } from './lodge.mjs';
import { tuft } from './plants.mjs';

/** Dessine à part, cerne, puis pose le tout sur l'image. */
export const layer = (image, draw, ink = INK) => {
  const one = new Raster(image.width, image.height);
  draw(one);
  if (ink) outline(one, ink);
  image.blit(one);
  return image;
};

/** Rondin posé sur le sol, vu de bout : le corps fuit vers l'arrière, la coupe nous fait face. */
export function rondin(image, cx, cy, r, length, [dx, dy], seed = 1, squash = 1) {
  return layer(image, (one) => {
    for (let k = length; k >= 0; k--)
      one.ellipse(cx + dx * k, cy + dy * k, r * squash, r, (x, y, u, v) => {
        const grain = valueNoise(u * 5 + seed * 3, k / 5, seed) + valueNoise(u * 11, k / 2.4, seed + 4) * 0.5;
        const light = 0.62 - v * 0.42 - u * (dx < 0 ? -0.1 : 0.34) + grain * 0.16;
        return BARK[clamp(Math.round(light * 5), 1, 5)];
      });
    one.ellipse(cx, cy, r * squash, r, (x, y, u, v) => {
      const d = Math.hypot(u, v);
      if (d > 0.84) return BARK[v < 0 ? 4 : 1];
      if (d > 0.7) return WOOD[6];
      return Math.floor(d * r * 0.62) % 2 ? WOOD[4] : WOOD[5];
    });
    const [px, py] = [Math.round(cx), Math.round(cy)];
    one.set(px, py, WOOD[3]);
    one.set(px - 2, py + 2, WOOD[3]);
    one.set(px - 1, py + 1, WOOD[3]);
  });
}

/** Dessus d'un objet bas : l'herbe déborde un peu au pied. */
const rooted = (image, spots, colors) => {
  for (const [x, y] of spots) tuft(image, x, y, colors);
  return image;
};

export function fence({ grass = LEAF.summer } = {}) {
  const image = new Raster(32, 38);
  const rail = (y, seed) =>
    cover(image, 0, y - 1, 32, y + 8, (x, py) => {
      const k = py - y;
      if (k === -1 || k === 7) return INK;
      const grain = valueNoise(x / 5 + seed * 7, k, seed);
      return k < 3 ? WOOD[k === 0 ? 6 : grain > 0.5 ? 4 : 5] : k === 3 ? WOOD[2] : WOOD[clamp(3 - (k === 6 ? 2 : 0) + (grain > 0.55 ? 1 : grain < -0.5 ? -1 : 0), 1, 4)];
    });
  rail(20, 5);
  rail(10, 2);
  square(image, 11, 3, 10, 32);
  shade(image, 22, 9, 26, 28, 0.36);
  for (const y of [13, 23]) {
    image.set(15, y, WOOD[1]);
    image.set(16, y, WOOD[1]);
    image.set(15, y - 1, WOOD[6]);
  }
  return rooted(
    image,
    [
      [8, 33],
      [17, 34],
    ],
    grass,
  );
}

export function fencePost({ grass = LEAF.summer } = {}) {
  const image = new Raster(16, 40);
  square(image, 2, 2, 12, 36);
  return rooted(image, [[4, 35]], grass);
}

/** Clôture en profondeur : on voit le dessus de la lisse, et l'ombre de la lisse du bas. */
export function fenceSide({ grass = LEAF.summer } = {}) {
  const image = new Raster(18, 64);
  cover(image, 5, 0, 13, 46, (x, y) => {
    const u = x - 5;
    if (u === 0 || u === 7) return INK;
    const grain = valueNoise(x, y / 6, 7);
    return WOOD[u === 1 ? 6 : u < 5 ? (grain > 0.4 ? 4 : 5) : u === 5 ? 2 : 1];
  });
  square(image, 4, 28, 10, 33);
  return rooted(image, [[4, 58]], grass);
}

export function gate({ grass = LEAF.summer } = {}) {
  const image = new Raster(104, 52);
  for (const [k, y] of [18, 27, 36].entries())
    cover(image, 14, y - 1, 90, y + 8, (x, py) => {
      const j = py - y;
      if (j === -1 || j === 7) return INK;
      const grain = valueNoise(x / 6 + k * 9, j, k);
      return j < 3 ? WOOD[j === 0 ? 6 : grain > 0.5 ? 4 : 5] : j === 3 ? WOOD[2] : WOOD[clamp(3 - (j === 6 ? 2 : 0) + (grain > 0.55 ? 1 : grain < -0.5 ? -1 : 0), 1, 4)];
    });
  ledge(image, [22, 44], [82, 20], 5, WOOD, { light: 6 });
  for (const x of [20, 48, 76]) square(image, x, 13, 8, 34);
  for (const x of [2, 89]) square(image, x, 2, 13, 47);
  cover(image, 48, 28, 56, 35, (x, y) => (x === 48 || x === 55 || y === 28 || y === 34 ? '#2f2438' : y < 31 ? '#c6c3d2' : '#8d89a0'));
  return rooted(
    image,
    [
      [0, 46],
      [9, 47],
      [88, 46],
      [96, 47],
    ],
    grass,
  );
}

export function sign({ grass = LEAF.summer } = {}) {
  const image = new Raster(44, 50);
  square(image, 18, 4, 8, 44);
  layer(image, (one) => {
    cover(one, 2, 8, 40, 32, (x, y) => (y < 12 ? WOOD[y === 8 ? 6 : 5] : x >= 37 ? WOOD[1] : boards(WOOD, { board: 7, top: 12, seed: 9, base: 4 })(x, y)));
  });
  for (const [x, y] of [
    [5, 15],
    [34, 15],
    [5, 28],
    [34, 28],
  ]) {
    image.set(x, y, '#5a4a58');
    image.set(x, y - 1, '#e6deee');
  }
  pixels(image, 15, 16, ['.aa...aa.', 'abba.abba', 'abbbbbbba', 'abbbbbbbc', '.bbbbbbc.', '..bbbbc..', '...bbc...', '....c....'], { a: '#f58294', b: '#d8455a', c: '#8a2436' });
  return rooted(
    image,
    [
      [14, 45],
      [21, 45],
    ],
    grass,
  );
}

export function woodpile({ grass = LEAF.summer } = {}) {
  const image = new Raster(64, 62);
  const rows = [
    [
      [11, 52],
      [25, 52],
      [39, 52],
      [53, 52],
    ],
    [
      [18, 40],
      [32, 40],
      [46, 40],
    ],
    [
      [25, 28],
      [39, 28],
    ],
  ];
  for (const row of rows) for (const [x, y] of row) rondin(image, x, y, 7, 17, [0, -1], x + y);
  return rooted(
    image,
    [
      [0, 55],
      [27, 57],
      [55, 56],
    ],
    grass,
  );
}

export function hayBale({ grass = LEAF.summer } = {}) {
  const HAY = ramp('#5b3420 #96601f #c98a28 #e8b23c #f7d25e #fdeb9a #fff6c8');
  const image = new Raster(48, 46);
  layer(
    image,
    (one) => {
      cover(one, 2, 2, 46, 24, (x, y) => {
        const cut = y < 5 ? 5 - y : 0;
        if (x < 2 + cut || x >= 46 - cut) return null;
        const n = valueNoise(x / 4, y * 1.5, 5) + valueNoise(x / 1.4, y, 8) * 0.6;
        return HAY[clamp(Math.round(4.7 + n * 0.9 - (y > 21 ? -0.6 : 0)), 3, 6)];
      });
      cover(one, 2, 24, 46, 44, (x, y) => {
        const cut = y > 41 ? (y - 41) * 2 : 0;
        if (x < 2 + cut || x >= 46 - cut) return null;
        const n = valueNoise(x / 7, y * 1.6, 2) + valueNoise(x / 1.5, y * 0.9, 9) * 0.6;
        return HAY[clamp(Math.round(2.5 + n * 1.1 - (y - 24) / 18 - (x > 40 ? 0.7 : 0)), 1, 4)];
      });
      for (const x of [13, 33])
        for (let y = 2; y < 44; y++) {
          one.set(x, y, y < 24 ? '#c24a3a' : '#8a2a30');
          one.set(x + 1, y, y < 24 ? '#f07a58' : '#b8402f');
        }
    },
    '#5b3420',
  );
  const next = random(4);
  for (let i = 0; i < 14; i++) {
    const x = 3 + Math.floor(next() * 40);
    image.set(x, 43 + Math.floor(next() * 3), HAY[3 + Math.floor(next() * 2)]);
  }
  return rooted(
    image,
    [
      [0, 41],
      [38, 41],
    ],
    grass,
  );
}

/** Tronc couché en travers, la coupe tournée vers nous. */
export function log({ grass = LEAF.summer, moss = LEAF.summer } = {}) {
  const image = new Raster(58, 44);
  rondin(image, 43, 29, 10.5, 27, [-1.12, -0.42], 4, 0.86);
  const next = random(8);
  if (moss)
    for (let i = 0; i < 40; i++) {
      const x = 11 + Math.floor(next() * 26);
      for (let y = 0; y < 40; y++)
        if (image.opaque(x, y) && image.opaque(x, y + 2)) {
          const dy = y + 1 + Math.floor(next() * next() * 8);
          pixels(image, x, dy, ['ab', 'bc'], { a: moss[5], b: moss[4], c: moss[3] });
          break;
        }
    }
  return rooted(
    image,
    [
      [2, 26],
      [12, 32],
      [30, 39],
      [48, 38],
    ],
    grass,
  );
}

export const ROCKS = ramp('#2d2842 #4b4866 #65637f #8a89a2 #b2b3c2 #d6d9dc #f4f5f0');
/** Rocher : un dessus plat et clair, des flancs à facettes, un pied dans l'ombre. */
export function rock(image, [cx, cy, rx, ry, tall], colors = ROCKS, seed = 1) {
  const wobble = (a) => 1 + Math.sin(a * 3 + seed) * 0.07 + Math.sin(a * 5 + seed * 2.3) * 0.06;
  const ring = (x, y, oy, k) => {
    const [u, v] = [(x + 0.5 - cx) / rx, (y + 0.5 - oy) / ry];
    return Math.hypot(u, v) / (wobble(Math.atan2(v, u)) * k);
  };
  return layer(
    image,
    (one) => {
      cover(one, cx - rx - 4, cy - ry - tall - 4, cx + rx + 4, cy + ry + 4, (x, y) => {
        const inTop = ring(x, y, cy - tall, 0.86) <= 1;
        let hit = inTop;
        let low = 0;
        if (!hit)
          for (let k = 0; k <= tall; k++)
            if (ring(x, y, cy - k, lerp(1.04, 0.86, k / tall)) <= 1) {
              hit = true;
              low = k;
              break;
            }
        if (!hit) return null;
        if (inTop) {
          const d = ring(x, y, cy - tall, 0.86);
          const n = valueNoise(x / 4, y / 3, seed);
          return colors[clamp(Math.round(5.2 + n * 0.8 - ((x - cx) / rx) * 0.5 + (d > 0.86 && y > cy - tall ? 0.7 : 0)), 4, 6)];
        }
        const u = (x - cx) / rx;
        const facet = Math.floor((u + 1.4) * 2.6 + seed * 0.37);
        const own = ((Math.imul(facet + 11, 2654435761) >>> 0) / 4294967296 - 0.5) * 1.3;
        return colors[clamp(Math.round(2.9 - u * 1.2 + own + valueNoise(x / 3, y / 4, seed + 2) * 0.6 - (low < 2 ? 1 : 0)), 1, 4)];
      });
    },
    colors[0],
  );
}

export function stone({ moss = LEAF.summer, grass = LEAF.summer } = {}) {
  const image = new Raster(42, 38);
  rock(image, [16, 25, 13, 8.5, 11], ROCKS, 3);
  rock(image, [30, 29, 9, 6, 6], ROCKS, 7);
  rock(image, [7, 32, 5.4, 3.8, 3], ROCKS, 5);
  if (moss) {
    for (const [x, y] of [
      [9, 9],
      [13, 7],
      [18, 8],
      [22, 11],
      [27, 20],
      [32, 19],
    ])
      pixels(image, x, y, ['.aa.', 'abba', '.bbc', '..c.'], { a: moss[5], b: moss[4], c: moss[3] });
  }
  rooted(
    image,
    [
      [12, 33],
      [33, 32],
    ],
    grass,
  );
  return image;
}

export function bowl() {
  const image = new Raster(58, 44);
  const P = ramp('#4c1c34 #8c2a4c #c4446a #ec6f8c #fb9fae #ffd3d6');
  layer(
    image,
    (one) => {
      cover(one, 2, 16, 56, 42, (x, y) => {
        const t = clamp((y - 16) / 18, 0, 1);
        const half = lerp(26, 20, t);
        const u = (x + 0.5 - 29) / half;
        if (Math.abs(u) > 1) return null;
        const low = 32 + Math.sqrt(1 - u * u) * 9;
        if (y > low) return null;
        return P[clamp(Math.round(3.5 - u * 1.5 - t * 1.3), 1, 4)];
      });
      one.ellipse(29, 16, 26, 13.5, (x, y, u, v) => P[v < 0 ? 4 : 5]);
      one.ellipse(29, 16.5, 22.5, 10.8, (x, y, u, v) => (v < -0.62 + Math.abs(u) * 0.2 ? P[1] : '#a86a38'));
    },
    P[0],
  );
  const K = ramp('#5d3426 #96592f #c98a48 #e9b872 #fbdc9f');
  const next = random(3);
  const bits = [];
  for (let i = 0; i < 74; i++) {
    const a = next() * 6.28,
      r = Math.sqrt(next());
    bits.push([29 + Math.cos(a) * 18.5 * r, 16.5 + Math.sin(a) * 8 * r - (1 - r) * 5]);
  }
  for (const [x, y] of bits.sort((a, b) => a[1] - b[1]))
    pixels(image, Math.round(x) - 2, Math.round(y) - 2, ['.ab.', 'abbc', 'bbcd', '.cd.'], { a: K[4], b: K[3], c: K[2], d: K[1] });
  pixels(image, 25, 31, ['.aa..aa.', 'aaaaaaaa', 'aaaaaaaa', '.aaaaaa.', '..aaaa..', '...aa...'], { a: '#fff1e6' });
  return image;
}

export function mushrooms({ grass = LEAF.summer } = {}) {
  const image = new Raster(32, 32);
  const C = ramp('#5a1a2a #a32a36 #d9453f #f07a58 #fbb58c #ffdcc0');
  const one = (cx, cy, rx, h) =>
    layer(
      image,
      (m) => {
        const ry = rx * 0.72;
        cover(m, cx - 2, cy, cx + 3, cy + h, (x, y) => (x >= cx + 1 ? '#c9a888' : '#f7ead0'));
        m.ellipse(cx + 0.5, cy + ry * 0.35, rx * 0.86, ry * 0.6, '#c99a86');
        m.ellipse(cx + 0.5, cy - ry * 0.25, rx, ry, (x, y, u, v) => C[clamp(Math.round(3.1 - u * 1 - v * 1.5), 1, 5)]);
        for (const [a, b] of [
          [-0.45, -0.45],
          [0.25, -0.65],
          [0.5, 0.05],
          [-0.1, 0.1],
          [-0.7, 0.25],
        ])
          pixels(m, Math.round(cx + a * rx) - 1, Math.round(cy - ry * 0.25 + b * ry), ['ab', 'bb'], { a: '#ffffff', b: '#ffe9d8' });
      },
      C[0],
    );
  one(10, 13, 8, 14);
  one(22, 18, 6.4, 10);
  one(15, 24, 4.4, 5);
  return rooted(
    image,
    [
      [1, 26],
      [20, 27],
    ],
    grass,
  );
}

export function planter({ grass = LEAF.summer } = {}) {
  const leaf = grass === LEAF.snow ? LEAF.snow : grass === LEAF.summer ? LEAF.summer : LEAF.autumn;
  const image = new Raster(34, 40);
  barrel(image, 17, 30, { rx: 11, h: 15 });
  foliage(
    image,
    [
      [10, 12, 7, 6],
      [24, 12, 7, 6],
      [17, 8, 8, 6],
      [17, 15, 9, 6],
    ],
    leaf,
    4,
    { gap: 2.8 },
  );
  const next = random(6);
  for (let i = 0; i < (leaf === LEAF.snow ? 0 : 14); i++) {
    const a = next() * 6.28;
    const r = Math.sqrt(next()) * 0.85;
    const T = [
      ['#ff9db0', '#e8446a', '#a32250'],
      ['#fff3c4', '#ffd24a', '#dd8f2a'],
      ['#ffffff', '#ead8f7', '#b18ad8'],
    ][i % 3];
    pixels(image, Math.round(17 + Math.cos(a) * 13 * r), Math.round(10 + Math.sin(a) * 8 * r), ['.a.', 'abc', '.c.'], { a: T[0], b: '#ffe58a', c: T[1] });
  }
  return outline(image, INK);
}

/** Lampadaire : socle de pierre, poteau équarri, et une lanterne de fer pendue à sa potence, dont on voit le chapeau d'en haut. */
export function lantern({ grass = LEAF.summer } = {}) {
  const IRON = ramp('#1f1a2b #3a3349 #5b526e #8a8099 #bdb5c9 #e6e1ec');
  const image = new Raster(66, 76);
  // Le poteau est au milieu de l'image : c'est lui qui tient au sol, pas la lanterne.
  const cx = 33;
  // Socle : une dalle ronde, son dessus clair et son chant.
  layer(
    image,
    (one) => {
      cover(one, cx - 10, 60, cx + 11, 72, (x, y) => {
        const u = (x + 0.5 - cx - 0.5) / 10;
        if (Math.abs(u) > 1) return null;
        const low = 65 + Math.sqrt(1 - u * u) * 5;
        return y > low ? null : STONE[clamp(Math.round(2.4 - u * 1.4 + (Math.floor((x + 1) / 5) % 2) * 0.5), 1, 4)];
      });
      one.ellipse(cx + 0.5, 61, 10, 5.6, (x, y, u, v) => STONE[clamp(Math.round(4.6 - u * 0.5 - (u * u + v * v > 0.72 ? -0.5 : 0) + valueNoise(x / 2, y / 2, 3) * 0.6), 3, 5)]);
    },
    STONE[0],
  );
  shade(image, cx + 3, 57, cx + 9, 65, 0.34);
  // Poteau.
  square(image, cx - 3, 6, 7, 56);
  for (const y of [22, 50])
    cover(image, cx - 4, y, cx + 5, y + 4, (x, py) => (x === cx - 4 || x === cx + 4 || py === y + 3 ? IRON[0] : py === y ? IRON[4] : IRON[x > cx + 1 ? 1 : 3]));
  // Potence : une barre, la volute qui la soutient, et le crochet où pend la chaîne.
  const lx = cx + 21;
  for (let i = 0; i <= 40; i++) {
    const a = ((i / 40) * Math.PI) / 2;
    const [x, y] = [Math.round(cx + 4 + Math.sin(a) * 10), Math.round(25 - (1 - Math.cos(a)) * 11)];
    image.set(x, y - 1, IRON[4]);
    image.set(x, y, IRON[2]);
    image.set(x, y + 1, IRON[0]);
  }
  cover(image, cx + 4, 10, lx + 3, 15, (x, y) => (y === 10 || x === lx + 2 ? IRON[0] : y === 11 ? IRON[5] : y === 12 ? IRON[3] : y === 13 ? IRON[1] : IRON[0]));
  for (const [y, wide] of [
    [15, 1],
    [16, 0],
    [17, 1],
    [18, 1],
    [19, 0],
  ]) {
    image.set(lx, y, IRON[wide ? 1 : 4]);
    if (wide) {
      image.set(lx - 1, y, IRON[4]);
      image.set(lx + 1, y, IRON[0]);
    }
  }
  // Lanterne : corps à pans, puis chapeau posé dessus.
  layer(
    image,
    (one) => {
      cover(one, lx - 7, 28, lx + 8, 46, (x, y) => {
        const t = (y - 28) / 16;
        const half = lerp(6.6, 5, t);
        const u = (x + 0.5 - lx - 0.5) / half;
        if (Math.abs(u) > 1) return null;
        const low = 41 + Math.sqrt(1 - u * u) * 3.4;
        if (y > low) return null;
        if (y > low - 2.2) return IRON[u < -0.3 ? 3 : u < 0.5 ? 2 : 1];
        const pane = u < -0.46 ? 0 : u < 0.4 ? 1 : 2;
        if (Math.abs(u + 0.46) < 0.1 || Math.abs(u - 0.4) < 0.1) return IRON[1];
        const flame = pane === 1 && Math.hypot((x - lx) / 1.6, (y - 37) / 3.4) < 1;
        return flame
          ? '#ffffff'
          : [
              ['#ffe08a', '#ffc95e', '#f4a440'],
              ['#fff3bf', '#ffdf7c', '#ffc152'],
              ['#f7b04a', '#e58f38', '#c86f2e'],
            ][pane][Math.min(2, Math.floor(t * 3))];
      });
      one.ellipse(lx + 0.5, 28, 9, 4.6, (x, y, u, v) => (v > 0.42 ? IRON[u < 0 ? 3 : 1] : IRON[u < -0.25 ? 4 : u < 0.35 ? 3 : 2]));
      one.polygon(
        [
          [lx - 6, 27],
          [lx - 1, 21],
          [lx + 2, 21],
          [lx + 7, 27],
          [lx + 0.5, 30],
        ],
        (x) => IRON[x < lx - 1 ? 5 : x < lx + 3 ? 3 : 1],
      );
    },
    IRON[0],
  );
  return rooted(
    image,
    [
      [20, 66],
      [38, 67],
    ],
    grass,
  );
}

/** Souche, vue presque d'en haut. */
export function stump({ grass = LEAF.summer } = {}) {
  const image = new Raster(36, 32);
  layer(image, (one) => {
    cover(one, 2, 10, 34, 31, (x, y) => {
      const u = (x + 0.5 - 18) / (12 + Math.max(0, y - 20) * 0.32);
      if (Math.abs(u) > 1) return null;
      const low = 22 + Math.sqrt(1 - u * u) * 7;
      if (y > low || (y > low - 2 && Math.sin(x * 0.9) > 0.5)) return null;
      const n = valueNoise(x / 1.5, y / 7, 4);
      return BARK[clamp(Math.round(3 - u * 1.4 + n), 1, 5)];
    });
    one.ellipse(18, 11, 12, 8, (x, y, u, v) => {
      const d = Math.hypot(u, v);
      return d > 0.86 ? BARK[v < 0 ? 3 : 5] : d > 0.72 ? WOOD[6] : Math.floor(d * 7) % 2 ? WOOD[4] : WOOD[5];
    });
  });
  return rooted(
    image,
    [
      [1, 26],
      [26, 26],
    ],
    grass,
  );
}

/** Banc : dossier au fond, assise et accoudoirs vus de dessus, pieds devant. */
export function bench({ grass = LEAF.summer } = {}) {
  const image = new Raster(56, 44);
  const wood = (x0, y0, x1, y1, tone) =>
    cover(image, x0, y0, x1, y1, (x, y) =>
      x === x0 || x === x1 - 1 || y === y0 || y === y1 - 1 ? INK : WOOD[clamp(tone(x - x0, y - y0) + (valueNoise(x / 6 + y0, y / 1.5, y0) > 0.5 ? 1 : 0), 1, 6)],
    );
  for (const x of [11, 40]) square(image, x, 0, 5, 24);
  for (const y of [2, 11]) wood(6, y, 50, y + 8, (x, k) => (k === 1 ? 5 : k > 5 ? 2 : 4) - (x > 38 ? 1 : 0));
  for (const y of [20, 24, 28]) wood(5, y, 51, y + 5, (x, k) => (k === 3 ? 4 : 5) - (x > 40 ? 1 : 0));
  shade(image, 6, 21, 50, 23, 0.32);
  wood(5, 32, 51, 37, () => 2);
  for (const x of [1, 47]) {
    wood(x + 1, 27, x + 7, 43, (u) => (u < 3 ? 3 : 2));
    wood(x, 13, x + 8, 29, (u, k) => (k > 12 ? 3 : u === 1 ? 6 : u > 5 ? 4 : 5));
  }
  return rooted(
    image,
    [
      [0, 38],
      [43, 38],
    ],
    grass,
  );
}

const ROPE = ramp('#5b3a2c #9a6d45 #cfa46a #ecd09a #fff0c8');
/** Cote du ponton : il part de l'herbe et reste à sa hauteur, 16 pixels au-dessus de l'eau. */
export const DOCK = { width: 72, height: 104, left: 13, right: 59, start: 8, front: 74, above: 16 };
/** Pilotis rond, d'une tête à la hauteur `top` jusqu'à l'eau, où il fait un rond. */
export function pile(image, x, top, water, w, colors = WOOD) {
  // Le rond clair que fait l'eau autour du pied.
  image.ellipse(x + w / 2, water - 1, w / 2 + 4, 3, (px, py, u, v) => (u * u + v * v > 0.42 ? [226, 244, 250, 200] : [28, 72, 130, 150]));
  layer(image, (one) => {
    cover(one, x, top, x + w, water + 1, (px, py) => {
      const u = ((px + 0.5 - x) / w) * 2 - 1;
      const low = water - 1 + Math.sqrt(1 - u * u) * 1.6;
      if (py > low) return null;
      const wet = py > water - 5;
      const grain = valueNoise(px + x * 3, py / 4, 5);
      return colors[clamp(Math.round(3.3 - u * 1.7 + (grain > 0.5 ? 0.6 : grain < -0.5 ? -0.6 : 0) - (wet ? 1.4 : 0)), 1, 5)];
    });
    one.ellipse(x + w / 2, top, w / 2, w * 0.3, (px, py, u, v) => (u * u + v * v > 0.6 ? colors[v < 0 ? 5 : 4] : (px + py) % 3 ? colors[6] : colors[5]));
  });
  return image;
}

export function dock({ grass = LEAF.summer, planks = WOOD } = {}) {
  const { width, height, left, right, start, front, above } = DOCK;
  const image = new Raster(width, height);
  const next = random(5);
  // Les pilotis du devant, sous le plancher.
  for (const x of [left + 4, right - 11]) {
    image.ellipse(x + 3.5, front + above - 1, 7.5, 3, (px, py, u, v) => (u * u + v * v > 0.42 ? [226, 244, 250, 200] : null));
  }
  // Longerons, vus sous le bout du plancher.
  cover(image, left + 2, front, right - 2, front + 6, (x, y) => (x === left + 2 || x === right - 3 || y === front + 5 ? INK : y < front + 2 ? planks[1] : planks[2]));
  // Planches en travers, posées une à une : longueurs inégales, clous, joints.
  let y = start;
  let n = 0;
  while (y < front) {
    const deep = Math.min(front - y, 7 + (next() < 0.35 ? 1 : 0));
    const [a, b] = [left - Math.floor(next() * 3), right + Math.floor(next() * 3)];
    const own = [0, 0.9, -0.7, 0.3, -0.3, 0.7, -0.9][n % 7];
    cover(image, a, y, b, y + deep, (x, py) => {
      const k = py - y;
      if (x === a || x === b - 1) return INK;
      if (k === deep - 1) return planks[1];
      const grain = valueNoise(x / 9 + n * 5, k * 1.1, 2) * 0.8 + valueNoise(x / 2.6, k + n * 7, 9) * 0.3;
      return planks[clamp(Math.round(4.6 + own + (k === 0 ? 0.9 : 0) - (k === deep - 2 ? 0.7 : 0) + grain * 0.8 - (x > b - 4 ? 0.8 : 0)), 2, 6)];
    });
    for (const x of [left + 5, right - 6]) {
      image.set(x, y + Math.floor(deep / 2), planks[1]);
      image.set(x, y + Math.floor(deep / 2) - 1, planks[6]);
    }
    y += deep;
    n++;
  }
  for (let x = left - 2; x < right + 2; x++) if (image.opaque(x, start)) image.set(x, start - 1, INK);
  // Chant du bout : la dernière planche a une épaisseur.
  cover(image, left - 1, front, right + 1, front + 4, (x, py) => (x === left - 1 || x === right || py === front + 3 ? INK : planks[py === front ? 4 : 2]));
  // Pieux d'amarrage : ils dépassent du plancher et plongent dans l'eau.
  for (const x of [left - 3, right - 5]) pile(image, x, front - 13, front + above, 8, planks);
  // Pieux du bord, plantés dans l'herbe.
  for (const x of [left - 2, right - 6])
    layer(image, (one) => {
      cover(one, x, start - 3, x + 8, start + 9, (px, py) => {
        const u = ((px + 0.5 - x) / 8) * 2 - 1;
        if (py > start + 6 + Math.sqrt(1 - u * u) * 1.8) return null;
        return planks[clamp(Math.round(3.3 - u * 1.7 + (valueNoise(px + x, py / 4, 5) > 0.5 ? 0.6 : 0)), 1, 5)];
      });
      one.ellipse(x + 4, start - 3, 4, 2.4, (px, py, u, v) => (u * u + v * v > 0.6 ? planks[v < 0 ? 5 : 4] : planks[6]));
    });
  // Un tour de corde sur le pieu de gauche.
  for (const dy of [0, 3])
    cover(image, left - 4, front - 8 + dy, left + 6, front - 5 + dy, (x, py) => {
      const u = (x + 0.5 - left - 1) / 5;
      const k = py - (front - 8 + dy) - Math.round(Math.sqrt(Math.max(0, 1 - u * u)) * 1.4) + 1;
      return k < 0 || k > 2 ? null : k === 2 ? ROPE[0] : ROPE[(x + dy) % 3 === 0 ? 1 : k === 0 ? 4 : 3];
    });
  // L'herbe reprend le seuil.
  for (const [x, dy] of [
    [left - 6, 0],
    [left + 9, -4],
    [left + 24, -5],
    [right - 14, -4],
    [right + 1, 1],
  ])
    tuft(image, x, start + dy, grass);
  return image;
}

/** Buisson : une boule vue d'en haut, claire dessus et sombre dessous. */
export function bush(colors = LEAF.summer, { berries = null, seed = 5 } = {}) {
  const image = new Raster(48, 42);
  hedge(image, [[24, 22, 20, 17, seed]], colors);
  if (berries) {
    const next = random(seed + 3);
    let n = 0;
    while (n < 9) {
      const [x, y] = [6 + Math.floor(next() * 34), 6 + Math.floor(next() * 26)];
      if (!image.opaque(x, y) || !image.opaque(x + 3, y + 3)) {
        n += 0.2;
        continue;
      }
      pixels(image, x, y, berries.rows, berries.colors);
      n++;
    }
  }
  return image;
}
