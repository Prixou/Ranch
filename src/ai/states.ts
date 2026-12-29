import type { Actor } from '../world/actor';
import type { World } from '../world/world';

export const STATE_IDS = ['idle', 'wander', 'sleep', 'eat', 'play', 'socialize', 'gather', 'happy', 'held', 'falling', 'depart', 'evolve', 'brood', 'follow', 'bring', 'enjoy', 'fret', 'pose'] as const;
export type StateId = (typeof STATE_IDS)[number];

/**
 * Un comportement de la machine à états. Pour en ajouter un : créer son fichier dans
 * ai/behaviours/, ajouter son identifiant ci-dessus et l'enregistrer dans ai/brain.ts.
 */
export interface Behaviour {
  /** Description affichée dans l'interface (« Noisette fait la sieste »). */
  readonly label: string;
  /** Vrai si le comportement peut être interrompu par une envie (manger, jouer, papoter). */
  readonly interruptible: boolean;
  enter?(self: Actor, world: World): void;
  /** Renvoie l'état suivant, ou `null` pour rester dans l'état courant. */
  update(self: Actor, world: World, dt: number): StateId | null;
  leave?(self: Actor, world: World): void;
}
