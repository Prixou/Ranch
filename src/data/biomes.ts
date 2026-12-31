import { MAX_LEVEL } from '../centre/reputation';
import { DUELS, MINIGAMES, RARITIES, TRAILS, type BiomeDef, type BiomeLevel, type ChampionDef, type GameContent, type Habitat, type MinigameId, type Point, type RanchConfig, type ResidentDef, type Scenery, type StallDef, type TrailId } from '../core/types';
import { carry, expandRanch } from '../world/expansion';
import type { Diagnostics } from './diagnostics';
import { readRanchConfig } from './ranch';
import { Reader } from './reader';

/** Un fichier par biome, dans l'ordre où ils se débloquent. */
export const BIOME_FILES = ['data/biome_forest.json', 'data/biome_beach.json', 'data/biome_fair.json', 'data/biome_mountain.json', 'data/biome_cave.json', 'data/biome_snow.json', 'data/biome_volcano.json'] as const;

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
      isMarine: reader.flag('marine', false),
      level: level(reader),
    })),
    attractions: root.children('attractions').map((reader) => ({ game: reader.choice('game', MINIGAMES, 'vine'), level: level(reader), ...readStall(reader, place) })),
    champion: root.has('champion') ? readChampion(root.child('champion'), place, level) : null,
    shop: root.has('shop') ? readStall(root.child('shop'), place) : null,
    resident: root.has('resident') ? readResident(root.child('resident'), place) : null,
    guests: root.texts('guests'),
    games: readGames(root),
    extras: root.children('extras').map((reader) => ({ game: reader.choice('game', MINIGAMES, 'ball'), level: level(reader) })),
    scenery: readScenery(root.child('scenery'), place),
    // Rien n'y arrive tout seul : ni visiteurs, ni œufs, ni cadeaux.
    place: { ...place, visitors: { ...place.visitors, enabled: false }, eggs: { ...place.eggs, enabled: false }, gifts: { ...place.gifts, enabled: false } },
  };
  root.reportUnknownKeys();
  return biome;
}

const readStall = (reader: Reader, { tileSize }: RanchConfig): StallDef => ({ host: reader.text('host', ''), stand: reader.optionalText('stand'), x: reader.number('x', 0) * tileSize, y: reader.number('y', 0) * tileSize });

const readResident = (reader: Reader, { tileSize }: RanchConfig): ResidentDef => ({ host: reader.text('host', ''), side: reader.number('side', 30), x: reader.number('x', 0) * tileSize, y: reader.number('y', 0) * tileSize });

const readChampion = (reader: Reader, place: RanchConfig, level: (reader: Reader) => number): ChampionDef => ({ game: reader.choice('game', DUELS, 'harvest'), level: level(reader), title: reader.text('title', 'Champion du lieu'), up: reader.number('up', 0, { min: 0, max: 200 }), ...readStall(reader, place) });

function readGames(root: Reader): MinigameId[] {
  const games = root.texts('games').filter((id): id is MinigameId => MINIGAMES.some((game) => game === id));
  if (games.length < root.texts('games').length) root.warn(`« games » : jeu inconnu (jeux possibles : ${MINIGAMES.join(', ')})`);
  // Là où personne n'est à apprivoiser, il n'y a que des attractions.
  if (games.length > 0 || root.children('species').length === 0) return games;
  root.warn('aucun jeu propre à ce lieu (games)');
  return ['berries'];
}

/** Noms des sentiers de la forêt, repris là où le lieu n'en donne pas. */
const TRAIL_NAMES: Record<TrailId, string> = { wet: 'Le sentier boueux', rocky: 'Le sentier des rochers', wild: 'Le sentier des sous-bois', plain: 'Le grand sentier' };

function readScenery(reader: Reader, { tileFiles, shallows }: RanchConfig): Scenery {
  const [swap, trails] = [reader.child('swap'), reader.child('trails')];
  const dust = reader.texts('dust');
  return {
    swap: Object.fromEntries(swap.keys().map((id) => [id, swap.text(id, id)])),
    refuge: reader.text('refuge', 'la forêt'),
    trails: Object.fromEntries(TRAILS.map((id) => [id, trails.text(id, TRAIL_NAMES[id])])) as Record<TrailId, string>,
    dust: dust.length > 0 ? dust : ['#c9b98a', '#a9cf8a', '#8fbf7a'],
    tileFiles: { ...tileFiles, path: reader.text('track', tileFiles.path) },
    isSeaside: shallows > 0,
  };
}

function readLevel(reader: Reader): BiomeLevel {
  const population = reader.child('population');
  const min = population.number('min', 8, { min: 1, max: 60, integer: true });
  const max = population.number('max', 12, { min, max: 60, integer: true });
  return {
    reputation: reader.number('reputation', 1, { min: 1, max: MAX_LEVEL, integer: true }),
    population: { min, max, limit: population.number('limit', 16, { min: max, max: 60, integer: true }) },
    news: reader.text('news', ''),
  };
}

/** Le lieu à ce niveau : chaque niveau après le premier agrandit la carte et amène du monde. */
export function habitatOf({ id, name, levels, species, attractions, champion, shop, resident, guests, games, extras, scenery, place }: BiomeDef, level: number): Habitat {
  const isThere = (item: { level: number }): boolean => item.level <= level;
  /** Celui qui s'est installé à ce niveau-là suit le terrain quand la carte grandit ensuite. */
  const settled = <Stall extends Point>(stall: Stall, since: number): Stall => ({ ...stall, ...carry({ x: stall.x, y: stall.y }, place.expansions.slice(since - 1, level - 1), place.tileSize) });
  const master = champion && isThere(champion) ? settled(champion, champion.level) : null;
  const land = expandRanch(place, level - 1);
  return { id, name, level, population: levels[level - 1]!.population, species: species.filter(isThere), champion: master, attractions: attractions.filter(isThere).map((attraction) => settled(attraction, attraction.level)), shop: shop && settled(shop, 1), resident: resident && settled(resident, 1), guests, games, extras: extras.filter(isThere).map(({ game }) => game), scenery, place: master?.stand ? { ...land, decor: [...land.decor, { item: master.stand, x: master.x, y: master.y }] } : land };
}

/** Contenu tel que le verra le monde d'un biome : sa carte, avec le ciel, les sons et les images communes du ranch. */
export function contentOf(content: GameContent, { place, attractions, champion, shop, resident }: Habitat): GameContent {
  const { dayNight, emotes, icons, sounds, nicknames } = content.ranch;
  return { ...content, ranch: { ...place, clearings: [...attractions, champion, shop, resident, resident && { x: resident.x + resident.side, y: resident.y }].filter((one) => one !== null), dayNight, emotes, icons, sounds, nicknames } };
}

/** Contenu tel que le verra un mini-jeu : le décor du lieu y joue le rôle de celui de la forêt. */
export function dressed(content: GameContent, { swap }: Scenery): GameContent {
  const { items } = content;
  const decorations = new Map(items.decorations);
  for (const [id, other] of Object.entries(swap)) {
    const def = items.decorations.get(other);
    if (def) decorations.set(id, def);
  }
  return { ...content, items: { ...items, decorations } };
}
