import { decodeImage } from '../../assets/pixels';
import type { PageRecord } from '../../core/types';
import type { Game } from '../../game';
import { NOTES } from '../../secrets/carnet';
import { CONFESSION } from '../../secrets/news';
import { EDITOR } from '../../secrets/places/common';
import { h } from '../dom';
import { menuIcon } from '../iconButton';
import { speciesPortrait } from '../images';

/** Largeur d'une photo avant qu'elle ne soit posée sur la page, en pixels d'écran. */
const USUAL_WIDTH = 480;

/** Une photo gardée avec la partie, nette à toutes les tailles. */
export function printed(data: string, label: string, className = ''): HTMLCanvasElement {
  const photo = h('canvas', { class: className, attrs: { role: 'img', 'aria-label': label } });
  void decodeImage(data).then((image) => {
    // Agrandie d'un nombre entier de fois, au moins autant que l'écran : la feuille de style l'ajuste.
    const zoom = Math.max(1, Math.ceil(((photo.getBoundingClientRect().width || USUAL_WIDTH) * window.devicePixelRatio) / image.width));
    Object.assign(photo, { width: image.width * zoom, height: image.height * zoom });
    const context = photo.getContext('2d');
    if (!context) return;
    context.imageSmoothingEnabled = false;
    context.drawImage(image, 0, 0, photo.width, photo.height);
  });
  return photo;
}

/** Un numéro du journal, déplié. */
export function newspaper(game: Game, page: PageRecord): HTMLElement {
  const season = game.content.ranch.seasons.list.find(({ id }) => id === page.season)?.name;
  const photo = printed(page.photo, `Photo à la une : ${page.headline}`, 'gazette__photo');
  return h(
    'article',
    { class: 'gazette' },
    h('header', { class: 'gazette__head' }, h('h2', {}, 'La Gazette de la Clairière'), h('p', {}, h('span', {}, `N° ${page.issue}`), h('span', {}, [`Jour ${page.day}`, season].filter(Boolean).join(', ')), h('span', {}, 'Prix : une baie'))),
    h('h3', { class: 'gazette__headline' }, page.headline),
    h('figure', { class: 'gazette__figure' }, photo, h('figcaption', {}, page.isOurs ? 'Photo : le ranch' : 'Photo : notre envoyée spéciale')),
    h('p', { class: 'gazette__story' }, page.story),
    page.lead !== undefined && insert(game, page.lead),
    page.briefs.length > 0 && h('section', { class: 'gazette__briefs' }, h('h4', {}, 'En bref'), ...page.briefs.map(brief)),
  );
}

/** L'encart du jour : une piste à suivre, ou ce que la rédaction finit par avouer. */
function insert(game: Game, id: string): HTMLElement | null {
  const { note } = NOTES.get(id) ?? {};
  if (!note) return null;
  if (id === CONFESSION) {
    const editor = game.content.species.get(EDITOR);
    return h(
      'section',
      { class: 'gazette__insert' },
      editor && speciesPortrait(game, editor, false, 76),
      h('div', {}, h('h4', {}, 'Mot de la rédaction'), h('p', {}, 'La rédaction était déguisée. On l’a reconnue sept fois. Elle démissionne.'), h('p', {}, h('em', {}, 'Page deux : la rédaction a changé d’avis.'))),
    );
  }
  return h(
    'section',
    { class: 'gazette__insert' },
    menuIcon(game, 'notebook'),
    h('div', {}, h('h4', {}, 'La piste du jour'), h('p', {}, note.clue)),
    game.carnet.has(id) && h('span', { class: 'gazette__stamp' }, 'Trouvé !'),
  );
}

/** « Météo : beau sur le ranch. » : la rubrique, puis la nouvelle. */
function brief(text: string): HTMLElement {
  const [topic = '', ...rest] = text.split(' : ');
  return rest.length > 0 ? h('p', {}, h('strong', {}, topic), rest.join(' : ')) : h('p', {}, text);
}
