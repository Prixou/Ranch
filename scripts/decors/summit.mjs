// Le sommet : pics enneigés, refuge, temple de glace, brasero, igloo, bonhomme, traîneau et glaces du lac. Il y neige toute l'année : la neige fait partie des volumes.
import { random, TAU, valueNoise } from './kit.mjs';
import { ramp } from './art.mjs';
import { crag } from './alps.mjs';
import { BLUE, CREAM, DARK, FLAME, flip, GOLD, grain, GREEN, IRON, OAK, post, RED, STONE, TEAL, wood } from './gifts.mjs';
import { ball, both, box, cone, cut, egg, hoop, join, stick, torus, turn } from './solid.mjs';

export const SNOW = ramp('#6f8bc2 #92add9 #b4cbe9 #d0e0f3 #e6f0fa #f8fcff #ffffff');
export const ICE = ramp('#2a4a8c #4679c0 #6ca6e0 #97cbf2 #c4e6fb #e9f8ff #ffffff');
export const COLD = ramp('#2b2a4a #474a70 #656d94 #8790b4 #adb6d0 #d3daea #f4f7fc');
const TILE = ramp('#1f2a52 #30457c #4566a6 #6489c4 #8fb0de #bfd6f0 #eef6ff');

const soft = (x, y, z) => valueNoise((x + z * 0.4) / 7, (y - z * 0.5) / 5, 3) * 0.7;
const frosty = (x, y, z) => grain(x, y, z, 3, 7) * 0.9 + grain(x, y, z, 1.4, 3) * 0.35;
export const powder = (form, base = 2.5, seam = 1.1) => ({ form, colors: SNOW, base, seam, paint: soft });
/** Des bourrelets de neige au pied d'une chose. */
export const drifts = (list) => powder(join(...list.map(([x, z, r, h = r * 0.42]) => egg([x, 0, z], [r, h, r * 0.62]))), 2.5, 1);
/** Un rocher dont tout ce qui regarde le ciel est sous la neige. */
export const capped = (at, size, seed, cuts = 9, snow = 0.34) => ({ form: crag(at, size, seed, cuts), colors: COLD, base: 1.9, paint: (x, y, z, n) => (n[1] + valueNoise((x + z) / 6, y / 6, seed) * 0.22 > snow ? { colors: SNOW, by: 0.9 + soft(x, y, z) * 0.5 } : frosty(x, y, z)) });

// ── Les pics ─────────────────────────────────────────────────────────────────
/** Une montagne : des arêtes qui descendent de la pointe, la roche à nu à l'ombre, la neige au soleil et dans les couloirs. */
export const summit = ([cx, cz], tall, r, seed, lean = 0) => {
  const next = random(seed);
  const ribs = Array.from({ length: 7 }, (_, i) => [(i / 7) * TAU + next() * 0.6, 0.74 + next() * 0.4]);
  const form = (x, y, z) => {
    const [u, v] = [x - cx - y * lean, (z - cz) * 1.25];
    const a = Math.atan2(v, u);
    let reach = 0.7;
    for (const [b, k] of ribs) reach = Math.max(reach, k * (1 - Math.min(1, Math.abs(Math.atan2(Math.sin(a - b), Math.cos(a - b))) * 1.5) * 0.42));
    const rough = valueNoise((x + z) / 13, y / 11, seed) * 5 + valueNoise((x - z) / 5, y / 6, seed + 4) * 2;
    return Math.max((Math.hypot(u, v) - Math.max(0, 1 - y / tall) ** 0.92 * r * reach - rough * (1 - y / tall)) * 0.58, y - tall, -y);
  };
  return {
    form, colors: COLD, base: 1.9, seam: 1.3,
    paint: (x, y, z, n) => {
      const line = tall * (0.3 + valueNoise((x + z * 0.5) / 12, 3, seed) * 0.2);
      const lit = n[1] * 0.7 - n[0] * 0.55 + valueNoise((x + z) / 9, y / 13, seed + 2) * 0.5;
      if (y > tall * 0.8 || (y > line && lit > 0.2) || lit > 0.72) return { colors: SNOW, by: 0.7 + valueNoise((x - z) / 6, y / 9, seed) * 0.7 };
      return valueNoise((x + z) / 3, y / 8, seed) * 1.2 + (Math.floor(y / 9 + valueNoise(x / 9, z / 9, 5)) % 2 ? 0.4 : -0.3);
    },
  };
};

// ── Le refuge ────────────────────────────────────────────────────────────────
/** Pierre en bas, rondins en haut, et un énorme toit de neige d'où pendent des glaçons. */
/** `door` et `shutters` : ses couleurs ; `wide` : sa demi-largeur. */
export const chalet = (door, shutters, wide) => (frame) => {
  const [W, D] = [wide, 25];
  const slope = 0.62;
  const roofAt = (x) => (wide > 50 ? 84 : 74) - Math.abs(x) * slope;
  const eave = D + 9;
  const logs = (x, y, z) => { const k = (((y - 18) % 8) + 8) % 8; return k < 1.2 ? -1.9 : (k > 5 ? 0.8 : k < 3 ? -0.3 : 0.4) + wood(x * 0.7, y * 2, z); };
  const pane = (x, y, cx, cy, w, h) => {
    const [u, v] = [Math.abs(x - cx), Math.abs(y - cy)];
    if (u > w + 6 || v > h + 1.8) return null;
    if (u > w + 1.6) return { colors: shutters, by: Math.floor(y - cy + 50) % 3 === 0 ? -0.8 : 0.5 };
    if (u > w || v > h) return { colors: CREAM, by: 0.4 };
    return u < 0.7 || v < 0.7 ? { colors: DARK, by: 0.8 } : { colors: FLAME, by: 2.1 - (y - cy) * 0.06 };
  };
  const flue = Array.from({ length: 3 }, (_, i) => ((frame + i * 1.34) % 4) / 4);
  return [
    { form: box([0, 9, 0], [W + 1.6, 9.4, D + 1.6], 0.8), colors: STONE, base: 2, paint: (x, y, z, n) => { const row = Math.floor(y / 6); const u = (((x + z + row * 6 + 240) % 13) + 13) % 13; return n[1] > 0.7 ? { colors: SNOW, by: 0.8 } : y % 6 < 1 || u < 1 ? -1.6 : grain(Math.floor((x + z + row * 6) / 13) * 5, row * 7, 0, 3, 3) * 1.2; } },
    {
      form: both(box([0, 36, 0], [W, 34, D]), (x, y) => (y - roofAt(x) + 2) * 0.84), colors: OAK, base: 2, seam: 1.4,
      paint: (x, y, z) => {
        if (z < D - 1.4) return logs(z, y, x) - 0.2;
        const [u, v] = [Math.abs(x + 2), y];
        if (u < 11 && v < 41) return u > 9 || v > 39 ? { colors: DARK, by: 0.6 } : Math.hypot(x - 4, y - 22) < 1.4 ? { colors: GOLD, by: 1.6 } : Math.hypot(x + 2, y - 31) < 3.6 ? { colors: FLAME, by: 1.7 } : { colors: door, by: Math.floor(x + 42) % 5 === 0 ? -1.4 : -0.1 };
        return (wide > 50 ? pane(x, y, -47, 28, 4.4, 5) ?? pane(x, y, 47, 28, 4.4, 5) : null) ?? pane(x, y, -27, 30, 5.6, 6) ?? pane(x, y, 27, 30, 5.6, 6) ?? pane(x, y, 0, 55, 5, 4.6) ?? logs(x, y, z);
      },
    },
    // Les bouts de rondins dépassent aux angles.
    { form: flip(join(...[23, 31, 39].map((y) => stick([W + 1, y, D - 2], [W + 1, y, D + 4], 3.4)))), colors: OAK, base: 2.9, seam: 1, paint: (x, y, z) => (z > D + 3 ? 0.9 - (Math.hypot(Math.abs(x) - W - 1, ((y - 23 + 4) % 8) - 4) % 1.6 < 0.7 ? 1 : 0) : 0) },
    // La couverture de bardeaux, puis la neige épaisse et ronde.
    { form: (x, y, z) => Math.max(Math.abs(y - roofAt(x)) * 0.84 - 2.2, Math.abs(x) - W - 10, Math.abs(z) - eave), colors: DARK, base: 2.4, seam: 1.4, paint: (x, y, z) => (z > eave - 1.4 ? 0.8 : Math.floor(z + 90) % 6 === 0 ? -1.2 : 0.2) },
    powder((x, y, z) => { const wave = valueNoise(x / 11, z / 9, 8) * 2.2; const end = Math.max(0, Math.abs(x) - W - 3) ** 2 * 0.06 + Math.max(0, Math.abs(z) - eave + 6) ** 2 * 0.08; return Math.max(Math.abs(y - roofAt(x) - 6 + end * 0.6 - wave * 0.5) * 0.84 - 4.6 + end * 0.3, Math.abs(x) - W - 11, Math.abs(z) - eave - 1) * 0.9; }, 2.5, 1.5),
    { form: join(...Array.from({ length: 13 }, (_, i) => { const x = -W - 4 + i * 8; const long = 4 + ((i * 7) % 5) * 1.5; return stick([x, roofAt(x) + 1, eave], [x, roofAt(x) - long, eave], 1.5, 0.3); })), colors: ICE, base: 3.6, seam: 0.8 },
    // La cheminée fume.
    { form: box([25, 76, -6], [6, 18, 6], 0.6), colors: STONE, base: 2.2, seam: 1.2, paint: (x, y, z) => { const row = Math.floor(y / 5); return y % 5 < 1 || (((x + z + row * 4 + 90) % 8) + 8) % 8 < 1 ? -1.4 : 0.3; } },
    powder(egg([25, 95, -6], [8.6, 3.6, 8.6])),
    ...flue.map((t, i) => ({ form: ball([27 + t * 13 + Math.sin(t * 5 + i) * 2, 100 + t * 25, -6], 3 + t * 4.4 * (1 - Math.max(0, t - 0.7) * 2.6)), colors: SNOW, base: 3 - t * 0.6, seam: 1 })),
    // Une enseigne ronde, des skis, un tas de bûches enneigé.
    { form: join(stick([13, 41, D + 1], [13, 41, D + 9], 1)), colors: IRON, base: 2.6, seam: 0.8 },
    { form: both(hoop([13, 35, D + 8], 0, 5.6), (x, y, z) => Math.abs(z - D - 8) - 1.2), colors: BLUE, base: 2.4, seam: 1, paint: (x, y) => (Math.min(...[0, 1, 2].map((k) => Math.abs((x - 13) * Math.sin((k * Math.PI) / 3) - (y - 35) * Math.cos((k * Math.PI) / 3)))) < 0.75 && Math.hypot(x - 13, y - 35) < 4.4 ? { colors: SNOW, by: 1.6 } : 0) },
    ...[-44, -39].map((x, i) => ({ form: join(stick([x, 0, D + 6], [x + 2, 40, D + 2], 1.5), stick([x + 2, 40, D + 2], [x + 2.4, 45, D + 5], 1.4, 0.9)), colors: i ? shutters : GOLD, base: 2.7, seam: 1 })),
    { form: join(...[[34, 3.6], [41, 3.6], [48, 3.6], [37.5, 9.4], [44.5, 9.4]].map(([x, y]) => stick([x, y, D + 4], [x, y, D + 14], 3.5))), colors: OAK, base: 2.7, seam: 1, paint: (x, y, z) => (z > D + 15 ? 0.8 : 0) },
    powder(egg([41, 14, D + 7], [9, 3, 7])),
    drifts([[-50, D + 2, 13], [-22, D + 5, 12, 4], [21, D + 5, 11, 4], [54, D, 11]]),
  ];
};

const refuge = chalet(RED, BLUE, 44);

// ── Le temple de glace ───────────────────────────────────────────────────────
const RUNES = [[-1, 0], [0, 1.6], [1, 0], [0, -1.6], [0, 0]];
/** Une rune gravée qui luit dans la pierre. */
const glyph = (x, y, cy, big = 1) => (RUNES.some(([u, v]) => Math.hypot(x - u * 3 * big, y - cy - v * 3 * big) < 1.25) ? { colors: ICE, by: 2.4 } : null);
const shaft = (tall, r, seed) => (x, y, z) => { const a = Math.atan2(z, x); return Math.max((Math.hypot(x, z) - r + Math.max(0, Math.cos(a * 9)) * 0.8 - valueNoise(x / 5, y / 7, seed) * 0.5) * 0.8, y - tall, 6 - y); };
const fluted = (x, y, z) => (Math.cos(Math.atan2(z, x) * 9) > 0.55 ? -1.1 : 0.4) + grain(x, y, z, 4, 9) * 0.6;
const plinth = () => [
  { form: box([0, 3, 0], [15, 3.4, 13], 0.8), colors: COLD, base: 2.3, seam: 1, paint: frosty },
  { form: box([0, 8, 0], [12, 2.2, 10.6], 1), colors: COLD, base: 2.8, seam: 1, paint: frosty },
];
const column = () => [
  ...plinth(),
  { form: shaft(72, 9, 3), colors: TILE, base: 2.9, paint: (x, y, z) => (z > 5 ? glyph(x, y, 40, 1.15) : null) ?? (Math.abs(y - 26) < 1 || Math.abs(y - 54) < 1 ? { colors: GOLD, by: 0.8 } : fluted(x, y, z)) },
  { form: join(cone([0, 74, 0], 5, 9, 13), box([0, 81, 0], [14.6, 3, 12.6], 0.8)), colors: COLD, base: 2.9, seam: 1.2, paint: frosty },
  powder(both(egg([0, 84, 0], [16, 6, 14]), (x, y) => 82.6 - y)),
  { form: join(...[-9, -3, 4, 10].map((x, i) => stick([x, 78, 12], [x, 72 - (i % 2) * 4, 12.4], 1.4, 0.3))), colors: ICE, base: 3.6, seam: 0.8 },
  drifts([[-13, 10, 10], [10, 12, 11], [17, 2, 7]]),
];
/** La même, brisée : le fût s'arrête net et son morceau gît dans la neige. */
const ruin = () => [
  ...plinth(),
  { form: both(shaft(48, 9, 5), (x, y, z) => (y - 34 - x * 0.7 + z * 0.3 - valueNoise(x / 3, z / 3, 8) * 2) * 0.75), colors: TILE, base: 2.9, paint: (x, y, z, n) => (n[1] > 0.6 ? { colors: SNOW, by: 0.9 } : (z > 5 ? glyph(x, y, 24) : null) ?? fluted(x, y, z)) },
  { form: (x, y, z) => { const u = (x - 33) * 0.96 + (z - 9) * 0.28; const v = -(x - 33) * 0.28 + (z - 9) * 0.96; const a = Math.atan2(y - 7.4, v); return Math.max((Math.hypot(v, y - 7.4) - 8.4 + Math.max(0, Math.cos(a * 9)) * 0.8) * 0.8, Math.abs(u) - 14); }, colors: TILE, base: 2.7, seam: 1.2, paint: (x, y, z, n) => (n[1] > 0.62 ? { colors: SNOW, by: 0.9 } : grain(x, y, z, 4, 9)) },
  drifts([[-13, 10, 10], [10, 13, 9], [24, 18, 12, 4], [46, 14, 11, 5]]),
];
/** L'autel du sommet : trois marches, et un grand cristal qui flotte et tourne lentement. */
const altar = (frame) => {
  const lift = 38 + Math.sin((frame / 6) * TAU) * 1.8;
  const spin = (frame / 6) * (TAU / 4);
  const gem = (cx, cy, cz, w, h, by) => (x, y, z) => { const [c, s] = [Math.cos(spin + by), Math.sin(spin + by)]; const [u, v] = [(x - cx) * c + (z - cz) * s, (z - cz) * c - (x - cx) * s]; return ((Math.abs(u) + Math.abs(v)) / w + Math.abs(y - cy) / h - 1) * Math.min(w, h) * 0.6; };
  return [
    ...[[46, 27, 3], [36, 21, 9], [26, 15, 15]].map(([w, d, y], i) => ({ form: box([0, y, 0], [w, 3.2, d], 0.8), colors: COLD, base: 2.3 + i * 0.25, seam: 1.2, paint: (x, py, z, n) => { if (n[1] > 0.7 && valueNoise(x / 8, z / 6, 4 + i) > 0.25) return { colors: SNOW, by: 0.8 }; const u = (((x + z + i * 7 + 200) % 15) + 15) % 15; return u < 1 ? -1.5 : frosty(x, py, z); } })),
    { form: cone([0, 21, 0], 4, 12, 9), colors: TILE, base: 2.8, seam: 1.2, paint: (x, y, z) => fluted(x, y, z) * 0.7 },
    { form: join(torus([0, 25, 0], 9, 1.7)), colors: GOLD, base: 2.9, seam: 1 },
    { form: gem(0, lift + 10, 0, 11, 19, 0), colors: ICE, base: 3.1, seam: 1.2, paint: (x, y) => (Math.abs(y - lift - 10) < 1 ? 1 : valueNoise(x / 4, y / 5, 5) * 0.7) },
    ...[0, 1, 2].map((k) => { const a = spin * 2 + (k * TAU) / 3; return { form: gem(Math.cos(a) * 21, lift + 5 + Math.sin(a + 1) * 3, Math.sin(a) * 9, 3.6, 6, k), colors: k === 1 ? GOLD : ICE, base: 3.4, seam: 1 }; }),
    ...[-40, 40].map((x, i) => ({ form: join(box([x, 11, 18], [5, 6, 5], 0.8)), colors: COLD, base: 2.6, seam: 1.1, paint: (px, y, z) => (z > 22 ? glyph((px - x) * 1.5, (y - 11) * 1.5 + 11, 11, 1) : null) ?? frosty(px, y, z + i) })),
    ...[-40, 40].map((x) => ({ form: gem(x, 24, 18, 5, 8, x), colors: ICE, base: 3.2, seam: 1 })),
    drifts([[-50, 12, 12], [50, 14, 12], [-20, 28, 14, 4], [26, 28, 12, 4]]),
  ];
};

// ── Autour ───────────────────────────────────────────────────────────────────
/** Le brasero du sommet : trois pieds de pierre et une grande flamme. */
const beacon = (frame) => {
  const sway = (k) => Math.sin((frame / 6) * TAU + k);
  return [
    ...[[0, 5, 14], [1, 14, 11.6], [2, 23, 9.6]].map(([i, y, r]) => ({ form: crag([0, y, 0], [r * 1.1, 6.6, r], 210 + i, 6), colors: COLD, base: 2.2, seam: 1.1, paint: (x, py, z, n) => (n[1] > 0.72 && Math.hypot(x, z) > r * 0.6 ? { colors: SNOW, by: 0.8 } : frosty(x, py, z)) })),
    { form: cut(cone([0, 34, 0], 5.4, 9, 15), cone([0, 38, 0], 5.4, 9, 13)), colors: IRON, base: 2.4, seam: 1.2, paint: (x, y, z) => (Math.abs(y - 37) < 1 ? { colors: GOLD, by: 0.6 } : grain(x, y, z, 2, 4)) },
    { form: join(egg([sway(0) * 0.8, 43, 0], [9.6, 8, 9]), egg([-4 + sway(1), 51 + sway(2), 1], [4.6, 9, 4.6]), egg([3 + sway(3) * 1.4, 54 + sway(4) * 1.6, 0], [5.4, 13, 5]), egg([6 + sway(5), 47, 2], [3.4, 7 + sway(1), 3.4])), colors: FLAME, base: 3.2, seam: 1.2, paint: (x, y) => 2.4 - (y - 38) * 0.11 - Math.abs(x) * 0.12 + valueNoise(x / 3, (y - frame * 3) / 4, 6) * 0.7 },
    { form: join(ball([sway(2) * 7, 66 + ((frame * 5) % 14), 0], 1.1), ball([-5 + sway(4) * 3, 60 + ((frame * 7 + 5) % 18), 2], 0.9)), colors: FLAME, base: 4.4, seam: 0.8 },
    drifts([[-12, 9, 9], [11, 10, 10]]),
  ];
};
const igloo = () => {
  const brick = (x, y, z, R) => { const row = Math.floor(y / 7); const a = Math.atan2(x, z) * R + row * 6; const u = (((a + 300) % 13) + 13) % 13; return y % 7 < 1.1 || u < 1.1 ? { colors: ICE, by: -1.6 } : grain(Math.floor((a + 300) / 13) * 7, row * 9, 0, 3, 2) * 0.9; };
  return [
    { form: both(egg([0, 0, -6], [37, 36, 30]), (x, y) => -y), colors: SNOW, base: 2.5, seam: 1.2, paint: (x, y, z) => brick(x, y, z + 6, 30) },
    { form: cut(both((x, y, z) => Math.max((Math.hypot(x, y - 2) - 18), Math.abs(z - 21) - 13), (x, y) => -y), (x, y, z) => Math.max(Math.hypot(x, y - 1) - 11.6, 14 - z)), colors: SNOW, base: 2.6, seam: 1.4, paint: (x, y, z) => (z > 32.4 ? (Math.floor((Math.atan2(y, x) / Math.PI) * 6) !== Math.floor(((Math.atan2(y, x) + 0.09) / Math.PI) * 6) ? { colors: ICE, by: -0.4 } : 0.3) : brick(x * 1.4, y, z, 20)) },
    { form: (x, y, z) => Math.max(Math.hypot(x, y - 1) - 11.8, Math.abs(z - 14.6) - 1, -y), colors: TILE, base: 0.7, seam: 1, paint: (x, y) => (Math.hypot(x - 1, y - 2) < 4.6 ? { colors: FLAME, by: 1.4 } : Math.hypot(x - 1, y - 2) < 7.4 ? 0.9 : 0) },
    { form: join(stick([25, 24, 8], [30, 52, 8], 1.4)), colors: OAK, base: 2.7, seam: 1, paint: post },
    { form: (x, y, z) => Math.max(Math.abs(z - 8 - Math.sin(x * 0.4) * 1.4) - 1, Math.abs(x - 38) - 8 + Math.abs(y - 46) * 0.9, Math.abs(y - 46) - 5.6), colors: RED, base: 2.7, seam: 1 },
    drifts([[-33, 14, 13], [-22, 30, 9], [23, 31, 10], [37, 10, 11]]),
  ];
};
/** Un bonhomme de neige coiffé d'un haut-de-forme, son écharpe au cou. `isBlank` : ni visage, ni carotte. */
export const pal = (isBlank = false) => {
  const face = (x, y, z, n) => {
    const [u, v] = [Math.abs(x), y - 37];
    if (isBlank || z < 6) return soft(x, y, z);
    if (Math.hypot(x + 6, y - 40.6) < 1.1 || Math.hypot(x - 4, y - 40.6) < 1.1) return '#ffffff';
    if (Math.hypot((u - 5) / 2, (v - 2.6) / 2.9) < 1) return '#2b2036';
    if (Math.hypot((u - 8.4) / 2.6, (v + 3) / 1.7) < 1) return '#ffb3b0';
    return v < -4 && v > -9 && Math.abs(v + 5 + 2.6 * Math.cos(x / 4.4)) < 0.9 && u < 5.4 ? '#4a3346' : soft(x, y, z);
  };
  return [
    powder(egg([0, 13, 0], [17, 15, 16]), 1.9, 1.4),
    { form: ball([0, 37, 1], 13.4), colors: SNOW, base: 2, seam: 1.4, paint: face },
    { form: join(ball([0, 17, 15.4], 1.9), ball([0, 9.4, 15.6], 1.9)), colors: BLUE, base: 1.9, seam: 0.7 },
    ...(isBlank ? [] : [{ form: stick([0, 36, 13], [2, 35, 23], 2.5, 0.7), colors: FLAME, base: 2.1, seam: 1 }]),
    // L'écharpe tricotée : deux tours, et son pan à franges qui pend devant.
    { form: join(torus([0, 25, 1], 10.6, 3.5), stick([8, 24, 11], [11, 11, 16], 3.2, 3.6), ball([8, 25, 11], 3.8)), colors: RED, base: 2.1, seam: 1.1, paint: (x, y, z) => ((x > 5 && y < 22 ? Math.floor(y / 3) : Math.floor((Math.atan2(z, x) / TAU) * 20)) % 3 === 0 ? { colors: CREAM, by: 0.2 } : 0) },
    { form: join(...[8.6, 11.4, 14].map((x) => stick([x, 9, 17], [x + 0.6, 5.4, 18], 0.9))), colors: CREAM, base: 2.4, seam: 0.6 },
    // Le haut-de-forme, un peu de travers, son ruban et son brin de houx.
    ...[{ form: join(cone([0, 47.4, 0], 2.2, 14.6, 14.2), cone([0, 49, 0], 13, 9, 10.2)), colors: DARK, base: 2, seam: 1.2, paint: (x, y) => (y > 50 && y < 54 ? { colors: RED, by: 0.8 } : 0) }, powder(join(egg([-2, 62.4, 0], [8.4, 2.2, 7.4]), egg([-10, 50, 3], [4.4, 1.6, 5])), 2.6, 0.9), { form: join(ball([5, 52, 8.4], 1.7), ball([7.6, 53.4, 7], 1.6)), colors: RED, base: 3, seam: 0.6 }, { form: join(stick([6, 54, 7], [11, 57, 6], 1.7, 0.5), stick([5, 53, 8], [1, 56.6, 9], 1.6, 0.5)), colors: GREEN, base: 2.6, seam: 0.7 }].map((part) => ({ ...part, form: turn(part.form, 0.13, [0, 1], [0, 47, 0]) })),
    // Ses bras de bois et ses moufles.
    { form: flip(join(stick([14, 19, 1], [26, 27, 5], 1.5, 1.2), stick([21, 24, 3], [25, 20, 5], 0.9))), colors: DARK, base: 2.4, seam: 0.9 },
    { form: flip(join(ball([27.6, 29, 5], 3.8), stick([27, 28, 6], [23.6, 31, 7], 1.7))), colors: TEAL, base: 2.4, seam: 1 },
    drifts([[-13, 9, 11], [13, 10, 12], [0, 13, 12, 4]]),
  ];
};
/** Un traîneau chargé de couvertures et d'un sac. */
const sled = () => [
  { form: flip(join(stick([-0, 2, 14], [34, 2, 14], 1.6))), colors: RED, base: 2.5, seam: 1 },
  { form: join(...[-11, 14].map((z) => join(stick([34, 2, z], [43, 8, z], 1.6), stick([43, 8, z], [41, 15, z], 1.6))), stick([-34, 2, -11], [34, 2, -11], 1.6)), colors: RED, base: 2.6, seam: 1 },
  { form: join(...[-24, 0, 24].flatMap((x) => [-11, 14].map((z) => stick([x, 2, z], [x, 10, z], 1.4)))), colors: DARK, base: 2.4, seam: 1 },
  { form: join(...[-10, -4, 2, 8, 14].map((z) => box([0, 11, z], [35, 1.5, 2.6], 0.5))), colors: OAK, base: 2.8, seam: 1, paint: wood },
  { form: egg([-15, 21, 1], [14, 10, 10]), colors: BLUE, base: 2.4, seam: 1.3, paint: (x, y, z) => (Math.abs(((x + z + 60) % 9) - 4) < 1 ? { colors: CREAM, by: 0 } : valueNoise(x / 5, y / 4, 6) * 0.9) },
  { form: join(egg([12, 21, 1], [11, 11, 10]), egg([13, 32, 1], [4, 4, 4])), colors: DARK, base: 3, seam: 1.3, paint: (x, y, z) => (Math.abs(y - 29) < 1.1 ? { colors: RED, by: 0.4 } : valueNoise(x / 4, y / 6, 9) * 0.9) },
  powder(join(egg([-16, 31, 0], [9, 2.6, 7]), egg([30, 13, 2], [6, 2.4, 9]))),
  drifts([[-34, 16, 9, 3], [4, 18, 13, 3.4], [36, 16, 8, 3]]),
];
/** Des aiguilles de glace, claires et taillées. */
const spikes = () => {
  const next = random(8);
  const shard = (x, z, tall, r, lean) => { const planes = Array.from({ length: 5 }, (_, i) => { const a = (i / 5) * TAU + next() * 0.6; return [Math.cos(a), Math.sin(a), r * (0.8 + next() * 0.3)]; }); return { form: (px, py, pz) => { const [u, v] = [px - x - py * lean, pz - z]; return Math.max(...planes.map(([c, s, d]) => u * c + v * s - d * Math.min(1, Math.max(0, (tall - py) / (tall * 0.8)))), py - tall, -py) * 0.72; }, colors: ICE, base: 2.9, seam: 1, paint: (px, py) => (py > tall - 4 ? 1 : 0) + valueNoise(px / 3, py / 7, 4) * 0.7 }; };
  return [shard(0, -3, 50, 9, 0.03), shard(-14, 1, 34, 7, -0.2), shard(14, 0, 38, 7.4, 0.2), shard(5, 8, 22, 5.4, 0.1), shard(-7, 9, 19, 5, -0.16), shard(24, 7, 16, 4.6, 0.3), drifts([[-16, 10, 10, 5], [4, 14, 14, 5], [22, 10, 9, 4]])];
};
const mound = () => [powder(join(egg([-7, 0, 0], [21, 13, 13]), egg([13, 0, 4], [15, 8.6, 10]), egg([-20, 0, 6], [10, 6, 7])), 2.5, 1.4), capped([15, 7, -5], [8, 7, 6], 233, 7, 0.5)];
/** Une plaque de glace qui flotte : épaisse, cassée net, enneigée au milieu. */
const floe = () => [{ form: (x, y, z) => { const a = Math.atan2(z, x); const r = 1 + valueNoise(Math.cos(a) * 2.2, Math.sin(a) * 2.2, 7) * 0.22; return Math.max((Math.hypot(x / 34, z / 23) - r) * 20, Math.abs(y - 1) - 3.4) * 0.8; }, colors: ICE, base: 3, paint: (x, y, z, n) => (n[1] < 0.6 ? -0.8 : Math.hypot(x / 27, z / 17) + valueNoise(x / 7, z / 6, 3) * 0.24 < 0.86 ? { colors: SNOW, by: 0.9 } : Math.abs(valueNoise(x / 9, z / 9, 12)) < 0.05 ? -1 : 0.6) }];

const TALL = { plunge: 0.55, punch: 0.8 };
export const SUMMIT = [
  { id: 'alp_refuge', parts: refuge, frames: 4, view: { plunge: 0.6, punch: 0.7 } },
  { id: 'alp_column', parts: column, view: TALL },
  { id: 'alp_ruin', parts: ruin, view: TALL },
  { id: 'alp_altar', parts: altar, frames: 6, view: { plunge: 0.62, punch: 0.7 } },
  { id: 'alp_beacon', parts: beacon, frames: 6, view: TALL },
  { id: 'alp_igloo', parts: igloo, view: { plunge: 0.6, punch: 0.6 } },
  { id: 'alp_pal', parts: pal, view: TALL },
  { id: 'alp_sled', parts: sled },
  { id: 'alp_ice', parts: spikes, view: { plunge: 0.62, punch: 0.8 } },
  { id: 'alp_mound', parts: mound },
  { id: 'alp_floe', parts: floe, flat: true },
];
