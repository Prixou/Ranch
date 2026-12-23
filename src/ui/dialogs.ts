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

interface HostDownloads {
  save(file: { filename: string; data: Blob }): Promise<unknown>;
}

/** Dans une page claude.ai, les liens de téléchargement sont bloqués : c'est l'hôte qui enregistre. */
const host = (window as { claude?: { use?: (name: string) => Promise<unknown> } }).claude;
const hostDownloads: Promise<HostDownloads | null> | null = host?.use ? (host.use('downloads') as Promise<HostDownloads | null>).catch(() => null) : null;

/** Propose un fichier au téléchargement. Répond `false` s'il a été refusé ou n'a pas pu partir. */
export async function downloadBlob(blob: Blob, fileName: string): Promise<boolean> {
  if (hostDownloads) {
    try {
      const downloads = await hostDownloads;
      if (!downloads) return false;
      await downloads.save({ filename: fileName, data: blob });
      return true;
    } catch {
      return false;
    }
  }
  const url = URL.createObjectURL(blob);
  const link = h('a', { href: url, download: fileName });
  document.body.append(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 30_000);
  return true;
}

/** « 2026-05-04-14h07 » : triable et accepté par tous les systèmes de fichiers. */
export function fileStamp(date = new Date()): string {
  const two = (value: number): string => String(value).padStart(2, '0');
  return `${date.getFullYear()}-${two(date.getMonth() + 1)}-${two(date.getDate())}-${two(date.getHours())}h${two(date.getMinutes())}`;
}
