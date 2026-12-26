/**
 * Dessine les plaques de l'interface (src/styles/plates/) : panneaux, cartes, boutons, bulles.
 * Chacune est une image à neuf morceaux, que src/styles/plates.css étire avec `border-image`.
 *   node scripts/draw-plates.mjs
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { Raster, encodePng } from './decors/kit.mjs';

const OUTPUT = 'src/styles/plates/';
/** Chaque point du dessin occupe un carré de quatre pixels : il reste net sur un écran dense. */
const SCALE = 4;

/** `corner` : taille d'un coin, en points ; `layers` : du dessous vers le dessus, des rectangles arrondis en retrait. */
function plate(corner, layers) {
  const side = corner * 2 + 4;
  const image = new Raster(side, side);
  for (const { inset = 0, bottom = inset, radius, color, lines = {} } of layers) {
    const [from, to, floor] = [inset, side - inset, side - bottom];
    const isInside = (x, y) => {
      const nearest = (value, end) => Math.max(from + radius, Math.min(end - radius, value));
      return y < floor && Math.hypot(x - nearest(x, to), y - nearest(y, floor)) <= radius;
    };
    image.fill(from, from, to - 1, floor - 1, isInside, (x, y) => lines[y - from] ?? color);
  }
  const large = new Raster(side * SCALE, side * SCALE);
  for (let y = 0; y < large.height; y++) for (let x = 0; x < large.width; x++) large.set(x, y, image.get(Math.floor(x / SCALE), Math.floor(y / SCALE)));
  return large;
}

const OUTLINE = '#4a2436';
/** Bouton bombé : contour, tranche en bas, face, reflet en haut. */
const raised = (edge, [shade, face, shine], outline = OUTLINE) => plate(6, [
  { radius: 5, color: outline },
  { inset: 1, radius: 4, color: edge },
  { inset: 1, bottom: 3, radius: 4, color: shade },
  { inset: 1, bottom: 4, radius: 4, color: face, lines: { 0: shine } },
]);
/** Carte posée sur le papier : liseré fin, tranche discrète. */
const card = (rim, edge, face, shine) => plate(6, [
  { radius: 5, color: edge },
  { bottom: 1, radius: 5, color: rim },
  { inset: 1, bottom: 2, radius: 4, color: face, lines: { 0: shine } },
]);
/** Creux : ombre en haut. */
const sunken = (rim, shade, face) => plate(6, [{ radius: 5, color: rim }, { inset: 1, radius: 4, color: face, lines: { 0: shade, 1: shade } }]);

const PLATES = {
  panel: plate(10, [
    { radius: 9, color: OUTLINE },
    { inset: 1, radius: 8, color: '#8a5236' },
    { inset: 1, bottom: 2, radius: 8, color: '#c98a55', lines: { 0: '#eebd84' } },
    { inset: 4, radius: 5, color: '#8a5236' },
    { inset: 5, radius: 4, color: '#fff5df' },
  ]),
  card: card('#ead3a6', '#d9ba84', '#fffdf6', '#ffffff'),
  chosen: card('#d8912a', '#a8611c', '#ffefb5', '#fffbe4'),
  dim: card('#e6d0a4', '#dcc293', '#f6e8c8', '#f6e8c8'),
  well: sunken('#e0c594', '#e9d3a6', '#f4e4c1'),
  field: sunken('#c99d6b', '#f3e4c6', '#fffdf6'),
  button: raised('#c99d6b', ['#ecd2a0', '#fff6e2', '#ffffff'], '#7a4a35'),
  berry: raised('#87203f', ['#b62f52', '#dc4a6c', '#f893a6']),
  honey: raised('#a8611c', ['#d8912a', '#f9cb55', '#fff0ad'], '#6b3a22'),
  leaf: raised('#2f6b39', ['#4b9447', '#74bb56', '#b9e688'], '#27452f'),
  hud: plate(6, [{ radius: 5, color: '#3b2742ec', lines: { 0: '#6d5273ec' } }]),
  bubble: plate(6, [{ radius: 5, color: '#3b2742', lines: { 0: '#6d5273' } }]),
};

mkdirSync(OUTPUT, { recursive: true });
for (const [name, image] of Object.entries(PLATES)) writeFileSync(`${OUTPUT}${name}.png`, encodePng(image));
console.log(Object.keys(PLATES).join(', '));
