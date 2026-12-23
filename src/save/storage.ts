import { createUid } from '../core/math';
import { parseSaveFile, type SaveFile } from './saveFile';

const KEY = 'ranch-creatures.save';
const BROKEN_KEY = 'ranch-creatures.save.illisible';
/** Retient quel onglet a ouvert la partie en dernier. */
const TAB_KEY = 'ranch-creatures.onglet';

/** Sauvegarde dans le navigateur. Un stockage plein ou désactivé n'empêche jamais de jouer. */
export class SaveStorage {
  /** Texte de la dernière partie si elle s'est révélée illisible ; une copie reste aussi dans le navigateur. */
  unreadable: string | null = null;
  private readonly tab = createUid('onglet');

  constructor() {
    this.store(TAB_KEY, this.tab);
  }

  /** Vrai si la partie a été rouverte depuis dans un autre onglet, seul autorisé à enregistrer. */
  get isOutdated(): boolean {
    return (this.load(TAB_KEY) ?? this.tab) !== this.tab;
  }

  /** Relit la dernière partie ; `null` s'il n'y en a pas ou si elle est illisible. */
  read(): SaveFile | null {
    const text = this.load(KEY);
    if (text === null) return null;
    try {
      return parseSaveFile(text).save;
    } catch (error) {
      console.warn('Sauvegarde du navigateur illisible, une nouvelle partie commence', error);
      this.unreadable = text;
      this.store(BROKEN_KEY, text);
      return null;
    }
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
