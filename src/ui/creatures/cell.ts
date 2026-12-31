import type { CreatureRecord, Point } from '../../core/types';
import type { Game } from '../../game';
import type { InputController } from '../../input/controller';
import { h, setText } from '../dom';
import { hearts, updateHearts } from '../hearts';
import { speciesPortrait } from '../images';

const PORTRAIT_SIZE = 64;
const DRAG_THRESHOLD = 6;

/** Case de la grille : un clic ouvre la fiche, le bouton d'angle transfère, glisser vers le ranch dépose. */
export class CreatureCell {
  private readonly name = h('span', { class: 'cell__name' });
  private readonly gauge = hearts(0);
  private readonly open: HTMLButtonElement;
  private readonly move = h('button', { type: 'button', class: 'cell__move', on: { click: () => this.transfer() } });
  readonly element: HTMLElement;
  private ghost: HTMLElement | null = null;
  private pressedAt: Point | null = null;
  private wasDragged = false;

  constructor(
    private readonly game: Game,
    private readonly input: InputController,
    readonly record: CreatureRecord,
  ) {
    const species = game.speciesOf(record);
    this.open = h(
      'button',
      {
        type: 'button',
        class: 'cell__open',
        on: {
          // Le clic qui termine un glissement (detail > 0 : souris, pas clavier) n'ouvre pas la fiche.
          click: (event) => { if (!this.wasDragged || event.detail === 0) this.choose(); },
          pointerdown: (event) => this.onPointerDown(event),
          pointermove: (event) => this.onPointerMove(event),
          pointerup: (event) => this.onPointerUp(event),
          pointercancel: () => this.endDrag(),
          lostpointercapture: () => this.endDrag(),
        },
      },
      speciesPortrait(game, species, record.variant, PORTRAIT_SIZE),
      this.name,
      this.gauge,
    );
    const chromaStar = record.variant ? h('span', { class: 'cell__chroma', attrs: { 'aria-label': 'Chromatique' } }, '✨') : null;
    this.element = h('li', { class: `cell${record.variant ? ' is-rare' : ''}` }, this.open, ...(chromaStar ? [chromaStar] : []), this.move);
    this.refresh();
  }

  refresh(): void {
    const { record } = this;
    const isActive = record.location === 'active';
    setText(this.name, record.nickname);
    this.open.title = `${record.nickname} · ${this.game.speciesOf(record).name}${record.variant ? ' ✨ Chromatique' : ''}`;
    updateHearts(this.gauge, record.happiness);
    this.open.setAttribute('aria-pressed', String(this.game.view.selectedUid === record.uid));
    this.move.hidden = isActive && !this.game.has('computer');
    const action = isActive ? `Envoyer ${record.nickname} chez les voisins` : `Faire venir ${record.nickname} au ranch`;
    setText(this.move, isActive ? '→' : '←');
    this.move.title = action;
    this.move.setAttribute('aria-label', action);
  }

  private choose(): void {
    this.game.select(this.record.uid);
    this.game.locate(this.record.uid);
  }

  private transfer(arriveAt?: Point): void {
    this.game.transfer(this.record.uid, this.record.location === 'active' ? 'reserve' : 'active', arriveAt);
  }

  // ── Glisser de chez les voisins vers le ranch ───────────────────────────────────────────

  private onPointerDown(event: PointerEvent): void {
    this.wasDragged = false;
    // Au doigt, le geste sert à faire défiler la grille.
    if (this.record.location !== 'reserve' || event.button !== 0 || event.pointerType === 'touch') return;
    this.pressedAt = { x: event.clientX, y: event.clientY };
    // Dès l'appui : parti du bord d'une case, un geste vif en sort avant d'avoir franchi le seuil.
    this.open.setPointerCapture(event.pointerId);
  }

  private onPointerMove(event: PointerEvent): void {
    const { pressedAt } = this;
    if (!pressedAt) return;
    if (!this.ghost) {
      if (Math.hypot(event.clientX - pressedAt.x, event.clientY - pressedAt.y) < DRAG_THRESHOLD) return;
      this.wasDragged = true;
      this.ghost = h('div', { class: 'ghost' }, speciesPortrait(this.game, this.game.speciesOf(this.record), this.record.variant, PORTRAIT_SIZE));
      document.body.append(this.ghost);
      document.body.dataset.dragging = 'true';
    }
    this.ghost.style.transform = `translate(${event.clientX}px, ${event.clientY}px) translate(-50%, -75%)`;
  }

  private onPointerUp(event: PointerEvent): void {
    const isDrop = this.ghost !== null;
    this.endDrag();
    const point = { x: event.clientX, y: event.clientY };
    if (isDrop && document.elementFromPoint(point.x, point.y) === this.game.renderer.canvas) this.transfer(this.input.worldAt(point));
  }

  private endDrag(): void {
    this.pressedAt = null;
    this.ghost?.remove();
    this.ghost = null;
    delete document.body.dataset.dragging;
  }
}
