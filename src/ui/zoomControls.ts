import type { Game } from '../game';
import { button, h } from './dom';

/** Boutons de zoom, pour qui n'a pas de molette. */
export class ZoomControls {
  private readonly zoomIn = button('+', () => this.zoom(1), 'button button--square');
  private readonly zoomOut = button('−', () => this.zoom(-1), 'button button--square');
  readonly element = h('div', { class: 'zoom', attrs: { role: 'group', 'aria-label': 'Zoom' } }, this.zoomIn, this.zoomOut);

  constructor(private readonly game: Game) {
    this.zoomIn.title = 'Zoomer (molette)';
    this.zoomOut.title = 'Dézoomer (molette)';
    this.zoomIn.setAttribute('aria-label', 'Zoomer');
    this.zoomOut.setAttribute('aria-label', 'Dézoomer');
  }

  zoom(step: 1 | -1): void {
    const { camera } = this.game.scene.renderer;
    camera.zoomTo(camera.zoom + step);
  }

  update(): void {
    const { camera } = this.game.scene.renderer;
    this.zoomIn.disabled = !camera.canZoomIn;
    this.zoomOut.disabled = !camera.canZoomOut;
  }
}
