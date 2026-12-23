import type { Game, SavingStatus } from '../game';
import { USES_PACKS } from '../assets/remoteSprites';
import { confirmDialog, downloadBlob, fileStamp } from './dialogs';
import { button, h, longDate, setText } from './dom';
import { plural } from '../core/text';
import { tellStory } from './story';
import { beginStory } from './welcome';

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
  private readonly sandbox = h('button', { type: 'button', class: 'choice', on: { click: () => this.game.changeSettings({ sandbox: !this.game.settings.sandbox }) } }, 'Bac à sable');
  private readonly sandboxHint = h('p', { class: 'popup__hint' });
  private readonly popup = h(
    'div',
    { class: 'popup frame', id: 'save-menu', hidden: true },
    this.status,
    button('Exporter la sauvegarde (.json)', () => void this.export()),
    button('Importer', () => this.file.click()),
    this.sandbox,
    this.sandboxHint,
    USES_PACKS && h('p', { class: 'popup__hint' }, 'Sprites animés : PMDCollab (CC BY-NC 4.0). Sprites fixes : PokeAPI. Pokémon © The Pokémon Company.'),
    button('Revoir l’histoire', () => this.replayStory()),
    button('Nouvelle partie…', () => void this.startOver(), 'button button--quiet'),
  );
  readonly element = h('div', { class: 'menu__group' }, this.trigger, this.popup, this.file);

  constructor(private readonly game: Game) {
    game.events.on('settingsChanged', () => this.showMode());
    this.showMode();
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

  async export(): Promise<void> {
    const blob = new Blob([JSON.stringify(this.game.snapshot(), null, 2)], { type: 'application/json' });
    const isSaved = await downloadBlob(blob, `ranch-sauvegarde-${fileStamp()}.json`);
    this.toggle(false);
    if (!isSaved) {
      this.game.toast('La sauvegarde n’a pas été téléchargée.', 'warning');
      return;
    }
    this.game.toast(`Sauvegarde exportée : ${plural(this.game.roster.all.length, 'créature')}.`);
  }

  private showMode(): void {
    const { sandbox } = this.game.settings;
    this.sandbox.setAttribute('aria-pressed', String(sandbox));
    setText(this.sandbox, `Bac à sable : ${sandbox ? 'activé' : 'désactivé'}`);
    setText(this.sandboxHint, sandbox ? 'Tous les Pokémon s’adoptent librement dans le Pokédex, et tout le reste est offert et ouvert.' : 'Le Pokédex se remplit en explorant. Les dons des familles paient les terrains, et les baies, les décorations.');
  }

  private async startOver(): Promise<void> {
    this.toggle(false);
    const confirmed = await confirmDialog({
      title: 'Commencer une nouvelle partie ?',
      details: [
        h('p', {}, `Vos ${plural(this.game.roster.all.length, 'créature')} et votre Pokédex seront remplacés par un nouveau départ, avec un centre tout neuf.`),
        h('p', {}, 'Pensez à exporter la partie en cours avant, si vous voulez la garder.'),
      ],
      confirmLabel: 'Recommencer',
    });
    if (!confirmed) return;
    this.game.startOver();
    await beginStory(this.game);
  }

  private replayStory(): void {
    this.toggle(false);
    void tellStory(this.game);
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
