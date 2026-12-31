// Les images peintes que l'on met dans les cadres : `(x, y, largeur, hauteur)` → couleur.
import { clamp, valueNoise } from './kit.mjs';
import { hash } from './build.mjs';
import { CREAM, PINK } from './gifts.mjs';
import { paw } from './beasts.mjs';

const LIT = (colors, u, v) => colors[clamp(Math.round(3.2 - u * 0.8 - v * 1), 0, 6)];
const sea = (x, y, w, h) => (y > h * 0.55 ? ((x + y * 3) % 9 < 3 && y % 3 === 0 ? '#c8f0fa' : y > h * 0.86 ? '#f3dc9e' : y > h * 0.72 ? '#4fb6dc' : '#2f8fc8') : Math.hypot(x - w * 0.72, y - h * 0.3) < 4.4 ? '#fff0a8' : Math.abs(x - w * 0.32) < (y - h * 0.18) * 0.4 && y < h * 0.5 ? '#ffffff' : Math.abs(x - w * 0.32) < 6 && y > h * 0.5 ? '#b0503c' : y < h * 0.3 ? '#8fd4f4' : '#bfe8f8');
const woods = (x, y, w, h) => { const ridge = h * 0.42 + Math.sin(x / 4) * 3; const tree = Math.abs(((x + 2) % 11) - 5) < (y - h * 0.4) * 0.34 && y < h * 0.8; return tree ? (x % 11 < 6 ? '#4a9c4c' : '#2c7440') : y > h * 0.76 ? '#7fc050' : y > ridge ? '#8fb7a4' : Math.hypot(x - 7, y - 6) < 3.4 ? '#fff3b0' : '#ffd9a6'; };
/** Une patte de velours : le dessous rose d'une patte claire, sur un ciel à petits pois. */
const pawArt = (x, y, w, h) => {
  const [u, v] = [(x + 0.5 - w / 2) / (h * 0.44), -(y + 0.5 - h / 2) / (h * 0.44)];
  const pad = paw(u * 1.22, v * 1.22 + 0.02);
  if (pad < 0) return PINK[clamp(Math.round(3.3 - u * 0.9 + v * 0.9 + (pad < -0.13 ? 0.7 : -0.5)), 1, 6)];
  if (Math.hypot(u, v) < 1) return LIT(CREAM, u * 0.7, -v * 0.7);
  return Math.hypot(((x + 2) % 7) - 3, ((y + 1) % 7) - 3) < 1.2 ? '#d9f0fb' : '#8cc6ea';
};
const map = (x, y, w, h) => { const land = valueNoise(x / 7, y / 6, 14) + valueNoise(x / 3, y / 3, 4) * 0.25 - Math.hypot((x - w / 2) / w, (y - h / 2) / h) * 0.9; const path = Math.abs(y - h * 0.5 - Math.sin(x / 6) * 5) < 0.8 && x % 4 < 2; return path ? '#c2385a' : (x === 8 || x === 9) && y > 7 && y < 12 ? '#c2385a' : land > -0.1 ? (land > 0.25 ? '#8fb56a' : '#b7cf83') : land > -0.2 ? '#8a6a4c' : '#f0dcae'; };
const valley = (x, y, w, h) => {
  const hill = h * 0.62 + Math.sin(x / 5.5) * 2.4;
  return Math.hypot(x - w * 0.74, y - h * 0.26) < 3.4 ? '#ffe873' : y > hill + 4 ? '#5fae48' : y > hill ? '#8fd062' : y > h * 0.5 - (6 - Math.abs(x - w * 0.36) * 0.55) ? (Math.abs(x - w * 0.36) < 2.6 && y < h * 0.4 ? '#ffffff' : '#7f8fc4') : y < h * 0.3 ? '#8fd0f0' : '#bfe6f6';
};

// ── Les photos des quatre amis de papi : là où on les a trouvés ──────────────
const pickTone = (tones, k) => tones[clamp(Math.floor(k * tones.length), 0, tones.length - 1)];
/** Un pixel sur `one`, tirés au sort une fois pour toutes. */
const dots = (x, y, one) => hash(x * 7 + 3, y * 13 + 5) * one < 1;
const LEAFAGE = ['#1f5a34', '#2f7a3c', '#47984a', '#6db859'];
const DUST = (x, y) => (dots(x, y, 9) ? '#c08a4c' : dots(x + 40, y, 12) ? '#efc88c' : '#dcab6a');
const LAWN = (x, y) => (dots(x, y, 8) ? '#5fae48' : dots(x + 40, y, 11) ? '#a5dd74' : '#7cc458');
/** Le grand arbre, son creux et ses racines, au bord de la clairière. */
const glade = (x, y, w, h) => {
  const trunk = Math.abs(x - 9.5) - 5.4 - Math.max(0, y - h * 0.5) ** 1.5 * 0.42;
  const isRoot = trunk < 0 && y < h * 0.76;
  if (!isRoot && y > h * 0.7 + Math.sin(x / 3) * 0.7) return y > h * 0.8 ? DUST(x, y) : LAWN(x, y);
  if (Math.hypot((x - 9.5) / 2.6, (y - 10) / 3.6) < 1) return y > 8 && y < 11 && (x === 8 || x === 11) ? '#ffe9a0' : '#2e1a24';
  if (isRoot && y > 2) return trunk > -1 ? '#4a2c24' : x < 8 ? '#b9814c' : (x + Math.floor(y / 3)) % 4 === 0 ? '#7d5136' : '#96643e';
  return pickTone(LEAFAGE, valueNoise(x / 3, y / 2.6, 12) * 0.5 + 0.5 + (y < 6 ? 0.12 : -0.05));
};
/** La plage, son parasol ouvert et le grand large. */
const shore = (x, y, w, h) => {
  const [u, v] = [x - w * 0.68, y - 12];
  const dome = Math.hypot(u / 8, v / 8);
  if (v < 0 && dome < 1) return dome > 0.87 ? '#7c2030' : Math.floor((Math.atan2(u, -v) + 1.6) / 0.53) % 2 ? '#e3564a' : '#fff4e2';
  if (Math.abs(u - (y - 11) * 0.14) < 0.7 && v >= 0 && y < h * 0.84) return '#8a5a3a';
  if (y > h * 0.56 + Math.sin(x / 4) * 0.8) return Math.hypot((x - w * 0.66) / 7, (y - h * 0.84) / 1.9) < 1 ? '#d3ab64' : dots(x, y, 11) ? '#dcb871' : '#f3dc9e';
  if (y > h * 0.5 + Math.sin(x / 4) * 0.8) return '#ffffff';
  if (y > h * 0.32) return dots(x, y, 7) ? '#c8f0fa' : y > h * 0.42 ? '#4fb6dc' : '#2f8fc8';
  return Math.hypot(x - 6, y - 5) < 2.2 ? '#fff0a8' : (y === 6 && x > 9 && x < 14) || (y === 5 && x > 10 && x < 13) ? '#ffffff' : '#a5dff6';
};
/** La grande roue : ses huit nacelles, sa jante rayée, ses rayons et ses deux pieds bleus. */
const GONDOLAS = ['#e3564a', '#f9c23c', '#4fb06a', '#4279c4'];
const wheel = (x, y, w, h) => {
  const [u, v] = [x + 0.5 - w / 2, y + 0.5 - h * 0.47];
  const d = Math.hypot(u, v);
  for (let i = 0; i < 8; i++) {
    const [gx, gy] = [Math.cos(((i + 0.5) / 8) * Math.PI * 2) * 8.6, Math.sin(((i + 0.5) / 8) * Math.PI * 2) * 8.6 + 0.8];
    const r = Math.hypot(u - gx, v - gy);
    if (r < 1.9) return v < gy - 0.6 ? '#fff4e2' : GONDOLAS[i % 4];
  }
  if (d < 1.8) return '#ffd24a';
  if (d > 6.6 && d < 8) return Math.floor((Math.atan2(v, u) / (Math.PI * 2)) * 16 + 16) % 2 ? '#fff4e2' : '#d8465a';
  if (v > 0 && y < h * 0.82 && Math.abs(Math.abs(u) - v * 0.52) < 0.75) return '#3f74bc';
  if (d < 6.6 && (Math.abs(u) < 0.6 || Math.abs(v) < 0.6 || Math.abs(Math.abs(u) - Math.abs(v)) < 0.6)) return '#8a63b8';
  return y > h * 0.8 ? DUST(x, y) : y > h * 0.66 + Math.sin(x / 2.2) * 1.2 ? pickTone(LEAFAGE, 0.4 + valueNoise(x / 2, y / 2, 8) * 0.5) : y < h * 0.26 ? '#8fd0f0' : '#bfe6f6';
};
/** Le chalet, l'alpage et les sommets blancs. */
const chalet = (x, y, w, h) => {
  const u = Math.abs(x + 0.5 - w * 0.66);
  // Un toit d'ardoises qui déborde, un mur de bois à deux fenêtres, un soubassement de pierre.
  const eave = (y - h * 0.24) * 1.15;
  if (y >= h * 0.24 && y < h * 0.53 && u < eave) return u > eave - 1.3 ? '#4a2f34' : u < 0.7 ? '#c98c50' : (x + y * 2) % 5 === 0 ? '#8c8296' : '#6e6478';
  if (y >= h * 0.53 && y < h * 0.73 && u < 6.4) return y > h * 0.67 ? '#a7a5bb' : u < 1.4 ? '#6a2230' : u > 2.8 && u < 5 && y < h * 0.64 ? '#ffe28a' : '#b8433f';
  if (y > h * 0.66 + Math.sin(x / 5) * 0.8) return dots(x + 9, y, 13) ? '#fff6c8' : LAWN(x, y);
  const crest = h * 0.62 - Math.max(0, 12 - Math.abs(x - 7) * 1.5) - Math.max(0, 7 - Math.abs(x - 14) * 1.2);
  if (y > crest) return y < crest + 3 + (x % 3) && crest < h * 0.5 ? '#ffffff' : x > 7 && x < 14 ? '#6878b0' : '#7f8fc4';
  return y < h * 0.26 ? '#8fd0f0' : '#c4e9f7';
};
/** Un cadre encore vide : un papier jauni, et l'emplacement de la photo marqué au crayon. */
const blank = (x, y, w, h) => {
  const edge = Math.min(x, y, w - 1 - x, h - 1 - y);
  const isDash = edge === 4 && (x + y) % 5 < 3 && !(Math.min(x, w - 1 - x) < 4 || Math.min(y, h - 1 - y) < 4);
  return isDash ? '#b99a72' : valueNoise(x / 4, y / 4, 6) > 0.4 ? '#ecd9b2' : '#f5e6c4';
};
export const ART = { sea, woods, map, valley, paw: pawArt, glade, shore, wheel, chalet, blank };
