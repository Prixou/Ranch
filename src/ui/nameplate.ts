import type { Game } from '../game';
import { basket } from './basket';
import { coins } from './coins';
import { h, setText } from './dom';
import { imageIcon } from './images';

/** Enseigne du ranch : son nom, le jour, l'heure, le niveau du centre, son argent, et le panier de baies une fois qu'elles servent. */
export class Nameplate {
  private readonly name = h('strong', { class: 'nameplate__name' });
  private readonly time = h('span');
  private readonly basket = h('span', { class: 'nameplate__purse' });
  private readonly level = h('span');
  private readonly sky = h('div', { class: 'nameplate__sky' });
  /** Ce que montre la ligne du ciel, pour ne la redessiner que quand elle change. */
  private shown = '';
  readonly element = h('header', { class: 'nameplate' }, this.name, h('div', { class: 'nameplate__time' }, this.time, this.level), this.sky, h('div', { class: 'nameplate__time' }, this.basket));

  constructor(private readonly game: Game) {
    for (const event of ['berriesChanged', 'settingsChanged', 'contentReloaded', 'densityChanged', 'centreChanged', 'rosterChanged'] as const)
      game.events.on(event, () => {
        this.shown = '';
        this.renderBasket();
      });
    this.renderBasket();
  }

  update(): void {
    const { content, world, centre } = this.game;
    setText(this.level, centre.hasHouse ? `Niveau ${centre.level}` : 'L’auberge');
    setText(this.name, content.ranch.name);
    setText(this.time, `Jour ${world.clock.day} · ${world.ambience ? world.clock.label : 'plein jour'}`);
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
    this.sky.replaceChildren(...parts.map(({ name, icon }) => h('span', { class: 'nameplate__part' }, imageIcon(sprites.picture(icon), 16), name)));
  }

  private renderBasket(): void {
    const { game } = this;
    this.basket.replaceChildren(coins(game, game.centre.money), ...(game.usesBerries ? [basket(game)] : []));
  }
}
