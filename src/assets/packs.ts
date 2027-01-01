/** La version « page » (npm run build:page) réunit ses images en paquets, car l'hébergeur limite le nombre de fichiers (voir scripts/pack-images.mjs). */
const HAS_PACKS = import.meta.env.MODE === 'page' && !import.meta.env.DEV;

/** Chaque image, par son chemin dans public/assets/, écrite en base 64. */
type Pack = Record<string, string>;

const packs = new Map<string, Promise<Pack>>();
const urls = new Map<string, string>();

/** Le paquet où voyage une image : le décor en un seul, puis un par tutoriel, et les robes chromatiques par première lettre ; `null` si elle garde son fichier. */
function packOf(path: string): string | null {
  const tutorial = /^ui\/(tuto_[a-z]+)_/.exec(path);
  if (tutorial) return tutorial[1]!;
  const chroma = /^animals\/(?!portraits)([a-z])[a-z]*_chroma\./.exec(path);
  if (chroma) return `chroma_${chroma[1]}`;
  return path.endsWith('.png') ? 'decor' : null;
}

function openPack(name: string): Promise<Pack> {
  const known = packs.get(name);
  if (known) return known;
  const opened = fetch(new URL(`packs/${name}.json`, document.baseURI)).then((response) => {
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    return response.json() as Promise<Pack>;
  });
  packs.set(name, opened);
  // Une coupure de réseau ne condamne pas le paquet : il sera redemandé.
  opened.catch(() => packs.delete(name));
  return opened;
}

/** Une image tirée de son paquet ; `null` s'il faut lire son fichier. */
export async function packedImage(path: string): Promise<Blob | null> {
  const name = HAS_PACKS ? packOf(path) : null;
  const content = name && (await openPack(name).catch(() => null))?.[path];
  return content ? new Blob([Uint8Array.from(atob(content), (char) => char.charCodeAt(0))], { type: path.endsWith('.webp') ? 'image/webp' : 'image/png' }) : null;
}

/** L'adresse d'une image de public/assets/ à montrer telle quelle dans la page. */
export async function pictureUrl(path: string): Promise<string> {
  const known = urls.get(path);
  if (known) return known;
  const image = await packedImage(path);
  if (!image) return new URL(`${import.meta.env.BASE_URL}assets/${path}`, document.baseURI).href;
  const url = URL.createObjectURL(image);
  urls.set(path, url);
  return url;
}
