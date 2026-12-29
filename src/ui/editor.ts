import type { DecorDef, DecorShelf, MenuIcon, Placement } from '../core/types';
import type { DecorMode, Game } from '../game';
import { levelOf as homeLevelOf } from '../house/house';
import { confirmDialog } from './dialogs';
import { button, h, setText } from './dom';
import { menuIcon } from './iconButton';
import { decorIcon } from './images';
import { SHELF_NAMES } from './shelves';

const ICON_SIZE = 48;

/** Ce que l'on fait en mode Modification. L'herbe ne pousse qu'au ranch. */
const MODES: readonly { id: DecorMode; label: string; name: string; icon: MenuIcon; help: string; isOutdoor?: boolean }[] = [
  { id: 'place', label: 'Poser', name: 'Poser', icon: 'place', help: '' },
  { id: 'tidy', label: 'Ranger', name: 'Ranger', icon: 'tidy', help: 'Touchez un objet : il revient dans l’inventaire.' },
  { id: 'mow', label: 'Couper', name: 'Couper l’herbe', icon: 'mow', help: 'Glissez sur les hautes herbes pour les couper.', isOutdoor: true },
  { id: 'sow', label: 'Semer', name: 'Semer l’herbe', icon: 'sow', help: 'Glissez là où vous voulez des hautes herbes.', isOutdoor: true },
];

/** Les deux façons de poser. */
const PLACEMENTS: readonly { id: Placement; label: string; name: string }[] = [
  { id: 'free', label: 'Libre', name: 'Placement libre : l’objet se pose où vous touchez' },
  { id: 'cells', label: 'Par case', name: 'Placement par case : l’objet se range dans le quadrillage' },
];

type Shelf = 'all' | DecorShelf;
const SHELVES: Record<Shelf, string> = { all: 'Tout', ...SHELF_NAMES };

/** Le mode Modification : le jeu est en pause, les menus s'effacent, et l'inventaire des décorations s'ouvre en bas de l'écran. */
export class Editor {
  private readonly count = h('span', { class: 'editor__count' });
  private readonly modes = h('div', { class: 'editor__modes', attrs: { role: 'group', 'aria-label': 'Que faire ?' } });
  private readonly placements = h('div', { class: 'editor__placements', attrs: { role: 'group', 'aria-label': 'Placement' } });
  private readonly shelves = h('div', { class: 'editor__shelves', attrs: { role: 'group', 'aria-label': 'Rayons' } });
  private readonly hint = h('p', { class: 'editor__hint' });
  private readonly grid = h('div', { class: 'editor__grid', attrs: { role: 'group', 'aria-label': 'Décorations à poser' } });
  private readonly restore = button('Décor d’origine', () => void this.recover(), 'button button--small');
  private readonly turn = button('Tourner', () => this.game.turnHeld(), 'button button--small editor__turn');
  private readonly fold = h('button', { type: 'button', class: 'editor__fold', on: { click: () => this.toggleFold() } });
  readonly sheet = h('div', { class: 'editor__sheet frame' }, this.fold, this.modes, h('div', { class: 'editor__line' }, this.hint, this.turn, this.restore), this.shelves, this.grid);
  readonly element: HTMLElement;
  private shelf: Shelf = 'all';
  private isFolded = false;

  constructor(private readonly game: Game) {
    const { events } = game;
    this.element = h(
      'section',
      { class: 'editor', hidden: true, attrs: { 'aria-label': 'Modification' } },
      h('header', { class: 'editor__top' }, h('div', { class: 'editor__sign' }, h('strong', {}, 'Modification'), this.count), button('Terminé', () => game.chooseTool('hand'), 'button button--leaf'), this.placements),
      this.sheet,
    );
    for (const event of ['toolChanged', 'sceneChanged', 'settingsChanged', 'berriesChanged', 'contentReloaded', 'spritesReady', 'densityChanged'] as const) events.on(event, () => this.render());
    events.on('toolChanged', () => {
      if (!game.isEditing) return;
      this.isFolded = false;
      game.decorMode = 'place';
      this.render();
    });
    this.render();
  }

  private render(): void {
    const { game } = this;
    this.element.hidden = !game.isEditing;
    if (!game.isEditing) return;
    const { garden } = game.land;
    const modes = MODES.filter(({ isOutdoor }) => !isOutdoor || !game.house);
    const mode = modes.find(({ id }) => id === game.decorMode) ?? modes[0]!;
    game.decorMode = mode.id;
    setText(this.count, `Jeu en pause · ${garden.count} / ${game.house ? homeLevelOf(game.content, game.homeRecord.level).decor : game.content.ranch.limits.decor} objets`);
    this.modes.replaceChildren(
      ...modes.map(({ id, label, name, icon }) =>
        h('button', { type: 'button', class: 'editor__mode', attrs: { 'aria-pressed': String(id === mode.id), 'aria-label': name }, on: { click: () => this.choose(id) } }, menuIcon(game, icon, 48), h('span', {}, label)),
      ),
    );
    this.element.classList.toggle('is-folded', this.isFolded);
    this.fold.setAttribute('aria-expanded', String(!this.isFolded));
    this.fold.setAttribute('aria-label', this.isFolded ? 'Ouvrir l’inventaire' : 'Replier l’inventaire');
    this.restore.hidden = mode.id !== 'tidy' || !!game.house || !garden.isAltered;
    const isPlacing = mode.id === 'place';
    this.shelves.hidden = this.grid.hidden = this.placements.hidden = !isPlacing;
    this.placements.replaceChildren(
      ...PLACEMENTS.map(({ id, label, name }) =>
        h('button', { type: 'button', class: 'choice', title: `${name} (touche G)`, attrs: { 'aria-pressed': String(id === game.settings.placement), 'aria-label': name }, on: { click: () => game.changeSettings({ placement: id }) } }, menuIcon(game, id, 28), label),
      ),
    );
    this.fold.hidden = !isPlacing;
    this.turn.hidden = !isPlacing || !game.decoration?.turns.length;
    this.turn.replaceChildren(menuIcon(game, 'turn', 28), 'Tourner');
    if (isPlacing) this.renderStock();
    else setText(this.hint, mode.help);
  }

  private renderStock(): void {
    const { game, grid } = this;
    const { garden } = game.land;
    const stock = game.decorations.filter(({ id }) => garden.stockOf(id) > 0);
    const present = new Set<Shelf>(stock.map(({ shelf }) => shelf));
    if (!present.has(this.shelf)) this.shelf = 'all';
    const chosen = game.decoration;
    const canTurn = game.land.decor.some(({ own, def, isWild }) => (own || !isWild) && !def.isFixed && (game.land.decorDef(def.id)?.turns.length ?? 0) > 0);
    setText(this.hint, chosen ? `${chosen.name} : touchez l’endroit où le poser.` : stock.length > 0 ? `Choisissez un objet, ou glissez ceux du décor.${canTurn ? ' Touchez un siège pour le tourner.' : ''}` : 'Rien à poser : rangez un objet, ou passez à la boutique de la fête foraine.');
    this.shelves.hidden = present.size < 2;
    const scroll = this.shelves.scrollLeft;
    this.shelves.replaceChildren(
      ...(Object.keys(SHELVES) as Shelf[])
        .filter((id) => id === 'all' || present.has(id))
        .map((id) => h('button', { type: 'button', class: 'choice', attrs: { 'aria-pressed': String(id === this.shelf) }, on: { click: () => this.open(id) } }, SHELVES[id])),
    );
    this.shelves.scrollLeft = scroll;
    const top = grid.scrollTop;
    grid.hidden = stock.length === 0;
    grid.replaceChildren(...stock.filter((def) => this.shelf === 'all' || def.shelf === this.shelf).map((def) => this.tile(def, garden.stockOf(def.id), def === chosen)));
    grid.scrollTop = top;
  }

  private tile(def: DecorDef, stock: number, isChosen: boolean): HTMLElement {
    // Toucher l'objet déjà en main le repose.
    const pick = (): void => this.game.changeSettings({ decorId: isChosen ? '' : def.id });
    return h(
      'button',
      { type: 'button', class: 'editor__tile', title: def.name, attrs: { 'aria-pressed': String(isChosen), 'aria-label': `${def.name}, ${stock} à poser` }, on: { click: pick } },
      decorIcon(this.game, (isChosen && this.game.heldDecor) || def, ICON_SIZE),
      stock > 1 && h('span', { class: 'editor__stock' }, String(stock)),
    );
  }

  private open(shelf: Shelf): void {
    this.shelf = shelf;
    this.grid.scrollTop = 0;
    this.isFolded = false;
    this.render();
  }

  private choose(mode: DecorMode): void {
    this.game.decorMode = mode;
    this.game.view.preview = null;
    this.render();
  }

  private toggleFold(): void {
    this.isFolded = !this.isFolded;
    this.render();
  }

  private async recover(): Promise<void> {
    const confirmed = await confirmDialog({
      title: 'Remettre le décor d’origine ?',
      details: [h('p', {}, 'Les lanternes, les arbres, les souches et l’herbe du ranch reprennent leur place de départ. Ce que vous avez acheté ne bouge pas.')],
      confirmLabel: 'Tout remettre',
      cancelLabel: 'Annuler',
    });
    if (confirmed) this.game.recoverDecor();
  }
}
