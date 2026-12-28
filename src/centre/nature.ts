import { clamp, pick, randomBetween } from '../core/math';
import { CHARACTERS, QUALITIES, type Habitat, type Character, type CreatureRecord, type Feature, type MinigameId, type Qualities, type Temperament } from '../core/types';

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
const NEEDS: Partial<Record<MinigameId, Feature>> = { ball: 'ballgame', treasure: 'shovel' };

const isKnown = (game: MinigameId, has: (feature: Feature) => boolean): boolean => !NEEDS[game] || has(NEEDS[game]);

/** Tous les jeux que l'on peut proposer dans un lieu ; `can` écarte ceux qui sont impossibles pour l'instant. */
export const gamesIn = ({ games, extras }: Pick<Habitat, 'games' | 'extras'>, has: (feature: Feature) => boolean, can: (game: MinigameId) => boolean): MinigameId[] => [...games, ...extras].filter((game) => can(game) && isKnown(game, has));

/** Ce que ce caractère propose dans un lieu ; `can` écarte les jeux impossibles pour l'instant. */
export function gameOf(character: Character, { games, extras }: Pick<Habitat, 'games' | 'extras'>, has: (feature: Feature) => boolean, can: (game: MinigameId) => boolean = () => true): MinigameId {
  const isOpen = (game: MinigameId): boolean => can(game) && isKnown(game, has);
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

/** Ce qui rend heureux sans limite de `COSY`, dans l'ordre où on l'obtient (voir World.nurture). */
export const JOYS: readonly Feature[] = ['food', 'toy'];
/** Le bonheur tel qu'il s'écrit : jamais plus haut qu'il n'est vraiment. */
export const happinessText = (happiness: number): string => `Bonheur ${Math.floor(happiness)}`;
/** Assez heureux pour rassurer presque toutes les familles. */
export const READY_LEVEL = 80;

export const QUALITY_LABEL: Record<keyof Qualities, string> = { speed: 'Vitesse', power: 'Puissance', technique: 'Technique', stamina: 'Endurance', jump: 'Saut' };

export type Nature = Pick<CreatureRecord, 'character' | 'qualities' | 'happiness' | 'zest'>;

/** Presque tous sont autour de 1 ; à peine un sur cent descend sous 0,6 ou dépasse 1,4. */
export const drawZest = (): number => Math.round((0.5 + (Math.random() + Math.random() + Math.random()) / 3) * 100) / 100;

/** Caractère et qualités d'un Pokémon qu'on rencontre pour la première fois. */
export function newNature(character: Character = pick(CHARACTERS)!): Nature {
  const qualities = Object.fromEntries(QUALITIES.map((name) => [name, clamp(Math.round(randomBetween(0.6, 4.4)) + (CHARACTER_INFO[character].gift === name ? 1 : 0), 1, 5)])) as Qualities;
  return { character, qualities, happiness: Math.round(randomBetween(10, 25)), zest: drawZest() };
}

/** Fiche d'un Pokémon qui entre dans la partie ; `traits` : ce que l'on en sait déjà. */
export function newCreature(traits: Pick<CreatureRecord, 'uid' | 'speciesId' | 'nickname'> & Partial<CreatureRecord>): CreatureRecord {
  return { variant: false, friendship: 0, treats: { day: 0, count: 0 }, energy: 1, ...newNature(), location: 'active', position: null, adoptedAt: Date.now(), ...traits };
}
