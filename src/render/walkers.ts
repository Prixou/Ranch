import type { LoadedImage } from '../assets/loader';
import type { Rect } from '../core/types';
import type { Walker } from '../world/partings';
import type { Camera } from './camera';

/** Une case de la planche, en pixels ; ses quatre pas se suivent, direction après direction. */
const CELL = { width: 32, height: 44 } as const;
const STEPS = 4;
/** Lignes vides sous les pieds. */
const MARGIN = 3;
/** Distance d'un pas, en pixels du monde. */
const STRIDE = 9;

/** Sa case sur la planche. Elle montre cinq directions ; celles de gauche se lisent en miroir. */
export function walkerCell({ row, direction8, stride, isWalking }: Pick<Walker, 'row' | 'direction8' | 'stride' | 'isWalking'>): { cell: Rect; margin: number; isMirrored: boolean } {
  const isMirrored = direction8 > 4;
  const column = isMirrored ? 8 - direction8 : direction8;
  const pose = isWalking ? Math.floor(stride / STRIDE) % STEPS : 0;
  return { cell: { x: (column * STEPS + pose) * CELL.width, y: row * CELL.height, ...CELL }, margin: MARGIN, isMirrored };
}

/** Quelqu'un d'une famille, ou de passage. */
export function drawWalker(context: CanvasRenderingContext2D, camera: Camera, sheet: LoadedImage | null, walker: Walker, opacity: number): void {
  if (!sheet || opacity <= 0) return;
  const { z = 0 } = walker;
  const { cell, isMirrored } = walkerCell(walker);
  const [width, height] = [CELL.width * camera.zoom, CELL.height * camera.zoom];
  const foot = camera.toScreen({ x: walker.x, y: walker.y - z });
  context.save();
  context.globalAlpha = opacity;
  context.translate(Math.round(foot.x), Math.round(foot.y) + MARGIN * camera.zoom);
  if (isMirrored) context.scale(-1, 1);
  context.drawImage(sheet.bitmap, cell.x, cell.y, cell.width, cell.height, -width / 2, -height, width, height);
  context.restore();
}

/** Une case de la bulle : aucun point, un, deux, puis trois. */
const BUBBLE = { width: 36, height: 28 } as const;
/** Du sol à la pointe de la bulle, au-dessus d'un chapeau. */
export const HEAD = 40;

/** Il y a quelque chose à remarquer chez lui : ses trois points arrivent, restent un moment, et recommencent. */
const HINT = { dots: [0, 1, 2, 3, 3, 3, 3, 3], pace: 2.6 } as const;

/** La bulle de quelqu'un qui se tait, ses points arrivés un par un ; `time` : sur une photo, on ne montre pas ce qu'il reste à remarquer. */
export function drawThought(context: CanvasRenderingContext2D, camera: Camera, sheet: LoadedImage | null, { x, y, z = 0, dots, hasMore }: Walker, time: number | null): void {
  const shown = dots ?? (hasMore && time !== null ? HINT.dots[Math.floor(time * HINT.pace) % HINT.dots.length]! : undefined);
  if (!sheet || shown === undefined) return;
  const { width, height } = BUBBLE;
  const tip = camera.toScreen({ x, y: y - z - HEAD });
  context.drawImage(sheet.bitmap, shown * width, 0, width, height, Math.round(tip.x - (width / 2) * camera.zoom), Math.round(tip.y - height * camera.zoom), width * camera.zoom, height * camera.zoom);
}
