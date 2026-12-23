import type { Game } from '../game';
import type { AlbumWindow } from './album/album';
import type { CreaturePanel } from './creatures/panel';
import { button, h, setText } from './dom';
import type { Inspector } from './inspector/inspector';
import type { SaveMenu } from './saveMenu';

/** Boutons du haut de l'écran : créatures, ambiance, son, album, sauvegarde et inspecteur. */
export class MenuBar {
  private readonly count = h('span', { class: 'menu__count' });
  // Lâcher une créature sur ce bouton l'envoie en réserve, même panneau fermé.
  private readonly creatures = h(
    'button',
    { type: 'button', class: 'button button--primary', attrs: { 'data-accepts': 'creature' }, title: 'Enclos, réserve et adoptions (C)', on: { click: () => this.panel.toggle() } },
    'Créatures ',
    this.count,
  );
  private readonly dayNight = button('Jour / nuit', () => this.toggleDayNight());
  private readonly sound = button('Son', () => this.toggleSound());
  private readonly debug = h(
    'button',
    { type: 'button', class: 'button', title: 'Inspecteur d’assets', on: { click: () => this.inspector.toggle() } },
    'Debug ',
    h('kbd', {}, 'F2'),
  );
  readonly element: HTMLElement;

  constructor(
    private readonly game: Game,
    private readonly panel: CreaturePanel,
    private readonly inspector: Inspector,
    saveMenu: SaveMenu,
    album: AlbumWindow,
  ) {
    const photos = button('Album', () => void album.open());
    photos.title = 'Vos photos du ranch (P)';
    this.dayNight.title = 'Teinte dorée ou bleutée selon l’heure (N)';
    this.sound.title = 'Activer ou couper les sons (M)';
    this.element = h('nav', { class: 'menu', attrs: { 'aria-label': 'Menu du ranch' } }, this.creatures, this.dayNight, this.sound, photos, saveMenu.element, this.debug);
  }

  toggleDayNight(): void {
    this.game.changeSettings({ dayNight: !this.game.settings.dayNight });
  }

  toggleSound(): void {
    this.game.changeSettings({ muted: !this.game.settings.muted });
  }

  update(): void {
    const { roster, activeLimit, settings } = this.game;
    setText(this.count, `${roster.in('active').length}/${activeLimit}`);
    press(this.creatures, this.panel.isOpen);
    press(this.dayNight, settings.dayNight);
    press(this.sound, !settings.muted);
    press(this.debug, this.inspector.isOpen);
  }
}

function press(element: HTMLElement, isPressed: boolean): void {
  if (element.getAttribute('aria-pressed') !== String(isPressed)) element.setAttribute('aria-pressed', String(isPressed));
}
