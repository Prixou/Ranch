import { parseSaveFile, type SaveFile } from './saveFile';

const KEY = 'ranch-creatures.save';
const BROKEN_KEY = 'ranch-creatures.save.illisible';

/** Sauvegarde dans le navigateur. Un stockage plein ou désactivé n'empêche jamais de jouer. */
export class SaveStorage {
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
