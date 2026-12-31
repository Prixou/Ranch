import { SPRITE_MODES, type SpriteDef } from '../core/types';
import type { Reader } from './reader';

const DEFAULT_FPS = 6;

/** Une image fixe, montrée en entier. */
export const wholeImage = (file: string): SpriteDef => ({ file, mode: 'single_png', frameWidth: null, frameHeight: null, frameCount: 1, fps: 0 });

/** Lit les champs communs à toute image du décor et des objets : file, mode, frameWidth, frameHeight, frameCount, fps. */
export function readSprite(reader: Reader, defaultFile: string): SpriteDef {
  const mode = reader.choice('mode', SPRITE_MODES, 'single_png');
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
  };
}
