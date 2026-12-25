import type { Camera } from './camera';

/** Largeur du bord repris au-delà d'une image, en pixels du monde : à gauche et à droite, puis en haut et en bas. */
const SIDE = 256;
const EDGE = 96;

/** Un morceau de l'image : d'où il vient, où il se pose, et s'il est retourné. */
interface Span {
  from: number;
  at: number;
  size: number;
  isFlipped: boolean;
}

/** L'image entière, puis ses bords repris en miroir, aussi loin qu'il le faut pour couvrir de `start` à `end`. */
function spans(size: number, start: number, end: number, reach: number): Span[] {
  const band = Math.min(reach, size);
  const pieces: Span[] = [{ from: 0, at: 0, size, isFlipped: false }];
  for (let k = 0; -k * band > start; k++) pieces.push({ from: 0, at: -(k + 1) * band, size: band, isFlipped: k % 2 === 0 });
  for (let k = 0; size + k * band < end; k++) pieces.push({ from: size - band, at: size + k * band, size: band, isFlipped: k % 2 === 0 });
  return pieces;
}

/**
 * Pose une image du monde, coin en (x, y), et prolonge ses bords jusqu'à ceux de la fenêtre : falaise, rivage et
 * teintes se poursuivent sans cassure. `isWide` : à gauche et à droite seulement ; `isOutside` : sans l'image elle-même.
 */
export function drawMirrored(context: CanvasRenderingContext2D, camera: Camera, image: HTMLCanvasElement, x: number, y: number, { isWide = false, isOutside = false } = {}): void {
  const { zoom, originX, originY } = camera;
  const view = camera.visibleArea();
  const rows = isWide ? spans(image.height, 0, 0, EDGE) : spans(image.height, view.y - y, view.y + view.height - y, EDGE);
  const columns = spans(image.width, view.x - x, view.x + view.width - x, SIDE);
  rows.forEach((row, j) => columns.forEach((column, i) => {
    if (isOutside && i === 0 && j === 0) return;
    context.setTransform(
      column.isFlipped ? -zoom : zoom, 0, 0, row.isFlipped ? -zoom : zoom,
      originX + (x + column.at + (column.isFlipped ? column.size : 0)) * zoom,
      originY + (y + row.at + (row.isFlipped ? row.size : 0)) * zoom,
    );
    context.drawImage(image, column.from, row.from, column.size, row.size, 0, 0, column.size, row.size);
  }));
  context.setTransform(1, 0, 0, 1, 0, 0);
}
