import { clamp, lerp, mix, random, sheet, valueNoise, cover } from './kit.mjs';
import { LEAF, outline, pixels, ramp } from './art.mjs';
import { layer } from './objects.mjs';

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

/** Hautes herbes : de vraies feuilles, larges au pied, qui montent en gerbe et retombent en pointe. */
export function tallGrass(colors, { frames = 4, width = 22, height = 24, seed = 5, tips = null } = {}) {
  return sheet(width, height, frames, 1, (image, column) => {
    const next = random(seed + column * 31);
    const [cx, foot] = [width / 2, height - 2];
    const count = Math.round(width / 2);
    const blades = Array.from({ length: count }, (_, i) => {
      const u = (i / (count - 1)) * 2 - 1;
      return { u, from: cx + u * width * 0.2, to: cx + u * (width * 0.46) + (next() - 0.5) * 3, tall: height * (0.9 - Math.abs(u) * 0.36) * (0.62 + next() * 0.38), tone: next() };
    });
    // Du fond vers nous : les plus hautes derrière, les courtes devant.
    for (const { u, from, to, tall, tone } of blades.sort((a, b) => b.tall - a.tall)) {
      const steps = Math.round(tall * 2);
      for (let i = 0; i <= steps; i++) {
        const t = i / steps;
        const x = from + (to - from) * t ** 1.8;
        const y = foot - tall * Math.sin((t * Math.PI) / 2) ** 0.9 + Math.max(0, t - 0.75) * Math.abs(u) * 9;
        const lit = clamp(Math.round(lerp(1.8, 5.6, t) + (tone - 0.5) * 1.5 - u * 0.4), 1, 6);
        const wide = t < 0.55 ? 1 : 0;
        const tip = tips && t > 0.76 ? tips[tone > 0.5 ? 0 : 1] : null;
        // La nervure prend la lumière à gauche, l'ombre à droite.
        for (let k = 0; k <= wide; k++) image.set(Math.round(x) + k - 0, Math.round(y), tip ?? colors[clamp(lit - (k === wide && wide > 0 ? 1 : 0), 1, 6)]);
      }
    }
    outline(image, mix(colors[1], colors[2], 0.2));
  });
}

/** Massette : de larges feuilles qui s'arquent depuis une même souche, et quelques épis bruns bien dodus. */
export function reeds(G = LEAF.summer) {
  const [width, height] = [40, 48];
  const [cx, foot] = [width / 2, height - 4];
  // Pour chaque feuille : départ, pointe, hauteur, et de combien elle retombe.
  const leaves = [
    [
      [-4, -16, 25, 5], [4, 17, 22, 6], [-3, -11, 34, 2], [4, 12, 32, 3], [-1, -7, 36, 1], [2, 8, 29, 2], [-5, -13, 14, 4], [5, 12, 13, 4], [0, 2, 19, 0],
    ],
    [
      [-4, -17, 20, 6], [4, 16, 27, 4], [-3, -12, 30, 3], [3, 10, 36, 1], [-1, -6, 31, 1], [2, 7, 24, 2], [-5, -12, 12, 4], [5, 13, 15, 5],
    ],
  ];
  const spikes = [
    [[-2, -5, 37], [1, 2, 43], [3, 9, 32]],
    [[-1, -3, 42], [2, 5, 34]],
  ];
  return sheet(width, height, 2, 1, (image, column) => {
    const leaf = ([from, to, tall, droop], tone) =>
      layer(image, (one) => {
        const steps = tall * 3;
        for (let i = 0; i <= steps; i++) {
          const t = i / steps;
          const x = cx + lerp(from, to, t ** 1.7);
          const y = foot - tall * Math.sin((t * Math.PI) / 2) ** 0.9 + droop * Math.max(0, t - 0.72) * 5;
          const half = t > 0.72 ? 0.4 : 1.4 - t;
          for (let dx = -Math.round(half); dx <= (t < 0.5 ? 1 : 0); dx++) one.set(Math.round(x) + dx, Math.round(y), G[clamp(Math.round(tone + t * 1.7 - (dx > 0 ? 1 : 0) + (dx < 0 ? 0.6 : 0)), 1, 6)]);
        }
      }, G[0]);
    const spike = ([from, to, tall]) => {
      const x = Math.round(cx + to);
      layer(image, (one) => {
        for (let k = 0; k < tall - 11; k++) one.set(Math.round(cx + lerp(from, to, (k / (tall - 11)) ** 1.4)), foot - k, G[4]).set(Math.round(cx + lerp(from, to, (k / (tall - 11)) ** 1.4)) + 1, foot - k, G[2]);
      }, G[0]);
      layer(image, (one) => {
        const top = foot - tall;
        one.rect(x, top - 1, 1, 4, '#d9b45c');
        cover(one, x - 2, top + 2, x + 3, top + 12, (px, py) => {
          const isTip = py === top + 2 || py === top + 11;
          if (isTip && Math.abs(px - x) > 1) return null;
          return px === x - 2 ? '#a5623a' : px === x - 1 ? '#c98450' : px === x ? '#a5623a' : px === x + 1 ? '#804427' : '#66311f';
        });
      });
    };
    const [back, front] = [leaves[column].slice(0, 4), leaves[column].slice(4)];
    back.forEach((one, i) => leaf(one, 2 + (i % 2) * 0.5));
    spikes[column].forEach(spike);
    front.forEach((one, i) => leaf(one, 2.7 + (i % 3) * 0.4));
    // La souche, tassée, avec quelques brins courts.
    tuft(image, cx - 9, foot - 3, G);
    tuft(image, cx + 2, foot - 2, G);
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
