import type { CreatureLocation, CreatureRecord } from '../../core/types';
import type { Game } from '../../game';
import type { InputController } from '../../input/controller';
import { acceptCreatures } from '../../input/dropZone';
import { button, h, setText, syncChildren, type Child } from '../dom';
import { plural } from '../../core/text';
import { PokedexAdoption } from './adoption';
import { CreatureCell } from './cell';
import { CreatureFilters } from './filters';

type Tab = CreatureLocation | 'adopt';

const EMPTY_TEXT: Record<CreatureLocation, string> = {
  active: 'Le ranch est vide. Partez explorer pour rencontrer des Pokémon.',
  reserve: 'Le PC est vide. Envoyez-y des Pokémon pour faire de la place au ranch.',
};

/** Panneau latéral : les Pokémon du ranch, le PC et le Pokédex (adoption). */
export class CreaturePanel {
  private tab: Tab = 'active';
  /** Rien n'est redessiné tant que le panneau est fermé, et au plus une fois par image. */
  private isStale = true;
  private readonly cells = new Map<string, CreatureCell>();

  private readonly counts: Record<CreatureLocation, HTMLElement> = { active: h('span', { class: 'tab__count' }), reserve: h('span', { class: 'tab__count' }) };
  private readonly tabs: Record<Tab, HTMLButtonElement> = {
    active: this.tabButton('active', 'Ranch ', this.counts.active),
    reserve: this.tabButton('reserve', 'PC ', this.counts.reserve),
    adopt: this.tabButton('adopt', 'Pokédex'),
  };
  private readonly filters: CreatureFilters;
  private readonly pokedex: PokedexAdoption;
  private readonly grid = h('ul', { class: 'creatures__grid' });
  private readonly empty = h('p', { class: 'creatures__empty' });
  private readonly clearFilters = button('Effacer les filtres', () => this.filters.clear());
  private readonly bulk = button('', () => this.moveAll());
  private readonly dropZone = h('p', { class: 'creatures__drop', attrs: { 'aria-hidden': 'true' } }, 'Déposer ici pour l’envoyer au PC');
  private readonly scroller: HTMLElement;
  readonly element: HTMLElement;

  constructor(
    private readonly game: Game,
    private readonly input: InputController,
  ) {
    const refresh = (): void => void (this.isStale = true);
    const rebuild = (): void => {
      // Les portraits ont pu changer : les cases sont recréées.
      this.cells.clear();
      this.isStale = true;
    };
    this.filters = new CreatureFilters(game, refresh);
    this.pokedex = new PokedexAdoption(game, refresh);
    this.scroller = h('div', { class: 'creatures__scroll' }, this.grid, this.empty, this.clearFilters, this.pokedex.moreButton);
    const close = button('×', () => this.toggle(false), 'button button--close');
    close.setAttribute('aria-label', 'Fermer le panneau');
    this.element = h(
      'aside',
      { class: 'creatures frame', hidden: true, attrs: { 'aria-label': 'Pokémon' } },
      h('div', { class: 'creatures__tabs', attrs: { role: 'group', 'aria-label': 'Rubriques' } }, ...Object.values(this.tabs), close),
      this.filters.element,
      this.pokedex.element,
      this.scroller,
      h('div', { class: 'creatures__footer' }, this.bulk),
      this.dropZone,
    );
    for (const event of ['rosterChanged', 'visitorArrived', 'settingsChanged'] as const) game.events.on(event, refresh);
    // La liste des adoptions ne montre ni l'amitié ni la sélection : la redessiner ferait perdre un clic en cours.
    for (const event of ['selectionChanged', 'friendshipChanged'] as const) game.events.on(event, () => { if (this.tab !== 'adopt') refresh(); });
    for (const event of ['contentReloaded', 'speciesEdited', 'densityChanged', 'creatureEvolved'] as const) game.events.on(event, rebuild);
  }

  get isOpen(): boolean {
    return !this.element.hidden;
  }

  toggle(isOpen = !this.isOpen): void {
    this.element.hidden = !isOpen;
    this.isStale = true;
  }

  show(tab: Tab): void {
    if (this.tab !== tab) this.scroller.scrollTop = 0;
    this.tab = tab;
    this.toggle(true);
  }

  update(): void {
    if (!this.isOpen || !this.isStale) return;
    this.isStale = false;
    this.render();
  }

  private tabButton(tab: Tab, ...label: Child[]): HTMLButtonElement {
    return h('button', { type: 'button', class: 'tab', attrs: { 'data-tab': tab }, on: { click: () => this.show(tab) } }, ...label);
  }

  private render(): void {
    const { game } = this;
    this.tabs.reserve.hidden = !game.showsPc;
    if (this.tab === 'reserve' && !game.showsPc) this.tab = 'active';
    const { tab } = this;
    this.dropZone.hidden = !game.has('pc');
    acceptCreatures(this.element, game.has('pc'));
    setText(this.counts.active, `${game.roster.in('active').length}/${game.activeLimit}`);
    setText(this.counts.reserve, String(game.roster.in('reserve').length));
    for (const [name, element] of Object.entries(this.tabs)) element.setAttribute('aria-pressed', String(name === tab));

    this.grid.classList.toggle('is-list', tab === 'adopt');
    this.filters.element.hidden = tab === 'adopt';
    this.pokedex.element.hidden = tab !== 'adopt';
    if (tab === 'adopt') this.renderAdoptions();
    else this.renderCreatures(tab);
  }

  private renderAdoptions(): void {
    const total = this.pokedex.renderList(this.grid);
    const message =
      this.game.content.species.size === 0
        ? 'creatures.json ne contient aucune espèce utilisable.'
        : total === 0
          ? 'Aucun Pokémon ne correspond à cette recherche.'
          : null;
    this.renderEmpty(message, false);
    this.bulk.hidden = true;
  }

  private renderCreatures(location: CreatureLocation): void {
    const { game, filters } = this;
    this.pokedex.moreButton.hidden = true;
    const here = game.roster.in(location);
    filters.refresh(here);
    const shown = this.visibleRecords(location);
    syncChildren(this.grid, shown.map((record) => this.cellFor(record).element));
    this.renderEmpty(shown.length > 0 ? null : here.length > 0 ? 'Aucun Pokémon ne correspond à ces filtres.' : EMPTY_TEXT[location], here.length > 0);

    const movable = location === 'active' ? shown.length : Math.min(shown.length, game.freePlaces);
    this.bulk.hidden = shown.length < 2 || (location === 'active' && !game.has('pc'));
    this.bulk.disabled = movable === 0;
    if (location === 'active') setText(this.bulk, `Envoyer ces ${shown.length} Pokémon au PC`);
    else setText(this.bulk, movable === 0 ? 'Le ranch est complet' : `Faire venir ${plural(movable, 'Pokémon', 'Pokémon')} au ranch`);
  }

  private renderEmpty(message: string | null, canClear: boolean): void {
    this.empty.hidden = message === null;
    setText(this.empty, message ?? '');
    this.clearFilters.hidden = message === null || !canClear;
  }

  /** Les dernières arrivées d'abord. L'ordre ne dépend pas du surnom : renommer ne doit pas déplacer les cases sous le curseur. */
  private visibleRecords(location: CreatureLocation): CreatureRecord[] {
    return this.game.roster
      .in(location)
      .filter((record) => this.filters.accepts(record))
      .sort((a, b) => b.adoptedAt - a.adoptedAt);
  }

  private cellFor(record: CreatureRecord): CreatureCell {
    let cell = this.cells.get(record.uid);
    if (cell?.record !== record) {
      cell = new CreatureCell(this.game, this.input, record);
      this.cells.set(record.uid, cell);
    }
    cell.refresh();
    return cell;
  }

  private moveAll(): void {
    if (this.tab === 'adopt') return;
    const destination = this.tab === 'active' ? 'reserve' : 'active';
    const room = destination === 'active' ? this.game.freePlaces : Infinity;
    this.game.transferAll(this.visibleRecords(this.tab).slice(0, room).map(({ uid }) => uid), destination);
  }
}
