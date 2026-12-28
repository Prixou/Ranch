// La rareté d'un Pokémon sauvage, sur sa fiche : un écriteau à emblème et la niche de son portrait. Tout est sculpté, de face.
import { sheet, TAU, valueNoise } from './kit.mjs';
import { ramp } from './art.mjs';
import { CREAM, PAINT } from './fair.mjs';
import { ball, both, box, carve, cut, egg, hoop, join, stick } from './solid.mjs';

const { coral, blue, violet, gold, green, yellow } = PAINT;
const SILVER = ramp('#2d3048 #565b78 #8c93ab #b9c0cf #dde2ea #ffffff');
const TIMBER = ramp('#2c1710 #4c2a1a #714226 #95603a #b98553 #dcb381');
const BRONZE = ramp('#2c1710 #55301c #875227 #b5793a #dba75c #f6d59a');
const FRONT = { plunge: 0.1, punch: 0.45 };
/** Tout se dessine autour de (0, 0), puis se pose debout sur le sol de l'atelier. */
const raise = (parts, by) => parts.map(({ form, paint, base = 2.1, ...part }) => ({ ...part, base: base - 0.5, form: (x, y, z) => form(x, y - by, z), ...(paint && { paint: (x, y, z, n) => paint(x, y - by, z, n) }) }));
const mod = (a, b) => ((a % b) + b) % b;
const flip = (form) => (x, y, z) => form(Math.abs(x), y, z);
const glint = (n, u = -0.45, v = 0.55, size = 0.3) => Math.hypot(n[0] - u, n[1] - v) < size;

// ── Les emblèmes, autour du point (0, 0) ─────────────────────────────────────

const petals = (count, long, thick, start = Math.PI / 2) => Array.from({ length: count }, (_, i) => { const a = start + (i / count) * TAU; return [Math.cos(a) * long, Math.sin(a) * long, thick]; });
/** Commun : un trèfle. */
const clover = () => [
  { form: join(...petals(3, 6.2, 0).map(([x, y]) => egg([x, y + 1, 9], [5.4, 5.4, 3.4])), stick([0, 0, 8], [2.4, -11, 8], 1.7, 1.1)), colors: green, base: 2.6, seam: 1, paint: (x, y) => (Math.hypot(x, y - 1) < 2 ? -1 : 0) },
];
/** Peu commun : une goutte de saphir taillée. */
const sapphire = () => [
  { form: (x, y, z) => { const a = (Math.round((Math.atan2(y, x) / TAU) * 8) / 8) * TAU; const r = x * Math.cos(a) + y * Math.sin(a); return Math.max(r * 0.75 + (z - 8) * 0.68 - 7.4, r - 10, 6 - z, z - 13.5); }, colors: blue, base: 2.6, seam: 1, paint: (x, y, z, n) => (n[2] > 0.95 ? 0.9 : glint(n, -0.45, 0.45, 0.3) ? 2 : 0) },
];
/** Rare : une étoile d'or. */
const star = () => [
  { form: join(egg([0, 0, 9], [5.6, 5.6, 4.4]), ...petals(5, 12.6, 8).map(([x, y]) => stick([0, 0, 9], [x, y, 8], 4.6, 1.1))), colors: yellow, base: 2.8, seam: 1, paint: (x, y, z, n) => (glint(n, -0.3, 0.5, 0.25) ? 1.2 : 0) },
];
/** Légendaire : une couronne. */
const crown = () => [
  { form: join(box([0, -6, 8], [10.4, 2.8, 4], 1.4), ...[-9, 0, 9].map((x) => stick([x * 0.8, -5, 8], [x * 1.1, x ? 5.4 : 8, 8], 3.8, 1.2)), ...[-9, 0, 9].map((x) => ball([x * 1.14, x ? 7 : 10, 8], 2.1))), colors: gold, base: 2.8, seam: 1 },
  { form: join(ball([0, -6, 12], 2.2), ball([-6.4, -6, 11.6], 1.6), ball([6.4, -6, 11.6], 1.6)), colors: blue, base: 3, seam: 0.8, paint: (x, y, z, n) => (glint(n) ? 2 : 0) },
];

/** Émail, monture, emblème, et la force de l'éclat au fond de la niche. */
const LOOKS = {
  common: { enamel: ramp('#24331c #35502a #4b6f38 #668c48 #8cab63 #bccf92'), metal: TIMBER, emblem: clover, seat: CREAM, shine: 0 },
  uncommon: { enamel: ramp('#101f4a #1a357a #2a54ab #4579cf #78a5e6 #bcd8f8'), metal: SILVER, emblem: sapphire, seat: SILVER, shine: 0.35 },
  rare: { enamel: ramp('#260f45 #431c72 #6630a0 #8b4fc6 #b482e2 #dfc2f6'), metal: gold, emblem: star, seat: violet, shine: 0.8 },
  legendary: { enamel: ramp('#4a0d16 #7a1822 #ab2a2c #d2503f #ee8b68 #fbcba6'), metal: gold, emblem: crown, seat: coral, shine: 1 },
};

// ── L'écriteau ───────────────────────────────────────────────────────────────

const [WIDE, TALL] = [148, 46];
const banner = ({ enamel, metal, emblem, seat }) => () => sheet(WIDE, TALL, 1, 1, (image) => {
  const at = -WIDE / 2 + 23;
  const shift = (parts) => parts.map(({ form, paint, ...part }) => ({ ...part, form: (x, y, z) => form(x - at, y, z - 3), ...(paint && { paint: (x, y, z, n) => paint(x - at, y, z - 3, n) }) }));
  const tail = (x, y, z) => { const u = x - 58; return Math.max(Math.abs(y) - 9, -u, u - 14 + Math.max(0, 6 - Math.abs(y)) * 0.8, Math.abs(z + 3) - 2.4) * 0.8; };
  image.blit(carve(WIDE, TALL, raise([
    // Le bout du ruban, derrière la plaque.
    { form: tail, colors: enamel, base: 1.7, paint: (x, y) => (Math.abs(Math.abs(y) - 6.6) < 0.8 ? { colors: metal, by: 0 } : 0) },
    // La plaque : un cadre bombé, un émail en creux.
    { form: cut(box([4, 0, 0], [60, 13, 4.4], 3.4), box([4, 0, 5], [56.6, 9.6, 3], 2)), colors: metal, base: 2.3 },
    { form: box([4, 0, 0], [57.4, 10.4, 2.4], 1), colors: enamel, base: 2.5, paint: (x, y) => (y > 7.4 ? -1.1 : y < -7.6 ? 0.8 : metal === TIMBER ? valueNoise(x / 9, y / 1.6, 4) * 0.7 - 0.3 : mod(x + y, 12) < 1 || mod(x - y, 12) < 1 ? 0.35 : 0) },
    { form: join(...[[58, 9], [58, -9]].map(([x, y]) => ball([x, y, 4], 1.9))), colors: metal, base: 2.8, seam: 0.8 },
    // Le médaillon de l'emblème.
    { form: both((x, y) => Math.hypot(x - at, y) - 18.4, (x, y, z) => Math.abs(z - 2) - 5), colors: seat, base: metal === TIMBER ? 2.4 : 1.7, seam: 1, paint: (x, y) => (Math.hypot(x - at, y) > 14.4 ? -0.8 : 0) },
    { form: (x, y, z) => hoop([at, 0, 6.6], 17.6, 2.5)(x, y, z), colors: metal, base: 2.5, seam: 1 },
    ...shift(emblem()),
  ], TALL / 2), { ...FRONT, foot: TALL - 1 }));
});

// ── La niche du portrait ─────────────────────────────────────────────────────

const NICHE = 62;
const niche = ({ enamel, metal, shine }) => () => sheet(NICHE, NICHE, 1, 1, (image) => {
  const half = NICHE / 2 - 2;
  image.blit(carve(NICHE, NICHE, raise([
    { form: cut(box([0, 0, 0], [half, half, 6], 4), box([0, 0, 8], [half - 4.4, half - 4.4, 8], 3)), colors: metal, base: 2.3, paint: (x, y) => (Math.max(Math.abs(x), Math.abs(y)) > half - 1.6 ? -0.5 : 0) },
    { form: box([0, 0, -2], [half - 3.6, half - 3.6, 2.4]), colors: enamel, base: 2.9, paint: (x, y) => {
      const edge = Math.max(Math.abs(x), Math.abs(y));
      const dip = y > half - 8.4 || x < -half + 6.4 ? -1.2 : 0;
      const ray = shine > 0 && mod((Math.atan2(x, y + 4) / TAU) * 14, 1) < 0.5 ? shine : 0;
      return dip + ray + Math.max(0, 1 - Math.hypot(x, y + 2) / 25) * 1.1 - (edge > half - 5 ? 0.4 : 0);
    } },
    { form: flip((x, y, z) => ball([half - 2.6, half - 2.6, 6], 2.6)(x, Math.abs(y), z)), colors: metal, base: 2.8, seam: 0.8 },
  ], NICHE / 2), { ...FRONT, plunge: 0.04, foot: NICHE - 1 }));
});

/** Identifiant → dessin, dans items/. */
export const RARITY = Object.fromEntries(Object.entries(LOOKS).flatMap(([name, look]) => [[`rarity_${name}`, banner(look)], [`niche_${name}`, niche(look)]]));
