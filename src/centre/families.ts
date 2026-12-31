import { chance, clamp, createUid, lerp, pick, randomBetween, weighted } from '../core/math';
import { capitalized } from '../core/text';
import { TEMPERAMENTS, WEALTHS, type CreatureRecord, type Household, type Rarity, type RequestRecord, type SpeciesDef, type Wealth, type Wish } from '../core/types';
import { TEMPERAMENT_INFO } from './nature';
import { COSY, happinessLimitOf, MAX_LEVEL } from './reputation';

/**
 * Chances de voir venir chaque famille, au premier puis au dernier niveau de réputation, ce qu'elle donne au centre
 * et combien elle fait parler de vous. Les deux dernières sont rares : elles veulent un animal comblé (`happiness`), et ne viennent qu'une fois que c'est possible.
 */
const MEANS: Record<Wealth, { chance: readonly [number, number]; donation: readonly [number, number]; renown: number; happiness?: number }> = {
  modest: { chance: [60, 38], donation: [60, 120], renown: 1 },
  average: { chance: [40, 50], donation: [120, 220], renown: 1 },
  wealthy: { chance: [5, 8], donation: [400, 700], renown: 2, happiness: 90 },
  patron: { chance: [2, 4], donation: [900, 1500], renown: 4, happiness: 95 },
};
/** Les autres familles demandent presque tout ce qu'on peut atteindre à ce moment-là, sans dépasser ce plafond ; au premier niveau, ce que donnent les caresses. */
const ORDINARY = { share: 0.9, max: 80 } as const;
/** Chance qu'un mécène ne jure que par un chromatique. */
const CHROMA_WISH = 0.05;
/** Chance de vouloir une espèce précise ; bien plus faible si elle est rare, car il faut alors des dizaines de sorties. Puis part du lieu d'où il vient parmi les autres envies, dès que l'on peut choisir entre plusieurs. */
const SPECIES_WISH = { ordinary: 0.08, picky: 0.45 } as const;
const RARE_SPECIES_WISH = { ordinary: 0.02, picky: 0.08 } as const;
const HOME_SHARE = 0.4;
/** La couleur est une envie parmi d'autres : elle revient moins souvent que l'allure. */
const COLOURS: readonly string[] = ['bleu', 'brun', 'vert', 'rose', 'violet', 'rouge', 'blanc', 'jaune'];
/** Le don suit les étoiles : une adoption bâclée rapporte peu, une adoption parfaite est une belle somme. */
export const STAR_BONUS = [0, 0.5, 1, 8] as const;
/** Une adoption réussie fait bien plus parler d'elle qu'une adoption hâtive. */
const STAR_RENOWN = [0, 1, 4, 24] as const;
const RARITY_BONUS: Record<Rarity, { donation: number; reputation: number }> = {
  common: { donation: 1, reputation: 1 },
  uncommon: { donation: 1.5, reputation: 2 },
  rare: { donation: 3, reputation: 4 },
};
/** Un chromatique est rarissime : sa famille donne en conséquence. */
export const CHROMA_BONUS = 8;
/** Et tout le monde parle de cette adoption-là : une seule en vaut dix en réputation. */
export const CHROMA_RENOWN = 10;

const NAMES = ['Aubépin', 'Belorme', 'Cassagne', 'Dufour', 'Esteban', 'Fontanel', 'Garrigue', 'Hirondel', 'Jolivet', 'Kerlann', 'Lavigne', 'Marchais', 'Noisel', 'Okoye', 'Pervenche', 'Quintin', 'Rosier', 'Sabatier', 'Tamura', 'Valois', 'Benali', 'Costa', 'Delmas', 'Nguyen', 'Moreau', 'Sorbier', 'Tilleul', 'Morvan'];

/** La façon de se présenter laisse deviner les moyens de la famille, sans jamais les dire. */
const GREETINGS: Record<Wealth, readonly string[]> = {
  modest: ['Notre appartement est petit, mais on y rit beaucoup.', 'On a économisé tout l’été pour ce jour-là.', 'Il aura le meilleur coin du canapé, promis.'],
  average: ['Nous avons un jardin avec une balançoire.', 'Les enfants en parlent tous les soirs.', 'Notre maison est au bout du chemin, près du pré.'],
  wealthy: ['Notre verger est bien grand pour nous seuls.', 'La véranda est prête, avec ses coussins brodés.', 'Nous venons de loin, on nous a dit du bien de vous.'],
  patron: ['Le domaine compte douze fontaines, et personne pour y jouer.', 'Mon chauffeur attend, mais je prendrai tout mon temps.', 'J’admire votre travail, et je tiens à le soutenir.'],
};
const NEEDS = ['Nous cherchons un compagnon heureux de vivre.', 'L’important, c’est qu’il ait le sourire.', 'Il faudra qu’il aime les câlins.'];
/** Ce que disaient les familles quand elles ne demandaient rien, ou un animal qui aime la compagnie. */
const OLD_NEEDS = ['Le reste, nous l’apprendrons ensemble.', 'Nous prendrons le temps de faire connaissance.', 'Il y a du monde chez nous : il devra aimer la compagnie.', 'Il partagera la maison avec d’autres animaux.'];

/** Une famille rare : elle demande beaucoup, et récompense bien mieux. */
export const isPicky = (wealth: Wealth): boolean => MEANS[wealth].happiness !== undefined;

/** Le bonheur demandé, à ce niveau de réputation. */
export const targetFor = (wealth: Wealth, level: number): number => MEANS[wealth].happiness ?? (level === 1 ? COSY : Math.min(ORDINARY.max, Math.round((happinessLimitOf(level) * ORDINARY.share) / 5) * 5));

/** Les milieux d'où l'on vient, à ce niveau : les plus fortunés attendent qu'on puisse vraiment combler un animal. */
export const wealthsAt = (level: number): Wealth[] => WEALTHS.filter((wealth) => (MEANS[wealth].happiness ?? 0) <= happinessLimitOf(level));

function drawWealth(level: number): Wealth {
  const progress = clamp((level - 1) / (MAX_LEVEL - 1), 0, 1);
  return weighted(wealthsAt(level), (wealth) => lerp(...MEANS[wealth].chance, progress)) ?? 'modest';
}

/** Une envie à laquelle répond au moins cette espèce : le plus souvent une allure ou un lieu, rarement elle seule. */
function drawWish({ id, home, rarity, traits }: SpeciesDef, wealth: Wealth, hasPlaces: boolean): Wish {
  if (wealth === 'patron' && chance(CHROMA_WISH)) return { kind: 'chroma', value: 'chromatique' };
  const trait = weighted(traits, (one) => (COLOURS.includes(one) ? 1 : 2));
  const wish = rarity === 'rare' ? RARE_SPECIES_WISH : SPECIES_WISH;
  if (chance(isPicky(wealth) ? wish.picky : wish.ordinary) || (!hasPlaces && !trait)) return { kind: 'species', value: id };
  return hasPlaces && (!trait || chance(HOME_SHARE)) ? { kind: 'home', value: home } : { kind: 'trait', value: trait! };
}

/** Un nom de famille, différent de ceux qui attendent déjà. */
export const drawName = (others: readonly { family: string }[] = []): string => pick(NAMES.filter((name) => !others.some(({ family }) => family === name)))!;

/** Comment on appelle ceux que l'on connaît. */
const KNOWN_AS: Record<NonNullable<Household['who']>, string> = { neighbour: 'l’enfant d’à côté' };

/** Qui adopte, au milieu d'une phrase : « la famille Rosier », ou quelqu'un que l'on connaît. */
export const householdName = ({ family, who }: Pick<RequestRecord, 'family' | 'who'>): string => (who ? KNOWN_AS[who] : `la famille ${family}`);

/** La même chose en titre : « Famille Rosier ». */
export const householdTitle = ({ family, who }: Pick<RequestRecord, 'family' | 'who'>): string => (who ? capitalized(KNOWN_AS[who]) : `Famille ${family}`);

interface Country {
  drawSpecies: (isPicky: boolean) => SpeciesDef | undefined;
  /** Plusieurs lieux sont ouverts : venir de l'un ou de l'autre fait une différence. */
  hasPlaces: () => boolean;
}

/** Compose une demande à laquelle on peut réellement répondre. */
export function composeRequest({ drawSpecies, hasPlaces }: Country, level: number, others: readonly RequestRecord[]): RequestRecord | null {
  const wealth = drawWealth(level);
  const species = drawSpecies(isPicky(wealth));
  if (!species) return null;
  const wish = drawWish(species, wealth, hasPlaces());
  return {
    id: createUid('f'),
    family: drawName(others),
    look: Math.floor(Math.random() * 1e9),
    wealth,
    wish,
    temperament: pick(TEMPERAMENTS)!,
    target: targetFor(wealth, level),
    message: `${pick(GREETINGS[wealth])} ${pick(NEEDS)}`,
  };
}

/** Toutes les familles demandent du bonheur : celles d'une ancienne partie changent de phrase. */
export function askHappiness(message: string): string {
  const old = OLD_NEEDS.find((text) => message.endsWith(text));
  return old ? message.slice(0, -old.length) + pick(NEEDS)! : message;
}

/** Une étoile par critère : l'envie, le caractère et le bonheur. */
export const MAX_STARS = 3;

export interface Match {
  wish: boolean;
  character: boolean;
  happiness: boolean;
  /** Une par critère rempli ; il en faut au moins une, n'importe laquelle. */
  stars: number;
}

export function grants({ kind, value }: Wish, { id, home, traits }: SpeciesDef, isChroma: boolean): boolean {
  if (kind === 'chroma') return isChroma;
  if (kind === 'species') return id === value;
  return kind === 'home' ? home === value : traits.includes(value);
}

export function matchOf({ wish, temperament, target }: RequestRecord, record: CreatureRecord, species: SpeciesDef): Match {
  const match = {
    wish: grants(wish, species, record.variant),
    character: TEMPERAMENT_INFO[temperament].characters.includes(record.character),
    happiness: record.happiness >= target,
  };
  const stars = Number(match.wish) + Number(match.character) + Number(match.happiness);
  return { ...match, stars };
}

/** Un animal qui s'en irait avec cette famille : celui qu'on lui choisit, ou son inséparable. */
export interface Leaver {
  record: CreatureRecord;
  species: SpeciesDef;
  rarity: Rarity;
  stars: number;
}

/** Les étoiles de chacun ; si l'un des deux inséparables plaît à la famille, l'autre compte au moins pour une. */
export function matchTogether(request: RequestRecord, all: readonly Pick<Leaver, 'record' | 'species'>[]): number[] {
  const stars = all.map(({ record, species }) => matchOf(request, record, species).stars);
  return stars.some((count) => count > 0) ? stars.map((count) => Math.max(1, count)) : stars;
}

/** Don au centre, au hasard dans les moyens de la famille. */
export function drawDonation(wealth: Wealth, stars: number, rarity: Rarity, isChroma: boolean): number {
  const amount = randomBetween(...MEANS[wealth].donation) * (STAR_BONUS[stars] ?? 1) * RARITY_BONUS[rarity].donation * (isChroma ? CHROMA_BONUS : 1);
  return Math.round(amount / 5) * 5;
}

export const reputationFor = (wealth: Wealth, stars: number, rarity: Rarity, isChroma: boolean): number =>
  (STAR_RENOWN[stars] ?? 0) * MEANS[wealth].renown * RARITY_BONUS[rarity].reputation * (isChroma ? CHROMA_RENOWN : 1);
