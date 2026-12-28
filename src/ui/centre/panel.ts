import { isPicky } from '../../centre/families';
import { CHARACTER_INFO, GAUGE_LABEL, TEMPERAMENT_INFO } from '../../centre/nature';
import { progressOf } from '../../centre/reputation';
import { plural } from '../../core/text';
import type { RequestRecord } from '../../core/types';
import type { Game } from '../../game';
import { confirmDialog } from '../dialogs';
import { button, h, longDate, setText } from '../dom';
import { coins } from '../coins';
import { menuIcon } from '../iconButton';
import { panelHead } from '../panelHead';
import { expansionButton } from '../expansion';
import { charmGoal } from '../charm';
import { houseGoal } from '../house';
import { milestonesOf, renownBar, showRenown } from '../renown';
import { chooseCompanion, stars, wishOf } from './confide';
import { familyPortrait } from './family';
import { Postcards } from './postcard';

type Tab = 'board' | 'album';

/** Panneau de l'auberge (voyageurs, réputation et maison à acheter), puis du centre d'adoption : réputation, demandes des familles et album. Le courrier, lui, arrive dans la boîte aux lettres. */
export class CentrePanel {
  private tab: Tab = 'board';
  private isStale = true;
  private readonly title = h('span');
  private readonly purse = h('span');
  private readonly boardLabel = h('span');
  private readonly tabs: Record<Tab, HTMLButtonElement> = {
    board: this.tabButton('board', this.boardLabel),
    album: this.tabButton('album', 'Album'),
  };
  private readonly summary = h('div', { class: 'centre__summary' });
  private readonly list = h('ul', { class: 'centre__list' });
  private readonly scroller = h('div', { class: 'creatures__scroll' }, this.summary, this.list);
  /** Quand la prochaine famille arrivera, tenu à jour tant qu'il reste une place. */
  private arrival: HTMLElement | null = null;
  private readonly postcards: Postcards;
  readonly element: HTMLElement;

  constructor(private readonly game: Game) {
    this.postcards = new Postcards(game);
    this.element = h(
      'aside',
      { class: 'creatures centre frame', hidden: true, attrs: { 'aria-label': 'Centre d’adoption' } },
      panelHead(game, 'adoptions', this.title, () => this.toggle(false), this.purse),
      h('div', { class: 'creatures__tabs', attrs: { role: 'group', 'aria-label': 'Rubriques' } }, ...Object.values(this.tabs)),
      this.scroller,
    );
    for (const event of ['centreChanged', 'contentReloaded', 'densityChanged', 'settingsChanged', 'berriesChanged'] as const) game.events.on(event, () => void (this.isStale = true));
    // Au téléphone, le panneau couvre tout le ranch : on le referme pour voir la famille arriver.
    game.events.on('familyComes', () => this.element.getBoundingClientRect().width > innerWidth * 0.7 && this.toggle(false));
  }

  get isOpen(): boolean {
    return !this.element.hidden;
  }

  toggle(isOpen = !this.isOpen): void {
    this.element.hidden = !isOpen;
    this.isStale = true;
  }

  update(): void {
    if (!this.isOpen) return;
    if (this.isStale) {
      this.isStale = false;
      this.render();
    }
    this.postcards.update();
    if (this.arrival) setText(this.arrival, this.nextArrival());
  }

  private tabButton(tab: Tab, ...label: (string | HTMLElement)[]): HTMLButtonElement {
    const open = (): void => {
      if (this.tab !== tab) this.scroller.scrollTop = 0;
      this.tab = tab;
      this.isStale = true;
    };
    return h('button', { type: 'button', class: 'tab', on: { click: open } }, ...label);
  }

  private render(): void {
    const { centre } = this.game;
    const { hasHouse } = centre;
    // À l'auberge, il n'y a que des voyageurs.
    this.tabs.album.hidden = !hasHouse;
    if (this.tabs[this.tab].hidden) this.tab = 'board';
    setText(this.boardLabel, hasHouse ? 'Demandes' : 'Voyageurs');
    setText(this.title, hasHouse ? 'Adoptions' : 'L’auberge');
    this.purse.replaceChildren(coins(this.game, centre.money));
    // Une seule rubrique n'a pas besoin d'onglet.
    this.tabs.board.parentElement!.hidden = this.tabs.album.hidden;
    this.element.setAttribute('aria-label', hasHouse ? 'Centre d’adoption' : 'Auberge');
    for (const [name, element] of Object.entries(this.tabs)) element.setAttribute('aria-pressed', String(name === this.tab));
    centre.newcomers = 0;
    this.arrival = null;
    this.postcards.clear();
    this.summary.hidden = this.tab !== 'board';
    if (this.tab === 'board') {
      this.summary.replaceChildren(...this.reputation());
      this.list.replaceChildren(...centre.requests.map((request) => this.request(request)), ...this.vacancy());
    } else this.renderAlbum();
  }

  // ── Demandes ───────────────────────────────────────────────────────────────

  private reputation(): Node[] {
    const { game } = this;
    const { hasHouse } = game.centre;
    const { level, gained, needed } = progressOf(game.centre.reputation);
    const next = milestonesOf(game).filter((milestone) => milestone.level > level && !milestone.isHouse);
    const upcoming = next.filter((milestone) => milestone.level === next[0]?.level);
    const charm = charmGoal(game);
    const goal = hasHouse ? expansionButton(game) : houseGoal(game, () => this.toggle(false));
    return [
      h(
        'div',
        { class: 'centre__head' },
        h('span', { class: 'renown__star' }, menuIcon(game, 'level'), h('span', { class: 'renown__level' }, String(level))),
        h('div', {}, h('strong', {}, needed === null ? `Tout le monde connaît ${hasHouse ? 'le centre' : 'l’auberge'} !` : `Encore ${plural(needed - gained, 'point')} pour le niveau ${level + 1}`), renownBar(game.centre.reputation)),
      ),
      upcoming.length > 0 && h('ul', { class: 'centre__gifts', attrs: { 'aria-label': `Au niveau ${upcoming[0]!.level}` } }, h('li', {}, h('strong', {}, `Au niveau ${upcoming[0]!.level}`)), ...upcoming.map(({ label, isReady }) => h('li', {}, `${label}${isReady ? '' : ' (bientôt dans le jeu)'}`))),
      ...(goal ? [goal] : []),
      ...(charm ? [charm] : []),
      button('Voir tous les niveaux', () => showRenown(game), 'button button--quiet button--small'),
    ].filter((node) => node !== false);
  }

  /** La place laissée vide, jusqu'à l'arrivée de la famille suivante. */
  private vacancy(): HTMLElement[] {
    const { centre, content } = this.game;
    const free = content.ranch.families.board - centre.requests.length;
    if (free <= 0) return [];
    this.arrival = h('p', { class: 'centre__next' }, this.nextArrival());
    return [h('li', { class: 'request request--free' }, h('strong', {}, free > 1 ? `${free} places libres au tableau` : 'Une place libre au tableau'), this.arrival)];
  }

  private nextArrival(): string {
    const { nextFamilyAt } = this.game.centre;
    const minutes = nextFamilyAt === null ? 0 : Math.ceil((nextFamilyAt - Date.now()) / 60_000);
    return minutes > 1 ? `Prochaine famille dans environ ${plural(minutes, 'minute')}.` : 'Une famille approche…';
  }

  private request(request: RequestRecord): HTMLElement {
    const { game } = this;
    const { wish, temperament, gauge, target, family, demands, wealth } = request;
    const { label, characters } = TEMPERAMENT_INFO[temperament];
    const isRare = isPicky(wealth);
    // Un trait se comprend mieux avec quelques têtes connues.
    const examples = wish.kind === 'trait' ? game.examplesOf(wish) : [];
    const sources = game.sourcesOf(gauge);
    const criterion = (name: string, detail: string, isLocked = false): HTMLElement => h('li', { class: isLocked ? 'is-locked' : '' }, h('strong', {}, name), detail && h('span', {}, detail));
    return h(
      'li',
      { class: `request${isRare ? ' is-rare' : ''}` },
      isRare && h('p', { class: 'request__rare' }, 'Visite rare : très exigeante, très généreuse'),
      h('div', { class: 'request__head' }, familyPortrait(this.game, request.look, request.wealth), h('div', {}, h('h3', {}, game.centre.hasHouse ? `Famille ${family}` : `Famille ${family}, en voyage`), h('p', { class: 'request__message' }, `« ${request.message} »`))),
      h(
        'ul',
        { class: 'request__wishes', attrs: { 'aria-label': 'Ce qu’elle recherche' } },
        criterion(wishOf(game, request), examples.length > 0 ? `indispensable, comme ${examples.join(', ')}` : 'indispensable'),
        criterion(`Caractère ${label}`, characters.map((character) => CHARACTER_INFO[character].label).join(', ')),
        // La troisième étoile se montre dès le début, même avant d'avoir de quoi la gagner.
        criterion(`${GAUGE_LABEL[gauge]} : ${target} sur 100`, sources.join(', ') || 'pas encore possible', sources.length === 0),
      ),
      h('p', { class: 'request__demand' }, stars(demands, demands), demands > 1 ? `Il lui faut au moins ${demands} étoiles.` : 'Une étoile lui suffit.'),
      h(
        'div',
        { class: 'request__actions' },
        button('Décliner', () => void decline(game, request), 'button button--quiet button--small'),
        button('Proposer…', () => void chooseCompanion(game, request), 'button button--primary button--small'),
      ),
    );
  }

  // ── Album ─────────────────────────────────────────────────────────────────

  private renderAlbum(): void {
    const { album, letters } = this.game.centre;
    this.list.replaceChildren(
      ...(album.length > 0
        ? [...album].reverse().map((entry) =>
            h(
              'li',
              { class: 'memory' },
              // La dernière photo reçue de lui.
              this.postcards.create(entry, letters.filter(({ uid }) => uid === entry.uid).at(-1)),
              h('div', {}, h('strong', {}, `${entry.variant ? '✨ ' : ''}${entry.nickname}`), h('p', { class: 'centre__next' }, `Famille ${entry.family}, le ${longDate(new Date(entry.confidedAt))}`), stars(entry.stars, entry.maxStars)),
            ),
          )
        : [h('li', { class: 'creatures__empty' }, 'L’album gardera le souvenir de chaque Pokémon confié.')]),
    );
  }
}

/** Une famille que l'on refuse ne revient pas, et personne ne prend aussitôt sa place. */
async function decline(game: Game, request: RequestRecord): Promise<void> {
  const agreed = await confirmDialog({
    title: `Décliner la famille ${request.family} ?`,
    details: [h('p', {}, 'Elle reprendra la route. Sa place restera vide jusqu’à l’arrivée d’une autre famille.')],
    confirmLabel: 'Décliner',
    cancelLabel: 'La garder',
  });
  if (agreed) game.dismissRequest(request.id);
}
