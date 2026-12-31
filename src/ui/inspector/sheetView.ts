import { rowOf } from '../../assets/directions';
import type { ImageSource } from '../../assets/pixels';
import type { SpriteSheet } from '../../assets/sheet';
import { DIRECTIONS, type Direction } from '../../core/types';
import { h } from '../dom';

const GRID_COLOR = '#35e4ff';
const FRAME_COLOR = '#ff2d2d';
const LABEL_BACKGROUND = '#35336a';
const LABEL_COLOR = '#fff4dc';
const LABEL_SIZE = 12;
const MAX_HEIGHT = 300;
const MAX_ZOOM = 4;
const NAMES: Record<Direction, string> = { down: 'face', right: 'droite', up: 'dos', left: 'gauche' };

/** La planche du mouvement affiché, une ligne par direction : on voit aussitôt laquelle est à l'écran. */
export class SheetView {
  readonly canvas = h('canvas', { class: 'sheet', attrs: { role: 'img', 'aria-label': 'Planche de l’animal et sa découpe' } });
  private shown = '';
  private shownImage: ImageSource | null = null;

  draw(sheet: SpriteSheet, frame: number, direction: Direction, maxWidth: number): void {
    const { image, frameWidth, frameHeight, frameCount, height } = sheet;
    const current = sheet.frameRect(frame, direction);
    const { x: left, y: top } = sheet.frameAtTurn(0, 0);
    // Rien n'a bougé depuis la dernière image : inutile de redessiner. Un fichier relu donne toujours une image neuve.
    const signature = [sheet.path, top, current.x, current.y, maxWidth, window.devicePixelRatio].join();
    if (signature === this.shown && image === this.shownImage) return;
    this.shown = signature;
    this.shownImage = image;

    const { canvas } = this;
    const context = canvas.getContext('2d');
    if (!context) return;
    const density = window.devicePixelRatio;
    const font = `600 ${Math.round(LABEL_SIZE * density)}px ui-monospace, Menlo, Consolas, monospace`;
    context.font = font;
    // Le nom des quatre grandes directions s'écrit à gauche de la planche, sans rien recouvrir.
    const names = sheet.isAnimal ? DIRECTIONS.map((one) => ({ name: NAMES[one], row: rowOf(one) })) : [];
    const gutter = names.length > 0 ? Math.ceil(Math.max(...names.map(({ name }) => context.measureText(name).width)) + LABEL_SIZE * density) : 0;
    const width = frameWidth * frameCount;
    const fit = Math.min((maxWidth * density - gutter) / width, (MAX_HEIGHT * density) / height, MAX_ZOOM * density);
    const zoom = fit >= 1 ? Math.floor(fit) : fit;
    canvas.width = gutter + Math.max(1, Math.round(width * zoom));
    canvas.height = Math.max(1, Math.round(height * zoom));
    canvas.style.width = `${canvas.width / density}px`;
    context.fillStyle = LABEL_BACKGROUND;
    context.fillRect(0, 0, gutter, canvas.height);
    context.fillStyle = LABEL_COLOR;
    context.font = font;
    context.textBaseline = 'middle';
    for (const { name, row } of names) context.fillText(name, (LABEL_SIZE * density) / 2, (row + 0.5) * frameHeight * zoom);

    context.translate(gutter, 0);
    context.imageSmoothingEnabled = false;
    context.drawImage(image, left, top, width, height, 0, 0, canvas.width - gutter, canvas.height);
    const outline = (x: number, y: number, color: string, line: number): void => {
      context.strokeStyle = color;
      context.lineWidth = line;
      context.strokeRect((x - left) * zoom + line / 2, (y - top) * zoom + line / 2, frameWidth * zoom - line, frameHeight * zoom - line);
    };
    for (let y = top; y < top + height; y += frameHeight) {
      for (let column = 0; column < frameCount; column++) outline(left + column * frameWidth, y, GRID_COLOR, 1);
    }
    outline(current.x, current.y, FRAME_COLOR, Math.max(2, Math.round(density * 2)));
  }
}
