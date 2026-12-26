// Les buissons : des dômes de touffes de feuilles qui se chevauchent, éclairés d'en haut à gauche, chacun avec son port, son vert, ses fleurs ou ses baies, aux quatre saisons.
import { Raster, clamp, lerp, random, TAU } from './kit.mjs';
import { BARK, LEAF, pixels, ramp } from './art.mjs';
import { Shade, shadeSheet } from './shade.mjs';
import { treeSheet } from './trees.mjs';

const [W, H, FOOT] = [58, 52, 47];

// ── Feuillages ───────────────────────────────────────────────────────────────
const SEA = ramp('#0f2a3e #14474c #1b6353 #2c8060 #4ba277 #86c795 #c6ebb8');
const LIME = ramp('#17333a #25573a #3b7a35 #63a038 #93c645 #c3e063 #ebf59a');
const PLUM = ramp('#2c1230 #571a3c #86253f #b53a44 #d95f50 #f08c68 #ffc79a');
const RUST = ramp('#3a1530 #671f33 #96322e #c4502d #e2793a #f3a553 #ffd68c');
const GLOSSY = ramp('#0c2333 #103c3c #145440 #1f6e44 #3a8f50 #7fc476 #d8f5c0');
const OLIVE = ramp('#40252a #6c4a2c #8d6d30 #a98f3b #c6b04f #dfcf74 #f6ecab');

// ── Fleurs et baies ──────────────────────────────────────────────────────────
const PINK = ramp('#7a1f56 #bb3f80 #e96fa4 #ff9fc4 #ffc9dd #fff0f4');
const WHITE = ramp('#5c6b9c #93a5cf #c6d4ee #e9f0fb #ffffff #ffffff');
const BLUE = ramp('#2a3288 #4454bd #6a82e4 #93aef6 #c1d5ff #f0f6ff');
const LILAC = ramp('#4a2583 #7443b4 #9f6dda #c49af0 #e2c6fb #faf0ff');
const YELLOW = ramp('#8a4a12 #cc7f16 #f2b01f #ffd63d #fff07c #fffce0');
const RED = ramp('#5c1027 #a01c30 #d83440 #f4605a #ff9a86 #ffe0d0');
const BERRY = ramp('#1c1c56 #2f3a92 #4a63c8 #7393ea #b4ccff #ffffff');

const SNOW = ramp('#a9c2e4 #cfe0f3 #e9f3fc #ffffff #ffffff');
/** Le feuillage sous la neige : un vert sourd et bleuté. */
const FROST = ramp('#1d3350 #2c4c66 #3f6a78 #58888a #7ba7a1 #a6c9bd #d3e8dc');

const toneOf = (colors, k) => colors[clamp(Math.round(k), 0, colors.length - 1)];
/** Un bouquet de fleurettes serrées, au bord irrégulier : on voit les feuilles entre elles. */
const head = (r) => (image, x, y, colors, dim, k) => {
  const next = random(k * 13 + 5);
  const florets = [[0, 0], ...Array.from({ length: 7 }, (_, i) => { const a = (i / 7) * TAU + next() * 0.5; const d = r * (0.62 + next() * 0.2); return [Math.cos(a) * d, Math.sin(a) * d * 0.78]; })].sort((a, b) => a[1] - b[1]);
  image.ellipse(x, y + 0.6, r * 0.86, r * 0.74, (px, py, u, v) => toneOf(colors, 1.6 - dim * 0.9 - u * 0.5 - v * 0.9));
  for (const [dx, dy] of florets) {
    const [fx, fy] = [Math.round(x + dx), Math.round(y + dy)];
    const light = 2.9 - dim * 1.2 - (dx / r) * 0.9 - (dy / r) * 1.3;
    for (const [ox, oy, by] of [[0, 1, -1.2], [1, 0, -0.5], [-1, 0, 0.2], [0, -1, 0.5], [0, 0, 1]]) image.set(fx + ox, fy + oy, toneOf(colors, Math.max(0.6, light + by)));
  }
};
/** Une grappe dressée, large en bas et fine en haut. */
const spike = (image, x, y, colors, dim) => {
  for (let k = 0; k < 8; k++) {
    const half = k < 2 ? k : k > 6 ? 1 : 2;
    for (let dx = -half; dx <= half; dx++) image.set(Math.round(x + dx), Math.round(y - 5 + k), toneOf(colors, 3 - dim - dx * 0.5 - k * 0.12 + ((dx + k * 2 + 9) % 3 === 0 ? 0.9 : (dx + k * 2 + 9) % 3 === 1 ? -0.7 : 0)));
  }
};
const drawn = (list, marks) => (image, x, y, colors, dim, k) => {
  const rows = list[k % list.length];
  pixels(image, Math.round(x - rows[0].length / 2), Math.round(y - rows.length / 2), rows, Object.fromEntries(Object.entries(marks).map(([mark, at]) => [mark, typeof at === 'string' ? at : toneOf(colors, at - dim)])));
};
/** Une rose épanouie : des pétales qui s'enroulent autour du cœur. */
const rose = drawn([['..aab..', '.aabbb.', 'aabccbb', 'abcddcb', 'bbcdcbc', '.bbbcc.', '..cdd..'], ['..ab..', '.abbb.', 'abdcbb', 'abccbc', '.bbbc.', '..cc..']], { a: 4, b: 3, c: 2, d: 1 });
const blossom = drawn([['..a....', '.aaa.a.', '.abaaaa', 'aaayba.', 'abaaaaa', '.a.aab.', '...ab..'], ['..a..', 'aaaaa', '.aya.', 'aabab', '.b.b.'], ['.a.', 'aya', '.b.']], { a: 4, b: 2.6, y: '#ffc93a' });
const golden = drawn([['.aa.', 'aabb', '.bc.'], ['aa', 'bc'], ['.a.', 'aab', '.cb']], { a: 4, b: 3, c: 1.6 });
const berries = drawn([['.ab....', 'aebbab.', 'bbcaebb', '.c.bbbc', '....cc.'], ['..ab.', '.aebb', 'abbbc', 'ebc..', 'bbc..', '.c...'], ['.ab', 'aeb', 'bbc', '.c.']], { a: 3, b: 2, c: 0.6, e: 5 });

// ── Le feuillage ─────────────────────────────────────────────────────────────
/** Lumière sur une boule, vue de face : 1 en plein soleil, sous 0 à l'ombre. */
const sun = (u, v) => -0.44 * u - 0.8 * v + 0.42 * Math.sqrt(Math.max(0, 1 - u * u - v * v));

/** Une masse creuse d'ombre celle qui est derrière elle, tout contre son sommet. */
const buried = (x, y, ahead) => Math.max(0, ...ahead.map(([cx, cy, rx, ry]) => clamp((1.42 - Math.hypot((x - cx) / rx, (y - cy) / ry)) * 2.4, 0, 1) * 0.7));

/** Les touffes d'un dôme : des rangs décalés, plus serrés vers le bord, chacune un peu de travers. */
const tuftsOf = ({ domes, seed, size }) => {
  const next = random(seed * 17 + 3);
  return domes.flatMap(([cx, cy, rx, ry], layer) => {
    const list = [];
    const rows = Math.max(2, Math.round((ry * 2) / (size * 1.02)));
    for (let row = 0; row <= rows; row++) {
      const v = -0.9 + (row / rows) * 1.75;
      const wide = Math.sqrt(Math.max(0, 1 - v * v)) * (rx - size * 0.95);
      const count = Math.max(1, Math.round((wide * 2) / (size * 1.32)) + (row % 2)) + (row === 0 ? 1 : 0);
      for (let i = 0; i < count; i++) {
        const u = count === 1 ? 0 : (i / (count - 1)) * 2 - 1;
        const [x, y] = [clamp(cx + u * wide + (next() - 0.5) * 1.6, size + 1.5, W - size - 2.5), cy + v * (ry - size * 0.75) + Math.abs(u) * 1.2 + (next() - 0.5) * 1.4];
        list.push({ x, y, r: size * (0.8 + (row / rows) * 0.26 + next() * 0.16), turn: next() * TAU, order: layer * 100 + y, sun: sun((x - cx) / rx, (y - cy) / ry) - buried(x, y, domes.slice(layer + 1)) - Math.max(0, y - FOOT + 11) * 0.045, leaves: 5 + Math.floor(next() * 2) });
      }
    }
    return list;
  }).sort((a, b) => a.order - b.order);
};

/** Une touffe : une rosace de feuilles bombée, claire en haut, creusée dessous. `sharp` : feuilles pointues. */
const paintTuft = (image, { x, y, r, turn, sun: glow, leaves }, colors, sharp) => {
  const flat = 0.84;
  for (let py = Math.floor(y - r - 2); py <= y + r + 2; py++) for (let px = Math.floor(x - r - 2); px <= x + r + 2; px++) {
    if (py >= FOOT) continue;
    const [u, v] = [(px - x) / r, (py - y) / (r * flat)];
    const away = Math.hypot(u, v);
    const at = ((((Math.atan2(v, u) + turn) / TAU) * leaves) % 1 + 1) % 1;
    const petal = 1 - Math.abs(at * 2 - 1);
    if (away > 0.84 + (sharp ? petal * 0.4 : Math.sqrt(petal) * 0.26)) continue;
    const seam = away > 0.42 && petal * away < (sharp ? 0.2 : 0.17) ? 1.1 : 0;
    const side = away > 0.3 && at > 0.5 ? 0.3 : 0;
    const light = 0.55 + clamp((glow + 0.62) / 1.5, 0, 1) * 4.1 + sun(u * 0.85, v * 0.85) * 1.75 - seam - side - (v > 0.55 ? 0.8 : 0);
    image.set(px, py, colors[clamp(Math.round(light), 0, 6)]);
  }
};

/** Le contour prend la couleur du feuillage : léger au soleil, profond à l'ombre. */
const rim = (image, colors) => {
  const edge = [];
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    if (image.opaque(x, y)) continue;
    const [above, below, left, right] = [[0, -1], [0, 1], [-1, 0], [1, 0]].map(([dx, dy]) => image.opaque(x + dx, y + dy));
    if (above || below || left || right) edge.push([x, y, (below || right) && !above && !left ? colors[1] : colors[0]]);
  }
  for (const [x, y, color] of edge) image.set(x, y, color);
};

/** Choisit les touffes qui fleurissent : au soleil d'abord, jamais deux voisines, jamais au ras du sol. */
const budding = (tufts, { count, gap }, seed) => {
  const next = random(seed * 31 + 7);
  const chosen = [];
  const open = tufts.filter(({ y, sun: glow }) => y < FOOT - 9 && glow > -0.2).map((tuft) => ({ tuft, rank: next() - tuft.sun * 0.5 })).sort((a, b) => a.rank - b.rank);
  for (const { tuft } of open) if (chosen.length < count && !chosen.some(({ x, y }) => Math.hypot(x - tuft.x, (y - tuft.y) * 1.15) < gap)) chosen.push(tuft);
  return new Map(chosen.map((tuft, k) => [tuft, k]));
};

/** Un buisson reste bas : on le regarde d'au-dessus, et un Pokémon dépasse derrière. */
const SQUAT = 0.74;
const low = (y) => FOOT - (FOOT - y) * SQUAT;
const settled = ({ domes, twigs, ...form }) => ({ ...form, domes: domes.map(([x, y, rx, ry]) => [x, low(y), rx, ry * 0.86]), twigs: twigs?.map(([x0, x1, y]) => [x0, x1, low(y)]) });

/** Un buisson. `domes` : ses masses [x, y, largeur, hauteur], du fond vers l'avant ; `size` : taille des touffes ; `twigs` : ses tiges, si l'on voit son pied. */
const shrub = (form, colors, blooms = [], season = 'summer') => {
  const { domes, seed = 5, size = 5, sharp = false, twigs } = settled(form);
  const isSnowy = season === 'winter';
  const image = new Raster(W, H);
  for (const [x0, x1, y1] of twigs ?? []) image.stroke([x0, FOOT], [(x0 + x1) / 2 - 1, (FOOT + y1) / 2], [x1, y1], 2.3, 1.5, (x, y, u) => BARK[clamp(Math.round(2.8 - u * 1.6), 0, 4)]);
  // Le cœur, dans l'ombre, qu'on devine entre les touffes.
  for (const [x, y, rx, ry] of domes) image.ellipse(x, y + 4, rx - 5, ry - 6, (px, py) => (py < FOOT ? colors[1] : null));
  const tufts = tuftsOf({ domes, seed, size });
  const beds = blooms.map((bloom) => budding(tufts, bloom, seed));
  const steps = [];
  for (const tuft of tufts) steps.push({ order: tuft.order, paint: () => {
    paintTuft(image, tuft, colors, sharp);
    // La neige coiffe les touffes qui regardent le ciel.
    if (isSnowy && tuft.sun > 0.3) image.ellipse(tuft.x - 0.4, tuft.y - tuft.r * 0.34, tuft.r * 0.86, tuft.r * 0.5, (px, py, u, v) => (image.opaque(Math.round(px), Math.round(py)) ? SNOW[clamp(Math.round(1.7 - v * 1.3 - u * 0.8 + tuft.sun * 0.8), 0, 4)] : null));
  } });
  // La fleur pousse avec sa touffe : les feuilles du rang suivant viennent la recouvrir un peu.
  blooms.forEach(({ draw, colors: hues, sink = 0.55 }, i) => beds[i].forEach((k, tuft) => steps.push({
    order: tuft.order + size * sink,
    paint: () => draw(image, tuft.x, tuft.y - tuft.r * 0.25, Array.isArray(hues[0]) ? hues[k % hues.length] : hues, clamp(0.75 - tuft.sun, -0.2, 1.2), k),
  })));
  for (const { paint } of steps.sort((a, b) => a.order - b.order)) paint();
  rim(image, colors);
  // L'herbe monte devant le pied : le buisson sort de terre, il n'est pas posé dessus.
  const next = random(seed + 40);
  const [left, right] = twigs ? [W / 2 - 9, W / 2 + 9] : [Math.min(...domes.map(([x, , rx]) => x - rx * 0.86)), Math.max(...domes.map(([x, , rx]) => x + rx * 0.86))];
  const [blade, shade] = { winter: ['#f4faff', '#c3d6ee'], autumn: ['#e6b84a', '#a8782c'] }[season] ?? ['#8fcb55', '#4d9f45'];
  for (let x = Math.round(left); x <= right; x++) {
    if (!image.opaque(x, FOOT - 1)) continue;
    const tall = next() < 0.34 ? 3 + Math.floor(next() * 3) : 1;
    for (let k = 0; k < tall; k++) image.set(x + (k > 2 ? (x % 2 ? 1 : -1) : 0), FOOT - k, k > tall - 3 && tall > 1 ? blade : shade);
  }
  return image;
};

// ── Les ports ────────────────────────────────────────────────────────────────
const ROUND = { domes: [[30, 18, 17, 13], [16, 27, 14, 13], [43, 28, 13, 13], [29, 35, 18, 13]], seed: 5 };
const WIDE = { domes: [[27, 24, 17, 11], [44, 30, 13, 12], [14, 32, 13, 12], [30, 37, 17, 11]], seed: 12 };
const TALL = { domes: [[28, 13, 13, 11], [38, 24, 13, 12], [18, 26, 13, 12], [29, 35, 19, 13]], seed: 23 };
const LOW = { domes: [[21, 32, 13, 10], [38, 33, 13, 10], [12, 39, 11, 9], [30, 40, 15, 8], [47, 40, 10, 8]], seed: 31, size: 4.4 };
const TWIN = { domes: [[23, 20, 16, 14], [15, 33, 13, 13], [30, 35, 15, 12], [46, 38, 11, 10]], seed: 44 };
const LEANT = { domes: [[37, 17, 15, 13], [22, 28, 14, 12], [44, 30, 12, 12], [15, 38, 13, 10], [33, 38, 16, 10]], seed: 57 };
const SMALL = { domes: [[30, 28, 12, 10], [20, 36, 11, 10], [37, 37, 13, 10]], seed: 63, size: 4.8 };
const HEAP = { domes: [[20, 20, 13, 12], [37, 23, 14, 12], [13, 34, 12, 12], [44, 36, 13, 11], [28, 37, 15, 11]], seed: 71 };
const BUSHY = { domes: [[29, 16, 17, 12], [15, 25, 13, 13], [43, 25, 13, 13], [29, 30, 17, 13], [18, 38, 14, 9], [40, 38, 14, 9]], seed: 9 };
const FOUNTAIN = { domes: [[30, 13, 16, 10], [14, 20, 12, 10], [45, 20, 12, 10], [29, 25, 18, 11]], seed: 17, twigs: [[27, 17, 28], [29, 29, 26], [31, 42, 28]] };

const few = (draw, colors, count = 8, gap = 8) => ({ draw, colors, count, gap });
/** Les buissons sauvages : chaque coin de la carte a le sien. Port, vert d'été, couleurs d'automne, fleurs d'été, de printemps et fruits d'automne. */
const WILD = [
  { form: ROUND, leaf: LEAF.summer, fall: LEAF.autumn, bloom: few(blossom, PINK, 10) },
  { form: WIDE, leaf: SEA, fall: LEAF.gold, bloom: few(blossom, WHITE, 9) },
  { form: TALL, leaf: LEAF.summer, fall: RUST },
  { form: LOW, leaf: LIME, fall: OLIVE, bloom: few(golden, YELLOW, 14, 6) },
  { form: TWIN, leaf: SEA, fall: LEAF.autumn, fruit: few(berries, RED, 7, 8) },
  { form: LEANT, leaf: LEAF.summer, fall: LEAF.gold, bloom: few(blossom, LILAC, 9) },
  { form: SMALL, leaf: LIME, fall: RUST },
  { form: HEAP, leaf: LEAF.summer, fall: OLIVE, fruit: few(berries, BERRY, 7, 8) },
];
const wild = (season) => treeSheet(WILD.map(({ form, leaf, fall, bloom, fruit }, i) => {
  if (season === 'spring') return shrub(form, leaf === LIME ? LIME : LEAF.spring, [bloom ? { ...bloom, count: bloom.count + 6, gap: bloom.gap - 1.4 } : few(blossom, i % 2 ? WHITE : PINK, 9)]);
  if (season === 'autumn') return shrub(form, fall, fruit ? [fruit] : [], season);
  if (season === 'winter') return shrub(form, FROST, fruit ? [{ ...fruit, count: 4 }] : [], season);
  return shrub(form, leaf, [bloom ?? fruit].filter(Boolean));
}));

// ── Les espèces de jardin ────────────────────────────────────────────────────
/** Identifiant → port, feuillage, et ce qui le couvre à chaque saison. Un persistant garde ses feuilles sous la neige. */
const GARDEN = {
  bush_hydrangea_blue: { form: { ...ROUND, size: 5.6 }, leaf: LEAF.summer, fall: LEAF.gold, summer: few(head(4.8), [BLUE, BLUE, LILAC], 15, 7.4), autumn: few(head(4.4), ramp('#4a4470 #6c6894 #8f8db2 #b3b0c8 #d2cfdc #efeaf0'), 11, 8) },
  bush_hydrangea_pink: { form: { ...ROUND, size: 5.6, seed: 28 }, leaf: LEAF.summer, fall: LEAF.gold, summer: few(head(4.8), [PINK], 15, 7.4), autumn: few(head(4.4), ramp('#6b3a4c #8f5a62 #b27f7c #cda59a #e3c6b6 #f6e6d8'), 11, 8) },
  bush_snowball: { form: { ...BUSHY, size: 5.4, seed: 17 }, leaf: LEAF.spring, fall: PLUM, summer: few(head(4.4), WHITE, 16, 7), autumn: few(berries, RED, 6, 9) },
  bush_rose: { form: BUSHY, leaf: LEAF.summer, fall: RUST, summer: few(rose, RED, 14, 8), autumn: few(rose, RED, 5, 11) },
  bush_rose_white: { form: { ...BUSHY, seed: 36 }, leaf: SEA, fall: RUST, summer: few(rose, [WHITE, WHITE, ramp('#8a5c4a #c4957a #ecc8a4 #fbe5c4 #fff6e4 #ffffff')], 13, 8), autumn: few(rose, WHITE, 5, 11) },
  bush_lilac: { form: { ...FOUNTAIN, seed: 26 }, leaf: LEAF.summer, fall: LEAF.gold, summer: { ...few(spike, [LILAC], 13, 7) } },
  bush_rhodo: { form: { ...WIDE, size: 5.6 }, leaf: GLOSSY, evergreen: true, summer: few(head(4.4), [ramp('#6a0f4e #a81f72 #db3f97 #f573b6 #ffaed4 #ffe6f0')], 14, 7) },
  bush_broom: { form: { ...FOUNTAIN, seed: 33, size: 4.2, sharp: true }, leaf: LIME, fall: OLIVE, summer: { ...few(golden, YELLOW, 40, 3.8) }, autumn: { ...few(golden, YELLOW, 10, 7) } },
  bush_holly: { form: { ...TALL, sharp: true }, leaf: GLOSSY, evergreen: true, summer: few(berries, RED, 7, 9), autumn: few(berries, RED, 11, 8), winter: few(berries, RED, 10, 8) },
  bush_blueberry: { form: { ...LOW, seed: 14 }, leaf: SEA, fall: PLUM, summer: few(berries, BERRY, 12, 7.4), autumn: few(berries, BERRY, 5, 9) },
  bush_maple: { form: { domes: [[28, 14, 16, 10], [13, 21, 12, 8], [46, 22, 11, 8], [30, 26, 18, 9]], seed: 20, size: 5.2, sharp: true, twigs: [[28, 14, 26], [29, 29, 20], [30, 44, 27]] }, leaf: PLUM, fall: RUST },
};
const named = (spec, season) => {
  const own = spec[season] && [spec[season]];
  if (season === 'summer') return shrub(spec.form, spec.leaf, own ?? []);
  if (season === 'autumn') return shrub(spec.form, spec.evergreen ? spec.leaf : spec.fall, own ?? [], season);
  return shrub(spec.form, FROST, own ?? [], season);
};

export const bush = (colors = LEAF.summer) => shrub(ROUND, colors);

const all = (suffix, season, when = () => true) => Object.fromEntries(Object.entries(GARDEN).filter(([, spec]) => when(spec)).map(([id, spec]) => [id + suffix, () => named(spec, season)]));
export const BUSHES = { bush: () => wild('summer'), ...all('', 'summer') };
export const BUSHES_SEASONS = {
  bush_spring: () => wild('spring'),
  bush_autumn: () => wild('autumn'),
  bush_winter: () => wild('winter'),
  ...all('_autumn', 'autumn'),
  ...all('_winter', 'winter'),
};

/** L'ombre suit les dômes : chacun est une boule, à sa hauteur. */
const shadeOf = (form) => {
  const { domes, seed, twigs } = settled(form);
  const s = new Shade(120);
  const ground = H - FOOT + 5;
  for (const [x, y, rx, ry] of domes) s.ball(x - W / 2, ground, Math.max(ry * 0.7, FOOT - 2 - y), rx, ry);
  s.leafy(seed, { ragged: 0.4, flecks: 0 });
  for (const [x0, x1, y1] of twigs ?? []) s.bar([x0 - W / 2, ground, 0], [x1 - W / 2, ground, FOOT - y1], 2);
  return s.soften(1).touch((t) => (twigs ? t.mound(0, ground, [9, 4], [6, 3], 1) : t.mound(0, ground, [17, 6], [14, 5], 1)));
};
export const BUSHES_SHADOWS = {
  bush: () => shadeSheet(WILD.map(({ form }) => shadeOf(form))),
  ...Object.fromEntries(Object.entries(GARDEN).map(([id, { form }]) => [id, () => shadeOf(form).image()])),
};
