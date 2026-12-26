// L'Escalade : une grande paroi de granit en relief, ses prises, ses corniches, et ce qui pousse dans ses fissures.
import { Raster, clamp, lerp, random, sheet, valueNoise } from './kit.mjs';
import { BARK, LEAF, NEEDLE, outline, pixels, ramp } from './art.mjs';
import { crag } from './alps.mjs';
import { BLUE, CREAM, GREEN, grain, RED, STONE } from './gifts.mjs';
import { ball, both, carve, egg, join, stick } from './solid.mjs';
import { crown } from './trees.mjs';

const GRANITE = ramp('#2a2446 #3f3a62 #56537c #6f6f96 #898bac #a5a9c1 #c4c9d6 #e4e8ea');
const EARTHY = ramp('#3a2028 #5e3830 #80523c #a3704b #c4925f #e0b880 #f5dcac');
const SNOW = ramp('#6f86bd #93aad4 #b9cde8 #d6e4f4 #ecf4fb #ffffff #ffffff');
const [WIDE, TALL] = [384, 256];
const wrap = (a, side) => ((a % side) + side) % side;
const gap = (a, side) => wrap(a + side / 2, side) - side / 2;

/** Un bruit doux qui se répète d'un bord à l'autre. */
const loop = (cols, rows, seed) => {
  const next = random(seed);
  const grid = Array.from({ length: cols * rows }, () => next() * 2 - 1);
  const ease = (t) => t * t * (3 - 2 * t);
  return (x, y) => {
    const [u, v] = [(wrap(x, WIDE) / WIDE) * cols, (wrap(y, TALL) / TALL) * rows];
    const [i, j] = [Math.floor(u), Math.floor(v)];
    const at = (a, b) => grid[(b % rows) * cols + (a % cols)];
    return lerp(lerp(at(i, j), at(i + 1, j), ease(u - i)), lerp(at(i, j + 1), at(i + 1, j + 1), ease(u - i)), ease(v - j));
  };
};

// ── La paroi ─────────────────────────────────────────────────────────────────
/** Le relief de la roche : de hauts piliers qui se chevauchent, taillés en facettes, avec leurs replats. Il se répète sans couture. */
const relief = (() => {
  const next = random(12);
  const blocks = [];
  for (let row = 0; row < 4; row++) for (let i = 0; i < 7; i++) blocks.push({
    name: blocks.length, x: ((i + (row % 2) * 0.5 + 0.15 + next() * 0.7) / 7) * WIDE, y: ((row + 0.2 + next() * 0.6) / 4) * TALL,
    w: 25 + next() * 17, h: 42 + next() * 26, top: 7 + next() * 12, lean: (next() - 0.5) * 0.34, edge: (next() - 0.5) * 16, drop: 0.05 + next() * 0.16, tone: next() * 1.5 - 0.75, turf: next(),
  });
  const [warp, fine, rough] = [loop(12, 9, 5), loop(48, 32, 6), loop(110, 80, 7)];
  const height = new Float32Array(WIDE * TALL);
  /** Pour chaque point : le ton de son bloc, son numéro, et s'il y pousse quelque chose. */
  const [tones, names, turfs] = [0, 1, 2].map(() => new Float32Array(WIDE * TALL));
  for (let y = 0; y < TALL; y++) for (let x = 0; x < WIDE; x++) {
    const [px, py] = [x + warp(x, y) * 7 + fine(x, y) * 1.6, y + warp(x + 90, y + 40) * 8];
    let best = 0;
    const i = y * WIDE + x;
    for (const { x: bx, y: by, w, h, top, lean, edge, drop, tone, turf, name } of blocks) {
      const [dx, dy] = [gap(px - bx, WIDE), gap(py - by, TALL)];
      // Deux pans de part et d'autre d'une arête, un replat en haut, et le bas qui rentre sous lui.
      const pans = top - Math.max(0, dx - edge) * (0.62 + lean) - Math.max(0, edge - dx) * (0.4 - lean) + dy * drop;
      const ends = Math.min((dy + h) * 1.9, (h - dy) * 1.5, (w - Math.abs(dx)) * 2.4);
      const own = Math.min(pans, top + 3, ends);
      if (own > best) [best, tones[i], names[i], turfs[i]] = [own, tone, name, turf];
    }
    height[i] = best + fine(x, y) * 0.8 + rough(x, y) * 0.35;
  }
  const at = (x, y) => wrap(Math.round(y), TALL) * WIDE + wrap(Math.round(x), WIDE);
  /** Distance au bord du replat, s'il avance sur la roche du dessus. */
  const shelf = (x, y) => {
    for (let k = 1; k < 20; k++) if (names[at(x, y - k)] !== names[at(x, y)]) return height[at(x, y - k + 6)] > height[at(x, y - k - 3)] + 0.5 ? k : 99;
    return 99;
  };
  return Object.assign((x, y) => height[at(x, y)], {
    of: (x, y) => [tones[at(x, y)], shelf(x, y), turfs[at(x, y)]],
  });
})();

/** Trois visages de la même paroi : moussue en bas, nue au milieu, enneigée près du sommet. */
const wall = () => sheet(WIDE, TALL, 3, 1, (image, zone) => {
  const [damp, speck] = [loop(9, 7, 31), loop(80, 60, 32)];
  for (let y = 0; y < TALL; y++) for (let x = 0; x < WIDE; x++) {
    const h = relief(x, y);
    const [nx, ny] = [(relief(x - 1, y) - relief(x + 1, y)) / 2, (relief(x, y - 1) - relief(x, y + 1)) / 2];
    // Le soleil vient d'en haut à gauche ; ce qui dépasse fait de l'ombre plus bas.
    let shade = 0;
    for (let k = 2; k < 15; k += 1.5) shade = Math.max(shade, relief(x - k * 0.55, y - k) - h - k * 0.62);
    let deep = 0;
    for (const [dx, dy] of [[4, 0], [-4, 0], [0, 4], [0, -4], [3, 3], [-3, -3]]) deep += Math.max(0, relief(x + dx, y + dy) - h);
    const flat = clamp(-nx * 0.95 - ny, -2.4, 2.4);
    const [tone, top, turf] = relief.of(x, y);
    const light = 3 + flat * 1.5 + tone + (h - 9) * 0.05 - clamp(shade * 0.4, 0, 1.9) - Math.min(1.5, deep * 0.07) + speck(x, y) * 0.25;
    // Sur le replat de certains blocs, l'herbe s'installe et déborde ; plus haut, c'est la neige.
    const reach = (damp(x, y) + 1) * 5 + 2 + Math.abs(speck(x * 1.4, 3)) * 7;
    const share = [0.66, 0.2, 0.95][zone];
    if (turf < share && top < reach && shade < 2.4) {
      const by = 1.1 + clamp(1 - top / reach, 0, 1) * 1.3 - (top > reach - 1.6 ? 1.1 : 0) - clamp(shade * 0.35, 0, 1.6) + speck(x, y) * 0.5;
      image.set(x, y, zone === 2 ? SNOW[clamp(Math.round(by + 2.2), 0, 5)] : GREEN[clamp(Math.round(by + 1.6), 0, 5)]);
      continue;
    }
    image.set(x, y, GRANITE[clamp(Math.round(light), 0, 7)]);
  }
});

/** L'ombre d'un objet accroché : elle glisse vers le bas et la droite de la paroi. */
const cast = (image, reach = 10, alpha = 0.5) => {
  const solid = Array.from({ length: image.width * image.height }, (_, i) => image.opaque(i % image.width, Math.floor(i / image.width)));
  for (let y = 0; y < image.height; y++) for (let x = 0; x < image.width; x++) {
    if (solid[y * image.width + x]) continue;
    for (let k = 1; k <= reach; k++) {
      const [a, b] = [Math.round(x - k * 0.6), y - k];
      if (a < 0 || b < 0 || !solid[b * image.width + a]) continue;
      image.set(x, y, [23, 17, 48, Math.round(255 * alpha)]);
      break;
    }
  }
  return image;
};

// ── Les prises ───────────────────────────────────────────────────────────────
const lichen = (x, y, z) => grain(x, y, z, 3, 7) * 0.9 + grain(x, y, z, 1.4, 3) * 0.35;
/** Une marche de pierre : son dessus couvert d'herbe ou de neige, qui déborde un peu. */
const step = (seed, wide, cover) => {
  const top = (x, z) => 13 + valueNoise(x / 5, z / 5, seed) * 1.1;
  const rock = both(crag([0, 6, 0], [wide, 13, 12], seed, 9), (x, y, z) => (y - top(x, z)) * 0.8);
  const hem = (x) => 9.6 + Math.sin(x * 0.9 + seed) * 1.3 + valueNoise(x / 2, seed, 4) * 1.4;
  return [{
    form: rock, colors: STONE, base: 2.8,
    paint: (x, y, z, n) => (n[1] > 0.55 || y > hem(x) ? { colors: cover === 'snow' ? SNOW : GREEN, by: (cover === 'snow' ? 0.6 : 0.1) + grain(x, y, z, 2, 3) * 0.8 } : lichen(x, y, z)),
  }];
};
const tufts = (list) => ({ form: join(...list.flatMap(([x, z]) => [-1.6, 0, 1.6].map((d, i) => stick([x + d * 0.5, 12, z], [x + d * 1.6, 16 + (i === 1 ? 2 : 0), z], 0.9, 0.4)))), colors: GREEN, base: 3, seam: 1 });
const petals = (list) => list.map(([x, y, z, colors]) => ({ form: ball([x, y, z], 1.7), colors, base: 3, seam: 0.8 }));
const HOLDS = [
  () => [...step(6, 20, 'grass'), tufts([[-9, 4], [10, 2]])],
  () => [...step(15, 21, 'grass'), tufts([[11, 3]]), ...petals([[-12, 15, 4, RED], [-8, 14.6, 7, CREAM]])],
  () => [...step(22, 19, 'grass'), tufts([[-10, 2]]), ...petals([[10, 15, 4, BLUE]])],
  () => step(9, 20, 'snow'),
  () => step(27, 20, 'snow'),
  // Une motte de terre fendue, d'où pendent des racines.
  () => [
    { form: both(crag([0, 6, 0], [20, 12, 12], 11, 7), (x, y) => y - 12.4), colors: EARTHY, base: 2.6, paint: (x, y, z) => (Math.abs(Math.sin(x * 0.42 + Math.sin(y * 0.6 + z * 0.3) * 0.9)) < 0.13 ? -2.2 : grain(x, y, z, 2.2, 3) * 1.1) },
    { form: join(...[[-9, 6, -2], [-2, 9, 1], [6, 7, 3], [11, 4, 0]].map(([x, z, d]) => stick([x, 3, z], [x + d, -6, z - 2], 1.1, 0.5))), colors: EARTHY, base: 3.6, seam: 0.8 },
  ],
  // Un gros champignon qui sort de la roche.
  () => [
    { form: join(stick([0, -1, -7], [0, 5, 0], 5, 4.4)), colors: CREAM, base: 2.4, paint: (x) => (Math.floor(x + 40) % 3 === 0 ? -0.7 : 0) },
    { form: both(egg([0, 5, 0], [19, 11, 14]), (x, y) => 4.6 - y), colors: RED, base: 2.6, seam: 1.2, paint: (x, y, z) => ([[-9, 2, 3.6], [3, 7, 3.2], [9, -3, 3.4], [-2, -6, 3], [14, 6, 2.4], [-14, 7, 2.2]].some(([a, b, r]) => Math.hypot(x - a, z - b) < r) ? { colors: CREAM, by: 1 } : 0) },
  ],
];
const [HOLD_W, HOLD_H] = [56, 46];
/** Chaque prise, puis la même cerclée de lumière : celles que l'on peut atteindre. */
const holds = () => sheet(HOLD_W, HOLD_H, HOLDS.length * 2, 1, (image, cell) => {
  const drawn = carve(HOLD_W, HOLD_H, HOLDS[cell % HOLDS.length](), { cx: 26, foot: 27, plunge: 0.62 });
  if (cell < HOLDS.length) return image.blit(cast(drawn));
  const isRim = (x, y, r) => !drawn.opaque(x, y) && [[r, 0], [-r, 0], [0, r], [0, -r], [1, 1], [-1, 1], [1, -1], [-1, -1]].some(([a, b]) => drawn.opaque(x + a, y + b));
  for (let y = 0; y < HOLD_H; y++) for (let x = 0; x < HOLD_W; x++) if (isRim(x, y, 1)) image.set(x, y, '#fffbe0'); else if (isRim(x, y, 2)) image.set(x, y, '#ffe066');
  return image;
});

// ── Les corniches ────────────────────────────────────────────────────────────
/** Une longue corniche qui barre toute la paroi : son herbe, son nez de rochers, et l'ombre qu'elle jette dessous. */
const [LEDGE_H, LIP] = [92, 40];
const ledge = () => sheet(WIDE, LEDGE_H, 2, 1, (image, isSnowy) => {
  const next = random(8);
  const rocks = Array.from({ length: 13 }, (_, i) => ({ x: ((i + 0.2 + next() * 0.6) / 13) * WIDE, w: 19 + next() * 12, h: 17 + next() * 11, light: next() * 0.9 - 0.4, edge: next() * 0.6 - 0.3 }));
  const [wave, fine] = [loop(16, 4, 51), loop(70, 60, 52)];
  const back = (x) => 6 + wave(x, 0) * 3;
  const lip = (x) => LIP + wave(x, 90) * 2.4;
  const [turf, colors] = [isSnowy ? SNOW : GREEN, STONE];
  for (let x = 0; x < WIDE; x++) {
    const near = rocks.map((rock) => ({ rock, d: gap(x - rock.x, WIDE) })).sort((a, b) => Math.abs(a.d) / a.rock.w - Math.abs(b.d) / b.rock.w);
    const [{ rock, d }, other] = near;
    const seam = Math.abs(other.d) / other.rock.w - Math.abs(d) / rock.w;
    const foot = lip(x) + rock.h * (1 - (d / rock.w) ** 2 * 0.55) + fine(x, 7) * 1.4;
    const hem = lip(x) + 3 + Math.abs(fine(x * 1.7, 30)) * 5;
    for (let y = 0; y < LEDGE_H; y++) {
      if (y < back(x)) continue;
      if (y < lip(x)) {
        const k = (y - back(x)) / (lip(x) - back(x));
        const tone = 3.5 + k * 0.8 + wave(x * 2, y * 5) * 0.6 + fine(x, y) * 0.55 - (k < 0.14 ? 1.5 : 0);
        image.set(x, y, turf[clamp(Math.round(tone), 0, 5)]);
      } else if (y < hem) image.set(x, y, turf[clamp(Math.round(4.6 - (y - lip(x)) * 0.42 + fine(x, y) * 0.5), 0, 5)]);
      else if (y < foot) {
        const v = (y - lip(x)) / rock.h;
        const u = d / rock.w;
        const tone = 4 + rock.light - v * 2.1 - (u > rock.edge ? 0.9 : -0.2) - (seam < 0.1 ? 2.2 : seam < 0.2 ? 0.7 : 0) + fine(x, y) * 0.6 - (y < hem + 2 ? 1 : 0);
        image.set(x, y, y > foot - 1.2 ? colors[0] : colors[clamp(Math.round(tone), 0, 6)]);
      } else if (y < foot + 17) image.set(x, y, [23, 17, 48, Math.round(140 * (1 - ((y - foot) / 17) ** 2))]);
    }
  }
  // Des brins dressés contre la paroi, et quelques fleurs.
  for (let i = 0; i < 64; i++) {
    const x = Math.floor(next() * WIDE);
    const y = i < 30 ? Math.round(back(x)) - 1 : Math.round(lerp(back(x) + 5, lip(x) - 5, next()));
    if (isSnowy) { if (i % 3 === 0) pixels(image, x, y, ['.a.', 'a.a'], { a: '#a9bfe0' }); }
    else pixels(image, x, y - 2, i % 5 === 4 && i >= 30 ? ['.p.', 'pyp', '.p.'] : ['.a.', 'ab.', '.b.'], { a: '#a5d65f', b: '#3f9144', p: ['#ffffff', '#f9a8c8', '#8fb4ff'][i % 3], y: '#ffd84a' });
  }
});

// ── Ce qui pousse dans les fissures ──────────────────────────────────────────
const PLANTS = [
  // Un rideau de lierre.
  (image) => { for (const [x, y] of [[14, 22], [30, 40], [44, 26]]) image.stroke([28, 8], [x, y * 0.6], [x, y + 14], 1, 0.8, LEAF.summer[1]); crown(image, [[28, 10, 20, 8], [15, 20, 9, 8], [42, 21, 9, 8], [30, 27, 8, 9], [14, 33, 6, 7], [31, 43, 6, 9], [44, 34, 5, 7]], LEAF.summer, 4, { gap: 3.2, gain: 1.05 }); },
  // Un petit pin tordu, qui s'avance au-dessus du vide.
  (image) => {
    image.stroke([6, 52], [22, 54], [32, 34], 4, 2.6, (x, y, u) => BARK[clamp(Math.round(2.8 - u * 1.5), 0, 4)]);
    image.stroke([28, 44], [40, 42], [46, 36], 2.2, 1.4, (x, y, u) => BARK[clamp(Math.round(2.6 - u * 1.4), 0, 4)]);
    crown(image, [[46, 32, 11, 5], [22, 28, 13, 6], [36, 19, 14, 7], [28, 10, 10, 6]], NEEDLE.summer, 7, { gap: 2.9, gain: 1.15 });
  },
  // Une touffe et ses gentianes.
  (image) => { crown(image, [[28, 30, 17, 9], [17, 36, 10, 7], [40, 36, 10, 7], [28, 41, 11, 7]], LEAF.spring, 9, { gap: 3 }); for (const [x, y] of [[17, 31], [27, 25], [38, 32], [29, 36], [44, 37]]) pixels(image, x - 2, y - 2, ['.a.a.', 'aabaa', '.bcb.', 'aabaa', '.a.a.'], { a: '#6f94f6', b: '#3452cf', c: '#ffffff' }); },
  // Des rhododendrons nains.
  (image) => { crown(image, [[28, 26, 15, 9], [16, 33, 10, 8], [41, 34, 11, 8], [28, 40, 13, 7]], LEAF.summer, 13, { gap: 3 }); for (const [x, y] of [[20, 24], [30, 21], [38, 28], [14, 32], [26, 32], [44, 35], [33, 40], [20, 39]]) pixels(image, x - 2, y - 2, ['.ab.', 'abaa', 'caac', '.cc.'], { a: '#f573b6', b: '#ffe0ee', c: '#b02a78' }); },
  // Des glaçons et un bourrelet de neige.
  (image) => {
    for (const [x, tall, r] of [[12, 14, 2.6], [19, 24, 3.4], [27, 18, 2.8], [35, 28, 3.6], [43, 16, 2.6]]) for (let k = 0; k < tall; k++) { const w = r * (1 - k / tall); for (let d = -Math.round(w); d <= Math.round(w); d++) image.set(x + d, 18 + k, d < 0 ? '#e8fbff' : d === 0 ? '#bfe6fa' : '#8cc0ea'); }
    crown(image, [[28, 15, 21, 7], [14, 17, 9, 6], [43, 17, 9, 6]], SNOW, 5, { gap: 3.4 });
  },
];
const plants = () => sheet(60, 66, PLANTS.length, 1, (image, i) => { const one = new Raster(60, 66); PLANTS[i](one); outline(one, i === 4 ? '#4d6698' : LEAF.summer[0]); image.blit(cast(one, 9, 0.45)); });

/** La cascade le long de la paroi : des filets qui tombent, son écume, et la roche mouillée qui la borde. */
const fall = () => sheet(56, 64, 6, 1, (image, frame) => {
  const strand = (x, y, long, seed) => { const next = random(seed + x * 17); const phase = next() * 64; return ((wrap(y - (frame / 6) * 64 + phase, 64 / long) * long) / 64); };
  for (let y = 0; y < 64; y++) {
    const [left, right] = [7 + Math.sin((y / 64) * Math.PI * 2) * 2.4, 48 + Math.sin((y / 64) * Math.PI * 4 + 1) * 2];
    for (let x = 0; x < 56; x++) {
      if (x < left - 4 || x > right + 4) continue;
      if (x < left || x > right) { image.set(x, y, [16, 22, 52, 150]); continue; }
      const edge = Math.min(x - left, right - x);
      const [a, b] = [strand(Math.floor(x / 2), y, 1, 3), strand(Math.floor(x / 3) + 40, y, 2, 9)];
      const light = a * 0.7 + b * 0.5;
      image.set(x, y, edge < 1.5 ? (a > 0.4 ? '#ffffff' : '#c9ecfb') : light > 0.95 ? '#ffffff' : light > 0.72 ? '#c4ebfb' : light > 0.42 ? '#8ccdf0' : light > 0.2 ? '#5fa9e2' : '#4289cf');
    }
  }
});

/** Des bancs de nuages, pour la brume. */
const clouds = () => sheet(196, 54, 2, 1, (image, kind) => {
  const next = random(kind + 3);
  const puffs = Array.from({ length: 11 }, (_, i) => [22 + i * 14.6 + next() * 5, 33 - Math.sin((i / 10) * Math.PI) * 9 + next() * 7, 14 + next() * 8]);
  for (let y = 0; y < 54; y++) for (let x = 0; x < 196; x++) {
    const inside = Math.max(...puffs.map(([a, b, r]) => 1 - Math.hypot(x - a, (y - b) * 1.25) / r));
    if (inside <= 0 || y > 47 + valueNoise(x / 9, 2, 4) * 3) continue;
    const top = Math.max(...puffs.map(([a, b, r]) => (Math.hypot(x - a, (y - b) * 1.25) < r ? (b - y) / r : -1)));
    image.set(x, y, top > 0.32 ? '#ffffff' : top > -0.12 ? '#eef3fb' : '#d3deef');
  }
});

export const CLIMB = { climb_wall: wall, climb_holds: holds, climb_ledge: ledge, climb_plants: plants, climb_fall: fall, climb_clouds: clouds };
