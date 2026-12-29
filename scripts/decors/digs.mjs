// La chasse au trésor et la pêche, sculptées : on voit l'épaisseur du métal, le bombé des coquilles, le verre et le bois.
import { clamp, sheet, TAU, valueNoise } from './kit.mjs';
import { WOOD, ramp } from './art.mjs';
import { CREAM, PAINT } from './fair.mjs';
import { ball, both, box, carve, cone, cut, egg, hoop, join, stick, torus, turn } from './solid.mjs';

const { coral, blue, violet, teal, pink, gold } = PAINT;
const STEEL = ramp('#241f33 #45425c #6d6c88 #9d9fb4 #cdd2da #f1f3f6');
const PEARL = ramp('#6a5a8c #a294c0 #cdbfe0 #ece4f5 #fdf9ff #ffffff');
const OYSTER = ramp('#2f2c40 #4d4a62 #6f6c86 #959099 #bdb6b8 #dfd8d2');
const ROSE = ramp('#6d2a4c #a8487a #dd7a9c #f5a9b6 #ffd3cc #fff0e6');
const GLASS = ramp('#0d3f4e #146672 #1f9390 #4bbfae #96e4cc #e2fff2');
const PAPER = ramp('#7d5636 #b18a57 #d9b980 #f3dfb0 #fff3d4 #fffdf0');
const RUBY = ramp('#4e0c2a #8e1740 #cf2c52 #f2586a #ff9a98 #ffe0da');
const AQUA = ramp('#0b3f5c #12688c #219fbe #55cfdc #a6f0ec #f0fffd');
const VIEW = { plunge: 0.56, punch: 0.5 };
const rich = (parts) => parts.map((part) => ({ ...part, base: (part.base ?? 2.1) - 0.8 }));
const cells = (w, h, list, options) => () => sheet(w, h, list.length, 1, (image, i) => image.blit(carve(w, h, rich(list[i]()), { ...VIEW, ...options })));

/** Pierre taillée : une table, une couronne, un culot, chacun à facettes ; `h` sous la ceinture. */
export const jewel = ([cx, cy, cz], r, h, sides = 8) => (x, y, z) => {
  const [u, v, w] = [x - cx, y - cy, z - cz];
  const angle = Math.round((Math.atan2(w, u) / TAU) * sides) * (TAU / sides);
  const out = u * Math.cos(angle) + w * Math.sin(angle);
  const slope = h / r;
  const long = Math.hypot(1, slope);
  return Math.max(out - r, v - r * 0.42, (out + v * 1.25 - r) / 1.6, (out * slope - v - h) / long);
};
/** Étoile bombée, chaque branche en deux pans. */
export const starry = ([cx, cy, cz], R, thick) => (x, y, z) => {
  const [u, v, w] = [x - cx, y - cy, z - cz];
  const fold = Math.abs(((((Math.atan2(u, v) / TAU) * 5 + 5.5) % 1) + 1) % 1 - 0.5) * 2;
  const reach = R / (Math.cos((fold * Math.PI) / 5) + Math.sin((fold * Math.PI) / 5) * 1.6);
  const r = Math.hypot(u, v);
  return Math.max((r - reach) * 0.6, (Math.abs(w) - thick * (1 - r / (reach + 0.01))) * 0.7);
};
/** Une valve de coquille en éventail, ses côtes en relief ; elle se penche en arrière. */
const scallop = (R, lean, colors, wide = 1.24) => {
  const form = turn((x, y, z) => {
    const [angle, r] = [Math.atan2(x, y), Math.hypot(x, y)];
    const rib = Math.cos(angle * 11.4) * 0.7 * Math.min(1, r / 9);
    const dome = Math.sqrt(Math.max(0, 1 - (r / (R + 1)) ** 2)) * 6.4 + 0.6;
    return Math.max(r - R - rib * 1.2 + Math.abs(angle) * 2, (Math.abs(angle) - wide) * Math.max(3, r) * 0.7, z - dome - rib, -z - 1) * 0.62;
  }, lean, [2, 1]);
  return { form, colors };
};

const FINDS = [
  // Coquillage nacré.
  () => {
    const { form, colors } = scallop(26, 0.32, ROSE);
    return [
      { form, colors, base: 2.8, paint: (x, y, z) => { const r = Math.hypot(x, y, z); return r > 24.4 ? { colors: CREAM, by: 1 } : r % 7 < 1.1 && r > 8 ? -1 : 0; } },
      { form: join(egg([-5, 2.6, 3], [5, 3, 3]), egg([5, 2.6, 3], [5, 3, 3]), egg([0, 3.4, 5], [4.6, 3.4, 3.4])), colors: ROSE, base: 2.8 },
    ];
  },
  // Étoile dorée.
  () => [{ form: turn(starry([0, 17, 0], 18, 8), 0.12, [0, 1], [0, 17, 0]), colors: gold, base: 3.1 }],
  // Perle dans son huître ouverte.
  () => [
    { ...scallop(21, 0.72, OYSTER, 1.42), base: 2.9, paint: (x, y, z, n) => (Math.hypot(x, y, z) < 18.6 ? { colors: PEARL, by: 0.2 + (Math.sin(x * 0.7) > 0.6 ? -0.8 : 0) } : 0) },
    { form: cut(egg([0, 6, 8], [17, 7, 11]), egg([0, 11, 8], [14, 6.4, 8.6])), colors: OYSTER, base: 2.8, paint: (x, y, z, n) => (n[1] > 0.2 && Math.hypot(x / 15, (z - 8) / 9.4) < 1 ? { colors: PEARL, by: 0 } : Math.sin(Math.hypot(x, z) * 1.5 + y * 2) > 0.5 ? -0.8 : 0) },
    { form: ball([0, 11, 9], 6.8), colors: PEARL, base: 3, paint: (x, y, z, n) => (n[0] > 0.45 && n[1] < 0.2 ? '#f6c9de' : n[0] < -0.35 && n[1] > 0.45 && n[2] > 0.2 ? '#ffffff' : 0) },
  ],
  // Bague et sa grosse pierre.
  () => [
    { form: turn(hoop([0, 12, 0], 11, 2.7), 0.45, [0, 2]), colors: gold, base: 2.9 },
    { form: cone([0, 21.6, 0], 5, 3.4, 7), colors: gold, base: 3 },
    { form: jewel([0, 28, 0], 9, 7), colors: AQUA, base: 3 },
    { form: join(...[0.5, 2.1, 3.7, 5.3].map((a) => ball([Math.cos(a) * 7.8, 27, Math.sin(a) * 7.8], 1.7))), colors: gold, base: 3.2 },
  ],
  // Pièce ancienne, frappée d'une Poké Ball.
  () => [{
    form: turn(cone([0, 14, 0], 6, 15.4), 1.05, [1, 2], [0, 16, 0]), colors: gold, base: 2.2,
    paint: (x, y, z, n) => {
      if (n[2] < 0.5) return Math.floor(Math.atan2(x, y - 16) * 9) % 2 ? -1 : 0;
      const [u, v] = [x, (y - 17) * 1.17];
      const d = Math.hypot(u, v);
      if (d > 12.8) return 0.9;
      if (d > 11.6) return -1.4;
      if (Math.abs(d - 8.6) < 0.8 || (d < 8.6 && d > 3.6 && Math.abs(v) < 0.8) || Math.abs(d - 3.2) < 0.8) return -1.7;
      return d < 2.6 ? 1.6 : d < 8 && v > 0 ? 0.8 : -0.2;
    },
  }],
  // Bouteille à la mer : du vrai verre, un message roulé, un bouchon de liège.
  () => {
    const [from, dir] = [[-9.5, 11.5, 4], [0.7, 0.71, -0.06]];
    const at = (t) => from.map((value, i) => value + dir[i] * t);
    const along = (x, y, z) => (x - from[0]) * dir[0] + (y - from[1]) * dir[1] + (z - from[2]) * dir[2];
    const aside = (x, y) => (y - from[1]) * dir[0] - (x - from[0]) * dir[1];
    return [
      {
        form: join(stick(at(0), at(13), 8.4, 8.4), stick(at(13), at(20), 7.6, 3.2), stick(at(19), at(26), 3.1)), colors: GLASS, base: 2.4,
        paint: (x, y, z) => {
          const [t, s] = [along(x, y, z), aside(x, y)];
          if (s > 3.8 && s < 6 && t > -3 && t < 12 && !(t > 7 && t < 8.6)) return '#f4fffa';
          if (t > -2.6 && t < 12.6 && Math.abs(s + 0.6) < 4) return t > 4 && t < 6.8 ? { colors: RUBY, by: 0.6 } : { colors: PAPER, by: s < -3 ? -0.6 : 0.8 - (t < -1 || t > 11 ? 1.4 : 0) };
          return Math.abs(s) > 6.6 ? -0.8 : 0;
        },
      },
      { form: stick(at(24.6), at(25.6), 4), colors: GLASS, base: 3 },
      { form: stick(at(28), at(30.4), 2.9, 3.2), colors: WOOD, base: 3.6, paint: (x, y, z) => (valueNoise(x, y, z) > 0.3 ? -1 : 0) },
    ];
  },
  // Boussole de laiton.
  () => {
    const lean = (form) => turn(form, 0.95, [1, 2], [0, 15, 0]);
    return [
      { form: lean(cone([0, 11, 0], 8, 15.4)), colors: gold, base: 2.8, paint: (x, y, z, n) => (n[2] < 0.4 && Math.floor(Math.atan2(x, y - 15) * 11) % 2 ? -0.9 : 0) },
      { form: lean(cone([0, 18.4, 0], 1.2, 12.4)), colors: CREAM, base: 4, paint: (x, y) => {
        const [u, v] = [x, (y - 18) * 1.22];
        const d = Math.hypot(u, v);
        const [p, q] = [u * 0.8 + v * 0.6, v * 0.8 - u * 0.6];
        if (d < 1.8) return { colors: gold, by: 1 };
        if (Math.abs(p) < 3.2 * (1 - Math.abs(q) / 9.6)) return q > 0 ? { colors: RUBY, by: p < 0 ? 0.6 : -0.4 } : { colors: blue, by: p < 0 ? 0.6 : -0.6 };
        return d > 8.8 && Math.min(Math.abs(u), Math.abs(v)) < 1.1 ? { colors: WOOD, by: -2 } : d > 11 ? -1.4 : 0;
      } },
      { form: join(ball([0, 31, -5], 2.6), hoop([0, 35, -5], 3.4, 1.2)), colors: gold, base: 2.8 },
    ];
  },
  // Clé ouvragée.
  () => {
    const lay = (form) => turn(form, -0.72, [0, 1], [0, 16, 0]);
    return [
      { form: lay(join(stick([0, 0, 0], [0, 22, 0], 2.2), box([4.4, 1.5, 0], [4.2, 1.7, 1.8], 0.6), box([3.6, 7, 0], [3.4, 1.7, 1.8], 0.6), torus([0, 20, 0], 2.2, 1.6), torus([0, 11.6, 0], 1.8, 1.3))), colors: gold, base: 2.9 },
      { form: lay(join(hoop([-5.4, 26.4, 0], 4, 1.9), hoop([5.4, 26.4, 0], 4, 1.9), hoop([0, 33.4, 0], 4, 1.9))), colors: gold, base: 2.9 },
      { form: lay(ball([0, 28, 1.6], 3.8)), colors: RUBY, base: 2.9 },
    ];
  },
  // Couronne et son velours.
  () => {
    const spike = (x, z) => { const a = Math.atan2(x, z); return 9 + 7.5 * Math.abs(((((a / TAU) * 6 + 0.5) % 1) + 1) % 1 - 0.5) * 2; };
    const tips = Array.from({ length: 6 }, (_, i) => ((i + 0.0) / 6) * TAU);
    return [
      { form: (x, y, z) => { const lip = 13.4 + y * 0.16; return Math.max((Math.abs(Math.hypot(x, z) - lip) - 1.5) * 0.9, (y - (26 - spike(x, z))) * 0.55, -y); }, colors: gold, base: 2.8, paint: (x, y) => (y > 1.2 && y < 2.4 ? -1.5 : y > 7.4 && y < 8.6 ? -1.5 : 0) },
      { form: egg([0, 6, 0], [12.6, 9, 12.6]), colors: RUBY, base: 1.9, paint: (x, y, z) => (Math.abs(Math.sin(Math.atan2(z, x) * 3)) < 0.2 ? -0.8 : 0) },
      { form: join(...tips.map((a) => ball([Math.sin(a) * 16, 18.4, Math.cos(a) * 16], 2.5))), colors: PEARL, base: 3 },
      { form: join(ball([0, 5, 14.2], 2.6)), colors: RUBY, base: 3 },
      { form: join(ball([-8.6, 5, 11.4], 2.2), ball([8.6, 5, 11.4], 2.2)), colors: AQUA, base: 3 },
    ];
  },
  // Rubis.
  () => [{ form: jewel([0, 21, 0], 17, 19, 8), colors: RUBY, base: 2.9, paint: (x, y, z, n) => (n[1] > 0.9 ? 0.4 : n[0] < -0.3 && n[1] > 0.3 && Math.abs(x + 9 + (y - 25)) < 1 ? '#fff4f0' : 0) }],
];
const finds = cells(40, 42, FINDS, { foot: 37 });

// ── Le grand coffre ──────────────────────────────────────────────────────────

const strap = (x) => Math.abs(Math.abs(x) - 19.5) < 3;
const plank = (v, u) => (((v % 6) + 6) % 6 < 1 ? -1.5 : valueNoise(u / 9, v / 1.6, 3) > 0.4 ? -0.8 : 0);
/** Un demi-tonneau posé à plat, plein, creusé de sa doublure. */
const barrelTop = (dy) => both((x, y, z) => Math.hypot((y - 20 - dy) * 1.12, z) - 14, box([0, 30 + dy, 0], [27, 10, 15]));
const chestParts = (state) => {
  const lift = [0, 4, 0][state];
  const parts = [
    { form: cut(box([0, 10, 0], [26, 10, 13], 1), box([0, 18, 0], [23, 8, 10])), colors: WOOD, base: 2.9, paint: (x, y, z, n) => (strap(x) || y < 2.6 || y > 17.4 ? { colors: gold, by: (y > 16.6 && y < 17.4) ? -1.4 : 0.2 } : plank(y, x)) },
  ];
  const rivets = [];
  for (const x of [-19.5, 19.5]) for (const y of [6, 14]) rivets.push(ball([x, y, 13], 1.4));
  parts.push({ form: join(...rivets), colors: gold, base: 3.6 });
  if (state < 2) {
    const roof = turn(cut(barrelTop(0), box([0, 18, 0], [40, 2, 40])), -lift * 0.05, [1, 2], [0, 20, -13]);
    parts.push({ form: roof, colors: WOOD, base: 2.9, paint: (x, y, z, n) => (strap(x) || Math.abs(x) > 25 || (z > 11.6 && y < 24 + lift) ? { colors: gold, by: 0.2 } : plank(Math.atan2(y - 20 - lift, z) * 13, x)) });
    parts.push({ form: join(box([0, 20 + lift, 14.4 + lift * 0.2], [4.6, 5.4, 1.8], 1)), colors: gold, base: 3.2, paint: (x, y) => (Math.hypot(x, y - 21 - lift) < 1.7 || (Math.abs(x) < 0.9 && y < 21 + lift && y > 17 + lift) ? '#4a2417' : 0) });
    if (state === 1) parts.push({ form: box([0, 19, 0], [22, 3, 9.6], 2), colors: gold, base: 4.4 });
    return parts;
  }
  // Ouvert : le couvercle bâille en arrière sur sa doublure, l'or déborde.
  const lid = turn(cut(barrelTop(0), both((x, y, z) => Math.hypot((y - 20) * 1.12, z) - 11, box([0, 20, 0], [24, 40, 30]))), -1.35, [1, 2], [0, 20, -13]);
  parts.push({ form: lid, colors: WOOD, base: 2.9, paint: (x, y, z, n) => (Math.abs(x) > 24 ? { colors: gold, by: 0.4 } : n[2] > 0.1 && y < 42 ? { colors: RUBY, by: (Math.floor((x + y) / 5) + Math.floor((x - y + 90) / 5)) % 2 ? 0.2 : -0.6 } : { colors: gold, by: 0.2 }) });
  const heap = [];
  for (let i = 0; i < 46; i++) {
    const [x, z] = [((i * 17.3) % 42) - 21, ((i * 7.7) % 17) - 8];
    const y = 18.4 + 6.4 * Math.max(0, 1 - (x / 21) ** 2) * (1 - ((z + 1) / 11) ** 2) + (i % 3);
    heap.push(turn(cone([x, y, z], 1.7, 3.6), ((i % 5) - 2) * 0.24, [0, 1], [x, y, z]));
  }
  parts.push({ form: join(...heap), colors: gold, base: 3.2, seam: 1.1, paint: (x, y, z, n) => (n[1] > 0.8 ? 0.4 : -0.4) });
  parts.push({ form: egg([0, 17, 0], [21, 6, 9]), colors: gold, base: 1.8 });
  parts.push({ form: jewel([-9, 30, 2], 5.4, 6), colors: RUBY, base: 3 });
  parts.push({ form: jewel([11, 28, 3], 4.8, 5), colors: AQUA, base: 3 });
  parts.push({ form: join(ball([1, 27.4, 6], 3.4), ball([17, 23.4, 6], 2.6), ball([-17, 23.4, 6], 2.8)), colors: PEARL, base: 3 });
  return parts;
};
const chest = () => sheet(68, 64, 3, 1, (image, i) => image.blit(carve(68, 64, rich(chestParts(i)), { ...VIEW, foot: 53 })));

// ── La pelle et le chantier ──────────────────────────────────────────────────

/** Une vraie pelle : fer creusé et pointu, douille rivetée, manche tourné, poignée en D. */
const shovel = () => carve(34, 68, rich([
  {
    form: (x, y, z) => {
      const half = y < 11 ? 9.6 * Math.sqrt(clamp(y / 11, 0, 1)) : 9.6 - Math.max(0, y - 20) * 1.1;
      const bowl = 2.4 - (x / 9.6) ** 2 * 3;
      return Math.max((Math.abs(x) - half) * 0.7, Math.abs(z + bowl) - 1.5, y - 25, -y) * 0.75;
    }, colors: STEEL, base: 3, paint: (x, y, z, n) => (Math.abs(x) < 1 && y > 6 ? -0.9 : x < -4 && x > -6.4 && y > 7 && y < 20 ? 1.4 : y < 5 ? 1 : 0),
  },
  { form: join(stick([0, 20, 0], [0, 32, 0], 2.7, 2.6), box([0, 24.4, -0.4], [8.8, 1.2, 2], 0.8)), colors: STEEL, base: 2.4 },
  { form: stick([0, 32, 0], [0, 58, 0], 2.2), colors: WOOD, base: 3.4, paint: (x, y) => (y % 9 < 1 ? -1 : 0) },
  { form: join(stick([0, 57, 0], [-6, 63, 0], 1.9), stick([0, 57, 0], [6, 63, 0], 1.9), stick([-6.6, 69, 0], [-6, 63, 0], 1.9), stick([6.6, 69, 0], [6, 63, 0], 1.9)), colors: WOOD, base: 3.2 },
  { form: stick([-7, 70, 0], [7, 70, 0], 2.7), colors: coral, base: 2.9 },
]), { ...VIEW, foot: 65 });

/** Le trou : un bourrelet de sable remué autour d'un creux où la lumière descend mal. */
const hole = () => {
  const SAND = ramp('#8a5c3c #b98550 #dbae6c #efcd8c #fae3b0 #fff4d6');
  return carve(44, 28, [
    { form: (x, y, z) => torus([0, 0, 0], 14.6, 5)(x, y, z) + valueNoise(x / 3.4, z / 3.4, 2) * 1.5, colors: SAND, base: 2, soft: true, paint: (x, y, z) => (valueNoise(x / 1.4, z / 1.4, 5) > 0.45 ? -0.8 : 0) },
    { form: cone([0, 0, 0], 0.4, 12), colors: ramp('#3f2a26 #5b3b2e #744c36 #8a5c3c #a06c44 #b98550'), base: 1, soft: true, paint: (x, y, z) => (z < -2 ? -2 : z > 5 ? 1 : 0) },
  ], { plunge: 0.8, foot: 15, ink: '#a8764a' });
};

const FLAGS = ['#3f7fc4', '#f2c53a', '#f08a34', '#e0453f'].map((color, i) => [blue, gold, PAINT.orange, coral][i]);
/** Un fanion par indice : hampe de bois, pommeau, toile qui ondule. */
const flags = () => sheet(26, 36, 4, 1, (image, i) => image.blit(carve(26, 36, rich([
  { form: stick([0, 0, 0], [0, 33, 0], 1.5), colors: WOOD, base: 3.2 },
  { form: ball([0, 34.4, 0], 2.3), colors: gold, base: 3.2 },
  { form: (x, y, z) => { const t = (x - 1) / 15; const half = 7.6 * (1 - t); return Math.max((Math.abs(y - 24.6 + t * 1.5) - half) * 0.75, Math.abs(z - Math.sin(t * 5.4) * 2.2) - 0.9, 0.6 - x, x - 16) * 0.7; }, colors: FLAGS[i], base: 2.9, paint: (x, y) => (Math.abs(y - 24.6) < 1.6 && x < 10 ? { colors: CREAM, by: 1.2 } : 0) },
]), { ...VIEW, cx: 5, foot: 33 })));

/** Un pieu écorcé, sa tête taillée, et la corde nouée autour. */
const peg = () => carve(16, 30, rich([
  { form: cone([0, 0, 0], 21, 4.6, 4.2), colors: WOOD, base: 2.9, paint: (x, y, z, n) => (n[1] > 0.7 ? 0.8 : valueNoise(x / 1.4, y / 7, 2) > 0.35 ? -0.9 : 0) },
  { form: cone([0, 21, 0], 2.4, 4.2, 2.6), colors: WOOD, base: 3.4 },
  { form: join(torus([0, 12.4, 0], 4.8, 1.3), torus([0, 14.8, 0], 4.7, 1.3), ball([2.4, 12.4, 4.6], 1.8)), colors: PAPER, base: 3 },
]), { ...VIEW, foot: 26 });

/** Le casier du plagiste, vu presque d'en haut : six cases tapissées de velours, deux poignées de corde. */
const tray = () => carve(164, 34, rich([
  { form: cut(box([0, 3.4, 0], [74, 3.4, 14], 1.4), ...[-60, -36, -12, 12, 36, 60].map((x) => box([x, 5.6, 0], [10.4, 4, 11.2], 0.8))), colors: WOOD, base: 3.1, seam: 1, paint: (x, y, z, n) => (n[1] > 0.6 ? 0.5 : 0) + (valueNoise(x / 9, z / 1.4, 4) > 0.62 ? -0.7 : 0) + (Math.abs(Math.abs(x) - 72.4) < 0.9 && Math.abs(Math.abs(z) - 12.4) < 0.9 ? -1.8 : 0) },
  { form: box([0, 1.9, 0], [72, 0.6, 12.4]), colors: teal, base: 1.7, soft: true, paint: (x, y, z) => (z < -7.6 ? -1.1 : 0) + (valueNoise(x / 2, z / 2, 9) > 0.66 ? 0.6 : 0) },
  { form: join(...[-1, 1].map((s) => both(torus([s * 75, 4, 0], 5, 1.3), (x) => 74 - s * x))), colors: PAPER, base: 2.8, seam: 1 },
]), { plunge: 0.86, punch: 0.4, foot: 20 });

// ── La pêche ─────────────────────────────────────────────────────────────────

/** Bouchon laqué, sa bague de laiton et sa plume. */
const bobber = () => carve(20, 34, rich([
  { form: egg([0, 10, 0], [8, 8.6, 8]), colors: coral, base: 2.7, paint: (x, y, z, n) => (y < 9.4 ? { colors: CREAM, by: 1 } : y < 11 ? { colors: gold, by: 0.6 } : n[0] < -0.35 && n[0] > -0.7 && n[1] > 0.35 && n[2] > 0.1 ? '#fff4ee' : 0) },
  { form: stick([0, 18, 0], [0, 30, 0], 1.5, 1.1), colors: gold, base: 3, paint: (x, y) => (y > 25 ? { colors: coral, by: 0 } : 0) },
  { form: torus([0, 18.6, 0], 2, 1.2), colors: gold, base: 3 },
]), { ...VIEW, foot: 31 });
/** Le moulinet, vu de côté : bâti de laiton, tambour de fil, manivelle. */
const reel = () => carve(18, 18, rich([
  { form: turn(cone([0, 3, 0], 5, 6.6), 1.2, [1, 2], [0, 6, 0]), colors: gold, base: 2.7, paint: (x, y, z, n) => { const d = Math.hypot(x, (y - 7) * 1.1); return n[2] > 0.5 ? (d < 1.8 ? 1.4 : d > 3 && d < 4.4 ? -1.4 : 0) : { colors: CREAM, by: 0.4 }; } },
  { form: join(stick([0, 7, 6], [5, 3, 7], 1.2), ball([5.4, 2.6, 8], 2)), colors: coral, base: 3 },
]), { ...VIEW, foot: 13 });

export const DIGS = { dig_finds: finds, dig_chest: chest, dig_shovel: shovel, dig_hole: hole, dig_flags: flags, dig_peg: peg, dig_tray: tray, fish_float: bobber, fish_reel: reel };
