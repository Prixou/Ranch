import { createUid } from '../core/math';
import { parseSaveFile, type SaveFile } from './saveFile';

const KEY = 'ranch-creatures.save';
const BROKEN_KEY = 'ranch-creatures.save.illisible';
/** Retient quel onglet a ouvert la partie en dernier. */
const TAB_KEY = 'ranch-creatures.onglet';

/** Sauvegarde dans le navigateur. Un stockage plein ou désactivé n'empêche jamais de jouer. */
export class SaveStorage {
  private readonly tab = createUid('onglet');

  constructor() {
    this.store(TAB_KEY, this.tab);
  }

  /** Vrai si la partie a été rouverte depuis dans un autre onglet, seul autorisé à enregistrer. */
  get isOutdated(): boolean {
    try {
      return (localStorage.getItem(TAB_KEY) ?? this.tab) !== this.tab;
    } catch {
      return false;
    }
  }

  /** Relit la dernière partie ; `null` s'il n'y en a pas ou si elle est illisible (une copie est gardée). */
  read(): SaveFile | null {
    let text: string | null = null;
    try {
      text = localStorage.getItem(KEY);
      return text === null ? null : parseSaveFile(text);
    } catch (error) {
      console.warn('Sauvegarde du navigateur illisible, une nouvelle partie commence', error);
      if (text !== null) this.store(BROKEN_KEY, text);
      return null;
    }
  }

  /** Renvoie `false` si le navigateur refuse d'enregistrer. */
  write(save: SaveFile): boolean {
    return this.store(KEY, JSON.stringify(save));
  }

  private store(key: string, value: string): boolean {
    try {
      localStorage.setItem(key, value);
      return true;
    } catch {
      return false;
    }
  }
}
