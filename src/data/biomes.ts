import { MAX_LEVEL } from '../centre/reputation';
import { RARITIES, type BiomeDef, type GameContent } from '../core/types';
import type { Diagnostics } from './diagnostics';
import { readRanchConfig } from './ranch';
import { Reader } from './reader';

/** Un fichier par biome, dans l'ordre où ils se débloquent. */
export const BIOME_FILES = ['data/biome_forest.json'] as const;

/** Lit la fiche d'un biome : qui l'habite, et sa carte (« place ») au format de ranch_config.json. */
export function readBiome(json: unknown, file: string, diagnostics: Diagnostics): BiomeDef {
  const root = new Reader(json, file, diagnostics);
  const place = readRanchConfig(root.raw('place'), diagnostics, file);
  const population = root.child('population');
  const min = population.number('min', 8, { min: 1, max: 30, integer: true });
  const max = population.number('max', 12, { min, max: 30, integer: true });
  const biome: BiomeDef = {
    id: root.text('id', file),
    name: root.text('name', 'Lieu inconnu'),
    reputation: root.number('reputation', 1, { min: 1, max: MAX_LEVEL, integer: true }),
    population: { min, max, limit: population.number('limit', 16, { min: max, max: 30, integer: true }) },
    species: root.children('species').map((reader) => ({
      id: reader.text('id', ''),
      rarity: reader.choice('rarity', RARITIES, 'common'),
      isNocturnal: reader.flag('nightOnly', false),
    })),
    // Rien n'y arrive tout seul : ni visiteurs, ni œufs, ni cadeaux.
    place: { ...place, visitors: { ...place.visitors, enabled: false }, eggs: { ...place.eggs, enabled: false }, gifts: { ...place.gifts, enabled: false } },
  };
  root.reportUnknownKeys();
  return biome;
}

/** Contenu tel que le verra le monde d'un biome : sa carte, avec le ciel, les sons et les images communes du ranch. */
export function contentOf(content: GameContent, { place }: BiomeDef): GameContent {
  const { dayNight, emotes, icons, sounds, nicknames } = content.ranch;
  return { ...content, ranch: { ...place, dayNight, emotes, icons, sounds, nicknames } };
}
