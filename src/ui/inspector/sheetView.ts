import type { SpriteSheet } from '../../assets/sheet';
import type { Direction } from '../../core/types';
import { h } from '../dom';

const GRID_COLOR = '#35e4ff';
const FRAME_COLOR = '#ff2d2d';
const MAX_HEIGHT = 190;
const MAX_ZOOM = 4;

/** La planche entière et sa découpe : on voit aussitôt si les dimensions des frames sont justes. */
export class SheetView {
  readonly canvas = h('canvas', { class: 'sheet', attrs: { role: 'img', 'aria-label': 'Planche de sprites et sa découpe' } });
  private shown = '';

  draw(sheet: SpriteSheet, frame: number, direction: Direction, maxWidth: number): void {
    const { image, frameWidth, frameHeight, frameCount } = sheet;
    const current = sheet.frameRect(frame, direction);
    // Rien n'a bougé depuis la dernière image : inutile de redessiner.
    const signature = [sheet.path, image.width, image.height, frameWidth, frameHeight, frameCount, current.x, current.y, sheet.def.rowOrder, maxWidth, window.devicePixelRatio].join();
    if (signature === this.shown) return;
    this.shown = signature;

    const fit = Math.min((maxWidth * window.devicePixelRatio) / image.width, (MAX_HEIGHT * window.devicePixelRatio) / image.height, MAX_ZOOM * window.devicePixelRatio);
    const zoom = fit >= 1 ? Math.floor(fit) : fit;
    const { canvas } = this;
    canvas.width = Math.max(1, Math.round(image.width * zoom));
    canvas.height = Math.max(1, Math.round(image.height * zoom));
    canvas.style.width = `${canvas.width / window.devicePixelRatio}px`;
    const context = canvas.getContext('2d');
    if (!context) return;
    context.imageSmoothingEnabled = false;
    context.drawImage(image, 0, 0, canvas.width, canvas.height);

    const rows = sheet.mode === 'grid_4dir' ? Math.min(4, Math.floor(image.height / frameHeight)) : 1;
    const outline = (x: number, y: number, color: string, line: number): void => {
      context.strokeStyle = color;
      context.lineWidth = line;
      context.strokeRect(x * zoom + line / 2, y * zoom + line / 2, frameWidth * zoom - line, frameHeight * zoom - line);
    };
    // Zone de l'image qu'aucune frame n'utilise : assombrie.
    context.fillStyle = 'rgba(61, 40, 65, 0.55)';
    context.fillRect(frameWidth * frameCount * zoom, 0, canvas.width, canvas.height);
    context.fillRect(0, frameHeight * rows * zoom, frameWidth * frameCount * zoom, canvas.height);

    for (let row = 0; row < rows; row++) {
      for (let column = 0; column < frameCount; column++) outline(column * frameWidth, row * frameHeight, GRID_COLOR, 1);
      if (sheet.mode === 'grid_4dir') this.label(context, sheet.def.rowOrder[row] ?? '', (row * frameHeight + 1) * zoom);
    }
    outline(current.x, current.y, FRAME_COLOR, Math.max(2, Math.round(window.devicePixelRatio * 2)));
  }

  private label(context: CanvasRenderingContext2D, text: string, top: number): void {
    const size = Math.round(10 * window.devicePixelRatio);
    context.font = `600 ${size}px ui-monospace, Menlo, Consolas, monospace`;
    context.textBaseline = 'top';
    context.fillStyle = 'rgba(24, 18, 38, 0.82)';
    context.fillRect(0, top, context.measureText(text).width + size * 0.6, size * 1.3);
    context.fillStyle = '#ffffff';
    context.fillText(text, size * 0.3, top + size * 0.15);
  }
}
