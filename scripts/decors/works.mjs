// Ce qui sert dans les scènes et sur le chantier de l'auberge : outils, planches, poussière, lettre, appareil photo.
import { Raster, clamp, random, sheet, valueNoise } from './kit.mjs';
import { LEAF, ramp } from './art.mjs';
import { CREAM, GOLD, IRON, OAK, RED, blades, grain, post, wood } from './gifts.mjs';
import { snowOn } from './plants.mjs';
import { both, box, carve, castOf, cone, cut, egg, hoop, join, stick, turn } from './solid.mjs';
import { tarpaulin } from './renovation.mjs';

const VIEW = { plunge: 0.56, punch: 0.5 };
const PINE = ramp('#5b3326 #96592f #c4853f #e0aa5a #f0c778 #fbdf9d #fff3cc');
const STEEL = ramp('#1f2433 #3f465c #67708a #97a1b8 #c4ccdb #e6ebf2 #ffffff');
const BLUEPAINT = ramp('#1d2b5e #2f4f96 #4279c4 #63a2e2 #94c8f3 #c8e6fb #f3fbff');

/** Des cernes en long, et un bout plus clair. */
const sawn = (x, y, z, n) => (Math.abs(n[0]) > 0.7 ? { by: 0.8 } : wood(x, y, z) + (((Math.round(x) * 7) % 23) === 0 ? -0.6 : 0));

const shadowOf = (parts, { width, height, foot, cx = width / 2 }, options) => () => castOf(parts, { cx: cx - width / 2, foot: height - foot, plunge: VIEW.plunge, ...options }).soften(1).image();

// ── Une lettre ───────────────────────────────────────────────────────────────
const envelope = () =>
  carve(20, 18, [
    {
      form: turn(box([0, 7, 0], [8, 5.4, 0.9], 0.4), 0.12, [0, 1], [0, 7, 0]),
      colors: CREAM,
      base: 3.4,
      paint: (x, y) => {
        const flap = 7.6 + Math.abs(x) * 0.62;
        return Math.abs(y - flap) < 0.75 ? { by: -1.7 } : y > flap ? 0.7 : Math.abs(y - 6.6 + Math.abs(x) * 0.7) < 0.5 && Math.abs(x) > 2 ? { by: -0.8 } : 0;
      },
    },
    { form: egg([0, 7.6, 1.2], [2.1, 2, 0.9]), colors: RED, base: 3, seam: 0.8 },
  ], { foot: 16, plunge: 0.4 });

// ── Un arrosoir à la main, le bec à droite puis à gauche ─────────────────────
const canTo = (side) => () =>
  carve(30, 22, [
    { form: hoop([-3.6 * side, 7.4, 0], 4.7, 0.9), colors: BLUEPAINT, base: 2.2 },
    { form: stick([3.4 * side, 3.6, 0], [10.6 * side, 10.4, 0], 1.25, 0.85), colors: BLUEPAINT, base: 2.6 },
    { form: stick([10.6 * side, 10.4, 0], [12.4 * side, 12.2, 0], 1.3, 2.1), colors: STEEL, base: 3, seam: 1 },
    { form: cone([0, 0.4, 0], 8.4, 4.9, 4.3), colors: BLUEPAINT, base: 2.8, seam: 1, paint: (x, y) => (Math.abs(y - 2.2) < 0.7 || Math.abs(y - 7.6) < 0.7 ? { by: 1.2 } : 0) },
  ], { foot: 19, ...VIEW });
const can = () => new Raster(60, 22).blit(canTo(1)(), 0, 0).blit(canTo(-1)(), 30, 0);

// ── Un marteau, une planche ──────────────────────────────────────────────────
const hammer = () =>
  carve(18, 21, [
    { form: stick([0, 1, 0], [0, 12, 0], 1.3, 1.1), colors: PINE, base: 2.8, paint: post },
    { form: join(box([0.8, 13.6, 0], [4.3, 1.9, 2], 0.6), box([-4.4, 13.6, 0], [1.7, 0.9, 1.6], 0.4)), colors: STEEL, base: 2.8, seam: 1, paint: (x) => (x > 3.4 ? 0.7 : 0) },
  ], { foot: 19, ...VIEW });

const paintbrush = () =>
  carve(14, 23, [
    { form: stick([0, 1, 0], [0, 9.5, 0], 1.2, 1), colors: OAK, base: 2.9, paint: post },
    { form: box([0, 11, 0], [2.6, 1.5, 1.5], 0.5), colors: GOLD, base: 2.8, seam: 1 },
    { form: both(box([0, 15.4, 0], [2.9, 3.2, 1.4], 0.8), (x, y) => y - 18.4 + Math.abs(x) * 0.3), colors: CREAM, base: 3.2, seam: 1, paint: (x, y) => (Math.round(x) % 2 === 0 && y < 15 ? -0.8 : 0.4) },
  ], { foot: 21, ...VIEW });

const plankParts = () => [{ form: box([0, 2, 0], [17, 1.6, 3.6], 0.4), colors: PINE, base: 2.7, paint: (x, y, z, n) => (Math.hypot(Math.abs(x) - 14, z) < 0.9 && n[1] > 0.7 ? '#4b2f2a' : sawn(x, y, z, n)) }];
const plank = () => carve(40, 15, plankParts(), { foot: 11, ...VIEW });

// ── L'établi du chantier : des tréteaux, une planche et sa scie, une pile de bois ─────────────
const BENCH = { width: 88, height: 66, foot: 48, cx: 38 };
const trestle = (x) =>
  join(
    stick([x - 1.5, 0, -7], [x, 14, -2.4], 1.5, 1.4),
    stick([x - 1.5, 0, 7], [x, 14, 2.4], 1.5, 1.4),
    stick([x + 3.5, 0, -7], [x + 2, 14, -2.4], 1.5, 1.4),
    stick([x + 3.5, 0, 7], [x + 2, 14, 2.4], 1.5, 1.4),
    box([x + 1, 14.5, 0], [2.6, 1.5, 8], 0.4),
  );
const benchParts = (leaf) => [
  { form: join(trestle(-22), trestle(8)), colors: OAK, base: 2.6, seam: 1, paint: post },
  { form: box([-3, 17.6, 0], [30, 1.5, 5], 0.4), colors: PINE, base: 2.8, seam: 1, paint: sawn },
  // La scie, plantée dans la planche.
  { form: turn(both(box([14, 25, 0], [11, 4.4, 0.8], 0.2), (x, y) => (y - 25) * 0.9 + (x - 14) * 0.26 - 3.4), 0.22, [0, 1], [14, 22, 0]), colors: STEEL, base: 3, seam: 1 },
  { form: turn(cut(box([26.6, 26, 0], [4, 4.6, 1.6], 1.4), box([26.6, 26, 0], [1.5, 2, 3], 0.6)), 0.22, [0, 1], [14, 22, 0]), colors: RED, base: 2.8, seam: 1 },
  // Le bois neuf, empilé devant.
  ...[[25, 1.6, 11, 0.02], [27, 1.6, 18, -0.03], [24, 4.6, 13, -0.07], [28, 4.6, 18.6, 0.04], [26, 7.6, 15.4, 0.1]].map(([x, y, z, a]) => ({ form: turn(box([x, y, z], [16, 1.35, 2.7], 0.3), a, [0, 2], [x, y, z]), colors: PINE, base: 2.4, seam: 1, paint: sawn })),
  // Quelques copeaux, et l'herbe autour.
  { form: join(...[[-14, 9], [-6, 13], [-20, 14], [2, 11]].map(([x, z]) => egg([x, 0, z], [2.4, 1.1, 1.8]))), colors: PINE, base: 3.4, seam: 1 },
  { ...blades([[-28, 8, -1], [-10, 18, 0], [6, 19, 1], [-24, -6, 0]]), colors: leaf },
];
const bench = (leaf) => () => carve(BENCH.width, BENCH.height, benchParts(leaf), { ...BENCH, ...VIEW });

// ── L'escabeau du peintre et ses pots ────────────────────────────────────────
const LADDER = { width: 64, height: 66, foot: 54, cx: 28 };
const potParts = ([x, z], tint, r = 5) => [
  { form: cut(cone([x, 0, z], 8.6, r, r + 0.5), cone([x, 7, z], 4, r - 0.9, r - 0.7)), colors: STEEL, base: 2.6, seam: 1, paint: (px, y, pz) => (y > 7.6 - Math.max(0, valueNoise(Math.atan2(pz - z, px - x) * 2.2, 3, 6)) * 7 ? { colors: tint, by: 0.8 } : 0) },
  { form: cone([x, 6.4, z], 0.8, r - 1, r - 1), colors: tint, base: 3.4 },
  { form: both(hoop([x, 8.4, z], r + 0.6, 0.5), (px, y) => 8.4 - y), colors: IRON, base: 3, seam: 1 },
];
const painterParts = (leaf) => [
  { form: join(stick([-11, 0, 6], [-7.6, 34, 0], 1.4), stick([11, 0, 6], [7.6, 34, 0], 1.4), stick([-11, 0, -9], [-7.6, 34, -2], 1.2), stick([11, 0, -9], [7.6, 34, -2], 1.2)), colors: PINE, base: 2.6, paint: post },
  ...[7, 15, 23].map((y) => ({ form: box([0, y, 5.2 - y * 0.16], [10.6 - y * 0.1, 1, 2.2], 0.3), colors: PINE, base: 2.9, seam: 1, paint: sawn })),
  { form: box([0, 34.6, -0.6], [10, 1.2, 5], 0.4), colors: PINE, base: 3, seam: 1, paint: sawn },
  ...potParts([2, -0.6], CREAM, 3.8).map(({ form, paint, ...part }) => ({ ...part, form: (x, y, z) => form(x, y - 35.6, z), paint: paint && ((x, y, z, n) => paint(x, y - 35.6, z, n)) })),
  ...potParts([20, 6], CREAM),
  ...potParts([-19, 10], BLUEPAINT, 4.4),
  // Le pinceau, posé en travers du pot.
  { form: stick([15, 9.4, 9], [24, 10.4, 3], 0.9, 0.8), colors: OAK, base: 3, seam: 1 },
  { form: stick([14.6, 9.4, 9.2], [12, 8.8, 10.8], 1.6, 1.2), colors: CREAM, base: 3.4, seam: 1 },
  { ...blades([[-26, 2, -1], [8, 15, 0], [28, 0, 1]]), colors: leaf },
];
const painter = (leaf) => () => carve(LADDER.width, LADDER.height, painterParts(leaf), { ...LADDER, ...VIEW });

// ── L'appareil photo de papi, sur son trépied ────────────────────────────────
const TRIPOD = { width: 40, height: 62, foot: 54, cx: 20 };
const tripodParts = () => [
  { form: join(stick([0, 28, 0], [-10, 0, 6], 1.3, 1.1), stick([0, 28, 0], [10, 0, 6], 1.3, 1.1), stick([0, 28, 0], [0, 0, -11], 1.3, 1.1)), colors: PINE, base: 2.6, paint: post },
  { form: cone([0, 27, 0], 2.4, 3.4), colors: GOLD, base: 2.8, seam: 1 },
  { form: box([0, 36, 0], [8.4, 6.4, 5], 0.8), colors: OAK, base: 2.8, seam: 1, paint: (x, y, z, n) => (n[2] > 0.7 && (Math.abs(Math.abs(x) - 7) < 0.6 || Math.abs(Math.abs(y - 36) - 5) < 0.6) ? { colors: GOLD, by: 0.4 } : wood(x, y, z)) },
  // Vu de dos : la vitre, et le voile noir rabattu.
  { form: box([0, 36, 5.2], [4.6, 3.6, 0.7], 0.3), colors: STEEL, base: 3, seam: 1, paint: (x, y) => (Math.abs(x - y + 35) < 1.2 ? 1.4 : -0.6) },
  { form: join(box([0, 43, -1], [9, 1.2, 5.4], 1), box([-9, 37.6, -1], [1, 6, 5], 0.8)), colors: IRON, base: 2.8, seam: 1, paint: (x, y, z) => grain(x, y, z, 3, 4) * 0.8 },
  { form: both(hoop([10.4, 36, 0], 2.2, 0.7), () => -1), colors: GOLD, base: 3, seam: 1 },
];
const tripod = () => carve(TRIPOD.width, TRIPOD.height, tripodParts(), { ...TRIPOD, ...VIEW });

// ── Un nuage de poussière, en sept images ────────────────────────────────────
const DUST = ramp('#8a7460 #b09a82 #cfbea4 #e6d9c0 #f5ecd9 #fffaf0');
/** `size` : 1 couvre un gros objet ; ces couleurs vont du bord dans l'ombre au plein soleil. */
export const cloud = (colors, size = 1) => () => {
  const frames = 7;
  const next = random(41);
  const puffs = Array.from({ length: 13 }, (_, i) => ({ angle: (i / 13) * Math.PI * 2 + next() * 0.5, reach: 0.35 + next() * 0.65, size: 0.7 + next() * 0.6, lift: next() }));
  const [width, height] = [Math.round(72 * size), Math.round(60 * size)];
  return sheet(width, height, frames, 1, (image, frame) => {
    const t = (frame + 0.6) / frames;
    const grow = Math.sqrt(t);
    const thin = clamp((t - 0.45) / 0.55, 0, 1);
    const list = [{ x: 36, y: 40 - t * 6, r: 15 * Math.min(1, t * 2.4) * (1 - thin * 0.9) }, ...puffs.map(({ angle, reach, size: own, lift }) => ({ x: 36 + Math.cos(angle) * reach * 25 * grow, y: 42 + Math.sin(angle) * reach * 10 * grow - lift * 24 * t, r: (4 + 9 * grow) * own * (1 - thin * 0.88) }))].map(({ x, y, r }) => ({ x: x * size, y: y * size, r: r * size })).filter(({ r }) => r > 1.4);
    const at = (x, y) => {
      let best = null;
      for (const puff of list) {
        const [u, v] = [(x - puff.x) / puff.r, (y - puff.y) / puff.r];
        const d = u * u + v * v;
        if (d < 1 && (!best || puff.y + Math.sqrt(1 - d) * puff.r > best.z)) best = { u, v, d, z: puff.y + Math.sqrt(1 - d) * puff.r };
      }
      return best;
    };
    for (let y = 0; y < height; y++)
      for (let x = 0; x < width; x++) {
        const hit = at(x + 0.5, y + 0.5);
        if (!hit) continue;
        const isRim = !at(x + 1.5, y + 0.5) || !at(x + 0.5, y + 1.5) || !at(x - 0.5, y + 0.5) || !at(x + 0.5, y - 0.5);
        const light = 3.2 - hit.u * 0.9 - hit.v * 1.5 + valueNoise(x / 3, y / 3, 5) * 0.5;
        image.set(x, y, isRim ? colors[0] : colors[clamp(Math.round(light), 1, 5)]);
      }
  });
};

export const WORKS = { envelope, works_can: can, hammer, paintbrush, plank, works_bench: bench(LEAF.summer), works_paint: painter(LEAF.summer), works_tarp: tarpaulin, photo_tripod: tripod, dust: cloud(DUST) };
export const WORKS_SEASONS = {
  works_bench_autumn: bench(LEAF.autumn),
  works_bench_winter: () => snowOn(bench(LEAF.snow)(), 2),
  works_paint_autumn: painter(LEAF.autumn),
  works_paint_winter: () => snowOn(painter(LEAF.snow)(), 2),
};
export const WORKS_SHADOWS = {
  works_bench: shadowOf(benchParts(LEAF.summer), BENCH, { wide: 50, tall: 34, deep: 28 }),
  works_paint: shadowOf(painterParts(LEAF.summer), LADDER, { wide: 34, tall: 50, deep: 20 }),
  photo_tripod: shadowOf(tripodParts(), TRIPOD, { wide: 16, tall: 48, deep: 16 }),
};
