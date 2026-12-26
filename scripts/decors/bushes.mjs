// Les buissons : des masses rondes de feuilles, chacune avec son port, son vert, ses fleurs ou ses baies, aux quatre saisons.
import { Raster, clamp, lerp, random } from './kit.mjs';
import { BARK, LEAF, outline, pixels, ramp } from './art.mjs';
import { Shade, shadeSheet } from './shade.mjs';
import { crown, treeSheet } from './trees.mjs';

const [W, H, FOOT] = [58, 52, 47];

// ── Feuillages ───────────────────────────────────────────────────────────────
const SEA = ramp('#0f2a3e #14474c #1b6353 #2c8060 #4ba277 #86c795 #c6ebb8');
const LIME = ramp('#17333a #25573a #3b7a35 #63a038 #93c645 #c3e063 #ebf59a');
const PLUM = ramp('#2c1230 #571a3c #86253f #b53a44 #d95f50 #f08c68 #ffc79a');
const RUST = ramp('#3a1530 #671f33 #96322e #c4502d #e2793a #f3a553 #ffd68c');
const GLOSSY = ramp('#0c2333 #103c3c #145440 #1f6e44 #3a8f50 #7fc476 #d8f5c0');
const OLIVE = ramp('#40252a #6c4a2c #8d6d30 #a98f3b #c6b04f #dfcf74 #f6ecab');

const BROAD = [['...hhh.', '.hhbbbb', 'hbbbbbd', 'bbbbdd.', '.ddd...'], ['.hhh...', 'hbbbbb.', 'bbbbbbb', '.dbbbbd', '...ddd.'], ['..hh..', '.hbbb.', 'hbbbbb', 'hbbbbd', '.bbdd.', '..dd..']];
const FINE = [['..h', '.hb', '.b.', 'bd.', 'd..'], ['h..', 'hb.', '.b.', '.bd', '..d'], ['.h.', '.h.', 'hbd', '.b.', '.d.'], ['h.h', 'bbb', '.b.', '.d.']];
const SHARP = [['h.h.h', '.hbb.', 'hbbbd', '.bbd.', 'd.d.d'], ['.h.h.', 'hbbbb', '.bbb.', 'bbbbd', '.d.d.']];
const STAR = [['..h..', 'h.b.h', '.bbb.', 'bbbbb', '.d.d.'], ['.h.h.', 'hbbbb', '.bbb.', '.bdb.', '..d..'], ['..h.h', 'hbbb.', '.bbbb', 'bdb..', 'd....']];

// ── Fleurs et baies ──────────────────────────────────────────────────────────
const PINK = ramp('#7a1f56 #bb3f80 #e96fa4 #ff9fc4 #ffc9dd #fff0f4');
const WHITE = ramp('#5c6b9c #93a5cf #c6d4ee #e9f0fb #ffffff #ffffff');
const BLUE = ramp('#2a3288 #4454bd #6a82e4 #93aef6 #c1d5ff #f0f6ff');
const LILAC = ramp('#4a2583 #7443b4 #9f6dda #c49af0 #e2c6fb #faf0ff');
const YELLOW = ramp('#8a4a12 #cc7f16 #f2b01f #ffd63d #fff07c #fffce0');
const RED = ramp('#5c1027 #a01c30 #d83440 #f4605a #ff9a86 #ffe0d0');
const BERRY = ramp('#1c1c56 #2f3a92 #4a63c8 #7393ea #b4ccff #ffffff');

const toneOf = (colors, k) => colors[clamp(Math.round(k), 0, colors.length - 1)];
/** Une boule de petites fleurs : hortensia, boule-de-neige, rhododendron. */
const head = (r, flat = 0.86) => (image, x, y, colors, dim) => {
  image.ellipse(x + 0.6, y + 1.2, r + 0.9, r * flat + 0.9, (px, py) => (image.opaque(px, py) ? colors[0] : null));
  image.ellipse(x, y, r, r * flat, (px, py, u, v) => {
    const petal = (Math.round(px) + Math.round(py) * 2) % 5;
    return toneOf(colors, 3 - dim - u * 0.9 - v * 1.5 + (petal === 0 ? 1 : petal === 3 ? -1 : 0));
  });
};
/** Une grappe dressée, large en bas et fine en haut. */
const spike = (image, x, y, colors, dim) => {
  for (let k = 0; k < 11; k++) {
    const half = k < 2 ? 1 + k * 0.6 : Math.min(3.4, 1 + k * 0.42) * (k > 9 ? 0.7 : 1);
    for (let dx = -Math.ceil(half); dx <= Math.ceil(half); dx++) {
      if (Math.abs(dx) > half + 0.4) continue;
      const fleck = (dx * 2 + k * 3 + 90) % 5;
      image.set(Math.round(x + dx), Math.round(y - 7 + k), toneOf(colors, 3.4 - dim - (dx / half) * 1 - k * 0.12 + (fleck === 0 ? 1.2 : fleck === 2 ? -1.1 : 0)));
    }
  }
};
const drawn = (list, marks) => (image, x, y, colors, dim, k) => {
  const rows = list[k % list.length];
  pixels(image, Math.round(x - rows[0].length / 2), Math.round(y - rows.length / 2), rows, Object.fromEntries(Object.entries(marks).map(([mark, at]) => [mark, typeof at === 'string' ? at : toneOf(colors, at - dim)])));
};
/** Une rose épanouie : des pétales qui s'enroulent. */
const rose = drawn([['..bb...', '.baabb.', 'babcaab', 'bbcdcab', 'bcbcbbc', '.ccbbc.', '..dcc..'], ['..bbb.', '.baacb', 'bacdab', 'bbccbc', '.cbbc.', '..dd..']], { a: 4, b: 3, c: 2, d: 1 });
const blossom = drawn([['.a.a.', 'aabaa', '.byb.', 'aabac', '.c.c.'], ['.aa.', 'abya', 'aybc', '.cc.'], ['.a.', 'aya', '.c.']], { a: 4, b: 3, c: 2, y: '#ffd84a' });
const golden = drawn([['.a.', 'aab', '.bc'], ['aa', 'bc'], ['.a', 'ab', 'bc', 'c.']], { a: 4, b: 3, c: 1 });
const berries = drawn([['.aa..bb.', 'aeabbebb', 'abbcbbbc', '.bccaacd', '...aeabd', '...abbc.', '....cd..'], ['.aa.', 'aeab', 'abbc', '.cd.'], ['.aa..', 'aeabb', 'abceb', '.cbbd', '..cd.']], { a: 3, b: 2, c: 1, d: 0, e: 5 });

/** Pose les fleurs loin les unes des autres, plus claires au soleil, et jamais à cheval sur le bord. */
const strew = (image, { draw, colors, count, gap, edge = 4, low = 40 }, seed) => {
  const next = random(seed * 31 + 7);
  const placed = [];
  for (let tries = 0; tries < 900 && placed.length < count; tries++) {
    const [x, y] = [lerp(4, W - 4, next()), lerp(3, low, next())];
    if (![[0, 0], [-edge, 0], [edge, 0], [0, edge], [0, -edge]].every(([dx, dy]) => image.opaque(Math.round(x + dx), Math.round(y + dy)))) continue;
    if (placed.some(([a, b]) => Math.hypot(a - x, (b - y) * 1.15) < gap)) continue;
    placed.push([x, y]);
  }
  placed.sort((a, b) => a[1] - b[1]).forEach(([x, y], k) => {
    const dim = clamp((x - W / 2) / 40 + (y - 24) / 22, -0.4, 1.3);
    draw(image, x, y, Array.isArray(colors[0]) ? colors[k % colors.length] : colors, dim, k);
  });
};

/** Un buisson. `puffs` : ses bouquets [x, y, largeur, hauteur] ; `twigs` : ses tiges, si l'on voit son pied. */
const shrub = ({ puffs, seed = 5, twigs = null, leaves, gap = 3.4, gain = 1.12 }, colors, blooms = []) => {
  const image = new Raster(W, H);
  const isSnowy = colors === LEAF.snow;
  for (const [x0, x1, y1] of twigs ?? []) image.stroke([x0, FOOT], [(x0 + x1) / 2 - 1, (FOOT + y1) / 2], [x1, y1], 2.1, 1.4, (x, y, u) => BARK[clamp(Math.round(2.8 - u * 1.6), 0, 4)]);
  crown(image, puffs, colors, seed, { gap, gain, under: 0.62, ...(leaves && { leaves }) });
  outline(image, colors[0]);
  for (const bloom of blooms) strew(image, bloom, seed);
  // L'herbe se couche au pied : le buisson sort de terre, il n'est pas posé dessus.
  const next = random(seed + 40);
  const [left, right] = twigs ? [W / 2 - 12, W / 2 + 12] : [Math.min(...puffs.map(([x, , rx]) => x - rx * 0.7)), Math.max(...puffs.map(([x, , rx]) => x + rx * 0.7))];
  const count = Math.round((right - left) / 7);
  for (let i = 0; i <= count; i++) {
    const x = Math.round(lerp(left, right, i / count) + next() * 3 - 3);
    const y = Math.round(FOOT - 6 + Math.sin((i / count) * Math.PI) * 2 + next() * 1.4);
    pixels(image, x, y, isSnowy ? ['..aa..', 'aaaaab', '.bbbb.'] : [['.a...', '.ab.a', 'b.bab', '.cbb.'], ['..a..', 'a.b.a', '.bbb.', '.cbc.']][i % 2], isSnowy ? { a: '#ffffff', b: '#cfe2f3' } : { a: '#a5d65f', b: '#5fb04a', c: '#2f8240' });
  }
  return image;
};

// ── Les ports ────────────────────────────────────────────────────────────────
const ROUND = { puffs: [[29, 17, 14, 11], [17, 25, 12, 10], [41, 26, 12, 10], [29, 33, 17, 12]], seed: 5 };
const WIDE = { puffs: [[29, 23, 13, 10], [14, 31, 12, 10], [44, 30, 12, 11], [30, 36, 15, 9]], seed: 12 };
const TALL = { puffs: [[28, 12, 11, 9], [18, 22, 11, 10], [39, 21, 11, 10], [28, 30, 14, 11], [18, 37, 11, 8], [40, 37, 11, 8]], seed: 23 };
const LOW = { puffs: [[20, 32, 12, 9], [38, 31, 13, 10], [10, 38, 8, 6], [29, 38, 14, 7], [48, 38, 8, 6]], seed: 31 };
const TWIN = { puffs: [[21, 23, 15, 13], [22, 35, 15, 9], [44, 35, 11, 9]], seed: 44 };
const LEANT = { puffs: [[37, 17, 13, 11], [22, 26, 13, 11], [43, 29, 11, 10], [31, 36, 16, 9]], seed: 57 };
const SMALL = { puffs: [[29, 28, 12, 10], [21, 36, 10, 8], [38, 36, 10, 8]], seed: 63 };
const HEAP = { puffs: [[22, 19, 12, 10], [38, 22, 12, 10], [13, 32, 10, 9], [29, 32, 14, 11], [46, 34, 9, 8]], seed: 71 };
const BUSHY = { puffs: [[28, 14, 12, 10], [16, 23, 12, 10], [42, 23, 12, 10], [29, 28, 15, 12], [17, 35, 12, 9], [42, 35, 12, 9]], seed: 9 };
const FOUNTAIN = { puffs: [[29, 13, 12, 10], [15, 20, 11, 9], [43, 20, 11, 9], [29, 25, 16, 10], [11, 30, 8, 7], [47, 30, 8, 7]], seed: 17, twigs: [[27, 17, 28], [29, 29, 26], [31, 42, 28]] };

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
  if (season === 'autumn') return shrub(form, fall, fruit ? [fruit] : []);
  if (season === 'winter') return shrub(form, LEAF.snow, fruit ? [{ ...fruit, count: 3 }] : []);
  return shrub(form, leaf, [bloom ?? fruit].filter(Boolean));
}));

// ── Les espèces de jardin ────────────────────────────────────────────────────
/** Identifiant → port, feuillage, et ce qui le couvre à chaque saison. Un persistant garde ses feuilles sous la neige. */
const GARDEN = {
  bush_hydrangea_blue: { form: { ...ROUND, leaves: BROAD, gap: 4.2 }, leaf: LEAF.summer, fall: LEAF.gold, summer: few(head(5.6), [BLUE, BLUE, LILAC], 9, 10.4), autumn: few(head(5.2), ramp('#4a4470 #6c6894 #8f8db2 #b3b0c8 #d2cfdc #efeaf0'), 7, 11) },
  bush_hydrangea_pink: { form: { ...ROUND, seed: 28, leaves: BROAD, gap: 4.2 }, leaf: LEAF.summer, fall: LEAF.gold, summer: few(head(5.6), [PINK, PINK, WHITE], 9, 10.4), autumn: few(head(5.2), ramp('#6b3a4c #8f5a62 #b27f7c #cda59a #e3c6b6 #f6e6d8'), 7, 11) },
  bush_snowball: { form: { ...FOUNTAIN, leaves: BROAD, gap: 4 }, leaf: LEAF.spring, fall: PLUM, summer: few(head(4.8, 0.94), WHITE, 12, 8.6), autumn: few(berries, RED, 6, 9) },
  bush_rose: { form: { ...BUSHY, gap: 3.4 }, leaf: LEAF.summer, fall: RUST, summer: few(rose, RED, 13, 8), autumn: few(rose, RED, 5, 11) },
  bush_rose_white: { form: { ...BUSHY, seed: 36, gap: 3.4 }, leaf: SEA, fall: RUST, summer: few(rose, [WHITE, WHITE, ramp('#8a5c4a #c4957a #ecc8a4 #fbe5c4 #fff6e4 #ffffff')], 13, 8), autumn: few(rose, WHITE, 5, 11) },
  bush_lilac: { form: { ...FOUNTAIN, seed: 26 }, leaf: LEAF.summer, fall: LEAF.gold, summer: { ...few(spike, [LILAC, LILAC, PINK], 12, 8.4), edge: 3, low: 32 } },
  bush_rhodo: { form: { ...HEAP, leaves: BROAD, gap: 4 }, leaf: GLOSSY, evergreen: true, summer: few(head(4.6), [ramp('#6a0f4e #a81f72 #db3f97 #f573b6 #ffaed4 #ffe6f0')], 11, 9) },
  bush_broom: { form: { ...FOUNTAIN, seed: 33, leaves: FINE, gap: 2.8 }, leaf: LIME, fall: OLIVE, summer: { ...few(golden, YELLOW, 60, 3.6), edge: 2 }, autumn: { ...few(golden, YELLOW, 10, 7), edge: 2 } },
  bush_holly: { form: { ...TALL, leaves: SHARP, gap: 3.8 }, leaf: GLOSSY, evergreen: true, summer: few(berries, RED, 7, 9), autumn: few(berries, RED, 11, 8), winter: few(berries, RED, 10, 8) },
  bush_blueberry: { form: { ...LOW, seed: 14 }, leaf: SEA, fall: PLUM, summer: few(berries, BERRY, 12, 7.4), autumn: few(berries, BERRY, 5, 9) },
  bush_maple: { form: { puffs: [[29, 14, 15, 8], [13, 22, 11, 7], [45, 23, 11, 7], [28, 25, 14, 7], [18, 33, 10, 6], [40, 33, 11, 6]], seed: 20, leaves: STAR, gap: 3.4, twigs: [[28, 14, 26], [29, 29, 20], [30, 44, 27]] }, leaf: PLUM, fall: RUST },
};
const named = (spec, season) => {
  const own = spec[season] && [spec[season]];
  if (season === 'summer') return shrub(spec.form, spec.leaf, own ?? []);
  if (season === 'autumn') return shrub(spec.form, spec.evergreen ? spec.leaf : spec.fall, own ?? []);
  return shrub(spec.form, LEAF.snow, own ?? []);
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

/** L'ombre suit les bouquets : chacun est une boule, à sa hauteur. */
const shadeOf = ({ puffs, seed, twigs }) => {
  const s = new Shade(120);
  const ground = H - FOOT + 5;
  for (const [x, y, rx, ry] of puffs) s.ball(x - W / 2, ground, Math.max(ry * 0.6, FOOT - 4 - y), rx, ry);
  s.leafy(seed, { ragged: 0.4, flecks: 0 });
  for (const [x0, x1, y1] of twigs ?? []) s.bar([x0 - W / 2, ground, 0], [x1 - W / 2, ground, FOOT - y1], 2);
  return s.soften(1).touch((t) => (twigs ? t.mound(0, ground, [9, 4], [6, 3], 1) : t.mound(0, ground, [17, 6], [14, 5], 1)));
};
export const BUSHES_SHADOWS = {
  bush: () => shadeSheet(WILD.map(({ form }) => shadeOf(form))),
  ...Object.fromEntries(Object.entries(GARDEN).map(([id, { form }]) => [id, () => shadeOf(form).image()])),
};
