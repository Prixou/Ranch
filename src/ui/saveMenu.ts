import type { Game } from '../game';
import { confirmDialog, downloadBlob, fileStamp } from './dialogs';
import { button, h, plural } from './dom';

/** Menu « Sauvegarde » : export et import d'un fichier .json. */
export class SaveMenu {
  private readonly file = h('input', { type: 'file', accept: '.json,application/json', hidden: true, on: { change: () => void this.import() } });
  private readonly trigger = h('button', { type: 'button', class: 'button', attrs: { 'aria-expanded': 'false', 'aria-controls': 'save-menu' }, on: { click: () => this.toggle() } }, 'Sauvegarde');
  private readonly popup = h(
    'div',
    { class: 'popup frame', id: 'save-menu', hidden: true },
    h('p', {}, 'La partie s’enregistre toute seule dans ce navigateur.'),
    button('Exporter la sauvegarde (.json)', () => this.export()),
    button('Importer', () => this.file.click()),
  );
  readonly element = h('div', { class: 'menu__group' }, this.trigger, this.popup, this.file);

  constructor(private readonly game: Game) {
    document.addEventListener('pointerdown', (event) => {
      if (this.isOpen && !this.element.contains(event.target as Node)) this.toggle(false);
    });
  }

  get isOpen(): boolean {
    return !this.popup.hidden;
  }

  toggle(isOpen = !this.isOpen): void {
    // Refermé au clavier depuis l'intérieur, le menu rend le focus à son bouton.
    if (!isOpen && this.popup.contains(document.activeElement)) this.trigger.focus();
    this.popup.hidden = !isOpen;
    this.trigger.setAttribute('aria-expanded', String(isOpen));
  }

  private export(): void {
    const blob = new Blob([JSON.stringify(this.game.snapshot(), null, 2)], { type: 'application/json' });
    downloadBlob(blob, `ranch-sauvegarde-${fileStamp()}.json`);
    this.toggle(false);
    this.game.toast(`Sauvegarde exportée : ${plural(this.game.roster.all.length, 'créature')}.`);
  }

  private async import(): Promise<void> {
    const [file] = this.file.files ?? [];
    // Vidé pour que choisir deux fois le même fichier déclenche bien l'événement.
    this.file.value = '';
    if (!file) return;
    this.toggle(false);
    try {
      const save = await this.game.readSaveFile(file);
      const date = new Date(save.savedAt);
      const savedOn = Number.isNaN(date.getTime()) ? '' : ` du ${date.toLocaleString('fr-FR', { dateStyle: 'long', timeStyle: 'short' })}`;
      const confirmed = await confirmDialog({
        title: 'Importer cette sauvegarde ?',
        details: [
          h('p', {}, `Sauvegarde${savedOn} : ${plural(save.creatures.length, 'créature')}, jour ${save.clock.day}.`),
          h('p', {}, 'La partie en cours sera remplacée : pensez à l’exporter avant, si vous voulez la garder.'),
        ],
        confirmLabel: 'Importer',
      });
      if (!confirmed) return;
      this.game.importSave(save);
      this.game.toast('Sauvegarde importée. Bon retour au ranch !');
    } catch (error) {
      this.game.toast(`Import impossible : ${error instanceof Error ? error.message : String(error)}.`, 'warning');
    }
  }
}
