import { plural } from '../../core/text';
import { activityOf } from '../../ai/brain';
import type { Game } from '../../game';
import type { CreatureRecord, Fancy, MinigameId } from '../../core/types';
import { MINIGAME_INFO } from '../../minigames/minigame';
import type { Actor } from '../../world/actor';
import { FULL_TRUST, PETTABLE_TRUST } from '../../world/visitors';

/** Ce que fait la créature en ce moment : « se promène ». */
export const describeActivity = (actor: Actor | undefined): string => (actor ? activityOf(actor) : 'se repose au PC');

/** Son envie du moment : « veut faire de la liane ». */
export const describeWish = (game: MinigameId): string => `veut ${MINIGAME_INFO[game].attraction?.wish ?? 'jouer'}`;

/** L'envie d'un Pokémon en pension, et comment la combler. */
export function describeFancy(game: Game, fancy: Fancy): { want: string; how: string } {
  switch (fancy.kind) {
    case 'place':
      return { want: `Envie : ${(game.world.decorDef(fancy.item)?.name ?? 'jouer').toLocaleLowerCase('fr')}`, how: 'Portez-le jusque-là.' };
    case 'friend': {
      const name = game.recordOf(fancy.uid)?.nickname ?? 'un ami';
      return { want: `Envie : voir ${name}`, how: `Portez-le près de ${name}.` };
    }
    case 'ball':
      return { want: 'Envie : jouer à la balle', how: 'Lancez-la près de lui.' };
    case 'pet':
      return { want: 'Envie : une caresse', how: 'Un peu de tendresse, et le voilà heureux.' };
  }
}

/** Sa forme du moment, ou les gourmandises qu'on peut encore lui offrir. */
export function describeNeed({ world }: Game, record: CreatureRecord): string {
  if (record.location === 'reserve') return 'n’a besoin de rien';
  if (record.energy < 0.25) return 'tombe de sommeil';
  if (!world.unlocked.has('food')) {
    if (!world.unlocked.has('toy')) return 'en pleine forme';
    return world.playsLeft(record) > 0 ? 'a envie de jouer à la balle' : 'a assez joué à la balle pour l’instant';
  }
  const left = world.treatsLeft(record);
  return left > 0 ? `prendrait bien encore ${plural(left, 'gourmandise')}` : 'a eu assez de gourmandises pour l’instant';
}

/** Où en est la confiance d'un visiteur, et ce qu'il attend du joueur. */
export function describeTrust({ record, visit }: Actor): string {
  if (visit?.isLeaving) return 'Il rentre chez lui. S’il vous connaît un peu, il reviendra.';
  if (record.friendship >= FULL_TRUST) return 'Il a pleinement confiance, et attend que vous l’accueilliez.';
  if (record.friendship >= PETTABLE_TRUST) return 'Il s’habitue à vous : il accepte maintenant les caresses.';
  return 'Encore méfiant. Laissez-lui le temps, ou faites-le jouer à la balle.';
}

/** Où en est une créature du ranch sur le chemin de sa prochaine forme ; vide si elle n'évolue plus. */
export function describeEvolution(game: Game, { speciesId, happiness, location }: CreatureRecord): string {
  if (game.evolutionsOf(speciesId).length === 0) return '';
  const needed = game.evolutionHappiness(speciesId);
  if (happiness >= needed) return location === 'active' ? 'Prêt à évoluer !' : 'Prêt à évoluer, une fois au ranch.';
  return `Évolue à partir de ${needed} de bonheur.`;
}

/** Dit pourquoi son bonheur ne monte plus ; vide tant qu'il peut encore grandir. */
export function describeLimit({ world, centre }: Game, { happiness }: CreatureRecord): string {
  const limit = world.happinessLimit;
  return limit < 100 && happiness >= limit ? `Aussi heureux que possible pour l’instant. Il le sera davantage au niveau ${centre.level + 1}.` : '';
}
