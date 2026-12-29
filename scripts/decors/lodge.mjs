// Bâtiments en vue plongeante : le toit se voit d'en haut, l'aile avance vers nous, la terrasse montre son plancher.
import { Raster, clamp, lerp, valueNoise, cover, INK } from './kit.mjs';
import { LEAF, WOOD, foliage, outline, pixels, ramp, sprinkle } from './art.mjs';
import { BLOOMS, PLANK, PLASTER, SLATE, STONE, archDoor, beam, boards, hash, shade, stones, wallLamp, windowPane } from './build.mjs';

const inside = (points) => (x, y) => {
  let hit = false;
  const [px, py] = [x + 0.5, y + 0.5];
  for (let i = 0, j = points.length - 1; i < points.length; j = i++) {
    const [xi, yi] = points[i],
      [xj, yj] = points[j];
    if (yi > py !== yj > py && px < ((xj - xi) * (py - yi)) / (yj - yi) + xi) hit = !hit;
  }
  return hit;
};

const box = (points) => [Math.min(...points.map((p) => p[0])), Math.min(...points.map((p) => p[1])), Math.max(...points.map((p) => p[0])), Math.max(...points.map((p) => p[1]))];

/** Un bardeau : `s` descend la pente, `t` suit le rang. */
function tile(colors, s, t, { row = 7, wide = 9, seed = 1, base: wanted = 3 } = {}) {
  const base = Math.round(wanted + hash(Math.floor(s / row), Math.floor(t / 23), 6) * 0.4 - 0.2);
  const r = Math.floor(s / row);
  const k = s - r * row;
  const shifted = t + (((r % 2) + 2) % 2) * (wide / 2) + Math.floor(hash(r, seed) * 3) + wide * 60;
  const i = Math.floor(shifted / wide);
  const u = shifted - i * wide;
  const own = hash(i, r, seed);
  const tone = base + (own > 0.8 ? 1 : own < 0.2 ? -1 : 0);
  if (k < 1) return colors[clamp(base - 2, 0, 6)];
  if (u < 1) return colors[clamp(base - 2, 0, 6)];
  if (k < 2) return colors[clamp(tone - 1, 0, 6)];
  if (u < 2 || (k < 3 && u < wide * 0.6)) return colors[clamp(tone + 1, 1, 6)];
  if (k >= row - 1) return colors[clamp(tone + (u > wide - 2 ? -2 : -1), 0, 6)];
  return colors[clamp(tone, 0, 6)];
}

/** Pan de toit quelconque, avec le liseré sombre de son contour. */
export function plane(image, points, colors, coordinates, options = {}) {
  const shape = inside(points);
  const [x0, y0, x1, y1] = box(points);
  return cover(image, x0 - 1, y0 - 1, x1 + 1, y1 + 1, (x, y) => {
    if (!shape(x, y)) return null;
    const [s, t, tone = 0] = coordinates(x, y);
    return tile(colors, s, t, { ...options, base: (options.base ?? 3) + tone });
  });
}

/** Trait épais entre deux points : planche de rive ou faîtage, éclairé sur le dessus. */
export function ledge(image, [x0, y0], [x1, y1], thick, colors, { ink = INK, light = 5 } = {}) {
  const [dx, dy] = [x1 - x0, y1 - y0];
  const length = Math.hypot(dx, dy);
  const [nx, ny] = [-dy / length, dx / length];
  const [a, b] = [Math.min(x0, x1) - thick - 2, Math.min(y0, y1) - thick - 2];
  return cover(image, a, b, Math.max(x0, x1) + thick + 2, Math.max(y0, y1) + thick + 2, (x, y) => {
    const [px, py] = [x + 0.5 - x0, y + 0.5 - y0];
    const along = (px * dx + py * dy) / length;
    const across = Math.abs(px * nx + py * ny) * 2;
    const side = px * nx + py * ny;
    if (along < -0.6 || along > length + 0.6 || across > thick + 1.6) return null;
    if (across > thick - 0.2) return ink;
    const grain = valueNoise(along / 6, side, 3);
    return colors[clamp(light - Math.round((side / thick + 0.5) * 2.2) + (grain > 0.5 ? 1 : 0), 1, colors.length - 1)];
  });
}

/** Plancher vu d'en haut, puis son chant : la terrasse a une épaisseur. */
function deck(image, x0, y0, x1, y1, drop = 7) {
  cover(image, x0, y0, x1, y1, (x, y) => {
    const n = Math.floor((x - x0) / 7);
    const u = (x - x0) % 7;
    const grain = valueNoise(x / 1.8 + n * 7, y / 7, 3);
    if (u === 0) return WOOD[2];
    const joint = (y + Math.floor(hash(n, 4) * 20)) % 23 === 0;
    return joint ? WOOD[2] : WOOD[clamp(5 + (u === 1 ? 1 : 0) + (hash(n, 2) > 0.7 ? -1 : 0) + (grain > 0.5 ? 0 : grain < -0.45 ? -1 : 0), 3, 6)];
  });
  cover(image, x0, y1, x1, y1 + drop, (x, y) => {
    const k = y - y1;
    if (k === 0) return WOOD[6];
    if (k === 1) return WOOD[4];
    if (k === 2) return WOOD[2];
    const u = (x - x0) % 16;
    return u < 4 ? WOOD[u === 0 ? 4 : u === 3 ? 1 : 3] : '#2a1622';
  });
  for (let x = x0 - 1; x <= x1; x++) {
    image.set(x, y1 + drop, INK);
  }
  for (let y = y0; y <= y1 + drop; y++) {
    image.set(x0 - 1, y, INK);
    image.set(x1, y, INK);
  }
  return image;
}

/** Marches : dessus clair, contremarche sombre. */
function stairs(image, cx, y, half, count = 3, colors = WOOD) {
  for (let i = 0; i < count; i++) {
    const top = y + i * 6;
    cover(image, cx - half, top, cx + half, top + 6, (x) => null);
    cover(image, cx - half, top, cx + half, top + 7, (x, py) => {
      const k = py - top;
      if (x === cx - half || x === cx + half - 1) return INK;
      return k < 4 ? colors[k === 0 ? 6 : 5] : k === 4 ? colors[3] : colors[1];
    });
  }
  for (let x = cx - half; x < cx + half; x++) image.set(x, y + count * 6 + 1, INK);
  return image;
}

/** Poteau carré : une tête vue d'en haut, une face claire, un flanc à l'ombre. */
export function square(image, x, y, w, h, colors = WOOD) {
  const top = Math.max(3, Math.round(w * 0.55));
  cover(image, x - 1, y - 1, x + w + 1, y + h + 1, () => INK);
  cover(image, x, y, x + w, y + top, (px, py) => (py === y || px === x ? colors[6] : colors[5]));
  cover(image, x, y + top, x + w, y + h, (px, py) => {
    const u = px - x;
    const grain = valueNoise(px + x * 3, py / 5, 5);
    return py === y + top ? colors[2] : colors[u === 0 ? 4 : u >= w - Math.max(1, Math.round(w * 0.3)) ? 1 : clamp(3 + (grain > 0.5 ? 1 : grain < -0.5 ? -1 : 0), 2, 4)];
  });
  return image;
}

export function railing(image, x0, x1, y, { height = 15, every = 22 } = {}) {
  const count = Math.max(1, Math.round((x1 - x0) / every));
  for (const dy of [height - 5, height - 11])
    cover(image, x0, y - dy - 1, x1, y - dy + 4, (x, py) => {
      const k = py - (y - dy);
      return k === -1 || k === 3 ? INK : k === 0 ? WOOD[6] : k === 1 ? WOOD[4] : WOOD[2];
    });
  for (let i = 0; i <= count; i++) square(image, Math.round(lerp(x0, x1 - 5, i / count)), y - height, 5, height);
  return image;
}

export function barrel(image, cx, y, { rx = 8, h = 18, fill = null } = {}) {
  const ry = rx * 0.48;
  cover(image, cx - rx - 2, y - h - ry - 1, cx + rx + 2, y + ry + 1, (x, py) => {
    const t = (py - (y - h)) / h;
    const bulge = rx + Math.sin(clamp(t, 0, 1) * Math.PI) * 1.3;
    const u = (x + 0.5 - cx) / bulge;
    if (Math.abs(u) > 1.12) return null;
    const low = y + Math.sqrt(Math.max(0, 1 - u * u)) * ry * 0.9;
    if (py > low + 0.6 || py < y - h) return null;
    if (Math.abs(u) > 0.98 || py > low - 0.4) return INK;
    const curve = Math.sqrt(1 - Math.min(1, u * u)) * ry * 0.9;
    const k = py - curve - (y - h);
    const hoop = Math.abs(k - 3) < 1.1 || Math.abs(k - h + 4) < 1.1;
    if (hoop) return ['#5d5870', '#8d89a0', '#c6c3d2', '#77728a'][u < -0.6 ? 1 : u < 0 ? 2 : u < 0.5 ? 1 : 0];
    const slat = Math.floor((Math.asin(clamp(u, -1, 1)) + 1.57) * 3.2);
    const s2 = Math.floor((Math.asin(clamp((x - 0.5 - cx) / bulge, -1, 1)) + 1.57) * 3.2);
    return slat !== s2 ? WOOD[1] : WOOD[clamp(Math.round(3.4 - u * 1.7), 1, 5)];
  });
  image.ellipse(cx, y - h, rx, ry, (x, py, u, v) => {
    const d = u * u + v * v;
    if (d > 0.86) return INK;
    if (d > 0.55) return WOOD[v < 0 ? 5 : 6];
    return fill ? fill(x, py, u, v) : (x - Math.round(cx)) % 4 === 0 ? WOOD[2] : WOOD[4];
  });
  return image;
}

/** Aile dont le faîtage vient vers nous : deux pans, l'un au soleil, l'autre à l'ombre. */
function wingRoof(image, { cx, half, apex, eave, back, reach, colors, seed = 3 }) {
  const slope = (eave - apex) / half;
  const front = (x) => apex + Math.abs(x + 0.5 - cx) * slope;
  const left = [
    [cx, apex],
    [cx, back],
    [cx - half, eave - reach],
    [cx - half, eave],
  ];
  const right = [
    [cx, apex],
    [cx, back],
    [cx + half, eave - reach],
    [cx + half, eave],
  ];
  plane(image, left, colors, (x, y) => [cx - x - 1, front(x) - y], { row: 6, wide: 9, seed, base: 4 });
  plane(image, right, colors, (x, y) => [x - cx, front(x) - y], { row: 6, wide: 9, seed: seed + 5, base: 2 });
  // Noues, là où elle rejoint le grand toit.
  for (const side of [-1, 1])
    for (let i = 0; i <= 80; i++) {
      const t = i / 80;
      const [x, y] = [lerp(cx, cx + side * half, t), lerp(back, eave - reach, t)];
      image.set(x, y, colors[0]);
      image.set(x, y - 1, colors[side < 0 ? 1 : 0]);
    }
  // Faîtage arrondi.
  cover(image, cx - 3, back - 1, cx + 3, apex + 2, (x, y) => {
    const u = x - (cx - 3);
    return u === 0 || u === 5 ? colors[0] : (y - back) % 9 === 0 ? colors[1] : colors[u === 1 ? 6 : u === 2 ? 5 : u === 3 ? 4 : 3];
  });
  // Rives : le chant du toit, tourné vers nous.
  ledge(image, [cx - half, eave + 2.5], [cx, apex + 2.5], 5, WOOD, { light: 6 });
  ledge(image, [cx, apex + 2.5], [cx + half, eave + 2.5], 5, WOOD, { light: 4 });
  square(image, cx - 3, apex - 4, 6, 10);
  return front;
}

export function chimneyTop(image, x, y, w, h, colors = STONE) {
  cover(image, x - 1, y, x + w + 1, y + h, () => colors[0]);
  cover(image, x, y + 6, x + w, y + h, stones(colors, { top: y + 6, row: 7, seed: 9 }));
  shade(image, x + Math.round(w * 0.64), y + 6, x + w, y + h, 0.34);
  cover(image, x - 3, y - 6, x + w + 3, y + 10, (px, py) => {
    const e = px === x - 3 || px === x + w + 2 || py === y - 6 || py === y + 9;
    if (e) return colors[0];
    if (py >= y + 5) return colors[px > x + w * 0.6 ? 2 : 3];
    const hole = px > x + 1 && px < x + w - 2 && py > y - 3 && py < y + 2;
    return hole ? (py === y - 2 ? '#15101c' : '#2a2233') : colors[py === y - 5 ? 5 : 4];
  });
  return image;
}

export const hedge = (image, list, colors) => {
  for (const [x, y, rx, ry, seed] of list) {
    const part = new Raster(image.width, image.height);
    foliage(
      part,
      [
        [x - rx * 0.5, y, rx * 0.6, ry * 0.72],
        [x + rx * 0.5, y, rx * 0.6, ry * 0.72],
        [x, y - ry * 0.45, rx * 0.62, ry * 0.7],
        [x, y + ry * 0.25, rx * 0.72, ry * 0.7],
      ],
      colors,
      seed ?? x,
      { gap: 2.8, contrast: 1.35 },
    );
    outline(part, colors[0]);
    image.blit(part);
  }
  return image;
};

/** Repères du bâtiment, pour ce que l'on y ajoute (scripts/decors/renovation.mjs). */
export const LODGE = { L: 30, R: 178, cx: 104, ridge: 42, eave: 120, base: 176, front: 206, wingBase: 190, apex: 84, wingEave: 140, half: 45 };

/** `works` : l'état des lieux tant que les travaux ne sont pas finis, dessiné couche après couche. */
export function lodge({ roof = SLATE, emblem, leaf = LEAF.summer, wall = PLANK, gableWall = PLASTER, bloom = '#ff9cc0', works = null } = {}) {
  const image = new Raster(208, 232);
  const [L, R, cx] = [30, 178, 104];
  const [backTop, ridge, eave, base, front] = [28, 42, 120, 176, 206];
  const half = 45;
  // Versant arrière, qui fuit vers le haut.
  plane(
    image,
    [
      [L + 8, backTop],
      [R - 8, backTop],
      [R + 1, ridge],
      [L - 1, ridge],
    ],
    roof,
    (x, y) => [(ridge - y) * 1.6, x],
    { row: 6, seed: 8, base: 2 },
  );
  // Grand versant.
  plane(
    image,
    [
      [L - 1, ridge],
      [R + 1, ridge],
      [R + 13, eave],
      [L - 13, eave],
    ],
    roof,
    (x, y) => [y - ridge, x + ((x - 104) * (eave - y)) / 420, y > eave - 12 ? -0.4 : y < ridge + 16 ? 0.6 : 0],
    { row: 8, wide: 10, seed: 5 },
  );
  shade(image, L - 13, eave - 5, R + 13, eave, 0.16);
  cover(image, L - 3, ridge - 3, R + 3, ridge + 4, (x, y) => {
    const k = y - ridge + 3;
    return k === 0 || k === 6 ? roof[0] : (x - L) % 11 === 0 ? roof[1] : roof[[6, 6, 5, 4, 3, 2][k]];
  });
  for (const [side, x0, x1] of [
    [-1, L - 1, L - 13],
    [1, R + 1, R + 13],
  ])
    ledge(image, [x0, ridge], [x1, eave + 2], 5, WOOD, { light: side < 0 ? 6 : 3 });
  works?.roof?.(image, leaf);
  chimneyTop(image, R - 32, 18, 18, 46);
  shade(image, R - 13, 52, R - 2, 76, 0.32, (x, y) => x - (R - 13) < (y - 50) * 0.7);
  // Mur du fond, dans l'ombre de l'avant-toit.
  cover(image, L, eave, R, base, boards(wall, { top: eave, board: 8, seed: 3 }));
  for (const x of [L, R - 7]) {
    cover(image, x - 1, eave, x + 8, base, () => INK);
    beam(image, x, eave, 7, base - eave, WOOD, x);
  }
  cover(image, L - 14, eave, R + 14, eave + 7, (x, y) => {
    const k = y - eave;
    if (x === L - 14 || x === R + 13) return INK;
    return k === 0 ? WOOD[6] : k === 1 ? WOOD[5] : k < 4 ? WOOD[4] : k === 4 ? WOOD[2] : INK;
  });
  shade(image, L, eave + 6, R, eave + 16, 0.46);
  for (const [i, x] of [L + 11, R - 30].entries()) {
    const box = leaf === LEAF.snow ? [['#ffffff', '#ebf5fc', '#cfe2f3']] : BLOOMS;
    windowPane(image, x, eave + 18, 19, 21, works?.window?.(i, leaf) ?? { box, leaf });
  }
  works?.wall?.(image, leaf);
  // Terrasse.
  deck(image, L - 9, base, R + 9, front);
  works?.deck?.(image, leaf);
  shade(image, L - 9, base, R + 9, base + 5, 0.34);
  // L'aile : son toit, son pignon et la porte.
  const wingBase = base + 14;
  const [apex, wingEave] = [84, eave + 20];
  const wallHalf = half - 8;
  shade(image, cx + half - 8, eave + 8, cx + half + 1, base + 16, 0.3);
  const line = (x) => apex + (Math.abs(x + 0.5 - cx) * (wingEave - apex)) / half;
  const plaster = (x, y) => {
    const n = valueNoise(x / 6, y / 4, 3) + valueNoise(x / 2, y / 2, 5) * 0.4;
    return gableWall[n > 0.75 ? 5 : n < -0.7 ? 3 : 4];
  };
  cover(image, cx - wallHalf - 1, apex, cx + wallHalf + 1, wingBase, (x, y) =>
    y < line(x) ? null : x === cx - wallHalf - 1 || x === cx + wallHalf ? INK : y >= wingBase - 9 ? stones(STONE, { top: wingBase - 9, row: 9, seed: 8 })(x, y) : plaster(x, y),
  );
  shade(image, cx - wallHalf, apex, cx + wallHalf, wingBase, 0.36, (x, y) => y >= line(x) && y - line(x) < 13);
  for (const x of [cx - wallHalf, cx + wallHalf - 6]) {
    cover(image, x - 1, wingEave + 2, x + 7, wingBase, () => INK);
    beam(image, x, wingEave + 2, 6, wingBase - wingEave - 2, WOOD, x);
  }
  wingRoof(image, { cx, half, apex, eave: wingEave, back: ridge + 10, reach: 22, colors: roof });
  shade(image, cx, ridge + 10, cx + half + 10, eave, 0.24, (x, y) => {
    const t = (x - cx) / half;
    const v = lerp(ridge + 10, wingEave - 22, t);
    return y < v - 1 && y > v - 9 - t * 3;
  });
  works?.gable?.(image, leaf);
  if (works?.emblem) works.emblem(image, emblem);
  else emblem?.(image, cx, apex);
  archDoor(image, cx - 12, wingBase - 41, 24, 41, PLANK, { lit: works?.isLit ?? true });
  wallLamp(image, cx - 25, wingBase - 34);
  wallLamp(image, cx + 20, wingBase - 34);
  shade(image, cx - wallHalf - 2, wingBase, cx + wallHalf + 6, wingBase + 4, 0.34);
  // Paillasson.
  if (!works?.isBare)
    cover(image, cx - 10, wingBase + 3, cx + 10, wingBase + 11, (x, y) =>
      x === cx - 10 || x === cx + 9 || y === wingBase + 3 || y === wingBase + 10 ? '#7c2f3a' : (x + y) % 3 === 0 ? '#c9553f' : '#e07a4e',
    );
  works?.front?.(image, leaf);
  barrel(image, L + 2, front - 7, { rx: 8, h: 15, fill: (x, y, u, v) => LEAF.summer[2] });
  hedge(image, [[L + 2, front - 25, 9, 6, 4]], leaf);
  if (leaf !== LEAF.snow) sprinkle(image, 5, 5, ['ab', 'bc'], { a: BLOOMS[0][0], b: BLOOMS[0][1], c: BLOOMS[0][2] }, (x, y) => x < L + 12 && y < front - 18 && y > front - 32);
  square(image, R - 14, front - 24, 15, 19, PLANK);
  cover(image, R - 14, front - 11, R + 1, front - 9, () => PLANK[1]);
  if (works?.railings) works.railings(image, leaf);
  else {
    railing(image, L - 9, cx - 20, front + 2);
    railing(image, cx + 20, R + 9, front + 2);
  }
  stairs(image, cx, front, 17, 3);
  works?.end?.(image, leaf);
  outline(image, INK);
  if (works?.plants) return works.plants(image, leaf);
  hedge(
    image,
    [
      [L - 13, front + 6, 14, 10, 3],
      [L + 14, front + 9, 11, 8, 6],
      [R - 12, front + 9, 11, 8, 9],
      [R + 13, front + 5, 14, 10, 12],
    ],
    leaf,
  );
  sprinkle(image, 12, 21, ['.a.', 'aba', '.a.'], { a: bloom, b: '#ffe58a' }, (x, y) => y > front - 2 && (x < cx - 24 || x > cx + 24));
  return image;
}

/** La porte qui s'ouvre vers l'intérieur : entrouverte, à demi, grande ouverte. Tout s'aligne sur celle de `lodge`. */
export const DOORWAY = { width: 44, height: 58, steps: 3 };

/** Ce que l'on aperçoit de l'entrée : un mur chaud sous sa lampe, un plancher qui s'éloigne, un tapis, et l'escalier des chambres. */
const HALL = ramp('#4a2622 #7d4227 #b06a34 #d8984a #f2c270 #ffe3a0 #fff6d6');
function hall(x, y, { cx, top, foot }) {
  const rise = foot - y;
  if (rise <= 9) {
    // Le plancher : des lames qui se resserrent vers le fond, et un tapis au milieu.
    const u = (x + 0.5 - cx) / (0.66 + (9 - rise) * 0.05);
    if (Math.abs(u) < 6.4) return Math.abs(u) > 5 ? '#7c2f3a' : rise % 3 === 1 ? '#a83f42' : '#cf5a4a';
    return HALL[Math.abs(((u + 60) % 5) - 2.5) > 2.1 ? 1 : rise > 6 ? 2 : 3];
  }
  // L'escalier des chambres, à droite : une marche tous les trois pixels.
  const stair = x - (cx + 2);
  if (stair >= 0 && rise < 13 + Math.floor(stair / 3) * 4) return (rise - 13) % 4 === 3 || rise === 12 + Math.floor(stair / 3) * 4 ? HALL[5] : stair % 3 === 0 ? HALL[1] : HALL[2];
  if (rise <= 15) return rise === 15 ? HALL[4] : (x + 60) % 4 === 0 ? HALL[1] : HALL[2];
  const glow = Math.hypot(x + 0.5 - (cx - 3), (y - top - 12) * 0.9);
  return HALL[clamp(Math.round(6.2 - glow / 4.6 + valueNoise(x / 3, y / 3, 4) * 0.35), 2, 5)];
}

export function doorway() {
  const { width, height, steps } = DOORWAY;
  const image = new Raster(width * steps, height);
  // Dans l'image de l'auberge, la porte va de x 92 à 116 et de y 149 à 190.
  const [wide, tall] = [24, 41];
  for (let step = 0; step < steps; step++) {
    const left = step * width + 10;
    const cx = left + wide / 2;
    const foot = tall;
    const r = wide / 2;
    const isIn = (x, y) => x >= left && x < left + wide && y >= 0 && y < foot && (y + 0.5 >= r || (x + 0.5 - cx) ** 2 + (y + 0.5 - r) ** 2 <= r * r);
    // Le battant tourne sur ses gonds, à gauche : il n'en reste qu'une tranche.
    const leaf = [17, 10, 5][step];
    cover(image, left, 0, left + wide, foot, (x, y) => {
      if (!isIn(x, y)) return null;
      if (!isIn(x - 1, y) || !isIn(x + 1, y) || !isIn(x, y - 1)) return INK;
      const u = x - left;
      if (u < leaf) {
        // Plus elle est ouverte, plus elle s'enfonce : son bas remonte vers le fond.
        if (y >= foot - Math.round((u / leaf) * step * 1.6)) return HALL[1];
        if (u === leaf - 1) return PLANK[5];
        const plank = Math.max(2, Math.round((leaf / wide) * 5));
        if (y === Math.round(r) + 2 || y === foot - 9) return '#4b4358';
        return PLANK[u % plank === 0 ? 0 : step === 2 ? 1 : 2];
      }
      if (u === leaf) return HALL[0];
      return hall(x, y, { cx, top: 0, foot });
    });
    // La lampe de l'entrée.
    if (step > 0) pixels(image, cx - 4, 6, ['..k..', '.kkk.', 'kywyk', 'kwwyk', '.kyk.'], { k: '#4a2622', y: '#ffd765', w: '#fffbe6' });
    // L'ombre du cadre, puis la lumière qui tombe sur le perron.
    cover(image, left, 0, left + wide, foot, (x, y) => (isIn(x, y) && isIn(x, y - 1) && !isIn(x, y - 3) ? [42, 22, 54, 90] : null));
    const spread = [5, 10, 15][step];
    cover(image, step * width, foot, (step + 1) * width, foot + 15, (x, y) => {
      const k = (y - foot) / 15;
      const from = left + leaf - k * (spread - 5);
      const to = left + wide - 1 + k * spread * 0.55;
      return x >= from && x < to ? [255, 214, 128, Math.round(120 * (1 - k) ** 1.2)] : null;
    });
  }
  return image;
}

export const moonSign = (image, cx, apex) => {
  const [x0, y0] = [cx - 15, apex + 23];
  cover(image, x0, y0, x0 + 30, y0 + 27, (x, y) => {
    const [u, v] = [x - x0, y - y0];
    return u === 0 || u === 29 || v === 0 || v === 26
      ? INK
      : v < 3
        ? WOOD[6]
        : u < 3
          ? WOOD[5]
          : u > 26
            ? WOOD[2]
            : v > 23
              ? WOOD[3]
              : ['#27285c', '#2f3470', '#3a4488'][Math.min(2, Math.floor((v - 3) / 7))];
  });
  cover(image, x0 + 3, y0 + 3, x0 + 27, y0 + 18, (x, y) => {
    const a = (x - cx) ** 2 + (y - y0 - 9.5) ** 2;
    const b = (x - cx - 3.2) ** 2 + (y - y0 - 7.8) ** 2;
    return a <= 26 && b > 19 ? '#fbd35c' : null;
  });
  for (const [x, y] of [
    [5, 6],
    [23, 5],
    [21, 12],
    [6, 13],
  ])
    image.set(x0 + x, y0 + y, '#fff6d2');
  pixels(image, x0 + 6, y0 + 17, ['wPPP.............w', 'wppprrrrrrrrrrrrrw', 'wRRRRRRRRRRRRRRRRw', 'wddddddddddddddddw'], {
    w: '#e0a85a',
    P: '#ffffff',
    p: '#dfe6f5',
    r: '#ff9cae',
    R: '#e85a78',
    d: '#a8345a',
  });
};

export const heartSign = (image, cx, apex) => {
  const [x0, y0] = [cx - 15, apex + 24];
  cover(image, x0, y0, x0 + 30, y0 + 25, (x, y) => {
    const [u, v] = [x - x0, y - y0];
    return u === 0 || u === 29 || v === 0 || v === 24 ? INK : v < 3 ? WOOD[6] : u < 3 ? WOOD[5] : u > 26 ? WOOD[2] : v > 21 ? WOOD[3] : PLASTER[5];
  });
  const heart = (x, y) => {
    const [u, v] = [(x + 0.5 - cx) / 9.4, (y + 0.5 - (y0 + 11)) / 8.4];
    const top = 0.42 - Math.abs(Math.abs(u) - 0.5) ** 2 * 1.9;
    return -v <= top + 0.42 && v <= 1 - Math.abs(u) * 1.02 && Math.abs(u) < 1.02;
  };
  cover(image, x0 + 3, y0 + 3, x0 + 27, y0 + 22, (x, y) =>
    !heart(x, y) ? null : !heart(x + 1, y) || !heart(x, y + 1) ? '#a82a48' : !heart(x - 1, y) || !heart(x, y - 1) ? '#ff9cae' : '#e2495f',
  );
  pixels(image, cx - 5, y0 + 6, ['..ww..ww..', '..ww..ww..', 'ww......ww', 'ww.wwww.ww', '..wwwwww..', '..wwwwww..', '...ww.w...'], { w: '#fff3e6' });
};
