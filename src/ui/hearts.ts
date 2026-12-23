import type { Game } from '../game';
import { h } from './dom';

const HEARTS = 5;

/** Jauge d'amitié : cinq cœurs (ui/emote_heart.png) remplis en proportion. */
export function hearts(friendship: number): HTMLElement {
  const gauge = h('span', { class: 'hearts', attrs: { role: 'img' } });
  updateHearts(gauge, friendship);
  return gauge;
}

export function updateHearts(gauge: HTMLElement, friendship: number): void {
  gauge.style.setProperty('--fill', `${friendship}%`);
  const count = (friendship / 100) * HEARTS;
  gauge.setAttribute('aria-label', `Amitié : ${count.toLocaleString('fr-FR', { maximumFractionDigits: 1 })} cœurs sur ${HEARTS}`);
}

/** Donne à la feuille de style l'image du cœur ; sans elle, l'amitié s'affiche en simple barre. */
export function provideHeartImage(game: Game, root: HTMLElement): void {
  const image = game.sprites.emote('heart');
  root.classList.toggle('has-heart-image', image !== null);
  if (!image) return;
  root.style.setProperty('--heart', `url("${game.imageUrl(image)}")`);
  root.style.setProperty('--heart-ratio', String(image.width / image.height));
}
