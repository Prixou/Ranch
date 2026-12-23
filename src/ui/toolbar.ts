import { plural } from '../core/text';
import type { ItemDef } from '../core/types';
import type { Game, ToolId } from '../game';
import type { InputController } from '../input/controller';
import type { Formation } from '../world/formation';
import { basket } from './basket';
import { amount, coins } from './coins';
import { confirmDialog } from './dialogs';
import { h, setText } from './dom';
import { imageIcon, sheetIcon } from './images';
import type { PhotoBooth } from './photo';

const ICON_SIZE = 48;
const CHOICE_ICON_SIZE = 32;

const TOOLS: readonly { id: ToolId | 'photo'; label: string; help: string }[] = [
  { id: 'hand', label: 'Main', help: 'Cliquer pour caresser, glisser pour déplacer' },
  { id: 'food', label: 'Nourriture', help: 'Cliquer dans le ranch pour lancer une baie' },
  { id: 'toy', label: 'Balle', help: 'Glisser puis relâcher pour lancer la balle' },
  { id: 'bell', label: 'Cloche', help: 'Appelle toutes les créatures ; cliquer dans le ranch pour choisir l’endroit' },
  { id: 'photo', label: 'Photo', help: 'Masque l’interface et télécharge une capture du ranch' },
  { id: 'decor', label: 'Décorer', help: 'Poser, déplacer ou ranger des décorations, et agrandir le ranch' },
];

const FORMATION_LABELS: Record<Formation, string> = { circle: 'En ronde', line: 'En file' };

/** Choix de l'outil Décorer qui reprend les objets posés. */
const TIDY = '';

interface Choice {
  id: string;
  label: string;
  icon?: HTMLElement;
  /** Prix en baies, affiché à la place du nom tant que l'objet n'est pas choisi. */
  price?: number;
  /** Niveau de réputation encore à atteindre pour l'acheter. */
  level?: number;
  /** Souvenir : nombre d'exemplaires encore à poser. */
  stock?: number;
}

/** Barre d'outils du bas, surmontée des options de l'outil en main. */
export class Toolbar {
  private readonly slots = h('div', { class: 'toolbar__slots' });
  private readonly options = h('div', { class: 'toolbar__options', attrs: { role: 'group' } });
  readonly element = h('div', { class: 'toolbar', attrs: { role: 'toolbar', 'aria-label': 'Outils' } }, this.options, this.slots);

  constructor(
    private readonly game: Game,
    private readonly input: InputController,
    private readonly photo: PhotoBooth,
  ) {
    for (const event of ['toolChanged', 'settingsChanged', 'contentReloaded', 'densityChanged'] as const) game.events.on(event, () => this.render());
    game.events.on('centreChanged', () => { if (game.tool === 'decor') this.renderOptions(); });
    game.events.on('berriesChanged', () => {
      const count = this.element.querySelector('.slot__berries');
      if (count) setText(count, String(game.world.garden.berries));
      if (game.tool === 'decor') this.renderOptions();
    });
    this.render();
  }

  /** Active l'outil n° `index` de la barre (touches 1 à 6). Au clavier, l'outil déjà en main sert aussitôt, au point visé. */
  activate(index: number, byKeyboard = true): void {
    const tool = TOOLS[index]?.id;
    if (!tool) return;
    if (tool === 'photo') {
      void this.photo.shoot();
      return;
    }
    const isInHand = this.game.tool === tool;
    this.game.chooseTool(tool);
    // Prendre la cloche, c'est déjà la faire sonner.
    if (tool === 'bell' || (isInHand && byKeyboard)) this.input.useTool();
  }

  private render(): void {
    this.slots.replaceChildren(...TOOLS.map((tool, index) => this.slot(tool, index)));
    this.renderOptions();
  }

  private slot({ id, label, help }: (typeof TOOLS)[number], index: number): HTMLElement {
    return h(
      'button',
      {
        type: 'button',
        class: 'slot',
        title: `${help} (${index + 1})`,
        attrs: { 'data-tool': id, ...(id !== 'photo' && { 'aria-pressed': String(this.game.tool === id) }) },
        // `detail` vaut 0 quand le bouton est actionné par Entrée ou Espace.
        on: { click: (event) => this.activate(index, event.detail === 0) },
      },
      this.toolIcon(id),
      h('span', { class: 'slot__label' }, label),
      id === 'decor' && h('span', { class: 'slot__berries', attrs: { 'aria-hidden': 'true' } }, String(this.game.world.garden.berries)),
      h('kbd', { class: 'slot__key', attrs: { 'aria-hidden': 'true' } }, String(index + 1)),
    );
  }

  private toolIcon(id: ToolId | 'photo'): HTMLElement {
    const { sprites, food, toy } = this.game;
    if (id === 'food' || id === 'toy') {
      const item = id === 'food' ? food : toy;
      return item ? sheetIcon(sprites.item(item), ICON_SIZE) : imageIcon(null, ICON_SIZE);
    }
    return imageIcon(sprites.icon(id === 'photo' ? 'camera' : id), ICON_SIZE);
  }

  private renderOptions(): void {
    const { game, options } = this;
    const { foods, toys } = game.content.items;
    if (game.tool === 'food') {
      this.fillOptions('Nourriture à lancer', this.itemChoices(foods), game.food?.id, (foodId) => game.changeSettings({ foodId }));
    } else if (game.tool === 'toy') {
      this.fillOptions('Jouet à lancer', this.itemChoices(toys), game.toy?.id, (toyId) => game.changeSettings({ toyId }));
    } else if (game.tool === 'bell') {
      const choices = Object.entries(FORMATION_LABELS).map(([id, label]) => ({ id, label }));
      this.fillOptions('Disposition à l’appel', choices, game.settings.formation, (formation) => this.changeFormation(formation as Formation));
    } else if (game.tool === 'decor') {
      this.renderDecorations();
    } else {
      options.hidden = true;
    }
  }

  private renderDecorations(): void {
    const { game, options } = this;
    const { garden } = game.world;
    const scroll = options.scrollLeft;
    // Un souvenir dont tous les exemplaires sont posés s'efface du catalogue, sauf s'il est en main.
    const available = game.decorations.filter((item) => item.cost !== null || garden.stockOf(item.id) > 0 || (!game.isTidying && item === game.decoration));
    const choices: Choice[] = available.map((item) => ({ id: item.id, label: item.name, icon: sheetIcon(game.sprites.item(item), CHOICE_ICON_SIZE), price: game.priceOf(item), ...(!game.isOpen(item) && { level: item.reputation }), ...(garden.souvenirs.has(item.id) && { stock: garden.stockOf(item.id) }) }));
    this.fillOptions('Décorations', [{ id: TIDY, label: 'Ranger' }, ...choices], game.isTidying ? TIDY : game.decoration?.id, (decorId) => {
      game.isTidying = decorId === TIDY;
      if (game.isTidying) this.renderOptions();
      else game.changeSettings({ decorId });
    });
    const { nextExpansion: expansion } = game;
    if (expansion) {
      const price = game.priceOf(expansion);
      options.prepend(
        h(
          'button',
          { type: 'button', class: 'choice choice--expand', title: `Agrandir le ranch : ${expansion.name}`, on: { click: () => void this.offerExpansion() } },
          'Agrandir',
          game.isOpen(expansion) ? price > 0 && coins(game, price) : h('span', { class: 'choice__price' }, `Niveau ${expansion.reputation}`),
        ),
      );
    }
    options.prepend(basket(game));
    options.hidden = false;
    options.scrollLeft = scroll;
    options.querySelector('[aria-pressed="true"]')?.scrollIntoView({ block: 'nearest', inline: 'nearest' });
  }

  private async offerExpansion(): Promise<void> {
    const { game } = this;
    const { nextExpansion: expansion } = game;
    if (!expansion) return;
    const price = game.priceOf(expansion);
    const missing = price - game.centre.money;
    const isOpen = game.isOpen(expansion);
    const canBuy = isOpen && missing <= 0;
    const places = expansion.activeCreatures > 0 ? ` et ${plural(expansion.activeCreatures, 'place')} de plus pour vos Pokémon` : '';
    const confirmed = await confirmDialog({
      title: `${expansion.name} ?`,
      details: [
        h('p', {}, `Un nouveau terrain${places}. Vos Pokémon et vos décorations restent où elles sont.`),
        h('p', {}, !isOpen ? `Il faut d’abord une réputation de niveau ${expansion.reputation} : faites adopter vos Pokémon pour que l’on parle du centre.` : price === 0 ? 'C’est offert.' : `Il coûte ${amount(price)} pièces${missing > 0 ? ` : il en manque ${amount(missing)}` : ''}.`),
      ],
      confirmLabel: canBuy ? 'Agrandir' : 'D’accord',
      cancelLabel: 'Plus tard',
    });
    if (confirmed && canBuy) game.expand();
  }

  private itemChoices(items: readonly ItemDef[]): Choice[] {
    return items.map((item) => ({ id: item.id, label: item.name, icon: sheetIcon(this.game.sprites.item(item), CHOICE_ICON_SIZE) }));
  }

  /** Un choix unique n'est pas un choix : la rangée n'apparaît qu'à partir de deux possibilités. */
  private fillOptions(title: string, choices: readonly Choice[], current: string | undefined, onChoose: (id: string) => void): void {
    const { options } = this;
    options.hidden = choices.length < 2;
    options.setAttribute('aria-label', title);
    options.replaceChildren(
      ...choices.map(({ id, label, icon, price, stock, level }) => {
        const isShort = stock === 0 || (level !== undefined && !stock) || (price !== undefined && !stock && price > this.game.world.garden.berries);
        const tag = stock !== undefined ? `×${stock}` : level !== undefined ? `Niv. ${level}` : price ? String(price) : null;
        const text = price === undefined || id === current ? label : null;
        return h(
          'button',
          {
            type: 'button',
            class: `choice${isShort ? ' is-short' : ''}`,
            title: label,
            attrs: { 'aria-pressed': String(id === current), 'aria-label': stock !== undefined ? `${label}, ${stock} à poser` : level !== undefined ? `${label}, au niveau ${level}` : price ? `${label}, ${plural(price, 'baie')}` : label },
            on: { click: () => onChoose(id) },
          },
          icon,
          text,
          tag && h('span', { class: 'choice__price' }, tag),
        );
      }),
    );
    // Sur un petit écran, la rangée défile : le choix en cours doit rester visible.
    options.querySelector('[aria-pressed="true"]')?.scrollIntoView({ block: 'nearest', inline: 'nearest' });
  }

  /** Changer de disposition réorganise aussitôt les créatures déjà rassemblées. */
  private changeFormation(formation: Formation): void {
    this.game.setFormation(formation);
    this.game.ringBell(this.game.world.bellCall ?? this.input.aim);
  }
}
