import type { Game } from '../game';
import { FRIENDS, scenario } from '../story/scenario';
import type { Theatre } from '../story/stage';
import { button, h } from './dom';

/** Joue l'histoire dans le ranch d'autrefois, sans un mot, puis `next` ; on peut la passer à tout moment. */
export function tellStory(game: Game, next: () => void = () => {}): void {
  const isKnown = game.settings.knowsStory;
  const curtain = h('div', { class: 'story__curtain' });
  const title = h('div', { class: 'story__title', hidden: true }, h('h2', {}, 'La Clairière'), h('span', { class: 'button button--primary' }, isKnown ? 'Revenir au ranch' : 'Au ranch !'));
  const theatre: Theatre = {
    curtain(isDown, seconds) {
      curtain.style.transitionDuration = `${seconds}s`;
      curtain.classList.toggle('is-up', !isDown);
    },
    title() {
      title.hidden = false;
      skip.hidden = true;
    },
  };
  const answer = (): void => void (stage.isAnswered ||= !title.hidden);

  const skip = button(isKnown ? 'Fermer' : 'Passer', () => dialog.close(), 'button story__skip');
  const dialog: HTMLDialogElement = h(
    'dialog',
    {
      class: 'story',
      attrs: { 'aria-label': 'L’histoire de La Clairière' },
      on: {
        pointerup: ({ target }: PointerEvent) => void (target instanceof Node && !skip.contains(target) && answer()),
        keydown: ({ target, key }: KeyboardEvent) => void (target !== skip && (key === 'Enter' || key === ' ') && answer()),
      },
    },
    curtain,
    h('div', { class: 'story__bars', tabIndex: -1, autofocus: true }),
    title,
    skip,
  );
  dialog.addEventListener('close', () => {
    game.closeStory();
    dialog.remove();
    if (!isKnown) game.changeSettings({ knowsStory: true });
    next();
  });
  document.body.append(dialog);
  dialog.showModal();

  const stage = game.openStory(theatre);
  const script = function* () {
    yield* scenario(stage);
    dialog.close();
  };
  void stage.prepare(Object.values(FRIENDS)).then(() => stage.play(script()));
}
