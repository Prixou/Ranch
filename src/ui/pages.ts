import { pictureUrl } from '../assets/packs';
import { clamp } from '../core/math';
import { button, h, setText } from './dom';

/** Glissement du doigt, en pixels, qui tourne la page. */
const SWIPE = 40;

export interface Page {
  /** Nom de l'image dans `assets/ui`, sans son extension. */
  image: string;
  title: string;
  text: string;
}

interface Turning {
  /** Bouton de gauche, à la première page. */
  leaveLabel: string;
  leave: () => void;
  /** Bouton de droite, à la dernière. */
  finishLabel: string;
  finish: () => void;
}

/** Des pages illustrées que l'on tourne une à une : les tutoriels et les montées de niveau. Une page peut aussi être faite sur mesure. */
export function illustratedPages(contents: readonly (Page | HTMLElement)[], { leaveLabel, leave, finishLabel, finish }: Turning): HTMLElement[] {
  const pages = contents.map((content) => {
    if (content instanceof HTMLElement) return content;
    const { image: name, title, text } = content;
    const image = h('img', { alt: '', draggable: false });
    void pictureUrl(`ui/${name}.webp`).then((url) => (image.src = url));
    // Sans l'image, le texte suffit.
    image.addEventListener('error', () => image.remove());
    // Un « ! » ne commence jamais une ligne, et « touchez-le » ne se coupe pas.
    const flowing = text.replace(/ (?=[!?:;»])/g, '\u00a0').replace(/-(?=(?:la|les?|lui|vous|un|y)\b)/g, '-\u2060');
    return h('section', { class: 'guide__page' }, image, h('h3', {}, title), h('p', {}, flowing));
  });
  const pips = pages.map(() => h('span'));
  const last = pages.length - 1;
  let current = 0;
  const show = (page: number): void => {
    current = clamp(page, 0, last);
    pages.forEach(({ classList }, i) => {
      classList.toggle('is-before', i < current);
      classList.toggle('is-after', i > current);
      pips[i]!.classList.toggle('is-on', i === current);
    });
    setText(backward, current === 0 ? leaveLabel : 'Retour');
    setText(onward, current === last ? finishLabel : 'Suivant');
  };
  const backward = button(leaveLabel, () => (current === 0 ? leave() : show(current - 1)));
  const onward = button('Suivant', () => (current === last ? finish() : show(current + 1)), 'button button--primary');
  show(0);
  // Au doigt, les pages se tournent aussi en glissant.
  let from = NaN;
  const turn = {
    pointerdown: ({ clientX, pointerType }: PointerEvent) => void (from = pointerType === 'touch' ? clientX : NaN),
    pointerup: ({ clientX }: PointerEvent) => void (Math.abs(clientX - from) > SWIPE && show(current + Math.sign(from - clientX))),
  };
  const guide = h('div', { class: 'guide', attrs: { 'aria-live': 'polite' }, on: turn }, ...pages);
  // Une seule page : rien à tourner, rien à passer.
  return [guide, last === 0 ? h('div', { class: 'dialog__actions' }, onward) : h('div', { class: 'dialog__actions guide__nav' }, backward, h('div', { class: 'pips' }, ...pips), onward)];
}

/** La fenêtre d'une nouveauté : une page ou plusieurs, puis `next` une fois refermée. */
export function openPages(contents: readonly (Page | HTMLElement)[], finishLabel: string, next: () => void = () => {}): void {
  const heading = contents[0] instanceof HTMLElement ? contents[0].querySelector('h2')?.textContent : (contents[0] as Page | undefined)?.title;
  const dialog = h('dialog', { class: 'dialog lessons', attrs: { 'aria-label': heading ?? '' } });
  const close = (): void => dialog.close();
  dialog.append(...illustratedPages(contents, { leaveLabel: 'Passer', leave: close, finishLabel, finish: close }));
  dialog.addEventListener('close', () => {
    dialog.remove();
    next();
  });
  document.body.append(dialog);
  dialog.showModal();
  dialog.querySelector<HTMLElement>('.button--primary')?.focus({ preventScroll: true });
}
