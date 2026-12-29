import type { Point } from '../core/types';

/** Ce que le joueur peut toucher dans une scène, d'un doigt ou à la souris. */
export interface Grip {
  /** Quelque chose se trouve là : le curseur le montre. */
  isAt(point: Point): boolean;
  /** Le doigt se pose ; vrai s'il a saisi quelque chose. */
  press(point: Point): boolean;
  /** Il bouge ou reste appuyé : à chaque image. */
  drag?(point: Point): void;
  /** Il se lève ; `null` : geste interrompu. */
  release?(point: Point | null): void;
  /** Un objet suit le doigt : près des bords, la vue défile. */
  readonly isCarrying?: boolean;
}
