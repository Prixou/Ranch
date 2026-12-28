// Les images peintes que l'on met dans les cadres : `(x, y, largeur, hauteur)` → couleur.
import { clamp, valueNoise } from './kit.mjs';
import { CREAM, RED } from './gifts.mjs';

const LIT = (colors, u, v) => colors[clamp(Math.round(3.2 - u * 0.8 - v * 1), 0, 6)];
const sea = (x, y, w, h) => (y > h * 0.55 ? ((x + y * 3) % 9 < 3 && y % 3 === 0 ? '#c8f0fa' : y > h * 0.86 ? '#f3dc9e' : y > h * 0.72 ? '#4fb6dc' : '#2f8fc8') : Math.hypot(x - w * 0.72, y - h * 0.3) < 4.4 ? '#fff0a8' : Math.abs(x - w * 0.32) < (y - h * 0.18) * 0.4 && y < h * 0.5 ? '#ffffff' : Math.abs(x - w * 0.32) < 6 && y > h * 0.5 ? '#b0503c' : y < h * 0.3 ? '#8fd4f4' : '#bfe8f8');
const woods = (x, y, w, h) => { const ridge = h * 0.42 + Math.sin(x / 4) * 3; const tree = Math.abs(((x + 2) % 11) - 5) < (y - h * 0.4) * 0.34 && y < h * 0.8; return tree ? (x % 11 < 6 ? '#4a9c4c' : '#2c7440') : y > h * 0.76 ? '#7fc050' : y > ridge ? '#8fb7a4' : Math.hypot(x - 7, y - 6) < 3.4 ? '#fff3b0' : '#ffd9a6'; };
const ballArt = (x, y, w, h) => { const [u, v] = [(x + 0.5 - w / 2) / (h * 0.38), (y + 0.5 - h / 2) / (h * 0.38)]; const d = Math.hypot(u, v); return d > 1 ? ((x + y) % 8 < 4 ? '#ffe9a8' : '#ffdf8c') : d < 0.18 ? '#ffffff' : d < 0.32 || Math.abs(v) < 0.1 || d > 0.92 ? '#3b2742' : v < 0 ? LIT(RED, u, v) : LIT(CREAM, u, v); };
const map = (x, y, w, h) => { const land = valueNoise(x / 7, y / 6, 14) + valueNoise(x / 3, y / 3, 4) * 0.25 - Math.hypot((x - w / 2) / w, (y - h / 2) / h) * 0.9; const path = Math.abs(y - h * 0.5 - Math.sin(x / 6) * 5) < 0.8 && x % 4 < 2; return path ? '#c2385a' : (x === 8 || x === 9) && y > 7 && y < 12 ? '#c2385a' : land > -0.1 ? (land > 0.25 ? '#8fb56a' : '#b7cf83') : land > -0.2 ? '#8a6a4c' : '#f0dcae'; };
const valley = (x, y, w, h) => {
  const hill = h * 0.62 + Math.sin(x / 5.5) * 2.4;
  return Math.hypot(x - w * 0.74, y - h * 0.26) < 3.4 ? '#ffe873' : y > hill + 4 ? '#5fae48' : y > hill ? '#8fd062' : y > h * 0.5 - (6 - Math.abs(x - w * 0.36) * 0.55) ? (Math.abs(x - w * 0.36) < 2.6 && y < h * 0.4 ? '#ffffff' : '#7f8fc4') : y < h * 0.3 ? '#8fd0f0' : '#bfe6f6';
};
export const ART = { sea, woods, map, valley, ball: ballArt };
