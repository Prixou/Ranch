import { DIRECTIONS, SPRITE_MODES, type Direction, type SpriteDef } from '../core/types';
import type { Reader } from './reader';

const DEFAULT_FPS = 6;
export const DEFAULT_ROW_ORDER: readonly Direction[] = ['down', 'left', 'right', 'up'];

/** Une image fixe, montrée en entier. */
export const wholeImage = (file: string): SpriteDef => ({ file, mode: 'single_png', frameWidth: null, frameHeight: null, frameCount: 1, fps: 0, rowOrder: [...DEFAULT_ROW_ORDER] });

/** Un ordre de lignes valide cite une et une seule fois chacune des quatre directions. */
function isRowOrder(value: unknown): value is Direction[] {
  return Array.isArray(value) && value.length === 4 && DIRECTIONS.every((direction) => value.includes(direction));
}

/** Lit les champs communs à toute image du jeu : file, mode, frameWidth, frameHeight, frameCount, fps, rowOrder. */
export function readSprite(reader: Reader, defaultFile: string): SpriteDef {
  const mode = reader.choice('mode', SPRITE_MODES, 'single_png');
  const rowOrder = reader.raw('rowOrder');
  if (rowOrder !== undefined && !isRowOrder(rowOrder)) {
    reader.warn('« rowOrder » doit contenir une fois chacun : "down", "left", "right", "up"');
  }
  const size = { min: 1, max: 4096, integer: true };
  // Lu dans tous les modes : resté dans le bloc d'une image fixe, il est sans effet mais pas inconnu.
  const frameCount = reader.optionalNumber('frameCount', { min: 1, max: 256, integer: true });
  return {
    file: reader.text('file', defaultFile),
    mode,
    frameWidth: reader.optionalNumber('frameWidth', size),
    frameHeight: reader.optionalNumber('frameHeight', size),
    frameCount: mode === 'single_png' ? 1 : frameCount,
    fps: reader.number('fps', DEFAULT_FPS, { min: 0, max: 60 }),
    rowOrder: isRowOrder(rowOrder) ? [...rowOrder] : [...DEFAULT_ROW_ORDER],
  };
}
