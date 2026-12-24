import { clamp, pick, randomBetween } from '../core/math';
import { CHARACTERS, QUALITIES, type Character, type CreatureRecord, type Feature, type Gauge, type MinigameId, type Qualities, type Temperament } from '../core/types';

interface CharacterInfo {
  label: string;
  /** Mini-jeu que ce caractère propose. Ceux qui auront un jour leur propre jeu en empruntent un en attendant. */
  game: MinigameId;
  /** Qualité où il excelle. */
  gift: keyof Qualities;
  /** Tant que cette nouveauté n'est pas débloquée, il propose un autre jeu. */
  waits?: { feature: Feature; game: MinigameId };
}

export const CHARACTER_INFO: Record<Character, CharacterInfo> = {
  fast: { label: 'rapide', game: 'race', gift: 'speed' },
  shy: { label: 'timide', game: 'hide', gift: 'technique' },
  greedy: { label: 'gourmand', game: 'berries', gift: 'stamina' },
  playful: { label: 'joueur', game: 'ball', gift: 'jump', waits: { feature: 'toy', game: 'race' } },
  wary: { label: 'craintif', game: 'hide', gift: 'speed' },
  cheerful: { label: 'joyeux', game: 'berries', gift: 'jump' },
  curious: { label: 'curieux', game: 'treasure', gift: 'technique', waits: { feature: 'shovel', game: 'hide' } },
  clever: { label: 'malin', game: 'hide', gift: 'technique' },
  strong: { label: 'fort', game: 'race', gift: 'power' },
  anxious: { label: 'inquiet', game: 'berries', gift: 'stamina' },
};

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
