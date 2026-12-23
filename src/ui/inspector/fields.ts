import { h } from '../dom';

interface SliderOptions {
  /** Nom exact du champ dans creatures.json. */
  name: string;
  help: string;
  min: number;
  max: number;
  step: number;
  onInput: (value: number) => void;
  /** Bouton facultatif à droite du champ. */
  action?: HTMLElement;
}

/** Curseur doublé d'un champ numérique pour une valeur précise ou hors des bornes du curseur. */
export class SliderField {
  private readonly range: HTMLInputElement;
  private readonly number: HTMLInputElement;
  private value = 0;
  readonly element: HTMLElement;

  constructor(options: SliderOptions) {
    const { name, help, min, max, step, action } = options;
    const onInput = (event: Event): void => {
      const value = (event.target as HTMLInputElement).valueAsNumber;
      if (!Number.isFinite(value)) return;
      this.set(value, event.target as HTMLInputElement);
      options.onInput(value);
    };
    this.range = h('input', { type: 'range', min: String(min), max: String(max), step: String(step), attrs: { 'aria-label': name }, on: { input: onInput } });
    this.number = h('input', {
      type: 'number',
      class: 'field',
      step: String(step),
      attrs: { 'aria-label': `${name}, valeur exacte` },
      // En quittant le champ, il montre la valeur en vigueur, même s'il a été vidé ou si elle a été bornée.
      on: { input: onInput, blur: () => (this.number.value = String(this.value)) },
    });
    this.element = h('div', { class: 'setting', title: help }, h('span', { class: 'setting__name' }, name), this.range, this.number, action);
    this.set(min);
  }

  /**
   * Affiche `value` ; `source` désigne le champ en cours de saisie, à ne pas réécrire. La course du curseur
   * s'élargit au besoin mais ne se resserre jamais d'elle-même : il s'emballerait sous la souris.
   */
  set(value: number, source?: HTMLInputElement): void {
    this.value = value;
    this.range.min = String(Math.min(Number(this.range.min), value));
    this.range.max = String(Math.max(Number(this.range.max), value));
    if (source !== this.range) this.range.value = String(value);
    if (source !== this.number && this.number !== document.activeElement) this.number.value = String(value);
  }

  setRange(min: number, max: number, step: number): void {
    Object.assign(this.range, { min: String(min), max: String(max), step: String(step) });
    this.number.step = String(step);
  }
}

/** Nombre facultatif : laissé vide, il est déduit de l'image. */
export class OptionalNumberField {
  private readonly input: HTMLInputElement;
  readonly element: HTMLElement;

  constructor(name: string, onChange: (value: number | null) => void) {
    this.input = h('input', { type: 'number', class: 'field', min: '1', step: '1', placeholder: 'auto' });
    this.input.addEventListener('change', () => {
      const value = Math.round(this.input.valueAsNumber);
      onChange(value >= 1 ? value : null);
    });
    this.element = h('label', { class: 'setting-small' }, name, this.input);
  }

  set(value: number | null): void {
    if (this.input !== document.activeElement) this.input.value = value === null ? '' : String(value);
  }
}

/** Liste de choix ; `labels` associe chaque valeur du JSON à son explication. */
export class SelectField<Value extends string> {
  private readonly select: HTMLSelectElement;
  readonly element: HTMLElement;

  constructor(name: string, labels: Record<Value, string>, onChange: (value: Value) => void) {
    this.select = h('select', { class: 'field' }, ...Object.entries<string>(labels).map(([value, label]) => h('option', { value }, label)));
    this.select.addEventListener('change', () => onChange(this.select.value as Value));
    this.element = h('label', { class: 'setting-small' }, name, this.select);
  }

  set(value: Value): void {
    this.select.value = value;
  }
}
