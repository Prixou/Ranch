import type { Game, SavingStatus } from '../game';
import { confirmDialog, downloadBlob, fileStamp } from './dialogs';
import { button, h, longDate, plural, setText } from './dom';

const STATUS_TEXT: Record<SavingStatus, string> = {
  automatic: 'La partie s’enregistre toute seule dans ce navigateur.',
  refused: 'Ce navigateur refuse d’enregistrer la partie : exportez-la avant de fermer la page.',
  elsewhere: 'La partie continue dans un autre onglet : celui-ci n’enregistre plus rien.',
};

/** Menu « Sauvegarde » : export et import d'un fichier .json. */
export class SaveMenu {
  private readonly file = h('input', { type: 'file', accept: '.json,application/json', hidden: true, on: { change: () => void this.import() } });
  private readonly trigger = h('button', { type: 'button', class: 'button', attrs: { 'aria-expanded': 'false', 'aria-controls': 'save-menu' }, on: { click: () => this.toggle() } }, 'Sauvegarde');
  private readonly status = h('p', {});
  private readonly popup = h(
    'div',
    { class: 'popup frame', id: 'save-menu', hidden: true },
    this.status,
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
    setText(this.status, STATUS_TEXT[this.game.saving]);
    this.popup.hidden = !isOpen;
    this.trigger.setAttribute('aria-expanded', String(isOpen));
  }

  export(): void {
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
      const { save, skipped } = await this.game.readSaveFile(file);
      const date = new Date(save.savedAt);
      const savedOn = Number.isNaN(date.getTime()) ? '' : ` du ${longDate(date)} à ${date.toLocaleTimeString('fr-FR', { timeStyle: 'short' })}`;
      const confirmed = await confirmDialog({
        title: 'Importer cette sauvegarde ?',
        details: [
          h('p', {}, `Sauvegarde${savedOn} : ${plural(save.creatures.length, 'créature')}, jour ${save.clock.day}.`),
          skipped > 0 && h('p', {}, `${plural(skipped, 'fiche illisible', 'fiches illisibles')} dans ce fichier : ${skipped > 1 ? 'elles seront ignorées' : 'elle sera ignorée'}.`),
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
