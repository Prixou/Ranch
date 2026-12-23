import type { SpeciesDef } from '../../core/types';
import type { Game } from '../../game';
import { button, h, plural } from '../dom';
import { speciesPortrait } from '../images';

const PORTRAIT_SIZE = 64;

/** Une carte par espèce de creatures.json, pour accueillir autant d'exemplaires que voulu. */
export function adoptionList(game: Game): HTMLElement[] {
  const owned = new Map<string, number>();
  for (const { speciesId } of game.roster.all) owned.set(speciesId, (owned.get(speciesId) ?? 0) + 1);
  return [...game.content.species.values()].map((species) => adoptionCard(game, species, owned.get(species.id) ?? 0));
}

function adoptionCard(game: Game, species: SpeciesDef, owned: number): HTMLElement {
  const facts = [owned > 0 ? `${plural(owned, 'exemplaire')} chez vous` : 'Nouvelle espèce', rarity(species.variantChance)];
  return h(
    'li',
    { class: 'adoption' },
    speciesPortrait(game, species, false, PORTRAIT_SIZE),
    h(
      'div',
      { class: 'adoption__text' },
      h('strong', { class: 'adoption__name' }, species.name),
      h('span', { class: 'adoption__category' }, species.category),
      h('p', {}, species.description),
    ),
    h('div', { class: 'adoption__footer' }, facts.join(' · '), adoptButton(game, species)),
  );
}

function adoptButton(game: Game, species: SpeciesDef): HTMLElement {
  const adopt = button('Adopter', () => game.adopt(species.id), 'button button--primary');
  adopt.setAttribute('aria-label', `Adopter : ${species.name}`);
  adopt.dataset.species = species.id;
  return adopt;
}

function rarity(chance: number): string {
  if (chance <= 0) return 'pas de variante rare';
  if (chance > 0.5) return `variante rare : ${Math.round(chance * 100)} %`;
  return `variante rare : 1 chance sur ${Math.round(1 / chance)}`;
}
