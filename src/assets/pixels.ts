import { clamp, lerp } from '../core/math';
import type { Rect } from '../core/types';

/** Toute image dessinable dont la taille est connue. */
export type ImageSource = ImageBitmap | HTMLCanvasElement;

/** `willReadFrequently` : à réserver aux canvas dont on relit les pixels, les autres restent en mémoire graphique. */
export function createCanvas(width: number, height: number, willReadFrequently = false): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, Math.round(width));
  canvas.height = Math.max(1, Math.round(height));
  const context = canvas.getContext('2d', { willReadFrequently });
  if (!context) throw new Error('Canvas 2D indisponible dans ce navigateur');
  context.imageSmoothingEnabled = false;
  return [canvas, context];
}

/**
 * Couvre une zone d'une tuile répétée, à partir de son coin. Jamais avec `createPattern` : dans Chrome, remplir un canvas,
 * ne serait-ce qu'une fois, d'un motif tiré d'une image lui retire pour de bon la carte graphique. Chaque canvas qu'on y
 * pose ensuite est relu depuis celle-ci, et le jeu peut se figer.
 */
export function repeatTile(context: CanvasRenderingContext2D, tile: ImageSource, { x, y, width, height }: Rect): void {
  for (let top = y; top < y + height; top += tile.height) for (let left = x; left < x + width; left += tile.width) context.drawImage(tile, left, top);
}

export function readPixels(source: ImageSource, area: Rect = { x: 0, y: 0, width: source.width, height: source.height }): ImageData {
  const [, context] = createCanvas(area.width, area.height, true);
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

/** Place de la photo dans son cadre : la une du journal (environment/front_page.png), et la fête des retrouvailles (environment/feast_photo.png). */
export const FRONT_PAGE_PHOTO: Rect = { x: 11, y: 23, width: 32, height: 20 };
export const FEAST_PHOTO: Rect = { x: 13, y: 11, width: 78, height: 51 };

/** Un cadre, avec cette partie d'une photo dedans. */
export function framedPhoto(frame: ImageSource, photo: ImageSource, area: Rect, place: Rect): HTMLCanvasElement {
  const [canvas, context] = createCanvas(frame.width, frame.height);
  context.drawImage(frame, 0, 0);
  context.imageSmoothingEnabled = true;
  context.imageSmoothingQuality = 'high';
  const { x, y, width, height } = place;
  context.drawImage(photo, area.x, area.y, area.width, area.height, x, y, width, height);
  crispen(context, place);
  return canvas;
}

/** À quel point les contours d'une photo réduite sont ravivés. */
const CRISPNESS = 1.4;

/** Une photo réduite perd ses contours : on écarte chaque pixel de la moyenne de ses voisins. */
function crispen(context: CanvasRenderingContext2D, { x, y, width, height }: Rect): void {
  const image = context.getImageData(x, y, width, height);
  const soft = image.data.slice();
  const at = (column: number, row: number, channel: number): number => soft[(clamp(row, 0, height - 1) * width + clamp(column, 0, width - 1)) * 4 + channel]!;
  image.data.forEach((value, i) => {
    const channel = i % 4;
    if (channel === 3) return;
    const pixel = (i - channel) / 4;
    const column = pixel % width;
    const row = (pixel - column) / width;
    let mean = 0;
    for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) mean += (at(column + dx, row + dy, channel) * (2 - Math.abs(dx)) * (2 - Math.abs(dy))) / 16;
    image.data[i] = value + (value - mean) * CRISPNESS;
  });
  context.putImageData(image, x, y);
}

/** L'image d'une adresse `data:`, relue sans passer par le réseau : une page peut n'avoir droit à aucun autre chemin. */
export function decodeImage(data: string): Promise<ImageBitmap> {
  const [head = '', body = ''] = data.split(',');
  const bytes = Uint8Array.from(atob(body), (letter) => letter.charCodeAt(0));
  return createImageBitmap(new Blob([bytes], { type: /data:([^;]+)/.exec(head)?.[1] ?? 'image/png' }));
}

const HUE_BINS = 36;
/** Écart de teinte, en degrés, au-delà duquel une couleur n'est plus considérée comme dominante. */
const HUE_REACH = 60;
/** Changement moyen par pixel, sur 255, en dessous duquel une variante ne se distinguerait pas. */
const VISIBLE_CHANGE = 9;
/** Dorure d'un pelage sans couleur : du violet nuit pour les ombres au crème pour les lumières. */
const GILDING: readonly [number, number, number][] = [[42, 28, 78], [216, 150, 60], [255, 238, 182]];

/** Copie de l'image où seule la teinte dominante tourne de `degrees` : une baie rouge devient bleue mais sa feuille reste verte. */
export function shiftDominantHue(source: ImageSource, degrees: number): HTMLCanvasElement {
  const pixels = readPixels(source);
  rotateHue(pixels.data, dominantHue(pixels.data), degrees);
  return toCanvas(pixels);
}

/** Teinte à faire tourner pour obtenir la variante rare, ou `null` pour un pelage gris, noir ou blanc, à dorer. */
export function coatHue(source: ImageSource, degrees: number): number | null {
  const { data } = readPixels(source);
  const hue = dominantHue(data);
  return rotateHue(data, hue, degrees) < VISIBLE_CHANGE ? null : hue;
}

/** Couleurs d'une variante rare : le pelage de teinte `coat` en change, pas les yeux ; sans teinte, il devient doré. */
export function recolorVariant(source: ImageSource, coat: number | null, degrees: number): HTMLCanvasElement {
  const pixels = readPixels(source);
  if (coat === null) gild(pixels.data);
  else rotateHue(pixels.data, coat, degrees);
  return toCanvas(pixels);
}

function toCanvas(pixels: ImageData): HTMLCanvasElement {
  const [canvas, context] = createCanvas(pixels.width, pixels.height);
  context.putImageData(pixels, 0, 0);
  return canvas;
}

/** Teinte la plus présente, en degrés, chaque couleur comptant selon son éclat. */
function dominantHue(data: Uint8ClampedArray): number {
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
  return dominant * 10 + 5;
}

/** Fait tourner sur place les teintes proches de `center` ; renvoie le changement moyen des pixels visibles, sur 255. */
function rotateHue(data: Uint8ClampedArray, center: number, degrees: number): number {
  const hsl: [number, number, number] = [0, 0, 0];
  let visible = 0;
  let change = 0;
  for (let i = 0; i < data.length; i += 4) {
    if (data[i + 3] === 0) continue;
    visible++;
    toHsl(data[i]!, data[i + 1]!, data[i + 2]!, hsl);
    const gap = Math.abs(((hsl[0] - center + 540) % 360) - 180);
    if (gap > HUE_REACH) continue;
    const [r, g, b] = fromHsl((hsl[0] + degrees + 720) % 360, hsl[1], hsl[2]);
    change += Math.abs(r - data[i]!) + Math.abs(g - data[i + 1]!) + Math.abs(b - data[i + 2]!);
    data[i] = r;
    data[i + 1] = g;
    data[i + 2] = b;
  }
  return change / Math.max(1, visible * 3);
}

/** Remplace chaque couleur par celle de la dorure qui a la même clarté. */
function gild(data: Uint8ClampedArray): void {
  for (let i = 0; i < data.length; i += 4) {
    const light = ((data[i]! * 0.3 + data[i + 1]! * 0.59 + data[i + 2]! * 0.11) / 255) * (GILDING.length - 1);
    const step = Math.min(GILDING.length - 2, Math.floor(light));
    for (let channel = 0; channel < 3; channel++) data[i + channel] = lerp(GILDING[step]![channel]!, GILDING[step + 1]![channel]!, light - step);
  }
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

/** Une peluche d'après un dessin : des couleurs de feutrine, une couture en pointillés sur le ventre, une étiquette sur le côté. */
export function plushImage(source: ImageSource, area: Rect): HTMLCanvasElement {
  const [canvas, context] = createCanvas(area.width + 5, area.height);
  const pixels = readPixels(source, area);
  const { data, width, height } = pixels;
  const middle = Math.floor(width / 2);
  for (let y = 0; y < height; y++)
    for (let x = 0; x < width; x++) {
      const at = (y * width + x) * 4;
      if (data[at + 3]! < 16) continue;
      const light = data[at]! * 0.3 + data[at + 1]! * 0.59 + data[at + 2]! * 0.11;
      // Les contours et les yeux restent nets ; le reste s'adoucit, avec un grain de tissu.
      if (light < 70) continue;
      const isSeam = x === middle && y > height * 0.62 && y < height - 3 && y % 3 !== 0;
      const grain = (x + y) % 2 === 0 ? 5 : -4;
      const felt = [246, 224, 200];
      for (let c = 0; c < 3; c++) data[at + c] = isSeam ? data[at + c]! * 0.62 : lerp(data[at + c]!, felt[c]!, 0.13) + grain;
    }
  context.putImageData(pixels, 0, 0);
  // L'étiquette, cousue là où le corps finit.
  const row = Math.max(2, height - 9);
  let edge = width - 1;
  while (edge > middle && data[(row * width + edge) * 4 + 3]! < 16) edge--;
  context.fillStyle = '#5a3226';
  context.fillRect(edge, row - 1, 6, 6);
  context.fillStyle = '#fffdf5';
  context.fillRect(edge + 1, row, 4, 4);
  context.fillStyle = '#e5423e';
  context.fillRect(edge + 1, row, 4, 2);
  return canvas;
}
