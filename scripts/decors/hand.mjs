import { Raster, clamp, cover } from './kit.mjs';
import { outline } from './art.mjs';

const INK = '#7a3b45';
const TONES = { l: '#fff2e0', s: '#ffe2c6', m: '#ffd0ae', d: '#f7b294', b: '#ffb09f', p: '#ffc2cc', h: '#f56a8d', r: '#d9476f', u: '#74dccf', t: '#37bbb4' };

const stamp = (image, left, top, rows) => rows.forEach((row, y) => [...row].forEach((key, x) => TONES[key] && image.set(x + left, y + top, TONES[key])));

/** Une petite main potelée, un cœur au creux de la paume. Pour la barre d'outils. */
export const toolHand = () => {
  const image = new Raster(16, 16);
  stamp(image, 1, 0, [
    '................', '......ll........', '...ll.lbsll.....', '...lb.lssbs.....', '...lsslsssslb...', '...lsssssssbs...', '.ll.lssssssss...', '.lblssssssssd...',
    '.lsssshrshrsd...', '..lssshhhhrsd...', '...lssshhrsd....', '....lsssrsdd....', '....uuuuuuut....', '....uttttttt....',
  ]);
  return outline(image, INK);
};

/** Doigts de la grande : la base, le bout, la grosseur. Le premier est le pouce. */
const FINGERS = [
  [16, 31, 8, 23.6, 4.6],
  [17.4, 24, 15.6, 11.4, 4.5],
  [25.4, 22, 25.4, 7.8, 4.8],
  [32, 22, 34, 11, 4.6],
  [35, 26, 39.6, 17.6, 4.2],
];

/** La même en grand, pour renvoyer la balle. */
export const playHand = () => {
  const image = new Raster(48, 50);
  const isPalm = (x, y) => Math.abs((x - 26.4) / 13.2) ** 2.4 + Math.abs((y - 28.6) / 13) ** 2.4 <= 1;
  const isFinger = ([x0, y0, x1, y1, r], x, y) => {
    const [dx, dy] = [x1 - x0, y1 - y0];
    const t = clamp(((x - x0) * dx + (y - y0) * dy) / (dx * dx + dy * dy), 0, 1);
    return Math.hypot(x - x0 - dx * t, y - y0 - dy * t) <= r;
  };
  const isHand = (x, y) => isPalm(x, y) || FINGERS.some((finger) => isFinger(finger, x, y));
  cover(image, 0, 0, 48, 50, (px, py) => {
    const [x, y] = [px + 0.5, py + 0.5];
    if (!isHand(x, y)) return null;
    // Une seule forme douce : ombre en bas à droite, reflet en haut à gauche.
    if (!isHand(x + 2, y + 1.6)) return TONES.d;
    if (!isHand(x + 3.4, y + 2.8)) return TONES.m;
    return isHand(x - 2, y - 1.8) ? TONES.s : TONES.l;
  });
  // Le bout des doigts rosit, et de petits plis les séparent.
  for (const [, , x, y] of FINGERS) image.ellipse(x + 0.6, y + 0.4, 2.1, 1.9, () => TONES.b);
  for (const [x, y, length] of [[20, 14, 4], [29, 11, 5], [36, 18, 3]]) for (let d = 0; d < length; d++) image.set(x, y + d, TONES.d);
  stamp(image, 20, 23, ['..hhh...hhh..', '.hpphh.hhhhr.', 'hpphhhhhhhhhr', 'hphhhhhhhhhhr', 'hhhhhhhhhhhrr', '.hhhhhhhhhrr.', '..hhhhhhhrr..', '...hhhhhrr...', '....hhhrr....', '.....hrr.....', '......r......']);
  // Le poignet de la manche.
  cover(image, 0, 0, 48, 50, (px, py) => {
    const [u, v] = [(px + 0.5 - 26.4) / 10.6, (py + 0.5 - 43) / 3.9];
    if (Math.abs(u) ** 5 + Math.abs(v) ** 5 > 1) return null;
    return v < -0.25 && u < 0.7 ? TONES.u : TONES.t;
  });
  return outline(image, INK);
};
