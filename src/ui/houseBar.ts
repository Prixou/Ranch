import { plural } from '../core/text';
import type { DecorDef } from '../core/types';
import type { Game } from '../game';
import { levelOf } from '../house/house';
import { amount } from './coins';
import { confirmDialog } from './dialogs';
import { h, setText } from './dom';
import { iconButton, menuIcon } from './iconButton';
import { sheetIcon } from './images';

const TILE_SIZE = 64;

/** En-tête de la maison : ses murs et ses sols, son agrandissement, et la sortie. */
export class HouseBar {
  private readonly name = h('strong', { class: 'outing__place' });
  private readonly time = h('span', { class: 'outing__time' });
  private readonly grow: HTMLElement;
  readonly element: HTMLElement;

  constructor(private readonly game: Game) {
    this.grow = iconButton(menuIcon(game, 'grow'), 'Agrandir', () => void this.offerGrowth());
    this.element = h('header', { class: 'outing', hidden: true }, h('div', { class: 'outing__sign' }, this.name, this.time), h('div', { class: 'outing__games' }, iconButton(menuIcon(game, 'walls'), 'Murs', () => this.chooseFinish(), { name: 'Murs et sols' }), this.grow), iconButton(menuIcon(game, 'home'), 'Sortir', () => game.leaveHouse()));
    game.events.on('sceneChanged', () => {
      this.element.hidden = !game.house;
      this.grow.hidden = !game.nextHomeLevel;
    });
  }

  update(): void {
    const { game } = this;
    if (!game.house) return;
    const { clock, actors } = game.house.world;
    setText(this.name, levelOf(game.content, game.homeRecord.level).name);
    setText(this.time, `Niveau ${game.homeRecord.level} · ${clock.label} · ${plural(actors.length, 'animal', 'animaux')}`);
  }

  /** Papier peint et sol : on touche, la pièce change aussitôt. */
  private chooseFinish(): void {
    const { game } = this;
    if (document.querySelector('dialog[open]')) return;
    const { wallpaper, floor } = game.content.home;
    const shelf = (title: string, mount: 'wallpaper' | 'floor'): HTMLElement => {
      const list = h('div', { class: 'wares' });
      const current = (): string => (mount === 'wallpaper' ? (game.homeRecord.wall ?? wallpaper) : (game.homeRecord.floor ?? floor));
      const card = (def: DecorDef): HTMLElement =>
        h('button', { type: 'button', class: 'ware', attrs: { 'aria-pressed': String(def.id === current()) }, on: { click: () => { game.setFinish(def); render(); } } }, sheetIcon(game.sprites.item(def), TILE_SIZE), h('span', { class: 'ware__name' }, def.name));
      const render = (): void => list.replaceChildren(...game.finishes(mount).map(card));
      render();
      return h('div', { class: 'finishes' }, h('h3', {}, title), list);
    };
    const dialog = h(
      'dialog',
      { class: 'dialog fair', attrs: { 'aria-label': 'Murs et sols' } },
      h('div', { class: 'fair__body' }, h('h2', {}, 'Murs et sols'), shelf('Papier peint', 'wallpaper'), shelf('Sol', 'floor'), h('p', { class: 'play__small' }, 'D’autres motifs sont à la boutique de la fête foraine.')),
      h('form', { method: 'dialog', class: 'dialog__actions' }, h('button', { class: 'button button--primary' }, 'Terminé')),
    );
    dialog.addEventListener('close', () => dialog.remove());
    document.body.append(dialog);
    dialog.showModal();
  }

  private async offerGrowth(): Promise<void> {
    const { game } = this;
    const next = game.nextHomeLevel;
    if (!next) return;
    const price = game.priceOf(next);
    const missing = price - game.centre.money;
    const confirmed = await confirmDialog({
      title: `Niveau ${game.homeRecord.level + 1} : ${next.name}`,
      details: [
        h('p', {}, `${next.news} Vos meubles restent en place ; ceux qui barrent une ouverture retournent en réserve.`),
        h('p', {}, `De la place pour ${plural(next.residents, 'animal', 'animaux')} et ${plural(next.decor, 'meuble')}.`),
        h('p', {}, price === 0 ? 'C’est offert.' : 'Les travaux coûtent ', price > 0 && h('strong', {}, `${amount(price)} pièces`), price > 0 && (missing > 0 ? ` : il en manque ${amount(missing)}.` : '.')),
      ],
      confirmLabel: missing > 0 ? 'D’accord' : 'Agrandir',
      cancelLabel: 'Plus tard',
    });
    if (confirmed && missing <= 0) game.growHouse();
  }
}
