import type { Game } from '../../game';
import type { Photo } from '../../save/album';
import { button, h, setText } from '../dom';
import { imageIcon } from '../images';
import { PhotoViewer, titleOf } from './viewer';

const ALL_SPECIES = '';

/** Album photo : les tirages du ranch, à feuilleter, légender et télécharger. */
export class AlbumWindow {
  private photos: Photo[] = [];
  private favoritesOnly = false;
  /** Adresses des vignettes affichées, à libérer quand la page change. */
  private urls: string[] = [];
  private readonly title = h('h2', { id: 'album-title' }, 'Album photo');
  private readonly count = h('span', { class: 'album__count' });
  private readonly back = button('‹ Album', () => this.showPage());
  private readonly favorites = h('button', { type: 'button', class: 'choice', on: { click: () => this.toggleFavorites() } }, 'Favorites');
  private readonly species = h('select', { class: 'field album__species', attrs: { 'aria-label': 'Montrer les photos d’un Pokémon' }, on: { change: () => this.renderGrid() } });
  private readonly filters = h('div', { class: 'album__filters' }, this.favorites, this.species);
  private readonly grid = h('ul', { class: 'album__grid' });
  private readonly empty = h('p', { class: 'album__empty' });
  private readonly status = h('p', { class: 'album__status', attrs: { role: 'status' } });
  private readonly download = h('input', { type: 'checkbox', on: { change: () => this.game.changeSettings({ downloadPhotos: this.download.checked }) } });
  private readonly footer = h(
    'footer',
    { class: 'album__footer' },
    h('label', { class: 'checkbox' }, this.download, 'Télécharger aussi chaque nouvelle photo'),
    h('p', {}, 'Les photos restent dans ce navigateur : le fichier de sauvegarde ne les contient pas.'),
  );
  private readonly viewer: PhotoViewer;
  private readonly body: HTMLElement;
  /** Présent dans la page seulement quand l'album est ouvert. */
  private readonly element: HTMLDialogElement;

  constructor(
    private readonly game: Game,
    private readonly root: HTMLElement,
  ) {
    this.viewer = new PhotoViewer(game, {
      onRemoved: (photo) => this.forget(photo),
      onError: (message) => this.say(message),
      onTurn: () => this.renderHeader(),
    });
    this.body = h('div', { class: 'album__body' }, this.filters, this.status, this.grid, this.empty, this.viewer.element);
    const close = button('×', () => this.element.close(), 'button button--close');
    close.setAttribute('aria-label', 'Fermer l’album');
    this.element = h('dialog', { class: 'album', attrs: { 'aria-labelledby': 'album-title' } }, h('header', { class: 'album__header' }, this.back, this.title, this.count, close), this.body, this.footer);
    // Échap referme d'abord la photo, puis l'album.
    this.element.addEventListener('cancel', (event) => {
      if (event.target !== this.element || !this.viewer.isOpen) return;
      event.preventDefault();
      this.showPage();
    });
    this.element.addEventListener('close', () => this.tidyUp());
    this.element.addEventListener('keydown', (event) => this.viewer.handleKey(event));
    // Un clic sur le fond, hors de l'album, le referme.
    this.element.addEventListener('pointerdown', (event) => {
      if (event.target === this.element) this.element.close();
    });
  }

  get isOpen(): boolean {
    return this.element.open;
  }

  /** Ouvre l'album, directement sur une photo si son identifiant est donné. */
  async open(photoId?: string): Promise<void> {
    if (this.isOpen) return;
    this.photos = [];
    this.favoritesOnly = false;
    this.download.checked = this.game.settings.downloadPhotos;
    this.say('');
    this.renderSpecies();
    this.showPage();
    setText(this.empty, 'Ouverture de l’album…');
    this.root.append(this.element);
    this.element.showModal();
    try {
      this.photos = await this.game.album.list();
    } catch (error) {
      console.warn('Album illisible', error);
      this.renderGrid();
      setText(this.empty, 'Ce navigateur ne donne pas accès à l’album (navigation privée ou stockage interdit). Vos photos sont téléchargées à la place.');
      return;
    }
    if (!this.isOpen) return;
    this.renderSpecies();
    const photo = this.photos.find(({ id }) => id === photoId);
    if (photo) this.showPhoto(photo);
    else this.showPage();
  }

  private showPhoto(photo: Photo): void {
    this.say('');
    this.viewer.open(photo, this.shown());
    for (const part of [this.filters, this.grid, this.empty, this.footer]) part.hidden = true;
    this.body.scrollTop = 0;
    this.renderHeader();
  }

  /** Revient aux pages de l'album, à l'endroit de la photo que l'on regardait. */
  private showPage(): void {
    const { current } = this.viewer;
    this.viewer.close();
    this.footer.hidden = false;
    this.renderGrid();
    const cell = current && this.grid.querySelector<HTMLElement>(`[data-photo="${current.id}"]`);
    if (!cell) this.body.scrollTop = 0;
    cell?.scrollIntoView({ block: 'center' });
    if (this.isOpen) (cell ?? this.grid.querySelector<HTMLElement>('button') ?? this.element.querySelector<HTMLElement>('.button--close'))?.focus({ preventScroll: true });
  }

  private shown(): Photo[] {
    const speciesId = this.species.value;
    return this.photos.filter(({ isFavorite, subjects }) => (!this.favoritesOnly || isFavorite) && (speciesId === ALL_SPECIES || subjects.some((subject) => subject.speciesId === speciesId)));
  }

  private toggleFavorites(): void {
    this.favoritesOnly = !this.favoritesOnly;
    this.renderGrid();
  }

  private renderHeader(): void {
    const { viewer, photos } = this;
    this.back.hidden = !viewer.isOpen;
    this.title.classList.toggle('is-discreet', viewer.isOpen);
    setText(this.count, viewer.isOpen ? viewer.position : photos.length > 0 ? `${photos.length}/${this.game.content.ranch.limits.photos}` : '');
  }

  /** Une photo se retrouve par ceux qui y figurent. */
  private renderSpecies(): void {
    const counts = new Map<string, number>();
    for (const { subjects } of this.photos) for (const speciesId of new Set(subjects.map((subject) => subject.speciesId))) counts.set(speciesId, (counts.get(speciesId) ?? 0) + 1);
    const nameOf = (id: string): string => this.game.content.species.get(id)?.name ?? id;
    const options = [...counts].sort(([a], [b]) => nameOf(a).localeCompare(nameOf(b), 'fr')).map(([id, count]) => h('option', { value: id }, `${nameOf(id)} (${count})`));
    const chosen = this.species.value;
    this.species.replaceChildren(h('option', { value: ALL_SPECIES }, 'Tous les Pokémon'), ...options);
    this.species.value = counts.has(chosen) ? chosen : ALL_SPECIES;
  }

  private renderGrid(): void {
    this.releaseUrls();
    const shown = this.shown();
    this.favorites.setAttribute('aria-pressed', String(this.favoritesOnly));
    this.filters.hidden = this.photos.length === 0;
    this.grid.hidden = shown.length === 0;
    this.grid.replaceChildren(...shown.map((photo) => this.cell(photo)));
    this.empty.hidden = shown.length > 0;
    setText(this.empty, this.photos.length === 0 ? 'L’album est encore vide. L’outil Photo (touche 5) y range chaque cliché.' : 'Aucune photo ne correspond à ce choix.');
    this.renderHeader();
  }

  private cell(photo: Photo): HTMLElement {
    const url = URL.createObjectURL(photo.thumbnail);
    this.urls.push(url);
    const title = titleOf(photo);
    return h(
      'li',
      {},
      h(
        'button',
        { type: 'button', class: 'album__photo', attrs: { 'data-photo': photo.id, 'aria-label': `${title}${photo.isFavorite ? ', favorite' : ''}` }, on: { click: () => this.showPhoto(photo) } },
        h('img', { src: url, alt: '', decoding: 'async', draggable: false }),
        h('span', { class: 'album__caption' }, title),
        photo.isFavorite && h('span', { class: 'album__heart' }, imageIcon(this.game.sprites.emote('heart'), 24)),
      ),
    );
  }

  private forget(photo: Photo): void {
    const index = this.shown().indexOf(photo);
    this.photos = this.photos.filter((other) => other !== photo);
    const neighbours = this.shown();
    this.renderSpecies();
    const next = neighbours[Math.min(index, neighbours.length - 1)];
    if (next) this.showPhoto(next);
    else this.showPage();
    this.say(`Photo retirée.${this.photos.length > 0 ? ` Il en reste ${this.photos.length}.` : ''}`);
  }

  private say(message: string): void {
    this.status.hidden = message === '';
    setText(this.status, message);
  }

  /** Fermé, l'album ne garde aucune image en mémoire. */
  private tidyUp(): void {
    this.element.remove();
    this.viewer.close();
    this.releaseUrls();
    this.grid.replaceChildren();
    this.photos = [];
  }

  private releaseUrls(): void {
    for (const url of this.urls) URL.revokeObjectURL(url);
    this.urls = [];
  }
}
