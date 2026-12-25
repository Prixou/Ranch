import { MEDALS } from '../core/types';
import type { CreatureRecord, GameContent, ItemDef, Medal, MinigameId, Point, Qualities, Scenery, SoundId, SpeciesDef } from '../core/types';
import type { Stage } from './stage';

export interface Player {
  record: CreatureRecord;
  species: SpeciesDef;
}

/** Tout ce dont un mini-jeu a besoin pour démarrer. */
export interface MinigameSetup {
  stage: Stage;
  /** Le décor y est déjà celui du lieu (voir dressed). */
  content: GameContent;
  scenery: Scenery;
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
  /** Baies ramassées, à mettre au panier du ranch. */
  berries?: number;
  /** Score d'une attraction, pour battre son record. */
  points?: number;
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
  /** `isTouch` : au doigt, un appui peut être le début d'un glissement. */
  press(point: Point, isTouch?: boolean): void;
  move?(point: Point): void;
  /** Le doigt ou le bouton se relève. */
  release?(): void;
  /** Flèches, pour jouer au clavier. */
  steer?(direction: -1 | 0 | 1): void;
  /** Espace, dans un jeu où l'on vise ; sinon, il vaut un appui au milieu de l'écran. */
  strike?(): void;
}

export interface MinigameInfo {
  title: string;
  /** Le but, en une phrase. */
  goal: string;
  rules: readonly string[];
  /** Pour les jeux qui demandent un ami du ranch : à qui l'on fait appel, et les qualités qui l'aident. */
  friend: { question: string; missing: string; qualities: readonly (keyof Qualities)[] } | null;
  /** Espèces croisées pendant la partie, dont il faut les images. */
  cast?: readonly string[];
  /** Pour une attraction : ce dont un Pokémon a envie (« veut … »), ce que l'on compte, et combien il en faut pour chaque médaille. */
  attraction?: { wish: string; unit: string; medalAt: Record<Medal, number> };
}

export const MINIGAME_INFO: Record<MinigameId, MinigameInfo> = {
  race: {
    title: 'Poursuite',
    goal: 'Rattrapez-le avant qu’il ne soit à l’abri.',
    rules: ['Changez de couloir : votre ami suit la souris, ou glissez le doigt à gauche et à droite (ou les flèches).', 'Évitez les obstacles et ramassez les baies pour accélérer.', 'Juste derrière lui, touchez l’écran ou cliquez (ou Espace) pour bondir et l’attraper.'],
    friend: { question: 'Qui courra pour vous ?', missing: 'Il faut un ami au ranch pour courir. Jouez d’abord avec un Pokémon d’un autre caractère.', qualities: ['speed', 'jump'] },
  },
  hide: {
    title: 'Cache-cache',
    goal: 'Attrapez-le jusqu’à trois fois avant la fin du temps.',
    rules: ['Suivez ses traces en faisant glisser la carte, puis touchez la cachette où ça bouge.', 'Il s’enfuit : touchez-le pendant qu’il court !', 'Trop tard ? Touchez la cachette où il vient d’entrer, et il repart. Une prise suffit pour gagner.'],
    friend: null,
  },
  berries: {
    title: 'Baie perchée',
    goal: 'Attrapez un maximum de baies dans le panier.',
    rules: ['Une baie qui tremble va tomber : glissez le panier dessous.', 'Laissez tomber les pommes de pin et les noix de coco !', 'Vos baies vont au panier du ranch, pour le décorer.'],
    friend: null,
  },
  ball: {
    title: 'Jeu de balle',
    goal: 'Tenez 30 échanges avec lui.',
    rules: ['Un cercle se referme là où la balle arrive. Dès qu’il se referme sur elle, touchez-la (ou cliquez, ou appuyez sur Espace) : votre main la renvoie.', 'Pile au bon moment, c’est « Parfait ! », et l’échange compte double.', 'Il a plus d’un tour dans son sac : balles hautes, rapides ou tournantes. Vous pouvez en perdre deux ; à la troisième, c’est fini.'],
    friend: null,
  },
  treasure: {
    title: 'Trésor',
    goal: 'Déterrez les six trésors avant d’avoir usé tous vos coups de pelle.',
    rules: ['Touchez le sol (ou cliquez) pour creuser. Le fanion répond : bleu, c’est froid ; jaune, tiède ; orange, vous chauffez ; rouge, vous brûlez !', 'Il vient flairer le trou, puis fait quelques pas vers le trésor. Suivez ses traces : plus vous êtes près, plus elles sont sûres.', 'Trouvé en deux coups, un trésor rend un coup de pelle. Gare aux vagues et au vent, qui effacent tout !'],
    friend: null,
  },
  surf: {
    title: 'Surf',
    goal: 'Menez-le sur sa vague jusqu’à la plage, en ramassant des étoiles.',
    rules: ['Tenez le doigt ou le bouton (ou Espace) : il monte la vague. Lâchez : il redescend.', 'Prenez de l’élan depuis le creux jusqu’à la crête pour sauter. En l’air, tenez pour une vrille, puis lâchez pour se rétablir : 3 points par tour.', 'Évitez ou sautez les rochers, et gare aux bulles : un Magicarpe va bondir ! À la troisième chute, c’est fini.'],
    friend: null,
    cast: ['pokemon_0129'],
  },
  fishing: {
    title: 'Pêche',
    goal: 'Attrapez le plus de poissons possible en une minute.',
    rules: ['Touchez l’eau tout près d’une ombre, puis patientez. Plus l’ombre est grosse, plus elle rapporte.', 'Quand le bouchon plonge et que le « ! » apparaît, touchez vite (ou Espace). Trop tôt, il s’enfuit.', 'Tenez pour ramener la ligne, et lâchez dès qu’il se débat : si la jauge se remplit, la ligne casse.'],
    friend: null,
    cast: ['pokemon_0129', 'pokemon_0370', 'pokemon_0223', 'pokemon_0211', 'pokemon_0320'],
  },
  vine: {
    title: 'Liane',
    goal: 'Volez de liane en liane, le plus loin possible.',
    rules: ['Touchez l’écran, cliquez ou appuyez sur Espace quand votre ami passe dans l’étoile : il s’envole vers la liane suivante.', 'Pile dans l’étoile, c’est « Parfait ! ». Trois de suite donnent un grand élan.', 'Une liane usée casse vite. S’il tombe, il remonte, mais le temps passe.'],
    friend: { question: 'Qui se balancera ?', missing: 'Il faut un ami au ranch pour se balancer.', qualities: ['jump', 'technique'] },
    attraction: { wish: 'faire de la liane', unit: 'liane', medalAt: { bronze: 8, silver: 18, gold: 32 } },
    cast: ['pokemon_0012', 'pokemon_0114', 'pokemon_0167'],
  },
};

/** Temps d'attente avant le signal de départ, en secondes. */
export const READY_TIME = 1.3;
const GO_TIME = 0.7;

/** « Prêt ? », puis « Partez ! » qui s'envole quand le jeu a déjà commencé. */
export function drawSignal(stage: Stage, elapsed: number, y: number): void {
  if (elapsed < READY_TIME) stage.text('Prêt ?', stage.width / 2, y, { size: 36 + Math.max(0, 0.2 - elapsed) * 60 });
  else if (elapsed < READY_TIME + GO_TIME) {
    const age = (elapsed - READY_TIME) / GO_TIME;
    stage.text('Partez !', stage.width / 2, y - age * 10, { size: 44 + age * 6, color: '#ffe873', alpha: 1 - age ** 3 });
  }
}

/** Médaille que vaut un score à une attraction. */
export function medalFor(game: MinigameId, points: number): Medal | null {
  const needed = MINIGAME_INFO[game].attraction?.medalAt;
  return (needed && [...MEDALS].reverse().find((medal) => points >= needed[medal])) ?? null;
}

export const MEDAL_LABEL: Record<Medal, string> = { bronze: 'Médaille de bronze', silver: 'Médaille d’argent', gold: 'Médaille d’or' };

export const decorOf = ({ items }: GameContent, id: string): ItemDef | undefined => items.decorations.get(id);
