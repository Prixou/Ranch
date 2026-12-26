// Les familles qui viennent adopter : des bustes sculptés en volume, tournés de trois quarts, devant un coin de la carte.
import { clamp, cover, lerp, mix, Raster, sheet, valueNoise } from './kit.mjs';
import { LEAF, ramp } from './art.mjs';
import { BRICK, SLATE } from './build.mjs';
import { bush } from './bushes.mjs';
import { FURNISH } from './furnish.mjs';
import { heartSign, lodge } from './lodge.mjs';
import * as P from './objects.mjs';
import { ball, box, carve, cone, cut, egg, join, stick, torus } from './solid.mjs';
import * as T from './trees.mjs';
import { YARD } from './yard.mjs';

const SIDE = 56;
const SKIN = {
  rose: ramp('#7a3038 #b5574f #e08a70 #f6b592 #ffd6b4 #ffeedb'),
  clair: ramp('#7d3a35 #b8684f #e29a72 #f8c598 #ffe2bd #fff4e0'),
  dore: ramp('#5e2c2a #97543a #c47f4e #e2a869 #f3cb8e #fde6bb'),
  brun: ramp('#43202a #6f3b30 #99583d #bd7a50 #d99e6c #efc494'),
  fonce: ramp('#2b1526 #4a2730 #6b3b38 #8a5344 #ab7158 #cd9674'),
};
const HAIR = {
  noir: ramp('#120d22 #231a38 #362a52 #4f4272 #7566a0 #a89bd0'),
  brun: ramp('#25121c #432327 #653830 #87513b #ab7350 #d2a076'),
  chatain: ramp('#3f1d22 #6d3829 #985a33 #c08244 #e0ad66 #f8d899'),
  blond: ramp('#6e3a22 #a8692a #d79a35 #f4c552 #ffe388 #fff7ca'),
  roux: ramp('#4d1722 #862f26 #bb4f2b #e27a3a #f8a75c #ffd69a'),
  gris: ramp('#3a3852 #615f7c #8a8aa2 #b2b3c4 #d6d8e0 #f4f5f7'),
  blanc: ramp('#5f6284 #8f94b2 #bcc1d4 #dde0ea #f3f4f8 #ffffff'),
  lavande: ramp('#3c2a66 #644a94 #8d70bd #b598da #d9c4f0 #f6ecff'),
};
const CLOTH = {
  kaki: ramp('#232f28 #3d5036 #5d7446 #82985a #abbd7c #d9e2ae'),
  jean: ramp('#161f42 #28396b #405a93 #6083b9 #8fb0d8 #c8def0'),
  brique: ramp('#3f1424 #742a34 #a84840 #d26d50 #ee9a74 #ffcfa8'),
  bleu: ramp('#14284e #234c80 #3576ac #55a2cf #8bcbe6 #c9edf6'),
  jaune: ramp('#6a3420 #a5642a #d99336 #f6c04c #ffe07e #fff6c4'),
  vert: ramp('#122f38 #1f5548 #35805a #59a970 #90cf92 #ccefc2'),
  prune: ramp('#241236 #43235e #693985 #9458a8 #bd86c8 #e4bfe4'),
  nuit: ramp('#0f0d22 #1d1a3a #302e58 #4a4a7c #7375a6 #abadd2'),
  bordeaux: ramp('#2a0c20 #561830 #862b40 #b34a52 #d87a70 #f4b6a0'),
  ivoire: ramp('#7a666c #ab9793 #d6c6b6 #f0e5d0 #fbf5e6 #ffffff'),
  rose: ramp('#5f1f4a #9c3f70 #d06a90 #f298ac #ffc4c8 #ffe8e4'),
  turquoise: ramp('#0f3844 #1b6068 #2f908c #58bfae #93e0ca #d0f7e6'),
  or: ramp('#4a2413 #8a4f1d #c47f26 #f0b83e #ffdf78 #fff8cc'),
  paille: ramp('#5e3420 #99632b #cb9540 #ecc35f #fbe292 #fff7cc'),
};
const { or: GOLD, ivoire: IVORY } = CLOTH;
const [LOW, HIGH] = [Math.sin(0.55), Math.cos(0.55)];

/** Tourne une figure : `yaw` vers le côté, puis penchée en arrière pour que la vue plongeante la prenne presque de face. */
function stance({ yaw, tilt = 0.4, at: [ox, oy, oz], size = 1 }) {
  const [cy, sy, ct, st] = [Math.cos(yaw), Math.sin(yaw), Math.cos(tilt), Math.sin(tilt)];
  const local = (x, y, z) => {
    const [a, b, c] = [x - ox, y - oy, z - oz];
    const [v, w] = [b * ct - c * st, c * ct + b * st];
    return [(a * cy - w * sy) / size, v / size, (w * cy + a * sy) / size];
  };
  /** Le pixel où tombe un point de la figure. */
  const onScreen = (x, y, z) => {
    const [a, w] = [x * cy + z * sy, z * cy - x * sy];
    const [b, c] = [y * ct + w * st, w * ct - y * st];
    return [Math.round(a * size + ox + SIDE / 2), Math.round(FOOT - ((b * size + oy) * HIGH - (c * size + oz) * LOW))];
  };
  const place = ({ form, paint, ...part }) => ({ ...part, form: (x, y, z) => form(...local(x, y, z)) * size, paint: paint && ((x, y, z, n) => paint(...local(x, y, z), n)) });
  return { place, onScreen };
}
/** Le bas de l'image est bien au-dessus du sol : les bustes n'ont pas de pied. */
const FOOT = 100;

const flip = (form) => join(form, (x, y, z) => form(-x, y, z));
const strands = (x, y, z) => valueNoise(Math.atan2(x, z + 14) * 7, y / 7, 5) * 1.1;
/** Une calotte de cheveux, ouverte sur le visage : `line(x)` est la hauteur de la frange. */
const cap = (line, [rx, ry, rz] = [11.6, 12.6, 12.2]) => (x, y, z) => Math.max(egg([0, 36.4, -1.4], [rx, ry, rz])(x, y, z), -Math.max(y - line(x), 2.5 - z));

const STYLES = {
  court: () => [cap((x) => 41 + Math.sin(x * 0.9) * 1), flip(egg([10.2, 34, 0.4], [1.6, 5, 3]))],
  raie: () => [cap((x) => 41.4 + (x > -4 ? -0.18 * (x + 4) : 0.5 * (x + 4))), egg([3, 45.4, 5.6], [8.4, 3.4, 5.4]), flip(egg([10.2, 34, 0.4], [1.6, 5, 3]))],
  long: () => [cap((x) => 42.4 - Math.abs(x + 3) * 0.5), flip(stick([10.4, 38, -1], [11.6, 18, 0.5], 3.4, 3)), egg([0, 25, -8], [12, 15, 5]), flip(stick([11.8, 20, 0.5], [9.6, 9, 4.5], 3, 1.2))],
  carre: () => [cap((x) => 39.6 - Math.abs(x) * 0.02), flip(egg([10.8, 31.4, -0.6], [2.8, 8.6, 6.4])), egg([0, 30, -7], [11.4, 10, 6])],
  boucles: () => {
    const rolls = [];
    for (let i = 0; i < 15; i++) { const a = -0.55 + (i / 14) * (Math.PI + 1.1); rolls.push(ball([Math.cos(a) * 12.4, 36.4 + Math.sin(a) * 11, -2.6 + (i % 2) * 2.4], 4.7)); }
    for (let i = 0; i < 6; i++) rolls.push(ball([-8.4 + i * 3.4, 44.8 - Math.abs(i - 2.5) * 0.9, 6.4 - Math.abs(i - 2.5) * 0.7], 3.1));
    return [cap(() => 41.6), ...rolls];
  },
  pics: () => [cap((x) => 41.6 + Math.sin(x * 1.3) * 1.1), ...[[-9, 42, -14, 47], [-5, 46, -9, 54], [0, 47, 0, 57], [5, 46, 8, 55], [9, 42, 15, 48]].map(([x, y, x1, y1]) => stick([x, y, 1], [x1, y1, 2], 4, 0.6)), ...[-6, 0, 5].map((x) => stick([x, 45, 8.6], [x + 2.2, 39, 11.4], 2.4, 0.4))],
  chignon: () => [cap((x) => 43 - Math.abs(x - 1) * 0.5), ball([0, 51, -4.4], 5.8), torus([0, 47, -4], 4, 1.2), flip(stick([10, 38, 2], [10.6, 28.6, 3], 1.3, 0.5))],
  nattes: () => [cap((x) => 43 - Math.abs(x) * 0.46), ...[0, 1, 2, 3].map((i) => flip(ball([12.6 + Math.min(i, 2) * 0.6, 27 - i * 5, 1 + i * 0.9], 3.6 - i * 0.35)))],
  couettes: () => [cap((x) => 40.6 + Math.cos(x * 1.1) * 0.9), flip(egg([14.4, 39, -2], [4.6, 5, 4.6])), flip(stick([16.6, 37, -2], [17.4, 25, -1], 3.8, 1))],
  chauve: () => [flip(egg([10.2, 33.6, -1.4], [2.4, 5, 4.6])), cut(egg([0, 34, -4], [11.4, 7, 9.6]), (x, y, z) => -3 - z)],
  savant: () => [cap(() => 44, [11.4, 11, 11.6]), ...[[11.6, 40, -1, 4.6], [13.6, 33.6, -1, 4.2], [9, 46, -1, 4.6], [3, 48.6, -1, 4.8], [-3, 48.6, -1, 4.6]].flatMap(([x, y, z, r]) => [ball([x, y, z], r), ball([-x, y, z], r)])],
  tresse: () => [cap((x) => 42.6 - Math.abs(x + 4) * 0.4), ...[0, 1, 2, 3, 4].map((i) => ball([-8.6 + i * 0.7, 24 - i * 4.2, 3.6 + i * 1.6], 3.3 - i * 0.3)), egg([-7, 29, -4], [5, 6, 6])],
};

/** Ce que porte une personne, sculpté sur elle. */
const dress = (kind, cloth) => {
  const collar = (colors, r = 6.4) => ({ form: torus([0, 18.4, 0.6], r, 2), colors, base: 2.7, seam: 1 });
  const lapels = { form: flip((x, y, z) => Math.max(egg([0, 0, -1], [17.6, 21.4, 11.4])(x, y, z) - 0.7, Math.abs(x - (18 - y) * 0.5 - 1) - 2.6, y - 18, -z)), colors: cloth, base: 2.3, seam: 1 };
  const shirt = (x, y, z) => z > 0 && Math.abs(x) < (19 - y) * 0.5 + 0.4;
  const knit = (x, y) => (Math.floor(x * 0.8 + (Math.floor(y / 2) % 2) * 0.5) % 2 ? 0.3 : -0.2);
  const paints = {
    pull: (x, y) => knit(x, y),
    chemise: (x, y, z) => (z > 0 && Math.abs(x) < 1 ? (Math.floor(y + 40) % 5 < 2 ? { colors: IVORY, by: 0.4 } : -0.9) : 0),
    salopette: (x, y, z) => (z > 0 && ((y < 9 && Math.abs(x) < 8.6) || Math.abs(Math.abs(x) - 7) < 1.7) ? (Math.hypot(Math.abs(x) - 7, y - 8) < 1.3 ? { colors: GOLD, by: 1 } : { colors: CLOTH.jean, by: y > 8 && Math.abs(x) < 8.6 ? 0.8 : 0 }) : Math.floor(y + 60) % 5 === 0 || Math.floor(x + 60) % 5 === 0 ? { colors: cloth, by: 0.8 } : 0),
    robe: (x, y, z) => (z > 0 && y > 10 + Math.abs(x) * 0.5 ? 'peau' : z > 0 && y > 8.4 + Math.abs(x) * 0.5 ? { colors: IVORY, by: 0.6 } : 0),
    costume: (x, y, z) => (shirt(x, y, z) ? (Math.abs(x) < 1.7 ? { colors: CLOTH.bordeaux, by: 0.6 } : { colors: IVORY, by: 0.3 }) : 0),
    smoking: (x, y, z) => (shirt(x, y, z) ? { colors: IVORY, by: Math.floor(x + 40) % 3 === 0 ? -0.6 : 0.3 } : 0),
    capuche: (x, y, z) => (z > 0 && Math.abs(Math.abs(x) - 3) < 0.7 && y > 6 ? { colors: IVORY, by: 0.6 } : 0),
    chale: (x, y, z) => (z > 0 && Math.abs(Math.abs(x) * 0.9 + y - 13) < 0.9 ? { colors: GOLD, by: 0.4 } : knit(x, y)),
    fourrure: () => 0,
    marin: (x, y, z) => (z > 0 && Math.floor((y + 60) / 3) % 2 ? { colors: IVORY, by: 0.4 } : 0),
  };
  const extra = {
    pull: [collar(cloth, 5.4)],
    chemise: [{ form: flip((x, y, z) => Math.max(torus([0, 18.6, 0.6], 6, 2.4)(x, y, z), 1 - x)), colors: cloth, base: 2.4, seam: 1 }],
    marin: [collar(cloth, 5.6)],
    capuche: [{ form: torus([0, 18.4, -1.6], 8.4, 3.2), colors: cloth, base: 2, seam: 1 }],
    costume: [lapels, { form: flip(egg([3, 18.6, 4.6], [3, 2, 2])), colors: IVORY, base: 3.4, seam: 1 }],
    smoking: [lapels, { form: join(flip(egg([3.2, 17.2, 7.6], [3.2, 2.4, 1.6])), ball([0, 17.2, 8.4], 1.5)), colors: CLOTH.bordeaux, base: 3, seam: 1 }],
    chale: [{ form: (x, y, z) => egg([0, 6, -1], [18.6, 13.6, 12.6])(x, y, z), colors: cloth, base: 1.9, seam: 1, paint: paints.chale }, { form: ball([0, 13, 11], 2), colors: GOLD, base: 3.4, seam: 1 }],
    fourrure: [{ form: (x, y, z) => torus([0, 13.4, 0], 10.6, 5.2)(x, y, z) + valueNoise(x / 1.6, (y + z) / 1.6, 4) * 1.5 - 0.6, colors: IVORY, base: 3, seam: 1 }],
  };
  return { paint: paints[kind], extra: extra[kind] ?? [] };
};

/** Coiffures de tissu, de paille ou d'or. */
const HATS = {
  paille: () => [{ form: cone([0, 43, -1], 9.6, 9.8, 7.6), colors: CLOTH.paille, base: 3, paint: (x, y) => (y < 46 ? { colors: CLOTH.brique, by: 0 } : Math.floor(y * 1.2) % 2 ? 0.4 : -0.5) }, { form: egg([0, 43, -0.6], [20, 1.9, 18]), colors: CLOTH.paille, base: 2.9, seam: 1, paint: (x, y, z) => (Math.floor(Math.hypot(x, z)) % 3 ? 0.3 : -0.7) }],
  casquette: (cloth) => [{ form: (x, y, z) => Math.max(egg([0, 41, -1.4], [12.4, 10.6, 12.8])(x, y, z), 41.4 - y), colors: cloth, base: 2.7, paint: (x, y, z) => (z > 6 && Math.hypot(x, y - 46.4) < 2.9 ? { colors: IVORY, by: 0.6 } : Math.abs(x) < 0.7 ? -0.8 : 0) }, { form: egg([0, 41.6, 11], [9.4, 1.5, 9]), colors: cloth, base: 2, seam: 1 }],
  foulard: () => [{ form: (x, y, z) => Math.max(egg([0, 37.4, -1.6], [12.6, 13, 12.8])(x, y, z), 41.4 - y - Math.max(0, -z) * 1.4), colors: CLOTH.brique, base: 2.7, paint: (x, y, z) => (Math.hypot(((x + 60) % 6) - 3, ((y + z * 0.6 + 60) % 6) - 3) < 1.3 ? { colors: IVORY, by: 0.8 } : 0) }, { form: join(egg([9.6, 35, -9], [4, 2.4, 2]), egg([11, 30, -9], [2.2, 4.4, 1.6])), colors: CLOTH.brique, base: 2.6, seam: 1 }],
  capeline: (cloth) => [{ form: egg([0, 45, -1], [10, 8.6, 10]), colors: cloth, base: 2.8, paint: (x, y) => (y < 46.6 ? { colors: IVORY, by: 0.5 } : 0) }, { form: (x, y, z) => egg([0, 43 + Math.sin(x * 0.24) * 1.4, -0.6], [22, 1.9, 18])(x, y, z) * 0.8, colors: cloth, base: 2.8, seam: 1 }, { form: join(ball([8.4, 46, 7], 2.8), ball([11.6, 44.6, 4.6], 2.4), ball([5.6, 45, 9.4], 2.2)), colors: CLOTH.rose, base: 3, seam: 1 }],
  haut: () => [{ form: cone([0, 43, -1], 14.6, 9.4, 10.6), colors: CLOTH.nuit, base: 2.7, paint: (x, y) => (y < 46.6 ? { colors: CLOTH.bordeaux, by: 0.6 } : 0) }, { form: egg([0, 43, -0.6], [15.6, 1.7, 14]), colors: CLOTH.nuit, base: 2.9, seam: 1 }],
  plume: (cloth) => [{ form: egg([-1.4, 44.4, -1], [14, 5.4, 13]), colors: cloth, base: 2.8 }, { form: torus([0, 41.8, -0.8], 11.2, 1.4), colors: GOLD, base: 3, seam: 1 }, { form: join(stick([8, 44, 7], [14, 51, 3], 2.2, 2.8), stick([14, 51, 3], [10, 57, 0], 2.8, 0.8)), colors: CLOTH.turquoise, base: 3, seam: 1 }],
  diademe: () => [{ form: join(torus([0, 43.6, -1.4], 10.4, 1.1), ...[-7, -3.6, 0, 3.6, 7].map((x) => stick([x, 43.6, Math.sqrt(108 - x * x) - 1.4], [x, 50 - Math.abs(x) * 0.55, Math.sqrt(108 - x * x) - 1.6], 1.1, 0.7))), colors: GOLD, base: 3.4, seam: 1 }, { form: ball([0, 46.4, 9.8], 1.7), colors: CLOTH.bordeaux, base: 3.4, seam: 1 }],
  noeud: () => [{ form: join(egg([-4.6, 48.4, 4], [4, 3, 2.4]), egg([3.4, 48.4, 5], [4, 3, 2.4]), ball([-0.6, 48.2, 5.4], 1.8)), colors: CLOTH.brique, base: 3, seam: 1 }],
  bonnet: (cloth) => [{ form: (x, y, z) => Math.max(egg([0, 39, -1.4], [12.4, 12.6, 12.8])(x, y, z), 41.4 - y), colors: cloth, base: 2.8, paint: (x, y) => (Math.floor(y / 2.4) % 2 ? 0.4 : -0.4) }, { form: torus([0, 42, -1.4], 11, 2.2), colors: IVORY, base: 2.8, seam: 1 }, { form: ball([0, 53, -1.4], 3.6), colors: IVORY, base: 2.8, seam: 1 }],
  beret: (cloth) => [{ form: egg([-2.4, 45.4, -1], [13.6, 4.8, 13]), colors: cloth, base: 2.9 }, { form: stick([-2, 49, -1], [-1.4, 52, -1], 0.9), colors: cloth, base: 2.6 }],
};

/** Une personne : ses volumes, puis son regard, posé au pixel près. */
function person({ peau, cheveux, coiffe, habit, tenue = 'pull', chapeau, teinte, lunettes, barbe, bijou, rides, sourire = 'doux', jeune }) {
  const [skin, hair, cloth] = [SKIN[peau], HAIR[cheveux], CLOTH[habit]];
  const { paint, extra } = dress(tenue, cloth);
  const parts = [
    { form: join(egg([0, 1, -1], [17, 21, 10.6]), flip(stick([14, 10, -1], [18.4, -12, 1], 5.6, 5.4))), colors: cloth, base: 1.75, paint: (x, y, z, n) => { const own = paint(x, y, z, n); return own === 'peau' ? { colors: skin, by: 0.2 } : own; } },
    ...extra,
    { form: stick([0, 14, -1.4], [0, 27, -1.4], 4.6), colors: skin, base: 1.7 },
    { form: join(egg([0, 35.4, -0.6], [10.4, 11, 10.8]), egg([0, 30.4, 1.4], [jeune ? 9.4 : 8.6, jeune ? 7 : 8, 8.8])), colors: skin, base: 2.25, spread: 0.85, paint: (x, y, z) => (z > 4 && Math.hypot(Math.abs(x) - 6.2, (y - 29.4) * 1.4) < 2.4 ? { colors: skin, by: -0.45 } : 0) },
    { form: egg([0, 30.9, 10.6], [1.5, 1.6, 1.5]), colors: skin, base: 3, seam: 9 },
    { form: flip(egg([10.5, 32.4, -0.6], [1.9, 3, 2.4])), colors: skin, base: 2.4, seam: 1 },
    { form: join(...STYLES[coiffe]()), colors: hair, base: 1.6, seam: 1, paint: strands },
  ];
  if (barbe === 'pleine') parts.push({ form: cut(egg([0, 27.4, 1.6], [9.8, 8, 9.8]), (x, y, z) => Math.max(29.4 + Math.abs(x) * -0.1 - y, 0) - Math.max(0, y - 29.4 - Math.max(0, Math.abs(x) - 6) * 1.6)), colors: hair, base: 1.8, seam: 1, paint: strands });
  if (barbe) parts.push({ form: flip(stick([0.6, 28.8, 10.6], [5.6, 27.4, 8.8], 1.8, 0.8)), colors: hair, base: 3, seam: 1 });
  if (chapeau) parts.push(...HATS[chapeau](CLOTH[teinte ?? habit]).map((part) => ({ base: 2.7, ...part, ...(part.base && part.colors !== IVORY && part.colors !== GOLD ? { base: part.base - 0.8 } : {}) })));
  if (bijou === 'perles') parts.push({ form: join(...Array.from({ length: 11 }, (_, i) => { const a = (i / 10) * Math.PI; return ball([Math.cos(a) * 7, 16.4 - Math.sin(a) * 4, 3 + Math.sin(a) * 6.4], 1.25); })), colors: IVORY, base: 3.6, seam: 1 });
  if (bijou === 'boucles') parts.push({ form: flip(ball([10.8, 27.6, 0.6], 1.5)), colors: GOLD, base: 3.6, seam: 1 });
  if (bijou === 'medaille') parts.push({ form: ball([-9.4, 6, 9], 2.2), colors: GOLD, base: 3.4, seam: 1 }, { form: box([-9.4, 10, 8.4], [1.4, 2.6, 0.8]), colors: CLOTH.bordeaux, base: 3, seam: 1 });
  if (bijou === 'fleur') parts.push({ form: join(...[0, 1, 2, 3, 4].map((i) => ball([-8.6 + Math.cos(i * 1.257) * 2.2, 41.6 + Math.sin(i * 1.257) * 2.2, 7], 1.7))), colors: CLOTH.rose, base: 3.4, seam: 1 });

  const look = { noir: '#6b4436', brun: '#8a5534', chatain: '#4f8a5a', blond: '#3f7cc4', roux: '#3c9270', gris: '#5c74ac', blanc: '#5c74ac', lavande: '#7f62c8' }[cheveux];
  /** Le visage : `side` dit vers où il est tourné ; l'œil du fond est plus étroit. */
  const face = (image, onScreen, side, big) => {
    const ink = '#2a1424';
    const put = (x, y, rows, colors) => rows.forEach((row, j) => [...row].forEach((key, i) => colors[key] && image.set(x + (side > 0 ? i : row.length - 1 - i), y + j, colors[key])));
    const eye = { k: ink, w: '#ffffff', i: look, d: mix(look, ink, 0.45), s: skin[1] };
    const [nx, ny] = onScreen(-side * 4.5, 33.4, 9.4);
    const [fx, fy] = onScreen(side * 4.5, 33.4, 9.4);
    const tall = big ? 0 : 1;
    if (sourire === 'rire') {
      put(nx - 1, ny, ['.kk.', 'k..k'], eye);
      put(fx - 1, fy, ['.kk', 'k..'], eye);
    } else if (big) {
      put(nx - 2, ny - 2, ['kkkk', 'kwdk', 'wwik', 'wwis'], eye);
      put(fx - 1, fy - 2, ['kkk', 'wdk', 'wik', 'wis'], eye);
    } else {
      put(nx - 1, ny - 1, ['kkk', 'wdk', 'wik'], eye);
      put(fx - 1, fy - 1, ['kk', 'wd', 'wi'], eye);
    }
    if (!chapeau || !['capeline', 'paille'].includes(chapeau)) {
      put(nx - 2, ny - 5 + tall, ['.bbb', 'b...'], { b: hair[1] });
      put(fx - 1, fy - 5 + tall, ['bb.', '..b'], { b: hair[1] });
    }
    for (const [x, y] of [onScreen(-side * 6.4, 29.4, 8), onScreen(side * 6, 29.4, 8.4)]) if (image.opaque(x, y)) for (const dx of [0, 1]) image.set(x + dx, y, mix(image.get(x + dx, y), '#f0504e', 0.32));
    if (rides) for (const s of [-1, 1]) { const [x, y] = onScreen(s * 5, 30.4, 9); image.set(x, y, skin[1]).set(x + s, y + 1, skin[1]); }
    const [mx, my] = onScreen(-side * 1.2, 26.8, 9.8);
    if (barbe === 'moustache') image.set(mx, my + 1, '#8c3440').set(mx + 1, my + 1, '#8c3440');
    else if (sourire === 'doux') put(mx - 2, my, ['m...m', '.mmm.'], { m: '#8c3440' });
    else put(mx - 2, my - 1, ['mmmmm', 'mwwwm', '.ttt.'], { m: '#74202f', w: '#ffffff', t: '#d8605e' });
    if (lunettes === 'rondes') {
      const glass = { g: '#3b2a4c', l: '#cfe8f6' };
      put(nx - 3, ny - 3, ['.gggg.', 'g....g', 'g....g', 'g....g', 'g....g', '.gggg.'], glass);
      put(fx - 2, fy - 3, ['.ggg.', 'g...g', 'g...g', 'g...g', 'g...g', '.ggg.'], glass);
      image.set(Math.round((nx + fx) / 2) + (side > 0 ? 0 : 1), ny - 1, glass.g);
    }
    if (lunettes === 'monocle') put(fx - 2, fy - 3, ['.ggg.', 'g...g', 'g...g', 'g...g', 'g...g', '.ggg.'], { g: GOLD[3] });
  };
  return { parts, face };
}

// ── Derrière eux : un coin de la carte ───────────────────────────────────────
/** Un fond que l'air éclaircit, pour que les visages s'en détachent. */
const haze = (image, color, k) => cover(image, 0, 0, SIDE, SIDE, (x, y) => mix(image.get(x, y), color, k));
const lawn = (image, top, colors = LEAF.summer) => cover(image, 0, top, SIDE, SIDE, (x, y) => colors[clamp(Math.round(3.6 + valueNoise(x / 5, y / 3, 3) * 0.9 + (valueNoise(x, y, 8) > 0.55 ? 0.8 : 0)), 0, colors.length - 1)]);
const memo = (draw) => { let made; return () => (made ??= draw()); };
const [centre, oak, maple, hedge, fence, fountain, drapes] = [
  () => lodge({ roof: BRICK, emblem: heartSign }), () => T.oak(LEAF.summer), () => T.maple(LEAF.summer), () => bush(), () => P.fence(), YARD.yard_fountain, FURNISH.home_window,
].map(memo);
const SCENES = {
  /** Le pré, ses arbres et sa clôture. */
  pre: (image, i) => {
    lawn(image, 0);
    image.blit(i % 2 ? oak() : maple(), i % 2 ? -34 : -8, -46 - (i % 3) * 5).blit(i % 2 ? maple() : oak(), i % 2 ? 26 : 34, -58);
    for (let x = -10; x < SIDE; x += fence().width) image.blit(fence(), x, 44 - fence().height);
    return haze(image, '#e9f3c4', 0.3);
  },
  /** Devant une façade. */
  rue: (image, i) => haze(image.blit(centre(), [-30, -78, -30][i % 3], -112), '#fff0d0', 0.34),
  /** Un jardin à la française. */
  parc: (image, i) => {
    lawn(image, 0);
    const pool = new Raster(116, 116);
    for (let y = 0; y < 116; y++) for (let x = 0; x < 116; x++) if (fountain().opaque(x, y)) pool.set(x, y, fountain().get(x, y));
    image.blit(oak(), i % 2 ? -40 : 14, -66).blit(pool, i % 2 ? 2 : -62, -36);
    for (let x = -6; x < SIDE; x += 22) image.blit(hedge(), x, 34);
    return haze(image, '#f6e6f4', 0.36);
  },
  /** Le salon d'un domaine : boiseries, tenture et dorures. */
  salon: (image, i) => {
    const [deep, wall] = [CLOTH.prune, CLOTH.nuit];
    cover(image, 0, 0, SIDE, SIDE, (x, y) => {
      if (y > 41) return y < 44 ? GOLD[y === 42 ? 4 : 2] : wall[(x + 4) % 18 < 2 || y < 47 ? 1 : 3 - ((x + 4) % 18 > 15 ? 1 : 0)];
      const lozenge = Math.abs(((x + 60) % 14) - 7) + Math.abs(((y + 60) % 14) - 7);
      return lozenge < 1.6 ? GOLD[2] : Math.abs(lozenge - 7) < 0.8 ? wall[2] : wall[3];
    });
    const side = i % 2;
    cover(image, side ? 38 : 0, 0, side ? SIDE : 18, 50, (x, y) => {
      const k = side ? SIDE - 1 - x : x;
      const edge = 16 - Math.sin(clamp(y / 34, 0, 1) * Math.PI * 0.55) * 8 + (y > 34 ? (y - 34) * 0.3 : 0);
      if (k > edge) return null;
      if (Math.abs(y - 34) < 1.6) return GOLD[k > edge - 2 ? 2 : 4];
      return k > edge - 1 ? GOLD[3] : deep[clamp(Math.round(2.4 + Math.sin(k * 1.5 + y * 0.03) * 1.4), 0, 5)];
    });
    return haze(image, '#d9c2ea', 0.14);
  },
};

/** Une famille : une ou deux personnes, serrées devant leur décor. */
function portrait({ lieu, qui }, index) {
  const crowd = qui.map((one, i) => {
    const { jeune } = one;
    const side = one.vers ?? (i ? -1 : 1);
    const pose = stance({ yaw: side * 0.4, size: jeune ? 0.76 : qui.length > 1 ? 0.96 : 1.04, at: jeune ? [one.x ?? 14, 55, 24] : [qui.length > 1 ? (one.x ?? -7) : 0, qui.length > 1 ? 53.4 : 51, 0] });
    return { ...person(one), pose, side };
  });
  const figure = carve(SIDE, SIDE, crowd.flatMap(({ parts, pose }) => parts.map(pose.place)), { foot: FOOT, reach: 170, ink: '#26132e' });
  for (const [i, { face, pose, side }] of crowd.entries()) face(figure, pose.onScreen, side, !qui[i].jeune);
  return SCENES[lieu](new Raster(SIDE, SIDE), index).blit(figure);
}

const FAMILIES = {
  modest: [
    { lieu: 'pre', qui: [{ peau: 'dore', cheveux: 'chatain', coiffe: 'court', habit: 'brique', tenue: 'salopette', chapeau: 'paille', barbe: 'pleine' }] },
    { lieu: 'pre', qui: [{ peau: 'clair', cheveux: 'roux', coiffe: 'tresse', habit: 'vert', tenue: 'salopette' }, { peau: 'clair', cheveux: 'roux', coiffe: 'nattes', habit: 'jaune', sourire: 'large', jeune: true }] },
    { lieu: 'pre', qui: [{ peau: 'rose', cheveux: 'blanc', coiffe: 'chignon', habit: 'prune', tenue: 'chale', lunettes: 'rondes', rides: true }] },
    { lieu: 'pre', qui: [{ peau: 'brun', cheveux: 'noir', coiffe: 'court', habit: 'bleu', chapeau: 'casquette', sourire: 'large', vers: -1 }] },
    { lieu: 'pre', qui: [{ peau: 'fonce', cheveux: 'noir', coiffe: 'boucles', habit: 'jaune', tenue: 'chemise', chapeau: 'foulard' }, { peau: 'fonce', cheveux: 'noir', coiffe: 'couettes', habit: 'turquoise', sourire: 'rire', jeune: true }] },
    { lieu: 'pre', qui: [{ peau: 'clair', cheveux: 'gris', coiffe: 'chauve', habit: 'kaki', barbe: 'moustache', rides: true, sourire: 'rire', vers: -1 }] },
  ],
  average: [
    { lieu: 'rue', qui: [{ peau: 'rose', cheveux: 'brun', coiffe: 'raie', habit: 'bleu', tenue: 'chemise', lunettes: 'rondes' }] },
    { lieu: 'rue', qui: [{ peau: 'dore', cheveux: 'noir', coiffe: 'carre', habit: 'brique' }, { peau: 'dore', cheveux: 'noir', coiffe: 'court', habit: 'jaune', tenue: 'marin', chapeau: 'bonnet', teinte: 'bleu', sourire: 'large', jeune: true }] },
    { lieu: 'rue', qui: [{ peau: 'clair', cheveux: 'blond', coiffe: 'pics', habit: 'vert', tenue: 'capuche', sourire: 'large', vers: -1 }] },
    { lieu: 'rue', qui: [{ peau: 'fonce', cheveux: 'noir', coiffe: 'boucles', habit: 'jaune', tenue: 'robe', bijou: 'boucles', sourire: 'large' }] },
    { lieu: 'rue', qui: [{ peau: 'clair', cheveux: 'roux', coiffe: 'court', habit: 'jean', tenue: 'chemise', barbe: 'pleine' }, { peau: 'clair', cheveux: 'roux', coiffe: 'pics', habit: 'brique', tenue: 'marin', sourire: 'rire', jeune: true }] },
    { lieu: 'rue', qui: [{ peau: 'brun', cheveux: 'brun', coiffe: 'couettes', habit: 'rose', chapeau: 'noeud', sourire: 'rire', vers: -1 }] },
  ],
  wealthy: [
    { lieu: 'parc', qui: [{ peau: 'clair', cheveux: 'chatain', coiffe: 'chignon', habit: 'prune', tenue: 'robe', bijou: 'perles' }] },
    { lieu: 'parc', qui: [{ peau: 'brun', cheveux: 'noir', coiffe: 'raie', habit: 'nuit', tenue: 'costume' }, { peau: 'brun', cheveux: 'noir', coiffe: 'carre', habit: 'rose', tenue: 'robe', chapeau: 'noeud', jeune: true }] },
    { lieu: 'parc', qui: [{ peau: 'rose', cheveux: 'roux', coiffe: 'long', habit: 'vert', tenue: 'robe', chapeau: 'capeline' }] },
    { lieu: 'parc', qui: [{ peau: 'dore', cheveux: 'gris', coiffe: 'raie', habit: 'bordeaux', tenue: 'costume', barbe: 'moustache', rides: true, vers: -1 }] },
    { lieu: 'parc', qui: [{ peau: 'fonce', cheveux: 'brun', coiffe: 'long', habit: 'rose', tenue: 'robe', bijou: 'fleur', sourire: 'large' }] },
    { lieu: 'parc', qui: [{ peau: 'clair', cheveux: 'blond', coiffe: 'raie', habit: 'bleu', tenue: 'costume' }, { peau: 'clair', cheveux: 'blond', coiffe: 'court', habit: 'ivoire', tenue: 'marin', chapeau: 'beret', teinte: 'bordeaux', sourire: 'large', jeune: true }] },
  ],
  patron: [
    { lieu: 'salon', qui: [{ peau: 'rose', cheveux: 'gris', coiffe: 'raie', habit: 'nuit', tenue: 'smoking', chapeau: 'haut', barbe: 'moustache', lunettes: 'monocle' }] },
    { lieu: 'salon', qui: [{ peau: 'dore', cheveux: 'noir', coiffe: 'long', habit: 'bordeaux', tenue: 'robe', chapeau: 'diademe', bijou: 'perles' }] },
    { lieu: 'salon', qui: [{ peau: 'clair', cheveux: 'blanc', coiffe: 'savant', habit: 'vert', tenue: 'smoking', barbe: 'moustache', bijou: 'medaille', rides: true, vers: -1 }] },
    { lieu: 'salon', qui: [{ peau: 'fonce', cheveux: 'noir', coiffe: 'carre', habit: 'bordeaux', tenue: 'fourrure', chapeau: 'plume', bijou: 'boucles' }] },
    { lieu: 'salon', qui: [{ peau: 'brun', cheveux: 'noir', coiffe: 'court', habit: 'prune', tenue: 'smoking', barbe: 'pleine', bijou: 'medaille', vers: -1 }] },
    { lieu: 'salon', qui: [{ peau: 'rose', cheveux: 'lavande', coiffe: 'boucles', habit: 'nuit', tenue: 'fourrure', bijou: 'perles', lunettes: 'rondes', rides: true }] },
  ],
};
/** Une planche par train de vie : ajoutez-y autant de familles que vous voulez. */
export const PEOPLE = Object.fromEntries(Object.entries(FAMILIES).map(([wealth, list]) => [`families_${wealth}`, () => sheet(SIDE, SIDE, list.length, 1, (frame, column) => frame.blit(portrait(list[column], column)))]));
