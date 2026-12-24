import type { PlacedSprite } from './actorSprite';
import type { Camera } from './camera';

const COLOR = '#ffe873';
const OUTLINE = '#2b1b36';
/** Longueur d'un angle du viseur et distance minimale au centre, en pixels du monde. */
const ARM = 7;
const MIN_HALF = 15;

/** Viseur : quatre angles qui battent autour de la créature à toucher. */
export function drawTarget(context: CanvasRenderingContext2D, { zoom }: Camera, { sheet, foot, box }: PlacedSprite, time: number): void {
  const scale = box.height / sheet.frameHeight / zoom;
  const { width, height } = sheet.visibleArea;
  const half = Math.round(Math.max(MIN_HALF, (Math.max(width, height) * scale) / 2 + 5) + (Math.sin(time * 14) + 1) * 1.5);
  const middle = { x: foot.x, y: foot.y - Math.round((height * scale) / 2) * zoom };
  // Le contour sombre d'abord, un pixel plus large : lisible sur l'herbe comme sur la neige.
  for (const [color, grow] of [[OUTLINE, 1], [COLOR, 0]] as const) {
    context.fillStyle = color;
    for (const [sx, sy] of [[-1, -1], [1, -1], [-1, 1], [1, 1]] as const) {
      const bar = (length: number, thickness: number): void => {
        const [left, top] = [sx < 0 ? -half : half - length, sy < 0 ? -half : half - thickness];
        context.fillRect(middle.x + (left - grow) * zoom, middle.y + (top - grow) * zoom, (length + grow * 2) * zoom, (thickness + grow * 2) * zoom);
      };
      bar(ARM, 2);
      bar(2, ARM);
    }
  }
}
