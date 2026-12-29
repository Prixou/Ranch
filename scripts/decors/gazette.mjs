// Le journal du coin : l'éclair de l'appareil photo, et la une dans son cadre. La photo du joueur s'y glisse dans le jeu.
import { ramp } from './art.mjs';
import { hash } from './build.mjs';
import { CREAM, GOLD } from './gifts.mjs';
import { frame } from './interior.mjs';
import { box } from './solid.mjs';

const INK = '#43313c';
const FADED = '#8d7768';
/** L'emplacement de la photo : du papier nu, que le jeu recouvre. */
const BLANK = '#cbb58c';
const LETTERS = { G: ['###', '#..', '#.#', '#.#', '###'], A: ['###', '#.#', '###', '#.#', '#.#'], Z: ['###', '..#', '.#.', '#..', '###'], E: ['###', '#..', '##.', '#..', '###'], T: ['###', '.#.', '.#.', '.#.', '.#.'] };
const TITLE = [...'GAZETTE'].map((letter) => LETTERS[letter]);
/** Le mur se voit d'un peu haut : une ligne de papier vaut une ligne de pixels. */
const LEAN = Math.cos(0.34);
/** Des mots sans lettres : de l'encre, un blanc, de l'encre. */
const LETTERING = ramp('#2f2230 #43313c #5d4a50 #7b6765 #9b887d #bba892 #dccbab');
const PRINT = ramp('#3f6e4a #568a55 #74a862 #94c273 #b4d78c #d3e9ab #edf6cf');
const words = (x, row, from, to) => x >= from && x <= to && hash(Math.floor((x + row * 5) / 4) * 9 + 2, row * 17) > 0.22;

const page = (x, py) => {
  const y = Math.round(py * LEAN);
  const [column, line] = [x - 6, y - 5];
  if (line >= 0 && line < 5 && column >= 0 && column < 28 && TITLE[column >> 2][line][column % 4] === '#') return INK;
  if (y === 11 && x > 3 && x < 36) return INK;
  if ((y === 13 || y === 14) && words(x, 6, 5, 34)) return INK;
  if (y >= 17 && y < 38 && x > 3 && x < 36) return BLANK;
  if ((y === 40 || y === 42 || y === 44) && (words(x, y, 4, 18) || words(x, y + 1, 21, 35))) return FADED;
  return hash(x * 5 + 1, y * 11) > 0.9 ? '#eadaaf' : '#f3e5c3';
};

/** Le même, plié en deux dans la main du facteur : le titre dessus, l'épaisseur des pages au bord. */
const NEWS = ramp('#a08a68 #bfa981 #d9c69d #ecdcb8 #f7ebcf #fff8e6 #ffffff');
const folded = () => [
  { form: box([0, 6.4, 0], [10.4, 6, 1.5], 1.3), colors: NEWS, base: 3, paint: (x, y, z, n) => {
    if (n[2] < 0.6) return Math.floor((z + 9) * 1.4) % 2 ? -1.2 : 0.3;
    const line = Math.round(12 - y);
    if (line === 2 || line === 3) return Math.abs(x) < 7.4 && Math.floor(x + 20) % 3 !== 0 ? { colors: LETTERING, by: -0.5 } : 0.3;
    if (line === 5) return Math.abs(x) < 8.2 ? { colors: LETTERING, by: 0.6 } : 0;
    if (line >= 7 && line <= 10 && x < 0.6 && x > -8.4) return { colors: PRINT, by: (line - 8) * -0.6 + x * 0.1 };
    return (line === 7 || line === 9) && x > 2 && x < 8.4 ? { colors: LETTERING, by: 1.6 } : 0;
  } },
];

/** Une étoile de lumière, blanche au cœur : elle éclate, puis s'éteint. */
const GLARE = ramp('#ffd86a #ffe486 #ffefa6 #fff6c8 #fffbe2 #ffffff #ffffff');
const star = (long, wide, core) => (x, y, z) => {
  const [u, v] = [Math.abs(x), Math.abs(y - 18)];
  const arm = (far, side) => (far / long + (side / wide) ** 0.62 - 1) * 1.6;
  return Math.max(Math.min(arm(u, v), arm(v, u), Math.hypot(u, v) - core), Math.abs(z) - 1);
};
const flash = (frame) => [{ form: star(...[[9, 3.4, 3.2], [17, 5.4, 6], [13, 2.6, 2.4]][frame]), colors: GLARE, base: 5.4, soft: true, paint: (x, y) => -Math.hypot(x, y - 18) * [0.5, 0.34, 0.36][frame] }];

export const GAZETTE = [
  { id: 'front_page', parts: frame(50, 60, GOLD, page), view: { plunge: 0.34, punch: 0.6, mellow: 0.6 }, flat: true, hung: true },
  { id: 'gazette_folded', parts: folded, flat: true, view: { plunge: 0.3, punch: 0.6 } },
  { id: 'camera_flash', parts: flash, frames: 3, flat: true, view: { plunge: 0, punch: 0 } },
];
