const DATABASE = 'ranch-creatures.album';
const STORE = 'photos';
/** Au-delà, le navigateur ne répondra plus : la photo est rendue au joueur autrement. */
const PATIENCE_MS = 6000;
export const CAPTION_MAX_LENGTH = 80;

/** Créature visible sur une photo, telle qu'elle s'appelait ce jour-là. */
export interface PhotoSubject {
  speciesId: string;
  nickname: string;
  variant: boolean;
}

export interface Photo {
  id: string;
  /** Date réelle de la prise de vue, en millisecondes. */
  takenAt: number;
  /** Le ranch entier, ou seulement ce que montrait l'écran. */
  isPanorama: boolean;
  image: Blob;
  /** Version réduite, pour les pages de l'album. */
  thumbnail: Blob;
  day: number;
  /** « 18:40 », à l'horloge du ranch. */
  time: string;
  season: string | null;
  weather: string | null;
  /** De la plus proche du centre de l'image à la plus éloignée. */
  subjects: PhotoSubject[];
  caption: string;
  isFavorite: boolean;
}

/**
 * Photos gardées dans le navigateur. Elles vivent dans IndexedDB, à part de la partie : le stockage
 * de la sauvegarde ne contiendrait que deux ou trois images. Toutes les méthodes échouent
 * proprement si le navigateur refuse d'enregistrer.
 */
export class Album {
  private database: Promise<IDBDatabase> | null = null;

  /** Toutes les photos, la plus récente d'abord. */
  async list(): Promise<Photo[]> {
    const photos = await this.run('readonly', (store) => store.getAll() as IDBRequest<Photo[]>);
    return photos.sort((a, b) => b.takenAt - a.takenAt);
  }

  count(): Promise<number> {
    return this.run('readonly', (store) => store.count());
  }

  async add(photo: Photo): Promise<void> {
    await this.run('readwrite', (store) => store.add(photo));
  }

  async remove(id: string): Promise<void> {
    await this.run('readwrite', (store) => store.delete(id));
  }

  /** Enregistre la légende et le cœur. */
  async update(photo: Photo): Promise<void> {
    await this.run('readwrite', (store) => store.put(photo));
  }

  /** Mène une opération jusqu'à ce qu'elle soit réellement écrite. */
  private async run<Result>(mode: IDBTransactionMode, operate: (store: IDBObjectStore) => IDBRequest<Result>): Promise<Result> {
    const work = this.open().then(
      (database) =>
        new Promise<Result>((resolve, reject) => {
          const transaction = database.transaction(STORE, mode);
          const request = operate(transaction.objectStore(STORE));
          transaction.oncomplete = () => resolve(request.result);
          transaction.onabort = () => reject(transaction.error ?? new Error('Écriture interrompue'));
        }),
    );
    let timer = 0;
    const patience = new Promise<never>((_, reject) => (timer = window.setTimeout(() => reject(new Error('Le stockage ne répond pas')), PATIENCE_MS)));
    return Promise.race([work, patience]).finally(() => clearTimeout(timer));
  }

  private open(): Promise<IDBDatabase> {
    this.database ??= new Promise<IDBDatabase>((resolve, reject) => {
      const request = indexedDB.open(DATABASE, 1);
      request.onupgradeneeded = () => request.result.createObjectStore(STORE, { keyPath: 'id' });
      request.onerror = () => reject(request.error ?? new Error('Stockage indisponible'));
      request.onsuccess = () => {
        const database = request.result;
        const forget = (): void => void (this.database = null);
        // Une version future du jeu, ouverte dans un autre onglet, doit pouvoir faire évoluer l'album.
        database.onversionchange = () => {
          database.close();
          forget();
        };
        database.onclose = forget;
        resolve(database);
      };
    }).catch((error: unknown) => {
      // Un refus passager ne condamne pas l'album : le prochain essai rouvrira la base.
      this.database = null;
      throw error;
    });
    return this.database;
  }
}
