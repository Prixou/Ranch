import { createCanvas } from '../assets/pixels';
import { clamp } from '../core/math';
import type { Rect } from '../core/types';
import { PHOTO_VIEW, type Renderer } from './renderer';

/** Photographie cet endroit de près, sans que la vue du joueur bouge ; `zoom` : pixels de la photo pour un pixel du monde, sinon le plus possible. */
export function snap(renderer: Renderer, area: Rect, zoom?: number): HTMLCanvasElement {
  const { camera, canvas } = renderer;
  const close = zoom ?? Math.max(1, Math.floor(Math.min(canvas.width / area.width, canvas.height / area.height)));
  const [width, height] = [area.width * close, area.height * close];
  const [print, context] = createCanvas(width, height);
  camera.glimpse({ x: area.x + area.width / 2, y: area.y + area.height / 2 }, close, () => {
    renderer.draw(PHOTO_VIEW);
    const corner = camera.toScreen(area);
    const [left, top] = [clamp(Math.round(corner.x), 0, Math.max(0, canvas.width - width)), clamp(Math.round(corner.y), 0, Math.max(0, canvas.height - height))];
    context.drawImage(canvas, left, top, width, height, 0, 0, width, height);
  });
  renderer.draw(PHOTO_VIEW);
  return print;
}
