import type { Game } from '../game';
import { CLEAN_VIEW, Renderer } from '../render/renderer';
import { downloadBlob, fileStamp } from './dialogs';
import { button, h } from './dom';

/** Temps pendant lequel l'interface s'efface autour du déclic. */
const HIDDEN_MS = 520;
const PRINT_VISIBLE_MS = 12_000;
/** Agrandissement et taille limite de la photo du ranch entier. */
const PANORAMA_ZOOM = 2;
const PANORAMA_MAX_SIDE = 8192;

/** Appareil photo : masque l'interface, capture le ranch au pixel près et télécharge le PNG. */
export class PhotoBooth {
  private isBusy = false;
  private print: { element: HTMLElement; url: string; timer: number } | null = null;

  constructor(
    private readonly game: Game,
    private readonly root: HTMLElement,
  ) {}

  /** Photographie exactement ce que montre l'écran. */
  shoot(): Promise<void> {
    return this.develop(() => {
      const { renderer } = this.game;
      renderer.draw(CLEAN_VIEW);
      return renderer.canvas;
    }, 'ranch');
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
      return renderer.canvas;
    }, 'ranch-entier');
  }

  private async develop(capture: () => HTMLCanvasElement, name: string): Promise<void> {
    if (this.isBusy) return;
    this.isBusy = true;
    this.dismissPrint();
    this.root.classList.add('is-hidden');
    const flash = h('div', { class: 'flash' });
    document.body.append(flash);
    try {
      const [blob] = await Promise.all([toPng(capture()), wait(HIDDEN_MS)]);
      const fileName = `${name}-${fileStamp()}.png`;
      const isSaved = await downloadBlob(blob, fileName);
      this.showPrint(blob, isSaved ? 'Photo téléchargée' : 'Photo non téléchargée', fileName, name === 'ranch');
    } catch {
      this.game.toast('La photo n’a pas pu être développée par le navigateur.', 'warning');
    } finally {
      flash.remove();
      this.root.classList.remove('is-hidden');
      this.isBusy = false;
    }
  }

  /** Tirage posé dans un coin : confirme le téléchargement et propose la vue d'ensemble. */
  private showPrint(blob: Blob, caption: string, fileName: string, offersPanorama: boolean): void {
    const url = URL.createObjectURL(blob);
    const close = button('×', () => this.dismissPrint(), 'button button--close');
    close.setAttribute('aria-label', 'Ranger la photo');
    const element = h(
      'figure',
      { class: 'print', attrs: { role: 'status' } },
      close,
      h('img', { src: url, alt: 'Photo du ranch qui vient d’être prise' }),
      h('figcaption', {}, caption, h('small', {}, fileName)),
      offersPanorama && button('Photographier tout le ranch', () => void this.shootPanorama()),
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

/** `toBlob` copie l'image à l'appel : le jeu peut continuer à dessiner pendant l'encodage. */
function toPng(canvas: HTMLCanvasElement): Promise<Blob> {
  return new Promise((resolve, reject) => {
    canvas.toBlob((blob) => (blob ? resolve(blob) : reject(new Error('Encodage PNG impossible'))), 'image/png');
  });
}

const wait = (ms: number): Promise<void> => new Promise((resolve) => setTimeout(resolve, ms));
