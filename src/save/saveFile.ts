import { clamp, createUid } from '../core/math';
import { newNature } from '../centre/nature';
import { levelOf, MAX_LEVEL } from '../centre/reputation';
import { CHARACTERS, DISCOVERIES, MINIGAMES, QUALITIES } from '../core/types';
import type { Acquaintance, CentreRecord, CreatureRecord, DaysRecord, EggRecord, Fancy, GardenRecord, GiftRecord, MinigameId, Placement, Point, SkyRecord, StayRecord, VisitRecord } from '../core/types';
import { parseJson } from '../data/json';
import { isObject, type JsonObject } from '../data/reader';
import { FORMATIONS, type Formation } from '../world/formation';
import { readCentre, readDecor } from './centreRecord';
import type { BestiaryRecord } from './bestiary';

export const SAVE_FORMAT = 'ranch-creatures';
/**
 * 2 : le ranch est devenu un centre d'adoption. Une partie plus ancienne est convertie à l'ouverture (voir Game.restore).
 * 3 : les autos tamponneuses comptent autrement, leur ancien record est effacé une fois.
 * 4 : le bonheur se gagne bien plus lentement ; celui des animaux déjà au ranch ou chez les voisins repart une fois du bas.
 */
const SAVE_VERSION = 5;
export const NICKNAME_MAX_LENGTH = 24;

export interface Settings {
  dayNight: boolean;
  muted: boolean;
  formation: Formation;
  foodId: string | null;
  toyId: string | null;
  decorId: string | null;
  /** Décorer : poser où l'on veut, ou case par case. */
  placement: Placement;
  /** Bac à sable : le Pokédex est ouvert et l'adoption libre. Sinon, il faut les rencontrer en explorant. */
  sandbox: boolean;
  /** Météo et saisons. */
  weather: boolean;
  /** Mini-jeux dont on a déjà lu l'explication. */
  learnedGames: readonly MinigameId[];
  /** Les mêmes, joués à deux. */
  learnedDuos: readonly MinigameId[];
  /** L'histoire a déjà été racontée. */
  knowsStory: boolean;
  /** Dernier niveau de réputation fêté et expliqué. */
  taughtLevel: number;
}

export const DEFAULT_SETTINGS: Settings = { dayNight: true, muted: false, formation: 'circle', foodId: null, toyId: null, decorId: null, placement: 'free', sandbox: false, weather: true, learnedGames: [], learnedDuos: [], knowsStory: false, taughtLevel: 1 };

export interface SaveFile {
  format: typeof SAVE_FORMAT;
  version: number;
  savedAt: string;
  clock: { hour: number; day: number };
  settings: Settings;
  creatures: CreatureRecord[];
  bestiary: BestiaryRecord;
  visitors: VisitRecord[];
  /** Les animaux en pension à l'auberge. */
  guests: StayRecord[];
  acquaintances: Acquaintance[];
  eggs: EggRecord[];
  garden: GardenRecord;
  gifts: GiftRecord[];
  /** `null` : partie d'avant l'ouverture du centre. */
  centre: CentreRecord | null;
  /** `null` : partie d'avant les journées. */
  days: DaysRecord | null;
  sky: SkyRecord | null;
}

/** Sauvegarde relue, avec le nombre de fiches trop abîmées pour être reprises. */
export interface SaveReading {
  save: SaveFile;
  skipped: number;
}

export function createSaveFile(content: Omit<SaveFile, 'format' | 'version' | 'savedAt'>): SaveFile {
  return { format: SAVE_FORMAT, version: SAVE_VERSION, savedAt: new Date().toISOString(), ...content };
}

/**
 * Relit une sauvegarde (navigateur ou fichier importé). Les champs abîmés prennent une valeur
 * raisonnable ; seul un document qui n'est manifestement pas une sauvegarde est refusé.
 */
export function parseSaveFile(text: string): SaveReading {
  const json = parseJson(text);
  if (!isObject(json) || json.format !== SAVE_FORMAT || !Array.isArray(json.creatures)) {
    throw new Error('ce fichier n’est pas une sauvegarde du ranch');
  }
  if (typeof json.version === 'number' && json.version > SAVE_VERSION) {
    throw new Error('cette sauvegarde vient d’une version plus récente du jeu');
  }
  const time = isObject(json.clock) ? json.clock : {};
  const clock = { hour: number(time.hour, 9, 0, 23.999), day: Math.floor(number(time.day, 1, 1, 1e6)) };
  const settings = isObject(json.settings) ? json.settings : {};
  const creatures = new Map<string, CreatureRecord>();
  let skipped = 0;
  for (const entry of json.creatures) {
    const record = isObject(entry) ? readRecord(entry) : null;
    if (!record) {
      skipped++;
      continue;
    }
    if (creatures.has(record.uid)) record.uid = createUid('c');
    creatures.set(record.uid, record);
  }
  const save: SaveFile = {
    format: SAVE_FORMAT,
    version: SAVE_VERSION,
    savedAt: typeof json.savedAt === 'string' ? json.savedAt : new Date().toISOString(),
    clock,
    settings: {
      dayNight: settings.dayNight !== false,
      muted: settings.muted === true,
      formation: FORMATIONS.find((formation) => formation === settings.formation) ?? DEFAULT_SETTINGS.formation,
      foodId: typeof settings.foodId === 'string' ? settings.foodId : null,
      toyId: typeof settings.toyId === 'string' ? settings.toyId : null,
      decorId: typeof settings.decorId === 'string' ? settings.decorId : null,
      placement: settings.placement === 'cells' ? 'cells' : DEFAULT_SETTINGS.placement,
      // Une partie d'avant les visiteurs garde l'adoption libre qu'elle a toujours eue.
      sandbox: settings.sandbox !== false,
      weather: settings.weather !== false,
      learnedGames: gamesOf(settings.learnedGames),
      learnedDuos: gamesOf(settings.learnedDuos),
      knowsStory: settings.knowsStory === true,
      // Une partie d'avant ces explications n'en reçoit pas d'un coup pour tous ses niveaux.
      taughtLevel: number(settings.taughtLevel, levelOf(readCentre(json.centre, clock.day, readRecord)?.reputation ?? 0), 1, MAX_LEVEL),
    },
    creatures: [...creatures.values()],
    bestiary: readBestiary(json.bestiary),
    visitors: readVisitors(json.visitors, creatures),
    // Avant, l'auberge n'avait qu'une chambre.
    guests: (Array.isArray(json.guests) ? json.guests : [json.guest]).flatMap((stay) => readStay(stay, creatures) ?? []),
    acquaintances: readAcquaintances(json.acquaintances),
    eggs: readEggs(json.eggs),
    garden: readGarden(json.garden),
    gifts: readGifts(json.gifts),
    centre: readCentre(json.centre, clock.day, readRecord),
    days: readDays(json.days),
    sky: readSky(json.sky),
  };
  const version = typeof json.version === 'number' ? json.version : 0;
  if (save.centre && version < 3) delete save.centre.records.bumper;
  if (version < 4) for (const record of save.creatures) record.happiness = Math.min(record.happiness, newNature().happiness);
  if (isObject(json.days) && json.days.hasPlayground === true) takeBack(save);
  // Des parties avaient la balle sans que l'enfant d'à côté l'ait donnée : elle reviendra par lui, à la prochaine visite à la fête foraine.
  if (version < 5 && save.days) save.days.hasBall = false;
  return { save, skipped };
}

/** Jeux posés d'office au ranch, le temps d'une version : ils ne se vendaient pas encore, aucun n'a donc été acheté. */
const GIVEN = new Set(['plank_slide', 'tyre_swing', 'straw_pile', 'tub']);

/** Rien n'est offert : le joueur bâtit son aire de jeux avec ce qu'il achète à la fête foraine. */
function takeBack({ garden, centre }: SaveFile): void {
  const isBought = ({ item }: { item: string }): boolean => !GIVEN.has(item);
  garden.decor = garden.decor.filter(isBought);
  garden.cleared = garden.cleared.filter(isBought);
  for (const item of GIVEN) delete garden.souvenirs[item];
  if (centre?.home) centre.home.decor = centre.home.decor.filter(isBought);
}

const gamesOf = (value: unknown): MinigameId[] => MINIGAMES.filter((id) => Array.isArray(value) && value.includes(id));

function readDays(value: unknown): DaysRecord | null {
  if (!isObject(value)) return null;
  const count = (key: string, min = 0): number => Math.floor(number(value[key], min, min, 1e6));
  const seen = Object.entries(isObject(value.seen) ? value.seen : {}).flatMap(([id, one]) => (isObject(one) ? [[id, { day: Math.floor(number(one.day, 0, 0, 1e6)), times: Math.floor(number(one.times, 0, 0, 1e6)) }]] : []));
  // Une seule paire, dans les anciennes parties.
  const pairs: unknown[] = Array.isArray(value.duos) ? value.duos : [value.duo];
  const duos = pairs.flatMap((pair): DaysRecord['duos'] => {
    const [first, second] = Array.isArray(pair) ? pair : [];
    return typeof first === 'string' && typeof second === 'string' && first !== second ? [[first, second]] : [];
  });
  const { trace: left } = value;
  const trace: DaysRecord['trace'] = isObject(left) && typeof left.season === 'string' ? { season: left.season, x: number(left.x, 0, 0, 1e5), y: number(left.y, 0, 0, 1e5) } : null;
  return { repairs: count('repairs'), grounds: value.grounds === undefined ? null : count('grounds'), memories: count('memories'), hasBall: value.hasBall === true, papi: count('papi', 1), duos, trace, photo: typeof value.photo === 'string' && value.photo.startsWith('data:image/') ? value.photo : null, seen: Object.fromEntries(seen), learned: Array.isArray(value.learned) ? DISCOVERIES.filter((id) => (value.learned as unknown[]).includes(id)) : null };
}

/** `null` pour une partie d'avant les saisons : elle commence la première le jour même. */
function readSky(value: unknown): SkyRecord | null {
  if (!isObject(value)) return null;
  return {
    season: typeof value.season === 'string' ? value.season : '',
    // Date illisible : la saison recommence le jour même, elle ne peut pas débuter dans le futur.
    since: Math.floor(number(value.since, 1e6, 1, 1e6)),
    weather: typeof value.weather === 'string' ? value.weather : '',
    remaining: number(value.remaining, 60, 1, 86400),
    known: Array.isArray(value.known) ? value.known.filter((id): id is string => typeof id === 'string') : [],
  };
}

/** Nettoie un surnom saisi ou importé. */
export const cleanNickname = (value: string): string => [...value.replace(/\s+/g, ' ').trim()].slice(0, NICKNAME_MAX_LENGTH).join('').trim();

const LEGACY_SPECIES_MAP: Record<string, { speciesId: string; name: string }> = {
  blob_vert: { speciesId: 'pokemon_0001', name: 'Ploc' },
  renard_pixel: { speciesId: 'pokemon_0133', name: 'Nuance' },
  lapin_nuage: { speciesId: 'pokemon_0039', name: 'Rondoudou' },
  chouette_prune: { speciesId: 'pokemon_0163', name: 'Hoothoot' },
  poussin_soleil: { speciesId: 'pokemon_0025', name: 'Nimbo' },
  axolotl_rose: { speciesId: 'pokemon_0194', name: 'Axoloto' },
};

function readRecord(entry: JsonObject): CreatureRecord | null {
  if (typeof entry.speciesId !== 'string' || entry.speciesId === '') return null;
  const legacy = LEGACY_SPECIES_MAP[entry.speciesId];
  const speciesId = legacy ? legacy.speciesId : entry.speciesId;
  // Une fiche d'avant le centre reçoit un caractère, qu'elle gardera.
  const nature = newNature(CHARACTERS.find((character) => character === entry.character));
  const qualities = isObject(entry.qualities) ? entry.qualities : {};
  const rawName = typeof entry.nickname === 'string' && cleanNickname(entry.nickname);
  return {
    uid: typeof entry.uid === 'string' && entry.uid !== '' ? entry.uid : createUid('c'),
    speciesId,
    nickname: rawName || legacy?.name || speciesId,
    variant: entry.shiny === true || entry.variant === true,
    friendship: number(entry.friendship, 0, 0, 100),
    treats: isObject(entry.treats) ? { day: number(entry.treats.day, 0, 0, 1e9), count: number(entry.treats.count, 0, 0, 1000) } : { day: 0, count: 0 },
    ...(isObject(entry.comforts) && { comforts: { day: number(entry.comforts.day, 0, 0, 1e9), count: number(entry.comforts.count, 0, 0, 1000) } }),
    ...(isObject(entry.pets) && { pets: { day: number(entry.pets.day, 0, 0, 1e9), count: number(entry.pets.count, 0, 0, 1000) } }),
    ...(isObject(entry.plays) && { plays: { day: number(entry.plays.day, 0, 0, 1e9), count: number(entry.plays.count, 0, 0, 1000) } }),
    energy: number(entry.energy, 0.8, 0, 1),
    // La sociabilité d'une ancienne partie a rejoint le bonheur : on garde la plus haute des deux.
    happiness: Math.max(number(entry.happiness, nature.happiness, 0, 100), number(entry.sociability, 0, 0, 100)),
    zest: number(entry.zest, nature.zest, 0.5, 1.5),
    character: nature.character,
    qualities: { ...nature.qualities, ...Object.fromEntries(QUALITIES.filter((name) => name in qualities).map((name) => [name, Math.round(number(qualities[name], 3, 1, 5))])) },
    location: entry.location === 'reserve' ? 'reserve' : 'active',
    position: readPoint(entry.position),
    adoptedAt: number(entry.adoptedAt, Date.now(), 0, 8.64e15),
  };
}

function readBestiary(value: unknown): BestiaryRecord {
  const ids = (list: unknown): string[] => (Array.isArray(list) ? list.filter((id): id is string => typeof id === 'string') : []);
  if (!isObject(value)) return { seen: [], met: [], befriended: null };
  const befriended = isObject(value.befriended) ? Object.fromEntries(Object.entries(value.befriended).map(([id, count]) => [id, Math.floor(number(count, 0, 0, 1e6))])) : null;
  return { seen: ids(value.seen), met: ids(value.met), befriended };
}

/** Les visiteurs ne font que passer : une fiche abîmée est simplement oubliée. */
function readVisitors(value: unknown, residents: ReadonlyMap<string, CreatureRecord>): VisitRecord[] {
  if (!Array.isArray(value)) return [];
  const known = new Set(residents.keys());
  return value.flatMap((entry) => {
    const creature = isObject(entry) && isObject(entry.creature) ? readRecord(entry.creature) : null;
    if (!creature || known.has(creature.uid)) return [];
    known.add(creature.uid);
    return [{ creature: { ...creature, location: 'active' as const }, staysFor: number(entry.staysFor, 120, 0, 86400) }];
  });
}

function readStay(value: unknown, residents: ReadonlyMap<string, CreatureRecord>): StayRecord | null {
  const creature = isObject(value) && isObject(value.creature) ? readRecord(value.creature) : null;
  if (!isObject(value) || !creature || residents.has(creature.uid)) return null;
  const count = (key: string, max: number): number => Math.floor(number(value[key], 0, 0, max));
  const granted = Array.isArray(value.granted) ? value.granted.filter((key): key is string => typeof key === 'string') : [];
  return { creature: { ...creature, location: 'active' }, owner: count('owner', 47), day: count('day', 1e6), fee: count('fee', 1e4), tip: count('tip', 1e4), fancy: readFancy(value.fancy), granted, alone: Math.min(count('alone', granted.length), granted.length) };
}

function readFancy(value: unknown): Fancy | null {
  if (!isObject(value)) return null;
  const { kind, item, uid } = value;
  if (kind === 'place') return typeof item === 'string' ? { kind, item } : null;
  if (kind === 'friend') return typeof uid === 'string' ? { kind, uid } : null;
  return kind === 'ball' || kind === 'pet' ? { kind } : null;
}

function readAcquaintances(value: unknown): Acquaintance[] {
  if (!Array.isArray(value)) return [];
  return value.flatMap((entry) =>
    isObject(entry) && typeof entry.speciesId === 'string' ? [{ speciesId: entry.speciesId, variant: entry.variant === true, trust: number(entry.trust, 0, 0, 100) }] : [],
  );
}

function readEggs(value: unknown): EggRecord[] {
  if (!Array.isArray(value)) return [];
  return value.flatMap((entry) => {
    const at = readPoint(entry);
    if (!at || !isObject(entry) || typeof entry.speciesId !== 'string' || entry.speciesId === '') return [];
    const parents = Array.isArray(entry.parents) ? entry.parents.filter((uid): uid is string => typeof uid === 'string') : [];
    return [{ ...at, itemId: String(entry.itemId), speciesId: entry.speciesId, variant: entry.variant === true, parents, warmth: number(entry.warmth, 0, 0, 1) }];
  });
}

function readGifts(value: unknown): GiftRecord[] {
  if (!Array.isArray(value)) return [];
  return value.flatMap((entry) => {
    const at = readPoint(entry);
    if (!at || !isObject(entry)) return [];
    const { giverUid, giverName, souvenir } = entry;
    return [
      {
        ...at,
        itemId: String(entry.itemId),
        giverUid: typeof giverUid === 'string' ? giverUid : '',
        giverName: typeof giverName === 'string' ? cleanNickname(giverName) : '',
        berries: Math.floor(number(entry.berries, 0, 0, 1e6)),
        souvenir: typeof souvenir === 'string' ? souvenir : null,
      },
    ];
  });
}

function readGarden(value: unknown): GardenRecord {
  const garden = isObject(value) ? value : {};
  const count = (key: string): number => Math.floor(number(garden[key], 0, 0, 1e9));
  return {
    berries: count('berries'),
    harvested: count('harvested'),
    expansions: count('expansions'),
    decor: readDecor(garden.decor),
    cleared: readDecor(garden.cleared),
    sown: (Array.isArray(garden.sown) ? garden.sown : []).flatMap((point) => readPoint(point) ?? []),
    trees: Object.fromEntries(
      Object.entries(isObject(garden.trees) ? garden.trees : {}).flatMap(([key, ripeness]) => (Array.isArray(ripeness) ? [[key, ripeness.map((part) => number(part, 0, 0, 1))]] : [])),
    ),
    souvenirs: Object.fromEntries(Object.entries(isObject(garden.souvenirs) ? garden.souvenirs : {}).map(([id, count]) => [id, Math.floor(number(count, 0, 0, 1e6))])),
  };
}

function readPoint(value: unknown): Point | null {
  if (!isObject(value) || typeof value.x !== 'number' || typeof value.y !== 'number') return null;
  return Number.isFinite(value.x) && Number.isFinite(value.y) ? { x: value.x, y: value.y } : null;
}

function number(value: unknown, fallback: number, min: number, max: number): number {
  return typeof value === 'number' && Number.isFinite(value) ? clamp(value, min, max) : fallback;
}
