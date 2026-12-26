// La carte du monde de la fenêtre « Explorer » : une île vue d'un peu haut, un pays par lieu, chacun sur son calque.
import { clamp, Raster, TAU, valueNoise } from './kit.mjs';
import { LEAF, NEEDLE, ramp } from './art.mjs';
import { crag } from './alps.mjs';
import { prism } from './cave.mjs';
import { FROST } from './frost.mjs';
import { BLUE, CREAM, DARK, GOLD, OAK, PINK, RED, ROOF, STONE, TEAL } from './gifts.mjs';
import { ball, both, box, carve, cone, cut, egg, hoop, join, stick, turn } from './solid.mjs';
import { SNOW, SUMMIT, summit } from './summit.mjs';
import { VOLCANO } from './volcano.mjs';

export const ATLAS = { width: 320, height: 300 };
const { width: W, height: H } = ATLAS;

const BASALT = ramp('#33232e #4e3840 #6b5054 #806568 #937876 #a88c86');
const VIOLET = ramp('#2b2150 #3f3270 #54458c #6856a2 #7d6ab6 #9a88cc');
const SAND = ramp('#a87848 #cf9f62 #e6c07e #f3d79a #fbe8b8 #fff6d8');
const GRASS = ramp('#2f6b3c #4b8f42 #69aa4a #85bf55 #a3d266 #c3e285');
const WOODS = ramp('#1f5440 #2f7046 #44894c #5b9e50 #77b458 #99ca68');
const HEATH = ramp('#48664a #66855a #839f68 #9db67c #b8cb94 #d2deb2');
const WHITE = ramp('#8fa9d6 #b4cbe9 #d3e2f4 #e6f0fa #f4f9fe #ffffff');
const PARK = ramp('#6b7a3c #8f9c48 #afb858 #c8cc6c #dedd8a #f0eeb0');

/** Un pays : le sol, son cœur, et son poids face à ses voisins. */
const LANDS = {
  snow: { colors: WHITE, at: [62, 74] },
  mountain: { colors: HEATH, at: [160, 62], pull: 4 },
  volcano: { colors: BASALT, at: [260, 74] },
  forest: { colors: WOODS, at: [58, 158] },
  ranch: { colors: GRASS, at: [158, 156], pull: 8 },
  cave: { colors: VIOLET, at: [262, 160] },
  beach: { colors: SAND, at: [104, 238], pull: 2 },
  fair: { colors: PARK, at: [218, 236] },
};

/** Une miniature : les morceaux d'un décor, réduits de `k`. */
const shrink = (parts, k) => parts.map(({ form, paint, ...part }) => ({ ...part, seam: (part.seam ?? 2.2) * k, form: (x, y, z) => form(x / k, y / k, z / k) * k, paint: paint && ((x, y, z, n) => paint(x / k, y / k, z / k, n)) }));
const sculpt = (parts, wide, tall, view = {}) => carve(wide * 2, tall + 16, parts, { foot: tall + 4, reach: 120, plunge: 0.55, punch: 0.5, ink: '#2a1c33', ...view });
const parts = (list, id, k) => shrink(list.find((ware) => ware.id === id).parts(0), k);

const leafy = (x, y, z) => valueNoise((x + z) / 2, (y - z * 0.5) / 1.8, 5) * 1.1;
const oak = (colors, r = 7) => [
  { form: stick([0, 0, 0], [0, r, 0], 1.7, 1.3), colors: DARK, base: 2.4 },
  { form: join(ball([0, r * 1.75, 0], r), ball([-r * 0.7, r * 1.35, 1], r * 0.66), ball([r * 0.75, r * 1.3, 1], r * 0.62)), colors, base: 2.5, paint: leafy },
];
const fir = (colors, h = 20, isWhite = false) => [
  { form: stick([0, 0, 0], [0, 4, 0], 1.6, 1.4), colors: DARK, base: 2.4 },
  ...[[0.14, 0.46, 0.34], [0.36, 0.42, 0.27], [0.58, 0.42, 0.19]].map(([y, tall, r]) => ({ form: cone([0, y * h, 0], tall * h, r * h, 0.3), colors, base: 2.3, seam: 0.8, paint: (x, py, z) => (isWhite && valueNoise((x + z) / 2.4, py / 2.4, 7) > -0.15 ? { colors: SNOW, by: 1 } : leafy(x, py, z) * 0.7) })),
];
const palm = (lean = 5) => [
  { form: join(stick([0, 0, 0], [lean * 0.4, 9, 0], 1.8, 1.4), stick([lean * 0.4, 9, 0], [lean, 18, 0], 1.4, 1.1)), colors: OAK, base: 3, paint: (x, y) => (Math.floor(y / 2) % 2 ? 0.5 : -0.5) },
  { form: join(...Array.from({ length: 7 }, (_, i) => { const a = (i / 7) * TAU + 0.3; const [c, s] = [Math.cos(a), Math.sin(a)]; return join(stick([lean, 18, 0], [lean + c * 6, 20.4, s * 6], 1.2, 1.7), stick([lean + c * 6, 20.4, s * 6], [lean + c * 11, 15.6, s * 11], 1.7, 0.5)); })), colors: LEAF.summer, base: 3, seam: 1 },
];
/** Une maisonnette : murs clairs, toit à deux pans qui déborde, porte et fenêtres allumées. */
const cottage = (roof, [w, h, d], wall = CREAM) => {
  const pitch = (y, x) => (y - h - w * 0.86) * 0.74 + Math.abs(x) * 0.7;
  return [
    { form: box([0, h / 2, 0], [w, h / 2, d], 0.4), colors: wall, base: 2.8, paint: (x, y, z, n) => (n[2] < 0.6 ? 0 : Math.abs(x) < w * 0.22 && y < h * 0.72 ? { colors: DARK, by: 0.4 } : Math.abs(Math.abs(x) - w * 0.62) < w * 0.18 && y > h * 0.34 && y < h * 0.72 ? { colors: GOLD, by: 1.6 } : y < 1.6 ? { colors: STONE, by: 0 } : 0) },
    { form: both((x, y) => pitch(y, x), box([0, h + w * 0.4, 0], [w + 2.4, w, d + 2], 0), (x, y) => h - 1.4 - y), colors: roof, base: 2.7, seam: 1, paint: (x, y, z, n) => (n[2] > 0.7 ? { colors: Math.abs(pitch(y, x)) < 1.6 ? roof : wall, by: Math.hypot(x, y - h - w * 0.28) < w * 0.17 ? 3 : 0 } : Math.floor((y + 40) / 2.2) % 2 ? 0.4 : -0.5) },
  ];
};
const tent = (one, two, r = 10, h = 11) => [
  { form: cone([0, 0, 0], h, r, r * 0.96), colors: CREAM, base: 2.9, paint: (x, y, z) => (Math.floor((Math.atan2(z, x) / TAU + 1) * 14) % 2 ? { colors: one, by: 0.5 } : 0) },
  { form: cone([0, h - 1, 0], h * 0.95, r * 1.2, 0.6), colors: CREAM, base: 2.8, seam: 1, paint: (x, y, z) => (Math.floor((Math.atan2(z, x) / TAU + 1) * 14) % 2 ? { colors: one, by: 0.3 } : 0) },
  { form: stick([0, h * 1.9, 0], [0, h * 2.4, 0], 0.7), colors: DARK },
  { form: egg([2.6, h * 2.32, 0], [2.8, 1.6, 0.8]), colors: two, base: 3 },
];
const wheel = () => {
  const [y, r] = [27, 20];
  const cabins = Array.from({ length: 8 }, (_, i) => [Math.cos((i / 8) * TAU + 0.2) * r, y + Math.sin((i / 8) * TAU + 0.2) * r, [RED, GOLD, TEAL, PINK][i % 4]]);
  return [
    { form: join(stick([-11, 0, 4], [0, y, 4], 1.5), stick([11, 0, 4], [0, y, 4], 1.5), stick([-11, 0, -4], [0, y, -4], 1.4), stick([11, 0, -4], [0, y, -4], 1.4)), colors: CREAM, base: 2.6 },
    { form: join(hoop([0, y, 0], r, 1.3), hoop([0, y, 0], r * 0.55, 0.7), ...cabins.map(([x, cy]) => stick([0, y, 0], [x, cy, 0], 0.6))), colors: ROOF, base: 3.4, seam: 1 },
    { form: ball([0, y, 5], 3), colors: GOLD, base: 3 },
    ...cabins.map(([x, cy, colors]) => ({ form: join(box([x, cy - 3.4, 1.6], [2.8, 2.2, 2.4], 1), egg([x, cy - 0.6, 1.6], [3.4, 1.6, 2.8])), colors, base: 3, seam: 0.8 })),
    { form: box([0, 1.2, 1], [15, 1.4, 7], 0.6), colors: OAK, base: 3 },
  ];
};
const cavern = () => [
  { form: cut(join(crag([0, 13, -6], [34, 27, 20], 5), crag([-24, 7, 2], [16, 15, 13], 8), crag([25, 7, 1], [15, 13, 12], 11)), (x, y, z) => Math.max(egg([1, 5, 12], [11, 15, 22])(x, y, z), -y - 1)), colors: ramp('#1a1434 #2f2656 #463a78 #5f5096 #7d6cb4 #a392d2 #cfc4ee'), base: 2.3, paint: (x, y, z, n) => (Math.hypot((x - 1) / 11.4, (y - 5) / 15.4) < 1 && z < 12 ? { colors: ramp('#120c24 #1c1438 #2a1f50'), by: -1.4 } : valueNoise((x + z) / 4, y / 3, 6) * 0.9 + (n[1] > 0.75 ? 0.5 : 0)) },
  ...[[-7, 12, 17, 3.4, -0.2], [-1, 15, 9, 2.4, 0.1], [9, 13, 14, 3, 0.26], [-15, 15, 9, 2.4, -0.4], [16, 15, 8, 2.2, 0.3]].map(([x, z, h, r, a], i) => prism([x, z], h, r, i % 2 ? BLUE : ramp('#3c1a78 #6a36b8 #9a62e2 #c493f6 #e4c6ff #f8ecff #ffffff'), [a, 0.1], i + 1)),
];
const parasol = (colors) => [{ form: stick([0, 0, 0], [1.4, 11, 0], 0.8), colors: CREAM, base: 3 }, { form: both(egg([1.6, 10, 0], [8, 6, 8]), (x, y) => 10 - y), colors: CREAM, base: 3, paint: (x, y, z) => (Math.floor((Math.atan2(z, x - 1.6) / TAU + 1) * 8) % 2 ? { colors, by: 0.4 } : 0) }];
const jetty = () => [{ form: join(box([0, 3, 0], [5, 0.9, 17], 0.2), ...[-14, -4, 6, 15].flatMap((z) => [stick([-5, 0, z], [-5, 5.4, z], 1.1), stick([5, 0, z], [5, 5.4, z], 1.1)])), colors: OAK, base: 3, paint: (x, y, z) => (Math.abs(((z % 3) + 3) % 3) < 0.8 ? -1 : 0) }];
const boat = () => [{ form: cut(egg([0, 2, 0], [10, 4.4, 5]), egg([0, 4.6, 0], [8, 3.4, 3.6]), (x, y) => y - 5), colors: ROOF, base: 3 }, { form: stick([0, 1, 0], [0, 20, 0], 0.7), colors: DARK }, { form: both(turn((x, y, z) => Math.abs(z) - 0.8, 0.2, [0, 2]), (x, y) => Math.max(1 - x, x - 1 + (y - 18) * 0.62, 6 - y)), colors: CREAM, base: 3.4 }];
const rockery = (colors, seed) => [{ form: join(crag([0, 3, 0], [7, 6, 5], seed), crag([6, 1, 3], [4, 4, 3], seed + 3)), colors, base: 2.4 }];

/** Ce qui se dresse dans chaque pays : [morceaux, x, y du pied, demi-largeur, hauteur, vue]. */
const scenes = () => {
  const grove = (list, make, wide = 13, tall = 26) => list.map(([x, y, ...rest]) => [make(...rest), x, y, wide, tall]);
  const white = (h) => fir(NEEDLE.summer, h, true);
  const green = (h) => fir(NEEDLE.summer, h);
  const wood = (r, colors = LEAF.summer) => oak(colors, r);
  return {
    snow: [[parts(FROST, 'frost_palace', 0.42), 60, 78, 34, 66], [parts(SUMMIT, 'alp_pal', 0.42), 92, 84, 13, 24], [parts(SUMMIT, 'alp_igloo', 0.4), 36, 88, 20, 22],
      ...grove([[24, 66, 20], [32, 58, 17], [96, 62, 21], [104, 72, 17], [22, 98, 18], [47, 100, 17], [80, 98, 20], [90, 47, 17], [44, 48, 16]], white)],
    mountain: [[[summit([-20, -6], 52, 25, 4, -0.03), summit([22, -4], 44, 23, 9, 0.04), summit([0, 4], 70, 30, 7)], 160, 70, 58, 92], [parts(SUMMIT, 'alp_refuge', 0.3), 186, 86, 20, 30], ...grove([[128, 82, 17], [136, 90, 19], [146, 86, 15], [202, 80, 17], [122, 70, 15], [204, 94, 15], [196, 62, 14]], green)],
    volcano: [[parts(VOLCANO, 'volc_mount', 0.56), 262, 82, 52, 94], [parts(VOLCANO, 'volc_skull', 0.3), 232, 98, 17, 24], ...[[222, 74], [300, 92], [286, 102], [230, 56]].map(([x, y], i) => [i % 2 ? rockery(ramp('#1a121c #33232e #4e3840 #6b5054 #8d6e6c #b59590 #dcc6bc'), 3 + i) : parts(VOLCANO, 'volc_organ_small', 0.42), x, y, 16, 22]), [parts(VOLCANO, 'volc_tree', 0.28), 246, 102, 15, 26]],
    forest: [[wood(13), 56, 158, 22, 42], ...grove([[28, 142, 8], [42, 136, 9], [72, 138, 8], [86, 146, 8], [24, 164, 9], [90, 166, 9], [34, 180, 9], [76, 178, 8], [52, 188, 8], [94, 184, 8], [66, 126, 7]], wood, 17, 30), ...grove([[34, 156, 22], [80, 158, 22], [58, 176, 20], [22, 184, 18], [98, 134, 19], [44, 168, 17]], green)],
    ranch: [[cottage(BLUE, [13, 13, 10]), 146, 158, 24, 40], ...grove([[122, 146, 7], [112, 184, 6], [172, 134, 6], [204, 184, 7], [118, 164, 6], [160, 188, 6]], wood, 15, 26), [[{ form: join(...Array.from({ length: 9 }, (_, i) => stick([-32 + i * 8, 0, 0], [-32 + i * 8, 5, 0], 1)), box([0, 3.4, 0], [33, 0.7, 0.5], 0)), colors: CREAM, base: 3 }], 158, 178, 40, 10]],
    home: [[cottage(ROOF, [9, 10, 8]), 188, 166, 18, 32]],
    cave: [[cavern(), 262, 166, 50, 52], ...[[222, 158], [302, 174], [232, 182]].map(([x, y], i) => [rockery(ramp('#1a1434 #2f2656 #463a78 #5f5096 #7d6cb4 #a392d2 #cfc4ee'), 12 + i), x, y, 14, 14]), ...[[244, 186], [288, 186]].map(([x, y], i) => [[prism([0, 0], 11, 2.4, i ? BLUE : PINK, [0.1, 0], 3), prism([4, 2], 7, 2, i ? BLUE : PINK, [0.34, 0], 5), prism([-4, 1], 7, 2, i ? BLUE : PINK, [-0.34, 0], 6)], x, y, 11, 16])],
    beach: [[jetty(), 92, 284, 10, 22], [boat(), 54, 276, 14, 26], [parasol(RED), 98, 240, 12, 18], [parasol(BLUE), 122, 250, 12, 18], ...grove([[72, 226, 5], [60, 238, -5], [138, 236, 5], [84, 250, -4], [112, 222, 4]], palm, 16, 26)],
    fair: [[wheel(), 230, 238, 28, 56], [tent(RED, GOLD), 194, 240, 16, 32], [tent(TEAL, RED, 8, 9), 258, 250, 14, 28], [tent(GOLD, BLUE, 7, 8), 212, 256, 13, 25], ...grove([[172, 228, 7], [272, 230, 7], [178, 256, 6], [242, 266, 6]], wood, 15, 26)],
  };
};

/** Hauteur de côte : positive sur l'île. */
const coast = (x, y) => {
  const [u, v] = [(x - W / 2 - 2) / 146, (y - 160) / 122];
  const a = Math.atan2(v, u);
  return (1 - Math.hypot(u, v) ** 1.0 * (1 - 0.1 * Math.abs(Math.sin(a * 2))) + valueNoise(x / 34, y / 30, 21) * 0.1 + valueNoise(x / 11, y / 10, 4) * 0.035) * 100;
};
const landAt = (x, y) => {
  let [best, who, second] = [Infinity, null, Infinity];
  const [px, py] = [x + valueNoise(x / 20, y / 20, 31) * 11, (y + valueNoise(x / 18, y / 18, 47) * 9) * 1.12];
  for (const [id, { at, pull = 0 }] of Object.entries(LANDS)) {
    const d = Math.hypot(px - at[0], py - at[1] * 1.12) - pull;
    if (d < best) [second, best, who] = [best, d, id];
    else second = Math.min(second, d);
  }
  return [who, second - best];
};
/** Les chemins de l'île, tous partis du ranch. */
const ROADS = [[[166, 178], [150, 204], [110, 232]], [[170, 178], [196, 206], [214, 240]], [[140, 172], [108, 176], [64, 194]], [[196, 172], [226, 176], [262, 180]], [[166, 146], [162, 112], [164, 88]], [[150, 104], [110, 104], [64, 92]], [[176, 104], [216, 108], [256, 104]]];
const onRoad = (x, y) => ROADS.some((road) => road.slice(1).some((b, i) => { const a = road[i]; const [dx, dy] = [b[0] - a[0], b[1] - a[1]]; const t = clamp(((x - a[0]) * dx + (y - a[1]) * dy) / (dx * dx + dy * dy), 0, 1); return Math.hypot(x - a[0] - dx * t + valueNoise(x / 9, y / 9, 8) * 3, (y - a[1] - dy * t) * 1.3) < 2.4; }));

/** La mer, ses hauts-fonds, l'écume, et l'ombre de l'île dans l'eau. */
export function atlasSea() {
  const image = new Raster(W, H);
  const SEA = ramp('#1f5fa8 #2874ba #3189c8 #45a2d8 #6cc3e6 #a5e2f2 #eafaff');
  for (let y = 0; y < H; y++)
    for (let x = 0; x < W; x++) {
      const c = coast(x, y);
      if (coast(x, y - 5) > 0 && c <= 0) { image.set(x, y, coast(x, y - 4) > 0 ? '#c99a62' : '#eafaff'); continue; }
      const wave = valueNoise(x / 13, y / 6, 3);
      const glint = valueNoise(x / 5, y / 1.6, 9) > 0.62 && wave > 0.1;
      const foam = Math.abs(c + 7 + wave * 2) < 0.9;
      image.set(x, y, foam ? SEA[5] : SEA[clamp(Math.round((c > -5 ? 4 : c > -12 ? 3 : c > -24 ? 2 : 1) + wave * 0.6 + (glint ? 1.4 : 0)), 0, 6)]);
    }
  return image;
}

const stamp = (image, sprite, x, y) => { for (let v = 0; v < sprite.height; v++) for (let u = 0; u < sprite.width; u++) if (sprite.opaque(u, v)) image.set(x + u, y + v, sprite.get(u, v)); };

/** Un pays et ses miniatures, sur un calque transparent de la taille de la carte. */
export function atlasLand(id) {
  const image = new Raster(W, H);
  const colors = LANDS[id]?.colors;
  const things = [...scenes()[id]].sort((a, b) => a[2] - b[2]);
  if (colors)
    for (let y = 0; y < H; y++)
      for (let x = 0; x < W; x++) {
        const c = coast(x, y);
        const [land, edge] = landAt(x, y);
        if (c <= 0 || land !== id) continue;
        const isFront = landAt(x, y + 1)[0] !== id || coast(x, y + 1) <= 0;
        const tuft = valueNoise(x / 1.4, y / 1.2, 13) > 0.66;
        const tone = 3 + valueNoise(x / 15, y / 11, 17) * 1.3 + (tuft ? (id === 'beach' ? -0.8 : 1) : 0) + (c < 3 ? 1 : 0) - (edge < 2.4 ? 1.2 : 0);
        image.set(x, y, onRoad(x, y) ? (id === 'snow' ? ['#a9bee2', '#bccdea'] : id === 'volcano' || id === 'cave' ? ['#a0705a', '#b98a68'] : ['#d9ab6c', '#ecc88a'])[valueNoise(x / 3, y / 2, 3) > 0 ? 1 : 0] : isFront ? colors[1] : colors[clamp(Math.round(tone), 1, 5)]);
      }
  if (id === 'ranch') for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const d = Math.hypot((x - 136) / 11, (y - 171) / 4.6) + valueNoise(x / 4, y / 4, 6) * 0.16; if (d < 1) image.set(x, y, d > 0.82 ? '#2f6b3c' : valueNoise(x / 4, y / 1.6, 5) > 0.4 ? '#a5e2f2' : '#45a2d8'); }
  for (const [, x, y, wide] of things) {
    const r = wide * 0.62;
    for (let v = -r * 0.36; v <= r * 0.36; v++) for (let u = -r; u <= r * 1.3; u++) if (Math.hypot((u - r * 0.15) / (r * 1.15), v / (r * 0.36)) < 1 && (id === 'home' || image.opaque(x + u, y + v))) image.set(x + u, y + v, 'rgba(34,22,60,0.3)');
  }
  for (const [shapes, x, y, wide, tall, view] of things) stamp(image, sculpt(shapes, wide, tall, view), x - wide, y - tall - 4);
  return image;
}

export const ATLAS_LANDS = [...Object.keys(LANDS), 'home'];
/** Fichier → dessin, comme DECORS. */
export const ATLAS_FILES = Object.fromEntries([['sea', atlasSea], ...ATLAS_LANDS.map((id) => [id, () => atlasLand(id)])].map(([id, draw]) => [`ui/map_${id}.png`, draw]));
