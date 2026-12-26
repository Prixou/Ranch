import { chance, pick, randomBetween } from '../core/math';
import type { Character, LetterGift, MailConfig } from '../core/types';

/** Lieux des photos jointes aux lettres ; chacun est composé dans src/render/postcard.ts. */
export type PhotoPlace =
  | 'hall' | 'cushion' | 'train' | 'home' | 'cake' | 'portrait'
  | 'race' | 'street' | 'curtain' | 'hideout' | 'shelf' | 'snack' | 'socks' | 'ball' | 'thunder' | 'vacuum'
  | 'morning' | 'neighbours' | 'drawers' | 'rain' | 'gate' | 'nap' | 'sofa' | 'watering' | 'evening' | 'teddy';

/** Un texte, et le lieu de la photo qui l’accompagne. */
type Template = readonly [text: string, place: PhotoPlace];

const MINUTE = 60_000;
const DAY = 1440 * MINUTE;
/** Attente d’une famille avant chaque lettre, en minutes : la première rassure vite, les autres donnent des nouvelles de loin en loin (2 à 4 jours, 1 à 2 semaines, 3 à 4 semaines). */
const DELAYS: readonly (readonly [number, number])[] = [[2, 5], [2880, 5760], [10080, 20160], [30240, 40320]];
/** Passé ce délai, « le premier soir à la maison » n’est plus une nouvelle. */
const FIRST_NEWS = 3 * DAY;
const LETTERS_PER_FAMILY = DELAYS.length;

export const nextLetterAt = (sent: number, now: number): number | null => (DELAYS[sent] ? now + randomBetween(...DELAYS[sent]) * MINUTE : null);

/** Le facteur laisse passer quelques heures entre deux lettres, quel que soit le nombre de familles ; `last` : date de la dernière. */
export const postmanReturnsAt = (last: number, [min, max]: readonly [number, number]): number => last + 60 * MINUTE * (min + ((max - min) * (Math.floor(last) % 997)) / 997);

/** Très rarement, un merci glissé dans l’enveloppe. `keepsakes` : meubles déjà reçus ; on n’en reçoit un deux fois qu’après les avoir tous. */
export function drawGift({ giftChance, furnitureShare, furniture, coins }: MailConfig, stars: number, keepsakes: readonly string[]): LetterGift | null {
  if (!chance(giftChance[stars - 1] ?? 0)) return null;
  const fresh = furniture.filter((id) => !keepsakes.includes(id));
  const item = chance(furnitureShare) ? pick(fresh.length > 0 ? fresh : furniture) : undefined;
  return item ? { kind: 'decor', item } : { kind: 'coins', amount: Math.round(randomBetween(...coins) / 10) * 10 };
}

/** Lettre à écrire ensuite : une famille qui a attendu son tour trop longtemps ne raconte plus l’arrivée. */
export const letterToWrite = (sent: number, confidedAt: number, now: number): number => (sent === 0 && now - confidedAt > FIRST_NEWS ? 1 : sent);

const FIRST: readonly Template[] = [
  ['{nom} a visité toutes les pièces, puis s’est endormi au milieu du couloir. Il est déjà chez lui.', 'hall'],
  ['Premier soir à la maison : {nom} a choisi son coin, et personne n’a osé le contredire.', 'cushion'],
  ['Le voyage s’est très bien passé. {nom} a regardé le paysage tout du long.', 'train'],
];

const LAST: readonly Template[] = [
  ['Voilà déjà un bon moment que {nom} vit avec nous. On ne se souvient plus très bien de la vie d’avant.', 'home'],
  ['Nous avons fêté l’arrivée de {nom} avec un grand gâteau. Il en a mangé la moitié.', 'cake'],
  ['{nom} a maintenant sa photo dans l’entrée, entre les grands-parents et la mer.', 'portrait'],
];

const THANKS = ['P.-S. : nous avons glissé quelque chose pour vous dans l’enveloppe.', 'Acceptez ce petit présent, vous l’avez bien mérité.', 'Voici de quoi vous remercier. Il y a tout notre cœur dedans.'];

const DAILY: Record<Character, readonly Template[]> = {
  fast: [['{nom} arrive toujours à la porte avant nous. On a renoncé à faire la course.', 'race'], ['Le facteur a trouvé son maître : {nom} l’accompagne jusqu’au bout de la rue.', 'street']],
  shy: [['Au début {nom} restait derrière le rideau. Hier, il est venu s’asseoir à côté de nous.', 'curtain'], ['{nom} a montré sa cachette secrète à la petite dernière. C’est un grand honneur.', 'hideout']],
  greedy: [['On a dû mettre les confitures plus haut. {nom} a appris à grimper.', 'shelf'], ['{nom} connaît l’heure du goûter mieux que l’horloge du salon.', 'snack']],
  playful: [['Toutes les chaussettes de la maison sont devenues des jouets. {nom} vous salue.', 'socks'], ['{nom} a inventé un jeu dont lui seul connaît les règles. Il gagne à chaque fois.', 'ball']],
  wary: [['L’orage a grondé, et {nom} est venu se blottir contre nous. On a veillé ensemble.', 'thunder'], ['{nom} n’a plus peur de l’aspirateur. Enfin, presque plus.', 'vacuum']],
  cheerful: [['{nom} chante le matin. Faux, mais avec tellement de cœur.', 'morning'], ['Même les voisins viennent voir {nom} quand ils ont le cafard.', 'neighbours']],
  curious: [['{nom} a ouvert tous les tiroirs. On a retrouvé une clé perdue depuis trois ans.', 'drawers'], ['{nom} passe des heures à regarder la pluie, comme s’il lisait un livre.', 'rain']],
  clever: [['{nom} sait ouvrir le portail. Il le referme aussi, heureusement.', 'gate'], ['{nom} fait semblant de dormir pour qu’on parle de lui.', 'nap']],
  strong: [['{nom} a déplacé le canapé tout seul. Il est mieux là, en fait.', 'sofa'], ['Au jardin, {nom} porte les arrosoirs. Il en est très fier.', 'watering']],
  anxious: [['{nom} vérifie chaque soir que tout le monde est rentré. Ensuite seulement, il dort.', 'evening'], ['Le doudou que vous aviez donné à {nom} ne le quitte plus.', 'teddy']],
};

/** Texte de la lettre n° `sent` (0 = la première). */
export function writeLetter(sent: number, character: Character, nickname: string, family: string, hasGift = false): string {
  const isLast = sent === LETTERS_PER_FAMILY - 1;
  const [text] = pick(sent === 0 ? FIRST : isLast ? LAST : [DAILY[character][(sent - 1) % 2]!])!;
  const closing = isLast ? ' Merci encore, et bon courage au centre !' : '';
  const thanks = hasGift ? ` ${pick(THANKS)}` : '';
  return `${text.replaceAll('{nom}', nickname)}${closing}${thanks}\n— Famille ${family}`;
}

const TEMPLATES = [...FIRST, ...LAST, ...Object.values(DAILY).flat()].map(([text, place]) => ({ parts: text.split('{nom}'), place }));

/** Lieu de la photo d’une lettre, retrouvé d’après son texte : les lettres déjà reçues ont ainsi la leur. */
export function placeOf(letter: string): PhotoPlace {
  return TEMPLATES.find(({ parts }) => parts.every((part) => letter.includes(part)))?.place ?? 'home';
}
