import { happinessLimitOf } from '../centre/reputation';
import type { Game } from '../game';
import { h } from './dom';
import { menuIcon } from './iconButton';
import { lessonsOf } from './lessons';
import { illustratedPages } from './pages';
import type { RenownBadge } from './renown';

/** La barre est pleine : on savoure un instant, en secondes, avant d'ouvrir la fenêtre. */
const PAUSE = 0.7;

/** Un niveau de gagné : on attend que la barre se remplisse sous les yeux du joueur, puis on fête et on explique. */
export class LevelUp {
  private wait = PAUSE;

  constructor(
    private readonly game: Game,
    private readonly renown: RenownBadge,
  ) {}

  update(dt: number): void {
    const { game, renown } = this;
    // Plusieurs niveaux d'un coup, avec un shiny : chacun a sa fête, l'un après l'autre.
    const level = game.settings.taughtLevel + 1;
    if (game.centre.level < level) return;
    const isBusy = !renown.isSettled || game.outing || game.house || game.isEditing || document.querySelector('dialog[open], .reward');
    this.wait = isBusy ? PAUSE : this.wait - dt;
    if (this.wait > 0) return;
    this.wait = PAUSE;
    game.changeSettings({ taughtLevel: level });
    game.world.playSound('evolve');
    // La famille attendait la fin de la fête pour passer le portail.
    openLessons(game, level, () => void (level === game.centre.level && game.sendFamily()));
  }
}

/** La fête du niveau, puis une page par nouveauté. */
export function openLessons(game: Game, level: number, next: () => void = () => {}): void {
  const lessons = lessonsOf(game, level);
  const joy = happinessLimitOf(level);
  const news = [...lessons.filter(({ image }) => image !== 'level_joy').map(({ title }) => title), ...(joy > happinessLimitOf(level - 1) ? [`Jusqu’à ${joy} de bonheur`] : [])];
  const feast = h(
    'section',
    { class: 'guide__page feast' },
    h('div', { class: 'feast__sky', attrs: { 'aria-hidden': 'true' } }, h('span', { class: 'feast__rays' }), ...Array.from({ length: 10 }, (_, i) => spark(i)), h('div', { class: 'feast__star' }, menuIcon(game, 'level', 140), h('span', { class: 'feast__level' }, String(level)))),
    h('h2', { id: 'feast-title' }, `Niveau ${level} !`),
    h('ul', { class: 'feast__news' }, ...news.map((label) => h('li', {}, label))),
  );
  const dialog = h('dialog', { class: 'dialog lessons', attrs: { 'aria-labelledby': 'feast-title' } });
  dialog.append(...illustratedPages([feast, ...lessons], { leaveLabel: 'Passer', leave: () => dialog.close(), finishLabel: 'C’est parti !', finish: () => dialog.close() }));
  dialog.addEventListener('close', () => {
    dialog.remove();
    next();
  });
  document.body.append(dialog);
  dialog.showModal();
  dialog.querySelector<HTMLElement>('.button--primary')?.focus({ preventScroll: true });
}

/** Une étincelle qui jaillit de l'étoile. */
function spark(index: number): HTMLElement {
  const element = h('span', { class: 'feast__spark' });
  const angle = (index / 10) * Math.PI * 2 + 0.3;
  const reach = index % 2 === 0 ? 118 : 92;
  element.style.setProperty('--x', `${Math.round(Math.cos(angle) * reach)}px`);
  element.style.setProperty('--y', `${Math.round(Math.sin(angle) * reach * 0.8)}px`);
  element.style.animationDelay = `${0.25 + (index % 3) * 0.07}s`;
  return element;
}
