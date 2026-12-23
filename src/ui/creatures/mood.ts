import { BEHAVIOURS } from '../../ai/brain';
import type { CreatureRecord } from '../../core/types';
import type { Actor } from '../../world/actor';
import { FULL_TRUST, PETTABLE_TRUST } from '../../world/visitors';

/** Ce que fait la créature en ce moment : « se promène ». */
export const describeActivity = (actor: Actor | undefined): string => (actor ? BEHAVIOURS[actor.mind.state].label : 'se repose à la réserve');

/** Son besoin le plus pressant, ou sa bonne humeur. */
export function describeNeed({ hunger, energy, location }: CreatureRecord): string {
  if (location === 'reserve') return 'n’a besoin de rien';
  if (hunger > 0.72) return 'a très faim';
  if (energy < 0.25) return 'tombe de sommeil';
  if (hunger > 0.5) return 'a un petit creux';
  return 'en pleine forme';
}

/** Où en est la confiance d'un visiteur, et ce qu'il attend du joueur. */
export function describeTrust({ record, visit }: Actor): string {
  if (visit?.isLeaving) return 'Il rentre chez lui. S’il vous connaît un peu, il reviendra.';
  if (record.friendship >= FULL_TRUST) return 'Il a pleinement confiance, et attend que vous l’accueilliez.';
  if (record.friendship >= PETTABLE_TRUST) return 'Il s’habitue à vous : il accepte maintenant les caresses.';
  return 'Encore méfiant. Lancez des baies tout près de lui, ou laissez-le jouer à la balle.';
}
