import { createUid, distance } from '../core/math';
import { ofName } from '../core/text';
import type { Rect } from '../core/types';
import type { Game } from '../game';
import { PHOTO_VIEW, Renderer } from '../render/renderer';
import { snap } from '../render/snap';
import type { Photo, PhotoSubject } from '../save/album';
import type { AlbumWindow } from './album/album';
import { downloadBlob, fileStamp } from './dialogs';
import { button, h } from './dom';

/** Temps pendant lequel l'interface s'efface autour du déclic. */
const HIDDEN_MS = 520;
const PRINT_VISIBLE_MS = 12_000;
/** Celle du journal laisse vite voir la joie de la photographe. */
const FRONT_PAGE_MS = 5000;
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
  /** C'est celle que voulait le journal. */
  isFrontPage?: boolean;
  /** Ce n'est pas encore elle : il faudra recommencer, alors rien ne vient cacher le ranch. */
  isMissed?: boolean;
}

/** Ce que l'on fait d'un tirage. */
interface Purpose {
  isPanorama?: boolean;
  /** Portrait d'un ami de papi : il porte son nom. */
  friend?: string;
  /** Rien n'est gardé : on revoit une scène. */
  isTrial?: boolean;
}

/** Appareil photo : masque l'interface, capture le ranch au pixel près, range le tirage dans l'album. Rien ne se télécharge sans qu'on le demande. */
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
      const { renderer, world } = this.game;
      const area = renderer.camera.visibleArea();
      // Celle qui demande la photo est dessus, bien au milieu : c'est la sienne, il n'y a rien à lui reprocher.
      const isHers = this.game.photographed(area);
      const isFrontPage = world.brief?.shot(area, isHers) ?? false;
      renderer.draw(PHOTO_VIEW);
      return { canvas: renderer.canvas, area, isFrontPage, isMissed: world.brief !== null && !isFrontPage && !isHers };
    });
  }

  /** Un ami de papi et sa famille posent : un gros plan, que la vue du joueur ne suit pas. */
  private portray(friend: string, area: Rect): Promise<void> {
    return this.develop(() => ({ canvas: snap(this.game.scene.renderer, area), area }), { friend, isTrial: this.game.outing?.isTrial ?? false });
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
      renderer.draw(PHOTO_VIEW);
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
      const { canvas, area, isFrontPage = false, isMissed = false } = capture();
      const { isPanorama = false, friend, isTrial } = purpose;
      const scene = this.describe(area, friend);
      const [image, thumbnail] = await Promise.all([toBlob(canvas, 'image/png'), toBlob(reduce(canvas), 'image/webp'), wait(HIDDEN_MS)]);
      this.showInterface(flash);
      const photo: Photo = { id: createUid('photo'), takenAt: Date.now(), isPanorama, image, thumbnail, ...scene, caption: friend ? `${friend} et sa famille` : isFrontPage ? 'À la une du journal' : '', isFavorite: false };
      if (isTrial) {
        this.showPrint(photo, purpose);
        return;
      }
      const isKept = await this.keep(photo);
      if (isKept) this.game.teach('album');
      if (!isMissed) this.showPrint(photo, { ...purpose, isKept, isFrontPage });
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
        this.game.toast(`L’album est plein (${limit} photos) : celle-ci n’y est pas. Retirez-en pour faire de la place.`, 'warning');
        return false;
      }
      await album.add(photo);
      return true;
    } catch (error) {
      console.warn('Photo non rangée dans l’album', error);
      this.game.toast('Ce navigateur refuse de garder la photo dans l’album.', 'warning');
      return false;
    }
  }

  /** Tirage posé dans un coin : mène à l'album et propose la vue d'ensemble ; celui d'un ami de papi attend qu'on le lui envoie. */
  private showPrint(photo: Photo, { friend, isKept, isTrial, isFrontPage }: Purpose & Pick<Shot, 'isFrontPage'> & { isKept?: boolean }): void {
    const url = URL.createObjectURL(photo.image);
    const close = button('×', () => this.dismissPrint(), 'button button--close');
    close.setAttribute('aria-label', 'Ranger la photo');
    const openAlbum = button('Voir dans l’album', () => this.album.open(photo.id), 'print__link');
    // Une photo que l'album ne peut pas prendre se récupère, si l'on y tient.
    const where = isKept ? openAlbum : button('La télécharger', () => void downloadBlob(photo.image, photoFileName(photo)), 'print__link');
    const send = (): void => {
      this.dismissPrint();
      if (!isTrial) this.game.toast('Le facteur l’emportera. Papi va être content !', 'rare');
    };
    const element = h(
      'figure',
      { class: `print${friend ? ' print--friend' : ''}`, attrs: { role: 'status' } },
      !friend && close,
      h('img', { src: url, alt: friend ? `Photo ${ofName(friend)} et de sa famille` : 'Photo du ranch qui vient d’être prise' }),
      friend ? h('figcaption', {}, photo.caption) : h('figcaption', {}, isFrontPage ? 'Pour la une du journal !' : isKept ? 'Dans l’album !' : 'Photo non gardée', where),
      friend ? button(isTrial ? 'Fermer' : 'Envoyer à papi', send, 'button button--primary') : !photo.isPanorama && !isFrontPage && button('Photographier tout le ranch', () => void this.shootPanorama()),
    );
    this.root.append(element);
    this.print = { element, url, timer: friend ? 0 : window.setTimeout(() => this.dismissPrint(), isFrontPage ? FRONT_PAGE_MS : PRINT_VISIBLE_MS) };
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
