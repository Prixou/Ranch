import { clamp, createUid, distance } from '../core/math';
import type { Rect } from '../core/types';
import type { Game } from '../game';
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
  /** Ce que l'on y voit, en pixels du monde. */
  area: Rect;
}

/** Ce que l'on fait d'un tirage. */
interface Purpose {
  isPanorama?: boolean;
  /** Portrait d'un ami de papi : il porte son nom. */
  friend?: string;
  /** Rien n'est gardé : on revoit une scène. */
  isTrial?: boolean;
}

/** Appareil photo : masque l'interface, capture le ranch au pixel près, range le tirage dans l'album et télécharge le PNG. */
export class PhotoBooth {
  private isBusy = false;
  private print: { element: HTMLElement; url: string; timer: number } | null = null;

  constructor(
    private readonly game: Game,
    private readonly root: HTMLElement,
    private readonly album: AlbumWindow,
  ) {
    game.events.on('friendPosed', ({ name, area }) => void this.portray(name, area));
  }

  /** Photographie exactement ce que montre l'écran. */
  shoot(): Promise<void> {
    return this.develop(() => {
      const { renderer } = this.game;
      renderer.draw(CLEAN_VIEW);
      return { canvas: renderer.canvas, area: renderer.camera.visibleArea() };
    });
  }

  /** Un ami de papi et sa famille posent : un gros plan, que la vue du joueur ne suit pas. */
  private portray(friend: string, area: Rect): Promise<void> {
    return this.develop(
      () => {
        const { renderer, world } = this.game.scene;
        const { camera, canvas } = renderer;
        const { x, y, zoom } = camera;
        const { hint } = world;
        const close = Math.max(1, Math.floor(Math.min(canvas.width / area.width, canvas.height / area.height)));
        const [width, height] = [area.width * close, area.height * close];
        world.hint = null;
        camera.zoom = close;
        camera.centerOn({ x: area.x + area.width / 2, y: area.y + area.height / 2 });
        renderer.draw(CLEAN_VIEW);
        const corner = camera.toScreen(area);
        const [left, top] = [clamp(Math.round(corner.x), 0, canvas.width - width), clamp(Math.round(corner.y), 0, canvas.height - height)];
        const print = h('canvas', { width, height });
        print.getContext('2d')?.drawImage(canvas, left, top, width, height, 0, 0, width, height);
        Object.assign(world, { hint });
        Object.assign(camera, { x, y, zoom });
        renderer.draw(CLEAN_VIEW);
        return { canvas: print, area };
      },
      { friend, isTrial: this.game.outing?.isTrial ?? false },
    );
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
      return { canvas: renderer.canvas, area: renderer.camera.visibleArea() };
    }, { isPanorama: true });
  }

  private async develop(capture: () => Shot, purpose: Purpose = {}): Promise<void> {
    if (this.isBusy) return;
    this.isBusy = true;
    this.dismissPrint();
    this.root.classList.add('is-hidden');
    const flash = h('div', { class: 'flash' });
    document.body.append(flash);
    try {
      const { canvas, area } = capture();
      const { isPanorama = false, friend, isTrial } = purpose;
      const scene = this.describe(area, friend);
      const [image, thumbnail] = await Promise.all([toBlob(canvas, 'image/png'), toBlob(reduce(canvas), 'image/webp'), wait(HIDDEN_MS)]);
      this.showInterface(flash);
      const photo: Photo = { id: createUid('photo'), takenAt: Date.now(), isPanorama, image, thumbnail, ...scene, caption: friend ? `${friend} et sa famille` : '', isFavorite: false };
      if (isTrial) {
        this.showPrint(photo, purpose, null);
        return;
      }
      const isKept = await this.keep(photo);
      const fileName = photoFileName(photo);
      // Une photo que l'album ne peut pas prendre n'est jamais perdue.
      const isDownloaded = (this.game.settings.downloadPhotos || !isKept) && (await downloadBlob(image, fileName));
      this.showPrint(photo, { ...purpose, isKept }, isDownloaded ? fileName : null);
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
  private describe({ x, y, width, height }: Rect, friend?: string): Pick<Photo, 'day' | 'time' | 'season' | 'weather' | 'subjects'> {
    const { actors, partings, clock, sky } = this.game.scene.world;
    const center = { x: x + width / 2, y: y + height / 2 };
    // Sur le portrait d'un ami de papi, il n'y a que lui.
    const subjects = (friend ? partings.cast.actors : actors)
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

  /** Tirage posé dans un coin : mène à l'album et propose la vue d'ensemble ; celui d'un ami de papi attend qu'on le lui envoie. */
  private showPrint(photo: Photo, { friend, isKept, isTrial }: Purpose & { isKept?: boolean }, fileName: string | null): void {
    const url = URL.createObjectURL(photo.image);
    const close = button('×', () => this.dismissPrint(), 'button button--close');
    close.setAttribute('aria-label', 'Ranger la photo');
    const openAlbum = button('Voir dans l’album', () => this.album.open(photo.id), 'print__link');
    const where = isKept ? openAlbum : h('small', {}, fileName ?? 'Le téléchargement a été refusé.');
    const send = (): void => {
      this.dismissPrint();
      if (!isTrial) this.game.toast('Le facteur l’emportera. Papi va être content !', 'rare');
    };
    const element = h(
      'figure',
      { class: `print${friend ? ' print--friend' : ''}`, attrs: { role: 'status' } },
      !friend && close,
      h('img', { src: url, alt: friend ? `Photo de ${friend} et de sa famille` : 'Photo du ranch qui vient d’être prise' }),
      friend ? h('figcaption', {}, photo.caption) : h('figcaption', {}, isKept ? 'Dans l’album !' : fileName ? 'Photo téléchargée' : 'Photo non gardée', where),
      friend ? button(isTrial ? 'Fermer' : 'Envoyer à papi', send, 'button button--primary') : !photo.isPanorama && button('Photographier tout le ranch', () => void this.shootPanorama()),
    );
    this.root.append(element);
    this.print = { element, url, timer: friend ? 0 : window.setTimeout(() => this.dismissPrint(), PRINT_VISIBLE_MS) };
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
