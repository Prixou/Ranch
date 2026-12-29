// Les vieux objets de l'auberge que papi glisse dans ses lettres, et les cadres de son mur : chacun rappelle l'un de ses quatre amis.
import { TAU, clamp, valueNoise } from './kit.mjs';
import { ramp } from './art.mjs';
import { BLUE, CREAM, DARK, FLAME, GOLD, GREEN, IRON, OAK, PINK, RED, TEAL, flip, post, wood } from './gifts.mjs';
import { ball, both, box, cone, cut, egg, hoop, join, stick, torus, turn } from './solid.mjs';

const NIGHT = ramp('#15121f #262234 #3a354c #565069 #7d7890 #b3b0c0 #e8e6ee');
const ROPE = ramp('#5d4030 #8d6641 #b98d57 #d9b176 #edd09b #fae7c2 #fff8e6');
const GLASS = ramp('#8a4a1c #d07a22 #ffab36 #ffd25e #ffe994 #fff7d0 #ffffff');
const VIOLET = ramp('#2f1a55 #54308a #7d4fc0 #a57de0 #c9acf4 #e6d6ff #faf5ff');
const mod = (a, b) => ((a % b) + b) % b;
const at = (n, make) => Array.from({ length: n }, (_, i) => make(i));

// ── Le livre d'or ────────────────────────────────────────────────────────────
/** Le pupitre penche vers nous : tout ce qui est posé dessus suit la même pente. */
const DESK = -0.62;
const tilted = (form) => turn(form, -DESK, [1, 2], [0, 42, 0]);
const onDesk = (x, y, z) => {
  const [c, s] = [Math.cos(-DESK), Math.sin(-DESK)];
  const [u, v] = [y - 42, z];
  return [x, u * c + v * s, v * c - u * s];
};
/** Une page de signatures : des lignes d'encre, un petit cœur, et l'empreinte mouillée d'une patte. */
const signed = (x, y, z) => {
  const [X, , v] = onDesk(x, y, z);
  const u = Math.abs(X);
  if (u < 0.8) return { colors: CREAM, by: -2 };
  if (X > 0) {
    const paw = Math.min(Math.hypot((X - 8.4) / 1.3, v - 3) - 2.3, ...[-3.9, -1.3, 1.5, 4].map((d) => Math.hypot(X - 8.4 - d, v + 1.6 - Math.abs(d) * 0.36) - 1.1));
    if (paw < 0) return { colors: BLUE, by: -0.4 };
  }
  // Des noms, les uns sous les autres : chacun son écriture, avec un blanc entre deux mots.
  const line = Math.floor((v + 20) / 3);
  const long = 11.4 - valueNoise(line * 7, X > 0 ? 3 : 9, 4) * 5;
  const isWord = mod(u + line * 2.7, 5.4) > 1;
  if (mod(v + 20, 3) < 1 && u > 2.6 && u < 2.6 + long && isWord && (X < 0 || v < -3)) return { colors: line % 3 === 1 ? BLUE : NIGHT, by: line % 3 === 1 ? -1.6 : 0.4 };
  return u > 14.6 ? -0.8 : 0.5;
};
const guestbook = () => [
  // Un pied tourné, sur trois marches rondes.
  { form: join(cone([0, 0, 0], 3, 13, 12.4), cone([0, 3, 0], 2.4, 9.6, 8.6), torus([0, 5.6, 0], 5, 1.6)), colors: DARK, base: 2.3, paint: (x, y, z, n) => (n[1] > 0.7 ? wood(x, y, z) + 0.2 : post(x, y, z)) },
  { form: join(cone([0, 5, 0], 34, 3, 2.7), egg([0, 14, 0], [4.8, 5.4, 4.8]), torus([0, 22, 0], 3, 1.5), egg([0, 29, 0], [4, 4.6, 4]), torus([0, 36, 0], 3.2, 1.6)), colors: DARK, base: 2.6, seam: 1, paint: (x, y, z) => wood(y, x, z) },
  // Le plateau, son rebord sculpté, puis le livre ouvert et son ruban.
  { form: tilted(box([0, 41, 0], [20, 1.7, 14], 1)), colors: DARK, base: 2.4, seam: 1, paint: (x, y, z) => wood(x, y, z) },
  { form: tilted(join(box([0, 43.4, 13.4], [19, 1.4, 1.5], 0.9), flip(ball([19, 43.4, 13.4], 2)))), colors: DARK, base: 2.9, seam: 1 },
  { form: tilted(box([0, 43.6, 0], [17.4, 1.2, 11.8], 0.6)), colors: RED, base: 2.4, seam: 1 },
  { form: tilted((x, y, z) => Math.max(Math.abs(y - 44.6 - 2.6 * Math.sin(clamp(Math.abs(x) / 16, 0, 1) * Math.PI) ** 0.7) - 1.2, Math.abs(x) - 16, Math.abs(z) - 10.8) * 0.7), colors: CREAM, base: 2.6, seam: 0.8, paint: signed },
  { form: tilted(join(box([1.6, 47.4, 4], [1, 0.5, 8.6], 0.3), box([1.8, 45, 14.4], [1, 3, 0.6], 0.3))), colors: RED, base: 2.9, seam: 0.8 },
  // L'encrier dans son coin, la plume plantée dedans.
  { form: join(cone([14.6, 49, -9.4], 4.6, 3.2, 2.5), torus([14.6, 53.8, -9.4], 2, 0.9)), colors: BLUE, base: 2.8, seam: 1 },
  { form: join(stick([14.6, 53, -9.4], [21, 66, -10], 0.8, 0.5)), colors: CREAM, base: 3, seam: 1 },
  { form: turn((x, y, z) => Math.max((Math.hypot((x - 20.4) / 3, (y - 66) / 8.4) - 1) * 3, Math.abs(z + 10) - 0.9) * 0.8, 0.44, [0, 1], [20.4, 66, -10]), colors: TEAL, base: 3, seam: 1, paint: (x, y) => { const k = (x - 20.4) * Math.cos(0.44) + (y - 66) * Math.sin(0.44); return Math.abs(k) < 0.6 ? { colors: CREAM, by: 1 } : mod(y * 1.2 - Math.abs(k) * 1.4, 3) < 0.8 ? -1 : 0.2; } },
];

// ── La lampe-tempête ─────────────────────────────────────────────────────────
const staves = (x, y, z) => { const k = (Math.atan2(z, x) / TAU) * 14 + 14.5; return Math.abs(mod(k, 1) - 0.5) > 0.41 ? -1.7 : (Math.floor(k) % 3) * 0.4 - 0.4 + valueNoise(k * 3, y / 6, 5) * 0.7; };
const KEG = 15;
const bulge = (y) => 12.6 + Math.sin((clamp(y, 0, KEG) / KEG) * Math.PI) * 2.2;
/** La flamme dans son verre : claire au cœur, orangée au bord ; un reflet file sur la gauche. */
const flame = (x, y, z) => {
  if (z < 0) return 0.4;
  const up = (y - 26) / 11;
  const k = Math.abs(x) / Math.max(0.4, 3.6 * Math.sqrt(Math.max(0, up < 0.3 ? up / 0.3 : (1 - up) / 0.7)));
  if (up > 0 && up < 1 && k < 0.5) return { colors: FLAME, by: 4 };
  if (up > 0 && up < 1 && k < 1) return { colors: FLAME, by: 0.8 };
  return x < -4 && x > -5.8 && y > 29 && y < 38 ? { colors: CREAM, by: 3 } : 0.8;
};
const stormlamp = () => [
  // Le tonnelet, ses cercles de fer, un cordage lové à son pied.
  { form: (x, y, z) => Math.max((Math.hypot(x, z) - bulge(y)) * 0.92, y - KEG, -y), colors: OAK, base: 2.2, paint: (x, y, z, n) => (n[1] > 0.7 ? (Math.hypot(x, z) > 11 ? 0.9 : Math.abs(mod(x + 30, 4.6) - 2.3) < 0.5 ? -1.8 : -0.5 + wood(x, y, z)) : staves(x, y, z)) },
  { form: join(...[2.8, KEG - 2.6].map((y) => (px, py, pz) => Math.max(Math.abs(Math.hypot(px, pz) - bulge(y) - 0.3) - 0.8, Math.abs(py - y) - 1.3))), colors: IRON, base: 2.6, seam: 0.9 },
  { form: join(torus([-10, 1.6, 10], 5.6, 1.7), torus([-10, 4.4, 10], 4.8, 1.6), stick([-5.6, 1.4, 14], [6, 1.2, 17], 1.5, 1.2)), colors: ROPE, base: 2.6, seam: 1, paint: (x, y, z) => (mod(Math.atan2(z - 10, x + 10) * 5 + y * 0.6, 1) < 0.35 ? -1.2 : 0.2) },
  // La lampe : le réservoir de laiton, le verre et sa flamme, la cage de fil de fer, le chapeau et l'anse.
  { form: join(cone([0, KEG, 0], 1.6, 8.8, 8.4), egg([0, KEG + 4, 0], [8.4, 3.4, 8.4]), cone([0, KEG + 6, 0], 3, 5.8, 5.2), ball([9, KEG + 4.6, 1], 1.7)), colors: GOLD, base: 2.4, seam: 1, paint: (x, y) => (Math.abs(y - KEG - 4) < 0.7 ? 0.8 : 0) },
  { form: egg([0, 33, 0], [8.2, 10, 8.2]), colors: GLASS, base: 2.7, seam: 1, paint: flame },
  { form: join(...[0.62, 1.38, 2.5, 3.5].map((k) => { const [c, s] = [Math.cos((k * TAU) / 4), Math.sin((k * TAU) / 4)]; return join(stick([c * 6.6, KEG + 6, s * 6.6], [c * 9.4, 33, s * 9.4], 0.5), stick([c * 9.4, 33, s * 9.4], [c * 5.4, 43.6, s * 5.4], 0.5)); })), colors: IRON, base: 2.6, seam: 1.2 },
  { form: join(cone([0, 42.6, 0], 1.8, 7.4, 6.8), cone([0, 44.4, 0], 4, 5.2, 3.4), cone([0, 48.4, 0], 2, 4.4, 3.8)), colors: GOLD, base: 2.5, seam: 1 },
  { form: both((x, y, z) => Math.hypot(Math.hypot(x, (y - 46) * 0.72) - 8, z) - 0.8, (x, y) => 45.6 - y), colors: IRON, base: 3.2, seam: 1 },
];

// ── La vieille radio ─────────────────────────────────────────────────────────
const dome = (x, y) => Math.max(Math.abs(x) - 19, y < 32 ? 0 : Math.hypot(x, y - 32) - 19);
const RAYS = [-0.95, -0.48, 0, 0.48, 0.95];
const radio = () => [
  { form: flip(join(box([14, 1.8, 6], [3.4, 2.4, 3], 0.9), box([14, 1.8, -6], [3.4, 2.4, 3], 0.9))), colors: DARK, base: 2.4 },
  { form: (x, y, z) => Math.max(dome(x, y), 3.4 - y, Math.abs(z) - 9.6), colors: OAK, base: 2, seam: 1, paint: (x, y, z, n) => (n[2] > 0.7 ? wood(x, y, z) * 0.8 : 0.2 + wood(z, y, x) * 0.7) },
  // Une moulure tout autour de la façade, un socle, et le tissu derrière ses rayons de bois.
  { form: (x, y, z) => Math.max(Math.abs(dome(x, y) + 1.6) - 1.3, 3.4 - y, Math.abs(z - 10) - 1.6), colors: DARK, base: 2.8, seam: 0.9 },
  { form: box([0, 5.4, 1], [20.4, 2.2, 11], 1), colors: DARK, base: 2.5, seam: 1, paint: wood },
  { form: (x, y, z) => Math.max(Math.hypot(x, y - 32) - 13.4, 28 - y, Math.abs(z - 9.6) - 0.8), colors: CREAM, base: 1.9, seam: 0.8, paint: (x, y) => ((Math.floor(x * 0.9 + 40) + Math.floor(y * 0.9)) % 2 ? 0.6 : -0.6) },
  { form: join(...RAYS.map((a) => stick([Math.sin(a) * 3.4, 28.6 + Math.cos(a) * 2, 11], [Math.sin(a) * 14, 32 + Math.cos(a) * 14, 11], 1.3, 1)), both(hoop([0, 28.4, 11], 4.4, 1.4), (x, y) => 28.4 - y), box([0, 28, 11], [14, 1.2, 1.2], 0.6)), colors: OAK, base: 3, seam: 0.8 },
  // Le cadran allumé, son aiguille, et trois boutons.
  { form: box([0, 20.4, 10.4], [13.6, 4.4, 1.2], 0.8), colors: GOLD, base: 2.7, seam: 0.9 },
  { form: box([0, 20.4, 11.6], [12, 3, 0.6], 0.4), colors: GLASS, base: 3, seam: 0.6, paint: (x, y) => (Math.abs(x - 4.4) < 0.6 ? { colors: RED, by: 0.4 } : mod(x + 30, 3) < 0.8 && y > 20.6 ? { colors: DARK, by: 0.6 } : y < 19.4 && mod(x + 30, 5) < 2 ? { colors: DARK, by: 1.4 } : 1.2) },
  { form: join(...[-10, 10].map((x) => cone([0, 0, 0], 3, 3.4, 2.8)).map((one, i) => { const x = i ? 10 : -10; return (px, py, pz) => one(px - x, pz - 9.8, py - 12); }), (px, py, pz) => cone([0, 0, 0], 2.6, 2.3, 1.9)(px, pz - 9.8, py - 12)), colors: DARK, base: 3, seam: 0.9, paint: (x, y, z) => (z > 12 && Math.abs(x - Math.round(x / 10) * 10) < 0.6 && y > 12 ? { colors: GOLD, by: 1 } : 0) },
  // L'antenne : deux brins de laiton, et l'éclair que quelqu'un y a accroché.
  { form: join(stick([-7, 48, -3], [-15, 63, -4], 0.8), ball([-15, 63, -4], 1.7), stick([6, 48, -3], [11, 56, -4], 0.8), cone([0, 49, -3], 2.6, 6, 4)), colors: GOLD, base: 2.7, seam: 1 },
  { form: join(stick([17.2, 71, -4], [12.4, 64.4, -4], 1.7, 2.1), stick([12.4, 64.4, -4], [16.4, 63, -4], 1.9, 1.9), stick([16.4, 63, -4], [11.4, 54, -4], 2, 0.7)), colors: ramp('#8a4f10 #d08a14 #f8c21c #ffe24a #fff08a #fff9c8 #ffffff'), base: 2.5, seam: 1 },
];

// ── Le tableau des clés ──────────────────────────────────────────────────────
const TAGS = [RED, BLUE, GOLD, GREEN, null, PINK];
const hookAt = (i) => [-17 + (i % 3) * 17 + 1.4, i < 3 ? 31 : 14];
const gable = (x, y) => Math.max(Math.abs(x) - 28, y - 41 - Math.max(0, 12 - Math.abs(x) * 0.5) - Math.cos(x * 0.8) * 0.5);
const keys = () => [
  { form: (x, y, z) => Math.max(gable(x, y), 1 - y, Math.abs(z - 1.6) - 2) * 0.85, colors: DARK, base: 1.9, paint: (x, y, z) => (Math.abs(mod(y, 10) - 0.6) < 0.6 ? -1.2 : wood(x, y, z) * 0.8) },
  { form: (x, y, z) => Math.max(Math.abs(gable(x, y) + 1.4) - 1.6, 1 - y, Math.abs(z - 4) - 1.7) * 0.85, colors: OAK, base: 2.7, seam: 1, paint: wood },
  { form: box([0, 2, 4.4], [29.4, 1.9, 2.8], 0.9), colors: OAK, base: 2.8, seam: 1, paint: wood },
  // Un cœur découpé dans le fronton, comme aux volets des chalets, entre deux feuilles.
  { form: (x, y, z) => { const [u, v] = [Math.abs(x) - 2.3, y - 46]; return Math.max(Math.min(Math.hypot(u, v) - 3, Math.max(Math.abs(x) + (46 - y) * 0.9 - 5, y - 46.4) * 0.72), Math.abs(z - 4.2) - 1.4); }, colors: RED, base: 2.5, seam: 0.8 },
  { form: flip(join(egg([14.6, 41.4, 5.4], [4.6, 1.8, 1.3]), egg([19.4, 39.4, 5.4], [3.4, 1.5, 1.1]))), colors: GREEN, base: 2.7, seam: 0.8 },
  // Six crochets ; il manque une clé : la chambre d'amis est prise.
  { form: join(...TAGS.map((_, i) => { const [x, y] = hookAt(i); return join(stick([x, y + 7, 3], [x, y + 7, 7.4], 0.8), ball([x, y + 7.6, 7.6], 1.1)); })), colors: IRON, base: 3.2, seam: 0.8 },
  ...TAGS.flatMap((colors, i) => {
    if (!colors) return [];
    const [x, y] = hookAt(i);
    const lean = (form) => turn(form, i % 2 ? 0.1 : -0.08, [0, 1], [x, y + 7, 6]);
    return [
      { form: lean(join(hoop([x, y + 4, 6], 2.9, 0.8), stick([x, y + 1, 6], [x, y - 6.4, 6], 0.8), box([x + 1.7, y - 5.6, 6], [1.5, 0.7, 0.7], 0.2), box([x + 1.5, y - 3.2, 6], [1.3, 0.7, 0.7], 0.2))), colors: GOLD, base: 3.4, seam: 0.8 },
      { form: lean(join(egg([x - 5.2, y - 1.4, 6], [2.5, 3.4, 0.9]), stick([x - 2.6, y + 3, 6], [x - 4.6, y + 1.4, 6], 0.5))), colors, base: 2.9, seam: 0.8, paint: (px, py) => (Math.hypot(px - x + 5.3, py - y + 1.6) < 1.2 ? { colors: CREAM, by: 1 } : 0) },
    ];
  }),
];

const WALL = { view: { plunge: 0.34, punch: 0.6, mellow: 0.6 }, flat: true, hung: true };
export const KEEPSAKES = [
  { id: 'inn_guestbook', parts: guestbook, view: { plunge: 0.6, punch: 0.6 } },
  { id: 'inn_stormlamp', parts: stormlamp, view: { plunge: 0.5, punch: 0.6 } },
  { id: 'inn_radio', parts: radio, view: { plunge: 0.5, punch: 0.6 } },
  { id: 'inn_keys', parts: keys, ...WALL },
];
