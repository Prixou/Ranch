import type { AssetLoader } from '../assets/loader';
import type { GameContent } from '../core/types';
import type { Diagnostics } from './diagnostics';
import { ITEMS_FILE, readItemCatalog } from './items';
import { RANCH_FILE, readRanchConfig } from './ranch';
import { CREATURES_FILE, readSpeciesRegistry } from './species';

export interface ContentResult {
  content: GameContent;
  /** Registres illisibles (absents ou mal formés), avec l'explication à montrer au joueur. */
  failures: string[];
}

/** Charge et valide les trois registres. Un fichier illisible est remplacé par des valeurs neutres. */
export async function loadContent(loader: AssetLoader, diagnostics: Diagnostics): Promise<ContentResult> {
  const failures: string[] = [];
  diagnostics.forget('data/');

  const read = async (path: string): Promise<unknown> => {
    try {
      return await loader.json(path);
    } catch (error) {
      const reason = error instanceof Error ? error.message : String(error);
      diagnostics.error(path, reason);
      failures.push(`${path} : ${reason}`);
      return undefined;
    }
  };

  const [creatures, items, ranch] = await Promise.all([read(CREATURES_FILE), read(ITEMS_FILE), read(RANCH_FILE)]);
  return {
    content: {
      species: readSpeciesRegistry(creatures, diagnostics),
      items: readItemCatalog(items, diagnostics),
      ranch: readRanchConfig(ranch, diagnostics),
    },
    failures,
  };
}
