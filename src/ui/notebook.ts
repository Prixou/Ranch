import type { Game } from '../game';
import { NOTES } from '../secrets/carnet';
import type { Chapter, Note } from '../secrets/chapter';
import { FOLK } from '../secrets/folk';
import { friendPortrait } from './centre/family';
import { button, h, setText } from './dom';
import { speciesPortrait } from './images';

/** Un portrait, une espèce ou un lieu : en vignette, ou en grand sur sa page. */
export function pictureOf(game: Game, { picture }: Chapter, isLarge = false): HTMLElement {
  if ('portrait' in picture) return friendPortrait(game, picture.portrait, isLarge ? 'scene' : 'faces');
  if ('species' in picture) {
    const species = game.content.species.get(picture.species);
    return h('span', { class: `notebook__frame${isLarge ? ' is-large' : ''}` }, species && speciesPortrait(game, species, false, isLarge ? 128 : 48));
  }
  const image = h('img', { src: new URL(`${import.meta.env.BASE_URL}assets/ui/${picture.image}.webp`, document.baseURI).href, alt: '', draggable: false });
  image.addEventListener('error', () => image.remove());
  return h('span', { class: `notebook__frame notebook__view${isLarge ? ' is-large' : ''}` }, image);
}

/** On n'apprend le prénom de quelqu'un qu'une fois son histoire connue. */
export const nameOn = ({ carnet }: Game, chapter: Chapter): string => (chapter.name && carnet.isComplete(chapter) ? chapter.name : chapter.title);
export const chapterOf = (id: string): Chapter | undefined => NOTES.get(id)?.chapter ?? FOLK.find((chapter) => chapter.id === id);

const TABS = [
  { id: 'folk', label: 'Les gens d’ici' },
  { id: 'nooks', label: 'Petits secrets' },
] as const;

/** Le carnet : ce que l'on a remarqué chez les gens d'ici, ce que chaque lieu cache, et ce qu'il reste à deviner. */
export class Notebook {
  private tab: (typeof TABS)[number]['id'] = 'folk';
  private readonly title = h('h2', { id: 'notebook-title' }, 'Carnet');
  private readonly count = h('span', { class: 'album__count' });
  private readonly back = button('‹ Carnet', () => this.showList());
  private readonly body = h('div', { class: 'album__body notebook__body' });
  /** Présent dans la page seulement quand le carnet est ouvert. */
  private readonly element: HTMLDialogElement;
  private current: Chapter | null = null;
  private scroll = 0;

  constructor(
    private readonly game: Game,
    private readonly root: HTMLElement,
  ) {
    const close = button('×', () => this.element.close(), 'button button--close');
    close.setAttribute('aria-label', 'Fermer le carnet');
    this.element = h('dialog', { class: 'album notebook', attrs: { 'aria-labelledby': 'notebook-title' } }, h('header', { class: 'album__header' }, this.back, this.title, this.count, close), this.body);
    // Échap referme d'abord la page, puis le carnet.
    this.element.addEventListener('cancel', (event) => {
      if (!this.current) return;
      event.preventDefault();
      this.showList();
    });
    this.element.addEventListener('close', () => {
      this.game.isReading = false;
      this.element.remove();
    });
    this.element.addEventListener('pointerdown', (event) => {
      if (event.target === this.element) this.element.close();
    });
  }

  /** Ouvre le carnet, directement à la page de quelqu'un ou d'un lieu si elle est donnée. Tout s'arrête le temps de lire. */
  open(id?: string): void {
    if (document.querySelector('dialog[open]')) return;
    this.game.isReading = true;
    this.root.append(this.element);
    this.scroll = 0;
    const chapter = id === undefined ? undefined : chapterOf(id);
    if (chapter) {
      this.tab = chapter.isStory ? 'folk' : 'nooks';
      this.showPage(chapter);
    } else this.showList();
    this.element.showModal();
    this.body.scrollTop = 0;
  }

  private showList(): void {
    const { carnet } = this.game;
    const from = this.current;
    this.current = null;
    this.back.hidden = true;
    this.title.hidden = false;
    setText(this.title, 'Carnet');
    const { found, total } = carnet.score;
    setText(this.count, `${found} sur ${total}`);
    this.count.title = 'Petits détails remarqués';
    const chapters = this.tab === 'folk' ? carnet.folk : carnet.nooks;
    // Ceux que l'on connaît d'abord ; les autres attendent, dans l'ordre où on les croisera.
    const known = chapters.filter((chapter) => carnet.found(chapter).length > 0);
    this.body.replaceChildren(
      h('div', { class: 'choices notebook__tabs', attrs: { role: 'group', 'aria-label': 'Parties du carnet' } }, ...TABS.map(({ id, label }) => h('button', { type: 'button', class: 'choice', attrs: { 'aria-pressed': String(id === this.tab) }, on: { click: () => this.turnTo(id) } }, label))),
      h('ul', { class: 'notebook__grid' }, ...[...known, ...chapters.filter((chapter) => !known.includes(chapter))].map((chapter) => h('li', {}, this.card(chapter)))),
    );
    this.body.scrollTop = this.scroll;
    if (from) this.body.querySelector<HTMLElement>(`[data-chapter="${from.id}"]`)?.focus({ preventScroll: true });
  }

  private turnTo(tab: (typeof TABS)[number]['id']): void {
    this.tab = tab;
    this.scroll = 0;
    this.showList();
  }

  private card(chapter: Chapter): HTMLElement {
    const { game } = this;
    const { carnet } = game;
    const found = carnet.found(chapter);
    const isKnown = found.length > 0 || !chapter.isStory;
    const label = `${isKnown ? nameOn(game, chapter) : 'Quelqu’un que vous ne connaissez pas encore'} : ${found.length} sur ${chapter.notes.length}`;
    return h(
      'button',
      { type: 'button', class: `notebook__card${carnet.isComplete(chapter) ? ' is-complete' : ''}`, attrs: { 'data-chapter': chapter.id, 'aria-label': label }, on: { click: () => ((this.scroll = this.body.scrollTop), this.showPage(chapter)) } },
      isKnown ? pictureOf(game, chapter) : h('span', { class: 'notebook__frame notebook__unknown' }, '?'),
      h('span', { class: 'notebook__words' }, h('strong', {}, isKnown ? nameOn(game, chapter) : '…'), !isKnown && h('span', { class: 'notebook__where' }, chapter.where), h('span', { class: 'notebook__dots' }, ...chapter.notes.map(({ id }) => h('i', { class: carnet.has(id) ? 'is-on' : '' })))),
    );
  }

  private showPage(chapter: Chapter): void {
    const { game } = this;
    const { carnet } = game;
    this.current = chapter;
    this.back.hidden = false;
    this.title.hidden = true;
    const found = carnet.found(chapter);
    const riddles = carnet.riddles(chapter);
    const isKnown = found.length > 0 || !chapter.isStory;
    const isComplete = found.length === chapter.notes.length;
    setText(this.count, `${found.length} sur ${chapter.notes.length}`);
    const { use, useFrom, useBefore } = chapter;
    const useful = !isKnown || !use ? undefined : useFrom === undefined || carnet.has(useFrom) ? use : useBefore;
    const name = nameOn(game, chapter);
    this.body.replaceChildren(
      h(
        'section',
        { class: 'notebook__page' },
        h(
          'header',
          { class: 'notebook__who' },
          isKnown ? pictureOf(game, chapter, true) : h('span', { class: 'notebook__frame notebook__unknown is-large' }, '?'),
          h('div', { class: 'notebook__name' }, h('h3', {}, isKnown ? name : 'Qui est-ce ?'), (!isKnown || name !== chapter.title) && h('p', { class: 'centre__next' }, isKnown ? chapter.title : chapter.where)),
          useful && h('p', { class: 'notebook__use' }, useful),
        ),
        found.length > 0 && h('ol', { class: 'notebook__notes' }, ...found.map((note) => h('li', {}, h('span', { class: 'notebook__day' }, `Jour ${carnet.dayOf(note.id)}`), h('p', {}, note.text)))),
        ...riddles.map((note) => this.riddle(note)),
        riddles.length === 0 && h('p', { class: 'notebook__later' }, isComplete ? (chapter.isStory ? 'Vous savez tout. Ou presque.' : 'Ce lieu n’a plus de secret pour vous. Ou presque.') : 'La suite viendra en son temps.'),
      ),
    );
    this.body.scrollTop = 0;
  }

  /** Ce qu'il reste à deviner ; une rumeur du marchand, ou la Gazette, dit où regarder. */
  private riddle({ id, riddle, clue }: Note): HTMLElement {
    return h('div', { class: 'notebook__riddle' }, h('span', { class: 'notebook__mark', attrs: { 'aria-hidden': 'true' } }, '?'), h('div', {}, h('p', {}, riddle), this.game.carnet.hasHeard(id) && h('p', { class: 'notebook__clue' }, h('strong', {}, 'Une piste : '), clue)));
  }
}
