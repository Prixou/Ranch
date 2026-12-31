import type { DecorPlacement, WornGround } from '../core/types';
import type { Game } from '../game';
import { OBERGE } from './folk';
import { OBERGE_NIGHTS } from './ranch';

/** L'auberge a son mur, puis un étage : l'enfant d'à côté commence la sienne. Et le hameau est remis à neuf. */
const [OPENING, HAMLET] = [2, 4] as const;

/** Ce que les histoires des uns et des autres ont laissé au ranch et au hameau, à cette étape des travaux. */
export function keepsakes({ carnet, innSteps, content }: Game, step: number): DecorPlacement[] {
  const { tileSize } = content.ranch;
  const at = (item: string, x: number, y: number): DecorPlacement => ({ item, x: x * tileSize, y: y * tileSize });
  const nights = carnet.count(OBERGE_NIGHTS);
  const story = nights >= OBERGE.sign ? 3 : nights >= OBERGE.plan ? 2 : 1;
  return [
    ...(step >= OPENING ? [at(`oberge_${story}`, 18.35, 4.6)] : []),
    ...(step >= innSteps + HAMLET ? [at('salt_crate', 14.35, 4.72), ...(carnet.has('launderer.home') ? [] : [at('hamlet_line', 34.6, 32.6)])] : []),
  ];
}

/** Deux maisons du hameau sont vides, tant que personne n'a eu de raison de s'y installer. */
export function vacant(empty: WornGround, { carnet }: Game): WornGround {
  const [worn, absent] = [new Map(empty.worn), new Set(empty.absent)];
  if (carnet.has('launderer.home')) {
    worn.delete('hamlet_thatch');
    absent.delete('hearth_smoke');
    absent.delete('hamlet_washing');
  }
  if (carnet.has('reader.tower')) {
    worn.delete('hamlet_tower');
    absent.delete('tower_smoke');
  }
  return { ...empty, worn, absent };
}
