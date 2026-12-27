import { createCanvas } from '../assets/pixels';
import { clamp, valueNoise } from '../core/math';
import { hash, POWDER, type Rgb } from './slideScene';

const ICE: readonly Rgb[] = [[70, 134, 196], [96, 164, 218], [122, 188, 232], [148, 207, 242], [178, 224, 249], [212, 240, 253], [244, 252, 255]];

/** La patinoire : une ellipse aux bords irréguliers, en pixels de jeu. */
export interface Rink {
  width: number;
  height: number;
  x: number;
  y: number;
  rx: number;
  ry: number;
}

/** De 0 au milieu à 1 au bord de la glace. */
export const outOf = ({ x, y, rx, ry }: Rink, px: number, py: number): number => {
  const [u, v] = [Math.abs(px - x) / rx, Math.abs(py - y) / ry];
  return (u ** 3.4 + v ** 3.4) ** (1 / 3.4) + valueNoise(px / 26, py / 22 + 9) * 0.028;
};

/** Le lac gelé vu d'un peu au-dessus : la berge enneigée s'arrête en surplomb, la glace a ses reflets, ses bulles et ses fêlures. */
export function paintRink(rink: Rink): HTMLCanvasElement {
  const { width, height } = rink;
  const [canvas, context] = createCanvas(width, height);
  const image = context.createImageData(width, height);
  // Hauteur de berge au-dessus de chaque point : une petite marche de neige ombrée au nord du lac.
  for (let x = 0; x < width; x++) {
    let since = 99;
    for (let y = 0; y < height; y++) {
      const out = outOf(rink, x, y);
      since = out >= 1 ? 0 : since + 1;
      const color = out >= 1 ? bank(x, y, outOf(rink, x, y + 3) < 1, out) : since < 9 ? lip(x, y, since) : ice(x, y, out, since);
      const i = (y * width + x) * 4;
      image.data[i] = color[0];
      image.data[i + 1] = color[1];
      image.data[i + 2] = color[2];
      image.data[i + 3] = 255;
    }
  }
  context.putImageData(image, 0, 0);
  return canvas;
}

function bank(x: number, y: number, isEdge: boolean, out: number): Rgb {
  if (isEdge || out < 1.012) return POWDER[6]!;
  const soft = valueNoise(x / 34, y / 22) * 1.1 + valueNoise(x / 12, y / 8 + 50) * 0.7 + valueNoise(x / 2.3, y / 2.1) * 0.45;
  const glint = hash(Math.floor(x / 2), Math.floor(y / 2)) > 0.994 ? 3 : 0;
  return POWDER[clamp(Math.round(3.3 + soft + glint + (out < 1.05 ? 0.8 : 0)), 1, 6)]!;
}

/** Le dessous de la berge, puis son ombre sur la glace. */
function lip(x: number, y: number, since: number): Rgb {
  const drip = valueNoise(x / 3.4, 6) * 1.6;
  if (since < 3 + drip) return POWDER[2]!;
  if (since < 6 + drip) return POWDER[valueNoise(x / 2, y / 3) > 0.2 ? 1 : 0]!;
  return ICE[0]!;
}

function ice(x: number, y: number, out: number, since: number): Rgb {
  if (since < 17 + valueNoise(x / 11, 3) * 4) return ICE[1]!;
  if (out > 0.968) return ICE[5]!;
  // De larges reflets en biais, puis des plaques plus sombres là où l'eau est profonde.
  const deep = valueNoise(x / 60, y / 38 + 4) * 1.1 + valueNoise(x / 21, y / 13 + 70) * 0.55;
  const slant = (((x + y * 1.5 + valueNoise(x / 40, y / 40) * 16) % 148) + 148) % 148;
  const shine = slant < 15 || (slant > 22 && slant < 27) ? 1.2 : 0;
  // Les fêlures suivent les lignes d'un bruit étiré.
  const crack = Math.abs(valueNoise(x / 33 + 11, y / 25 + 5));
  if (crack < 0.018 && valueNoise(x / 50, y / 50 + 33) > 0.05) return ICE[6]!;
  if (crack < 0.04 && valueNoise(x / 50, y / 50 + 33) > 0.05) return ICE[4]!;
  const bubble = hash(Math.floor(x / 3), Math.floor(y / 3));
  const near = out > 0.9 ? (out - 0.9) * 12 : 0;
  return ICE[clamp(Math.round(2.6 + deep + shine + near + (bubble > 0.988 ? 1.4 : 0) + valueNoise(x / 2.6, y / 1.8) * 0.25), 1, 6)]!;
}
