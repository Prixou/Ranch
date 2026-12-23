import { h, type Child } from './dom';

interface ConfirmOptions {
  title: string;
  details: Child[];
  confirmLabel: string;
  cancelLabel?: string;
}

/** Demande de confirmation. Échap et « Annuler » répondent non. */
export function confirmDialog({ title, details, confirmLabel, cancelLabel = 'Annuler' }: ConfirmOptions): Promise<boolean> {
  return new Promise((resolve) => {
    const dialog = h(
      'dialog',
      { class: 'dialog', attrs: { 'aria-labelledby': 'dialog-title' } },
      h('h2', { id: 'dialog-title' }, title),
      h('div', { class: 'dialog__details' }, ...details),
      h(
        'form',
        { method: 'dialog', class: 'dialog__actions' },
        h('button', { class: 'button', value: 'cancel' }, cancelLabel),
        h('button', { class: 'button button--primary', value: 'confirm' }, confirmLabel),
      ),
    );
    dialog.addEventListener('close', () => {
      resolve(dialog.returnValue === 'confirm');
      dialog.remove();
    });
    document.body.append(dialog);
    dialog.showModal();
  });
}

/** Propose un fichier au téléchargement. */
export function downloadBlob(blob: Blob, fileName: string): void {
  const url = URL.createObjectURL(blob);
  const link = h('a', { href: url, download: fileName });
  document.body.append(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 30_000);
}

/** « 2026-05-04-14h07 » : triable et accepté par tous les systèmes de fichiers. */
export function fileStamp(date = new Date()): string {
  const two = (value: number): string => String(value).padStart(2, '0');
  return `${date.getFullYear()}-${two(date.getMonth() + 1)}-${two(date.getDate())}-${two(date.getHours())}h${two(date.getMinutes())}`;
}
