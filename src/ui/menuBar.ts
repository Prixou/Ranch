import type { Game } from '../game';
import type { AlbumWindow } from './album/album';
import type { CentrePanel } from './centre/panel';
import { chooseOuting } from './explore';
import type { CreaturePanel } from './creatures/panel';
import { acceptCreatures } from '../input/dropZone';
import { h, setText } from './dom';
import { openAchievements } from './fair';
import { iconButton, menuIcon } from './iconButton';
import type { Notebook } from './notebook';
import type { SaveMenu } from './saveMenu';

/** Icônes du haut de l'écran : exploration, adoptions, animaux, succès, photos, carnet et réglages. */
export class MenuBar {
  private readonly count = h('span', { class: 'pick__badge pick__badge--quiet' });
  private readonly families = h('span', { class: 'pick__badge' });
  private readonly waiting = h('span', { class: 'pick__badge' });
  // Une fois l'ordinateur obtenu, lâcher une créature sur ce bouton l'y envoie, même panneau fermé.
  private readonly creatures: HTMLButtonElement;
  private readonly adoptions: HTMLButtonElement;
  private readonly feats: HTMLButtonElement;
  private readonly notes: HTMLButtonElement;
  readonly element: HTMLElement;

  constructor(
    private readonly game: Game,
    private readonly panel: CreaturePanel,
    private readonly centre: CentrePanel,
    saveMenu: SaveMenu,
    album: AlbumWindow,
    notebook: Notebook,
  ) {
    const explore = iconButton(menuIcon(game, 'explore'), 'Explorer', () => chooseOuting(game), { title: 'Partir à la rencontre des animaux sauvages (E)' });
    this.adoptions = iconButton(menuIcon(game, 'adoptions'), 'Adoptions', () => this.open(centre), { title: 'Familles et album (T)', badge: this.families });
    this.creatures = iconButton(menuIcon(game, 'animals'), 'Animaux', () => this.open(panel), { title: 'Vos animaux et le Bestiaire (C)', badge: this.count });
    this.feats = iconButton(menuIcon(game, 'feats'), 'Succès', () => openAchievements(game), { title: 'Les grands succès de la fête foraine', badge: this.waiting });
    this.feats.classList.add('pick--feats');
    const photos = iconButton(menuIcon(game, 'photos'), 'Photos', () => void album.open(), { title: 'Vos photos du ranch (P)' });
    this.notes = iconButton(menuIcon(game, 'notebook'), 'Carnet', () => notebook.open(), { title: 'Ce que vous avez remarqué chez les gens d’ici (J)' });
    this.notes.classList.add('pick--notes');
    this.element = h('nav', { class: 'menu', attrs: { 'aria-label': 'Menu du ranch' } }, explore, this.adoptions, this.creatures, this.feats, photos, this.notes, saveMenu.element);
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
    const { roster, activeLimit } = this.game;
    setText(this.count, `${roster.in('active').length}/${activeLimit}`);
    acceptCreatures(this.creatures, this.game.has('computer'));
    showBadge(this.families, this.game.centre.newcomers);
    const { fair } = this.game;
    // La liste entière est à la fête ; ici, on signale seulement une récompense à prendre.
    // Il n'y a pas de carnet tant que l'on n'y a rien écrit.
    this.notes.hidden = !this.game.carnet.isStarted;
    this.feats.hidden = fair.waiting === 0;
    showBadge(this.waiting, fair.waiting);
    press(this.adoptions, this.centre.isOpen);
    press(this.creatures, this.panel.isOpen);
  }
}

function showBadge(badge: HTMLElement, count: number): void {
  badge.hidden = count === 0;
  setText(badge, String(count));
}

function press(element: HTMLElement, isPressed: boolean): void {
  if (element.getAttribute('aria-pressed') !== String(isPressed)) element.setAttribute('aria-pressed', String(isPressed));
}
