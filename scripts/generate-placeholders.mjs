#!/usr/bin/env node
/**
 * generate-placeholders.mjs — fabrique les assets provisoires du ranch.
 *
 * Aucune dépendance : seulement `fs` et `zlib`, fournis avec Node.
 * Les décors et leurs ombres sont dessinés dans scripts/decors/ ; le reste est ici.
 *
 *   node scripts/generate-placeholders.mjs                      crée uniquement les fichiers ABSENTS
 *   node scripts/generate-placeholders.mjs --force              régénère tout (écrase vos propres images !)
 *   node scripts/generate-placeholders.mjs --only=blob_vert     se limite aux chemins contenant ce texte
 *   node scripts/generate-placeholders.mjs --out=./essai        écrit dans un autre dossier
 *
 * Le script ne sert qu'à produire des fichiers de départ : le jeu, lui, ne connaît que
 * les .png et .wav présents dans public/assets/. Remplacez-les librement.
 */
import fs from 'node:fs';
import { DECORS } from './decors/index.mjs';
import { Raster, TAU, clamp, encodePng, lerp, lit, mix, random, rgba, sheet } from './decors/kit.mjs';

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

const MENTHE = rampe('#2f8f96 #4cbfa6 #7fe3ba #b4f7d0 #f0fff2');
const MIEL = rampe('#b8603a #e8923a #ffc14d #ffdf86 #fff9dc');
const FRAMBOISE = rampe('#8a2558 #c43c70 #ec6488 #ff9bab #ffdcd8');
const ROUX = rampe('#a8443f #d9683f #f7934f #ffb870 #ffdca4');
const CREME = rampe('#c2928f #eccbae #fdebd0 #fff7e6 #fffffa');
const CACAO = rampe('#4a2a3c #6b3f45 #8f5a50 #b57d63 #d6a582');
const GIVRE = rampe('#5a6c9e #8299c4 #aec4e2 #d3e4f5 #f4fbff');
const PRUNE = rampe('#4c2c68 #6e4087 #935aa4 #b77fc0 #dcaedb');
const MAUVE = rampe('#8a5fa0 #b488c0 #d9b3da #f0d5ea #fdf0f8');
const SOLEIL = rampe('#d67a35 #f5ab3d #ffd556 #ffeb8e #fffcd6');
const BONBON = rampe('#bb4e88 #e87aa3 #fda8be #ffccd5 #fff0ec');
const LILAS = rampe('#7059b4 #9b83d6 #c3aeef #dfd1fb #f8f2ff');
const CIEL = rampe('#3c7fc0 #5cb0e2 #8fd6f5 #c5f0fb #f0fdff');
const FEUILLE = rampe('#2f7470 #479a6c #72bd70 #a5dc86 #daf5ad');
const BOIS = rampe('#7a4550 #a8694f #d09460 #e9bb82 #fbdfae');

const OEIL = '#3a1d42';
const ROSE = '#ff93a5';

/** Même rampe, plongée dans l'ombre : pour les pattes et branches du fond. */
const shaded = (ramp) => [ramp[0], ramp[0], ramp[1], ramp[1], ramp[2]];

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

const VISAGE = { k: OEIL, v: '#6d4a7e', w: '#ffffff', r: ROSE, m: '#8f3a55', l: '#ff7d92' };
const REGARDS = {
  open: ['wkk', 'kkk', 'kkk', 'kkv'],
  wide: ['.kk.', 'kwkk', 'kkkk', 'kkkk', '.kv.'],
  huge: ['.kkk.', 'kwwkk', 'kwkkk', 'kkkkk', 'kkkkv', '.kvv.'],
  happy: ['.kk.', 'k..k'],
  sleep: ['k..k', '.kk.'],
  squint: ['k..', '.kk', 'k..'],
};

// ── 1.3 Gelée (blob_vert) ──────────────────────────────────────────────────

/** Dôme mou posé sur `base` : sommet bien rond, bas à peine rentré. */
const dome = (cx, base, rx, height) => (x, y) => {
  const rise = (base - y) / height;
  const t = rise > 0.3 ? (rise - 0.3) / 0.7 : (0.3 - rise) / 0.4;
  const n = rise > 0.3 ? 2.5 : 3;
  const k = (Math.abs((x - cx) / rx) ** n + t ** n) ** (1 / n);
  return Math.max((k - 1) * Math.min(rx, height) * 0.8, y - base);
};

const BRIN = ['.ll....ll.', 'lldd..lldd', '.ddd..ddd.', '...dddd...', '....dd....'];
const ECLAT = ['..www', '.ww..', 'ww...', 'w....'];

/** Une gelée : `lean` penche le sommet, `lift` décolle du sol. */
function blob(image, { width = 20, height = 15, lean = 0, lift = 0, mood = 'wide', ramp = MENTHE, sprig = FEUILLE }) {
  const cx = image.width / 2;
  const base = image.height - 1 - lift;
  const skewed = (part) => (x, y) => part(x - lean * ((base - y) / height) ** 2, y);
  stamp(image, Math.round(cx - 5 + lean * 1.4), base - height - 4, BRIN, { d: sprig[1], l: sprig[2] });
  plush(image, [skewed(dome(cx, base, width / 2, height))], ramp);
  stamp(image, Math.round(cx - width * 0.36 + lean * 0.8), base - height + 2, ECLAT.slice(0, height < 13 ? 2 : 4), { w: ramp[4] });
  return blobFace(contour(image), Math.round(cx + lean * 0.5), base - Math.round(height * 0.6), width, mood);
}

const BOUCHES = { happy: ['mmmm', '.ll.'], wide: ['m..m', '.mm.'], huge: ['m....m', '.mmmm.'] };

function blobFace(image, x, y, width, mood) {
  const gap = Math.round(width * 0.2);
  const look = REGARDS[mood];
  const mouth = BOUCHES[mood] ?? ['mm'];
  const cheek = mood === 'huge' ? ['rrr', 'rrr'] : ['rr'];
  const below = y + Math.max(3, look.length);
  stamp(image, x - gap - look[0].length + 1, y, look, VISAGE);
  stamp(image, x + gap - 1, y, look, VISAGE, mood === 'squint');
  stamp(image, x - gap - 2 - cheek[0].length, below, cheek, VISAGE);
  stamp(image, x + gap + 2, below, cheek, VISAGE);
  return stamp(image, x - mouth[0].length / 2, y + Math.max(4, look.length - 1), mouth, VISAGE);
}

const BLOB_REPOS = [{ lean: 0.8 }, { width: 22, height: 14 }, { lean: -0.8 }, { height: 16 }];
// Un saut complet : tassement, détente, sommet, descente, réception, retour.
const BLOB_SAUT = [
  { width: 24, height: 11, mood: 'open' }, { width: 17, height: 19, lift: 2 }, { width: 19, height: 16, lift: 6 },
  { width: 18, height: 17, lift: 3 }, { width: 26, height: 10, mood: 'squint' }, { width: 19, height: 16 },
];
const BLOB_DODO = [[26, 10], [24, 11], [24, 12], [24, 11]].map(([width, height]) => ({ width, height, mood: 'sleep' }));
const BLOB_JOIE = [[20, 15, 2], [22, 14, 1], [20, 15, -1], [20, 15, -2], [22, 14, -1], [20, 15, 1]]
  .map(([width, height, lean]) => ({ width, height, lean, mood: 'happy' }));

const blobSheet = (poses, colors) => sheet(32, 32, poses.length, 1, (image, i) => blob(image, { ...poses[i], ...colors }));
const blobIcon = () => blob(new Raster(32, 32), { width: 28, height: 23, mood: 'huge' });

// ── 1.4 Renardeau (renard_pixel) ───────────────────────────────────────────

const PELAGE_ROUX = { fur: ROUX, cream: CREME, sock: CACAO, ear: rampe('#a8443f #c9605a #e58a7a #f7b09a #ffd0b8') };
const PELAGE_GIVRE = {
  fur: GIVRE,
  cream: rampe('#93a6d2 #cbdaf0 #f1f7ff #fafdff #feffff'),
  sock: rampe('#33375f #4b5486 #6a78ab #8f9dc9 #b9c5e4'),
  ear: rampe('#5a6c9e #8d86b8 #c0a5cc #dfc3dc #f2dcea'),
};

/** Queue touffue : boudin renflé dont la pointe est crème. */
function brush(image, points, { fur, cream }, hem = false) {
  const radii = [2, 4.2, 5.6, 5, 1.4];
  plush(image, [limb(...points, radii)], dye(fur, [limb(...points, radii, 0.7), cream]), { round: 5, hem });
}

/** Patte courte à chaussette, posée bien à plat ; `step` avance le pied, `raise` le soulève. */
function paw(image, x, hip, { fur, sock }, { step = 0, raise = 0 } = {}, far = false) {
  const ground = 39 - raise;
  const leg = limb([x, hip], [x + step * 0.3, (hip + ground) / 2], [x + step, ground - 1.6], [2.4, 1.9, 2]);
  const coat = dye(fur, [(px, py) => ground - 4 - py, sock]);
  plush(image, [(px, py) => Math.max(leg(px, py), py - ground)], far ? (px, py) => shaded(coat(px, py)) : coat, { round: 1.6 });
}

/** Oreille dressée ; `inner` décale le pavillon vers l'avant, `null` montre le dos à pointe sombre. */
function foxEar(image, x, y, lean, { fur, sock, ear }, inner) {
  const cone = (dx, dy, radii, from) => limb([x + dx, y + dy], [x + lean + dx, y - 6 + dy], [x + lean * 1.3 + dx, y - 9.5 + dy], radii, from);
  const shell = [4.8, 3.6, 1.5];
  plush(image, [cone(0, 0, shell)], inner === null ? dye(fur, [cone(0, 0, shell, 0.66), sock]) : fur, { round: 4 });
  if (inner !== null) plush(image, [cone(inner, 2, [2.8, 1.9, 0.5])], ear, { round: 3, fold: null });
}

/** Volume commun aux têtes de face et de dos. */
const foxSkull = (cx, cy) => [
  ball(cx, cy, 11.6, 9),
  ball(cx, cy - 2, 8, 8),
  ball(cx, cy + 6, 6, 4.6),
  ...[-1, 1].flatMap((side) => [
    ball(cx + side * 6, cy + 4, 6.4, 5.4),
    limb([cx + side * 9, cy + 3], [cx + side * 12, cy + 4], [cx + side * 13.2, cy + 6.4], [3.2, 2.2, 0.7]),
  ]),
];

/** Tête de face, centrée en (cx, cy) : masque crème et joues touffues. */
function foxFace(image, cx, cy, coat) {
  foxEar(image, cx - 7, cy - 4, -2, coat, 0.6);
  foxEar(image, cx + 7, cy - 4, 2, coat, -0.6);
  const mask = [-1, 1].map((side) => [ball(cx + side * 7.6, cy + 6.4, 6.4, 5), coat.cream]);
  plush(image, foxSkull(cx, cy), dye(coat.fur, ...mask, [ball(cx, cy + 7.5, 5, 4), coat.cream]));
  stamp(image, cx - 9, cy - 1, REGARDS.wide, VISAGE);
  stamp(image, cx + 5, cy - 1, REGARDS.wide, VISAGE);
  stamp(image, cx - 11, cy + 5, ['rrr'], VISAGE);
  stamp(image, cx + 8, cy + 5, ['rrr'], VISAGE);
  return stamp(image, cx - 2, cy + 4, ['kkkk', '.kk.', '.mm.'], VISAGE);
}

/** Tête de profil tournée vers la droite. */
function foxProfile(image, cx, cy, coat) {
  foxEar(image, cx + 4, cy - 4, 1.6, coat, 0.8);
  foxEar(image, cx - 5, cy - 4, -1.6, coat, 0.8);
  const cheek = limb([cx - 5, cy + 3], [cx - 9, cy + 5], [cx - 11, cy + 7], [4.4, 2.8, 0.7]);
  const mask = [[ball(cx + 10, cy + 7, 7, 4.4), coat.cream], [ball(cx - 1, cy + 7.6, 8, 4.4), coat.cream]];
  plush(image, [ball(cx, cy, 11, 9), ball(cx, cy + 3.6, 10, 5.8), ball(cx + 10.4, cy + 4.2, 3.5, 3), cheek], dye(coat.fur, ...mask));
  stamp(image, cx + 3, cy - 1, REGARDS.wide, VISAGE);
  stamp(image, cx, cy + 5, ['rrr'], VISAGE);
  stamp(image, cx + 12, cy + 2, ['kk', 'kk'], VISAGE);
  stamp(image, cx + 9, cy + 6, ['mm'], VISAGE);
}

function foxFront(image, { tail = 0, bob = 0, breath = 0, sway = 0, feet = [0, 0] }, coat) {
  const x = 20 + sway;
  const y = -bob;
  brush(image, [[x + 5, 33 + y], [x + 15 + tail, 36 + y], [x + 12 + tail * 2, 21 + y]], coat);
  feet.forEach((raise, i) => paw(image, i ? 24 : 16, 32 + y, coat, { raise }));
  plush(image, [ball(x, 30.4 + y, 7.2 + breath * 0.5, 5.4)], dye(coat.fur, [ball(x, 27.6 + y, 4.6, 6), coat.cream]), { round: 4 });
  foxFace(image, x, 17 + y + breath, coat);
  return contour(image);
}

/** De profil vers la droite ; `legs` suit l'ordre décrit au-dessus de RENARD_MARCHE. */
function foxSide(image, { tail = 0, bob = 0, breath = 0, legs = [] }, coat) {
  const y = -bob;
  paw(image, 25.6, 32 + y, coat, legs[3], true);
  paw(image, 14.2, 32 + y, coat, legs[1], true);
  brush(image, [[14, 32 + y], [5 + tail * 0.6, 36 + y], [7.6 + tail, 19 + y]], coat);
  paw(image, 24.8, 32 + y, coat, legs[0]);
  paw(image, 13.4, 32 + y, coat, legs[2]);
  const body = [ball(20, 29.4 + y, 8.6, 5 + breath * 0.4), ball(15, 29.4 + y, 5.2, 5.2), ball(24.6, 29 + y, 4.8, 5.2)];
  plush(image, body, dye(coat.fur, [ball(28.6, 28.6 + y, 5.4, 5.6), coat.cream]), { round: 4.4 });
  foxProfile(image, 24, 17 + y + breath, coat);
  return contour(image);
}

/** De dos, la croupe est plus proche de nous que la tête : elle passe devant, et la queue aussi. */
function foxBack(image, { tail = 0, bob = 0, breath = 0, sway = 0, feet = [0, 0] }, coat) {
  const x = 20 + sway;
  const y = -bob;
  foxEar(image, x - 7, 13 + y + breath, -2, coat, null);
  foxEar(image, x + 7, 13 + y + breath, 2, coat, null);
  plush(image, foxSkull(x, 17 + y + breath), coat.fur);
  feet.forEach((raise, i) => paw(image, i ? 24 : 16, 32 + y, coat, { raise }));
  plush(image, [ball(x, 30 + y, 7.4 + breath * 0.5, 6)], coat.fur, { round: 5, hem: true });
  brush(image, [[x - 3, 33 + y], [x - 15 - tail, 36 + y], [x - 12 - tail * 2, 21 + y]], coat, true);
  return contour(image);
}

/** Roulé en boule, la queue rabattue sur le museau ; `breath` (0 ou 1) soulève le dos et la queue. */
function foxCurled(target, breath) {
  const coat = PELAGE_ROUX;
  const image = new Raster(40, 40);
  plush(image, [ball(22, 29.5 - breath * 0.7, 14.5, 9.4 + breath * 0.7)], coat.fur, { round: 8 });
  foxEar(image, 8, 25, -1.6, coat, 0.6);
  foxEar(image, 18, 25, 1.6, coat, -0.6);
  const mask = [ball(12, 35, 9, 5), coat.cream];
  plush(image, [ball(13, 30, 10, 7.6)], dye(coat.fur, mask));
  brush(image, [[34.6, 29], [32, 34.4 - breath], [8, 32.6 - breath]], coat, true);
  stamp(image, 6, 26, REGARDS.sleep, VISAGE);
  stamp(image, 15, 26, REGARDS.sleep, VISAGE);
  stamp(image, 4, 29, ['rr'], VISAGE);
  // Dessiné tête à gauche, puis retourné : toutes les images à un seul côté regardent à droite.
  return target.blit(contour(image), 0, 0, { flipX: true });
}

/** Planche à 4 lignes : bas, gauche (miroir de la droite), droite, haut. */
const foxSheet = (poses, coat) => sheet(40, 40, 4, 4, (image, column, row) => {
  const pose = poses[column];
  if (row === 1) return image.blit(foxSide(new Raster(40, 40), pose, coat), 0, 0, { flipX: true });
  return [foxFront, null, foxSide, foxBack][row](image, pose, coat);
});

const RENARD_REPOS = [{ tail: 0 }, { tail: 1, breath: 1 }, { tail: 0, breath: 1 }, { tail: -1 }];
// Trot, pattes en diagonale. Ordre : avant proche, arrière éloigné, arrière proche, avant éloigné.
const RENARD_MARCHE = [
  { tail: 0, sway: -1, feet: [0, 3], legs: [{ step: 3 }, { step: 3 }, { step: -3 }, { step: -3 }] },
  { tail: 1, bob: 1, legs: [{}, {}, { step: 1, raise: 2 }, { step: 1, raise: 2 }] },
  { tail: 0, sway: 1, feet: [3, 0], legs: [{ step: -3 }, { step: -3 }, { step: 3 }, { step: 3 }] },
  { tail: -1, bob: 1, legs: [{ step: 1, raise: 2 }, { step: 1, raise: 2 }, {}, {}] },
];

const foxIcon = () => contour(foxFace(new Raster(32, 32), 16, 19, PELAGE_ROUX));

// ── 1.5 Lapin nuage (lapin_nuage) ──────────────────────────────────────────

const COTON_BLANC = { puff: ['#8d9fd0', '#b4c6ea', '#d6e3f7', '#eff5fd', '#ffffff'], ear: ['#e39cba', '#ffc6d2'], ink: '#3b4a86' };
const COTON_PECHE = { puff: ['#bf7aa0', '#eda3a6', '#ffcab0', '#ffe4ca', '#fff8ea'], ear: ['#e07b8c', '#ffa99c'], ink: '#74355c' };

const LAPIN = atlas(['eye', 'farEye', 'nose', 'curl'], `
.kk. .k. lll. ..bbb.
kwkk kwk .l.. .b...b
kkkk kkk m.m. b..b.b
kkkk kkk .... b.b..b
.kv. .v. .... b..bb.
.... ... .... .b....
`);

/** Pose une pièce devant l'image et la détache d'un trait doux, seulement là où elle recouvre du dessin. */
function overlay(image, piece, ink, strength) {
  const near = [[0, -1], [-1, 0], [1, 0], [0, 1]];
  for (let y = 0; y < image.height; y++) {
    for (let x = 0; x < image.width; x++) {
      if (piece.opaque(x, y) || !image.opaque(x, y)) continue;
      if (near.some(([dx, dy]) => piece.opaque(x + dx, y + dy))) image.set(x, y, mix(image.get(x, y), ink, strength));
    }
  }
  return image.blit(piece);
}

/** Longue oreille cotonneuse ; le pavillon rose suit la même courbe, plus fin et plus court. */
function longEar(image, root, bend, tip, { puff, ear, ink }) {
  const along = (t) => [0, 1].map((n) => (1 - t) ** 2 * root[n] + 2 * (1 - t) * t * bend[n] + t * t * tip[n]);
  const piece = new Raster(image.width, image.height).stroke(root, bend, tip, 2.4, 3, lit(puff, { offset: 0.14 }));
  piece.stroke(along(0.22), along(0.22).map((v, n) => v + (bend[n] - root[n]) * 0.62), along(0.86), 0.9, 1.4, (x, y, u) => ear[u < 0 ? 1 : 0]);
  return overlay(image, piece, ink, 0.3);
}

/** Boule de coton, éclairée en haut à gauche. */
const cotton = (image, [cx, cy, rx, ry = rx], { puff }, offset) => image.ellipse(cx, cy, rx, ry, lit(puff, { offset }));

/** Tête de trois quarts, décalée de `dx` pixels. */
function bunnyHead(image, dx, coat) {
  const head = new Raster(image.width, image.height);
  const ovals = [[31, 22, 10, 8.2], [24, 25.6, 4.6, 4.2], [37.8, 26, 4.2, 4], [27, 15.2, 3.6, 3], [32, 14, 3.8, 3.2]];
  ovals.forEach(([cx, ...oval]) => cotton(head, [cx + dx, ...oval], coat, 0.1));
  overlay(image, head, coat.ink, 0.32);
  stamp(image, 27 + dx, 19, LAPIN.eye, VISAGE);
  stamp(image, 37 + dx, 19, LAPIN.farEye, VISAGE);
  stamp(image, 33 + dx, 24, LAPIN.nose, VISAGE);
  return image.rect(24 + dx, 25, 3, 2, ROSE).rect(39 + dx, 25, 2, 2, ROSE);
}

/** Lapin de trois quarts vers la droite, tout en bouffées ; les 6 lignes du bas restent volontairement vides. */
function cloudBunny(coat) {
  const image = new Raster(48, 48);
  const puffs = (list, strength) => list.forEach((oval) => overlay(image, cotton(new Raster(48, 48), oval, coat, -0.08), coat.ink, strength));
  longEar(image, [33.5, 17], [33.5, 6], [38.5, 4.8], coat);
  puffs([[6.8, 33.8, 4, 3.8], [10.5, 27.5, 4.8], [17, 23.6, 5.2], [23, 24.5, 4.6]], 0.2); // queue et dos
  puffs([[18, 31.6, 11, 8], [29.5, 34, 5.6]], 0.16); // flanc et poitrail
  puffs([[11.5, 37, 5, 3.6], [17.5, 38.4, 4.4, 2.6], [25.4, 38.6, 3.4, 2.5], [32.4, 38.6, 3.4, 2.5]], 0.28); // pattes
  stamp(image, 14, 28, LAPIN.curl, { b: coat.puff[1] });
  longEar(image, [26, 16], [18.5, -3], [11.5, 14.2], coat);
  return bunnyHead(image, 0, coat).outline(coat.ink);
}

function bunnyIcon(coat) {
  const image = new Raster(32, 32);
  longEar(image, [21.5, 17], [21.5, 6], [26.5, 4.8], coat);
  longEar(image, [14, 16], [8.5, -2], [5, 13], coat);
  return bunnyHead(image, -12, coat).outline(coat.ink);
}

// ── 1.6 Chouette (chouette_prune) ──────────────────────────────────────────

// `down` duvet, `disc` masque facial, `wing` ailes, `ring` cerne des yeux, `fleck` mouchetures du ventre.
const PLUMAGE_PRUNE = { down: PRUNE, disc: MAUVE, wing: rampe('#3f2459 #5a3374 #784a8c #9a68a8 #c190c6'), ring: '#5a3374', fleck: PRUNE[3] };
const PLUMAGE_MENTHE = {
  down: MENTHE,
  disc: rampe('#5fbfae #9be5cd #cbf8e2 #ecfff4 #fafffc'),
  wing: rampe('#a8593c #d98a38 #f7b84a #ffd977 #fff3bd'),
  ring: MENTHE[0],
  fleck: MENTHE[2],
};

/** Œil rond cerclé : iris doré, grande pupille, reflet blanc. */
const OEIL_CHOUETTE = ['..cccc..', '.cggggc.', 'cggkkggc', 'cgkwkkgc', 'cgkkkkgc', 'cggkkggc', '.cyyyyc.', '..cccc..'];
const PAUPIERES = { open: OEIL_CHOUETTE, sleep: ['k.....k', '.k...k.', '..kkk..'], happy: ['..kkk..', '.k...k.', 'k.....k'] };

/** Volumes de la tête, aigrettes comprises. */
const owlHead = (cx, up, puff = 0) => [
  ball(cx, 18 + up, 11.4 + puff * 0.7, 8.6),
  ball(cx, 13 + up, 8.2, 8.6),
  ...[-1, 1].map((side) => limb([cx + side * 6.6, 9.6 + up], [cx + side * 8.2, 7 + up], [cx + side * 10.2, 3.6 + up], [2.6, 1.9, 0.6])),
];
const owlDiscs = (cx, up, { disc }) => [-1, 1].map((side) => [ball(cx + side * 5, 16.5 + up, 6.6, 6.6), disc]);

/** `rise` hausse la tête, `puff` gonfle le plumage, `flap` lève les ailes (0 à 1). */
function owl(image, { puff = 0, rise = 0, flap = 0, mood = 'open' }, coat) {
  const cx = 18;
  const up = -rise;
  const sides = [-1, 1];
  sides.forEach((side) => stamp(image, cx + side * 5 - (side < 0 ? 3 : 2), 37, ['.ooo.', 'o.o.o'], { o: MIEL[1] }));
  const body = [ball(cx, 26 + up / 2, 12 + puff, 11.4), ...owlHead(cx, up, puff)];
  plush(image, body, dye(coat.down, [ball(cx, 31.4, 8.2 + puff * 0.7, 8.4), CREME], ...owlDiscs(cx, up, coat)), { melt: 1.6 });
  [[-4, 28], [0, 27], [4, 28], [-2, 31], [2, 31], [0, 34]].forEach(([dx, y]) => stamp(image, cx + dx - 1, y, ['ff'], { f: coat.fleck }));
  for (const side of sides) owlWing(image, (dx, y) => [cx + side * (11.4 + puff + dx), y + up], flap, coat.wing);
  return owlFace(contour(image), cx, up, mood, coat);
}

/** Aile repliée le long du flanc (`flap` = 0) ou levée, ses trois plumes écartées en éventail. */
function owlWing(image, at, flap, ramp) {
  if (flap === 0) return plush(image, [limb(at(-0.6, 21), at(1.6, 26), at(-1.4, 31.6), [2.6, 3.2, 1.2])], ramp, { round: 3 });
  const drop = (1 - flap) * 9;
  const feathers = [[4.4, 17.4], [4.2, 12.8], [1.4, 9.4]].map(([dx, y]) => limb(at(-3, 25.6), at(1.4, 21 + drop / 3), at(dx, y + drop), [2.6, 2.4, 0.9]));
  plush(image, feathers, ramp, { round: 2.6, melt: 0.4 });
  // Rainures entre les plumes.
  for (const [dx, y] of [[3.2, 16.4], [1.8, 12.6]]) {
    const [x0, y0] = at(dx - 2.6, y + drop + 4);
    const [x1, y1] = at(dx, y + drop);
    image.line(x0 - 0.5, y0 - 0.5, x1 - 0.5, y1 - 0.5, ramp[0]);
  }
  return image;
}

function owlFace(image, cx, up, mood, { ring }) {
  const look = PAUPIERES[mood];
  const colors = { ...VISAGE, c: ring, o: MIEL[1], g: MIEL[2], y: MIEL[3] };
  const y = (mood === 'open' ? 12 : 16) + up;
  stamp(image, cx - 1 - look[0].length, y, look, colors);
  stamp(image, cx + 1, y, look, colors);
  stamp(image, cx - 2, 19 + up, ['yggo', '.oo.'], colors);
  stamp(image, cx - 8, 21 + up, ['rr'], VISAGE);
  return stamp(image, cx + 6, 21 + up, ['rr'], VISAGE);
}

function owlIcon(coat) {
  const head = plush(new Raster(32, 32), owlHead(16, 2), dye(coat.down, ...owlDiscs(16, 2, coat)), { melt: 1.6 });
  return owlFace(contour(head), 16, 2, 'open', coat);
}

const CHOUETTE_REPOS = [{}, { rise: 1, puff: 0.4 }, { rise: 1 }, { mood: 'sleep' }];
const CHOUETTE_DODO = [{ mood: 'sleep', puff: 0.4, rise: -1 }, { mood: 'sleep', puff: 1.3 }];
const CHOUETTE_JOIE = [{ flap: 0 }, { flap: 0.6, rise: 1 }, { flap: 1, rise: 2 }, { flap: 0.6, rise: 1 }].map((pose) => ({ ...pose, mood: 'happy' }));
const owlSheet = (poses, coat = PLUMAGE_PRUNE) => sheet(36, 40, poses.length, 1, (image, i) => owl(image, poses[i], coat));

// ── 1.7 Poussin (poussin_soleil) ───────────────────────────────────────────

const DUVET = { ...VISAGE, a: SOLEIL[0], b: SOLEIL[1], c: SOLEIL[2], d: SOLEIL[3], e: SOLEIL[4], o: '#ff9a38', O: '#e96a2c', y: '#ffc55c' };

// Trop petit pour le modelage : chaque pixel est posé à la main (contour ajouté ensuite).
// Cinq rayons de soleil auréolent la tête, le corps se pose par-dessus.
const RAYONS = [
  '.........oo.........',
  '.........oo.........',
  '....oo..oOOo..oo....',
  '....ooo.oOOo.ooo....',
  '....oOOooOOooOOo....',
  '.oo..oOOOOOOOOo..oo.',
  '.oooOOOOOOOOOOOOooo.',
  '..ooOOOOOOOOOOOOoo..',
];
const POUSSIN = atlas(['down', 'right', 'up'], `
.....deeedccccb..... .....ddeedccccb..... .....deeedccccb.....
....dkddcccccbkb.... ....ddeedcccckcb.... ....deedccccccbb....
...dkwkcccccckwkb... ....ddedcccckwkbb... ...ddedccccccccbb...
...dkkkcccccckkkb... ....dccccccckkkcb... ...ddccccccccccbb...
...dkkkcccccckkkb... ....dccccccckkkcyo.. ...dccccccccccccb...
...dcvccyoooccvcb... ....dccccccccvcoooo. ...dccccccccccccb...
...drrcccOOcccrrb... .d..dcccccccrrcbOO.. ...dccccccccccccb...
..ddcbccccccccbcbb.. .dddcccccccccccb.... ..ddcbccccccccbcbb..
..dccbccccccccbcba.. .ddccbddccccccbb.... ..dccbccccccccbcba..
..dcbcccccccccbbba.. ..dccbdddccbccbb.... ..dcbcccbddbccbbba..
...bbcccccccccbba... ..dcccbdddbbccba.... ...bbccbdddcbccba...
....bccccccccbba.... ...ccccbbbccccba.... ....bccbddcbccba....
.....bbccccbbba..... ....bccccccccba..... .....bbbccbbbba.....
......bbbbaaaa...... ......bbbbaaa....... ......bbbbaaaa......
`);
const PATTE = ['.o.', '.o.', 'ooO'];
const PATTES = [DUVET, { o: '#d9602c', O: '#a8432c' }]; // la patte éloignée est plus sombre

/**
 * `dip` tasse (ou hausse) le corps, `tilt` déhanche la tête. Pattes : levées `front` de face et de
 * dos, couples [avance, levée] `side` de profil.
 */
function chick(image, view, { dip = 0, tilt = 0, front = [0, 0], side = [[-2, 0], [2, 0]] }) {
  const profile = view === 'right';
  const feet = profile ? side.map(([step, raise]) => [10 + step, raise]) : front.map((raise, i) => [7 + i * 7, raise]);
  feet.map(([x, raise], i) => [x, raise, profile ? PATTES[i] : DUVET]).reverse()
    .forEach(([x, raise, colors]) => stamp(image, x, 20 - raise, PATTE, colors));
  // De profil, on retire le rayon de droite, qui passerait devant le bec.
  stamp(image, 2 + tilt, 2 + dip, RAYONS.map((row) => (profile ? row.slice(0, 16) : row)), DUVET);
  POUSSIN[view].forEach((row, i) => stamp(image, 2 + (i < 7 ? tilt : 0), 7 + i + dip, [row], DUVET));
  return contour(image);
}

/** Planche à 4 lignes : bas, droite, haut, gauche (miroir de la droite). */
const chickSheet = (poses) => sheet(24, 24, poses.length, 4, (image, column, row) => {
  if (row === 3) return image.blit(chick(new Raster(24, 24), 'right', poses[column]), 0, 0, { flipX: true });
  return chick(image, ['down', 'right', 'up'][row], poses[column]);
});

const POUSSIN_REPOS = [{}, { dip: 1 }];
// Dandinement : appui d'un côté, passage, appui de l'autre côté, passage.
const POUSSIN_MARCHE = [
  { tilt: -1, front: [0, 2], side: [[3, 0], [-3, 1]] },
  { dip: -1, side: [[0, 0], [1, 2]] },
  { tilt: 1, front: [2, 0], side: [[-3, 1], [3, 0]] },
  { dip: -1, side: [[1, 2], [0, 0]] },
];

// ── 1.8 Axolotl (axolotl_rose) ─────────────────────────────────────────────

const PEAU_ROSE = { skin: BONBON, gill: FRAMBOISE, fin: rampe('#e97ba4 #fda9bf #ffc6cf #ffe0de #fff6f0') };
const PEAU_LILAS = { skin: LILAS, gill: CIEL, fin: rampe('#8fb4ee #a9d3f8 #c6f1fc #e6fbff #faffff') };

// Chaque pose : centre de la tête, angles des branchies, abscisses des pieds, puis courbes et
// épaisseurs du corps (`spine`, `girth`) et de la queue (`tail`, `fin` = hauteur de nageoire).
const POSES_AXOLOTL = {
  idle: {
    head: [13.6, 25], gills: [-1.25, -0.62, -0.02], mood: 'wide', feet: [17, 33], far: [24, 38],
    spine: [[19, 30], [30, 32], [38, 32]], girth: [6.4, 6.2, 5], tail: [[34, 31], [48, 36], [53, 24]], fin: 6,
  },
  sleep: {
    head: [14, 29], gills: [-0.75, -0.3, 0.12], mood: 'sleep', feet: [34], far: [],
    spine: [[20, 32], [30, 33], [38, 33.4]], girth: [6.4, 6, 5], tail: [[34, 32.6], [47, 36.4], [53, 29]], fin: 4.4,
  },
  happy: {
    head: [16, 14.4], gills: [-0.34, 0.04, 0.44], mood: 'happy', feet: [15, 26], far: [], arm: [[18, 27], [13, 31.6], [8.6, 26.6]],
    spine: [[20, 22], [21, 31], [26, 32]], girth: [7, 8.6, 6.4], tail: [[28, 32], [45, 38.6], [51, 21]], fin: 5.4,
  },
};

/** Branchie en plumeau : une tige claire bordée de franges. */
function plume(image, [x, y], angle, length, ramp) {
  const [cos, sin] = [Math.cos(angle), Math.sin(angle)];
  const along = (t, side) => [x + cos * length * t - sin * side, y + sin * length * t + cos * side];
  const fringe = [0.4, 0.66, 0.92].flatMap((t) => [-1, 1].map((side) => ball(...along(t, side * 2), 1.5)));
  plush(image, [limb(along(0, 0), along(0.5, 0), along(1.1, 0), [1.4, 1.9, 1.3]), ...fringe], ramp, { round: 1.4, melt: 0.3, hem: true, fold: () => ramp[0] });
  plush(image, [limb(along(0.1, 0), along(0.5, 0), along(1, 0), [0.7, 0.7, 0.6])], [ramp[2], ramp[3], ramp[3], ramp[3], ramp[4]], { fold: null });
}

/** Patte courte posée à plat ; le pied avance vers la gauche. */
function flipper(image, x, ramp) {
  const leg = limb([x + 2, 32], [x + 2, 36], [x, 37.6], [2.8, 2.3, 2.3]);
  plush(image, [(px, py) => Math.max(leg(px, py), py - 39)], ramp, { round: 2.6 });
}

function axolotl({ skin, gill, fin }, { head: [hx, hy], spine, girth, tail, fin: height, feet, far, arm, gills, mood }) {
  const image = new Raster(56, 40);
  plush(image, [limb(...tail, [3, height, height * 0.9, 1])], fin, { round: 5 });
  far.forEach((foot) => flipper(image, foot, shaded(skin)));
  plush(image, [limb(...spine, girth), limb(...tail, [4.6, 3.4, 2, 0.7])], skin, { round: 6 });
  feet.forEach((foot) => flipper(image, foot, skin));
  if (arm) plush(image, [limb(...arm, [2.4, 2.1, 2.5])], skin, { round: 2.6 });
  gills.forEach((angle, i) => plume(image, [hx + 7 + i * 1.6, hy - 6.4 + i * 4.6], angle, 12.5 - i, gill));
  plush(image, [ball(hx, hy, 11.4, 9), ball(hx - 2.2, hy + 3, 9.6, 6.6)], dye(skin, [ball(hx - 2.6, hy + 11.4, 11, 6), fin]), { round: 7 });
  const x = Math.round(hx);
  const y = Math.round(hy);
  stamp(image, x - 7, y - 2 + (mood === 'wide' ? 0 : 2), REGARDS[mood], VISAGE);
  stamp(image, x - 1, y + 3, ['rrr', 'rrr'], VISAGE);
  stamp(image, x - 10, y + 4, mood === 'happy' ? ['mmmmmmm', '.mlllm.', '..mmm..'] : ['m......m', '.mmmmmm.'], VISAGE);
  return contour(image);
}

/** Portrait de face, les six branchies en couronne. */
function axolotlIcon({ skin, gill, fin }) {
  const image = new Raster(32, 32);
  for (const [dx, y, angle, length] of [[5.4, 22.4, 0.05, 7.6], [5.2, 18.6, -0.5, 9], [3.4, 15.4, -1.12, 9.4]]) {
    for (const side of [-1, 1]) plume(image, [16 + side * dx, y], side > 0 ? angle : Math.PI - angle, length, gill);
  }
  plush(image, [ball(16, 21, 8.8, 7.6), ball(16, 23.4, 7.8, 6)], dye(skin, [ball(16, 31, 8.4, 5.2), fin]), { round: 7 });
  stamp(image, 8, 18, REGARDS.wide, VISAGE);
  stamp(image, 20, 18, REGARDS.wide, VISAGE);
  stamp(image, 8, 24, ['rr'], VISAGE);
  stamp(image, 22, 24, ['rr'], VISAGE);
  stamp(image, 13, 23, ['m....m', '.mmmm.'], VISAGE);
  return contour(image);
}

// ── 1.9 Le jeu de la liane ─────────────────────────────────────────────────

const HERBE = rampe('#2f7a5c #4a9a5f #74bd66 #a6db7c #d8f3a2');
const ECORCE = rampe('#643f4c #8d5b52 #b98260 #dcab7c #f5d3a2');

/** Couleurs du fond de la liane : ciel de haut en bas, puis troncs et buissons, du plus lointain au plus proche. */
const CLAIRIERE = { mist: '#93c9a4 #a3d2aa #b5dcb1 #c7e6b9 #d6eec2', far: ['#92c8a3', '#9ccda8', '#a9d6b0'], low: '#9ccfa3', high: '#86bf9b', ray: '#fffad63a', near: ['#64a07f', '#74ae8a', '#8bc09a'], bush: '#74b08a', shine: '#86be96' };

/** Fond du jeu de la liane : une forêt dans la brume, qui se raccorde à elle-même tous les 240 pixels, ou tous les `turns` × 240. `behind` et `front` y ajoutent ce qui est propre au lieu. */
function vineBackdrop({ mist, far, low, high, ray, near, bush, shine } = CLAIRIERE, { trunks = [44, 134, 192], girth = 9, turns = 1, behind, front } = {}) {
  const [WIDTH, HEIGHT] = [240 * turns, 172];
  const image = new Raster(WIDTH, HEIGHT);
  const sky = rampe(mist);
  // Dégradé tramé : d'une bande à l'autre, un pixel sur deux.
  image.rect(0, 0, WIDTH, HEIGHT, (x, y) => sky[clamp(Math.floor((y / HEIGHT) * 5 + ((x + y) % 2 ? 0.22 : -0.22)), 0, 4)]);
  const around = (draw) => Array.from({ length: turns + 2 }, (_, i) => (i - 1) * 240).forEach(draw);
  const trunk = (x, half, tones, lean) => around((shift) => image.fill(x + shift - half - 9, 0, x + shift + half + 9, HEIGHT, (px, py) => {
    const flare = Math.max(0, py - HEIGHT + 26) ** 2 / 90 + Math.max(0, 26 - py) ** 2 / 140;
    return Math.abs(px - x - shift - Math.sin(py / 38 + x) * lean) < half + flare;
  }, (px, py) => {
    const side = (px - x - shift - Math.sin(py / 38 + x) * lean) / half;
    return side < -0.45 ? tones[2] : side > 0.5 ? tones[0] : (px * 5 + Math.floor(py / 7) * 3) % 11 === 0 ? tones[0] : tones[1];
  }));
  const puff = (points, tone) => points.forEach(([x, y, radius]) => around((shift) => image.ellipse(x + shift, y, radius, radius * 0.8, tone)));
  behind?.(image, around);
  [18, 74, 112, 168, 214].forEach((x, i) => trunk(x, 4 + (i % 2), far, 2));
  puff([[0, 166, 20], [38, 168, 16], [66, 164, 22], [104, 169, 15], [138, 165, 21], [176, 168, 17], [206, 164, 20]], low);
  puff([[30, 6, 24], [70, 0, 22], [116, 8, 23], [160, 2, 24], [204, 8, 22]], high);
  // Rayons de lumière entre les troncs.
  [[50, 26], [142, 18], [196, 22]].forEach(([x, width]) => around((shift) => image.polygon([[x + shift, 0], [x + shift + width, 0], [x + shift + width - 46, HEIGHT], [x + shift - 46, HEIGHT]], ray)));
  trunks.forEach((x, i) => trunk(x, girth - i, near, 3));
  puff([[16, 174, 22], [58, 176, 18], [96, 174, 24], [150, 176, 20], [184, 174, 18], [226, 175, 22]], bush);
  puff([[12, 170, 9], [90, 168, 11], [156, 171, 9], [222, 170, 10]], shine);
  front?.(image, around);
  return image;
}

/** Le sous-bois : on n'y voit guère, sauf les champignons qui luisent sur les troncs. */
const vineUnderwood = () => vineBackdrop(
  { mist: '#2f6474 #37747e #458686 #5a9a8f #76af9b', far: ['#387682', '#42848b', '#4f9294'], low: '#478a8a', high: '#28566a', ray: '#c9fff01c', near: ['#244c60', '#2d5b6b', '#3b6f7a'], bush: '#2b5e6b', shine: '#3b7480' },
  {
    trunks: [40, 126, 204],
    girth: 12,
    front: (image, around) => [[30, 118, 0], [47, 96, 1], [118, 128, 1], [135, 104, 0], [198, 112, 0], [212, 134, 1], [70, 158, 0], [166, 157, 1]].forEach(([x, y, kind]) => around((shift) => {
      const [glow, cap, light] = kind ? ['#ffb3e62e', '#e58ad0', '#ffd9f3'] : ['#9ffff02e', '#5fd8cf', '#d2fff4'];
      image.ellipse(x + shift, y, 9, 8, glow).ellipse(x + shift, y, 6, 5, glow);
      stamp(image, x + shift - 3, y - 3, ['..cc..', '.cllc.', 'clllcc', '.cccc.', '..ww..', '..ww..'], { c: cap, l: light, w: '#d8efe6' });
    })),
  },
);

/** La cascade : trois chutes d'eau entre les rochers, dans une lumière bleue. */
const vineFalls = () => vineBackdrop(
  { mist: '#8ccbe0 #a0d8e6 #b7e4ea #cdeeec #e2f6ec', far: ['#8dc3cb', '#99cdd2', '#a9d8d9'], low: '#9bd2cd', high: '#74b7b4', ray: '#ffffff30', near: ['#4f9591', '#5fa59d', '#79b9ac'], bush: '#63ad9f', shine: '#7cc0ab' },
  {
    trunks: [6, 122],
    girth: 8,
    behind: (image, around) => [[62, 26], [176, 34]].forEach(([x, half]) => around((shift) => {
      const rock = (side) => Array.from({ length: 6 }, (_, i) => [x + shift + side * (half + 7 + ((i * 7) % 9)), 14 + i * 32, 19 + ((i * 5) % 7)]);
      for (const side of [-1, 1]) rock(side).forEach(([rx, ry, radius]) => image.ellipse(rx, ry, radius, radius * 1.05, '#6f9fb4').ellipse(rx - 3, ry - 5, radius * 0.72, radius * 0.66, '#86b4c4').ellipse(rx - 5, ry - 9, radius * 0.4, radius * 0.3, '#a3cad3'));
      image.fill(x + shift - half, 0, x + shift + half, 172, () => true, (px, py) => {
        const strand = (px * 7 + Math.floor(px / 5) * 3) % 13;
        const wave = (py + strand * 11) % 44;
        return strand < 2 ? '#a3d3e8' : strand < 5 && wave < 26 ? '#eefaff' : wave > 38 ? '#b9e0ef' : '#cdebf6';
      });
      for (let i = 0; i < 9; i++) image.ellipse(x + shift - half - 4 + i * (half * 2 + 8) / 8, 160 + (i % 3) * 3, 9 + (i % 2) * 3, 8, i % 2 ? '#ffffff' : '#e9f8fd');
    })),
  },
);

/** La canopée au couchant : le soleil bas, et les cimes en ombres chinoises. */
const vineSunset = () => vineBackdrop(
  { mist: '#7a68ae #b678b0 #ee9198 #ffb884 #ffe2a0', far: ['#c97f9f', '#d58ca2', '#e39ea6'], low: '#d98a9c', high: '#8a5f9e', ray: '#fff0b030', near: ['#5a4278', '#694d85', '#7e5c92'], bush: '#634a80', shine: '#775790' },
  {
    trunks: [28, 214],
    girth: 7,
    turns: 2, // Un seul soleil à l'écran, même large.
    behind: (image, around) => {
      image.ellipse(120, 118, 44, 44, '#ffe9a838').ellipse(120, 118, 34, 34, '#fff0b85a').ellipse(120, 118, 25, 25, '#fff6d2');
      [[52, 52, 26], [70, 48, 18], [184, 34, 24], [204, 39, 17], [120, 70, 20], [16, 88, 20]].forEach(([x, y, half]) => around((shift) => image.ellipse(x + shift, y, half, 4, '#ffd0b8a0').ellipse(x + shift + 5, y - 3, half * 0.55, 3, '#ffe6cfb0')));
      [[8, 156, 18], [34, 148, 15], [62, 157, 18], [94, 152, 14], [150, 154, 16], [178, 146, 17], [208, 156, 18], [232, 150, 13]].forEach(([x, y, radius]) => around((shift) => image.ellipse(x + shift, y, radius, radius, '#b9718f').ellipse(x + shift - 4, y - 5, radius * 0.6, radius * 0.5, '#cc8398')));
    },
  },
);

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

/** Fleur des lianes qui propulsent. */
const vineFlower = () => {
  const image = new Raster(15, 15);
  [0, 1, 2, 3, 4].forEach((i) => image.ellipse(7.5 + Math.cos((i / 5) * TAU - TAU / 4) * 3.4, 7.5 + Math.sin((i / 5) * TAU - TAU / 4) * 3.4, 2.7, 2.7, (x, y, u, v) => (u + v < -0.5 ? '#ffe3f0' : u + v > 0.7 ? '#e86fa8' : '#ff9ec8')));
  image.ellipse(7.5, 7.5, 1.9, 1.9, '#ffe06a').set(7, 7, '#fff8d0');
  return contour(image);
};

/** Étoile dorée : le bon endroit pour lâcher. */
const vineStar = () => {
  const image = new Raster(21, 21);
  const points = Array.from({ length: 10 }, (_, i) => [10.5 + Math.cos((i / 10) * TAU - TAU / 4) * (i % 2 ? 4 : 9), 10.9 + Math.sin((i / 10) * TAU - TAU / 4) * (i % 2 ? 4 : 9)]);
  image.polygon(points, (x, y, u, v) => (u + v < -0.55 ? '#fff6bf' : u + v > 0.5 ? '#f5b13d' : '#ffdb58'));
  return contour(image);
};

/** Plafond de feuilles du jeu de la liane : une touffe qui se répète tous les 96 pixels. */
function vineCanopy() {
  const image = new Raster(136, 60);
  [[22, 26, 19], [114, 26, 19], [46, 20, 18], [90, 20, 18], [68, 28, 21], [34, 38, 14], [102, 38, 14], [68, 42, 13]].forEach(([x, y, radius], i) => leafMass(image, x, y, radius, i + 21, i % 3 === 1 ? SAPIN : FEUILLE));
  return contour(image);
}

/** Masse de feuillage : boule à bord festonné, puis virgules de feuilles claires et sombres. */
function leafMass(image, cx, cy, radius, seed, ramp = FEUILLE) {
  const lobes = Array.from({ length: 10 }, (_, i) => (i / 10) * TAU).map((angle) =>
    ball(cx + Math.cos(angle) * radius * 0.76, cy + Math.sin(angle) * radius * 0.72, radius * 0.3));
  plush(image, [ball(cx, cy, radius * 0.86, radius * 0.82), ...lobes], ramp, { round: radius, melt: 4 });
  const next = random(seed + 40);
  for (let i = 0; i < radius * 1.6; i++) {
    const angle = next() * TAU;
    const [x, y] = [cx + Math.cos(angle) * radius * 0.7 * next(), cy + Math.sin(angle) * radius * 0.7 * next()].map(Math.round);
    const lightSide = (x - cx) + (y - cy) * 1.4 < 0;
    stamp(image, x, y, [['ll.', '..l'], ['.ll', 'l..']][i % 2], { l: ramp[lightSide ? 3 : 1] });
  }
}

const SAPIN = rampe('#1f5a5c #2f7d68 #4a9f72 #7cc484 #b9e59f');

// ── 1.10 Le trésor de la plage ─────────────────────────────────────────────

const SABLE = rampe('#c89b6c #dfbd86 #f1dba9 #f9ebc6 #fffae6');
const FLOTTE = rampe('#77675f #a5917f #cbb8a0 #e6d8c1 #fbf3e2');
const CORAIL = rampe('#a63d4a #dd5f58 #fb8c72 #ffb896 #ffe2c8');

/** Noix de coco tombée de l'arbre : trois points, et un toupet de fibres. */
function coconut() {
  const image = new Raster(16, 18);
  image.line(8, 3, 6, 0, CACAO[2]).line(8, 3, 8, 0, CACAO[3]).line(8, 3, 11, 1, CACAO[2]);
  plush(image, [ball(8, 10, 6.6, 6.6)], CACAO, { round: 5 });
  for (const [x, y, w] of [[4, 8, 2], [9, 5, 3], [5, 13, 3], [11, 11, 2]]) image.rect(x, y, w, 1, CACAO[1]);
  for (const [x, y] of [[6, 10], [10, 10], [8, 13]]) image.set(x, y, CACAO[0]);
  return contour(image);
}

// Le jeu du trésor : pelle, trous, fanions et trouvailles.

const FER = rampe('#5b6786 #8593b3 #b6c3da #dde6f1 #ffffff');

/** Pelle de plage, la lame en bas. */
function digShovel() {
  const image = new Raster(26, 52);
  image.blit(contour(plush(new Raster(26, 52), [limb([13, 9], [13, 20], [13, 34], [1.9, 1.9, 2.1])], BOIS, { round: 3 })));
  const grip = plush(new Raster(26, 52), [limb([7.5, 3.4], [13, 2.8], [18.5, 3.4], [2, 2, 2]), limb([7.5, 3.4], [8, 8], [13, 10.4], [1.7, 1.6, 1.7]), limb([18.5, 3.4], [18, 8], [13, 10.4], [1.7, 1.6, 1.7])], FRAMBOISE, { round: 3 });
  image.blit(contour(grip));
  const blade = new Raster(26, 52);
  blade.polygon([[6, 32], [20, 32], [20.6, 42], [13, 51], [5.4, 42]], (x, y) => FER[x < 8 ? 3 : x < 13 ? 2 : x < 18 ? 2 : 1]);
  blade.line(12, 34, 12, 45, FER[1]).line(13, 34, 13, 46, FER[3]).rect(6, 32, 14, 2, FER[3]);
  image.blit(contour(blade));
  return image;
}

/** Planche de surf vue de trois quarts : le nez pointu et relevé, une bande, la tranche, et l'aileron à l'arrière. */
function surfBoard() {
  const image = new Raster(58, 17);
  const rise = (x) => (x > 34 ? ((x - 34) / 21) ** 2 * 4 : x < 12 ? ((12 - x) / 12) ** 2 : 0);
  image.polygon([[9, 11], [15, 11], [10, 16], [7, 16]], '#7c2340');
  for (let x = 2; x < 56; x++) {
    const h = x < 12 ? 1.4 + Math.sqrt((x - 2) / 10) * 1.8 : x < 34 ? 3.2 : 3.2 * (1 - ((x - 34) / 22) ** 2) ** 0.8;
    const top = Math.round(9 - rise(x) - h);
    const bottom = Math.round(9 - rise(x) + h * 0.7);
    for (let y = top; y <= bottom; y++) {
      const isBand = (x > 13 && x < 17) || (x > 38 && x < 42);
      const isStripe = y === Math.round(9 - rise(x) - 0.4) && x > 5 && x < 52;
      image.set(x, y, isBand ? '#ffce5c' : isStripe ? '#fff4dc' : y === top ? '#ff9c86' : '#f06a5c');
    }
    image.set(x, bottom + 1, '#a03048');
  }
  return image.outline();
}

/** Bouchon de pêche : rouge dessus, crème dessous, une antenne. */
function fishFloat() {
  const image = new Raster(13, 19);
  image.ellipse(6.5, 11.5, 4.6, 5.4, (x, y, u, v) => (y < 11 ? (u + v < -0.7 ? '#ff9c86' : u > 0.45 ? '#c23a49' : '#e8584f') : y === 11 ? '#7c2340' : u > 0.4 ? '#d9b98a' : '#fff4dc'));
  image.rect(6, 2, 1, 5, '#ffd76a').rect(6, 1, 1, 1, '#e8584f');
  return image.outline();
}

/** Trou creusé : le sable remué fait un bourrelet autour. */
function digHole() {
  const image = new Raster(36, 22);
  const rim = new Raster(36, 22);
  plush(rim, [ball(9, 12, 7, 5), ball(18, 8.6, 9, 5), ball(27, 12, 7, 5), ball(13, 16.4, 8, 4), ball(23.4, 16.6, 8, 4)], [SABLE[0], SABLE[1], SABLE[2], SABLE[3], SABLE[4]], { round: 5 });
  image.blit(rim);
  image.ellipse(18, 12, 10.6, 5.2, '#a9774c').ellipse(18, 12.8, 9.4, 4.2, '#875a41').ellipse(18, 13.6, 7.4, 2.8, '#6b4338');
  return image;
}

/** Quatre fanions, du froid au brûlant : un flocon, un nuage de chaleur, une flamme, un brasier. */
function digFlags() {
  const colors = [CIEL, SOLEIL, ROUX, ['#8f1f3a', '#c42f45', '#e8484f', '#ff8379', '#ffd5cb']];
  const signs = [
    ['.w.w.', 'w.w.w', '.www.', 'w.w.w', '.w.w.'],
    ['.w..w', 'w..w.', '.w..w', 'w..w.', '.....'],
    ['..w..', '.ww..', '.www.', 'wwww.', '.ww..'],
    ['w.w.w', 'www.w', 'wwwww', 'wwwww', '.www.'],
  ];
  return sheet(22, 30, 4, 1, (image, column) => {
    const ramp = colors[column];
    const part = new Raster(22, 30);
    part.rect(4, 2, 2, 27, (x) => FLOTTE[x === 4 ? 4 : 1]).ellipse(5, 2, 1.6, 1.6, ramp[1]);
    part.fill(6, 3, 21, 17, (x, y) => x < 20 && y > 3.6 + Math.sin(x * 0.5) * 0.9 && y < 14.6 + Math.sin(x * 0.5) * 0.9 && !(x > 16 && Math.abs(y - 9 - Math.sin(x * 0.5) * 0.9) < (x - 16) * 1.1), (x, y) => ramp[x < 8 ? 1 : y < 6 ? 3 : 2]);
    stamp(part, 8, 7, signs[column], { w: column === 1 ? ramp[0] : '#ffffff' });
    image.blit(contour(part));
  });
}

/** Piquet qui tient la corde de la parcelle. */
function digPeg() {
  const image = new Raster(9, 17);
  image.rect(2, 3, 5, 13, (x) => BOIS[[4, 3, 3, 2, 1][x - 2]]).rect(2, 7, 5, 2, (x) => CREME[x > 4 ? 1 : 3]).ellipse(4.5, 3, 2.6, 1.6, BOIS[4]);
  return contour(image);
}

/** Petites trouvailles, dans l'ordre des noms que le jeu leur donne. */
const FINDS = [
  // Coquillage nacré
  (image) => {
    plush(image, [(x, y) => Math.max(ball(12, 12.6, 9, 8.4)(x, y), y - 18.4 + Math.abs(x - 12) * 0.35)], LILAS, { round: 8 });
    for (const spread of [-0.8, -0.4, 0, 0.4, 0.8]) image.line(12, 19, 12 + spread * 9, 5.4 + Math.abs(spread) * 3, LILAS[1]);
    image.rect(9, 18, 6, 2, LILAS[1]);
  },
  // Étoile dorée
  (image) => {
    const arms = Array.from({ length: 5 }, (_, i) => -Math.PI / 2 + (i / 5) * TAU).map((angle) => limb([12, 12.6], [12 + Math.cos(angle) * 5, 12.6 + Math.sin(angle) * 5], [12 + Math.cos(angle) * 9, 12.6 + Math.sin(angle) * 8.6], [4.4, 3, 1.2]));
    plush(image, arms, SOLEIL, { round: 5 });
    for (const [x, y] of [[12, 7], [16, 11], [8, 11], [10, 16], [14, 16]]) image.set(x, y, SOLEIL[4]);
  },
  // Perle dans son huître
  (image) => {
    plush(image, [ball(12, 8.6, 9.4, 5.6)], PIERRE, { round: 7 });
    image.ellipse(12, 9.6, 7.4, 3.6, LILAS[3]);
    plush(image, [(x, y) => Math.max(ball(12, 15.6, 9.6, 6)(x, y), 13.4 - y)], PIERRE, { round: 7 });
    image.rect(4, 13, 16, 1, PIERRE[4]);
    plush(image, [ball(12, 11.4, 3.8, 3.8)], ['#b9a8cf', '#e2d8ee', '#fbf6ff', '#ffffff', '#ffffff'], { round: 4 });
  },
  // Bague
  (image) => {
    image.ellipse(12, 15.4, 6.6, 6, MIEL[1]).ellipse(12, 15, 6.2, 5.6, MIEL[3]);
    const hole = new Raster(24, 24).ellipse(12, 15.6, 4, 3.7, '#ffffff');
    for (let y = 0; y < 24; y++) for (let x = 0; x < 24; x++) if (hole.opaque(x, y)) image.data[(y * 24 + x) * 4 + 3] = 0;
    image.polygon([[7, 5], [10, 2], [14, 2], [17, 5], [12, 11]], (x, y) => TURQUOISE[y < 5 ? (x < 11 ? 4 : 3) : x < 12 ? 2 : 1]);
  },
  // Pièce ancienne
  (image) => {
    image.ellipse(12, 12.6, 9, 9, MIEL[1]).ellipse(11.4, 12, 7.8, 7.8, MIEL[2]).ellipse(12, 12.6, 6, 6, MIEL[3]);
    stamp(image, 8, 9, ['..o..o..', '.oooooo.', 'oo.oo.oo', '.oooooo.', '..o..o..', '..oooo..'], { o: MIEL[0] });
  },
  // Bouteille à la mer
  (image) => {
    plush(image, [limb([7, 17], [11, 13], [14.6, 9.4], [5, 5, 3.4]), limb([14.6, 9.4], [17, 7], [19, 5], [2.4, 2, 2])], TURQUOISE, { round: 6 });
    image.polygon([[5, 16], [10, 10.6], [13.4, 13.6], [8, 19]], CREME[2]).line(7, 16, 11, 12, CREME[0]).line(8, 17, 12, 13, CREME[1]);
    image.rect(18, 2, 4, 4, (x, y) => BOIS[x + y < 23 ? 3 : 1]);
  },
  // Boussole
  (image) => {
    image.rect(10, 1, 4, 3, MIEL[2]);
    image.ellipse(12, 13, 9, 9, MIEL[1]).ellipse(11.6, 12.6, 8, 8, MIEL[3]).ellipse(12, 13, 6.2, 6.2, CREME[4]);
    image.polygon([[15.6, 8.4], [13.4, 14.4], [10.6, 11.6]], FRAMBOISE[2]).polygon([[8.4, 17.6], [13.4, 14.4], [10.6, 11.6]], FER[1]);
    image.set(12, 13, MIEL[0]);
  },
  // Clé
  (image) => {
    image.ellipse(8, 8, 5.6, 5.6, MIEL[2]).ellipse(7.6, 7.6, 4.6, 4.6, MIEL[3]);
    const hole = new Raster(24, 24).ellipse(8, 8, 2.4, 2.4, '#ffffff');
    for (let y = 0; y < 24; y++) for (let x = 0; x < 24; x++) if (hole.opaque(x, y)) image.data[(y * 24 + x) * 4 + 3] = 0;
    image.stroke([11.6, 11.6], [15, 15], [20, 20], 1.6, 1.6, MIEL[2]).line(12, 11, 20, 19, MIEL[4]);
    image.stroke([17, 18], [16, 19], [14.6, 20.4], 1.3, 1.3, MIEL[1]).stroke([20, 20.4], [19, 21.4], [17.6, 22.4], 1.3, 1.3, MIEL[1]);
  },
  // Couronne
  (image) => {
    image.polygon([[3, 7], [7.6, 12], [12, 3.6], [16.4, 12], [21, 7], [19, 20], [5, 20]], (x, y) => MIEL[y > 17 ? 1 : x < 9 ? 4 : x < 15 ? 3 : 2]);
    image.rect(5, 17, 14, 1, MIEL[4]);
    for (const [x, y, ramp] of [[3, 6, FRAMBOISE], [12, 3, TURQUOISE], [21, 6, FRAMBOISE]]) image.ellipse(x, y, 1.8, 1.8, ramp[2]).set(x - 1, y - 1, ramp[4]);
    image.ellipse(12, 15, 2, 2, FRAMBOISE[2]).set(11, 14, FRAMBOISE[4]);
  },
  // Rubis
  (image) => {
    image.polygon([[3, 9], [7.4, 4], [16.6, 4], [21, 9], [12, 21]], (x, y) => FRAMBOISE[y < 9 ? (x < 8 ? 3 : x < 16 ? 4 : 2) : x < 8.6 ? 3 : x < 15 ? 2 : 1]);
    image.line(3, 9, 20, 9, FRAMBOISE[1]).line(8, 9, 12, 20, FRAMBOISE[1]).line(15, 9, 12, 20, FRAMBOISE[0]).line(8, 9, 10, 4, FRAMBOISE[2]).line(15, 9, 13, 4, FRAMBOISE[2]);
  },
];
const digFinds = () => sheet(24, 24, FINDS.length, 1, (image, column) => {
  const part = new Raster(24, 24);
  FINDS[column](part);
  image.blit(contour(part));
});

/** Coffre fermé, puis entrouvert, puis béant sur son or. */
const digChest = () => sheet(56, 52, 3, 1, (image, column) => {
  const lift = [0, 5, 14][column];
  const wood = (x, y) => (y % 5 === 4 ? BOIS[1] : BOIS[x < 16 ? 3 : 2]);
  const iron = (x) => MIEL[x % 4 === 0 ? 3 : 2];
  const box = new Raster(56, 52);
  box.rect(8, 32, 40, 17, wood).rect(8, 47, 40, 2, BOIS[0]);
  for (const x of [8, 25, 43]) box.rect(x, 32, x === 25 ? 6 : 5, 17, (px) => iron(px - x));
  box.rect(8, 31, 40, 2, MIEL[3]);
  // Le couvercle bombé pivote vers l'arrière ; dessous, l'obscurité ou l'or.
  if (column > 0) {
    const inside = new Raster(56, 52);
    inside.rect(9, 32 - lift, 38, lift, BOIS[0]);
    if (column === 2) {
      plush(inside, [ball(18, 31, 8, 6), ball(29, 28.6, 9, 7), ball(39, 31, 7, 5)], MIEL, { round: 5 });
      for (const [x, y] of [[14, 28], [22, 26], [28, 24], [34, 26], [40, 28], [19, 30], [31, 29]]) inside.ellipse(x, y, 2.4, 1.8, MIEL[3]).set(x - 1, y - 1, MIEL[4]);
      inside.polygon([[24, 25], [27, 22], [30, 25], [27, 29]], TURQUOISE[2]).set(26, 24, TURQUOISE[4]).ellipse(37, 25.4, 2.4, 2.4, '#fbf6ff');
    }
    image.blit(contour(inside));
  }
  image.blit(contour(box));
  const lid = new Raster(56, 52);
  const top = 32 - lift;
  const height = column === 2 ? 9 : 14;
  lid.fill(6, top - height, 50, top + 1, (x, y) => ((x - 28) / 22) ** 4 + ((y - top) / height) ** 2 <= 1 && y <= top, (x, y) => ((x > 7 && x < 13) || (x > 24 && x < 31) || (x > 42 && x < 48) ? MIEL[y < top - height * 0.55 ? 4 : 2] : BOIS[y < top - height * 0.6 ? 4 : y < top - height * 0.25 ? 3 : 2]));
  lid.rect(6, top - 2, 44, 2, MIEL[3]);
  image.blit(contour(lid));
  if (column < 2) image.blit(contour(new Raster(56, 52).rect(24, 30 - Math.min(lift, 3), 8, 8, (x, y) => MIEL[y < 32 ? 4 : 2]).rect(27, 33, 2, 3, CACAO[0])));
});

/** L'hiver, il n'y a plus que de la neige pour bâtir : un bonhomme en bouée. */
function snowman() {
  const image = new Raster(50, 44);
  image.ellipse(25, 40, 17, 3.4, NEIGE[2]);
  image.stroke([13, 24], [9, 19], [6, 15], 1.3, 0.8, BOIS[1]).stroke([37, 24], [41, 20], [45, 18], 1.3, 0.8, BOIS[1]);
  image.blit(contour(plush(new Raster(50, 44), [ball(25, 31, 12.6, 10.4), ball(25, 14.6, 8.8, 8.4)], ['#9db4cf', NEIGE[2], NEIGE[1], NEIGE[0], '#ffffff'], { round: 8, melt: 1 })));
  // Bouée autour du ventre.
  const ring = new Raster(50, 44);
  ring.fill(10, 22, 40, 36, (x, y) => ((x - 25) / 14) ** 2 + ((y - 28) / 5) ** 2 <= 1 && !(((x - 25) / 11) ** 2 + ((y - 25.4) / 3) ** 2 <= 1), (x, y) => (Math.floor(x / 4) % 2 ? CORAIL[y > 29 ? 1 : 2] : CREME[y > 29 ? 2 : 4]));
  image.blit(contour(ring));
  for (const x of [22, 27]) image.rect(x, 12, 2, 2, CACAO[0]);
  image.polygon([[25, 15], [33, 16.6], [25, 18]], (x, y) => CORAIL[y < 17 ? 2 : 1]);
  return image;
}

/** Panier d'osier à fond rond, l'ouverture vue de trois quarts. */
function basket() {
  const image = new Raster(40, 26);
  image.polygon([[3, 8], [37, 8], [31, 24], [9, 24]], (x, y) => ((Math.floor(x / 3) + Math.floor(y / 3)) % 2 ? BOIS[3] : BOIS[2]));
  image.polygon([[28, 8], [37, 8], [31, 24], [26, 24]], (x, y) => ((Math.floor(x / 3) + Math.floor(y / 3)) % 2 ? BOIS[2] : BOIS[1]));
  image.ellipse(20, 8, 18, 5, BOIS[3]).ellipse(20, 8, 15.5, 3.4, BOIS[0]);
  return contour(image);
}

/** Pomme de pin, la tête en bas. */
function pinecone() {
  const image = new Raster(16, 18);
  image.fill(2, 2, 14, 17, (x, y) => Math.abs(x - 8) < 5.6 * Math.sin(Math.PI * clamp((y - 0.5) / 16.5, 0, 1) ** 0.8), (x, y) => {
    const row = Math.floor(y / 3);
    const scale = (x + (row % 2) * 2) % 4;
    return y % 3 === 2 ? ECORCE[0] : ECORCE[scale === 0 ? 1 : x < 8 ? 3 : 2];
  });
  image.rect(7, 0, 2, 3, ECORCE[1]);
  return contour(image);
}

/** Pièce du centre, frappée d'une patte. */
function coin() {
  const image = new Raster(16, 16);
  image.ellipse(8, 8, 6.6, 6.6, MIEL[1]).ellipse(7.6, 7.6, 5.6, 5.6, MIEL[2]).ellipse(8, 8, 4.4, 4.4, MIEL[3]);
  stamp(image, 5, 5, ['.o.o..', 'o.oo.o', '.oooo.', '.oooo.', '..oo..'], { o: MIEL[1] });
  return contour(image);
}

const FOIN = rampe('#a8672f #d8963a #f3c04f #ffdd7d #fff3b8');
const PIERRE = rampe('#7d6480 #a48a9c #c9b1b2 #e4d2c6 #fbeedd');

// ── 1.11 Objets et interface (16×16, dessinés pixel par pixel) ─────────────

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

const OBJETS = atlas(['berry', 'bell', 'hand', 'camera', 'flower'], `
................ ................ ................ ................ ................
......GG..G..... ...rrr.....rrr.. ........hhh..... ................ .....rrr........
...GG.gGGgG.GG.. ..rpprRrprRrrpr. ....hhh.hss.hhh. .....cccccC..... ....rprrr..ccc..
...GggggggggG... ..rrrRRrrRRrrrR. ....hssShssShsS. .rr..ctuutC.yyy. ....rryrR.cwccc.
..rpGggGGgGrpr.. ...RR.YyyyO.RR.. ....hssShssShsS. .cccccccccccccC. ....rrrrR.ccycC.
.rwprRrwprRrwpr. .....YYyyyyo.... ....hssShssShsS. .cwcccTTTTccccC. .....RRR..ccccC.
.rprrDrprrDrprR. ....YwYyyyyyo... ....hssShssShsS. .ccccTtuutTcccC. ......G....CCC..
.RrrRrrrRrrrrRR. ....YwYyyyyyo... .hh.hssShssShsS. .rrrTuwwuttTrrR. .vvv..G.....G...
..RrwprRrwprRr.. ....YwYyyyyyo... .hsshsssssssssS. .rrrTuwwuttTrrR. .lvvV.Gg....G.g.
..rDrprrDrprrD.. ....YwYyyyyyo... .hssssrrsrrssSS. .rrrTuuutttTrrR. .vyvV.Gg.g.GG.g.
..RrrrRrrrrRRR.. ...YYYyyyyyyoo.. .ShsssprrrrssSS. .rrrTtttttTTrrR. ..VV..Gg.g.G.gg.
...RrwprRrwpR... ..YYYyyyyyyyyoo. ..SssssrrrssssS. .ccccTtttTTcccC. ...G..GG.ggG.g..
...DRrprrRrrD... ..OoooooooooooO. ...SssssrssssS.. .cccccTTTTccccC. .g.GG.gG.gGGgG..
....DRrrRRRD.... .......oyO...... ....SssssssssS.. .CCCCCCCCCCCCCC. .gg.GGgGggGgG...
.....DDRRDD..... ........O....... .....uuuuuuuut.. ................ ..gGgGgGgGgGg...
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

/** Votre main vue de dos, prête à renvoyer la balle. */
function playHand() {
  const image = new Raster(44, 52);
  const cuff = (x, y) => y - 43;
  const fingers = [[13.5, 13], [20, 8.5], [26.6, 9.5], [32.6, 14.5]].map(([x, y], i) => limb([16 + i * 5, 30], [15 + i * 5.6, 20], [x, y], [4, 3.7, 3.2]));
  const thumb = limb([14, 36], [7, 32], [5.6, 24.6], [4.8, 3.9, 3.2]);
  plush(image, [thumb], PAUME, { round: 4 });
  [...fingers].reverse().forEach((finger) => plush(image, [finger], PAUME, { round: 4, hem: true }));
  plush(image, [ball(23.4, 33.4, 11.6, 10), limb([23, 34], [23.4, 40], [23.6, 45], [9, 8, 8])], PAUME, { round: 8 });
  plush(image, [limb([14, 47.4], [23.6, 48.6], [33.4, 47.4], [3.6, 3.8, 3.6])], dye(TURQUOISE, [cuff, TURQUOISE]), { round: 4 });
  // Les plis des doigts, et le petit cœur de l'outil Main.
  [[17.6, 25], [23, 23.6], [28.4, 24.6]].forEach(([x, y]) => image.line(x, y, x, y + 3, PAUME[1]));
  stamp(image, 20, 32, ['rr.rr', 'rprrR', 'rrrrR', '.rrR.', '..R..'], { r: FRAMBOISE[2], p: FRAMBOISE[4], R: FRAMBOISE[1] });
  return contour(image);
}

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

/** Buisson fleuri. */
function bush(ramp = FEUILLE, petals = [BONBON[3], '#fff3e0', LILAS[3]]) {
  const image = new Raster(38, 30);
  [[11, 17, 9.5], [27, 17, 9.5], [19, 13, 11], [19, 20, 9]].forEach(([x, y, radius], i) => leafMass(image, x, y, radius, i + 20, ramp));
  [[9, 12], [17, 6], [26, 11], [13, 20], [23, 19], [31, 17], [5, 18]].forEach(([x, y], i) =>
    stamp(image, x, y, ['.p.', 'pyp', '.p.'], { p: petals[i % petals.length], y: MIEL[2] }));
  return contour(image);
}

/** Icône de l'outil Décorer : une fleur en pot. */
function pottedFlower() {
  const image = new Raster(16, 16);
  image.rect(7, 6, 2, 5, HERBE[1]);
  stamp(image, 3, 7, ['gg....gg', '.gGggGg.'], { g: HERBE[2], G: HERBE[1] });
  stamp(image, 4, 1, ['..pp...', '.pPPpp.', 'pPyyPpp', 'pPyyPpp', '.pPPpp.', '..pp...'], { p: BONBON[2], P: BONBON[3], y: MIEL[2] });
  image.rect(4, 10, 8, 2, (px, py) => ROUX[py === 10 ? 3 : 2]);
  image.rect(5, 12, 6, 3, (px) => ROUX[px < 7 ? 2 : 1]);
  return contour(image);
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

/** Coquillage : conque dressée dans un peu de sable. */
function shell() {
  const image = new Raster(30, 28);
  image.ellipse(15, 24, 12, 2.6, (px, py) => FOIN[py < 24 ? 4 : 3]);
  const fan = (x, y) => Math.max(ball(15, 14, 12, 11)(x, y), y - 24 + Math.abs(x - 15) * 0.7);
  plush(image, [fan], BONBON, { round: 9 });
  for (const angle of [-1.02, -0.66, -0.32, 0, 0.32, 0.66, 1.02]) {
    const [dx, dy] = [Math.sin(angle), -Math.cos(angle)];
    for (let r = 4; r < 20; r += 0.5) {
      const [x, y] = [Math.round(14.5 + dx * r), Math.round(23 + dy * r)];
      if (image.opaque(x, y) && fan(x + 0.5, y + 0.5) < -0.5) image.set(x, y, BONBON[r > 11 ? 1 : 2]);
    }
  }
  plush(image, [ball(15, 22.6, 4.6, 2.2)], CREME, { round: 2 });
  return contour(image);
}

/** Brasero de pierre et son feu. */
function brazier() {
  const image = new Raster(28, 38);
  image.rect(12, 28, 4, 7, (px) => PIERRE[px === 12 ? 2 : 1]);
  image.rect(7, 34, 14, 3, (px, py) => PIERRE[py === 34 ? 3 : 1]);
  const flame = (x, y) => Math.min(ball(14, 17, 7, 7)(x, y), limb([14, 17], [9, 9], [13.4, 2.4], [6, 4, 0.8])(x, y), limb([17, 17], [21, 12], [19.6, 7.6], [4, 2.6, 0.6])(x, y));
  image.fill(4, 1, 24, 24, (x, y) => flame(x, y) < 0, (x, y) => (flame(x + 0.5, y - 5.5) < -0.6 ? MIEL[4] : flame(x + 0.5, y - 2.5) < -0.6 ? MIEL[3] : ROUX[2]));
  image.polygon([[3, 21], [25, 21], [20, 29], [8, 29]], (px, py) => PIERRE[py < 23 ? 3 : px > 18 ? 1 : 2]);
  image.rect(3, 20, 22, 2, (px, py) => PIERRE[py === 20 ? 4 : 2]);
  return contour(image);
}

/** Bouquet de cristaux. */
function crystal() {
  const image = new Raster(32, 38);
  const shard = (x, base, width, height, lean, ramp) => {
    const [half, top] = [width / 2, base - height];
    const at = (dx, y) => [x + dx + lean * ((base - y) / height), y];
    const [tip, left, right, middle] = [at(0, top), at(-half, top + half * 1.5), at(half, top + half * 1.5), at(-half * 0.1, top + half * 2)];
    image.polygon([tip, left, [x - half, base], [x - half * 0.1, base], middle], ramp[3]);
    image.polygon([tip, right, [x + half, base], [x - half * 0.1, base], middle], ramp[1]);
    image.polygon([tip, left, middle, right], ramp[4]);
    image.line(Math.round(left[0]) + 1, Math.round(left[1]) + 3, Math.round(x - half) + 1, base - 5, '#ffffff');
  };
  shard(8, 34, 8, 18, -4, LILAS);
  shard(24, 34, 8, 21, 4, LILAS);
  shard(16, 35, 12, 32, 0, CIEL);
  plush(image, [ball(7, 34, 5, 2.6), ball(25, 34.4, 5, 2.4), ball(16, 35, 6, 2.2)], PIERRE, { round: 2 });
  return contour(image);
}

/** Boule de cristal sur son coussin. */
function orb() {
  const image = new Raster(28, 32);
  plush(image, [(x, y) => Math.max(ball(14, 27, 11, 5)(x, y), y - 30.6)], PRUNE, { round: 5 });
  [[3, 28], [24, 28]].forEach(([x, y]) => image.rect(x, y, 2, 3, MIEL[2]));
  plush(image, [ball(14, 14, 10.4)], MAUVE, { round: 10 });
  stamp(image, 9, 9, ['....w....', '....w....', '...www...', '.wwwwwww.', '...www...', '..ww.ww..', '..w...w..'], { w: LILAS[4] });
  stamp(image, 7, 7, ['.WW', 'WW.', 'W..'], { W: '#ffffff' });
  image.rect(8, 23, 12, 2, (px, py) => MIEL[py === 23 ? 3 : 1]);
  return contour(image);
}

/** Moulin à vent de jardin. */
function pinwheel() {
  const image = new Raster(34, 46);
  image.rect(16, 16, 3, 28, (px) => BOIS[[3, 2, 1][px - 16]]);
  image.rect(13, 42, 9, 3, (px, py) => BOIS[py === 42 ? 3 : 1]);
  const [cx, cy] = [17, 17];
  [CIEL, FRAMBOISE, MIEL, HERBE].forEach((ramp, i) => {
    const turn = (x, y) => [[x, y], [-y, x], [-x, -y], [y, -x]][i];
    const at = (x, y) => turn(x, y).map((value, axis) => value + [cx, cy][axis] + 0.01);
    image.polygon([at(0, 0), at(0, -15), at(12, -12)], ramp[3]);
    image.polygon([at(0, 0), at(12, -12), at(7, -3)], ramp[1]);
  });
  image.ellipse(cx, cy, 2.4, 2.4, (px, py) => CREME[py < cy ? 4 : 2]);
  return contour(image);
}

/** Tournesol géant. */
function sunflower() {
  const image = new Raster(30, 48);
  image.rect(14, 22, 3, 25, (px) => HERBE[[2, 1, 0][px - 14]]);
  plush(image, [limb([15, 40], [8, 38], [4, 32], [1, 3.4, 0.6]), limb([15, 36], [22, 34], [26, 28], [1, 3.4, 0.6])], HERBE, { round: 3 });
  const petals = (count, radius, size, ramp, turn) => Array.from({ length: count }, (_, i) => (i / count) * TAU + turn).forEach((angle) =>
    plush(image, [ball(15 + Math.cos(angle) * radius, 14 + Math.sin(angle) * radius, size, size * 0.52, angle)], ramp, { round: 3, hem: true }));
  petals(10, 9, 4.6, ROUX, 0.3);
  petals(10, 8.6, 4.4, MIEL, 0);
  plush(image, [ball(15, 14, 6.2)], CACAO, { round: 5 });
  for (let y = 10; y < 19; y += 2) for (let x = 11 + (y % 4 ? 0 : 1); x < 20; x += 2) if (Math.hypot(x - 14.5, y - 13.5) < 4.6) image.set(x, y, ROUX[2]);
  return contour(image);
}

/** Ruche de paille sur son tabouret. */
function hive() {
  const image = new Raster(30, 38);
  for (const x of [6, 21]) image.rect(x, 30, 3, 7, (px) => BOIS[px === x ? 2 : 1]);
  image.rect(3, 28, 24, 3, (px, py) => BOIS[[4, 2, 1][py - 28]]);
  [[24.6, 10.4], [19.8, 10.6], [15, 9.6], [10.4, 7.6], [6.4, 4.8]].forEach(([y, rx]) => plush(image, [ball(15, y, rx, 3.4)], FOIN, { round: 4, hem: true }));
  image.ellipse(15, 23, 2.8, 2.8, CACAO[0]);
  [[24, 7], [3, 15]].forEach(([x, y]) => stamp(image, x, y, ['.ww.', 'yky.', 'ykyk'], { w: '#ffffff', y: MIEL[3], k: CACAO[0] }));
  return contour(image);
}

/** Gros coussin brodé d'un cœur. */
function cushion() {
  const image = new Raster(34, 24);
  plush(image, [ball(17, 13, 13.4, 8), ball(5.4, 7, 3.4, 3), ball(28.6, 7, 3.4, 3), ball(5, 19, 3.6, 3), ball(29, 19, 3.6, 3)], LILAS, { round: 8, melt: 5 });
  stamp(image, 12, 8, ['.pp...pp.', 'pPPp.pppp', 'pPppppppr', 'ppppppppr', '.pppppppr', '..pppppr.', '...pppr..', '....pr...'], { p: FRAMBOISE[2], P: FRAMBOISE[4], r: FRAMBOISE[1] });
  return contour(image);
}

/** Totem de bois à deux étages. */
function totem() {
  const image = new Raster(28, 50);
  image.rect(6, 27, 16, 21, (px) => BOIS[px < 9 ? 3 : px > 18 ? 1 : 2]);
  image.rect(5, 8, 18, 19, (px) => ECORCE[px < 8 ? 3 : px > 19 ? 1 : 2]);
  image.polygon([[5, 9], [3, 1], [11, 7]], ROUX[2]).polygon([[23, 9], [25, 1], [17, 7]], ROUX[1]);
  image.rect(4, 25, 20, 3, (px, py) => MIEL[py === 25 ? 3 : 1]);
  image.rect(5, 45, 18, 4, (px, py) => PIERRE[py < 47 ? 3 : 1]);
  const face = { k: CACAO[0], w: CREME[4], r: FRAMBOISE[2], t: TURQUOISE[3] };
  stamp(image, 7, 12, ['..kk....kk...', '.kwwk..kwwk..', '.kkkk..kkkk..', '.....tt......', '....tttt.....', '..t......t...', '.tk......kt..', '...kkkkkk....', '....kwwk.....'], face);
  stamp(image, 7, 31, ['.kk......kk..', 'kwwk....kwwk.', 'kkkk....kkkk.', '.....rr......', '..r......r...', '..rrrrrrrr...', '...rrrrrr....'], face);
  return contour(image);
}

/** Lampe-éclair montée sur un ressort de métal. */
function sparkLamp() {
  const image = new Raster(26, 44);
  image.rect(6, 38, 14, 5, (px, py) => PIERRE[py === 38 ? 4 : px > 16 ? 1 : 2]);
  for (let y = 27; y < 38; y += 3) image.rect(9, y, 8, 2, (px, py) => PIERRE[py === y ? 4 : 1]);
  const bolt = [[15, 1], [4, 16], [11, 16], [8, 28], [21, 11], [14, 11], [19, 1]];
  image.polygon(bolt, (px, py) => MIEL[px + py * 0.4 < 14 ? 4 : 3]);
  [[13, 4], [11, 7], [9, 10]].forEach(([x, y]) => image.rect(x, y, 2, 2, '#ffffff'));
  return contour(image);
}

// ── 1.12 Portraits des familles ────────────────────────────────────────────

const PEAUX = {
  clair: rampe('#d08573 #f0b092 #ffdcbd #ffebd6 #fff8ee'),
  rose: rampe('#c4706e #e99c8a #ffcab0 #ffdfcb #fff2e6'),
  dore: rampe('#a05c3e #cb8a5a #ebb883 #f7d0a0 #ffe9c6'),
  brun: rampe('#693a34 #915843 #ba7d59 #d49c74 #eec49c'),
  fonce: rampe('#40263a #60393c #865441 #a87152 #cc9976'),
};
const CHEVEUX = {
  noir: rampe('#241a36 #35274b #4b3a63 #6b5785 #9a86b0'),
  brun: rampe('#40232f #5f3636 #82503f #a8704f #d29c70'),
  chatain: rampe('#6b3a35 #935438 #bd7a42 #dda159 #f7cc85'),
  blond: rampe('#a8643a #d6953f #f5c353 #ffdf83 #fff4c4'),
  roux: rampe('#7d2f3a #b04a38 #dd7240 #f79c59 #ffc78a'),
  gris: rampe('#5f5a78 #8a86a0 #b4b1c2 #d6d4de #f6f5f8'),
  blanc: rampe('#8d8aa6 #bdbccd #e2e1e9 #f5f4f7 #ffffff'),
  lavande: rampe('#6a5596 #9079b8 #b9a4d8 #d9caee #f5eefd'),
};
const TISSUS = {
  kaki: rampe('#46553f #667a4f #8b9f62 #afc07e #d6dfa8'),
  jean: rampe('#33456f #4a6595 #6a8ab8 #92b0d3 #c4d9ec'),
  brique: rampe('#7a3040 #a8484a #cf6c5c #e99478 #fbc4a2'),
  bleu: rampe('#2c5a86 #3c80ae #5aa8cf #8acce4 #c6ecf5'),
  jaune: rampe('#b0683a #dc9940 #f7c757 #ffe08a #fff5c8'),
  vert: rampe('#27594f #357d62 #54a378 #85c896 #c0e8bd'),
  prune: rampe('#3e2350 #5d3573 #834f98 #ab78ba #d8b0de'),
  nuit: rampe('#1f1c38 #2e2b51 #444271 #666598 #9c9cc6'),
  bordeaux: rampe('#4c1830 #74253f #a03a52 #c96370 #eda09c'),
  ivoire: rampe('#b09a9a #d6c6bd #f2e8d8 #fcf6ea #ffffff'),
  rose: rampe('#a34a78 #d27199 #f29db5 #ffc5cd #ffe9e6'),
};
const TETE = { x: 24, y: 23 };

/** Buste d'une famille, en 48 × 48 : décor, dos des cheveux, épaules, visage, mèches puis accessoires. */
function portrait({ fond, peau, cheveux, coiffe, habit, tenue = 'pull', chapeau, lunettes, barbe, bijou, rides, sourire = 'doux' }) {
  const image = new Raster(48, 48);
  const [skin, hair, cloth] = [PEAUX[peau], CHEVEUX[cheveux], TISSUS[habit]];
  const { x: cx, y: cy } = TETE;
  const hairBack = [];
  const hairFront = [];
  const face = (x, y) => melted(ball(cx, cy, 11.4, 11.2)(x, y), ball(cx, cy + 4.4, 10.2, 8)(x, y), 3);
  // Le visage reste dégagé sous cette ligne : la frange s'y arrête net.
  const cut = (part, line) => (x, y) => Math.max(part(x, y), y - line(x));
  const cap = (line, grow = 0) => cut(ball(cx, cy - 1.5, 13.2 + grow, 13 + grow), line);
  const shapes = {
    court: () => hairFront.push(cap((x) => 17.4 - Math.sin((x - 11) * 0.42) * 2.4 + Math.abs(x - cx) * 0.22)),
    raie: () => hairFront.push(cap((x) => 13 + Math.abs(x - 17) * 0.36), ball(13, 18, 2.6, 5), ball(35.4, 18, 2.4, 5)),
    long: () => {
      hairBack.push(ball(cx, 22, 15, 15), limb([12, 20], [6, 32], [11, 43], [5, 6, 4]), limb([36, 20], [42, 32], [37, 43], [5, 6, 4]));
      hairFront.push(cap((x) => 13.6 + Math.abs(x - 20) * 0.42), limb([13, 16], [10.6, 24], [12, 32], [2.6, 2.6, 1.4]), limb([35, 16], [37.4, 24], [36, 32], [2.6, 2.6, 1.4]));
    },
    carre: () => {
      hairBack.push(ball(cx, 21, 15.4, 14.6), ball(12.6, 28, 5, 6.4), ball(35.4, 28, 5, 6.4));
      hairFront.push(cap((x) => 17.2 + Math.abs(x - cx) * 0.12), ball(12, 25, 2.4, 7), ball(36, 25, 2.4, 7));
    },
    boucles: () => {
      for (let i = 0; i < 13; i++) {
        const angle = Math.PI * (0.86 + (i / 12) * 1.28);
        hairBack.push(ball(cx + Math.cos(angle) * 13.4, cy - 3 + Math.sin(angle) * 12.4, 5.2));
      }
      for (let i = 0; i < 6; i++) hairFront.push(ball(14.6 + i * 3.8, 12.6 - Math.sin((i / 5) * Math.PI) * 2.6, 3.7));
    },
    pics: () => {
      hairFront.push(cap((x) => 14 + Math.abs(x - cx) * 0.2));
      [[13, 13, 7, 7], [17, 9, 13, 1.6], [23, 8, 22, 0.8], [29, 9, 32, 1.4], [34, 13, 41, 6.4]].forEach(([x0, y0, x1, y1]) => hairFront.push(limb([x0, y0], [(x0 + x1) / 2, (y0 + y1) / 2], [x1, y1], [4.6, 3, 0.8])));
      [[17, 15], [23, 16], [29, 15.4]].forEach(([x, y]) => hairFront.push(limb([x, 11], [x + 0.6, 13], [x - 1.4, y + 2.4], [3, 2.2, 0.6])));
    },
    chignon: () => {
      hairBack.push(ball(cx, 5.4, 7, 5.6));
      hairFront.push(cap((x) => 12.6 + Math.abs(x - 27) * 0.4), ball(12.6, 19, 2, 4.6), ball(35.4, 19, 2, 4.6));
    },
    nattes: () => {
      for (const side of [-1, 1]) for (const [dx, dy, radius] of [[13.6, 26, 3.6], [15.2, 31, 3.4], [15.4, 36, 3.1], [14.6, 40.6, 2.4]]) hairBack.push(ball(cx + side * dx, dy, radius));
      hairFront.push(cap((x) => 13 + Math.abs(x - cx) * 0.46), ball(12.6, 19, 2.2, 5), ball(35.4, 19, 2.2, 5));
    },
    couettes: () => {
      for (const side of [-1, 1]) hairBack.push(ball(cx + side * 16, 15, 5.4, 6.2), limb([cx + side * 17, 17], [cx + side * 21, 24], [cx + side * 17, 29], [4.4, 3.6, 1]));
      hairFront.push(cap((x) => 16.6 - Math.cos((x - cx) * 0.5) * 1.6 + Math.abs(x - cx) * 0.2));
    },
    chauve: () => hairFront.push(cut(ball(11.8, 22, 3, 5.4), () => 28), cut(ball(36.2, 22, 3, 5.4), () => 28)),
    savant: () => {
      for (const side of [-1, 1]) hairBack.push(ball(cx + side * 13, 17, 6), ball(cx + side * 15, 23, 5), ball(cx + side * 9, 11, 5.6));
      hairFront.push(ball(18, 11.6, 4), ball(24, 10.4, 4.4), ball(30, 11.6, 4));
    },
  };
  shapes[coiffe]();

  const [sky, hill, light] = fond;
  image.rect(0, 0, 48, 48, (x, y) => (y > 33 + Math.sin(x * 0.17 + 1) * 2.4 ? hill : (x - 34) ** 2 + (y - 10) ** 2 < 90 ? light : sky));
  // Le personnage se découpe d'un trait sur le décor.
  const figure = new Raster(48, 48);
  if (hairBack.length > 0) plush(figure, hairBack, shaded(hair).map((tone, i) => (i > 2 ? hair[2] : tone)), { round: 7, melt: 2.4 });
  plush(figure, [ball(cx, 34, 4.4, 5.4)], shaded(skin), { round: 4 });
  const body = [ball(cx, 51, 18, 13), ball(cx, 45, 12, 7)];
  plush(figure, body, cloth, { round: 9, melt: 5 });
  dress(figure, tenue, cloth, skin);
  plush(figure, [ball(12.4, 25, 2.9, 3.4)], skin, { round: 3 });
  plush(figure, [ball(35.6, 25, 2.9, 3.4)], skin, { round: 3 });
  plush(figure, [face], skin, { round: 9 });
  [[13.2, 24.6], [34, 24.6]].forEach(([x, y]) => figure.rect(Math.floor(x), Math.floor(y), 1, 2, skin[1]));

  // Regard, joues, nez et bouche.
  const iris = { noir: '#5b3a52', brun: '#7a4a3c', chatain: '#4f7a5a', blond: '#3f78b5', roux: '#3f8a6b', gris: '#5a6c9e', blanc: '#5a6c9e', lavande: '#7059b4' }[cheveux];
  for (const [x, flip] of [[16, false], [28, true]]) {
    if (sourire === 'rire') stamp(figure, x, 24, ['.kk.', 'k..k'], VISAGE);
    else stamp(figure, x, 22, ['kkkk', 'kwik', 'kiik', 'kiik', '.kk.'], { k: OEIL, w: '#ffffff', i: iris });
    stamp(figure, x, 19, [flip ? '.bbb' : 'bbb.'], { b: hair[0] });
    figure.rect(flip ? 32 : 13, 28, 3, 2, (px, py) => mix(figure.get(px, py), '#ff7f8c', 0.42));
  }
  if (rides) for (const x of [15, 31]) figure.set(x, 28, skin[1]).set(x + 1, 29, skin[1]);
  figure.rect(23, 27, 2, 1, skin[1]);
  if (barbe === 'moustache') plush(figure, [limb([24, 30], [19, 29.4], [16, 32], [1.8, 2, 0.7]), limb([24, 30], [29, 29.4], [32, 32], [1.8, 2, 0.7])], hair, { round: 2 });
  if (barbe === 'pleine') {
    plush(figure, [(x, y) => Math.max(melted(ball(cx, 31, 11.6, 6.8)(x, y), ball(cx, 34, 8, 5)(x, y), 2), 28.6 + Math.cos((x - cx) * 0.3) * 1.2 - y)], hair, { round: 5 });
    stamp(figure, 21, 31, ['mmmmmm', '.mllm.'], VISAGE);
  } else if (barbe === 'moustache') figure.rect(23, 33, 2, 1, '#a34a52');
  else if (sourire === 'doux') stamp(figure, 21, 30, ['m....m', '.mmmm.'], { m: '#a34a52' });
  else stamp(figure, 21, 30, ['mmmmmm', 'mwwwwm', '.mllm.'], VISAGE);

  if (hairFront.length > 0) {
    const locks = new Raster(48, 48);
    plush(locks, hairFront, hair, { round: 6, melt: 1.6 });
    // Ombre portée des mèches sur le front.
    for (let y = 47; y > 0; y--) for (let x = 0; x < 48; x++) if (locks.opaque(x, y - 1) && !locks.opaque(x, y) && face(x + 0.5, y + 0.5) < -0.5 && y < 23 && String(figure.get(x, y)) !== String(rgba(OEIL))) figure.set(x, y, skin[1]);
    figure.blit(locks);
  }
  adorn(figure, { chapeau, lunettes, bijou, cloth, hair });
  return image.blit(contour(figure));
}

/** Vêtement : ce qui distingue une salopette d'un smoking. */
function dress(image, tenue, cloth, skin) {
  const white = TISSUS.ivoire;
  const inside = (x, y) => image.opaque(x, y) && y > 36;
  const put = (x, y, color) => inside(x, y) && image.set(x, y, color);
  const area = (test, paint) => { for (let y = 36; y < 48; y++) for (let x = 0; x < 48; x++) if (test(x, y)) put(x, y, typeof paint === 'function' ? paint(x, y) : paint); };
  const vee = (depth, slope) => (x, y) => y < depth - Math.abs(x - 23.5) * slope;
  if (tenue === 'pull') area((x, y) => y > 37 && y < 41 && Math.abs(x - 23.5) < 8.5 - (y - 38), (x) => cloth[x % 2 ? 1 : 3]);
  if (tenue === 'chemise') {
    area(vee(43, 1), skin[2]);
    area((x, y) => Math.abs(y - (43 - Math.abs(x - 23.5))) < 2 && Math.abs(x - 23.5) < 8, cloth[4]);
    area((x, y) => x === 23 && y > 43, cloth[1]);
  }
  if (tenue === 'salopette') {
    area((x, y) => y > 42 && Math.abs(x - 23.5) < 9, (x, y) => TISSUS.jean[y === 43 ? 4 : 2]);
    area((x) => Math.abs(Math.abs(x - 23.5) - 9) < 2, TISSUS.jean[2]);
    for (const x of [14, 32]) image.rect(x, 43, 2, 2, MIEL[2]);
  }
  if (tenue === 'chale') {
    area((x, y) => y - 38 < Math.abs(x - 23.5) * 0.9 && y > 37, (x, y) => ((x + y) % 5 === 0 ? cloth[4] : cloth[3]));
    image.ellipse(24, 40.5, 2, 2, MIEL[3]);
  }
  if (tenue === 'capuche') {
    area((x, y) => y < 42 && Math.abs(x - 23.5) > 4 && Math.abs(x - 23.5) < 13, (x, y) => cloth[y < 39 ? 3 : 1]);
    for (const x of [19, 28]) image.rect(x, 41, 1, 5, white[3]);
  }
  if (tenue === 'costume' || tenue === 'smoking') {
    area(vee(49, 1.25), (x, y) => white[x < 23 ? 3 : 2 + (y % 2)]);
    area((x, y) => Math.abs(y - (49 - Math.abs(x - 23.5) * 1.25)) < 1.6, cloth[tenue === 'smoking' ? 3 : 1]);
    if (tenue === 'costume') image.rect(23, 38, 2, 10, (px, py) => FRAMBOISE[py < 40 ? 1 : (py + px) % 4 === 0 ? 3 : 2]);
    else stamp(image, 19, 38, ['r.....r.', 'rr.rr.rr', 'rrrRRrrr', 'rr.rr.rr', 'r.....r.'], { r: FRAMBOISE[1], R: FRAMBOISE[3] });
  }
  if (tenue === 'robe') {
    area(vee(43.5, 0.62), skin[2]);
    area((x, y) => Math.abs(y - (43.5 - Math.abs(x - 23.5) * 0.62)) < 0.8, cloth[4]);
  }
  if (tenue === 'fourrure') area((x, y) => y < 44 && y > 36 + Math.abs(x - 23.5) * 0.1, (x, y) => CREME[[3, 4, 2, 3, 1][(x * 3 + y * 7) % 5]]);
}

/** Chapeaux, lunettes et bijoux. */
function adorn(image, { chapeau, lunettes, bijou, cloth, hair }) {
  const lens = { k: '#4a3550', w: '#ffffff88' };
  if (lunettes === 'rondes') {
    for (const x of [15, 27]) stamp(image, x, 21, ['.kkkk.', 'k....k', 'k....k', 'k....k', 'k....k', '.kkkk.'], lens);
    image.rect(21, 23, 6, 1, lens.k);
  }
  if (lunettes === 'monocle') {
    stamp(image, 27, 21, ['.gggg.', 'g....g', 'g....g', 'g....g', 'g....g', '.gggg.'], { g: MIEL[2] });
    image.line(33, 27, 35, 36, MIEL[1]);
  }
  if (chapeau === 'paille') {
    plush(image, [ball(24, 8.4, 9.6, 7.6)], FOIN, { round: 5 });
    image.rect(14, 10, 20, 3, (px, py) => BRIQUE_RUBAN[py - 10]);
    plush(image, [ball(24, 13.6, 20, 3.8)], FOIN, { round: 3 });
    for (let x = 6; x < 43; x += 3) image.set(x, 13 + (x % 2), FOIN[1]);
  }
  if (chapeau === 'casquette') {
    plush(image, [(x, y) => Math.max(ball(24, 13, 13, 11)(x, y), y - 14)], cloth, { round: 7 });
    plush(image, [ball(20, 14.6, 13, 2.6)], cloth.slice(0, 1).concat(cloth.slice(0, 4)), { round: 2 });
    image.ellipse(24, 8.6, 3, 3, CREME[4]).ellipse(24, 8.6, 1.4, 1.4, FRAMBOISE[2]);
  }
  if (chapeau === 'foulard') {
    plush(image, [(x, y) => Math.max(ball(24, 15, 13.8, 13)(x, y), y - 15 - Math.abs(x - 24) * 0.22)], FRAMBOISE, { round: 7 });
    for (const [x, y] of [[17, 8], [24, 5], [31, 8], [20, 12], [28, 12], [13, 14], [35, 14]]) image.rect(x, y, 2, 2, CREME[4]);
  }
  if (chapeau === 'capeline') {
    plush(image, [ball(24, 8, 9.4, 7)], cloth, { round: 5 });
    plush(image, [ball(24, 13, 22, 4.4, -0.1)], cloth, { round: 3 });
    image.rect(15, 9, 18, 2, CREME[4]);
    [[33, 8], [36, 10], [33.4, 11.4]].forEach(([x, y]) => plush(image, [ball(x, y, 2.6)], BONBON, { round: 2 }));
  }
  if (chapeau === 'melon' || chapeau === 'haut') {
    const top = chapeau === 'haut' ? 0 : 5;
    image.rect(15, top, 18, 12 - top, (px) => TISSUS.nuit[px < 18 ? 3 : px > 29 ? 0 : px < 24 ? 2 : 1]);
    image.rect(15, 8, 18, 3, (px, py) => FRAMBOISE[py === 8 ? 3 : 1]);
    plush(image, [ball(24, 12, 15.6, 2.8)], TISSUS.nuit, { round: 2 });
  }
  if (chapeau === 'plume') {
    plush(image, [(x, y) => Math.max(ball(24, 12, 14.6, 9)(x, y), y - 13)], cloth, { round: 5 });
    image.rect(10, 11, 28, 2, MIEL[2]);
    plush(image, [limb([33, 11], [41, 9], [42, 0], [1.6, 3.2, 0.8])], TURQUOISE, { round: 2 });
  }
  if (chapeau === 'diademe') {
    for (const [x, height] of [[14, 2], [17, 3], [20, 4], [23, 6], [26, 4], [29, 3], [32, 2]]) image.rect(x, 10 - height, 2, height, MIEL[3]);
    image.rect(14, 10, 20, 2, (px, py) => MIEL[py === 10 ? 4 : 1]);
    image.rect(23, 6, 2, 2, FRAMBOISE[2]);
  }
  if (chapeau === 'noeud') {
    for (const side of [-1, 1]) plush(image, [ball(33 + side * 3.6, 9, 3.4, 2.8, side * 0.4)], FRAMBOISE, { round: 2 });
    image.rect(32, 8, 2, 2, FRAMBOISE[4]);
  }
  if (bijou === 'perles') for (let i = 0; i < 9; i++) image.ellipse(16 + i * 2, 38.5 + Math.sin((i / 8) * Math.PI) * 3.4, 1.1, 1.1, i % 2 ? CREME[4] : CREME[3]);
  if (bijou === 'boucles') for (const x of [11, 36]) image.rect(x, 29, 2, 3, (px, py) => MIEL[py === 29 ? 4 : 2]);
  if (bijou === 'medaille') {
    image.rect(33, 41, 3, 3, (px) => FRAMBOISE[px === 34 ? 4 : 2]);
    image.ellipse(34.5, 45.5, 2, 2, MIEL[3]);
  }
  if (bijou === 'fleur') plush(image, [ball(34, 12, 2.6), ball(37.4, 14.4, 2.6), ball(33.6, 15.8, 2.6)], BONBON, { round: 2 });
  if (bijou === 'mèche') image.rect(20, 5, 3, 5, hair[4]);
}

const BRIQUE_RUBAN = [TISSUS.brique[3], TISSUS.brique[2], TISSUS.brique[1]];
const PRES = ['#bfe3ea', '#a9cf8a', '#e4f5ee'];
const VILLE = ['#f6dcb4', '#e2b489', '#fff0cf'];
const SALON = ['#e3cbe2', '#b795c0', '#f5e6f2'];
const PALAIS = ['#8f7fb8', '#6b588f', '#c4b2dc'];

/** Six visages par train de vie : ajoutez-en autant que vous voulez au bout de chaque planche. */
const FAMILLES_PORTRAITS = {
  modest: [
    { fond: PRES, peau: 'dore', cheveux: 'chatain', coiffe: 'court', habit: 'brique', tenue: 'salopette', chapeau: 'paille', barbe: 'pleine' },
    { fond: PRES, peau: 'clair', cheveux: 'roux', coiffe: 'nattes', habit: 'vert', tenue: 'salopette', sourire: 'large' },
    { fond: PRES, peau: 'rose', cheveux: 'blanc', coiffe: 'chignon', habit: 'prune', tenue: 'chale', lunettes: 'rondes', rides: true },
    { fond: PRES, peau: 'brun', cheveux: 'noir', coiffe: 'court', habit: 'bleu', tenue: 'pull', chapeau: 'casquette', sourire: 'large' },
    { fond: PRES, peau: 'fonce', cheveux: 'noir', coiffe: 'boucles', habit: 'jaune', tenue: 'chemise', chapeau: 'foulard' },
    { fond: PRES, peau: 'clair', cheveux: 'gris', coiffe: 'chauve', habit: 'kaki', tenue: 'pull', barbe: 'moustache', rides: true, sourire: 'rire' },
  ],
  average: [
    { fond: VILLE, peau: 'rose', cheveux: 'brun', coiffe: 'raie', habit: 'bleu', tenue: 'chemise', lunettes: 'rondes' },
    { fond: VILLE, peau: 'dore', cheveux: 'noir', coiffe: 'carre', habit: 'brique', tenue: 'pull' },
    { fond: VILLE, peau: 'clair', cheveux: 'blond', coiffe: 'pics', habit: 'vert', tenue: 'capuche', sourire: 'large' },
    { fond: VILLE, peau: 'fonce', cheveux: 'noir', coiffe: 'boucles', habit: 'jaune', tenue: 'robe', bijou: 'boucles', sourire: 'large' },
    { fond: VILLE, peau: 'clair', cheveux: 'roux', coiffe: 'court', habit: 'jean', tenue: 'chemise', barbe: 'pleine' },
    { fond: VILLE, peau: 'brun', cheveux: 'brun', coiffe: 'couettes', habit: 'rose', tenue: 'pull', chapeau: 'noeud', sourire: 'rire' },
  ],
  wealthy: [
    { fond: SALON, peau: 'clair', cheveux: 'chatain', coiffe: 'chignon', habit: 'prune', tenue: 'robe', bijou: 'perles' },
    { fond: SALON, peau: 'brun', cheveux: 'noir', coiffe: 'raie', habit: 'nuit', tenue: 'costume' },
    { fond: SALON, peau: 'rose', cheveux: 'roux', coiffe: 'long', habit: 'vert', tenue: 'robe', chapeau: 'capeline', bijou: 'boucles' },
    { fond: SALON, peau: 'dore', cheveux: 'gris', coiffe: 'raie', habit: 'bordeaux', tenue: 'costume', barbe: 'moustache', rides: true },
    { fond: SALON, peau: 'fonce', cheveux: 'brun', coiffe: 'long', habit: 'rose', tenue: 'robe', bijou: 'fleur', sourire: 'large' },
    { fond: SALON, peau: 'clair', cheveux: 'blond', coiffe: 'raie', habit: 'bleu', tenue: 'costume', sourire: 'rire' },
  ],
  patron: [
    { fond: PALAIS, peau: 'rose', cheveux: 'gris', coiffe: 'raie', habit: 'nuit', tenue: 'smoking', chapeau: 'haut', barbe: 'moustache', lunettes: 'monocle' },
    { fond: PALAIS, peau: 'dore', cheveux: 'noir', coiffe: 'long', habit: 'bordeaux', tenue: 'robe', chapeau: 'diademe', bijou: 'perles' },
    { fond: PALAIS, peau: 'clair', cheveux: 'blanc', coiffe: 'savant', habit: 'nuit', tenue: 'smoking', barbe: 'moustache', bijou: 'medaille', rides: true },
    { fond: PALAIS, peau: 'fonce', cheveux: 'noir', coiffe: 'carre', habit: 'bordeaux', tenue: 'fourrure', chapeau: 'plume', bijou: 'boucles' },
    { fond: PALAIS, peau: 'brun', cheveux: 'noir', coiffe: 'court', habit: 'prune', tenue: 'smoking', barbe: 'pleine', bijou: 'medaille' },
    { fond: PALAIS, peau: 'rose', cheveux: 'lavande', coiffe: 'boucles', habit: 'nuit', tenue: 'fourrure', bijou: 'perles', lunettes: 'rondes', rides: true },
  ],
};

const familySheet = (list) => sheet(48, 48, list.length, 1, (frame, column) => frame.blit(portrait(list[column])));

// ── 1.13 Les saisons et le temps qu'il fait ────────────────────────────────

const CERISIER = nuance('#a8557c #d982a4 #f7b3c8 #ffd6df #fff4f4');
const ERABLE = nuance('#8a3a3c #c05a3c #e88a45 #f8b860 #ffe29a');
const NEIGE = ['#f8fcff', '#e3eef8', '#c3d6ea'];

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

// ── 1.14 Lieux des photos envoyées par les familles ────────────────────────
// 128 × 90 ; les vitres et le ciel sont transparents : le jeu y peint le temps qu'il fait.

const TRAIT = '#4a2a3c';
const [LARGEUR_PHOTO, HAUTEUR_PHOTO, PLINTHE] = [128, 90, 56];

/** Boîte cernée, éclairée par le haut. */
const boite = (r, x, y, w, h, ramp) => r.rect(x, y, w, h, TRAIT).rect(x + 1, y + 1, w - 2, h - 2, ramp[2]).rect(x + 1, y + 1, w - 2, 1, ramp[3]).rect(x + 1, y + h - 2, w - 2, 1, ramp[1]);

function percer(r, x, y, w, h) {
  for (let j = y; j < y + h; j++) r.data.fill(0, (j * r.width + x) * 4, (j * r.width + x + w) * 4);
}

/** Pièce vide : papier peint rayé, plinthe et parquet. */
function piece([mur, raie], bois = BOIS) {
  const r = new Raster(LARGEUR_PHOTO, HAUTEUR_PHOTO);
  r.rect(0, 0, LARGEUR_PHOTO, PLINTHE, mur);
  for (let x = 4; x < LARGEUR_PHOTO; x += 12) r.rect(x, 0, 5, PLINTHE, raie);
  r.rect(0, PLINTHE - 5, LARGEUR_PHOTO, 5, '#fff3dc').rect(0, PLINTHE - 5, LARGEUR_PHOTO, 1, bois[1]).rect(0, PLINTHE - 1, LARGEUR_PHOTO, 1, bois[0]);
  r.rect(0, PLINTHE, LARGEUR_PHOTO, HAUTEUR_PHOTO - PLINTHE, bois[2]);
  [0, 5, 12, 21, 32].forEach((y, i, rows) => {
    const top = PLINTHE + y;
    r.rect(0, top, LARGEUR_PHOTO, 1, bois[1]).rect(0, top + 1, LARGEUR_PHOTO, 1, bois[3]);
    for (let x = (i * 23) % 40; x < LARGEUR_PHOTO; x += 40) r.rect(x, top, 1, (rows[i + 1] ?? 40) - y, bois[1]);
  });
  // Ombre douce au pied du mur.
  return r.rect(0, PLINTHE, LARGEUR_PHOTO, 3, '#4a2a3c30');
}

function fenetre(r, x, y, w, h, rideau) {
  boite(r, x - 4, y - 4, w + 8, h + 8, CREME);
  r.rect(x - 1, y - 1, w + 2, h + 2, TRAIT);
  percer(r, x, y, w, h);
  r.rect(x + Math.floor(w / 2) - 1, y, 2, h, CREME[2]).rect(x, y + Math.floor(h / 2) - 1, w, 2, CREME[2]);
  boite(r, x - 7, y + h + 3, w + 14, 5, CREME);
  if (!rideau) return;
  for (const side of [-1, 1]) {
    const edge = side < 0 ? x - 8 : x + w + 8;
    const drape = new Raster(r.width, r.height);
    drape.polygon([[edge, y - 6], [edge + -side * 15, y - 6], [edge - side * 10, y + h * 0.55], [edge - side * 6, y + h * 0.62], [edge - side * 8, y + h + 8], [edge, y + h + 8]], (px) => rideau[(px % 4 === 0 ? 1 : px % 4 === 2 ? 3 : 2)]);
    drape.rect(side < 0 ? edge : edge - 8, y + h * 0.58, 8, 2, MIEL[2]);
    r.blit(drape.outline(TRAIT));
  }
  r.rect(x - 11, y - 8, w + 22, 2, BOIS[1]);
}

function tapis(r, cx, cy, rx, ry, ramp) {
  r.ellipse(cx, cy, rx, ry, TRAIT).ellipse(cx, cy, rx - 1, ry - 1, ramp[1]).ellipse(cx, cy, rx - 4, ry - 2, ramp[3]).ellipse(cx, cy, rx - 6, ry - 3, ramp[2]);
}

function cadre(r, x, y, w, h, peindre) {
  boite(r, x, y, w, h, MIEL);
  r.rect(x + 2, y + 2, w - 4, h - 4, TRAIT);
  if (peindre) peindre(x + 3, y + 3, w - 6, h - 6);
  else percer(r, x + 3, y + 3, w - 6, h - 6);
}

const mer = (r) => (x, y, w, h) => r.rect(x, y, w, h, CIEL[3]).rect(x, y + h * 0.55, w, h * 0.45, CIEL[1]).rect(x + 2, y + h * 0.7, 4, 1, CIEL[3]).ellipse(x + w * 0.7, y + h * 0.3, 2, 2, SOLEIL[2]);

function photoSalon() {
  const r = piece(['#f6dcb4', '#f1d1a2']);
  fenetre(r, 22, 12, 34, 28, FRAMBOISE);
  cadre(r, 88, 12, 24, 18, mer(r));
  // Lampadaire
  r.rect(118, 26, 2, 34, BOIS[0]).rect(113, 60, 12, 2, BOIS[0]);
  r.blit(new Raster(128, 90).polygon([[114, 14], [124, 14], [128, 27], [110, 27]], (x) => (x < 116 ? SOLEIL[1] : x < 121 ? SOLEIL[3] : SOLEIL[2])).outline(TRAIT));
  tapis(r, 64, 76, 46, 11, FRAMBOISE);
  return r;
}

function photoCouloir() {
  const r = piece(['#cfe3c8', '#c2dabb']);
  // Porte d'entrée
  boite(r, 6, 8, 30, 49, ROUX);
  for (const [x, y, w, h] of [[10, 13, 9, 16], [23, 13, 9, 16], [10, 34, 9, 18], [23, 34, 9, 18]]) r.rect(x, y, w, h, ROUX[1]).rect(x, y + h - 1, w, 1, ROUX[3]);
  r.rect(31, 31, 2, 3, SOLEIL[2]);
  // La grande photo du milieu est vide : le Pokémon y pose.
  cadre(r, 47, 6, 36, 36);
  cadre(r, 89, 10, 20, 16, mer(r));
  // Portemanteau
  r.rect(112, 30, 14, 2, BOIS[0]);
  r.blit(new Raster(128, 90).polygon([[114, 31], [122, 31], [125, 49], [112, 49]], (x) => (x < 116 ? CIEL[0] : CIEL[1])).outline(TRAIT));
  tapis(r, 66, 76, 54, 9, FEUILLE);
  return r;
}

function photoCuisine() {
  const r = piece(['#cdeaf0', '#bfe0e8'], CACAO.map((tone, i) => mix(tone, BOIS[i], 0.6)));
  // Carrelage
  for (let y = 32; y < 51; y += 6) for (let x = (y / 6) % 2 < 1 ? 0 : 4; x < 128; x += 8) r.rect(x, y, 7, 5, '#f4fbff');
  fenetre(r, 10, 8, 24, 18, SOLEIL);
  // Étagère à confitures
  boite(r, 50, 24, 48, 4, BOIS);
  [FRAMBOISE, MIEL, PRUNE, FRAMBOISE, FEUILLE].forEach((ramp, i) => {
    const x = 53 + i * 9;
    boite(r, x, 15, 7, 9, ramp);
    r.rect(x, 13, 7, 3, TRAIT).rect(x + 1, 13, 5, 2, CREME[2]);
  });
  // Horloge : l'heure du goûter
  r.ellipse(114, 17, 9, 9, TRAIT).ellipse(114, 17, 8, 8, MIEL[2]).ellipse(114, 17, 6, 6, CREME[4]).rect(113, 13, 1, 5, TRAIT).rect(113, 17, 5, 1, TRAIT);
  // Meuble bas
  boite(r, 0, 40, 40, 24, CREME);
  boite(r, -2, 37, 44, 5, BOIS);
  r.rect(19, 43, 1, 19, CREME[0]).rect(15, 50, 2, 4, MIEL[1]).rect(22, 50, 2, 4, MIEL[1]);
  return r;
}

function photoChambre() {
  const r = piece(['#d9d0f2', '#cec4ec']);
  fenetre(r, 18, 11, 30, 26, CIEL);
  r.blit(etoile(), 70, 12).blit(etoile(), 90, 20).blit(etoile(), 110, 9);
  tapis(r, 58, 77, 44, 9, LILAS);
  return r;
}

function etoile() {
  return new Raster(9, 9).polygon([[4.5, 0], [6, 3], [9, 3.5], [6.8, 5.6], [7.4, 9], [4.5, 7.2], [1.6, 9], [2.2, 5.6], [0, 3.5], [3, 3]], SOLEIL[2]);
}

/** Compartiment de train : tout le paysage défile derrière la vitre. */
function photoTrain() {
  const r = new Raster(128, 90).rect(0, 0, 128, 90, '#e9c99a').rect(0, 0, 128, 6, BOIS[1]).rect(0, 6, 128, 1, TRAIT);
  boite(r, 6, 10, 116, 46, CREME);
  r.rect(10, 14, 108, 38, TRAIT);
  percer(r, 11, 15, 106, 36);
  // Rideaux retenus, puis banquette
  for (const side of [0, 1]) {
    const x = side ? 108 : 11;
    r.rect(x, 15, 9, 36, FRAMBOISE[2]).rect(x + 2, 15, 1, 36, FRAMBOISE[1]).rect(x + 6, 15, 1, 36, FRAMBOISE[3]).rect(side ? x - 1 : x + 9, 15, 1, 36, TRAIT);
  }
  boite(r, -2, 60, 132, 14, FEUILLE);
  for (let x = 14; x < 128; x += 20) r.rect(x, 62, 1, 10, FEUILLE[1]).set(x + 10, 66, FEUILLE[1]);
  boite(r, -2, 72, 132, 12, FEUILLE);
  return r.rect(0, 84, 128, 6, CACAO[0]);
}

const canape = () => {
  const r = new Raster(66, 34);
  boite(r, 5, 0, 56, 22, CIEL);
  r.rect(32, 2, 1, 14, CIEL[1]);
  boite(r, 6, 15, 27, 9, CIEL);
  boite(r, 33, 15, 27, 9, CIEL);
  boite(r, 6, 23, 54, 7, CIEL);
  for (const x of [0, 56]) boite(r, x, 9, 10, 21, CIEL);
  return r.rect(3, 30, 4, 4, CACAO[1]).rect(59, 30, 4, 4, CACAO[1]);
};

const litDouble = () => {
  const r = new Raster(64, 40);
  boite(r, 54, 0, 10, 38, BOIS);
  boite(r, 0, 12, 8, 26, BOIS);
  boite(r, 6, 18, 50, 10, CREME);
  boite(r, 6, 22, 50, 14, PRUNE);
  for (let x = 12; x < 54; x += 9) for (let y = 26; y < 34; y += 5) r.rect(x + (y % 2) * 4, y, 2, 2, PRUNE[4]);
  boite(r, 40, 12, 15, 10, CREME);
  return r;
};

const commode = (isOpen) => {
  const r = new Raster(40, 38);
  boite(r, 2, 3, 36, 33, BOIS);
  boite(r, 0, 0, 40, 5, BOIS);
  [6, 16, 26].forEach((y, i) => {
    if (!isOpen) {
      boite(r, 5, y, 30, 9, BOIS);
      r.rect(18, y + 4, 4, 2, MIEL[2]);
      return;
    }
    // Tiroir tiré : le fond sombre, ce qui en déborde, puis sa façade, plus basse.
    r.rect(5, y, 30, 5, TRAIT);
    [FRAMBOISE, CIEL, SOLEIL].forEach((ramp, k) => r.ellipse(11 + k * 9, y + 3, 4, 3, ramp[(i + k) % 2 ? 2 : 3]));
    boite(r, 3 - i, y + 4, 34 + i * 2, 8, BOIS);
    r.rect(18, y + 7, 4, 2, MIEL[2]);
  });
  return r;
};

const tableFete = (isCake) => {
  const r = new Raster(62, 44);
  r.rect(6, 28, 4, 16, BOIS[1]).rect(52, 28, 4, 16, BOIS[1]);
  boite(r, 0, 20, 62, 6, CREME);
  boite(r, 1, 25, 60, 9, FRAMBOISE);
  for (let x = 4; x < 60; x += 8) r.rect(x, 26, 4, 7, CREME[2]);
  if (!isCake) return r;
  // La moitié du gâteau manque déjà.
  boite(r, 14, 17, 34, 4, GIVRE);
  boite(r, 18, 7, 16, 11, MIEL);
  r.rect(19, 7, 14, 4, BONBON[3]).rect(19, 13, 14, 2, FRAMBOISE[2]).set(20, 11, BONBON[3]).set(24, 11, BONBON[3]).set(29, 11, BONBON[3]);
  r.rect(33, 8, 1, 9, MIEL[3]).rect(23, 2, 2, 5, CIEL[2]).rect(23, 0, 2, 2, SOLEIL[3]);
  return r.set(38, 16, MIEL[2]).set(41, 15, MIEL[1]).set(44, 16, BONBON[2]);
};

const boiteLettres = () => {
  const r = new Raster(18, 30);
  r.rect(8, 14, 3, 16, BOIS[1]);
  boite(r, 1, 3, 16, 13, FRAMBOISE);
  return r.rect(4, 7, 10, 2, TRAIT).rect(6, 5, 7, 5, CREME[3]).rect(6, 5, 7, 1, CREME[1]).rect(15, 0, 2, 6, SOLEIL[1]);
};

const arrosoir = () => {
  const r = new Raster(26, 20);
  r.stroke([17, 7], [24, 2], [22, 15], 1.4, 1.4, CIEL[1]).stroke([8, 15], [3, 12], [2, 5], 1.6, 1.2, CIEL[1]).rect(0, 3, 5, 2, CIEL[1]);
  r.rect(7, 7, 12, 12, (x) => (x < 10 ? CIEL[3] : x < 16 ? CIEL[2] : CIEL[1])).rect(7, 11, 12, 1, CIEL[1]);
  return r.outline(TRAIT);
};

const aspirateur = () => {
  const r = new Raster(44, 40);
  r.stroke([14, 25], [22, 2], [36, 18], 1.6, 1.4, GIVRE[0]).stroke([36, 18], [38, 27], [39, 35], 1.2, 1.2, GIVRE[2]).rect(33, 35, 11, 3, PRUNE[1]);
  r.ellipse(13, 28, 12, 9, (x, y, u, v) => (v < -0.4 ? FRAMBOISE[3] : v < 0.4 ? FRAMBOISE[2] : FRAMBOISE[1]));
  r.ellipse(7, 36, 3, 3, CACAO[0]).ellipse(20, 36, 3, 3, CACAO[0]).ellipse(10, 26, 1.5, 2, CREME[4]).ellipse(18, 26, 1.5, 2, CREME[4]);
  return r.outline(TRAIT);
};

const chaussette = (ramp) => {
  const r = new Raster(16, 13);
  r.rect(3, 1, 6, 8, ramp[2]).ellipse(9, 9, 6, 3, ramp[2]).rect(3, 1, 6, 2, CREME[3]).rect(3, 5, 6, 1, ramp[4]).ellipse(13, 9, 2, 2, ramp[1]);
  return r.outline(TRAIT);
};

const doudou = () => {
  const r = new Raster(18, 20);
  r.ellipse(5, 4, 3, 3, MIEL[1]).ellipse(13, 4, 3, 3, MIEL[1]).ellipse(9, 14, 6, 5, MIEL[2]).ellipse(9, 7, 6, 5, MIEL[3]).ellipse(9, 14, 3, 3, MIEL[4]).ellipse(9, 9, 2, 1.5, CREME[4]);
  return r.set(6, 6, OEIL).set(11, 6, OEIL).set(8, 8, OEIL).set(9, 8, OEIL).outline(TRAIT);
};

const cle = () => new Raster(14, 9).ellipse(4, 4, 3.4, 3.4, SOLEIL[2]).ellipse(4, 4, 1.2, 1.2, TRAIT).rect(7, 3, 6, 2, SOLEIL[2]).rect(10, 5, 1, 2, SOLEIL[2]).rect(12, 5, 1, 2, SOLEIL[2]).outline(TRAIT);

const guirlande = () => {
  const r = new Raster(128, 20);
  const fall = (x) => Math.round(3 + 9 * (1 - ((x % 64) / 32 - 1) ** 2));
  for (let x = 0; x < 128; x++) r.set(x, fall(x), TRAIT);
  [FRAMBOISE, SOLEIL, CIEL, FEUILLE, PRUNE].forEach((ramp, i, all) => {
    for (let x = 6 + i * 12; x < 124; x += all.length * 12) r.polygon([[x - 4, fall(x)], [x + 4, fall(x)], [x, fall(x) + 8]], ramp[2]);
  });
  return r;
};

const coussin = () => {
  const r = new Raster(46, 16);
  r.ellipse(23, 9, 22, 6, (x, y, u, v) => (v < -0.3 ? LILAS[3] : v < 0.5 ? LILAS[2] : LILAS[1])).ellipse(23, 7, 15, 3, LILAS[4]);
  return r.outline(TRAIT);
};

const IMAGES = {
  'creatures/blob_vert/idle.png': [128, 32, () => blobSheet(BLOB_REPOS)],
  'creatures/blob_vert/walk.png': [192, 32, () => blobSheet(BLOB_SAUT)],
  'creatures/blob_vert/sleep.png': [128, 32, () => blobSheet(BLOB_DODO)],
  'creatures/blob_vert/happy.png': [192, 32, () => blobSheet(BLOB_JOIE)],
  'creatures/blob_vert/variant.png': [128, 32, () => blobSheet(BLOB_REPOS, { ramp: MIEL, sprig: FRAMBOISE })],
  'creatures/blob_vert/icon.png': [32, 32, blobIcon],
  'creatures/renard_pixel/idle.png': [160, 160, () => foxSheet(RENARD_REPOS, PELAGE_ROUX)],
  'creatures/renard_pixel/walk.png': [160, 160, () => foxSheet(RENARD_MARCHE, PELAGE_ROUX)],
  'creatures/renard_pixel/sleep.png': [80, 40, () => sheet(40, 40, 2, 1, foxCurled)],
  'creatures/renard_pixel/variant.png': [160, 160, () => foxSheet(RENARD_REPOS, PELAGE_GIVRE)],
  'creatures/renard_pixel/icon.png': [32, 32, foxIcon],
  'creatures/chouette_prune/idle.png': [144, 40, () => owlSheet(CHOUETTE_REPOS)],
  'creatures/chouette_prune/sleep.png': [72, 40, () => owlSheet(CHOUETTE_DODO)],
  'creatures/chouette_prune/happy.png': [144, 40, () => owlSheet(CHOUETTE_JOIE)],
  'creatures/chouette_prune/variant.png': [144, 40, () => owlSheet(CHOUETTE_REPOS, PLUMAGE_MENTHE)],
  'creatures/chouette_prune/icon.png': [32, 32, () => owlIcon(PLUMAGE_PRUNE)],
  'creatures/poussin_soleil/idle.png': [48, 96, () => chickSheet(POUSSIN_REPOS)],
  'creatures/poussin_soleil/walk.png': [96, 96, () => chickSheet(POUSSIN_MARCHE)],
  'creatures/lapin_nuage/idle.png': [48, 48, () => cloudBunny(COTON_BLANC)],
  'creatures/lapin_nuage/variant.png': [48, 48, () => cloudBunny(COTON_PECHE)],
  'creatures/lapin_nuage/icon.png': [32, 32, () => bunnyIcon(COTON_BLANC)],
  'creatures/axolotl_rose/idle.png': [56, 40, () => axolotl(PEAU_ROSE, POSES_AXOLOTL.idle)],
  'creatures/axolotl_rose/sleep.png': [56, 40, () => axolotl(PEAU_ROSE, POSES_AXOLOTL.sleep)],
  'creatures/axolotl_rose/happy.png': [56, 40, () => axolotl(PEAU_ROSE, POSES_AXOLOTL.happy)],
  'creatures/axolotl_rose/variant.png': [56, 40, () => axolotl(PEAU_LILAS, POSES_AXOLOTL.idle)],
  'creatures/axolotl_rose/icon.png': [32, 32, () => axolotlIcon(PEAU_ROSE)],
  'environment/vine_canopy.png': [136, 60, vineCanopy],
  'environment/vine_backdrop.png': [240, 172, () => vineBackdrop()],
  'environment/vine_underwood.png': [240, 172, vineUnderwood],
  'environment/vine_falls.png': [240, 172, vineFalls],
  'environment/vine_sunset.png': [480, 172, vineSunset],
  'environment/vine_web.png': [48, 48, vineWeb],
  'environment/vine_flower.png': [15, 15, vineFlower],
  'environment/vine_star.png': [21, 21, vineStar],
  'environment/souvenir_shell.png': [30, 28, shell],
  'environment/souvenir_brazier.png': [28, 38, brazier],
  'environment/souvenir_crystal.png': [32, 38, crystal],
  'environment/souvenir_orb.png': [28, 32, orb],
  'environment/souvenir_pinwheel.png': [34, 46, pinwheel],
  'environment/souvenir_sunflower.png': [30, 48, sunflower],
  'environment/souvenir_hive.png': [30, 38, hive],
  'environment/souvenir_cushion.png': [34, 24, cushion],
  'environment/souvenir_totem.png': [28, 50, totem],
  'environment/souvenir_spark.png': [26, 44, sparkLamp],
  // Saisons : le jeu prend l'image de la saison si elle existe, sinon celle de toute l'année.
  'environment/seasons/snowman.png': [50, 44, snowman],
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
  'items/food_berry.png': [16, 16, () => drawn(OBJETS.berry)],
  'items/basket.png': [40, 26, basket],
  'items/pinecone.png': [16, 18, pinecone],
  'items/coconut.png': [16, 18, coconut],
  'items/dig_shovel.png': [26, 52, digShovel],
  'items/dig_hole.png': [36, 22, digHole],
  'items/dig_flags.png': [88, 30, digFlags],
  'items/dig_peg.png': [9, 17, digPeg],
  'items/dig_finds.png': [24 * FINDS.length, 24, digFinds],
  'items/dig_chest.png': [168, 52, digChest],
  'items/surf_board.png': [58, 17, surfBoard],
  'items/fish_float.png': [13, 19, fishFloat],
  'items/toy_ball.png': [16, 16, () => beachBall()],
  'items/play_ball.png': [560, 40, growingBall],
  'items/play_hand.png': [44, 52, playHand],
  'items/play_net.png': [212, 40, playNet],
  'items/egg.png': [18, 22, egg],
  'items/tool_bell.png': [16, 16, () => drawn(OBJETS.bell)],
  'ui/emote_heart.png': [16, 16, () => sticker(EMOTES.heart, true)],
  'ui/emote_zzz.png': [16, 16, () => sticker(EMOTES.zzz)],
  'ui/emote_music.png': [16, 16, () => sticker(EMOTES.music)],
  'ui/emote_surprise.png': [16, 16, () => sticker(EMOTES.surprise, true)],
  'ui/families_modest.png': [288, 48, () => familySheet(FAMILLES_PORTRAITS.modest)],
  'ui/families_average.png': [288, 48, () => familySheet(FAMILLES_PORTRAITS.average)],
  'ui/families_wealthy.png': [288, 48, () => familySheet(FAMILLES_PORTRAITS.wealthy)],
  'ui/families_patron.png': [288, 48, () => familySheet(FAMILLES_PORTRAITS.patron)],
  'photos/salon.png': [128, 90, photoSalon],
  'photos/couloir.png': [128, 90, photoCouloir],
  'photos/cuisine.png': [128, 90, photoCuisine],
  'photos/chambre.png': [128, 90, photoChambre],
  'photos/train.png': [128, 90, photoTrain],
  'photos/canape.png': [66, 34, canape],
  'photos/lit.png': [64, 40, litDouble],
  'photos/commode.png': [40, 38, () => commode(false)],
  'photos/commode_ouverte.png': [40, 38, () => commode(true)],
  'photos/table.png': [62, 44, () => tableFete(false)],
  'photos/gateau.png': [62, 44, () => tableFete(true)],
  'photos/boite_lettres.png': [18, 30, boiteLettres],
  'photos/arrosoir.png': [26, 20, arrosoir],
  'photos/aspirateur.png': [44, 40, aspirateur],
  'photos/chaussette.png': [16, 13, () => chaussette(FRAMBOISE)],
  'photos/chaussette_bleue.png': [16, 13, () => chaussette(CIEL)],
  'photos/doudou.png': [18, 20, doudou],
  'photos/cle.png': [14, 9, cle],
  'photos/guirlande.png': [128, 20, guirlande],
  'photos/coussin.png': [46, 16, coussin],
  'ui/coin.png': [16, 16, coin],
  'ui/tool_hand.png': [16, 16, () => drawn(OBJETS.hand)],
  'ui/tool_decorate.png': [16, 16, pottedFlower],
  'ui/tool_camera.png': [16, 16, () => drawn(OBJETS.camera)],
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
  'audio/evolve.wav': () => {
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
for (const [path, build] of Object.entries(SOUNDS)) write(path, () => encodeWav(build()));

if (report.created + report.kept === 0) console.log(`Aucun chemin ne contient « ${options.only} ».`);
else console.log(`${report.created} fichier(s) créé(s), ${report.kept} déjà présent(s) et laissé(s) intact(s).`);
if (report.kept > 0) console.log('Pour tout régénérer, y compris vos images personnalisées : ajoutez --force.');
