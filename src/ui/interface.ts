import type { Game } from '../game';
import type { InputController } from '../input/controller';
import { CreaturePanel } from './creatures/panel';
import { ProfileCard } from './creatures/profile';
import { confirmDialog } from './dialogs';
import { h } from './dom';
import { provideHeartImage } from './hearts';
import { Inspector } from './inspector/inspector';
import { MenuBar } from './menuBar';
import { Nameplate } from './nameplate';
import { NameTag } from './nameTag';
import { PhotoBooth } from './photo';
import { RegistryNotice } from './registryNotice';
import { SaveMenu } from './saveMenu';
import { bindShortcuts } from './shortcuts';
import { Toasts } from './toasts';
import { Toolbar } from './toolbar';
import { ZoomControls } from './zoomControls';

interface Part {
  update(dt: number): void;
}

/** Assemble tout ce qui est posé par-dessus le ranch. */
export class Interface {
  private readonly parts: readonly Part[];

  constructor(game: Game, input: InputController, root: HTMLElement) {
    const notice = new RegistryNotice(() => void reload());
    const reload = async (): Promise<void> => {
      const failures = await game.reloadAssets();
      notice.show(failures);
      if (failures.length === 0) game.toast('Fichiers relus, la partie continue.');
      // L'inspecteur recouvre l'avertissement durable : l'erreur passe alors par un message.
      else if (inspector.isOpen) for (const failure of failures) game.toast(failure, 'warning');
    };

    const nameplate = new Nameplate(game);
    const profile = new ProfileCard(game);
    const creatures = new CreaturePanel(game, input);
    const inspector = new Inspector(game, reload);
    const saveMenu = new SaveMenu(game);
    const menu = new MenuBar(game, creatures, inspector, saveMenu);
    const toolbar = new Toolbar(game, input, new PhotoBooth(game, root));
    const zoom = new ZoomControls(game);
    const nameTag = new NameTag(game, input);

    root.append(
      nameTag.element,
      h('div', { class: 'column column--left' }, nameplate.element, notice.element, profile.element),
      inspector.element,
      h('div', { class: 'column column--right' }, menu.element, creatures.element, zoom.element),
      toolbar.element,
      new Toasts(game).element,
    );
    this.parts = [nameplate, nameTag, menu, profile, creatures, inspector, zoom];

    bindShortcuts({ game, input, toolbar, menu, saveMenu, creatures, inspector, zoom });
    // Les navigateurs n'autorisent le son qu'à partir du premier geste du joueur.
    for (const gesture of ['pointerdown', 'pointerup', 'keydown'] as const) window.addEventListener(gesture, () => game.audio.unlock(), { capture: true });

    provideHeartImage(game, root);
    game.events.on('contentReloaded', () => provideHeartImage(game, root));
    game.events.on('inspectorToggled', ({ open }) => root.classList.toggle('is-inspecting', open));
    game.events.on('openedElsewhere', () => void offerToResume());

    notice.show(game.startupFailures);
    if (game.isFirstVisit) game.toast('Bienvenue ! Un clic caresse une créature, un glisser la soulève.', 'rare');
  }

  update(dt: number): void {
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
