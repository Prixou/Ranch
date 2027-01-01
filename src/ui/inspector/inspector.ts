import { ANIM_STATES, DIRECTIONS, type AnimState, type Direction, type SpeciesDef } from '../../core/types';
import type { Game } from '../../game';
import type { PlacedSprite } from '../../render/actorSprite';
import { STAGE_GAMES, type StageGameId } from '../../minigames/catalogue';
import { MINIGAME_INFO } from '../../minigames/minigame';
import { button, h, setText } from '../dom';
import { plural } from '../../core/text';
import { SliderField } from './fields';
import { PreviewStage } from './previewStage';
import { SheetView } from './sheetView';
import { formatSpecies } from './speciesJson';
import { SpeciesWorkshop } from './workshop';

const STATE_LABELS: Record<AnimState, string> = { idle: 'Repos', walk: 'Marche', sleep: 'Sommeil', happy: 'Joie', fly: 'Vol' };
const DIRECTION_NAMES: Record<Direction, string> = { down: 'Face', left: 'Gauche', right: 'Droite', up: 'Dos' };
/** Inspecteur d'assets (F2) : repères sur le ranch, images des animaux et réglages en direct. */
export class Inspector {
  private readonly workshop: SpeciesWorkshop;
  private readonly stage: PreviewStage;
  private readonly sheet = new SheetView();
  private speciesId: string | null = null;
  private variant = false;
  private showZones = false;
  private areDiagnosticsStale = true;
  private shownDiagnostics = '';

  private readonly speciesSelect = h('select', { class: 'field', on: { change: () => this.choose(this.speciesSelect.value, true) } });
  private readonly modified = h('span', { class: 'badge' }, 'Modifié');
  private readonly states: Record<AnimState, HTMLButtonElement>;
  private readonly directions: Record<Direction, HTMLButtonElement>;
  private readonly variantToggle = h('button', { type: 'button', class: 'choice', on: { click: () => this.showVariant(!this.variant) } }, '✨ Chromatique');
  private readonly file = h('p', { class: 'inspector__file' });
  private readonly sheetFrame = h('div', { class: 'inspector__sheet' }, this.sheet.canvas);

  private readonly sliders = {
    size: new SliderField({ name: 'size', help: 'Multiplicateur de taille', min: 0.5, max: 2, step: 0.05, onInput: (size) => this.change({ size }) }),
    hitboxRadius: new SliderField({ name: 'hitboxRadius', help: 'Zone cliquable et place occupée', min: 4, max: 32, step: 0.5, onInput: (hitboxRadius) => this.change({ hitboxRadius }) }),
    speed: new SliderField({ name: 'speed', help: 'Pixels parcourus par seconde', min: 0, max: 120, step: 1, onInput: (speed) => this.change({ speed }) }),
  };

  private readonly resetButton = button('Annuler les réglages', () => this.reset());
  private readonly json = h('textarea', { class: 'field inspector__json', readOnly: true, rows: 14, spellcheck: false, attrs: { 'aria-label': 'Bloc JSON de l’espèce' } });
  private readonly jsonDetails = h('details', {}, h('summary', {}, 'Voir le bloc JSON'), this.json);
  private readonly copyButton = button('Copier la config JSON', () => void this.copy(), 'button button--primary');
  private readonly reloadButton = button('Recharger les assets', () => void this.reload());
  private readonly diagnosticsTitle = h('summary', {});
  private readonly diagnosticsList = h('ul', { class: 'diagnostics' });
  private readonly diagnostics = h('details', {}, this.diagnosticsTitle, this.diagnosticsList);
  private readonly scroll = h('div', { class: 'inspector__scroll' });
  private readonly body: HTMLElement;
  private readonly empty = h('p', { class: 'inspector__note' }, 'creatures.json ne contient aucune espèce utilisable. Corrigez-le puis rechargez les assets.');
  readonly element: HTMLElement;

  constructor(
    private readonly game: Game,
    /** Relit les fichiers et montre le résultat au joueur. */
    private readonly reloadAssets: () => Promise<void>,
    /** Lance un mini-jeu pour l'essayer, sans toucher à la partie. */
    tryGame: (id: StageGameId) => void,
  ) {
    this.workshop = new SpeciesWorkshop(game);
    this.stage = new PreviewStage(game);
    this.states = choices(ANIM_STATES, STATE_LABELS, (state) => this.showState(state));
    this.directions = choices(DIRECTIONS, DIRECTION_NAMES, (direction) => this.showDirection(direction));
    const close = button('×', () => this.toggle(false), 'button button--close');
    close.setAttribute('aria-label', 'Fermer l’inspecteur');

    this.body = h(
      'div',
      { class: 'inspector__body' },
      this.stage.canvas,
      h('div', { class: 'choices', attrs: { role: 'group', 'aria-label': 'État affiché' } }, ...Object.values(this.states), this.variantToggle),
      h('div', { class: 'choices', attrs: { role: 'group', 'aria-label': 'Direction affichée' } }, ...Object.values(this.directions)),
      h('section', { class: 'inspector__section' }, h('h3', {}, 'Gabarit'), ...Object.values(this.sliders).map(({ element }) => element)),
      this.file,
      this.sheetFrame,
      h('section', { class: 'inspector__section' }, this.jsonDetails, h('div', { class: 'inspector__actions' }, this.resetButton, button('Adopter un exemplaire', () => this.adopt(false)), button('Adopter un chromatique', () => this.adopt(true)))),
    );
    this.scroll.append(
      h('section', { class: 'inspector__section' }, h('h3', {}, 'Essayer un mini-jeu'), h('div', { class: 'inspector__actions' }, ...STAGE_GAMES.map((id) => button(MINIGAME_INFO[id].title, () => tryGame(id))))),
      h('div', { class: 'inspector__species' }, h('label', {}, 'Espèce ', this.speciesSelect), this.modified),
      this.diagnostics,
      this.empty,
      this.body,
      h('label', { class: 'checkbox' }, h('input', { type: 'checkbox', on: { change: (event) => this.setZones((event.target as HTMLInputElement).checked) } }), 'Montrer les zones infranchissables'),
    );
    this.element = h(
      'aside',
      { class: 'inspector frame', hidden: true, attrs: { 'aria-label': 'Inspecteur d’assets' } },
      h('header', { class: 'inspector__header' }, h('h2', {}, 'Inspecteur d’assets'), close),
      this.scroll,
      h('footer', { class: 'inspector__footer' }, this.copyButton, this.reloadButton),
    );

    game.events.on('contentReloaded', () => this.refreshSpecies());
    game.events.on('speciesEdited', () => this.refreshFields());
    game.events.on('selectionChanged', ({ uid }) => {
      const record = game.recordOf(uid);
      // Une espèce retirée de creatures.json n'a plus rien à régler : on reste sur la précédente.
      if (this.isOpen && record && game.content.species.has(record.speciesId)) this.showVariant(record.variant, record.speciesId);
    });
  }

  get isOpen(): boolean {
    return !this.element.hidden;
  }

  toggle(isOpen = !this.isOpen): void {
    this.element.hidden = !isOpen;
    if (isOpen) {
      const selected = this.game.recordOf(this.game.view.selectedUid);
      if (selected) {
        this.speciesId = selected.speciesId;
        this.variant = selected.variant;
      }
      this.refreshSpecies();
    }
    this.publishView();
  }

  update(dt: number): void {
    if (!this.isOpen || this.game.isCovered) return;
    if (this.areDiagnosticsStale) this.renderDiagnostics();
    const sprite = this.stage.update(dt);
    if (!sprite) return;
    this.describe(sprite);
    this.sheet.draw(sprite.sheet, sprite.frame, this.stage.direction, this.sheetFrame.clientWidth);
  }

  // ── Espèce et animation affichées ──────────────────────────────────────────

  private get species(): SpeciesDef | undefined {
    return this.speciesId === null ? undefined : this.game.content.species.get(this.speciesId);
  }

  private refreshSpecies(): void {
    const all = [...this.game.content.species.values()];
    if (!this.species) this.speciesId = all[0]?.id ?? null;
    this.speciesSelect.replaceChildren(...all.map(({ id, name }) => h('option', { value: id }, `${name} (${id})`)));
    this.speciesSelect.disabled = all.length === 0;
    this.empty.hidden = all.length > 0;
    this.body.hidden = this.copyButton.disabled = all.length === 0;
    this.choose(this.speciesId);
  }

  private choose(speciesId: string | null, focusRanch = false): void {
    this.speciesId = speciesId;
    if (speciesId !== null) this.speciesSelect.value = speciesId;
    if (this.species) this.stage.show(this.species, this.variant);
    this.refreshFields();
    for (const slider of Object.values(this.sliders)) slider.settle();
    this.publishView();
    const actor = focusRanch ? this.game.world.actors.find(({ species }) => species.id === speciesId) : undefined;
    if (actor) this.game.locate(actor.uid);
  }

  private showVariant(variant: boolean, speciesId = this.speciesId): void {
    this.variant = variant;
    this.choose(speciesId);
  }

  private showState(state: AnimState): void {
    this.stage.state = state;
    this.refreshFields();
  }

  private showDirection(direction: Direction): void {
    this.stage.direction = direction;
    this.refreshFields();
  }

  private refreshFields(): void {
    const { species, stage } = this;
    this.areDiagnosticsStale = true;
    if (!species) return;
    for (const key of ['size', 'hitboxRadius', 'speed'] as const) this.sliders[key].set(species[key]);
    for (const state of ANIM_STATES) press(this.states[state], state === stage.state);
    for (const direction of DIRECTIONS) press(this.directions[direction], direction === stage.direction);
    press(this.variantToggle, this.variant);
    const isModified = this.workshop.isModified(species);
    this.modified.hidden = !isModified;
    this.resetButton.disabled = !isModified;
    this.json.value = formatSpecies(this.workshop.block(species));
  }

  private describe({ sheet }: PlacedSprite): void {
    setText(this.file, sheet.isAnimal ? `${sheet.path} · ${sheet.image.width}×${sheet.image.height} px · ${plural(sheet.frameCount, 'image')} de ${sheet.frameWidth}×${sheet.frameHeight}` : `${sheet.path} · ${sheet.isMissing ? 'introuvable' : 'en route'}`);
  }

  // ── Réglages ───────────────────────────────────────────────────────────────

  private change(changes: Parameters<SpeciesWorkshop['change']>[1]): void {
    if (this.species) this.workshop.change(this.species, changes);
  }

  private reset(): void {
    if (!this.species) return;
    this.workshop.reset(this.species);
    this.choose(this.speciesId);
  }

  private async copy(): Promise<void> {
    const { species, json } = this;
    if (!species) return;
    try {
      await navigator.clipboard.writeText(json.value);
    } catch {
      // Presse-papiers refusé (page servie en http sur le réseau local, par exemple) : copie à l'ancienne.
      this.jsonDetails.open = true;
      json.select();
      if (!document.execCommand('copy')) {
        this.game.toast('Copie bloquée par le navigateur : le bloc est sélectionné, faites Ctrl+C.', 'warning');
        return;
      }
    }
    this.workshop.markCopied(species);
    this.game.toast(`Bloc « ${species.id} » copié : collez-le à la place de l’ancien dans creatures.json.`);
  }

  // ── Ranch et fichiers ──────────────────────────────────────────────────────

  private adopt(variant: boolean): void {
    const record = this.speciesId === null ? null : this.game.adopt(this.speciesId, variant);
    if (record) this.game.locate(record.uid);
  }

  private async reload(): Promise<void> {
    this.reloadButton.disabled = true;
    setText(this.reloadButton, 'Relecture des fichiers…');
    await this.reloadAssets();
    this.reloadButton.disabled = false;
    setText(this.reloadButton, 'Recharger les assets');
    this.renderDiagnostics();
    if (this.hasErrors) {
      this.diagnostics.open = true;
      this.scroll.scrollTop = 0;
    }
  }

  private setZones(showZones: boolean): void {
    this.showZones = showZones;
    this.publishView();
  }

  private publishView(): void {
    this.game.view.inspector = this.isOpen ? { speciesId: this.speciesId, showZones: this.showZones } : null;
  }

  private get hasErrors(): boolean {
    return this.game.diagnostics.list.some(({ severity }) => severity === 'error');
  }

  private renderDiagnostics(): void {
    this.areDiagnosticsStale = false;
    const { list } = this.game.diagnostics;
    const signature = JSON.stringify(list);
    if (signature === this.shownDiagnostics) return;
    this.shownDiagnostics = signature;
    setText(this.diagnosticsTitle, list.length === 0 ? 'Fichiers : tout est en ordre' : `Fichiers : ${plural(list.length, 'remarque')}`);
    // Un fichier manquant ou illisible mérite d'être vu sans avoir à déplier la liste.
    this.diagnostics.open = this.hasErrors;
    this.diagnosticsList.replaceChildren(
      ...list.map(({ severity, source, message }) => h('li', { class: `diagnostic diagnostic--${severity}` }, h('code', {}, source), ` ${message}`)),
    );
  }
}

function choices<Id extends string>(ids: readonly Id[], labels: Record<Id, string>, onChoose: (id: Id) => void): Record<Id, HTMLButtonElement> {
  return Object.fromEntries(ids.map((id) => [id, button(labels[id], () => onChoose(id), 'choice')])) as Record<Id, HTMLButtonElement>;
}

function press(element: HTMLElement, isPressed: boolean): void {
  element.setAttribute('aria-pressed', String(isPressed));
}
