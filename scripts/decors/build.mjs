import { Raster, clamp, lerp, mix, random, rgba, valueNoise } from './kit.mjs';
import { BARK, DIRT, LEAF, ROCK, WOOD, foliage, outline, pixels, ramp, sprinkle } from './art.mjs';

const hash = (a, b = 0, c = 0) => { let h = Math.imul(a + 101, 374761393) ^ Math.imul(b + 57, 668265263) ^ Math.imul(c + 13, 1442695041); h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
export const SLATE = ramp('#1f2148 #2f3a72 #435a9e #5f80c0 #86a9da #b7d3f0 #e2f0fb');
export const BRICK = ramp('#3a1526 #6b2030 #98323a #c14d3f #dd7349 #f0a062 #fbcf94');
export const THATCH = ramp('#3b2027 #6a3b2a #96592d #bd7d38 #dba24c #f0c670 #fce5a4');
export const PLASTER = ramp('#7a5347 #b98d68 #d9b888 #ecd2a4 #f6e4c0 #fdf3dc');
export const PLANK = ramp('#3b1f27 #663629 #8a4f2d #a96a37 #c48847 #dba75f #efc98a');
export const STONE = ramp('#332f45 #56526a #7a7789 #9b9aa5 #bbbbbf #d9d8d2');
const INK = '#3a1d26';

/** Remplit une forme : `paint(x, y)` donne la couleur, ou rien. */
const cover = (image, x0, y0, x1, y1, paint) => { for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) { const color = paint(x, y); if (color) image.set(x, y, color); } return image; };
const inPolygon = (points) => (px, py) => { let hit = false; for (let i = 0, j = points.length - 1; i < points.length; j = i++) { const [xi, yi] = points[i], [xj, yj] = points[j]; if (yi > py + 0.5 !== yj > py + 0.5 && px + 0.5 < ((xj - xi) * (py + 0.5 - yi)) / (yj - yi) + xi) hit = !hit; } return hit; };

/** Planches horizontales, avec leurs joints et leur grain. */
export const boards = (colors, { board = 7, top = 0, seed = 1, base = 3 } = {}) => (x, y) => {
  const n = Math.floor((y - top) / board);
  const k = (y - top) - n * board;
  const joint = Math.floor((x + hash(n, seed) * 40) / 38);
  if (k === board - 1) return colors[1];
  if (Math.floor((x - 1 + hash(n, seed) * 40) / 38) !== joint) return colors[1];
  const own = hash(n, joint, seed) - 0.5;
  const grain = valueNoise(x / 7 + n * 13, k * 0.8 + n * 5, seed) + valueNoise(x / 2.5, k + n * 9, seed + 3) * 0.35;
  return colors[clamp(base + (k === 0 ? 1 : 0) + (own > 0.28 ? 1 : own < -0.32 ? -1 : 0) + (grain > 0.62 ? 1 : grain < -0.6 ? -1 : 0), 1, colors.length - 1)];
};

/** Bardeaux en écailles, plus clairs vers le faîte. */
export const shingles = (colors, { top, bottom, row = 7, wide = 9, seed = 2, base = 3 } = {}) => (x, y) => {
  const r = Math.floor((y - top) / row);
  const k = (y - top) - r * row;
  const shifted = x + (r % 2) * Math.round(wide / 2) + Math.floor(hash(r, seed) * 3) + wide * 40;
  const i = Math.floor(shifted / wide);
  const u = shifted - i * wide;
  const own = hash(i, r, seed);
  const tone = base + (own > 0.78 ? 1 : own < 0.2 ? -1 : 0) + (y < lerp(top, bottom, 0.3) ? 0.5 : y > lerp(top, bottom, 0.82) ? -0.5 : 0);
  if (k === 0) return colors[1];
  if (u === 0) return colors[clamp(Math.round(tone) - 2, 0, 6)];
  if (k === row - 1 && (u === 1 || u === wide - 1)) return colors[1];
  if (k === 1) return colors[clamp(Math.round(tone) - 1, 1, 6)];
  if (u === 1 || (k === 2 && u < wide * 0.55)) return colors[clamp(Math.round(tone) + 1, 1, 6)];
  if (k === row - 1) return colors[clamp(Math.round(tone) - 1, 1, 6)];
  return colors[clamp(Math.round(tone), 1, 6)];
};

/** Moellons irréguliers. */
export const stones = (colors, { top, row = 7, seed = 4 } = {}) => {
  const lines = new Map();
  const line = (r) => { if (!lines.has(r)) { const starts = []; let x = -40; let n = 0; while (x < 420) { starts.push(x); x += 7 + Math.floor(hash(r, n++, seed) * 8); } lines.set(r, starts); } return lines.get(r); };
  return (x, y) => {
    const r = Math.floor((y - top) / row);
    const k = (y - top) - r * row;
    const starts = line(r);
    let i = starts.findIndex((s) => s > x) - 1;
    const [a, b] = [starts[i], starts[i + 1]];
    const [u, v] = [((x - a + 0.5) / (b - a)) * 2 - 1, ((k + 0.5) / row) * 2 - 1];
    if (Math.abs(u) ** 4 + Math.abs(v) ** 4 > 0.92) return colors[0];
    const light = 3 - v * 1.1 - u * 0.6 + (hash(i, r, seed) - 0.5) * 1.6;
    return colors[clamp(Math.round(light), 1, colors.length - 1)];
  };
};

const frame = (image, x, y, w, h, color = INK) => { for (let i = 0; i < w; i++) { image.set(x + i, y, color); image.set(x + i, y + h - 1, color); } for (let i = 0; i < h; i++) { image.set(x, y + i, color); image.set(x + w - 1, y + i, color); } return image; };

/** Poutre pleine, éclairée en haut à gauche. */
export function beam(image, x, y, w, h, colors = WOOD, seed = 1) {
  const flat = w >= h;
  cover(image, x, y, x + w, y + h, (px, py) => {
    const [along, across, size] = flat ? [px, py - y, h] : [py, px - x, w];
    if (across === 0) return colors[5];
    if (across === size - 1) return colors[1];
    const grain = valueNoise(along / 6 + seed * 7, across * 1.3 + seed, seed);
    return colors[clamp(3 + (across < size * 0.4 ? 1 : 0) + (grain > 0.45 ? 1 : grain < -0.45 ? -1 : 0), 1, 5)];
  });
  return image;
}

/** Fenêtre à petits carreaux : cadre de bois, lumière chaude ou reflet de ciel. */
export function windowPane(image, x, y, w, h, { lit = true, box = null, shutters = null, leaf = LEAF.summer } = {}) {
  const glass = lit ? ramp('#c9743a #f0a64a #fccf66 #ffe99a #fff8d8') : ramp('#2f5b86 #4a86b0 #74b2d2 #a9dcec #e3f7fb');
  if (shutters) for (const side of [-1, 1]) {
    const sx = side < 0 ? x - 8 : x + w;
    cover(image, sx, y, sx + 8, y + h, (px, py) => (px === sx || px === sx + 7 || py === y || py === y + h - 1 ? INK : (py - y) % 4 === 0 ? shutters[1] : (py - y) % 4 === 1 ? shutters[4] : shutters[3]));
  }
  cover(image, x, y, x + w, y + h, () => WOOD[1]);
  frame(image, x, y, w, h);
  cover(image, x + 1, y + 1, x + w - 1, y + h - 1, (px, py) => (px === x + 1 || py === y + 1 ? WOOD[5] : px >= x + w - 3 || py >= y + h - 3 ? WOOD[2] : WOOD[4]));
  const [gx, gy, gw, gh] = [x + 3, y + 3, w - 6, h - 6];
  cover(image, gx, gy, gx + gw, gy + gh, (px, py) => {
    const d = (px - gx) + (py - gy) * 0.9;
    const t = (py - gy) / gh;
    if (lit) return glass[clamp(Math.round(3.3 - t * 2 + (Math.abs(d - gw * 0.8) < 2 ? 1 : 0)), 0, 4)];
    return glass[Math.abs(d - gw * 0.7) < 2.2 || Math.abs(d - gw * 1.15) < 1.2 ? 4 : clamp(Math.round(2.6 - t * 1.8), 0, 4)];
  });
  cover(image, gx + Math.floor(gw / 2) - 1, gy, gx + Math.floor(gw / 2) + 1, gy + gh, (px) => (px === gx + Math.floor(gw / 2) - 1 ? WOOD[4] : WOOD[1]));
  cover(image, gx, gy + Math.floor(gh / 2) - 1, gx + gw, gy + Math.floor(gh / 2) + 1, (px, py) => (py === gy + Math.floor(gh / 2) - 1 ? WOOD[4] : WOOD[1]));
  for (let i = 0; i < gw; i++) image.set(gx + i, gy, mix(image.get(gx + i, gy), '#3a1d26', 0.45));
  // Appui.
  beam(image, x - 2, y + h - 2, w + 4, 4, WOOD, 3);
  frame(image, x - 3, y + h - 3, w + 6, 6);
  if (box) {
    const by = y + h + 1;
    foliage(image, [[x + 3, by - 1, 4, 4], [x + w / 2, by - 2, 6, 4], [x + w - 3, by - 1, 4, 4]], leaf, x + y, { gap: 2.6 });
    const next = random(x * 7 + y);
    for (let i = 0; i < 9; i++) { const px = x + Math.round(next() * w); const py = by - 5 + Math.round(next() * 6); const tint = box[Math.floor(next() * box.length)]; pixels(image, px, py, ['ab', 'bc'], { a: tint[0], b: tint[1], c: tint[2] }); }
    beam(image, x - 2, by + 3, w + 4, 6, WOOD, 5);
    frame(image, x - 3, by + 2, w + 6, 8);
  }
  return image;
}
export const BLOOMS = [['#ff9db0', '#e8446a', '#a32250'], ['#fff3c4', '#ffd24a', '#dd8f2a'], ['#ffffff', '#ead8f7', '#b18ad8']];

/** Porte cintrée à lattes verticales. */
export function archDoor(image, x, y, w, h, colors = PLANK, { lit = true } = {}) {
  const cx = x + w / 2;
  const r = w / 2;
  const inside = (px, py, grow = 0) => { const [dx, dy] = [px + 0.5 - cx, py + 0.5 - (y + r)]; return px + 0.5 > x - grow && px + 0.5 < x + w + grow && py < y + h && (dy >= 0 || dx * dx + dy * dy <= (r + grow) ** 2); };
  cover(image, x - 5, y - 5, x + w + 5, y + h, (px, py) => {
    if (inside(px, py) || !inside(px, py, 4.4)) return null;
    if (!inside(px, py, 3.4)) return STONE[0];
    const angle = Math.atan2(py - (y + r), px - cx);
    const n = py > y + r ? Math.floor((py - y) / 6) : Math.floor(angle * 5);
    const next = py > y + r ? Math.floor((py - 1 - y) / 6) : Math.floor(Math.atan2(py - (y + r), px + 1 - cx) * 5);
    return n !== next ? STONE[1] : STONE[clamp(3 + Math.round((hash(n, 5) - 0.4) * 2) + (px < cx ? 1 : 0), 2, 5)];
  });
  cover(image, x, y, x + w, y + h, (px, py) => {
    if (!inside(px, py)) return null;
    if (!inside(px - 1, py) || !inside(px + 1, py) || !inside(px, py - 1)) return INK;
    const n = Math.floor((px - x) / 5);
    const u = (px - x) % 5;
    const grain = valueNoise(px / 2 + n * 9, py / 7, 4);
    return colors[u === 0 ? 1 : clamp(3 + (u === 1 ? 1 : 0) + (grain > 0.5 ? 1 : grain < -0.5 ? -1 : 0), 1, 5)];
  });
  // Pentures et poignée.
  for (const hy of [y + r + 1, y + h - 8]) cover(image, x + 1, hy, x + w - 1, hy + 3, (px, py) => ((px - x) % 6 === 3 && py === hy + 1 ? '#b9b4c4' : py === hy + 2 ? '#241a2c' : '#4b4358'));
  if (lit) { const [gx, gy] = [Math.round(cx - 3), Math.round(y + 5)]; cover(image, gx, gy, gx + 6, gy + 5, (px, py) => (px === gx || py === gy || px === gx + 5 || py === gy + 4 ? WOOD[1] : '#ffd873')); }
  pixels(image, x + w - 6, y + Math.round(h * 0.62), ['yo', 'oo'], { y: '#ffe48a', o: '#c98a2b' });
  return image;
}

/** Petite lanterne murale. */
export const wallLamp = (image, x, y) => pixels(image, x, y, ['..k..', '.kkk.', 'kywyk', 'kyyok', 'kyook', '.kkk.', '..k..'], { k: '#2f1f2c', y: '#ffd765', w: '#fff6cf', o: '#f29a3c' });

/** Ombre portée : assombrit ce qui est déjà peint. */
export const shade = (image, x0, y0, x1, y1, strength = 0.35, test = () => true) => cover(image, x0, y0, x1, y1, (x, y) => (image.opaque(x, y) && test(x, y) ? mix(image.get(x, y), '#2a1636', strength).map((c, i) => (i === 3 ? image.get(x, y)[3] : c)) : null));

/** Pan de toit vu de face : faîtage, bardeaux, planche de rive et son ombre. */
export function slope(image, [[x0, y0], [x1], [x3, y1], [x2]], colors, { seed = 2, row = 7, fascia = 5 } = {}) {
  const shape = inPolygon([[x0, y0], [x1, y0], [x2, y1], [x3, y1]]);
  const tile = shingles(colors, { top: y0 + 4, bottom: y1, row, seed });
  const [left, right] = [Math.min(x0, x3), Math.max(x1, x2)];
  cover(image, left - 1, y0, right + 1, y1, (x, y) => {
    if (!shape(x, y)) return null;
    const t = (y - y0) / (y1 - y0);
    const [edgeL, edgeR] = [lerp(x0, x3, t), lerp(x1, x2, t)];
    if (x < edgeL + 4 || x >= edgeR - 4) { const d = x < edgeL + 4 ? x - edgeL : edgeR - x; return d < 1.4 ? WOOD[1] : WOOD[x < edgeL + 4 ? 5 : 3]; }
    return tile(x, y);
  });
  // Faîtage.
  cover(image, x0 - 1, y0 - 2, x1 + 1, y0 + 4, (x, y) => { const k = y - y0 + 2; const n = Math.floor((x - x0) / 10); const u = (x - x0) - n * 10; return k === 0 || k === 5 ? colors[0] : u === 0 ? colors[1] : colors[k === 1 ? 6 : k === 2 ? 5 : k === 3 ? 4 : 3]; });
  beam(image, x3 - 1, y1 - 1, x2 - x3 + 2, fascia, WOOD, 7);
  frame(image, x3 - 2, y1 - 2, x2 - x3 + 4, fascia + 2);
  return image;
}

/** Pignon de face : mur triangulaire sous deux rives de bois, avec l'épaisseur du toit derrière. */
export function gable(image, cx, top, half, base, wall, roof, { thick = 9 } = {}) {
  const h = base - top;
  const edge = (x) => top + (Math.abs(x + 0.5 - cx) / half) * h;
  cover(image, Math.floor(cx - half) - 8, top - 8, Math.ceil(cx + half) + 8, base + 7, (x, y) => {
    const d = (y - edge(x)) * (half / Math.hypot(half, h));
    if (Math.abs(x + 0.5 - cx) > half + 6 || y > base + 5 || (Math.abs(x + 0.5 - cx) > half && y > base + 5)) return null;
    if (d < -1.2 || (d < thick && y > base + 4)) return null;
    if (d < -0.2) return INK;
    if (d < thick) {
      // Rive : un rang de bardeaux puis une planche.
      const along = Math.abs(x - cx) + (y - top) * 0.6;
      if (d < thick * 0.5) return Math.floor(along) % 8 === 0 ? roof[1] : roof[d < 1.4 ? 6 : d < 3 ? 4 : 3];
      if (d < thick * 0.5 + 1) return INK;
      return d < thick * 0.5 + 2.2 ? WOOD[5] : d < thick - 1 ? WOOD[4] : INK;
    }
    return y < base ? wall(x, y) : null;
  });
  // Ombre du toit sur le pignon.
  shade(image, Math.floor(cx - half), top, Math.ceil(cx + half), base, 0.34, (x, y) => { const d = (y - edge(x)) * (half / Math.hypot(half, h)); return d >= thick && d < thick + 3.4; });
  return image;
}

export function chimney(image, x, y, w, h, colors = STONE) {
  cover(image, x, y, x + w, y + h, stones(colors, { top: y, row: 6, seed: 9 }));
  frame(image, x, y, w, h, colors[0]);
  shade(image, x + Math.floor(w * 0.6), y, x + w, y + h, 0.28);
  cover(image, x - 2, y - 5, x + w + 2, y, (px, py) => (px === x - 2 || px === x + w + 1 || py === y - 5 || py === y - 1 ? colors[0] : colors[py === y - 4 ? 5 : 3]));
  cover(image, x + 2, y - 7, x + w - 2, y - 5, () => '#2a2233');
  return image;
}

/** Buissons et herbes au pied d'un mur. */
export const shrubs = (image, list, colors = LEAF.summer) => { for (const [x, y, rx, ry, seed] of list) { const part = new Raster(image.width, image.height); foliage(part, [[x - rx * 0.45, y + 1, rx * 0.62, ry * 0.8], [x + rx * 0.45, y + 1, rx * 0.62, ry * 0.8], [x, y - ry * 0.25, rx * 0.7, ry]], colors, seed ?? x, { gap: 2.8 }); outline(part, colors[0]); image.blit(part); } return image; };

/** Volée de marches en pierre devant une porte. */
export function steps(image, cx, y, w, count = 2) { for (let i = 0; i < count; i++) { const half = w / 2 + i * 4; cover(image, Math.round(cx - half), y + i * 5, Math.round(cx + half), y + i * 5 + 6, (px, py) => { const k = py - y - i * 5; if (px === Math.round(cx - half) || px === Math.round(cx + half) - 1 || k === 5) return STONE[0]; return k < 3 ? STONE[k === 0 ? 5 : 4] : (px + i * 5) % 13 === 0 ? STONE[1] : STONE[2]; }); } return image; }

// ── L'auberge ────────────────────────────────────────────────────────────────
export function inn({ leaf = LEAF.summer } = {}) {
  const image = new Raster(176, 176);
  // Cheminée derrière le toit.
  chimney(image, 128, 16, 17, 34);
  // Façade : pierre, planches, poteaux d'angle.
  cover(image, 18, 96, 158, 168, boards(PLANK, { top: 98, board: 7, seed: 3 }));
  cover(image, 18, 153, 158, 168, stones(STONE, { top: 153, row: 8 }));
  for (const x of [17, 152]) { beam(image, x, 96, 7, 60, WOOD, x); frame(image, x - 1, 96, 9, 58); }
  frame(image, 17, 96, 142, 73);
  // Toit principal.
  slope(image, [[24, 34], [152], [6, 97], [170]], SLATE, { seed: 5 });
  shade(image, 18, 102, 158, 109, 0.42);
  windowPane(image, 27, 114, 22, 22, { box: BLOOMS });
  windowPane(image, 127, 114, 22, 22, { box: BLOOMS });
  // Avant-corps et son pignon.
  const wall = (x, y) => { const n = valueNoise(x / 6, y / 4, 3) + valueNoise(x / 2, y / 2, 5) * 0.4; return PLASTER[n > 0.75 ? 5 : n < -0.7 ? 3 : 4]; };
  cover(image, 56, 84, 120, 168, wall);
  cover(image, 56, 154, 120, 168, stones(STONE, { top: 154, row: 7, seed: 8 }));
  gable(image, 88, 26, 44, 90, wall, SLATE);
  // Colombages.
  for (const x of [55, 114]) { beam(image, x, 88, 7, 66, WOOD, x); frame(image, x - 1, 87, 9, 68); }
  beam(image, 53, 88, 70, 6, WOOD, 4); frame(image, 52, 87, 72, 8);
  shade(image, 62, 95, 114, 99, 0.3);
  // Enseigne : un lit sous la lune.
  cover(image, 71, 52, 105, 84, (x, y) => { const e = x === 71 || x === 104 || y === 52 || y === 83; const f = x < 74 || x > 101 || y < 55 || y > 80; return e ? INK : f ? WOOD[x < 74 || y < 55 ? 5 : 3] : ['#27285c', '#2f3470', '#3a4488'][Math.min(2, Math.floor((y - 55) / 9))]; });
  cover(image, 74, 55, 102, 81, (x, y) => { const a = (x - 88) ** 2 + (y - 63) ** 2; const b = (x - 91.5) ** 2 + (y - 61) ** 2; return a <= 36 && b > 27 ? (a > 25 && x < 86 ? '#fff0a8' : '#fbd35c') : null; });
  for (const [x, y] of [[78, 59], [98, 57], [95, 66], [79, 69]]) image.set(x, y, '#fff6d2');
  pixels(image, 78, 72, ['w..................w', 'wPPPP.............ww', 'wppprrrrrrrrrrrrrrww', 'wRRRRRRRRRRRRRRRRRRw', 'wddddddddddddddddddw', 'w..................w'], { w: '#e0a85a', P: '#ffffff', p: '#dfe6f5', r: '#ff9cae', R: '#e85a78', d: '#a8345a' });
  // Porte et marches.
  archDoor(image, 76, 114, 24, 46, PLANK);
  wallLamp(image, 65, 120); wallLamp(image, 106, 120);
  steps(image, 88, 160, 36, 2);
  outline(image, INK);
  shrubs(image, [[24, 162, 13, 9, 3], [44, 164, 9, 7, 5], [134, 164, 9, 7, 9], [153, 161, 13, 10, 11]], leaf);
  sprinkle(image, 9, 21, ['.a.', 'aba', '.a.'], { a: '#ff9cc0', b: '#ffe58a' }, (x, y) => y > 152 && (x < 54 || x > 122));
  return image;
}
