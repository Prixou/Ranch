import { FEATURE_INFO, happinessLimitOf, MAX_LEVEL, MILESTONES, progressOf, thresholdOf } from '../centre/reputation';
import { plural } from '../core/text';
import { FEATURES } from '../core/types';
import type { Game } from '../game';
import { charmGoal } from './charm';
import { amount } from './coins';
import { button, h, setText } from './dom';
import { menuIcon } from './iconButton';
import { worksAt } from './lessons';
import { openLessons } from './levelUp';

export interface Milestone {
  level: number;
  label: string;
  isReady: boolean;
}

/** Tout ce que la réputation apporte, du premier niveau au dernier. */
export function milestonesOf(game: Game): Milestone[] {
  const { unlocks, house, charm, expansions, limits } = game.content.ranch;
  const features = FEATURES.map((feature) => ({ level: unlocks[feature] ?? 0, label: FEATURE_INFO[feature].label, isReady: true }));
  const places = game.content.biomes.flatMap(({ name, levels }) => levels.map(({ reputation }, i) => ({ level: reputation, label: i === 0 ? name : `${name} s’agrandit`, isReady: true })));
  const home = { level: house.reputation ?? 0, label: `La maison, à acheter ${amount(game.priceOf(house))} pièces`, isReady: true };
  const second = { level: charm.reputation, label: `Un second Charme Chroma, à acheter ${amount(game.priceOf(charm))} pièces`, isReady: true };
  // Le ranch affiché compte déjà les terrains achetés : on repart de ses places du début.
  let seats = expansions.slice(0, game.world.garden.expansions).reduce((count, { activeCreatures }) => count - activeCreatures, limits.activeCreatures);
  const grounds = expansions.map((ground) => ({ level: ground.reputation ?? 0, label: `${ground.name}, pour ${(seats += ground.activeCreatures)} places au ranch (${amount(game.priceOf(ground))} pièces)`, isReady: true }));
  const joys = Array.from({ length: MAX_LEVEL }, (_, i) => i + 1)
    .filter((level) => level > 1 && happinessLimitOf(level) > happinessLimitOf(level - 1))
    .map((level) => ({ level, label: `Vos Pokémon peuvent atteindre ${happinessLimitOf(level)} de bonheur`, isReady: true }));
  const works = worksAt(game).map((one) => ({ ...one, isReady: true }));
  return [...places, ...features, ...works, second, home, ...grounds, ...joys, ...MILESTONES].filter(({ level }) => level > 0).sort((a, b) => a.level - b.level);
}

/** Barre du niveau en cours. `from` : points d'où elle part pour se remplir sous les yeux du joueur. */
export function renownBar(points: number, from = points): HTMLElement {
  const { level, gained, needed } = progressOf(points);
  const share = (value: number): string => `${needed === null ? 100 : Math.max(0, Math.min(1, (value - (thresholdOf(level) ?? 0)) / needed)) * 100}%`;
  const fill = h('span', { class: `gauge__fill${from < points ? ' is-growing' : ''}` });
  fill.style.width = share(points);
  fill.style.setProperty('--from', share(from));
  return h('span', { class: 'gauge__bar gauge__bar--big', attrs: { role: 'img', 'aria-label': needed === null ? 'Niveau maximal' : `${gained} points sur ${needed}` } }, fill);
}

/** Écriteau toujours en vue : le niveau, et la barre qui se remplit à chaque gain. Un clic montre tout le chemin. */
export class RenownBadge {
  private readonly level = h('span', { class: 'renown__level' });
  private readonly star = h('span', { class: 'renown__star' });
  private readonly count = h('span', { class: 'renown__count' });
  private readonly fill = h('span', { class: 'gauge__fill' });
  private readonly gain = h('span', { class: 'renown__gain', attrs: { 'aria-hidden': 'true' } });
  readonly element = h(
    'button',
    { type: 'button', class: 'renown', title: 'Votre réputation : ce qu’elle vous a déjà apporté, et la suite', on: { click: () => showRenown(this.game) } },
    this.star,
    h('strong', {}, 'Niveau'),
    this.count,
    h('span', { class: 'gauge__bar' }, this.fill),
    this.gain,
  );
  /** Points gagnés que la barre ne montre pas encore : elle les rattrape quand les étoiles l'atteignent. */
  private due = 0;
  private isHeld = false;
  private pace = 0;

  constructor(private readonly game: Game) {
    const draw = (): void => this.star.replaceChildren(menuIcon(game, 'level', 56), this.level);
    for (const event of ['contentReloaded', 'densityChanged'] as const) game.events.on(event, draw);
    draw();
  }

  /** Met des points de côté, jusqu'à ce qu'on les voie arriver. */
  hold(points: number): void {
    this.due += points;
    this.isHeld = true;
  }

  receive(): void {
    this.isHeld = false;
  }

  /** Là où s'envolent les étoiles gagnées. */
  get target(): HTMLElement {
    return this.star;
  }

  /** Vrai quand la barre a tout rattrapé. */
  get isSettled(): boolean {
    return this.due === 0 && !this.isHeld;
  }

  update(dt: number): void {
    if (this.due === 0) this.pace = 0;
    else if (!this.isHeld) {
      if (this.pace === 0) {
        // Le gain se lit d'abord, puis la barre se remplit en une seconde et demie.
        this.pace = Math.max(3, this.due / 1.5);
        this.gain.textContent = `+${this.due}`;
        this.element.classList.remove('is-growing');
        void this.element.offsetWidth;
        this.element.classList.add('is-growing');
      }
      this.due = Math.max(0, this.due - this.pace * dt);
    }
    const { level, gained, needed } = progressOf(Math.max(0, this.game.centre.reputation - this.due));
    setText(this.level, String(level));
    setText(this.count, needed === null ? 'Maximum' : `${Math.floor(gained)} / ${needed}`);
    const width = `${needed === null ? 100 : (gained / needed) * 100}%`;
    if (this.fill.style.width !== width) this.fill.style.width = width;
  }
}

/** Le chemin complet : les dix niveaux, ce qu'ils apportent, et comment avancer. */
export function showRenown(game: Game): void {
  if (document.querySelector('dialog[open]')) return;
  const { reputation } = game.centre;
  const { level: current, gained, needed } = progressOf(reputation);
  const milestones = milestonesOf(game);
  const step = (level: number): HTMLElement => {
    const state = level < current ? 'is-done' : level === current ? 'is-current' : 'is-ahead';
    const brought = milestones.filter((milestone) => milestone.level === level).map(({ label, isReady }) => (isReady ? label : `${label} (bientôt)`));
    return h(
      'li',
      { class: `renown-step ${state}`, ...(level === current && { attrs: { 'aria-current': 'step' } }) },
      h('span', { class: 'renown-step__mark' }, level < current ? '✓' : String(level)),
      h(
        'div',
        {},
        h('strong', {}, `Niveau ${level}`),
        h('span', { class: 'renown-step__points' }, level === 1 ? 'Le départ' : `${amount(thresholdOf(level)!)} points`),
        ...(brought.length > 0 ? brought.map((label) => h('p', {}, label)) : [h('p', { class: 'renown-step__soon' }, 'À venir')]),
        level === current && renownBar(reputation),
        level > 1 && level <= current && button('Revoir', () => (dialog.close(), openLessons(game, level)), 'button button--quiet button--small'),
      ),
    );
  };
  const list = h('ol', { class: 'renown-steps' }, ...Array.from({ length: MAX_LEVEL }, (_, i) => step(i + 1)));
  const dialog = h(
    'dialog',
    { class: 'dialog renown-dialog', attrs: { 'aria-labelledby': 'renown-title' } },
    h('h2', { id: 'renown-title' }, `Réputation : niveau ${current}`),
    h('p', {}, needed === null ? 'Tout le monde vous connaît !' : `Encore ${plural(needed - gained, 'point')} avant le niveau ${current + 1}.`),
    h('p', { class: 'renown-dialog__help' }, 'Chaque adoption en rapporte : plus la famille met d’étoiles et plus le Pokémon est rare, plus elle en parle autour d’elle. À partir du niveau 6, de rares familles récompensent bien mieux que les autres. Les clients de l’auberge aident un peu aussi : un point pour deux envies comblées.'),
    list,
    charmGoal(game, () => dialog.close()) ?? false,
    h('div', { class: 'dialog__actions' }, button('Fermer', () => dialog.close(), 'button button--primary')),
  );
  dialog.addEventListener('close', () => dialog.remove());
  document.body.append(dialog);
  dialog.showModal();
  list.querySelector('.is-current')?.scrollIntoView({ block: 'center' });
}
