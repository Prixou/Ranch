import type { LoadedImage } from '../assets/loader';
import type { Walker } from '../world/partings';
import type { Camera } from './camera';

/** Une case de la planche, en pixels ; ses quatre pas se suivent, direction après direction. */
const CELL = { width: 32, height: 44 } as const;
const STEPS = 4;
/** Lignes vides sous les pieds. */
const MARGIN = 3;
/** Distance d'un pas, en pixels du monde. */
const STRIDE = 9;

/** Quelqu'un d'une famille. La planche montre cinq directions ; celles de gauche se lisent en miroir. */
export function drawWalker(context: CanvasRenderingContext2D, camera: Camera, sheet: LoadedImage | null, walker: Walker, opacity: number): void {
  if (!sheet || opacity <= 0) return;
  const { row, direction8, stride, isWalking } = walker;
  const isMirrored = direction8 > 4;
  const column = isMirrored ? 8 - direction8 : direction8;
  const pose = isWalking ? Math.floor(stride / STRIDE) % STEPS : 0;
  const [width, height] = [CELL.width * camera.zoom, CELL.height * camera.zoom];
  const foot = camera.toScreen(walker);
  context.save();
  context.globalAlpha = opacity;
  context.translate(Math.round(foot.x), Math.round(foot.y) + MARGIN * camera.zoom);
  if (isMirrored) context.scale(-1, 1);
  context.drawImage(sheet.bitmap, (column * STEPS + pose) * CELL.width, row * CELL.height, CELL.width, CELL.height, -width / 2, -height, width, height);
  context.restore();
}
