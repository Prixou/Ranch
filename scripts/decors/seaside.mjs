// La plage et son récif, sculptés en volume : coraux, bénitier, bouées, seau, chaise du maître-nageur, torche et épave.
import { clamp, cover, lerp, random, sheet, TAU, valueNoise } from './kit.mjs';
import { LEAF, ramp } from './art.mjs';
import { snowOn } from './plants.mjs';
import { ball, both, box, carve, castOf, cone, cut, egg, hoop, join, stick, torus, turn } from './solid.mjs';

const CORAL = ramp('#5a1c2e #97303c #cf4a48 #ec6e5e #fb9c84 #ffc7b0 #ffe6d6');
const VIOLET = ramp('#33205a #5a3a92 #8459c0 #a982de #cbb0f0 #e8daf9 #fbf5ff');
const PINK = ramp('#5a1840 #96285e #cf4480 #ee6f9e #ffa3bf #ffd3de #fff1f4');
const GOLD = ramp('#5e3a1c #a86c22 #dd9c2c #f7c545 #fde07a #fff3b8 #fffbe6');
const GREEN = ramp('#143f3e #1f6b50 #35975b #5bbd6c #93db8d #ccf2bd #f0fde4');
const BLUE = ramp('#1d2b5e #2f4f96 #4279c4 #63a2e2 #94c8f3 #c8e6fb #f3fbff');
const CREAM = ramp('#6f5058 #a98d80 #d3b99f #ecd9ba #f9eed6 #fffaf0 #ffffff');
const ROCK = ramp('#2d2842 #4b4866 #65637f #8a89a2 #b2b3c2 #d6d9dc #f4f5f0');
const HULL = ramp('#2b1a24 #4d2f30 #6f4639 #8f6144 #ad7f57 #c9a172 #e3c698');
const PALE = ramp('#4a3038 #7f5f55 #a98a70 #c9ad8a #e1caa4 #f3e3c4 #fff7e4');
const IRON = ramp('#17131f #2c2838 #474357 #6b6880 #9a99ad #cfd0d9');
const SANDY = ramp('#c08f50 #d6a864 #e7bf7f #f2d294 #f7dfa8 #fcebc0 #fff4d6');
const SNOWY = ramp('#8f9cc0 #a9b5d2 #c6cfe0 #d9e1ec #e8eef6 #f7fafd #ffffff');
const grain = (x, y, z, size, seed = 1) => valueNoise((x + z * 0.6) / size, (y - z * 0.4) / size, seed);
/** Un petit tas de sable au pied, qui se fond dans la plage. */
const heap = (x, z, rx, ry, rz, colors) => ({ form: egg([x, -0.4, z], [rx, ry, rz]), colors, soft: true, base: 2.6, spread: 0.6, paint: (px, py, pz) => grain(px, py, pz, 3, 4) * 0.7 });

// ── Les coraux ───────────────────────────────────────────────────────────────
/** Une branche qui fourche en tous sens, jusqu'à ses bouts clairs. */
const branches = (seeds, { length = 11, r = 3.2, depth = 2, seed = 1, lie = 1 } = {}) => {
  const next = random(seed);
  const [arms, tips] = [[], []];
  const grow = (from, a, tilt, long, r0, left) => {
    const to = [from[0] + Math.cos(a) * Math.sin(tilt) * long, from[1] + Math.cos(tilt) * long * lie, from[2] + Math.sin(a) * Math.sin(tilt) * long];
    arms.push(stick(from, to, r0, r0 * 0.82));
    if (left === 0) return tips.push(to);
    const count = left > 1 ? 3 : 2;
    const first = next() * TAU;
    for (let i = 0; i < count; i++) grow(to, first + (i / count) * TAU + next() * 0.5, clamp(tilt * 0.75 + 0.28 + next() * 0.32, 0.15, 1.25), long * (0.66 + next() * 0.16), r0 * 0.8, left - 1);
  };
  for (const [x, z, a, tilt] of seeds) grow([x, 0, z], a, tilt, length, r, depth);
  return { arms, tips };
};
const staghorn = (colors) => {
  const { arms, tips } = branches([[-7, 2, 3.3, 0.42], [7, 1, 0.2, 0.46], [0, -4, 4.7, 0.1], [1, 5, 1.5, 0.55]], { length: 13, r: 3.7, seed: 5 });
  const near = (x, y, z) => Math.min(...tips.map(([a, b, c]) => Math.hypot(x - a, y - b, z - c)));
  return [
    { form: join(...arms), colors, base: 2.2, paint: (x, y, z) => (near(x, y, z) < 3.8 ? 1.5 : 0) + (grain(x, y, z, 1.6, 2) > 0.5 ? 0.7 : 0) - (y < 6 ? 0.7 : 0) },
    { form: join(egg([-3, 0, 1], [13, 4.6, 9]), egg([9, 0, 3], [7, 3.6, 6])), colors: ROCK, base: 3, paint: (x, y, z) => grain(x, y, z, 3, 7) },
  ];
};
/** Gorgone : un éventail de rameaux dans un même plan, un peu creusé, vu de biais. */
const fanTree = (at, high, seed, yaw) => {
  const next = random(seed);
  const [twigs, trunk] = [[], []];
  const lift = ([u, v]) => [at[0] + Math.cos(yaw) * u, v, at[1] + Math.sin(yaw) * u + (u * u) / 90];
  const grow = (from, a, long, r, left) => {
    const to = [from[0] + Math.sin(a) * long, from[1] + Math.cos(a) * long];
    (left > 2 ? trunk : twigs).push(stick(lift(from), lift(to), r, r * 0.8));
    if (left === 0) return;
    for (const way of [-1, 1]) grow(to, a + way * (0.24 + next() * 0.2), long * (0.76 + next() * 0.12), Math.max(0.75, r * 0.72), left - 1);
  };
  for (const a of [-0.62, 0, 0.6]) grow([0, 0], a, high * 0.29, 1.9, 4);
  return [...trunk, ...twigs];
};
const gorgone = (colors) => [
  { form: join(...fanTree([-1, 0], 40, 3, 0.28)), colors, base: 2.5, paint: (x, y) => (y > 26 ? 1 : y < 9 ? -0.9 : 0) },
  { form: join(...fanTree([10, 7], 22, 8, -0.5)), colors, base: 2.7, paint: (x, y) => (y > 13 ? 1 : 0) },
  { form: join(egg([-2, 0, 1], [10, 4.4, 7]), egg([10, 0, 7], [6, 3, 5])), colors: ROCK, base: 3, paint: (x, y, z) => grain(x, y, z, 3, 7) },
];
/** Corail cerveau : des dômes aux sillons profonds. */
const brain = (colors) => {
  const maze = (x, y, z) => { const [a, b, c] = [x * 0.5 + 1, y * 0.5, z * 0.5]; return Math.abs(Math.sin(a) * Math.cos(b) + Math.sin(b) * Math.cos(c) + Math.sin(c) * Math.cos(a)) * 1.3; };
  const dome = (at, size) => { const own = egg(at, size); return (x, y, z) => own(x, y, z) + (maze(x, y, z) < 0.42 ? 0.7 : 0); };
  return [
    { form: dome([-5, 5, -2], [17, 17, 14]), colors, base: 2.3, paint: (x, y, z) => (maze(x, y, z) < 0.42 ? -1.9 : maze(x, y, z) > 1.25 ? 0.5 : -0.2) },
    { form: dome([13, 3, 6], [8.5, 8.5, 7.5]), colors, base: 2.5, paint: (x, y, z) => (maze(x, y, z) < 0.42 ? -1.5 : 0.2) },
    { form: join(egg([-14, 0, 8], [6, 3.6, 5]), egg([3, 0, 9], [5, 3, 4])), colors: ROCK, base: 3, paint: (x, y, z) => grain(x, y, z, 3, 7) },
  ];
};
const CORALS = { coral_red: staghorn(CORAL), coral_violet: staghorn(VIOLET), coral_fan: gorgone(PINK), coral_fan_gold: gorgone(GOLD), coral_brain: brain(GREEN) };
const CORAL_SIZE = { coral_fan: [72, 56, 48], coral_fan_gold: [72, 56, 48], coral_brain: [56, 44, 35] };
const coral = (id) => () => { const [w, h, foot] = CORAL_SIZE[id] ?? [58, 56, 46]; return carve(w, h, CORALS[id], { foot }); };
/** Une branche rejetée par la vague, couchée sur le sable. */
export const strandedCoral = () => {
  const { arms, tips } = branches([[-3, 0, 3.2, 1.15], [3, 1, 0.1, 1.1], [0, 3, 1.4, 1.2], [0, -3, 4.6, 0.8]], { length: 9.5, r: 2.4, seed: 14, lie: 0.75 });
  const near = (x, y, z) => Math.min(...tips.map(([a, b, c]) => Math.hypot(x - a, y - b, z - c)));
  return carve(50, 32, [{ form: join(...arms), colors: CORAL, base: 2.1, paint: (x, y, z) => (near(x, y, z) < 2.6 ? 1.6 : 0) }], { cx: 25, foot: 19 });
};

// ── Le grand bénitier ────────────────────────────────────────────────────────
const clamParts = () => {
  const angle = (x, z) => Math.atan2(x, z + 15);
  const wave = (x, z) => Math.cos(angle(x, z) * 7.2);
  /** Une valve : une coque côtelée, dont le bord ondule. */
  const valve = (thick) => (x, y, z) => {
    const rib = 1 + wave(x, z) * 0.055;
    const k = Math.hypot(x / (30 * rib), (y - 17) / 17, z / (18 * rib));
    const shell = Math.abs(k - 0.95) * 17 - thick;
    return Math.max(shell, y - 15 - wave(x, z) * 2.6) * 0.62;
  };
  const lower = valve(1.5);
  const upper = turn((x, y, z) => lower(x, 31 - y, z), -0.98, [1, 2], [0, 15, -17]);
  const growth = (x, y, z) => (Math.abs(((Math.hypot(x / 1.6, y - 16, z) * 0.36) % 1) - 0.5) < 0.12 ? -0.9 : 0) + wave(x, z) * 0.7;
  return [
    { form: lower, colors: CREAM, base: 2.2, paint: (x, y, z) => growth(x, y, z) - (y < 5 ? 0.8 : 0) },
    { form: upper, colors: CREAM, base: 2.4, paint: (x, y, z, n) => (n[2] > 0.2 && y < 40 ? { colors: ramp('#6f5a92 #9a86bd #c3b2dc #dfd2ee #f2eafa #ffffff'), by: 0.4 + wave(x, z) * 0.4 } : wave(x, z) * 0.7) },
    // Le manteau : un ourlet charnu qui suit le bord, moucheté de bleu.
    { form: (x, y, z) => { const k = Math.hypot(x / 27, z / 15.6); return Math.max(Math.abs(y - 13.5 - wave(x, z) * 2.3 * k * k) - 2.2 + (k < 0.5 ? 1.6 : 0), (k - 1) * 14) * 0.6; }, colors: VIOLET, base: 2.1, paint: (x, y, z) => { const k = Math.hypot(x / 27, z / 15.6); return k > 0.84 ? 1.1 : grain(x, z * 1.6, 0, 2.4, 3) > 0.42 ? { colors: BLUE, by: 1.2 } : k < 0.55 ? -0.7 : 0; } },
    { form: ball([0, 20.5, 3], 7.2), colors: ramp('#7d6aa8 #a893cc #c9bfe6 #eadcf6 #fdf3fb #ffffff #ffffff'), base: 2.5, seam: 1.2, paint: (x, y, z) => (Math.hypot(x + 2.6, y - 24.2, z - 7.4) < 2.6 ? '#ffffff' : x > 2 && y < 19 ? { colors: PINK, by: 1.6 } : 0) },
  ];
};
const clam = () => carve(72, 66, clamParts(), { foot: 54 });

// ── Les bouées ───────────────────────────────────────────────────────────────
/** L'eau autour d'un flotteur : une ombre bleue, et une ride claire qui s'éloigne. */
const ripple = (image, cx, cy, rx, ry, frame, count) => {
  image.ellipse(cx, cy, rx * 0.98, ry * 0.98, [36, 110, 180, 130]);
  for (const own of [frame / count, (frame / count + 0.5) % 1]) {
    const grow = 0.94 + own * 0.3;
    cover(image, 0, 0, image.width, image.height, (x, y) => {
      const d = Math.hypot((x + 0.5 - cx) / (rx * grow), (y + 0.5 - cy) / (ry * grow));
      return Math.abs(d - 1) < 0.045 && valueNoise(x / 5, y / 3, 3 + frame) > own - 0.75 ? [255, 255, 255, Math.round(210 * (1 - own))] : null;
    });
  }
};
const WEDGE = (x, z, turnBy = 0.39) => Math.floor((Math.atan2(z, x) + Math.PI + turnBy) / (Math.PI / 4)) % 2;
const RING = [70, 48];
const RING_FRAMES = 4;
/** La bouée tangue un peu : son avant monte quand son arrière descend. */
const lull = (frame, count) => Math.sin((frame / count) * TAU);
const lifebuoy = () => [
  { form: (x, y, z) => torus([0, 3, 0], 18, 7.4)(x, (y - 3) * 1.12 + 3, z), colors: CORAL, base: 2.4, paint: (x, y, z) => (WEDGE(x, z) ? { colors: CREAM, by: 0.4 } : 0) },
  // La corde, tendue d'une attache à l'autre.
  { form: (x, y, z) => { const a = Math.atan2(z, x); const slack = Math.abs(Math.sin(a * 2 + 0.78)); return Math.hypot(Math.hypot(x, z) - 25.4 - slack * 2.6, y - 4.6 + slack * 1.4) - 1; }, colors: GOLD, base: 2.4, seam: 1, paint: (x, y, z) => (Math.floor((Math.atan2(z, x) * 26) + 80) % 2 ? -0.9 : 0.4) },
];
const lapras = () => [
  { form: (x, y, z) => torus([0, 3, 0], 18, 7.4)(x, (y - 3) * 1.12 + 3, z), colors: BLUE, base: 2.4, paint: (x, y, z) => { const a = Math.atan2(z, x); const spot = [0.5, 1.45, 2.4, 3.5, 4.6].some((at) => Math.hypot(((a + TAU - at + Math.PI) % TAU) - Math.PI, (Math.hypot(x, z) - 19) / 26) < 0.15); return spot && y > 6 ? -1.5 : y < 3.4 ? { colors: CREAM, by: 0.2 } : 0; } },
  { form: join(stick([18, 6, 2], [24, 17, 3], 5.6, 4.2), stick([24, 17, 3], [22.5, 25, 4], 4.2, 4), egg([20.6, 29, 5], [7, 5.4, 5.2]), egg([15.4, 27.6, 6.4], [4, 3.2, 3.6])), colors: BLUE, base: 2.6, paint: (x, y, z) => (Math.hypot(x - 17.6, y - 30.4, z - 9.6) < 1.7 ? '#1b1430' : Math.hypot(x - 17, y - 31.4, z - 10) < 1.6 ? '#ffffff' : x < 23 && y < 24 && y > 7 && z > 3 ? { colors: CREAM, by: 0.4 } : 0) },
  { form: join(stick([20.4, 33, 5], [19, 39, 5], 1.6, 0.7)), colors: CREAM, base: 3 },
  { form: join(stick([25.6, 31, 3], [30, 34, 2], 2.2, 1.4), stick([25, 31, 7.6], [28.6, 32, 10], 2, 1.3)), colors: BLUE, base: 1.9 },
];
const afloat = (parts, [w, h], foot, [rx, ry], tilt = 0.05) => () =>
  sheet(w, h, RING_FRAMES, 1, (image, frame) => {
    const k = lull(frame, RING_FRAMES);
    ripple(image, w / 2, foot + 1, rx, ry, frame, RING_FRAMES);
    image.blit(carve(w, h, parts(), { foot: foot - Math.round((k + 1) * 0.7), pose: (form) => turn(form, k * tilt, [0, 1]) }));
    return image;
  });
const swimRing = afloat(lifebuoy, RING, 32, [29, 15]);
const laprasRing = afloat(lapras, [74, 62], 46, [28, 15]);
/** Balise : un gros flotteur rayé, sa cage de fer et son feu. */
const beacon = () => [
  { form: (x, y, z) => { const r = y < 0 ? 11 : y < 9 ? 12 : 12 - (y - 9) * 1.1; return Math.max((Math.hypot(x, z) - r) * 0.72, y - 15, -4 - y); }, colors: CORAL, base: 2.4, paint: (x, y) => (y > 4.6 && y < 9.4 ? { colors: CREAM, by: 0.5 } : y < 1.6 ? { colors: GREEN, by: -1 } : 0) },
  { form: torus([0, 9.4, 0], 12, 1), colors: IRON, base: 2.4, seam: 1 },
  { form: join(...[0.6, 2.17, 3.74, 5.31].map((a) => stick([Math.cos(a) * 5.4, 14, Math.sin(a) * 5.4], [Math.cos(a) * 2.6, 29, Math.sin(a) * 2.6], 1)), torus([0, 21, 0], 4.2, 0.8)), colors: IRON, base: 2.8, seam: 1 },
  { form: cone([0, 28.6, 0], 2.4, 4.4, 4.4), colors: CORAL, base: 2.4 },
  { form: egg([0, 33, 0], [3.4, 3.8, 3.4]), colors: GOLD, base: 3.2, paint: (x, y, z) => (x < -0.6 && y > 33 && z > 0.4 ? '#ffffff' : 0) },
  { form: join(ball([0, 37.4, 0], 1.1)), colors: IRON, base: 2.4 },
];
const buoy = afloat(beacon, [40, 54], 44, [14, 7.6], 0.09);

// ── Le seau et sa pelle ──────────────────────────────────────────────────────
const pailParts = (colors) => {
  const lean = (form) => turn(form, 0.14, [0, 1], [-6, 0, 0]);
  const wall = cut(cone([-6, 0, 0], 20, 7.6, 11), cone([-6, 3, 0], 30, 6.6, 11.6));
  return [
    { form: lean(wall), colors: BLUE, base: 2.4, paint: (x, y, z) => { const h = y - (x + 6) * 0.14; const star = Math.hypot(x + 7.5, (h - 10) * 1.05); const a = Math.atan2(h - 10, x + 7.5); return h > 3.4 && h < 5.4 ? { colors: CREAM, by: 0.4 } : z > 4 && star < 3.6 + Math.cos(a * 5 - Math.PI / 2) * 1.5 ? { colors: GOLD, by: 0.9 } : 0; } },
    { form: lean(torus([-6, 20, 0], 11, 1.3)), colors: BLUE, base: 3.1, seam: 1 },
    { form: lean(egg([-6, 16.4, 0], [10, 6.6, 10])), colors, base: 2.4, spread: 0.7, seam: 1, paint: (x, y, z) => grain(x, y, z, 2, 3) * 0.9 },
    // L'anse de fil, rabattue vers nous.
    { form: lean(turn(both(hoop([-6, 20, 0], 12, 0.8), (x, y) => 19 - y), 1.16, [1, 2], [0, 20, 0])), colors: CREAM, base: 3, seam: 1 },
    { form: join(stick([15, 6, 2], [19.5, 26, -1], 1.7, 1.5), stick([15.6, 27.4, -1], [23.6, 25.4, -1], 1.7)), colors: GOLD, base: 2.5 },
    { form: both(egg([14, 3, 3], [6.4, 10, 3]), (x, y, z) => -(z - 2 - ((x - 14) ** 2) / 24)), colors: CORAL, base: 2.5 },
    heap(15, 4, 11, 4.4, 7, colors),
    heap(-7, 3, 13, 2.4, 9, colors),
  ];
};
const pail = (snow = false) => carve(56, 48, pailParts(snow ? SNOWY : SANDY), { cx: 26, foot: 39 });

// ── Le parasol ───────────────────────────────────────────────────────────────
const SHADES = { parasol: CORAL, parasol_blue: BLUE, parasol_yellow: GOLD };
const RIBS = 8;
const parasolParts = (tint, snow) => {
  const [R, rim, top] = [47, 62, 84];
  const centre = top - R;
  const panel = (x, z) => ((Math.atan2(z, x) / TAU + 1.06) * RIBS) % 1;
  /** Une toile tendue sur huit baleines : elle se creuse entre elles, et son bord festonne. */
  const dome = (x, y, z) => {
    const sag = Math.sin(panel(x, z) * Math.PI);
    return Math.max(Math.abs(Math.hypot(x, y - centre, z) - R + sag * 1.5 * clamp(Math.hypot(x, z) / 30, 0, 1)) - 1.3, rim - 3 + sag * 4.4 - y) * 0.7;
  };
  const lean = (form) => turn(turn(form, 0.2, [1, 2]), 0.16, [0, 1]);
  return [
    { form: lean(stick([0, -12, 0], [0, 84, 0], 1.8)), colors: CREAM, base: 2.6, paint: (x, y) => (y > 33 && y < 37 ? { colors: IRON, by: 0.6 } : 0) },
    { form: lean(dome), colors: tint, base: 2.1, seam: 1, paint: (x, y, z, n) => { const f = panel(...local(x, y, z)); const own = Math.floor((Math.atan2(...local(x, y, z).reverse()) / TAU + 1.06) * RIBS) % 2; const seam = f < 0.05 || f > 0.95 ? -0.8 : 0; return n[1] < -0.1 ? { colors: own ? CREAM : tint, by: -1 } : { colors: own ? CREAM : tint, by: seam + 0.2 }; } },
    { form: lean(egg([0, top + 3, 0], [2.6, 3.4, 2.6])), colors: tint === GOLD ? CORAL : GOLD, base: 2.8, seam: 1 },
    ...(snow ? [{ form: lean((x, y, z) => Math.max(Math.abs(Math.hypot(x, y - centre, z) - R - 1.8) - 2, centre - y, Math.hypot(x, z) - 19 - valueNoise(Math.atan2(z, x) * 3, 1, 4) * 6) * 0.7), colors: SNOWY, base: 3.2, seam: 1 }] : []),
    heap(0.5, 1, 9, 3.6, 6, snow ? SNOWY : SANDY),
  ];
  function local(x, y, z) {
    let out;
    lean((a, b, c) => { out = [a, c]; return 0; })(x, y, z);
    return out;
  }
};
const PARASOL = [96, 106, 92];
const parasol = (id, snow = false) => () => carve(PARASOL[0], PARASOL[1], parasolParts(SHADES[id], snow), { foot: PARASOL[2], cx: 60, reach: 150 });

// ── La chaise du maître-nageur ───────────────────────────────────────────────
const YAW = 0.42;
const chairParts = () => {
  const post = ([x, z], top, spread = 1) => stick([x * spread, 0, z * spread], [x, top, z], 2.2, 2);
  const corners = [[-14, 12], [14, 12], [-14, -11], [14, -11]];
  const at = (h) => 1 + (1 - h / 50) * 0.34;
  const rung = (h, side) => { const k = at(h); return side === 'front' ? stick([-14 * k, h, 12 * k], [14 * k, h, 12 * k], 1.7) : stick([side * 14 * k, h, 12 * k], [side * 14 * k, h, -11 * k], 1.5); };
  const wood = (x, y, z) => grain(x * 0.6, y, z, 3, 5) * 0.7;
  const stripe = (x) => Math.floor((x + 60) / 6.6) % 2;
  const roof = (x, y, z) => { const top = 105 - (x * x) / 60 - (z * z) / 70; return Math.max(Math.abs(y - top) - 1.5, Math.abs(x) - 23, Math.abs(z) - 18) * 0.8; };
  const hem = (x, y, z) => { const top = 105 - (x * x) / 60 - (z * z) / 70; const edge = Math.max(Math.abs(x) - 23, Math.abs(z) - 18); const scallop = 6.4 + Math.abs(Math.sin(((Math.abs(x) > 22 ? z : x) / 6.6) * Math.PI)) * 2.4; return Math.max(Math.abs(edge) - 1, y - top, top - scallop - y) * 0.7; };
  return [
    { form: join(...corners.map((c) => post(c, 50, 1.34))), colors: PALE, base: 2.9, paint: wood },
    { form: join(...[10, 19, 28, 37].map((h) => rung(h, 'front')), rung(14, 1), rung(32, 1), rung(14, -1), rung(32, -1)), colors: PALE, base: 3, seam: 1.4, paint: wood },
    // Le plancher, l'assise et son dossier.
    { form: box([0, 47, 1], [18, 2, 17], 0.6), colors: PALE, base: 3, seam: 1.2, paint: (x, y, z, n) => (n[1] > 0.6 ? (((z + 60) % 5.6) < 0.9 ? -1.8 : 0) : -0.4) + wood(x, y, z) },
    { form: box([0, 57, -5], [13, 2, 9], 0.8), colors: CORAL, base: 2.6, seam: 1.2, paint: (x) => (stripe(x + 1) ? { colors: CREAM, by: 0.3 } : 0) },
    { form: join(box([-12, 52, 2], [1.4, 4, 1.4]), box([12, 52, 2], [1.4, 4, 1.4]), box([0, 52, -12], [12, 4, 1])), colors: PALE, base: 2.4 },
    { form: turn(cut(box([0, 69, -14], [13, 11, 1.4], 0.6), box([0, 62.4, -14], [10, 1, 4]), box([0, 74, -14], [10, 1, 4]), box([0, 68, -14], [10, 1, 4])), -0.1, [1, 2], [0, 58, -14]), colors: PALE, base: 3, seam: 1.2, paint: wood },
    { form: join(box([-15, 65, -5], [1.8, 1.4, 10], 0.6), box([15, 65, -5], [1.8, 1.4, 10], 0.6), stick([-15, 49, 3], [-15, 65, 3], 1.4), stick([15, 49, 3], [15, 65, 3], 1.4)), colors: PALE, base: 3, seam: 1.2, paint: wood },
    { form: join(stick([-15, 47, -13], [-18.6, 95, -14], 1.8), stick([15, 47, -13], [18.6, 95, -14], 1.8), stick([-17, 49, 13], [-19, 95, 14], 1.5), stick([17, 49, 13], [19, 95, 14], 1.5)), colors: PALE, base: 3, paint: wood },
    { form: roof, colors: CORAL, base: 2.5, seam: 1, paint: (x) => (stripe(x) ? { colors: CREAM, by: 0.4 } : 0) },
    { form: hem, colors: CORAL, base: 2, seam: 1, paint: (x, y, z) => (stripe(Math.abs(x) > 21.9 ? z + 3 : x) ? { colors: CREAM, by: 0 } : 0) },
    // Sa bouée, pendue à l'échelle, et une serviette sur l'accoudoir.
    { form: turn((x, y, z) => Math.hypot(Math.hypot(x - 18.6, y - 29) - 6.6, (z - 17) * 0.9) - 2.8, 0.12, [1, 2], [0, 29, 17]), colors: CORAL, base: 2.6, seam: 1.2, paint: (x, y) => (Math.floor((Math.atan2(y - 29, x - 18.6) + Math.PI + 0.39) / (Math.PI / 4)) % 2 ? { colors: CREAM, by: 0.3 } : 0) },
    { form: box([-17, 60, 0], [1, 7, 5], 0.5), colors: BLUE, base: 2.7, seam: 1, paint: (x, y) => (y < 56 && y > 54 ? { colors: CREAM, by: 0 } : 0) },
  ];
};
const chairPose = (form) => turn(form, YAW, [0, 2]);
const chair = () => carve(86, 132, chairParts(), { cx: 42, foot: 118, pose: chairPose, reach: 170 });

// ── Le transat ───────────────────────────────────────────────────────────────
const LOUNGER = { width: 62, height: 64, cx: 31, foot: 48 };
const loungerPose = (form) => turn(form, 0.5, [0, 2]);
const loungerParts = (snow = false) => {
  // La toile pend de la barre du haut à celle de devant ; `drop` : son creux.
  const sling = (z) => { const t = (z + 17) / 34; return lerp(38, 13, t) - Math.sin(clamp(t, 0, 1) * Math.PI) * 9; };
  const cloth = (x, y, z) => Math.max(Math.abs(y - sling(z)) * 0.68 - 0.9, Math.abs(x) - 12.4, Math.abs(z) - 17) * 0.8;
  const stripe = (x) => Math.floor((x + 60.9) / 4.2) % 2;
  const wood = (x, y, z) => grain(x, y * 0.6, z, 3, 5) * 0.7;
  const pair = (from, to, r) => [-1, 1].map((way) => stick([from[0] * way, from[1], from[2]], [to[0] * way, to[1], to[2]], r));
  return [
    // Le grand cadre, qui porte le dossier, et le petit, qui le croise et porte l'assise.
    { form: join(...pair([14.6, 0, 15], [14.6, 40, -18], 1.5)), colors: PALE, base: 2.7, paint: wood },
    { form: join(...pair([17, 0, -16], [17, 14, 18], 1.5), stick([-17, 3, -9], [17, 3, -9], 1.2)), colors: PALE, base: 2.9, seam: 1.2, paint: wood },
    { form: join(stick([-16.4, 38.6, -17], [16.4, 38.6, -17], 1.9), stick([-18.6, 13.4, 17], [18.6, 13.4, 17], 1.9), stick([-14.6, 3, 12.6], [14.6, 3, 12.6], 1.2)), colors: PALE, base: 3, seam: 1.2, paint: wood },
    // Les accoudoirs, et la béquille qui les tient.
    { form: join(...[-1, 1].map((way) => box([17.2 * way, 24.4, -1], [2, 1.1, 11], 0.7)), ...pair([17.2, 12, 11], [17.2, 24, 8], 1.1)), colors: PALE, base: 3.1, seam: 1.2, paint: wood },
    { form: cloth, colors: BLUE, base: 2.5, seam: 1, paint: (x, y, z) => { const by = (z > 12 ? 0.6 : 0) - Math.sin(clamp((z + 17) / 34, 0, 1) * Math.PI) * 0.5; return stripe(x) ? { colors: CREAM, by: by + 0.3 } : by; } },
    { form: turn(egg([0, 37.6, -13.4], [10.4, 3.8, 2.8]), 0, [0, 1]), colors: snow ? SNOWY : CREAM, base: 2.7, seam: 1, paint: (x) => (Math.abs(x) > 8.6 ? -0.9 : 0) },
  ];
};
const lounger = (snow) => () => carve(LOUNGER.width, LOUNGER.height, loungerParts(snow), { cx: LOUNGER.cx, foot: LOUNGER.foot, pose: loungerPose });

// ── L'étoile du surf ─────────────────────────────────────────────────────────
/** Une étoile à facettes, dressée face à nous, qui tourne sur elle-même. */
const starParts = () => {
  const reach = (a) => { const k = Math.abs(((((a - Math.PI / 2) / TAU) * 5 + 50.5) % 1) - 0.5) * 2; return 12.6 / (1 + k * 1.05); };
  const shape = (x, y, z) => { const [u, v] = [x, y - 20]; const r = Math.hypot(u, v); const R = reach(Math.atan2(v, u)); return Math.max((r - R) * 0.55, (Math.abs(z) - 5.6 * Math.max(0, 1 - r / R) - 0.9) * 0.62) - 0.7; };
  return [{ form: shape, colors: ramp('#a8521c #dd8a24 #f9b934 #ffd95c #ffef9c #fffbe0 #ffffff'), base: 2.6, spread: 1.15 }];
};
const star = () =>
  sheet(34, 36, 8, 1, (image, frame) => {
    const angle = (frame / 8) * Math.PI;
    // Penchée vers l'arrière, pour que la vue plongeante la montre de face.
    image.blit(carve(34, 36, starParts(), { foot: 38, ink: '#8a3f1a', pose: (form) => turn(turn(form, angle, [0, 2], [0, 20, 0]), -0.5, [1, 2], [0, 20, 0]) }));
    const glint = [[25, 8], [27, 10], [24, 7], [10, 9], [8, 11], [9, 8], [22, 6], [24, 8]][frame];
    if (frame % 4 < 2) for (const [dx, dy] of [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1]]) image.set(glint[0] + dx, glint[1] + dy, '#ffffff');
    return image;
  });

// ── La torche ────────────────────────────────────────────────────────────────
const TORCH = { width: 40, height: 104, foot: 96, frames: 8 };
const torchParts = () => [
  { form: join(stick([0, 0, 0], [0.6, 50, 0], 3.4, 3)), colors: HULL, base: 2.6, paint: (x, y, z) => grain(x * 2, y * 0.4, z, 2, 3) * 0.9 + (Math.abs(((y + 60) % 17) - 8) < 0.8 ? -1.6 : 0) },
  { form: join(torus([0.4, 34, 0], 3.2, 1.1), torus([0.4, 36.6, 0], 3.2, 1.1), torus([0.4, 39.2, 0], 3.1, 1.1)), colors: PALE, base: 2.8, seam: 1 },
  // La vannerie qui tient le feu : des côtes, et des brins passés dessus-dessous.
  { form: cut(cone([0.6, 48, 0], 13, 4, 9.6), cone([0.6, 53, 0], 12, 4.6, 8.8)), colors: GOLD, base: 1.9, seam: 1, paint: (x, y, z) => ((Math.floor(Math.atan2(z, x) * 3.2 + 20) + Math.floor(y / 2.4)) % 2 ? 0.8 : -0.8) },
  { form: torus([0.6, 61, 0], 9.4, 1.3), colors: HULL, base: 2.6, seam: 1 },
  { form: join(ball([-6.6, 1.4, 5], 4.4), ball([1.4, 1.2, 8], 4.8), ball([8.4, 1.6, 3.6], 4.2), ball([-7.4, 1.6, -3], 4), ball([7, 1.8, -4], 4)), colors: ROCK, base: 2.6, paint: (x, y, z) => grain(x, y, z, 2.6, 4) },
];
/** Une flamme qui danse : des langues qui montent, se détachent, et des braises qui s'envolent. */
const flame = (image, cx, base, frame, count) => {
  const beat = (frame / count) * TAU;
  const heat = (x, y) => {
    const h = (base - y) / 34;
    if (h < -0.12 || h > 1.05) return 0;
    const sway = Math.sin(beat - h * 4.2) * 5 * h * h + Math.sin(beat * 2 - h * 7 + 1) * 1.1 * h;
    const u = x + 0.5 - cx - sway;
    const lick = Math.sin(beat * 2 - h * 11 + (u > 0 ? 2.4 : 0)) * 2.1 * h;
    const body = 8.4 * Math.sqrt(clamp(h + 0.12, 0, 1) * 5.5) * Math.pow(clamp(1 - h, 0, 1), 1.15) * 0.92 + lick;
    // Deux langues plus courtes, de part et d'autre, chacune à son rythme.
    const side = [-1, 1].map((way) => { const tall = 0.52 + Math.sin(beat + way * 1.9) * 0.13; const k = h / tall; return k > 1 || k < 0 ? 0 : 3.6 * (1 - k) + 0.6 - Math.abs(u - way * (5.6 + Math.sin(beat - k * 3) * 1.3 * k)); });
    return Math.max(body - Math.abs(u), ...side);
  };
  cover(image, 0, 0, image.width, base + 5, (x, y) => {
    const k = heat(x, y);
    const h = (base - y) / 34;
    if (k <= 0) return [heat(x - 1, y), heat(x + 1, y), heat(x, y + 1), heat(x, y - 1)].some((near) => near > 0) ? '#a8332c' : null;
    const core = k * 0.92 - h * 3.6;
    return core > 4 ? '#fffbe0' : core > 2.5 ? '#ffe87a' : core > 0.9 ? '#ffb93a' : core > -0.8 ? '#f77b22' : '#e04a24';
  });
  for (let i = 0; i < 4; i++) {
    const age = (frame / count + i * 0.27) % 1;
    const y = Math.round(base - 12 - age * 36 - i * 2);
    const x = Math.round(cx + [-9, 8, -6, 11][i] + Math.sin(age * 7 + i) * 2.4);
    if (y > 0) image.set(x, y, age > 0.6 ? '#e8662a' : '#ffd45c');
    if (y > 1 && age < 0.4) image.set(x, y - 1, '#ffb93a');
  }
};
const torch = () => {
  const { width, height, foot, frames } = TORCH;
  const body = carve(width, height, torchParts(), { foot });
  const rim = foot - Math.round(61 * 0.853);
  return sheet(width, height, frames, 1, (image, frame) => {
    image.blit(body);
    cover(image, 12, rim - 4, 29, rim + 5, (x, y) => (Math.hypot((x + 0.5 - 20.6) / 8.2, (y + 0.5 - rim) / 4.2) < 1 ? (valueNoise(x / 1.5 + frame * 3, y, 6) > 0.1 ? '#ffb347' : '#c73c1c') : null));
    flame(image, 20.6, rim + 1, frame, frames);
    // Le bord de devant passe devant le feu.
    cover(image, 8, rim + 1, 33, rim + 9, (x, y) => (Math.hypot((x + 0.5 - 20.6) / 8.6, (y + 0.5 - rim) / 4.6) >= 1 && body.opaque(x, y) ? body.get(x, y) : null));
    return image;
  });
};

// ── L'épave ──────────────────────────────────────────────────────────────────
const WRECK = { width: 226, height: 150, cx: 108, foot: 116 };
const wreckPose = (form) => turn(turn(form, 0.13, [1, 2]), 0.26, [0, 2]);
const wreckParts = (snow) => {
  const sheer = (x) => 27 + ((x + 6) / 80) ** 2 * 13;
  const deck = (x) => sheer(x) - 9;
  /** Demi-largeur de la coque : une poupe droite, une proue effilée, et un galbe vers la quille. */
  const half = (x, y) => {
    const t = clamp((x + 84) / 172, 0, 1);
    const plan = 28 * (t < 0.5 ? 1 - ((0.5 - t) / 0.5) ** 2 * 0.24 : Math.pow(clamp(1 - ((t - 0.5) / 0.5) ** 2.3, 0, 1), 0.8));
    const bow = clamp((x - 40) / 50, 0, 1);
    return plan * (0.62 + 0.38 * Math.sqrt(clamp((y + 6) / 34, 0, 1))) - bow * clamp(1 - y / 36, 0, 1) * 7;
  };
  const side = (x, y, z) => Math.max((Math.abs(z) - half(x, y)) * 0.68, -84 - x, x - 88);
  const breach = (x, y, z) => { const d = Math.hypot((x - 8) / 27, (y - 9) / 17); return Math.max((d - 1) * 10 + valueNoise(x / 4, y / 4, 8) * 3.4, 4 - z); };
  const planks = (x, y) => { const row = Math.floor((y - sheer(x) + 200) / 5); const k = (y - sheer(x) + 200) % 5; return (k < 1 ? -1.5 : k > 4 ? 0.5 : 0) + ((Math.floor(x + row * 23) % 39) === 0 ? -1.4 : 0) + valueNoise(x / 9, row * 2.7, 3) * 0.9; };
  const skin = (x, y, z) => Math.max(side(x, y, z), y - sheer(x), -(side(x, y, z) + 2.6));
  const wood = (x, y, z) => grain(x, y * 0.5, z, 3, 4) * 0.8;
  const rail = [-1, 1].flatMap((way) => [-32, -20, -8, 6, 18, 30, 42, 54, 66].filter((x) => way < 0 || x < -8 || x > 30).map((x) => { const z = way * (half(x, sheer(x)) - 1.4); return stick([x, sheer(x) - 1, z], [x, sheer(x) + 6.4, z], 1.1); }));
  const beamOf = (way, x0, x1) => { const bits = []; for (let x = x0; x < x1; x += 8) { const p = (at) => [at, sheer(at) + 7, way * (half(at, sheer(at)) - 1.4)]; bits.push(stick(p(x), p(Math.min(x1, x + 8)), 1.5)); } return bits; };
  const sailTop = (x) => 47 - (x - 26) * 0.42;
  const ground = snow ? SNOWY : SANDY;
  return [
    { form: cut(skin, breach), colors: HULL, base: 2.2, paint: (x, y, z, n) => { const h = y - sheer(x); return h > -1.2 ? 1.2 : Math.abs(n[2]) > 0.3 || n[0] > 0.3 ? (h > -8 && h < -5 && Math.abs(z) > half(x, y) - 1.6 ? { colors: BLUE, by: planks(x, y) * 0.4 } : planks(x, y) - (y < 7 ? 0.7 : 0) + (y < 13 && valueNoise(x / 5, y / 4, 9) > 0.45 ? 0 : 0)) : 0; } },
    // Le pont, percé par endroits ; dessous, la cale est noire.
    { form: (x, y, z) => { const hole = Math.hypot(x - 30, z - 4) - 8 - valueNoise(x / 3, z / 3, 5) * 3; return Math.max(side(x, y, z) + 1.5, Math.abs(y - deck(x)) - 1.2, -hole); }, colors: HULL, base: 2.5, seam: 1, paint: (x, y, z) => { const row = Math.floor((z + 60) / 4.6); return ((z + 60) % 4.6 < 0.9 ? -1.5 : 0) + (Math.floor(x + row * 19) % 41 === 0 ? -1.3 : 0) + valueNoise(x / 10, row * 3, 5); } },
    { form: (x, y, z) => Math.max(side(x, y, z) + 12, y - deck(x) + 5), colors: ['#120b16', '#1b1020', '#25151f', '#2f1b22'], base: 0.2, seam: 99 },
    // Les membrures, que la brèche laisse voir.
    { form: join(...[-10, 0, 10, 20, 29].map((x) => (px, y, z) => Math.max(Math.abs(px - x) - 1.5, Math.abs(side(px, y, z) + 4) - 1.7, y - deck(x)))), colors: HULL, base: 2.9, seam: 1.2, paint: wood },
    { form: join(...rail, ...beamOf(-1, -30, 74), ...beamOf(1, -30, -8), ...beamOf(1, 36, 74)), colors: HULL, base: 3, seam: 1.4, paint: wood },
    // La dunette : ses deux fenêtres, sa porte, son toit bordé d'une lisse.
    { form: (x, y, z) => Math.max(side(x, Math.min(y, sheer(x)), z) + 1, Math.abs(x + 62) - 21, y - 48, 24 - y), colors: HULL, base: 2.4, seam: 1.2, paint: (x, y, z, n) => { if (n[1] > 0.6) return ((z + 60) % 4.6 < 0.9 ? -1.4 : 0) + 0.3 + valueNoise(x / 8, z / 3, 3) * 0.6; const front = n[0] > 0.6; const u = front ? z : x + 62; if (front && Math.abs(z - 1) < 5.4 && y < 44) return Math.abs(z - 1) > 4.2 || y > 42.8 ? 1.4 : Math.hypot(z - 4, y - 36) < 1 ? GOLD[4] : -1.3 + (Math.floor(z + 40) % 3 === 0 ? -0.8 : 0); const pane = front ? Math.min(Math.hypot(u - 14, y - 39), Math.hypot(u + 13, y - 39)) : Math.min(...[-12, 0, 12].map((at) => Math.hypot(u - at, y - 39))); return pane < 3.4 ? (pane < 2.4 ? (u + y > 0 && pane < 1.2 ? BLUE[4] : '#22304f') : { colors: GOLD, by: 0 }) : y > 45.6 ? 1 : planks(x, y + sheer(x)) * 0.8; } },
    { form: (x, y, z) => Math.max(Math.abs(side(x, sheer(x), z) + 1.6) - 1.6, Math.abs(x + 62) - 23, Math.abs(y - 49.4) - 1.7), colors: HULL, base: 3.2, seam: 1 },
    // Le mât, cassé net, sa hune, et la vergue tombée en travers.
    { form: join(stick([-4, 16, 0], [1, 76, -4], 4.4, 3.4), stick([1, 74, -5], [2, 84, -7], 1.8, 0.4), stick([2, 74, -2], [5, 80, -2], 1.6, 0.4)), colors: HULL, base: 2.8, paint: (x, y, z) => wood(x, y, z) + (y > 74 ? 1.8 : 0) },
    { form: join(torus([-0.6, 34, -1], 4.2, 1), torus([0, 37, -1], 4.2, 1), torus([0.4, 40, -1.4], 4.1, 1)), colors: PALE, base: 2.8, seam: 1 },
    { form: cut(cone([-0.4, 57, -3], 8, 7.6, 9.6), cone([-0.4, 59, -3], 9, 6.6, 8.4), box([6, 65, 4], [4, 4, 5])), colors: HULL, base: 2.6, seam: 1.2, paint: (x, y, z) => (Math.floor(Math.atan2(z + 3, x) * 4 + 20) % 2 ? -0.7 : 0.4) },
    { form: stick([10, 53, 10], [76, 26, 31], 2.4, 1.9), colors: HULL, base: 3, paint: wood },
    // La voile, déchirée, qui pend de la vergue sur le flanc.
    { form: (x, y, z) => { const t = (x - 26) / 38; const cz = 19 + (x - 26) * 0.32 + Math.sin(x / 3.4 + y / 14) * 1.7 + (sailTop(x) - y) * 0.13; const low = 9 + Math.abs(Math.sin(x / 4.3)) * 9 + (x > 50 ? 6 : 0) + (Math.abs(x - 41) < 1.6 ? 15 : 0); return Math.max(Math.abs(z - cz) - 1, Math.abs(t - 0.5) * 38 - 19, y - sailTop(x), low - y) * 0.6; }, colors: ramp('#7d6e78 #a3969a #c9bdb4 #e4d9c8 #f6eedd #fffaf0'), base: 2.5, seam: 1, paint: (x, y) => (Math.abs(y - 25 + (x - 26) * 0.2) < 2.6 ? { colors: CORAL, by: 0.4 } : Math.sin(x / 3.4 + y / 14) * 0.6) },
    // Le beaupré et la figure de proue : un Lokhlass de bois peint.
    { form: stick([74, 36, 0], [101, 52, 0], 2.4, 1.6), colors: HULL, base: 3 },
    { form: join(stick([85, 25, 0], [97, 33, 0], 5.4, 4.6), stick([97, 33, 0], [99, 45, 0], 4.6, 3.8), egg([101.6, 48.6, 0], [6.6, 5, 5]), egg([107, 47, 0], [3.8, 3, 3.4]), stick([97.4, 51, 3], [92.6, 54, 5], 2, 1.2)), colors: BLUE, base: 2.6, seam: 1.4, paint: (x, y, z) => (Math.hypot(x - 104, y - 50, z - 4.4) < 1.5 ? '#1b1430' : 0) },
    { form: stick([101, 53, 0], [103, 59, 0], 1.5, 0.6), colors: CREAM, base: 3 },
    // Une ancre rouillée au bout de sa chaîne, et des coquillages collés au bois.
    { form: join(stick([-40, 1.6, 45], [-29, 2, 41], 1.5), stick([-46, 1.6, 41], [-42, 2, 49], 1.8), stick([-46, 1.6, 41], [-42, 4, 39], 1.6, 0.8), stick([-42, 2, 49], [-37, 4, 49], 1.6, 0.8), torus([-27, 2, 40.4], 2.4, 0.9)), colors: ramp('#33181c #5f2c22 #8d462a #b0653a #cf8a55 #e8b485'), base: 2.4 },
    { form: join(...[[-62, 9], [-54, 7], [-47, 11], [-38, 6], [-30, 9], [44, 8], [52, 11], [60, 9], [-20, 5], [38, 13]].map(([x, y]) => ball([x, y, half(x, y) - 0.4], 1.7))), colors: CREAM, base: 2.6, seam: 1 },
    { form: join(...[[-58, 12], [-43, 6], [-26, 7], [48, 6], [56, 13]].map(([x, y]) => egg([x, y, half(x, y) - 0.6], [2.8, 2, 1.4]))), colors: LEAF.summer, base: 3, seam: 1 },
    heap(-52, 27, 34, 6.5, 10, ground),
    heap(8, 25, 32, 8.5, 13, ground),
    heap(56, 20, 28, 8, 10, ground),
    heap(-86, 8, 12, 7, 20, ground),
  ];
};
const wreck = (snow = false) => { const { width, height, cx, foot } = WRECK; return carve(width, height, wreckParts(snow), { cx, foot, pose: wreckPose, reach: 190 }); };

const shadowOf = (parts, height, foot, cx, width, options = {}) => () => castOf(parts, { cx: cx - width / 2, foot: height - foot, ...options }).soften(1).image();
export const SEASIDE = {
  ...Object.fromEntries(Object.keys(CORALS).map((id) => [id, coral(id)])),
  giant_clam: clam,
  swim_ring: swimRing,
  swim_ring_blue: laprasRing,
  buoy,
  bucket: () => pail(),
  ...Object.fromEntries(Object.keys(SHADES).map((id) => [id, parasol(id)])),
  lifeguard_chair: chair,
  deckchair: lounger(false),
  surf_star: star,
  beach_torch: torch,
  shipwreck: () => wreck(),
};
export const SEASIDE_SNOW = { deckchair_winter: () => snowOn(lounger(true)(), 1), ...Object.fromEntries(Object.keys(SHADES).map((id) => [`${id}_winter`, parasol(id, true)])), bucket_winter: () => pail(true), shipwreck_winter: () => snowOn(wreck(true), 2), lifeguard_chair_winter: () => snowOn(chair(), 3), giant_clam_winter: () => snowOn(clam(), 2) };
export const SEASIDE_SHADOWS = {
  parasol: shadowOf(parasolParts(CORAL, false), PARASOL[1], PARASOL[2], 60, PARASOL[0], { wide: 62, tall: 92, deep: 62 }),
  coral: shadowOf(CORALS.coral_red, 56, 46, 29, 58, { wide: 26, tall: 34, deep: 18 }),
  giant_clam: shadowOf(clamParts(), 66, 54, 36, 72, { wide: 34, tall: 50, deep: 30 }),
  swim_ring: shadowOf(lifebuoy(), 48, 32, 35, 70, { wide: 32, tall: 14, deep: 32 }),
  buoy: shadowOf(beacon(), 54, 44, 20, 40, { wide: 16, tall: 40, deep: 16 }),
  deckchair: shadowOf(loungerParts(), LOUNGER.height, LOUNGER.foot, LOUNGER.cx, LOUNGER.width, { wide: 28, tall: 44, deep: 28, pose: loungerPose }),
  bucket: shadowOf(pailParts(SANDY), 48, 39, 26, 56, { wide: 26, tall: 32, deep: 18 }),
  lifeguard_chair: shadowOf(chairParts(), 132, 118, 42, 86, { wide: 34, tall: 110, deep: 34, pose: chairPose }),
  beach_torch: shadowOf(torchParts(), 104, 96, 20, 40, { wide: 14, tall: 66, deep: 14 }),
  shipwreck: shadowOf(wreckParts(false), 150, 116, 108, 226, { wide: 116, tall: 86, deep: 60, step: 2, pose: wreckPose }),
};
