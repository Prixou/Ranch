import { clamp, lerp, mix, random, sheet, valueNoise, cover } from './kit.mjs';
import { LEAF, outline, pixels, ramp } from './art.mjs';

/** Herbe qui repousse au pied d'un objet. */
export function tuft(image, x, y, colors = LEAF.summer) {
  return pixels(image, x, y, ['..a....', 'a.ab.a.', 'ab.bcab', '.bccbc.', '.cddcd.'], { a: colors[5], b: colors[4], c: colors[3], d: colors[2] });
}

/** Neige posée sur tout ce qui a le ciel au-dessus de lui. */
export function snowOn(image, thick = 3) {
  const [colors, w, h] = [['#ffffff', '#eef6fd', '#c3d6ee', '#94aed6'], image.width, image.height];
  const top = Array.from({ length: w }, (_, x) => {
    for (let y = 0; y < h; y++) if (image.opaque(x, y)) return y;
    return -1;
  });
  for (let x = 0; x < w; x++) {
    if (top[x] < 0) continue;
    const deep = Math.round(thick + valueNoise(x / 3, 4) * 1.5);
    for (let k = 0; k <= deep; k++) if (image.opaque(x, top[x] + k)) image.set(x, top[x] + k, colors[k === 0 ? 3 : k === deep ? 2 : k > deep - 2 ? 1 : 0]);
  }
  return image;
}

// ── Fleurs, herbes et plantes d'eau, en plusieurs dessins ────────────────────
const stem = (image, x, y, h, c) => {
  for (let k = 0; k < h; k++) image.set(x, y - k, k % 3 ? c[2] : c[3]);
};

export function flowers({ dry = false } = {}) {
  const G = dry ? LEAF.autumn : LEAF.summer;
  const tulip = (a, b, d) => (image, x, y) => {
    stem(image, x, y, 7, G);
    pixels(image, x - 3, y - 4, ['g.....g', 'gg...gg', '.gg.gg.', '..ghg..'], { g: G[3], h: G[2] });
    pixels(image, x - 2, y - 12, ['a.a.b', 'aabbb', 'aabbd', 'abbbd', '.bdd.'], { a, b, d });
  };
  const daisy = (a, b) => (image, x, y) => {
    stem(image, x, y, 6, G);
    pixels(image, x - 3, y - 3, ['gg...gg', '.gg.gg.', '..hhh..'], { g: G[4], h: G[2] });
    pixels(image, x - 3, y - 11, ['..aa...', '.aabaa.', 'aayyoaa', '.byyob.', 'aabooaa', '..abb..'], { a, b, y: '#ffd84d', o: '#d98a28' });
  };
  const bell = (a, b, d) => (image, x, y) => {
    stem(image, x, y, 10, G);
    pixels(image, x - 3, y - 3, ['g.....g', 'gg.g.gg', '.ggggg.', '..hhh..'], { g: G[4], h: G[2] });
    for (const [dx, dy] of [
      [-3, -8],
      [1, -10],
      [-2, -12],
      [1, -6],
    ])
      pixels(image, x + dx, y + dy, ['aab', 'abd', '.d.'], { a, b, d });
  };
  const sets = [
    [
      [tulip('#ff8d9c', '#e23d5c', '#9c2148'), 5, 15],
      [tulip('#ffd9a0', '#f7a33c', '#c4641f'), 12, 17],
    ],
    [
      [daisy('#ffffff', '#cfd8ee'), 5, 16],
      [daisy('#ffffff', '#cfd8ee'), 13, 14],
    ],
    [
      [bell('#a9b9ff', '#5b74e0', '#33409c'), 5, 15],
      [bell('#cfa7f7', '#9160d8', '#562f96'), 12, 17],
    ],
    [
      [daisy('#ffe978', '#f0b32c'), 6, 15],
      [tulip('#fff6d0', '#f7d94a', '#c99526'), 13, 17],
    ],
    [
      [tulip('#f7b1ff', '#c653cf', '#7a2a8c'), 6, 16],
      [daisy('#ffc1d6', '#ea6f9d'), 13, 15],
    ],
  ];
  return sheet(18, 19, sets.length, 1, (image, column) => {
    for (const [draw, x, y] of sets[column]) draw(image, x, y);
    outline(image, '#1f4a3a');
  });
}

/** Hautes herbes : des brins qui montent en éventail. */
export function tallGrass(colors, { frames = 4, width = 22, height = 24, seed = 5, tips = null } = {}) {
  return sheet(width, height, frames, 1, (image, column) => {
    const next = random(seed + column * 31);
    const blades = Array.from({ length: 13 }, (_, i) => ({
      x: 3 + (i / 12) * (width - 6) + (next() - 0.5) * 2,
      h: height * (0.45 + next() * 0.45) * (1 - Math.abs(i / 12 - 0.5) * 0.5),
      lean: (i / 12 - 0.5) * 7 + (next() - 0.5) * 5,
      tone: next(),
      z: next(),
    }));
    for (const { x, h, lean, tone, z } of blades.sort((a, b) => a.z - b.z))
      for (let k = 0; k < h; k++) {
        const t = k / h;
        const px = x + lean * t * t;
        const c = clamp(Math.round(lerp(2.3, 5.4, t) + (tone - 0.5) * 1.7), 2, 6);
        const y = height - 2 - k + Math.round((1 - z) * -1);
        image.set(px, y, tips && t > 0.8 ? tips[tone > 0.5 ? 0 : 1] : colors[c]);
        if (t < 0.62) image.set(px + 1, y, colors[Math.max(2, c - 1)]);
      }
    outline(image, mix(colors[1], colors[2], 0.35));
  });
}

export function reeds(G = LEAF.summer) {
  return sheet(28, 44, 2, 1, (image, column) => {
    const next = random(12 + column);
    for (let i = 0; i < 9; i++) {
      const x = 5 + i * 2.2 + next() * 1.6;
      const h = 20 + next() * 16;
      const lean = (i - 4) * 0.8 + (next() - 0.5) * 3;
      for (let k = 0; k < h; k++) {
        const t = k / h;
        image.set(x + lean * t * t, 42 - k, G[clamp(Math.round(2.6 + t * 3 + (i % 2) * 0.6), 2, 6)]);
        if (t < 0.6) image.set(x + 1 + lean * t * t, 42 - k, G[3]);
      }
      if (i % 3 === 1)
        cover(image, Math.round(x + lean) - 1, Math.round(42 - h) - 3, Math.round(x + lean) + 2, Math.round(42 - h) + 6, (px, py) =>
          px === Math.round(x + lean) - 1 ? '#a8683a' : '#7a4428',
        );
    }
    outline(image, G[0]);
  });
}

export function lilyPads(G = ramp('#173f3b #1f6b46 #2f8f49 #4cb053 #86d263 #c3ef86'), blooms = true) {
  return sheet(30, 18, 3, 1, (image, column) => {
    const pad = (cx, cy, rx, ry, cutAngle) =>
      image.ellipse(cx, cy, rx, ry, (x, y, u, v) => {
        const a = Math.atan2(v, u);
        const d = Math.abs(((a - cutAngle + 9.42) % 6.28) - 3.14);
        if (Math.hypot(u, v) > 0.16 && d < 0.34) return null;
        const vein = Math.abs(((a * 7) / 6.28) % 1) < 0.12 || Math.abs(((a * 7) / 6.28) % 1) > 0.9;
        return G[Math.hypot(u, v) > 0.86 ? (v > 0 ? 2 : 5) : vein ? 2 : v < -0.2 ? 4 : 3];
      });
    if (column === 0) {
      pad(11, 9, 10, 6.5, 0.5);
      pad(23, 12, 6, 4, 2.4);
    }
    if (column === 1) {
      pad(14, 9, 11, 7, 2.6);
      if (blooms) pixels(image, 12, 2, ['...aa...', '.b.aa.b.', 'abbaabba', '.abyyba.', '..byyb..', '...cc...'], { a: '#ffd3e2', b: '#f58db4', c: '#b8507e', y: '#ffe37a' });
    }
    if (column === 2) {
      pad(8, 7, 7, 4.6, 5.4);
      pad(20, 11, 8, 5.4, 1.6);
    }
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
        const t = k / reach;
        const [x, y] = [19 + dx * k * 1.05, 20 + dy * k * 0.95 + t * t * 6];
        const wide = Math.sin(Math.min(1, t * 1.25 + 0.14) * Math.PI) * 3.6 + 0.4;
        const lit = 3.3 - dx * 0.7 - dy * 0.9 + t * 0.8;
        for (let w = -Math.round(wide); w <= Math.round(wide); w++) {
          if (Math.abs(w) > 0 && Math.floor(k) % 2 === 1) continue;
          image.set(x - dy * w + dx * Math.abs(w) * -0.4, y + dx * w * 0.9, colors[clamp(Math.round(lit + (w === 0 ? 1 : 0) - (dy * w > 0 ? 0 : 0.6)), 2, 6)]);
        }
      }
    }
    outline(image, mix(colors[1], colors[2], 0.3));
  });
}
