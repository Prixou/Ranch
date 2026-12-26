import { clamp, pick, randomBetween } from '../core/math';
import { CHARACTERS, QUALITIES, type Habitat, type Character, type CreatureRecord, type Feature, type Gauge, type MinigameId, type Qualities, type Temperament } from '../core/types';

interface CharacterInfo {
  label: string;
  /** Rang, parmi les trois jeux propres à chaque lieu, de celui qu'il préfère : 0 pour les fonceurs, 1 pour les discrets, 2 pour les gourmands. */
  taste: 0 | 1 | 2;
  /** Jeu qu'il propose partout où on le trouve. */
  extra?: MinigameId;
  /** Qualité où il excelle. */
  gift: keyof Qualities;
}

export const CHARACTER_INFO: Record<Character, CharacterInfo> = {
  fast: { label: 'rapide', taste: 0, gift: 'speed' },
  shy: { label: 'timide', taste: 1, gift: 'technique' },
  greedy: { label: 'gourmand', taste: 2, gift: 'stamina' },
  playful: { label: 'joueur', taste: 0, extra: 'ball', gift: 'jump' },
  wary: { label: 'craintif', taste: 1, gift: 'speed' },
  cheerful: { label: 'joyeux', taste: 2, extra: 'dance', gift: 'jump' },
  curious: { label: 'curieux', taste: 1, gift: 'technique' },
  clever: { label: 'malin', taste: 0, gift: 'technique' },
  strong: { label: 'fort', taste: 0, gift: 'power' },
  anxious: { label: 'inquiet', taste: 2, gift: 'stamina' },
};

/** Jeux qui demandent une nouveauté du ranch. */
const NEEDS: Partial<Record<MinigameId, Feature>> = { ball: 'toy', treasure: 'shovel' };

/** Ce que ce caractère propose dans un lieu ; `can` écarte les jeux impossibles pour l'instant. */
export function gameOf(character: Character, { games, extras }: Pick<Habitat, 'games' | 'extras'>, has: (feature: Feature) => boolean, can: (game: MinigameId) => boolean = () => true): MinigameId {
  const isOpen = (game: MinigameId): boolean => can(game) && (!NEEDS[game] || has(NEEDS[game]));
  const { taste, extra } = CHARACTER_INFO[character];
  if (extra && extras.includes(extra) && isOpen(extra)) return extra;
  const wished = games[taste % games.length]!;
  return isOpen(wished) ? wished : (games.find(isOpen) ?? wished);
}

export const TEMPERAMENT_INFO: Record<Temperament, { label: string; characters: readonly Character[] }> = {
  calm: { label: 'tranquille', characters: ['shy', 'wary', 'anxious'] },
  sporty: { label: 'sportif', characters: ['fast', 'strong', 'playful'] },
  lively: { label: 'éveillé', characters: ['curious', 'clever', 'playful'] },
  warm: { label: 'chaleureux', characters: ['cheerful', 'greedy', 'playful'] },
};

export const GAUGE_LABEL: Record<Gauge, string> = { happiness: 'Bonheur', friendship: 'Confiance', sociability: 'Sociabilité' };
/** Ce qui remplit chaque jauge, dans l'ordre où on l'obtient (voir World.nurture et World.befriend). */
export const GAUGE_SOURCES: Record<Gauge, readonly Feature[]> = {
  happiness: ['food', 'toy', 'decor', 'company'],
  friendship: ['toy', 'decor'],
  sociability: ['toy', 'company'],
};
/** Jauge assez remplie pour rassurer une famille. */
export const READY_LEVEL = 60;

export const QUALITY_LABEL: Record<keyof Qualities, string> = { speed: 'Vitesse', power: 'Puissance', technique: 'Technique', stamina: 'Endurance', jump: 'Saut' };

export type Nature = Pick<CreatureRecord, 'character' | 'qualities' | 'happiness' | 'sociability'>;

/** Caractère et qualités d'un Pokémon qu'on rencontre pour la première fois. */
export function newNature(character: Character = pick(CHARACTERS)!): Nature {
  const qualities = Object.fromEntries(QUALITIES.map((name) => [name, clamp(Math.round(randomBetween(0.6, 4.4)) + (CHARACTER_INFO[character].gift === name ? 1 : 0), 1, 5)])) as Qualities;
  return { character, qualities, happiness: Math.round(randomBetween(20, 40)), sociability: Math.round(randomBetween(15, 35)) };
}

/** Fiche d'un Pokémon qui entre dans la partie ; `traits` : ce que l'on en sait déjà. */
export function newCreature(traits: Pick<CreatureRecord, 'uid' | 'speciesId' | 'nickname'> & Partial<CreatureRecord>): CreatureRecord {
  return { variant: false, friendship: 0, treats: { day: 0, count: 0 }, energy: 1, ...newNature(), location: 'active', position: null, adoptedAt: Date.now(), ...traits };
}
