#!/usr/bin/env node
/**
 * generate-placeholders.mjs — fabrique les assets provisoires du ranch.
 *
 * Aucune dépendance : seulement `fs` et `zlib`, fournis avec Node.
 * Les décors et leurs ombres sont dessinés dans scripts/decors/ ; le reste est ici.
 *
 *   node scripts/generate-placeholders.mjs                      crée uniquement les fichiers ABSENTS
 *   node scripts/generate-placeholders.mjs --force              régénère tout (écrase vos propres images !)
 *   node scripts/generate-placeholders.mjs --only=menu_         se limite aux chemins contenant ce texte
 *   node scripts/generate-placeholders.mjs --out=./essai        écrit dans un autre dossier
 *
 * Le script ne sert qu'à produire des fichiers de départ : le jeu, lui, ne connaît que
 * les .png et .wav présents dans public/assets/. Remplacez-les librement.
 */
import fs from 'node:fs';
import { DECORS } from './decors/index.mjs';
import { Raster, TAU, clamp, encodePng, lerp, random, rgba, sheet } from './decors/kit.mjs';
import { ATLAS_FILES } from './decors/atlas.mjs';
import { surfBoard, surfClouds, surfIsland } from './decors/surf.mjs';
import { ICONS } from './decors/icons.mjs';
import { smallHand } from './decors/hand.mjs';

// ═════════════════════════════════════════════════════════════════════════════
// 1. Dessins
// ═════════════════════════════════════════════════════════════════════════════

// ── 1.1 Palette « peluche gourmande » ──────────────────────────────────────

/** Registre teinte → [rampe, rang] : plis et contours restent dans leur famille, jamais gris. */
const FAMILLES = new Map();

/** Déclare une rampe de 5 tons, de l'ombre (plus froide) à l'éclat (plus chaud). */
function rampe(text) {
  const tones = text.split(' ');
  tones.forEach((tone, i) => FAMILLES.set(String(rgba(tone)), [tones, i]));
  return tones;
}

/** Rampe d'appoint : un ton déjà déclaré ailleurs garde sa famille, et les autres dessins leurs contours. */
function nuance(text) {
  const tones = text.split(' ');
  for (const [i, tone] of tones.entries()) if (!FAMILLES.has(String(rgba(tone)))) FAMILLES.set(String(rgba(tone)), [tones, i]);
  return tones;
}

const MIEL = rampe('#b8603a #e8923a #ffc14d #ffdf86 #fff9dc');
const FRAMBOISE = rampe('#8a2558 #c43c70 #ec6488 #ff9bab #ffdcd8');
const CREME = rampe('#c2928f #eccbae #fdebd0 #fff7e6 #fffffa');
const CACAO = rampe('#4a2a3c #6b3f45 #8f5a50 #b57d63 #d6a582');
const GIVRE = rampe('#5a6c9e #8299c4 #aec4e2 #d3e4f5 #f4fbff');
const SOLEIL = rampe('#d67a35 #f5ab3d #ffd556 #ffeb8e #fffcd6');
const BONBON = rampe('#bb4e88 #e87aa3 #fda8be #ffccd5 #fff0ec');
const LILAS = rampe('#7059b4 #9b83d6 #c3aeef #dfd1fb #f8f2ff');
const CIEL = rampe('#3c7fc0 #5cb0e2 #8fd6f5 #c5f0fb #f0fdff');
const FEUILLE = rampe('#2f7470 #479a6c #72bd70 #a5dc86 #daf5ad');
const BOIS = rampe('#7a4550 #a8694f #d09460 #e9bb82 #fbdfae');
// Le blanc pur prend des ombres bleutées.
rampe('#5b6786 #8593b3 #b6c3da #dde6f1 #ffffff');

// ── 1.2 Modelage « peluche » ───────────────────────────────────────────────

const LUMIERE = { x: -0.46, y: -0.69, z: 0.56 };
const PALIERS = [-0.24, 0.18, 0.86, 0.985]; // éclairement séparant les 5 tons d'une rampe

/** Boule ou ellipse inclinée, décrite par sa distance signée (négative à l'intérieur). */
const ball = (cx, cy, rx, ry = rx, angle = 0) => (x, y) => {
  const u = (x - cx) * Math.cos(angle) + (y - cy) * Math.sin(angle);
  const v = (y - cy) * Math.cos(angle) - (x - cx) * Math.sin(angle);
  const k = Math.hypot(u / rx, v / ry);
  return k === 0 ? -Math.min(rx, ry) : (k * (k - 1)) / Math.hypot(u / rx ** 2, v / ry ** 2);
};

/** Boudin courbe (Bézier) dont l'épaisseur suit `radii` ; `from` n'en garde que la fin. */
const limb = ([x0, y0], [x1, y1], [x2, y2], radii, from = 0) => {
  const dots = Array.from({ length: 17 }, (_, i) => {
    const t = lerp(from, 1, i / 16);
    const k = 1 - t;
    const slot = Math.min(Math.floor(t * (radii.length - 1)), radii.length - 2);
    const radius = lerp(radii[slot], radii[slot + 1], t * (radii.length - 1) - slot);
    return [k * k * x0 + 2 * k * t * x1 + t * t * x2, k * k * y0 + 2 * k * t * y1 + t * t * y2, radius];
  });
  return (x, y) => Math.min(...dots.map(([dx, dy, radius]) => Math.hypot(x - dx, y - dy) - radius));
};

/** Assombrit en tirant vers le prune : 0 = intact, 1 = presque noir, mais jamais noir pur. */
const darken = (color, strength) => rgba(color).slice(0, 3).map((channel, i) => channel * lerp(1, [0.42, 0.32, 0.5][i], strength));

const family = (color) => FAMILLES.get(String(rgba(color))) ?? [[color], 0];

/** Teinte d'un pli : deux crans plus bas dans la rampe, ou plus sombre encore si on est déjà à l'ombre. */
const crease = (color) => {
  const [ramp, rank] = family(color);
  return rank > 1 ? ramp[rank - 2] : darken(ramp[0], 0.35);
};

/** Contour final d'un pixel : ombre de la rampe voisine, un peu plus légère du côté éclairé. */
const contour = (image) => image.outline((neighbour) => {
  const [ramp, rank] = family(neighbour);
  return darken(ramp[0], 0.86 - rank * 0.08);
});

/** Union où les formes fondent l'une dans l'autre sur `k` pixels. */
const melted = (a, b, k) => Math.min(a, b) - Math.max(k - Math.abs(a - b), 0) ** 2 / (4 * k);

/** Motif : la rampe de base est remplacée dans chaque [zone, rampe] (la dernière l'emporte). */
const dye = (base, ...zones) => (x, y) => zones.reduce((ramp, [zone, other]) => (zone(x, y) < 0 ? other : ramp), base);

/**
 * Modèle d'un seul tenant plusieurs formes fondues : bords bombés sur `round` pixels,
 * éclairés selon la rampe (ou le motif) `paint`. Un pli marque ce qui est juste derrière, selon
 * `fold(teinte)` : côté ombre seulement, ou tout autour avec `hem: true` ; `null` = pas de pli.
 */
function plush(image, parts, paint, { round = 6, melt = 3, fold = crease, hem = false } = {}) {
  const columns = image.width + 2;
  const field = Array.from({ length: columns * (image.height + 2) }, (_, i) =>
    parts.map((part) => part((i % columns) - 0.5, Math.floor(i / columns) - 0.5)).reduce((a, b) => melted(a, b, melt)));
  for (let y = 0; y < image.height; y++) {
    for (let x = 0; x < image.width; x++) {
      const i = (y + 1) * columns + x + 1;
      const depth = field[i];
      if (depth >= 1) continue;
      const slopeX = field[i + 1] - field[i - 1];
      const slopeY = field[i + columns] - field[i - columns];
      const facing = (slopeX * LUMIERE.x + slopeY * LUMIERE.y) / (Math.hypot(slopeX, slopeY) || 1);
      if (depth >= 0) {
        if (fold && (hem || facing < 0.15) && image.opaque(x, y)) image.set(x, y, fold(image.get(x, y)));
        continue;
      }
      const tilt = clamp(1 + depth / round, 0, 1);
      const shade = tilt * facing + Math.sqrt(1 - tilt * tilt) * LUMIERE.z;
      const ramp = typeof paint === 'function' ? paint(x + 0.5, y + 0.5) : paint;
      image.set(x, y, ramp[PALIERS.filter((limit) => shade > limit).length]);
    }
  }
  return image;
}

/** Tampon : des lignes de texte, un caractère par pixel, coloriées par `colors`. */
function stamp(image, x, y, rows, colors, flipX = false) {
  rows.forEach((row, dy) => [...row].forEach((key, dx) => image.set(x + (flipX ? row.length - 1 - dx : dx), y + dy, colors[key])));
  return image;
}

/** Découpe un bloc de texte en motifs : une colonne par nom, séparées par une espace. */
const atlas = (names, text) => {
  const lines = text.trim().split('\n').map((line) => line.trim().split(/\s+/));
  return Object.fromEntries(names.map((name, i) => [name, lines.map((cells) => cells[i])]));
};

// ── 1.3 Le jeu de la liane ──────────────────────────────────────────────────

const HERBE = rampe('#2f7a5c #4a9a5f #74bd66 #a6db7c #d8f3a2');
const ECORCE = rampe('#643f4c #8d5b52 #b98260 #dcab7c #f5d3a2');

/** Toile du jeu de la liane, tendue entre deux lianes. */
function vineWeb() {
  const image = new Raster(48, 48);
  const [spokes, thread, dew] = [9, '#eef6ff', '#ffffff'];
  const at = (i, radius) => [24 + Math.cos((i / spokes) * TAU + 0.2) * radius * (1 + (i % 3) * 0.05), 24 + Math.sin((i / spokes) * TAU + 0.2) * radius * (1 + (i % 2) * 0.07)];
  const web = (color, shift) => {
    for (let i = 0; i < spokes; i++) {
      image.line(24, 24 + shift, at(i, 21)[0], at(i, 21)[1] + shift, color);
      for (const radius of [6, 11, 16, 20]) {
        const [from, to] = [at(i, radius), at(i + 1, radius)];
        // Le fil pend un peu entre deux rayons.
        const middle = [(from[0] + to[0]) / 2 * 0.92 + 24 * 0.08, (from[1] + to[1]) / 2 * 0.92 + 24 * 0.08];
        image.line(from[0], from[1] + shift, middle[0], middle[1] + shift, color).line(middle[0], middle[1] + shift, to[0], to[1] + shift, color);
      }
    }
  };
  web('#4a5b8080', 1);
  web(thread, 0);
  [[1, 11], [3, 16], [5, 20], [7, 11], [4, 6], [8, 16]].forEach(([i, radius]) => image.rect(Math.round(at(i, radius)[0]) - 1, Math.round(at(i, radius)[1]), 2, 2, dew));
  return image;
}

// ── 1.4 Le trésor de la plage ───────────────────────────────────────────────

// Le jeu du trésor : pelle, trous, fanions et trouvailles.

/** Panier d'osier à fond rond, l'ouverture vue de trois quarts. */
function basket() {
  const image = new Raster(40, 26);
  image.polygon([[3, 8], [37, 8], [31, 24], [9, 24]], (x, y) => ((Math.floor(x / 3) + Math.floor(y / 3)) % 2 ? BOIS[3] : BOIS[2]));
  image.polygon([[28, 8], [37, 8], [31, 24], [26, 24]], (x, y) => ((Math.floor(x / 3) + Math.floor(y / 3)) % 2 ? BOIS[2] : BOIS[1]));
  image.ellipse(20, 8, 18, 5, BOIS[3]).ellipse(20, 8, 15.5, 3.4, BOIS[0]);
  return contour(image);
}

/** Pièce du centre, frappée d'une patte. */
function coin() {
  const image = new Raster(16, 16);
  image.ellipse(8, 8, 6.6, 6.6, MIEL[1]).ellipse(7.6, 7.6, 5.6, 5.6, MIEL[2]).ellipse(8, 8, 4.4, 4.4, MIEL[3]);
  stamp(image, 5, 5, ['.o.o..', 'o.oo.o', '.oooo.', '.oooo.', '..oo..'], { o: MIEL[1] });
  return contour(image);
}

// ── 1.5 Objets et interface (16×16, dessinés pixel par pixel) ───────────────

const PAUME = rampe('#b96a5c #efa88e #ffd3b4 #ffeeda #fffaf0');
const TURQUOISE = rampe('#1f7f92 #33a7b4 #4ec6c6 #a5eee0 #e2fff6');
const VIOLETTE = rampe('#3f2f7c #5a479f #9d86e2 #dccffa #f9f4ff');
const TEINTES = {
  D: FRAMBOISE[0], R: FRAMBOISE[1], r: FRAMBOISE[2], p: FRAMBOISE[3],
  O: MIEL[0], o: MIEL[1], y: MIEL[2], Y: MIEL[3], w: '#ffffff', c: CREME[3], C: CREME[1],
  T: TURQUOISE[0], t: TURQUOISE[2], u: TURQUOISE[3], V: VIOLETTE[1], v: VIOLETTE[2], l: VIOLETTE[3],
  G: HERBE[1], g: HERBE[2], h: PAUME[3], s: PAUME[2], S: PAUME[1],
};

const EMOTES = atlas(['heart', 'zzz', 'music', 'surprise'], `
................ ................ ................ ................
................ .........vvvvv.. ................ ......YYYY......
................ ............VV.. ......TTTTTTTT.. .....YyyyyO.....
...pppp..rrrr... ...........VV... ......TttttttT.. .....YyyyyO.....
..pwwprrrrrrrR.. ..........VV.... ......TTTTTTTT.. .....YyyyyO.....
..pwprrrrrrrrR.. .........VVVVV.. ......T......T.. .....YyyyyO.....
..prrrrrrrrrrR.. .vvvvvvv........ ......T......T.. ......YyyO......
..rrrrrrrrrrrR.. .VVVVVVV........ ......T......T.. ......YyyO......
..rrrrrrrrrrRR.. .....VV......... ......T......T.. ......YyyO......
...rrrrrrrrRR... ....VV.......... ...TTTT...TTTT.. .......OO.......
....rrrrrrRR.... ...VV........... ..TutTT..TutTT.. ................
.....rrrrRR..... ..VV............ ..TttTT..TttTT.. ......YyyO......
......rrRR...... .VVVVVVV........ ...TTT....TTT... ......YyyO......
.......RR....... .VVVVVVV........ ................ .......OO.......
`);

/** Ce qui ne va pas : un petit nuage d'orage quand on boude, une goutte quand on a peur. */
const SOUCIS = atlas(['sulk', 'tear'], `
................ ................
.....lwwl....... .......u........
....lwllvv.vv... .......u........
..llvlvvvvllvv.. ......uuu.......
.lwlvvvvvvlvvvv. ......uwu.......
.vvvvvvvvvvvvvV. .....uwutt......
.VvvvVVvvvvvVVV. .....uwttt......
..VVVVVVVVVVVV.. ....uwttttt.....
......YYYy...... ....uwttttt.....
.....YYYy....... ....uuttttT.....
....YYYyyyy..... ....uttttuT.....
.......Yyo...... ....tttttuT.....
......Yyo....... .....tttuT......
.....Yyo........ ......TTT.......
.....yo......... ................
................ ................
`);

const OBJETS = atlas(['bell', 'camera'], `
................ ................
...rrr.....rrr.. ................
..rpprRrprRrrpr. .....cccccC.....
..rrrRRrrRRrrrR. .rr..ctuutC.yyy.
...RR.YyyyO.RR.. .cccccccccccccC.
.....YYyyyyo.... .cwcccTTTTccccC.
....YwYyyyyyo... .ccccTtuutTcccC.
....YwYyyyyyo... .rrrTuwwuttTrrR.
....YwYyyyyyo... .rrrTuwwuttTrrR.
....YwYyyyyyo... .rrrTuuutttTrrR.
...YYYyyyyyyoo.. .rrrTtttttTTrrR.
..YYYyyyyyyyyoo. .ccccTtttTTcccC.
..OoooooooooooO. .cccccTTTTccccC.
.......oyO...... .CCCCCCCCCCCCCC.
........O....... ................
`);

const drawn = (rows) => contour(stamp(new Raster(16, 16), 0, 0, rows, TEINTES));

/** Vignette d'émotion : liseré clair tout autour, lisible de jour comme de nuit. */
const sticker = (rows, inked) => {
  const image = stamp(new Raster(16, 16), 0, 0, rows, TEINTES);
  return (inked ? contour(image) : image).outline('#fff6e6');
};

/** Ballon de plage : quartiers qui rayonnent d'un pôle décalé en haut à gauche. */
function beachBall(image = new Raster(16, 16), center = 8, radius = 6.9) {
  const quarters = [MIEL, CREME, TURQUOISE];
  const zoom = radius / 6.9;
  return contour(plush(image, [ball(center, center, radius)], (x, y) => {
    const [dx, dy] = [x - center + 2 * zoom, y - center + 2.6 * zoom];
    if (Math.hypot(dx, dy) < 1.5 * zoom) return CREME;
    return quarters[Math.floor(((Math.atan2(dy, dx) + 0.5 + TAU) / TAU) * 6) % 3];
  }, { round: 7 * zoom }));
}

/** Le même, dessiné à chaque taille : dans le jeu de la balle, il grossit en venant vers nous. */
const growingBall = () => sheet(40, 40, 14, 1, (image, i) => beachBall(image, 20, 5 + i));

/** Filet du jeu de la balle : deux piquets, des mailles de ficelle et des fanions. */
function playNet() {
  const [WIDTH, HEIGHT] = [212, 40];
  const image = new Raster(WIDTH, HEIGHT);
  const sag = (x) => 10 + Math.sin(((x - 6) / (WIDTH - 12)) * Math.PI) * 4;
  for (let x = 7; x < WIDTH - 7; x++) image.set(x, 34, CREME[1]).set(x, Math.round(sag(x)), CREME[4]).set(x, Math.round(sag(x)) + 1, CREME[1]);
  [FRAMBOISE, MIEL, TURQUOISE, HERBE].forEach((_, row, all) => {
    for (let x = 18 + row * 16; x < WIDTH - 14; x += 64) {
      const ramp = all[row];
      const top = Math.round(sag(x)) + 1;
      ['ddddddd', '.lllll.', '.lllll.', '..lll..', '..lll..', '...l...'].forEach((line, dy) => [...line].forEach((key, dx) => key !== '.' && image.set(x + dx - 3, top + dy, ramp[key === 'd' ? 1 : 2])));
    }
  });
  for (const x of [5, WIDTH - 6]) plush(image, [limb([x, 7], [x, 20], [x, 36], [2.6, 2.6, 3])], BOIS, { round: 3 });
  for (const x of [5, WIDTH - 6]) plush(image, [ball(x, 5, 3.6)], FRAMBOISE, { round: 3 });
  contour(image);
  // Les mailles viennent après le contour : fines et claires, on voit au travers.
  for (let x = 8; x < WIDTH - 8; x++) for (let y = 10; y < 33; y++) if (y > sag(x) + 2 && !image.opaque(x, y) && ((x + y) % 8 === 0 || (x - y + 800) % 8 === 0)) image.set(x, y, [...rgba(CREME[3]).slice(0, 3), 165]);
  return image;
}

/** Œuf crème à grosses pastilles roses. */
function egg() {
  const body = [ball(9, 13, 6.7), ball(9, 9.5, 5.2, 7)];
  const spots = [[6, 8, 1.9], [12.4, 11.5, 2.1], [6.6, 15.6, 2], [11, 18, 1.4]].map(([x, y, r]) => [ball(x, y, r), BONBON]);
  return contour(plush(new Raster(18, 22), body, dye(CREME, ...spots), { round: 7 }));
}

/** Petit paquet enrubanné. */
function gift() {
  const image = new Raster(20, 20);
  image.rect(3, 10, 14, 9, (px, py) => BONBON[px > 14 || py > 17 ? 1 : 2]);
  image.rect(2, 7, 16, 4, (px, py) => BONBON[py === 7 ? 4 : px > 15 || py === 10 ? 2 : 3]);
  image.rect(8, 7, 4, 12, (px) => MIEL[[4, 3, 3, 2][px - 8]]);
  stamp(image, 4, 1, ['.yYy..yYy...', 'yY.Yyyy.Yy..', 'yYYyddyYYd..', '.yyyddyyd...', '...yd.yd....'], { y: MIEL[3], Y: MIEL[4], d: MIEL[1] });
  return contour(image);
}

// ── 1.6 Les saisons et le temps qu'il fait ──────────────────────────────────

const CERISIER = nuance('#a8557c #d982a4 #f7b3c8 #ffd6df #fff4f4');
const ERABLE = nuance('#8a3a3c #c05a3c #e88a45 #f8b860 #ffe29a');

const FEUILLE_AU_VENT = [['.ll.', 'llld', '.dd.'], ['..l.', '.lld', '.dd.', 'd...'], ['.l..', '.ld.', '.ld.', '..d.'], ['ll..', '.lld', '..dd']];
const PETALE = [['pp.', 'ppq', '.q.'], ['.p.', 'ppq'], ['p..', 'pq.', '.q.'], ['ppp', '.qq']];
const FLOCONS = [['.w.', 'www', '.w.'], ['w'], ['ww', 'ww'], ['.w.w.', 'w.w.w', '.www.', 'w.w.w', '.w.w.']];

/** Une ligne de petites images : une feuille qui tourne sur elle-même, ou des flocons tous différents. */
const flock = (size, shapes, colors) => sheet(size, size, shapes.length, 1, (frame, i) =>
  stamp(frame, Math.floor((size - Math.max(...shapes[i].map((row) => row.length))) / 2), Math.floor((size - shapes[i].length) / 2), shapes[i], colors));

function raindrop() {
  const image = new Raster(4, 12);
  for (let i = 0; i < 12; i++) image.set(3 - Math.floor(i / 3), i, i < 4 ? '#d8efff70' : i < 9 ? '#e4f5ffb0' : '#ffffffe0');
  return image;
}
const splash = () => sheet(9, 5, 4, 1, (frame, i) =>
  stamp(frame, 0, 0, [
    ['.........', '....w....', '....w....', '...www...', '.........'],
    ['....w....', '..w...w..', '.........', '...w.w...', '..wwwww..'],
    ['.........', '.w.....w.', '.........', '..ww.ww..', '.w.....w.'],
    ['.........', '.........', '.........', 'w.......w', '.w.....w.'],
  ][i], { w: ['#ffffffd0', '#eefaffc0', '#e4f5ff90', '#e4f5ff50'][i] }));

const firefly = () => sheet(9, 9, 4, 1, (frame, i) => {
  const glow = [0.35, 0.75, 1, 0.75][i];
  frame.fill(0, 0, 9, 9, (x, y) => Math.hypot(x - 4.5, y - 4.5) < 4.4, (x, y) => {
    const reach = 1 - Math.hypot(x - 4, y - 4) / 4.6;
    return [255, 232, 120, Math.round(Math.max(0, reach) ** 1.6 * 190 * glow)];
  });
  frame.set(4, 4, [255, 252, 214, Math.round(255 * glow)]);
});

/** Nappe de brume : des bouffées translucides qui se fondent, en quelques paliers. */
function fog() {
  const image = new Raster(200, 72);
  const next = random(91);
  const puffs = Array.from({ length: 15 }, (_, i) => ball(28 + i * 10.3, 36 + (next() - 0.5) * 20, 20 + next() * 10, 8 + next() * 8));
  return image.fill(0, 0, 200, 72, () => true, (x, y) => {
    const depth = -Math.min(...puffs.map((puff) => puff(x, y)));
    const level = Math.min(6, Math.floor(depth / 1.7));
    return depth <= 0 ? null : [244, 246, 255, 22 + level * 17];
  });
}

// Icônes : le liseré clair des émotes les garde lisibles sur l'enseigne en bois.
const cloud = (image, dy = 0, ramp = GIVRE) => plush(image, [ball(5, 8 + dy, 3.2), ball(8.4, 6 + dy, 3.8), ball(11.6, 8.4 + dy, 2.9), ball(8.2, 9.4 + dy, 5, 2.2)], ramp, { round: 4, melt: 1 });
const icon = (paint) => {
  const image = new Raster(16, 16);
  paint(image);
  return contour(image);
};
const rayed = (image) => {
  plush(image, [ball(8, 8, 3.7)], SOLEIL, { round: 4 });
  for (let i = 0; i < 8; i++) {
    const [dx, dy] = [Math.cos((i / 8) * TAU), Math.sin((i / 8) * TAU)];
    image.line(Math.round(7.5 + dx * 5.4), Math.round(7.5 + dy * 5.4), Math.round(7.5 + dx * 6.4), Math.round(7.5 + dy * 6.4), MIEL[2]);
  }
};
const CIEUX = {
  clear: () => icon(rayed),
  night: () => icon((image) => image.fill(1, 1, 15, 15, (x, y) => Math.hypot(x - 7.5, y - 8) < 5.8 && Math.hypot(x - 10.4, y - 6.2) > 4.9, (x, y) => SOLEIL[x + y < 12 ? 4 : 3])),
  rain: () => icon((image) => {
    cloud(image, -2);
    for (const [x, y] of [[4, 11], [8, 12], [12, 11]]) image.rect(x, y, 1, 3, CIEL[2]);
  }),
  storm: () => icon((image) => {
    cloud(image, -2, nuance('#3f4470 #5a6496 #7f8bb8 #a9b4d6 #d6def0'));
    stamp(image, 6, 9, ['.yyy', 'yyo.', '.yy.', 'yo..', 'o...'], { y: SOLEIL[3], o: SOLEIL[1] });
  }),
  snow: () => icon((image) => stamp(image, 2, 2, ['.....w.....', '...w.w.w...', '....www....', '.w...w...w.', '..w..w..w..', 'wwwwwwwwwww', '..w..w..w..', '.w...w...w.', '....www....', '...w.w.w...', '.....w.....'], { w: '#e8f6ff' })),
  wind: () => icon((image) => stamp(image, 1, 3, ['.......ww.....', '......w..w....', '.........w....', 'wwwwwwwwww....', '..............', '...wwwwwwwww..', '............w.', 'wwwwww......w.', '......w..www..', '....ww........'], { w: '#dff3f6' })),
  fog: () => icon((image) => {
    cloud(image, -2.5, LILAS);
    image.rect(2, 11, 10, 1, GIVRE[3]).rect(5, 13, 9, 1, GIVRE[3]);
  }),
};
const SAISONS = {
  spring: () => icon((image) => {
    [0, 1, 2, 3, 4].forEach((i) => plush(image, [ball(8 + Math.sin((i / 5) * TAU) * 3.6, 8 - Math.cos((i / 5) * TAU) * 3.6, 2.7)], CERISIER, { round: 3 }));
    plush(image, [ball(8, 8, 1.8)], SOLEIL, { round: 2 });
  }),
  summer: () => icon((image) => {
    plush(image, [ball(8, 8, 5.8)], HERBE, { round: 5 });
    image.fill(2, 2, 14, 14, (x, y) => Math.hypot(x - 8, y - 8) < 4.6, FRAMBOISE[2]).fill(2, 2, 14, 14, (x, y) => Math.hypot(x - 8, y - 8) < 4.6 && x + y < 14, FRAMBOISE[3]);
    for (const [x, y] of [[6, 6], [9, 6], [5, 9], [8, 9], [10, 10]]) image.set(x, y, CACAO[0]);
  }),
  autumn: () => icon((image) => stamp(image, 2, 2, ['.....l......', '..l.lll.l...', '..lllllll...', 'l.lllllll.l.', 'llllllllllm.', '.lllllllmm..', '..llllmmm...', '.lllllmmmm..', '...llmmm....', '.....d......', '.....d......'], { l: ERABLE[2], m: ERABLE[1], d: ECORCE[1] })),
  winter: CIEUX.snow,
};

const IMAGES = {
  'environment/vine_web.png': [48, 48, vineWeb],
  // Saisons : le jeu prend l'image de la saison si elle existe, sinon celle de toute l'année.
  'weather/raindrop.png': [4, 12, raindrop],
  'weather/splash.png': [36, 5, splash],
  'weather/snowflake.png': [28, 7, () => flock(7, FLOCONS, { w: '#ffffff' })],
  'weather/leaf.png': [32, 8, () => flock(8, FEUILLE_AU_VENT, { l: ERABLE[2], d: ERABLE[1] })],
  'weather/green_leaf.png': [32, 8, () => flock(8, FEUILLE_AU_VENT, { l: FEUILLE[3], d: FEUILLE[1] })],
  'weather/petal.png': [20, 5, () => flock(5, PETALE, { p: '#ffe3ea', q: '#f7b3c8' })],
  'weather/firefly.png': [36, 9, firefly],
  'weather/fog.png': [200, 72, fog],
  ...Object.fromEntries(Object.entries(CIEUX).map(([name, draw]) => [`ui/weather_${name}.png`, [16, 16, draw]])),
  ...Object.fromEntries(Object.entries(SAISONS).map(([name, draw]) => [`ui/season_${name}.png`, [16, 16, draw]])),
  'items/gift.png': [20, 20, gift],
  'items/basket.png': [40, 26, basket],
  'items/surf_board.png': [66, 24, surfBoard],
  'items/surf_clouds.png': [336, 44, surfClouds],
  'items/surf_island.png': [220, 86, surfIsland],
  'items/toy_ball.png': [16, 16, () => beachBall()],
  'items/play_ball.png': [560, 40, growingBall],
  'items/play_hand.png': [16, 16, smallHand],
  'items/play_net.png': [212, 40, playNet],
  'items/egg.png': [18, 22, egg],
  'items/tool_bell.png': [16, 16, () => drawn(OBJETS.bell)],
  'ui/emote_heart.png': [16, 16, () => sticker(EMOTES.heart, true)],
  'ui/emote_zzz.png': [16, 16, () => sticker(EMOTES.zzz)],
  'ui/emote_music.png': [16, 16, () => sticker(EMOTES.music)],
  'ui/emote_surprise.png': [16, 16, () => sticker(EMOTES.surprise, true)],
  'ui/emote_sulk.png': [16, 16, () => sticker(SOUCIS.sulk, true)],
  'ui/emote_tear.png': [16, 16, () => sticker(SOUCIS.tear, true)],
  'ui/coin.png': [16, 16, coin],
  'ui/tool_hand.png': [16, 16, smallHand],
  ...ICONS,
};

// ═════════════════════════════════════════════════════════════════════════════
// 2. Sons (WAV mono 16 bits, synthèse pure)
// ═════════════════════════════════════════════════════════════════════════════

const SAMPLE_RATE = 22050;

function encodeWav(samples) {
  const data = Buffer.alloc(samples.length * 2);
  samples.forEach((sample, i) => data.writeInt16LE(Math.round(clamp(sample, -1, 1) * 32767), i * 2));
  const header = Buffer.alloc(44);
  header.write('RIFF', 0, 'ascii');
  header.writeUInt32LE(36 + data.length, 4);
  header.write('WAVEfmt ', 8, 'ascii');
  header.writeUInt32LE(16, 16);
  header.writeUInt16LE(1, 20); // PCM non compressé
  header.writeUInt16LE(1, 22); // mono
  header.writeUInt32LE(SAMPLE_RATE, 24);
  header.writeUInt32LE(SAMPLE_RATE * 2, 28);
  header.writeUInt16LE(2, 32);
  header.writeUInt16LE(16, 34);
  header.write('data', 36, 'ascii');
  header.writeUInt32LE(data.length, 40);
  return Buffer.concat([header, data]);
}

/** Échantillonne `voice(t)` pendant `seconds`, avec un court fondu final contre les clics. */
function synth(seconds, voice) {
  const length = Math.floor(seconds * SAMPLE_RATE);
  return Array.from({ length }, (_, i) => {
    const t = i / SAMPLE_RATE;
    return voice(t) * Math.min(1, (seconds - t) / 0.02);
  });
}

/** Boucle sans raccord audible : les `blend` dernières secondes se fondent dans les premières. */
function seamless(seconds, blend, voice) {
  const [length, overlap] = [seconds, blend].map((duration) => Math.floor(duration * SAMPLE_RATE));
  const samples = Array.from({ length: length + overlap }, (_, i) => voice(i / SAMPLE_RATE));
  return samples.slice(0, length).map((sample, i) => {
    const t = Math.min(1, i / overlap);
    return sample * Math.sqrt(t) + (samples[length + i] ?? 0) * Math.sqrt(1 - t);
  });
}

/** Sinusoïde dont la fréquence glisse de f0 à f1 ; `phase` accumulée pour rester continue. */
function sweep(f0, f1, seconds) {
  return (t) => Math.sin(TAU * (f0 * t + ((f1 - f0) * t * t) / (2 * seconds)));
}

/** Enveloppe : attaque brève puis extinction exponentielle. */
const pluck = (t, attack, decay) => (t < 0 ? 0 : Math.min(1, t / attack) * Math.exp(-t / decay));

const SOUNDS = {
  // Petit « wip » tendre qui monte.
  'audio/pet.wav': () => {
    const low = sweep(480, 860, 0.2);
    const high = sweep(960, 1720, 0.2);
    return synth(0.24, (t) => (low(t) * 0.42 + high(t) * 0.1) * pluck(t, 0.012, 0.08));
  },
  // Bulle qui décolle.
  'audio/pickup.wav': () => {
    const voice = sweep(260, 640, 0.13);
    return synth(0.16, (t) => voice(t) * 0.4 * pluck(t, 0.006, 0.07));
  },
  // « Pof » étouffé dans l'herbe.
  'audio/drop.wav': () => {
    const thump = sweep(190, 60, 0.18);
    const noise = random(7);
    let soft = 0;
    return synth(0.2, (t) => {
      soft += (noise() * 2 - 1 - soft) * 0.18;
      return thump(t) * 0.6 * pluck(t, 0.004, 0.06) + soft * 0.5 * pluck(t, 0.002, 0.03);
    });
  },
  // Trois petites bouchées croquantes.
  'audio/eat.wav': () => {
    const noise = random(21);
    let previous = 0;
    return synth(0.46, (t) => {
      const white = noise() * 2 - 1;
      const crisp = white - previous * 0.55;
      previous = white;
      const bites = pluck(t, 0.004, 0.022) + pluck(t - 0.15, 0.004, 0.026) * 0.85 + pluck(t - 0.3, 0.004, 0.02) * 0.7;
      return crisp * 0.26 * bites;
    });
  },
  // Arpège scintillant qui s'élève, puis s'épanouit.
  'audio/fanfare.wav': () => {
    const notes = [523.25, 659.25, 783.99, 1046.5, 1318.5, 1568];
    const chime = (t, f) => (Math.sin(TAU * f * t) * 0.3 + Math.sin(TAU * f * 2 * t) * 0.08) * pluck(t, 0.01, 0.32);
    return synth(2.4, (t) => {
      const climb = notes.reduce((sum, f, i) => sum + chime(t - i * 0.22, f), 0);
      const bloom = [1046.5, 1318.5, 1568].reduce((sum, f) => sum + Math.sin(TAU * f * t) * pluck(t - 1.5, 0.03, 0.4), 0);
      return climb * 0.55 + bloom * 0.12;
    });
  },
  // Pluie et vent, en boucle : la fin se fond dans le début.
  'audio/rain.wav': () => {
    const noise = random(71);
    let [low, soft] = [0, 0];
    return seamless(3, 0.6, () => {
      const white = noise() * 2 - 1;
      low += (white - low) * 0.42;
      soft += (low - soft) * 0.06;
      return (low - soft) * 0.3 + (noise() < 0.0012 ? white * 0.3 : 0);
    });
  },
  'audio/wind.wav': () => {
    const noise = random(72);
    let [low, soft] = [0, 0];
    return seamless(5, 1, (t) => {
      low += (noise() * 2 - 1 - low) * (0.045 + 0.02 * Math.sin((TAU * t) / 5));
      soft += (low - soft) * 0.2;
      return soft * (1.5 + 0.9 * Math.sin((TAU * t) / 2.5));
    });
  },
  // Ressac, en boucle : deux vagues gonflent, se brisent puis se retirent en pétillant.
  'audio/waves.wav': () => {
    const SECONDS = 8.4;
    const noise = random(74);
    let [low, soft, fizz] = [0, 0, 0];
    return seamless(SECONDS, 0.8, (t) => {
      const white = noise() * 2 - 1;
      const [swell, foam] = [[1.5, 1], [5.9, 0.72]].reduce(([rise, fall], [breaks, force]) => {
        const since = (((t - breaks) % SECONDS) + SECONDS) % SECONDS;
        return [rise + force * (since > SECONDS - 2 ? Math.exp((since - SECONDS) / 0.6) : Math.exp(-since / 0.9)), fall + force * Math.min(1, since / 0.35) * Math.exp(-since / 1.7)];
      }, [0, 0]);
      low += (white - low) * (0.04 + 0.12 * swell);
      soft += (low - soft) * 0.02;
      fizz += (white - fizz) * 0.5;
      return (low - soft) * (0.22 + 0.75 * swell) + (white - fizz) * 0.11 * foam;
    });
  },
  // Grondement lointain, sans claquement.
  'audio/thunder.wav': () => {
    const noise = random(73);
    let [low, soft] = [0, 0];
    return synth(3, (t) => {
      low += (noise() * 2 - 1 - low) * 0.035;
      soft += (low - soft) * 0.05;
      return soft * 5.5 * Math.min(1, t / 0.18) * Math.exp(-t / 0.9) * (1 + 0.5 * Math.sin(t * 13));
    });
  },
  // Coquille qui craque, puis un petit cri.
  'audio/hatch.wav': () => {
    const noise = random(33);
    const chirp = sweep(900, 1700, 0.16);
    return synth(0.75, (t) => {
      const crack = (noise() * 2 - 1) * (pluck(t, 0.001, 0.02) + pluck(t - 0.12, 0.001, 0.03));
      const peep = (from) => (t < from || t > from + 0.16 ? 0 : chirp(t - from) * Math.sin((Math.PI * (t - from)) / 0.16));
      return crack * 0.4 + (peep(0.3) + peep(0.5)) * 0.32;
    });
  },
  // Une patte dans l'eau : « plouf », puis des gouttes.
  'audio/splash.wav': () => {
    const noise = random(81);
    const [plunge, drip] = [sweep(420, 150, 0.16), sweep(620, 1250, 0.07)];
    let [low, soft] = [0, 0];
    return synth(0.52, (t) => {
      low += (noise() * 2 - 1 - low) * 0.34;
      soft += (low - soft) * 0.08;
      const drops = [[0.17, 0.16], [0.27, 0.12], [0.36, 0.07]].reduce((sum, [from, gain]) => sum + (t < from || t > from + 0.07 ? 0 : drip(t - from) * gain * Math.sin((Math.PI * (t - from)) / 0.07)), 0);
      return plunge(t) * 0.3 * pluck(t, 0.006, 0.05) + (low - soft) * 0.62 * pluck(t, 0.012, 0.11) + drops;
    });
  },
  // Paille ou feuillage que l'on remue.
  'audio/rustle.wav': () => {
    const noise = random(82);
    let previous = 0;
    return synth(0.42, (t) => {
      const white = noise() * 2 - 1;
      const dry = white - previous * 0.8;
      previous = white;
      const rubs = pluck(t, 0.03, 0.05) + pluck(t - 0.12, 0.02, 0.04) * 0.8 + pluck(t - 0.22, 0.03, 0.06) * 0.6;
      return dry * 0.16 * rubs * (0.6 + 0.4 * Math.sin(TAU * 38 * t));
    });
  },
  // Une toile qui renvoie en l'air.
  'audio/boing.wav': () => {
    let phase = 0;
    return synth(0.34, (t) => {
      phase += (170 + 210 * (1 - Math.exp(-t / 0.09)) + Math.sin(TAU * 17 * t) * 26) / SAMPLE_RATE;
      return (Math.sin(TAU * phase) * 0.34 + Math.sin(TAU * phase * 2) * 0.09) * pluck(t, 0.008, 0.12);
    });
  },
  // Une corde ou une charnière de bois qui travaille.
  'audio/creak.wav': () => {
    const noise = random(83);
    let [phase, low] = [0, 0];
    return synth(0.44, (t) => {
      phase += (250 + 70 * Math.sin(t * 9) + noise() * 60) / SAMPLE_RATE;
      low += ((phase % 1) * 2 - 1 - low) * 0.3;
      return low * 0.2 * Math.sin(Math.PI * Math.min(1, t / 0.42)) ** 0.7 * (0.55 + 0.45 * Math.sin(TAU * 31 * t));
    });
  },
  // Le déclic d'un appareil photo : le miroir se lève, puis retombe.
  'audio/shutter.wav': () => {
    const noise = random(59);
    let previous = 0;
    const tick = (t) => Math.sin(TAU * 2350 * t) * 0.3 + Math.sin(TAU * 940 * t) * 0.35;
    return synth(0.2, (t) => {
      const white = noise() * 2 - 1;
      const crisp = white - previous * 0.7;
      previous = white;
      return (crisp * 0.34 + tick(t)) * pluck(t, 0.001, 0.009) + (crisp * 0.26 + tick(t - 0.085) * 0.7) * pluck(t - 0.085, 0.001, 0.013);
    });
  },
  // Une fusée s'ouvre au loin : un coup sourd, puis des étincelles qui crépitent.
  'audio/firework.wav': () => {
    const noise = random(61);
    const boom = sweep(150, 46, 0.3);
    let [low, soft, spark] = [0, 0, 0];
    return synth(1.5, (t) => {
      const white = noise() * 2 - 1;
      low += (white - low) * 0.09;
      soft += (low - soft) * 0.1;
      // De moins en moins d'étincelles, chacune un petit claquement sec.
      if (t > 0.16 && noise() < 0.0052 * Math.exp(-(t - 0.16) / 0.42)) spark = 0.4 + noise() * 0.6;
      spark *= 0.982;
      return boom(Math.min(t, 0.3)) * 0.5 * pluck(t, 0.006, 0.09) + soft * 1.5 * pluck(t, 0.008, 0.2) + white * spark * 0.2 * Math.exp(-t / 1.1);
    });
  },
  // Clochette de laiton, deux tintements.
  'audio/bell.wav': () => {
    const partials = [[0.5, 0.16, 1.1], [1, 0.34, 0.8], [1.19, 0.12, 0.55], [1.56, 0.12, 0.42], [2, 0.16, 0.36], [2.66, 0.09, 0.22], [3.76, 0.05, 0.12]];
    const strike = (t) => (t < 0 ? 0 : partials.reduce((sum, [ratio, gain, decay]) => sum + Math.sin(TAU * 1046.5 * ratio * t) * gain * pluck(t, 0.002, decay), 0));
    return synth(2, (t) => (strike(t) + strike(t - 0.3) * 0.7) * 0.5);
  },
};

// ═════════════════════════════════════════════════════════════════════════════
// 3. Écriture des fichiers
// ═════════════════════════════════════════════════════════════════════════════

/** Lit les options. Une faute de frappe arrête tout, plutôt que d'écraser des images par erreur. */
function readOptions(args) {
  const options = { force: false, only: '', out: '' };
  for (const argument of args) {
    const [, name, value] = /^--(force|only|out)(?:=(.+))?$/.exec(argument) ?? [];
    if (!name || (name === 'force') !== (value === undefined)) {
      console.error(`Option incomprise : ${argument}\nOptions possibles : --force, --only=texte, --out=dossier. Aucun fichier n'a été touché.`);
      process.exit(1);
    }
    options[name] = value ?? true;
  }
  return options;
}

const options = readOptions(process.argv.slice(2));
const root = (options.out || `${import.meta.dirname}/../public/assets`).replace(/[\\/]+$/, '');
const report = { created: 0, kept: 0 };

function write(path, build) {
  if (!path.includes(options.only)) return;
  const file = `${root}/${path}`;
  if (!options.force && fs.existsSync(file)) {
    report.kept++;
    return;
  }
  fs.mkdirSync(file.slice(0, file.lastIndexOf('/')), { recursive: true });
  fs.writeFileSync(file, build());
  report.created++;
  console.log(`  + ${path}`);
}

console.log(`Assets provisoires → ${options.out || 'public/assets'}`);
for (const [path, [width, height, draw]] of Object.entries(IMAGES)) {
  write(path, () => {
    const image = draw();
    if (image.width !== width || image.height !== height) {
      throw new Error(`${path} : ${image.width}×${image.height} obtenu, ${width}×${height} attendu.`);
    }
    return encodePng(image);
  });
}
for (const [path, draw] of Object.entries(DECORS)) write(path, () => encodePng(draw()));
for (const [path, draw] of Object.entries(ATLAS_FILES)) write(path, () => encodePng(draw()));
for (const [path, build] of Object.entries(SOUNDS)) write(path, () => encodeWav(build()));

if (report.created + report.kept === 0) console.log(`Aucun chemin ne contient « ${options.only} ».`);
else console.log(`${report.created} fichier(s) créé(s), ${report.kept} déjà présent(s) et laissé(s) intact(s).`);
if (report.kept > 0) console.log('Pour tout régénérer, y compris vos images personnalisées : ajoutez --force.');
