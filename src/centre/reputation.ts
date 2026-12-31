import type { Feature } from '../core/types';

/** Points cumulés demandés pour chaque niveau, du 1er au 10e : chacun demande nettement plus que le précédent. Les adoptions en rapportent l'essentiel, les clients de l'auberge un petit plus. */
const THRESHOLDS = [0, 10, 40, 110, 250, 480, 820, 1270, 1830, 2500] as const;
export const MAX_LEVEL = THRESHOLDS.length;

/** Bonheur que peut atteindre un animal à chaque niveau : le centre apprend peu à peu à combler ses pensionnaires. */
const HAPPINESS_LIMITS = [50, 55, 60, 70, 80, 90, 95, 100, 100, 100] as const;
export const happinessLimitOf = (level: number): number => HAPPINESS_LIMITS[level - 1] ?? 100;

/** Bonheur que donnent les petites attentions, caresses, décorations et discussions ; au-delà, il faut jouer ensemble. */
export const COSY = 40;

/** Plus il est heureux, plus il est difficile de le rendre plus heureux encore : ce qui reste du gain à partir de ce bonheur. */
const CONTENTMENT = [[85, 0.35], [70, 0.5], [50, 0.75], [0, 1]] as const;
export const contented = (joy: number, happiness: number): number => Math.max(1, Math.round(joy * CONTENTMENT.find(([from]) => happiness >= from)![1]));

/** De quoi être tout de suite au dernier niveau. */
export const TOP_REPUTATION = THRESHOLDS[MAX_LEVEL - 1]!;

/** Points qu'il faut pour atteindre ce niveau. */
export const thresholdOf = (level: number): number | undefined => THRESHOLDS[level - 1];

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
  food: { label: 'Des baies à lancer', short: 'baies à lancer', news: 'Des baies à lancer ! Elles rendent vos animaux plus heureux ; chacun en accepte quelques-unes, puis il faut attendre un peu.' },
  toy: { label: 'La balle', short: 'balle', news: 'Voici la balle ! Lancez-la au ranch : vos animaux adorent jouer avec, et cela leur fait un peu de bien.' },
  ballgame: { label: 'Le jeu de la balle', short: 'jeu de la balle', news: 'Les animaux les plus joueurs vous proposeront désormais des échanges de balle.' },
  shovel: { label: 'La pelle', short: 'pelle', news: 'Voici une pelle ! Les animaux curieux vous proposeront désormais des chasses au trésor.' },
  decor: { label: 'Les décorations', short: 'décorations', news: 'L’outil Décorer est à vous : posez au ranch les décorations achetées à la boutique de la fête foraine.' },
  company: { label: 'Les liens entre animaux, et la cloche', short: 'compagnie', news: 'Vos animaux se lient entre eux : leurs discussions les rendent un peu plus heureux. Et voici la cloche : sonnez-la pour réunir tout le monde, avant une photo par exemple.' },
  gifts: { label: 'Les cadeaux', short: 'cadeaux', news: 'Vos meilleurs amis vous apporteront parfois un cadeau.' },
  prism: { label: 'Un prisme', short: 'prisme', news: 'Tout le monde connaît votre centre : on vous offre un prisme ! Les animaux chromatiques sont deux fois plus fréquents.' },
  computer: { label: 'L’ordinateur', short: 'ordinateur', news: 'L’ordinateur est installé dans la maison : quand le ranch est plein, il trouve à vos animaux une place chez les voisins, autant que vous voulez.' },
};

/**
 * Étapes à venir, annoncées dans le panneau et dans « Explorer ». `isReady` : déjà dans cette version du jeu.
 * Vide tant que les niveaux n'apportent rien ; les étapes prévues sont dans docs/PLAN.md.
 */
export const MILESTONES: readonly { level: number; label: string; isReady: boolean }[] = [];
