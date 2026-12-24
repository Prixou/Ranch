import { createUid, distance } from '../core/math';
import type { Game } from '../game';
import type { Camera } from '../render/camera';
import { CLEAN_VIEW, Renderer } from '../render/renderer';
import type { Photo, PhotoSubject } from '../save/album';
import type { AlbumWindow } from './album/album';
import { downloadBlob, fileStamp } from './dialogs';
import { button, h } from './dom';

/** Temps pendant lequel l'interface s'efface autour du déclic. */
const HIDDEN_MS = 520;
const PRINT_VISIBLE_MS = 12_000;
/** Agrandissement et taille limite de la photo du ranch entier. */
const PANORAMA_ZOOM = 2;
const PANORAMA_MAX_SIDE = 8192;
const THUMBNAIL_WIDTH = 480;
/** Une créature à moitié sortie du cadre n'est pas « sur la photo ». */
const FRAME_MARGIN = 8;

interface Shot {
  canvas: HTMLCanvasElement;
  camera: Camera;
}

/** Appareil photo : masque l'interface, capture le ranch au pixel près, range le tirage dans l'album et télécharge le PNG. */
export class PhotoBooth {
  private isBusy = false;
  private print: { element: HTMLElement; url: string; timer: number } | null = null;

  constructor(
    private readonly game: Game,
    private readonly root: HTMLElement,
    private readonly album: AlbumWindow,
  ) {}

  /** Photographie exactement ce que montre l'écran. */
  shoot(): Promise<void> {
    return this.develop(() => {
      const { renderer } = this.game;
      renderer.draw(CLEAN_VIEW);
      return renderer;
    }, false);
  }

  /** Photographie toute la carte d'un seul tenant. */
  private shootPanorama(): Promise<void> {
    return this.develop(() => {
      const { world, sprites } = this.game;
      const { width, height } = world.terrain;
      const zoom = Math.max(1, Math.min(PANORAMA_ZOOM, Math.floor(PANORAMA_MAX_SIDE / Math.max(width, height))));
      const renderer = new Renderer(document.createElement('canvas'), world, sprites);
      renderer.resize(width * zoom, height * zoom);
      renderer.camera.zoom = zoom;
      renderer.camera.centerOn({ x: width / 2, y: height / 2 });
      renderer.draw(CLEAN_VIEW);
      return renderer;
    }, true);
  }

  private async develop(capture: () => Shot, isPanorama: boolean): Promise<void> {
    if (this.isBusy) return;
    this.isBusy = true;
    this.dismissPrint();
    this.root.classList.add('is-hidden');
    const flash = h('div', { class: 'flash' });
    document.body.append(flash);
    try {
      const { canvas, camera } = capture();
      const scene = this.describe(camera);
      const [image, thumbnail] = await Promise.all([toBlob(canvas, 'image/png'), toBlob(reduce(canvas), 'image/webp'), wait(HIDDEN_MS)]);
      this.showInterface(flash);
      const photo: Photo = { id: createUid('photo'), takenAt: Date.now(), isPanorama, image, thumbnail, ...scene, caption: '', isFavorite: false };
      const isKept = await this.keep(photo);
      const fileName = photoFileName(photo);
      // Une photo que l'album ne peut pas prendre n'est jamais perdue.
      const isDownloaded = (this.game.settings.downloadPhotos || !isKept) && (await downloadBlob(image, fileName));
      this.showPrint(photo, isKept, isDownloaded ? fileName : null);
    } catch {
      this.game.toast('La photo n’a pas pu être développée par le navigateur.', 'warning');
    } finally {
      this.showInterface(flash);
      this.isBusy = false;
    }
  }

  private showInterface(flash: HTMLElement): void {
    flash.remove();
    this.root.classList.remove('is-hidden');
  }

  /** Le moment et les créatures, pour retrouver la photo plus tard. */
  private describe(camera: Camera): Pick<Photo, 'day' | 'time' | 'season' | 'weather' | 'subjects'> {
    const { actors, clock, sky } = this.game.world;
    const { x, y, width, height } = camera.visibleArea();
    const center = { x: x + width / 2, y: y + height / 2 };
    const subjects = actors
      .filter((actor) => actor.x > x + FRAME_MARGIN && actor.x < x + width - FRAME_MARGIN && actor.y > y + FRAME_MARGIN && actor.y < y + height)
      .sort((a, b) => distance(a, center) - distance(b, center))
      .map(({ record: { speciesId, nickname, variant } }): PhotoSubject => ({ speciesId, nickname, variant }));
    return { day: clock.day, time: clock.label, season: sky.season?.name ?? null, weather: sky.weather?.name ?? null, subjects };
  }

  /** Range la photo dans l'album ; `false` s'il est plein ou si le navigateur refuse. */
  private async keep(photo: Photo): Promise<boolean> {
    const { album, content } = this.game;
    const limit = content.ranch.limits.photos;
    try {
      if ((await album.count()) >= limit) {
        this.game.toast(`L’album est plein (${limit} photos) : celle-ci est seulement téléchargée. Retirez-en pour faire de la place.`, 'warning');
        return false;
      }
      await album.add(photo);
      return true;
    } catch (error) {
      console.warn('Photo non rangée dans l’album', error);
      this.game.toast('Ce navigateur refuse de garder la photo dans l’album : elle est seulement téléchargée.', 'warning');
      return false;
    }
  }

  /** Tirage posé dans un coin : mène à l'album et propose la vue d'ensemble. */
  private showPrint(photo: Photo, isKept: boolean, fileName: string | null): void {
    const url = URL.createObjectURL(photo.image);
    const close = button('×', () => this.dismissPrint(), 'button button--close');
    close.setAttribute('aria-label', 'Ranger la photo');
    const openAlbum = button('Voir dans l’album', () => this.album.open(photo.id), 'print__link');
    const element = h(
      'figure',
      { class: 'print', attrs: { role: 'status' } },
      close,
      h('img', { src: url, alt: 'Photo du ranch qui vient d’être prise' }),
      h('figcaption', {}, isKept ? 'Dans l’album !' : fileName ? 'Photo téléchargée' : 'Photo non gardée', isKept ? openAlbum : h('small', {}, fileName ?? 'Le téléchargement a été refusé.')),
      !photo.isPanorama && button('Photographier tout le ranch', () => void this.shootPanorama()),
    );
    this.root.append(element);
    this.print = { element, url, timer: window.setTimeout(() => this.dismissPrint(), PRINT_VISIBLE_MS) };
  }

  private dismissPrint(): void {
    if (!this.print) return;
    clearTimeout(this.print.timer);
    this.print.element.remove();
    URL.revokeObjectURL(this.print.url);
    this.print = null;
  }
}

export const photoFileName = ({ takenAt, isPanorama }: Photo): string => `${isPanorama ? 'ranch-entier' : 'ranch'}-${fileStamp(new Date(takenAt))}.png`;

function reduce(canvas: HTMLCanvasElement): HTMLCanvasElement {
  const scale = Math.min(1, THUMBNAIL_WIDTH / canvas.width);
  const small = h('canvas', { width: Math.round(canvas.width * scale), height: Math.max(1, Math.round(canvas.height * scale)) });
  const context = small.getContext('2d');
  if (context) {
    context.imageSmoothingQuality = 'high';
    context.drawImage(canvas, 0, 0, small.width, small.height);
  }
  return small;
}

/** `toBlob` copie l'image à l'appel : le jeu peut continuer à dessiner pendant l'encodage. */
function toBlob(canvas: HTMLCanvasElement, type: string): Promise<Blob> {
  return new Promise((resolve, reject) => {
    canvas.toBlob((blob) => (blob ? resolve(blob) : reject(new Error('Encodage impossible'))), type, 0.92);
  });
}

const wait = (ms: number): Promise<void> => new Promise((resolve) => setTimeout(resolve, ms));
