import { parseJson } from '../data/json';

export interface LoadedImage {
  path: string;
  bitmap: ImageBitmap;
  width: number;
  height: number;
  blob: Blob;
}

const REQUEST_TIMEOUT_MS = 20_000;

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

  /** Oublie tout ce qui a été chargé pour relire les fichiers modifiés. */
  refresh(): void {
    this.cacheMode = 'reload';
    this.images = new Map();
    this.problems.clear();
  }

  image(path: string): Promise<LoadedImage | null> {
    let pending = this.images.get(path);
    if (!pending) {
      pending = this.loadImage(path);
      this.images.set(path, pending);
    }
    return pending;
  }

  async json(path: string): Promise<unknown> {
    const response = await this.request(path);
    if (!response) throw new Error(this.problemWith(path));
    return parseJson(await response.text());
  }

  async bytes(path: string): Promise<ArrayBuffer | null> {
    const response = await this.request(path);
    return response ? response.arrayBuffer() : null;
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
    const response = await this.request(path);
    if (!response) return null;
    try {
      const blob = await response.blob();
      const bitmap = await createImageBitmap(blob);
      return { path, bitmap, width: bitmap.width, height: bitmap.height, blob };
    } catch {
      this.problems.set(path, 'image illisible (fichier abîmé ou qui n’est pas un vrai PNG)');
      return null;
    }
  }

  private async request(path: string): Promise<Response | null> {
    try {
      const response = await fetch(this.urlOf(path), { cache: this.cacheMode, signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS) });
      // Certains hébergeurs répondent la page d'accueil (code 200) à la place d'un fichier absent.
      const isFallbackPage = response.headers.get('content-type')?.includes('text/html') ?? false;
      if (response.ok && !isFallbackPage) return response;
      this.problems.set(path, response.ok || response.status === 404 ? 'fichier introuvable' : `erreur ${response.status} du serveur`);
    } catch {
      this.problems.set(path, 'téléchargement impossible (serveur arrêté ?)');
    }
    return null;
  }
}
