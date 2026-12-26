import { CHARACTER_INFO, GAUGE_LABEL, TEMPERAMENT_INFO } from '../../centre/nature';
import { progressOf } from '../../centre/reputation';
import { plural } from '../../core/text';
import type { RequestRecord } from '../../core/types';
import type { Game } from '../../game';
import { button, h, longDate, setText } from '../dom';
import { coins } from '../coins';
import { menuIcon } from '../iconButton';
import { panelHead } from '../panelHead';
import { expansionButton } from '../expansion';
import { houseGoal } from '../house';
import { milestonesOf, renownBar, showRenown } from '../renown';
import { chooseCompanion, stars } from './confide';
import { familyPortrait } from './family';
import { Postcards } from './postcard';

type Tab = 'board' | 'letters' | 'album';
const LETTERS_SHOWN = 20;

/** Panneau de l'auberge (voyageurs, réputation et maison à acheter), puis du centre d'adoption : réputation, demandes des familles, courrier et album. */
export class CentrePanel {
  private tab: Tab = 'board';
  private isStale = true;
  private readonly title = h('span');
  private readonly purse = h('span');
  private readonly boardLabel = h('span');
  private readonly count = h('span', { class: 'tab__count' });
  private readonly tabs: Record<Tab, HTMLButtonElement> = {
    board: this.tabButton('board', this.boardLabel),
    letters: this.tabButton('letters', 'Lettres ', this.count),
    album: this.tabButton('album', 'Album'),
  };
  private readonly summary = h('div', { class: 'centre__summary' });
  private readonly list = h('ul', { class: 'centre__list' });
  private readonly scroller = h('div', { class: 'creatures__scroll' }, this.summary, this.list);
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
    // À l'auberge, il n'y a que des voyageurs ; le courrier d'une partie plus ancienne reste lisible.
    this.tabs.letters.hidden = !hasHouse && centre.letters.length === 0;
    this.tabs.album.hidden = this.tabs.letters.hidden;
    if (this.tabs[this.tab].hidden) this.tab = 'board';
    setText(this.boardLabel, hasHouse ? 'Demandes' : 'Voyageurs');
    setText(this.title, hasHouse ? 'Adoptions' : 'L’auberge');
    this.purse.replaceChildren(coins(this.game, centre.money));
    // Une seule rubrique n'a pas besoin d'onglet.
    this.tabs.board.parentElement!.hidden = this.tabs.letters.hidden;
    this.element.setAttribute('aria-label', hasHouse ? 'Centre d’adoption' : 'Auberge');
    for (const [name, element] of Object.entries(this.tabs)) element.setAttribute('aria-pressed', String(name === this.tab));
    setText(this.count, centre.unread > 0 ? `(${centre.unread})` : '');
    this.postcards.clear();
    this.summary.hidden = this.tab !== 'board';
    if (this.tab === 'board') {
      this.summary.replaceChildren(...this.reputation());
      this.list.replaceChildren(...centre.requests.map((request) => this.request(request)));
    } else if (this.tab === 'letters') this.renderLetters();
    else this.renderAlbum();
  }

  // ── Demandes ───────────────────────────────────────────────────────────────

  private reputation(): Node[] {
    const { game } = this;
    const { hasHouse } = game.centre;
    const { level, gained, needed } = progressOf(game.centre.reputation);
    const next = milestonesOf(game).filter((milestone) => milestone.level > level && !milestone.isHouse);
    const upcoming = next.filter((milestone) => milestone.level === next[0]?.level);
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
      button('Voir tous les niveaux', () => showRenown(game), 'button button--quiet button--small'),
    ].filter((node) => node !== false);
  }

  private request(request: RequestRecord): HTMLElement {
    const { game } = this;
    const { wish, temperament, gauge, family } = request;
    const { label, characters } = TEMPERAMENT_INFO[temperament];
    const wished = wish.kind === 'type' ? `Type ${wish.value}` : (game.content.species.get(wish.value)?.name ?? wish.value);
    const sources = game.sourcesOf(gauge);
    const criterion = (name: string, detail: string, isLocked = false): HTMLElement => h('li', { class: isLocked ? 'is-locked' : '' }, h('strong', {}, name), detail && h('span', {}, detail));
    return h(
      'li',
      { class: 'request' },
      h('div', { class: 'request__head' }, familyPortrait(this.game, request.look, request.wealth, 96), h('div', {}, h('h3', {}, game.centre.hasHouse ? `Famille ${family}` : `Famille ${family}, en voyage`), h('p', { class: 'request__message' }, `« ${request.message} »`))),
      h(
        'ul',
        { class: 'request__wishes', attrs: { 'aria-label': 'Ce qu’elle recherche' } },
        criterion(wished, ''),
        criterion(`Caractère ${label}`, characters.map((character) => CHARACTER_INFO[character].label).join(', ')),
        // La troisième étoile se montre dès le début, même avant d'avoir de quoi la gagner.
        criterion(gauge === 'happiness' ? 'Bonheur bien rempli' : `${GAUGE_LABEL[gauge]} bien remplie`, sources.join(', ') || 'pas encore possible', sources.length === 0),
      ),
      h(
        'div',
        { class: 'request__actions' },
        button(game.centre.hasHouse ? 'Une autre famille' : 'D’autres voyageurs', () => game.dismissRequest(request.id), 'button button--quiet button--small'),
        button('Proposer…', () => void chooseCompanion(game, request), 'button button--primary button--small'),
      ),
    );
  }

  // ── Lettres et album ───────────────────────────────────────────────────────

  private renderLetters(): void {
    const { game } = this;
    const { letters, album } = game.centre;
    const shown = [...letters].reverse().slice(0, LETTERS_SHOWN);
    this.list.replaceChildren(
      ...(shown.length > 0
        ? shown.map((letter) => {
            const sender = album.find(({ uid }) => uid === letter.uid);
            return h(
              'li',
              { class: `letter${letter.isRead ? '' : ' is-new'}` },
              sender && this.postcards.create(sender, letter),
              h('div', {}, h('p', { class: 'letter__text' }, letter.text), h('p', { class: 'centre__next' }, longDate(new Date(letter.sentAt)))),
            );
          })
        : [h('li', { class: 'creatures__empty' }, 'Pas encore de courrier. Les familles écrivent peu après chaque adoption.')]),
    );
    game.centre.readAll();
  }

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
