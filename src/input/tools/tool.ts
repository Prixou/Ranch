import type { Point } from '../../core/types';
import type { ToolPreview } from '../../render/renderer';

export interface PointerPoint {
  /** Position dans le canvas, en pixels physiques. */
  screen: Point;
  world: Point;
  /** Position dans la page, pour savoir quel élément de l'interface est sous le curseur. */
  client: Point;
  /** Instant de l'événement, en millisecondes. */
  time: number;
}

/**
 * Un outil de la barre. Le contrôleur d'entrées distingue pour lui les gestes : si `grab` ne
 * saisit rien, un glissement déplace la vue et un appui bref devient un `click`.
 */
export interface Tool {
  /** Début d'appui ; renvoie `true` si l'outil saisit quelque chose. */
  grab?(point: PointerPoint): boolean;
  /** Suit le curseur tant que quelque chose est saisi (`hasMoved` : glissement, ou appui prolongé au doigt). */
  move?(point: PointerPoint, hasMoved: boolean): void;
  drop?(point: PointerPoint, hasMoved: boolean): void;
  /** Geste interrompu (perte de focus, appel système) : tout remettre en place. */
  cancel?(): void;
  click?(point: PointerPoint): void;
  /** Utilise l'outil sans geste, au point visé : c'est ce que font les raccourcis clavier. */
  use?(at: Point): void;
  /** Vrai si l'aperçu reste sous le doigt pendant le geste, comme pour un objet porté. */
  readonly isPainting?: boolean;
  preview?(point: PointerPoint): ToolPreview | null;
  cursor(point: PointerPoint | null): string;
  /** Vrai pendant qu'un objet est porté : la vue défile quand on approche du bord. */
  readonly isCarrying: boolean;
}
