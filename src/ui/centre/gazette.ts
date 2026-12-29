import { decodeImage } from '../../assets/pixels';
import type { PageRecord } from '../../core/types';
import type { Game } from '../../game';
import { h } from '../dom';

/** Largeur de la photo avant qu'elle ne soit posée sur la page, en pixels d'écran. */
const USUAL_WIDTH = 480;

/** Un numéro du journal, déplié. */
export function newspaper({ content }: Game, page: PageRecord): HTMLElement {
  const season = content.ranch.seasons.list.find(({ id }) => id === page.season)?.name;
  const photo = h('canvas', { class: 'gazette__photo', attrs: { role: 'img', 'aria-label': `Photo à la une : ${page.headline}` } });
  void decodeImage(page.photo).then((image) => {
    // Agrandie d'un nombre entier de fois, au moins autant que l'écran : la feuille de style l'ajuste.
    const zoom = Math.max(1, Math.ceil(((photo.getBoundingClientRect().width || USUAL_WIDTH) * window.devicePixelRatio) / image.width));
    Object.assign(photo, { width: image.width * zoom, height: image.height * zoom });
    const context = photo.getContext('2d');
    if (!context) return;
    context.imageSmoothingEnabled = false;
    context.drawImage(image, 0, 0, photo.width, photo.height);
  });
  return h(
    'article',
    { class: 'gazette' },
    h('header', { class: 'gazette__head' }, h('h2', {}, 'La Gazette de la Clairière'), h('p', {}, h('span', {}, `N° ${page.issue}`), h('span', {}, [`Jour ${page.day}`, season].filter(Boolean).join(', ')), h('span', {}, 'Prix : une baie'))),
    h('h3', { class: 'gazette__headline' }, page.headline),
    h('figure', { class: 'gazette__figure' }, photo, h('figcaption', {}, page.isOurs ? 'Photo : le ranch' : 'Photo : notre envoyée spéciale')),
    h('p', { class: 'gazette__story' }, page.story),
    page.briefs.length > 0 && h('section', { class: 'gazette__briefs' }, h('h4', {}, 'En bref'), ...page.briefs.map(brief)),
  );
}

/** « Météo : beau sur le ranch. » : la rubrique, puis la nouvelle. */
function brief(text: string): HTMLElement {
  const [topic = '', ...rest] = text.split(' : ');
  return rest.length > 0 ? h('p', {}, h('strong', {}, topic), rest.join(' : ')) : h('p', {}, text);
}
