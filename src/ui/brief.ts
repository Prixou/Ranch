import type { Fancy } from '../core/types';
import type { Game } from '../game';
import { h, setText } from './dom';
import { fancyIcon } from './images';

const PICTURE_SIZE = 34;

/** Au-dessus des outils, la photo que le journal nous demande. Un clic amène la vue sur ce qu'elle doit montrer. */
export class BriefChip {
  private readonly picture = h('span', { class: 'brief__picture' });
  private readonly title = h('strong', { class: 'brief__title' });
  private readonly label = h('span', { class: 'brief__label' });
  readonly element = h('button', { type: 'button', class: 'brief', hidden: true, title: 'Aller voir', on: { click: () => this.show() } }, this.picture, h('span', { class: 'brief__text' }, this.title, this.label));
  private shown: readonly Fancy[] | null = null;

  constructor(private readonly game: Game) {}

  /** Vrai quand c'est le moment d'appuyer sur Photo. */
  update(): boolean {
    const { game, element } = this;
    const brief = game.outing || game.house ? null : game.world.brief;
    element.hidden = brief === null;
    if (!brief) return false;
    const { picture, advice, label, isReady } = brief;
    if (picture !== this.shown) {
      this.shown = picture;
      this.picture.replaceChildren(...picture.map((fancy) => fancyIcon(game, fancy, PICTURE_SIZE)));
    }
    setText(this.title, isReady ? 'C’est le moment !' : advice ? 'Presque !' : 'Une photo pour le journal');
    setText(this.label, (!isReady && advice) || label);
    element.classList.toggle('is-ready', isReady);
    return isReady;
  }

  private show(): void {
    const frame = this.game.world.brief?.frames[0];
    if (frame) this.game.renderer.camera.glideTo({ x: frame.x + frame.width / 2, y: frame.y + frame.height / 2 });
  }
}
