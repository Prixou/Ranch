import type { CreatureRecord, Rarity, SpeciesDef } from '../core/types';
import type { Game } from '../game';
import { RARITY_ODDS } from '../outing/outing';
import { h } from './dom';
import { sheetPicture, speciesPortrait } from './images';

export const RARITY_LABEL: Record<Rarity, string> = { common: 'Commun', uncommon: 'Peu commun', rare: 'Rare', legendary: 'Légendaire' };
/** Pixels de l'écran pour un pixel du dessin. */
const SCALE = 2;

const picture = (game: Game, id: string): HTMLElement | false => {
  const def = game.content.items.decorations.get(id);
  return def ? sheetPicture(game.sprites.item(def), SCALE) : false;
};

/** L'écriteau d'un Pokémon sauvage : sa rareté en grand, et la chance que l'on a eue de le croiser. */
export function rarityBanner(game: Game, rarity: Rarity): HTMLElement {
  const odds = RARITY_ODDS[rarity];
  return h('div', { class: `rarity rarity--${rarity}` }, picture(game, `rarity_${rarity}`), h('p', { class: 'rarity__text' }, h('strong', {}, RARITY_LABEL[rarity]), odds > 0 && h('span', {}, `${odds} %`)));
}

/** Son portrait, dans un cadre qui dit sa rareté. */
export function rarityPortrait(game: Game, species: SpeciesDef, { variant }: CreatureRecord, rarity: Rarity): HTMLElement {
  return h('div', { class: `niche niche--${rarity}` }, picture(game, `niche_${rarity}`), speciesPortrait(game, species, variant, 96));
}
