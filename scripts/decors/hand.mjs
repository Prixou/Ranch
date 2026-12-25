import { Raster, clamp, cover } from './kit.mjs';
import { outline, ramp } from './art.mjs';

const SKIN = ramp('#e58f78 #f7b294 #ffd0ae #ffe2c6 #fff2e0');
const SLEEVE = ramp('#1b8b94 #37bbb4 #74dccf #b8f3e6');
const HEART = ramp('#d9476f #f56a8d #ffc2cc');
const INK = '#7a3b45';
const at = (colors, value) => colors[clamp(Math.round(value), 0, colors.length - 1)];

/** Doigts courts et ronds : la base, le bout, la grosseur. Le premier est le pouce. */
const FINGERS = [
  [16, 34, 7.2, 27, 4.2],
  [17, 28, 16.5, 14, 3.6],
  [25, 26, 24.7, 9.5, 3.7],
  [33, 26, 33.1, 10.5, 3.7],
  [39.4, 28, 41, 17.6, 3.3],
];
const PALM = [28, 32.4, 14.6, 11.6];

const inFinger = ([x0, y0, x1, y1, r], x, y) => {
  const [dx, dy] = [x1 - x0, y1 - y0];
  const t = clamp(((x - x0) * dx + (y - y0) * dy) / (dx * dx + dy * dy), 0, 1);
  return Math.hypot(x - x0 - dx * t, y - y0 - dy * t) <= r;
};

/** Une petite main potelée, paume vers nous : c'est elle qui renvoie la balle. */
export const playHand = () => {
  const image = new Raster(50, 54);
  const isPalm = (x, y) => Math.abs((x - PALM[0]) / PALM[2]) ** 2.7 + Math.abs((y - PALM[1]) / PALM[3]) ** 2.7 <= 1;
  const isHand = (x, y) => isPalm(x, y) || FINGERS.some((finger) => inFinger(finger, x, y));
  cover(image, 0, 0, 50, 54, (px, py) => {
    const [x, y] = [px + 0.5, py + 0.5];
    if (!isHand(x, y)) return null;
    // Une seule forme douce : un liseré d'ombre en bas à droite, un reflet en haut à gauche.
    if (!isHand(x + 1.6, y + 1.6)) return SKIN[1];
    if (!isHand(x + 3, y + 3)) return SKIN[2];
    if (!isHand(x - 1.8, y - 1.8)) return SKIN[4];
    return SKIN[3];
  });
  // Un gros cœur au creux de la paume.
  ['..rrr...rrr..', '.rpprr.rrrrr.', 'rpprrrrrrrrrR', 'rprrrrrrrrrrR', 'rrrrrrrrrrrRR', '.rrrrrrrrrRR.', '..rrrrrrrRR..', '...rrrrrRR...', '....rrrRR....', '.....rRR.....', '......R......'].forEach((row, dy) =>
    [...row].forEach((key, dx) => key !== '.' && image.set(22 + dx, 27 + dy, HEART[key === 'p' ? 2 : key === 'r' ? 1 : 0])));
  // La manche moelleuse, par-dessus le poignet.
  cover(image, 0, 0, 50, 54, (px, py) => {
    const [u, v] = [(px + 0.5 - 28) / 11.6, (py + 0.5 - 46.6) / 4.2];
    if (Math.abs(u) ** 3 + Math.abs(v) ** 3 > 1) return null;
    return at(SLEEVE, 1.7 - u * 0.5 - v * 1.3);
  });
  return outline(image, INK);
};

const ICON = [
  '................', '......ll.ll.....', '...ll.ls.ls.....', '...ls.ls.ls.ll..', '...ls.ls.ls.ls..', '...lsslsslsssd..', '...lsssssssssd..', 'll.lsshhshhssd..',
  'lsllshphhhhrsd..', 'lssssshhhhrssd..', '.lsssssshrssdd..', '..dssssssssdd...', '....uuuuuuuu....', '....tttttttt....', '................', '................',
];
/** La même main, en petit, pour la barre d'outils. */
export const toolHand = () => {
  const image = new Raster(16, 16);
  const tones = { l: SKIN[4], s: SKIN[3], d: SKIN[1], h: HEART[1], r: HEART[0], p: HEART[2], u: SLEEVE[2], t: SLEEVE[1] };
  ICON.forEach((row, y) => [...row].forEach((key, x) => tones[key] && image.set(x + 1, y, tones[key])));
  return outline(image, INK);
};
