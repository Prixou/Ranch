import type { Rect } from '../core/types';

/** Toute image dessinable dont la taille est connue. */
export type ImageSource = ImageBitmap | HTMLCanvasElement;

export function createCanvas(width: number, height: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, Math.round(width));
  canvas.height = Math.max(1, Math.round(height));
  const context = canvas.getContext('2d', { willReadFrequently: true });
  if (!context) throw new Error('Canvas 2D indisponible dans ce navigateur');
  context.imageSmoothingEnabled = false;
  return [canvas, context];
}

export function readPixels(source: ImageSource, area: Rect = { x: 0, y: 0, width: source.width, height: source.height }): ImageData {
  const [, context] = createCanvas(area.width, area.height);
  context.drawImage(source, area.x, area.y, area.width, area.height, 0, 0, area.width, area.height);
  return context.getImageData(0, 0, Math.max(1, area.width), Math.max(1, area.height));
}

/** Plus petit rectangle contenant tous les pixels visibles de `area` (coordonnées relatives à `area`). */
export function opaqueBounds(source: ImageSource, area: Rect): Rect {
  const { data, width, height } = readPixels(source, area);
  let left = width;
  let top = height;
  let right = -1;
  let bottom = -1;
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      if (data[(y * width + x) * 4 + 3]! < 16) continue;
      left = Math.min(left, x);
      right = Math.max(right, x);
      top = Math.min(top, y);
      bottom = y;
    }
  }
  if (right < 0) return { x: 0, y: 0, width, height };
  return { x: left, y: top, width: right - left + 1, height: bottom - top + 1 };
}

const HUE_BINS = 36;
/** Écart de teinte, en degrés, au-delà duquel une couleur n'est plus considérée comme dominante. */
const HUE_REACH = 60;

/**
 * Copie de l'image où seule la teinte dominante tourne de `degrees` : une baie rouge devient
 * bleue mais sa feuille reste verte, un pelage change de couleur mais pas les yeux.
 */
export function shiftDominantHue(source: ImageSource, degrees: number): HTMLCanvasElement {
  const pixels = readPixels(source);
  const { data } = pixels;
  const histogram = new Float64Array(HUE_BINS);
  const hsl: [number, number, number] = [0, 0, 0];

  for (let i = 0; i < data.length; i += 4) {
    if (data[i + 3] === 0) continue;
    toHsl(data[i]!, data[i + 1]!, data[i + 2]!, hsl);
    histogram[Math.floor(hsl[0] / 10) % HUE_BINS]! += hsl[1] * (1 - Math.abs(2 * hsl[2] - 1));
  }
  // Chaque case est évaluée avec ses voisines, pour ne pas dépendre du découpage en tranches.
  const weight = (bin: number): number => histogram[(bin + HUE_BINS - 1) % HUE_BINS]! + 2 * histogram[bin]! + histogram[(bin + 1) % HUE_BINS]!;
  let dominant = 0;
  for (let bin = 1; bin < HUE_BINS; bin++) if (weight(bin) > weight(dominant)) dominant = bin;
  const center = dominant * 10 + 5;

  for (let i = 0; i < data.length; i += 4) {
    if (data[i + 3] === 0) continue;
    toHsl(data[i]!, data[i + 1]!, data[i + 2]!, hsl);
    const gap = Math.abs(((hsl[0] - center + 540) % 360) - 180);
    if (gap > HUE_REACH) continue;
    const [r, g, b] = fromHsl((hsl[0] + degrees + 720) % 360, hsl[1], hsl[2]);
    data[i] = r;
    data[i + 1] = g;
    data[i + 2] = b;
  }
  const [canvas, context] = createCanvas(source.width, source.height);
  context.putImageData(pixels, 0, 0);
  return canvas;
}

/** RVB (0-255) → teinte (0-360), saturation et luminosité (0-1), écrits dans `out`. */
function toHsl(r: number, g: number, b: number, out: [number, number, number]): void {
  const max = Math.max(r, g, b) / 255;
  const min = Math.min(r, g, b) / 255;
  const delta = max - min;
  const lightness = (max + min) / 2;
  let hue = 0;
  if (delta > 0) {
    if (max === r / 255) hue = ((g - b) / 255 / delta) % 6;
    else if (max === g / 255) hue = (b - r) / 255 / delta + 2;
    else hue = (r - g) / 255 / delta + 4;
  }
  out[0] = (hue * 60 + 360) % 360;
  out[1] = delta === 0 ? 0 : delta / (1 - Math.abs(2 * lightness - 1));
  out[2] = lightness;
}

function fromHsl(hue: number, saturation: number, lightness: number): [number, number, number] {
  const chroma = (1 - Math.abs(2 * lightness - 1)) * saturation;
  const channel = (offset: number): number => {
    const k = (offset + hue / 30) % 12;
    return Math.round(255 * (lightness - (chroma / 2) * Math.max(-1, Math.min(k - 3, 9 - k, 1))));
  };
  return [channel(0), channel(8), channel(4)];
}
