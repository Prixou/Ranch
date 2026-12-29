import type { Game } from '../game';
import { h, type Child } from './dom';
import { speciesPortrait } from './images';
import { startTutorial } from './tutorial';

/** Présentation de l'auberge, à la première visite ou quand une ancienne partie vient d'être convertie. */
export function welcome(game: Game, openPc: () => void = () => {}): void {
  const { isConverted } = game;
  const step = (title: string, text: string): HTMLElement => h('li', {}, h('strong', {}, title), h('span', {}, text));
  const friends = game.roster.in(isConverted ? 'reserve' : 'active').slice(0, 4);
  const intro: Child[] = isConverted
    ? [h('p', {}, 'La Clairière est devenue une auberge pour Pokémon ! Tous vos Pokémon sont au PC, avec leurs cœurs et leurs surnoms. Faites revenir au ranch ceux que vous voulez.')]
    : [h('p', {}, 'L’auberge de papi est à vous, mais elle a bien souffert ! Plus vous accueillerez de Pokémon, plus ils seront nombreux à vous aider à la réparer.')];
  const dialog = h(
    'dialog',
    { class: 'dialog', attrs: { 'aria-labelledby': 'welcome-title' } },
    h('h2', { id: 'welcome-title' }, 'Bienvenue à La Clairière'),
    h('div', { class: 'dialog__details' }, friends.length > 0 && h('div', { class: 'farewell__pair' }, ...friends.map((record) => speciesPortrait(game, game.speciesOf(record), record.variant, 64))), ...intro),
    h(
      'ol',
      { class: 'steps' },
      step('Explorez', 'Partez en forêt et jouez avec les Pokémon sauvages : votre premier ami vous y attend.'),
      step('Ramenez-les au ranch', `L’auberge a ${game.activeLimit} places. Ils y vivent au calme en attendant une famille.`),
      step('Trouvez-leur une famille', 'Des voyageurs cherchent un compagnon précis. Leurs dons paieront votre maison.'),
    ),
    h('form', { method: 'dialog', class: 'dialog__actions' }, isConverted ? h('button', { class: 'button', value: 'pc' }, 'Ouvrir le PC') : h('button', { class: 'button button--quiet' }, 'Passer le tuto'), h('button', { class: 'button button--primary', value: 'go', autofocus: true }, isConverted ? 'C’est parti !' : 'En forêt !')),
  );
  dialog.addEventListener('close', () => {
    dialog.remove();
    if (dialog.returnValue === 'pc') openPc();
    else if (dialog.returnValue === 'go' && !isConverted) startTutorial(game);
  });
  document.body.append(dialog);
  dialog.showModal();
  // Le bouton du bas a le curseur ; sur un petit écran, on lit quand même depuis le début.
  dialog.scrollTop = 0;
}
