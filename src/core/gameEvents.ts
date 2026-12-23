import type { SoundId } from './types';

export type ToastTone = 'info' | 'warning' | 'rare';

/** Événements diffusés entre la simulation, l'interface et la sauvegarde. */
export interface GameEvents {
  sound: { id: SoundId; pitch: number; volume: number };
  /** Une créature a été ajoutée, déplacée, renommée ou relâchée. */
  rosterChanged: undefined;
  /** L'amitié d'une créature a changé. */
  friendshipChanged: { uid: string };
  selectionChanged: { uid: string | null };
  toolChanged: undefined;
  settingsChanged: undefined;
  /** Les registres et les images viennent d'être relus. */
  contentReloaded: undefined;
  /** L'inspecteur a modifié une espèce en direct. */
  speciesEdited: { speciesId: string };
  inspectorToggled: { open: boolean };
  /** La partie a été rouverte dans un autre onglet : celui-ci ne l'enregistre plus. */
  openedElsewhere: undefined;
  toast: { message: string; tone: ToastTone };
}
