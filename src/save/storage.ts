import { createUid } from '../core/math';
import { parseSaveFile, type SaveFile } from './saveFile';

const KEY = 'ranch-creatures.save';
/** La partie de test a sa propre place : elle ne touche jamais à la vraie. */
const TEST_KEY = 'ranch-creatures.save.test';
/** Présent tant que l'on joue la partie de test. */
const TESTING_KEY = 'ranch-creatures.test';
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
  isTesting = this.load(TESTING_KEY) !== null;
  private readonly tab = createUid('onglet');
  /** Faux si le stockage est plein ou interdit : l'onglet noté est alors un ancien, qui ne prouve rien. */
  private readonly isTabNoted = this.store(TAB_KEY, this.tab);

  /** Vrai si la partie a été rouverte depuis dans un autre onglet, seul autorisé à enregistrer. */
  get isOutdated(): boolean {
    return this.isTabNoted && (this.load(TAB_KEY) ?? this.tab) !== this.tab;
  }

  /** Passe de la vraie partie à celle de test, ou l'inverse ; les deux restent enregistrées. */
  switchTo(isTesting: boolean): void {
    this.isTesting = isTesting;
    if (isTesting) this.store(TESTING_KEY, '1');
    else this.remove(TESTING_KEY);
  }

  private get key(): string {
    return this.isTesting ? TEST_KEY : KEY;
  }

  /** Relit la dernière partie ; `null` s'il n'y en a pas ou si elle est illisible. */
  read(): SaveFile | null {
    const text = this.load(this.key);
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
    this.remove(BROKEN_KEY);
  }

  private setAside(text: string): void {
    this.unreadable = text;
    this.store(BROKEN_KEY, text);
  }

  /** Renvoie `false` si le navigateur refuse d'enregistrer. */
  write(save: SaveFile): boolean {
    return this.store(this.key, JSON.stringify(save));
  }

  private load(key: string): string | null {
    try {
      return localStorage.getItem(key);
    } catch {
      return null;
    }
  }

  private remove(key: string): void {
    try {
      localStorage.removeItem(key);
    } catch {
      // Stockage interdit : il n'y avait rien à effacer.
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
