import type { Point, Rect } from '../../core/types';

/** L'image du meuble, et la tablette : large de 200, profonde de 170. Les mêmes nombres que `scripts/decors/pusher.mjs`, qui sculpte tout le reste. */
export const [WIDE, TALL, FLOOR, DEPTH] = [226, 340, 40, 170];
const [FOCAL, SIN, COS, EYE, MIDDLE] = [293, 0.796, 0.6053, { y: 351.9, z: 243.8 }, 140];
/** Demi-largeur de la tablette ; elle se rétrécit là où les côtés s'ouvrent. */
export const [HALF, NARROW] = [100, 78];
/** Où commencent les barres qui ramènent vers le milieu, puis les trous des côtés. */
export const [BARS, GUTTER] = [84, 114];
/** Cloisons du bord. */
export const FIN = { x: 26, from: 158, thick: 3 };
export const DEN = { x: 6, y: 78 };
/** Positions dessinées du poussoir. */
export const RAM = { x: 18, y: 120, width: 190, height: 94, near: 20, far: 86, count: 34, rise: 10 };
export const REEL = { x: 72, y: 45, size: 24, gap: 5 };
export const SCREENS = [{ x: 16, y: 45 }, { x: 164, y: 45 }] as const;
export const LAMPS = Array.from({ length: 10 }, (_, i) => ({ x: WIDE / 2 + (i - 4.5) * 17, y: 76 }));
export const TEN: Rect = { x: 167, y: 292, width: 48, height: 40 };
/** Tailles dessinées d'une pièce, du fond vers le bord. */
export const SIZES = 5;

/** Un point de l'intérieur, dans l'image du meuble, et l'échelle de ce qui s'y trouve. */
export function seen(x: number, y: number, z: number): Point & { scale: number } {
  const [dy, dz] = [y - EYE.y, z - EYE.z];
  const scale = FOCAL / (-SIN * dy - COS * dz);
  return { x: WIDE / 2 + x * scale, y: MIDDLE - (COS * dy - SIN * dz) * scale, scale };
}
