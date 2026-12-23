import { button, h } from './dom';

interface NoticeOptions {
  title: string;
  advice: string;
  actionLabel: string;
  onAction: () => void;
}

/** Avertissement durable, affiché dans la colonne de gauche jusqu'à ce qu'on le ferme. */
export class Notice {
  private readonly details = h('ul', {});
  readonly element: HTMLElement;

  constructor({ title, advice, actionLabel, onAction }: NoticeOptions) {
    this.element = h(
      'section',
      { class: 'notice frame', hidden: true, attrs: { role: 'alert' } },
      h('h2', {}, title),
      this.details,
      h('p', {}, advice),
      h('div', { class: 'notice__actions' }, button('Fermer', () => this.hide()), button(actionLabel, onAction, 'button button--primary')),
    );
  }

  show(details: readonly string[] = []): void {
    this.details.replaceChildren(...details.map((detail) => h('li', {}, detail)));
    this.details.hidden = details.length === 0;
    this.element.hidden = false;
  }

  hide(): void {
    this.element.hidden = true;
  }
}
