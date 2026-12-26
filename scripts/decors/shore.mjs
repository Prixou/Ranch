// La plage en vue plongeante.
import { Raster, clamp, lerp, random, sheet, valueNoise, cover, INK } from './kit.mjs';
import { LEAF, WOOD, outline, pixels, ramp } from './art.mjs';
import { shade } from './build.mjs';
import { ledge, plane, square } from './lodge.mjs';
import { layer, ROCKS, pile, rock } from './objects.mjs';

const PALM = ramp('#123a3c #1c5c42 #2b7f42 #45a345 #72c24d #a8da5e #dcf28c');
export const PALM_SNOW = ramp('#24466a #3d6e86 #6f9fb8 #a9cbe0 #d5e7f3 #f1f8fd #ffffff');
const TRUNK = ramp('#3b2229 #6a4132 #93633f #b98a55 #d6ad72 #efd29b');
const NUT = ramp('#2c1720 #56302a #7d4a32 #a56a3f #c99257');
export const BLEACH = ramp('#4a3038 #7f5f55 #a98a70 #c9ad8a #e1caa4 #f3e3c4 #fff7e4');
const CREAM = ramp('#8b6a63 #c5a691 #e6d0b4 #f7e9cf #fff8e8 #ffffff');
export const TINTS = {
  coral: ramp('#5a1c2e #97303c #cf4a48 #ec6e5e #fb9c84 #ffc7b0'),
  blue: ramp('#1d2b5e #2f4f96 #4279c4 #63a2e2 #94c8f3 #c8e6fb'),
  green: ramp('#143f3e #1f6b50 #35975b #5bbd6c #93db8d #ccf2bd'),
  yellow: ramp('#5e3a1c #a86c22 #dd9c2c #f7c545 #fde07a #fff3b8'),
  violet: ramp('#33205a #5a3a92 #8459c0 #a982de #cbb0f0 #e8daf9'),
};

/** Repères du palmier : pied, cœur des palmes, et le tracé de chacune. */
export const PALM_SHAPE = {
  width: 172,
  height: 136,
  foot: [86, 128],
  heart: [112, 50],
  fronds: [
    [-1.5, 40],
    [-2.08, 48],
    [-0.98, 48],
    [-2.6, 53],
    [-0.52, 54],
    [3.08, 56],
    [0.07, 57],
    [2.46, 55],
    [0.66, 55],
  ],
};

/** Palmier nain des mini-jeux : trapu, droit, la couronne bien ronde. */
export const DWARF_SHAPE = {
  width: 128,
  height: 118,
  foot: [64, 111],
  heart: [64, 44],
  stout: 1.5,
  fronds: [
    [-1.57, 38],
    [-2.12, 45],
    [-1.02, 45],
    [-2.62, 50],
    [-0.52, 50],
    [3.1, 53],
    [0.04, 53],
    [2.5, 51],
    [0.64, 51],
    [1.95, 42],
    [1.19, 42],
  ],
};

/** Point d'une palme à `t` : elle monte un peu, s'éloigne, puis retombe. */
export const frondAt = ([a, length], t, [cx, cy] = PALM_SHAPE.heart) => {
  const reach = (length * Math.sin(t * 1.35)) / Math.sin(1.35);
  return [cx + Math.cos(a) * reach, cy + Math.sin(a) * reach * 0.52 - Math.sin(t * Math.PI * 0.8) * 13 + t ** 2.6 * 21];
};

export function palm(leaf = PALM, { flip = false, nuts = true, shape = PALM_SHAPE } = {}) {
  const { width, height, foot, heart, fronds, stout = 1 } = shape;
  const image = new Raster(width, height);
  // Tronc : des anneaux emboîtés, plus larges vers le pied.
  layer(image, (one) => {
    const steps = 160;
    for (let i = 0; i <= steps; i++) {
      const t = i / steps;
      const [x, y] = [foot[0] + (heart[0] - foot[0]) * t ** 1.7, lerp(foot[1], heart[1] + 6, t)];
      const ring = (t * 13) % 1;
      const r = (lerp(7, 4.2, Math.min(1, t * 1.25)) + Math.max(0, 0.1 - t) * 28 + (ring < 0.35 ? 0.9 : 0)) * stout;
      one.ellipse(
        x,
        y,
        r,
        r * 0.6,
        (px, py, u, v) => TRUNK[ring < 0.12 ? 1 : clamp(Math.round(3.3 - u * 1.8 + (ring < 0.4 ? 0.9 : 0) - (ring > 0.86 ? 0.9 : 0) - (t > 0.86 ? 1.2 : 0)), 1, 5)],
      );
    }
  });
  const draw = (frond, rank) =>
    layer(
      image,
      (one) => {
        const [a, length] = frond;
        const front = Math.sin(a);
        const side = Math.cos(a);
        const leaves = [];
        const count = Math.round(length / 2.1);
        for (let k = 1; k <= count; k++) {
          const t = k / count;
          const [x, y] = frondAt(frond, t, heart);
          const [bx, by] = frondAt(frond, t - 0.03, heart);
          const size = Math.hypot(x - bx, y - by) || 1;
          const [tx, ty] = [(x - bx) / size, (y - by) / size];
          const reach = 12.5 * Math.min(1, 0.3 + t * 2.6) * (t < 0.5 ? 1 : 1 - ((t - 0.5) / 0.5) ** 1.5 * 0.86);
          for (const s of [-1, 1]) leaves.push({ x, y, tx, ty, s, reach, t, k });
        }
        // D'abord les folioles du côté caché, puis celles du dessus.
        const upper = side >= 0 ? -1 : 1;
        for (const { x, y, tx, ty, s, reach, t, k } of leaves.sort((p, q) => (p.s === upper ? 1 : 0) - (q.s === upper ? 1 : 0) || p.t - q.t)) {
          const [nx, ny] = [-ty * s, tx * s];
          for (let w = 0; w <= reach; w += 0.5) {
            const f = w / reach;
            const [px, py] = [x + nx * w * 0.78 + tx * w * 0.62, y + ny * w * 0.62 + ty * w * 0.5 + f * f * 4.4];
            const light = 3.2 + (s === upper ? 1.05 : -0.95) - side * 0.45 + front * 0.35 - f * 0.55 + (k % 3 === 0 ? -0.7 : k % 3 === 1 ? 0.35 : 0) - Math.max(0, 0.22 - t) * 5;
            const tone = leaf[clamp(Math.round(light), 1, 6)];
            one.set(px, py, tone);
            if (f < 0.72) one.set(px + (Math.abs(tx) > 0.6 ? 1 : 0), py + (Math.abs(tx) > 0.6 ? 0 : 1), leaf[clamp(Math.round(light - 0.5), 1, 6)]);
          }
        }
        // Les trous d'un seul pixel entre deux folioles se referment : sinon le contour les remplit de bruit.
        for (let y = 1; y < height - 1; y++)
          for (let x = 1; x < width - 1; x++)
            if (
              !one.opaque(x, y) &&
              [
                [1, 0],
                [-1, 0],
                [0, 1],
                [0, -1],
              ].filter(([p, q]) => one.opaque(x + p, y + q)).length > 2
            )
              one.set(x, y, leaf[1]);
        for (let k = 0; k <= 60; k++) {
          const t = k / 60;
          const [x, y] = frondAt(frond, t * 0.97, heart);
          one.set(x, y, leaf[clamp(Math.round((front < -0.3 ? 4.4 : 5.4) - t * 0.8), 2, 6)]);
        }
      },
      leaf[0],
    );
  const back = fronds.filter(([a]) => Math.sin(a) < 0.05).sort((p, q) => Math.sin(p[0]) - Math.sin(q[0]));
  const front = fronds.filter(([a]) => Math.sin(a) >= 0.05).sort((p, q) => Math.sin(p[0]) - Math.sin(q[0]));
  back.forEach(draw);
  front.slice(0, -2).forEach(draw);
  if (nuts)
    for (const [x, y] of [
      [-7, 8],
      [8, 8],
      [0, 12],
    ])
      layer(image, (one) => one.ellipse(heart[0] + x, heart[1] + y, 4.8, 5, (px, py, u, v) => NUT[clamp(Math.round(2.4 - u * 1.1 - v * 1.3), 1, 4)]), NUT[0]);
  front.slice(-2).forEach(draw);
  if (!flip) return image;
  const mirror = new Raster(width, height);
  mirror.blit(image, 0, 0, { flipX: true });
  return mirror;
}

/** Parasol vu d'en haut : la toile rayonne autour de sa pointe. */
/** Sable remonté au pied d'un objet planté : clair, puis à l'ombre. */
const HEAP = ['#fbe8b4', '#dcb274'];
const HEAP_SNOW = ['#ffffff', '#c6cfe0'];
export function parasol(tint = TINTS.coral, { snow = false } = {}) {
  const image = new Raster(88, 98);
  layer(image, (one) => {
    cover(one, 43, 40, 47, 92, (x, y) => BLEACH[x === 43 ? 5 : x === 46 ? 1 : 3]);
  });
  image.ellipse(45, 92, 8, 3.4, (x, y, u, v) => (snow ? HEAP_SNOW : HEAP)[v < 0 ? 0 : 1]);
  layer(image, (one) => {
    const [cx, cy, rx, ry] = [44, 33, 40, 25];
    cover(one, 2, 4, 87, 70, (x, y) => {
      const [u, v] = [(x + 0.5 - cx) / rx, (y + 0.5 - cy) / ry];
      const around = Math.atan2(v, u);
      const scallop = 1 - Math.abs(Math.sin(around * 4)) * 0.07 + 0.035;
      const hem = Math.hypot(u, v) / scallop;
      const drop = v > 0 ? 4 : 0;
      const low = Math.hypot(u, (y + 0.5 - drop - cy) / ry) / scallop;
      if (hem > 1 && (low > 1 || v < 0)) return null;
      // Repère de la toile : la pointe est plus haut que le centre.
      const [a, b] = [u, v + 0.42 * (1 - Math.min(1, Math.hypot(u, v)))];
      const turn = Math.atan2(b, a) + Math.PI / 8;
      const wedge = Math.floor(((turn + Math.PI * 2) / (Math.PI / 4)) % 8);
      const inside8 = ((turn + Math.PI * 2) / (Math.PI / 4)) % 1;
      const palette = wedge % 2 ? CREAM : tint;
      if (hem > 1) return palette[1];
      const facing = -Math.cos(((wedge + 0.5) * Math.PI) / 4 - Math.PI / 8) * 0.9 - Math.sin(((wedge + 0.5) * Math.PI) / 4 - Math.PI / 8) * 0.75;
      const seam = inside8 < 0.05 || inside8 > 0.95;
      return palette[clamp(Math.round(3 + facing * 0.95 - (hem > 0.9 ? 0.7 : 0) + (hem < 0.34 ? 0.5 : 0) - (seam ? 1 : 0)), 1, 5)];
    });
  });
  layer(image, (one) => {
    one.ellipse(44, 21, 3, 2.4, (x, y, u, v) => BLEACH[u + v < 0 ? 6 : 3]);
    cover(one, 43, 15, 46, 21, (x) => BLEACH[x === 43 ? 6 : x === 45 ? 2 : 4]);
  });
  return image;
}

export function towel(tint = TINTS.coral) {
  const image = new Raster(40, 58);
  cover(image, 4, 6, 36, 52, (x, y) => {
    const n = Math.floor((y - 6) / 6);
    const fold = Math.sin(x * 0.5 + y * 0.12) > 0.86 ? -1 : 0;
    const palette = n % 2 ? CREAM : tint;
    return palette[clamp(3 + fold + (x < 6 ? 1 : 0) - (x > 33 ? 1 : 0), 1, 5)];
  });
  for (let x = 5; x < 36; x += 3)
    for (const [y0, dir] of [
      [5, -1],
      [52, 1],
    ])
      for (let k = 0; k < 3; k++) image.set(x, y0 + dir * k, CREAM[k === 2 ? 2 : 4]);
  cover(image, 24, 40, 36, 52, (x, y) => {
    const d = x - 24 + (y - 40);
    if (d < 12) return null;
    return d < 13 ? INK : d < 19 ? tint[2] : tint[1];
  });
  outline(image, tint[1]);
  return image;
}

/** Cabine rayée : le toit fuit vers l'arrière, l'estrade avance. */
export function cabin(tint = TINTS.coral, { snow = false } = {}) {
  const image = new Raster(80, 112);
  const cx = 40;
  const [apex, eave, base, half, deep] = [40, 60, 98, 32, 30];
  const roof = snow ? ramp('#6f8dbd #a3bfe0 #c4d7ee #dce9f6 #eef5fc #ffffff #ffffff') : [...tint, '#fff4ea'];
  cover(image, cx - 25, apex, cx + 25, base, (x, y) => {
    if (y < apex + (Math.abs(x + 0.5 - cx) * (eave - apex)) / half) return null;
    if (x === cx - 25 || x === cx + 24 || y === base - 1) return INK;
    const n = Math.floor((x - cx + 25) / 6);
    const k = (x - cx + 25) % 6;
    const palette = n % 2 ? CREAM : tint;
    return palette[clamp(3 + (k === 1 ? 1 : 0) - (k === 0 ? 1 : 0) - (x > cx + 14 ? 1 : 0), 1, 5)];
  });
  shade(image, cx - 25, apex, cx + 25, base, 0.32, (x, y) => y - apex - (Math.abs(x + 0.5 - cx) * (eave - apex)) / half < 13);
  const front = (x) => apex + (Math.abs(x + 0.5 - cx) * (eave - apex)) / half;
  plane(
    image,
    [
      [cx, apex],
      [cx, apex - deep],
      [cx - half, eave - deep],
      [cx - half, eave],
    ],
    roof,
    (x, y) => [cx - x - 1, front(x) - y],
    { row: 7, wide: 15, seed: 3, base: 4 },
  );
  plane(
    image,
    [
      [cx, apex],
      [cx, apex - deep],
      [cx + half, eave - deep],
      [cx + half, eave],
    ],
    roof,
    (x, y) => [x - cx, front(x) - y],
    { row: 7, wide: 15, seed: 8, base: 2 },
  );
  cover(image, cx - 2, apex - deep - 1, cx + 3, apex + 1, (x, y) => [roof[0], roof[5], roof[4], roof[3], roof[0]][x - cx + 2]);
  ledge(image, [cx - half, eave + 2], [cx, apex + 2], 5, CREAM, { light: 5 });
  ledge(image, [cx, apex + 2], [cx + half, eave + 2], 5, CREAM, { light: 3 });
  layer(image, (one) => one.ellipse(cx, apex + 2, 3.6, 3.6, (x, y, u, v) => tint[u + v < 0 ? 4 : 2]));
  cover(image, cx - 10, 68, cx + 10, base - 1, (x, y) => (x === cx - 10 || x === cx + 9 || y === 68 ? INK : (x - cx + 10) % 5 === 0 ? BLEACH[2] : BLEACH[x < cx ? 5 : 4]));
  pixels(image, cx - 3, 75, ['.aa.aa.', 'aaaaaaa', 'aaaaaaa', '.aaaaa.', '..aaa..', '...a...'], { a: INK });
  pixels(image, cx + 5, 86, ['yo', 'oo'], { y: '#ffe48a', o: '#c98a2b' });
  cover(image, cx - 28, base - 1, cx + 28, base + 8, (x, y) =>
    x === cx - 28 || x === cx + 27 || y === base + 7 ? INK : y < base + 4 ? BLEACH[(x - cx + 28) % 7 === 0 ? 2 : y === base - 1 ? 3 : 5] : BLEACH[2],
  );
  cover(image, cx - 12, base + 7, cx + 12, base + 13, (x, y) => (x === cx - 12 || x === cx + 11 || y === base + 12 ? INK : y < base + 10 ? BLEACH[6] : BLEACH[2]));
  return outline(image, INK);
}

export const beachRock = (kind, { foam = false, snow = false } = {}) => {
  const [w, h] = { big: [84, 72], flat: [66, 46], small: [40, 34] }[kind];
  const image = new Raster(w, h);
  const colors = snow ? ramp('#2d3a5e #51638f #7c8fb8 #a7b8d6 #d9e6f4 #f4f9fd #ffffff') : ROCKS;
  const lumps = {
    big: [
      [34, 40, 25, 15, 24],
      [60, 50, 17, 11, 14],
      [14, 54, 11, 7.4, 8],
    ],
    flat: [
      [26, 28, 21, 12, 9],
      [49, 33, 13, 8, 5],
    ],
    small: [
      [18, 20, 14, 9, 9],
      [31, 25, 7, 5, 3],
    ],
  }[kind];
  lumps.forEach((lump, i) => rock(image, lump, colors, i * 3 + w));
  const weed = LEAF.summer;
  const next = random(w);
  for (let i = 0; i < (kind === 'small' ? 5 : 14); i++) {
    const x = 4 + Math.floor(next() * (w - 10));
    for (let y = h - 1; y > 0; y--)
      if (image.opaque(x, y)) {
        pixels(image, x, y - 4 - Math.floor(next() * 5), ['.a.', 'aba', '.bb', '.c.'], { a: weed[4], b: weed[3], c: weed[2] });
        break;
      }
  }
  if (foam) {
    const base = new Raster(w, h);
    for (const [cx, cy, rx, ry] of lumps) base.ellipse(cx, cy + 2, rx + 5, ry + 4, (x, y) => (valueNoise(x / 3, y / 2.4, 4) > -0.35 ? '#ffffff' : '#bfe8f4'));
    base.blit(image);
    return base;
  }
  return image;
};

const IRON = ramp('#241f33 #45425c #6d6c88 #9d9fb4 #cdd2da');
/** Bâton de bois, d'un point à l'autre. */
const stick = (image, x0, y0, x1, y1, r = 1.5) =>
  layer(image, (one) => {
    const steps = 60;
    for (let k = 0; k <= steps; k++) {
      const t = k / steps;
      one.ellipse(lerp(x0, x1, t), lerp(y0, y1, t), r, r, (px, py, u, v) => WOOD[clamp(Math.round(4.2 - u * 1.3 - v * 0.9), 2, 6)]);
    }
  });
/** Transat : la toile tendue entre la barre du haut et celle du devant, le dossier couché vers le fond. */
export function deckchair(tint = TINTS.blue) {
  const image = new Raster(46, 54);
  // Montants arrière, puis cadre du dossier : ils se croisent sur les côtés.
  for (const x of [7, 38]) stick(image, x, 22, x + (x < 20 ? -1 : 1), 41);
  for (const x of [7, 38]) stick(image, x + (x < 20 ? 1 : -1), 7, x + (x < 20 ? -2 : 2), 50);
  for (const x of [7, 38]) stick(image, x + (x < 20 ? -1 : 1), 39, x + (x < 20 ? 0 : 0), 34);
  stick(image, 6, 47, 39, 47, 1.3);
  // Toile : dossier, creux, puis assise vers nous.
  layer(image, (one) =>
    cover(one, 8, 6, 38, 43, (x, y) => {
      const t = (y - 6) / 36;
      const half = lerp(13, 14.6, t);
      const u = (x + 0.5 - 23) / half;
      if (Math.abs(u) > 1) return null;
      const sag = (1 - u * u) * (t > 0.86 ? 1.6 : 0);
      if (y > 40 + sag) return null;
      const stripe = Math.floor((u + 1) * 3.5) % 2 === 0;
      const colors = stripe ? tint : CREAM;
      // Le dossier nous fait face, le creux est dans l'ombre, l'assise prend toute la lumière.
      const fold = t < 0.56 ? lerp(3.7, 2.7, t / 0.56) : t < 0.7 ? lerp(2, 2.5, (t - 0.56) / 0.14) : lerp(3.6, 4.6, (t - 0.7) / 0.3);
      return colors[clamp(Math.round(fold - u * 0.55 + (stripe ? 0 : 0.2)), 1, 5)];
    }),
  );
  stick(image, 6, 7, 39, 7, 1.8);
  stick(image, 6, 41, 39, 41, 1.8);
  // Petit coussin roulé en haut du dossier.
  layer(image, (one) =>
    cover(one, 12, 9, 34, 16, (x, y) => {
      const v = (y + 0.5 - 12.5) / 3.4;
      const u = (x + 0.5 - 23) / 10.6;
      if (v * v + Math.max(0, Math.abs(u) - 0.8) ** 2 * 25 > 1) return null;
      return CREAM[clamp(Math.round(3.6 - v * 1.2 - (Math.abs(u) > 0.84 ? 1 : 0)), 1, 5)];
    }),
  );
  return image;
}

/** Tonneau échoué, couché et à demi pris dans le sable. */
export function barrel({ snow = false } = {}) {
  const image = new Raster(62, 46);
  const SAND = snow ? ramp('#a5aec8 #c6cfe0 #dfe7f1 #ffffff') : ramp('#b98548 #dcae69 #f0cd8c #fbe6b4');
  const [ax, ay] = [-0.94, -0.34];
  const length = 31;
  const [cx, cy] = [43, 27];
  layer(image, (one) => {
    for (let k = length * 3; k >= 0; k--) {
      const t = k / (length * 3);
      const [x, y] = [cx + ax * length * t, cy + ay * length * t];
      const r = 10.4 + Math.sin(Math.PI * t) * 3;
      const hoop = (t > 0.1 && t < 0.18) || (t > 0.36 && t < 0.42) || (t > 0.6 && t < 0.66) || t > 0.93;
      one.ellipse(x, y, r * 0.66, r, (px, py, u, v) => {
        const a = Math.atan2(v, u * 1.05);
        const light = -v * 1.7 - u * 0.35;
        if (hoop) return IRON[clamp(Math.round(2.3 + light * 0.9), 1, 4)];
        const stave = Math.floor((a + Math.PI) * 3.2);
        const seam = Math.abs((((a + Math.PI) * 3.2) % 1) - 0.5) > 0.42;
        return WOOD[clamp(Math.round(3.2 + light + (((stave * 7) % 3) - 1) * 0.45 - (seam ? 1.2 : 0)), 1, 6)];
      });
    }
  });
  // Le fond du tonneau, tourné vers nous : planches, cercle de fer, bonde.
  layer(image, (one) =>
    one.ellipse(cx, cy, 7.6, 10.4, (px, py, u, v) => {
      const d = Math.hypot(u, v);
      if (d > 0.82) return IRON[clamp(Math.round(2.6 - u * 0.9 - v * 1.4), 1, 4)];
      if (d > 0.72) return WOOD[1];
      const plank = Math.floor((px - cx + 40) / 3.4);
      return WOOD[(px - cx + 40) % 3.4 < 1 ? 2 : clamp(Math.round(4 + (((plank * 5) % 3) - 1) * 0.6 - v * 0.7 + valueNoise(px, py / 4, 3) * 0.5), 2, 6)];
    }),
  );
  // Sable remonté au pied.
  image.fill(
    6,
    26,
    58,
    45,
    (px, py) => {
      const base = 40 - Math.abs(px - 31) * 0.02 - (px < 28 ? (28 - px) * 0.42 : 0);
      return py > base - 3 - Math.sin(px * 0.7) * 0.8 - Math.sin(px * 0.31 + 2) * 1.2 && ((px - 31) / 26) ** 2 + ((py - 36) / 9) ** 2 < 1;
    },
    (x, y, u, v) => {
      const n = valueNoise(x / 4, y / 2, 4);
      return SAND[clamp(Math.round(2.1 + n * 0.8 - v * 0.9), 0, 3)];
    },
  );
  return image;
}

export function dune(colors = ramp('#2c4a36 #4a7440 #6f9a48 #98bb58 #bfd672 #e4ec9c #fbf7c6'), { frames = 3 } = {}) {
  return sheet(40, 40, frames, 1, (image, column) => {
    const next = random(31 + column * 9);
    const blades = Array.from({ length: 19 }, (_, i) => ({
      x: 12 + (i / 18) * 16 + next() * 2,
      h: 17 + next() * 15,
      lean: (i / 18 - 0.5) * 26 + (next() - 0.5) * 7,
      tone: next(),
      z: next(),
    }));
    for (const { x, h, lean, tone, z } of blades.sort((a, b) => a.z - b.z))
      for (let k = 0; k < h; k++) {
        const t = k / h;
        const px = x + lean * t ** 1.7;
        const py = 36 - k + t ** 3 * 5;
        image.set(px, py, colors[clamp(Math.round(lerp(1.8, 5.6, t) + (tone - 0.5) * 1.4), 1, 6)]);
        if (t < 0.6) image.set(px + 1, py, colors[clamp(Math.round(lerp(1.4, 4.4, t)), 1, 6)]);
      }
    outline(image, colors[0]);
    for (let i = 0; i < 16; i++) image.set(9 + next() * 22, 36 + next() * 3, next() < 0.5 ? '#fbe8b4' : '#dcb274');
  });
}

/** Barque tirée au sec : on voit dedans. */
export function rowboat(tint = TINTS.coral) {
  const image = new Raster(112, 66);
  const hull = (x, y, oy, k, ky) => {
    const u = (x + 0.5 - 56) / (52 * k);
    const v = (y + 0.5 - oy) / (18 * ky);
    return Math.abs(u) < 1 && Math.abs(v) < (1 - Math.abs(u) ** 2.4) ** 0.8;
  };
  layer(image, (one) => {
    for (let d = 17; d >= 0; d--)
      cover(one, 2, 4, 110, 64, (x, y) =>
        hull(x, y, 24 + d, 1 - d * 0.011, 1 - d * 0.013) ? (d > 12 ? tint[1] : d > 8 ? CREAM[x < 40 ? 4 : 3] : tint[clamp(4 - Math.floor(x / 34) - (d > 4 ? 1 : 0), 1, 4)]) : null,
      );
    cover(one, 2, 4, 110, 64, (x, y) => (hull(x, y, 24, 1, 1) ? WOOD[y < 22 ? 5 : 6] : null));
    cover(one, 2, 4, 110, 64, (x, y) => {
      if (!hull(x, y, 24, 0.91, 0.76)) return null;
      const plank = (y + 3) % 6 === 0;
      const deep = !hull(x, y - 6, 24, 0.91, 0.76);
      return deep ? WOOD[1] : plank ? WOOD[2] : WOOD[3];
    });
  });
  for (const x of [30, 54, 78]) {
    cover(image, x, 12, x + 9, 37, (px, y) => (!hull(px, y, 24, 0.95, 0.86) ? null : px === x || px === x + 8 ? INK : WOOD[px < x + 4 ? 6 : 5]));
    shade(image, x + 9, 14, x + 13, 36, 0.35, (px, y) => hull(px, y, 24, 0.91, 0.76));
  }
  layer(image, (one) => {
    for (let i = 0; i <= 60; i++) {
      const t = i / 60;
      const [x, y] = [lerp(16, 92, t), lerp(33, 16, t)];
      cover(one, x, y, x + 2, y + 3, (px, py) => BLEACH[py - Math.floor(y) === 0 ? 6 : py - Math.floor(y) === 1 ? 4 : 2]);
    }
    one.ellipse(95, 15.4, 8, 3.6, (x, y, u, v) => BLEACH[v < 0 ? 6 : 4]);
  });
  return image;
}

/** Chaise de surveillance : plateforme, échelle, et son auvent rayé dont on voit le dessus. */
export function chair(tint = TINTS.coral) {
  const image = new Raster(66, 116);
  const leg = (x0, y0, x1, y1, w = 5) =>
    layer(image, (one) => {
      for (let i = 0; i <= 80; i++) {
        const t = i / 80;
        const [x, y] = [lerp(x0, x1, t), lerp(y0, y1, t)];
        cover(one, x, y, x + w, y + 1.4, (px) => CREAM[px - Math.floor(x) < 2 ? 4 : px - Math.floor(x) < w - 1 ? 3 : 1]);
      }
    });
  leg(15, 62, 11, 100);
  leg(46, 62, 50, 100);
  leg(17, 22, 17, 62, 4);
  leg(45, 22, 45, 62, 4);
  cover(image, 14, 44, 52, 58, (x, y) => (x === 14 || x === 51 || y === 44 ? INK : CREAM[(y - 44) % 6 === 0 ? 1 : x < 32 ? 4 : 3]));
  cover(image, 10, 58, 56, 74, (x, y) => (x === 10 || x === 55 ? INK : y < 68 ? CREAM[(x - 10) % 8 === 0 ? 2 : y === 58 ? 2 : 4] : y === 68 ? CREAM[5] : y < 73 ? CREAM[2] : INK));
  leg(11, 74, 5, 110);
  leg(50, 74, 56, 110);
  for (const y of [82, 92, 102])
    cover(image, Math.round(lerp(14, 9, (y - 74) / 36)), y - 1, Math.round(lerp(52, 58, (y - 74) / 36)), y + 5, (x, py) =>
      py === y - 1 || py === y + 4 ? INK : CREAM[py === y ? 5 : py < y + 3 ? 3 : 1],
    );
  layer(image, (one) => {
    cover(one, 5, 5, 61, 29, (x, y) => {
      const cut = Math.max(0, (18 - y) * 0.32);
      if (x < 5 + cut || x >= 61 - cut) return null;
      const palette = Math.floor((x - 5) / 8) % 2 ? CREAM : tint;
      return y < 21 ? palette[clamp(4 - (x > 44 ? 1 : 0) - (y < 7 ? 1 : 0), 1, 5)] : y > 27 && (x - 5) % 8 > 5 ? null : palette[2];
    });
  });
  layer(image, (one) =>
    one.fill(
      23,
      78,
      43,
      98,
      (px, py) => {
        const d = Math.hypot(px - 33, py - 88);
        return d <= 9.4 && d >= 4.4;
      },
      (x, y, u, v) => {
        const sector = Math.floor((Math.atan2(v, u) + Math.PI + 0.4) / (Math.PI / 4)) % 2;
        return (sector ? CREAM : tint)[clamp(Math.round(3.2 - u - v), 1, 5)];
      },
    ),
  );
  return image;
}

export function sandcastle() {
  const SAND = ramp('#8a5c34 #b98548 #dcae69 #f0cd8c #fbe6b4 #fff6d6');
  const image = new Raster(68, 66);
  image.ellipse(34, 54, 31, 10, (x, y, u, v) => SAND[valueNoise(x / 3, y / 2, 3) > 0.2 ? 3 : v > 0.3 ? 1 : 2]);
  const tower = (cx, base, r, h) =>
    layer(
      image,
      (one) => {
        cover(one, cx - r - 2, base - h - 2, cx + r + 3, base + r, (x, y) => {
          const t = (y - base + h) / h;
          const half = r * lerp(0.86, 1.1, clamp(t, 0, 1));
          const u = (x + 0.5 - cx) / half;
          if (Math.abs(u) > 1 || y < base - h) return null;
          if (y > base + Math.sqrt(1 - u * u) * r * 0.45) return null;
          return SAND[clamp(Math.round(3.1 - u * 1.5 + valueNoise(x / 2, y / 2, 6) * 0.7), 1, 4)];
        });
        one.ellipse(cx, base - h, r * 1.02, r * 0.5, (x, y, u, v) => SAND[u * u + v * v > 0.5 ? 5 : 2]);
        for (let i = 0; i < 6; i++) {
          const a = (i / 6) * Math.PI * 2 + 0.3;
          const [x, y] = [Math.round(cx + Math.cos(a) * r * 0.84), Math.round(base - h + Math.sin(a) * r * 0.42)];
          cover(one, x - 1, y - 4, x + 2, y + 1, (px, py) => SAND[py === y - 4 ? 5 : px === x + 1 ? 2 : 4]);
        }
      },
      SAND[0],
    );
  tower(34, 38, 9, 22);
  layer(image, (one) => cover(one, 12, 38, 56, 55, (x, y) => SAND[y < 41 ? 5 : clamp(Math.round(3 + valueNoise(x / 2, y / 2, 2) * 0.8 - (x > 44 ? 1 : 0)), 2, 4)]), SAND[0]);
  tower(13, 51, 8, 15);
  tower(55, 51, 8, 15);
  cover(image, 29, 44, 39, 55, (x, y) => ((x - 33.5) ** 2 / 25 + (y - 49) ** 2 / 25 <= 1 || y > 49 ? '#6d3f2c' : null));
  layer(image, (one) => {
    cover(one, 34, 2, 36, 14, () => BLEACH[3]);
    one.polygon(
      [
        [36, 2],
        [47, 5.5],
        [36, 9],
      ],
      (x) => TINTS.coral[x < 40 ? 4 : 3],
    );
  });
  for (const [x, y] of [
    [22, 47],
    [45, 46],
    [12, 45],
  ])
    pixels(image, x, y, ['.a.', 'aba'], { a: '#ff9db0', b: '#e8446a' });
  return image;
}

export function bucket(tint = TINTS.blue, { snow = false } = {}) {
  const image = new Raster(40, 40);
  layer(image, (one) => {
    cover(one, 4, 12, 26, 36, (x, y) => {
      const t = clamp((y - 12) / 18, 0, 1);
      const half = lerp(10, 7.4, t);
      const u = (x + 0.5 - 15) / half;
      if (Math.abs(u) > 1 || y > 30 + Math.sqrt(1 - u * u) * 3.6) return null;
      return tint[clamp(Math.round(3.4 - u * 1.4 - (y > 22 && y < 26 ? -1 : 0)), 1, 5)];
    });
    one.ellipse(15, 12, 10, 5, tint[5]);
    one.ellipse(15, 12.4, 8, 3.6, (x, y, u, v) => (snow ? HEAP_SNOW : HEAP)[v < -0.2 ? 1 : 0]);
  });
  for (let i = 0; i <= 30; i++) {
    const a = Math.PI * (i / 30);
    image.set(15 - Math.cos(a) * 10, 11 - Math.sin(a) * 8, CREAM[3]);
    image.set(15 - Math.cos(a) * 10, 12 - Math.sin(a) * 8, CREAM[1]);
  }
  layer(image, (one) => {
    cover(one, 30, 6, 33, 26, (x) => TINTS.yellow[x === 30 ? 4 : x === 32 ? 1 : 3]);
    cover(one, 27, 4, 36, 8, (x, y) => TINTS.yellow[y < 6 ? 5 : 3]);
    one.ellipse(31.5, 30, 5, 6.4, (x, y, u, v) => TINTS.yellow[u + v < 0 ? 4 : 2]);
  });
  image.ellipse(31, 36.4, 7, 2.6, (x, y, u, v) => (snow ? HEAP_SNOW : HEAP)[v < 0 ? 0 : 1]);
  return image;
}

/** Rochers autour de la mare : place, taille et hauteur. */
export const TIDE_ROCKS = [[10, 22, 8, 5, 4], [22, 11, 8, 5, 5], [62, 12, 9, 5.4, 5], [72, 26, 7, 4.6, 4], [64, 41, 9, 5.6, 6], [40, 46, 8, 4.4, 3], [16, 39, 9, 5.4, 5]];
export function tidePool({ rocksOnly = false } = {}) {
  const image = new Raster(80, 52);
  if (!rocksOnly)
    image.fill(
      4,
      6,
      76,
      48,
      (px, py) => {
        const a = Math.atan2((py - 27) / 19, (px - 40) / 34);
        return Math.hypot((px - 40) / 34, (py - 27) / 19) <= 0.92 + Math.sin(a * 3 + 1) * 0.07 + Math.sin(a * 5) * 0.04;
      },
      (x, y, u, v) => {
        const d = Math.hypot(u, v);
        const n = valueNoise(x / 5, y / 4, 6) * 0.12;
        return ['#2f86c0', '#46a4d4', '#74c6e0', '#a9e2e6', '#d9b87c'][d + n > 0.9 ? 4 : d + n > 0.74 ? 3 : d + n > 0.52 ? 2 : d + n > 0.3 ? 1 : 0];
      },
    );
  if (!rocksOnly)
    for (const [x, y] of [
      [26, 18],
      [44, 15],
      [52, 26],
      [32, 30],
    ])
      pixels(image, x, y, ['..aaaa..', 'aa....aa'], { a: '#d9f4f7' });
  for (const [x, y, rx, ry, t] of TIDE_ROCKS)
    rock(image, [x, y, rx, ry, t], ROCKS, x);
  star(image, 47, 33, 5, TINTS.coral);
  return image;
}

function star(image, cx, cy, r, tint) {
  return layer(
    image,
    (one) =>
      one.fill(
        cx - r - 1,
        cy - r - 1,
        cx + r + 1,
        cy + r + 1,
        (px, py) => {
          const [dx, dy] = [px - cx, (py - cy) * 1.18];
          const a = Math.atan2(dy, dx) + Math.PI / 2;
          const k = Math.abs((((((a / (Math.PI * 2)) * 5) % 1) + 1) % 1) - 0.5) * 2;
          return Math.hypot(dx, dy) <= r * lerp(0.42, 1, k ** 1.5);
        },
        (x, y, u, v) => ((x + y) % 3 === 0 && Math.hypot(u, v) < 0.6 ? tint[5] : tint[clamp(Math.round(3.4 - u - v), 2, 4)]),
      ),
    tint[0],
  );
}

export function starfish(tint = TINTS.coral) {
  const image = new Raster(24, 22);
  return star(image, 12, 11, 9, tint);
}

export function shells() {
  const image = new Raster(30, 20);
  const shell = (cx, cy, r, P) =>
    layer(
      image,
      (one) => {
        one.fill(
          cx - r,
          cy - r,
          cx + r,
          cy + r * 0.7,
          (px, py) => ((px - cx) / r) ** 2 + ((py - cy) / (r * 0.86)) ** 2 <= 1 && py < cy + r * 0.62,
          (x, y, u, v) => {
            const a = Math.atan2(y - cy - r * 0.6, x + 0.5 - cx);
            return P[Math.floor((a + Math.PI) * 4.4) % 2 ? 4 : v < -0.3 ? 5 : 3];
          },
        );
        cover(one, cx - 2, cy + r * 0.4, cx + 2, cy + r * 0.4 + 3, () => P[2]);
      },
      P[0],
    );
  shell(10, 9, 8, ramp('#7a2c50 #b84a78 #e27aa0 #f3a2bd #fbcbd9 #ffeef2'));
  shell(22, 13, 5.4, ramp('#8b6a50 #c09a72 #e0c094 #f3dcb4 #fbeed2 #ffffff'));
  return image;
}

const GOLD = ramp('#26301f #46512a #6b7a2f #93a53b #bccb55 #eaf08f');
const DEEP = ramp('#0f3036 #17503f #24764a #41a04d #79c65a #c4ea80');
const RED = ramp('#4a1430 #7d2340 #b43a4e #dc5f62 #f28f80 #ffc4ac');
/** Trait fin, d'un point à l'autre par une courbe. */
const curve = ([x0, y0], [cx, cy], [x1, y1], t) => {
  const k = 1 - t;
  return [k * k * x0 + 2 * k * t * cx + t * t * x1, k * k * y0 + 2 * k * t * cy + t * t * y1];
};

/** Feuille allongée, posée à plat : claire en haut, sombre en bas, une nervure au milieu. */
const blade = (one, x, y, a, length, wide, colors) => {
  for (let k = 0; k <= length * 3; k++) {
    const t = k / (length * 3);
    const [px, py] = [x + Math.cos(a) * length * t, y + Math.sin(a) * length * t * 0.72];
    const half = wide * Math.sin(Math.PI * Math.min(1, 0.12 + t * 0.88)) ** 0.8;
    for (let w = -half; w <= half; w += 0.4) {
      const [qx, qy] = [px - Math.sin(a) * w, py + Math.cos(a) * w * 0.8];
      one.set(qx, qy, colors[Math.abs(w) < 0.4 ? 2 : clamp(Math.round(3.4 - (qy - py) * 0.9), 2, 5)]);
    }
  }
};

/** Algues laissées par la marée, trois touffes : sargasse à flotteurs, laminaires en éventail, algue rouge. */
export function seaweed() {
  return sheet(50, 32, 3, 1, (image, column) => {
    if (column === 0) {
      // Deux tiges qui se croisent, des feuilles de part et d'autre, des petites bulles d'air.
      const stem = (a, b, c, seed, leaves) => {
        const next = random(seed);
        for (let i = 1; i <= leaves; i++) {
          const t = i / (leaves + 0.6);
          const [x, y] = curve(a, b, c, t);
          const [px, py] = curve(a, b, c, t - 0.03);
          const way = Math.atan2(y - py, x - px);
          for (const s of i % 2 ? [-1, 1] : [1, -1]) layer(image, (one) => blade(one, x, y, way + s * (0.95 + next() * 0.35), 8.2 - t * 2.6 + next() * 1.4, 1.75, GOLD), GOLD[0]);
        }
        layer(image, (one) => blade(one, ...curve(a, b, c, 0.95), Math.atan2(c[1] - b[1], c[0] - b[0]), 7, 1.7, GOLD), GOLD[0]);
        layer(
          image,
          (one) => {
            for (let k = 0; k <= 80; k++) one.set(...curve(a, b, c, k / 80), GOLD[k % 9 < 4 ? 4 : 3]);
          },
          GOLD[1],
        );
        for (let i = 0; i < leaves; i++) {
          const [x, y] = curve(a, b, c, (i + 0.55) / leaves);
          const s = i % 2 ? 1 : -1;
          layer(image, (one) => one.ellipse(x + s * 1.6, y + s * 2.6, 1.7, 1.7, (px, py, u, v) => GOLD[u + v < -0.2 ? 5 : u + v < 0.7 ? 4 : 2]), GOLD[1]);
        }
      };
      stem([45, 24], [33, 27], [20, 24], 3, 3);
      stem([43, 23], [27, 8], [7, 9], 9, 5);
      stem([36, 20], [22, 20], [6, 26], 4, 3);
    } else if (column === 1) {
      // Longues feuilles couchées par la vague : leurs bords ondulent, une nervure claire les partage.
      const frond = (a, b, c, wide, seed) =>
        layer(
          image,
          (one) => {
            const steps = 260;
            for (let k = 0; k <= steps; k++) {
              const t = k / steps;
              const [[x, y], [px, py]] = [curve(a, b, c, t), curve(a, b, c, Math.max(0, t - 0.02) + (t === 0 ? -0.02 : 0))];
              const way = Math.atan2(y - py, x - px);
              const fold = Math.sin(t * 25 + seed);
              const half = wide * Math.min(1, 0.3 + t * 3.2) * Math.min(1, (1 - t) * 3.4) + fold * 0.85 * Math.min(1, t * 4, (1 - t) * 4);
              for (let s = -half; s <= half; s += 0.25) {
                const u = s / Math.max(0.6, half);
                const lit = -Math.cos(way) * u;
                const tone = Math.abs(s) < 0.45 && t < 0.86 ? 5 : clamp(Math.round(3 + lit * 0.9 + fold * 0.55), 2, 4);
                one.set(x - Math.sin(way) * s, y + Math.cos(way) * s * 0.8, DEEP[tone]);
              }
            }
          },
          DEEP[1],
        );
      frond([7, 17], [16, 1], [31, 3.4], 2.1, 1);
      frond([7, 18], [14, 32], [28, 28.6], 2.1, 4);
      frond([7, 17], [25, 6], [45, 10], 2.5, 2.4);
      frond([7, 18], [23, 28], [43, 24.6], 2.5, 0.4);
      frond([6, 17.5], [25, 14], [47, 17.6], 2.7, 3.3);
      layer(image, (one) => one.ellipse(6, 17.5, 3, 2.7, (px, py, u, v) => DEEP[clamp(Math.round(2.6 - u - v * 1.6), 1, 4)]), DEEP[0]);
    } else {
      const own = new Raster(50, 32);
      const paint = (px, py, a, length, r, depth) => {
        const [ex, ey] = [px + Math.cos(a) * length, py + Math.sin(a) * length * 0.72];
        own.stroke(
          [px, py],
          [(px + ex) / 2 + Math.sin(a) * 1.2, (py + ey) / 2 - 0.8],
          [ex, ey],
          r,
          r * 0.86,
          (qx, qy) => RED[clamp(Math.round(2.3 + (2 - depth) * 0.8 + valueNoise(qx / 2.4, qy / 2, 6) * 0.8), 1, 5)],
        );
        if (depth > 0) {
          paint(ex, ey, a - 0.62, length * 0.72, r * 0.84, depth - 1);
          paint(ex, ey, a + 0.52, length * 0.7, r * 0.84, depth - 1);
        }
      };
      for (const a of [-2.75, -2.05, -1.35, -0.7, -0.1]) paint(24, 25, a, 9.8, 1.4, 2);
      outline(own, RED[0]);
      image.blit(own);
    }
  });
}

export function ring(tint = TINTS.coral) {
  const image = new Raster(58, 38);
  image.ellipse(29, 22, 27, 13, [255, 255, 255, 120]);
  image.ellipse(29, 21.4, 25.4, 11.8, [70, 150, 205, 150]);
  const [rx, ry, hx, hy] = [23.5, 12.4, 11.4, 5.6];
  return layer(image, (one) => {
    for (let d = 4; d >= 0; d--)
      one.fill(
        4,
        2,
        54,
        34,
        (px, py) => {
          const [u, v] = [(px - 29) / rx, (py - 15 - d) / ry];
          const [a, b] = [(px - 29) / hx, (py - 15 - d) / hy];
          return u * u + v * v <= 1 && a * a + b * b >= 1;
        },
        (x, y) => {
          const [u, v] = [(x + 0.5 - 29) / rx, (y + 0.5 - 15 - d) / ry];
          const wedge = Math.floor((Math.atan2(v, u) + Math.PI + 0.4) / (Math.PI / 4)) % 2;
          const rim = Math.hypot(u, v);
          return (wedge ? CREAM : tint)[d > 1 ? 2 : clamp(Math.round(3.5 - u * 0.8 - v * 0.7 - (rim > 0.9 ? 1 : 0) + (rim > 0.64 && rim < 0.8 && v < 0.1 ? 1 : 0)), 1, 5)];
        },
      );
  });
}

/** Bouée de balisage : une boule rayée, son anneau, et l'eau qui la mange à mi-hauteur. */
export function buoy() {
  const image = new Raster(30, 32);
  image.ellipse(15, 24, 14, 6, [255, 255, 255, 130]);
  image.ellipse(15, 23.6, 12, 4.8, [70, 150, 205, 150]);
  layer(image, (one) => {
    one.ellipse(15, 6, 3.6, 3.6, (x, y, u, v) => (u * u + v * v < 0.3 ? null : CREAM[u + v < 0 ? 4 : 1]));
    one.ellipse(15, 17, 10, 9.4, (x, y, u, v) => {
      const band = v + (1 - u * u) * 0.24;
      return (band > 0.12 && band < 0.52 ? CREAM : TINTS.coral)[clamp(Math.round(3.4 - u * 1.3 - v * 1.1 + (Math.hypot(u + 0.42, v + 0.5) < 0.26 ? 1.4 : 0)), 1, 5)];
    });
    cover(one, 13, 8, 17, 10, (x) => TINTS.coral[x < 15 ? 3 : 1]);
  });
  cover(image, 2, 25, 28, 32, (x, y) => (image.opaque(x, y) ? (y === 25 ? [214, 240, 250] : [58, 146, 206]) : null));
  return image;
}

/** Promenade : lattes de bois blanchi entre deux longrines, qui se raccordent en hauteur. */
export function boardwalk() {
  const image = new Raster(76, 32);
  cover(image, 8, 0, 68, 32, (x, y) => {
    const n = Math.floor(y / 8);
    const k = y % 8;
    if (x === 8 || x === 67) return INK;
    if (k === 7) return BLEACH[1];
    if (x === 14 || x === 61) return k === 2 || k === 3 ? BLEACH[1] : BLEACH[4];
    const own = [0.8, -0.6, 0.2, -0.1][n];
    return BLEACH[clamp(Math.round(4 + own + (k === 0 ? 1 : 0) - (k === 6 ? 0.7 : 0) + valueNoise(x / 9 + n * 7, k * 1.2, 2) * 0.7), 2, 6)];
  });
  const next = random(3);
  for (let i = 0; i < 26; i++) {
    const side = next() < 0.5 ? 6 + next() * 5 : 65 + next() * 5;
    image.ellipse(side, next() * 32, 2.4 + next() * 2, 1.4, next() < 0.5 ? '#f5da98' : '#fbe8b4');
  }
  return image;
}

/** La jetée part du sable : une marche épaisse, un caillebotis à demi enseveli qui y mène, et des congères contre les poteaux. */
const LANDING = 40;
export function seaPier(snow = false) {
  const deck = pier();
  const image = new Raster(deck.width, deck.height + LANDING);
  const SAND = snow ? ['#a5aec8', '#c6cfe0', '#e6edf5', '#ffffff'] : ['#c99a5a', '#e2b873', '#f0cd8c', '#f9e2ae'];
  // Trois planches de caillebotis, chacune un peu de travers, posées à même le sable.
  for (const [n, [x0, x1, y0]] of [[35, 90, 3], [32, 94, 14], [36, 95, 25]].entries()) {
    cover(image, x0 + 2, y0 + 8, x1 + 2, y0 + 10, () => SAND[0]);
    cover(image, x0, y0, x1, y0 + 9, (x, y) => {
      const k = y - y0;
      if (x === x0 || x === x1 - 1 || k === 0 || k === 8) return INK;
      if (k > 5) return BLEACH[k === 6 ? 2 : 1];
      return BLEACH[clamp(Math.round(4 + (k === 1 ? 1 : 0) + valueNoise(x / 9 + n * 6, k, 4) * 0.8), 3, 6)];
    });
  }
  image.blit(deck, 0, LANDING);
  // Le nez de la marche : un madrier clair, sa face dans l'ombre, chevillé aux deux bouts.
  cover(image, 10, LANDING - 4, 118, LANDING + 7, (x, y) => {
    const k = y - LANDING + 4;
    if (x === 10 || x === 117 || k === 0 || k === 10) return INK;
    if (k === 5) return BLEACH[1];
    const peg = (x - 18) ** 2 + (k - 3) ** 2 < 3 || (x - 109) ** 2 + (k - 3) ** 2 < 3;
    return peg ? BLEACH[0] : BLEACH[clamp(Math.round((k < 5 ? 5.4 : 2.6) + valueNoise(x / 11, k, 8) * 0.8), 1, 6)];
  });
  // Le sable que le vent pousse contre le bois.
  const drift = (cx, cy, rx, ry) =>
    image.ellipse(cx, cy, rx, ry, (x, y, u, v) => SAND[clamp(Math.round(2.4 - v * 1.1 - u * 0.4 + valueNoise(x / 4, y / 3, 5) * 0.7), 0, 3)]);
  for (const [cx, cy, rx, ry] of [[7, 47, 7, 6], [121, 48, 7, 7], [6, 57, 4, 6], [122, 60, 4, 7], [35, 11, 5, 3], [94, 22, 6, 3], [36, 33, 5, 3]]) drift(cx, cy, rx, ry);
  return image;
}

/** Jetée : large plancher, garde-corps bas, pieux dans la mer. */
export function pier(length = 214, width = 104, posts = 4) {
  const image = new Raster(width + 24, length + 30);
  const [x0, x1] = [12, 12 + width];
  const water = length + 21;
  cover(image, x0 + 3, length, x1 - 3, length + 14, (x, y) => (y > length + 11 ? INK : BLEACH[y < length + 9 ? 1 : 0]));
  cover(image, x0, 0, x1, length, (x, y) => {
    const n = Math.floor(y / 9);
    const k = y % 9;
    if (x === x0 || x === x1 - 1) return INK;
    if (k === 8) return BLEACH[1];
    const joint = (x + n * 41) % 58 === 0;
    if (joint) return BLEACH[1];
    const own = ((n * 7919 + Math.floor((x + n * 41) / 58) * 104729) % 17) / 17;
    const grain = valueNoise(x / 9 + n * 5, k * 1.1, 2);
    return BLEACH[clamp(Math.round(4 + (k === 0 ? 1 : 0) + (own > 0.75 ? 0.9 : own < 0.25 ? -0.9 : 0) + grain * 0.7), 2, 6)];
  });
  cover(image, x0, length, x1, length + 9, (x, y) => (x === x0 || x === x1 - 1 || y === length + 8 ? INK : y === length ? BLEACH[6] : y < length + 3 ? BLEACH[4] : BLEACH[2]));
  const gap = Math.floor((length - 20) / posts);
  // L'ombre du garde-corps de gauche court sur le plancher.
  shade(image, x0 + 4, 10, x0 + 9, length - 14, 0.3);
  for (let y = 0; y <= length - 20; y += gap) shade(image, x0 + 6, y + 14, x0 + 18, y + 26, 0.3, (x, py) => py - y - 14 > (x - x0 - 6) * 0.2);
  for (const side of [x0 - 4, x1 - 6]) {
    cover(image, side + 2, 8, side + 8, length - 14, (x, y) => (x === side + 2 || x === side + 7 ? INK : BLEACH[x === side + 3 ? 6 : x === side + 6 ? 2 : 5]));
    for (let y = 0; y < length - 20; y += gap) if (y < gap * posts) square(image, side, y, 10, 26, BLEACH);
    pile(image, side, length - 18, water, 10, BLEACH);
  }
  return image;
}
