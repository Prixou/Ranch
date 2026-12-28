// Les meubles que l'on peut tourner : leurs côtés et leur dos, sculptés d'après la vue de face.
import { Raster, sheet, valueNoise } from './kit.mjs';
import { LEAF, ramp, WOOD } from './art.mjs';
import { CREAM, PAINT } from './fair.mjs';
import { cartParts, chairParts, ponyParts, ponyRocking, ROCK } from './gifts.mjs';
import { snowOn } from './plants.mjs';
import { ball, box, carve, castOf, cone, facing, join, stick, turn } from './solid.mjs';
import { OAK } from './yard.mjs';

const { coral, blue, yellow, violet, pink, teal, orange } = PAINT;
const BRASS = ramp('#4a2413 #8a4f1d #c47f26 #e8ac38 #f9d264 #ffec9e #fffbe0');
const DRY = ramp('#5a2f2c #84502c #a56d2f #bd8b37 #d0a344 #e2bb58 #f7dc7f');
const YAW = { right: -Math.PI / 2, back: Math.PI, left: Math.PI / 2 };

const flip = (form) => join(form, (x, y, z) => form(-x, y, z));
const wood = (x, y, z) => valueNoise((x + z) * 0.16, y * 0.7, 5) * 0.8;
const post = (x, y, z) => valueNoise((x + z * 0.6) * 0.7, y * 0.14, 4) * 0.9;
/** Un coin de coussin, pincé et passepoilé. */
const pillow = ([x, y, z], colors, lean) => {
  const place = (form) => turn(turn(form, 0.24, [1, 2], [x, y, z]), lean, [0, 1], [x, y, z]);
  return { form: place((px, py, pz) => box([x, y, z], [8.4, 8.4, 3.4], 3)(px, py, pz) - Math.min(1.1, Math.abs((px - x) * (py - y)) * 0.018)), colors, base: 2.7, seam: 1, paint: (px, py) => (Math.max(Math.abs(px - x), Math.abs(py - y)) > 7 || Math.min(Math.abs(px - x), Math.abs(py - y)) < 1.1 ? { colors: CREAM, by: 0.4 } : 0) };
};

/** Le canapé capitonné : dossier cintré, deux coussins, accoudoirs roulés. */
export const sofaParts = () => {
  const crest = (x) => 44 - Math.abs(x / 45) ** 2.4 * 5;
  const stuff = (x, y, z) => valueNoise(x / 6 + y / 5, z / 6 + y / 7, 3) * 0.5;
  return [
    { form: flip(join(cone([41, 0, 15], 7, 1.6, 2.8), cone([41, 0, -16], 7, 1.6, 2.8))), colors: OAK, base: 3 },
    { form: box([0, 7.4, 0], [44, 2.6, 18.4], 0.6), colors: OAK, base: 2.8, seam: 1, paint: wood },
    { form: box([0, 14, 1], [42, 5, 17], 1.6), colors: teal, base: 1.7, seam: 1, paint: stuff },
    { form: flip(box([18.4, 21, 3.4], [18, 4.4, 15.4], 2.6)), colors: teal, base: 2.2, seam: 1, paint: (x, y, z) => (Math.abs(y - 21) < 0.7 ? 1 : stuff(x, y, z)) },
    {
      form: turn((x, y, z) => Math.max(box([0, 27, -15], [44, 20, 5], 3.6)(x, y, z), y - crest(x)), -0.08, [1, 2], [0, 12, -15]),
      colors: teal, base: 1.8, seam: 1,
      paint: (x, y, z, n) => {
        if (y > crest(x) - 4.4) return y > crest(x) - 1.2 ? 0.8 : y < crest(x) - 3.4 ? -1.1 : 0.4;
        if (n[2] < -0.4) return Math.abs(Math.abs(x) - 14.6) < 0.6 || Math.abs(y - 12.4) < 0.7 ? -1.3 : stuff(x, y, z);
        const [u, v] = [((x + 65) % 13) - 6.5, ((y + 60) % 13) - 6.5];
        return Math.abs(Math.abs(u) - Math.abs(v)) < 0.7 ? -1 : 0.2;
      },
    },
    { form: flip(join(stick([44, 27, -13], [44, 27, 14], 6.6), box([44, 17, 1], [5.4, 10, 17], 2))), colors: teal, base: 1.9, seam: 1, paint: (x, y, z) => { const d = Math.hypot(Math.abs(x) - 44, y - 27); return z > 19.4 ? (d < 1.6 ? { colors: BRASS, by: 1 } : d > 4 && d < 5 ? -1.4 : 0) : stuff(x, y, z); } },
    pillow([-27, 33, -5], yellow, 0.2),
    pillow([27, 33, -5], coral, -0.2),
  ];
};

/** Le lit : tête cintrée, oreillers, édredon en patchwork. */
export const bedParts = () => {
  const quilt = [blue, yellow, pink, teal, orange, violet];
  const crest = (x) => 56 - (x / 32) ** 2 * 8;
  const slats = (x, y, z) => { const k = (x + 80) % 8; return (k < 1 ? -1.7 : k < 2 ? 0.7 : 0) + post(x, y, z); };
  const patch = (x, y, z) => {
    // Sur les côtés, le tissu descend : la hauteur prolonge le dessus.
    const [a, b] = [x + Math.sign(x) * Math.max(0, 25 - y) + 72, z + Math.max(0, z > 48 ? 25 - y : 0) + 60];
    const [i, j] = [Math.floor(a / 14.4), Math.floor(b / 15)];
    const [k, l] = [(a % 14.4) - 7.2, (b % 15) - 7.5];
    const colors = quilt[(i * 2 + j * 3) % 6];
    const edge = Math.min(7.2 - Math.abs(k), 7.5 - Math.abs(l));
    if (edge < 0.9) return { colors, by: -1.4 };
    if (edge > 1.6 && edge < 2.6 && Math.floor(a + b) % 3 === 0) return { colors: CREAM, by: 0.6 };
    return (i + j) % 2 ? (Math.hypot(k, l) < 1.7 + Math.cos(Math.atan2(l, k) * 5) * 1.2 ? { colors: CREAM, by: 0.7 } : { colors, by: 0.3 }) : Math.hypot(Math.abs(k) - 1.6, l + 0.8) < 1.9 || (Math.abs(k) + Math.max(0, l) < 3.4 && l > -1) ? { colors: CREAM, by: 0.7 } : { colors, by: 0.3 };
  };
  return [
    { form: join(...[-34, 34].map((x) => cone([x, 0, -50], 51, 3.4, 3))), colors: OAK, base: 3, paint: post },
    { form: join(...[-34, 34].map((x) => cone([x, 0, 50], 20, 4, 3.4))), colors: OAK, base: 3, paint: post },
    { form: (x, y, z) => Math.max(box([0, 32, -50], [32, 28, 2.2], 0.6)(x, y, z), y - crest(x)), colors: OAK, base: 2.6, seam: 1, paint: (x, y, z) => (y > crest(x) - 4 ? (y < crest(x) - 3 ? -1.4 : 0.8) : slats(x, y, z)) },
    { form: box([0, 9, 50], [32, 5, 2.2], 0.6), colors: OAK, base: 2.8, seam: 1, paint: wood },
    { form: flip(box([33, 9, 0], [1.8, 4, 48], 0.6)), colors: OAK, base: 2.7, seam: 1, paint: wood },
    { form: box([0, 17, 0], [31, 6, 47], 2), colors: CREAM, base: 3, seam: 1 },
    { form: flip(box([15.4, 25, -36], [14.6, 4.6, 10], 4)), colors: CREAM, base: 3.4, seam: 1, paint: (x, y, z) => valueNoise(x / 5, z / 5, 4) * 0.6 },
    { form: (x, y, z) => box([0, 17, 13], [34.4, 8.6, 35.6], 3.6)(x, y, z) + Math.max(0, 14 - y) * 0.02 * Math.sin((x + z) / 3), colors: blue, base: 1.9, seam: 1, paint: (x, y, z) => (z < -17 ? { colors: CREAM, by: 0.8 } : patch(x, y, z)) },
    { form: join(flip(ball([2.6, 47.4, -47], 3.4)), stick([0, 44.4, -47], [0, 41, -47], 2.9, 0.7)), colors: coral, base: 2.8, seam: 0.8 },
    { form: join(...[-34, 34].flatMap((x) => [ball([x, 54, -50], 4.6), ball([x, 23, 50], 4)])), colors: BRASS, base: 2.9, seam: 1 },
  ];
};

/** Le banc du jardin : des lattes sur deux joues de bois. */
const benchParts = (grass) => {
  const slat = (x, y, z) => wood(x, y, z) * 1.4;
  const tuft = (x, z) => join(stick([x, 0, z], [x - 1, 6, z], 1.1, 0.3), stick([x - 1.6, 0, z], [x - 3.4, 4, z], 1, 0.3), stick([x + 1.6, 0, z], [x + 3.2, 4.4, z], 1, 0.3));
  return [
    { form: flip(join(box([23, 8, 9], [2, 8, 2], 0.4), box([23, 8, -9], [2, 8, 2], 0.4), box([23, 13, 0], [1.6, 1.8, 9], 0.4))), colors: WOOD, base: 2.6, paint: post },
    { form: flip(turn(box([20, 26, -10.4], [2, 14, 1.4], 0.4), -0.12, [1, 2], [0, 14, -10])), colors: WOOD, base: 2.6, seam: 1, paint: post },
    { form: join(...[-6.4, 0.4, 7.2].map((z) => box([0, 16.4, z], [24, 1.5, 2.9], 0.5))), colors: WOOD, base: 3.2, seam: 0.8, paint: slat },
    { form: turn(join(box([0, 26, -8.6], [23, 3.4, 1.4], 0.5), box([0, 35.4, -8.6], [23, 3.4, 1.4], 0.5)), -0.12, [1, 2], [0, 14, -10]), colors: WOOD, base: 3.1, seam: 1, paint: slat },
    { form: flip(join(box([24, 25, 1], [3, 1.6, 11], 0.6), box([24, 20, 9], [1.7, 5, 1.7], 0.4))), colors: WOOD, base: 3.3, seam: 1, paint: slat },
    { form: join(tuft(-24, 12), tuft(23, 12), tuft(-23, -11)), colors: grass, base: 2.8, seam: 1 },
  ];
};

// ── Du volume à l'image ──────────────────────────────────────────────────────
const [W, H, FOOT] = [160, 190, 140];
const views = new Map();
/** Une vue, rognée au plus juste : l'axe du meuble reste au milieu, et son point le plus proche de nous touche le bas. */
const viewOf = (key, parts, side) => {
  const id = `${key}_${side}`;
  if (views.has(id)) return views.get(id);
  const turned = facing(parts(), YAW[side]);
  const full = carve(W, H, turned, { foot: FOOT, reach: 210 });
  let [half, top, low] = [0, H, 0];
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (full.get(x, y)[3] > 0) [half, top, low] = [Math.max(half, W / 2 - x, x + 1 - W / 2), Math.min(top, y), Math.max(low, y + 1)];
  const image = new Raster(half * 2, low - top);
  image.blit(full, half - W / 2, -top);
  const view = { image, snowed: () => { const copy = new Raster(image.width, image.height); copy.blit(image); return copy; }, shadow: () => castOf(turned, { foot: low - FOOT, wide: 66, tall: 108, deep: 66 }).soften(1).image() };
  views.set(id, view);
  return view;
};

const SIDES = Object.keys(YAW);
const pieces = { home_sofa: sofaParts, home_bed: bedParts, gift_armchair: chairParts, gift_pony: ponyParts, gift_cart: cartParts, bench: () => benchParts(LEAF.summer) };
const each = (ids, draw) => Object.fromEntries(ids.flatMap((id) => SIDES.map((side) => draw(id, side))));

/** Le Ponyta à bascule se balance, de quelque côté qu'on le regarde. */
const rocking = (side) => {
  const poses = Array.from({ length: ROCK.poses }, (_, i) => carve(W, H, facing(ponyRocking(i), YAW[side]), { foot: FOOT, reach: 210 }));
  let [half, top, low] = [0, H, 0];
  for (const pose of poses) for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (pose.get(x, y)[3] > 0) [half, top, low] = [Math.max(half, W / 2 - x, x + 1 - W / 2), Math.min(top, y), Math.max(low, y + 1)];
  return sheet(half * 2, low - top, ROCK.poses, 1, (image, i) => image.blit(poses[i], half - W / 2, -top));
};

/** Identifiant et côté → dessin, dans environment/. */
export const TURNS = { ...each(Object.keys(pieces), (id, side) => [`${id}_${side}`, () => viewOf(id, pieces[id], side).image]), ...each(['gift_pony'], (id, side) => [`${id}_${side}`, () => rocking(side)]) };
export const TURNS_SEASONS = {
  ...each(['gift_cart'], (id, side) => [`${id}_${side}_winter`, () => snowOn(viewOf(id, pieces[id], side).snowed(), 3)]),
  ...each(['bench'], (id, side) => [`${id}_${side}_autumn`, () => viewOf('bench_dry', () => benchParts(DRY), side).image]),
  ...each(['bench'], (id, side) => [`${id}_${side}_winter`, () => snowOn(viewOf('bench_snow', () => benchParts(LEAF.snow), side).snowed(), 2)]),
};
export const TURNS_SHADOWS = each(Object.keys(pieces), (id, side) => [`${id}_${side}`, () => viewOf(id, pieces[id], side).shadow()]);
