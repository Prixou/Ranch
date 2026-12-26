// Ce qui fait le charme des lieux : ballons, barbe à papa, autos tamponneuses, abreuvoir, cristaux, parasols et barque, sculptés en volume.
import { TAU, valueNoise } from './kit.mjs';
import { ramp } from './art.mjs';
import { VIOLET } from './garden.mjs';
import { BLUE, blades, blossoms, CREAM, DARK, GOLD, GREEN, IRON, OAK, PINK, post, RED, STONE, TEAL, wood } from './gifts.mjs';
import { ball, both, box, cone, cut, egg, hoop, join, stick, torus, turn } from './solid.mjs';

const NIGHT = ramp('#15121f #262234 #3a354c #565069 #7d7890 #b3b0c0 #e8e6ee');
const ORANGE = ramp('#5e2414 #a3441a #d86a1e #f58b2c #ffb04e #ffd488 #fff0c4');
const WATER = ramp('#1c4a7a #2a6fae #3f96d6 #63b8ec #93d6f8 #c8effc #ffffff');
const SAND = ramp('#7a5230 #b98a52 #dcb377 #f0d29a #fbe8c0 #fff6df #ffffff');
const NAVY = ramp('#141838 #232a5c #343f86 #4a5ab0 #6f82d6 #a3b3f0 #dfe6ff');
const MOSS = GREEN;
const at = (n, make) => Array.from({ length: n }, (_, i) => make(i));
const mod = (a, b) => ((a % b) + b) % b;
const around = (x, z) => Math.atan2(z, x) / TAU;
/** Une toile de parasol ou de chariot : bombée, creusée entre ses baleines, festonnée au bord. */
const dome = ([cx, cy, cz], r, h, ribs) => (x, y, z) => {
  const d = Math.hypot(x - cx, z - cz);
  const w = Math.abs(Math.sin(around(x - cx, z - cz) * Math.PI * ribs));
  const edge = r * (0.93 + 0.07 * w);
  const t = Math.min(1, d / edge);
  return Math.max(Math.abs(y - cy - h * (1 - t ** 2.1) - w * 1.6 * t) * 0.62 - 1.1, (d - edge) * 0.9);
};

// ── Bouquet de ballons ───────────────────────────────────────────────────────
const FLOAT = [[0, 74, -2, RED], [-15, 67, -3, GOLD], [15, 66, -3, BLUE], [-22, 52, 1, GREEN], [21, 51, 0, VIOLET], [0, 59, 5, PINK], [-10, 45, 7, ORANGE], [11, 43, 7, TEAL]];
const bunch = (frame) => {
  const sway = (i, y) => Math.sin((frame / 6) * TAU + i * 1.3) * (y / 60) * 1.5;
  return [
    ...FLOAT.map(([bx, y, z, colors], i) => {
      const x = bx + sway(i, y);
      return { form: join(egg([x, y, z], [9.4, 10.8, 9.4]), cone([x, y - 13, z], 2.6, 2.2, 0.5)), colors, base: 2.3, seam: 1.1, paint: (px, py, pz) => (Math.hypot(px - x + 4, (py - y - 4.6) * 0.8, pz - z - 6.4) < 2.3 ? { colors: CREAM, by: 2.4 } : px - x > 4 && py - y < -3 ? 0.5 : 0) };
    }),
    { form: join(...FLOAT.map(([bx, y, z], i) => stick([bx + sway(i, y), y - 12, z], [bx * 0.08, 17, 0], 0.55))), colors: CREAM, base: 3, seam: 0.8 },
    // Le nœud, puis un panier tressé plein de fleurs.
    { form: join(ball([0, 19, 1], 1.8), egg([-3.6, 20.4, 1.6], [3, 1.8, 1.4]), egg([3.6, 20.4, 1.6], [3, 1.8, 1.4]), stick([0, 19, 2], [-3, 14.6, 5], 0.9), stick([0, 19, 2], [3.4, 14.4, 5], 0.9)), colors: RED, base: 2.7, seam: 0.8 },
    { form: cone([0, 0, 0], 10, 9.6, 13), colors: OAK, base: 2.4, paint: (x, y, z) => { const k = around(x, z) * 26; return (Math.floor(k) + Math.floor(y / 2.6)) % 2 ? 0.8 : -0.5; } },
    { form: join(torus([0, 10, 0], 13, 1.6), torus([0, 1, 0], 9.8, 1.3)), colors: OAK, base: 3, seam: 1, paint: (x, y, z) => (mod(around(x, z) * 30, 1) < 0.4 ? -1 : 0.4) },
    { form: join(...at(9, (i) => ball([Math.cos(i * 2.4) * 8, 10.6, Math.sin(i * 2.4) * 8], 4))), colors: MOSS, base: 2.4, seam: 0.9, paint: (x, y, z) => valueNoise((x + z) / 1.6, y / 1.4, 3) * 1.4 },
    ...blossoms([[-9, 14, 6, PINK, 2.5], [-1, 13.6, 10.6, GOLD, 2.3], [8, 14, 7.4, CREAM, 2.5], [-6, 15.4, -2, VIOLET, 2.2], [8, 15.4, -2, RED, 2.3], [4, 12.6, 11, BLUE, 1.9]]),
  ];
};

// ── Le chariot de barbe à papa ───────────────────────────────────────────────
const FLOSS = [ramp('#8c2f66 #c4528e #e981b4 #ffadd0 #ffcbe2 #ffe4f0 #ffffff'), ramp('#2f5a96 #4a86c8 #78b2e8 #a4d2f8 #c8e6fd #e6f5ff #ffffff'), ramp('#9a6a24 #d29a3c #f4c65c #ffdf86 #ffeeb2 #fff8dc #ffffff'), ramp('#5a3a96 #8260c4 #ac8ae4 #cbb0f6 #e0cffd #f1e8ff #ffffff')];
const cart = () => {
  const fluff = (x, y, z, r, colors) => ({ form: (px, py, pz) => (Math.hypot(px - x, (py - y) * 0.86, pz - z) - r - valueNoise((px + pz) / 2.4, (py - pz * 0.4) / 2.2, 5) * 1.6) * 0.7, colors, base: 2.8, seam: 1.2, paint: (px, py, pz) => Math.sin(Math.atan2(py - y, px - x) * 2 + Math.hypot(px - x, py - y) * 1.1) * 0.5 + valueNoise((px + pz) / 2, py / 1.6, 8) * 0.7 });
  const wheel = (x) => [
    { form: (px, py, pz) => Math.max(Math.abs(Math.hypot(px - x, py - 10) - 8.6) - 1.7, Math.abs(pz - 25) - 1.6), colors: GOLD, base: 2.5, seam: 1.2 },
    { form: (px, py, pz) => { const a = Math.round((Math.atan2(py - 10, px - x) / TAU) * 8) * (TAU / 8); return Math.max(Math.abs((px - x) * Math.sin(a) - (py - 10) * Math.cos(a)) - 1, Math.hypot(px - x, py - 10) - 8, Math.abs(pz - 25) - 1); }, colors: CREAM, base: 2.9, seam: 1 },
    { form: ball([x, 10, 26], 2.8), colors: RED, base: 2.8, seam: 1 },
  ];
  return [
    // La caisse : lattes roses et crème, filets dorés, un cœur au milieu.
    { form: (x, y, z) => Math.max(Math.hypot(Math.max(0, Math.abs(x) - 18), Math.max(0, Math.abs(z) - 9)) - 13, 7 - y, y - 33), colors: PINK, base: 2.3, paint: (x, y, z, n) => {
      if (n[1] > 0.7) return { colors: IRON, by: 1.4 };
      if (y > 29.4 || y < 9.6) return { colors: GOLD, by: 0.8 };
      const [u, v] = [x / 8, (y - 20.5) / 8];
      if (n[2] > 0.6 && (u * u + v * v - 0.62) ** 3 < u * u * v * v * v) return { colors: RED, by: v > 0.1 && u < -0.1 ? 1.6 : 0.6 };
      return mod(x + z * 0.6 + 200, 9) < 4.5 ? { colors: CREAM, by: 0.4 } : 0.3;
    } },
    { form: (x, y, z) => Math.max(Math.hypot(Math.max(0, Math.abs(x) - 18), Math.max(0, Math.abs(z) - 9)) - 15, 33 - y, y - 35.6), colors: OAK, base: 2.9, seam: 1, paint: wood },
    // La cuve d'inox où tourne le sucre, et les cônes déjà prêts sur leur râtelier.
    { form: cut(cone([-9, 35, 2], 8, 13, 15), cone([-9, 37, 2], 9, 12, 14)), colors: IRON, base: 3.2, seam: 1 },
    { form: cone([-9, 35, 2], 6, 3.4, 2.4), colors: IRON, base: 2.8, seam: 1 },
    fluff(-9, 46, 2, 7.6, FLOSS[0]),
    ...[[13, 49, 1, 1], [24, 44, 7, 2], [23, 53, -6, 3]].flatMap(([x, y, z, c]) => [{ form: cone([x, 35.4, z], y - 39, 0.8, 2.2), colors: CREAM, base: 3, seam: 0.8 }, fluff(x, y, z, 6.6, FLOSS[c])]),
    // Quatre montants torsadés portent la toile.
    { form: join(...[[-26, 12], [26, 12], [-26, -14], [26, -14]].map(([x, z]) => stick([x, 34, z], [x, 88, z], 1.5))), colors: GOLD, base: 2.9, seam: 1, paint: (x, y, z) => (mod(y + x, 5) < 2.5 ? { colors: CREAM, by: 0.6 } : 0) },
    { form: dome([0, 88, 0], 38, 17, 14), colors: PINK, base: 1.6, seam: 1.4, paint: (x, y, z) => { const k = mod(around(x, z) * 14, 2); return Math.hypot(x, z) > 35 ? { colors: GOLD, by: 0.9 } : k < 1 ? { colors: CREAM, by: 0.2 } : 0.2; } },
    { form: (x, y, z) => Math.max(Math.abs(Math.hypot(x, z) - 35) - 0.9, 81 - Math.abs(Math.sin(around(x, z) * Math.PI * 28)) * 3 - y, y - 88) * 0.7, colors: PINK, base: 2.2, seam: 1, paint: (x, y, z) => (mod(around(x, z) * 28, 2) < 1 ? { colors: CREAM, by: 0 } : 0) },
    { form: join(cone([0, 105, 0], 4, 3.4, 2), torus([0, 105.4, 0], 3.6, 1.2)), colors: GOLD, base: 2.8, seam: 1 },
    fluff(0, 114, 0, 6, FLOSS[0]),
    ...wheel(-19), ...wheel(19),
  ];
};

// ── Les autos tamponneuses ───────────────────────────────────────────────────
const [HX, HZ] = [112, 80];
const BIG = 1.36;
/** Une auto : `[x, z, cap, couleur]`, son boudin, sa coque, son siège et sa perche. */
const kart = ([cx, cz, yaw, colors]) => {
  const [c, s] = [Math.cos(yaw), Math.sin(yaw)];
  const own = (x, z) => [(x - cx) * c + (z - cz) * s, (z - cz) * c - (x - cx) * s];
  const put = (form) => (x, y, z) => { const far = Math.max(Math.hypot(x - cx, z - cz) - 27, y - 58); if (far > 2) return far; const [u, v] = own(x, z); return form(u / BIG, (y - 7) / BIG, v / BIG) * BIG; };
  const face = (paint) => (x, y, z, n) => { const [u, v] = own(x, z); return paint(u / BIG, (y - 7) / BIG, v / BIG, n); };
  return [
    { form: put((u, y, v) => Math.hypot(Math.max(0, Math.hypot(u * 0.82, v) - 11.6), y - 5) - 4.4), colors: IRON, base: 1.9, seam: 1.2, paint: face((u, y) => (Math.abs(y - 5) < 1 ? { colors: CREAM, by: 0 } : 0)) },
    { form: put(cut(egg([0, 8, 0], [16, 9, 11.4]), egg([-3, 16.6, 0], [8, 7.4, 7.6]))), colors, base: 1.5, seam: 1.2, paint: face((u, y, v) => (Math.hypot((u + 3) / 8.6, (y - 16.6) / 8, v / 8.2) < 1 ? { colors: NIGHT, by: 0 } : Math.abs(v) < 2.4 && u > 4 ? { colors: CREAM, by: 1 } : 0)) },
    { form: put(join(egg([-9.6, 16, 0], [3, 7, 7.6]))), colors: OAK, base: 2.3, seam: 1, paint: face((u, y) => (y > 20 ? { colors: GOLD, by: 0.4 } : 0)) },
    { form: put(join(ball([14.4, 10.4, 5], 2), ball([14.4, 10.4, -5], 2))), colors: GOLD, base: 4.2, seam: 0.8 },
    { form: put(turn(torus([4.4, 17, 0], 3, 0.9), 0.6, [0, 1], [4.4, 17, 0])), colors: NIGHT, base: 2.8, seam: 0.8 },
    { form: put(join(stick([-13, 12, 0], [-15, 33, 0], 0.8), ball([-15, 33, 0], 1.6))), colors: IRON, base: 3.2, seam: 0.8 },
  ];
};
const bumper = (frame) => {
  // Deux autos se cherchent, se cognent et repartent ; la troisième dérape derrière.
  const t = (frame / 8) * TAU;
  const rush = Math.abs(Math.cos(t / 2)) ** 0.8;
  const tray = (hx, hz, r) => (x, z) => Math.hypot(Math.max(0, Math.abs(x) - hx + r), Math.max(0, Math.abs(z) - hz + r)) - r;
  const [rink, deck] = [tray(HX, HZ, 18), tray(HX - 8, HZ - 8, 12)];
  const roll = (y0, thick) => (x, y, z) => Math.hypot(rink(x, z) + 4, y - y0) - thick;
  const posts = [[-HX + 4, -HZ + 4], [HX - 4, -HZ + 4], [-HX + 4, HZ - 4], [HX - 4, HZ - 4]];
  const sag = (x) => 52 - 11 * (1 - (x / (HX - 4)) ** 2);
  return [
    { form: (x, y, z) => Math.max(rink(x, z), y - 9), colors: NAVY, base: 1.3, paint: (x, y, z, n) => {
      if (n[1] < 0.7) return mod(x + z * 0.8 + y * 1.4 + 400, 22) < 11 ? { colors: GOLD, by: 0.2 } : 0.2;
      // Des dalles polies, une étoile au milieu, et le reflet des ampoules.
      const [i, j] = [Math.floor((x + 300) / 21), Math.floor((z + 300) / 21)];
      if (mod(x + 300, 21) < 1 || mod(z + 300, 21) < 1) return -1.6;
      const k = Math.abs(mod((Math.atan2(x, -z) / TAU) * 5, 1) - 0.5) * 2;
      const r = Math.hypot(x, z * 1.05);
      if (Math.abs(r - 50) < 2) return { colors: GOLD, by: 0 };
      if (r < 17 + k * k * 27) return { colors: VIOLET, by: 0.6 };
      return ((i + j) % 2 ? 0.2 : -0.6) + (mod(x - z * 0.7 + 300, 74) < 6 ? 0.9 : 0) - (deck(x, z) > -9 ? 0.6 : 0);
    } },
    { form: join(roll(13, 5.4), roll(21.6, 4)), colors: RED, base: 1.6, seam: 1.2, paint: (x, y, z) => { const run = Math.abs(z) > HZ - 20 ? x : z; const k = mod(run + 400, 24); return k < 1.4 ? -1.6 : y > 17.6 ? { colors: CREAM, by: 0.2 } : mod(run + 400, 48) < 24 ? { colors: ORANGE, by: 0.2 } : 0; } },
    ...kart([-23 - rush * 36, 30 - rush * 10, 0.2, RED]),
    ...kart([24 + rush * 36, 30 + rush * 4, Math.PI - 0.2, GOLD]),
    ...kart([Math.sin(t) * 26 + 8, -27 + Math.cos(t) * 5, Math.cos(t) * 0.7 + (Math.PI / 2) * 0.2, TEAL]),
    ...[...posts.flatMap(([x, z]) => [
      { form: join(cone([x, 0, z], 6, 9, 7.4), torus([x, 27, z], 5, 1.4)), colors: GOLD, base: 2.6, seam: 1.2 },
      { form: cone([x, 5, z], 50, 4.4), colors: RED, base: 2.4, seam: 1.2, paint: (px, y, pz) => (mod(y + around(px - x, pz - z) * 11, 11) < 5.5 ? { colors: CREAM, by: 0.4 } : 0.2) },
      { form: dome([x, 54, z], 14, 9, 8), colors: RED, base: 2.2, seam: 1.2, paint: (px, y, pz) => (Math.hypot(px - x, pz - z) > 12 ? { colors: GOLD, by: 0.8 } : mod(around(px - x, pz - z) * 8, 2) < 1 ? { colors: CREAM, by: 0.3 } : 0.2) },
      { form: ball([x, 65.6, z], 3), colors: GOLD, base: 2.9, seam: 1 },
    ])].map(({ form, ...part }, i) => { const [px, pz] = posts[Math.floor(i / 4)]; return { ...part, form: (x, y, z) => { const far = Math.max(Math.abs(x - px), Math.abs(z - pz)) - 16; return far > 2 ? far : form(x, y, z); } }; }),
    // Au fond, une corde de fanions et d'ampoules qui clignotent.
    { form: (x, y, z) => Math.max(Math.hypot((y - sag(x)) * 0.9, z + HZ - 4) - 0.9, Math.abs(x) - HX + 4), colors: DARK, base: 2.6, seam: 0.8 },
    ...at(9, (i) => { const x = (i - 4) * 22; return { form: (px, py, pz) => { const far = Math.abs(pz + HZ - 5) - 4; if (far > 2) return far; const h = sag(px) - py; return Math.max((Math.abs(px - x) - 6 * (1 - h / 12)) * 0.7, -h, h - 12, Math.abs(pz + HZ - 5 - Math.sin(h / 4)) - 0.9); }, colors: [RED, GOLD, TEAL, BLUE, PINK, GREEN, VIOLET][i % 7], base: 2.8, seam: 1 }; }),
    ...[0, 1].map((odd) => ({ form: join(...at(8, (i) => i).filter((i) => i % 2 === odd).map((i) => ball([(i - 3.5) * 22, sag((i - 3.5) * 22) - 2, -HZ + 5], 2.2))), colors: GOLD, base: (frame + odd) % 2 ? 4.6 : 3, seam: 0.8 })),
  ];
};

// ── L'abreuvoir des alpages ──────────────────────────────────────────────────
const trough = (frame) => {
  const flow = frame / 4;
  const ring = (x, z) => { const r = Math.hypot(x - 17, (z - 4) * 1.3); return Math.abs(mod(r / 5.4 - flow, 1) - 0.5) > 0.36 && r < 17 ? 1.7 - r * 0.07 : 0; };
  const pebble = (list) => ({ form: join(...list.map(([x, z, r]) => egg([x, r * 0.4, z], [r * 1.25, r * 0.8, r]))), colors: STONE, base: 2.7, seam: 1, paint: (x, y, z) => valueNoise((x + z) / 3, y / 2, 3) * 1.1 });
  return [
    // Le tronc évidé : écorce dehors, bois clair dedans, cernes aux deux bouts.
    { form: join(cone([-23, 0, 5], 6, 5.4, 4.6), cone([20, 0, 5], 6, 5.4, 4.6)), colors: STONE, base: 2.4, seam: 1 },
    { form: cut((x, y, z) => Math.max(Math.hypot(y - 14, z - 4) - 12.4 - valueNoise(x / 7, Math.atan2(y - 14, z - 4) * 2.4, 4) * 1.1, Math.abs(x) - 38) * 0.86, (x, y, z) => Math.max(Math.abs(x) - 33.4, Math.hypot((y - 21) / 1.25, z - 4) - 8.8)), colors: DARK, base: 2.2, paint: (x, y, z, n) => {
      if (Math.abs(n[0]) > 0.7 && Math.abs(x) > 37) return { colors: OAK, by: mod(Math.hypot(y - 14, z - 4), 3) < 1 ? -0.9 : 1 };
      if (n[1] > 0.55 && Math.hypot(y - 14, z - 4) > 8.4 && y > 17 && Math.abs(z - 4) < 11) return { colors: OAK, by: 0.9 + wood(x, 0, z) };
      if (Math.hypot((y - 21) / 1.25, z - 4) < 9.6 && Math.abs(x) < 34) return { colors: OAK, by: -0.6 };
      return valueNoise(x / 9, Math.atan2(y - 14, z - 4) * 4, 6) > 0.62 && y > 9 ? { colors: MOSS, by: 0.8 } : valueNoise(x / 6, Math.atan2(y - 14, z - 4) * 6, 5) * 1.5 - 0.5;
    } },
    { form: join(...[-27, 0, 27].map((x) => (px, y, z) => Math.max(Math.abs(Math.hypot(y - 14, z - 4) - 12.8) - 1.1, Math.abs(px - x) - 1.7, y - 21))), colors: IRON, base: 2.4, seam: 0.8 },
    { form: box([0, 19.4, 4], [33.4, 1.4, 9.4]), colors: WATER, base: 2, seam: 9, paint: (x, y, z) => ring(x, z) + (mod(x * 0.9 + z * 2.4 + flow * 22 + 100, 22) < 2.2 ? 1.4 : 0) + (z < -2 ? -0.8 : 0) },
    // La source : un pieu sculpté sous son petit toit de bardeaux, un tuyau de bois creux.
    { form: join(box([17, 24, -16], [5.4, 25, 5], 1.4)), colors: OAK, base: 2.4, seam: 1.2, paint: (x, y, z, n) => (n[2] > 0.7 && Math.hypot(x - 17, (y - 42) * 0.9) < 3 ? { colors: RED, by: Math.hypot(x - 17, y - 42) < 1.2 ? 2.4 : 0.6 } : Math.abs(y - 36) < 0.8 ? -1.4 : post(x, y, z)) },
    { form: cut(stick([17, 32, -12], [17, 29, 2], 3.6, 3.2), stick([17, 30, -2], [17, 28.4, 6], 2)), colors: DARK, base: 2.6, seam: 1.2 },
    { form: (x, y, z) => Math.max(Math.abs(y - 58 + Math.abs(x - 17) * 0.8) * 0.78 - 1.7, Math.abs(x - 17) - 13, Math.abs(z + 14) - 11), colors: RED, base: 2, seam: 1.2, paint: (x, y, z) => (mod(Math.abs(x - 17), 4.4) < 0.9 || mod(z + (Math.floor(Math.abs(x - 17) / 4.4) % 2) * 3 + 60, 6) < 0.9 ? -1.3 : 0.4) },
    { form: (x, y, z) => { const s = 1 + Math.sin(y * 0.9 + flow * TAU) * 0.12; return Math.max(Math.hypot((x - 17) / s, z - 4.4 - (29 - y) * 0.06) - 1.8, 19 - y, y - 29.4); }, colors: WATER, base: 4, seam: 9, paint: (x, y) => (mod(y + flow * 6, 6) < 2.4 ? 1.2 : -0.4) },
    { form: join(...at(5, (i) => ball([17 + Math.cos(i * 1.26 + frame) * 3.4, 21, 4 + Math.sin(i * 1.26 + frame) * 3], 1.3))), colors: WATER, base: 4.6, seam: 9 },
    // Un seau, des galets et les fleurs qui aiment l'eau.
    { form: cut(cone([-46, 0, 14], 11, 5.6, 7.2), cone([-46, 8, 14], 6, 5.6, 6.4)), colors: OAK, base: 2.5, seam: 1.2, paint: (x, y, z) => (Math.abs(y - 3) < 0.9 || Math.abs(y - 8) < 0.9 ? { colors: IRON, by: 0.4 } : mod(around(x + 46, z - 14) * 10, 1) < 0.14 ? -1.4 : 0.3) },
    { form: both(hoop([-46, 10, 14], 7, 0.8), (x, y) => 10 - y), colors: IRON, base: 3, seam: 0.8 },
    pebble([[-32, 17, 5], [-24, 20, 3.4], [6, 20, 4], [33, 16, 5.4], [41, 12, 3.6], [38, -8, 5]]),
    blades([[-38, 15], [0, 19, 1], [28, 19, -1], [44, 4], [-12, 20]]),
    ...blossoms([[-16, 4, 21, GOLD], [-19, 3, 19, CREAM, 1.8], [24, 4, 21, PINK], [46, 4, 9, VIOLET], [-37, 5, 19, BLUE, 1.9]]),
  ];
};

// ── Trois souvenirs lumineux ─────────────────────────────────────────────────
/** Un cristal taillé à six pans, penché, qui finit en pointe. */
const shard = ([x, z], long, r, lean, side = 0) => {
  const form = (px, py, pz) => {
    const [u, v] = [px - x, pz - z];
    const a = Math.round((Math.atan2(v, u) + 0.4) / (TAU / 6)) * (TAU / 6) - 0.4;
    const d = u * Math.cos(a) + v * Math.sin(a);
    const taper = py > long * 0.68 ? r * (1 - (py - long * 0.68) / (long * 0.34)) : r;
    return Math.max((d - taper) * 0.62, -4 - py);
  };
  return turn(turn(form, -lean, [0, 1], [x, 0, z]), -side, [1, 2], [x, 0, z]);
};
const ICE = ramp('#2a3a7e #3f62b8 #5a92e0 #84bff6 #b4e0fd #e0f6ff #ffffff');
const LILAC = ramp('#3f2a78 #6446b0 #8c6cda #b296f2 #d4c0fd #eee4ff #ffffff');
const crystal = () => {
  const glint = (x, y, z, n) => (n[0] < -0.35 && n[2] > 0.2 ? 1.5 : n[0] > 0.5 ? -0.9 : 0.4) + (mod(y * 0.7 + x, 17) < 1.4 ? 0.9 : 0);
  return [
    { form: (x, y, z) => (Math.hypot(x / 1.5, (y + 3) * 1.1, z) - 12 - valueNoise((x + z) / 5, (y + z) / 4, 3) * 3) * 0.66, colors: STONE, base: 2.3, paint: (x, y, z) => valueNoise((x + z) / 2.6, y / 2, 4) * 1.2 },
    { form: shard([0, -3], 40, 6.4, 0.04), colors: ICE, base: 2.3, seam: 1, paint: glint },
    { form: join(shard([-7, 0], 27, 4.6, -0.42), shard([6, 6], 17, 3.6, 0.3, 0.4)), colors: LILAC, base: 2.3, seam: 1, paint: glint },
    { form: join(shard([8, -1], 29, 4.8, 0.4), shard([-4, 8], 14, 3.4, -0.2, 0.5)), colors: ICE, base: 2, seam: 1, paint: glint },
    { form: join(shard([14, 5], 11, 2.6, 0.6, 0.3), shard([-14, 5], 12, 2.8, -0.6, 0.3)), colors: LILAC, base: 2.7, seam: 1, paint: glint },
  ];
};
const orb = (frame) => {
  const drift = frame / 6;
  return [
    { form: join(cone([0, 0, 0], 3, 13, 12), cone([0, 3, 0], 5, 9.6, 6.6)), colors: VIOLET, base: 2.2, paint: (x, y, z) => (y > 2 && y < 4 ? { colors: GOLD, by: 1 } : mod(around(x, z) * 10, 1) < 0.3 && y < 2 ? { colors: GOLD, by: 0.6 } : 0) },
    { form: join(torus([0, 9, 0], 7.4, 1.7), ...at(5, (i) => { const a = (i / 5) * TAU + 0.31; return stick([Math.cos(a) * 7.4, 9, Math.sin(a) * 7.4], [Math.cos(a) * 11.4, 16, Math.sin(a) * 11.4], 1.7, 0.9); })), colors: GOLD, base: 2.7, seam: 1 },
    { form: ball([0, 21, 0], 12.4), colors: LILAC, base: 2, seam: 1.2, paint: (x, y, z) => {
      if (Math.hypot(x + 5, y - 27, z - 9) < 2.6) return { colors: CREAM, by: 3 };
      // Une brume qui tourne, et des étoiles prises dedans.
      const mist = Math.sin(x * 0.42 + y * 0.3 + drift * TAU) + Math.cos(y * 0.5 - x * 0.2 - drift * TAU);
      const stars = [[-4, 17], [5, 23], [1, 28], [7, 15], [-7, 24]];
      if (stars.some(([a, b], i) => Math.abs(x - a) + Math.abs(y - b) < ((i + frame) % 3 ? 1.1 : 2.2)) && z > 0) return { colors: GOLD, by: 3 };
      return mist > 0.7 ? { colors: PINK, by: 1 } : mist < -0.8 ? { colors: BLUE, by: -0.6 } : 0;
    } },
  ];
};
/** L'éclair, en contour : ses sommets, de haut en bas puis en remontant. */
const BOLT = [[3, 47], [-10, 29], [-2, 29], [-7, 13], [11, 33], [2.4, 33], [10, 47]];
const bolt = (x, y) => {
  let [d, inside] = [Infinity, false];
  BOLT.forEach(([ax, ay], i) => {
    const [bx, by] = BOLT[(i + 1) % BOLT.length];
    const t = Math.min(1, Math.max(0, ((x - ax) * (bx - ax) + (y - ay) * (by - ay)) / ((bx - ax) ** 2 + (by - ay) ** 2)));
    d = Math.min(d, Math.hypot(x - ax - (bx - ax) * t, y - ay - (by - ay) * t));
    if (ay > y !== by > y && x < ((bx - ax) * (y - ay)) / (by - ay) + ax) inside = !inside;
  });
  return inside ? -d : d;
};
const spark = (frame) => [
  { form: join(cone([0, 0, 0], 3, 12.6, 11.6), cone([0, 3, 0], 3, 10, 8)), colors: NIGHT, base: 2.4, paint: (x, y, z) => (Math.abs(y - 3) < 0.9 ? { colors: GOLD, by: 0.8 } : 0) },
  { form: join(...at(3, (i) => torus([0, 7 + i * 2.7, 0], 6 - i * 0.9, 1.5))), colors: IRON, base: 3, seam: 0.8 },
  { form: (x, y, z) => Math.max(bolt(x, y - 1) - 0.8, Math.abs(z) - 3.2) * 0.8, colors: GOLD, base: 2.8, seam: 1, paint: (x, y, z, n) => (n[2] > 0.7 && bolt(x, y - 1) < -2 ? 1.6 + (frame % 2) * 0.5 : 0) },
  ...(frame % 2 ? [{ form: join(stick([-9, 41, 2], [-13, 38, 2], 0.7), stick([-13, 38, 2], [-12, 34, 2], 0.7), stick([13, 40, 2], [16, 43, 2], 0.7), stick([12, 22, 2], [16, 20, 2], 0.7)), colors: WATER, base: 5.2, seam: 9 }] : [{ form: join(stick([-9, 23, 2], [-13, 20, 2], 0.7), stick([14, 36, 2], [18, 34, 2], 0.7), stick([18, 34, 2], [17, 30, 2], 0.7)), colors: WATER, base: 5.2, seam: 9 }]),
];

// ── Parasols et barque ───────────────────────────────────────────────────────
const parasol = (colors) => () => {
  const lean = (form) => turn(form, 0.26, [0, 1], [8, 6, 0]);
  const gore = (x, z) => mod(around(x, z) * 8, 2) < 1;
  /** Le repère de la toile, une fois redressée. */
  const upright = (x, y) => { const [c, s] = [Math.cos(0.26), Math.sin(0.26)]; return (x - 8) * c + (y - 6) * s + 8; };
  return [
    { form: egg([8, 0, 0], [13, 4.6, 9]), colors: SAND, base: 2.9, soft: true, paint: (x, y, z) => valueNoise(x / 2, z / 2, 3) * 0.8 },
    { form: lean(stick([8, 2, 0], [8, 62, 0], 1.7)), colors: CREAM, base: 2.6, seam: 1.2, paint: (x, y) => (y > 20 && y < 23 ? { colors: GOLD, by: 0.6 } : 0) },
    { form: lean(dome([8, 50, 0], 38, 15, 8)), colors, base: 1.9, seam: 1.4, paint: (x, y, z) => {
      const u = upright(x, y) - 8;
      const r = Math.hypot(u, z);
      const k = Math.abs(mod(around(u, z) * 8, 1) - 0.5);
      if (k > 0.47 && r > 4) return { colors: CREAM, by: -1.2 };
      return r > 31.6 && r < 34 ? { colors: gore(u, z) ? CREAM : colors, by: 0.4 } : gore(u, z) ? 0.3 : { colors: CREAM, by: 0.2 };
    } },
    // Le volant qui flotte au bord, et la boule de bois du sommet.
    { form: lean((x, y, z) => Math.max(Math.abs(Math.hypot(x - 8, z) - 35.2) - 0.8, 45.4 - Math.abs(Math.sin(around(x - 8, z) * Math.PI * 24)) * 2.6 - y, y - 51) * 0.6), colors, base: 2.1, seam: 1, paint: (x, y, z) => (gore(upright(x, y) - 8, z) ? 0 : { colors: CREAM, by: 0 }) },
    { form: lean(join(ball([8, 67, 0], 2.8), cone([8, 63.6, 0], 2, 3.6, 2.6))), colors: OAK, base: 2.9, seam: 1 },
  ];
};
const rowboat = () => {
  /** La coque, pointue devant, ronde derrière : son demi-travers en `x`. */
  const beam = (x) => 19 * Math.max(0, 1 - Math.abs(x / (x > 0 ? 54 : 47)) ** (x > 0 ? 1.7 : 2.4)) ** (x > 0 ? 0.92 : 0.7);
  const sheer = (x) => 12 + (x / 48) ** 2 * (x > 0 ? 13 : 6);
  const hull = (grow) => (x, y, z) => { const k = Math.max(0.3, Math.min(1, 0.6 + (y / 13) * 0.4)); return Math.max((Math.abs(z) - (beam(x / (0.84 + 0.16 * k)) + grow) * k) * 0.68, -48 - x, x - 55, y - sheer(x)); };
  return [
    { form: cut(hull(0), (x, y, z) => Math.max(hull(-2.6)(x / 0.96, Math.min(y, 11), z), 3.4 - y)), colors: RED, base: 2.3, paint: (x, y, z, n) => {
      const inner = Math.abs(z) < beam(x) * (0.6 + (y / 13) * 0.4) - 1.6 && x > -42.6;
      if (inner && y < sheer(x) - 0.6) return { colors: OAK, by: (n[1] > 0.6 ? mod(z + 60, 5) < 0.8 : mod(y, 4.6) < 0.8) ? -0.6 : 1.1 + wood(x, 0, z) * 0.6 };
      const h = sheer(x) - y;
      return h < 1.2 ? { colors: OAK, by: 1.2 } : h < 5 ? { colors: CREAM, by: 0.4 } : h < 6.2 ? { colors: GOLD, by: 0.4 } : mod(h, 4) < 0.8 ? -1 : 0.2;
    } },
    ...[[-25, 14.6], [2, 16.6], [28, 12]].map(([x, half]) => ({ form: box([x, 9.6, 0], [4.6, 1.3, half], 0.5), colors: OAK, base: 2.9, seam: 1, paint: (px, y, z) => wood(z, 0, px) })),
    // Les rames, croisées sur les bancs ; un cordage, un panier et une lanterne à la proue.
    { form: stick([-35, 13.4, -7], [26, 14.6, 15], 1.4), colors: OAK, base: 3.2, seam: 1 },
    { form: turn(egg([34, 14.8, 18], [9.6, 1.4, 4]), -0.32, [2, 0], [34, 14.8, 18]), colors: CREAM, base: 2.9, seam: 1, paint: (x) => (Math.abs(x - 40) < 1.7 ? { colors: RED, by: 0.6 } : 0) },
    { form: join(torus([-12, 5, 3], 6, 1.5), torus([-12, 7.4, 3], 5, 1.4)), colors: SAND, base: 2.3, seam: 1, paint: (x, y, z) => (mod(around(x + 13, z - 3) * 18, 1) < 0.35 ? -1.2 : 0) },
    { form: join(cone([45, 19, 0], 2, 3.4), cone([45, 26.4, 0], 3, 3.6, 0.6)), colors: IRON, base: 2.6, seam: 1 },
    { form: cone([45, 21, 0], 5.6, 2.8), colors: GOLD, base: 4.2, seam: 1 },
  ];
};

const [LOWER, EASY] = [{ plunge: 0.5, punch: 0.6, reach: 170 }, { plunge: 0.62, punch: 0.7, reach: 170 }];
export const CHARMS = [
  { id: 'fair_bunch', parts: bunch, frames: 6, view: LOWER },
  { id: 'fair_cart', parts: cart, snow: 2, view: { plunge: 0.42, punch: 0.6, reach: 170 } },
  { id: 'fair_bumper', parts: bumper, frames: 8, snow: 2, girth: 84, view: { plunge: 0.86, punch: 0.6, reach: 200 } },
  { id: 'alp_trough', parts: trough, frames: 4, snow: 2, view: EASY },
  { id: 'souvenir_crystal', parts: crystal, view: LOWER },
  { id: 'souvenir_orb', parts: orb, frames: 6, view: LOWER },
  { id: 'souvenir_spark', parts: spark, frames: 2, view: LOWER },
  ...[['parasol', RED], ['parasol_blue', BLUE], ['parasol_yellow', GOLD]].map(([id, colors]) => ({ id, parts: parasol(colors), snow: 2, view: EASY })),
  { id: 'rowboat', parts: rowboat, snow: 2, view: { plunge: 0.8, punch: 0.8 } },
];
