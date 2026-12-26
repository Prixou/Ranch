import type { ItemDef, Medal, Rect } from '../core/types';
import type { Stage } from './stage';

/** Une paroi de granit vue d'un peu au-dessus : l'herbe du haut mord sur la pierre, et son pied est à l'ombre. */
export function paintCliff(stage: Stage, wall: ItemDef | undefined, { x, y, width, height }: Rect): void {
  stage.pave(wall, { x, y, width, height });
  // Le haut prend le soleil, le bas s'assombrit.
  stage.fill('rgb(255 246 214 / 16%)', { x, y, width, height: Math.round(height * 0.3) });
  for (const [share, alpha] of [[0.45, 10], [0.25, 14], [0.1, 18]] as const) stage.fill(`rgb(29 20 51 / ${alpha}%)`, { x, y: y + Math.round(height * (1 - share)), width, height: Math.round(height * share) });
  for (let i = 0; i < width; i += 4) {
    const bite = 3 + Math.round(Math.abs(Math.sin(i * 0.37) + Math.sin(i * 0.11 + 1)) * 2.6);
    stage.fill('rgb(29 20 51 / 45%)', { x: x + i, y: y + bite, width: 4, height: 3 });
    stage.carpet('ground', [{ x: x + i, y: y - 1, width: 4, height: bite + 1 }]);
  }
  stage.fill('rgb(29 20 51 / 27%)', { x, y: y + height, width, height: 10 });
  stage.fringe(y + height + 2);
}

/** Médailles d'un jeu de montagne, de l'or au bronze, pour chaque palier. */
export type Scale = readonly (readonly [Medal, number])[];
export const CONFETTI = ['#ffe873', '#ff9ec8', '#94c8f3', '#a8e08a', '#fffdf5'] as const;
export const DUST = ['#e8dcc4', '#c9b79a', '#fffdf5'] as const;
export const GRIT = ['#9a99ad', '#65637f', '#cfd0d9', '#474357'] as const;
