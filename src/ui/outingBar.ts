import type { MinigameId } from '../core/types';
import type { Game } from '../game';
import { MINIGAME_INFO } from '../minigames/minigame';
import { button, h, setText } from './dom';

/** Pendant une promenade : où l'on est, l'heure qu'il est, et le chemin du retour. */
export class OutingBar {
  private readonly place = h('strong', { class: 'outing__place' });
  private readonly time = h('span', { class: 'outing__time' });
  /** Un bouton par attraction du lieu, pour ne pas avoir à la chercher. */
  private readonly attractions = h('div', { class: 'outing__games' });
  readonly element: HTMLElement;

  constructor(private readonly game: Game) {
    this.element = h(
      'header',
      { class: 'outing', hidden: true },
      h('div', { class: 'outing__sign' }, this.place, this.time),
      this.attractions,
      button('Rentrer au ranch', () => game.goHome(), 'button button--primary'),
    );
    game.events.on('sceneChanged', () => {
      this.element.hidden = game.outing === null;
      this.attractions.replaceChildren(...(game.outing?.biome.attractions ?? []).map(({ game: id }) => button(MINIGAME_INFO[id].title, () => this.goTo(id))));
      if (game.outing) game.toast(`${game.outing.biome.name} : touchez un Pokémon pour jouer avec lui.`);
    });
  }

  /** Montre l'attraction ; si elle est déjà sous nos yeux, on y joue. */
  private goTo(id: MinigameId): void {
    const { outing, events } = this.game;
    const host = outing?.hostOf(id);
    if (!outing || !host) return;
    const { x, y, width, height } = outing.renderer.camera.visibleArea();
    if (Math.abs(host.x - x - width / 2) < width * 0.3 && Math.abs(host.y - y - height / 2) < height * 0.3) events.emit('wildApproached', { uid: host.uid });
    else outing.renderer.camera.glideTo(host);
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
