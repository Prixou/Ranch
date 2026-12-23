import { createUid } from '../core/math';
import { parseSaveFile, type SaveFile } from './saveFile';

const KEY = 'ranch-creatures.save';
const BROKEN_KEY = 'ranch-creatures.save.illisible';
/** Retient quel onglet a ouvert la partie en dernier. */
const TAB_KEY = 'ranch-creatures.onglet';

/** Sauvegarde dans le navigateur. Un stockage plein ou désactivé n'empêche jamais de jouer. */
export class SaveStorage {
  /**
   * Dernière partie qui n'a pas pu être relue, en tout ou en partie. Une copie reste dans le navigateur,
   * proposée à chaque ouverture, tant que le joueur ne l'a pas récupérée.
   */
  unreadable: string | null = this.load(BROKEN_KEY);
  private readonly tab = createUid('onglet');
  /** Faux si le stockage est plein ou interdit : l'onglet noté est alors un ancien, qui ne prouve rien. */
  private readonly isTabNoted = this.store(TAB_KEY, this.tab);

  /** Vrai si la partie a été rouverte depuis dans un autre onglet, seul autorisé à enregistrer. */
  get isOutdated(): boolean {
    return this.isTabNoted && (this.load(TAB_KEY) ?? this.tab) !== this.tab;
  }

  /** Relit la dernière partie ; `null` s'il n'y en a pas ou si elle est illisible. */
  read(): SaveFile | null {
    const text = this.load(KEY);
    if (text === null) return null;
    try {
      const { save, skipped } = parseSaveFile(text);
      if (skipped > 0) this.setAside(text);
      return save;
    } catch (error) {
      console.warn('Sauvegarde du navigateur illisible, une nouvelle partie commence', error);
      this.setAside(text);
      return null;
    }
  }

  /** Le joueur a récupéré la copie de la partie illisible : inutile de la lui proposer encore. */
  forgetUnreadable(): void {
    try {
      localStorage.removeItem(BROKEN_KEY);
    } catch {
      // Stockage interdit : il n'y avait rien à effacer.
    }
  }

  private setAside(text: string): void {
    this.unreadable = text;
    this.store(BROKEN_KEY, text);
  }

  /** Renvoie `false` si le navigateur refuse d'enregistrer. */
  write(save: SaveFile): boolean {
    return this.store(KEY, JSON.stringify(save));
  }

  private load(key: string): string | null {
    try {
      return localStorage.getItem(key);
    } catch {
      return null;
    }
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
