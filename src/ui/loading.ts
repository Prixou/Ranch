import { h } from './dom';

const overlay = (): HTMLElement | null => document.querySelector('#loading');

export function showProgress(done: number, total: number): void {
  const bar = document.querySelector<HTMLProgressElement>('#loading-bar');
  const text = document.querySelector('#loading-text');
  if (bar) bar.value = total > 0 ? done / total : 1;
  if (text) text.textContent = done < total ? `Installation du décor… ${done} / ${total}` : 'Les créatures arrivent…';
}

export function finishLoading(): void {
  const element = overlay();
  if (!element) return;
  element.classList.add('is-done');
  setTimeout(() => element.remove(), 500);
}

/** Dernier filet : si le jeu ne peut vraiment pas démarrer, on explique pourquoi au lieu d'un écran vide. */
export function showFatalError(error: unknown): void {
  console.error(error);
  overlay()?.replaceChildren(
    h('p', { class: 'loading__title' }, 'Le portail est coincé'),
    h('p', { class: 'loading__text' }, error instanceof Error ? error.message : String(error)),
    h('button', { class: 'button button--primary', type: 'button', on: { click: () => location.reload() } }, 'Réessayer'),
  );
}
