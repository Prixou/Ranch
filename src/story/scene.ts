import type { GardenRecord, RanchConfig } from '../core/types';
import type { Action } from './acting';
import type { Stage } from './stage';

/** Une espèce à préparer avant le lever du rideau, et si c'est sa version chromatique. */
export type Role = readonly [speciesId: string, isChroma: boolean];

/** Une petite scène en plein écran, sans un mot. */
export interface Scene {
  /** Ce que lit un lecteur d'écran. */
  label: string;
  cast: readonly Role[];
  /** La carte où elle se passe, et ce que le joueur y a posé ; sinon, le ranch du temps de papi. */
  ranch?: RanchConfig;
  garden?: GardenRecord;
  /** Un souvenir de papi : l'image prend la couleur des vieilles photos. */
  isMemory?: boolean;
  /** Commence dans le noir et finit rideau baissé. */
  play(stage: Stage): Action;
}
