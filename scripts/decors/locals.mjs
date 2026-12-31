// Les gens des sept lieux, et ce qui s'y cache : marmite, enclume, bouée à tête de canard, nuage en forme de mouton, flèches à la craie, puis les secrets de chaque lieu, sculptés en volume.
import { crag } from './alps.mjs';
import { LEAF, ramp } from './art.mjs';
import { boulder, flame, shroom, torch } from './cave.mjs';
import { blades, BLUE, CREAM, DARK, FLAME, flip, GOLD, grain, GREEN, IRON, OAK, PINK, post, RED, STONE, TEAL, wood } from './gifts.mjs';
import { clamp, random, rgba, sheet, TAU, valueNoise } from './kit.mjs';
import { ball, both, box, cone, cut, egg, facing, hoop, join, stick, torus, turn } from './solid.mjs';
import { pal } from './summit.mjs';
import { brazier, idol } from './volcano.mjs';

const LOW = { plunge: 0.56, punch: 0.5 };
const TALL = { plunge: 0.6, punch: 0.75 };
const INKY = '#2a1a2c';
const STEEL = ramp('#1a1828 #34334a #54546e #7c7e98 #abafc3 #d8dbe6 #ffffff');
const BRONZE = ramp('#3a1c1a #6a3a20 #a0642a #cf9438 #ecbf5c #fbe29a #fffbe0');
const SOUP = ramp('#6a2c16 #9c4a1c #cf7426 #ee9c3a #fbc25c #ffe08f #fff4cf');
const PAPER = ramp('#7d5636 #b18a57 #d9b980 #f3dfb0 #fff3d4 #fffdf0 #ffffff');
const CORK = ramp('#42261c #74492c #a3703f #c8955a #e2b87c #f3d8a4 #fdf0cf');
const SLATE = ramp('#23263c #3f4560 #5d6684 #818ba6 #a9b3c7 #d0d8e2 #f2f6f8');

const mod = (a, b) => ((a % b) + b) % b;
/** Vu dans un miroir ; la lumière, elle, vient toujours du même côté. */
const mirrored = (parts) => parts.map(({ form, paint, ...part }) => ({ ...part, form: (x, y, z) => form(-x, y, z), paint: paint && ((x, y, z, n) => paint(-x, y, z, [-n[0], n[1], n[2]])) }));

const GLYPHS = { x: ['...', '#.#', '.#.', '#.#', '...'], 2: ['##.', '..#', '.#.', '#..', '###'] };
/** `x` : le milieu du mot ; `y` : le haut des lettres. Vrai là où il faut de l'encre. */
const written = (word, x, y) => {
  const left = x - (word.length * 4 - 1) / 2;
  return (px, py) => {
    const [column, row] = [Math.floor(px - left), Math.floor((y - py) * Math.cos(LOW.plunge))];
    return column >= 0 && row >= 0 && row < 5 && GLYPHS[word[Math.floor(column / 4)]]?.[row][column % 4] === '#';
  };
};

/** Une étoile à cinq branches, debout, bombée vers son milieu. */
const star = ([cx, cy, cz], R, r, thick) => {
  const [ix, iy] = [Math.sin(TAU / 10) * r, Math.cos(TAU / 10) * r];
  const long = Math.hypot(ix, iy - R);
  const [nx, ny, wedge] = [(R - iy) / long, ix / long, TAU / 5];
  return (x, y, z) => {
    const [far, turned] = [Math.hypot(x - cx, y - cy), Math.atan2(x - cx, y - cy)];
    const own = Math.abs(mod(turned + wedge / 2, wedge) - wedge / 2);
    const edge = Math.sin(own) * far * nx + (Math.cos(own) * far - R) * ny;
    return Math.max(edge, (Math.abs(z - cz) - thick + Math.max(edge, -5) * 0.42) * 0.8);
  };
};

/** La flûte de Célestin : un bout de bois percé, un bec clair, un pavillon un peu plus large. */
const flute = () => {
  const [from, to] = [[-5, 7.4, 0], [5, 2.2, 2]];
  const along = (x, y) => (x - from[0]) / (to[0] - from[0]);
  return [
    { form: join(stick(from, to, 1.1, 1.3), egg(to, [1.7, 1.6, 1.5])), colors: OAK, base: 3.4, seam: 0.8, paint: (x, y) => { const t = along(x, y); return t < 0.14 ? { colors: CREAM, by: -0.6 } : t > 0.3 && t < 0.9 && mod(t * 10, 2) < 0.9 && y > from[1] + (to[1] - from[1]) * t - 0.4 ? -2.4 : 0.4; } },
  ];
};

/** Le souffle de Magby : un jet de feu couché, mince à sa gueule, à droite, qui s'ouvre en langues pointues jusqu'au fer. Il jaillit, tremble, puis se détache. */
const breath = (frame) => {
  const [from, to] = [[0, 0.5], [0, 0.8], [0, 1], [0, 0.94], [0.52, 1]][frame];
  const at = (t, up = 0) => [15 - t * 31, 6 + t * 6.5 + up, 0];
  const swell = 1.4 + to * 3;
  const wide = (t) => (frame === 4 ? 1 + Math.sin(clamp((t - from) / 0.3, 0, 1) * Math.PI) * 2 : 0.9 + clamp(t / (to * 0.62), 0, 1) ** 1.3 * swell);
  const neck = from + (to - from) * 0.62;
  const body = Array.from({ length: 6 }, (_, i) => [i, i + 1].map((k) => from + ((neck - from) * k) / 6)).map(([a, b]) => stick(at(a), at(b), wide(a), wide(b)));
  const lick = (start, end, up, k) => stick(at(start, up * 0.3), at(end, up), wide(Math.min(start, neck)) * k, 0.25);
  const shake = (i) => Math.sin(frame * 2.3 + i * 2) * 1.3;
  const tongues = [lick(neck, to, 1.4 + shake(0), 0.86), lick(neck - 0.04, neck + (to - neck) * 0.62, 6.4 + shake(1), 0.66), lick(neck - 0.02, neck + (to - neck) * 0.66, -3.8 + shake(2) * 0.6, 0.6)];
  if (frame > 0 && frame < 4) tongues.push(lick(neck * 0.62, neck * 0.86, 5.4 + shake(3), 0.6));
  return [{ form: join(...body, ...tongues), colors: FLAME, base: 2.7, seam: 0.5, paint: (x, y) => { const t = (15 - x) / 31; return 2.4 - Math.abs(y - 6 - t * 6.5) * 0.62 - Math.max(0, t - neck * 0.8) * 5; } }];
};

// ── Les gens d'ici ──────────────────────────────────────────────────────────────
/** La marmite de Marthe : un trépied, un foyer de pierres, une soupe qui fume, et une louche bien plus vieille qu'elle. */
const pot = (frame) => {
  const outer = egg([0, 23.5, 0], [15.6, 12.6, 13.6]);
  const inner = egg([0, 26, 0], [13.6, 12.4, 11.8]);
  const bits = [[-6, 2, CORK], [4, -3, RED], [-1, 5, GREEN], [8, 3, CREAM], [-9, -2, GREEN], [1, 0, RED]];
  const simmer = Math.sin((frame / 6) * TAU);
  const ladle = (t) => [4 + t * 17, 28 + t * 21, 5 + t * 5];
  return [
    ...[[-14, 9], [-6, 13.4], [4, 14], [13, 9.6], [16, 1], [-16.4, 0]].map(([x, z], i) => boulder([x, 1.6, z], [5, 4, 4.2], i * 3 + 2, 2.3)),
    { form: join(stick([-11, 2.4, 7], [8, 3.6, -5], 2.3), stick([11, 2.4, 7], [-8, 3.6, -5], 2.3)), colors: DARK, base: 2.2, seam: 1, paint: (x, y, z) => (Math.abs(x) < 5 ? { colors: FLAME, by: -0.6 } : post(y * 3, x, z)) },
    ...flame(-6, 2.6, 6, frame, 0.86), ...flame(5, 2.6, 7, (frame + 2) % 6, 0.94), ...flame(-0.6, 2.6, 3, (frame + 4) % 6, 1.06),
    { form: both(cut(outer, inner), (x, y) => y - 31), colors: IRON, base: 2.3, seam: 1, paint: (x, y, z, n) => (y < 15 ? { colors: FLAME, by: -2.4 + n[2] * 0.4 } : Math.hypot((x + 7) / 2.6, (y - 25) / 4.4) < 1 && z > 0 ? 1.5 : grain(x, y, z, 3, 6) * 0.5) },
    { form: (x, y, z) => Math.hypot(Math.hypot(x, z * 1.15) - 13.8, y - 31) - 1.6, colors: IRON, base: 2.9, seam: 1 },
    { form: (x, y, z) => Math.max(Math.hypot(x, z * 1.15) - 12.6, Math.abs(y - 28.4 - Math.sin(x * 0.8 + simmer) * 0.3) - 1.4), colors: SOUP, base: 2.7, seam: 0.8, paint: (x, y, z) => {
      const bit = bits.find(([a, b]) => Math.hypot(x - a - simmer * 0.6, z - b) < 1.7);
      if (bit) return { colors: bit[2], by: 0.4 };
      return [[-3, -5, 0], [6, 5, 1], [-7, 4, 2]].some(([a, b, own]) => own === frame % 3 && Math.abs(Math.hypot(x - a, z - b) - 1.6) < 0.7) ? 1.8 : valueNoise(x / 3 + frame, z / 3, 4) * 0.8;
    } },
    // Le trépied, sa chaîne et l'anse.
    { form: join(stick([-18, 0, 13], [0.6, 60, 0], 1.4, 1.1), stick([18, 0, 13], [-0.6, 60, 0], 1.4, 1.1), stick([0, 0, -20], [0, 60, 0], 1.4, 1.1)), colors: OAK, base: 2.4, seam: 1, paint: post },
    { form: torus([0, 56.4, 0], 2.6, 1.2), colors: CORK, base: 2.8, seam: 0.8 },
    { form: join(...[52, 48.4, 44.8].map((y, i) => (i % 2 ? hoop([0, y, 0], 1.4, 0.6) : box([0, y, 0], [0.7, 2, 0.7], 0.4)))), colors: STEEL, base: 2.6, seam: 0.8 },
    { form: both(hoop([0, 31, 0], 13.2, 0.9), (x, y) => 31 - y), colors: STEEL, base: 2.7, seam: 0.8 },
    { form: stick(ladle(0), ladle(1), 1.25, 1.5), colors: OAK, base: 3.6, seam: 1, paint: (x, y, z) => (y > 37 && y < 46 && mod(y, 2.2) < 0.9 ? -2 : wood(y, x, z)) },
    { form: join(torus([22.4, 50.6, 10.4], 1.7, 0.8)), colors: OAK, base: 3, seam: 0.8 },
  ];
};

/** L'enclume de Ferdinand, sur son billot : un fer encore rouge, ou bien, un jour, une serrure toute neuve et sa vieille clé. */
const anvil = (story) => {
  const bark = (x, y, z, n) => (n[1] > 0.7 ? (mod(Math.hypot(x, z), 2.6) < 0.8 ? -0.9 : 0.6) : post(x * 1.4, y, z) + (valueNoise(Math.atan2(z, x) * 5, y / 7, 3) > 0.4 ? -0.9 : 0));
  const face = join(box([2.4, 28, 0], [12, 3.2, 6.4], 0.7), stick([-9, 28.6, 0], [-22, 30, 0], 3.5, 0.6));
  return [
    { form: (x, y, z) => cone([0, 0, 0], 15, 13, 11.8)(x, y, z) + valueNoise(Math.atan2(z, x) * 4, 1, 6) * 0.5, colors: OAK, base: 2.4, paint: bark },
    { form: join(torus([0, 4, 0], 12.6, 1), torus([0, 11.4, 0], 12, 1)), colors: IRON, base: 2.7, seam: 0.8, paint: (x, y, z) => (Math.abs(Math.atan2(z, x) - 1.9) < 0.1 ? 1.6 : 0) },
    { form: join(box([0.6, 16.8, 0], [9.6, 2.2, 6.8], 0.8), (x, y, z) => box([0.6, 21.6, 0], [5 + Math.abs(y - 21.6) * 0.7, 4.2, 4 + Math.abs(y - 21.6) * 0.4], 0.8)(x, y, z) * 0.8, face), colors: STEEL, base: 2.4, seam: 1, paint: (x, y, z, n) => (n[1] > 0.7 && y > 29 ? 0.8 + valueNoise(x / 2, z, 5) * 0.8 : n[2] > 0.6 && y > 25.4 && y < 26.6 ? -1 : grain(x, y, z, 3, 4) * 0.6) },
    ...(story
      ? [
          // La serrure : une plaque de laiton, son trou, quatre rivets ; et la clé, dans l'autre sens.
          { form: box([5.4, 33.6, 0.4], [6, 1.7, 5.4], 0.7), colors: BRONZE, base: 2.9, seam: 1, paint: (x, y, z, n) => (n[1] < 0.6 ? 0 : Math.hypot(x - 5.4, z + 0.6) < 1.5 || (Math.abs(x - 5.4) < 0.8 && z > -0.6 && z < 3.2) ? INKY : Math.hypot(Math.abs(x - 5.4) - 4.4, Math.abs(z - 0.4) - 3.9) < 0.9 ? 1.8 : 0.2) },
          { form: join(torus([-8.4, 32.6, 1], 2.4, 0.9), stick([-6, 32.6, 1], [-0.6, 32.6, 2.6], 0.9), box([-1.6, 32.6, 4], [0.7, 0.7, 1.4], 0.2)), colors: GOLD, base: 3, seam: 1 },
        ]
      : [{ form: join(stick([-6, 32.6, 1.6], [11, 32.8, 0.4], 1.5, 1.3), torus([-8, 32.6, 1.8], 2.3, 1.1)), colors: FLAME, base: 2.5, seam: 1, paint: (x) => 1.3 - (x + 8) * 0.13 }]),
    // Un seau d'eau pour refroidir le fer.
    { form: cut(cone([19, 0, 8], 9, 5, 6), cone([19, 5.6, 8], 6, 4.6, 5)), colors: OAK, base: 2.6, seam: 1, paint: (x, y, z) => (Math.abs(y - 2.4) < 0.9 || Math.abs(y - 7) < 0.9 ? { colors: IRON, by: 0.3 } : mod(Math.atan2(z - 8, x - 19) * 4, 1) < 0.16 ? -1.2 : 0) },
    { form: cone([19, 5, 8], 1.4, 4.8, 5), colors: BLUE, base: 3.4, seam: 0.8, paint: (x, y, z) => (Math.hypot(x - 17.4, z - 7) < 1.2 ? 2 : 0) },
  ];
};

/** Des flèches à la craie, au sol : vers nous, puis en tournant, comme les gens. Celles de Gaston hésitent un peu. */
const CHALK = [30, 20];
const chalk = () => sheet(CHALK[0], CHALK[1], 8, 1, (image, i) => {
  const a = (i / 8) * TAU;
  // Vers où elle pointe, au sol : 0 vers nous, 2 à droite.
  const [dx, dz] = [Math.sin(a), Math.cos(a)];
  for (let y = 0; y < CHALK[1]; y++)
    for (let x = 0; x < CHALK[0]; x++) {
      const [gx, gz] = [x + 0.5 - CHALK[0] / 2, (y + 0.5 - CHALK[1] / 2) / 0.62];
      const [along, side] = [gx * dx + gz * dz, gx * dz - gz * dx];
      const wobble = Math.sin(along * 0.5) * 0.7;
      const shaft = Math.max(Math.abs(side - wobble) - 1.3, along - 9, -11 - along);
      const head = Math.max(Math.abs(Math.abs(side) - (10.6 - along) * 0.86) - 1.45, along - 11, 2.4 - along);
      const inside = Math.min(shaft, head);
      if (inside > 0) continue;
      const dust = valueNoise(x * 1.7, y * 1.9, i + 3);
      if (dust < -0.5) continue;
      image.set(x, y, dust > 0.25 ? '#ffffffe6' : dust > -0.2 ? '#f1ecfac8' : '#d9d0eb96');
    }
});

/** La bouée d'Octave : une tête de Psykokwak, trois cheveux, un air inquiet. `half` : entière, seulement l'arrière, seulement l'avant, pour qu'il puisse la mettre. */
const DUCK = ramp('#8a5418 #c58722 #ecb832 #fbd850 #ffea86 #fff6be #ffffff');
const duck = (half) => {
  const side = half === 0 ? () => -1 : half === 1 ? (x, y, z) => z : (x, y, z) => -z;
  const ring = (x, y, z) => Math.hypot(Math.hypot(x, z) - 12.6, (y - 5.6) * 1.06) - 4.9;
  const eye = (x, y) => [-1, 1].find((k) => Math.hypot(x - k * 3.7, y - 17.4) < 2.3);
  return [
    { form: ring, colors: DUCK, base: 2.7, paint: (x, y, z, n) => (Math.abs(mod(Math.atan2(z, x) / TAU * 6 + 0.25, 1) - 0.5) < 0.035 ? -1 : n[1] > 0.8 && x < -4 ? 0.7 : 0) },
    { form: join(ball([0, 15, 12.6], 7.9), egg([0, 11, 12], [7.4, 6, 6.4])), colors: DUCK, base: 2.8, seam: 1.2, paint: (x, y, z) => {
      if (z < 15) return 0;
      const at = eye(x, y);
      if (at !== undefined) return Math.hypot(x - at * 3.4, y - 17.2) < 0.95 ? INKY : { colors: CREAM, by: 3 };
      return 0;
    } },
    { form: join((x, y, z) => egg([0, 12, 19.6], [6.2, 2.3, 4.4])(x, y + Math.abs(x) * 0.14, z), egg([0, 10.4, 19], [4.4, 1.5, 3.4])), colors: CREAM, base: 2.7, seam: 1, paint: (x, y, z) => (Math.abs(y - 10.9 - Math.abs(x) * 0.05) < 0.55 && z > 18 ? -2 : Math.hypot(Math.abs(x) - 1.6, y - 14) < 0.6 ? -2.6 : 0) },
    { form: join(stick([0, 22, 11.4], [0, 27.4, 10.6], 0.9, 0.5), stick([-1.4, 21.8, 11.4], [-4.6, 26, 10.8], 0.9, 0.5), stick([1.4, 21.8, 11.4], [4.6, 26, 10.8], 0.9, 0.5)), colors: IRON, base: 1.6, seam: 0.8 },
    { form: join(egg([0, 9.6, -17.4], [3, 2.6, 3.4]), stick([0, 10, -18], [0, 13.4, -21], 1.7, 0.6)), colors: DUCK, base: 2.8, seam: 1 },
  ].map((part) => ({ ...part, form: both(part.form, side) }));
};

/** Treize : un nuage qui a la forme d'un mouton, ou un mouton qui a la légèreté d'un nuage. */
const FLUFF = ramp('#7f97cc #a6bbe2 #c9d8f0 #e3ecf9 #f5f9ff #ffffff #ffffff');
const thirteen = (frame) => {
  const puffs = [[0, 27, 0, 12], [-11, 26, 2, 9.4], [11.6, 27, 1, 9.6], [-5, 34, 0, 9.2], [7, 34.6, -1, 8.8], [-15, 21.6, 2, 6.6], [17, 23.4, 0, 6.8], [1, 20, 5, 8.6], [-1, 38, -2, 6.4]];
  const soft = (x, y, z) => join(...puffs.map(([px, py, pz, r], i) => ball([px, py + Math.sin((frame / 4) * TAU + i * 1.9) * 0.7, pz], r + Math.sin((frame / 4) * TAU + i * 2.6) * 0.5)))(x, y, z) + valueNoise(x / 3, y / 3 + z / 3, 5) * 0.8;
  const nod = Math.sin((frame / 4) * TAU) * 0.8;
  return [
    { form: soft, colors: FLUFF, base: 2.9, paint: (x, y) => (y - 27) * 0.045 },
    // La tête, un peu plus grise, ses deux oreilles, et un toupet.
    { form: join(egg([-23.4, 25 + nod, 6], [6.2, 6.8, 5.6]), egg([-26.4, 21.8 + nod, 8.4], [4, 3.8, 3.8])), colors: FLUFF, base: 1.7, seam: 1 },
    { form: join(turn(egg([-17.4, 29 + nod, 9], [4.6, 1.9, 2.2]), -0.36, [0, 1], [-17.4, 29 + nod, 9]), turn(egg([-29.6, 30 + nod, 3], [3.8, 1.8, 2]), 0.5, [0, 1], [-29.6, 30 + nod, 3])), colors: FLUFF, base: 2.2, seam: 1 },
    { form: join(ball([-22, 32.4 + nod, 5], 4.4), ball([-18.4, 33 + nod, 3], 3.6)), colors: FLUFF, base: 3.2, seam: 1 },
    // Quatre petites pattes en ouate, et une queue.
    { form: join(...[[-10, 6], [-3, 9], [7, 8], [14, 4]].map(([x, z], i) => egg([x + Math.sin((frame / 4) * TAU + i) * 0.5, 12.6, z], [3.1, 5, 3]))), colors: FLUFF, base: 2, seam: 1 },
    { form: ball([25, 28.6 - nod, 0], 4.2), colors: FLUFF, base: 3, seam: 1 },
  ];
};

/** L'étoile du stand du jour : elle s'allume, une ampoule sur deux. */
const daystar = (frame) => {
  const [cy, cz, R] = [39, 3, 15];
  const bulbs = Array.from({ length: 10 }, (_, i) => { const a = (i / 10) * TAU; const far = i % 2 ? 7.4 : R - 1.4; return [Math.sin(a) * far, cy + Math.cos(a) * far, i % 2]; });
  const times = written('x2', 0, 19.4);
  return [
    { form: join(egg([0, 0, 0], [9.4, 3.4, 7]), cone([0, 2, 0], 2, 5, 3)), colors: IRON, base: 2.4, seam: 1 },
    { form: stick([0, 2, 0], [0, 40, 0], 1.9, 1.6), colors: OAK, base: 2.4, seam: 1, paint: (x, y) => (mod(y + x, 7) < 3 ? { colors: RED, by: 0.6 } : { colors: CREAM, by: 0.2 }) },
    { form: star([0, cy, cz], R, 7.2, 1.6), colors: GOLD, base: 2.5, seam: 1.2, paint: (x, y, z, n) => (n[2] > 0.3 && Math.hypot(x + 3, y - cy - 3) < 2 ? 1.4 : 0) },
    ...bulbs.map(([x, y, odd]) => ({ form: ball([x, y, cz + (odd ? 4 : 2.6)], 1.5), colors: FLAME, base: (frame + odd) % 2 ? 4.8 : 2.2, seam: 0.7 })),
    { form: box([0, 15.4, 3.4], [8.6, 5.4, 1.2], 1), colors: CREAM, base: 2.7, seam: 1.2, paint: (x, y, z, n) => (n[2] < 0.5 ? 0 : times(x, y) ? { colors: RED, by: -0.8 } : Math.abs(x) > 7.4 || Math.abs(y - 15.4) > 4.4 ? { colors: RED, by: 0.2 } : 0.2) },
  ];
};

// ── Le rédacteur en chef, déguisé ───────────────────────────────────────────────
/** Deux petits yeux et un sourire tout droit : les mêmes partout. Les deux derniers luisent, comme ceux des statues. */
const SMILE = [['..#......#..', '............', '............', '.#........#.', '..########..'], ['............', '.###....###.', '............', '.#........#.', '..########..']];
const smile = () => sheet(12, 6, 4, 1, (image, i) => SMILE[i % 2].forEach((row, y) => [...row].forEach((mark, x) => {
  if (mark !== '#') return;
  image.set(x, y, i < 2 ? INKY : '#ffb03a');
  if (i > 1) image.set(x, y + 1, '#e0561f');
})));

// ── À la plage ──────────────────────────────────────────────────────────────────
/** Le petit camion en bois. Dessous, il n'y a rien. */
const truck = () => {
  const wheel = (x, z) => (px, y, pz) => Math.max(Math.hypot(px - x, y - 4.6) - 4.6, Math.abs(pz - z) - 1.5);
  const hubs = [-14, -4.6, 15.4];
  const rim = (x, y) => hubs.some((at) => Math.hypot(x - at, y - 4.6) < 1.9);
  const slats = (x, y, z, n) => (n[1] > 0.7 ? wood(x, y, z) + 0.4 : mod(y, 3.4) < 0.9 ? -1.7 : wood(x, y, z));
  return [
    { form: join(...hubs.flatMap((x) => [wheel(x, 9.4), wheel(x, -8)])), colors: DARK, base: 2.2, seam: 1, paint: (x, y, z, n) => (n[2] > 0.6 && rim(x, y) ? { colors: GOLD, by: 0.4 } : 0) },
    { form: box([0.6, 7, 0], [21.4, 1.5, 7.6], 0.5), colors: DARK, base: 2.8, seam: 1 },
    { form: cut(box([-8, 13.4, 0], [13, 5, 8.6], 0.5), box([-8, 17, 0], [11.6, 6, 7.2])), colors: OAK, base: 3, seam: 1, paint: slats },
    { form: box([-8, 10, 0], [11.8, 1.2, 7.4]), colors: OAK, base: 1.7 },
    // La cabine et le capot, peints en rouge ; la peinture s'écaille aux coins.
    { form: join(box([11, 15.4, 0], [5.4, 7.4, 8], 1.6), box([18.6, 11.4, 0], [3.8, 3.6, 7.6], 1.4)), colors: RED, base: 2.5, seam: 1.2, paint: (x, y, z, n) => {
      if (n[2] > 0.6 && Math.abs(x - 11.4) < 3.2 && Math.abs(y - 18) < 2.6) return { colors: BLUE, by: x + y < 29.6 ? 2 : 0.8 };
      if (n[2] > 0.6 && Math.abs(x - 11.4) < 4.2 && Math.abs(y - 18) < 3.6) return -1.2;
      return valueNoise(x / 2, y / 2 + z / 3, 9) > 0.55 ? { colors: OAK, by: 1 } : 0;
    } },
    { form: ball([22, 11.6, 5], 1.6), colors: GOLD, base: 3.8, seam: 0.8 },
    { form: join(...[[22.4, 7, 6], [26, 3, 8], [29.6, 1.2, 11], [31, 1, 14]].map((at, i, all) => (i ? stick(all[i - 1], at, 0.6) : ball(at, 0.8)))), colors: CREAM, base: 2.6, seam: 0.8 },
  ];
};

/** Une bouteille couchée sur le sable, son bouchon, et un mot roulé dedans. */
const GLASS = ramp('#0f4a44 #1f7366 #3fa38c #72cbb0 #aee8d2 #dcf9ee #ffffff');
const bottle = () => {
  const lean = (one) => turn(one, 0.12, [0, 1], [0, 5, 0]);
  return [
    { form: lean(join(stick([-9, 5.4, 0], [3, 5.4, 0], 5.2), stick([3, 5.4, 0], [8, 5.4, 0], 4.4, 2.2), stick([8, 5.4, 0], [13.4, 5.4, 0], 2.1), (x, y, z) => Math.hypot(Math.hypot(y - 5.4, z) - 2.2, x - 12.8) - 0.9)), colors: GLASS, base: 2.4, paint: (x, y, z, n) => {
      if (n[1] > 0.55 && n[1] < 0.86 && x < 1 && x > -11) return 2.6;
      if (x > -9 && x < 4 && Math.abs(y - 5 - x * 0.12) < 2.5 && n[2] > 0.3) return x > 3 || x < -8 ? { colors: PAPER, by: -0.6 } : Math.abs(x + 2.6) < 1 ? { colors: RED, by: 0.3 } : { colors: PAPER, by: 1.4 };
      return y < 3 ? -0.6 : 0;
    } },
    { form: lean(stick([13.4, 5.4, 0], [16.4, 5.4, 0], 1.9, 2.1)), colors: CORK, base: 3, seam: 0.8, paint: (x, y, z) => (valueNoise(x, y, z) > 0.4 ? -1 : 0) },
  ];
};

/** Le grand coquillage, bien fermé : deux valves côtelées qui s'emboîtent, un liseré mauve au bord. */
const LIPS = ramp('#5a4684 #8a74b4 #b7a3da #d9caf0 #efe4fb #fdf8ff #ffffff');
const shut = () => {
  const wave = (x, z) => Math.cos(Math.atan2(x, z + 19) * 9.4);
  const lip = (x, z) => 12.6 + wave(x, z) * 2.6;
  const whole = (x, y, z) => { const rib = 1 + wave(x, z) * 0.075 * Math.min(1, Math.hypot(x, z + 19) / 24); return (Math.hypot(x / (30 * rib), (y - 14) / (15.4 * (0.4 + rib * 0.6)), z / (18.4 * rib)) - 1) * 13; };
  const growth = (x, y, z) => { const far = Math.hypot(x / 1.5, (y - 14) * 1.1, z + 19); return (mod(far * 0.17, 1) < 0.2 ? -0.8 : 0) + (wave(x, z) < -0.45 ? -1.7 : wave(x, z) > 0.5 ? 0.6 : 0); };
  return [
    { form: both(whole, (x, y, z) => y - lip(x, z) + 0.7), colors: CREAM, base: 2, paint: (x, y, z) => (y > lip(x, z) - 3 ? { colors: LIPS, by: 0.2 } : growth(x, y, z) - (y < 5 ? 0.7 : 0)) },
    { form: both((x, y, z) => whole(x, y, z) - 0.9, (x, y, z) => lip(x, z) + 0.5 - y), colors: CREAM, base: 2.8, seam: 0.6, paint: (x, y, z) => (y < lip(x, z) + 2 ? { colors: LIPS, by: 0.4 } : growth(x, y, z)) },
    { form: join(ball([-19, 3, 13], 2.6), ball([-22.4, 2, 15.4], 1.7), ball([22, 2.4, 12], 2.1)), colors: PINK, base: 2.8, seam: 1 },
  ];
};

/** Un petit carré de pixels qui n'a rien à faire là. */
const NOISE = ['#f8f4ff', '#d4a8e8', '#9060b8', '#382848', '#f0a0b8', '#f8f4ff', '#c8c0d8'];
const glitch = () => sheet(26, 40, 6, 1, (image, i) => {
  const next = random(17 + i * 5);
  const tiles = Array.from({ length: 3 }, () => Array.from({ length: 5 }, () => [Math.floor(next() * 5), Math.floor(next() * NOISE.length), Math.floor(next() * NOISE.length)]));
  const slips = Array.from({ length: 10 }, () => (next() < 0.3 ? Math.round((next() - 0.5) * 5) : 0));
  for (let y = 0; y < 40; y++)
    for (let x = 0; x < 24; x++) {
      if (x < 8 && y < 24) continue;
      const [kind, a, b] = tiles[Math.floor(x / 8)][Math.floor(y / 8)];
      const [u, v] = [x % 8, y % 8];
      const isOn = [u % 2 === v % 2, v % 2 === 0, u % 3 === 0 || v % 4 === 0, (u + v) % 4 < 2, Math.hypot(u - 3.5, v - 3.5) < 2.6][kind];
      image.set(clamp(x + 1 + slips[Math.floor(y / 4)], 0, 25), y, NOISE[isOn ? a : b]);
    }
});

/** Un seau de plage aplati par une grosse pince : plissé en accordéon, l'anse de travers. */
const flattened = (i) => {
  const colors = [BLUE, RED, GREEN][i];
  const dent = (x, z) => Math.sin(Math.atan2(z, x) * 4 + i * 2) * 0.9;
  const side = (y) => 10.8 + y * 0.3 + Math.abs(mod(y + 1.4, 3) - 1.5) * -0.8 + 0.8;
  const around = (x, z) => Math.hypot(x, z * 1.16);
  const lean = (one) => turn(one, [0.12, -0.1, 0.16][i], [0, 1], [0, 0, 0]);
  const shell = (x, y, z) => Math.max((around(x, z) - side(y) - dent(x, z)) * 0.7, y - 8.6 - dent(z, x) * 0.7, -y);
  const hollow = (x, y, z) => Math.max(around(x, z) - 9.6 - dent(x, z), 4 - y);
  return [
    { form: lean(cut(shell, hollow)), colors, base: 2.6, paint: (x, y, z, n) => {
      const [u, v] = [Math.atan2(x, z) * 10, (y - 4.4) * 1.5]; const a = mod((Math.atan2(u, v) / TAU) * 5 + 0.5, 1) - 0.5;
      if (z > 4 && Math.hypot(u, v) < 2.2 + (1 - Math.abs(a) * 2) * 3.6) return { colors: GOLD, by: 0.9 };
      return hollow(x, y, z) < 0.6 ? -1.6 : mod(y + 1.4, 3) < 0.6 ? -0.6 : 0;
    } },
    { form: lean((x, y, z) => Math.hypot(around(x, z) - 11.6 - dent(x, z), y - 8.4 - dent(z, x) * 0.7) - 1.3), colors, base: 3.1, seam: 1 },
    { form: both((x, y, z) => torus([6, 1, 8], 10, 0.85)(x, y, z), (x, y, z) => 8 - z), colors: CREAM, base: 2.8, seam: 0.8 },
  ];
};

// ── À la fête ───────────────────────────────────────────────────────────────────
/** Le zigzag de Kecleon, tout seul en l'air. */
const ZIGZAG = ['.................', '.11.....11.....1.', '1221...1221...12.', '12321.123321.1232', '.12331233.1231233', '..13333....13333.', '...131......131..'];
const zigzag = () => sheet(17, 7, 1, 1, (image) => ZIGZAG.forEach((row, y) => [...row].forEach((mark, x) => { if (mark !== '.') image.set(x, y, ['#7a1c34', '#d83e4a', '#ff8a76'][mark - 1]); })));

// ── En montagne ─────────────────────────────────────────────────────────────────
/** Les pierres du dessus, sans celle du dessous. */
const heap = (list) => list.map(([x, y, rx, ry, rz, seed], i) => ({ form: crag([x, y, 0], [rx, ry * 1.15, rz], seed, 5), colors: i % 2 ? STONE : SLATE, base: 2.4, seam: 1.2, paint: (a, b, c) => grain(a, b, c, 2.4, seed) * 0.9 }));
const stones = () => heap([[0, 3, 8.6, 4.4, 7, 9], [-1.2, 9.6, 6.4, 3.8, 5.6, 4], [0.6, 15, 4.6, 3.2, 4.2, 13], [0, 19.4, 2.8, 2.4, 2.6, 6]]);
/** Celle que l'on ajoute au sommet. */
const pebble = () => heap([[0, 2, 3.4, 2.2, 3, 21]]);

/** Deux petits croissants dans l'herbe : un sabot de chèvre, à gauche ou à droite. */
const HOOF = ['.22.22.', '2112112', '1112111', '111.111', '.11.11.'];
const hoof = () => sheet(9, 6, 2, 1, (image, i) => HOOF.forEach((row, y) => [...row].forEach((mark, x) => { if (mark !== '.') image.set(x + i * 2, y + (y > 0 ? 0 : 0), mark === '1' ? '#2f2430a0' : '#fff6da5a'); })));

// ── Dans la neige ───────────────────────────────────────────────────────────────
/** Une belle moustache de chocolat. */
const MOUSTACHE = ['.11...11.', '122111221', '122222221', '.12...21.'];
const moustache = () => sheet(9, 4, 1, 1, (image) => MOUSTACHE.forEach((row, y) => [...row].forEach((mark, x) => { if (mark !== '.') image.set(x, y, mark === '1' ? '#5a2c1c' : '#8f5230'); })));

// ── Au volcan ───────────────────────────────────────────────────────────────────
/** Un chapeau de feutre vert, avec sa plume : quelqu'un l'a perdu il y a longtemps. */
const hat = () => {
  const brim = (x, y, z) => Math.max((Math.hypot(x / 14.4, z / 10.4) - 1) * 9, Math.abs(y - 2.2 - Math.abs(x) * Math.abs(x) * 0.018) - 1) * 0.8;
  const crown = (x, y, z) => Math.max(egg([0, 4, 0], [8.4, 10.4, 7])(x, y, z), 2 - y) + Math.max(0, 1 - Math.hypot(x / 2.6, (z - 1) / 5)) * Math.max(0, y - 8) * 0.7;
  return [
    { form: brim, colors: GREEN, base: 2.4, paint: (x, y, z) => grain(x, y, z, 2, 5) * 0.7 + (Math.hypot(x / 14.4, z / 10.4) > 0.9 ? 0.7 : 0) },
    { form: crown, colors: GREEN, base: 2.5, seam: 1, paint: (x, y, z) => (y < 6 ? { colors: DARK, by: y > 5 ? 1 : 0.2 } : grain(x, y, z, 2, 3) * 0.7) },
    { form: join(stick([7.4, 5, 3.6], [12.6, 15, 1.4], 1.3, 0.5), egg([10.4, 11, 2.2], [1.7, 4, 1])), colors: CREAM, base: 3, seam: 1, paint: (x, y) => (y > 13 ? { colors: RED, by: 0.4 } : mod(y - x, 2.4) < 0.8 ? -0.9 : 0) },
  ];
};

/** Un gâteau d'anniversaire sur une pierre plate, trois bougies ; à la dernière image, elles sont soufflées. */
const CHOCO = ramp('#2a1218 #4c2420 #743a28 #9a5534 #bf7a48 #dda470 #f6d3a6');
const cake = (frame) => {
  const isLit = frame < 2;
  const drip = (x, z, r) => { const a = Math.atan2(z, x); return Math.hypot(x, z) > r - 1.4 ? 2.4 + Math.abs(Math.sin(a * 4.5)) * 3.2 : 9; };
  const candles = [[-5, 1, BLUE], [0.4, 3.6, PINK], [5.4, 0.4, GREEN]];
  return [
    { form: crag([0, 2.6, 0], [21, 5.4, 16], 12, 6), colors: SLATE, base: 2.2, paint: (x, y, z) => grain(x, y, z, 3, 4) * 0.8 },
    { form: cone([0, 7, 0], 1.6, 17.4, 18), colors: CREAM, base: 3, seam: 1, paint: (x, y, z) => (mod(Math.atan2(z, x) * 7, 1) < 0.3 ? { colors: BLUE, by: 0.6 } : 0) },
    { form: cone([0, 8.4, 0], 10, 14.6, 14.4), colors: CHOCO, base: 2.5, seam: 1, paint: (x, y, z, n) => (n[1] > 0.7 || 18.4 - y < drip(x, z, 14.4) - 1 ? { colors: CREAM, by: n[1] > 0.7 ? 0.4 : 0.9 } : Math.abs(y - 12.4) < 0.7 ? 1.2 : 0) },
    { form: cone([0, 18, 0], 7.4, 9.4, 9.2), colors: PINK, base: 3, seam: 1, paint: (x, y, z, n) => (n[1] > 0.7 || 25.4 - y < drip(x, z, 9.2) - 1.6 ? { colors: CREAM, by: n[1] > 0.7 ? 0.5 : 1 } : 0) },
    { form: join(...Array.from({ length: 9 }, (_, i) => { const a = (i / 9) * TAU + 0.35; return ball([Math.cos(a) * 12, 19.4, Math.sin(a) * 12], 1.7); })), colors: RED, base: 3, seam: 0.8 },
    ...candles.map(([x, z, colors]) => ({ form: stick([x, 25, z], [x, 32.6, z], 1), colors, base: 3.4, seam: 0.8, paint: (px, y) => (mod(y + px, 2.6) < 1 ? { colors: CREAM, by: 0.6 } : 0) })),
    ...candles.flatMap(([x, z], i) => (isLit
      ? [{ form: join(egg([x, 35.4, z], [1.5, 2.2, 1.5]), stick([x, 35, z], [x + ((frame + i) % 2 ? 0.7 : -0.5), 39.6, z], 1.1, 0.2)), colors: FLAME, base: 4.4, seam: 0.5, paint: (px, y) => (y > 37 ? -1 : 0.6) }]
      : [{ form: stick([x, 32.6, z], [x, 34.4, z], 0.5), colors: IRON, base: 1.4, seam: 0.5 }])),
  ];
};

/** Une statue vue de face, de côté, de dos, puis de l'autre côté : elle tourne sur elle-même. */
const spinning = (frame) => {
  const [stone, mouth, ...rocks] = idol();
  return [...(frame === 0 ? [stone, mouth] : facing([stone, mouth], (frame * Math.PI) / 2)), ...rocks];
};

export const LOCALS = [
  { id: 'cook_pot', parts: pot, frames: 6, view: LOW },
  { id: 'smith_anvil', parts: anvil, frames: 2, view: LOW },
  { id: 'fire_breath', parts: breath, frames: 5, flat: true, view: LOW },
  { id: 'shepherd_flute', parts: flute, flat: true, view: LOW },
  { id: 'chalk_arrow', draw: chalk },
  { id: 'duck_ring', parts: duck, frames: 3, view: LOW },
  { id: 'cloud_thirteen', parts: thirteen, frames: 4, flat: true, view: { plunge: 0.3, punch: 0.4, ink: '#7488c0' } },
  { id: 'day_star', parts: daystar, frames: 2, view: LOW },
  { id: 'ditto_face', draw: smile },
  { id: 'ditto_shroom', parts: () => shroom(0, 0, 32, 18, 2, 2), view: TALL },
  { id: 'ditto_pal', parts: () => pal(true), view: TALL },
  { id: 'ditto_idol', parts: () => idol(true), view: TALL },
  { id: 'toy_truck', parts: truck, view: LOW },
  { id: 'message_bottle', parts: bottle, view: LOW },
  { id: 'glitch_block', draw: glitch },
  { id: 'giant_clam_shut', parts: shut, snow: 2, view: LOW },
  { id: 'flat_bucket', parts: flattened, frames: 3, view: LOW },
  { id: 'kecleon_zigzag', draw: zigzag },
  { id: 'cairn_top', parts: stones, flat: true, view: LOW },
  { id: 'cairn_stone', parts: pebble, flat: true, view: LOW },
  { id: 'hoof_print', draw: hoof },
  { id: 'cave_torch_out', parts: () => torch(0, false), view: TALL },
  { id: 'alp_pal_turned', parts: () => mirrored(pal()), view: TALL },
  { id: 'cocoa_moustache', draw: moustache },
  { id: 'volc_brazier_out', parts: () => brazier(0, false), view: TALL },
  { id: 'lost_hat', parts: hat, flat: true, view: LOW },
  { id: 'birthday_cake', parts: cake, frames: 3, view: LOW },
  { id: 'volc_idol_spin', parts: spinning, frames: 4, view: TALL },
];
