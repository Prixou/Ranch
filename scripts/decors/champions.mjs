// Les champions : l'estrade où chacun attend, une par lieu et toutes différentes, puis leurs trophées, en bronze, en argent et en or.
import { TAU, valueNoise } from './kit.mjs';
import { BARK, LEAF, ramp, WOOD } from './art.mjs';
import { crag } from './alps.mjs';
import { prism } from './cave.mjs';
import { BLUE, CREAM, DARK, FLAME, flip, GOLD, grain, GREEN, IRON, OAK, PINK, post, RED, STONE, TEAL, wood } from './gifts.mjs';
import { ball, both, box, cone, cut, egg, hoop, join, stick, torus, turn } from './solid.mjs';

const MOSS = ramp('#173a2c #22593a #357f41 #56a549 #86c755 #b9e272 #e6f7a8');
const SNOW = ramp('#8fa9d4 #aec4e4 #c9daef #dfeaf6 #eef5fc #ffffff #ffffff');
const ICE = ramp('#2f5f9e #4a86c4 #6eaee0 #98cef0 #c2e6f9 #e6f7fe #ffffff');
const CAVE = ramp('#221c30 #3e374e #5b526c #7c728c #a198ae #c8c1d0 #ece8f0');
const AZURE = ramp('#123a78 #1f66b0 #37a0dc #6fd0f2 #aaeafb #dcfaff #ffffff');
const VIOLET = ramp('#3a1a78 #6030b4 #8c58de #b688f6 #d8b6ff #f0e0ff #ffffff');
const BASALT = ramp('#1a121c #33232e #4e3840 #6b5054 #8d6e6c #b59590 #dcc6bc');
const LAVA = ramp('#6a1418 #a82a1a #e0561f #ff8a2a #ffc04a #ffe88a #fffbe0');
const REEF = ramp('#2f2836 #51465a #766a7a #9a8c94 #bdb0ae #dcd2c6 #f6f0e2');
const SAND = ramp('#b98648 #d0a05c #e2b877 #efce90 #f7dfa8 #fcebc0 #fff4d6');
const rough = (x, y, z) => grain(x, y, z, 3, 7) * 0.9 + grain(x, y, z, 1.4, 3) * 0.35;
const mod = (a, b) => ((a % b) + b) % b;
const ring = (n, r, make, turned = 0) => Array.from({ length: n }, (_, i) => { const a = turned + (i / n) * TAU; return make(Math.cos(a) * r, Math.sin(a) * r, i, a); });

// ── Les estrades ─────────────────────────────────────────────────────────────

/** Hauteur du dessus, le même partout ; et l'ombre du champion, posée dessus. */
const TOP = 15;
const stood = (x, z) => (Math.hypot(x / 13, z / 8.4) < 1 ? -1.1 : 0);
const star = (x, y, r) => { const a = Math.atan2(x, y); const k = Math.abs(mod((a / TAU) * 5 + 0.5, 1) - 0.5) * 2; return Math.hypot(x, y) - r * (0.44 + 0.56 * (1 - k) ** 1.25); };

/** L'étendard des champions, planté derrière : partout le même, pour les reconnaître de loin. */
const banner = (x, z, colors, pole = OAK) => {
  const [low, high] = [6, 64];
  const fold = (u, v) => Math.sin(u * 0.62 + v * 0.05 + 0.8);
  const cloth = (px, py, pz) => { const [u, v] = [px - x - 11.4, py]; const wave = fold(u, v) * 0.45; return Math.max(Math.abs(u) - 9.4, v - high + 3, high - 34 + Math.max(0, 9 - Math.abs(u) * 1.1) - v, Math.abs(pz - z - 1 - wave) - 1) * 0.7; };
  return [
    { form: stick([x, 0, z], [x, high + 3, z], 1.7, 1.5), colors: pole, base: 2.3, paint: post },
    { form: stick([x - 1, high - 2, z], [x + 21.6, high - 2, z], 1.2), colors: pole, base: 2.7, seam: 1 },
    { form: ball([x, high + 5, z], 2.9), colors: GOLD, base: 2.8, seam: 1 },
    { form: cloth, colors, base: 2.5, seam: 1.2, bare: true, paint: (px, py) => {
      const [u, v] = [px - x - 11.4, py - high + 16];
      const edge = Math.abs(u) > 7.2 || v < -15.4 + Math.max(0, 9 - Math.abs(u) * 1.1) || v > 11;
      return star(u, v, 6.4) < 0 ? { colors: GOLD, by: 1 } : edge ? { colors: GOLD, by: 0.2 + fold(u, py) * 0.4 } : fold(u, py) * 0.7 - (v > 8 ? 0.8 : 0);
    } },
  ];
};

/** La forêt : la souche d'un géant, ses racines, ses cernes, la mousse et les champignons qui s'y sont mis. */
const stumpDais = () => {
  const lobes = (a) => Math.sin(a * 5 + 1) * 2 + Math.sin(a * 9) * 1;
  const wide = (y) => 35 + 9 * (1 - Math.min(1, y / 11)) ** 2;
  const trunk = (x, y, z) => { const a = Math.atan2(z * 1.2, x); return Math.max((Math.hypot(x, z * 1.2) - wide(y) - lobes(a) * (1.3 - y / TOP * 0.5)) * 0.7, y - TOP, -y); };
  return [
    ...banner(-28, -15, RED),
    { form: trunk, colors: BARK, base: 2.5, paint: (x, y, z, n) => {
      const a = Math.atan2(z * 1.2, x);
      const r = Math.hypot(x, z * 1.2) - lobes(a) * 0.8;
      if (n[1] > 0.7) return r > 32 ? 0.2 : { colors: WOOD, by: stood(x, z) + (mod(r + valueNoise(x / 9, z / 9, 3) * 2, 4.6) < 1.2 ? -0.9 : 0.4) - (Math.abs(mod(a * 3.2, TAU) - 3) < 0.05 && r > 12 ? 1 : 0) };
      const isMossy = valueNoise(a * 4, y / 5, 9) + y / 40 > 0.42;
      return isMossy ? { colors: MOSS, by: grain(x, y, z, 2.4, 5) * 0.9 } : Math.sin(a * 34 + valueNoise(a * 6, y / 6, 2) * 3) * 0.7 - 0.2;
    } },
    { form: join(...ring(6, 40, (x, z) => stick([x * 0.8, 4, z * 0.66], [x * 1.22, -1.4, z * 1.02], 5.6, 2.6), 0.5)), colors: BARK, base: 2.3, seam: 1, paint: (x, y, z) => (grain(x, y, z, 5, 11) > 0.35 ? { colors: MOSS, by: 0.2 } : Math.sin(x * 0.9 + z) * 0.6) },
    { form: join(egg([26, TOP, -8], [9, 2.2, 6]), egg([-31, TOP - 0.6, 5], [6, 2, 5]), egg([8, TOP - 0.4, 27], [8, 1.9, 4])), colors: MOSS, base: 2.8, seam: 0.8, paint: rough },
    ...[[35, 10, 21, 6.2], [43.4, 7, 13, 4.4], [27, 6.4, 29, 4]].flatMap(([x, y, z, r]) => [
      { form: stick([x - 1, 0, z - 1], [x, y, z], r * 0.4, r * 0.34), colors: CREAM, base: 2.6, seam: 0.8 },
      { form: both(egg([x, y, z], [r, r * 0.92, r]), (a, b) => y - 0.8 - b), colors: RED, base: 1.7, seam: 1, paint: (a, b, c) => ([[0, 0.5], [-0.62, 0], [0.6, 0.1], [0.1, -0.5]].some(([u, w]) => Math.hypot(a - x - u * r, c - z - w * r) < r * 0.2) ? { colors: CREAM, by: 1.6 } : 0) },
    ]),
    { form: join(...[[-37, 20], [-31, 24], [14, 31], [40, 20]].flatMap(([x, z]) => [-2.6, 0, 2.6].map((dx) => stick([x + dx * 0.5, 0, z], [x + dx * 1.7, dx ? 5 : 8, z + 1], 1.2, 0.4)))), colors: LEAF.summer, base: 2.9, seam: 1 },
  ];
};

/** La plage : un rocher plat que la mer a poli, ses coquillages, ses algues, une étoile et le sable qui s'y adosse. */
const reefDais = () => {
  const slab = both(crag([0, 3, 0], [48, 24, 32], 14, 13), (x, y, z) => y - TOP - valueNoise(x / 11, z / 9, 6) * 0.7);
  const arm = (cx, cy, cz, r, tilt) => turn((x, y, z) => { const a = Math.atan2(x - cx, z - cz); const k = Math.abs(mod((a / TAU) * 5, 1) - 0.5) * 2; return Math.max((Math.hypot(x - cx, z - cz) - r * (0.42 + 0.58 * k ** 1.6)) * 0.6, Math.abs(y - cy) - 1.6 + Math.hypot(x - cx, z - cz) * 0.1); }, tilt, [1, 2], [cx, cy, cz]);
  const shell = (cx, cy, cz, r, colors, lean) => ({ form: turn((x, y, z) => { const [u, v] = [x - cx, y - cy]; const a = Math.atan2(u, v + r * 0.2); return Math.max((Math.hypot(u, v) - r - Math.cos(a * 11) * 0.5) * 0.8, -v - r * 0.55, Math.abs(z - cz) - 2.4 + Math.hypot(u, v) * 0.18); }, lean, [1, 2], [cx, cy, cz]), colors, base: 2.8, seam: 1, paint: (x, y) => (Math.cos(Math.atan2(x - cx, y - cy + r) * 22) > 0.3 ? 0.7 : -0.7) });
  return [
    ...banner(-31, -15, BLUE),
    { form: slab, colors: REEF, base: 2.5, paint: (x, y, z, n) => {
      if (n[1] > 0.72 && y > TOP - 3) return stood(x, z) + 0.2 + (valueNoise(x / 7, z / 5, 8) > 0.5 ? -0.7 : 0);
      if (y < 5 + valueNoise(x / 6, z / 6, 4) * 2.4) return { colors: MOSS, by: grain(x, y, z, 2.4, 9) - 0.6 };
      return rough(x, y, z) + (Math.abs(mod(y + valueNoise(x / 8, z / 8, 3) * 4, 6) - 3) < 0.5 ? -1 : 0);
    } },
    // Des balanes serrées sur le flanc.
    { form: join(...[[-20, 7, 27], [-15, 5, 28.6], [-18, 3, 29], [25, 6, 24], [29, 8, 21], [31, 4, 22]].map(([x, y, z]) => cone([x, y, z], 2.8, 2.6, 1.2))), colors: CREAM, base: 2.4, seam: 0.8, paint: (x, y, z, n) => (n[1] > 0.8 ? { colors: DARK, by: -0.4 } : 0) },
    { form: arm(33, TOP + 0.4, 3, 8, 0), colors: FLAME, base: 2.5, seam: 1, paint: (x, y, z) => (mod(x + z * 0.7, 2.6) < 0.9 && mod(z, 2.6) < 1.2 ? 1.1 : 0) },
    shell(-34, 5.6, 25, 7, PINK, -0.5), shell(12, 4.4, 31, 5.4, CREAM, -0.6),
    { form: join(...[[-26, 0, 30, -4], [-23, 0, 31, 0], [-20, 0, 30, 4], [38, 0, 19, -3], [41, 0, 18, 2]].map(([x, , z, lean]) => join(stick([x, 0, z], [x + lean * 0.6, 7, z + 0.6], 1.4, 1.6), stick([x + lean * 0.6, 7, z + 0.6], [x + lean * 0.2, 14, z], 1.6, 0.5)))), colors: TEAL, base: 2.4, seam: 1, paint: (x, y) => (mod(y, 3.4) < 1 ? 0.8 : 0) },
    { form: join(egg([-30, -1, 22], [22, 5, 11]), egg([24, -1, 24], [26, 4.6, 10]), egg([0, -1.4, 29], [24, 3.8, 7])), colors: SAND, base: 2.9, drift: 0.7, soft: true, spread: 0.6, paint: (x, y, z) => grain(x, y, z, 3, 4) * 0.7 },
  ];
};

/** La montagne : trois dalles empilées par des bergers, l'herbe entre elles, des edelweiss et un petit cairn. */
const slabDais = () => {
  const plate = (y, h, rx, rz, seed) => { const own = crag([0, y + h / 2, 0], [rx * 1.18, 60, rz * 1.18], seed, 12); return (px, py, pz) => Math.max(own(px, y + h / 2, pz) * 0.8, Math.abs(py - y - h / 2) - h / 2 + 0.8) - 0.8 + valueNoise(px / 7, pz / 7 + py / 3, seed) * 0.4; };
  const stoneTone = (seed) => (x, y, z, n) => (n[1] > 0.75 ? stood(x, z) * (seed === 3 ? 1 : 0) : 0) + rough(x, y, z) * 0.8 + (n[1] < 0.5 && Math.abs(mod(x + z * 0.6 + seed * 5, 17) - 8) < 0.5 ? -1.2 : 0) + (valueNoise(x / 4, z / 4 + y / 3, seed + 9) > 0.62 ? 0.5 : 0);
  const bloom = ([x, y, z]) => [{ form: join(...ring(6, 2.3, (u, w) => egg([x + u, y + 3, z + w], [1.5, 0.9, 1.5]))), colors: CREAM, base: 3, seam: 0.8 }, { form: ball([x, y + 3.6, z], 1.2), colors: GOLD, base: 3, seam: 0.6 }];
  return [
    ...banner(-29, -14, GREEN),
    { form: plate(0, 5.6, 47, 35, 31), colors: STONE, base: 1.7, paint: stoneTone(1) },
    { form: plate(5.4, 5, 41, 29.5, 17), colors: STONE, base: 2.1, seam: 1.6, paint: stoneTone(2) },
    { form: plate(10.2, 4.8, 35, 24, 23), colors: STONE, base: 2.6, seam: 1.6, paint: stoneTone(3) },
    // Une touffe d'herbe dans chaque joint.
    { form: join(...[[-20, 5.6, 29], [-13, 5.6, 31], [22, 5.6, 28], [40, 5.6, 12], [-24, 10.4, 20], [12, 10.4, 25], [32, 10.4, 12], [-40, 0, 31], [28, 0, 35], [-2, 0, 37]].flatMap(([x, y, z]) => [-2.2, 0, 2.2].map((dx) => stick([x + dx * 0.6, y - 1, z], [x + dx * 1.8, y + (dx ? 3.4 : 5), z + 1], 1.1, 0.4)))), colors: GREEN, base: 2.9, seam: 0.9 },
    ...[[-31, 5.4, 23], [-25, 5.4, 27], [33, 5.4, 22], [40, 0, 27], [6, 5.4, 32], [-44, 0, 27]].flatMap(bloom),
    // Le cairn du passage.
    { form: join(egg([29, TOP + 2.4, -9], [7, 3, 5]), egg([29.6, TOP + 6.8, -9], [5, 2.4, 4]), egg([28.8, TOP + 10.4, -9], [3.4, 1.9, 3]), egg([29.2, TOP + 13.2, -9], [1.9, 1.4, 1.8])), colors: STONE, base: 2.7, seam: 1, paint: rough },
  ];
};

/** La grotte : une estrade ronde gravée d'ondes, celles d'un cri qui se répète, et ses cristaux dressés tout autour. */
const echoDais = (frame) => {
  const beat = (r) => mod(r / 34 - frame / 6, 1);
  return [
    ...banner(-27, -17, VIOLET, IRON),
    { form: join(cone([0, 0, 0], 6, 43, 42), cone([0, 0, 0], TOP - 3, 38, 37), cone([0, 0, 0], TOP, 35.4, 34.4)), colors: CAVE, base: 2.4, paint: (x, y, z, n) => {
      const r = Math.hypot(x, z);
      const a = (Math.atan2(z, x) / TAU) * 18;
      if (n[1] > 0.7 && y > TOP - 1) {
        const isGroove = Math.min(...[13.5, 20, 26.5].map((R) => Math.abs(r - R))) < 0.9;
        // L'onde passe, d'un cercle à l'autre.
        if (isGroove) return { colors: AZURE, by: beat(r) < 0.34 ? 1.4 : -0.6 };
        return stood(x, z) + 0.2 + rough(x, y, z) * 0.6;
      }
      if (n[1] > 0.7) return 0.3 + rough(x, y, z) * 0.6;
      return (Math.abs(mod(a + (y > 6 ? 0.5 : 0), 1) - 0.5) > 0.45 ? -1.4 : 0) + rough(x, y, z) * 0.8;
    } },
    { form: torus([0, TOP - 0.4, 0], 34.4, 1.7), colors: CAVE, base: 3, seam: 0.8, paint: rough },
    prism([33, -12], 24, 4.6, VIOLET, [0.2, -0.1], 2), prism([38, -5], 15, 3.6, VIOLET, [0.42, 0], 3), prism([27, -20], 15, 3.6, AZURE, [0.05, -0.2], 5),
    prism([-41, 10], 17, 4, AZURE, [-0.32, 0.14], 4), prism([-36, 18], 11, 3.2, AZURE, [-0.2, 0.4], 6), prism([-45, 3], 10, 3, VIOLET, [-0.5, 0], 7),
    prism([38, 19], 12, 3.6, AZURE, [0.36, 0.3], 8), prism([32, 26], 8, 2.8, VIOLET, [0.1, 0.5], 9),
    { form: join(crag([44, 1, 10], [7, 6, 6], 5), crag([-31, 1, 27], [8, 5, 6], 9), crag([12, 0, 41], [8, 4, 5], 13)), colors: CAVE, base: 2.3, seam: 1, paint: rough },
  ];
};

/** La neige : de gros blocs de glace taillés, un épais tapis de neige, des stalactites et deux boules prêtes à servir. */
const iceDais = () => {
  const blocks = ring(11, 34, (x, z, i, a) => turn(box([x, 5.6, z * 0.8], [8.6, 5.6 + (i % 2) * 0.8, 6], 1.4), -a + Math.PI / 2, [0, 2], [x, 5.6, z * 0.8]), 0.2);
  const glassy = (x, y, z, n) => (valueNoise((x + y * 0.6) / 6, (y - x * 0.4) / 10, 3) > 0.42 ? 1.1 : 0) + (n[1] > 0.8 ? 0.8 : 0) + grain(x, y, z, 5, 4) * 0.5;
  const drape = (x, y, z) => { const a = Math.atan2(z * 1.25, x); const r = Math.hypot(x, z * 1.25); return Math.max((r - 38.6 - Math.sin(a * 7) * 1.6 - Math.sin(a * 13 + 1) * 0.9) * 0.8, y - TOP - 1.2 + (r / 40) ** 6 * 2.4, 9.4 + Math.sin(a * 11) * 2 - y); };
  return [
    ...banner(-29, -15, BLUE),
    { form: join(...blocks), colors: ICE, base: 2.3, paint: glassy },
    { form: join(...ring(16, 37.4, (x, z, i) => stick([x, 11, z * 0.8], [x, 5.4 - (i % 3) * 1.8, z * 0.8 + 0.8], 1.7, 0.3), 0.1)), colors: ICE, base: 3.4, seam: 0.8 },
    { form: drape, colors: SNOW, base: 2.4, seam: 1.2, paint: (x, y, z, n) => (n[1] > 0.7 ? stood(x, z) * 1.1 : 0) + grain(x, y, z, 6, 4) * 0.5 },
    { form: join(ball([30, TOP + 4.6, -8], 5.2), ball([36.4, TOP + 2.6, -1], 4), ball([33, TOP + 10, -6], 3.4)), colors: SNOW, base: 2.2, seam: 1, paint: (x, y, z) => grain(x, y, z, 3, 6) * 0.6 },
    { form: join(egg([-30, -1, 26], [18, 6, 9]), egg([28, -1, 27], [21, 6, 9]), egg([2, -1, 33], [19, 4.4, 7])), colors: SNOW, base: 2.6, soft: true, spread: 0.7 },
  ];
};

/** Le volcan : des orgues de basalte coupées net, et le feu qui couve entre elles. */
const basaltDais = (frame) => {
  const step = 12.4;
  const cells = [];
  for (let r = -3; r <= 3; r++) for (let c = -4; c <= 4; c++) {
    const [x, z] = [(c + (mod(r, 2) ? 0.5 : 0)) * step, r * step * 0.87];
    const far = Math.hypot(x / 44, z / 33);
    if (far > 1.02) continue;
    const k = valueNoise(c * 3.1, r * 2.7, 4);
    cells.push([x, z, far < 0.74 ? TOP : Math.max(3, TOP - 4 - (far - 0.74) * 22 + k * 5), k]);
  }
  const hex = (x, z) => Math.max(Math.abs(x), Math.abs(x) * 0.5 + Math.abs(z) * 0.866);
  const glow = 0.5 + 0.5 * Math.sin((frame / 6) * TAU);
  return [
    ...banner(-29, -17, RED, IRON),
    { form: (x, y, z) => Math.max(Math.hypot(x / 40, z / 29) * 34 - 33, y - TOP + 2.4), colors: LAVA, base: 1.5 + glow * 0.5, paint: (x, y, z) => { const v = valueNoise(x / 5 + Math.sin((frame / 6) * TAU) * 0.12, z / 4, 6); return Math.abs(v) < 0.16 ? 1.5 : Math.abs(v) < 0.3 ? 0.4 : -1.4; } },
    { form: join(...cells.map(([x, z, h]) => (px, py, pz) => Math.max((hex(px - x, pz - z) - 5.75) * 0.95, py - h))), colors: BASALT, base: 2.5, seam: 1, paint: (x, y, z, n) => {
      if (n[1] > 0.7) return (y > TOP - 0.6 ? stood(x, z) : 0) + 0.3 + rough(x, y, z) * 0.7;
      return (mod(y + valueNoise(x / 6, z / 6, 2) * 6, 7) < 0.9 ? -1.1 : 0) + rough(x, y, z) * 0.7;
    } },
    { form: join(crag([40, 1, 15], [8, 6, 6], 5), crag([-41, 1, 14], [8, 5, 6], 12), crag([22, 0, 31], [7, 4, 5], 21)), colors: BASALT, base: 2.2, seam: 1, paint: (x, y, z) => (Math.abs(valueNoise((x + z) / 6, y / 5, 4)) < 0.1 ? { colors: LAVA, by: 0.4 + glow } : rough(x, y, z)) },
  ];
};

// ── Les trophées ─────────────────────────────────────────────────────────────

const METALS = {
  bronze: ramp('#35181a #652f24 #985033 #c57647 #e8a56c #fbd2a2 #fff3df'),
  silver: ramp('#282a44 #4b5072 #7a819f #a7aec4 #d0d6e4 #eff2f8 #ffffff'),
  gold: ramp('#4a2413 #8a4f1d #c47f26 #e8ac38 #f9d264 #ffec9e #fffbe0'),
};
/** Le métal poli : une longue lueur à gauche, un reflet sombre à droite. */
const shine = (x, y, z, n) => (Math.hypot(n[0] + 0.6, n[1] - 0.2) < 0.26 ? 1.3 : n[0] > 0.7 ? -0.5 : 0);
/** Une plaque gravée d'une étoile, au milieu du socle. */
const plaque = (metal, y, z, w = 6.4, h = 2.8) => ({ form: box([0, y, z], [w, h, 1], 0.7), colors: metal, base: 3, seam: 1, paint: (x, py) => (star(x, py - y, 2.5) < 0 ? 1.6 : Math.abs(x) > w - 1.4 ? 0.8 : -0.4) });

/** La forêt : un gland dans sa cupule, porté par deux feuilles de chêne, sur une rondelle de bois. */
const acorn = (metal) => {
  const leaf = (x, y, z) => { const [u, v] = [x - 5, y - 12]; const [a, b] = [u * 0.6 + v * 0.8, v * 0.6 - u * 0.8]; const t = Math.min(1, Math.max(0, a / 25)); return Math.max((Math.abs(b) - (0.8 + Math.sin(t ** 0.8 * Math.PI) * 4.4 + Math.sin(t * 19 - 1) * 1.9)) * 0.55, -a, a - 25, Math.abs(z - 1 - t * 2) - 1.3) * 0.8; };
  return [
    { form: cone([0, 0, 0], 8, 15, 14), colors: BARK, base: 2.4, paint: (x, y, z, n) => { const r = Math.hypot(x, z); return n[1] > 0.7 ? { colors: WOOD, by: mod(r, 3.4) < 1 ? -0.8 : 0.4 } : Math.sin(Math.atan2(z, x) * 26) * 0.8; } },
    plaque(metal, 4, 14.4),
    { form: join(cone([0, 8, 0], 5, 5.4, 2.2), cone([0, 12, 0], 6, 2.2, 3.4)), colors: metal, base: 2.5, seam: 1, paint: shine },
    { form: flip(leaf), colors: metal, base: 2.7, seam: 1, paint: (x, y) => { const [u, v] = [Math.abs(x) - 5, y - 12]; const [a, b] = [u * 0.6 + v * 0.8, v * 0.6 - u * 0.8]; return Math.abs(b) < 0.7 ? -1.3 : mod(a - Math.abs(b), 6.4) < 1 ? -0.8 : 0.4; } },
    { form: join(egg([0, 34, 0], [9.6, 13, 9.6]), cone([0, 45, 0], 4, 1.8, 0.4)), colors: metal, base: 2.8, seam: 1, paint: shine },
    { form: both(egg([0, 25.4, 0], [12, 9.4, 12]), (x, y) => y - 28.6), colors: metal, base: 2, seam: 1.2, paint: (x, y, z) => { const a = (Math.atan2(z, x) / TAU) * 18; const row = Math.floor(y / 2.8); return mod(a + (row % 2) * 0.5, 1) < 0.24 || mod(y, 2.8) < 0.7 ? -1.3 : 0.6; } },
  ];
};

/** La plage : une grande coquille Saint-Jacques dressée, sa perle, sur un pied de corail. */
const scallop = (metal) => {
  const at = [0, 26];
  const fan = (x, y) => Math.atan2(x, y - at[1] + 13);
  return [
    { form: join(cone([0, 0, 0], 4, 15, 14), cone([0, 3.6, 0], 3.4, 11, 9)), colors: REEF, base: 2.5, paint: rough },
    plaque(metal, 3.4, 14.4, 6.4, 2.4),
    { form: flip(join(stick([3, 6, 2], [9, 12, 3], 2.4, 1.9), stick([9, 12, 3], [15, 14, 3], 1.7, 1.1), stick([9, 12, 3], [11.4, 18, 2], 1.7, 1))), colors: RED, base: 2.6, seam: 1, paint: (x, y, z) => grain(x, y, z, 1.6, 4) * 1.2 },
    { form: (x, y, z) => { const [u, v] = [x, y - at[1]]; const a = fan(x, y); const long = Math.hypot(u, v + 13); return Math.max((long - 31 - Math.abs(Math.cos(a * 8)) * 1.4) * 0.8, (Math.abs(a) - 0.84) * long * 0.8, Math.abs(z + 3 - (long / 31) ** 2 * 5 + 4) - 2.2 - Math.cos(a * 16) * 0.7) * 0.8; }, colors: metal, base: 2.7, seam: 1, paint: (x, y, z, n) => { const long = Math.hypot(x, y - at[1] + 13); return (Math.cos(fan(x, y) * 16) > 0.2 ? 0.7 : -0.9) + (mod(long, 8) < 1.1 ? -0.7 : 0) + n[0] * -0.4; } },
    { form: flip(box([8, 14.6, -2], [4.4, 3, 2.2], 0.8)), colors: metal, base: 2.4, seam: 1 },
    { form: ball([0, 16, 5.4], 5.4), colors: CREAM, base: 2.6, seam: 1, paint: (x, y, z, n) => (Math.hypot(n[0] + 0.45, n[1] - 0.5) < 0.34 ? 2 : n[0] > 0.4 ? { colors: PINK, by: 1.6 } : 0) },
  ];
};

/** La montagne : une cloche d'alpage entre deux grandes cornes, sur une pierre. */
const horns = (metal) => {
  const curl = (() => {
    const points = Array.from({ length: 13 }, (_, i) => { const t = i / 12; const a = 2.3 - t * 4.5; const r = 11.4 - t * 4.6; return [13 + Math.cos(a) * r, 31 + Math.sin(a) * r, 1 + t * 4, 4 - t * 3.1]; });
    return join(...points.slice(1).map(([x, y, z, r], i) => { const [u, v, w, q] = points[i]; return stick([u, v, w], [x, y, z], q, r); }));
  })();
  return [
    { form: both(crag([0, 3, 0], [18, 11, 14], 6, 12), (x, y) => y - 8), colors: STONE, base: 2.4, paint: (x, y, z, n) => (n[1] * 0.4 + valueNoise(x / 4, z / 4, 12) > 0.8 ? { colors: GREEN, by: 0.4 } : rough(x, y, z)) },
    plaque(metal, 3.6, 12.6, 6.4, 2.6),
    { form: join(cone([0, 7, 0], 4, 6, 3.6), cone([0, 10, 0], 27, 2.6, 2.2)), colors: metal, base: 2.4, seam: 1, paint: shine },
    { form: flip(curl), colors: CREAM, base: 2.3, seam: 1.1, paint: (x, y) => (mod(Math.atan2(y - 31, Math.abs(x) - 13) * 5.4, 1) < 0.3 ? -1.2 : 0.3) },
    { form: flip(ball([5.4, 39, 0], 4.4)), colors: metal, base: 2.7, seam: 1, paint: shine },
    { form: join(box([0, 40, 0], [6, 2.4, 3], 1), hoop([0, 44.6, 0], 3.4, 1.3)), colors: metal, base: 2.9, seam: 1 },
    { form: both((x, y, z) => { const t = Math.min(1, Math.max(0, (y - 17) / 18)); return (Math.hypot(x, z * 1.15) - 9.4 + t * 3.6 - (1 - t) ** 4 * 2.2) * 0.8; }, (x, y) => Math.max(17 - y, y - 36)), colors: metal, base: 2.8, seam: 1.2, paint: (x, y, z, n) => (star(x, y - 26, 5) < 0 && z > 0 ? 1.3 : mod(y, 14) < 1.2 ? -1.1 : shine(x, y, z, n)) },
    { form: ball([0, 15.4, 2], 2.8), colors: IRON, base: 2.6, seam: 1 },
  ];
};

/** La grotte : une main de métal qui serre un cristal, et ses éclats autour. */
const geode = (metal) => [
  { form: join(crag([0, 2, 0], [17, 8, 13], 8, 12)), colors: CAVE, base: 2.4, paint: rough },
  plaque(metal, 3.4, 12, 6.4, 2.6),
  prism([-11, 4], 13, 2.8, AZURE, [-0.4, 0.2], 3), prism([12, 3], 11, 2.6, AZURE, [0.42, 0.2], 5),
  { form: join(cone([0, 6, 0], 4, 6.4, 3.6), cone([0, 9, 0], 6, 2.8, 4)), colors: metal, base: 2.5, seam: 1, paint: shine },
  { ...prism([0, 0], 43, 8.6, VIOLET, [0.03, 0], 2), form: ((form) => (x, y, z) => Math.max(form(x, y, z), 15 - y + Math.hypot(x, z) * 0.9))(prism([0, 0], 43, 8.6, VIOLET, [0.03, 0], 2).form), seam: 1 },
  ...[-1.05, 0.02, 1.05, Math.PI].map((a) => { const [s, c] = [Math.sin(a), Math.cos(a)]; const p = (r, y) => [s * r, y, c * r]; return { form: join(stick(p(3, 13), p(10.4, 16.6), 2, 2.2), stick(p(10.4, 16.6), p(11.4, 25), 2.2, 1.7), stick(p(11.4, 25), p(9, 31.6), 1.7, 0.7)), colors: metal, base: 2.9, seam: 1, paint: shine }; }),
  { form: torus([0, 14.6, 0], 6, 2), colors: metal, base: 2.7, seam: 1 },
];

/** La neige : un grand flocon à six branches, sur un bloc de glace. */
const flake = (metal) => {
  const c = [0, 32];
  const branch = join(stick([0, 0, 0], [0, 15.4, 0], 2.1, 1.5), ...[[5.6, 5], [10.4, 4]].flatMap(([y, long]) => [-1, 1].map((s) => stick([0, y, 0], [s * long * 0.8, y + long * 0.75, 0], 1.5, 1.1))), ball([0, 15.8, 0], 2.1));
  const six = (x, y, z) => { const [u, v] = [x - c[0], y - c[1]]; const k = Math.round((Math.atan2(u, v) / TAU) * 6) * (TAU / 6); return branch(u * Math.cos(k) - v * Math.sin(k), v * Math.cos(k) + u * Math.sin(k), z) * 0.9; };
  return [
    { form: box([0, 4.6, 0], [14, 4.6, 10.6], 1.8), colors: ICE, base: 2.4, paint: (x, y, z, n) => (valueNoise((x + y * 0.8) / 5, (y - x * 0.4) / 8, 3) > 0.4 ? 1.1 : 0) + (n[1] > 0.8 ? 0.6 : 0) },
    { form: join(egg([-8, 9, -2], [7, 2.6, 7]), egg([7, 9, 1], [8, 2.4, 7]), egg([0, 9.4, -3], [8, 2.8, 6])), colors: SNOW, base: 2.5, seam: 1 },
    plaque(metal, 4.4, 10.8, 6.4, 2.6),
    { form: join(cone([0, 9, 0], 3, 5, 3), stick([0, 10, -0.6], [0, 20, -0.6], 2)), colors: metal, base: 2.4, seam: 1, paint: shine },
    { form: six, colors: metal, base: 2.7, seam: 0.8, paint: (x, y, z, n) => shine(x, y, z, n) + (n[2] > 0.85 ? 0.7 : 0) },
    { form: both((x, y, z) => { const [u, v] = [Math.abs(x), Math.abs(y - c[1])]; return Math.max(v * 0.866 + u * 0.5, u) - 4.4; }, (x, y, z) => Math.abs(z) - 3), colors: AZURE, base: 3, seam: 1, paint: (x, y) => (x + (c[1] - y) < -1 ? 1 : 0) },
  ];
};

/** Le volcan : une flamme de métal au cœur de braise, sur trois orgues de basalte. */
const blaze = (metal) => {
  const hex = (x, z, r) => Math.max(Math.abs(x), Math.abs(x) * 0.5 + Math.abs(z) * 0.866) - r;
  const tongue = (points) => join(...points.slice(1).map(([x, y, z, r], i) => { const [u, v, w, q] = points[i]; return stick([u, v, w], [x, y, z], q, r); }));
  const fire = join(
    tongue([[0, 20, 0, 9.6], [-1, 29, 0, 8.6], [-3.4, 38, 0, 5.4], [0.6, 47, 0, 2.6], [3.4, 53, 0, 0.6]]),
    tongue([[6, 19, 0, 6], [10.6, 26, 0, 4.4], [10, 33, 0, 2.2], [13, 38.4, 0, 0.6]]),
    tongue([[-6, 19, 0, 6], [-11, 25, 0, 4], [-12.4, 31, 0, 2], [-10.4, 36, 0, 0.6]]),
  );
  return [
    { form: join(...[[0, 0, 9, 8.6], [-9.4, 5.4, 6, 5.4], [9.4, 5.4, 5, 5.4], [-10, -5, 7, 5.4], [10, -5, 7.6, 5.4], [0, 10, 7, 5.4]].map(([x, z, h, r]) => (px, py, pz) => Math.max(hex(px - x, pz - z, r) * 0.95, py - h))), colors: BASALT, base: 2.5, paint: (x, y, z, n) => (n[1] > 0.7 ? 0.4 : mod(y, 5) < 0.8 ? -1 : 0) + rough(x, y, z) * 0.6 },
    plaque(metal, 3.4, 15.6, 5, 2.4),
    { form: join(cone([0, 8, 0], 3.4, 7, 5), torus([0, 12, 0], 8, 2.1), cone([0, 10, 0], 5, 5, 9)), colors: metal, base: 2.5, seam: 1, paint: shine },
    { form: (x, y, z) => fire(x, y, z * 1.5) * 0.8, colors: metal, base: 2.6, seam: 1, paint: (x, y, z, n) => shine(x, y, z, n) + valueNoise(x / 3, y / 8, 5) * 0.7 },
    { form: (x, y, z) => tongue([[0, 18, 4, 5.6], [-0.6, 25, 4, 4.8], [-1.6, 31, 3.4, 2.6], [0.6, 37, 2.6, 0.6]])(x, y, z * 0.9), colors: LAVA, base: 3, seam: 1, paint: (x, y) => (Math.hypot(x, (y - 21) / 1.5) < 3 ? 1.4 : 0) },
  ];
};

const DAIS = { plunge: 0.62, punch: 0.62 };
const PRIZE = { plunge: 0.42, punch: 0.6 };
export const CHAMPIONS = [
  { id: 'champ_forest', parts: stumpDais, view: DAIS, snow: 2, blanket: true },
  { id: 'champ_beach', parts: reefDais, view: DAIS, snow: 2, blanket: true },
  { id: 'champ_mountain', parts: slabDais, view: DAIS, snow: 2, blanket: true },
  { id: 'champ_cave', parts: echoDais, frames: 6, view: DAIS },
  { id: 'champ_snow', parts: iceDais, view: DAIS },
  { id: 'champ_volcano', parts: basaltDais, frames: 6, view: DAIS },
  ...Object.entries({ forest: acorn, beach: scallop, mountain: horns, cave: geode, snow: flake, volcano: blaze }).flatMap(([place, cup]) => Object.entries(METALS).map(([metal, colors]) => ({ id: `cup_${place}_${metal}`, parts: () => cup(colors), view: PRIZE }))),
];
