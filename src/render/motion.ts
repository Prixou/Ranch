import type { ProceduralMotion } from '../assets/bank';
import type { Actor } from '../world/actor';

export interface Deformation {
  scaleX: number;
  scaleY: number;
  /** Hauteur ajoutée, en pixels du monde. */
  lift: number;
  /** Inclinaison, en radians. */
  lean: number;
}

/** Distance parcourue entre deux rebonds de marche, relative au gabarit de la créature. */
const STEP_LENGTH = 1.5;

/** Animation calculée pour les images fixes et les états dont le fichier manque. */
export function proceduralDeformation(motion: ProceduralMotion | null, actor: Actor): Deformation {
  const time = actor.poseTime;
  switch (motion) {
    case 'breathe': {
      const breath = Math.sin(time * 2.6) * 0.02;
      return { scaleX: 1 - breath * 0.7, scaleY: 1 + breath, lift: 0, lean: 0 };
    }
    case 'bounce': {
      const step = actor.stride / (actor.species.hitboxRadius * STEP_LENGTH);
      const height = Math.abs(Math.sin(Math.PI * step));
      // Écrasée au contact du sol, étirée au sommet du bond.
      const stretch = height * 0.16 - 0.08;
      return { scaleX: 1 - stretch * 0.8, scaleY: 1 + stretch, lift: height * actor.species.hitboxRadius * 0.34, lean: Math.sin(Math.PI * step) * 0.05 };
    }
    case 'doze': {
      const breath = Math.sin(time * 1.5) * 0.025;
      return { scaleX: 1.08 - breath * 0.6, scaleY: 0.86 + breath, lift: 0, lean: 0 };
    }
    case 'joy':
      return { scaleX: 1, scaleY: 1 + Math.sin(time * 14) * 0.05, lift: 0, lean: Math.sin(time * 18) * 0.09 };
    default:
      return { scaleX: 1, scaleY: 1, lift: 0, lean: 0 };
  }
}
