import { Raster } from './kit.mjs';
import { outline } from './art.mjs';

const TONES = { l: '#fff2e0', s: '#ffe2c6', d: '#f7b294', p: '#ffc2cc', h: '#f56a8d', r: '#d9476f', u: '#74dccf', t: '#37bbb4' };

/** La petite main au cœur, le seul dessin de main du jeu : index levé, trois doigts repliés en escalier, pouce en biais ; le contour s'ajoute ensuite. */
const HAND = [
  '...ll......', '...ls......', '...ls......', '...ls......', '...ls.ll...', '...ls.ls.l.', 'll.ls.ls.sl',
  'llslsssdsdd', '.lsshshsssd', '.lsphhhrssd', '..lshhrssd.', '..dssrssdd.', '...uuuuuu..', '...tttttt..',
];

/** Dans la barre d'outils ; agrandie deux fois (items.json), elle renvoie aussi la balle. */
export const smallHand = () => {
  const image = new Raster(16, 16);
  HAND.forEach((row, y) => [...row].forEach((key, x) => TONES[key] && image.set(x + 2, y + 1, TONES[key])));
  return outline(image, '#7a3b45');
};
