import { parseJson } from '../data/json';
import { packedImage } from './packs';

export interface LoadedImage {
  path: string;
  bitmap: ImageBitmap;
  width: number;
  height: number;
  blob: Blob;
}

const REQUEST_TIMEOUT_MS = 20_000;
/** Autant que ce qu'un navigateur ouvre vers un même site : au-delà, l'attente en file serait comptée dans le délai. */
const PARALLEL_REQUESTS = 6;

/**
 * Seul point d'accès aux fichiers de public/assets/ : tout passe par fetch(), avec un chemin
 * relatif à la page (donc même origine, sans souci CORS). Un fichier absent ou abîmé donne
 * `null` : c'est à l'appelant de choisir la solution de repli.
 */
export class AssetLoader {
  private readonly root = new URL(`${import.meta.env.BASE_URL}assets/`, document.baseURI);
  private images = new Map<string, Promise<LoadedImage | null>>();
  private readonly problems = new Map<string, string>();
  // Revalide auprès du serveur : une image remplacée sur le disque est toujours prise en compte.
  private cacheMode: RequestCache = 'no-cache';
  private freeSlots = PARALLEL_REQUESTS;
  private readonly waiting: (() => void)[] = [];

  /** Oublie tout ce qui a été chargé pour relire les fichiers modifiés. */
  refresh(): void {
    this.cacheMode = 'reload';
    this.images = new Map();
    this.problems.clear();
  }

  image(path: string): Promise<LoadedImage | null> {
    const known = this.images.get(path);
    if (known) return known;
    const { images } = this;
    const pending = this.loadImage(path);
    images.set(path, pending);
    // Un échec ne se retient pas : la prochaine demande aura peut-être plus de chance.
    void pending.then((image) => { if (!image) images.delete(path); });
    return pending;
  }

  async json(path: string): Promise<unknown> {
    const text = await this.download(path, (response) => response.text());
    if (text === null) throw new Error(this.problemWith(path));
    return parseJson(text);
  }

  bytes(path: string): Promise<ArrayBuffer | null> {
    return this.download(path, (response) => response.arrayBuffer());
  }

  problemWith(path: string): string {
    return this.problems.get(path) ?? 'fichier introuvable';
  }

  /** Toujours relatif à public/assets/, même si le chemin commence par « / » ou s'écrit avec des « \ ». */
  private urlOf(path: string): URL {
    const relative = path.replaceAll('\\', '/').replace(/^\/+/, '');
    return new URL(`./${encodeURI(relative).replace(/[?#]/g, encodeURIComponent)}`, this.root);
  }

  private async loadImage(path: string): Promise<LoadedImage | null> {
    const blob = (await packedImage(path)) ?? (await this.download(path, (response) => response.blob()));
    if (!blob) return null;
    try {
      const bitmap = await createImageBitmap(blob);
      return { path, bitmap, width: bitmap.width, height: bitmap.height, blob };
    } catch {
      this.problems.set(path, 'image illisible (fichier abîmé ou qui n’est pas un vrai PNG)');
      return null;
    }
  }

  /** Télécharge un fichier en entier, `read` compris, dès qu'une place se libère ; `null` s'il n'arrive pas. */
  private async download<Content>(path: string, read: (response: Response) => Promise<Content>): Promise<Content | null> {
    if (this.freeSlots > 0) this.freeSlots--;
    else await new Promise<void>((resolve) => this.waiting.push(resolve));
    try {
      const response = await fetch(this.urlOf(path), { cache: this.cacheMode, signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS) });
      // Certains hébergeurs répondent la page d'accueil (code 200) à la place d'un fichier absent.
      const isFallbackPage = response.headers.get('content-type')?.includes('text/html') ?? false;
      if (response.ok && !isFallbackPage) return await read(response);
      this.problems.set(path, response.ok || response.status === 404 ? 'fichier introuvable' : `erreur ${response.status} du serveur`);
      // Le contenu ne sera pas lu : la connexion est rendue tout de suite.
      await response.body?.cancel();
    } catch {
      this.problems.set(path, 'téléchargement impossible (serveur arrêté ?)');
    } finally {
      const next = this.waiting.shift();
      if (next) next();
      else this.freeSlots++;
    }
    return null;
  }
}
