import type { Game } from '../game';
import { h, type Child } from './dom';
import { speciesPortrait } from './images';
import { tellStory } from './story';

/** Début d'une partie : la rencontre avec Chenipan, puis la présentation du centre. */
export async function beginStory(game: Game, openPc?: () => void): Promise<void> {
  await tellStory(game);
  welcome(game, openPc);
}

/** Présentation du centre, à la première visite ou quand une ancienne partie vient d'être convertie. */
function welcome(game: Game, openPc: () => void = () => {}): void {
  const { isConverted } = game;
  const step = (title: string, text: string): HTMLElement => h('li', {}, h('strong', {}, title), h('span', {}, text));
  const [first] = game.roster.in('active');
  const friends = game.roster.in(isConverted ? 'reserve' : 'active').slice(0, 4);
  const intro: Child[] = isConverted
    ? [h('p', {}, 'La Clairière est devenue un centre d’adoption ! Vos anciens Pokémon sont au PC, avec leurs cœurs et leurs surnoms. Faites revenir au ranch ceux que vous voulez.')]
    : [h('p', {}, `Vous voilà responsable d’un centre d’adoption. ${first ? `${first.nickname}, la mascotte du centre, découvre déjà le ranch.` : ''} Tout est encore nu : à vous de lui donner vie.`)];
  const dialog = h(
    'dialog',
    { class: 'dialog', attrs: { 'aria-labelledby': 'welcome-title' } },
    h('h2', { id: 'welcome-title' }, 'Bienvenue à La Clairière'),
    h('div', { class: 'dialog__details' }, friends.length > 0 && h('div', { class: 'farewell__pair' }, ...friends.map((record) => speciesPortrait(game, game.speciesOf(record), record.variant, 64))), ...intro),
    h(
      'ol',
      { class: 'steps' },
      step('Explorez', 'Partez en forêt et jouez avec les Pokémon sauvages pour devenir leur ami.'),
      step('Prenez soin d’eux', 'Au ranch, repas, caresses et compagnie remplissent leurs jauges.'),
      step('Trouvez-leur une famille', 'Chaque famille cherche un compagnon précis. Son don fait grandir le centre.'),
    ),
    h('form', { method: 'dialog', class: 'dialog__actions' }, isConverted && h('button', { class: 'button', value: 'pc' }, 'Ouvrir le PC'), h('button', { class: 'button button--primary' }, 'C’est parti !')),
  );
  dialog.addEventListener('close', () => {
    dialog.remove();
    if (dialog.returnValue === 'pc') openPc();
  });
  document.body.append(dialog);
  dialog.showModal();
}
