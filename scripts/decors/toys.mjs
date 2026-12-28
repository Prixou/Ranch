// Ce que l'on lance, tire, attrape ou suit des yeux à la fête foraine : tout est sculpté en volume, vu un peu d'en haut.
import { clamp, sheet, TAU, valueNoise } from './kit.mjs';
import { WOOD, ramp } from './art.mjs';
import { CREAM, PAINT } from './fair.mjs';
import { ball, both, box, carve, cone, cut, egg, hoop, join, stick, torus, turn } from './solid.mjs';

const { coral, blue, green, yellow, violet, pink, orange, navy, gold, teal } = PAINT;
const STEEL = ramp('#241f33 #45425c #6d6c88 #9d9fb4 #cdd2da #f1f3f6');
const BARK = ramp('#3c2430 #5c3630 #7d4b35 #a1683f #c08a50 #dcb27c');
const LEAFY = ramp('#164a3c #1f6b3a #30893a #52a843 #84c74f #bfe66f');
const VIEW = { plunge: 0.56, punch: 0.5 };
/** Des couleurs franches : la lumière ne doit pas délaver l'objet. */
const rich = (parts) => parts.map((part) => ({ ...part, base: (part.base ?? 2.1) - 0.8 }));
/** Une planche : un dessin sculpté par case. */
const cells = (w, h, list, parts, options) => () => sheet(w, h, list.length, 1, (image, i) => image.blit(carve(w, h, rich(parts(list[i], i)), { ...VIEW, ...options })));
const one = (w, h, parts, options) => () => carve(w, h, rich(parts()), { ...VIEW, ...options });
const grain = (x, y, z) => (valueNoise(x / 1.7, y / 7, z / 9 + 4) > 0.42 ? -1 : 0);
/** Étoile à cinq branches, dans le plan de deux coordonnées. */
const star = (u, v, r) => Math.hypot(u, v) < r * (0.44 + Math.abs(((((Math.atan2(u, v) / TAU) * 5 + 6) % 1) + 1) % 1 - 0.5) * 1.12);

// ── La pince et ses capsules ─────────────────────────────────────────────────

/** Une griffe articulée : une épaule de laiton, un coude, une pointe recourbée. */
const finger = (yaw, spread) => {
  const [c, s] = [Math.cos(yaw), Math.sin(yaw)];
  const at = (r, y) => [c * r, y, s * r];
  const [knee, tip] = [9 + spread * 9, 1.5 + spread * 9];
  return [
    { form: join(stick(at(6, 34), at(knee, 24), 2.5, 2.3), stick(at(knee, 24), at(knee * 0.94, 12), 2.3, 2), stick(at(knee * 0.94, 12), at(tip, 3), 2, 1.1)), colors: STEEL, base: 2.6 },
    { form: join(ball(at(6, 34), 3.2), ball(at(knee, 24), 3)), colors: gold, base: 2.4 },
  ];
};
const claw = cells(56, 58, [1, 0.72, 0], (spread) => [
  ...finger(Math.PI - 0.35, spread), ...finger(0.35, spread), ...finger(Math.PI / 2, spread * 0.8),
  { form: egg([0, 37, 0], [10, 9, 10]), colors: coral, base: 2.7, paint: (x, y, z) => (y < 34 ? { colors: gold, by: 0 } : 0) },
  { form: torus([0, 34, 0], 9.6, 1.7), colors: gold, base: 2.8 },
  { form: join(cone([0, 45, 0], 8, 3.6, 3), torus([0, 53, 0], 2.4, 1.2)), colors: STEEL, base: 2.4 },
], { foot: 54 });

/** Le plastique du dessus, à peine teinté. */
const GLASS = ['#7d6fb8 #a294d6 #c3b8ea #dcd5f6 #efebfc #ffffff', '#b8707c #d99aa2 #f0bfc0 #fadcd8 #fdefec #ffffff', '#4f9aa0 #79bfbf #a4dad4 #c9ece6 #e6f8f4 #ffffff', '#b98455 #dcab78 #f2cd9f #fae2c2 #fdf2e2 #ffffff'].map(ramp);
/** Deux coques : la couleur en bas ; en haut, on devine le cadeau sous le plastique. */
const capsule = cells(34, 34, [violet, coral, teal, orange, gold], (tint, i) => [
  {
    form: ball([0, 14.5, 0], 13.6), colors: tint, base: 2.5,
    paint: (x, y, z, n) => {
      if (y < 15) return 0;
      if (tint === gold) return star(x, (y - 21) * 1.2, 7) ? 1.6 : 0.4;
      const glass = { colors: GLASS[i], by: 0.7 };
      if (n[0] < -0.45 && n[0] > -0.78 && n[1] > 0.3 && n[2] > 0) return '#ffffff';
      const [u, v] = [x * 0.95, y - 20.5];
      if (i % 2 ? Math.hypot(u, v) < 5.4 : star(u, v, 7.4)) return { colors: [yellow, teal, coral, violet][i], by: 0 };
      return glass;
    },
  },
  { form: torus([0, 14.5, 0], 13.3, 1.5), colors: tint === gold ? gold : CREAM, base: 3 },
  { form: egg([0, 14, 13.6], [2.6, 2.6, 1.6]), colors: gold, base: 3 },
], { foot: 29 });

// ── Le chamboule-tout ────────────────────────────────────────────────────────

const MOTIFS = [
  { tint: coral, fruit: coral, leaf: true },
  { tint: blue, fruit: blue, leaf: true },
  { tint: green, fruit: green, leaf: true },
  { tint: yellow, fruit: orange, leaf: true },
  { tint: gold, fruit: null },
];
/** Une vraie boîte de conserve : cannelures, fond serti, anneau d'ouverture ; l'étiquette fait le tour. */
const can = cells(30, 42, MOTIFS, ({ tint, fruit }) => [
  {
    form: cone([0, 0, 0], 28, 11.2), colors: STEEL, base: 2.9,
    paint: (x, y, z, n) => {
      if (n[1] > 0.6) return Math.hypot(x, z) < 8.4 ? -0.6 : 0.6;
      if (y < 4 || y > 24) return y % 1.8 < 0.8 ? -0.7 : 0.4;
      const u = Math.asin(clamp(x / 11.2, -1, 1)) * 11.2;
      if (!fruit) return star(u, y - 14, 7.6) ? { colors: CREAM, by: 1.6 } : { colors: gold, by: 0.4 };
      const r = Math.hypot(u, (y - 14) * 0.95);
      if (r < 4.6 || (Math.hypot(u - 2, y - 19.4) < 1.9)) return y > 17.8 ? { colors: LEAFY, by: 0.6 } : { colors: fruit, by: (u < -1 && y > 14 ? 1.4 : 0) };
      if (r < 7.4) return { colors: CREAM, by: 1.2 };
      return { colors: tint, by: Math.abs(y - 5.6) < 0.7 || Math.abs(y - 22.4) < 0.7 ? 1.8 : 0 };
    },
  },
  { form: join(torus([0, 28, 0], 10.6, 1.1), torus([0, 0.8, 0], 10.8, 1.1)), colors: STEEL, base: 3.2 },
  { form: torus([1.5, 28.8, 2], 3, 0.9), colors: STEEL, base: 3.6, seam: 0.4 },
], { foot: 34.5 });
/** La caisse à claire-voie où se cache un Voltorbe. */
const crate = one(34, 42, () => [
  { form: cut(box([0, 14, 0], [13, 14, 9], 0.6), box([0, 14, 6], [9.6, 10.4, 10])), colors: WOOD, base: 2.6, paint: (x, y, z, n) => (n[2] > 0.5 && z < 0 ? { colors: BARK, by: -1.6 } : grain(x * 1.4, y, z)) },
  { form: join(...[-1, 1].flatMap((s) => [box([s * 11.6, 14, 9], [1.9, 14, 1.2], 0.4)]), ...[1.9, 26].map((y) => box([0, y, 9.4], [13, 1.9, 1.2], 0.4))), colors: WOOD, base: 3.2 },
  { form: join(...[-1, 1].flatMap((s) => [1.9, 26].map((y) => ball([s * 11.6, y, 10.8], 0.9)))), colors: STEEL, base: 3, seam: 0.3 },
], { foot: 34.5 });
/** L'étagère : un madrier épais, ses bouts sciés, et l'œillet de chaque corde. */
const shelf = one(212, 34, () => [
  { form: box([0, 7, 0], [99, 7, 10], 1.6), colors: WOOD, base: 2.8, paint: (x, y, z, n) => (n[1] > 0.6 ? (Math.abs(z) < 0.6 ? -1.6 : 0) : Math.abs(y - 7) < 0.4 ? -1 : 0) + (valueNoise(x / 11, (y + z) / 1.7, 6) > 0.42 ? -1 : 0) },
  ...[-85, 85].map((x) => ({ form: join(box([x, 7, 0], [5, 7.6, 10.7], 1), torus([x, 15.6, 0], 3.2, 1.4)), colors: STEEL, base: 2.5 })),
], { foot: 22, reach: 60 });
/** Le lance-pierre : une fourche de bois noueux, son manche entouré de corde. */
const sling = one(76, 78, () => [
  { form: join(stick([0, 0, 0], [0, 26, 0], 7.4, 7), stick([0, 26, 0], [-15, 40, 0], 6.6, 6), stick([-15, 40, 0], [-26, 68, 0], 6, 5), stick([0, 26, 0], [15, 40, 0], 6.6, 6), stick([15, 40, 0], [26, 68, 0], 6, 5)), colors: BARK, base: 2.7, paint: (x, y, z) => (y > 71 ? { colors: ramp('#7d4b35 #a1683f #c98f58 #ecc98d #fbe6b8'), by: 1.4 } : (valueNoise(x / 2.4, y / 8, 5) > 0.38 ? -1 : 0) + (Math.hypot(x - 15, (y - 44) * 0.7) < 2.4 && z > 0 ? -1.4 : 0)) },
  { form: join(...[6, 10.4, 14.8, 19.2].map((y) => torus([0, y, 0], 7, 2.3))), colors: ramp('#7a5236 #a67747 #cda066 #e8c78c #f8e4b4'), base: 2.8 },
  { form: join(...[-1, 1].map((s) => turn(torus([s * 24.4, 63, 0], 5.6, 2), s * -0.36, [0, 1], [s * 24.4, 63, 0]))), colors: coral, base: 2.8 },
], { foot: 72, plunge: 0.42 });
/** Sa poche de cuir. */
const pouch = one(34, 22, () => [{ form: cut(egg([0, 7, 0], [13, 7, 7]), egg([0, 12, 1], [9.6, 7.4, 6])), colors: BARK, base: 3.4, paint: (x, y, z, n) => (y > 9 && n[2] > 0.3 && Math.abs(x) % 4 < 1.2 ? { colors: CREAM, by: 0 } : 0) }], { foot: 16 });

/** Une balle de cuir cousue : la couture tourne vraiment autour. */
const softball = one(26, 26, () => [{
  form: ball([0, 11.4, 0], 10.6), colors: ramp('#6b4a4c #a98474 #d9bfa4 #f4e6cc #fffaec #ffffff'), base: 2.9,
  paint: (x, y, z, n) => {
    const p = [n[0] * 0.86 + n[1] * 0.5, n[1] * 0.86 - n[0] * 0.5, n[2]];
    const wave = p[1] - 0.52 * Math.cos(Math.atan2(p[2], p[0]) * 2) * Math.hypot(p[0], p[2]);
    const gap = Math.abs(wave);
    if (gap < 0.09) return { colors: coral, by: 0.2 };
    if (gap < 0.24 && Math.floor((Math.atan2(p[2], p[0]) + 7) * 5.4) % 2) return { colors: coral, by: 1 };
    return valueNoise(x / 2, (y + z) / 2, 3) > 0.6 ? -0.5 : 0;
  },
}], { foot: 22.6 });

// ── Les ballons ──────────────────────────────────────────────────────────────

const BANDS = [coral, orange, yellow, green, blue, violet];
/** Un ballon gonflé : une peau tendue et brillante, le nœud dessous, la lumière qui passe au bord. */
const balloon = (tint, i) => [
  {
    form: (x, y, z) => egg([0, 40, 0], [15.4, y < 40 ? 20 : 16.4, 15.4])(x, y, z) * 0.85, colors: tint ?? coral, base: 2.7,
    paint: (x, y, z, n) => {
      const glow = n[0] > 0.5 && n[1] < 0.1 && n[2] > 0 ? 1.1 : 0;
      const isShine = Math.hypot((n[0] + 0.5) * 1.3, (n[1] - 0.62) * 0.9) < 0.2 || Math.hypot(n[0] + 0.72, n[1] - 0.18) < 0.07;
      if (!tint) return isShine ? '#ffffff' : { colors: BANDS[clamp(Math.floor((x * 0.9 + y - 22) / 6), 0, 5)], by: glow };
      if (isShine) return tint[5];
      if (i === 5 && star(x, y - 40, 9.6)) return { colors: CREAM, by: 1.8 };
      return glow;
    },
  },
  { form: join(cone([0, 16.6, 0], 5, 3.4, 1.4), torus([0, 17, 0], 2.6, 1)), colors: tint ?? violet, base: 2.4 },
];
const STRING = ['#fff4dc', '#cbb59c'];
const balloons = () => sheet(40, 68, 7, 1, (image, i) => {
  const tint = [coral, blue, green, yellow, pink, gold, null][i];
  for (let y = 40; y < 67; y++) image.set(Math.round(20 + Math.sin((y - 40) * 0.36) * 2 * Math.min(1, (y - 40) / 8)), y, STRING[y % 5 === 4 ? 1 : 0]);
  image.blit(carve(40, 68, rich(balloon(tint, i)), { ...VIEW, foot: 54.5, plunge: 0.36 }));
});

/** Ceux qui s'échappent de la fête, à la taille des Pokémon du ranch : une couleur par case, la ficelle dessous. */
const STRAYS = [coral, blue, yellow, pink, violet];
const strays = () => sheet(24, 46, STRAYS.length, 1, (image, i) => {
  for (let y = 24; y < 45; y++) image.set(Math.round(12 + Math.sin((y - 24) * 0.42) * 1.6 * Math.min(1, (y - 24) / 6)), y, STRING[y % 4 === 3 ? 1 : 0]);
  image.blit(carve(24, 46, rich([
    { form: (x, y, z) => egg([0, 22, 0], [8.8, y < 22 ? 11.4 : 9.4, 8.8])(x, y, z) * 0.85, colors: STRAYS[i], base: 2.7, paint: (x, y, z, n) => (Math.hypot((n[0] + 0.48) * 1.2, (n[1] - 0.6) * 0.9) < 0.24 ? STRAYS[i][5] : n[0] > 0.5 && n[1] < 0.1 && n[2] > 0 ? 1.1 : 0) },
    { form: cone([0, 8.4, 0], 3.6, 2.2, 0.9), colors: STRAYS[i], base: 2.4 },
  ]), { ...VIEW, foot: 33, plunge: 0.36 }));
});

// ── Les trois gobelets ───────────────────────────────────────────────────────

/** Un gobelet de magicien : émail bleu nuit, côtes bombées, cerclages d'or et une étoile en relief. */
const cup = one(66, 72, () => {
  const side = (y) => 25 - y * 0.155;
  const ribs = (x, y, z) => { const a = Math.atan2(z, x); return Math.hypot(x, z) - side(y) - Math.abs(Math.cos(a * 8)) * 0.9; };
  return [
    { form: (x, y, z) => Math.max(ribs(x, y, z) * 0.9, -y, y - 48), colors: navy, base: 2.7, paint: (x, y, z, n) => {
      if (n[1] > 0.7) return Math.hypot(x, z) < 11 ? (star(x, z * 1.05, 8) ? { colors: gold, by: 1 } : -0.7) : 0.3;
      const a = (Math.atan2(z, x) / TAU) * 16;
      return Math.abs(((a % 1) + 1) % 1 - 0.5) < 0.09 && (y % 9 + 9) % 9 < 1.6 ? { colors: gold, by: 1.6 } : valueNoise(x / 7, y / 9, 3) * 0.6;
    } },
    { form: join(torus([0, 2.4, 0], side(2) + 0.8, 3.2), torus([0, 47, 0], side(47) + 0.2, 2), torus([0, 38.5, 0], side(38) + 0.9, 1.5)), colors: gold, base: 2.7 },
    { form: (x, y, z) => { const r = side(20) + 1.6; const flat = star(x, y - 21, 11.4) ? -1 : 1; return Math.max(Math.hypot(x, z) - r - 0.9, flat * 1.1, -z); }, colors: gold, base: 3.4, seam: 0.6 },
    ...[-2, -1, 0, 1, 2].map((k) => ({ form: ball([Math.sin(k * 0.52) * (side(2) + 3.4), 2.6, Math.cos(k * 0.52) * (side(2) + 3.4)], 1.7), colors: k % 2 ? coral : teal, base: 3.2, seam: 0.5 })),
  ];
}, { foot: 57.5 });

/** Une fraise : larges épaules, pointe arrondie, peau lisse et brillante semée de quelques graines, collerette posée à plat sur le dessus. */
export const plump = (scale = 1, flesh = ramp('#6a1230 #a51d38 #d8303f #f0504c #ff8571 #ffd9c8'), tilt = 0) => {
  const k = scale;
  const [TALL, WIDE] = [27 * k, 13 * k];
  const girth = (y) => WIDE * Math.sin(clamp(y / TALL, 0, 1) ** 1.5 * Math.PI) ** 0.52;
  const body = (x, y, z) => Math.max(Math.hypot(x, z) - girth(y), y - TALL, -y) * 0.6;
  // Chaque feuille part du centre, épouse l'épaule et relève à peine sa pointe.
  const leaves = Array.from({ length: 6 }, (_, i) => {
    const a = (i / 6) * TAU + 0.52;
    const at = (r, y) => [Math.cos(a) * r * k, y * k, Math.sin(a) * r * k];
    return join(stick(at(0, 26.8), at(6, 26.6), 2 * k, 2.5 * k), stick(at(6, 26.6), at(11.4, 23.4), 2.5 * k, 0.7 * k));
  });
  const lean = (form) => (tilt ? turn(form, tilt, [0, 1], [0, 10 * k, 0]) : form);
  const [c, d] = [Math.cos(tilt), Math.sin(tilt)];
  const seed = (x, y, z) => {
    const [u, v] = [x * c + (y - 10 * k) * d, 10 * k - x * d + (y - 10 * k) * c];
    const row = Math.round(v / (5.4 * k));
    const around = [0, 6, 8, 9, 7, 0][row] ?? 0;
    if (!around || z < 0) return false;
    const turnAt = (Math.atan2(u, z) / TAU) * around + (row % 2) * 0.5;
    return Math.abs(turnAt - Math.round(turnAt)) * (TAU * girth(v)) / around < 0.62 && Math.abs(v - row * 5.4 * k) < 0.5 + 0.55 * k;
  };
  return [
    { form: lean(body), colors: flesh, base: k < 0.8 ? 2 : 2.45, paint: (x, y, z, n) => (Math.hypot(n[0] + 0.56, n[1] - 0.42) < (k < 0.8 ? 0.13 : 0.17) && n[2] > 0 ? flesh[5] : seed(x, y, z) ? { colors: gold, by: 1.2 } : 0) },
    { form: lean(join(...leaves)), colors: LEAFY, base: 2.7, seam: k < 0.8 ? 0.5 : 1 },
    { form: lean(stick([0, 26 * k, 0], [2.2 * k, 31.5 * k, 0], 1.3 * k, 1.6 * k)), colors: ramp('#3b4a22 #5b7a2c #86a83c #b4cf5c #dcec92'), base: 2.2 },
  ];
};
const berry = one(38, 44, () => plump(1.02, undefined, 0.3), { foot: 36 });

// ── Le flipper ───────────────────────────────────────────────────────────────

/** Un gros champignon à pois, sur sa souche cerclée de cuivre ; il s'allume quand on le touche. */
const mushroom = cells(56, 54, [false, true], (isLit) => [
  { form: cone([0, 0, 0], 14, 19, 17), colors: BARK, base: 2.6, paint: (x, y, z, n) => (n[1] > 0.6 ? 0 : grain(Math.atan2(z, x) * 18, y, 0)) },
  { form: torus([0, 4, 0], 19, 1.5), colors: gold, base: 2.4 },
  { form: torus([0, 14, 0], 18.6, 4), colors: isLit ? yellow : coral, base: isLit ? 3.4 : 2.6, paint: (x, y, z) => (Math.abs((((Math.atan2(z, x) / TAU) * 14) % 1 + 1) % 1 - 0.5) < 0.15 && y > 14 ? { colors: CREAM, by: 1.6 } : 0) },
  { form: cone([0, 12, 0], 3.4, 16), colors: CREAM, base: isLit ? 3.8 : 2.7, paint: (x, y, z) => (Math.hypot(x, z) < 10 && Math.hypot(x, z) > 8.6 ? { colors: coral, by: 0.4 } : 0) },
], { foot: 39 });

/** Batteur : une pagaie arrondie, gainée de caoutchouc, sur un pivot de laiton ; de chaque côté, neuf positions, du repos au coup. */
const paddle = ([side, k]) => {
  const slope = Math.atan(Math.tan(0.46 - (k / 8) * 0.98) / Math.sin(0.95));
  const [c, s] = [Math.cos(slope) * side, Math.sin(slope)];
  const blade = (grow, h) => (x, y, z) => { const t = clamp((x * c + z * s) / 41, 0, 1); return Math.max(Math.hypot(x - c * 41 * t, z - s * 41 * t) - (8 - t * 3.4) - grow, y - h, -y); };
  return [
    { form: blade(0, 7), colors: coral, base: 2.7 },
    { form: blade(-2, 8.6), colors: WOOD, base: 3, paint: (x, y, z) => { const across = z * c * side - x * s * side; return Math.abs(across) < 0.8 && x * c + z * s > 8 ? { colors: gold, by: 1 } : valueNoise((x * c + z * s) / 8, across / 1.6, 6) > 0.4 ? -0.9 : 0; } },
    { form: join(cone([0, 0, 0], 11, 4.8, 4), ball([0, 11, 0], 2.8)), colors: gold, base: 2.7 },
  ];
};
const flipper = () => sheet(110, 74, 18, 1, (image, i) => image.blit(carve(110, 74, rich(paddle([i < 9 ? 1 : -1, i % 9])), { cx: 55, foot: 40, plunge: 0.95, punch: 0.45 })));

/** La rampe : des planches sur pilotis entre deux rondins, qui tournent en montant le long du bord. */
const climb = one(80, 172, () => {
  // Du plateau à l'image : le pied est en (174, 214), le bout en (192, 90).
  const spot = (t) => {
    const [a, b] = [[174 + 22 * t, 214 - 38 * t], [196 - 4 * t, 176 - 86 * t]];
    const y = 3 + t * 15;
    return [a[0] + (b[0] - a[0]) * t - 182, y, (a[1] + (b[1] - a[1]) * t - 214 + 3) / Math.sin(0.95)];
  };
  const N = 12;
  const dots = Array.from({ length: N + 1 }, (_, i) => spot(i / N));
  const sideways = dots.map((p, i) => { const [a, b] = [dots[Math.max(0, i - 1)], dots[Math.min(N, i + 1)]]; const [dx, dz] = [b[0] - a[0], b[2] - a[2]]; const l = Math.hypot(dx, dz); return [-dz / l, dx / l]; });
  const rail = (s) => join(...dots.slice(1).map((p, i) => { const [q, a, b] = [dots[i], sideways[i], sideways[i + 1]]; return stick([q[0] + a[0] * s * 11, q[1] + 3, q[2] + a[1] * s * 11], [p[0] + b[0] * s * 11, p[1] + 3, p[2] + b[1] * s * 11], 3); }));
  /** Le long du chemin, et l'écart au milieu. */
  const near = (x, z) => {
    let best = [Infinity, 0, 0, 0];
    for (let i = 0; i < N; i++) {
      const [p, q] = [dots[i], dots[i + 1]];
      const [dx, dz] = [q[0] - p[0], q[2] - p[2]];
      const t = clamp(((x - p[0]) * dx + (z - p[2]) * dz) / (dx * dx + dz * dz), 0, 1);
      const [ox, oz] = [x - p[0] - dx * t, z - p[2] - dz * t];
      const d = Math.hypot(ox, oz);
      if (d < best[0]) best = [d, (i + t) / N, p[1] + (q[1] - p[1]) * t, (ox * -dz + oz * dx) / Math.hypot(dx, dz)];
    }
    return best;
  };
  return [
    { form: (x, y, z) => { const [d, , h] = near(x, z); return Math.max(d - 10, Math.abs(y - h) - 1.6) * 0.9; }, colors: WOOD, base: 3, paint: (x, y, z) => {
      const [, along, , off] = near(x, z);
      const k = (along * 17) % 1;
      const arrow = (((along * 5 + 0.2 + Math.abs(off) * 0.022) % 1) + 1) % 1;
      if (arrow > 0.62 && arrow < 0.8 && Math.abs(off) < 7) return { colors: yellow, by: 1 };
      return k < 0.12 ? -1.8 : valueNoise(off / 6, along * 60, 4) > 0.4 ? -0.8 : 0;
    } },
    { form: join(rail(-1), rail(1)), colors: WOOD, base: 3.4, paint: (x, y, z) => (valueNoise(x / 2, z / 9, 5) > 0.42 ? -1 : 0) },
    { form: join(...[4, 8, 12].flatMap((i) => [-1, 1].map((s) => stick([dots[i][0] + sideways[i][0] * s * 10, 0, dots[i][2] + sideways[i][1] * s * 10], [dots[i][0] + sideways[i][0] * s * 10, dots[i][1], dots[i][2] + sideways[i][1] * s * 10], 2.2)))), colors: BARK, base: 2.4 },
    ...[0, N].map((i) => ({ form: join(...[-1, 1].map((s) => ball([dots[i][0] + sideways[i][0] * s * 11, dots[i][1] + 4, dots[i][2] + sideways[i][1] * s * 11], 4.4))), colors: i ? gold : coral, base: 2.8 })),
  ];
}, { cx: 36, foot: 158, plunge: 0.95, reach: 190 });

/** Rebond : un coin de bois plein, trois plots, une grosse lanière tendue entre eux. */
const kicker = cells(38, 74, [[0, 0], [0, 1], [1, 0], [1, 1]], ([side, lit]) => {
  const s = side ? -1 : 1;
  const [a, b, c] = [[-9 * s, 0, -38], [-9 * s, 0, 6], [11 * s, 0, 20]];
  const inside = (x, z) => { const px = x * s; return Math.max(-9 - px, (z - 6) - (px + 9) * 0.7, (px + 9) * 0.945 - (z + 38) * 0.325); };
  return [
    { form: (x, y, z) => Math.max(inside(x, z), y - 7, -y), colors: WOOD, base: 3, paint: (x, y, z, n) => (n[1] > 0.6 ? (star(x + 3 * s, -(z - 2), 5) ? { colors: yellow, by: 1.2 } : valueNoise(x / 1.8, z / 8, 6) > 0.4 ? -0.8 : 0) : -0.4) },
    { form: join(...[[a, c], [a, b], [b, c]].map(([p, q]) => stick([p[0], 6, p[2]], [q[0], 6, q[2]], 2.2))), colors: lit ? yellow : coral, base: lit ? 3.7 : 2.8 },
    { form: join(...[a, b, c].flatMap(([x, , z]) => [cone([x, 0, z], 10, 3.4), egg([x, 10.4, z], [3.8, 2, 3.8])])), colors: gold, base: 2.6 },
  ];
}, { cx: 19, foot: 52, plunge: 0.95 });

/** Piquet de bois à tête ronde ; le grand porte un ruban. */
const peg = cells(16, 34, [0, 1], (_, tall) => [
  { form: cone([0, 0, 0], tall ? 22 : 11, 4.4, 4), colors: WOOD, base: 2.8, paint: (x, y, z, n) => (tall && y > 11 && y < 16 ? { colors: coral, by: 0.4 } : n[1] > 0.6 ? 0 : grain(x * 2, y, z)) },
  { form: egg([0, tall ? 22 : 11, 0], [4.8, 3.2, 4.8]), colors: WOOD, base: 3.4 },
], { foot: 30 });

/** Étoile des couloirs : un médaillon épais, gravé puis doré. */
const token = cells(32, 28, [0, 1], (_, lit) => [
  { form: cone([0, 0, 0], 4.4, 13.4, 12.6), colors: lit ? gold : WOOD, base: 2.5, paint: (x, y, z, n) => (n[1] < 0.6 ? 0 : star(x, -z, 9.6) ? (lit ? '#fffdf0' : -1.9) : lit ? 0 : 0.2) },
  { form: torus([0, 4.2, 0], 11.8, 1.5), colors: lit ? gold : BARK, base: lit ? 2.6 : 2.8 },
], { foot: 15, plunge: 0.86 });

/** La bille : une vraie petite Poké Ball. */
const steel = one(18, 18, () => [{
  form: ball([0, 7.4, 0], 6.9), colors: CREAM, base: 3, paint: (x, y, z, n) => {
    const v = n[1] * 0.9 - n[2] * 0.25;
    const eye = Math.hypot(n[0], v);
    if (n[2] > 0 && eye < 0.24) return CREAM[5];
    if ((n[2] > 0 && eye < 0.4) || Math.abs(v) < 0.12) return '#2a1b33';
    if (Math.hypot(n[0] + 0.5, n[1] - 0.72) < 0.2) return '#ffffff';
    return v > 0 ? { colors: coral, by: 0 } : 0;
  },
}], { foot: 15.3 });

// ── La machine à pièces ──────────────────────────────────────────────────────

const SILVER = ramp('#2d3048 #565b78 #8c93ab #b9c0cf #dde2ea #ffffff');
const SIZES = [0.76, 0.84, 0.92, 1];
/** Un jeton couché, sa tranche striée, un cordon et un moyeu ; en quatre tailles, du fond vers le bord. */
const coin = cells(20, 16, [SILVER, gold, violet, green].flatMap((tint, kind) => SIZES.map((size) => [tint, kind, size])), ([tint, kind, k]) => [
  { form: cone([0, 0, 0], 2.6, 7.2 * k), colors: tint, base: kind ? 2.5 : 1.7, paint: (x, y, z, n) => {
    if (n[1] < 0.6) return Math.floor((Math.atan2(z, x) + 7) * 6) % 2 ? -1.2 : 0.3;
    const r = Math.hypot(x, z) / k;
    if (r > 5.4) return 0.9;
    if (r > 4.4) return -1.3;
    return kind ? (star(x / k, -z / k, 4.6) ? 1.6 : -0.6) : r < 1.7 ? -1.6 : r < 3 ? 0.7 : -0.5;
  } },
], { foot: 10, plunge: 0.86, punch: 0.4 });
/** Le bec d'or : un entonnoir ventru, sa fente et deux rivets. */
const spout = one(44, 34, () => [
  { form: (x, y, z) => box([0, 10, 0], [15 - (18 - y) * 0.42, 9, 8], 2)(x, y, z) * 0.85, colors: gold, base: 2.6, paint: (x, y, z, n) => (n[2] > 0.5 && y < 6.5 && Math.abs(x) < 6.6 ? '#2a1520' : n[2] > 0.5 && star(x, y - 12.5, 4.6) ? { colors: coral, by: 1 } : 0) },
  { form: box([0, 21, 0], [18, 3.4, 9.6], 1.6), colors: gold, base: 3.1 },
  { form: join(ball([-14, 21, 9.4], 1.6), ball([14, 21, 9.4], 1.6)), colors: coral, base: 3 },
], { foot: 28 });
/** L'étoile de la chance : bombée, joufflue, deux petits yeux. */
const nugget = one(40, 38, () => {
  const arms = Array.from({ length: 5 }, (_, i) => { const a = (i / 5) * TAU + Math.PI / 2; return stick([0, 17, 0], [Math.cos(a) * 13.4, 17 + Math.sin(a) * 13.4, 0], 6.4, 2.4); });
  return [{ form: join(egg([0, 17, 0], [9.4, 9.4, 6.6]), ...arms), colors: yellow, base: 2.9, paint: (x, y, z, n) => (n[2] > 0.4 && Math.abs(Math.abs(x) - 3) < 1.1 && Math.abs(y - 17) < 2.5 ? '#3b2742' : n[2] > 0.4 && Math.hypot(Math.abs(x) - 6, y - 13.4) < 1.5 ? { colors: coral, by: 1.4 } : 0) }];
}, { foot: 34, plunge: 0.4 });

// ── Le basket ────────────────────────────────────────────────────────────────

/** L'arceau : un tube d'acier rond, laqué orange, et les attaches du filet ; le fond, puis le devant. */
const rim = cells(72, 34, [0, 1], (_, front) => [
  { form: both(torus([0, 6, 0], 29, 2.6), (x, y, z) => (front ? -z : z)), colors: orange, base: 2.9, paint: (x, y, z) => (Math.abs((((Math.atan2(z, x) / TAU) * 16) % 1 + 1) % 1 - 0.5) < 0.07 ? 1.4 : 0) },
  ...(front
    ? Array.from({ length: 7 }, (_, i) => { const a = ((i + 0.5) / 7) * Math.PI; return { form: torus([Math.cos(a) * 29, 3, Math.sin(a) * 29], 1.4, 0.7), colors: STEEL, base: 3, seam: 0.4 }; })
    : [{ form: join(box([0, 6, -32], [9, 3, 4], 1), stick([-7, 4, -34], [-14, 6, -27], 1.6), stick([7, 4, -34], [14, 6, -27], 1.6)), colors: STEEL, base: 2.4 }]),
], { foot: 22, plunge: 0.3 });

/** Le panneau : des planches peintes et patinées, un cadre de rondins qui dépasse, des cordes aux angles. */
const board = one(136, 108, () => [
  { form: box([0, 46, 0], [56, 38, 3]), colors: CREAM, base: 2.9, paint: (x, y, z, n) => {
    if (n[2] < 0.5) return -0.6;
    const [u, v] = [Math.abs(x), y - 38];
    if (u < 23 && Math.abs(v) < 16 && (u > 19 || Math.abs(v) > 12)) return valueNoise(x / 2, y / 3) > 0.66 ? 0 : { colors: coral, by: 0.4 };
    const k = ((x + 200) % 19) - 0.6;
    if (k < 0.6 && k > -0.7) return { colors: BARK, by: 0.6 };
    const worn = valueNoise(x / 2.4, y / 8 + Math.floor((x + 200) / 19) * 5);
    return worn > 0.62 + y * 0.004 ? { colors: WOOD, by: 0.4 } : k < 1.8 ? 0.9 : worn * 0.5;
  } },
  { form: join(stick([-58, 4, 2], [-58, 88, 2], 5.6), stick([58, 4, 2], [58, 88, 2], 5.6), stick([-64, 10, 3], [64, 10, 3], 5.6), stick([-64, 83, 3], [64, 83, 3], 5.6)), colors: WOOD, base: 2.9, paint: (x, y, z) => (Math.abs(x) > 63 ? 1 : 0) + (Math.abs(x) > 52 ? (valueNoise(x / 1.8, y / 8, 4) > 0.4 ? -1 : 0) : valueNoise(x / 9, y / 1.8, 8) > 0.4 ? -1 : 0) },
  { form: join(...[-1, 1].flatMap((s) => [10, 83].map((y) => join(turn(torus([s * 58, y, 4], 6.4, 2), 0.8, [0, 1], [s * 58, y, 4]), turn(torus([s * 58, y, 4], 6.4, 2), -0.8, [0, 1], [s * 58, y, 4]))))), colors: ramp('#7a5236 #a67747 #cda066 #e8c78c #f8e4b4'), base: 2.8 },
], { foot: 100, plunge: 0.3 });
/** Le ballon : huit panneaux de cuir grené, des coutures creusées qui suivent la sphère. */
const basketball = cells(42, 42, [ramp('#5a2018 #93391e #c75a22 #ea8033 #fba952 #ffd896'), ramp('#7a4a10 #b9791a #e2a526 #f8cc45 #ffe885 #fffbdc')], (leather) => [{
  form: ball([0, 19, 0], 18), colors: leather, base: 2.7,
  paint: (x, y, z, n) => {
    const [c, s] = [Math.cos(0.42), Math.sin(0.42)];
    const [a, b] = [n[0] * c + n[1] * s, n[1] * c - n[0] * s];
    const [u, v] = [a * 0.86 + n[2] * 0.5, n[2] * 0.86 - a * 0.5];
    const bend = Math.abs(Math.hypot(u, v * 1) - 0.62);
    const seam = Math.min(Math.abs(b), Math.abs(u), Math.abs(Math.abs(u) - 0.68 + b * b * 0.36) * 0.9, bend > 9 ? bend : 9);
    if (seam < 0.045) return '#3f1719';
    if (Math.hypot(n[0] + 0.46, n[1] - 0.66) < 0.17) return leather[5];
    return (seam < 0.1 ? -0.9 : 0) + ((Math.round(x * 1.1) + Math.round(y * 1.1) * 2 + Math.round(z)) % 5 === 0 ? -0.45 : 0);
  },
}], { foot: 38 });

// ── La cloche de force ───────────────────────────────────────────────────────

const STONE = ramp('#3a2a3a #5a4a58 #82727c #a99a9c #cdc0ba #ece2d6');
const along = (colors, x, y, z) => ({ colors, by: grain(x, y, z) });
/** Cloche de bronze renversée comme une corolle : une anse, une gorge, une robe évasée à deux filets, un battant de fer. */
const robe = (y) => { const t = clamp((34 - y) / 30, 0, 1); return t < 0.3 ? 13.4 * Math.sqrt(1 - (1 - t / 0.3) ** 2 * 0.86) : 13.4 + ((t - 0.3) / 0.7) ** 2.2 * 7; };
const bronze = one(56, 56, () => [
  { form: (x, y, z) => Math.max((Math.hypot(x, z) - robe(y)) * 0.8, y - 34, 5 - y, -Math.max((Math.hypot(x, z) - robe(y) + 2.6) * 0.8, y - 31)), colors: gold, base: 2.5, paint: (x, y, z, n) => {
    const r = Math.hypot(x, z);
    if (r < robe(y) - 1.6 && y < 30) return -2.4;
    if (Math.abs(y - 11) < 0.8) return -1.5;
    if (Math.hypot(n[0] + 0.62, n[1] - 0.24) < 0.2 && n[2] > 0) return gold[5];
    return y > 13 && star(x, y - 19, 6.6) && z > 0 ? 1.5 : 0;
  } },
  { form: torus([0, 5.6, 0], 19.6, 2), colors: gold, base: 3 },
  { form: join(torus([0, 34, 0], 4.6, 1.6), hoop([0, 39, 0], 4.2, 1.7)), colors: STEEL, base: 2.4 },
  { form: join(stick([0, 12, 0], [0, 2, 4], 1.6), ball([0, -1, 8], 4.6)), colors: STEEL, base: 2.5 },
], { foot: 50 });
/** La masse, sculptée dans douze positions : levée derrière l'épaule, puis abattue sur la cible. */
const SWINGS = 12;
const heave = (k) => {
  const angle = 1.05 - (k / (SWINGS - 1)) * 2.35;
  const lean = (form) => turn(form, -angle, [0, 1]);
  const paintOf = (paint) => (x, y, z, n) => { const [c, t] = [Math.cos(-angle), Math.sin(-angle)]; return paint(x * c + y * t, y * c - x * t, z, n); };
  return [
    { form: lean(stick([0, 0, 0], [0, 48, 0], 2.7, 2.2)), colors: WOOD, base: 2.7, paint: paintOf((x, y, z) => (y < 19 ? { colors: coral, by: (((y + Math.atan2(z, x) * 1.2) % 5) + 5) % 5 < 1.3 ? -1.4 : 0.3 } : along(WOOD, x, y, z))) },
    { form: lean(ball([0, 0, 0], 3.6)), colors: gold, base: 2.6 },
    { form: lean(stick([-17, 50, 0], [17, 50, 0], 11.4)), colors: WOOD, base: 2.7, paint: paintOf((x, y, z) => (Math.hypot(x, y - 50) < 7 && z > 6 && star(x, y - 50, 7) ? { colors: gold, by: 1.5 } : along(WOOD, y, x, z))) },
    { form: lean(join(...[-17, 17].map((x) => both(stick([x - 4, 50, 0], [x + 4, 50, 0], 13), (px) => Math.abs(px - x) - 4.6)))), colors: STEEL, base: 2.6, paint: paintOf((x, y, z) => (Math.abs((((Math.atan2(z, y - 50) / TAU) * 8) % 1 + 1) % 1 - 0.5) < 0.1 && Math.abs(Math.abs(x) - 17) < 1.4 ? gold[5] : 0)) },
  ];
};
const hammer = () => sheet(156, 150, SWINGS, 1, (image, k) => image.blit(carve(156, 150, rich(heave(k)), { ...VIEW, foot: 88 })));
/** Le clocheton : deux montants, une poutre, un toit de bardeaux à quatre pans et son étoile. */
const belfry = one(112, 108, () => [
  { form: join(...[-29, 29].map((x) => box([x, 25, 0], [4.6, 25, 4.6], 1))), colors: WOOD, base: 2.6, paint: (x, y, z) => along(WOOD, x, y, z) },
  { form: join(...[-29, 29].map((x) => both(box([x, 6, 0], [5.8, 3, 5.8], 1)))), colors: STEEL, base: 2.5 },
  { form: join(...[-1, 1].map((s) => stick([s * 27, 34, 0], [s * 15, 48, 0], 2.8))), colors: WOOD, base: 2.4 },
  { form: box([0, 50, 0], [37, 3.6, 6], 1), colors: WOOD, base: 2.7, paint: (x, y, z) => along(WOOD, y, x, z) },
  { form: (x, y, z) => { const t = clamp((y - 53) / 24, 0, 1); return Math.max((Math.max(Math.abs(x) - 45 * (1 - t * 0.86), (Math.abs(z) - 17 * (1 - t * 0.86)))) * 0.62, 53 - y, y - 77); }, colors: coral, base: 2.2, paint: (x, y) => { const row = Math.floor((y - 53) / 4.8); const v = (y - 53) % 4.8; const at = ((x + row * 4.5) % 9 + 9) % 9; return v < 1 ? -1.4 : at < 1 ? -1 : (Math.floor((x + row * 4.5) / 9) * 7 + row * 3) % 5 === 0 ? 0.7 : 0; } },
  { form: join(box([0, 54, 0], [46, 1.6, 18], 0.8), box([0, 77, 0], [8, 1.8, 4], 0.8)), colors: gold, base: 2.5 },
  { form: (x, y, z) => { const [u, v] = [x, y - 89]; const k = Math.abs((((Math.atan2(u, v) / TAU) * 5) % 1 + 1) % 1 - 0.5) * 2; return Math.max((Math.hypot(u, v) - 4.4 - k * k * 6.6) * 0.5, Math.abs(z) - 2.8); }, colors: gold, base: 3 },
], { foot: 92 });
/** L'estrade : un plancher sur un muret, les étais du mât. */
const [DECK, POST] = [17, 22];
const pad = one(164, 104, () => [
  { form: box([0, DECK - 3, 0], [75, 3, 30], 1), colors: WOOD, base: 2.7, paint: (x, y, z, n) => { const v = ((z + 30) % 9 + 9) % 9; return n[1] > 0.6 ? (v < 0.9 ? -2 : Math.abs(((x + Math.floor((z + 30) / 9) * 31) % 47 + 47) % 47) < 1 ? -1.6 : valueNoise(x / 9, z / 1.8, 6) > 0.4 ? -0.8 : 0) : 0.3; } },
  { form: box([0, 6, 0], [72, 6.4, 27], 1.4), colors: STONE, base: 2.4, paint: (x, y, z, n) => { if (n[1] > 0.6) return 0; const row = Math.floor(y / 5); const at = ((x + row * 9) % 18 + 18) % 18; return y % 5 < 0.9 || at < 1 ? -1.8 : ((Math.floor((x + row * 9) / 18) * 5 + row * 3) % 4) * 0.3 - 0.3; } },
  { form: join(...[-1, 1].map((s) => stick([POST + s * 44, DECK, 4], [POST + s * 27, DECK + 34, -10], 3.4))), colors: WOOD, base: 2.5, paint: (x, y, z) => along(WOOD, x, y, z) },
  { form: join(...[-1, 1].flatMap((s) => [box([POST + s * 44, DECK + 1.6, 4], [5.4, 2, 5], 0.8)])), colors: STEEL, base: 2.5 },
], { foot: 72 });
/** Ce que l'on frappe : une rondelle de tronc cerclée de fer, coiffée d'un coussin de cuir clouté. */
const target = one(52, 42, () => [
  { form: cone([0, 0, 0], 13, 17, 16), colors: BARK, base: 2.5, paint: (x, y, z) => grain(Math.atan2(z, x) * 16, y, 0) },
  { form: join(torus([0, 3, 0], 16.6, 1.8), torus([0, 11, 0], 16, 1.8)), colors: STEEL, base: 2.6 },
  { form: egg([0, 13, 0], [15.4, 5.4, 15.4]), colors: coral, base: 2.8, paint: (x, y, z) => { const r = Math.hypot(x, z); return r < 4 ? { colors: gold, by: 1 } : r < 8 ? { colors: CREAM, by: 0.8 } : r > 12.6 && Math.abs((((Math.atan2(z, x) / TAU) * 12) % 1 + 1) % 1 - 0.5) < 0.2 ? { colors: gold, by: 1.6 } : 0; } },
], { foot: 32 });
/** Le poids qui grimpe : un chariot de laiton, un gros cabochon de verre. */
const puck = one(44, 32, () => [
  { form: box([0, 10, 0], [16, 6.4, 5], 2.4), colors: gold, base: 2.7, paint: (x, y) => (Math.abs(x) > 11 && Math.abs(Math.abs(x) - 13) < 1 && Math.abs(y - 10) < 1 ? STEEL[1] : 0) },
  { form: hoop([0, 10, 5], 7.4, 1.8), colors: STEEL, base: 2.8 },
  { form: egg([0, 10, 5], [6.4, 6.4, 4]), colors: coral, base: 3, paint: (x, y, z, n) => (Math.hypot(n[0] + 0.44, n[1] - 0.5) < 0.24 ? '#ffffff' : 0) },
], { foot: 26 });

/** La jauge : un tube de verre dans une planche sculptée, plantée sur son pied. Quatre calques : éteinte, étoile allumée, liquide, reflet. */
const LEVELS = [green, ramp('#3f6a1f #6d9a2a #a5d94f #c6ec78 #e2f9ae #ffffff'), yellow, orange, coral];
const TUBE = [52, 186];
const gauge = () => sheet(64, 216, 4, 1, (image, layer) => {
  const tube = stick([0, TUBE[0], 5], [0, TUBE[1], 5], 7);
  const parts = layer === 2
    ? [{ form: (x, y, z) => Math.max(Math.hypot(x, z - 5) - 6.6, TUBE[0] - 6 - y, y - TUBE[1] - 5), colors: green, base: 2.9, paint: (x, y) => { const at = (y - TUBE[0] + 6) / (TUBE[1] - TUBE[0] + 11); return { colors: LEVELS[clamp(Math.floor(at * 5), 0, 4)], by: (at * 5) % 1 < 0.05 ? -1.2 : x < -2 && x > -4.4 ? 1.4 : 0 }; } }]
    : [
        { form: join(cone([0, 0, -2], 44, 5, 4.4)), colors: WOOD, base: 2.4, paint: (x, y, z) => along(WOOD, x, y, z) },
        { form: egg([0, 1, 0], [13, 5, 9]), colors: STONE, base: 2.6 },
        { form: cut(box([0, 119, 0], [15, 80, 5], 3), (x, y, z) => Math.max(Math.hypot(x, z - 5) - 8, 45 - y, y - 193)), colors: WOOD, base: 2.7, paint: (x, y, z) => along(WOOD, x, y, z) },
        { form: join(...[42, 196].map((y) => box([0, y, 0.6], [17, 3.4, 6.4], 1.4))), colors: gold, base: 2.7 },
        { form: tube, colors: ramp('#1f1522 #2f1f2c #46303a #5d4348 #7d6262 #a48a84'), base: 1.6, paint: (x) => (x < -2.6 && x > -4.8 ? 1.6 : 0) },
        { form: (x, y, z) => Math.max((Math.hypot(x, y - 214) - 13) * 0.5, star(x, y - 214, 13) ? -9 : 1.2, Math.abs(z - 1) - 3), colors: layer === 1 ? CREAM : gold, base: layer === 1 ? 3.6 : 2.4 },
      ];
  if (layer === 3) { for (let y = 44; y < 170; y++) for (const x of [28, 29]) if (y % 41 > 5) image.set(x, y, '#ffffff66'); return; }
  image.blit(carve(64, 216, rich(parts), { ...VIEW, foot: 206 }));
});

/** Identifiant → dessin, dans items/. */
export const TOYS = {
  play_claw: claw, play_capsule: capsule, play_can: can, play_crate: crate, play_shelf: shelf, play_sling: sling, play_pouch: pouch, play_softball: softball, play_balloon: balloons, stray_balloon: strays,
  play_cup: cup, play_berry: berry, play_mushroom: mushroom, play_flipper: flipper, play_ramp: climb, play_kicker: kicker, play_peg: peg, play_token: token, play_steel: steel,
  play_bell: bronze, play_hammer: hammer, play_belfry: belfry, play_pad: pad, play_target: target, play_puck: puck, play_gauge: gauge,
  play_coin: coin, play_spout: spout, play_nugget: nugget, play_rim: rim, play_board: board, play_basketball: basketball,
};
