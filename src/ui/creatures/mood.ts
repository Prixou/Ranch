import { BEHAVIOURS } from '../../ai/brain';
import type { CreatureRecord } from '../../core/types';
import type { Actor } from '../../world/actor';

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
