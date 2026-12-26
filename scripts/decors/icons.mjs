import { Raster, lit, mix } from './kit.mjs';

const SIZE = 28;
const CREAM = ['#c99d6b', '#e6c792', '#f8e6c0', '#fff6e2'];
const PAPER = ['#d8c4b4', '#efe2d2', '#fffaf0', '#ffffff'];
const BERRY = ['#87203f', '#b62f52', '#dc4a6c', '#f57f95'];
const GOLD = ['#a8611c', '#d8912a', '#f7c044', '#ffe58c'];
const WOOD = ['#5f3423', '#86502f', '#ac6f40', '#cf9559'];
const LEAF = ['#2f6b39', '#4b9447', '#74bb56', '#a8dc73'];
const WATER = ['#2b6f96', '#3f9ac0', '#68c4dc', '#aae9ee'];
const STEEL = ['#57607f', '#7f8aa8', '#aab6cd', '#dfe7f1'];

/** Un rectangle en volume : arête claire en haut et à gauche, sombre en bas et à droite. */
function block(image, x, y, width, height, [dark, shade, face, light]) {
  image.rect(x, y, width, height, face).rect(x, y, width, 1, light).rect(x, y, 1, height, light);
  return image.rect(x + width - 1, y + 1, 1, height - 1, shade).rect(x, y + height - 1, width, 1, dark);
}

function heart(image, x, y, [dark, shade, face, light]) {
  ['.ff.ss.', 'flfffss', 'fffffss', '.ffffs.', '..ffs..', '...d...'].forEach((row, j) => [...row].forEach((key, i) => key !== '.' && image.set(x + i, y + j, { d: dark, s: shade, f: face, l: light }[key])));
  return image;
}

/** Carte dépliée en trois volets, un chemin en pointillés et un repère planté dessus. */
function map(image) {
  for (const [k, [from, slope]] of [[4, 1], [11, -1], [18, 1]].entries())
    for (let i = 0; i < 7; i++) {
      const top = 8 + (slope > 0 ? i * 0.4 : (6 - i) * 0.4);
      for (let y = 0; y < 15; y++) {
        const x = from + i;
        const inLake = (x - 7) ** 2 / 7 + (y - 10) ** 2 / 6 < 1;
        const tone = k === 1 ? 1 : 2;
        const edge = y === 0 || y === 14 || x === 4 || x === 24;
        image.set(x, top + y, edge ? CREAM[tone + (y === 14 ? -1 : 1)] : inLake ? WATER[tone] : LEAF[tone + (y === 1 ? 1 : 0)]);
      }
    }
  for (const [x, y] of [[8, 13], [10, 14], [12, 16], [14, 17], [16, 16], [18, 14]]) image.rect(x, y, 1, 1, CREAM[3]).rect(x, y + 1, 1, 1, CREAM[1]);
  image.ellipse(19, 14.5, 2.4, 1.1, LEAF[0]);
  image.polygon([[15.4, 8], [22.6, 8], [19, 15]], BERRY[1]).ellipse(19, 6.5, 4, 4, lit(BERRY)).ellipse(19, 6.5, 1.6, 1.6, PAPER[3]);
}

/** Lettre à demi sortie de son enveloppe, un cœur dessus. */
function letter(image) {
  block(image, 7, 4, 14, 14, PAPER);
  heart(image, 11, 6, BERRY);
  image.polygon([[4, 12], [14, 19], [24, 12], [24, 24], [4, 24]], CREAM[2]);
  image.polygon([[4, 24], [12, 17], [16, 17], [24, 24]], CREAM[1]);
  image.line(4, 12, 13, 18, CREAM[3]).line(23, 12, 14, 18, CREAM[0]).line(4, 23, 23, 23, CREAM[0]);
  image.ellipse(14, 19, 2.6, 2.6, lit(BERRY));
}

/** Une patte dans un grand cœur : on confie un ami. */
function adopted(image) {
  image.fill(3, 3, 26, 26, (x, y) => Math.hypot(x - 9, y - 9.6) < 5.7 || Math.hypot(x - 19, y - 9.6) < 5.7 || (y > 9.6 && Math.abs(x - 14) < 10.6 - (y - 9.6) * 0.72), (x, y) => BERRY[x + y < 17 ? 3 : x + y < 31 ? 2 : 1]);
  image.ellipse(14, 15.6, 3.6, 2.9, PAPER[2]).ellipse(9.6, 12, 1.4, 1.8, PAPER[2]).ellipse(12.6, 9.8, 1.4, 1.8, PAPER[3]).ellipse(15.9, 9.8, 1.4, 1.8, PAPER[2]).ellipse(18.6, 12, 1.4, 1.8, PAPER[2]);
}

/** Une flèche qui fait le tour. */
function around(image) {
  image.fill(3, 3, 26, 26, (x, y) => {
    const [d, a] = [Math.hypot(x - 14, y - 14.5), Math.atan2(y - 14.5, x - 14)];
    return d > 5.6 && d < 10 && !(a > -0.75 && a < 0.35);
  }, (x, y) => LEAF[x + y < 20 ? 3 : x + y < 32 ? 2 : 1]);
  image.polygon([[15.4, 9.6], [25.6, 13], [25.6, 2.6]], (x, y) => LEAF[x + y < 27 ? 3 : 2]);
}

function ball(image) {
  image.ellipse(14, 14, 10, 10, (x, y, u, v) => lit(v < 0 ? BERRY : PAPER, { offset: v < 0 ? 0.1 : 0.05 })(x, y, u, v));
  image.ellipse(9.5, 8.5, 1.7, 1.3, '#ffd0d6');
  image.rect(4, 13, 20, 2, '#3b2742').ellipse(14, 14, 3.6, 3.6, '#3b2742').ellipse(14, 14, 2.3, 2.3, lit(PAPER));
}

/** Deux tirages l'un sur l'autre : un paysage au coucher du soleil. */
function photos(image) {
  image.polygon([[5, 8], [16, 4], [21, 17], [10, 21]], PAPER[1]).polygon([[7, 9], [15, 6], [18, 14], [10, 17]], WATER[1]);
  block(image, 8, 8, 16, 17, PAPER);
  image.rect(10, 10, 12, 10, WATER[2]).rect(10, 10, 12, 3, WATER[3]).ellipse(18, 13, 2, 2, GOLD[2]);
  image.ellipse(12, 20, 5, 4, (x, y) => (y < 20 ? LEAF[2] : null)).ellipse(20, 20.5, 4, 3.4, (x, y) => (y < 20 ? LEAF[1] : null));
  image.rect(10, 10, 12, 1, WATER[1]);
}

function gear(image) {
  const teeth = (cx, cy, r, grow) => {
    for (let k = 0; k < 8; k++) {
      const angle = (k * Math.PI) / 4 + Math.PI / 8;
      const [c, s] = [Math.cos(angle), Math.sin(angle)];
      const corner = (along, side) => [cx + c * along - s * side, cy + s * along + c * side];
      image.polygon([corner(r - 3, -2.4), corner(r + 2.6, -1.8), corner(r + 2.6, 1.8), corner(r - 3, 2.4)], (x, y) => grow ?? (x + y < 26 ? STEEL[3] : x + y < 31 ? STEEL[2] : STEEL[1]));
    }
  };
  teeth(14, 15, 8, STEEL[0]);
  image.ellipse(14, 15, 8, 8, STEEL[0]);
  teeth(14, 13, 8);
  image.ellipse(14, 13, 8, 8, lit(STEEL)).ellipse(14, 13, 5, 5, STEEL[1]).ellipse(14, 13, 3.6, 3.6, STEEL[0]).ellipse(14, 13.6, 2.6, 2.4, '#3b2742');
}

function trophy(image) {
  image.fill(3, 4, 25, 14, (x, y) => ((x - 14) / 10.5) ** 2 + ((y - 9) / 5) ** 2 < 1 && ((x - 14) / 8.6) ** 2 + ((y - 9) / 2.6) ** 2 > 1, (x) => GOLD[x < 14 ? 2 : 1]);
  image.fill(7, 4, 21, 17, (x, y) => y > 4 && Math.abs(x - 14) < 7 * Math.sqrt(Math.max(0, 1 - ((y - 4) / 13) ** 2)), (x) => GOLD[x < 9 ? 2 : x < 12 ? 3 : x < 17 ? 2 : x < 19 ? 1 : 0]);
  image.rect(7, 4, 14, 1, GOLD[3]).rect(8, 5, 12, 1, GOLD[0]);
  image.rect(13, 16, 3, 4, GOLD[1]).rect(13, 16, 1, 4, GOLD[3]);
  block(image, 8, 20, 12, 4, WOOD);
  heart(image, 11, 8, BERRY);
}

/** Sac de la boutique. */
function bag(image) {
  image.ellipse(14, 9, 5.4, 6, WOOD[1]).ellipse(14, 9.5, 3.4, 4.5, '#5f3423');
  image.polygon([[5, 9], [23, 9], [24, 25], [4, 25]], (x) => BERRY[x < 7 ? 3 : x < 20 ? 2 : 1]);
  image.rect(4, 23, 20, 1, BERRY[1]).rect(4, 24, 20, 1, BERRY[0]).rect(5, 9, 18, 2, BERRY[3]);
  image.rect(9, 9, 1, 4, WOOD[0]).rect(18, 9, 1, 4, WOOD[0]);
  heart(image, 11, 14, [CREAM[0], CREAM[1], PAPER[2], PAPER[3]]);
}

/** Chapiteau rayé. */
function tent(image) {
  image.rect(6, 13, 16, 11, (x) => (Math.floor((x - 6) / 3) % 2 ? mix(PAPER[1], '#c99d6b', x > 17 ? 0.35 : 0) : x > 17 ? BERRY[1] : BERRY[2]));
  image.polygon([[14, 14], [17.5, 24], [10.5, 24]], '#4a2436').rect(6, 23, 16, 1, '#6b2b3d');
  image.polygon([[14, 4], [25, 13], [3, 13]], (x, y) => (Math.abs(x - 13.5) < (y - 3) * 0.32 ? PAPER[2] : Math.abs(x - 13.5) < (y - 3) * 0.85 ? BERRY[x < 14 ? 3 : 1] : PAPER[x < 14 ? 2 : 1]));
  for (let x = 3; x < 25; x++) image.rect(x, 13, 1, x % 4 < 2 ? 3 : 2, Math.floor((x - 3) / 4) % 2 ? PAPER[1] : BERRY[1]);
  image.rect(14, 1, 1, 4, WOOD[0]).polygon([[15, 1], [20, 2.6], [15, 4]], GOLD[2]);
}

/** Petite maison vue de trois quarts : le chemin du retour. */
function cottage(image) {
  image.polygon([[5, 13], [15, 13], [15, 25], [5, 25]], CREAM[2]).polygon([[15, 13], [23, 12], [23, 23], [15, 25]], CREAM[1]);
  image.polygon([[10, 5], [15.5, 14], [4, 14]], CREAM[2]);
  image.polygon([[10, 3], [19, 3], [25, 13], [16, 14]], (x, y) => BERRY[y < 5 ? 3 : (x + y * 2) % 5 === 0 || y % 4 === 0 ? 1 : 2]);
  image.line(10, 4, 3, 14, BERRY[1]).line(10, 3, 3, 13, BERRY[2]).line(10, 4, 16, 14, BERRY[0]);
  image.rect(19, 2, 3, 5, WOOD[1]).rect(19, 1, 3, 1, WOOD[3]);
  image.rect(8, 17, 4, 8, WOOD[1]).rect(8, 17, 1, 8, WOOD[2]).set(11, 21, GOLD[3]);
  image.rect(18, 16, 3, 4, GOLD[2]).rect(18, 16, 3, 1, GOLD[3]).rect(5, 24, 10, 1, CREAM[0]);
}

function hammer(image) {
  image.polygon([[17, 11], [20, 14], [8, 26], [4, 23]], (x, y) => WOOD[x + y < 28 ? 3 : x + y < 30 ? 2 : 1]);
  image.polygon([[9, 7], [14, 2], [25, 12], [20, 18]], (x, y) => STEEL[x - y < -1 ? 3 : x - y < 4 ? 2 : 1]);
  image.polygon([[20, 18], [25, 12], [26, 14], [21, 20]], STEEL[0]);
}

function roller(image) {
  image.line(23, 7, 25, 7, STEEL[1]).line(25, 7, 25, 14, STEEL[1]).line(25, 14, 14, 14, STEEL[1]).rect(13, 14, 2, 3, STEEL[1]);
  block(image, 12, 17, 4, 9, WOOD);
  image.fill(4, 4, 23, 12, () => true, (x, y) => WATER[y < 6 ? 3 : y < 9 ? 2 : y < 11 ? 1 : 0]).rect(4, 4, 2, 9, WATER[3]).rect(22, 4, 2, 9, WATER[0]);
  image.rect(6, 13, 2, 3, WATER[1]).rect(9, 13, 1, 2, WATER[1]);
}

function lock(image) {
  image.fill(7, 4, 21, 13, (x, y) => ((x - 14) / 6.5) ** 2 + ((y - 10.5) / 7) ** 2 < 1 && ((x - 14) / 3.8) ** 2 + ((y - 10.5) / 4.4) ** 2 > 1, (x) => STEEL[x < 11 ? 3 : x < 19 ? 2 : 1]);
  block(image, 6, 12, 16, 12, GOLD);
  image.ellipse(14, 17, 2, 2, GOLD[0]).rect(13, 17, 2, 4, GOLD[0]);
}

/** Médaille du niveau : une étoile bombée, le chiffre s'écrit dessus. */
function star(image) {
  const points = (r, grow) => Array.from({ length: 10 }, (_, k) => {
    const [angle, reach] = [(k * Math.PI) / 5 - Math.PI / 2, k % 2 ? r * 0.62 : r];
    return [14 + Math.cos(angle) * reach, 15 + grow + Math.sin(angle) * reach];
  });
  image.polygon(points(12.4, 0.6), GOLD[0]).polygon(points(12.2, -0.6), (x, y) => GOLD[x + y < 22 ? 3 : x + y < 36 ? 2 : 1]);
}

/** Panier où l'on range. */
function crate(image) {
  image.ellipse(14, 12, 10, 4, WOOD[0]);
  image.polygon([[4, 12], [24, 12], [21, 25], [7, 25]], (x, y) => WOOD[(x >> 1) % 2 === (y >> 1) % 2 ? 3 : x < 17 ? 2 : 1]);
  image.fill(3, 10, 25, 14, (x, y) => y > 11 && y < 14, (x) => WOOD[x < 14 ? 3 : 2]).rect(7, 24, 14, 1, WOOD[0]);
  image.rect(13, 2, 3, 6, LEAF[2]).polygon([[9, 6], [20, 6], [14.5, 12]], LEAF[2]).rect(13, 2, 1, 6, LEAF[3]);
}

/** Faucille. */
function sickle(image) {
  image.fill(3, 2, 25, 22, (x, y) => Math.hypot(x - 13, y - 12) < 9.6 && Math.hypot(x - 11, y - 14) > 8 && y < 18, (x, y) => STEEL[Math.hypot(x - 13, y - 12) > 8.4 ? 3 : x < 15 ? 2 : 1]);
  image.stroke([19, 16], [17, 20], [11, 25], 2.1, 2.1, (x, y) => WOOD[x + y < 35 ? 3 : 2]);
  for (const [x, h] of [[4, 5], [6, 8], [8, 6]]) image.rect(x, 25 - h, 1, h, LEAF[x === 6 ? 3 : 1]).rect(x + 1, 26 - h, 1, h - 1, LEAF[2]);
}

/** Sachet de graines. */
function seeds(image) {
  image.polygon([[6, 7], [22, 7], [23, 25], [5, 25]], (x) => CREAM[x < 8 ? 3 : x < 20 ? 2 : 1]);
  image.rect(6, 4, 16, 4, LEAF[2]).rect(6, 4, 16, 1, LEAF[3]).rect(6, 7, 16, 1, LEAF[0]).rect(5, 24, 18, 1, CREAM[0]);
  image.stroke([14, 22], [13, 18], [14, 14], 0.9, 0.9, LEAF[1]).ellipse(11, 13.5, 2.8, 1.9, LEAF[2]).ellipse(17, 12.5, 3, 2, LEAF[1]).ellipse(10.5, 13, 1.3, 0.8, LEAF[3]);
  for (const [x, y] of [[9, 20], [18, 19], [19, 22]]) image.rect(x, y, 2, 1, WOOD[1]);
}

/** Fleur en pot : poser une décoration. */
function pot(image) {
  image.polygon([[8, 17], [20, 17], [18, 26], [10, 26]], (x) => ['#a8482c', '#d06a3e', '#ec9159'][x < 11 ? 2 : x < 16 ? 1 : 0]).rect(7, 15, 14, 3, '#e27d4a').rect(7, 15, 14, 1, '#ffb27c');
  image.rect(13, 9, 2, 6, LEAF[1]).ellipse(10, 13, 2.6, 1.6, LEAF[2]).ellipse(18, 13, 2.6, 1.6, LEAF[1]);
  for (let k = 0; k < 5; k++) image.ellipse(14 + Math.cos(k * 1.257 - 1.57) * 4, 7 + Math.sin(k * 1.257 - 1.57) * 4, 2.6, 2.6, lit(BERRY));
  image.ellipse(14, 7, 2, 2, GOLD[2]);
}

/** Icône du menu : son contour sombre, puis un liseré clair qui la détache de n'importe quel décor. */
const icon = (draw) => () => {
  const image = new Raster(SIZE, SIZE);
  draw(image);
  return image.outline('#4a2436').outline('#fffaf0');
};

export const ICONS = Object.fromEntries(Object.entries({ explore: map, adoptions: adopted, mail: letter, pokemon: ball, photos, settings: gear, feats: trophy, shop: bag, stands: tent, home: cottage, grow: hammer, walls: roller, locked: lock, level: star, place: pot, turn: around, tidy: crate, mow: sickle, sow: seeds }).map(([name, draw]) => [`ui/menu_${name}.png`, [SIZE, SIZE, icon(draw)]]));
