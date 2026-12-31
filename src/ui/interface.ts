import type { Game } from '../game';
import type { InputController } from '../input/controller';
import { AlbumWindow } from './album/album';
import { openMailbox } from './centre/mail';
import { CentrePanel } from './centre/panel';
import { CreaturePanel } from './creatures/panel';
import { ProfileCard } from './creatures/profile';
import { confirmDialog, downloadBlob, fileStamp } from './dialogs';
import { h } from './dom';
import { Discoveries } from './discoveries';
import { Editor } from './editor';
import { FocusKeeper } from './focusKeeper';
import { Happenings } from './happenings';
import { provideHeartImage } from './hearts';
import { HouseBar } from './houseBar';
import { Rewards } from './rewards';
import { Inspector } from './inspector/inspector';
import { MenuBar } from './menuBar';
import { Nameplate } from './nameplate';
import { NameTag } from './nameTag';
import { Notebook } from './notebook';
import { Notice } from './notice';
import { OutingBar } from './outingBar';
import { PhotoBooth } from './photo';
import { Playground } from './playground';
import { keepProfileClear } from './profileFraming';
import { RenownBadge } from './renown';
import { SaveMenu } from './saveMenu';
import { bindShortcuts } from './shortcuts';
import { SlipTray } from './slip';
import { openStall } from './stall';
import { openToss } from './toss';
import { Toasts } from './toasts';
import { Toolbar } from './toolbar';
import { VisitorList } from './visitorList';
import { openPapiLetter } from './letter';
import { LevelUp } from './levelUp';
import { tellStory } from './story';
import { welcome } from './welcome';
import { offerWorks } from './works';
import { ZoomControls } from './zoomControls';

interface Part {
  update(dt: number): void;
}

/** Un peu d'air entre l'interface et le bord de la carte, en pixels d'écran. */
const AIR = 16;

/** Assemble tout ce qui est posé par-dessus le ranch. */
export class Interface {
  private readonly parts: readonly Part[];
  /** Répartition de la place, à appeler à chaque image : hud.css s'appuie sur ces classes. */
  private readonly arrange: () => void;

  constructor(game: Game, input: InputController, root: HTMLElement) {
    const registryNotice = new Notice({
      title: 'Un registre est illisible',
      advice: 'La partie est en sécurité. Corrigez le fichier, puis relisez-le.',
      actionLabel: 'Recharger les assets',
      onAction: () => void reload(),
    });
    const showFailures = (failures: readonly string[]): void => (failures.length > 0 ? registryNotice.show(failures) : registryNotice.hide());
    const readAgain = async (): Promise<void> => {
      const failures = await game.reloadAssets().catch((error: unknown) => [`Relecture interrompue : ${error instanceof Error ? error.message : String(error)}`]);
      showFailures(failures);
      if (failures.length === 0) game.toast('Fichiers relus, la partie continue.');
      // L'inspecteur recouvre l'avertissement durable : l'erreur passe alors par un message.
      else if (inspector.isOpen) for (const failure of failures) game.toast(failure, 'warning');
    };
    // Une demande faite pendant une relecture attend son tour : les fichiers les plus récents l'emportent toujours.
    let lastReload = Promise.resolve();
    const reload = (): Promise<void> => (lastReload = lastReload.then(readAgain));

    const nameplate = new Nameplate(game);
    const renown = new RenownBadge(game);
    const rewards = new Rewards(game, renown, nameplate);
    const levelUp = new LevelUp(game, renown);
    const happenings = new Happenings(game, renown);
    const discoveries = new Discoveries(game, renown);
    const visitors = new VisitorList(game);
    const profile = new ProfileCard(game);
    const creatures = new CreaturePanel(game, input);
    const centre = new CentrePanel(game);
    const outingBar = new OutingBar(game);
    const houseBar = new HouseBar(game);
    const playground = new Playground(game);
    const inspector = new Inspector(game, reload, (id) => playground.try(id));
    const saveMenu = new SaveMenu(game, () => inspector.toggle(), (id) => playground.try(id));
    const savingNotice = new Notice({
      title: 'Partie non enregistrée',
      advice: 'Ce navigateur refuse d’enregistrer : son stockage est plein ou interdit. Exportez la sauvegarde avant de fermer la page.',
      actionLabel: 'Exporter',
      onAction: () => saveMenu.export(),
    });
    const lostNotice = new Notice({
      title: 'Ancienne partie illisible',
      advice: 'Tout ou partie de l’ancienne sauvegarde est abîmé et n’a pas pu être repris. Une copie intacte est gardée : elle vous sera proposée jusqu’à ce que vous la téléchargiez.',
      actionLabel: 'Télécharger la copie',
      onAction: async () => {
        const isSaved = await downloadBlob(new Blob([game.unreadableSave ?? ''], { type: 'application/json' }), `la-clairiere-sauvegarde-illisible-${fileStamp()}.json`);
        // La copie n'est oubliée qu'une fois réellement récupérée.
        if (isSaved) game.forgetUnreadableSave();
      },
    });
    const album = new AlbumWindow(game, root);
    const notebook = new Notebook(game, root);
    const slips = new SlipTray(game, (id) => notebook.open(id));
    const menu = new MenuBar(game, creatures, centre, saveMenu, album, notebook);
    const toolbar = new Toolbar(game, input, new PhotoBooth(game, root, album));
    const zoom = new ZoomControls(game);
    const editor = new Editor(game);
    const nameTag = new NameTag(game, input);

    root.append(
      nameTag.element,
      slips.element,
      outingBar.element,
      houseBar.element,
      editor.element,
      h('div', { class: 'column column--left' }, renown.element, nameplate.element, registryNotice.element, savingNotice.element, lostNotice.element, visitors.element, profile.element),
      inspector.element,
      h('div', { class: 'column column--right' }, menu.element, creatures.element, centre.element),
      h('div', { class: 'dock' }, new Toasts(game).element, zoom.element, toolbar.element),
    );
    this.parts = [slips, nameplate, renown, rewards, levelUp, discoveries, happenings, visitors, nameTag, menu, profile, creatures, centre, outingBar, houseBar, playground, inspector, toolbar, zoom, new FocusKeeper(root)];
    this.arrange = () => {
      root.classList.toggle('is-inspecting', inspector.isOpen);
      root.classList.toggle('has-profile', profile.isOpen && !inspector.isOpen);
      root.classList.toggle('has-panel', creatures.isOpen || centre.isOpen);
      root.classList.toggle('has-choice', !toolbar.choice.element.hidden);
      root.classList.toggle('is-outing', game.outing !== null);
      root.classList.toggle('is-home', game.house !== null);
      root.classList.toggle('is-editing', game.isEditing);
    };
    new ResizeObserver(() => root.style.setProperty('--toolbar-height', `${toolbar.element.offsetHeight}px`)).observe(toolbar.element);
    keepProfileClear(game, profile.element);
    // Les boutons du haut cachent le toit de l'auberge et, au téléphone, le niveau et les outils cachent le bas du ranch : la vue dépasse la carte d'autant.
    const bars = [menu.element, outingBar.element, houseBar.element];
    const clearEdges = (): void => {
      const { camera, canvas } = game.scene.renderer;
      const density = canvas.height / Math.max(1, canvas.clientHeight);
      const [above, below] = [Math.max(...bars.map((bar) => bar.getBoundingClientRect().bottom)), canvas.clientHeight - renown.element.getBoundingClientRect().top];
      const depth = (covered: number): number => (covered > 0 && covered < canvas.clientHeight / 2 ? (covered + AIR) * density : 0);
      // Boutons rangés le temps d'une partie ou d'une photo : la vue ne saute pas.
      if (above > 0) camera.ceiling = depth(above);
      if (game.scene === game) camera.floor = depth(below);
    };
    for (const part of [...bars, renown.element, root]) new ResizeObserver(clearEdges).observe(part);
    game.events.on('sceneChanged', () => requestAnimationFrame(clearEdges));
    // L'inventaire des décorations, ou une famille qui hésite, recouvre le bas du terrain : la vue peut descendre d'autant.
    const sheets = [editor.sheet, toolbar.choice.element];
    const clearSheet = (): void => {
      root.style.setProperty('--editor-height', `${editor.sheet.offsetHeight}px`);
      const { camera, canvas } = game.scene.renderer;
      const sheet = sheets.find(({ offsetHeight }) => offsetHeight > 0);
      if (sheet || !profile.isOpen) camera.cover(0, sheet ? canvas.height - sheet.getBoundingClientRect().top * (canvas.height / canvas.clientHeight) : 0);
    };
    for (const sheet of sheets) new ResizeObserver(clearSheet).observe(sheet);
    game.events.on('sceneChanged', clearSheet);

    bindShortcuts({ game, input, toolbar, menu, saveMenu, creatures, centre, inspector, zoom, album, notebook });
    // Les navigateurs n'autorisent le son qu'à partir du premier geste du joueur.
    for (const gesture of ['pointerdown', 'pointerup', 'keydown'] as const) window.addEventListener(gesture, () => game.audio.unlock(), { capture: true });

    provideHeartImage(game, root);
    game.events.on('contentReloaded', () => provideHeartImage(game, root));
    game.events.on('savingChanged', () => {
      if (game.saving === 'refused') savingNotice.show();
      else savingNotice.hide();
      if (game.saving === 'elsewhere') void offerToResume();
    });

    showFailures(game.startupFailures);
    if (game.unreadableSave !== null) lostNotice.show();
    game.events.on('computerOpened', () => menu.open(creatures, () => creatures.show('reserve')));
    game.events.on('mailboxOpened', () => openMailbox(game));
    game.events.on('worksOpened', () => void offerWorks(game));
    game.events.on('stallOpened', () => openStall(game));
    game.events.on('tossOpened', () => openToss(game));
    game.events.on('sceneChanged', () => {
      creatures.toggle(false);
      centre.toggle(false);
    });
    game.events.on('sceneChanged', () => game.outing && inspector.isOpen && inspector.toggle());
    const greet = (): void => {
      if (game.isFirstVisit || game.isConverted || game.isNewcomer) welcome(game, () => menu.open(creatures, () => creatures.show('reserve')));
    };
    if (game.settings.knowsStory) greet();
    else tellStory(game, () => openPapiLetter(game, { isSealed: true, next: greet }));
  }

  update(dt: number): void {
    this.arrange();
    for (const part of this.parts) part.update(dt);
  }
}

async function offerToResume(): Promise<void> {
  const resume = await confirmDialog({
    title: 'Le ranch est ouvert dans un autre onglet',
    details: [h('p', {}, 'Cette page n’enregistre plus la partie, pour ne pas effacer ce qui se passe là-bas.')],
    confirmLabel: 'Reprendre ici',
    cancelLabel: 'Rester sans enregistrer',
  });
  if (resume) location.reload();
}
