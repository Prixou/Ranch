/**
 * Images des Pokémon. Normalement lues une par une sur GitHub ; la version « page » (npm run build:page),
 * hébergée là où les autres sites sont bloqués, les lit dans des paquets JSON livrés avec le jeu.
 */
export const USES_PACKS = import.meta.env.MODE === 'page';

/** Nombre d'espèces par paquet : doit rester égal à PER dans scripts/pack-sprites.py. */
const SPECIES_PER_PACK = 7;

type Pack = Record<string, string>;
const packs = new Map<string, Promise<Pack>>();

function loadPack(name: string): Promise<Pack> {
  let pending = packs.get(name);
  if (!pending) {
    pending = fetch(new URL(`packs/${name}.json`, document.baseURI)).then((response) => {
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      return response.json() as Promise<Pack>;
    });
    packs.set(name, pending);
    // Une coupure de réseau ne condamne pas le paquet : il sera redemandé.
    pending.catch(() => packs.delete(name));
  }
  return pending;
}

/** « …/sprite/0025/Idle-Anim.png » ou « …/pokemon/shiny/25.png » : le paquet et la clé où trouver l'image. */
function locate(url: string): { pack: string; key: string } | null {
  const animated = /\/sprite\/((\d{4})\/.+)$/.exec(url);
  if (animated) return { pack: `pmd-${Math.floor((Number(animated[2]) - 1) / SPECIES_PER_PACK)}`, key: animated[1]! };
  const still = /\/pokemon\/((shiny\/)?\d+\.png)$/.exec(url);
  return still ? { pack: still[2] ? 'still-shiny' : 'still', key: still[1]! } : null;
}

/** Remplace fetch() pour les images de Pokémon ; répond 404 quand l'image n'existe pas. */
export async function fetchRemoteSprite(url: string): Promise<Response> {
  if (!USES_PACKS) return fetch(url, { mode: 'cors' });
  const place = locate(url);
  const content = place && (await loadPack(place.pack))[place.key];
  if (!content) return new Response(null, { status: 404 });
  if (url.endsWith('.xml')) return new Response(content);
  return new Response(bytesOf(content), { headers: { 'Content-Type': 'image/webp' } });
}

const bytesOf = (content: string): Uint8Array<ArrayBuffer> => Uint8Array.from(atob(content), (char) => char.charCodeAt(0));

/** Décor de public/assets/, que la version « page » réunit en un seul paquet (voir scripts/pack-decor.mjs) ; `null` s'il faut lire son fichier. */
export async function packedImage(path: string): Promise<Blob | null> {
  if (!USES_PACKS || import.meta.env.DEV) return null;
  const content = (await loadPack('decor').catch(() => null))?.[path];
  return content ? new Blob([bytesOf(content)], { type: 'image/png' }) : null;
}

const objectUrls = new Map<string, Promise<string>>();

/** Affiche une image de Pokémon dans une balise <img>. */
export function showRemoteSprite(img: HTMLImageElement, url: string): void {
  if (!USES_PACKS) {
    img.src = url;
    return;
  }
  let pending = objectUrls.get(url);
  if (!pending) {
    pending = fetchRemoteSprite(url).then(async (response) => (response.ok ? URL.createObjectURL(await response.blob()) : ''));
    objectUrls.set(url, pending);
    pending.catch(() => objectUrls.delete(url));
  }
  pending.then((source) => source && (img.src = source)).catch(() => {});
}
