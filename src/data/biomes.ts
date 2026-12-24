import { MAX_LEVEL } from '../centre/reputation';
import { MINIGAMES, RARITIES, type BiomeDef, type BiomeLevel, type GameContent, type Habitat } from '../core/types';
import { expandRanch } from '../world/expansion';
import type { Diagnostics } from './diagnostics';
import { readRanchConfig } from './ranch';
import { Reader } from './reader';

/** Un fichier par biome, dans l'ordre où ils se débloquent. */
export const BIOME_FILES = ['data/biome_forest.json'] as const;

/** Lit la fiche d'un biome : qui l'habite, et sa carte (« place ») au format de ranch_config.json. */
export function readBiome(json: unknown, file: string, diagnostics: Diagnostics): BiomeDef {
  const root = new Reader(json, file, diagnostics);
  const place = readRanchConfig(root.raw('place'), diagnostics, file);
  const levels = root.children('levels').map(readLevel);
  if (levels.length === 0) levels.push(readLevel(root));
  if (levels.length > place.expansions.length + 1) root.warn('il manque un agrandissement de la carte (place.expansions) pour chaque niveau après le premier');
  const level = (reader: Reader): number => reader.number('level', 1, { min: 1, max: levels.length, integer: true });
  const biome: BiomeDef = {
    id: root.text('id', file),
    name: root.text('name', 'Lieu inconnu'),
    levels,
    species: root.children('species').map((reader) => ({
      id: reader.text('id', ''),
      rarity: reader.choice('rarity', RARITIES, 'common'),
      isNocturnal: reader.flag('nightOnly', false),
      level: level(reader),
    })),
    attractions: root.children('attractions').map((reader) => ({
      game: reader.choice('game', MINIGAMES, 'vine'),
      host: reader.text('host', ''),
      level: level(reader),
      x: reader.number('x', 0) * place.tileSize,
      y: reader.number('y', 0) * place.tileSize,
    })),
    // Rien n'y arrive tout seul : ni visiteurs, ni œufs, ni cadeaux.
    place: { ...place, visitors: { ...place.visitors, enabled: false }, eggs: { ...place.eggs, enabled: false }, gifts: { ...place.gifts, enabled: false } },
  };
  root.reportUnknownKeys();
  return biome;
}

function readLevel(reader: Reader): BiomeLevel {
  const population = reader.child('population');
  const min = population.number('min', 8, { min: 1, max: 30, integer: true });
  const max = population.number('max', 12, { min, max: 30, integer: true });
  return {
    reputation: reader.number('reputation', 1, { min: 1, max: MAX_LEVEL, integer: true }),
    population: { min, max, limit: population.number('limit', 16, { min: max, max: 30, integer: true }) },
    news: reader.text('news', ''),
  };
}

/** Le lieu à ce niveau : chaque niveau après le premier agrandit la carte et amène du monde. */
export function habitatOf({ id, name, levels, species, attractions, place }: BiomeDef, level: number): Habitat {
  const isThere = (item: { level: number }): boolean => item.level <= level;
  return { id, name, level, population: levels[level - 1]!.population, species: species.filter(isThere), attractions: attractions.filter(isThere), place: expandRanch(place, level - 1) };
}

/** Contenu tel que le verra le monde d'un biome : sa carte, avec le ciel, les sons et les images communes du ranch. */
export function contentOf(content: GameContent, { place }: Habitat): GameContent {
  const { dayNight, emotes, icons, sounds, nicknames } = content.ranch;
  return { ...content, ranch: { ...place, dayNight, emotes, icons, sounds, nicknames } };
}
