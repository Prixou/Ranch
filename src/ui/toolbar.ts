import type { ItemDef } from '../core/types';
import type { Game, ToolId } from '../game';
import type { InputController } from '../input/controller';
import type { Formation } from '../world/formation';
import { BriefChip } from './brief';
import { ChoiceCard } from './choice';
import { h } from './dom';
import { imageIcon, sheetIcon } from './images';
import type { PhotoBooth } from './photo';

const ICON_SIZE = 48;
const CHOICE_ICON_SIZE = 32;

const TOOLS: readonly { id: ToolId | 'photo'; label: string; help: string }[] = [
  { id: 'hand', label: 'Main', help: 'Cliquer pour caresser, glisser pour déplacer' },
  { id: 'food', label: 'Nourriture', help: 'Cliquer dans le ranch pour lancer une baie' },
  { id: 'toy', label: 'Balle', help: 'Glisser puis relâcher pour lancer la balle' },
  { id: 'bell', label: 'Cloche', help: 'Réunit tous vos Pokémon, pour une photo par exemple ; cliquer dans le ranch pour choisir l’endroit' },
  { id: 'photo', label: 'Photo', help: 'Photographier le ranch, sans l’interface, pour l’album' },
  { id: 'decor', label: 'Décorer', help: 'Mettre le jeu en pause pour poser, déplacer ou ranger vos décorations' },
];

const FORMATION_LABELS: Record<Formation, string> = { circle: 'En ronde', line: 'En file' };

interface Choice {
  id: string;
  label: string;
  icon?: HTMLElement;
}

/** Barre d'outils du bas, surmontée des options de l'outil en main et de ce que l'on nous demande : une photo, ou de choisir un Pokémon. */
export class Toolbar {
  private readonly slots = h('div', { class: 'toolbar__slots' });
  private readonly options = h('div', { class: 'toolbar__options', attrs: { role: 'group' } });
  private readonly brief: BriefChip;
  /** Une famille hésite. */
  readonly choice: ChoiceCard;
  readonly element: HTMLElement;

  constructor(
    private readonly game: Game,
    private readonly input: InputController,
    private readonly photo: PhotoBooth,
  ) {
    this.brief = new BriefChip(game);
    this.choice = new ChoiceCard(game);
    this.element = h('div', { class: 'toolbar', attrs: { role: 'toolbar', 'aria-label': 'Outils' } }, this.choice.element, this.brief.element, this.options, this.slots);
    for (const event of ['toolChanged', 'settingsChanged', 'contentReloaded', 'densityChanged', 'spritesReady', 'sceneChanged'] as const) game.events.on(event, () => this.render());
    this.render();
  }

  update(): void {
    this.element.classList.toggle('is-photo-time', this.brief.update());
    this.choice.update();
  }

  /** Outils déjà obtenus, dans l'ordre de la barre. */
  private get tools(): typeof TOOLS {
    return TOOLS.filter(({ id }) => this.game.hasTool(id));
  }

  /** Active l'outil n° `index` de la barre (touches 1 et suivantes). Au clavier, l'outil déjà en main sert aussitôt, au point visé. */
  activate(index: number): void {
    const tool = this.tools[index]?.id;
    if (tool) this.use(tool, true);
  }

  private use(tool: ToolId | 'photo', byKeyboard: boolean): void {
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
    this.slots.replaceChildren(...this.tools.map((tool, index) => this.slot(tool, index)));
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
        on: { click: (event) => this.use(id, event.detail === 0) },
      },
      this.toolIcon(id),
      h('span', { class: 'slot__label' }, label),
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
    } else {
      options.hidden = true;
    }
  }

  private itemChoices(items: readonly ItemDef[]): Choice[] {
    return items.map((item) => ({ id: item.id, label: item.name, icon: sheetIcon(this.game.sprites.item(item), CHOICE_ICON_SIZE) }));
  }

  /** Un choix unique n'est pas un choix : la rangée n'apparaît qu'à partir de deux possibilités. */
  private fillOptions(title: string, choices: readonly Choice[], current: string | undefined, onChoose: (id: string) => void): void {
    const { options } = this;
    options.hidden = choices.length < 2;
    options.setAttribute('aria-label', title);
    options.replaceChildren(...choices.map(({ id, label, icon }) => h('button', { type: 'button', class: 'choice', attrs: { 'aria-pressed': String(id === current) }, on: { click: () => onChoose(id) } }, icon, label)));
    // Sur un petit écran, la rangée défile : le choix en cours doit rester visible.
    options.querySelector('[aria-pressed="true"]')?.scrollIntoView({ block: 'nearest', inline: 'nearest' });
  }

  /** Changer de disposition réorganise aussitôt les créatures déjà rassemblées. */
  private changeFormation(formation: Formation): void {
    this.game.setFormation(formation);
    this.game.ringBell(this.game.world.bellCall ?? this.input.aim);
  }
}
