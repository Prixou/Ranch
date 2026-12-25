import { createCanvas } from '../assets/pixels';
import { clamp, seededRandom, valueNoise } from '../core/math';
import type { Land } from '../core/types';
import { CLIFF } from '../world/relief';
import type { Terrain } from '../world/terrain';
import { SUN } from './shade';

export type Rgb = [number, number, number];
const ramp = (text: string): Rgb[] => text.split(' ').map((hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16)) as Rgb);

/** Couleurs d'un lieu : herbe et terre du contour à la lumière, puis roche des falaises et petites choses semées dans l'herbe. */
export interface Look {
  grass: Rgb[];
  dirt: Rgb[];
  rock: Rgb[];
  bank: Rgb[];
  specks: { rows: string[]; colors: Record<string, Rgb>; share: number }[];
  /** La terre est partout, l'herbe ne pousse que sur la « piste » (plage). */
  isSandy: boolean;
  snow: boolean;
  /** Densité des touffes dessinées dans l'herbe. */
  tufts: number;
  /** Ce qu'il reste de la lumière à l'ombre d'un décor, sur 255. */
  shade: Rgb;
}

const GRASS = {
  spring: ramp('#1d5038 #2c7336 #41903a #5aa639 #74ba3d #8ecb47 #b9e263'),
  summer: ramp('#173f3b #205d3c #2e7a3a #41933a #57a93e #74bf48 #a0da5c'),
  autumn: ramp('#5a2f2c #84502c #a56d2f #bd8b37 #d0a344 #e2bb58 #f7dc7f'),
  winter: ramp('#7391bf #92aed4 #b0c8e4 #cbdcef #e0ebf6 #f0f6fc #ffffff'),
  forest: ramp('#143a39 #1d553b #296f3a #398537 #4c9a3c #67b046 #93ce57'),
};
const EARTH = ramp('#6f3f2f #9b613a #c1874d #dca667 #e9bd80 #f8daa3');
const EARTH_SNOW = ramp('#6d5b72 #907d8d #b3a0a6 #cdbcb9 #dfd3ce #f3ece6');
const SAND = ramp('#a9753f #cc9d5f #e6c17d #f5da98 #fbe8b4 #fff6d6');
const SAND_SNOW = ramp('#7d86a8 #a5aec8 #c6cfe0 #dfe7f1 #eef3f9 #ffffff');
const SANDSTONE = ramp('#4a2c36 #7b4d46 #a87556 #cf9f6c #e9c58c #fbe6b8');
const ROCK = ramp('#351f2c #553337 #78493d #9c6748 #bf8b59 #dcb27c');
const BANK = ramp('#3a2230 #5d3a37 #85563f #aa764b #cb9a61 #e6c08a');
const c = (hex: string): Rgb => ramp(hex)[0]!;
/** À l'ombre, l'herbe tire vers le bleu, le sable vers le violet, et la neige pâlit à peine. */
const [SHADE, SHADE_SAND, SHADE_SNOW] = ramp('#9896ba #bba7bd #a4bce8') as [Rgb, Rgb, Rgb];

const DAISY = { rows: ['.w.', 'wyw', '.w.'], colors: { w: c('#ffffff'), y: c('#f7c948') } };
const PINK = { rows: ['.p.', 'pyp', '.p.'], colors: { p: c('#f59ac0'), y: c('#fff1b8') } };
const BLUE = { rows: ['.b.', 'byb', '.b.'], colors: { b: c('#7fa8f0'), y: c('#fff1b8') } };
const YELLOW = { rows: ['yy', 'yo'], colors: { y: c('#ffe35c'), o: c('#e8a92f') } };
const LEAF_RED = { rows: ['.r.', 'rrd', '.d.'], colors: { r: c('#d9542b'), d: c('#9a3328') } };
const LEAF_GOLD = { rows: ['.g.', 'ggo', '.o.'], colors: { g: c('#f9d35a'), o: c('#d98f2b') } };
const LEAF_PURPLE = { rows: ['pp.', '.pq'], colors: { p: c('#a3476a'), q: c('#6d2c50') } };
const GLINT = { rows: ['.w.', 'www', '.w.'], colors: { w: c('#ffffff') } };

export function lookOf(land: Land, season: string | null): Look {
  const [isBeach, isForest] = [land === 'beach', land === 'forest'];
  const time = (season ?? 'summer') as 'spring' | 'summer' | 'autumn' | 'winter';
  const snow = time === 'winter';
  const grass = isForest && (time === 'summer' || time === 'spring') ? (time === 'summer' ? GRASS.forest : GRASS.summer) : GRASS[time];
  const specks = {
    spring: [{ ...DAISY, share: 0.05 }, { ...PINK, share: 0.04 }, { ...BLUE, share: 0.03 }, { ...YELLOW, share: 0.05 }],
    summer: [{ ...DAISY, share: 0.03 }, { ...YELLOW, share: 0.045 }],
    autumn: [{ ...LEAF_RED, share: 0.13 }, { ...LEAF_GOLD, share: 0.12 }, { ...LEAF_PURPLE, share: 0.07 }],
    winter: [{ ...GLINT, share: 0.04 }],
  }[time];
  return { grass, dirt: isBeach ? (snow ? SAND_SNOW : SAND) : snow ? EARTH_SNOW : EARTH, rock: isBeach ? SANDSTONE : ROCK, bank: BANK, specks, isSandy: isBeach, snow, tufts: snow ? 0.4 : isForest ? 0.95 : 0.8, shade: snow ? SHADE_SNOW : isBeach ? SHADE_SAND : SHADE };
}

/** Brins et touffes : le chiffre est le rang de la couleur dans la gamme de l'herbe. */
const TUFTS: readonly string[][] = [
  ['3.3', '.3.'],
  ['3...3', '.3.3.', '..3..'],
  ['.5...', '.3.5.', '.3.3.', '3.33.'],
  ['..2..', '2.2.2', '.232.', '.222.'],
  ['5.', '35', '33'],
  ['..5....', '5.3.5..', '3.3.3.5', '.323.3.', '..2.2..'],
  ['.33.', '3553', '.33.'],
  ['55', '.5'],
  ['3.', '.3'],
  ['...2...', '.2.2.2.', '.23.23.', '2.323.2', '.23332.', '..222..'],
  ['5..5', '.33.'],
];
const CLODS: readonly string[][] = [
  ['.44.', '4332', '.22.'],
  ['22.', '.22'],
  ['44'],
  ['2..', '.22'],
  ['.5.', '541', '.1.'],
  ['.44..', '45431', '.3311'],
  ['222'],
  ['2.2', '.2.'],
];

/** Hauteur de terre au bord d'une mare, en pixels du monde. */
const BANK_FACE = 16;
const RIM = 3;

const enum Kind { Grass, Dirt, Water, Bank, Face, Rim, Stream, Fall }

const hash = (a: number, b: number): number => {
  let h = Math.imul(a, 374761393) ^ Math.imul(b, 668265263);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
};

/** Longueur du brin d'herbe qui dépasse en ce point d'une lisière : des dents irrégulières de 3 à 4 pixels de large. */
function blade(along: number, band: number, reach: number): number {
  const slot = Math.floor(along / 3.4);
  const inside = along / 3.4 - slot;
  return Math.round((0.35 + hash(slot, band) * 0.65) * reach * (1 - Math.abs(inside * 2 - 1) * 0.85));
}

// ── Lisières des mini-jeux, à répéter ou à poser telles quelles ───────────────

/** Largeur de la lisière d'un sentier droit, et hauteur de celle d'une pelouse. */
export const VERGE = 10;
export const FRINGE = 8;

/** Longueur des brins le long d'une lisière droite dont le motif se répète tous les `length` pixels. */
function teeth(length: number, band: number, reach: number): number[] {
  const slots = Math.max(1, Math.round(length / 3.4));
  return Array.from({ length }, (_, i) => {
    const at = (i * slots) / length;
    return 2 + Math.round((0.25 + hash(Math.floor(at), band) * 0.75) * reach * (1 - Math.abs((at % 1) * 2 - 1) * 0.85));
  });
}

const css = ([r, g, b]: Rgb): string => `rgb(${r} ${g} ${b})`;

/** Bord d'un sentier : à gauche (`side` : -1), où l'herbe jette un peu d'ombre sur la terre, ou à droite (1). */
export function paintVerge({ grass, dirt }: Look, side: -1 | 1, height: number): HTMLCanvasElement {
  const [canvas, context] = createCanvas(VERGE, height);
  teeth(height, side + 3, 5).forEach((reach, row) => {
    const shades = [...Array.from({ length: reach }, (_, k) => grass[k === reach - 1 ? 1 : k === reach - 2 ? 3 : 4]!), ...(side < 0 ? [dirt[1]!, dirt[2]!] : [dirt[2]!])];
    shades.forEach((color, k) => {
      context.fillStyle = css(color);
      context.fillRect(side < 0 ? k : VERGE - 1 - k, row, 1, 1);
    });
  });
  return canvas;
}

/** Haut d'une pelouse vue de côté : des brins dressés, cernés de sombre. */
export function paintFringe({ grass }: Look, width: number): HTMLCanvasElement {
  const [canvas, context] = createCanvas(width, FRINGE);
  teeth(width, 9, FRINGE - 2).forEach((reach, x) => {
    for (let k = 0; k < reach; k++) {
      context.fillStyle = css(grass[k === reach - 1 ? 1 : k === reach - 2 ? 5 : 4]!);
      context.fillRect(x, FRINGE - 1 - k, 1, 1);
    }
  });
  return canvas;
}

/** Clairière de terre : l'herbe mord sur ses quatre côtés, et ses coins s'arrondissent. `soil` : le carreau de terre. */
export function paintClearing({ grass, dirt }: Look, soil: CanvasImageSource | null, width: number, height: number): HTMLCanvasElement {
  const [canvas, context] = createCanvas(width, height);
  context.fillStyle = (soil && context.createPattern(soil, 'repeat')) ?? css(dirt[3]!);
  context.fillRect(0, 0, width, height);
  const [top, bottom] = [teeth(width, 21, 5), teeth(width, 22, 4)];
  const [left, right] = [teeth(height, 23, 4), teeth(height, 24, 4)];
  const isSoil = (x: number, y: number): boolean => x >= left[y]! && x < width - right[y]! && y >= top[x]! && y < height - bottom[x]! && Math.min(x, width - 1 - x) + Math.min(y, height - 1 - y) > 13;
  for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) {
    if (Math.min(x, width - 1 - x, y, height - 1 - y) > 14) continue;
    if (!isSoil(x, y)) {
      context.clearRect(x, y, 1, 1);
      const isEdge = isSoil(x + 1, y) || isSoil(x - 1, y) || isSoil(x, y + 1) || isSoil(x, y - 1);
      if (isEdge) { context.fillStyle = css(grass[1]!); context.fillRect(x, y, 1, 1); }
    } else {
      const depth = [1, 2, 3].find((k) => !isSoil(x, y - k)) ?? (isSoil(x - 1, y) ? 4 : 3);
      if (depth < 4) { context.fillStyle = css(dirt[depth === 1 ? 1 : 2]!); context.fillRect(x, y, 1, 1); }
    }
  }
  return canvas;
}

/** Rangées de blocs arrondis d'une paroi : où commence chaque bloc, par rangée. */
function blocks(length: number, seed: number, from: number, to: number): Int16Array {
  const random = seededRandom(seed);
  const starts = new Int16Array(length);
  for (let x = 0; x < length;) {
    const size = Math.round(from + random() * (to - from));
    for (let i = x; i < Math.min(length, x + size); i++) starts[i] = x;
    x += size;
  }
  return starts;
}

/** Peint le sol d'une carte, falaise et berges comprises, en laissant des trous là où l'on doit voir l'eau : `onWater` les note. */
export function paintLand(terrain: Terrain, look: Look, onWater: (x: number, y: number) => void): HTMLCanvasElement {
  const { margin, shore, relief } = terrain;
  const isStream = (x: number, y: number): boolean => relief?.isStream(x, y) ?? false;
  const [canvas, context] = createCanvas(terrain.width + margin * 2, terrain.height + margin * 2);
  const { width, height } = canvas;
  const image = context.createImageData(width, height);
  const { data } = image;
  const size = width * height;
  const put = (index: number, [r, g, b]: Rgb, alpha = 255): void => {
    data[index * 4] = r;
    data[index * 4 + 1] = g;
    data[index * 4 + 2] = b;
    data[index * 4 + 3] = alpha;
  };

  // 1. La nature de chaque point, avant les brins qui dépassent.
  const bare = new Uint8Array(size);
  const wet = new Uint8Array(size);
  const high = new Uint8Array(size);
  for (let row = 0, i = 0; row < height; row++) {
    for (let column = 0; column < width; column++, i++) {
      const [x, y] = [column - margin + 0.5, row - margin + 0.5];
      const isTrail = terrain.coverage('path', x, y) >= 0.5;
      bare[i] = isTrail !== look.isSandy ? 1 : 0;
      high[i] = relief?.isHigh(x, y) ? 1 : 0;
      // Au pied d'une cascade, l'eau file jusqu'à la mare.
      wet[i] = !shore && (terrain.coverage('water', x, y) >= 0.5 || (!high[i] && isStream(x, y))) ? 1 : 0;
    }
  }
  const at = (mask: Uint8Array, column: number, row: number): number => mask[clamp(row, 0, height - 1) * width + clamp(column, 0, width - 1)]!;

  // 2. Profondeur sous le bord : parois des falaises et des mares.
  const kind = new Uint8Array(size);
  const depth = new Uint8Array(size);
  for (let column = 0; column < width; column++) {
    let [fall, bank] = [255, 255];
    for (let row = 0; row < height; row++) {
      const i = row * width + column;
      fall = high[i] ? 0 : Math.min(255, fall + 1);
      bank = !wet[i] ? 0 : Math.min(255, bank + 1);
      const hang = blade(column, row >> 5, 5);
      const stand = blade(column + 7, (row >> 5) + 91, 6);
      const flows = (high[i] || fall <= CLIFF) && isStream(column - margin, row - margin);
      if (flows && high[i]) kind[i] = Kind.Stream;
      else if (flows) { kind[i] = Kind.Fall; depth[i] = fall; }
      else if (!high[i] && fall <= CLIFF) {
        const foot = fall + stand > CLIFF;
        kind[i] = fall <= hang ? Kind.Grass : !foot ? Kind.Face : look.isSandy && at(bare, column, row + 8) ? Kind.Dirt : Kind.Grass;
        depth[i] = fall;
      } else if (wet[i]) {
        kind[i] = bank <= Math.max(1, hang - 1) || !at(wet, column, row + Math.max(1, stand - 1)) ? Kind.Grass : bank <= BANK_FACE ? Kind.Bank : Kind.Water;
        depth[i] = bank;
        if (kind[i] === Kind.Water && (!at(wet, column - RIM, row) || !at(wet, column + RIM, row) || !at(wet, column, row + RIM + 2))) kind[i] = Kind.Rim;
      } else if (bare[i] && !high[i]) {
        const [left, right] = [blade(row, (column >> 5) + 17, 4), blade(row + 5, (column >> 5) + 43, 4)];
        const isOpen = at(bare, column, row - hang) && at(bare, column, row + stand) && at(bare, column - left, row) && at(bare, column + right, row);
        kind[i] = isOpen ? Kind.Dirt : Kind.Grass;
      }
    }
  }
  const kindAt = (column: number, row: number): Kind => at(kind, column, row);
  /** L'eau est en contrebas : la berge, du côté du soleil, y jette son ombre. */
  const isUnderBank = (column: number, row: number): boolean => {
    for (let h = 1; h <= BANK_FACE; h++) if (!at(wet, column - Math.round(h * SUN.x), row - BANK_FACE - Math.round(h * SUN.y))) return true;
    return false;
  };

  // 3. Les couleurs.
  const { grass, dirt, rock, bank } = look;
  const rowsOfRock = [blocks(width, 11, 9, 19), blocks(width, 12, 12, 24), blocks(width, 13, 10, 20)];
  const tiers = [0, 13, 30, CLIFF + 1];
  for (let row = 0, i = 0; row < height; row++) {
    for (let column = 0; column < width; column++, i++) {
      const [x, y] = [column - margin, row - margin];
      const here = kind[i] as Kind;
      if (here === Kind.Stream) {
        onWater(x, y);
        const left = kindAt(column - 2, row) !== Kind.Stream || kindAt(column + 2, row) !== Kind.Stream;
        const crest = kindAt(column, row + 4) === Kind.Fall;
        if (left) put(i, bank[kindAt(column - 1, row) !== Kind.Stream || kindAt(column + 1, row) !== Kind.Stream ? 0 : 2]!);
        else if (crest || valueNoise(x / 2, y / 9) > 0.62) put(i, crest ? [236, 249, 253] : [150, 214, 240]);
        else if (kindAt(column - 5, row) !== Kind.Stream) put(i, [16, 38, 92], 80);
        continue;
      }
      if (here === Kind.Fall) {
        // Rideau d'eau : des filets verticaux qui se resserrent, un bord plus sombre, l'écume au pied.
        const below = depth[i]!;
        const isEdge = [-1, 1].some((side) => { const beside = kindAt(column + side, row); return beside !== Kind.Fall && beside !== Kind.Water && beside !== Kind.Stream && beside !== Kind.Rim; });
        const strand = valueNoise(x / 1.7, y / 17) + valueNoise(x / 4.5, y / 30 + 3) * 0.6;
        const foam = below > CLIFF - 9 + valueNoise(x / 3, 4) * 4;
        put(i, isEdge ? [38, 92, 158] : foam ? (valueNoise(x / 2, y / 2) > -0.3 ? [255, 255, 255] : [190, 230, 246]) : strand > 0.5 ? [240, 251, 255] : strand > 0.12 ? [168, 221, 244] : strand > -0.4 ? [104, 178, 226] : [66, 142, 206]);
        continue;
      }
      if (here === Kind.Water) {
        onWater(x, y);
        // L'écume s'étale au pied d'une cascade.
        const spray = [...Array(34).keys()].find((k) => kindAt(column, row - k) === Kind.Fall);
        if (spray !== undefined && valueNoise(x / 3.4, y / 2.4) > -0.9 + spray * 0.058) { put(i, spray < 9 && valueNoise(x / 2, y / 2) > -0.2 ? [255, 255, 255] : [206, 238, 249], 255 - spray * 4); continue; }
        // Un filet clair au ras de la berge, son reflet sombre, puis son ombre.
        const near = depth[i]! - BANK_FACE;
        if (near <= 1) put(i, [214, 240, 250], 210);
        else if (near <= 11 - (hash(column >> 1, 3) > 0.5 ? 2 : 0) || isUnderBank(column, row)) put(i, [16, 38, 92], 96);
        else {
          const cover = terrain.coverage('water', x + 0.5, y + 0.5);
          if (cover < 0.68) put(i, [150, 226, 236], 92);
          else if (cover < 0.84 + valueNoise(x / 9, y / 7) * 0.08) put(i, [128, 208, 236], 44);
        }
        continue;
      }
      if (here === Kind.Rim) {
        onWater(x, y);
        const isEdge = !at(wet, column - 1, row) || !at(wet, column + 1, row) || !at(wet, column, row + 3) || kindAt(column, row + 1) === Kind.Grass;
        put(i, isEdge ? bank[1]! : hash(column >> 1, row >> 1) > 0.75 ? [214, 240, 250] : isUnderBank(column, row) ? [74, 134, 188] : [126, 197, 232], isEdge ? 255 : 210);
        continue;
      }
      if (here === Kind.Bank) {
        const v = depth[i]! / BANK_FACE;
        const seam = hash(Math.floor((column + Math.round(valueNoise(column / 9, 2) * 3)) / 7), 5) > 0.42 && column % 7 === 0;
        // Là où elle s'interrompt, elle montre son angle.
        const isCorner = [-1, 1].some((side) => { const beside = kindAt(column + side, row); return beside === Kind.Water || beside === Kind.Rim || beside === Kind.Fall; });
        const tone = isCorner || depth[i]! >= BANK_FACE - 1 ? 0 : seam ? 1 : clamp(Math.round(4.2 - v * 3 + valueNoise(x / 5, y / 3) * 1.1), 1, 4);
        put(i, bank[tone]!);
        continue;
      }
      if (here === Kind.Face) {
        const below = depth[i]!;
        const tier = below < tiers[1]! ? 0 : below < tiers[2]! ? 1 : 2;
        const starts = rowsOfRock[tier]!;
        const start = starts[column]!;
        let end = column;
        while (end < width && starts[end] === start) end++;
        const u = ((column - start + 0.5) / (end - start)) * 2 - 1;
        const v = ((below - tiers[tier]! + 0.5) / (tiers[tier + 1]! - tiers[tier]!)) * 2 - 1;
        const round = Math.abs(u) ** 3.4 + Math.abs(v) ** 3.4;
        const light = 0.62 - v * 0.34 - u * 0.2 + valueNoise(x / 4.5 + tier * 9, y / 3.4) * 0.16 - tier * 0.05 + (hash(start, tier) - 0.5) * 0.16;
        let tone = round > 1 || below >= CLIFF - 1 ? 0 : round > 0.78 && (u > 0.2 || v > 0.2) ? 1 : clamp(Math.round(light * 5), 1, 5);
        if (below <= 6 + (hash(column >> 1, 8) > 0.5 ? 1 : 0)) tone = Math.max(0, tone - 2);
        put(i, rock[tone]!);
        continue;
      }
      if (here === Kind.Dirt) {
        const above = [1, 2, 3].find((k) => kindAt(column, row - k) === Kind.Grass);
        const beside = kindAt(column - 1, row) === Kind.Grass || kindAt(column + 1, row) === Kind.Grass || kindAt(column, row + 1) === Kind.Grass;
        if ([1, 2].some((k) => kindAt(column, row - k) === Kind.Face)) { put(i, dirt[0]!); continue; }
        // Le sable ondule en longues rides ; la terre battue a de simples plages.
        const patch = look.isSandy ? valueNoise(x / 46 + 3, y / 17) * 0.85 + valueNoise(x / 13, y / 4.5 + valueNoise(x / 31, 2) * 2) * 0.42 : valueNoise(x / 23, y / 14) + valueNoise(x / 6, y / 5) * 0.34;
        const tone = above === 1 ? 1 : above || beside ? 2 : patch > 0.44 ? 4 : patch < -0.5 ? 2 : 3;
        const blend = tone === 2 && !above && !beside ? 0.45 : tone === 4 ? 0.55 : 1;
        put(i, blend === 1 ? dirt[tone]! : (dirt[3]!.map((channel, k) => Math.round(channel + (dirt[tone]![k]! - channel) * blend)) as Rgb));
        continue;
      }
      // Herbe : base unie, grandes plages, et un liseré sombre là où elle surplombe autre chose.
      const lip = [[0, 1], [-1, 0], [1, 0], [0, -1]].some(([dx, dy]) => kindAt(column + dx!, row + dy!) !== Kind.Grass);
      const near = !lip && [[0, 2], [-2, 0], [2, 0], [0, -2]].some(([dx, dy]) => kindAt(column + dx!, row + dy!) !== Kind.Grass);
      // Le bord d'un plateau, vu de côté ou de dos.
      const isRidge = high[i] !== at(high, column - 1, row) || (high[i] === 1 && !at(high, column + 1, row)) || (high[i] === 0 && at(high, column, row + 1) === 1);
      if (isRidge) { put(i, grass[0]!); continue; }
      if (lip) { put(i, grass[1]!); continue; }
      if (near) { put(i, grass[kindAt(column, row - 2) !== Kind.Grass ? 5 : 3]!); continue; }
      const patch = valueNoise(x / 78 + 9, y / 52 + 4) + valueNoise(x / 15, y / 11) * 0.3 + valueNoise(x / 4, y / 3) * 0.14;
      const shade = patch > 0.42 ? 0.5 : patch < -0.42 ? -0.45 : 0;
      put(i, shade === 0 ? grass[4]! : (grass[4]!.map((channel, k) => Math.round(channel + (grass[shade > 0 ? 5 : 3]![k]! - channel) * Math.abs(shade))) as Rgb));
    }
  }

  // 4. Touffes, fleurs et cailloux, jamais à cheval sur une lisière.
  const stamp = (rows: readonly string[], column: number, row: number, wanted: Kind, color: (mark: string) => Rgb, flip: boolean): void => {
    const wide = Math.max(...rows.map((line) => line.length));
    for (let dy = -1; dy <= rows.length; dy += 1) for (let dx = -1; dx <= wide; dx += 1) if (kindAt(column + dx, row + dy) !== wanted) return;
    rows.forEach((line, dy) => [...line].forEach((mark, k) => {
      if (mark !== '.') put((row + dy) * width + column + (flip ? line.length - 1 - k : k), color(mark));
    }));
  };
  const random = seededRandom(4242);
  for (let row = 4; row < height - 10; row += 9) {
    for (let column = 4; column < width - 10; column += 11) {
      const [px, py] = [column + Math.floor(random() * 10), row + Math.floor(random() * 8)];
      const [roll, pick, flip] = [random(), random(), random() < 0.5];
      const here = kindAt(px, py);
      if (here === Kind.Grass) {
        const lush = look.tufts * (0.62 + valueNoise(px / 70, py / 55) * 0.5);
        let rest = roll;
        const speck = look.specks.find(({ share }) => (rest -= share * (valueNoise(px / 60 + 5, py / 60) > -0.25 ? 1 : 0.3)) < 0);
        if (speck) stamp(speck.rows, px, py, here, (mark) => speck.colors[mark]!, flip);
        else if (random() < lush) stamp(TUFTS[Math.floor(pick * TUFTS.length)]!, px, py, here, (mark) => grass[Number(mark)]!, flip);
      } else if (here === Kind.Dirt && roll < 0.42) stamp(CLODS[Math.floor(pick * CLODS.length)]!, px, py, here, (mark) => dirt[Number(mark)]!, flip);
    }
  }
  context.putImageData(image, 0, 0);
  return canvas;
}
