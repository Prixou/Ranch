import type { Game } from '../game';
import { button, h, setText } from './dom';

/** Pendant une promenade : où l'on est, l'heure qu'il est, et le chemin du retour. */
export class OutingBar {
  private readonly place = h('strong', { class: 'outing__place' });
  private readonly time = h('span', { class: 'outing__time' });
  readonly element: HTMLElement;

  constructor(private readonly game: Game) {
    this.element = h(
      'header',
      { class: 'outing', hidden: true },
      h('div', { class: 'outing__sign' }, this.place, this.time),
      button('Rentrer au ranch', () => game.goHome(), 'button button--primary'),
    );
    game.events.on('sceneChanged', () => {
      this.element.hidden = game.outing === null;
      if (game.outing) game.toast(`${game.outing.biome.name} : touchez un Pokémon pour jouer avec lui.`);
    });
  }

  update(): void {
    const { outing } = this.game;
    // Pendant un cache-cache, le haut de l'écran est au jeu.
    this.element.hidden = !outing || outing.search !== null;
    if (!outing) return;
    const { clock, actors, sky } = outing.world;
    const { weather } = sky;
    // Le beau temps va sans dire ; tout autre temps prend la place du reste, pour tenir sur un téléphone.
    const rest = weather && (weather.particles || weather.isWindy) ? weather.name.toLocaleLowerCase('fr') : `${clock.isNight ? 'nuit' : 'jour'} · ${actors.length} Pokémon`;
    setText(this.place, outing.biome.name);
    setText(this.time, `${clock.label} · ${rest}`);
  }
}
