import type { Feature } from '../core/types';

/** Points cumulés demandés pour chaque niveau, du 1er au 10e : chacun demande un peu plus que le précédent. */
const THRESHOLDS = [0, 5, 19, 45, 85, 141, 214, 307, 420, 555] as const;
export const MAX_LEVEL = THRESHOLDS.length;

export const levelOf = (points: number): number => THRESHOLDS.filter((needed) => points >= needed).length;

/** Chemin parcouru dans le niveau en cours ; `needed` vaut `null` au dernier. */
export function progressOf(points: number): { level: number; gained: number; needed: number | null } {
  const level = levelOf(points);
  const from = THRESHOLDS[level - 1] ?? 0;
  const to = THRESHOLDS[level];
  return { level, gained: points - from, needed: to === undefined ? null : to - from };
}

/** Nom de chaque nouveauté dans le panneau, nom court dans une liste, et message quand on l'obtient. */
export const FEATURE_INFO: Record<Feature, { label: string; short: string; news: string }> = {
  food: { label: 'Des baies à lancer', short: 'baies à lancer', news: 'Des baies à lancer ! Elles rendent vos Pokémon plus heureux ; chacun en accepte quelques-unes par jour.' },
  toy: { label: 'La balle', short: 'balle', news: 'Voici la balle : lancez-la et vos Pokémon joueront avec.' },
  decor: { label: 'Les décorations', short: 'décorations', news: 'L’outil Décorer est à vous : échangez vos baies contre des arbres, des bancs, des fleurs…' },
  company: { label: 'Les liens entre Pokémon, et la cloche', short: 'compagnie', news: 'Vos Pokémon se lient entre eux : leurs discussions les rendent plus sociables. Et voici la cloche : sonnez-la pour réunir tout le monde, avant une photo par exemple.' },
  gifts: { label: 'Les cadeaux', short: 'cadeaux', news: 'Vos meilleurs amis vous apporteront parfois un cadeau.' },
  charm: { label: 'Un Charme Chroma', short: 'Charme Chroma', news: 'Tout le monde connaît votre centre : on vous offre un Charme Chroma ! Les shiny sont deux fois plus fréquents.' },
};

/** Étapes à venir, annoncées dans le panneau. `isReady` : déjà dans cette version du jeu. */
export const MILESTONES: readonly { level: number; label: string; isReady: boolean }[] = [
  { level: 2, label: 'Visites surprises de familles', isReady: false },
  { level: 3, label: 'Ranch à 16 places', isReady: true },
  { level: 3, label: 'La plage', isReady: false },
  { level: 4, label: 'La maison et les œufs', isReady: false },
  { level: 5, label: 'La montagne', isReady: false },
  { level: 6, label: 'Ranch à 24 places', isReady: true },
  { level: 6, label: 'La fête foraine', isReady: false },
  { level: 7, label: 'La grotte et le Pokéathlon', isReady: false },
  { level: 8, label: 'La neige et les concours de beauté', isReady: false },
  { level: 9, label: 'Ranch à 32 places', isReady: true },
  { level: 10, label: 'Le volcan et les quêtes légendaires', isReady: false },
];
