import { Raster, clamp, lerp, mix, random, sheet, valueNoise } from './kit.mjs';
import { BARK, LEAF, NEEDLE, ROCK, WOOD, foliage, outline, pixels, ramp, sprinkle } from './art.mjs';
import { beam, boards, shade, stones, STONE, PLANK, BLOOMS } from './build.mjs';

const INK = '#3a1d26';
const cover = (image, x0, y0, x1, y1, paint) => { for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) { const color = paint(x, y); if (color) image.set(x, y, color); } return image; };
const GRASS_INK = '#1d5038';
/** Poteau rond taillé au sommet, un peu plus clair à gauche. */
function post(image, x, y, w, h, seed = 1) {
  cover(image, x, y, x + w, y + h, (px, py) => {
    const u = ((px - x + 0.5) / w) * 2 - 1;
    const t = py - y;
    if (t < 4) { const inside = u * u + ((t - 2) / 2.4) ** 2 <= 1.15; return inside ? WOOD[t < 1 || u < -0.5 ? 6 : 5] : t >= 2 ? WOOD[clamp(4 - Math.round(u * 1.6), 1, 5)] : null; }
    const grain = valueNoise(px / 1.6 + seed * 9, py / 6, seed);
    return WOOD[clamp(Math.round(3.4 - u * 1.5 + (t === 4 ? -1.4 : 0) + grain * 0.9), 1, 5)];
  });
  return image;
}
const rail = (image, x, y, w, h, seed) => cover(image, x, y, x + w, y + h, (px, py) => { const k = py - y; const grain = valueNoise(px / 5 + seed * 7, k * 1.1, seed); return WOOD[k === 0 ? 5 : k === h - 1 ? 1 : clamp(3 + (k === 1 ? 1 : 0) + (grain > 0.4 ? 1 : grain < -0.5 ? -1 : 0), 1, 5)]; });
/** Herbe qui repousse au pied d'un objet. */
export function tuft(image, x, y, colors = LEAF.summer) { return pixels(image, x, y, ['..a....', 'a.ab.a.', 'ab.bcab', '.bccbc.', '.cddcd.'], { a: colors[5], b: colors[4], c: colors[3], d: colors[2] }); }

export function fence({ grass = LEAF.summer, snow = false } = {}) {
  const image = new Raster(32, 34);
  rail(image, 0, 12, 32, 5, 2); rail(image, 0, 21, 32, 5, 5);
  for (let x = 0; x < 32; x++) for (const y of [11, 17, 20, 26]) image.set(x, y, INK);
  const p = new Raster(32, 34);
  post(p, 12, 4, 8, 28, 3);
  outline(p, INK);
  shade(image, 20, 11, 23, 27, 0.4);
  image.blit(p);
  for (const [x, y] of [[15, 14], [15, 23]]) { image.set(x, y, WOOD[1]); image.set(x + 1, y, WOOD[1]); image.set(x, y - 1, WOOD[6]); }
  if (snow) snowOn(image); else { tuft(image, 9, 29, grass); tuft(image, 17, 30, grass); }
  return image;
}
export function fencePost({ grass = LEAF.summer, snow = false } = {}) { const image = new Raster(14, 34); post(image, 2, 3, 10, 29, 4); outline(image, INK); if (snow) snowOn(image); else tuft(image, 3, 29, grass); return image; }
export function fenceSide({ grass = LEAF.summer, snow = false } = {}) {
  const image = new Raster(12, 58);
  cover(image, 4, 0, 8, 40, (x, y) => (x === 4 ? WOOD[5] : x === 7 ? WOOD[1] : WOOD[valueNoise(x, y / 5, 7) > 0.35 ? 4 : 3]));
  for (let y = 0; y < 40; y++) { image.set(3, y, INK); image.set(8, y, INK); }
  const p = new Raster(12, 58); post(p, 2, 27, 8, 29, 6); outline(p, INK); image.blit(p);
  if (snow) snowOn(image); else tuft(image, 2, 53, grass);
  return image;
}
export function gate({ snow = false } = {}) {
  const image = new Raster(100, 44);
  for (let k = 0; k < 4; k++) rail(image, 12, 14 + k * 7, 76, 5, k + 2);
  for (const x of [22, 46, 70]) beam(image, x, 10, 6, 32, WOOD, x);
  for (let i = 0; i < 60; i++) for (let w = 0; w < 4; w++) image.set(18 + i, 38 - Math.round(i * 0.42) + w, WOOD[w === 0 ? 5 : w === 3 ? 1 : 4]);
  outline(image, INK);
  const p = new Raster(100, 44); post(p, 2, 4, 11, 38, 3); post(p, 87, 4, 11, 38, 8); outline(p, INK); image.blit(p);
  cover(image, 46, 22, 54, 28, (x, y) => (x === 46 || x === 53 || y === 22 || y === 27 ? '#2f2438' : '#8f8aa0'));
  if (snow) snowOn(image);
  return image;
}
/** Neige posée sur tout ce qui a le ciel au-dessus de lui. */
export function snowOn(image, thick = 3) {
  const [colors, w, h] = [['#ffffff', '#eef6fd', '#c3d6ee', '#94aed6'], image.width, image.height];
  const top = Array.from({ length: w }, (_, x) => { for (let y = 0; y < h; y++) if (image.opaque(x, y)) return y; return -1; });
  for (let x = 0; x < w; x++) { if (top[x] < 0) continue; const deep = Math.round(thick + valueNoise(x / 3, 4) * 1.5); for (let k = 0; k <= deep; k++) if (image.opaque(x, top[x] + k)) image.set(x, top[x] + k, colors[k === 0 ? 3 : k === deep ? 2 : k > deep - 2 ? 1 : 0]); }
  return image;
}
export function sign() {
  const image = new Raster(38, 44);
  post(image, 15, 8, 8, 35, 3); outline(image, INK);
  const p = new Raster(38, 44);
  cover(p, 2, 6, 36, 26, boards(WOOD, { board: 7, top: 6, seed: 9, base: 4 }));
  outline(p, INK);
  for (const [x, y] of [[5, 9], [32, 9], [5, 22], [32, 22]]) { p.set(x, y, '#5a4a58'); p.set(x, y - 1, '#cfc6d8'); }
  pixels(p, 13, 11, ['.aa...aa.', 'abba.abba', 'abbbbbbba', '.abbbbba.', '..abbba..', '...aba...', '....a....'], { a: '#8a2436', b: '#d8455a' });
  image.blit(p);
  return tuft(image, 11, 39);
}
/** Section de rondin : écorce, aubier, cernes. */
function cut(image, cx, cy, r) { image.ellipse(cx, cy, r, r, (x, y) => { const d = Math.hypot(x + 0.5 - cx, y + 0.5 - cy) / r; return d > 0.82 ? BARK[y < cy ? 3 : 1] : d > 0.68 ? WOOD[6] : Math.round(d * r) % 2 ? WOOD[4] : WOOD[5]; }); return image; }
export function woodpile() {
  const image = new Raster(56, 40);
  for (const [x, y] of [[10, 32], [22, 32], [34, 32], [46, 32], [16, 21], [28, 21], [40, 21], [22, 10], [34, 10]]) { const one = new Raster(56, 40); cut(one, x, y, 6.6); outline(one, INK); image.blit(one); }
  return tuft(tuft(image, 1, 34), 48, 34);
}
export function hayBale() {
  const HAY = ramp('#5b3420 #96601f #c98a28 #e8b23c #f7d25e #fdeb9a');
  const image = new Raster(42, 34);
  cover(image, 2, 3, 40, 14, (x, y) => { const s = Math.round((14 - y) * 0.25); if (x < 2 + s || x >= 40 - s) return null; const n = valueNoise(x / 4, y * 1.7, 5) + valueNoise(x / 1.4, y, 8) * 0.5; return HAY[clamp(Math.round(4.2 + n), 2, 5)]; });
  cover(image, 2, 14, 40, 33, (x, y) => { const n = valueNoise(x / 6, y * 1.5, 2) + valueNoise(x / 1.5, y * 0.9, 9) * 0.6; return HAY[clamp(Math.round(3 + n * 1.2 - (y - 14) / 16), 1, 4)]; });
  for (const x of [12, 28]) for (let y = 3; y < 33; y++) { image.set(x, y, '#a2382f'); image.set(x + 1, y, y < 14 ? '#e0644a' : '#c24a3a'); }
  outline(image, '#5b3420');
  const next = random(4); for (let i = 0; i < 12; i++) { const side = next() < 0.5; const y = 16 + Math.floor(next() * 15); image.set(side ? 0 : 41, y, HAY[3]); }
  return image;
}
export function log() {
  const image = new Raster(52, 28);
  cover(image, 6, 7, 46, 25, (x, y) => { const v = ((y - 16) / 9); if (Math.abs(v) > 1) return null; const n = valueNoise(x / 9, y * 0.9, 3) + valueNoise(x / 3, y / 1.2, 6) * 0.5; return BARK[clamp(Math.round(3 - v * 1.7 + n), 1, 5)]; });
  image.ellipse(6, 16, 4, 9, (x, y) => BARK[1]);
  image.ellipse(45, 16, 5.5, 9, (x, y, u, v) => { const d = Math.hypot(u, v); return d > 0.86 ? BARK[2] : d > 0.7 ? WOOD[6] : Math.floor(d * 5) % 2 ? WOOD[4] : WOOD[5]; });
  image.stroke([20, 9], [19, 5], [15, 2], 2.4, 1.6, BARK[3]);
  outline(image, INK);
  const moss = LEAF.summer; const next = random(8); for (let i = 0; i < 26; i++) { const x = 10 + Math.floor(next() * 26), y = 7 + Math.floor(next() * next() * 9); if (image.opaque(x, y)) pixels(image, x, y, ['ab', 'bc'], { a: moss[5], b: moss[4], c: moss[3] }); }
  return tuft(tuft(image, 0, 22), 36, 23);
}
export function stone({ w = 34, h = 26, lumps = [[13, 15, 11, 10], [23, 17, 9, 8]], seed = 3, moss = true, colors = ROCKS } = {}) {
  const image = new Raster(w, h);
  boulder(image, lumps, colors, seed);
  if (moss) { const next = random(seed); for (let i = 0; i < 12; i++) { const x = 4 + Math.floor(next() * (w - 10)); for (let y = 0; y < h; y++) if (image.opaque(x, y + 1) && !image.opaque(x, y)) { pixels(image, x, y + 2 + Math.floor(next() * 3), ['ab', 'bc'], { a: LEAF.summer[5], b: LEAF.summer[4], c: LEAF.summer[3] }); break; } } tuft(image, 2, h - 6); tuft(image, w - 10, h - 5); }
  return image;
}
export const ROCKS = ramp('#2d2842 #4b4866 #6c6a88 #8f8ea6 #b2b3c0 #d3d6d8 #f0f2ec');
/** Rocher à facettes : chaque bosse a un dessus clair et un flanc sombre, coupés net. */
export function boulder(image, lumps, colors, seed = 1) {
  for (const [cx, cy, rx, ry] of [...lumps].sort((a, b) => a[1] - b[1])) {
    const one = new Raster(image.width, image.height);
    one.fill(cx - rx, cy - ry, cx + rx, cy + ry, (px, py) => { const [u, v] = [(px - cx) / rx, (py - cy) / ry]; const a = Math.atan2(v, u); const edge = 0.94 + Math.sin(a * 5 + seed + cx) * 0.045 + Math.sin(a * 3 + cy) * 0.045; return Math.abs(u) ** 2.5 + Math.abs(v) ** 2.5 <= edge && (v < 0.86); }, (x, y, u, v) => {
      const facet = Math.floor((Math.atan2(v + 0.25, u) + Math.PI) * 1.4 + seed) ;
      const jitter = ((Math.imul(facet + 7, 2654435761) >>> 0) / 4294967296 - 0.5) * 1.1;
      const n = valueNoise(x / 3.2, y / 2.6, seed) * 0.55;
      const topside = v < -0.12 - Math.abs(u) * 0.22 + valueNoise(x / 4, 3, seed) * 0.12;
      return colors[clamp(Math.round((topside ? 5 : 3) - u * 0.9 - v * 1.1 + jitter * (topside ? 0.4 : 0.9) + n), 1, 6)];
    });
    outline(one, colors[0]);
    image.blit(one);
  }
  return image;
}
export function bowl() {
  const image = new Raster(56, 36); const P = ramp('#4c1c34 #8c2a4c #c4446a #ec6f8c #fb9fae #ffd3d6');
  image.ellipse(28, 14, 25, 9.5, (x, y, u, v) => P[v < -0.2 ? 4 : 2]);
  cover(image, 3, 14, 53, 34, (x, y) => { const t = (y - 14) / 20; const half = lerp(25, 19, t); const u = (x + 0.5 - 28) / half; if (Math.abs(u) > 1 || (y > 30 && Math.abs(u) > 0.97 - (y - 30) * 0.04)) return null; return P[clamp(Math.round(3.4 - u * 1.3 - t * 1.4), 1, 4)]; });
  image.ellipse(28, 14, 25, 9.5, (x, y, u, v) => { const d = u * u + v * v; return d > 0.78 ? P[v < 0.1 ? 5 : 4] : P[1]; });
  const K = ramp('#5d3426 #96592f #c98a48 #e9b872 #fbdc9f'); const next = random(3);
  const bits = []; for (let i = 0; i < 46; i++) { const a = next() * 6.28, r = Math.sqrt(next()) * 0.84; bits.push([28 + Math.cos(a) * 20 * r, 12.5 + Math.sin(a) * 6.6 * r - (1 - r) * 4]); }
  for (const [x, y] of bits.sort((a, b) => a[1] - b[1])) pixels(image, Math.round(x) - 2, Math.round(y) - 2, ['.ab.', 'abbc', 'bbcd', '.cd.'], { a: K[4], b: K[3], c: K[2], d: K[1] });
  pixels(image, 23, 20, ['.aa..aa.', 'aaaaaaaa', 'aaaaaaaa', '.aaaaaa.', '..aaaa..', '...aa...'], { a: '#fff1e6' });
  return outline(image, P[0]);
}
export function mushrooms() {
  const image = new Raster(28, 26); const C = ramp('#5a1a2a #a32a36 #d9453f #f07a58 #fbb58c');
  const one = (cx, cy, r, h) => { const m = new Raster(28, 26); cover(m, cx - 2, cy, cx + 2, cy + h, (x, y) => (x === cx + 1 ? '#c9a888' : '#f7ead0')); m.fill(cx - r, cy - r, cx + r, cy + 1, (px, py) => ((px - cx) / r) ** 2 + ((py - cy - 0.5) / (r * 0.95)) ** 2 <= 1 && py < cy + 1, (x, y, u, v) => C[clamp(Math.round(2.6 - u * 1.1 - v * 1.1), 1, 4)]); outline(m, C[0]); for (const [dx, dy] of [[-r * 0.45, -r * 0.45], [r * 0.3, -r * 0.62], [r * 0.4, -1]]) pixels(m, Math.round(cx + dx) - 1, Math.round(cy + dy), ['ab'], { a: '#fff8e8', b: '#f6dcc8' }); image.blit(m); };
  one(9, 12, 7, 11); one(19, 15, 6, 8); one(14, 19, 4, 5);
  return tuft(tuft(image, 1, 21), 18, 21);
}

// ── Fleurs, herbes et plantes d'eau, en plusieurs dessins ────────────────────
const stem = (image, x, y, h, c) => { for (let k = 0; k < h; k++) image.set(x, y - k, k % 3 ? c[2] : c[3]); };
export function flowers({ dry = false } = {}) {
  const G = dry ? LEAF.autumn : LEAF.summer;
  const tulip = (a, b, d) => (image, x, y) => { stem(image, x, y, 7, G); pixels(image, x - 3, y - 4, ['g.....g', 'gg...gg', '.gg.gg.', '..ghg..'], { g: G[3], h: G[2] }); pixels(image, x - 2, y - 12, ['a.a.b', 'aabbb', 'aabbd', 'abbbd', '.bdd.'], { a, b, d }); };
  const daisy = (a, b) => (image, x, y) => { stem(image, x, y, 6, G); pixels(image, x - 3, y - 3, ['gg...gg', '.gg.gg.', '..hhh..'], { g: G[4], h: G[2] }); pixels(image, x - 3, y - 11, ['..aa...', '.aabaa.', 'aayyoaa', '.byyob.', 'aabooaa', '..abb..'], { a, b, y: '#ffd84d', o: '#d98a28' }); };
  const bell = (a, b, d) => (image, x, y) => { stem(image, x, y, 10, G); pixels(image, x - 3, y - 3, ['g.....g', 'gg.g.gg', '.ggggg.', '..hhh..'], { g: G[4], h: G[2] }); for (const [dx, dy] of [[-3, -8], [1, -10], [-2, -12], [1, -6]]) pixels(image, x + dx, y + dy, ['aab', 'abd', '.d.'], { a, b, d }); };
  const sets = [
    [[tulip('#ff8d9c', '#e23d5c', '#9c2148'), 5, 15], [tulip('#ffd9a0', '#f7a33c', '#c4641f'), 12, 17]],
    [[daisy('#ffffff', '#cfd8ee'), 5, 16], [daisy('#ffffff', '#cfd8ee'), 13, 14]],
    [[bell('#a9b9ff', '#5b74e0', '#33409c'), 5, 15], [bell('#cfa7f7', '#9160d8', '#562f96'), 12, 17]],
    [[daisy('#ffe978', '#f0b32c'), 6, 15], [tulip('#fff6d0', '#f7d94a', '#c99526'), 13, 17]],
    [[tulip('#f7b1ff', '#c653cf', '#7a2a8c'), 6, 16], [daisy('#ffc1d6', '#ea6f9d'), 13, 15]],
  ];
  return sheet(18, 19, sets.length, 1, (image, column) => { for (const [draw, x, y] of sets[column]) draw(image, x, y); outline(image, '#1f4a3a'); });
}
/** Hautes herbes : des brins qui montent en éventail. */
export function tallGrass(colors, { frames = 4, width = 22, height = 24, seed = 5, tips = null } = {}) {
  return sheet(width, height, frames, 1, (image, column) => {
    const next = random(seed + column * 31);
    const blades = Array.from({ length: 13 }, (_, i) => ({ x: 3 + (i / 12) * (width - 6) + (next() - 0.5) * 2, h: height * (0.45 + next() * 0.45) * (1 - Math.abs(i / 12 - 0.5) * 0.5), lean: (i / 12 - 0.5) * 7 + (next() - 0.5) * 5, tone: next(), z: next() }));
    for (const { x, h, lean, tone, z } of blades.sort((a, b) => a.z - b.z)) for (let k = 0; k < h; k++) { const t = k / h; const px = x + lean * t * t; const c = clamp(Math.round(lerp(2.3, 5.4, t) + (tone - 0.5) * 1.7), 2, 6); const y = height - 2 - k + Math.round((1 - z) * -1); image.set(px, y, tips && t > 0.8 ? tips[tone > 0.5 ? 0 : 1] : colors[c]); if (t < 0.62) image.set(px + 1, y, colors[Math.max(2, c - 1)]); }
    outline(image, mix(colors[1], colors[2], 0.35));
  });
}
export function reeds(G = LEAF.summer) {
  return sheet(28, 44, 2, 1, (image, column) => {
    const next = random(12 + column);
    for (let i = 0; i < 9; i++) { const x = 5 + i * 2.2 + next() * 1.6; const h = 20 + next() * 16; const lean = (i - 4) * 0.8 + (next() - 0.5) * 3; for (let k = 0; k < h; k++) { const t = k / h; image.set(x + lean * t * t, 42 - k, G[clamp(Math.round(2.6 + t * 3 + (i % 2) * 0.6), 2, 6)]); if (t < 0.6) image.set(x + 1 + lean * t * t, 42 - k, G[3]); } if (i % 3 === 1) cover(image, Math.round(x + lean) - 1, Math.round(42 - h) - 3, Math.round(x + lean) + 2, Math.round(42 - h) + 6, (px, py) => (px === Math.round(x + lean) - 1 ? '#a8683a' : '#7a4428')); }
    outline(image, G[0]);
  });
}
export function lilyPads(G = ramp('#173f3b #1f6b46 #2f8f49 #4cb053 #86d263 #c3ef86'), blooms = true) {
  return sheet(30, 18, 3, 1, (image, column) => {
    const pad = (cx, cy, rx, ry, cutAngle) => image.ellipse(cx, cy, rx, ry, (x, y, u, v) => { const a = Math.atan2(v, u); const d = Math.abs(((a - cutAngle + 9.42) % 6.28) - 3.14); if (Math.hypot(u, v) > 0.16 && d < 0.34) return null; const vein = Math.abs(((a * 7) / 6.28) % 1) < 0.12 || Math.abs(((a * 7) / 6.28) % 1) > 0.9; return G[Math.hypot(u, v) > 0.86 ? (v > 0 ? 2 : 5) : vein ? 2 : v < -0.2 ? 4 : 3]; });
    if (column === 0) { pad(11, 9, 10, 6.5, 0.5); pad(23, 12, 6, 4, 2.4); }
    if (column === 1) { pad(14, 9, 11, 7, 2.6); if (blooms) pixels(image, 12, 2, ['...aa...', '.b.aa.b.', 'abbaabba', '.abyyba.', '..byyb..', '...cc...'], { a: '#ffd3e2', b: '#f58db4', c: '#b8507e', y: '#ffe37a' }); }
    if (column === 2) { pad(8, 7, 7, 4.6, 5.4); pad(20, 11, 8, 5.4, 1.6); }
    outline(image, '#1b4f63');
  });
}
/** Fougères : une rosette de frondes vue d'en haut, celles de devant plus longues. */
export function ferns(colors, { frames = 3, seed = 6 } = {}) {
  return sheet(38, 30, frames, 1, (image, column) => {
    const next = random(seed + column * 17);
    const count = 9;
    const fronds = Array.from({ length: count }, (_, i) => ({ angle: -Math.PI * 0.98 + (i / (count - 1)) * Math.PI * 0.96 + (next() - 0.5) * 0.16, reach: 14 + next() * 4 }));
    fronds.push({ angle: 0.42, reach: 13 }, { angle: Math.PI - 0.42, reach: 13 }, { angle: 1.15, reach: 8 }, { angle: Math.PI - 1.15, reach: 8 });
    for (const { angle, reach } of fronds.sort((a, b) => Math.sin(a.angle) - Math.sin(b.angle))) {
      const [dx, dy] = [Math.cos(angle), Math.sin(angle)];
      for (let k = 0; k <= reach; k += 0.7) {
        const t = k / reach; const [x, y] = [19 + dx * k * 1.05, 20 + dy * k * 0.95 + t * t * 6];
        const wide = Math.sin(Math.min(1, t * 1.25 + 0.14) * Math.PI) * 3.6 + 0.4;
        const lit = 3.3 - dx * 0.7 - dy * 0.9 + t * 0.8;
        for (let w = -Math.round(wide); w <= Math.round(wide); w++) { if (Math.abs(w) > 0 && Math.floor(k) % 2 === 1) continue; image.set(x - dy * w + dx * Math.abs(w) * -0.4, y + dx * w * 0.9, colors[clamp(Math.round(lit + (w === 0 ? 1 : 0) - (dy * w > 0 ? 0 : 0.6)), 2, 6)]); }
      }
    }
    outline(image, mix(colors[1], colors[2], 0.3));
  });
}
