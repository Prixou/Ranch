// Les alentours de l'auberge à l'abandon, sculptés en volume : ils tiennent la place exacte de ce que l'on répare ensuite (clôture, portail, lanternes, ponton…).
import { clamp, cover, random, Raster, sheet, valueNoise } from './kit.mjs';
import { BARK, DRY, foliage, LEAF, outline, ramp, TURF } from './art.mjs';
import { blades as sprigs, CREAM, flip, grain, IRON, post, RED, STONE, wood } from './gifts.mjs';
import { snowOn } from './plants.mjs';
import { ball, both, box, carve, castOf, cone, cut, egg, hoop, join, stick, torus, turn } from './solid.mjs';
import { shadeSheet } from './shade.mjs';

/** Vieux bois délavé par la pluie, sa cassure encore claire, et la rouille. */
const GREY = ramp('#2b1f2a #4d3c3e #6e5a52 #907a68 #b09a82 #ccb99e #e6d9c2');
const SPLIT = ramp('#4b2f2a #8a5a3c #b98656 #dcb27c #f0d3a4 #fbebca #fffaf0');
const RUST = ramp('#3a1c1a #653024 #8c4a2c #b0683a #cf8c52 #e6b57e #f6dcb4');
const EARTH = ramp('#24161c #3d2626 #573730 #735040 #916b52 #b08c6c #d2b390');
const MOSS = ramp('#1c3a32 #2b5a38 #417a3c #63983f #8cb84c #b9d66c #e2efa2');
const VIEW = { plunge: 0.56, punch: 0.5 };

/** L'herbe qui a tout envahi : elle jaunit en automne et blanchit l'hiver. */
const blades = (list, colors = TURF) => ({ ...sprigs(list), colors });

/** Le temps a passé : un gris qui s'use, et de la mousse sur les dessus, par plaques. */
const worn = (seed, moss = 0.55) => (x, y, z, n) => (n[1] > 0.45 && valueNoise(x / 5 + seed * 9, z / 5, seed) > moss ? { colors: MOSS, by: valueNoise(x / 2, z / 2, seed + 3) * 0.8 } : grain(x * 0.6, y, z, 3, seed) * 0.9 - 0.2);
const upright = (seed) => (x, y, z, n) => (n[1] > 0.7 && valueNoise(x / 4, z / 4, seed) > 0.3 ? { colors: MOSS, by: 0 } : y < 6 + valueNoise(x / 2, z / 2, seed) * 3 ? { colors: MOSS, by: -0.8 } : post(x, y, z) - 0.2);
/** Une cassure : le bout est clair, et déchiqueté. */
const snapped = (form, at, way, seed = 1) => cut(form, (x, y, z) => way * (at - x) + valueNoise(y / 1.4, z / 1.4, seed) * 2.6);

// ── La clôture ───────────────────────────────────────────────────────────────
const lath = (y, z = 0) => box([0, y, z], [18, 2.9, 1.7], 0.5);
const pale = (h = 31, lean = 0) => turn(box([0, h / 2, 0], [4.6, h / 2, 4.4], 0.9), lean, [0, 1]);
const old = (form, seed, more = {}) => ({ form, colors: GREY, base: 2.4, seam: 1, paint: worn(seed), ...more });
const FENCE = [
  // Il tient encore, sa lisse du bas a lâché d'un côté.
  () => [old(pale(31, 0.03), 1, { paint: upright(1) }), old(lath(24), 2), old(snapped(turn(lath(12), -0.16, [0, 1], [-14, 12, 0]), 9, 1, 3), 3), blades([[-7, 5, -1], [6, 6, 1], [11, 3, 1]])],
  // La lisse du haut est tombée, une pointe à terre.
  () => [old(pale(31, -0.12), 4, { paint: upright(4) }), old(turn(box([0, 13, 4], [17, 2.7, 1.6], 0.5), -0.62, [0, 1], [-8, 14, 4]), 5), old(both(lath(12), (x) => x + 2), 6), blades([[-10, 6, -1], [3, 8, 1], [12, 5, 1]])],
  // Le poteau a cassé net : sa moitié gît dans l'herbe.
  () => [
    old(cut(pale(16, 0.06), (x, y, z) => 13 - y + valueNoise(x / 1.6, z / 1.6, 4) * 4), 7, { paint: (x, y, z, n) => (n[1] > 0.3 ? { colors: SPLIT, by: valueNoise(x, z, 2) } : upright(7)(x, y, z, n)) }),
    old(turn(box([3, 3, 6], [11, 2.8, 3], 0.7), 0.2, [0, 2], [3, 3, 6]), 8),
    blades([[-8, 5, -1], [-3, 8, 0], [12, 8, 1]]),
  ],
  // Presque entière, mangée de mousse.
  () => [old(pale(31), 9, { paint: upright(9) }), old(lath(24), 10, { paint: worn(10, 0.1) }), old(lath(12), 11, { paint: worn(11, 0.25) }), blades([[-6, 6, -1], [8, 5, 1]])],
  // Il ne reste qu'un bout de lisse, et l'herbe.
  () => [old(turn(both(box([0, 2, 5], [12, 1.8, 2.8], 0.5), (x) => x - 9 + valueNoise(x, 3, 1)), -0.26, [0, 2], [0, 0, 5]), 12), blades([[-12, 2, -1], [-6, 9, 0], [2, 1, 1], [8, 8, 0], [13, 3, 1]])],
  () => [old(pale(29, 0.16), 13, { paint: upright(13) }), old(snapped(lath(22), 4, 1, 6), 14), old(snapped(turn(lath(10), 0.1, [0, 1], [14, 10, 0]), -6, -1, 7), 15), blades([[-9, 4, -1], [9, 6, 1]])],
];
const SIDE = 58;
const rail = (h) => box([0, h, -SIDE / 2], [3.4, 2, SIDE / 2 + 4], 0.5);
const brokenRail = (h, from, to) => both(rail(h), (x, y, z) => z - from + valueNoise(x, y, 2) * 2, (x, y, z) => to - z + valueNoise(x, y, 5) * 2);
const FENCE_SIDE = [
  () => [old(pale(31, 0.04), 1, { paint: upright(1) }), old(rail(24), 2, { paint: worn(2, 0.2) }), blades([[-5, 6, -1]])],
  () => [old(pale(31, -0.08), 3, { paint: upright(3) }), old(brokenRail(24, 0, -26), 4), blades([[5, 6, 1], [-4, 8, 0]])],
  () => [old(cut(pale(18, 0.1), (x, y, z) => 15 - y + valueNoise(x / 1.6, z / 1.6, 3) * 4), 5, { paint: (x, y, z, n) => (n[1] > 0.3 ? { colors: SPLIT, by: valueNoise(x, z, 2) } : upright(5)(x, y, z, n)) }), blades([[-4, 7, -1], [4, 9, 1], [0, 12, 0]])],
  () => [old(pale(30, 0.13), 6, { paint: upright(6) }), old(brokenRail(24, -34, -SIDE), 7), old(turn(box([0, 2, -14], [2.6, 1.6, 15], 0.5), 0.1, [0, 2], [0, 0, -14]), 8), blades([[-5, 5, -1]])],
];
const corner = () => [old(pale(33, -0.05), 2, { paint: upright(2) }), blades([[-5, 6, -1], [5, 6, 1]])];

// ── Le portail : dégondé, il pend au fond, et ne ferme plus rien ─────────────
const gate = () => {
  // Le battant, à plat dans son propre plan, puis rabattu vers le fond et affaissé.
  const leaf = join(...[9, 19, 29].map((y, i) => (i === 1 ? both(box([32, y, 0], [32, 2.9, 1.6], 0.5), (x) => x - 40) : box([32, y, 0], [32, 2.9, 1.6], 0.5))), ...[4, 34, 60].map((x) => box([x, 18, 0.4], [3.6, 17, 2.2], 0.7)));
  const hung = turn(turn(leaf, 0.13, [0, 1], [0, 34, 0]), 1.22, [2, 0], [0, 0, 0]);
  const place = (x, y, z) => hung(x + 37, y, z + 3);
  return [
    old((x, y, z) => turn(box([-43.5, 23, 0], [6.4, 23, 5.6], 1), 0.05, [0, 1], [-43.5, 0, 0])(x, y, z), 3, { paint: upright(3) }),
    old((x, y, z) => turn(box([43.5, 22, 0], [6.4, 22, 5.6], 1), -0.11, [0, 1], [43.5, 0, 0])(x, y, z), 5, { paint: upright(5) }),
    old(place, 7, { base: 2.7 }),
    // Un gond arraché, et une planche tombée au pied du poteau.
    { form: join(box([36.6, 32, 3], [1.4, 1.6, 2.4], 0.4), stick([35, 32, 5], [33, 27, 6], 0.9)), colors: RUST, base: 2.6, seam: 1 },
    old(turn(box([31, 2, 7], [13, 1.8, 2.8], 0.5), 0.3, [0, 2], [31, 0, 7]), 9),
    blades([[-46, 7, -1], [-36, 6, 1], [36, 4, -1], [46, 7, 1], [24, 10, 0]]),
  ];
};

// ── Le panneau : il penche, une planche ne tient plus que par un clou ────────
const HEART = (x, y) => (x / 5) ** 2 + ((y - Math.abs(x) * 0.62) / 5) ** 2 < 1;
const sign = () => {
  const lean = (one) => turn(one, -0.11, [0, 1]);
  return [
    old(lean(box([0, 15, -1], [2.6, 15, 2.4], 0.7)), 1, { paint: upright(1) }),
    old(lean(join(box([0, 33.6, 2], [18, 3.4, 2], 0.7), both(box([0.6, 18.6, 2], [18, 3.3, 2], 0.7), (x) => x - 8 + valueNoise(x, 2, 2)))), 2, { paint: (x, y, z, n) => (n[2] > 0.6 && HEART(x * 0.72, (y - 24.6) * 0.8) && valueNoise(x / 2, y / 2, 3) > -0.2 ? { colors: RED, by: -0.6 } : worn(2)(x, y, z, n)) }),
    old(lean(turn(box([-0.8, 26, 3], [19, 3.4, 2], 0.7), 0.3, [0, 1], [14, 26, 3])), 3, { paint: (x, y, z, n) => (n[2] > 0.6 && Math.hypot(x + 1, y - 24) < 4 ? { colors: RED, by: -0.6 } : worn(3)(x, y, z, n)) }),
    blades([[-6, 3, -1], [6, 4, 1], [-1, 8, 0]]),
  ];
};

// ── La lanterne : son poteau penche, le verre est cassé, le lierre monte ─────
const lantern = (i) => {
  const way = i ? -1 : 1;
  const lean = (one) => turn(one, 0.15 * way, [0, 1]);
  const arm = 21;
  const hung = [arm - 1.5, 37, 0];
  const ivy = Array.from({ length: 13 }, (_, k) => { const a = k * 1.9; return egg([Math.cos(a) * 4.4, 5 + k * 3.1, 1 + Math.sin(a) * 3.6], [2.9 - k * 0.07, 2.2, 2.4]); });
  return [
    { form: cut(cone([0, 0, 0], 5, 11.4, 10), box([8, 4, 7], [4, 4, 4])), colors: STONE, base: 2.5, paint: (x, y, z, n) => (n[1] > 0.6 && valueNoise(x / 3, z / 3, 5) > 0.15 ? { colors: MOSS, by: 0 } : Math.floor((Math.atan2(z, x) + 9) * 1.7) % 2 ? 0.4 : -0.4) },
    old(lean(box([0, 32, 0], [3.4, 31, 3.2], 0.7)), 3, { paint: upright(3) }),
    { form: lean(join(...[22, 52].map((y) => box([0, y, 0], [4.2, 1.7, 4], 0.4)))), colors: RUST, base: 2.6, seam: 1 },
    // La potence s'est affaissée, et la lanterne ne tient plus que par une chaîne.
    { form: lean(join(stick([3, 58, 0], [arm, 52, 0], 1.7, 1.4), stick([3, 47, 0], [12, 54, 0], 1.1))), colors: RUST, base: 2.4, seam: 1 },
    { form: lean(turn(join(stick([arm - 1, 52, 0], [arm - 1.5, 45, 0], 0.8), cone([hung[0], 41, 0], 4.6, 7.4, 1.4), box([hung[0], 26.4, 0], [5.4, 1.4, 5.4], 0.5), ...[[-4.6, 3], [4.6, 3], [0, -5]].map(([x, z]) => stick([hung[0] + x * 0.9, 27, z], [hung[0] + x * 1.2, 42, z], 0.9))), 0.12, [0, 1], [arm, 52, 0])), colors: IRON, base: 2.6, seam: 1, paint: (x, y, z) => (valueNoise(x / 2.4, y / 2.4 + z, 4) > 0.2 ? { colors: RUST, by: 0 } : 0) },
    { form: lean(turn(cut(cone([hung[0], 27, 0], 14, 4.4, 5.6), cone([hung[0], 29, 0], 14, 3.4, 4.6), (x, y, z) => 33 + valueNoise(x / 1.8, z / 1.8, 6) * 7 - y - (z > 0 ? 0 : 6)), 0.12, [0, 1], [arm, 52, 0])), colors: ramp('#26323f #3f5663 #5f7f88 #8aa9a8 #b6cfc6 #dcebe0 #ffffff'), base: 2.6, seam: 0.8 },
    { form: lean(join(...ivy)), colors: TURF, base: 2.5, seam: 0.8, soft: false, paint: (x, y, z) => valueNoise(x / 1.6, y / 1.6 + z, 8) * 1.1 },
    blades([[-9, 5, -1], [8, 8, 1], [2, 12, 0]]),
  ];
};

// ── Le tonneau de fleurs : couché, sa terre renversée ────────────────────────
const barrel = () => {
  const roll = (one) => turn(turn(one, 1.32, [1, 0], [0, 9, 0]), 0.42, [0, 2], [0, 9, 0]);
  const body = (x, y, z) => { const t = (y + 1) / 10.5; return Math.max(Math.hypot(x, z) - 8.4 - (1 - t * t) * 2.2, Math.abs(y + 1) - 10.5) * 0.9; };
  const up = (form) => roll((x, y, z) => form(x, y - 9, z));
  const stave = (x, y, z) => (Math.abs((((Math.atan2(z, x) / Math.PI) * 6 + 12.5) % 1) - 0.5) > 0.4 ? -1.7 : 0.2);
  return [
    { form: up(cut(body, (x, y, z) => Math.max(Math.hypot(x, z) - 7.2, 2 - y), box([7, 8, 6], [3, 6, 3]))), colors: GREY, base: 2.5, paint: (x, y, z) => grain(x, y, z, 2.6, 5) * 0.9 },
    { form: up((x, y, z) => Math.max(body(x, y, z) - 0.8, Math.min(Math.abs(y - 5), Math.abs(y + 7)) - 1.1)), colors: RUST, base: 2.6, seam: 1 },
    { form: (x, y, z) => egg([15, 0, 5], [12, 5, 8])(x, y, z) - valueNoise(x / 3, z / 3, 4) * 0.9, colors: EARTH, base: 2.4, seam: 1, paint: (x, y, z) => valueNoise(x / 1.6, z / 1.6, 7) * 1.2 },
    { form: join(stick([14, 3, 5], [21, 9, 3], 0.9, 0.5), stick([18, 6.4, 4], [18, 12, 4], 0.7, 0.4), stick([10, 4, 8], [12, 11, 11], 0.9, 0.4), stick([20, 2, 8], [27, 5, 10], 0.8, 0.4)), colors: BARK, base: 2.6, seam: 0.8 },
    { form: join(egg([21.6, 9.6, 3], [2.4, 1.4, 1.6]), egg([12, 11.6, 11], [2, 1.5, 1.6]), egg([27.4, 5.4, 10], [2.3, 1.2, 1.6])), colors: ramp('#4a3a2a #6f5a2f #8f7a3a #ab9a48 #c5b75e #dccf80 #efe6a8'), base: 2.7, seam: 0.8 },
    blades([[-12, 6, -1], [4, 14, 1], [-6, 10, 0]]),
  ];
};

// ── Le ponton : des planches manquent, le bout s'enfonce dans l'eau ──────────
const dock = () => {
  const next = random(12);
  const [front, back] = [-6, -132];
  const parts = [];
  const sink = (z) => { const t = clamp((z + 62) / 56, 0, 1); return 13 - t * t * 15; };
  // Deux longerons, qui plongent.
  for (const x of [-17, 17]) parts.push(old(join(...Array.from({ length: 6 }, (_, i) => { const [a, b] = [back + i * 21, back + (i + 1) * 21]; return stick([x, sink(a) - 4, a], [x + (i > 3 ? x * 0.05 * (i - 3) : 0), sink(b) - 4, b], 2.4); })), 3));
  for (let z = back + 5, i = 0; z < front; z += 12.4, i++) {
    if ([2, 5, 8].includes(i)) continue;
    const isBroken = i === 3 || i === 6;
    const lean = (next() - 0.5) * 0.14 + (i > 6 ? 0.14 : 0);
    const own = turn(box([0, sink(z), z], [23.5, 1.7, 5.4], 0.5), lean, [0, 1], [i > 6 ? 14 : 0, sink(z), z]);
    parts.push(old(isBroken ? snapped(turn(own, 0.05, [0, 2], [0, 0, z]), i === 3 ? 4 : -3, i === 3 ? 1 : -1, i) : own, i + 4, { paint: worn(i + 4, 0.42) }));
  }
  // Les pieux : ceux du bord droits, ceux du bout de travers.
  const pile = (x, z, h, lean) => turn(cone([x, 0, z], h, 4.4, 3.9), lean, [0, 1], [x, 0, z]);
  parts.push(old(join(pile(-22, back, 17, 0), pile(22, back, 16, 0.04)), 20, { paint: upright(20) }));
  parts.push(old(join(pile(-21, front + 2, 25, 0.24), pile(21, front, 13, -0.1)), 21, { paint: (x, y, z, n) => (n[1] > 0.6 ? { colors: MOSS, by: 0.4 } : post(x, y, z) - (y < 5 ? 1.4 : 0.2)) }));
  parts.push({ form: join(torus([-21, 0.2, front + 2], 7, 0.5), torus([21, 0.2, front], 7, 0.5)), colors: CREAM, base: 5, soft: true });
  parts.push(blades([[-27, back + 6, -1], [27, back + 5, 1], [12, back - 3, 0]]));
  return parts;
};

// ── Les ronces : de longues tiges qui s'arquent, sur un fouillis sombre ──────
const THORN = ramp('#1b2a30 #27443a #37603f #4f7f45 #729f4c #9fc05c #d6e08c');
const CANE = ramp('#2a1524 #45202e #63303a #834a45 #a56b55 #c9977a #ecd0b0');
const BERRY = ramp('#1d1030 #38194c #5b2a6c #83468f #b37abc #e2bde4 #ffffff');
const HEAPS = [[[20, 35, 14, 10], [47, 35, 14, 10], [33, 28, 15, 11], [33, 39, 19, 8]], [[24, 32, 17, 12], [45, 37, 13, 8], [14, 40, 9, 6], [33, 40, 16, 7]], [[38, 30, 17, 13], [19, 37, 13, 8], [52, 38, 11, 7], [33, 40, 17, 7]]];
/** Une tige : elle jaillit du fouillis, s'arque, et vient piquer le sol plus loin. */
const canes = (column) => {
  const next = random(17 + column * 5);
  return Array.from({ length: 8 }, (_, i) => {
    const way = i % 2 ? -1 : 1;
    const [x, z] = [-22 + i * 6.2 + next() * 4, (next() - 0.3) * 10];
    const [reach, top] = [10 + next() * 17, 13 + next() * 14];
    const to = clamp(x + way * reach, -30, 30);
    return (t) => [x + (to - x) * t, 5 + Math.sin(0.35 + t * 2.75) * top - 6 * t, z + t * 5];
  });
};
const bramble = (G, isBare = false) => sheet(68, 52, 3, 1, (image, column) => {
  const mound = isBare ? HEAPS[column].map(([x, y, rx, ry]) => [x, y + 4, rx * 0.8, ry * 0.6]) : HEAPS[column];
  foliage(image, mound, G, 5 + column, { gap: 3, contrast: 1.2 });
  outline(image, G[0]);
  const all = canes(column);
  const along = (at, from, to, r) => Array.from({ length: 9 }, (_, k) => stick(at(from + ((to - from) * k) / 9), at(from + ((to - from) * (k + 1)) / 9), r));
  const leaves = all.flatMap((at) => [0.3, 0.5, 0.72, 0.9].map((t, k) => { const [x, y, z] = at(t); return egg([x + (k % 2 ? 1.6 : -1.6), y + (k % 2 ? 1.8 : -1.4), z + 1], [2.5, 1.6, 1.8]); }));
  const fruits = all.slice(0, 4).flatMap((at) => { const [x, y, z] = at(0.62); return [ball([x, y - 2.6, z + 1.5], 1.7), ball([x + 2.4, y - 3.6, z + 1.5], 1.5)]; });
  image.blit(carve(68, 52, [
    { form: join(...all.flatMap((at) => along(at, 0, 1, 0.5))), colors: CANE, base: 3.4, seam: 2 },
    { form: join(...all.flatMap((at) => [0.2, 0.42, 0.6, 0.82].map((t) => { const [x, y, z] = at(t); return stick([x, y, z], [x + 0.6, y + 2.6, z], 0.6, 0.2); }))), colors: CANE, base: 4, seam: 9 },
    ...(isBare ? [] : [{ form: join(...leaves), colors: G, base: 3, seam: 1 }, { form: join(...fruits), colors: BERRY, base: 2.4, seam: 0.8 }]),
  ], { foot: 44, plunge: 0.5, ink: isBare ? CANE[0] : G[0] }));
});
const heap = (column) => [[[20, 13, 9], [46, 14, 10], [33, 15, 14]], [[24, 16, 14], [48, 12, 7]], [[36, 16, 15], [17, 11, 7], [53, 10, 6]]][column].map(([x, r, h]) => ({ form: egg([x - 34, h * 0.45, 0], [r, h * 0.9, r * 0.7]) }));

// ── Les arbres fatigués : presque plus de feuilles, des branches nues ────────
const OLD_BARK = ramp('#2a1b28 #48323a #69504c #8b7061 #ad937c #cdb79c');
/** Des branches qui se divisent, de plus en plus fines. */
const boughs = (seed) => {
  const next = random(seed);
  const [limbs, tips] = [[], []];
  const grow = (from, angle, tilt, long, thick, rank) => {
    const to = [from[0] + Math.sin(angle) * long, from[1] + Math.cos(angle) * long, from[2] + tilt * long];
    limbs.push(stick(from, to, thick, thick * 0.64));
    if (rank === 0) return void tips.push(to);
    const count = rank > 3 ? 3 : 2;
    for (let i = 0; i < count; i++) grow(to, angle * 0.7 + (i - (count - 1) / 2) * (0.92 - rank * 0.06) + (next() - 0.5) * 0.36, tilt * 0.5 + (next() - 0.5) * 0.7, long * (0.62 + next() * 0.16), thick * 0.6, rank - 1);
  };
  grow([0, 0, 0], (next() - 0.5) * 0.12, 0, 40, 6.8, 4);
  // Tout tient dans l'image : l'arbre se resserre autour de son tronc.
  const half = Math.max(...tips.map(([x]) => Math.abs(x)));
  const [slim, tall] = [Math.max(1, half / 36), Math.max(1, Math.max(...tips.map(([, y]) => y)) / 104)];
  const fit = (one) => (x, y, z) => one(x * slim, y * tall, z * slim) / Math.max(slim, tall);
  return { limbs: limbs.map(fit), tips: tips.map(([x, y, z]) => [x / slim, y / tall, z / slim]) };
};
const roots = join(...[[-15, 5], [-7, 10], [8, 10], [16, 4], [0, 12]].map(([x, z]) => stick([x * 0.2, 7, z * 0.2], [x, 0.4, z], 4.4, 1.5)));
const trunk = (seed, grass = TURF) => {
  const { limbs } = boughs(seed);
  return [
    { form: (x, y, z) => join(roots, ...limbs)(x, y, z) + valueNoise(x / 2, y / 7 + z, seed) * 0.35, colors: OLD_BARK, base: 2.6, paint: (x, y, z, n) => (n[1] > 0.2 && y < 34 && valueNoise(x / 4, y / 5 + z / 4, seed + 2) > 0.35 ? { colors: MOSS, by: -0.2 } : valueNoise((x + z * 0.6) / 1.7, y / 8, 4) * 1.1) },
    blades([[-16, 9, -1], [13, 12, 1], [-3, 15, 0]], grass),
  ];
};
const TREE = { width: 92, height: 122, foot: 114 };
const SEEDS = [4, 9, 17, 26];
const tree = (G, count = 5, grass = TURF) => sheet(TREE.width, TREE.height, SEEDS.length, 1, (image, column) => {
  const seed = SEEDS[column];
  const own = carve(TREE.width, TREE.height, trunk(seed, grass), { foot: TREE.foot, reach: 160, plunge: 0.42, punch: 0.4 });
  image.blit(own);
  if (!G) return;
  // Quelques bouquets s'accrochent encore au bout des branches.
  const next = random(seed + 3);
  const spots = [...boughs(seed).tips].sort(() => next() - 0.5).slice(0, count);
  for (const [i, [x, y, z]] of spots.entries()) {
    const tuft = new Raster(TREE.width, TREE.height);
    const [cx, cy] = [46 + clamp(x, -33, 29), TREE.foot - y * Math.cos(0.42) + z * Math.sin(0.42)];
    foliage(tuft, [[cx, cy, 7 + next() * 3, 5 + next() * 2], [cx + 5, cy + 3, 5, 4]], G, seed + i, { gap: 2.7 });
    image.blit(outline(tuft, G[0]));
  }
});

// ── La mare envahie : des lentilles d'eau, serrées comme un tapis ────────────
const DUCKWEED = ramp('#1d4f4a #2f7440 #4d9640 #78b545 #a9d158 #d7ea86');
const weeds = (G = DUCKWEED) => sheet(58, 34, 3, 1, (image, column) => {
  const seed = 5 + column * 6;
  const [rx, ry] = [[26, 13], [22, 14], [27, 10]][column];
  const depth = (x, y) => 1 - ((x - 29) / rx) ** 2 - ((y - 17) / ry) ** 2 + valueNoise(x / 6, y / 4, seed) * 0.55 + valueNoise(x / 2.2, y / 1.8, seed + 2) * 0.3;
  cover(image, 0, 0, 58, 34, (x, y) => {
    const d = depth(x, y);
    if (d < 0) return valueNoise(x, y, seed + 5) > 0.66 && d > -0.35 ? G[3] : null;
    if (depth(x, y + 1) < 0) return G[0];
    if (depth(x, y + 2) < 0) return G[1];
    // Des feuilles rondes de deux pixels, en quinconce.
    const [u, v] = [(x + (Math.floor(y / 2) % 2)) % 3, y % 2];
    const tone = 3 + valueNoise(x / 7, y / 5, seed + 9) * 1.4 + (depth(x, y - 2) < 0 ? 1 : 0);
    return G[clamp(Math.round(u === 2 ? tone - 1.4 : v === 0 ? tone + 0.5 : tone - 0.3), 1, 5)];
  });
});

const dryGreen = ramp('#2f3a2a #4d5a30 #6d7a38 #8f9a45 #b0b65a #d0d07a #ecebae');
/** Ce qui se décrit en volumes ; `cell` : la même taille d'image que la version neuve, pour que tout se raccorde. */
export const RUINS = [
  { id: 'fence_old', parts: (i) => FENCE[i](), frames: FENCE.length, stages: true, turf: true, snow: 2, cell: { width: 32, height: 44, foot: 38 }, view: VIEW },
  { id: 'fence_side_old', parts: (i) => FENCE_SIDE[i](), frames: FENCE_SIDE.length, stages: true, turf: true, snow: 1, cell: { width: 24, height: 68, foot: 60 }, girth: 66, view: VIEW },
  { id: 'fence_post_old', parts: corner, turf: true, snow: 2, view: VIEW },
  { id: 'gate_old', parts: gate, turf: true, snow: 2, cell: { width: 104, height: 98, foot: 91 }, girth: 74, view: VIEW },
  { id: 'sign_old', parts: sign, turf: true, snow: 3, view: VIEW },
  { id: 'lantern_old', parts: lantern, frames: 2, stages: true, turf: true, snow: 1, view: VIEW },
  { id: 'planter_old', parts: barrel, turf: true, snow: 2, view: VIEW },
  { id: 'dock_old', trodden: true, parts: dock, turf: true, girth: 140, cell: { width: 72, height: 104, foot: 88 }, view: VIEW },
];
/** Ce qui se peint : le feuillage et l'eau. */
export const OVERGROWN = { brambles: () => bramble(THORN), tree_bare: () => tree(dryGreen), pond_weed: () => weeds() };
export const OVERGROWN_SEASONS = {
  brambles_autumn: () => bramble(ramp('#33202a #59303a #84433a #ad6440 #cf8d4c #e7b768 #f8e2a4')),
  brambles_winter: () => snowOn(bramble(ramp('#39465f #5a6d88 #8198b2 #aac0d3 #cfdfeb #ecf4fa #ffffff'), true), 2),
  tree_bare_spring: () => tree(ramp('#3a4a2e #5a7034 #7d9540 #a2b752 #c4d272 #e0e79b #f6f7cc'), 6),
  tree_bare_autumn: () => tree(LEAF.autumn, 4, DRY),
  tree_bare_winter: () => snowOn(tree(null, 0, LEAF.snow), 2),
  pond_weed_autumn: () => weeds(ramp('#3d4a3a #66683a #8a8440 #ab9f4a #cbbd62 #e8dd94')),
  pond_weed_winter: () => weeds(ramp('#7fa3c4 #a3c1da #c1d7e8 #d9e7f2 #ecf4fa #ffffff')),
};
export const OVERGROWN_SHADOWS = {
  brambles: () => shadeSheet([0, 1, 2].map((column) => castOf(heap(column), { foot: 8, wide: 40, tall: 34, deep: 22, plunge: VIEW.plunge }).soften(1))),
  tree_bare: () => shadeSheet(SEEDS.map((seed) => castOf(trunk(seed).slice(0, 1), { foot: 8, wide: 62, tall: 120, deep: 60, step: 1.5, plunge: 0.42 }).soften(1))),
};
