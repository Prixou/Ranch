import type { Game } from '../game';
import type { InputController } from '../input/controller';
import type { AlbumWindow } from './album/album';
import type { CentrePanel } from './centre/panel';
import { openMailbox } from './centre/mail';
import { chooseOuting } from './explore';
import type { CreaturePanel } from './creatures/panel';
import type { Inspector } from './inspector/inspector';
import type { MenuBar } from './menuBar';
import type { Notebook } from './notebook';
import type { SaveMenu } from './saveMenu';
import type { Toolbar } from './toolbar';
import type { ZoomControls } from './zoomControls';
import { playFormula } from '../secrets/ranch';

interface Targets {
  game: Game;
  input: InputController;
  toolbar: Toolbar;
  menu: MenuBar;
  saveMenu: SaveMenu;
  creatures: CreaturePanel;
  centre: CentrePanel;
  inspector: Inspector;
  zoom: ZoomControls;
  album: AlbumWindow;
  notebook: Notebook;
}

/** Une très vieille formule. */
const FORMULA = ['ArrowUp', 'ArrowUp', 'ArrowDown', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'ArrowLeft', 'ArrowRight'] as const;

/** Raccourcis clavier. Ils se taisent pendant une saisie ou quand un dialogue est ouvert. */
export function bindShortcuts({ game, input, toolbar, menu, saveMenu, creatures, centre, inspector, zoom, album, notebook }: Targets): void {
  let said = 0;
  const letters: Record<string, () => void> = {
    n: () => menu.toggleDayNight(),
    m: () => menu.toggleSound(),
    c: () => menu.open(creatures),
    t: () => menu.open(centre),
    e: () => chooseOuting(game),
    l: () => game.hasMailbox && openMailbox(game),
    p: () => void album.open(),
    j: () => game.carnet.isStarted && notebook.open(),
    r: () => game.isEditing && input.turnDecor(),
    g: () => game.isEditing && game.changeSettings({ placement: game.settings.placement === 'cells' ? 'free' : 'cells' }),
    '+': () => zoom.zoom(1),
    '-': () => zoom.zoom(-1),
    // Échap referme d'abord le menu, puis range l'outil, puis la fiche.
    Escape: () => {
      if (saveMenu.isOpen) saveMenu.toggle(false);
      else if (game.tool !== 'hand') game.chooseTool('hand');
      else game.select(null);
    },
  };

  window.addEventListener('keydown', (event) => {
    if (event.key === 'F2' && !game.outing) {
      event.preventDefault();
      if (!event.repeat) inspector.toggle();
      return;
    }
    if (event.ctrlKey || event.metaKey || event.altKey || isBusy(event.target)) return;
    if (!event.repeat) said = event.code === FORMULA[said] ? said + 1 : event.code === FORMULA[0] ? (said === 2 ? 2 : 1) : 0;
    if (said === FORMULA.length) {
      said = 0;
      playFormula(game);
    }
    // Sur un curseur de l'inspecteur, les flèches règlent la valeur au lieu de déplacer la vue.
    if (!(isSlider(event.target) && event.code.startsWith('Arrow')) && input.setKey(event.code, true)) {
      event.preventDefault();
      return;
    }
    // En promenade, seuls la vue et le zoom répondent ; en mode Modification, Échap y met fin.
    if (event.repeat || ((game.outing || game.isEditing) && !['+', '-', ...(game.isEditing ? ['Escape', 'r', 'R', 'g', 'G'] : [])].includes(event.key))) return;
    // Repérées par leur position : sur un clavier AZERTY, les chiffres demandent Maj.
    const digit = /^(?:Digit|Numpad)([1-6])$/.exec(event.code)?.[1];
    if (digit) toolbar.activate(Number(digit) - 1);
    else (letters[event.key] ?? letters[event.key.toLowerCase()])?.();
  });
  window.addEventListener('keyup', (event) => void input.setKey(event.code, false));
}

const isSlider = (target: EventTarget | null): boolean => target instanceof HTMLInputElement && target.type === 'range';

/** Vrai pendant la saisie d'un texte ou d'un nombre, le choix dans une liste ou un dialogue. */
function isBusy(target: EventTarget | null): boolean {
  const isTyping = target instanceof Element && target.closest('input:not([type="range"], [type="checkbox"]), select, textarea') !== null;
  return isTyping || document.querySelector('dialog[open]') !== null;
}
