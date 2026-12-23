import type { AssetLoader } from '../assets/loader';
import type { GameContent } from '../core/types';
import type { Diagnostics } from './diagnostics';
import { ITEMS_FILE, readItemCatalog } from './items';
import { RANCH_FILE, readRanchConfig } from './ranch';
import { CREATURES_FILE, readSpeciesRegistry, requireSpeciesList } from './species';
import { suggestion } from './suggest';

export interface ContentResult {
  content: GameContent;
  /** Registres illisibles (absents ou mal formés), avec l'explication à montrer au joueur. */
  failures: string[];
}

/** Charge et valide les trois registres. Un fichier illisible est remplacé par des valeurs neutres. */
export async function loadContent(loader: AssetLoader, diagnostics: Diagnostics): Promise<ContentResult> {
  const failures: string[] = [];
  diagnostics.forget('data/');

  const read = async (path: string, check: (json: unknown) => void = () => {}): Promise<unknown> => {
    try {
      const json = await loader.json(path);
      check(json);
      return json;
    } catch (error) {
      const reason = error instanceof Error ? error.message : String(error);
      diagnostics.error(path, reason);
      failures.push(`${path} : ${reason}`);
      return undefined;
    }
  };

  const [creatures, items, ranch] = await Promise.all([read(CREATURES_FILE, requireSpeciesList), read(ITEMS_FILE), read(RANCH_FILE)]);
  const content: GameContent = {
    species: readSpeciesRegistry(creatures, diagnostics),
    items: readItemCatalog(items, diagnostics),
    ranch: readRanchConfig(ranch, diagnostics),
  };
  // Avec un registre entier en moins, chaque identifiant semblerait inconnu.
  if (failures.length === 0) checkReferences(content, diagnostics);
  return { content, failures };
}

/** Signale les identifiants cités d'un fichier à l'autre qui n'existent pas. */
function checkReferences({ species, items, ranch }: GameContent, diagnostics: Diagnostics): void {
  const foods = items.foods.map(({ id }) => id);
  for (const { id, favoriteFood } of species.values()) {
    if (favoriteFood === null || foods.includes(favoriteFood)) continue;
    diagnostics.warn(CREATURES_FILE, `${id} : « favoriteFood » cite « ${favoriteFood} », absent des « foods » de items.json${suggestion(favoriteFood, foods)}`);
  }
  for (const id of ranch.starters) {
    if (!species.has(id)) diagnostics.warn(RANCH_FILE, `starters : aucune espèce « ${id} » dans creatures.json${suggestion(id, species.keys())}`);
  }
}
