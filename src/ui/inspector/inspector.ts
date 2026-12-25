import { ANIM_KEYS, ANIM_STATES, DIRECTIONS, type AnimKey, type AnimState, type Direction, type SpeciesDef } from '../../core/types';
import type { Game } from '../../game';
import type { PlacedSprite } from '../../render/actorSprite';
import { STAGE_GAMES, type StageGameId } from '../../minigames/catalogue';
import { MINIGAME_INFO } from '../../minigames/minigame';
import { button, h, setText } from '../dom';
import { plural } from '../../core/text';
import { AnimationEditor } from './animationEditor';
import { SelectField, SliderField } from './fields';
import { PreviewStage } from './previewStage';
import { SheetView } from './sheetView';
import { formatSpecies } from './speciesJson';
import { SpeciesWorkshop } from './workshop';

const STATE_LABELS: Record<AnimState, string> = { idle: 'Repos', walk: 'Marche', sleep: 'Sommeil', happy: 'Joie' };
const DIRECTION_NAMES: Record<Direction, string> = { down: 'Face', left: 'Gauche', right: 'Droite', up: 'Dos' };
const FALLBACK_NOTES: Record<AnimState, string> = {
  idle: 'idle.png est introuvable : un damier le remplace.',
  walk: 'Pas d’image de marche : le repos est animé par un petit rebond.',
  sleep: 'Pas d’image de sommeil : le repos est animé par une respiration lente et des Zzz.',
  happy: 'Pas d’image de joie : le repos est animé par des sauts et des cœurs.',
};

/** Hauteur d'une créature au bout du curseur scale, en pixels du ranch : autant qu'une auberge. */
const TALLEST_CREATURE = 192;

/** Inspecteur d'assets (F2) : repères sur le ranch et réglage des sprites en direct. */
export class Inspector {
  private readonly workshop: SpeciesWorkshop;
  private readonly stage: PreviewStage;
  private readonly sheet = new SheetView();
  private speciesId: string | null = null;
  private variant = false;
  private showZones = false;
  private areDiagnosticsStale = true;
  private shownDiagnostics = '';
  /** Hauteur de frame pour laquelle la course des curseurs a été calculée. */
  private fittedHeight = 0;

  private readonly speciesSelect = h('select', { class: 'field', on: { change: () => this.choose(this.speciesSelect.value, true) } });
  private readonly modified = h('span', { class: 'badge' }, 'Modifié');
  private readonly states: Record<AnimState, HTMLButtonElement>;
  private readonly directions: Record<Direction, HTMLButtonElement>;
  private readonly variantToggle = h('button', { type: 'button', class: 'choice', on: { click: () => this.showVariant(!this.variant) } }, '✨ Shiny');
  private readonly file = h('p', { class: 'inspector__file' });
  private readonly note = h('p', { class: 'inspector__note' });
  private readonly sheetFrame = h('div', { class: 'inspector__sheet' }, this.sheet.canvas);

  private readonly scale = new SliderField({ name: 'scale', help: 'Multiplicateur de taille', min: 0.1, max: 4, step: 0.05, onInput: (scale) => this.change({ scale }) });
  private readonly offsetY = new SliderField({
    name: 'offsetY',
    help: 'Pixels vides sous les pieds dans l’image : le dessin descend d’autant',
    min: -32,
    max: 32,
    step: 1,
    onInput: (offsetY) => this.change({ offsetY }),
    action: h('button', { type: 'button', class: 'button button--small', title: 'Mesure les lignes transparentes sous le dessin', on: { click: () => this.measureOffset() } }, 'Auto'),
  });
  private readonly shadowRadius = new SliderField({ name: 'shadowRadius', help: 'Demi-largeur de l’ombre au sol', min: 0, max: 64, step: 1, onInput: (shadowRadius) => this.change({ shadowRadius }) });
  private readonly hitboxRadius = new SliderField({ name: 'hitboxRadius', help: 'Zone cliquable et place occupée', min: 2, max: 64, step: 1, onInput: (hitboxRadius) => this.change({ hitboxRadius }) });
  private readonly facing = new SelectField<'left' | 'right'>('facing', { right: 'right (dessin tourné vers la droite)', left: 'left (dessin tourné vers la gauche)' }, (facing) => this.change({ facing }));
  private readonly animation = new AnimationEditor((species, key, changes) => this.workshop.changeAnimation(species, key, changes));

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
      this.note,
      h('section', { class: 'inspector__section' }, h('h3', {}, 'Gabarit'), this.scale.element, this.offsetY.element, this.shadowRadius.element, this.hitboxRadius.element, this.facing.element),
      this.animation.element,
      this.file,
      this.sheetFrame,
      h('section', { class: 'inspector__section' }, this.jsonDetails, h('div', { class: 'inspector__actions' }, this.resetButton, button('Adopter un exemplaire', () => this.adopt(false)), button('Adopter la variante', () => this.adopt(true)))),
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
    game.events.on('speciesEdited', () => {
      // Une nouvelle découpe change la taille de la créature, donc la course utile des curseurs.
      if (this.species && this.idleHeight(this.species) !== this.fittedHeight) this.fitSliders(this.species);
      this.refreshFields();
    });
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

  /** Animation dont l'image est réellement à l'écran, repli compris : c'est elle que l'on règle. */
  private get shownKey(): AnimKey {
    const { species } = this;
    if (!species) return 'idle';
    const { sheet } = this.game.sprites.animation(species, this.stage.state, this.variant);
    return ANIM_KEYS.find((key) => species.animations[key] === sheet.def) ?? 'idle';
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
    if (this.species) {
      this.stage.show(this.species, this.variant);
      this.fitSliders(this.species);
    }
    this.refreshFields();
    for (const slider of [this.scale, this.offsetY, this.shadowRadius, this.hitboxRadius, this.animation.fps]) slider.settle();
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

  /** Course des curseurs à la mesure de l'image : une planche de 1024 px se règle aussi finement qu'une de 32. */
  private fitSliders(species: SpeciesDef): void {
    const frameHeight = this.idleHeight(species);
    this.fittedHeight = frameHeight;
    const largest = TALLEST_CREATURE / frameHeight;
    const step = roundStep(largest / 80);
    this.scale.setRange(step * 2, Math.ceil(largest / step) * step, step);
    const reach = Math.max(16, Math.round(frameHeight / 2));
    this.offsetY.setRange(-reach, reach, 1);
  }

  private idleHeight(species: SpeciesDef): number {
    return this.game.sprites.animation(species, 'idle', false).sheet.frameHeight;
  }

  private refreshFields(): void {
    const { species, stage } = this;
    this.areDiagnosticsStale = true;
    if (!species) return;
    this.scale.set(species.scale);
    this.offsetY.set(species.offsetY);
    this.shadowRadius.set(species.shadowRadius);
    this.hitboxRadius.set(species.hitboxRadius);
    this.facing.set(species.facing);
    // En grid_4dir chaque direction a sa ligne : le dessin n'est jamais retourné.
    this.facing.element.hidden = Object.values(species.animations).every(({ mode }) => mode === 'grid_4dir');
    this.animation.show(species, this.shownKey);
    for (const state of ANIM_STATES) press(this.states[state], state === stage.state);
    for (const direction of DIRECTIONS) press(this.directions[direction], direction === stage.direction);
    press(this.variantToggle, this.variant);
    const isModified = this.workshop.isModified(species);
    this.modified.hidden = !isModified;
    this.resetButton.disabled = !isModified;
    this.json.value = formatSpecies(this.workshop.block(species));
  }

  private describe({ sheet, fallback }: PlacedSprite): void {
    setText(this.file, sheet.isMissing ? `${sheet.path} · introuvable` : `${sheet.path} · ${sheet.image.width}×${sheet.image.height} px · ${plural(sheet.frameCount, 'frame')} de ${sheet.frameWidth}×${sheet.frameHeight}`);
    this.note.hidden = !fallback;
    if (fallback) setText(this.note, this.variant && !sheet.isMissing ? 'Pas d’image dédiée à cette variante pour cet état : la plus proche est utilisée.' : FALLBACK_NOTES[this.stage.state]);
  }

  // ── Réglages ───────────────────────────────────────────────────────────────

  private change(changes: Record<string, unknown>): void {
    if (this.species) this.workshop.change(this.species, changes);
  }

  private measureOffset(): void {
    if (this.species) this.change({ offsetY: this.game.sprites.animation(this.species, 'idle', false).sheet.bottomMargin });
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

/** Pas de curseur commode le plus proche en dessous : 0.05, 0.02, 0.01, 0.005… */
function roundStep(step: number): number {
  const power = Math.floor(Math.log10(step) + 1e-9);
  const digit = step / 10 ** power;
  return Number(`${digit >= 5 - 1e-9 ? 5 : digit >= 2 - 1e-9 ? 2 : 1}e${power}`);
}

function press(element: HTMLElement, isPressed: boolean): void {
  element.setAttribute('aria-pressed', String(isPressed));
}
