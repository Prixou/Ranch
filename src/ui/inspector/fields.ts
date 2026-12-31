import { h } from '../dom';

interface SliderOptions {
  /** Nom exact du champ dans creatures.json. */
  name: string;
  help: string;
  min: number;
  max: number;
  step: number;
  onInput: (value: number) => void;
}

/** Curseur doublé d'un champ numérique pour une valeur précise ou hors des bornes du curseur. */
export class SliderField {
  private readonly range: HTMLInputElement;
  private readonly number: HTMLInputElement;
  private value = 0;
  readonly element: HTMLElement;

  constructor(private readonly options: SliderOptions) {
    const { name, help, min, max, step } = options;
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
      on: { input: onInput, blur: () => this.settle() },
    });
    this.element = h('div', { class: 'setting', title: help }, h('span', { class: 'setting__name' }, name), this.range, this.number);
    this.set(min);
  }

  /**
   * Affiche `value` ; `source` désigne le champ en cours de saisie, à ne pas réécrire. La course du curseur
   * s'élargit au besoin mais ne se resserre pas ici (voir `settle`) : il s'emballerait sous la souris.
   */
  set(value: number, source?: HTMLInputElement): void {
    this.value = value;
    this.range.min = String(Math.min(Number(this.range.min), value));
    this.range.max = String(Math.max(Number(this.range.max), value));
    if (source !== this.range) this.range.value = String(value);
    if (source !== this.number && this.number !== document.activeElement) this.number.value = String(value);
  }

  /** Une fois la saisie finie : la course redevient la plus fine possible et le champ montre la valeur en vigueur. */
  settle(): void {
    const { options, value } = this;
    this.range.min = String(Math.min(options.min, value));
    this.range.max = String(Math.max(options.max, value));
    this.range.value = this.number.value = String(value);
  }
}
