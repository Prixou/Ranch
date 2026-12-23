import type { AnimKey, Direction, SpeciesDef, SpriteDef, SpriteMode } from '../../core/types';
import { DEFAULT_ROW_ORDER } from '../../data/sprites';
import { button, h, setText } from '../dom';
import { OptionalNumberField, SelectField, SliderField } from './fields';
import type { Changes } from './workshop';

const MODE_LABELS: Record<SpriteMode, string> = {
  single_png: 'single_png (image fixe)',
  strip: 'strip (une ligne)',
  grid_4dir: 'grid_4dir (4 directions)',
};
const DIRECTION_LABELS: Record<Direction, string> = { down: 'down (face)', left: 'left (gauche)', right: 'right (droite)', up: 'up (dos)' };
/** Champs sans objet dans un mode donné : retirés du JSON au changement de mode. */
const UNUSED_FIELDS: Record<SpriteMode, Changes> = {
  single_png: { frameWidth: null, frameHeight: null, frameCount: null, rowOrder: null },
  strip: { rowOrder: null },
  grid_4dir: {},
};

/** Réglages d'une animation : mode, découpe, fps et ordre des lignes. */
export class AnimationEditor {
  private species: SpeciesDef | null = null;
  private key: AnimKey = 'idle';

  private readonly title = h('h3', {});
  private readonly mode = new SelectField<SpriteMode>('mode', MODE_LABELS, (mode) => {
    this.change({ mode, ...UNUSED_FIELDS[mode], ...(mode === 'grid_4dir' && { rowOrder: this.def?.rowOrder ?? DEFAULT_ROW_ORDER }) });
  });
  private readonly frameWidth = new OptionalNumberField('frameWidth', (frameWidth) => this.change({ frameWidth }));
  private readonly frameHeight = new OptionalNumberField('frameHeight', (frameHeight) => this.change({ frameHeight }));
  private readonly frameCount = new OptionalNumberField('frameCount', (frameCount) => this.change({ frameCount }));
  private readonly dimensions = h('div', { class: 'settings-row' }, this.frameWidth.element, this.frameHeight.element, this.frameCount.element);
  private readonly fps = new SliderField({ name: 'fps', help: 'Images par seconde', min: 0, max: 24, step: 0.5, onInput: (fps) => this.change({ fps }) });
  private readonly rows = [0, 1, 2, 3].map(
    (row) => new SelectField<Direction>(`ligne ${row + 1}`, DIRECTION_LABELS, (direction) => this.changeRow(row, direction)),
  );
  private readonly rowOrder = h(
    'fieldset',
    { class: 'row-order' },
    h('legend', {}, 'rowOrder'),
    h('div', { class: 'settings-row' }, ...this.rows.map((row) => row.element)),
    button('Appliquer à toutes les planches de l’espèce', () => this.shareRowOrder(), 'button button--quiet'),
  );
  readonly element = h('section', { class: 'inspector__section' }, this.title, this.mode.element, this.dimensions, this.fps.element, this.rowOrder);

  constructor(private readonly onChange: (species: SpeciesDef, key: AnimKey, changes: Changes) => void) {}

  show(species: SpeciesDef, key: AnimKey): void {
    this.species = species;
    this.key = key;
    const { def } = this;
    if (!def) return;
    setText(this.title, `Animation « ${key} » · ${def.file}`);
    this.mode.set(def.mode);
    this.frameWidth.set(def.frameWidth);
    this.frameHeight.set(def.frameHeight);
    this.frameCount.set(def.frameCount);
    this.fps.set(def.fps);
    this.rows.forEach((row, i) => row.set(def.rowOrder[i] ?? 'down'));
    // Une image fixe n'a ni cadence, ni lignes, ni découpe… sauf dimensions restées dans le fichier, qu'il faut pouvoir retirer.
    const isStill = def.mode === 'single_png';
    this.dimensions.hidden = isStill && def.frameWidth === null && def.frameHeight === null;
    this.frameCount.element.hidden = this.fps.element.hidden = isStill;
    this.rowOrder.hidden = def.mode !== 'grid_4dir';
  }

  private get def(): SpriteDef | undefined {
    return this.species?.animations[this.key];
  }

  private change(changes: Changes): void {
    if (this.species) this.onChange(this.species, this.key, changes);
  }

  /** Échange deux lignes : chaque direction reste citée une et une seule fois. */
  private changeRow(row: number, direction: Direction): void {
    const { def } = this;
    if (!def) return;
    const order = [...def.rowOrder];
    const previous = order.indexOf(direction);
    [order[row], order[previous]] = [direction, order[row]!];
    this.change({ rowOrder: order });
  }

  private shareRowOrder(): void {
    const { species, def } = this;
    if (!species || !def) return;
    const rowOrder = [...def.rowOrder];
    for (const [key, animation] of Object.entries(species.animations)) {
      if (animation.mode === 'grid_4dir') this.onChange(species, key as AnimKey, { rowOrder });
    }
  }
}
