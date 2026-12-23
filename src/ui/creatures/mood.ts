import { BEHAVIOURS } from '../../ai/brain';
import type { CreatureRecord } from '../../core/types';
import type { Actor } from '../../world/actor';

/** « se promène, a un petit creux » : activité du moment et besoin le plus pressant. */
export function describeMood(record: CreatureRecord, actor: Actor | undefined): string {
  if (!actor) return 'se repose à la réserve';
  const activity = BEHAVIOURS[actor.mind.state].label;
  const need = describeNeed(record);
  return need ? `${activity}, ${need}` : activity;
}

function describeNeed({ hunger, energy }: CreatureRecord): string | null {
  if (hunger > 0.72) return 'a très faim';
  if (energy < 0.25) return 'tombe de sommeil';
  if (hunger > 0.5) return 'a un petit creux';
  return null;
}
