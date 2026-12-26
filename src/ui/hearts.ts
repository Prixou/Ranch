import type { Game } from '../game';
import { h } from './dom';

const HEARTS = 5;

/** Jauge de bonheur, ou de confiance pour un sauvage : cinq cœurs (ui/emote_heart.png) remplis en proportion. */
export function hearts(points: number): HTMLElement {
  const gauge = h('span', { class: 'hearts', attrs: { role: 'img' } });
  updateHearts(gauge, points);
  return gauge;
}

export function updateHearts(gauge: HTMLElement, points: number, label = 'Bonheur'): void {
  gauge.style.setProperty('--fill', `${points}%`);
  const count = (points / 100) * HEARTS;
  gauge.setAttribute('aria-label', `${label} : ${count.toLocaleString('fr-FR', { maximumFractionDigits: 1 })} ${count < 2 ? 'cœur' : 'cœurs'} sur ${HEARTS}`);
}

/** Donne à la feuille de style l'image du cœur ; sans elle, elle s'affiche en simple barre. */
export function provideHeartImage(game: Game, root: HTMLElement): void {
  const image = game.sprites.emote('heart');
  root.classList.toggle('has-heart-image', image !== null);
  if (!image) return;
  // Adresse volontairement jamais libérée : quelques centaines d'octets, et la jauge ne peut pas perdre son image.
  // Posée à la racine : les fenêtres, hors de `root`, montrent aussi des cœurs.
  document.documentElement.style.setProperty('--heart', `url("${URL.createObjectURL(image.blob)}")`);
  document.documentElement.style.setProperty('--heart-ratio', String(image.width / image.height));
}
