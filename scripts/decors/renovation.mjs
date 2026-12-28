// L'auberge avant et pendant les travaux : le même bâtiment, abîmé par les années, puis réparé peu à peu.
import { Raster, clamp, cover, mix, rgba, valueNoise, INK } from './kit.mjs';
import { LEAF, WOOD, foliage, outline, pixels, ramp, sprinkle } from './art.mjs';
import { BLOOMS, BRICK, hash, shade, stones } from './build.mjs';
import { LODGE, hedge, ledge, railing, square } from './lodge.mjs';
import { tuft } from './plants.mjs';

const { L, R, cx, ridge, eave, base, front, wingBase, apex, wingEave, half } = LODGE;
/** Vieux bois délavé par la pluie, et bois tout neuf. */
const OLD_WOOD = ramp('#2b1f2a #4b3a3f #6b5753 #8a7568 #a89480 #c4b39b #ddd0ba');
const NEW_WOOD = ramp('#5b3326 #96592f #c4853f #e0aa5a #f0c778 #fbdf9d #fff3cc');
const MOSS = LEAF.summer;
const CANVAS = ramp('#4b2f2a #94643f #bd8a55 #d8ae74 #ebcc96 #f7e4ba #fffaf0');
const dryLeaf = (leaf) => (leaf === LEAF.snow ? leaf : ramp('#4a3a2a #6f5a2f #8f7a3a #ab9a48 #c5b75e #dccf80 #efe6a8'));

/** Enlève ce qui est déjà peint. */
function erase(image, x0, y0, x1, y1, test = () => true) {
  for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) if (test(x, y)) image.data[(y * image.width + x) * 4 + 3] = 0;
  return image;
}

/** Le temps a passé : des couleurs éteintes, et des coulures grises sous les toits. */
function age(image, amount, test = () => true) {
  const dull = (x, y) => {
    const [r, g, b, a] = image.get(x, y);
    const luma = r * 0.3 + g * 0.59 + b * 0.11;
    const stain = valueNoise(x / 2.6, y / 19, 11) * 0.6 + valueNoise(x / 9, y / 8, 4) * 0.5;
    const k = clamp(Math.round((amount * (0.8 + stain * 0.7)) * 5) / 5, 0, 1);
    const grey = mix([r, g, b, 255], [luma * 0.93, luma * 0.87, luma * 0.84, 255], k * 0.72);
    const dark = mix(grey, '#41343a', k * 0.26);
    return [dark[0], dark[1], dark[2], a];
  };
  return cover(image, 0, 0, image.width, image.height, (x, y) => (image.opaque(x, y) && test(x, y) ? dull(x, y) : null));
}

/** Mousse sur ce qui est déjà peint : elle garde le relief de dessous. */
function moss(image, x0, y0, x1, y1, amount, seed, colors = MOSS, test = () => true) {
  return cover(image, x0, y0, x1, y1, (x, y) => {
    if (!image.opaque(x, y) || !test(x, y)) return null;
    const n = valueNoise(x / 8, y / 5, seed) + valueNoise(x / 2.4, y / 2.2, seed + 7) * 0.35;
    if (n < 1 - amount) return null;
    const [r, g, b] = image.get(x, y);
    const light = (r * 0.3 + g * 0.59 + b * 0.11) / 255;
    const isEdge = n < 1.12 - amount;
    return colors[clamp(Math.round(1.2 + light * 4) - (isEdge ? 1 : 0), 1, 5)];
  });
}

/** Des bardeaux sont tombés : on devine les chevrons et quelques lattes, dans le noir du grenier. */
function hole(image, hx, hy, rx, ry, seed) {
  const isOut = (x, y) => {
    const row = Math.floor((y - ridge) / 8);
    const tile = Math.floor((x + (row % 2) * 5) / 10);
    const [u, v] = [(tile * 10 + 5 - (row % 2) * 5 - hx) / rx, (ridge + row * 8 + 4 - hy) / ry];
    return u * u + v * v < 0.86 + (hash(tile, row, seed) - 0.5) * 0.9;
  };
  cover(image, hx - rx * 1.6, hy - ry * 1.6, hx + rx * 1.6, hy + ry * 1.6, (x, y) => {
    if (!image.opaque(x, y) || !isOut(x, y)) return null;
    if (!isOut(x, y - 4)) return '#100b17';
    if (!isOut(x - 2, y)) return '#16101f';
    if (!isOut(x, y + 1) || !isOut(x + 1, y)) return '#8fa3c4';
    const lath = (y - ridge) % 8;
    const lean = Math.round((x - 104) * (eave - y) / 420);
    const rafter = (((x + lean - hx + 2) % 17) + 17) % 17;
    if (rafter < 5) return OLD_WOOD[rafter === 0 ? 4 : rafter === 4 ? 1 : rafter === 1 ? 3 : 2];
    // Les lattes ont cassé par endroits.
    const isLeft = hash(Math.floor((y - ridge) / 8), Math.floor((x + lean - hx + 2) / 17), seed + 4) > 0.42;
    if (isLeft && (lath === 5 || lath === 6)) return OLD_WOOD[lath === 5 ? 3 : 1];
    return valueNoise(x / 5, y / 5, 3) > 0.35 ? '#2c2135' : '#211829';
  });
  // Des bardeaux ont glissé, et pendent encore au bord du trou.
  for (const [dx, dy, tilt] of [[-rx * 0.8, ry * 0.7, 1], [rx * 0.35, ry * 1.08, -1], [-rx * 0.1, ry * 0.92, 1]])
    cover(image, hx + dx - 5, hy + dy - 3, hx + dx + 6, hy + dy + 7, (x, y) => {
      const u = x - Math.round(hx + dx - 5);
      const v = y - Math.round(hy + dy - 3) - Math.round(tilt > 0 ? u * 0.34 : (10 - u) * 0.34);
      return v < 0 || v > 5 ? null : v === 0 ? '#a7b6cf' : v === 5 || u === 0 || u === 10 ? '#2b2f52' : '#6b7ba0';
    });
  return image;
}

/** Bardeaux neufs, plus clairs que leurs voisins, rang par rang. */
function freshTiles(image, hx, hy, rx, ry, isSnowy) {
  return cover(image, hx - rx * 1.4, hy - ry * 1.4, hx + rx * 1.4, hy + ry * 1.4, (x, y) => {
    const row = Math.floor((y - ridge) / 8);
    const tile = Math.floor((x + (row % 2) * 5) / 10);
    const [u, v] = [(tile * 10 + 5 - (row % 2) * 5 - hx) / rx, (ridge + row * 8 + 4 - hy) / ry];
    if (u * u + v * v > 0.86 || !image.opaque(x, y)) return null;
    const [r, g, b] = image.get(x, y);
    return mix([r, g, b, 255], isSnowy ? '#b9d2f4' : '#a9d2ff', 0.3 + hash(tile, row, 9) * 0.16);
  });
}

/** Une planche clouée en travers, d'un point à l'autre. */
function plank(image, from, to, colors, thick = 6, light = 4) {
  ledge(image, from, to, thick, colors, { light });
  for (const [[x, y], side] of [[from, 1], [to, -1]]) {
    const [dx, dy] = [to[0] - from[0], to[1] - from[1]];
    const long = Math.hypot(dx, dy);
    const [px, py] = [Math.round(x + (dx / long) * 4 * side), Math.round(y + (dy / long) * 4 * side)];
    image.set(px, py, '#2a1d26');
    image.set(px, py - 1, colors[6]);
  }
  return image;
}

/** Le même dessin, qui penche : chaque colonne glisse vers le bas. */
function askew(image, draw, pivot, slope, drop = 0) {
  const part = new Raster(image.width, image.height);
  draw(part);
  return cover(image, 0, 0, image.width, image.height, (x, y) => {
    const from = Math.round(y - drop - (x - pivot) * slope);
    return from >= 0 && from < image.height && part.opaque(x, from) ? part.get(x, from) : null;
  });
}

/** Une échelle appuyée au mur : deux montants, des barreaux, une ombre derrière. */
function ladder(image, [x0, y0], [x1, y1], wide, colors = NEW_WOOD) {
  const steps = Math.round((y0 - y1) / 8);
  shade(image, Math.min(x0, x1) + 3, y1 + 4, Math.max(x0, x1) + wide + 6, y0, 0.24, (x, y) => {
    const t = (y0 - y) / (y0 - y1);
    const left = x0 + (x1 - x0) * t + 4;
    return Math.abs(x - left) < 2 || Math.abs(x - left - wide) < 2 || (Math.round(y0 - y) % 8 < 2 && x > left && x < left + wide);
  });
  for (let i = 1; i < steps; i++) {
    const t = i / steps;
    const [x, y] = [Math.round(x0 + (x1 - x0) * t), Math.round(y0 + (y1 - y0) * t)];
    cover(image, x, y - 1, x + wide, y + 3, (px, py) => (py === y - 1 || py === y + 2 ? INK : colors[py === y ? 5 : 2]));
  }
  for (const [side, light] of [[0, 5], [wide, 4]]) ledge(image, [x0 + side, y0], [x1 + side, y1], 4, colors, { light });
  return image;
}

/** Pot de peinture vu un peu d'en haut, avec ses coulures. */
export function paintPot(image, x, y, tint, r = 6, h = 9) {
  const ry = r * 0.45;
  cover(image, x - r - 1, y - h - ry - 1, x + r + 2, y + ry + 2, (px, py) => {
    const u = (px + 0.5 - x) / r;
    if (Math.abs(u) > 1.05) return null;
    const low = y + Math.sqrt(Math.max(0, 1 - u * u)) * ry;
    if (py > low || py < y - h) return null;
    if (Math.abs(u) > 0.9 || py > low - 1) return INK;
    const run = hash(Math.round(px), 3) * 5 + 1;
    if (py - (y - h) - Math.sqrt(Math.max(0, 1 - u * u)) * ry < run && Math.abs(u) < 0.6) return tint[u < 0 ? 1 : 2];
    return ['#6d6a80', '#a5a3b6', '#dfe0ea', '#8b889e'][u < -0.6 ? 1 : u < -0.1 ? 2 : u < 0.5 ? 1 : 3];
  });
  image.ellipse(x, y - h, r, ry, (px, py, u, v) => {
    const d = u * u + v * v;
    return d > 0.86 ? INK : d > 0.56 ? '#c9c9d6' : tint[v < -0.1 ? 0 : 1];
  });
  return image;
}

/** Le toit de l'aile, qui avance vers nous. */
const onWing = (x, y) => {
  const t = Math.abs(x + 0.5 - cx) / half;
  return t <= 1.04 && y > ridge + 10 + (wingEave - 22 - ridge - 10) * t && y < apex + (wingEave - apex) * t + 6;
};
const inWing = (x, y) => Math.abs(x - cx) < half - 7 && y > apex && y < wingBase;

/** L'enduit est tombé par plaques : la brique est dessous. */
function bareBrick(image, patches) {
  for (const [px, py, rx, ry, seed] of patches)
    cover(image, px - rx - 3, py - ry - 3, px + rx + 4, py + ry + 4, (x, y) => {
      const inside = (dx, dy) => ((x + dx - px) / rx) ** 2 + ((y + dy - py) / ry) ** 2 < 0.8 + valueNoise((x + dx) / 3, (y + dy) / 3, seed) * 0.55;
      if (!inside(0, 0) || Math.abs(x - cx) > half - 10 || !image.opaque(x, y)) return null;
      if (!inside(0, -1) || !inside(-1, 0)) return '#5a3b3c';
      if (!inside(0, 1) || !inside(1, 0)) return '#f3e6cb';
      return mix(rgba(stones(BRICK, { top: 101, row: 4, seed: 7 })(x, y)), '#7d6a68', 0.42);
    });
}

/** Les herbes folles ont tout envahi, le lierre monte au mur. */
function wild(image, leaf) {
  const dry = dryLeaf(leaf);
  hedge(
    image,
    [
      [L - 14, front + 1, 17, 16, 3],
      [L + 12, front + 8, 12, 11, 6],
      [L + 42, front + 12, 9, 7, 8],
      [R - 14, front + 8, 13, 12, 9],
      [R + 13, front - 2, 16, 19, 12],
    ],
    leaf,
  );
  for (const [x, y, colors] of [[4, 219, dry], [22, 217, leaf], [38, 222, dry], [58, 219, dry], [70, 223, leaf], [126, 222, dry], [138, 218, leaf], [154, 222, dry], [172, 221, leaf], [188, 219, dry], [198, 214, leaf], [84, 221, dry]]) tuft(image, x, y, colors);
  return image;
}

/** Le lierre : de petites touffes du pied du mur jusqu'au toit. */
function ivy(image, path, leaf, seed) {
  const part = new Raster(image.width, image.height);
  foliage(part, path, leaf, seed, { gap: 2.5, contrast: 1.25 });
  outline(part, leaf[0]);
  image.blit(part);
  return image;
}

/** Papi est parti depuis longtemps : le toit est percé, les volets sont cloués, plus rien n'est droit. */
export const RUIN = {
  isLit: false,
  isBare: true,
  roof(image, leaf) {
    const isSnowy = leaf === LEAF.snow;
    if (!isSnowy) {
      age(image, 0.62, (x, y) => y < eave + 8);
      moss(image, L - 13, ridge + 26, R + 13, eave - 1, 0.62, 5, leaf === LEAF.autumn ? LEAF.autumn : MOSS);
      moss(image, L - 6, ridge - 14, R + 6, ridge + 10, 0.46, 9, leaf === LEAF.autumn ? LEAF.autumn : MOSS);
    }
    hole(image, 55, 82, 25, 23, 2);
    hole(image, 171, 92, 14, 14, 5);
    if (isSnowy) return;
    // Un creux dans le faîtage : la charpente a fléchi.
    const dip = (x) => Math.round(4.6 * Math.exp(-(((x - 58) / 20) ** 2)));
    const before = new Raster(image.width, image.height).blit(image);
    const slide = (x, y) => dip(x) * clamp(1 - (y - ridge) / (eave - 20 - ridge), 0, 1);
    erase(image, 30, 24, 100, eave - 14, (x, y) => slide(x, y) >= 0.5);
    cover(image, 30, 24, 100, eave - 14, (x, y) => (slide(x, y) < 0.5 ? null : before.get(x, Math.round(y - slide(x, y)))));
  },
  window: () => ({ lit: false }),
  wall(image, leaf) {
    age(image, 0.85, (x, y) => y > eave + 6);
    moss(image, L, base - 22, R, base, 0.5, 14, leaf === LEAF.snow ? leaf : MOSS);
    for (const [x, tilt] of [[L + 11, 1], [R - 30, -1]]) {
      const [top, low] = [eave + 20, eave + 37];
      cover(image, x + 3, top + 1, x + 16, low, (px, py) => mix(image.get(px, py), '#1c1626', 0.62));
      plank(image, [x - 5, tilt > 0 ? top + 1 : top + 6], [x + 24, tilt > 0 ? top + 6 : top], OLD_WOOD, 6);
      plank(image, [x - 5, tilt > 0 ? low - 1 : low - 6], [x + 24, tilt > 0 ? low - 6 : low], OLD_WOOD, 6, 5);
    }
  },
  deck(image, leaf) {
    age(image, 0.8, (x, y) => y >= base);
    // Des lames du plancher ont cédé.
    for (const [n, from, to] of [[3, base + 9, front], [6, base + 2, base + 17], [18, base + 6, front], [21, base + 14, front]]) {
      const x = L - 9 + n * 7;
      cover(image, x, from, x + 7, to, (px, py) => {
        const rough = Math.round(hash(px, n) * 3);
        if (py < from + rough) return null;
        return px === x || py === from + rough ? '#0f0a15' : px === x + 6 ? OLD_WOOD[2] : '#1f1626';
      });
    }
    plank(image, [R - 32, base + 15], [R - 3, base + 9], OLD_WOOD, 6, 5);
    if (leaf !== LEAF.snow) sprinkle(image, 15, 9, ['ab', 'bc'], { a: LEAF.autumn[5], b: LEAF.autumn[3], c: LEAF.autumn[2] }, (x, y) => y > base + 4 && y < front - 1);
  },
  gable(image, leaf) {
    if (leaf !== LEAF.snow) {
      age(image, 0.62, onWing);
      moss(image, cx - half - 3, 56, cx + half + 3, wingEave, 0.5, 21, leaf === LEAF.autumn ? LEAF.autumn : MOSS, onWing);
    }
    age(image, 0.7, inWing);
    bareBrick(image, [[cx - 27, wingBase - 27, 9, 9, 3], [cx + 28, wingEave + 9, 7, 8, 6], [cx + 25, wingBase - 13, 6, 4, 9]]);
    // Une longue fissure sous le pignon.
    let x = cx + 6;
    for (let y = apex + 52; y < wingBase - 44; y++) {
      x += hash(y, 3) > 0.62 ? 1 : hash(y, 5) > 0.7 ? -1 : 0;
      image.set(x, y, '#6b4b46');
      image.set(x + 1, y, '#fdf3dc');
    }
  },
  /** L'enseigne ne tient plus que d'un côté. */
  emblem(image, draw) {
    const pin = [cx - 12, apex + 21];
    askew(image, (part) => {
      draw(part, cx, apex);
      age(part, 0.75);
    }, cx - 12, 0.34, 3);
    cover(image, pin[0], pin[1] - 4, pin[0] + 2, pin[1] + 6, (x, y) => (y % 2 ? '#2a2036' : '#a19cb0'));
    cover(image, cx + 11, apex + 24, cx + 13, apex + 31, (x, y) => (y % 2 ? '#2a2036' : '#8d889e'));
  },
  front(image) {
    // La porte et les lanternes, éteintes et ternies.
    age(image, 0.7, (x, y) => y < wingBase && y > wingBase - 46 && (Math.abs(x + 0.5 - cx) < 16.4 && (y > wingBase - 29 || Math.hypot(x + 0.5 - cx, y + 0.5 - wingBase + 29) < 16.4)));
    for (const x of [cx - 25, cx + 20]) cover(image, x + 1, wingBase - 32, x + 4, wingBase - 29, () => '#5b5160');
    plank(image, [cx - 15, wingBase - 11], [cx + 15, wingBase - 20], OLD_WOOD, 6, 5);
  },
  railings(image) {
    const part = new Raster(image.width, image.height);
    square(part, L - 9, front - 13, 5, 15, OLD_WOOD);
    square(part, L + 34, front - 9, 5, 11, OLD_WOOD);
    ledge(part, [L - 5, front - 10], [L + 17, front + 4], 5, OLD_WOOD, { light: 5 });
    square(part, cx - 25, front - 13, 5, 15, OLD_WOOD);
    railing(part, cx + 20, R + 9, front + 2);
    age(part, 0.75);
    // Il manque un bout de la lisse.
    erase(part, R - 27, front - 10, R - 14, front - 3);
    image.blit(part);
  },
  end(image) {
    age(image, 0.7, (x, y) => x > R - 38 && x < R - 8 && y < 64);
    // La cheminée a perdu un coin.
    erase(image, R - 22, 9, R - 8, 32, (x, y) => y < 9 + Math.round((x - R + 22) * 1.35 + hash(x >> 1, 5) * 4));
    age(image, 0.75, (x, y) => (y > front + 7 && Math.abs(x - cx) < 18) || (y > front - 26 && y < front && (x < L + 13 || x > R - 16)));
    // Une marche fendue.
    cover(image, cx + 3, front + 6, cx + 11, front + 11, (x, y) => (Math.abs(x - cx - 7 - (y - front - 8) * 0.6) < 1.4 ? '#1d1420' : null));
  },
  plants(image, leaf) {
    ivy(image, [[R + 1, 196, 9, 9], [R - 4, 182, 7, 8], [R + 2, 169, 7, 8], [R - 5, 157, 6, 7], [R + 3, 146, 7, 8], [R - 1, 133, 8, 7], [R + 6, 122, 9, 7], [R - 5, 116, 8, 6], [R + 5, 108, 6, 6]], leaf, 31);
    ivy(image, [[L - 2, 128, 7, 6], [L + 5, 121, 8, 6], [L - 6, 117, 6, 5]], leaf, 44);
    tuft(image, R - 27, 14, dryLeaf(leaf));
    return wild(image, leaf);
  },
};

/** Les dernières années de papi : la mousse gagne, le lierre grimpe, des bardeaux ont glissé, et une seule fenêtre s'allume encore. */
export const TIRED = {
  roof(image, leaf) {
    if (leaf === LEAF.snow) return;
    age(image, 0.4, (x, y) => y < eave + 8);
    moss(image, L - 13, ridge + 38, R + 13, eave - 1, 0.54, 5, leaf === LEAF.autumn ? LEAF.autumn : MOSS);
    hole(image, 171, 92, 11, 10, 5);
  },
  window: (i) => ({ lit: i === 0 }),
  wall(image, leaf) {
    age(image, 0.5, (x, y) => y > eave + 6 && !(x > L + 7 && x < L + 34 && y > eave + 14));
    moss(image, L, base - 16, R, base, 0.44, 14, leaf === LEAF.snow ? leaf : MOSS);
  },
  deck(image, leaf) {
    age(image, 0.5, (x, y) => y >= base);
    if (leaf !== LEAF.snow) sprinkle(image, 13, 9, ['ab', 'bc'], { a: LEAF.autumn[5], b: LEAF.autumn[3], c: LEAF.autumn[2] }, (x, y) => y > base + 4 && y < front - 1);
  },
  gable(image, leaf) {
    if (leaf !== LEAF.snow) {
      age(image, 0.38, onWing);
      moss(image, cx - half - 3, 64, cx + half + 3, wingEave, 0.4, 21, leaf === LEAF.autumn ? LEAF.autumn : MOSS, onWing);
    }
    age(image, 0.46, inWing);
    bareBrick(image, [[cx + 28, wingEave + 9, 6, 6, 6]]);
  },
  plants(image, leaf) {
    ivy(image, [[R + 1, 196, 9, 9], [R - 3, 183, 7, 8], [R + 2, 171, 7, 7], [R - 2, 160, 6, 6], [R + 3, 150, 6, 6]], leaf, 31);
    hedge(image, [[L - 14, front + 3, 16, 13, 3], [L + 14, front + 9, 11, 9, 6], [R - 13, front + 8, 12, 10, 9], [R + 13, front + 1, 15, 15, 12]], leaf);
    for (const [x, y, colors] of [[8, 219, dryLeaf(leaf)], [40, 222, dryLeaf(leaf)], [62, 221, leaf], [130, 222, leaf], [158, 222, dryLeaf(leaf)], [198, 215, leaf]]) tuft(image, x, y, colors);
    return image;
  },
};

/** Première étape : une bâche sur le toit, une terrasse neuve, et la porte s'ouvre à nouveau. */
export const STARTED = {
  roof(image, leaf) {
    const isSnowy = leaf === LEAF.snow;
    if (!isSnowy) {
      age(image, 0.42, (x, y) => y < eave + 8);
      moss(image, L - 13, ridge + 46, R + 13, eave - 1, 0.46, 5, leaf === LEAF.autumn ? LEAF.autumn : MOSS);
    }
    // Des bardeaux neufs, d'un bleu plus vif, là où l'autre trou est déjà bouché.
    freshTiles(image, 172, 93, 14, 13, isSnowy);
    tarp(image);
  },
  window: (i) => ({ lit: i === 0 }),
  wall(image, leaf) {
    age(image, 0.55, (x, y) => y > eave + 6 && !(x > L + 7 && x < L + 34 && y > eave + 14));
    moss(image, L, base - 14, R, base, 0.4, 14, leaf === LEAF.snow ? leaf : MOSS);
    const [x, top, low] = [R - 30, eave + 20, eave + 37];
    cover(image, x + 3, top + 1, x + 16, low, (px, py) => mix(image.get(px, py), '#1c1626', 0.55));
    plank(image, [x - 5, top + 6], [x + 24, top], OLD_WOOD, 6);
    plank(image, [x - 5, low - 6], [x + 24, low], OLD_WOOD, 6, 5);
  },
  deck(image) {
    // Plancher neuf : quelques lames toutes claires parmi les autres.
    for (const n of [3, 4, 6, 11, 18, 19, 21])
      cover(image, L - 9 + n * 7 + 1, base + 1, L - 9 + n * 7 + 7, front, (x, y) => {
        const u = x - (L - 9 + n * 7);
        const grain = valueNoise(x / 1.8 + n * 7, y / 7, 3);
        return NEW_WOOD[clamp(5 + (u === 1 ? 1 : 0) - (grain > 0.5 ? 1 : 0) - (y < base + 5 ? 2 : 0), 2, 6)];
      });
  },
  gable(image, leaf) {
    if (leaf !== LEAF.snow) age(image, 0.36, onWing);
    age(image, 0.46, inWing);
    // Des plaques d'enduit frais.
    for (const [px, py, rx, ry, seed] of [[cx - 27, wingBase - 27, 9, 9, 3], [cx + 28, wingEave + 9, 7, 8, 6]])
      cover(image, px - rx - 3, py - ry - 3, px + rx + 4, py + ry + 4, (x, y) => {
        const inside = ((x - px) / rx) ** 2 + ((y - py) / ry) ** 2 < 0.8 + valueNoise(x / 3, y / 3, seed) * 0.4;
        if (!inside || Math.abs(x - cx) > half - 10 || !image.opaque(x, y)) return null;
        const stroke = valueNoise((x + y) / 7, (x - y) / 1.7, seed);
        return stroke > 0.3 ? '#fff6e0' : stroke < -0.45 ? '#ecd9b4' : '#f8eacb';
      });
  },
  end(image) {
    ladder(image, [L - 9, front + 8], [L - 3, eave - 14], 12);
    // Des planches neuves, prêtes à être clouées.
    for (const [i, [x, y]] of [[R - 44, front - 3], [R - 41, front - 7], [R - 45, front - 11]].entries())
      cover(image, x, y, x + 27, y + 5, (px, py) => (px === x || px === x + 26 || py === y || py === y + 4 ? INK : NEW_WOOD[py === y + 1 ? 6 : py === y + 2 ? 5 - (i % 2) : 3]));
  },
  plants(image, leaf) {
    ivy(image, [[R + 1, 196, 8, 8], [R + 2, 183, 6, 7], [R + 3, 171, 6, 6], [R + 1, 160, 5, 5]], leaf, 31);
    hedge(image, [[L - 14, front + 4, 14, 11, 3], [L + 18, front + 10, 9, 7, 6], [R - 12, front + 9, 11, 8, 9], [R + 13, front + 4, 14, 12, 12]], leaf);
    for (const [x, y, colors] of [[38, 222, dryLeaf(leaf)], [128, 222, leaf], [156, 222, dryLeaf(leaf)], [198, 215, leaf]]) tuft(image, x, y, colors);
    return image;
  },
};

/** Bâche de toile tendue sur le trou : ses cordes la tirent aux quatre coins, et elle creuse au milieu. */
function tarp(image) {
  const corners = [[31, 55], [84, 61], [78, 111], [22, 103]];
  /** Entre deux cordes, le bord rentre un peu. */
  const within = (x, y, grow = 0) => corners.every(([ax, ay], i) => {
    const [bx, by] = corners[(i + 1) % 4];
    const long = Math.hypot(bx - ax, by - ay);
    const along = ((x - ax) * (bx - ax) + (y - ay) * (by - ay)) / long / long;
    const away = ((bx - ax) * (y - ay) - (by - ay) * (x - ax)) / long;
    return away + grow > 3.4 * Math.sin(clamp(along, 0, 1) * Math.PI);
  });
  shade(image, 16, 52, 92, 119, 0.36, (x, y) => within(x - 3, y - 4) && !within(x, y));
  // Les cordes : vers le faîtage, et vers la gouttière.
  for (const [[ax, ay], [bx, by]] of [[corners[0], [27, 43]], [corners[1], [90, 43]], [corners[2], [82, 122]], [corners[3], [17, 122]]])
    for (let i = 0; i <= 40; i++) {
      const [x, y] = [Math.round(ax + ((bx - ax) * i) / 40), Math.round(ay + ((by - ay) * i) / 40)];
      image.set(x + 1, y + 1, '#2b2f52');
      image.set(x, y, i % 4 < 2 ? '#f3dfae' : '#b98d57');
    }
  cover(image, 18, 50, 88, 116, (x, y) => {
    if (!within(x, y)) return null;
    if (!within(x, y, -1.1)) return CANVAS[0];
    if (!within(x, y, -3) && within(x, y, -2)) return (x + y) % 4 < 2 ? CANVAS[6] : CANVAS[3];
    // Les plis partent des coins, là où ça tire ; au milieu, la toile s'enfonce dans le trou.
    const folds = corners.reduce((sum, [ax, ay], i) => {
      const [dx, dy] = [x - ax, y - ay];
      const away = Math.hypot(dx, dy);
      return sum + Math.sin(Math.atan2(dy, dx) * 15 + i) * Math.exp(-away / 21) * 1.5;
    }, 0);
    const [u, v] = [(x - 55) / 19, (y - 83) / 16];
    const sag = Math.exp(-(u * u + v * v)) * (u * 0.9 + v * 1.5);
    return CANVAS[clamp(Math.round(3.9 + folds + sag * 2.1 + valueNoise(x / 7, y / 7, 8) * 0.5), 1, 6)];
  });
  // Une pièce cousue, comme sur un vieux pantalon.
  cover(image, 62, 88, 74, 100, (x, y) => {
    const at = y - Math.round((x - 62) * 0.12);
    return x === 62 || x === 73 || at <= 88 || at >= 98 ? ((x + y) % 3 ? '#4f7fbf' : '#f3f8ff') : (x + at) % 4 === 0 ? '#5f8fd0' : '#7eb0e8';
  });
  for (const [x, y] of corners) cover(image, x - 1, y - 1, x + 2, y + 2, (px, py) => (px === x && py === y ? '#2a1d26' : '#fbd35c'));
  return image;
}

/** La même bâche, seule, pour la scène où on l'enlève : 104 × 110, à poser sur l'image du bâtiment. */
export const tarpaulin = () => tarp(new Raster(104, 124));

/** Deuxième étape : le toit et les fenêtres sont refaits. Il reste un mur à peindre. */
export const ALMOST = {
  roof(image, leaf) {
    const isSnowy = leaf === LEAF.snow;
    // Les bardeaux neufs n'ont pas encore la couleur des autres.
    freshTiles(image, 55, 82, 25, 23, isSnowy);
    freshTiles(image, 172, 93, 14, 13, isSnowy);
  },
  window: (i, leaf) => ({ box: leaf === LEAF.snow ? [['#ffffff', '#ebf5fc', '#cfe2f3']] : i === 0 ? BLOOMS : [[leaf[5], leaf[4], leaf[2]]], leaf }),
  wall(image) {
    age(image, 0.62, (x, y) => x > 140 && x < R - 7 && y > eave + 6 && !(x > R - 34 && x < R - 7 && y > eave + 14 && y < eave + 51));
  },
  gable(image) {
    // La peinture fraîche s'arrête là où le pinceau en est resté.
    const edge = (y) => cx + 13 + Math.round(valueNoise(y / 2.2, 8, 2) * 5);
    age(image, 0.66, (x, y) => inWing(x, y) && x > edge(y));
    cover(image, cx - half, apex, cx + half, wingBase - 9, (x, y) => (inWing(x, y) && x <= edge(y) && Math.abs(x - cx) < half - 14 && image.opaque(x, y) && y > apex + (Math.abs(x - cx) * (wingEave - apex)) / half + 14 ? mix(image.get(x, y), '#fffdf2', 0.4) : null));
  },
  end(image) {
    ladder(image, [R + 2, front + 7], [R - 6, eave - 11], 13);
    paintPot(image, cx + 33, front - 5, ['#fffdf4', '#f6e4c0', '#d9b888']);
    paintPot(image, cx + 47, front - 3, ['#efc98a', '#c48847', '#8a4f2d'], 5, 8);
    // Le pinceau, posé en travers du pot.
    ledge(image, [cx + 28, front - 16], [cx + 41, front - 20], 3, NEW_WOOD, { light: 5 });
    cover(image, cx + 25, front - 17, cx + 30, front - 12, (x, y) => (x === cx + 25 || y === front - 17 || y === front - 13 ? INK : '#fff6dc'));
  },
  plants(image, leaf) {
    hedge(image, [[L - 13, front + 6, 14, 10, 3], [L + 14, front + 9, 11, 8, 6], [R - 24, front + 10, 9, 7, 9], [R + 14, front + 5, 13, 10, 12]], leaf);
    if (leaf !== LEAF.snow) sprinkle(image, 5, 21, ['.a.', 'aba', '.a.'], { a: '#ff9cc0', b: '#ffe58a' }, (x, y) => y > front - 2 && x < cx - 24);
    return image;
  },
};
