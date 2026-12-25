import { Raster } from './kit.mjs';
import { outline } from './art.mjs';

const TONES = { l: '#fff2e0', s: '#ffe2c6', d: '#f7b294', p: '#ffc2cc', h: '#f56a8d', r: '#d9476f', u: '#74dccf', t: '#37bbb4' };

/** La petite main au cœur, de 16 × 16 pixels : le seul dessin de main du jeu. */
const HAND = [
  '................', '......ll.ll.....', '...ll.ls.ls.....', '...ls.ls.ls.l...', '...ls.ls.ls.s...', '...lsslsslssd...', '...lssssssssd...', '.l.lshhshhssd...',
  '.lsshphhhhrsd...', '.lssshhhhrssd...', '..lsssshrssdd...', '...dssssssdd....', '....uuuuuuu.....', '....ttttttt.....', '................', '................',
];

/** Dans la barre d'outils ; agrandie deux fois (items.json), elle renvoie aussi la balle. */
export const smallHand = () => {
  const image = new Raster(16, 16);
  HAND.forEach((row, y) => [...row].forEach((key, x) => TONES[key] && image.set(x + 1, y, TONES[key])));
  return outline(image, '#7a3b45');
};
