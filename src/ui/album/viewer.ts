import { plural } from '../../core/text';
import { unknownSpecies } from '../../data/species';
import type { Game } from '../../game';
import { CAPTION_MAX_LENGTH, type Photo } from '../../save/album';
import { confirmDialog, downloadBlob } from '../dialogs';
import { button, h, longDate, setText } from '../dom';
import { imageIcon, speciesPortrait } from '../images';
import { photoFileName } from '../photo';

/** Au-delà, les créatures d'une vue d'ensemble sont seulement comptées. */
const MAX_PORTRAITS = 12;
const PORTRAIT_SIZE = 36;

interface ViewerListener {
  onRemoved: (photo: Photo) => void;
  onError: (message: string) => void;
  /** Une autre photo est affichée. */
  onTurn: () => void;
}

/** Une photo en grand, avec sa légende, son moment et ceux qui y figurent. */
export class PhotoViewer {
  current: Photo | null = null;
  private photos: readonly Photo[] = [];
  private url: string | null = null;
  private readonly image = h('img', { class: 'viewer__image', draggable: false });
  private readonly previous = button('‹', () => this.turn(-1), 'button button--square viewer__turn');
  private readonly next = button('›', () => this.turn(1), 'button button--square viewer__turn');
  private readonly caption = h('input', { class: 'field viewer__caption', type: 'text', maxLength: CAPTION_MAX_LENGTH, placeholder: 'Écrire une légende', autocomplete: 'off', attrs: { 'aria-label': 'Légende' } });
  private readonly moment = h('p', { class: 'viewer__moment' });
  private readonly date = h('p', { class: 'viewer__date' });
  private readonly subjects = h('ul', { class: 'viewer__subjects', attrs: { 'aria-label': 'Sur la photo' } });
  private readonly favorite = h('button', { type: 'button', class: 'button', on: { click: () => this.toggleFavorite() } });
  readonly element = h(
    'section',
    { class: 'viewer', hidden: true },
    h('div', { class: 'viewer__frame' }, this.previous, this.image, this.next),
    this.caption,
    h('div', { class: 'viewer__details' }, this.moment, this.date),
    this.subjects,
    h(
      'div',
      { class: 'viewer__actions' },
      this.favorite,
      button('Télécharger', () => this.download()),
      button('Retirer de l’album…', () => void this.remove(), 'button button--quiet'),
    ),
  );

  constructor(
    private readonly game: Game,
    private readonly listener: ViewerListener,
  ) {
    this.previous.setAttribute('aria-label', 'Photo plus récente');
    this.next.setAttribute('aria-label', 'Photo plus ancienne');
    this.caption.addEventListener('change', () => this.keepCaption());
    this.caption.addEventListener('keydown', (event) => {
      if (event.key === 'Enter') this.caption.blur();
    });
  }

  get isOpen(): boolean {
    return this.current !== null;
  }

  /** « 3 sur 12 ». */
  get position(): string {
    return this.current ? `${this.photos.indexOf(this.current) + 1} sur ${this.photos.length}` : '';
  }

  open(photo: Photo, photos: readonly Photo[]): void {
    this.photos = photos.includes(photo) ? photos : [photo];
    this.element.hidden = false;
    this.show(photo);
  }

  close(): void {
    this.keepCaption();
    this.current = null;
    this.element.hidden = true;
    this.releaseImage();
  }

  /** Flèches du clavier, sauf pendant l'écriture de la légende. */
  handleKey(event: KeyboardEvent): void {
    if (!this.isOpen || event.target === this.caption) return;
    if (event.key === 'ArrowLeft') this.turn(-1);
    else if (event.key === 'ArrowRight') this.turn(1);
  }

  private turn(step: number): void {
    const photo = this.current && this.photos[this.photos.indexOf(this.current) + step];
    if (!photo) return;
    this.show(photo);
    this.listener.onTurn();
  }

  private show(photo: Photo): void {
    this.keepCaption();
    this.current = photo;
    this.releaseImage();
    this.url = URL.createObjectURL(photo.image);
    this.image.src = this.url;
    this.image.alt = titleOf(photo);
    this.caption.value = photo.caption;
    setText(this.moment, momentOf(photo));
    const date = new Date(photo.takenAt);
    setText(this.date, `Prise le ${longDate(date)} à ${date.toLocaleTimeString('fr-FR', { timeStyle: 'short' })}`);
    this.renderSubjects(photo);
    this.renderFavorite(photo);
    const index = this.photos.indexOf(photo);
    this.previous.disabled = index === 0;
    this.next.disabled = index === this.photos.length - 1;
  }

  private renderSubjects({ subjects }: Photo): void {
    const shown = subjects.slice(0, MAX_PORTRAITS);
    const others = subjects.length - shown.length;
    this.subjects.hidden = subjects.length === 0;
    this.subjects.replaceChildren(
      ...shown.map(({ speciesId, nickname, variant }) => {
        const species = this.game.content.species.get(speciesId) ?? unknownSpecies(speciesId);
        return h('li', {}, speciesPortrait(this.game, species, variant, PORTRAIT_SIZE), `${variant ? '✨ ' : ''}${nickname}`);
      }),
      ...(others > 0 ? [h('li', { class: 'viewer__others' }, `et ${plural(others, 'autre')}`)] : []),
    );
  }

  private renderFavorite({ isFavorite }: Photo): void {
    this.favorite.setAttribute('aria-pressed', String(isFavorite));
    this.favorite.replaceChildren(imageIcon(this.game.sprites.emote('heart'), 16), 'Favorite');
  }

  private toggleFavorite(): void {
    const { current: photo } = this;
    if (!photo) return;
    photo.isFavorite = !photo.isFavorite;
    this.renderFavorite(photo);
    this.save(photo);
  }

  private keepCaption(): void {
    const { current: photo } = this;
    const caption = this.caption.value.trim().replace(/\s+/g, ' ');
    if (!photo || caption === photo.caption) return;
    photo.caption = caption;
    this.caption.value = caption;
    this.image.alt = titleOf(photo);
    this.save(photo);
  }

  private save(photo: Photo): void {
    this.game.album.update(photo).catch(() => this.listener.onError('Le navigateur n’a pas pu enregistrer ce changement.'));
  }

  private download(): void {
    if (this.current) downloadBlob(this.current.image, photoFileName(this.current));
  }

  private async remove(): Promise<void> {
    const { current: photo } = this;
    if (!photo) return;
    const confirmed = await confirmDialog({
      title: 'Retirer cette photo ?',
      details: [h('p', {}, 'Elle disparaîtra de l’album pour de bon. Téléchargez-la d’abord si vous voulez en garder une copie.')],
      confirmLabel: 'Retirer',
    });
    if (!confirmed) return;
    try {
      await this.game.album.remove(photo.id);
    } catch {
      this.listener.onError('Le navigateur n’a pas pu retirer cette photo.');
      return;
    }
    // Rien de ce qui se referme ne doit réécrire la photo que l'on vient de retirer.
    this.current = null;
    this.listener.onRemoved(photo);
  }

  private releaseImage(): void {
    if (!this.url) return;
    this.image.removeAttribute('src');
    URL.revokeObjectURL(this.url);
    this.url = null;
  }
}

/** La légende, ou à défaut le moment. */
export const titleOf = (photo: Photo): string => photo.caption || momentOf(photo);

/** Une espace insécable retient chaque « · » en fin de ligne. */
const momentOf = ({ day, time, season, weather, isPanorama }: Photo): string => [isPanorama && 'Tout le ranch', `Jour ${day}, ${time}`, season, weather].filter(Boolean).join('\u00a0· ');
