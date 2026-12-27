import type { Game } from '../game';
import { h } from './dom';
import { illustratedPages, type Page } from './pages';

/** L'histoire du jeu, écrite par le joueur ; ses tableaux viennent de `scripts/capture-story.mjs`. */
const PAGES: readonly Page[] = [
  { image: 'story_1', title: 'Au bout du chemin', text: 'Votre grand-père tenait l’auberge de La Clairière. Loin de tout, il logeait et soignait les Pokémon de passage.' },
  { image: 'story_2', title: 'Trop pour lui seul', text: 'Puis les années ont passé. Dans son coin reculé, il peinait déjà à s’occuper de lui. L’herbe a poussé, et plus personne n’est venu.' },
  { image: 'story_3', title: 'La retraite', text: 'Un soir d’été, il a pris sa valise et vous a confié les clés. Le ranch est à vous, maintenant.' },
  { image: 'story_4', title: 'Votre rêve', text: 'Rendre heureux humains et Pokémon : à chaque Pokémon que vous rencontrerez, trouvez la famille qui lui va.' },
];

/** Raconte l'histoire, puis `next` ; on peut la passer dès la première page. */
export function tellStory(game: Game, next: () => void = () => {}): void {
  const isKnown = game.settings.knowsStory;
  const close = (): void => dialog.close();
  const dialog: HTMLDialogElement = h(
    'dialog',
    { class: 'dialog story', attrs: { 'aria-labelledby': 'story-title' } },
    h('h2', { id: 'story-title', class: 'guide__title' }, 'La Clairière'),
    ...illustratedPages(PAGES, { leaveLabel: isKnown ? 'Fermer' : 'Passer', leave: close, finishLabel: isKnown ? 'Fermer' : 'Au ranch !', finish: close }),
  );
  dialog.addEventListener('close', () => {
    dialog.remove();
    if (!isKnown) game.changeSettings({ knowsStory: true });
    next();
  });
  document.body.append(dialog);
  dialog.showModal();
}
