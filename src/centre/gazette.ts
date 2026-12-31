import { clamp, pick } from '../core/math';
import { withName } from '../core/text';
import type { ConfidedRecord, LeisureAction, PageRecord, Rect } from '../core/types';
import { householdName } from './families';

/** Autant de numéros gardés que de cadres dans items.json (« front_page ») : le suivant prend la place du plus ancien. */
const KEPT = 12;
/** Le cadre de ce numéro, une fois sa lettre ouverte. */
export const frameOf = ({ issue }: Pick<PageRecord, 'issue'>): string => `front_page_${((issue - 1) % KEPT) + 1}`;
export const isKept = ({ issue }: Pick<PageRecord, 'issue'>, latest: PageRecord): boolean => issue > latest.issue - KEPT;

/** Ce que montre la photo de la une ; `own` : personne ne nous en a donné, la photographe a pris la sienne. */
export interface Scoop {
  kind: 'joy' | 'group' | 'ball' | 'own' | LeisureAction;
  names: readonly string[];
}

/** Un gros titre, et ce qu'on lit dessous. */
type Article = readonly [headline: string, story: string];

const SWINGS: readonly Article[] = [
  ['Ça balance au ranch', '{nom} monte, {nom} descend. Nous avons encore un peu le tournis.'],
  ['{nom} s’envole, puis revient', 'L’opération a été répétée quarante fois. Tout le monde veut essayer.'],
];

const ARTICLES: Partial<Record<Scoop['kind'], readonly Article[]>> = {
  joy: [
    ['Une caresse, et tout va mieux', 'Nous avons compté : une seule suffit à {nom} pour la matinée. Deux, c’est encore mieux.'],
    ['{nom} accepte les caresses, même sans rendez-vous', 'Toute la rédaction a voulu vérifier. La file d’attente fait le tour du ranch.'],
    ['Exclusif : {nom} a souri', 'Nous avons attendu trois heures. Il a suffi d’une caresse.'],
    ['Le bonheur existe, nous l’avons photographié', 'Il s’appelle {nom}, et il habite au ranch.'],
  ],
  group: [
    ['Ils étaient trois, et personne n’a bougé', '{noms} ont tenu la pose. Personne ne sait comment c’est arrivé.'],
    ['Photo de groupe : un seul a fermé les yeux', '{noms} s’accusent entre eux. L’enquête continue.'],
    ['Trois amis, zéro dispute', '{noms} ont même partagé leur ombre.'],
    ['Réunion importante au ranch', '{noms} se sont mis d’accord : le goûter est à quatre heures.'],
  ],
  ball: [
    ['La balle était presque dedans. Dedans quoi ? On cherche', '{nom} a marqué quand même. Tout le monde a applaudi.'],
    ['Match au ranch : {nom} mène, personne ne compte', 'La partie reprendra quand on aura retrouvé les règles.'],
    ['{nom} a la balle, et compte bien la garder', 'Les autres attendent leur tour, assis bien sagement. Enfin, presque.'],
  ],
  own: [
    ['Au ranch, tout est calme. C’est louche', 'Nous avons attendu longtemps. Puis {nom} est passé devant l’objectif.'],
    ['{nom} passait par là', 'Il a bien voulu poser, puis il est reparti comme il était venu.'],
    ['Rien à signaler, sauf {nom}', 'Il ne faisait rien de spécial. Il le faisait très bien.'],
  ],
  slide: [
    ['Record de glissade : deux secondes', '{nom} a aussitôt demandé à recommencer. Le jury aussi.'],
    ['{nom} est descendu, puis remonté, puis descendu', 'On nous dit que cela dure depuis ce matin.'],
  ],
  bounce: [
    ['{nom} a touché le ciel, ou presque', 'Il manquait trois fois rien : la hauteur d’un arbre.'],
    ['Il saute, il saute, et personne ne sait pourquoi', 'Nous avons posé la question à {nom}. Il a répondu en sautant.'],
  ],
  dig: [
    ['Fouilles au ranch : on a trouvé du sable', '{nom} creuse encore. Les spécialistes parlent d’une belle découverte.'],
    ['{nom} cherche un trésor, et trouve un trou', 'C’est un très beau trou. Il en est fier.'],
  ],
  dance: [['{nom} danse, la musique essaie de suivre', 'Nous avons tenu deux minutes. Lui, toute la matinée.']],
  swing: SWINGS,
  seesaw: SWINGS,
  splash: [
    ['{nom} prend un bain, la mare est jalouse', 'L’eau était bonne. Nos chaussures le confirment.'],
    ['Grandes marées au ranch', '{nom} a sauté dedans. Il ne reste presque plus d’eau, mais beaucoup de rires.'],
  ],
  dive: [
    ['Plongeon de {nom} : dix sur dix', 'Le jury a cherché le plongeur pendant une minute. Il rigolait au fond.'],
    ['{nom} a disparu, puis réapparu', 'Il s’est caché dedans tout seul. Il en est ressorti très content.'],
  ],
  nap: [
    ['Grande enquête : qui fait la sieste en plein jour ?', 'Nous avons posé la question à {nom}. Il n’a pas ouvert les yeux.'],
    ['{nom} se repose. Nos lecteurs approuvent', 'Il compte bien continuer demain.'],
  ],
  eat: [
    ['{nom} a tout mangé, et regarde déjà la suite', 'La recette reste secrète. {nom} aussi a refusé de répondre, la bouche pleine.'],
    ['Critique gastronomique : la gamelle du ranch', '{nom} en a repris trois fois. C’est notre meilleure note.'],
  ],
  sit: [
    ['{nom} a trouvé la meilleure place', 'Nous avons demandé si elle était libre. Deux fois.'],
    ['Rien ne presse au ranch', '{nom} regarde passer la journée, et elle passe très bien.'],
  ],
};
/** Pour tout le reste de ce qu'on trouve au ranch. */
const ELSE: readonly Article[] = [['On s’amuse au ranch, et ça se voit', '{nom} a montré l’exemple. Les autres ont suivi.']];

/** Les petites nouvelles du bas de la page. */
const BRIEFS: readonly string[] = [
  'Météo : beau sur le ranch. Partout ailleurs, on verra bien.',
  'Cartes : Lucette gagne encore. Une enquête est ouverte.',
  'Courrier : Escale a livré une lettre tout seul. À la mauvaise adresse, mais tout seul.',
  'À donner : trois kilos de courgettes. Urgent.',
  'Sport : Mollo a terminé la course d’hier.',
  'Cuisine : la recette de la soupe de papi reste secrète. Il l’a oubliée.',
  'Sieste : le championnat est reporté, personne ne s’est réveillé.',
  'Logement : cherche voisins calmes. Signé : Roupille.',
  'Fête foraine : la grande roue tourne toujours dans le même sens. Des lecteurs s’interrogent.',
  'Rectificatif : hier, nous avons écrit que Grognon était fâché. C’est sa tête.',
  'Emploi : un canard veut travailler au journal. Ou un castor. Ou alors, c’était le rédacteur en chef.',
  'Objets trouvés : un parapluie, deux gants gauches, et Boussole, encore perdue.',
  'Horoscope : journée idéale pour adopter quelqu’un.',
  'Faits divers : le bruit de la nuit venait du toit. C’était Plumelune, et la lune était pleine.',
];
/** Une adoption reste une nouvelle pendant autant de jours. */
const FRESH = 4;

const listed = (names: readonly string[]): string => (names.length < 2 ? (names[0] ?? 'Quelqu’un') : `${names.slice(0, -1).join(', ')} et ${names.at(-1)!}`);
const fill = (text: string, names: readonly string[]): string => withName(text.replaceAll('{noms}', listed(names)), names[0] ?? 'Quelqu’un');
/** Ce que l'on n'a pas encore lu dans les numéros gardés, s'il en reste. */
const unread = <Entry>(entries: readonly Entry[], isKnown: (entry: Entry) => boolean): Entry => {
  const fresh = entries.filter((entry) => !isKnown(entry));
  return pick(fresh.length > 0 ? fresh : entries)!;
};

/** Le gros titre et son histoire, jamais les mêmes deux fois de suite. */
export function writeArticle({ kind, names }: Scoop, pages: readonly PageRecord[]): Pick<PageRecord, 'headline' | 'story'> {
  const [headline, story] = unread(ARTICLES[kind] ?? ELSE, ([, text]) => pages.some((page) => text.split(/\{noms?\}/).every((part) => page.story.includes(part))));
  return { headline: fill(headline, names), story: fill(story, names) };
}

/** Une vraie nouvelle du ranch, puis une autre. */
export function writeBriefs({ pages, album, residents, today }: { pages: readonly PageRecord[]; album: readonly ConfidedRecord[]; residents: number; today: number }): string[] {
  const told = pages.flatMap(({ briefs }) => briefs);
  const adoption = album.at(-1);
  const news = adoption && today - (adoption.confidedOn ?? -Infinity) <= FRESH ? `Carnet : ${adoption.nickname} s’installe chez ${householdName(adoption)}. Tout le monde va bien, surtout le canapé.` : null;
  const count = `Ranch : ${residents > 1 ? `ils sont ${residents}` : 'il est tout seul'} ce matin. On a compté deux fois.`;
  return [news && !told.includes(news) ? news : count, unread(BRIEFS, (brief) => told.includes(brief))];
}

/** Largeurs de photo possibles, en pixels du monde ; la hauteur en fait les deux tiers. Seul, un animal a de l'air et du décor autour de lui ; une bande de copains remplit l'image. */
const WIDTHS = [96, 120, 144, 180, 216, 264, 320, 400] as const;
const FILL = { alone: { width: 0.66, height: 0.46 }, together: { width: 0.76, height: 0.72 } } as const;

/** Le cadre de la photo autour de ce qu'elle montre, sans sortir de `view`, ce que le joueur a vu. */
export function framing(focus: Rect, view: Rect, isAlone: boolean): Rect {
  const fill = FILL[isAlone ? 'alone' : 'together'];
  const width = Math.min(WIDTHS.find((one) => focus.width <= one * fill.width && focus.height <= (one * 2 * fill.height) / 3) ?? WIDTHS.at(-1)!, Math.floor(view.width));
  const height = Math.min(Math.round((width * 2) / 3), Math.floor(view.height));
  const middle = { x: focus.x + focus.width / 2, y: focus.y + focus.height * 0.56 };
  return { x: Math.round(clamp(middle.x - width / 2, view.x, view.x + view.width - width)), y: Math.round(clamp(middle.y - height / 2, view.y, view.y + view.height - height)), width, height };
}

/** Ce que l'on garde de la photo, dans un cadre de ce format : ce qu'elle montre, d'assez près. */
export function closeUp({ x, y, width, height }: Rect, frame: { width: number; height: number }, photo: { width: number; height: number }): Rect {
  const scale = clamp(Math.max(2, (width * 1.2) / frame.width, (height * 1.15) / frame.height), 1, Math.min(photo.width / frame.width, photo.height / frame.height));
  const [w, h] = [frame.width * scale, frame.height * scale];
  return { x: clamp(x + width / 2 - w / 2, 0, photo.width - w), y: clamp(y + height / 2 - h / 2, 0, photo.height - h), width: w, height: h };
}
