import type { Game } from '../game';
import { basket } from './basket';
import { coins } from './coins';
import { h, setText } from './dom';
import { bills } from './fair';
import { imageIcon } from './images';

/** Sous le niveau : le jour, l'heure, son argent, et le panier de baies une fois qu'elles servent. */
export class Nameplate {
  private readonly name = h('strong', { class: 'nameplate__name' });
  private readonly time = h('span');
  private readonly basket = h('span', { class: 'nameplate__purse' });
  private readonly sky = h('div', { class: 'nameplate__sky' });
  /** Ce que montre la ligne du ciel, pour ne la redessiner que quand elle change. */
  private shown = '';
  readonly element = h('header', { class: 'nameplate' }, this.name, h('div', { class: 'nameplate__time' }, this.time, this.sky), this.basket);

  /** Pièces reçues qui volent encore vers le porte-monnaie. */
  private due = 0;

  constructor(private readonly game: Game) {
    for (const event of ['berriesChanged', 'settingsChanged', 'contentReloaded', 'densityChanged', 'centreChanged', 'rosterChanged', 'fairChanged'] as const)
      game.events.on(event, () => {
        this.shown = '';
        this.renderBasket();
      });
    this.renderBasket();
  }

  update(): void {
    const { world } = this.game;
    this.name.hidden = !this.game.isTesting;
    setText(this.name, 'Partie de test');
    setText(this.time, `Jour ${(world.clock.shown ?? world.clock).day} · ${world.ambience || world.clock.shown ? world.clock.label : 'plein jour'}`);
    this.renderSky();
  }

  /** Saison et temps qu'il fait, chacun avec son icône. */
  private renderSky(): void {
    const { sprites, world } = this.game;
    const { season, weather } = world.sky;
    const parts = [
      ...(season ? [{ name: season.name, icon: season.icon }] : []),
      ...(weather ? [{ name: weather.name, icon: (world.isNightTime && weather.nightIcon) || weather.icon }] : []),
    ];
    const key = JSON.stringify(parts);
    if (key === this.shown) return;
    this.shown = key;
    this.sky.hidden = parts.length === 0;
    this.sky.replaceChildren(...parts.map(({ name, icon }) => h('span', { title: name, attrs: { role: 'img', 'aria-label': name } }, imageIcon(sprites.picture(icon), 16))));
  }

  hold(amount: number): void {
    this.due += amount;
    this.renderBasket();
  }

  /** Une pièce, ou les dernières, tombe dans le porte-monnaie. */
  receive(amount: number): void {
    this.due = Math.max(0, this.due - amount);
    this.renderBasket();
    this.target?.classList.add('is-paid');
  }

  /** Le porte-monnaie, où s'envolent les pièces. */
  get target(): Element | null {
    return this.basket.firstElementChild;
  }

  private renderBasket(): void {
    const { game } = this;
    this.basket.replaceChildren(coins(game, Math.max(0, game.centre.money - this.due)), ...(game.hasFair ? [bills(game, game.fair.money)] : []), ...(game.usesBerries ? [basket(game)] : []));
  }
}
