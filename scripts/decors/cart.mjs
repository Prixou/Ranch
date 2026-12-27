// Le Wagonnet : la voie sur ses étais, le wagonnet et ses sept pentes, les cristaux, et la caverne qu'il traverse.
import { clamp, random, sheet, TAU, valueNoise } from './kit.mjs';
import { ramp } from './art.mjs';
import { prism } from './cave.mjs';
import { DARK, FLAME, GOLD, IRON, OAK, post, RED, wood } from './gifts.mjs';
import { ball, box, carve, cone, cut, hoop, join, stick, turn } from './solid.mjs';
import { crag } from './alps.mjs';

const STEELY = ramp('#1d1a30 #3a3a58 #5c6080 #828aa6 #aeb6c8 #d8dde6 #f8fafc');
const ROCK = ramp('#1f1736 #3a2d5c #55477e #74659e #978abe #bfb5de #e6e0f6');
const AZURE = ramp('#123a78 #1f66b0 #37a0dc #6fd0f2 #aaeafb #dcfaff #ffffff');
const VIOLET = ramp('#3a1a78 #6030b4 #8c58de #b688f6 #d8b6ff #f0e0ff #ffffff');
const VIEW = { plunge: 0.5, punch: 0.6 };

// ── La voie ──────────────────────────────────────────────────────────────────
/** 64 pixels de voie qui se répètent : des traverses, deux rails, et la longue poutre qui les porte. */
const track = () => sheet(64, 44, 1, 1, (image) => image.blit(carve(64, 44, [
  { form: box([0, -5.4, 11], [90, 4.4, 3], 0.8), colors: OAK, base: 1.5, seam: 1.2, paint: (x, y, z) => wood(((x % 64) + 64) % 64 * 0.4, y * 1.6, z) },
  { form: box([0, -5.4, -11], [90, 4.4, 3], 0.8), colors: DARK, base: 1.3, seam: 1.2 },
  { form: join(...[-40, -24, -8, 8, 24, 40].map((x) => box([x, 0.6, 0], [4.2, 1.6, 18.5], 0.6))), colors: OAK, base: 2.4, seam: 1, paint: (x, y, z) => wood(z * 0.5, ((x % 16) + 16) % 16, y) + (Math.floor((x + 64) / 16) % 2 ? 0.35 : -0.1) },
  { form: join(...[-11, 11].map((z) => box([0, 3.6, z], [90, 1.9, 1.5], 0.4))), colors: STEELY, base: 2.9, seam: 1, paint: (x, y) => (y > 4.8 ? 1.5 : 0) },
].map((part) => ({ ...part, form: (x, y, z) => part.form(x, y - 12, z), paint: part.paint && ((x, y, z, n) => part.paint(x, y - 12, z, n)) })), { cx: 32, foot: 37, reach: 90, ...VIEW })));
/** Le bout d'une voie rompue : des traverses cassées et les rails tordus vers le bas ; à droite, puis à gauche. */
const broken = () => sheet(40, 60, 2, 1, (image, isLeft) => {
  const way = isLeft ? -1 : 1;
  const lift = (part) => ({ ...part, form: (x, y, z) => part.form(x * way, y - 28, z), paint: part.paint && ((x, y, z, n) => part.paint(x * way, y - 28, z, n)) });
  image.blit(carve(40, 60, [
    { form: join(...[-11, 11].map((z, i) => join(stick([-22, 3.4, z], [-6 + i * 4, 3, z], 1.6), stick([-6 + i * 4, 3, z], [4 + i * 5, -4 - i * 5, z], 1.5, 1.1)))), colors: STEELY, base: 2.9, seam: 1 },
    { form: join(turn(box([-9, 0.6, 0], [4, 1.6, 18]), 0.12, [0, 2], [-9, 0, 0]), turn(box([1, -4, 4], [3.6, 1.6, 11]), 0.5, [0, 1], [1, -4, 4])), colors: OAK, base: 2.4, seam: 1, paint: (x, y, z) => wood(z * 0.5, x, y) },
    { form: (x, y, z) => Math.max(box([-14, -5.4, 11], [16, 4.4, 3], 0.8)(x, y, z), (x - 1 + valueNoise(y / 1.6, 3) * 5) * 0.7), colors: OAK, base: 1.6, seam: 1.2, paint: (x, y, z) => wood(x * 0.4, y * 1.6, z) },
  ].map(lift), { cx: 20, foot: 53, reach: 90, ...VIEW }));
});
/** Un étai : deux jambes, des croix, et la nuit qui les avale en bas. */
const trestle = () => sheet(52, 260, 1, 1, (image) => {
  const legs = [-1, 1].flatMap((k) => [stick([k * 9, 250, 10], [k * 17, 0, 14], 3)]);
  image.blit(carve(52, 260, [
    { form: join(...legs.map((leg) => (x, y, z) => leg(x, y, z + 20))), colors: DARK, base: 1.2, seam: 1.4, paint: post },
    { form: join(...legs), colors: OAK, base: 1.9, seam: 1.4, paint: (x, y, z) => post(x, y, z) + (y % 31 < 1.4 ? -1 : 0) },
    { form: join(...[0, 1, 2, 3].map((i) => box([0, 232 - i * 62, 13], [14 + i * 2, 2.6, 2.4], 0.6))), colors: OAK, base: 2.2, seam: 1.2, paint: wood },
    { form: join(...[0, 1, 2].map((i) => stick([-13 - i * 2, 176 - i * 62, 13], [12 + i * 2, 226 - i * 62, 13], 1.8))), colors: DARK, base: 2.2, seam: 1.2, paint: post },
  ], { cx: 26, foot: 250, reach: 300, plunge: 0.2, punch: 0.4 }));
  // Il se perd dans l'ombre, par un tramage.
  const dots = [0.06, 0.56, 0.81, 0.31];
  for (let y = 70; y < 260; y++) for (let x = 0; x < 52; x++) if (image.opaque(x, y) && clamp((y - 84) / 160, 0, 1) > dots[(x % 2) + (y % 2) * 2]) image.data[(y * 52 + x) * 4 + 3] = 0;
});

// ── Le wagonnet ──────────────────────────────────────────────────────────────
/** De la pente la plus raide vers le haut à la plus raide vers le bas. */
const TILTS = [0.48, 0.32, 0.16, 0, -0.16, -0.32, -0.48];
const shell = (x, y, z) => { const k = 1 + (y - 22) * 0.012; return box([0, 19.5, 0], [24, 9.5, 14.5], 2.4)(x / k, y, z / k) * 0.86; };
const hollow = box([0, 30, 0], [22, 11, 12.4], 1);
const plates = (x, y, z) => (y > 27 ? 1.2 : Math.abs(y - 13) < 1.2 ? 0.8 : (Math.abs(((x + 60) % 15) - 7.5) < 0.9 && Math.abs(((y + 3) % 9) - 4) < 0.9 ? 1.2 : valueNoise(x / 4, y / 5, 3) * 0.7));
const wheels = (z) => ({ form: join(...[-13, 13].map((x) => join(hoop([x, 7, z], 5, 1.8), box([x, 7, z], [4.6, 0.9, 0.9]), box([x, 7, z], [0.9, 4.6, 0.9]), ball([x, 7, z], 2)))), colors: IRON, base: 2.7, seam: 1 });
const rear = () => [
  { form: cut(shell, hollow), colors: STEELY, base: 2.1, paint: plates },
  { form: box([0, 20.2, 0], [21.6, 0.8, 12]), colors: RED, base: 1.1, seam: 0.8 },
  wheels(-14), wheels(14), { form: box([0, 9.4, 0], [21, 1.6, 11]), colors: DARK, base: 1.8 },
];
/** Devant lui : la paroi proche, ses roues, un liseré rouge et la lanterne à la proue. */
const near = () => [
  { form: (x, y, z) => Math.max(cut(shell, hollow)(x, y, z), 8 - z), colors: STEELY, base: 2.3, paint: (x, y, z) => (y > 15.4 && y < 20.6 ? { colors: RED, by: 0.3 + (y > 19.6 ? 0.8 : 0) } : plates(x, y, z)) },
  { form: join(ball([0, 18, 15.6], 3.2)), colors: GOLD, base: 3, seam: 0.8 }, wheels(14),
  { form: join(stick([24, 26, 6], [32, 30, 6], 1.1), cone([32, 29, 6], 3, 3.6, 1.2), cone([32, 18.6, 6], 1.6, 3.4, 3.4)), colors: IRON, base: 2.6, seam: 0.9 },
  { form: cone([32, 20.4, 6], 8.4, 2.9, 3.1), colors: FLAME, base: 4.4, seam: 0.6, paint: () => 0.4 },
];
const wagon = () => sheet(96, 72, TILTS.length * 2, 1, (image, cell) => {
  const parts = cell < TILTS.length ? rear() : near();
  const angle = TILTS[cell % TILTS.length];
  image.blit(carve(96, 72, parts.map(({ form, paint, ...part }) => {
    const [c, s] = [Math.cos(angle), Math.sin(angle)];
    // Il pivote autour du point où ses roues touchent la voie, soulevé pour que rien ne passe sous le sol.
    const spin = (x, y, z) => [x * c + (y - 14) * s, (y - 14) * c - x * s, z];
    return { ...part, form: (x, y, z) => form(...spin(x, y, z)), paint: paint && ((x, y, z, n) => paint(...spin(x, y, z), n)) };
  }), { cx: 48, foot: 68, ...VIEW }));
});

// ── Ce que l'on croise ───────────────────────────────────────────────────────
/** Un cristal bleu, puis un violet : ils tournent sur eux-mêmes. */
const gems = () => sheet(22, 28, 12, 1, (image, cell) => {
  const spin = ((cell % 6) / 6) * (TAU / 6);
  const colors = cell < 6 ? AZURE : VIOLET;
  const r = cell < 6 ? 5.4 : 6.6;
  const form = (x, y, z) => {
    let hex = -Infinity;
    for (let i = 0; i < 6; i++) hex = Math.max(hex, x * Math.cos(spin + (i * TAU) / 6) + z * Math.sin(spin + (i * TAU) / 6));
    const v = y - 13;
    return Math.max(hex - r, (hex + (v > 0 ? v * 0.72 : -v * 0.5) - r - 1.4) * 0.8);
  };
  image.blit(carve(22, 28, [{ form, colors, base: 2.5, seam: 1, paint: (x, y, z) => { const a = ((((Math.atan2(z, x) - spin) / (TAU / 6)) % 1) + 1.5) % 1; return (Math.abs(a - 0.5) > 0.4 ? 1.2 : 0) + (y - 13) * 0.09; } }], { cx: 11, foot: 25, plunge: 0.3 }));
});
/** Un éboulis sur la voie. */
const rubble = () => carve(44, 40, [[-7, 6, 0, 11, 10, 9, 3], [8, 5, 3, 9, 8, 8, 8], [1, 13, -2, 7, 6, 6, 12]].map(([x, y, z, a, b, c, seed]) => ({ form: crag([x, y, z], [a, b, c], seed), colors: ROCK, base: 2.6, paint: (u, v, w, n) => (n[1] > 0.6 ? 0.8 : 0) + valueNoise(u / 3, v / 3, seed) * 0.8 })), { cx: 21, foot: 34, ...VIEW });
/** Le panneau du tremplin. */
const sign = () => carve(34, 52, [
  { form: stick([0, 0, 0], [0, 30, 0], 2), colors: OAK, base: 2.4, paint: post },
  { form: (x, y, z) => Math.max(Math.abs(x) + Math.abs(y - 33) - 14, Math.abs(z - 2) - 1.4) * 0.7, colors: GOLD, base: 2.8, seam: 1.2, paint: (x, y) => { const [u, v] = [Math.abs(x), y - 33]; return Math.abs(x) + Math.abs(v) > 11.4 ? { colors: DARK, by: -0.6 } : Math.abs(v - 3 + u) < 1.7 || Math.abs(v + 3 + u) < 1.7 ? { colors: DARK, by: -0.8 } : 0; } },
], { cx: 17, foot: 48, ...VIEW });

// ── La caverne ───────────────────────────────────────────────────────────────
const [CAVE_W, CAVE_H] = [512, 700];
const DEEP = ramp('#120d28 #18123a #21194c #2b2260 #382e78 #473d90 #5b52aa #7a74c6');
const NEARER = ramp('#1a1236 #271c4c #362962 #483a7c #5e4f98 #7a6bb4 #9c8fd0 #c6bdea');
/** Une concrétion, de la voûte (`way` 1) ou du sol (-1) : des bourrelets luisants, éclairés de la gauche. */
const spike = (image, wide, x, y, long, r, way, colors, seed, tone = 0) => {
  for (let k = 0; k < long; k++) {
    const t = k / long;
    const half = r * ((1 - t) ** 0.8 * 0.92 + 0.05) * (1 + 0.55 * Math.max(0, 1 - k / (r * 1.3)) ** 2) + Math.sin(k / 4.2 + seed) * 0.9 * (1 - t);
    const lean = valueNoise(seed, k / 46, 3) * 5 * t;
    for (let dx = -Math.ceil(half); dx <= half; dx++) {
      const u = dx / Math.max(1, half);
      const at = Math.round(y + way * k);
      if (Math.abs(dx) > half || at < 0 || at >= image.height) continue;
      const vein = valueNoise((dx + seed * 7) / 2.6, k / 22, 5) * 1.1 + Math.sin(k / 3.4 + seed) * 0.35;
      const color = Math.abs(u) > 0.9 ? 0 : clamp(Math.round(3.1 + tone - u * 1.9 - Math.max(0, -u - 0.72) * 5 + vein - (way > 0 ? (1 - t) * 1.1 : t * -0.2)), 0, 7);
      image.set((((Math.round(x + lean) + dx) % wide) + wide) % wide, at, colors[color]);
    }
  }
};
/** Au loin : la brume bleue au milieu, des forêts de colonnes, des grappes de cristaux qui luisent et un lac. */
const cavern = () => sheet(CAVE_W, CAVE_H, 1, 1, (image) => {
  const next = random(5);
  const loop = (x, y, a, b, seed) => { const k = x / CAVE_W; return valueNoise(x / a, y / b, seed) * (1 - k) + valueNoise((x - CAVE_W) / a, y / b, seed) * k; };
  const shore = 598;
  for (let y = 0; y < CAVE_H; y++) for (let x = 0; x < CAVE_W; x++) {
    const glow = Math.exp(-(((y - shore + 104) / (y < shore - 104 ? 150 : 92)) ** 2)) * 3.4 + loop(x, y, 74, 40, 3) * 0.9 + loop(x, y, 17, 12, 4) * 0.25;
    if (y >= shore) {
      const wave = loop(x, y * 3, 26, 5, 8);
      image.set(x, y, ['#152a5e', '#1b3a78', '#25509a', '#3672bc', '#5fa6e0'][clamp(Math.round(2.2 - (y - shore) / 34 + wave * 1.3), 0, 4)]);
    } else image.set(x, y, DEEP[clamp(Math.round(0.9 + glow * 0.95), 0, 6)]);
  }
  for (let i = 0; i < 26; i++) spike(image, CAVE_W, next() * CAVE_W, -2, 60 + next() * 200, 8 + next() * 12, 1, DEEP, i, -0.7);
  for (let i = 0; i < 20; i++) spike(image, CAVE_W, next() * CAVE_W, shore + 4, 26 + next() * 90, 8 + next() * 13, -1, DEEP, i + 40, -0.5);
  for (const [x, r] of [[70, 17], [236, 24], [402, 15]]) {
    spike(image, CAVE_W, x, -2, 470, r + 9, 1, DEEP, x, 0.2);
    spike(image, CAVE_W, x + 3, shore + 8, 230, r + 5, -1, DEEP, x + 1, 0.2);
  }
  // Des cristaux, chacun dans son halo.
  for (const [x, y, k, colors, tint] of [[150, 592, 1, AZURE, '#3f8fd8'], [322, 594, 1.3, VIOLET, '#8a5ad8'], [474, 590, 0.9, AZURE, '#3f8fd8']]) {
    const bright = carve(60, 60, [[-9, 24, 4, -0.3], [0, 36, 5, 0.03], [9, 26, 4.4, 0.32], [16, 15, 3, 0.6], [-16, 14, 3, -0.6]].map(([dx, h, r, a], i) => prism([dx * k, 0], h * k, r * k, colors, [a, 0], i + 1)), { cx: 30, foot: 56, plunge: 0.3 });
    for (let dy = -46; dy <= 26; dy++) for (let dx = -50; dx <= 50; dx++) {
      const d = Math.hypot(dx / 48, (dy + 12) / 36);
      if (d < 1 && (1 - d) * 1.15 > [0.15, 0.65, 0.9, 0.4][((x + dx) & 1) + ((y + dy) & 1) * 2]) { const at = (((x + dx) % CAVE_W) + CAVE_W) % CAVE_W; if (y + dy < shore) image.set(at, y + dy, tint); }
    }
    for (let dy = 0; dy < 60; dy++) for (let dx = 0; dx < 60; dx++) if (bright.opaque(dx, dy)) image.set((((x + dx - 30) % CAVE_W) + CAVE_W) % CAVE_W, y + dy - 56, bright.get(dx, dy));
    // Leur reflet tremble sur le lac.
    for (let k2 = 0; k2 < 9; k2++) for (let dx = -14 + k2; dx < 14 - k2; dx++) if (valueNoise(dx / 3, k2, x) > -0.1) image.set((((x + dx + Math.round(Math.sin(k2 * 2) * 3)) % CAVE_W) + CAVE_W) % CAVE_W, shore + 4 + k2 * 5, colors[k2 < 4 ? 3 : 2]);
  }
});
/** La voûte toute proche : un bandeau de roche d'où pendent des concrétions ; il se répète en largeur. */
const [ROOF_W, ROOF_H] = [448, 132];
const roof = () => sheet(ROOF_W, ROOF_H, 1, 1, (image) => {
  const next = random(12);
  const loop = (x, y, a, b, seed) => { const k = x / ROOF_W; return valueNoise(x / a, y / b, seed) * (1 - k) + valueNoise((x - ROOF_W) / a, y / b, seed) * k; };
  for (let i = 0; i < 24; i++) spike(image, ROOF_W, (i + next() * 0.8) * (ROOF_W / 24), 10 + next() * 8, 26 + next() ** 2 * 92, 5 + next() * 9, 1, NEARER, i + 3, -0.4);
  for (let x = 0; x < ROOF_W; x++) {
    const edge = 22 + loop(x, 0, 30, 1, 6) * 8 + loop(x, 0, 7, 1, 9) * 2;
    for (let y = 0; y < edge; y++) image.set(x, y, NEARER[y > edge - 1.4 ? 0 : clamp(Math.round(0.4 + (y / edge) * 2.6 + loop(x, y, 9, 6, 2) * 1.2), 0, 5)]);
  }
});
/** Le sol, en bas : des blocs éclairés par les cristaux. */
const [FLOOR_W, FLOOR_H] = [448, 110];
const floor = () => sheet(FLOOR_W, FLOOR_H, 1, 1, (image) => {
  const next = random(31);
  const loop = (x, y, a, b, seed) => { const k = x / FLOOR_W; return valueNoise(x / a, y / b, seed) * (1 - k) + valueNoise((x - FLOOR_W) / a, y / b, seed) * k; };
  for (let i = 0; i < 15; i++) spike(image, FLOOR_W, next() * FLOOR_W, 60, 22 + next() * 34, 6 + next() * 8, -1, NEARER, i + 60, 0.1);
  for (let x = 0; x < FLOOR_W; x++) {
    const edge = 46 + loop(x, 0, 38, 1, 7) * 11 + loop(x, 0, 8, 1, 3) * 2.6;
    for (let y = Math.ceil(edge); y < FLOOR_H; y++) {
      const v = y - edge;
      const slab = loop(x, y, 15, 7, 5);
      image.set(x, y, NEARER[v < 1.4 ? 0 : clamp(Math.round((v < 5 ? 5.4 : 4) - v / 17 + slab * 1.5 + loop(x, y, 3, 3, 8) * 0.5), 0, 6)]);
    }
  }
});

export const CART = { cart_track: track, cart_broken: broken, cart_trestle: trestle, cart_wagon: wagon, cart_gems: gems, cart_rubble: rubble, cart_sign: sign, cart_cavern: cavern, cart_roof: roof, cart_floor: floor };
