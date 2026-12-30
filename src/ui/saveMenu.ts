import type { MinigameId } from '../core/types';
import type { Game, SavingStatus } from '../game';
import { USES_PACKS } from '../assets/remoteSprites';
import { confirmDialog, downloadBlob, fileStamp } from './dialogs';
import { button, h, longDate, setText } from './dom';
import { lessonsLearned } from './discoveries';
import { replaysOf } from './happenings';
import { iconButton, menuIcon } from './iconButton';
import { panelHead } from './panelHead';
import { plural } from '../core/text';
import { STAGE_GAMES, type StageGameId } from '../minigames/catalogue';
import { MINIGAME_INFO } from '../minigames/minigame';
import { openPapiLetter } from './letter';
import { tellStory } from './story';
import { welcome } from './welcome';

const STATUS_TEXT: Record<SavingStatus, string> = {
  automatic: 'La partie s’enregistre toute seule dans ce navigateur.',
  refused: 'Ce navigateur refuse d’enregistrer la partie : exportez-la avant de fermer la page.',
  elsewhere: 'La partie continue dans un autre onglet : celui-ci n’enregistre plus rien.',
};

/** Menu « Réglages » : son, lumière, météo, et la partie elle-même (export, import, test, nouveau départ). */
export class SaveMenu {
  private readonly file = h('input', { type: 'file', accept: '.json,application/json', hidden: true, on: { change: () => void this.import() } });
  private readonly trigger: HTMLButtonElement;
  private readonly sound = h('button', { type: 'button', class: 'switch', title: 'Activer ou couper les sons (M)', on: { click: () => this.game.changeSettings({ muted: !this.game.settings.muted }) } }, 'Son');
  private readonly dayNight = h('button', { type: 'button', class: 'switch', title: 'Teinte dorée ou bleutée selon l’heure (N)', on: { click: () => this.game.changeSettings({ dayNight: !this.game.settings.dayNight }) } }, 'Jour et nuit');
  private readonly status = h('p', {});
  private readonly sandbox = h('button', { type: 'button', class: 'switch', on: { click: () => this.game.changeSettings({ sandbox: !this.game.settings.sandbox }) } }, 'Bac à sable');
  private readonly sandboxHint = h('p', { class: 'popup__hint' });
  private readonly test = h('button', { type: 'button', class: 'switch', on: { click: () => void this.switchTest() } }, 'Partie de test');
  private readonly testHint = h('p', { class: 'popup__hint' });
  private readonly trials = button('Essayer les mini-jeux', () => this.chooseTrial());
  private readonly scenes = button('Revoir une scène', () => this.chooseScene(), 'button button--quiet');
  private readonly pages = button('Relire un tutoriel', () => this.choosePage(), 'button button--quiet');
  private readonly weather = h('button', { type: 'button', class: 'switch', on: { click: () => this.game.changeSettings({ weather: !this.game.settings.weather }) } }, 'Météo et saisons');
  private readonly nextSeason = h('button', { type: 'button', class: 'choice', on: { click: () => this.game.world.sky.skipSeason() } }, 'Autre saison');
  private readonly nextWeather = h('button', { type: 'button', class: 'choice', on: { click: () => this.game.world.sky.skipWeather() } }, 'Autre temps');
  private readonly skyChoices = h('div', { class: 'choices choices--even' }, this.nextSeason, this.nextWeather);
  private readonly weatherHint = h('p', { class: 'popup__hint' });
  private readonly popup: HTMLElement;
  readonly element: HTMLElement;

  constructor(private readonly game: Game, private readonly inspect: () => void, private readonly tryGame: (id: StageGameId) => void) {
    this.popup = h(
      'div',
      { class: 'popup frame', id: 'save-menu', hidden: true },
      panelHead(this.game, 'settings', 'Réglages', () => this.toggle(false)),
      this.sound,
      this.dayNight,
      this.weather,
      this.weatherHint,
      this.skyChoices,
      button('Revoir l’histoire', () => (this.toggle(false), tellStory(this.game)), 'button button--quiet'),
      this.scenes,
      this.pages,
      button('Relire la lettre de papi', () => (this.toggle(false), openPapiLetter(this.game)), 'button button--quiet'),
      h('h3', { class: 'popup__title' }, 'Votre partie'),
      this.status,
      button('Exporter la sauvegarde (.json)', () => void this.export()),
      button('Importer', () => this.file.click()),
      this.trials,
      h('p', { class: 'popup__hint' }, 'Tous sauf Cache-cache, qui se joue dans la forêt. Rien ne compte.'),
      this.test,
      this.testHint,
      this.sandbox,
      this.sandboxHint,
      USES_PACKS && h('p', { class: 'popup__hint' }, 'Sprites animés : PMDCollab (CC BY-NC 4.0). Sprites fixes : PokeAPI. Pokémon © The Pokémon Company.'),
      button('Inspecteur d’assets (F2)', () => (this.toggle(false), this.inspect()), 'button button--quiet'),
      button('Nouvelle partie…', () => void this.startOver(), 'button button--quiet'),
    );
    this.trigger = iconButton(menuIcon(game, 'settings'), 'Réglages', () => this.toggle(), { title: 'Son, lumière et sauvegarde' });
    this.trigger.setAttribute('aria-expanded', 'false');
    this.trigger.setAttribute('aria-controls', 'save-menu');
    this.element = h('div', { class: 'menu__group' }, this.trigger, this.popup, this.file);
    for (const event of ['settingsChanged', 'seasonChanged', 'weatherComing', 'contentReloaded'] as const) game.events.on(event, () => this.showMode());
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
    this.showMode();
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

  /** Tous les mini-jeux, rangés par lieu. */
  private chooseTrial(): void {
    this.toggle(false);
    const left = new Set<StageGameId>(STAGE_GAMES);
    const groups = this.game.content.biomes.map(({ name, games, extras, attractions, champion }) => {
      const played = new Set<MinigameId>([...games, ...[...extras, ...attractions, ...(champion ? [champion] : [])].map(({ game }) => game)]);
      const own = [...left].filter((id) => played.has(id));
      for (const id of own) left.delete(id);
      return { name, own };
    });
    this.choose(
      'Essayer les mini-jeux',
      'Rien ne compte ici : ni pièces, ni médailles, ni bonheur.',
      [...groups, { name: 'Ailleurs', own: [...left] }].map(({ name, own }) => ({ name, own: own.map((id) => ({ title: MINIGAME_INFO[id].title, play: () => this.tryGame(id) })) })),
    );
  }

  /** Les travaux, les souvenirs et les visites, à revoir quand on veut. */
  private chooseScene(): void {
    this.toggle(false);
    this.choose('Revoir une scène', 'Rien ne change dans votre partie.', replaysOf(this.game));
  }

  /** Tout ce que le jeu a déjà expliqué, à relire quand on veut. */
  private choosePage(): void {
    this.toggle(false);
    this.choose('Relire un tutoriel', 'Ce que vous avez déjà découvert. Ceux des mini-jeux sont dans « Comment jouer ? ».', lessonsLearned(this.game));
  }

  private choose(title: string, note: string, groups: ReturnType<typeof replaysOf>): void {
    const dialog = h(
      'dialog',
      { class: 'dialog trials', attrs: { 'aria-labelledby': 'trials-title' } },
      h('h2', { id: 'trials-title' }, title),
      h('p', {}, note),
      ...groups.filter(({ own }) => own.length > 0).map(({ name, own }) => h('section', { class: 'trials__place' }, h('h3', {}, name), h('div', { class: 'trials__games' }, ...own.map((one) => button(one.title, () => (dialog.close(), one.play()), 'button button--small'))))),
      h('div', { class: 'dialog__actions' }, button('Fermer', () => dialog.close(), 'button button--primary')),
    );
    dialog.addEventListener('close', () => dialog.remove());
    document.body.append(dialog);
    dialog.showModal();
  }

  private async switchTest(): Promise<void> {
    const { game } = this;
    this.toggle(false);
    if (game.isTesting) {
      const confirmed = await confirmDialog({
        title: 'Reprendre votre vraie partie ?',
        details: [h('p', {}, 'Vous la retrouvez telle que vous l’aviez laissée. La partie de test est abandonnée.')],
        confirmLabel: 'Reprendre',
      });
      if (!confirmed) return;
      game.leaveTest();
      game.toast('Vous revoilà dans votre vraie partie.');
    } else if (game.startTest()) game.toast('Partie de test : niveau 10 et argent à volonté. Votre vraie partie est à l’abri.');
    else game.toast('Impossible ici : votre vraie partie n’est pas enregistrée.', 'warning');
  }

  private showMode(): void {
    this.showSky();
    this.trials.disabled = this.game.outing !== null;
    this.pages.disabled = lessonsLearned(this.game).every(({ own }) => own.length === 0);
    this.scenes.disabled = this.game.outing !== null || this.game.house !== null;
    const { isTesting } = this.game;
    this.test.setAttribute('aria-pressed', String(isTesting));
    setText(this.testHint, isTesting ? 'Rien de ce que vous faites ici ne touche à votre vraie partie.' : 'Une copie de votre partie, au niveau 10 et avec de l’argent à volonté.');
    const { sandbox, muted, dayNight } = this.game.settings;
    this.sound.setAttribute('aria-pressed', String(!muted));
    this.dayNight.setAttribute('aria-pressed', String(dayNight));
    this.sandbox.setAttribute('aria-pressed', String(sandbox));
    setText(this.sandboxHint, sandbox ? 'Tous les Pokémon s’adoptent librement dans le Pokédex, et tout le reste est offert et ouvert.' : 'Le Pokédex se remplit en explorant. Les dons des familles paient les terrains, et les baies, les décorations.');
  }

  private showSky(): void {
    const { content, settings, world } = this.game;
    const { seasons, weather } = content.ranch;
    const isOffered = seasons.enabled || weather.enabled;
    this.weather.hidden = !isOffered;
    this.weather.setAttribute('aria-pressed', String(settings.weather));
    const { season, dayOfSeason } = world.sky;
    this.weatherHint.hidden = !isOffered;
    setText(this.weatherHint, !settings.weather ? 'Il fait toujours beau, et le ranch garde les mêmes couleurs.' : season ? `${season.name}, jour ${Math.min(dayOfSeason, seasons.days)} sur ${seasons.days}. Au ranch, il fait toujours beau.` : 'Le temps change en promenade. Au ranch, il fait toujours beau.');
    this.skyChoices.hidden = !settings.sandbox || !settings.weather;
    this.nextSeason.hidden = !seasons.enabled;
    this.nextWeather.hidden = !weather.enabled;
  }

  private async startOver(): Promise<void> {
    this.toggle(false);
    const confirmed = await confirmDialog({
      title: 'Commencer une nouvelle partie ?',
      details: [
        h('p', {}, `Vos ${plural(this.game.roster.all.length, 'créature')} et votre Pokédex seront remplacés par un nouveau départ, avec un centre tout neuf.`),
        h('p', {}, 'Pensez à exporter la partie en cours avant, si vous voulez la garder. L’album photo, lui, ne bouge pas.'),
      ],
      confirmLabel: 'Recommencer',
    });
    if (!confirmed) return;
    this.game.startOver();
    tellStory(this.game, () => openPapiLetter(this.game, { isSealed: true, next: () => welcome(this.game) }));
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
