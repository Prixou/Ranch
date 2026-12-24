import { clamp, createUid, lerp, pick, randomBetween } from '../core/math';
import { GAUGES, TEMPERAMENTS, WEALTHS, type CreatureRecord, type Gauge, type Rarity, type RequestRecord, type SpeciesDef, type Wealth } from '../core/types';
import { READY_LEVEL, TEMPERAMENT_INFO } from './nature';
import { MAX_LEVEL } from './reputation';

/** Chances de voir venir chaque famille, au premier puis au dernier niveau de réputation, et ce qu'elle donne au centre. */
const MEANS: Record<Wealth, { chance: readonly [number, number]; donation: readonly [number, number] }> = {
  modest: { chance: [55, 30], donation: [60, 120] },
  average: { chance: [33, 40], donation: [120, 220] },
  wealthy: { chance: [10, 22], donation: [250, 450] },
  patron: { chance: [2, 8], donation: [600, 1000] },
};
const STAR_BONUS = [0, 1, 1.5, 2] as const;
const RARITY_BONUS: Record<Rarity, { donation: number; reputation: number }> = {
  common: { donation: 1, reputation: 1 },
  uncommon: { donation: 2, reputation: 2 },
  rare: { donation: 5, reputation: 4 },
  legendary: { donation: 5, reputation: 4 },
};
/** Un shiny ne se croise qu'une fois sur cent environ : sa famille donne en conséquence. */
export const SHINY_BONUS = 8;
/** Et tout le monde parle de cette adoption-là : une seule vaut des dizaines d'autres en réputation. */
export const SHINY_RENOWN = 25;
/** Une famille modeste donne peu, mais parle de vous autour d'elle. */
const WORD_OF_MOUTH = 1;

const NAMES = ['Aubépin', 'Belorme', 'Castagne', 'Dufour', 'Esteban', 'Fontanel', 'Garrigue', 'Hirondel', 'Jolivet', 'Kerlann', 'Lavigne', 'Marchais', 'Noisel', 'Okoye', 'Pervenche', 'Quintin', 'Rosier', 'Sabatier', 'Tamura', 'Valois', 'Benali', 'Costa', 'Delmas', 'Nguyen', 'Moreau', 'Sorbier', 'Tilleul', 'Morvan'];

/** La façon de se présenter laisse deviner les moyens de la famille, sans jamais les dire. */
const GREETINGS: Record<Wealth, readonly string[]> = {
  modest: ['Notre appartement est petit, mais on y rit beaucoup.', 'On a économisé tout l’été pour ce jour-là.', 'Il aura le meilleur coin du canapé, promis.'],
  average: ['Nous avons un jardin avec une balançoire.', 'Les enfants en parlent tous les soirs.', 'Notre maison est au bout du chemin, près du pré.'],
  wealthy: ['Notre verger est bien grand pour nous seuls.', 'La véranda est prête, avec ses coussins brodés.', 'Nous venons de loin, on nous a dit du bien de vous.'],
  patron: ['Le domaine compte douze fontaines, et personne pour y jouer.', 'Mon chauffeur attend, mais je prendrai tout mon temps.', 'J’admire votre travail, et je tiens à le soutenir.'],
};
const NEEDS: Record<Gauge, readonly string[]> = {
  happiness: ['Nous cherchons un compagnon heureux de vivre.', 'L’important, c’est qu’il ait le sourire.'],
  friendship: ['Il faudra qu’il aime les câlins.', 'On aimerait qu’il ait confiance dans les gens.'],
  sociability: ['Il y a du monde chez nous : il devra aimer la compagnie.', 'Il partagera la maison avec d’autres Pokémon.'],
};
/** Ce que disaient les familles quand elles ne demandaient pas encore de jauge. */
const OLD_NEEDS = ['Le reste, nous l’apprendrons ensemble.', 'Nous prendrons le temps de faire connaissance.'];

/** Tire le milieu d'une famille ; les plus généreuses entendent parler du centre à mesure qu'il se fait connaître. */
function drawWealth(level: number): Wealth {
  const progress = clamp((level - 1) / (MAX_LEVEL - 1), 0, 1);
  const chances = WEALTHS.map((wealth) => lerp(...MEANS[wealth].chance, progress));
  let luck = Math.random() * chances.reduce((sum, value) => sum + value, 0);
  return WEALTHS.find((_, i) => (luck -= chances[i]!) < 0) ?? 'modest';
}

/** Compose une demande autour d'une espèce que l'on peut réellement trouver. La jauge peut être hors de portée au début : c'est la troisième étoile, à gagner plus tard. */
export function composeRequest(species: SpeciesDef, level: number, others: readonly RequestRecord[]): RequestRecord {
  const wealth = drawWealth(level);
  const gauge = pick(GAUGES)!;
  const type = pick(species.types);
  const wish: RequestRecord['wish'] = type !== undefined && Math.random() < 0.62 ? { kind: 'type', value: type } : { kind: 'species', value: species.id };
  return {
    id: createUid('f'),
    family: pick(NAMES.filter((name) => !others.some(({ family }) => family === name)))!,
    look: Math.floor(Math.random() * 1e9),
    wealth,
    wish,
    temperament: pick(TEMPERAMENTS)!,
    gauge,
    message: `${pick(GREETINGS[wealth])} ${pick(NEEDS[gauge])}`,
  };
}

/** Une demande d'avant la troisième étoile n'avait pas de jauge : la famille en choisit une, et change de phrase. */
export function askGauge(message: string): Pick<RequestRecord, 'gauge' | 'message'> {
  const gauge = pick(GAUGES)!;
  const old = OLD_NEEDS.find((text) => message.endsWith(text));
  return { gauge, message: old ? message.slice(0, -old.length) + pick(NEEDS[gauge])! : message };
}

/** Une étoile par critère : l'envie, le caractère et la jauge. */
export const MAX_STARS = 3;

export interface Match {
  wish: boolean;
  character: boolean;
  gauge: boolean;
  /** Une par critère rempli. */
  stars: number;
}

export function matchOf({ wish, temperament, gauge }: RequestRecord, record: CreatureRecord, species: SpeciesDef): Match {
  const match = {
    wish: wish.kind === 'type' ? species.types.includes(wish.value) : species.id === wish.value,
    character: TEMPERAMENT_INFO[temperament].characters.includes(record.character),
    gauge: record[gauge] >= READY_LEVEL,
  };
  return { ...match, stars: Number(match.wish) + Number(match.character) + Number(match.gauge) };
}

/** Don au centre, au hasard dans les moyens de la famille. */
export function drawDonation(wealth: Wealth, stars: number, rarity: Rarity, isShiny: boolean): number {
  const amount = randomBetween(...MEANS[wealth].donation) * (STAR_BONUS[stars] ?? 1) * RARITY_BONUS[rarity].donation * (isShiny ? SHINY_BONUS : 1);
  return Math.round(amount / 5) * 5;
}

export const reputationFor = (wealth: Wealth, stars: number, rarity: Rarity, isShiny: boolean): number =>
  stars * RARITY_BONUS[rarity].reputation * (isShiny ? SHINY_RENOWN : 1) + (wealth === 'modest' ? WORD_OF_MOUTH : 0);
