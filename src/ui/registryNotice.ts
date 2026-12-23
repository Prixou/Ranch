import { button, h } from './dom';

/** Avertissement durable : un registre JSON est illisible, avec l'endroit exact de l'erreur. */
export class RegistryNotice {
  private readonly list = h('ul', {});
  readonly element: HTMLElement;

  constructor(onRetry: () => void) {
    this.element = h(
      'section',
      { class: 'notice frame', hidden: true, attrs: { role: 'alert' } },
      h('h2', {}, 'Un registre est illisible'),
      this.list,
      h('p', {}, 'La partie est en sécurité. Corrigez le fichier, puis relisez-le.'),
      h('div', { class: 'notice__actions' }, button('Fermer', () => this.show([])), button('Recharger les assets', onRetry, 'button button--primary')),
    );
  }

  show(failures: readonly string[]): void {
    this.element.hidden = failures.length === 0;
    this.list.replaceChildren(...failures.map((failure) => h('li', {}, failure)));
  }
}
