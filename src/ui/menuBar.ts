import type { Game } from '../game';
import type { AlbumWindow } from './album/album';
import type { CentrePanel } from './centre/panel';
import { chooseOuting } from './explore';
import type { CreaturePanel } from './creatures/panel';
import { acceptCreatures } from '../input/dropZone';
import { button, h, setText } from './dom';
import { openAchievements } from './fair';
import type { Inspector } from './inspector/inspector';
import type { SaveMenu } from './saveMenu';

/** Boutons du haut de l'écran : exploration, adoptions, créatures, ambiance, son, album, sauvegarde et inspecteur. */
export class MenuBar {
  private readonly count = h('span', { class: 'menu__count' });
  // Une fois le PC obtenu, lâcher une créature sur ce bouton l'y envoie, même panneau fermé.
  private readonly creatures = h(
    'button',
    { type: 'button', class: 'button button--primary', title: 'Vos Pokémon et le Pokédex (C)', on: { click: () => this.open(this.panel) } },
    'Pokémon ',
    this.count,
  );
  private readonly letters = h('span', { class: 'menu__count' });
  private readonly adoptions = h('button', { type: 'button', class: 'button button--primary', title: 'Familles, lettres et album (T)', on: { click: () => this.open(this.centre) } }, 'Adoptions', this.letters);
  private readonly explore = h('button', { type: 'button', class: 'button button--explore', title: 'Partir à la rencontre des Pokémon sauvages (E)', on: { click: () => chooseOuting(this.game) } }, 'Explorer');
  private readonly waiting = h('span', { class: 'menu__count' });
  private readonly feats = h('button', { type: 'button', class: 'button', title: 'Les grands succès de la fête foraine', on: { click: () => openAchievements(this.game) } }, 'Succès', this.waiting);
  private readonly home = button('Maison', () => this.game.enterHouse());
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
    private readonly centre: CentrePanel,
    private readonly inspector: Inspector,
    saveMenu: SaveMenu,
    album: AlbumWindow,
  ) {
    const photos = button('Photos', () => void album.open());
    photos.title = 'Vos photos du ranch (P)';
    this.dayNight.title = 'Teinte dorée ou bleutée selon l’heure (N)';
    this.sound.title = 'Activer ou couper les sons (M)';
    this.element = h('nav', { class: 'menu', attrs: { 'aria-label': 'Menu du ranch' } }, this.explore, this.adoptions, this.creatures, this.home, this.feats, photos, this.dayNight, this.sound, saveMenu.element, this.debug);
  }

  /** Un seul panneau à la fois : ouvrir l'un referme l'autre. */
  open(panel: CreaturePanel | CentrePanel, show = (): void => panel.toggle()): void {
    const other = panel === this.panel ? this.centre : this.panel;
    other.toggle(false);
    show();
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
    acceptCreatures(this.creatures, this.game.has('pc'));
    const { unread } = this.game.centre;
    setText(this.letters, unread > 0 ? `✉ ${unread}` : '');
    const { fair } = this.game;
    // La liste entière est à la fête ; ici, on signale seulement une récompense à prendre.
    this.feats.hidden = fair.waiting === 0;
    this.home.hidden = !this.game.centre.hasHouse;
    setText(this.waiting, `★ ${fair.waiting}`);
    press(this.adoptions, this.centre.isOpen);
    press(this.creatures, this.panel.isOpen);
    press(this.dayNight, settings.dayNight);
    press(this.sound, !settings.muted);
    press(this.debug, this.inspector.isOpen);
  }
}

function press(element: HTMLElement, isPressed: boolean): void {
  if (element.getAttribute('aria-pressed') !== String(isPressed)) element.setAttribute('aria-pressed', String(isPressed));
}
