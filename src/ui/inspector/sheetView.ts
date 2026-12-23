import type { ImageSource } from '../../assets/pixels';
import type { SpriteSheet } from '../../assets/sheet';
import type { Direction } from '../../core/types';
import { h } from '../dom';

const GRID_COLOR = '#35e4ff';
const FRAME_COLOR = '#ff2d2d';
const LABEL_BACKGROUND = '#35336a';
const LABEL_COLOR = '#fff4dc';
const LABEL_SIZE = 12;
const MAX_HEIGHT = 300;
const MAX_ZOOM = 4;

/** La planche entière et sa découpe : on voit aussitôt si les dimensions des frames sont justes. */
export class SheetView {
  readonly canvas = h('canvas', { class: 'sheet', attrs: { role: 'img', 'aria-label': 'Planche de sprites et sa découpe' } });
  private shown = '';
  private shownImage: ImageSource | null = null;

  draw(sheet: SpriteSheet, frame: number, direction: Direction, maxWidth: number): void {
    const { image, frameWidth, frameHeight, frameCount } = sheet;
    const current = sheet.frameRect(frame, direction);
    // Rien n'a bougé depuis la dernière image : inutile de redessiner. Un fichier relu donne toujours une image neuve.
    const signature = [sheet.path, frameWidth, frameHeight, frameCount, current.x, current.y, sheet.def.rowOrder, maxWidth, window.devicePixelRatio].join();
    if (signature === this.shown && image === this.shownImage) return;
    this.shown = signature;
    this.shownImage = image;

    const { canvas } = this;
    const context = canvas.getContext('2d');
    if (!context) return;
    const density = window.devicePixelRatio;
    const font = `600 ${Math.round(LABEL_SIZE * density)}px ui-monospace, Menlo, Consolas, monospace`;
    context.font = font;
    // En « grid_4dir », le nom de chaque ligne s'écrit à gauche de la planche, sans rien recouvrir.
    const names = sheet.mode === 'grid_4dir' ? sheet.def.rowOrder.slice(0, Math.floor(image.height / frameHeight)) : [];
    const gutter = names.length > 0 ? Math.ceil(Math.max(...names.map((name) => context.measureText(name).width)) + LABEL_SIZE * density) : 0;

    const fit = Math.min((maxWidth * density - gutter) / image.width, (MAX_HEIGHT * density) / image.height, MAX_ZOOM * density);
    const zoom = fit >= 1 ? Math.floor(fit) : fit;
    canvas.width = gutter + Math.max(1, Math.round(image.width * zoom));
    canvas.height = Math.max(1, Math.round(image.height * zoom));
    canvas.style.width = `${canvas.width / density}px`;
    context.fillStyle = LABEL_BACKGROUND;
    context.fillRect(0, 0, gutter, canvas.height);
    context.fillStyle = LABEL_COLOR;
    context.font = font;
    context.textBaseline = 'middle';
    names.forEach((name, row) => context.fillText(name, (LABEL_SIZE * density) / 2, (row + 0.5) * frameHeight * zoom));

    context.translate(gutter, 0);
    context.imageSmoothingEnabled = false;
    context.drawImage(image, 0, 0, canvas.width - gutter, canvas.height);

    const rows = Math.max(1, names.length);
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
    }
    outline(current.x, current.y, FRAME_COLOR, Math.max(2, Math.round(density * 2)));
  }
}
