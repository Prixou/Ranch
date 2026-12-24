import type { ProceduralMotion } from '../assets/bank';

/** Petit rebond des Pokémon dont l'animation manque, en pixels. */
export function proceduralLift(motion: ProceduralMotion | null, time: number): number {
  if (motion === 'bounce') return Math.abs(Math.sin(time * 10)) * 3;
  if (motion === 'joy') return Math.abs(Math.sin(time * 7)) * 8;
  return 0;
}
