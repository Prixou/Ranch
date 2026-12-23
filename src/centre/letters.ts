import { pick, randomBetween } from '../core/math';
import type { Character } from '../core/types';

const MINUTE = 60_000;
/** Attente avant chaque lettre, en minutes : la première rassure vite, les autres prennent leur temps. */
const DELAYS: readonly (readonly [number, number])[] = [[2, 5], [25, 60], [180, 600], [1440, 4320]];
export const LETTERS_PER_FAMILY = DELAYS.length;
export const SCENES = 4;

export const nextLetterAt = (sent: number, now: number): number | null => (DELAYS[sent] ? now + randomBetween(...DELAYS[sent]) * MINUTE : null);

const FIRST = [
  '{nom} a visité toutes les pièces, puis s’est endormi au milieu du couloir. Il est déjà chez lui.',
  'Premier soir à la maison : {nom} a choisi son coin, et personne n’a osé le contredire.',
  'Le voyage s’est très bien passé. {nom} a regardé le paysage tout du long.',
];

const LAST = [
  'Voilà déjà un bon moment que {nom} vit avec nous. On ne se souvient plus très bien de la vie d’avant.',
  'Nous avons fêté l’arrivée de {nom} avec un grand gâteau. Il en a mangé la moitié.',
  '{nom} a maintenant sa photo dans l’entrée, entre les grands-parents et la mer.',
];

const DAILY: Record<Character, readonly string[]> = {
  fast: ['{nom} arrive toujours à la porte avant nous. On a renoncé à faire la course.', 'Le facteur a trouvé son maître : {nom} l’accompagne jusqu’au bout de la rue.'],
  shy: ['Au début {nom} restait derrière le rideau. Hier, il est venu s’asseoir à côté de nous.', '{nom} a montré sa cachette secrète à la petite dernière. C’est un grand honneur.'],
  greedy: ['On a dû mettre les confitures plus haut. {nom} a appris à grimper.', '{nom} connaît l’heure du goûter mieux que l’horloge du salon.'],
  playful: ['Toutes les chaussettes de la maison sont devenues des jouets. {nom} vous salue.', '{nom} a inventé un jeu dont lui seul connaît les règles. Il gagne à chaque fois.'],
  wary: ['L’orage a grondé, et {nom} est venu se blottir contre nous. On a veillé ensemble.', '{nom} n’a plus peur de l’aspirateur. Enfin, presque plus.'],
  cheerful: ['{nom} chante le matin. Faux, mais avec tellement de cœur.', 'Même les voisins viennent voir {nom} quand ils ont le cafard.'],
  curious: ['{nom} a ouvert tous les tiroirs. On a retrouvé une clé perdue depuis trois ans.', '{nom} passe des heures à regarder la pluie, comme s’il lisait un livre.'],
  clever: ['{nom} sait ouvrir le portail. Il le referme aussi, heureusement.', '{nom} fait semblant de dormir pour qu’on parle de lui.'],
  strong: ['{nom} a déplacé le canapé tout seul. Il est mieux là, en fait.', 'Au jardin, {nom} porte les arrosoirs. Il en est très fier.'],
  anxious: ['{nom} vérifie chaque soir que tout le monde est rentré. Ensuite seulement, il dort.', 'Le doudou que vous aviez donné à {nom} ne le quitte plus.'],
};

/** Texte de la lettre n° `sent` (0 = la première). */
export function writeLetter(sent: number, character: Character, nickname: string, family: string): string {
  const isLast = sent === LETTERS_PER_FAMILY - 1;
  const text = pick(sent === 0 ? FIRST : isLast ? LAST : [DAILY[character][(sent - 1) % 2]!])!;
  const closing = isLast ? ' Merci encore, et bon courage au centre !' : '';
  return `${text.replaceAll('{nom}', nickname)}${closing}\n— Famille ${family}`;
}
