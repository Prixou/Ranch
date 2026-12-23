import type { Game } from '../game';
import { h } from './dom';
import { sheetIcon } from './images';

const ICON_SIZE = 16;

/** Un nombre de baies, précédé de leur image. */
export function berries(game: Game, count: number): HTMLElement {
  const [food] = game.content.items.foods;
  return h('span', { class: 'berries' }, food && sheetIcon(game.sprites.item(food), ICON_SIZE), h('span', { class: 'berries__count' }, String(count)));
}

/** Contenu du panier du joueur. */
export function basket(game: Game): HTMLElement {
  const { berries: count } = game.world.garden;
  const element = berries(game, count);
  element.classList.add('basket');
  element.title = 'Baies cueillies';
  element.setAttribute('aria-label', `Panier : ${count}`);
  element.setAttribute('role', 'img');
  return element;
}
