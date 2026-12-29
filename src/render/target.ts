import type { Point, Rect } from '../core/types';
import type { PlacedSprite } from './actorSprite';
import type { Camera } from './camera';

const GOLD = '#ffe873';
const CREAM = '#fff6df';
const OUTLINE = '#2b1b36';
/** Longueur d'un angle du viseur et distance minimale au centre, en pixels du monde. */
const ARM = 7;
const MIN_HALF = 15;
/** Air laissé autour de ce que l'on vise. */
const AIR = 5;

/** Quatre angles autour d'un point, à cette distance de part et d'autre, puis au-dessus et en dessous. */
function drawCorners(context: CanvasRenderingContext2D, zoom: number, middle: Point, across: number, down: number, color: string): void {
  // Le contour sombre d'abord, un pixel plus large : lisible sur l'herbe comme sur la neige.
  for (const [paint, grow] of [[OUTLINE, 1], [color, 0]] as const) {
    context.fillStyle = paint;
    for (const [sx, sy] of [[-1, -1], [1, -1], [-1, 1], [1, 1]] as const) {
      const bar = (length: number, thickness: number): void => {
        const [left, top] = [sx < 0 ? -across : across - length, sy < 0 ? -down : down - thickness];
        context.fillRect(middle.x + (left - grow) * zoom, middle.y + (top - grow) * zoom, (length + grow * 2) * zoom, (thickness + grow * 2) * zoom);
      };
      bar(ARM, 2);
      bar(2, ARM);
    }
  }
}

/** Viseur : quatre angles qui battent autour de la créature à toucher. */
export function drawTarget(context: CanvasRenderingContext2D, { zoom }: Camera, { sheet, foot, box }: PlacedSprite, time: number): void {
  const scale = box.height / sheet.frameHeight / zoom;
  const { width, height } = sheet.visibleArea;
  const half = Math.round(Math.max(MIN_HALF, (Math.max(width, height) * scale) / 2 + AIR) + (Math.sin(time * 14) + 1) * 1.5);
  drawCorners(context, zoom, { x: foot.x, y: foot.y - Math.round((height * scale) / 2) * zoom }, half, half, GOLD);
}

/** Ce que doit montrer la photo que l'on nous demande : un cadre crème en attendant, doré et battant quand c'est le bon moment. */
export function drawViewfinder(context: CanvasRenderingContext2D, camera: Camera, { x, y, width, height }: Rect, isReady: boolean, time: number): void {
  const beat = isReady ? (Math.sin(time * 9) + 1) * 1.5 : 0;
  const halfOf = (size: number): number => Math.round(Math.max(MIN_HALF, size / 2 + AIR) + beat);
  drawCorners(context, camera.zoom, camera.toScreen({ x: Math.round(x + width / 2), y: Math.round(y + height / 2) }), halfOf(width), halfOf(height), isReady ? GOLD : CREAM);
}
