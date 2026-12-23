import type { CreatureRecord, GameContent, ItemDef, Medal, MinigameId, Point, SoundId, SpeciesDef } from '../core/types';
import type { Stage } from './stage';

export interface Player {
  record: CreatureRecord;
  species: SpeciesDef;
}

/** Tout ce dont un mini-jeu a besoin pour démarrer. */
export interface MinigameSetup {
  stage: Stage;
  content: GameContent;
  /** Pokémon sauvage avec qui l'on joue. */
  wild: Player;
  /** Ami du ranch qui participe, pour les jeux qui en demandent un. */
  friend: Player | null;
  /** 1 = facile ; chaque cran resserre un peu le jeu. */
  difficulty: number;
  play: (sound: SoundId, pitch?: number, volume?: number) => void;
}

export interface Outcome {
  /** `null` : perdu, sans gravité. */
  medal: Medal | null;
  summary: string;
}

/** Une partie en cours. Tout se joue à la main : la souris ou un doigt, jamais un personnage. */
export interface Minigame {
  /** Consigne du moment, affichée en haut de l'écran. */
  readonly hint: string;
  /** Score du moment. */
  readonly score: string;
  /** Renseigné une fois la partie finie. */
  readonly outcome: Outcome | null;
  update(dt: number): void;
  draw(): void;
  press(point: Point): void;
  move?(point: Point): void;
  /** Flèches et espace, pour jouer au clavier. */
  steer?(direction: -1 | 0 | 1): void;
}

export interface MinigameInfo {
  title: string;
  rules: readonly string[];
  needsFriend: boolean;
}

export const MINIGAME_INFO: Record<MinigameId, MinigameInfo> = {
  race: {
    title: 'Course',
    rules: ['Votre ami court tout seul.', 'Touchez l’écran (ou Espace) juste avant un obstacle pour le faire sauter.', 'Un saut au bon moment lui donne des ailes !'],
    needsFriend: true,
  },
  hide: {
    title: 'Cache-cache',
    rules: ['Il se cache cinq fois.', 'Guettez les feuilles qui bougent et ce qui dépasse, puis touchez sa cachette.', 'Vous n’avez droit qu’à quelques essais à chaque fois.'],
    needsFriend: false,
  },
  berries: {
    title: 'Baie perchée',
    rules: ['Touchez l’arbre plusieurs fois pour le secouer.', 'Déplacez le panier pour attraper les baies.', 'Laissez tomber les pommes de pin !'],
    needsFriend: false,
  },
};

export const MEDAL_LABEL: Record<Medal, string> = { bronze: 'Médaille de bronze', silver: 'Médaille d’argent', gold: 'Médaille d’or' };

export const decorOf = ({ items }: GameContent, id: string): ItemDef | undefined => items.decorations.get(id);
