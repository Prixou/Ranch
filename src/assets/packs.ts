/** La version « page » (npm run build:page) réunit le décor en un seul paquet, livré avec le jeu (voir scripts/pack-decor.mjs). */
const HAS_PACK = import.meta.env.MODE === 'page' && !import.meta.env.DEV;

let pack: Promise<Record<string, string>> | null = null;

function openPack(): Promise<Record<string, string>> {
  if (!pack) {
    const opened = fetch(new URL('packs/decor.json', document.baseURI)).then((response) => {
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      return response.json() as Promise<Record<string, string>>;
    });
    pack = opened;
    // Une coupure de réseau ne condamne pas le paquet : il sera redemandé.
    opened.catch(() => (pack = null));
  }
  return pack;
}

/** Un dessin du décor, tiré du paquet ; `null` s'il faut lire son fichier. */
export async function packedImage(path: string): Promise<Blob | null> {
  if (!HAS_PACK) return null;
  const content = (await openPack().catch(() => null))?.[path];
  return content ? new Blob([Uint8Array.from(atob(content), (char) => char.charCodeAt(0))], { type: 'image/png' }) : null;
}
