// Les chemins du ranch : des morceaux qui se raccordent. Chaque pierre a son relief, le motif court d'une case à l'autre, et le bord n'est dessiné que là où le chemin s'arrête.
import { TAU, clamp, sheet, valueNoise } from './kit.mjs';
import { hash } from './build.mjs';
import { ramp } from './art.mjs';
import { CREAM, DARK, GOLD, GREEN, OAK, PINK } from './gifts.mjs';

/** Une case, la marge où déborder, et la longueur au bout de laquelle le motif recommence. */
const [CELL, PAD, SPAN] = [32, 4, 64];
const FRAME = CELL + PAD * 2;
const [N, E, S, W] = [1, 2, 4, 8];
const FLAGSTONE = ramp('#3a3344 #5d5668 #827c8b #a6a0a6 #c6c0bd #e0dad0 #f6f1e4');
const SLATEY = ramp('#2f3148 #4d5470 #6f7993 #929db2 #b4bfcc #d3dbe0 #f1f5f3');
const WARM = ramp('#43303a #6b4f52 #94746a #b99a84 #d5bb9f #eadac0 #fbf3e0');
const BRICK = ramp('#3f1622 #6f2530 #9a3a38 #bd5340 #d8744f #eda072 #fbcfa2');
const BRICK_PALE = ramp('#47202a #7d3a38 #a95a48 #cb7c5c #e09c74 #f2c09a #fde2c4');
const MULCH = ramp('#26141a #3f2424 #5b352c #774a36 #956445 #b28259 #cda475');
const DUST = ramp('#6b4a37 #91694a #b58c60 #cfab7b #e3c698 #f2deb8 #fbf0d6');
const BLOSSOM = ramp('#8f3a68 #c4608f #ea8db0 #f9b4cb #ffd0dd #ffe6ec #ffffff');
const LILAC = ramp('#5a4488 #8468b4 #ab90d6 #cab4ec #e2d4f8 #f3ebff #ffffff');
const FROST = ['#9db6dc', '#cfe0f2', '#eef6fd', '#ffffff'];
const SHADE = '#2a1b3659';

const at = (n, make) => Array.from({ length: n }, (_, i) => make(i));
const wrap = (v) => ((v % SPAN) + SPAN) % SPAN;
const tone = (colors, light) => colors[clamp(Math.round(light), 0, colors.length - 1)];
/** Un bruit qui se raccorde à lui-même au bout du motif. */
const seamless = (x, y, size, seed) => {
  const [u, v] = [wrap(x) / SPAN, wrap(y) / SPAN];
  const mix = (a, b, t) => a + (b - a) * t;
  const one = (i, j) => valueNoise((u + i) * (SPAN / size), (v + j) * (SPAN / size), seed);
  return mix(mix(one(0, 0), one(-1, 0), u), mix(one(0, -1), one(-1, -1), u), v);
};

/** Une pierre, un galet, une rondelle : `shape(angle)` son contour, `thick` ce qu'elle dépasse du sol, `face` ce qui est peint dessus. */
const piece = ({ x, y, rx, ry, thick = 2, colors, base = 3.8, dome = 0, shape = () => 1, face = null, rim = colors, crisp = 1 }) => ({ x, y, rx, ry, thick, colors, base, dome, shape, face, rim, crisp });
const reachOf = ({ x, y, rx, ry, thick }) => ({ left: x - rx, right: x + rx, top: y - ry - thick, bottom: y + ry });
const inside = (one, x, y) => {
  const [u, v] = [(x - one.x) / one.rx, (y - one.y) / one.ry];
  return Math.hypot(u, v) / one.shape(Math.atan2(v, u));
};

function lay(put, one, isSnowy) {
  const { x, y, rx, ry, thick, colors, rim, base, dome } = one;
  const box = [Math.floor(x - rx - 2), Math.ceil(x + rx + 3), Math.floor(y - ry - thick - 2), Math.ceil(y + ry + 3)];
  const each = (draw) => { for (let py = box[2]; py <= box[3]; py++) for (let px = box[0]; px <= box[1]; px++) draw(px, py, px + 0.5, py + 0.5); };
  each((px, py, u, v) => { if (inside(one, u - 1.4, v - 1.4) < 1 && inside(one, u, v) >= 1) put(px, py, SHADE); });
  // La tranche, puis le dessus, posé plus haut.
  each((px, py, u, v) => {
    if (at(thick + 1, (k) => inside(one, u, v + k)).every((k) => k >= 1)) return;
    if (inside(one, u, v + thick) >= 1) { put(px, py, inside(one, u, v + 1) >= 1 || inside(one, u + 1, v) >= 1 || inside(one, u - 1, v) >= 1 ? rim[one.crisp < 1 ? 1 : 0] : tone(rim, 1.3 - (u - x) / rx * 0.5)); return; }
    const [a, b] = [(u - x) / rx, (v + thick - y) / ry];
    const k = inside(one, u, v + thick);
    const edge = [[0, -1], [-1, 0], [1, 0], [0, 1]].map(([dx, dy]) => inside(one, u + dx, v + thick + dy) >= 1);
    const slope = -(a * 0.62 + b * 0.78);
    const own = one.face?.(a, b, k, u, v) ?? 0;
    const paint = typeof own === 'object' ? { colors, by: 0, ...own } : { colors, by: own };
    let light = base + paint.by + slope * (dome || 0.5) + (k > 0.72 ? slope * 1.1 * one.crisp : 0);
    if (edge[0] || edge[1]) light = Math.max(light, base + 1.1 * one.crisp);
    if (edge[2] || edge[3]) light = Math.min(light, base - 1.3 * one.crisp);
    if (isSnowy && (k > 0.6 ? -b * 0.7 - a * 0.3 : -0.4) + valueNoise(u / 3, v / 3, 8) * 0.55 > 0.3) { put(px, py, edge[0] || edge[1] ? FROST[3] : FROST[2]); return; }
    put(px, py, tone(paint.colors, light));
  });
}

/** Place des morceaux au hasard, toujours le même, sans qu'ils se touchent ; aucun ne passe par le coin d'une case. */
function scatter(seed, sizes, gap, make) {
  const all = [];
  sizes.forEach(([radius, count, own], rank) => {
    let left = count;
    for (let t = 0; t < 900 && left > 0; t++) {
      const cell = own ? (count - left) % 4 : -1;
      const r = radius * (0.92 + hash(t, seed, rank + 40) * 0.16);
      const room = own ? r + 1 : 0;
      const spot = (axis) => (own ? (axis ? cell >> 1 : cell % 2) * CELL + room + hash(t, seed + axis, rank) * (CELL - room * 2) : hash(t, seed + axis, rank) * SPAN);
      const one = make({ x: spot(0), y: spot(1), r, i: all.length, rank });
      const box = reachOf(one);
      const crosses = (from, to) => Math.floor((from - 0.4) / CELL) !== Math.floor((to + 0.4) / CELL);
      if (crosses(box.left, box.right) && crosses(box.top, box.bottom)) continue;
      if (own && (crosses(box.left, box.right) || crosses(box.top, box.bottom))) continue;
      const far = (d) => { const k = Math.abs(d) % SPAN; return Math.min(k, SPAN - k); };
      if (all.some((other) => Math.hypot(far(other.x - one.x), far(other.y - one.y) / 0.84) < other.rx + one.rx + gap)) continue;
      all.push(one);
      left--;
    }
  });
  return all;
}

/** Ce qui entoure un point de la case : jusqu'où va le chemin, coins arrondis. Positif dedans, infini quand tous les voisins sont là. */
const depthOf = (mask, round) => (x, y) => {
  const [n, e, s, w] = [mask & N ? Infinity : y, mask & E ? Infinity : CELL - x, mask & S ? Infinity : CELL - y, mask & W ? Infinity : x];
  const [across, along] = [Math.min(e, w), Math.min(n, s)];
  return across < round && along < round ? round - Math.hypot(round - across, round - along) : Math.min(across, along);
};

/** Un chemin : `ground` ce qui est sous les morceaux, `pieces` les morceaux, `curb` la bordure, `over` ce qui se pose dessus. */
function pave({ ground = null, pieces = [], curb = null, over = null, round = 9 }, isSnowy) {
  const tile = (image, frame) => {
    const variant = frame >> 4;
    const [cx, cy] = [(variant % 2) * CELL, (variant >> 1) * CELL];
    // Le dernier rang n'a que des coins rentrants, posés par-dessus les cases pleines.
    const isCorner = variant === 4;
    const mask = isCorner ? 15 : frame & 15;
    // Côté voisin, un seul point déborde : aucun filet d'herbe entre deux cases, quel que soit le zoom.
    const isMine = (x, y) => (mask & W ? x >= -1 : true) && (mask & E ? x <= CELL : true) && (mask & N ? y >= -1 : true) && (mask & S ? y <= CELL : true);
    const put = (x, y, color) => { if (isMine(x, y)) image.set(x + PAD, y + PAD, color); };
    const depth = depthOf(mask, round);
    if (isCorner) {
      const corner = frame & 15;
      if (curb && corner < 4) for (const one of curb.corner([[CELL, 0], [CELL, CELL], [0, CELL], [0, 0]][corner])) lay((x, y, color) => (x >= 0 && y >= 0 && x < CELL && y < CELL ? image.set(x + PAD, y + PAD, color) : 0), one, isSnowy);
      return;
    }
    if (ground) for (let y = -PAD; y < CELL + PAD; y++) for (let x = -PAD; x < CELL + PAD; x++) {
      const color = ground(cx + x, cy + y, depth(x + 0.5, y + 0.5), isSnowy);
      if (color) put(x, y, color);
    }
    const fits = (box) => (mask & W || box.left >= 0) && (mask & E || box.right <= CELL) && (mask & N || box.top >= -1) && (mask & S || box.bottom <= CELL + 1);
    const laid = [];
    for (const one of pieces) for (const dx of [-SPAN, 0, SPAN]) for (const dy of [-SPAN, 0, SPAN]) {
      const moved = { ...one, x: one.x + dx - cx, y: one.y + dy - cy, seat: one };
      const box = reachOf(moved);
      if (box.right < -2 || box.left > CELL + 2 || box.bottom < -2 || box.top > CELL + 2 || !fits(box)) continue;
      if (curb && [[box.left, moved.y], [box.right, moved.y], [moved.x, box.top], [moved.x, box.bottom]].some(([x, y]) => depth(x, y) < curb.wide)) continue;
      laid.push(moved);
    }
    if (curb) laid.push(...curb.sides(mask, cx, cy));
    for (const one of laid.sort((a, b) => a.y - b.y)) lay(put, one, isSnowy);
    over?.(put, { mask, cx, cy, depth, isSnowy, laid });
  };
  return sheet(FRAME, FRAME, 68, 1, tile);
}

/** Une touffe d'herbe ou de mousse, qui pousse dans un joint. */
function tuft(put, x, y, i, isSnowy) {
  if (isSnowy) { for (const [dx, dy, c] of [[-1, 0, 1], [0, 0, 2], [1, 0, 1], [0, -1, 3], [-1, 1, 0], [1, 1, 0]]) put(x + dx, y + dy, FROST[c]); return; }
  put(x - 1, y + 1, SHADE); put(x, y + 1, GREEN[1]); put(x + 1, y + 1, GREEN[1]); put(x + 2, y + 1, SHADE);
  for (const [dx, dy, c] of [[-1, 0, 3], [0, 0, 2], [1, 0, 3], [-2, -1, 4], [0, -1, 4], [2, -1, 3], [0, -2, 5]]) put(x + dx, y + dy, GREEN[c]);
  if (i % 3 === 0) { put(x + 1, y - 3, i % 2 ? CREAM[5] : GOLD[4]); put(x, y - 3, i % 2 ? CREAM[4] : GOLD[5]); put(x + 1, y - 2, GREEN[3]); }
}

// ── Pas japonais : de grandes dalles posées dans l'herbe ─────────────────────
/** Le calepinage : une pierre par case d'un damier de travers, chacune décalée ; `gap` est la moitié d'un joint. */
const [LOT, GAP] = [64 / 5, 1.15];
const seedOf = (gx, gy) => {
  const [kx, ky] = [((gx % 5) + 5) % 5, ((gy % 5) + 5) % 5];
  return { x: (gx + 0.5 + (hash(kx, ky, 31) - 0.5) * 0.62 + (ky % 2 ? 0.18 : -0.18)) * LOT, y: (gy + 0.5 + (hash(kx, ky, 32) - 0.5) * 0.56) * LOT, id: kx + ky * 5 };
};
const stoneAt = (x, y, depth, cx, cy) => {
  const around = [];
  const [gx, gy] = [Math.floor(x / LOT), Math.floor(y / LOT)];
  for (let j = -2; j <= 2; j++) for (let i = -2; i <= 2; i++) { const seed = seedOf(gx + i, gy + j); around.push({ ...seed, d: (x - seed.x) ** 2 + (y - seed.y) ** 2 }); }
  around.sort((a, b) => a.d - b.d);
  const [own, ...others] = around;
  // Une pierre dont le cœur est hors du chemin n'est pas posée : le bord reste irrégulier.
  if (depth(own.x - cx, own.y - cy) < 1.5) return null;
  // Les angles s'usent : plusieurs voisins proches rongent la pierre ensemble.
  const away = others.slice(0, 6).map((other) => (other.d - own.d) / (2 * Math.hypot(other.x - own.x, other.y - own.y)));
  away.push(depth(x - cx, y - cy) + 0.8);
  const near = -Math.log(away.reduce((sum, d) => sum + Math.exp(-Math.min(d, 40) * 1.1), 0)) / 1.1;
  return near > GAP ? { ...own, near: near - GAP } : null;
};
function paveStones(put, { cx, cy, depth, isSnowy }) {
  const THICK = 2;
  const seen = new Map();
  const at = (x, y) => { const key = x * 1000 + y; if (!seen.has(key)) seen.set(key, stoneAt(cx + x + 0.5, cy + y + 0.5, depth, cx, cy)); return seen.get(key); };
  const same = (x, y, own) => at(x, y)?.id === own.id;
  for (let y = -PAD; y < CELL + PAD; y++) for (let x = -PAD; x < CELL + PAD; x++) {
    const top = at(x, y + THICK);
    if (top) {
      const { id, near } = top;
      const [px, py] = [wrap(cx + x), wrap(cy + y)];
      const colors = [FLAGSTONE, WARM, FLAGSTONE, SLATEY, FLAGSTONE, WARM][Math.floor(hash(id, 1, 33) * 6)];
      const [u, v] = [cx + x + 0.5 - top.x, cy + y + THICK + 0.5 - top.y];
      const lean = hash(id, 2, 33) * TAU;
      const line = u * Math.sin(lean) - v * Math.cos(lean) + seamless(px, py, 5, 14) * 2.4 + 1;
      const isCracked = hash(id, 3, 33) > 0.5 && u * Math.cos(lean) + v * Math.sin(lean) > -1;
      const grit = hash(px, py, 34);
      let light = 3.75 + (hash(id, 4, 33) - 0.5) * 0.7 + seamless(px, py, 4, 15) * 0.8 - (u + v) * 0.035 + (grit > 0.95 ? 0.8 : grit < 0.05 ? -0.8 : 0);
      if (isCracked && Math.abs(line) < 0.5) light -= 1.5;
      else if (isCracked && line >= 0.5 && line < 1.4) light += 0.6;
      const isLit = !same(x, y + THICK - 1, top) || !same(x - 1, y + THICK, top);
      const isDim = !same(x, y + THICK + 1, top) || !same(x + 1, y + THICK, top);
      if (isLit) light = Math.max(light, 4.9); else if (isDim) light = Math.min(light, 2.8);
      if (isSnowy && (isLit || seamless(px, py, 8, 16) > 0.2)) put(x, y, FROST[isLit ? 3 : 2]);
      else if (hash(id, 5, 33) > 0.45 && near < 2.6 && !isLit && seamless(px, py, 5, 17) > 0.16) put(x, y, GREEN[seamless(px, py, 3, 18) > 0 ? 4 : 3]);
      else put(x, y, tone(colors, light));
      continue;
    }
    const face = at(x, y + 1) ?? at(x, y);
    if (face) { put(x, y, [FLAGSTONE, WARM, FLAGSTONE, SLATEY, FLAGSTONE, WARM][Math.floor(hash(face.id, 1, 33) * 6)][at(x, y + 1) ? 1 : 0]); continue; }
    if (at(x - 1, y - 1) || at(x, y - 1) || at(x - 1, y)) put(x, y, SHADE);
  }
  for (let i = 0; i < 26; i++) {
    const [x, y] = [Math.floor(2 + hash(i + cx, 41, cy) * 28), Math.floor(4 + hash(i + cy, cx + 7, 41) * 26)];
    if (!at(x, y) && !at(x, y + 1) && depth(x, y) > 1) tuft(put, x, y, i, isSnowy);
  }
}
const slabs = { over: paveStones, round: 9 };

// ── Rondins : des rondelles calées dans l'écorce broyée ──────────────────────
const slice = ({ x, y, r, i }) => {
  const [a, split] = [hash(i, 2, 7) * TAU, hash(i, 4, 8) * TAU];
  const [ox, oy] = [(hash(i, 6, 9) - 0.5) * 0.24, (hash(i, 8, 9) - 0.5) * 0.24];
  return piece({
    x, y, rx: r, ry: r * 0.84, thick: r > 5 ? 3 : 2, colors: OAK, rim: DARK, base: 4.2 + (i % 3) * 0.3,
    shape: (t) => 0.96 + 0.04 * Math.cos(t * 3 + a) + 0.02 * Math.cos(t * 8 + a),
    face: (u, v, k) => {
      const rough = 1 - 1.7 / r;
      if (k > rough) return { colors: DARK, by: -1.2 };
      if (k > rough - 1.1 / r) return 1;
      const far = Math.hypot(u - ox, v - oy);
      const turn = Math.atan2(v - oy, u - ox);
      if (far < 1.2 / r) return -2;
      const slip = Math.abs(((turn - split + Math.PI * 3) % TAU) - Math.PI);
      if (r > 5 && slip * far * r < 0.55 && far < 0.75) return -2.3;
      return Math.floor((far * r + valueNoise(u * 2, v * 2, i) * 0.6) / 1.5) % 2 ? -0.75 : 0.35;
    },
  });
};
/** Des copeaux dans tous les sens, chacun avec son bord clair et son ombre. */
const chips = (x, y, depth, isSnowy) => {
  const ragged = depth + seamless(x, y, 4, 3) * 1.8 - 1.4;
  if (ragged < 0) return null;
  let [best, next, id] = [99, 99, 0];
  const size = 4;
  for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) {
    const [gx, gy] = [Math.floor(x / size) + i, Math.floor(y / size) + j];
    const [kx, ky] = [wrap(gx * size) / size, wrap(gy * size) / size];
    const lean = hash(kx, ky, 3) * Math.PI;
    const [dx, dy] = [x + 0.5 - (gx + 0.2 + hash(kx, ky, 1) * 0.6) * size, y + 0.5 - (gy + 0.2 + hash(kx, ky, 2) * 0.6) * size];
    const d = Math.hypot((dx * Math.cos(lean) + dy * Math.sin(lean)) * 0.62, (dy * Math.cos(lean) - dx * Math.sin(lean)) * 1.5);
    if (d < best) [best, next, id] = [d, best, kx * 31 + ky + (dx * 0.5 + dy < -0.6 ? 0.5 : 0)];
    else if (d < next) next = d;
  }
  const own = Math.floor(id);
  if (isSnowy && seamless(x, y, 7, 12) > 0.12) return FROST[seamless(x, y, 4, 2) > 0.1 ? 3 : 2];
  if (ragged < 1) return MULCH[1];
  if (next - best < 0.42) return MULCH[1];
  return tone(MULCH, 2.5 + hash(own, 5, 5) * 1.7 + (id % 1 ? 0.8 : 0));
};
const logs = { ground: chips, pieces: scatter(17, [[9, 4, true], [6.6, 4, true], [6.8, 6], [4.6, 12], [3, 12]], 1.2, slice), round: 10 };

// ── Briques : posées en damier, deux par deux, jamais tout à fait pareilles ──
const WEAVE = at(16, (i) => [i % 4, i >> 2]).flatMap(([i, j]) => at(2, (k) => {
  const isUpright = (i + j) % 2 === 1;
  const seed = i * 8 + j * 32 + k;
  const [w, h] = isUpright ? [8, 16] : [16, 8];
  const [x, y] = [i * 16 + (isUpright ? k * 8 : 0) + w / 2, j * 16 + (isUpright ? 0 : k * 8) + h / 2];
  const colors = hash(seed, 3, 4) > 0.74 ? BRICK_PALE : BRICK;
  const chip = hash(seed, 4, 4) > 0.62 ? hash(seed, 5, 4) * 4 : -9;
  const [rx, ry] = [w / 2 - 0.5, h / 2 - 0.5];
  return {
    ...piece({
      x, y: y + 0.5, rx, ry: ry - 0.5, thick: 1, colors, crisp: 0.6, base: 3.1 + hash(seed, 6, 4) * 1.1,
      // Un rectangle aux coins usés.
      shape: (t) => { const [c, s] = [Math.abs(Math.cos(t)), Math.abs(Math.sin(t))]; return (c ** 9 + s ** 9) ** (-1 / 9) * (Math.abs(t - chip + 2) < 0.16 ? 0.86 : 1); },
      face: (u, v, k, px, py) => {
        const grit = hash(Math.floor(px + i * 16), Math.floor(py + j * 16), 7);
        return valueNoise(px / 4 + seed, py / 3, 5) * 0.6 + (grit > 0.92 ? 1 : grit < 0.08 ? -1 : 0);
      },
    }),
  };
}));
const sanded = (x, y, depth, isSnowy) => {
  if (depth + seamless(x, y, 3, 6) * 0.9 < -0.2) return null;
  if (isSnowy && seamless(x, y, 6, 4) > -0.1) return FROST[2];
  if (!isSnowy && seamless(x, y, 8, 21) > 0.22) return GREEN[hash(wrap(x), wrap(y), 2) > 0.5 ? 2 : 3];
  return tone(DUST, 1.6 + hash(wrap(x), wrap(y), 9) * 1.4);
};
const bricks = { ground: sanded, pieces: WEAVE, round: 3 };

// ── Gravier : de petits cailloux tassés, tenus par des galets ────────────────
const KINDS = [DUST, WARM, DUST, FLAGSTONE, SLATEY, DUST];
const gravelly = (x, y, depth, isSnowy) => {
  if (depth < 2) return null;
  let [best, next, id, lift] = [99, 99, 0, 0];
  const size = 4;
  for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) {
    const [gx, gy] = [Math.floor(x / size) + i, Math.floor(y / size) + j];
    const [kx, ky] = [wrap(gx * size) / size, wrap(gy * size) / size];
    const [dx, dy] = [x + 0.5 - (gx + 0.12 + hash(kx, ky, 11) * 0.76) * size, y + 0.5 - (gy + 0.12 + hash(kx, ky, 12) * 0.76) * size];
    const d = Math.hypot(dx, dy * 1.16) - hash(kx, ky, 13) * 0.7;
    if (d < best) [best, next, id, lift] = [d, best, kx * 16 + ky, -(dx * 0.55 + dy * 0.75)];
    else if (d < next) next = d;
  }
  if (isSnowy && seamless(x, y, 8, 12) > 0.05) return FROST[seamless(x, y, 4, 2) > 0 ? 3 : 2];
  const colors = KINDS[Math.floor(hash(id, 1, 14) * KINDS.length)];
  if (next - best < 0.55) return DUST[1];
  return tone(colors, 3.7 + (hash(id, 2, 14) - 0.5) * 1.1 + lift * 0.95);
};
const cobble = (x, y, i, scale = 1) => piece({
  x, y, rx: (3.8 + hash(i, 1, 15) * 0.5) * scale, ry: (3.2 + hash(i, 2, 15) * 0.4) * scale, thick: 2, dome: 1.5, colors: [FLAGSTONE, SLATEY, FLAGSTONE, WARM][Math.floor(hash(i, 3, 15) * 4)], base: 3.7,
  shape: (t) => 0.96 + 0.05 * Math.cos(t * 3 + i),
  face: (u, v, k, px, py) => valueNoise(px / 2, py / 2, i) * 0.5,
});
const EDGE = 2.6;
const curb = {
  wide: 5,
  sides: (mask, cx, cy) => at(4, (i) => 4 + i * 8).flatMap((p, i) => {
    const line = (key, flag, x, y) => (mask & flag ? [] : [cobble(x, y, key + ((cx + cy * 3) >> 5) * 9 + i)]);
    const isEnd = (flag, k) => i === k && !(mask & flag);
    return [
      ...(isEnd(W, 0) || isEnd(E, 3) ? [] : line(3, N, p, EDGE + 1)), ...(isEnd(W, 0) || isEnd(E, 3) ? [] : line(71, S, p, CELL - EDGE)),
      ...(isEnd(N, 0) || isEnd(S, 3) ? [] : line(131, W, EDGE, p + 1)), ...(isEnd(N, 0) || isEnd(S, 3) ? [] : line(191, E, CELL - EDGE, p + 1)),
      ...(i < 1 ? [[N | W, 5, 5.6], [N | E, 27, 5.6], [S | E, 27, 27.4], [S | W, 5, 27.4]].flatMap(([flags, x, y], k) => (mask & flags ? [] : [cobble(x, y, 251 + k * 5 + cx, 1.05)])) : []),
    ];
  }),
  corner: ([x, y]) => [cobble(x ? CELL - EDGE : EDGE, y ? CELL - EDGE : EDGE + 1, 303 + x + y * 2)],
};
const pebbles = scatter(23, [[2.7, 9]], 6, ({ x, y, r, i }) => piece({ x, y, rx: r, ry: r * 0.8, thick: 1, dome: 1.4, colors: [SLATEY, WARM, FLAGSTONE][i % 3], base: 4.1 }));
const gravel = { ground: gravelly, pieces: pebbles, curb, round: 8 };

// ── Pétales : un tapis tombé de l'arbre, plus épais au milieu ────────────────
const PETAL = [
  [[0, 0, 1], [1, 0, 1], [0, 1, 1], [1, 1, 0], [2, 1, 0], [1, 2, -1], [2, 2, -1]],
  [[2, 0, 1], [1, 0, 1], [0, 1, 1], [1, 1, 0], [2, 1, 0], [0, 2, 0], [1, 2, -1]],
  [[0, 0, 1], [1, 0, 1], [2, 0, 0], [0, 1, 0], [1, 1, 0], [2, 1, -1], [3, 1, -1]],
  [[1, 0, 1], [0, 1, 1], [1, 1, 0], [0, 2, 0], [1, 2, -1], [1, 3, -1]],
];
const BLOOM = [[0, -2], [2, -1], [1, 1], [-1, 1], [-2, -1]];
function petalled(put, { mask, cx, cy, depth, isSnowy }) {
  const drop = (i, x, y, isTop) => {
    const colors = [BLOSSOM, BLOSSOM, BLOSSOM, BLOSSOM, LILAC, CREAM][Math.floor(hash(i, 3, 17) * 6)];
    const shape = PETAL[Math.floor(hash(i, 4, 17) * 4)];
    if (isTop) for (const [dx, dy] of shape) put(x + dx + 1, y + dy + 1, '#7a2f5c80');
    for (const [dx, dy, by] of shape) put(x + dx, y + dy, tone(colors, (isTop ? 3.9 + hash(i, 6, 17) * 0.7 : 2.3) + by * 0.95));
  };
  // Le motif entier est semé, puis chaque case en garde sa part : rien ne se coupe entre deux voisines.
  const sow = (count, seed, fall) => {
    for (let i = 0; i < count; i++) for (const dx of [-SPAN, 0, SPAN]) for (const dy of [-SPAN, 0, SPAN]) {
      const [x, y] = [Math.floor(hash(i, seed, 1) * SPAN) + dx - cx, Math.floor(hash(i, seed, 2) * SPAN) + dy - cy];
      if (x < -4 || y < -4 || x > CELL + 3 || y > CELL + 3) continue;
      const far = depth(clamp(x + 1, mask & W ? -4 : 0, mask & E ? CELL + 4 : CELL), clamp(y + 1, mask & N ? -4 : 0, mask & S ? CELL + 4 : CELL));
      if (far > hash(i, seed, 3) * fall && x > (mask & W ? -9 : -2) && y > (mask & N ? -9 : -2)) drop(i + seed, x, y, seed > 60);
    }
  };
  sow(420, 50, 9);
  sow(270, 70, 10);
  for (const [i, x, y] of [[0, 9, 11], [1, 22, 20]]) {
    const turn = ((cx + cy * 2) >> 5) + i;
    const [bx, by] = [x + (turn % 3) * 2 - 2, y + ((turn * 5) % 7) - 3];
    const colors = turn % 3 === 2 ? LILAC : BLOSSOM;
    for (let dy = -2; dy <= 3; dy++) for (let dx = -2; dx <= 3; dx++) if (BLOOM.some(([u, v]) => Math.hypot(dx - u, dy - v) < 1.5)) put(bx + dx + 1, by + dy + 1, '#7a2f5c77');
    for (const [k, [u, v]] of BLOOM.entries()) for (const [dx, dy, l] of [[0, 0, 5], [-1, 0, 5], [0, -1, 6], [1, 0, 4], [0, 1, 3]]) put(bx + u + dx, by + v + dy, tone(colors, l - (k === 2 || k === 3 ? 1 : 0)));
    put(bx, by, GOLD[4]); put(bx, by - 1, GOLD[5]); put(bx - 1, by, GOLD[3]); put(bx, by + 1, colors[1]);
  }
  if (isSnowy) for (let i = 0; i < 16; i++) { const [x, y] = [Math.floor(3 + hash(i, cx, 5) * 25), Math.floor(3 + hash(i, cy, 6) * 25)]; tuft(put, x, y, 1, true); }
}
const petals = { over: petalled, round: 12 };

const WAYS = { path_slabs: slabs, path_logs: logs, path_bricks: bricks, path_gravel: gravel, path_petals: petals };
export const PAVING = Object.fromEntries(Object.entries(WAYS).map(([id, way]) => [id, () => pave(way, false)]));
export const PAVING_SNOW = Object.fromEntries(Object.entries(WAYS).map(([id, way]) => [`${id}_winter`, () => pave(way, true)]));
