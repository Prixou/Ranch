import type { Game } from '../game';
import { basket } from './basket';
import { coins } from './coins';
import { h, setText } from './dom';

/** Enseigne du ranch : son nom, le jour, l'heure le niveau du centre, son argent et le panier de baies. */
export class Nameplate {
  private readonly name = h('strong', { class: 'nameplate__name' });
  private readonly time = h('span');
  private readonly basket = h('span', { class: 'nameplate__purse' });
  private readonly level = h('span');
  readonly element = h('header', { class: 'nameplate' }, this.name, h('div', { class: 'nameplate__time' }, this.time, this.level), h('div', { class: 'nameplate__time' }, this.basket));

  constructor(private readonly game: Game) {
    for (const event of ['berriesChanged', 'settingsChanged', 'contentReloaded', 'densityChanged', 'centreChanged'] as const) game.events.on(event, () => this.renderBasket());
    this.renderBasket();
  }

  update(): void {
    const { content, world, centre } = this.game;
    setText(this.level, `Niveau ${centre.level}`);
    setText(this.name, content.ranch.name);
    setText(this.time, `Jour ${world.clock.day} · ${world.ambience ? world.clock.label : 'plein jour'}`);
  }

  private renderBasket(): void {
    this.basket.replaceChildren(coins(this.game, this.game.centre.money), basket(this.game));
  }
}
