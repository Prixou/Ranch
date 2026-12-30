import type { AssetLoader } from '../assets/loader';
import type { GameContent } from '../core/types';
import { BIOME_FILES, readBiome } from './biomes';
import type { Diagnostics } from './diagnostics';
import { checkFair, FAIR_FILE, readFair } from './fair';
import { checkHome, HOME_FILE, readHomeDef } from './home';
import { ITEMS_FILE, readItemCatalog } from './items';
import { RANCH_FILE, readRanchConfig } from './ranch';
import { CREATURES_FILE, readSpeciesRegistry, requireSpeciesList } from './species';
import { suggestion } from './suggest';

export interface ContentResult {
  content: GameContent;
  /** Registres illisibles (absents ou mal formés), avec l'explication à montrer au joueur. */
  failures: string[];
}

/** Charge et valide les registres. Un fichier illisible est remplacé par des valeurs neutres. */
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

  const [creatures, items, ranch, fair, home, ...biomes] = await Promise.all([read(CREATURES_FILE, requireSpeciesList), read(ITEMS_FILE), read(RANCH_FILE), read(FAIR_FILE), read(HOME_FILE), ...BIOME_FILES.map((file) => read(file))]);
  const content: GameContent = {
    species: readSpeciesRegistry(creatures, diagnostics),
    items: readItemCatalog(items, diagnostics),
    ranch: readRanchConfig(ranch, diagnostics),
    fair: readFair(fair, diagnostics),
    home: readHomeDef(home, diagnostics),
    biomes: BIOME_FILES.flatMap((file, i) => (biomes[i] === undefined ? [] : [readBiome(biomes[i], file, diagnostics)])),
  };
  // Avec un registre entier en moins, chaque identifiant semblerait inconnu.
  if (failures.length === 0) {
    checkReferences(content, diagnostics);
    checkFair(content.fair, content.items, diagnostics);
    checkHome(content.home, content.items, diagnostics);
  }
  // Une espèce mise de côté reste écrite dans son lieu, mais n'y vit pas encore.
  for (const biome of content.biomes) biome.species = biome.species.filter(({ id }) => !content.species.get(id)?.isShelved);
  return { content, failures };
}

/** Signale les identifiants cités d'un fichier à l'autre qui n'existent pas. */
function checkReferences({ species, items, ranch, biomes }: GameContent, diagnostics: Diagnostics): void {
  const foods = items.foods.map(({ id }) => id);
  for (const { id, favoriteFood } of species.values()) {
    if (favoriteFood === null || foods.includes(favoriteFood)) continue;
    diagnostics.warn(CREATURES_FILE, `${id} : « favoriteFood » cite « ${favoriteFood} », absent des « foods » de items.json${suggestion(favoriteFood, foods)}`);
  }
  biomes.forEach((biome, i) => {
    for (const id of Object.values(biome.scenery.swap)) if (!items.decorations.has(id)) diagnostics.warn(BIOME_FILES[i]!, `scenery : aucune décoration « ${id} » dans items.json${suggestion(id, items.decorations.keys())}`);
    for (const { stand } of [...biome.attractions, ...(biome.champion ? [biome.champion] : [])]) if (stand !== null && !items.decorations.has(stand)) diagnostics.warn(BIOME_FILES[i]!, `attractions : aucune décoration « ${stand} » dans items.json${suggestion(stand, items.decorations.keys())}`);
    for (const id of [...biome.species.map((kind) => kind.id), ...biome.attractions.map(({ host }) => host), ...(biome.champion ? [biome.champion.host] : []), ...(biome.shop ? [biome.shop.host] : []), ...biome.guests]) if (!species.has(id)) diagnostics.warn(BIOME_FILES[i]!, `aucune espèce « ${id} » dans creatures.json${suggestion(id, species.keys())}`);
  });
  if (ranch.firstFriend !== null && !species.has(ranch.firstFriend)) diagnostics.warn(RANCH_FILE, `firstFriend : aucune espèce « ${ranch.firstFriend} » dans creatures.json${suggestion(ranch.firstFriend, species.keys())}`);
  for (const id of ranch.starters) {
    if (!species.has(id)) diagnostics.warn(RANCH_FILE, `starters : aucune espèce « ${id} » dans creatures.json${suggestion(id, species.keys())}`);
  }
}
