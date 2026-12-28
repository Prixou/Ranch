import { createCanvas, repeatTile } from '../assets/pixels';
import { addNoise, clamp, seededRandom, valueNoise } from '../core/math';
import type { GroundKind, Land } from '../core/types';
import { CLIFF, RAIL, STEEP } from '../world/relief';
import type { Terrain } from '../world/terrain';
import { SUN } from './shade';

export type Rgb = [number, number, number];
const ramp = (text: string): Rgb[] => text.split(' ').map((hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16)) as Rgb);

/** Ce qui remplit les mares et tombe des cascades : de l'eau ou de la lave. */
export interface Liquid {
  plain: string;
  /** Le rideau d'une cascade, du filet le plus clair au plus sombre, puis son bord. */
  curtain: [Rgb, Rgb, Rgb, Rgb, Rgb];
  foam: [Rgb, Rgb];
  crest: Rgb;
  glint: Rgb;
  /** Liseré au ras de la berge, au soleil puis à l'ombre. */
  rim: [Rgb, Rgb, Rgb];
  /** Ce que la berge jette comme ombre, et la clarté des bords peu profonds. */
  shadow: Rgb;
  shallow: [Rgb, Rgb];
  isGlowing: boolean;
  /** Hauteur de terre au bord d'une mare, en pixels du monde. */
  bank: number;
}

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
  /** Les fleurs poussent en parterres ; les feuilles mortes et le givre se dispersent. */
  isBlooming: boolean;
  /** Densité des touffes dessinées dans l'herbe. */
  tufts: number;
  /** Sous terre : la roche s'étend au-dessus des parois, et se perd peu à peu dans ces ténèbres. */
  roof: Rgb | null;
  /** Un sol de pierre : ni brins ni touffes, mais des cailloux et des fissures. */
  isStony: boolean;
  liquid: Liquid;
  /** Ce qu'il reste de la lumière à l'ombre d'un décor, sur 255. */
  shade: Rgb;
}

const GRASS = {
  spring: ramp('#1d5038 #2c7336 #41903a #5aa639 #74ba3d #8ecb47 #b9e263'),
  summer: ramp('#173f3b #205d3c #2e7a3a #41933a #57a93e #74bf48 #a0da5c'),
  autumn: ramp('#5a2f2c #84502c #a56d2f #bd8b37 #d0a344 #e2bb58 #f7dc7f'),
  winter: ramp('#7391bf #92aed4 #b0c8e4 #cbdcef #e0ebf6 #f0f6fc #ffffff'),
  forest: ramp('#143a39 #1d553b #296f3a #398537 #4c9a3c #67b046 #93ce57'),
  alpine: ramp('#1f4640 #2f6648 #44824a #5d9f4c #7bb653 #9bca62 #cbe58a'),
};
/** Sol de grotte, mousse d'ombre et cristal ; ténèbres au-dessus des parois ; neige éternelle ; cendre et basalte. */
const CAVERN = ramp('#1f1f44 #2d305e #3d4378 #4c558f #5c67a2 #727db6 #a6b0de');
const CAVERN_PATH = ramp('#3a2e4a #57475f #75627a #907c90 #aa97a6 #cbbcc4');
const CAVERN_ROCK = ramp('#1c1530 #362a54 #504278 #6f5f9a #9385bc #c2b8e2');
const DARKNESS = ramp('#140f22')[0]!;
const ASH = ramp('#2a2029 #43343c #58464b #6c585a #7d686a #90797a #b8a09a');
const ASH_PATH = ramp('#3a2226 #5a342f #7d4a3b #9b624a #b57c5c #dba988');
const BASALT = ramp('#1a121c #33232d #4f373e #6d4e50 #8f6b66 #bd9788');
const EARTH = ramp('#6f3f2f #9b613a #c1874d #dca667 #e9bd80 #f8daa3');
/** Neige tassée d'un sentier. */
const SNOW_PATH = ramp('#8fa3d0 #a9bbde #bfcfe9 #d2def0 #e2ebf7 #f8fbff');
const EARTH_SNOW = ramp('#6d5b72 #907d8d #b3a0a6 #cdbcb9 #dfd3ce #f3ece6');
const SAND = ramp('#a9753f #cc9d5f #e6c17d #f5da98 #fbe8b4 #fff6d6');
const SAND_SNOW = ramp('#7d86a8 #a5aec8 #c6cfe0 #dfe7f1 #eef3f9 #ffffff');
const SANDSTONE = ramp('#4a2c36 #7b4d46 #a87556 #cf9f6c #e9c58c #fbe6b8');
const ROCK = ramp('#351f2c #553337 #78493d #9c6748 #bf8b59 #dcb27c');
/** Pierre et gravier de la montagne. */
const GRANITE = ramp('#2c2740 #47445f #67657f #8d8ca3 #b3b4c4 #dadce3');
const GRANITE_SNOW = ramp('#3a4568 #5a6a92 #8092b8 #a9bad6 #d0ddec #f2f7fc');
const GRAVEL = ramp('#6a5a5c #8d7a72 #ab9785 #c8b498 #dccbaf #f1e4cb');
const BANK = ramp('#3a2230 #5d3a37 #85563f #aa764b #cb9a61 #e6c08a');
const c = (hex: string): Rgb => ramp(hex)[0]!;
/** À l'ombre, l'herbe tire vers le bleu, le sable vers le violet, et la neige pâlit à peine. */
const [SHADE, SHADE_SAND, SHADE_SNOW] = ramp('#9896ba #bba7bd #a4bce8') as [Rgb, Rgb, Rgb];

const DAISY = { rows: ['.w.', 'wyw', '.w.'], colors: { w: c('#ffffff'), y: c('#f7c948') } };
const PINK = { rows: ['.p.', 'pyp', '.p.'], colors: { p: c('#f59ac0'), y: c('#fff1b8') } };
const BLUE = { rows: ['.b.', 'byb', '.b.'], colors: { b: c('#7fa8f0'), y: c('#fff1b8') } };
const YELLOW = { rows: ['yy', 'yo'], colors: { y: c('#ffe35c'), o: c('#e8a92f') } };
const GLOWCAP = { rows: ['.c.', 'cwc', '.s.'], colors: { c: c('#4fd8d0'), w: c('#d8fff4'), s: c('#8a7cc0') } };
const SHARD = { rows: ['.a.', 'aba', '.b.'], colors: { a: c('#c9a4ff'), b: c('#8a5fd8') } };
const MOSS = { rows: ['.m.m', 'mnm.', '.mnm'], colors: { m: c('#3f8a86'), n: c('#5fb8a0') } };
const EMBER = { rows: ['.o.', 'oyo', '.o.'], colors: { o: c('#e0582a'), y: c('#ffd25a') } };
const CINDER = { rows: ['.b.', 'bdb'], colors: { b: c('#3a2a30'), d: c('#241820') } };
const SPROUT = { rows: ['g.g', '.g.'], colors: { g: c('#a8a04a') } };
const LEAF_RED = { rows: ['.r.', 'rrd', '.d.'], colors: { r: c('#d9542b'), d: c('#9a3328') } };
const LEAF_GOLD = { rows: ['.g.', 'ggo', '.o.'], colors: { g: c('#f9d35a'), o: c('#d98f2b') } };
const LEAF_PURPLE = { rows: ['pp.', '.pq'], colors: { p: c('#a3476a'), q: c('#6d2c50') } };
const GLINT = { rows: ['.w.', 'www', '.w.'], colors: { w: c('#ffffff') } };

const WATER: Liquid = {
  plain: 'rgb(111 179 212)', curtain: [[240, 251, 255], [168, 221, 244], [104, 178, 226], [66, 142, 206], [38, 92, 158]], foam: [[255, 255, 255], [190, 230, 246]], crest: [236, 249, 253], glint: [150, 214, 240],
  rim: [[214, 240, 250], [126, 197, 232], [74, 134, 188]], shadow: [16, 38, 92], shallow: [[150, 226, 236], [128, 208, 236]], isGlowing: false, bank: 16,
};
const LAVA: Liquid = {
  plain: 'rgb(238 104 32)', curtain: [[255, 244, 170], [255, 206, 84], [250, 142, 42], [226, 84, 28], [140, 34, 28]], foam: [[255, 248, 190], [255, 214, 96]], crest: [255, 240, 160], glint: [255, 214, 96],
  rim: [[255, 236, 140], [255, 176, 60], [232, 104, 36]], shadow: [120, 20, 24], shallow: [[255, 214, 96], [255, 176, 60]], isGlowing: true, bank: 16,
};
/** La glace d'un lac : elle affleure, et l'on passe de la berge à elle presque de plain-pied. */
const FROZEN: Liquid = {
  plain: 'rgb(178 216 242)', curtain: [[255, 255, 255], [222, 241, 253], [176, 214, 244], [136, 182, 228], [98, 142, 204]], foam: [[255, 255, 255], [226, 240, 252]], crest: [255, 255, 255], glint: [236, 248, 255],
  rim: [[255, 255, 255], [222, 240, 252], [150, 190, 230]], shadow: [92, 128, 196], shallow: [[236, 248, 255], [214, 236, 250]], isGlowing: false, bank: 4,
};
const plainLook = { isStony: false, isSandy: false, snow: false, roof: null, liquid: WATER, isBlooming: true };

const PEBBLE = { rows: ['.ab', 'abc', '.c.'], colors: { a: c('#c9bdb4'), b: c('#9a8d8a'), c: c('#54474e') } };
const FROND = { rows: ['.a.a', 'ab.b', '.bb.', '..c.'], colors: { a: c('#9ccf6a'), b: c('#5a9a4e'), c: c('#2c5a40') } };
const BONE = { rows: ['ab.', '.ab', '..a'], colors: { a: c('#fbf0d2'), b: c('#c9ac84') } };
const NUGGET = { rows: ['.w.', 'wgo', '.o.'], colors: { w: c('#fff3b0'), g: c('#f2bd4a'), o: c('#a8662c') } };
const DROPLET = { rows: ['.w.', 'wbb', '.b.'], colors: { w: c('#e2f6ff'), b: c('#7cb6e4') } };
/** Les sols d'une grotte : terre, chemin et roche de chaque salle, et les petites choses qu'on y trouve. */
const CAVE_ROOMS: Record<Exclude<GroundKind, 'meadow'>, Pick<Look, 'grass' | 'dirt' | 'rock' | 'specks' | 'isStony'>> = {
  cave: { grass: CAVERN, dirt: CAVERN_PATH, rock: CAVERN_ROCK, specks: [{ ...GLOWCAP, share: 0.06 }, { ...MOSS, share: 0.14 }], isStony: true },
  earth: { grass: ramp('#33272f #4b3b40 #645150 #7a6660 #8f7a70 #a69184 #cfbda8'), dirt: ramp('#4a332e #6e4e40 #8f6a52 #ab8565 #c39f7c #e2c8a4'), rock: ramp('#241b26 #463842 #68565e #8c787c #b2a09f #ded0c8'), specks: [{ ...PEBBLE, share: 0.09 }, { ...FROND, share: 0.06 }], isStony: true },
  moss: { grass: ramp('#143338 #1d4b48 #296656 #368062 #4a9a6c #6cb87e #aadc9c'), dirt: ramp('#38383c #565650 #757464 #928f7a #aeaa92 #d2ceb4'), rock: ramp('#18202e #2c3b49 #445a62 #647f80 #8ea69e #c4d6c6'), specks: [{ ...DAISY, share: 0.05 }, { ...FROND, share: 0.09 }], isStony: false },
  ochre: { grass: ramp('#38232b #563637 #744d41 #8f634c #a87a59 #c1956d #e8c89a'), dirt: ramp('#472a29 #6c4434 #915f42 #b17d53 #cb9b6a #ebc896'), rock: ramp('#2c1a26 #4e323a #74504e #9a705f #be9576 #e6c8a0'), specks: [{ ...PEBBLE, share: 0.08 }, { ...NUGGET, share: 0.05 }], isStony: true },
  amber: { grass: ramp('#46343c #69524f #8c7261 #ab9075 #c3aa8a #d8c3a2 #f6e8c8'), dirt: ramp('#5c4340 #87685a #ad8b70 #cbaa88 #e0c5a2 #f8e6c6'), rock: ramp('#34262e #5c464c #866b66 #ae9082 #d2b8a0 #f4e4c8'), specks: [{ ...PEBBLE, share: 0.07 }, { ...BONE, share: 0.05 }], isStony: true },
  slate: { grass: ramp('#18203e #26335e #36487c #475f96 #5b78aa #7896c0 #b4cee8'), dirt: ramp('#303a56 #4c5876 #6a7894 #8898b0 #a8b6c8 #d2dce6'), rock: ramp('#141a32 #283452 #405274 #617698 #8ea4be #c8d8e8'), specks: [{ ...DROPLET, share: 0.05 }, { ...PEBBLE, share: 0.05 }], isStony: true },
  crystal: { grass: ramp('#2a1a42 #432b64 #5e3f82 #78549a #8f69ae #aa86c4 #d8bcea'), dirt: ramp('#43304e #664d6e #876c8c #a68ca8 #c2abc0 #e4d2de'), rock: ramp('#20143a #3c2a60 #5b4484 #7d63a4 #a48cc4 #d6c4ec'), specks: [{ ...SHARD, share: 0.09 }, { ...PEBBLE, share: 0.03 }], isStony: true },
};
/** Le sol d'une salle ; dehors, l'herbe de la forêt. */
const roomLook = (kind: GroundKind): Look => {
  if (kind === 'meadow') return { ...lookOf('forest', 'summer'), rock: CAVE_ROOMS.earth.rock };
  const room = CAVE_ROOMS[kind];
  return { ...plainLook, ...room, bank: room.rock, tufts: room.isStony ? 0.2 : 0.75, roof: DARKNESS, shade: c('#8a84b0') };
};

export function lookOf(land: Land, season: string | null): Look {
  if (land === 'cave') return roomLook('cave');
  if (land === 'volcano') return { ...plainLook, grass: ASH, dirt: ASH_PATH, rock: BASALT, bank: BASALT, specks: [{ ...EMBER, share: 0.02 }, { ...CINDER, share: 0.1 }, { ...SPROUT, share: 0.05 }], tufts: 0.3, liquid: LAVA, shade: c('#97809a') };
  // La neige : l'hiver y est la seule saison.
  if (land === 'snow') return { ...lookOf('mountain', 'winter'), dirt: SNOW_PATH, liquid: FROZEN };
  const [isBeach, isForest, isMountain] = [land === 'beach', land === 'forest', land === 'mountain'];
  const time = (season ?? 'summer') as 'spring' | 'summer' | 'autumn' | 'winter';
  const snow = time === 'winter';
  const grass = isForest && (time === 'summer' || time === 'spring') ? (time === 'summer' ? GRASS.forest : GRASS.summer) : isMountain && time === 'summer' ? GRASS.alpine : GRASS[time];
  const specks = {
    spring: [{ ...DAISY, share: 0.05 }, { ...PINK, share: 0.04 }, { ...BLUE, share: 0.03 }, { ...YELLOW, share: 0.05 }],
    summer: [{ ...DAISY, share: 0.03 }, { ...YELLOW, share: 0.045 }],
    autumn: [{ ...LEAF_RED, share: 0.13 }, { ...LEAF_GOLD, share: 0.12 }, { ...LEAF_PURPLE, share: 0.07 }],
    winter: [{ ...GLINT, share: 0.04 }],
  }[time];
  return { grass, dirt: isBeach ? (snow ? SAND_SNOW : SAND) : snow ? EARTH_SNOW : isMountain ? GRAVEL : EARTH, rock: isBeach ? SANDSTONE : isMountain ? (snow ? GRANITE_SNOW : GRANITE) : ROCK, bank: isMountain ? GRANITE : BANK, specks, isStony: false, isSandy: isBeach, snow, isBlooming: time === 'spring' || time === 'summer', roof: null, liquid: WATER, tufts: snow ? 0.4 : isForest ? 0.95 : 0.8, shade: snow ? SHADE_SNOW : isBeach ? SHADE_SAND : SHADE };
}

/** Le gazon : de petits brins serrés, en quinconce. `a` : pointe claire, `b` : brin, `c` : pied à l'ombre. */
const SWARD: readonly string[][] = [
  ['a...a', '.b.b.', '.cbc.'],
  ['..a..', 'a.b.a', '.bcb.'],
  ['a..', '.b.a', '.cb.'],
  ['.a.a', '.bb.', '..c.'],
  ['a.a', '.b.', '.c.'],
];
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

/** Cailloux, gravillons et fissures d'un sol de pierre, dans les couleurs du sol lui-même. */
const STONES: readonly string[][] = [
  ['.55.', '5432', '.11.'],
  ['55.', '431', '.1.'],
  ['..555..', '.54443.', '5444332', '.32221.', '..111..'],
  ['5.', '21'],
  ['1....', '.11..', '...11', '....1'],
  ['..1.', '.1..', '11..', '..1.', '...1'],
  ['5..5.', '2.42.', '..1..'],
];

const RIM = 3;
/** Jusqu'où l'écume s'étale sous une cascade. */
const SPRAY = 34;

/** Une couleur telle que la range l'image : quatre octets d'un seul tenant. */
const pack = ([r, g, b]: Rgb, alpha = 255): number => ((alpha << 24) | (b << 16) | (g << 8) | r) >>> 0;
const blend = (from: Rgb, to: Rgb, share: number): Rgb => from.map((channel, k) => Math.round(channel + (to[k]! - channel) * share)) as Rgb;

const enum Kind { Grass, Dirt, Water, Bank, Face, Rim, Stream, Fall, Stair, Slope }
/** Hauteur d'une marche, et ce que l'escalier dépasse au pied de la paroi. */
const STEP = 7;
const FOOT = 6;
/** Une pente de neige commence avant la paroi et s'étale bien plus loin qu'elle. */
const [BROW, APRON] = [12, 34];

const hash = (a: number, b: number): number => {
  let h = Math.imul(a, 374761393) ^ Math.imul(b, 668265263);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
};

/** De combien la neige d'une pente déborde de côté : des congères inégales, qui s'étalent vers le bas. */
const spill = (y: number, side: number, down: number): number => (7 + valueNoise(y / 17, side < 0 ? 31 : 47) * 9 + valueNoise(y / 6, side < 0 ? 5 : 9) * 3 + down * 7) * Math.sin(Math.min(1, 0.12 + down * 1.4, (1 - down) * 5 + 0.1) * Math.PI / 2);

/** Longueur du brin d'herbe qui dépasse en ce point d'une lisière : des dents irrégulières de 3 à 4 pixels de large. */
function blade(along: number, band: number, reach: number): number {
  const slot = Math.floor(along / 3.4);
  const inside = along / 3.4 - slot;
  return Math.round((0.35 + hash(slot, band) * 0.65) * reach * (1 - Math.abs(inside * 2 - 1) * 0.85));
}

/** Le bord d'un sol de pierre : usé, sans brins. */
const worn = (along: number, band: number): number => Math.round(1.4 + valueNoise(along / 9, band * 3.7) * 1.8);

/** Côté du motif de la roche, et ses paliers vers le noir. */
const [SLAB_WIDE, SLAB_TALL, GLOOM] = [448, 320, 9];
/** Le dessus de la roche : de grosses pierres serrées, éclairées d'en haut à gauche, en tons de 0 (fissure) à 4. Le motif se répète. */
function paintSlab(): Uint8Array {
  const [across, down] = [14, 13];
  const [w, h] = [SLAB_WIDE / across, SLAB_TALL / down];
  const tones = new Uint8Array(SLAB_WIDE * SLAB_TALL);
  for (let y = 0; y < SLAB_TALL; y++) for (let x = 0; x < SLAB_WIDE; x++) {
    const [px, py] = [x + valueNoise(x / 7, y / 6) * 2.4, y + valueNoise(x / 6, y / 7 + 40) * 2.4];
    const [col, row] = [Math.floor(px / w), Math.floor(py / h)];
    let [best, next, dx, dy, id] = [Infinity, Infinity, 0, 0, 0];
    for (let j = row - 1; j <= row + 1; j++) for (let i = col - 1; i <= col + 1; i++) {
      const [ci, cj] = [((i % across) + across) % across, ((j % down) + down) % down];
      const [u, v] = [px - (i + 0.15 + hash(ci, cj) * 0.7) * w, (py - (j + 0.15 + hash(cj + 50, ci) * 0.7) * h) * 1.25];
      const far = Math.hypot(u, v);
      if (far < best) [next, best, dx, dy, id] = [best, far, u, v, hash(ci + 9, cj + 90)];
      else if (far < next) next = far;
    }
    const gap = next - best;
    const lit = (-dx * 0.6 - dy) / Math.max(8, best);
    tones[y * SLAB_WIDE + x] = gap < 2 ? 0 : gap < 6 ? (lit > 0.2 ? 4 : 1) : clamp(Math.round(1.9 + id * 1.1 + valueNoise(x / 5, y / 4) * 0.7 + lit * 0.4), 1, 3);
  }
  return tones;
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
export function paintClearing({ grass, dirt }: Look, soil: ImageBitmap | null, width: number, height: number): HTMLCanvasElement {
  const [canvas, context] = createCanvas(width, height);
  context.fillStyle = css(dirt[3]!);
  if (soil) repeatTile(context, soil, { x: 0, y: 0, width, height });
  else context.fillRect(0, 0, width, height);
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

/** Dépôts d'une source chaude, de la cendre au bord de l'eau : rouille, ocre, or, crème. */
const SINTER = ramp('#6d4436 #a45f3c #d08a4a #e9b868 #f4d998 #fbf0d2 #fffdf0');
/** Son eau, du bord au plus profond. */
const THERMAL = ramp('#e2fbf0 #a4efe0 #6cdcd6 #41c1cd #2ba0c0 #2380ae #1f6698');
/** Hauteur du calcaire au bord du bassin. */
const LEDGE = 9;

/** Les sources chaudes : des bassins creusés dans le sol, que des dépôts de couleur cernent en gradins. */
function paintSprings(terrain: Terrain, pixels: Uint32Array, kind: Uint8Array, width: number, height: number): void {
  const { margin } = terrain;
  const mask = terrain.mask('spring');
  // Distance au bord, comptée en tiers de pixel : négative au sec, positive dans l'eau.
  const far = 180;
  const reach = (isInside: boolean): Int16Array => {
    const gap = Int16Array.from(mask, (wet) => ((wet === 1) === isInside ? far : 0));
    const relax = (i: number, by: readonly number[], cost: readonly number[]): void => by.forEach((step, k) => { gap[i] = Math.min(gap[i]!, gap[i + step]! + cost[k]!); });
    for (let row = 1; row < height - 1; row++) for (let column = 1; column < width - 1; column++) { const i = row * width + column; if (gap[i]) relax(i, [-1, -width, -width - 1, -width + 1], [3, 3, 4, 4]); }
    for (let row = height - 2; row > 0; row--) for (let column = width - 2; column > 0; column--) { const i = row * width + column; if (gap[i]) relax(i, [1, width, width - 1, width + 1], [3, 3, 4, 4]); }
    return gap;
  };
  const [inside, outside] = [reach(true), reach(false)];
  const crusted = (i: number, x: number, y: number): boolean => !mask[i] && kind[i] !== Kind.Face && kind[i] !== Kind.Stair && outside[i]! / 3 < 15 + valueNoise(x / 23, y / 19) * 8 + valueNoise(x / 6, y / 5) * 2.5;
  const bank = new Uint8Array(width);
  for (let row = 1, i = width; row < height - 1; row++) {
    for (let column = 0; column < width; column++, i++) {
      const [x, y] = [column - margin, row - margin];
      bank[column] = mask[i] ? Math.min(255, bank[column]! + 1) : 0;
      if (outside[i]! >= far || column === 0 || column === width - 1) continue;
      const wave = valueNoise(x / 9, y / 7) * 2.4 + valueNoise(x / 3.5, y / 3) * 0.9;
      if (!mask[i]) {
        if (!crusted(i, x, y)) continue;
        // Des marches basses : le dessus prend la lumière, l'arête du bas reste dans l'ombre.
        kind[i] = Kind.Bank;
        const isBrink = !crusted(i + width, x, y + 1) || !crusted(i - 1, x - 1, y) || !crusted(i + 1, x + 1, y);
        const away = outside[i]! / 3 + wave;
        const step = (from: number): number => (from < 3.4 ? 5 : from < 7 ? 4 : from < 11 ? 3 : from < 15.5 ? 2 : 1);
        const tone = step(away);
        const below = step(outside[i + width]! / 3 + wave);
        const above = step(outside[i - width]! / 3 + wave);
        pixels[i] = pack(SINTER[isBrink ? 0 : below < tone ? Math.max(1, tone - 2) : above < tone && hash(column >> 1, row) > 0.35 ? Math.min(6, tone + 1) : hash(column >> 1, row >> 1) > 0.93 ? tone - 1 : tone]!);
        continue;
      }
      kind[i] = Kind.Bank;
      const face = bank[column]!;
      if (face <= LEDGE) {
        // La paroi de calcaire, en strates.
        const layer = face + Math.round(valueNoise(x / 8, 3) * 1.5);
        pixels[i] = pack(SINTER[face === 1 ? 6 : face === LEDGE ? 1 : layer % 4 === 0 ? 2 : layer < 4 ? 4 : 3]!);
        continue;
      }
      const deep = inside[i]! / 3 + wave * 1.5;
      if (inside[i]! / 3 < 2 || face === LEDGE + 1) { pixels[i] = pack(THERMAL[0]!); continue; }
      const edges = [4, 8.5, 14, 21, 30, 40];
      const at = edges.findIndex((edge) => deep < edge);
      const tone = at < 0 ? 6 : at;
      // Près d'une limite, les deux teintes s'entremêlent en damier.
      const next = edges[tone];
      const isMixed = next !== undefined && next - deep < 1.4 && (column + row) % 2 === 0;
      const shaded = face < LEDGE + 6 ? 1 : 0;
      const glint = valueNoise(x / 7, y / 1.7) > 0.72 && valueNoise(x / 19, y / 11) > 0.1;
      pixels[i] = pack(THERMAL[glint ? Math.max(0, tone - 2) : clamp(tone + (isMixed ? 1 : 0) + shaded, 0, 6)]!);
    }
  }
}

/** Distance de chaque point de la roche à la salle la plus proche, en tiers de pixel. */
function depthOfRock(high: Uint8Array, width: number, height: number): Int16Array {
  const gap = Int16Array.from(high, (isRock) => (isRock ? 999 : 0));
  const relax = (i: number, a: number, b: number, c: number, d: number): void => { gap[i] = Math.min(gap[i]!, gap[i + a]! + 3, gap[i + b]! + 3, gap[i + c]! + 4, gap[i + d]! + 4); };
  for (let row = 1; row < height - 1; row++) for (let i = row * width + 1; i < (row + 1) * width - 1; i++) if (gap[i]) relax(i, -1, -width, -width - 1, -width + 1);
  for (let row = height - 2; row > 0; row--) for (let i = (row + 1) * width - 2; i > row * width; i--) if (gap[i]) relax(i, 1, width, width - 1, width + 1);
  return gap;
}

/** Peint le sol d'une carte, falaise et berges comprises, en laissant des trous là où l'on doit voir l'eau : `onWater` les note. */
export function paintLand(terrain: Terrain, look: Look, onWater: (x: number, y: number) => void): HTMLCanvasElement {
  const { margin, shore, relief } = terrain;
  const BANK_FACE = look.liquid.bank;
  const isStream = (x: number, y: number): boolean => relief?.isStream(x, y) ?? false;
  const [canvas, context] = createCanvas(terrain.width + margin * 2, terrain.height + margin * 2);
  const { width, height } = canvas;
  const image = context.createImageData(width, height);
  const pixels = new Uint32Array(image.data.buffer);
  const size = width * height;
  const put = (index: number, color: Rgb, alpha = 255): void => {
    pixels[index] = pack(color, alpha);
  };

  // 1. La nature de chaque point, avant les brins qui dépassent.
  const trail = terrain.mask('path');
  const bare = look.isSandy ? trail.map((isTrail) => 1 - isTrail) : trail;
  const wet = shore ? new Uint8Array(size) : terrain.mask('water');
  const high = terrain.rock?.slice() ?? new Uint8Array(size);
  const hasStream = new Uint8Array(width);
  for (let column = 0; relief && column < width; column++) {
    const edge = clamp(relief.edgeAt(column - margin) + margin, 0, height);
    for (let row = 0; row < edge; row++) high[row * width + column] = 1;
    if (!relief.isNearStream(column - margin)) continue;
    hasStream[column] = 1;
    // Au pied d'une cascade, l'eau file jusqu'à la mare.
    for (let row = edge; !shore && row < height; row++) if (isStream(column - margin + 0.5, row - margin + 0.5)) wet[row * width + column] = 1;
  }
  const at = (mask: Uint8Array, column: number, row: number): number => mask[clamp(row, 0, height - 1) * width + clamp(column, 0, width - 1)]!;

  // Le sol de chaque salle, relevé de deux en deux pixels : celui du repère le plus proche, à une ondulation près.
  const patches = terrain.grounds;
  const looks = patches.length > 0 ? patches.map(({ look: kind }) => roomLook(kind)) : [look];
  const outside = patches.findIndex(({ look: kind }) => kind === 'meadow');
  const half = Math.ceil(width / 2);
  const rooms = new Uint8Array(patches.length > 0 ? half * Math.ceil(height / 2) : 0);
  for (let i = 0; i < rooms.length; i++) {
    const [x, y] = [(i % half) * 2 - margin, Math.floor(i / half) * 2 - margin];
    const [px, py] = [x + valueNoise(x / 60, y / 60) * 44 + valueNoise(x / 9, y / 8) * 9 + (hash(x + 7, y) - 0.5) * 26, y + valueNoise(x / 55 + 30, y / 55) * 34 + valueNoise(x / 8, y / 9 + 30) * 8 + (hash(y, x + 3) - 0.5) * 26];
    // Dehors, tout est de plein air : le pied de la falaise et l'herbe qui la coiffe.
    if (terrain.daylight && y > terrain.daylight.from + (terrain.isRock(x, y) ? 34 + valueNoise(x / 26, 3) * 16 + valueNoise(x / 6, 9) * 5 : 112)) {
      rooms[i] = outside;
      continue;
    }
    let least = Infinity;
    for (let k = 0; k < patches.length; k++) {
      const far = (px - patches[k]!.x) ** 2 + (py - patches[k]!.y) ** 2;
      if (far < least) [least, rooms[i]] = [far, k];
    }
  }
  const roomAt = (column: number, row: number): number => (rooms.length > 0 ? rooms[(row >> 1) * half + (column >> 1)]! : 0);

  // 2. Profondeur sous le bord : parois des falaises et des mares.
  /** Le bord des ressauts. */
  const lips = new Set<number>();
  const kind = new Uint8Array(size);
  const depth = new Uint8Array(size);
  /** Longueur d'eau d'un seul tenant à gauche de chaque point, 255 au plus. */
  const run = new Uint8Array(size);
  const [lefts, rights] = [new Uint8Array(height), new Uint8Array(height)];
  for (let column = 0; column < width; column++) {
    let [fall, bank, hang, stand] = [255, 255, 0, 0];
    /** Hauteur de la paroi que l'on descend. */
    let drop = CLIFF;
    const walls = Array.from({ length: (relief?.total ?? 1) - 1 }, (_, k) => ({ edge: relief!.edgeAt(column - margin, k + 1) + margin, isStair: relief!.isStair(column - margin, k + 1), isSlope: relief!.isSlope(column - margin, k + 1), beside: relief!.besideSlope(column - margin, k + 1), isSummit: k + 1 >= relief!.count, height: relief!.heightOf(k + 1, column - margin) })).filter(({ height }) => height > 5);
    if (column % 32 === 0) {
      for (let row = 0; row < height; row++) {
        lefts[row] = blade(row, (column >> 5) + 17, 4);
        rights[row] = blade(row + 5, (column >> 5) + 43, 4);
      }
    }
    for (let row = 0; row < height; row++) {
      const i = row * width + column;
      if (row % 32 === 0) {
        hang = blade(column, row >> 5, 5);
        stand = blade(column + 7, (row >> 5) + 91, 6);
      }
      if (looks[roomAt(column, row)]!.isStony) [hang, stand] = [worn(column, row >> 5), worn(column + 7, (row >> 5) + 91)];
      const wall = walls.find(({ edge, height, isSlope }) => row >= edge - (isSlope ? BROW : 0) && row < edge + height + (isSlope ? APRON : FOOT));
      const drift = walls.find(({ edge, height, beside }) => beside !== 0 && Math.abs(beside) < 26 && row >= edge - BROW && row < edge + height + APRON && Math.abs(beside) < spill(row - margin, beside, (row - edge + BROW) / (BROW + height + APRON)));
      if (drift) { kind[i] = Kind.Slope; depth[i] = row - drift.edge + BROW; fall = 255; continue; }
      if (wall?.isStair) { kind[i] = wall.isSlope ? Kind.Slope : Kind.Stair; depth[i] = row - wall.edge + (wall.isSlope ? BROW : 0); fall = 255; continue; }
      if (wall && row === wall.edge) { fall = 0; drop = wall.height; lips.add(i - width); }
      // Un gradin se dresse sur le plateau lui-même.
      const isStep = wall?.isSummit && row < wall.edge + STEEP;
      if (high[i]) drop = CLIFF;
      fall = isStep ? row - wall.edge + 1 : high[i] ? 0 : Math.min(255, fall + 1);
      bank = !wet[i] ? 0 : Math.min(255, bank + 1);
      run[i] = !wet[i] ? 0 : column === 0 ? 255 : Math.min(255, run[i - 1]! + 1);
      const flows = hasStream[column] === 1 && (high[i] || fall <= CLIFF) && isStream(column - margin, row - margin);
      if (flows && high[i] && !isStep) kind[i] = Kind.Stream;
      else if (flows) { kind[i] = Kind.Fall; depth[i] = fall; }
      else if ((!high[i] || isStep) && fall <= (isStep ? STEEP : drop)) {
        const foot = fall + stand > (isStep ? STEEP : drop);
        kind[i] = fall <= hang ? Kind.Grass : !foot ? Kind.Face : look.isSandy && at(bare, column, row + 8) ? Kind.Dirt : Kind.Grass;
        depth[i] = isStep ? fall : fall + CLIFF - drop;
      } else if (wet[i]) {
        kind[i] = bank <= Math.max(1, hang - 1) || !at(wet, column, row + Math.max(1, stand - 1)) ? Kind.Grass : bank <= BANK_FACE ? Kind.Bank : Kind.Water;
        depth[i] = bank;
        if (kind[i] === Kind.Water && (!at(wet, column - RIM, row) || !at(wet, column + RIM, row) || !at(wet, column, row + RIM + 2))) kind[i] = Kind.Rim;
      } else if (bare[i] && !high[i]) {
        const isOpen = at(bare, column, row - hang) && at(bare, column, row + stand) && at(bare, column - lefts[row]!, row) && at(bare, column + rights[row]!, row);
        kind[i] = isOpen ? Kind.Dirt : Kind.Grass;
      }
    }
  }
  const kindAt = (column: number, row: number): Kind => at(kind, column, row);
  /** L'eau est en contrebas : la berge, du côté du soleil, y jette son ombre. `reaches` : la terre à chercher, ligne par ligne au-dessus du point. */
  const reaches: { up: number; from: number; to: number }[] = [];
  for (let h = 1; h <= BANK_FACE; h++) {
    const [across, up] = [Math.round(h * SUN.x), BANK_FACE + Math.round(h * SUN.y)];
    if (reaches.at(-1)?.up === up) reaches.at(-1)!.to = across;
    else reaches.push({ up, from: across, to: across });
  }
  const isUnderBank = (column: number, row: number): boolean => reaches.some(({ up, from, to }) => at(run, column - from, row - up) <= to - from);

  // 3. Les couleurs.
  const paints = (own: Look) => ({
    look: own, turf: pack(own.grass[4]!), roof: own.roof && Array.from({ length: GLOOM }, (_, k) => [0, 1, 2, 3, 4].map((tone) => pack(blend(blend(own.rock[tone]!, CAVERN_ROCK[Math.min(tone, 3)]!, Math.min(1, k / 4)), own.roof!, 0.3 + (k / (GLOOM - 1)) * 0.52)))), lush: pack(blend(own.grass[4]!, own.grass[5]!, 0.5)), dull: pack(blend(own.grass[4]!, own.grass[3]!, 0.45)),
    soil: pack(own.dirt[3]!), bright: pack(blend(own.dirt[3]!, own.dirt[4]!, 0.55)), dark: pack(blend(own.dirt[3]!, own.dirt[2]!, 0.45)),
  });
  /** Au-dessus du premier ressaut, la neige peut ne jamais fondre : elle déborde un peu de la paroi. */
  const palettes = looks.map(paints);
  const [warm, cold] = [palettes[0]!, terrain.isSnowcapped && !look.snow ? paints(lookOf(terrain.land, 'winter')) : null];
  const snowline = Int32Array.from({ length: width }, (_, column) => (cold && relief ? relief.edgeAt(column - margin, 1) + margin + 8 : -1));
  const paintsAt = (column: number, row: number): typeof warm => (cold && row < snowline[column]! ? cold : palettes[roomAt(column, row)]!);
  const slab = look.roof && paintSlab();
  const buried = look.roof && depthOfRock(high, width, height);
  const rowsOfRock = [blocks(width, 11, 9, 19), blocks(width, 12, 12, 24), blocks(width, 13, 10, 20)];
  const tiers = [0, 13, 30, CLIFF + 1];
  /** Un gradin est fait de blocs bien plus gros. */
  const rowsOfCrag = [blocks(width, 21, 18, 40), blocks(width, 22, 26, 54), blocks(width, 23, 22, 46), blocks(width, 24, 20, 38)];
  const crags = [0, 17, 42, 65, STEEP + 1];
  const [meadow, ground] = [new Float64Array(width), new Float64Array(width)];
  /** Les rides du sable ondulent : leur décalage, colonne par colonne. */
  const drift = Float64Array.from({ length: width }, (_, column) => valueNoise((column - margin) / 31, 2) * 2);
  for (let row = 0, i = 0; row < height; row++) {
    const y = row - margin;
    // Vers les lignes voisines, sans sortir de l'image.
    const [up, up2, up3] = [1, 2, 3].map((k) => Math.min(k, row) * width) as Rgb;
    const [down, down2] = [1, 2].map((k) => Math.min(k, height - 1 - row) * width) as [number, number];
    addNoise(addNoise(addNoise(meadow.fill(0), -margin, 78, y / 52 + 4, 1, 9), -margin, 15, y / 11, 0.3), -margin, 4, y / 3, 0.14);
    // Le sable ondule en longues rides ; la terre battue a de simples plages.
    if (look.isSandy) addNoise(ground.fill(0), -margin, 46, y / 17, 0.85, 3);
    else addNoise(addNoise(ground.fill(0), -margin, 23, y / 14), -margin, 6, y / 5, 0.34);
    for (let column = 0; column < width; column++, i++) {
      const x = column - margin;
      const [left, right] = [column > 0 ? 1 : 0, column < width - 1 ? 1 : 0];
      const here = kind[i] as Kind;
      const { look: own, turf, lush, dull, soil, bright, dark, roof } = paintsAt(column, row);
      const { grass, dirt, rock, bank, liquid } = own;
      if (roof && high[i] && here === Kind.Grass) {
        // L'arête de la paroi prend la lumière ; derrière, la roche pleine s'assombrit à mesure qu'on s'éloigne des salles.
        const near = buried![i]! / 3;
        const tone = slab![(row % SLAB_TALL) * SLAB_WIDE + (column % SLAB_WIDE)]!;
        if (near < 2) put(i, rock[4]!);
        else if (near < 5 + tone) put(i, rock[near < 3 ? 3 : tone === 0 ? 1 : 2]!);
        else pixels[i] = roof[clamp(Math.floor(near / 13 + ((column + row) % 2) * 0.35), 0, GLOOM - 1)]![tone]!;
        continue;
      }
      if (here === Kind.Grass) {
        // Base unie, grandes plages, et un liseré sombre là où elle surplombe autre chose. L'herbe vaut 0 : la somme dit si tout en est.
        const isHigh = high[i]!;
        const isRidge = (lips.size > 0 && lips.has(i)) || isHigh !== high[i - left]! || (isHigh ? !high[i + right] : high[i + down]);
        // Une pente de neige naît du sol et s'y fond : rien ne la cerne.
        if (relief && [-left, right, down, -up, -2 * left, 2 * right, down2, -up2].some((step) => kind[i + step] === Kind.Slope)) { pixels[i] = turf; continue; }
        if (isRidge) put(i, grass[0]!);
        else if (kind[i + down]! + kind[i - left]! + kind[i + right]! + kind[i - up]! > 0) put(i, grass[1]!);
        else if (kind[i + down2]! + kind[i - Math.min(2, column)]! + kind[i + Math.min(2, width - 1 - column)]! + kind[i - up2]! > 0) put(i, grass[kind[i - up2] !== Kind.Grass ? 5 : 3]!);
        else pixels[i] = meadow[column]! > 0.42 ? lush : meadow[column]! < -0.42 ? dull : turf;
        continue;
      }
      if (here === Kind.Dirt) {
        if (kind[i - up] === Kind.Face || kind[i - up2] === Kind.Face || (lips.size > 0 && lips.has(i))) { put(i, dirt[0]!); continue; }
        if (kind[i - up] === Kind.Grass) { put(i, dirt[1]!); continue; }
        if (kind[i - up2] === Kind.Grass || kind[i - up3] === Kind.Grass || kind[i - left] === Kind.Grass || kind[i + right] === Kind.Grass || kind[i + down] === Kind.Grass) { put(i, dirt[2]!); continue; }
        const patch = look.isSandy ? ground[column]! + valueNoise(x / 13, y / 4.5 + drift[column]!) * 0.42 : ground[column]!;
        pixels[i] = patch > 0.44 ? bright : patch < -0.5 ? dark : soil;
        continue;
      }
      if (here === Kind.Slope) {
        // La neige damée bascule : une crête en pleine lumière, la pente bleutée et ses sillons, puis le replat ; deux congères la bordent.
        let from = column;
        while (from > 0 && kind[i - (column - from) - 1] === Kind.Slope) from--;
        let to = column;
        while (to < width - 1 && kind[i + (to - column) + 1] === Kind.Slope) to++;
        const down = depth[i]! / (BROW + CLIFF + APRON);
        const [near, isRight] = column - from < to - column ? [column - from, false] : [to - column, true];
        const bank = 4 + Math.sin(down * Math.PI) * 11 + valueNoise(y / 15, isRight ? 3 : 8) * 6 + valueNoise(y / 5, isRight ? 6 : 2) * 2;
        const wave = valueNoise(x / 21, y / 26) * 0.12;
        const ragged = 2.5 + valueNoise(y / 6, isRight ? 21 : 14) * 3.4 + (0.5 - Math.sin(down * Math.PI)) * 5;
        if (near < ragged) pixels[i] = turf;
        else if (near < bank) put(i, grass[near < ragged + 1 ? 2 : near > bank - 2 ? (isRight ? 5 : 1) : isRight ? (near > bank * 0.55 ? 4 : 2) : near < bank * 0.6 ? 6 : 4]!);
        else if (!isRight && near < bank + 7) put(i, grass[1]!);
        else if (down < 0.1 + wave * 0.3) put(i, dirt[down < 0.05 ? 4 : 5]!);
        else {
          const tone = down < 0.17 + wave ? 2 : down < 0.3 + wave ? 1 : down < 0.6 + wave ? 0 : down < 0.76 + wave ? 1 : down < 0.92 + wave ? 2 : 3;
          const isGroove = (x + Math.round(Math.sin(y / 13) * 2)) % 6 === 0;
          put(i, dirt[isGroove && tone < 3 ? tone + 1 : tone]!);
        }
        continue;
      }
      if (here === Kind.Stair) {
        // Des marches de pierre usées entre deux bordures, vues d'au-dessus : le dessus clair, la contremarche dans l'ombre.
        let from = column;
        while (kind[i - (column - from) - 1] === Kind.Stair && from > 0) from--;
        let to = column;
        while (kind[i + (to - column) + 1] === Kind.Stair && to < width - 1) to++;
        const below = depth[i]!;
        const [near, side] = column - from < to - column ? [column - from, 0] : [to - column, 1];
        const wear = valueNoise(x / 5, y / 3) * 0.7;
        if (near < RAIL) {
          const block = (below + 4) % 15;
          const tone = near === 0 || near === RAIL - 1 || block === 0 || below >= CLIFF + FOOT - 1 ? 0 : block < 3 ? 5 : clamp(Math.round(3.8 - near * 0.25 * (side ? 1.4 : 0.4) + wear), 2, 5);
          put(i, rock[tone]!);
          continue;
        }
        const inside = below % STEP;
        const joint = hash(Math.floor((x + Math.floor(below / STEP) * 11) / 21), Math.floor(below / STEP)) ;
        const seam = (x + Math.floor(below / STEP) * 11) % 21 === 0;
        const shadow = side === 0 && near < RAIL + 5 ? 1 : 0;
        put(i, rock[inside === STEP - 1 ? 0 : inside >= STEP - 3 ? 1 : clamp(Math.round((inside === 0 ? 5 : 4.1) - (seam ? 1.4 : 0) - shadow + (joint - 0.5) * 0.9 + wear), 1, 5)]!);
        continue;
      }
      if (here === Kind.Stream) {
        onWater(x, y);
        const isEdge = kindAt(column - 2, row) !== Kind.Stream || kindAt(column + 2, row) !== Kind.Stream;
        const crest = kindAt(column, row + 4) === Kind.Fall;
        if (isEdge) put(i, bank[kind[i - left] !== Kind.Stream || kind[i + right] !== Kind.Stream ? 0 : 2]!);
        else if (crest || valueNoise(x / 2, y / 9) > 0.62) put(i, crest ? liquid.crest : liquid.glint);
        else if (kindAt(column - 5, row) !== Kind.Stream) put(i, liquid.shadow, 80);
        continue;
      }
      if (here === Kind.Fall) {
        // Rideau d'eau : des filets verticaux qui se resserrent, un bord plus sombre, l'écume au pied.
        const below = depth[i]!;
        const isEdge = [-left, right].some((side) => { const beside = kind[i + side]; return beside !== Kind.Fall && beside !== Kind.Water && beside !== Kind.Stream && beside !== Kind.Rim; });
        const strand = valueNoise(x / 1.7, y / 17) + valueNoise(x / 4.5, y / 30 + 3) * 0.6;
        const foam = below > (high[i] ? STEEP : CLIFF) - 9 + valueNoise(x / 3, 4) * 4;
        put(i, isEdge ? liquid.curtain[4] : foam ? liquid.foam[valueNoise(x / 2, y / 2) > -0.3 ? 0 : 1] : liquid.curtain[strand > 0.5 ? 0 : strand > 0.12 ? 1 : strand > -0.4 ? 2 : 3]);
        continue;
      }
      if (here === Kind.Water) {
        onWater(x, y);
        // L'écume s'étale au pied d'une cascade.
        let spray = hasStream[column] ? 0 : SPRAY;
        while (spray < SPRAY && kindAt(column, row - spray) !== Kind.Fall) spray++;
        if (spray < SPRAY && valueNoise(x / 3.4, y / 2.4) > -0.9 + spray * 0.058) { put(i, liquid.foam[spray < 9 && valueNoise(x / 2, y / 2) > -0.2 ? 0 : 1], 255 - spray * 4); continue; }
        // Un filet clair au ras de la berge, son reflet sombre, puis son ombre.
        const near = depth[i]! - BANK_FACE;
        if (near <= 1) put(i, liquid.rim[0], 210);
        else if (near <= 11 - (hash(column >> 1, 3) > 0.5 ? 2 : 0) || isUnderBank(column, row)) put(i, liquid.shadow, 96);
        else {
          const cover = terrain.coverage('water', x + 0.5, y + 0.5);
          if (cover < 0.68) put(i, liquid.shallow[0], 92);
          else if (cover < 0.84 + valueNoise(x / 9, y / 7) * 0.08) put(i, liquid.shallow[1], 44);
        }
        continue;
      }
      if (here === Kind.Rim) {
        onWater(x, y);
        const isEdge = !wet[i - left] || !wet[i + right] || !at(wet, column, row + 3) || kind[i + down] === Kind.Grass;
        put(i, isEdge ? bank[1]! : hash(column >> 1, row >> 1) > 0.75 ? liquid.rim[0] : liquid.rim[isUnderBank(column, row) ? 2 : 1], isEdge ? 255 : 210);
        continue;
      }
      if (here === Kind.Bank) {
        const v = depth[i]! / BANK_FACE;
        const seam = hash(Math.floor((column + Math.round(valueNoise(column / 9, 2) * 3)) / 7), 5) > 0.42 && column % 7 === 0;
        // Là où elle s'interrompt, elle montre son angle.
        const isCorner = [-left, right].some((side) => { const beside = kind[i + side]; return beside === Kind.Water || beside === Kind.Rim || beside === Kind.Fall; });
        const tone = isCorner || depth[i]! >= BANK_FACE - 1 ? 0 : seam ? 1 : clamp(Math.round(4.2 - v * 3 + valueNoise(x / 5, y / 3) * 1.1), 1, 4);
        put(i, bank[tone]!);
        continue;
      }
      // La roche : des blocs arrondis, en trois rangées, ou quatre pour un gradin, dont les assises ondulent.
      const isCrag = high[i] === 1;
      const foot = isCrag ? STEEP : CLIFF;
      const steps = isCrag ? crags : tiers;
      const below = isCrag ? clamp(depth[i]! + Math.round(valueNoise(x / 19, 6) * 5 * Math.sin((depth[i]! / STEEP) * Math.PI)), 0, STEEP) : depth[i]!;
      const tier = steps.findIndex((_, k) => below < steps[k + 1]!);
      const starts = (isCrag ? rowsOfCrag : rowsOfRock)[tier]!;
      const start = starts[column]!;
      let end = column;
      while (end < width && starts[end] === start) end++;
      const u = ((column - start + 0.5) / (end - start)) * 2 - 1;
      const v = ((below - steps[tier]! + 0.5) / (steps[tier + 1]! - steps[tier]!)) * 2 - 1;
      const round = Math.abs(u) ** 3.4 + Math.abs(v) ** 3.4;
      const light = 0.62 - v * 0.34 - u * 0.2 + valueNoise(x / 4.5 + tier * 9, y / 3.4) * 0.16 - tier * 0.05 + (hash(start, tier) - 0.5) * 0.16;
      let tone = round > 1 || below >= foot - 1 ? 0 : round > 0.78 && (u > 0.2 || v > 0.2) ? 1 : clamp(Math.round(light * 5), 1, 5);
      if (below <= 6 + (hash(column >> 1, 8) > 0.5 ? 1 : 0)) tone = Math.max(0, tone - 2);
      // La neige s'accroche au sommet des gros blocs.
      if (isCrag && own.snow && tier > 0 && tone > 0 && v < -0.45 + valueNoise(x / 7, tier * 5) * 0.5 && hash(start, tier + 40) > 0.42) { put(i, grass[tone > 3 ? 5 : tone > 1 ? 4 : 3]!); continue; }
      put(i, rock[tone]!);
    }
  }

  if (terrain.hasSprings) paintSprings(terrain, pixels, kind, width, height);

  // 4. Touffes, fleurs et cailloux, jamais à cheval sur une lisière.
  const stamp = (rows: readonly string[], column: number, row: number, wanted: Kind, color: (mark: string) => Rgb, flip: boolean): void => {
    const wide = Math.max(...rows.map((line) => line.length));
    for (let dy = -1; dy <= rows.length; dy += 1) for (let dx = -1; dx <= wide; dx += 1) if (kindAt(column + dx, row + dy) !== wanted) return;
    rows.forEach((line, dy) => [...line].forEach((mark, k) => {
      if (mark !== '.') put((row + dy) * width + column + (flip ? line.length - 1 - k : k), color(mark));
    }));
  };
  const random = seededRandom(4242);
  // Le gazon, brin par brin : dru par plaques, ras ailleurs. Une plage claire a des pointes plus claires encore.
  const blades = new Map([...palettes.filter(({ look: own }) => !own.isStony), ...(cold ? [cold] : [])].flatMap(({ look: { grass }, turf, lush, dull }) => [[turf, 0], [lush, 0.5], [dull, -0.45]].map(([base, lift]) => {
    const at = lift! < 0 ? blend(grass[4]!, grass[3]!, -lift!) : blend(grass[4]!, grass[5]!, lift!);
    return [base!, { a: pack(blend(at, grass[lift! > 0 ? 6 : 5]!, lift! > 0 ? 0.6 : 0.95)), b: pack(blend(at, grass[5]!, 0.45)), c: pack(blend(at, grass[lift! < 0 ? 2 : 3]!, lift! < 0 ? 0.5 : 0.9)) }] as const;
  })));
  for (let row = 3, line = 0; row < height - 6; row += 5, line++) {
    for (let column = 3 + (line % 2) * 4; column < width - 8; column += 8) {
      const [px, py] = [column + Math.floor(random() * 4), row + Math.floor(random() * 3)];
      const [luck, pick] = [random(), random()];
      const spot = py * width + px;
      const tint = blades.get(pixels[spot]!);
      if (!tint || luck > (paintsAt(px, py).look.snow ? 0.2 : 0.66) + valueNoise(px / 46 + 9, py / 34) * 0.42) continue;
      const rows = SWARD[Math.floor(pick * SWARD.length)]!;
      // Jamais sur une lisière : les coins de la touffe doivent être de l'herbe franche.
      if (!blades.has(pixels[spot + 5]!) || !blades.has(pixels[spot + 3 * width]!) || !blades.has(pixels[spot + 3 * width + 5]!)) continue;
      rows.forEach((marks, dy) => { for (let k = 0; k < marks.length; k++) if (marks[k] !== '.') pixels[spot + dy * width + k] = tint[marks[k] as 'a' | 'b' | 'c']; });
    }
  }
  for (let row = 4; row < height - 10; row += 9) {
    for (let column = 4; column < width - 10; column += 11) {
      const [px, py] = [column + Math.floor(random() * 10), row + Math.floor(random() * 8)];
      const [roll, pick, flip] = [random(), random(), random() < 0.5];
      const here = kindAt(px, py);
      const { look: own } = paintsAt(px, py);
      if (here === Kind.Grass && !(own.roof && at(high, px, py + 12))) {
        const lush = own.tufts * (0.62 + valueNoise(px / 70, py / 55) * 0.5);
        let rest = roll;
        const speck = own.specks.find(({ share }, i) => (rest -= share * (valueNoise(px / 44 + 5 + i * 13, py / 36) > 0.4 ? 1.7 : own.isBlooming ? 0.02 : 0.6)) < 0);
        if (speck) stamp(speck.rows, px, py, here, (mark) => speck.colors[mark]!, flip);
        else if (own.isStony) { if (random() < 0.34) stamp(STONES[Math.floor(pick * STONES.length)]!, px, py, here, (mark) => own.grass[Number(mark)]!, flip); }
        else if (random() < lush) stamp(TUFTS[Math.floor(pick * TUFTS.length)]!, px, py, here, (mark) => own.grass[Number(mark)]!, flip);
      } else if (here === Kind.Dirt && roll < 0.42) stamp(CLODS[Math.floor(pick * CLODS.length)]!, px, py, here, (mark) => own.dirt[Number(mark)]!, flip);
    }
  }
  context.putImageData(image, 0, 0);
  return canvas;
}
