import type { MinigameId } from '../core/types';
import type { Game } from '../game';
import { ROWS } from '../story/cast';
import { isPlaceOpen } from './chapter';

export type LocalId = 'ranger' | 'lifeguard' | 'showman' | 'shepherd' | 'miner' | 'cook' | 'smith';

/** Un coup de main : un jeu du lieu, joué avec l'animal de celui qui le demande. */
interface Errand {
  readonly game: MinigameId;
  /** Ce qui ne va pas aujourd'hui, et ce qui se passe une fois que c'est réglé : dans l'ordre, puis de nouveau. */
  readonly asks: readonly string[];
  readonly thanks: readonly string[];
}

/** Quelqu'un qui vit dans un lieu ; sa place et son animal sont dans la fiche du lieu (`resident`), son histoire dans folk.ts. */
export interface Local {
  /** Sa page du carnet, et son portrait. */
  readonly id: LocalId;
  readonly place: string;
  /** Sa ligne sur la planche des marcheurs. */
  readonly row: number;
  /** `null` : jamais besoin de personne. */
  readonly errand: Errand | null;
}

export const LOCALS: readonly Local[] = [
  {
    id: 'ranger',
    place: 'forest',
    row: ROWS.ranger,
    errand: {
      game: 'berries',
      asks: [
        'La mangeoire de la forêt est vide. Rallonge sait où sont les meilleures branches, mais elles sont hautes, et ses pattes sont courtes.',
        'Les animaux du bois préparent l’hiver, même en été. Il leur faut des baies, et Rallonge n’a pas de bras.',
        'Il reste des baies tout en haut, là où personne ne monte. Rallonge a déjà essayé. Deux fois.',
      ],
      thanks: ['Elle compte les baies, une par une. Le compte est bon !', 'La mangeoire est pleine. Rallonge a goûté, pour vérifier. Sa queue remue encore.', 'Elle range le panier, et note quelque chose dans son calepin. Sûrement un chiffre.'],
    },
  },
  {
    id: 'lifeguard',
    place: 'beach',
    row: ROWS.lifeguard,
    errand: {
      game: 'fishing',
      asks: [
        'Bouée voudrait du poisson pour son goûter. Le maître-nageur aimerait l’aider, mais il faudrait s’approcher de l’eau.',
        'Des poissons viennent chatouiller les pieds des baigneurs. Il faudrait les emmener plus loin, tout doucement.',
        'Il a promis un poisson à Bouée. Il regarde la mer. La mer le regarde.',
      ],
      thanks: ['Il applaudit très fort, sans quitter le sable sec.', 'La baignade est de nouveau tranquille. Il siffle un petit air de victoire.', 'Bouée a mangé pour trois. Il flotte sans rien faire, maintenant.'],
    },
  },
  { id: 'showman', place: 'fair', row: ROWS.showman, errand: null },
  {
    id: 'shepherd',
    place: 'mountain',
    row: ROWS.shepherd,
    errand: {
      game: 'herd',
      asks: [
        'Il s’est endormi en les comptant, et les moutons en ont profité. Refuge est prêt : il ne manque que quelqu’un d’éveillé.',
        'La barrière est restée ouverte. Ce doit être le vent. Refuge regarde ailleurs.',
        'Les moutons ont trouvé de l’herbe meilleure, un peu trop loin. C’est l’heure de rentrer.',
      ],
      thanks: ['Il les recompte un par un, et s’endort au septième.', 'Tout le monde est rentré. Il ferme la barrière, puis vérifie. Puis vérifie encore.', 'Refuge a sauvé tout le troupeau, et un caillou. Il est très fier. Le berger le sera aussi, dès qu’il se réveillera.'],
    },
  },
  {
    id: 'miner',
    place: 'cave',
    row: ROWS.miner,
    errand: {
      game: 'cart',
      asks: [
        'Ses cristaux attendent au fond de la mine. Boussole veut bien prendre le wagonnet : lui, au moins, sait où il va. Il suit les rails.',
        'Un wagonnet plein est resté là-bas. Ou peut-être de l’autre côté. Les flèches ne sont pas d’accord entre elles.',
        'Il lui faut des cristaux pour éclairer son chemin. Enfin, ses chemins.',
      ],
      thanks: ['Il range les cristaux dans son casque. Puis dans ses poches. Puis dans ses bottes.', 'Boussole montre le nord, puis elle part au sud. C’est sa façon de dire merci.', 'Il y voit bien mieux. Il repart aussitôt, dans la mauvaise direction.'],
    },
  },
  {
    id: 'cook',
    place: 'snow',
    row: ROWS.cook,
    errand: {
      game: 'slide',
      asks: [
        'Sa soupe refroidit, et le chalet est tout en bas de la piste. Baron veut bien la livrer en luge. Il a promis de ne pas y goûter.',
        'On attend la soupe au chalet. C’est Baron qui tient la marmite. Il a déjà lissé sa moustache. C’est un peu inquiétant.',
        'Les skieurs ont faim. Il faut descendre la soupe, vite, et sans en renverser.',
      ],
      thanks: ['La soupe est arrivée chaude. Presque toute. Baron s’essuie la moustache.', 'Au chalet, tout le monde en a repris. Elle vous en garde un bol.', 'Elle remplit déjà la marmite suivante. Baron attend qu’on lui souhaite bon appétit.'],
    },
  },
  {
    id: 'smith',
    place: 'volcano',
    row: ROWS.smith,
    errand: {
      game: 'bricks',
      asks: [
        'Un mur de pierre bouche l’entrée de sa forge. Enclume a une boule de lave, un bouclier, et beaucoup d’enthousiasme.',
        'Il lui faut du bon métal, et il est derrière ce mur. Le mur, lui, n’est pas au courant.',
        'Quelqu’un a encore construit un mur au mauvais endroit. C’était peut-être lui.',
      ],
      thanks: ['Il ramasse un bloc, le soupèse, et sourit dans sa barbe.', 'Le métal est parfait. Il a déjà une idée de clé.', 'Enclume tape du pied. Trois coups sourds, un silence, trois coups sourds. C’est un compliment.'],
    },
  },
];

export const localOf = (row: number): Local | undefined => LOCALS.find((one) => one.row === row);

/** Ce que rapporte un coup de main, selon la médaille. */
export const WAGES = { bronze: 15, silver: 25, gold: 40 } as const;
/** Les premiers jours sont bien assez remplis. */
const FIRST_DAY = 3;
const HELPED = 'help';

/** Combien de fois on a aidé cette personne. */
export const helpsOf = ({ carnet }: Game, id: LocalId): number => carnet.count(`${HELPED}:${id}`);

/** Le jour décide entre ceux que l'on a autant aidés. */
const draw = (id: string, day: number): number => {
  let value = day * 7919;
  for (const letter of id) value = (value * 31 + letter.charCodeAt(0)) % 1_000_003;
  return value;
};

/** Qui a besoin de nous aujourd'hui : une seule personne, celle que l'on a le moins aidée, dans un lieu déjà ouvert. */
export function askerOf(game: Game): Local | null {
  const { carnet, tutorial, world } = game;
  const { day } = world.clock;
  if (tutorial || day < FIRST_DAY || carnet.isDone(HELPED)) return null;
  const open = LOCALS.filter(({ errand, place }) => errand && isPlaceOpen(place)(game));
  return open.sort((a, b) => helpsOf(game, a.id) - helpsOf(game, b.id) || draw(a.id, day) - draw(b.id, day))[0] ?? null;
}

/** C'est fait : l'histoire de cette personne avance, et plus personne n'a besoin de nous avant demain. */
export function giveHand({ carnet }: Game, id: LocalId): void {
  carnet.tick(HELPED);
  carnet.tick(`${HELPED}:${id}`);
}
