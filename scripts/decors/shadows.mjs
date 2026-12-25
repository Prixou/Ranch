// L'ombre de chaque décor, bâtie sur ses vrais volumes : poteaux, lisses, pans de toit, bouquets de feuilles, palmes…
import { Raster, lerp, random } from './kit.mjs';
import { flowers, lilyPads, reeds, tallGrass, ferns } from './plants.mjs';
import { LEAF } from './art.mjs';
import { DOCK, dock } from './objects.mjs';
import { DWARF_SHAPE, PALM_SHAPE, boardwalk, dune, frondAt, pier, seaweed, shells, starfish, tidePool, towel } from './shore.mjs';
import { FLAT, SUN, Shade, ring, shadeSheet } from './shade.mjs';

const cell = (sheet, width, index) => {
  const one = new Raster(width, sheet.height);
  for (let y = 0; y < sheet.height; y++) for (let x = 0; x < width; x++) if (sheet.opaque(x + index * width, y)) one.set(x, y, sheet.get(x + index * width, y));
  return one;
};

const cells = (sheet, width) => Array.from({ length: sheet.width / width }, (_, i) => cell(sheet, width, i));

// ── Bâtiments ────────────────────────────────────────────────────────────────

/** Auberge et centre (`big`), ou maison : murs, toit à deux pans, aile et son pignon, cheminée, terrasse, balustrade, buissons. */
const lodge = (big) => {
  const s = new Shade();
  const [wall, eave, top, ridge, ridgeAt] = big ? [74, 63, 75, 108, 82] : [58, 61, 59, 99, 77];
  s.box([-wall, wall], [49, 115], [0, eave]);
  s.solid([
    [-wall - 13, 45, eave],
    [wall + 13, 45, eave],
    [-wall - 13, 119, eave],
    [wall + 13, 119, eave],
    [-top, ridgeAt, ridge],
    [top, ridgeAt, ridge],
  ]);
  const wing = big ? 45 : 38;
  s.box([8 - wing, wing - 8], [35, 80], [0, 57]);
  s.solid([
    [-wing, 33, 57],
    [wing, 33, 57],
    [-wing, 70, 57],
    [wing, 70, 57],
    [0, 33, 113],
    [0, 78, 113],
  ]);
  s.box([wall - 32, wall - 14], [66, 78], [60, 146]);
  s.box([-wall - 9, wall + 9], [19, 49], [0, 7]);
  for (const side of [-1, 1]) {
    const [near, far] = [20, wall + 8];
    s.box([Math.min(side * near, side * far), Math.max(side * near, side * far)], [17, 19], [18, 21]);
    for (let x = near + 2; x <= far; x += 21) s.box([side * x - 2, side * x + 2], [17, 20], [0, 22]);
  }
  s.box([-17, 17], [7, 19], [0, 5]);
  for (const [x, rx, ry] of [
    [-wall - 13, 14, 10],
    [-wall + 14, 11, 8],
    [wall - 12, 11, 8],
    [wall + 13, 14, 10],
  ])
    s.ball(x, 7 + ry, 5, rx, ry + 2);
  return s.soften(1).touch((t) => {
    t.box([-wall - 9, wall + 9], [17, 40], [0, 1]);
    t.box([-wall, wall], [49, 115], [0, 2]);
  });
};

/** Cabine de plage. */
const cabin = () =>
  new Shade()
    .box([-25, 25], [10, 40], [0, 42])
    .solid([
      [-32, 8, 41],
      [32, 8, 41],
      [-32, 40, 41],
      [32, 40, 41],
      [0, 8, 62],
      [0, 40, 62],
    ])
    .box([-28, 28], [6, 14], [0, 4])
    .box([-12, 12], [1, 7], [0, 2])
    .soften(1)
    .touch((t) => t.box([-28, 28], [6, 40], [0, 1]));

// ── Arbres et plantes ────────────────────────────────────────────────────────

/** Couronne ronde : les bouquets du haut du dessin sont aussi ceux du fond. `foot` : pied du tronc dans le dessin ; `[cx, cy]` : cœur de la couronne. */
const crowned = (height, foot, puffs, [cx, cy], trunk, seed, bare = false) => {
  const s = new Shade();
  const root = height - foot;
  for (const [x, y, rx, ry] of puffs) {
    const d = root + (cy - y) * 0.42;
    s.ball(x - cx, d, height - y - d, rx, ry, 0.6);
  }
  s.leafy(seed, { ragged: 0.5, flecks: 0.13 });
  s.bar([0, root, 0], [0, root, height - cy - root], trunk);
  return bare ? s : s.soften(1).touch((t) => t.mound(0, root, [trunk * 1.7, trunk * 0.8], [trunk, trunk * 0.5], 2));
};

const OAK = [
  [46, 20, 15, 12],
  [29, 25, 14, 12],
  [63, 25, 14, 12],
  [46, 34, 17, 13],
  [17, 39, 12, 11],
  [75, 39, 12, 11],
  [31, 45, 14, 12],
  [61, 45, 14, 12],
  [46, 50, 14, 11],
  [14, 53, 10, 9],
  [78, 53, 10, 9],
  [27, 61, 12, 9],
  [65, 61, 12, 9],
  [46, 65, 13, 9],
].map(([x, y, rx, ry]) => [x, y + 10, rx, ry]);
const MAPLE = [
  [46, 16, 12, 11],
  [34, 27, 13, 11],
  [58, 27, 13, 11],
  [46, 35, 14, 11],
  [24, 41, 12, 10],
  [68, 41, 12, 10],
  [39, 48, 13, 11],
  [56, 49, 13, 11],
  [15, 56, 11, 9],
  [77, 56, 11, 9],
  [30, 60, 13, 10],
  [62, 60, 13, 10],
  [46, 64, 14, 10],
  [19, 70, 11, 8],
  [73, 70, 11, 8],
  [35, 74, 12, 8],
  [57, 74, 12, 8],
];
const tree = () =>
  shadeSheet(
    [
      [OAK, [46, 52], 3],
      [MAPLE, [46, 48], 8],
      [OAK, [46, 52], 21],
      [MAPLE, [46, 48], 15],
    ].map(([puffs, heart, seed]) => crowned(122, 116, puffs, heart, 7, seed)),
  );
const pine = () => {
  const s = new Shade();
  for (const [base, half, height] of [
    [94, 36, 25],
    [79, 32, 24],
    [64, 27, 22],
    [50, 22, 20],
    [37, 17, 17],
    [26, 11.5, 14],
    [17, 6.5, 11],
  ])
    s.drum(0, 7, half, 117 - base, 117 - base + height, 1.5);
  return s
    .leafy(4, { ragged: 0.62, flecks: 0.05 })
    .bar([0, 7, 0], [0, 7, 30], 5)
    .soften(1)
    .touch((t) => t.mound(0, 7, [11, 5], [6, 3], 2));
};

const greatTree = () => {
  const next = random(9);
  const puffs = [
    [24, 34, 3],
    [40, 62, 5],
    [58, 86, 6],
    [76, 104, 7],
    [94, 114, 8],
    [112, 110, 7],
    [128, 92, 6],
    [140, 60, 4],
  ].flatMap(([y, half, count]) => Array.from({ length: count }, (_, i) => [150 + lerp(-half, half, i / (count - 1)) + (next() - 0.5) * 8, y + (next() - 0.5) * 7, 21, 17]));
  const s = crowned(272, 238, puffs, [150, 88], 24, 17, true);
  for (const [side, reach, drop] of [
    [-1, 78, 4],
    [1, 80, 2],
    [-1, 52, 22],
    [1, 50, 24],
    [-1, 18, 30],
    [1, 22, 29],
  ])
    s.bar([side * 14, 58, 7], [side * reach, 46 - drop, 0], 8, 2);
  return s.soften(1).touch((t) => {
    for (const [side, reach, drop] of [
      [-1, 78, 4],
      [1, 80, 2],
      [-1, 52, 22],
      [1, 50, 24],
      [-1, 18, 30],
      [1, 22, 29],
    ])
      t.bar([side * 14, 56, 1], [side * reach, 46 - drop, 0], 7, 2);
  });
};

const bush = () =>
  new Shade()
    .ball(0, 13, 9, 20, 15)
    .leafy(5, { ragged: 0.4, flecks: 0 })
    .soften(1)
    .touch((t) => t.mound(0, 11, [15, 6], [14, 5], 1));
/** Palmier : le trait du tronc, puis chaque palme, foliole après foliole. */
const palm = (flip, { width, height, foot, heart, fronds, stout = 1 } = PALM_SHAPE) => {
  const s = new Shade();
  const way = flip ? -1 : 1;
  const root = height - foot[1];
  const trunk = (t) => [way * (heart[0] - foot[0]) * t ** 1.7, root, (height - heart[1] - root) * t];
  for (let k = 0; k < 24; k++) s.bar(trunk(k / 24), trunk((k + 1) / 24), lerp(6.4, 4, k / 24) * stout);
  for (const frond of fronds) {
    const [a, length] = frond;
    const at = (t) => {
      const [x, y] = frondAt(frond, t, heart);
      const d = root - ((Math.sin(a) * length * Math.sin(t * 1.35)) / Math.sin(1.35)) * FLAT;
      return [way * (x - foot[0]), d, Math.max(2, height - y - d)];
    };
    const count = Math.round(length / 2.1);
    for (let k = 1; k <= count; k++) {
      const t = k / count;
      const [x, y] = s.project(at(t));
      const [bx, by] = s.project(at(t - 0.04));
      const size = Math.hypot(x - bx, y - by) || 1;
      const [tx, ty] = [(x - bx) / size, (y - by) / size];
      const reach = 11 * Math.min(1, 0.3 + t * 2.6) * (t < 0.5 ? 1 : 1 - ((t - 0.5) / 0.5) ** 1.5 * 0.86);
      for (const side of [-1, 1])
        for (let w = 0; w <= reach; w += 0.5) {
          if (k % 3 === 0 && w > reach * 0.45) continue;
          const [px, py] = [x - ty * side * w * 0.8 + tx * w * 0.6, y + tx * side * w * 0.62 + ty * w * 0.5];
          s.put(px, py);
          s.put(px + 1, py);
        }
    }
  }
  return s
    .close()
    .close()
    .soften(1)
    .touch((t) => t.mound(0, root, [9, 4.4], [7, 3], 2));
};

const plants = (sheet, width, foot, depth, options) =>
  shadeSheet(cells(sheet, width).map((one, i) => new Shade(120).blades(one, foot, depth, { seed: i + 3, ...options }).soften(1)));
const fern = () =>
  shadeSheet(
    cells(ferns(LEAF.summer), 38).map((one) => {
      const s = new Shade(120);
      for (let y = 0; y < one.height; y++)
        for (let x = 0; x < one.width; x++)
          if (one.opaque(x, y)) {
            const h = 9 * (1 - Math.min(1, Math.hypot((x - 19) / 19, (y - 19) / 15)) ** 2);
            s.put(x - 19 + h * SUN.x * 1.6, y - 30 + h * 0.75);
          }
      return s.soften(1).touch((t) => t.mound(0, 9, [6, 3], [5, 2], 1));
    }),
  );

// ── Bois et petits objets ────────────────────────────────────────────────────

const post = (s, x, d, half, h, deep = 4) => s.box([x - half, x + half], [d, d + deep], [0, h]);
const fence = () =>
  post(new Shade(120), 0, 3, 5, 28)
    .box([-16, 16], [4, 7], [17, 22])
    .box([-16, 16], [4, 7], [7, 12])
    .soften(1)
    .only((x) => x >= -8)
    .touch((t) => t.box([-5, 5], [2, 7], [0, 1]));
const fencePost = () =>
  post(new Shade(120), 0, 2, 6, 31, 5)
    .soften(1)
    .touch((t) => t.box([-6, 6], [1, 7], [0, 1]));
const fenceSide = () =>
  post(new Shade(120), 0, 3, 5, 28, 5)
    .box([-4, 4], [-4, 42], [18, 22])
    .box([-4, 4], [-4, 42], [7, 11])
    .soften(1)
    .touch((t) => t.box([-5, 5], [2, 8], [0, 1]));
const gate = () => {
  const s = new Shade(160);
  for (const h of [3, 12, 21]) s.box([-38, 38], [5, 7], [h, h + 5]);
  for (const x of [-28, 0, 28]) post(s, x, 5, 4, 31, 3);
  for (const x of [-43.5, 43.5]) post(s, x, 3, 6.5, 41, 5);
  return s.soften(1).touch((t) => {
    for (const x of [-43.5, 43.5]) t.box([x - 6.5, x + 6.5], [2, 8], [0, 1]);
  });
};

const sign = () =>
  post(new Shade(120), 0, 2, 4, 42)
    .box([-20, 18], [2, 7], [16, 37])
    .soften(1)
    .touch((t) => t.box([-4, 4], [1, 6], [0, 1]));
const woodpile = () => {
  const s = new Shade(160);
  for (const [h, spots] of [
    [7, [11, 25, 39, 53]],
    [19, [18, 32, 46]],
    [31, [25, 39]],
  ])
    for (const x of spots) s.roll(x - 32, h, 7, 3, 20);
  return s.soften(1).touch((t) => t.box([-27, 28], [2, 20], [0, 2]));
};

const hayBale = () =>
  new Shade(160)
    .box([-22, 22], [2, 24], [0, 20])
    .leafy(3, { ragged: 0.24, flecks: 0 })
    .soften(1)
    .touch((t) => t.box([-22, 22], [1, 24], [0, 1]));
/** Tronc ou tonneau couché de biais : la coupe est vers nous, le reste fuit vers le fond, à gauche. */
const lying = ([x0, d0], [x1, d1], r) => {
  const end = (x, d) => [0.25, 0.7, 1.3, 1.75].flatMap((k) => ring(x, d, r * Math.sqrt(1 - (k - 1) ** 2), r * k));
  return new Shade(160)
    .solid([...end(x0, d0), ...end(x1, d1)])
    .soften(1)
    .touch((t) => t.solid([...ring(x0, d0 - 1, r * 0.6, 0), ...ring(x1, d1 - 1, r * 0.6, 0)]));
};

const rocks = (width, height, lumps) => {
  const s = new Shade(160);
  for (const [x, y, rx, ry, tall] of lumps) s.mound(x - width / 2, height - y, [rx * 1.02, ry * 1.02], [rx * 0.86, ry * 0.86], tall * 1.5 + 3);
  return s.soften(1).touch((t) => {
    for (const [x, y, rx, ry] of lumps) t.mound(x - width / 2, height - y - 1, [rx * 1.04, ry * 1.06], [rx, ry], 1);
  });
};

const bowl = () =>
  new Shade(160)
    .mound(0, 12, [20, 9], [26, 13], 16)
    .soften(1)
    .touch((t) => t.mound(0, 11, [20, 9], [19, 8], 1));
const mushrooms = () => {
  const s = new Shade(120);
  for (const [x, d, h, r, rh] of [
    [-6, 5, 15, 8, 5],
    [6, 4, 11, 6.4, 4],
    [-1, 3, 6, 4.4, 3],
  ])
    s.ball(x, d, h, r, rh).bar([x, d, 0], [x, d, h], 2.4);
  return s.soften(1);
};

const planter = () => {
  const s = new Shade(120).ball(0, 10, 22, 13, 8).leafy(4, { ragged: 0.4, flecks: 0 });
  return s
    .mound(0, 9, [10, 5.4], [11, 6], 15)
    .soften(1)
    .touch((t) => t.mound(0, 8, [10, 5], [9, 5], 1));
};

/** Lampadaire : socle, poteau, potence, chaînette, et la lanterne au bout. */
const lantern = () =>
  new Shade(160)
    .mound(-9.5, 11, [10, 5.6], [10, 5.6], 4)
    .box([-13, -6], [9, 14], [4, 57])
    .box([-6, 14], [11, 13.4], [48, 52])
    .mound(11.5, 12, [5.4, 3], [6.8, 3.6], 37, 20)
    .mound(11.5, 12, [9, 4.8], [2, 1], 43, 36)
    .soften(1)
    .touch((t) => t.mound(-9.5, 10.4, [10.4, 5.8], [10, 5.4], 1));
const stump = () =>
  new Shade(120)
    .mound(0, 10, [15, 8], [12, 7.4], 11)
    .soften(1)
    .touch((t) => t.mound(0, 9, [15, 8], [13, 7], 1));
/** Le ponton : son ombre glisse sur l'eau, en dessous de lui, et rattrape le plancher là où il rejoint la berge. */
const jetty = () => {
  const { width, height, left, right, start, front, above } = DOCK;
  const [x0, x1] = [left - width / 2, right - width / 2];
  const s = new Shade(200);
  const [dx, dy] = [above * SUN.x, above * SUN.y];
  const [end, bank] = [front - height + above, start + 5 - height];
  s.polygon([
    [x0 + dx, end + dy],
    [x1 + 2 + dx, end + dy],
    [x1 + 2 + dx, bank + above],
    [x1 + 2, bank],
    [x0, bank],
  ]);
  for (const x of [left + 1, right - 1]) s.bar([x - width / 2, height - front - above, 0], [x - width / 2, height - front - above, above + 13], 3.6);
  return s.soften(1).without(dock());
};

const bench = () => {
  const s = new Shade(120).box([-23, 23], [2, 14], [7, 11]).box([-22, 22], [15, 17], [16, 25]);
  for (const x of [-23.5, 23.5]) s.box([x - 3, x + 3], [1, 4], [0, 15]).box([x - 4, x + 4], [1, 15], [14, 17]);
  for (const x of [-14, 14]) s.box([x - 2.5, x + 2.5], [15, 17], [0, 27]);
  return s.soften(1).touch((t) => {
    for (const x of [-23.5, 23.5]) t.box([x - 3, x + 3], [0, 4], [0, 1]);
  });
};

// ── Souvenirs ────────────────────────────────────────────────────────────────

/** Petit socle rond, et ce qu'il porte. */
const onBase = (r, h, more) => {
  const s = new Shade(120).mound(0, r * 0.5, [r, r * 0.5], [r * 0.94, r * 0.46], h);
  more(s);
  return s.soften(1).touch((t) => t.mound(0, r * 0.5, [r, r * 0.5], [r, r * 0.46], 1));
};

/** Ce qui se dresse face à nous, mince : ailes, corolle, éclair. */
const upright = (points, d, thick) => (s) =>
  s.solid(
    points.flatMap(([x, h]) => [
      [x, d, h],
      [x, d + thick, h],
    ]),
  );
const keepsakes = {
  shell: () => onBase(12, 3, (s) => s.ball(0, 6, 13, 12, 11, 0.4)),
  brazier: () => onBase(7, 3, (s) => s.drum(0, 4, 3, 0, 14).mound(0, 5, [8, 4], [11, 5.4], 19, 12).ball(0, 5, 26, 7, 9)),
  crystal: () => onBase(14, 4, (s) => s.mound(0, 7, [6, 3.4], [2, 1.2], 34).mound(-9, 6, [5, 3], [2, 1.2], 22).mound(10, 6, [5, 3], [2, 1.2], 22)),
  orb: () => onBase(12, 8, (s) => s.ball(0, 6, 19, 10, 10)),
  pinwheel: () =>
    onBase(5, 3, (s) => {
      s.bar([0, 3, 0], [0, 3, 28], 1.6);
      upright(
        [
          [-14, 18],
          [-15, 28],
          [-4, 42],
          [14, 40],
          [15, 26],
          [4, 14],
        ],
        3,
        3,
      )(s);
    }),
  sunflower: () =>
    onBase(3, 1, (s) => {
      s.bar([0, 2, 0], [0, 2, 22], 1.6);
      upright(
        [
          [-13, 34],
          [-8, 23],
          [8, 23],
          [13, 34],
          [8, 46],
          [-8, 46],
        ],
        2,
        3,
      )(s);
      upright(
        [
          [-11, 13],
          [0, 7],
          [11, 15],
          [0, 11],
        ],
        1,
        4,
      )(s);
    }),
  hive: () => {
    const s = new Shade(120);
    for (const x of [-9, 9]) for (const d of [2, 9]) s.bar([x, d, 0], [x, d, 9], 1.6);
    return s.box([-12, 12], [1, 11], [8, 11]).mound(0, 6, [10, 5.4], [5, 2.8], 33, 11).soften(1);
  },
  cushion: () =>
    new Shade(120)
      .mound(0, 9, [16, 9], [14, 8], 12)
      .soften(1)
      .touch((t) => t.mound(0, 8, [15, 8], [14, 7], 1)),
  totem: () =>
    new Shade(120)
      .box([-10, 10], [1, 9], [0, 42])
      .solid([
        [-10, 4, 41],
        [-12, 4, 49],
        [-4, 4, 41],
        [10, 4, 41],
        [12, 4, 49],
        [4, 4, 41],
      ])
      .soften(1)
      .touch((t) => t.box([-10, 10], [0, 9], [0, 1])),
  spark: () =>
    onBase(8, 5, (s) => {
      s.drum(0, 4, 5, 0, 18);
      upright(
        [
          [-8, 26],
          [2, 43],
          [9, 32],
          [-2, 17],
        ],
        4,
        2,
      )(s);
    }),
};

const snowman = () =>
  new Shade(120)
    .ball(0, 9, 10, 17, 10)
    .ball(0, 9, 24, 9, 9)
    .bar([-13, 9, 17], [-24, 9, 27], 1)
    .bar([13, 9, 17], [24, 9, 26], 1)
    .soften(1)
    .touch((t) => t.mound(0, 8, [16, 7], [15, 6], 1));

// ── Mini-jeux ────────────────────────────────────────────────────────────────

/** Filet du jeu de balle : deux poteaux, le ruban, la corde du bas, et des mailles qui laissent passer un point sur deux. */
const net = () => {
  const s = new Shade(200).box([-97, 97], [2, 3], [8, 27]).only((x, y) => (x + y) % 2 === 0);
  for (const x of [-101.5, 100]) s.box([x - 4, x + 4], [1, 5], [0, 30]).ball(x, 3, 35, 4, 4);
  return s
    .box([-97, 97], [2, 3.4], [26, 30])
    .box([-97, 97], [2, 3], [5, 7])
    .soften(1)
    .touch((t) => {
      for (const x of [-101.5, 100]) t.box([x - 4, x + 4], [0, 4], [0, 1]);
    });
};

const flag = () => new Shade(60).bar([-8, 1, 0], [-8, 1, 28], 1.4).box([-7, 7], [1, 2], [15, 26]).soften(1);
const peg = () => new Shade(60).bar([0, 2, 0], [0, 2, 13], 2.8).soften(1);
/** Coffre au trésor : fermé, entrouvert, ouvert. */
const chest = () =>
  shadeSheet(
    [28, 32, 37].map((top) =>
      new Shade(100)
        .box([-20, 20], [1, 16], [0, 17])
        .solid([
          [-22, 0, 15],
          [22, 0, 15],
          [-22, 17, 15],
          [22, 17, 15],
          [-19, 4, top],
          [19, 4, top],
          [-19, 13, top],
          [19, 13, top],
        ])
        .soften(1)
        .touch((t) => t.box([-20, 20], [0, 16], [0, 1])),
    ),
  );

// ── Plage ────────────────────────────────────────────────────────────────────

/** Parasol : le trait du mât, et la toile à huit pans. */
const parasol = () => {
  const s = new Shade(200);
  const edge = Array.from({ length: 96 }, (_, i) => {
    const a = (i / 96) * Math.PI * 2;
    const r = 1 + Math.abs(Math.sin(a * 4)) * 0.05;
    return s.project([Math.cos(a) * 40 * r, 6 + Math.sin(a) * 21 * r, 52]);
  });
  return s
    .polygon(edge)
    .bar([1, 6, 0], [1, 6, 56], 2.2)
    .soften(1)
    .touch((t) => t.mound(1, 6, [6, 2.6], [5, 2], 1));
};

const flatOn = (image, thick) => new Shade(200).slab(image, thick).without(image);
const flatSheet = (sheet, width, thick) => shadeSheet(cells(sheet, width).map((one) => flatOn(one, thick)));
const rowboat = () =>
  new Shade(200)
    .mound(0, 24, [40, 12], [52, 17], 17)
    .soften(1)
    .touch((t) => t.mound(0, 22, [40, 12], [39, 11], 1));
/** Chaise de surveillance : quatre pieds, barreaux, plateforme, dossier, auvent. */
const chair = () => {
  const s = new Shade(200);
  for (const [x0, x1] of [
    [-25.5, -19.5],
    [25.5, 19.5],
  ])
    s.bar([x0, 6, 0], [x1, 9, 38], 2.4).bar([x0 * 0.8, 16, 0], [x1 * 0.86, 17, 40], 2.2);
  for (const h of [7, 17, 27]) s.box([-22, 22], [6.5, 8.5], [h, h + 4]);
  s.box([-23, 23], [8, 18], [36, 41]).box([-19, 19], [16, 19], [41, 56]);
  for (const x of [-14, 14]) s.box([x - 2, x + 2], [15, 18], [41, 82]);
  // Le store : ses coins sont rabattus, et son bord festonne.
  for (let x = -21; x <= 21; x += 6) s.ball(x, 11, 80, 4.4, 2, 0.8);
  return s
    .solid([
      [-22, 9, 81],
      [22, 9, 81],
      [-28, 13, 82],
      [28, 13, 82],
      [-28, 19, 84],
      [28, 19, 84],
      [-20, 25, 87],
      [20, 25, 87],
    ])
    .soften(1)
    .touch((t) => {
      for (const [x, d] of [
        [-25, 6],
        [25, 6],
        [-20, 16],
        [20, 16],
      ])
        t.mound(x, d, [4, 2], [3, 1.6], 1);
    });
};

const deckchair = () => {
  const s = new Shade(120).solid([
    [-15, 13, 9],
    [15, 13, 9],
    [-14, 18, 40],
    [14, 18, 40],
  ]);
  for (const x of [-17, 17]) s.bar([x, 4, 0], [x * 0.94, 18, 29], 1.6).bar([x, 14, 0], [x, 6, 18], 1.6);
  return s
    .bar([-17, 12, 9], [17, 12, 9], 1.8)
    .soften(1)
    .touch((t) => {
      for (const x of [-17, 17]) t.mound(x, 4, [3, 1.6], [2, 1], 1);
    });
};

const sandcastle = () => {
  const s = new Shade(160).mound(0, 12, [30, 9], [27, 7], 3);
  s.drum(0, 28, 9.6, 0, 24, 9.4)
    .drum(-21, 15, 8.8, 0, 17, 8.4)
    .drum(21, 15, 8.8, 0, 17, 8.4)
    .box([-22, 22], [12, 26], [0, 15])
    .bar([1, 28, 22], [1, 28, 37], 1)
    .solid([
      [2, 28, 37],
      [2, 28, 30],
      [13, 28, 33],
    ]);
  return s.soften(1);
};

const bucket = () =>
  new Shade(120)
    .mound(-5, 10, [7.4, 4], [10, 5], 18)
    .box([10, 13], [4, 6], [0, 28])
    .box([7, 16], [4, 6], [28, 33])
    .ball(11.5, 5, 6, 5, 6)
    .soften(1)
    .touch((t) => t.mound(-5, 9, [7.6, 4], [7, 3.6], 1));
const tideRocks = () => {
  const s = new Shade(160);
  for (const [x, y, rx, ry, tall] of [
    [10, 22, 8, 5, 4],
    [22, 11, 8, 5, 5],
    [62, 12, 9, 5.4, 5],
    [72, 26, 7, 4.6, 4],
    [64, 41, 9, 5.6, 6],
    [40, 46, 8, 4.4, 3],
    [16, 39, 9, 5.4, 5],
  ])
    s.mound(x - 40, 52 - y, [rx, ry], [rx * 0.86, ry * 0.86], tall + 2);
  return s.soften(1).without(tidePool({ rocksOnly: true }));
};

const floating = (rx, ry, d, h) => new Shade(120).mound(0, d, [rx, ry], [rx, ry], h).soften(1);
const planks = () => {
  const image = boardwalk();
  return new Shade(120)
    .polygon([
      [30, -32],
      [33, -32],
      [33, 0],
      [30, 0],
    ])
    .only((x, y) => x >= 30 && y >= -32 && y < 0)
    .without(image);
};

/** La jetée : à fleur de sable d'un côté, haut perchée sur la mer de l'autre ; l'ombre s'élargit en chemin. */
const seaPier = () => {
  const image = pier();
  const s = new Shade(300);
  return s
    .polygon([
      [-62, -240],
      [43, -240],
      [51, -30],
      [51, -9],
      [-54, -9],
    ])
    .soften(1)
    .without(image);
};

/** Fichier d'ombre → dessin. Le centre de l'image est le pied du décor. */
export const SHADOWS = {
  lodge: () => lodge(true).image(),
  house: () => lodge(false).image(),
  tree,
  pine: () => pine().image(),
  great_tree: () => greatTree().image(),
  bush: () => bush().image(),
  palm: () => palm(false).image(),
  palm_left: () => palm(true).image(),
  palm_dwarf: () => palm(false, DWARF_SHAPE).image(),
  flowers: () => plants(flowers(), 18, [9, 18], 3, { wide: 2 }),
  tall_grass: () => plants(tallGrass(LEAF.summer), 22, [11, 23], 7),
  reeds: () => plants(reeds(), 28, [14, 43], 8),
  oyat: () => plants(dune(), 40, [20, 37], 9),
  fern,
  fence: () => fence().image(),
  fence_post: () => fencePost().image(),
  fence_side: () => fenceSide().image(),
  gate: () => gate().image(),
  sign: () => sign().image(),
  woodpile: () => woodpile().image(),
  hay_bale: () => hayBale().image(),
  log: () => lying([14, 7], [-15, 17], 10).image(),
  barrel: () => lying([11, 11], [-16, 20], 10).image(),
  stone: () =>
    rocks(42, 38, [
      [16, 25, 13, 8.5, 11],
      [30, 29, 9, 6, 6],
      [7, 32, 5.4, 3.8, 3],
    ]).image(),
  bowl: () => bowl().image(),
  mushrooms: () => mushrooms().image(),
  planter: () => planter().image(),
  lantern: () => lantern().image(),
  stump: () => stump().image(),
  dock: () => jetty().image(),
  lily_pad: () => flatSheet(lilyPads(), 30, 2),
  beach_rock_big: () =>
    rocks(84, 72, [
      [34, 40, 25, 15, 24],
      [60, 50, 17, 11, 14],
      [14, 54, 11, 7.4, 8],
    ]).image(),
  beach_rock_flat: () =>
    rocks(66, 46, [
      [26, 28, 21, 12, 9],
      [49, 33, 13, 8, 5],
    ]).image(),
  beach_rock_small: () =>
    rocks(40, 34, [
      [18, 20, 14, 9, 9],
      [31, 25, 7, 5, 3],
    ]).image(),
  parasol: () => parasol().image(),
  towel: () => flatOn(towel(), 1).image(),
  beach_cabin: () => cabin().image(),
  rowboat: () => rowboat().image(),
  lifeguard_chair: () => chair().image(),
  deckchair: () => deckchair().image(),
  sandcastle: () => sandcastle().image(),
  bucket: () => bucket().image(),
  tide_pool: () => tideRocks().image(),
  starfish: () => flatOn(starfish(), 2).image(),
  seashells: () => flatOn(shells(), 3).image(),
  seaweed: () => flatSheet(seaweed(), 50, 2),
  swim_ring: () => floating(23.5, 12.4, 19, 11).image(),
  buoy: () => floating(9, 4.4, 9, 15).image(),
  boardwalk: () => planks().image(),
  pier: () => seaPier().image(),
  play_net: () => net().image(),
  dig_flags: () => shadeSheet(Array.from({ length: 4 }, flag)),
  dig_peg: () => peg().image(),
  dig_chest: chest,
  bench: () => bench().image(),
  snowman: () => snowman().image(),
  ...Object.fromEntries(Object.entries(keepsakes).map(([id, draw]) => [`souvenir_${id}`, () => draw().image()])),
};
