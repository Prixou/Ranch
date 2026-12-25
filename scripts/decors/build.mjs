import { clamp, mix, random, valueNoise, cover, INK } from './kit.mjs';
import { LEAF, WOOD, foliage, pixels, ramp } from './art.mjs';

export const hash = (a, b = 0, c = 0) => {
  let h = Math.imul(a + 101, 374761393) ^ Math.imul(b + 57, 668265263) ^ Math.imul(c + 13, 1442695041);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
};

export const SLATE = ramp('#1f2148 #2f3a72 #435a9e #5f80c0 #86a9da #b7d3f0 #e2f0fb');
export const BRICK = ramp('#3a1526 #6b2030 #98323a #c14d3f #dd7349 #f0a062 #fbcf94');
export const THATCH = ramp('#3b2027 #6a3b2a #96592d #bd7d38 #dba24c #f0c670 #fce5a4');
export const PLASTER = ramp('#7a5347 #b98d68 #d9b888 #ecd2a4 #f6e4c0 #fdf3dc');
export const PLANK = ramp('#3b1f27 #663629 #8a4f2d #a96a37 #c48847 #dba75f #efc98a');
export const STONE = ramp('#332f45 #56526a #7a7789 #9b9aa5 #bbbbbf #d9d8d2');
/** Remplit une forme : `paint(x, y)` donne la couleur, ou rien. */
/** Planches horizontales, avec leurs joints et leur grain. */
export const boards =
  (colors, { board = 7, top = 0, seed = 1, base = 3 } = {}) =>
  (x, y) => {
    const n = Math.floor((y - top) / board);
    const k = y - top - n * board;
    const joint = Math.floor((x + hash(n, seed) * 40) / 38);
    if (k === board - 1) return colors[1];
    if (Math.floor((x - 1 + hash(n, seed) * 40) / 38) !== joint) return colors[1];
    const own = hash(n, joint, seed) - 0.5;
    const grain = valueNoise(x / 7 + n * 13, k * 0.8 + n * 5, seed) + valueNoise(x / 2.5, k + n * 9, seed + 3) * 0.35;
    return colors[clamp(base + (k === 0 ? 1 : 0) + (own > 0.28 ? 1 : own < -0.32 ? -1 : 0) + (grain > 0.62 ? 1 : grain < -0.6 ? -1 : 0), 1, colors.length - 1)];
  };

/** Moellons irréguliers. */
export const stones = (colors, { top, row = 7, seed = 4 } = {}) => {
  const lines = new Map();
  const line = (r) => {
    if (!lines.has(r)) {
      const starts = [];
      let x = -40;
      let n = 0;
      while (x < 420) {
        starts.push(x);
        x += 7 + Math.floor(hash(r, n++, seed) * 8);
      }
      lines.set(r, starts);
    }
    return lines.get(r);
  };
  return (x, y) => {
    const r = Math.floor((y - top) / row);
    const k = y - top - r * row;
    const starts = line(r);
    let i = starts.findIndex((s) => s > x) - 1;
    const [a, b] = [starts[i], starts[i + 1]];
    const [u, v] = [((x - a + 0.5) / (b - a)) * 2 - 1, ((k + 0.5) / row) * 2 - 1];
    if (Math.abs(u) ** 4 + Math.abs(v) ** 4 > 0.92) return colors[0];
    const light = 3 - v * 1.1 - u * 0.6 + (hash(i, r, seed) - 0.5) * 1.6;
    return colors[clamp(Math.round(light), 1, colors.length - 1)];
  };
};

const frame = (image, x, y, w, h, color = INK) => {
  for (let i = 0; i < w; i++) {
    image.set(x + i, y, color);
    image.set(x + i, y + h - 1, color);
  }
  for (let i = 0; i < h; i++) {
    image.set(x, y + i, color);
    image.set(x + w - 1, y + i, color);
  }
  return image;
};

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
  if (shutters)
    for (const side of [-1, 1]) {
      const sx = side < 0 ? x - 8 : x + w;
      cover(image, sx, y, sx + 8, y + h, (px, py) =>
        px === sx || px === sx + 7 || py === y || py === y + h - 1 ? INK : (py - y) % 4 === 0 ? shutters[1] : (py - y) % 4 === 1 ? shutters[4] : shutters[3],
      );
    }
  cover(image, x, y, x + w, y + h, () => WOOD[1]);
  frame(image, x, y, w, h);
  cover(image, x + 1, y + 1, x + w - 1, y + h - 1, (px, py) => (px === x + 1 || py === y + 1 ? WOOD[5] : px >= x + w - 3 || py >= y + h - 3 ? WOOD[2] : WOOD[4]));
  const [gx, gy, gw, gh] = [x + 3, y + 3, w - 6, h - 6];
  cover(image, gx, gy, gx + gw, gy + gh, (px, py) => {
    const d = px - gx + (py - gy) * 0.9;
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
    foliage(
      image,
      [
        [x + 3, by - 1, 4, 4],
        [x + w / 2, by - 2, 6, 4],
        [x + w - 3, by - 1, 4, 4],
      ],
      leaf,
      x + y,
      { gap: 2.6 },
    );
    const next = random(x * 7 + y);
    for (let i = 0; i < 9; i++) {
      const px = x + Math.round(next() * w);
      const py = by - 5 + Math.round(next() * 6);
      const tint = box[Math.floor(next() * box.length)];
      pixels(image, px, py, ['ab', 'bc'], { a: tint[0], b: tint[1], c: tint[2] });
    }
    beam(image, x - 2, by + 3, w + 4, 6, WOOD, 5);
    frame(image, x - 3, by + 2, w + 6, 8);
  }
  return image;
}

export const BLOOMS = [
  ['#ff9db0', '#e8446a', '#a32250'],
  ['#fff3c4', '#ffd24a', '#dd8f2a'],
  ['#ffffff', '#ead8f7', '#b18ad8'],
];

/** Porte cintrée à lattes verticales. */
export function archDoor(image, x, y, w, h, colors = PLANK, { lit = true } = {}) {
  const cx = x + w / 2;
  const r = w / 2;
  const inside = (px, py, grow = 0) => {
    const [dx, dy] = [px + 0.5 - cx, py + 0.5 - (y + r)];
    return px + 0.5 > x - grow && px + 0.5 < x + w + grow && py < y + h && (dy >= 0 || dx * dx + dy * dy <= (r + grow) ** 2);
  };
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
  for (const hy of [y + r + 1, y + h - 8])
    cover(image, x + 1, hy, x + w - 1, hy + 3, (px, py) => ((px - x) % 6 === 3 && py === hy + 1 ? '#b9b4c4' : py === hy + 2 ? '#241a2c' : '#4b4358'));
  if (lit) {
    const [gx, gy] = [Math.round(cx - 3), Math.round(y + 5)];
    cover(image, gx, gy, gx + 6, gy + 5, (px, py) => (px === gx || py === gy || px === gx + 5 || py === gy + 4 ? WOOD[1] : '#ffd873'));
  }
  pixels(image, x + w - 6, y + Math.round(h * 0.62), ['yo', 'oo'], { y: '#ffe48a', o: '#c98a2b' });
  return image;
}

/** Petite lanterne murale. */
export const wallLamp = (image, x, y) =>
  pixels(image, x, y, ['..k..', '.kkk.', 'kywyk', 'kyyok', 'kyook', '.kkk.', '..k..'], { k: '#2f1f2c', y: '#ffd765', w: '#fff6cf', o: '#f29a3c' });

/** Ombre portée : assombrit ce qui est déjà peint. */
export const shade = (image, x0, y0, x1, y1, strength = 0.35, test = () => true) =>
  cover(image, x0, y0, x1, y1, (x, y) => (image.opaque(x, y) && test(x, y) ? mix(image.get(x, y), '#2a1636', strength).map((c, i) => (i === 3 ? image.get(x, y)[3] : c)) : null));
