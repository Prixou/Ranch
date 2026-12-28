import type { Game } from '../game';
import { FRIENDS } from '../story/cast';
import { scenario } from '../story/scenario';
import type { Scene } from '../story/scene';
import type { Theatre } from '../story/stage';
import { button, h } from './dom';

/** Secondes pour passer du ranch au noir, puis du noir au ranch. */
const FADE = 0.6;

interface Staging {
  /** Rien à voir derrière le rideau : il est déjà baissé. */
  startsDark?: boolean;
  leaveLabel?: string;
  /** Bouton du titre, à la fin de l'histoire. */
  titleLabel?: string;
}

/** Joue des scènes à la suite, en plein écran et sans un mot, puis `next`. Chacune est préparée dans le noir ; on peut tout passer. */
export function playScenes(game: Game, scenes: readonly (() => Scene)[], next: () => void = () => {}, { startsDark = false, leaveLabel = 'Passer', titleLabel = 'Au ranch !' }: Staging = {}): void {
  const curtain = h('div', { class: startsDark ? 'story__curtain' : 'story__curtain is-up' });
  const title = h('div', { class: 'story__title', hidden: true }, h('h2', {}, 'La Clairière'), h('span', { class: 'button button--primary' }, titleLabel));
  const flash = h('div', { class: 'story__flash', attrs: { 'aria-hidden': 'true' } });
  let isLeaving = false;
  const lower = (isDown: boolean, seconds: number): void => {
    curtain.style.transitionDuration = `${seconds}s`;
    curtain.classList.toggle('is-up', !isDown);
  };
  const theatre: Theatre = {
    curtain: (isDown, seconds) => !isLeaving && lower(isDown, seconds),
    title() {
      title.hidden = false;
      skip.hidden = true;
    },
    flash(isPhoto) {
      flash.classList.remove('is-on');
      void flash.offsetWidth;
      flash.classList.add('is-on');
      dialog.classList.toggle('is-photo', isPhoto);
    },
  };

  const open = (index: number): void => {
    if (isLeaving) return;
    const make = scenes[index];
    if (!make) return leave();
    game.closeStory();
    const scene = make();
    dialog.classList.toggle('is-memory', scene.isMemory ?? false);
    dialog.classList.remove('is-photo');
    dialog.setAttribute('aria-label', scene.label);
    const stage = game.openStory(theatre, scene.ranch, scene.garden);
    answer = () => void (stage.isAnswered ||= !title.hidden);
    void stage.prepare(scene.cast).then(() =>
      stage.play(
        (function* () {
          yield* scene.play(stage);
          window.setTimeout(() => open(index + 1));
        })(),
      ),
    );
  };
  /** Le rideau tombe, le ranch reprend sa place, et l'on revient. */
  const leave = (): void => {
    if (isLeaving) return;
    isLeaving = true;
    skip.hidden = true;
    const isDark = !curtain.classList.contains('is-up');
    lower(true, isDark ? 0 : FADE / 2);
    window.setTimeout(
      () => {
        game.closeStory();
        title.hidden = true;
        dialog.classList.remove('is-memory', 'is-photo');
        dialog.classList.add('is-leaving');
        lower(false, FADE);
        window.setTimeout(() => dialog.close(), FADE * 1000);
      },
      isDark ? 0 : FADE * 500,
    );
  };
  let answer = (): void => {};

  const skip = button(leaveLabel, leave, 'button story__skip');
  const dialog: HTMLDialogElement = h(
    'dialog',
    {
      class: 'story',
      on: {
        cancel: (event: Event) => {
          event.preventDefault();
          leave();
        },
        pointerup: ({ target }: PointerEvent) => void (target instanceof Node && !skip.contains(target) && answer()),
        keydown: ({ target, key }: KeyboardEvent) => void (target !== skip && (key === 'Enter' || key === ' ') && answer()),
      },
    },
    curtain,
    flash,
    h('div', { class: 'story__bars', tabIndex: -1, autofocus: true }),
    title,
    skip,
  );
  dialog.addEventListener('close', () => {
    isLeaving = true;
    game.closeStory();
    dialog.remove();
    next();
  });
  document.body.append(dialog);
  dialog.showModal();
  if (startsDark) return open(0);
  window.setTimeout(() => {
    lower(true, FADE);
    window.setTimeout(() => open(0), FADE * 1000 + 60);
  }, 30);
}

/** L'histoire du début, dans le ranch d'autrefois. */
const FILM: Scene = { label: 'L’histoire de La Clairière', cast: Object.values(FRIENDS).map((id) => [id, false] as const), play: scenario };

export function tellStory(game: Game, next: () => void = () => {}): void {
  const isKnown = game.settings.knowsStory;
  const end = (): void => {
    if (!isKnown) game.changeSettings({ knowsStory: true });
    next();
  };
  playScenes(game, [() => FILM], end, isKnown ? { startsDark: true, leaveLabel: 'Fermer', titleLabel: 'Revenir au ranch' } : { startsDark: true });
}
