import { clamp, createUid } from '../core/math';
import type { CreatureRecord, Point } from '../core/types';
import { parseJson } from '../data/json';
import { isObject, type JsonObject } from '../data/reader';
import { FORMATIONS, type Formation } from '../world/formation';

export const SAVE_FORMAT = 'ranch-creatures';
const SAVE_VERSION = 1;
export const NICKNAME_MAX_LENGTH = 24;

export interface Settings {
  dayNight: boolean;
  muted: boolean;
  formation: Formation;
  foodId: string | null;
  toyId: string | null;
}

export const DEFAULT_SETTINGS: Settings = { dayNight: true, muted: false, formation: 'circle', foodId: null, toyId: null };

export interface SaveFile {
  format: typeof SAVE_FORMAT;
  version: number;
  savedAt: string;
  clock: { hour: number; day: number };
  settings: Settings;
  creatures: CreatureRecord[];
}

/** Sauvegarde relue, avec le nombre de fiches trop abîmées pour être reprises. */
export interface SaveReading {
  save: SaveFile;
  skipped: number;
}

export function createSaveFile(creatures: CreatureRecord[], clock: SaveFile['clock'], settings: Settings): SaveFile {
  return { format: SAVE_FORMAT, version: SAVE_VERSION, savedAt: new Date().toISOString(), clock, settings, creatures };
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
  const clock = isObject(json.clock) ? json.clock : {};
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
    clock: { hour: number(clock.hour, 9, 0, 23.999), day: Math.floor(number(clock.day, 1, 1, 1e6)) },
    settings: {
      dayNight: settings.dayNight !== false,
      muted: settings.muted === true,
      formation: FORMATIONS.find((formation) => formation === settings.formation) ?? DEFAULT_SETTINGS.formation,
      foodId: typeof settings.foodId === 'string' ? settings.foodId : null,
      toyId: typeof settings.toyId === 'string' ? settings.toyId : null,
    },
    creatures: [...creatures.values()],
  };
  return { save, skipped };
}

/** Nettoie un surnom saisi ou importé. */
export const cleanNickname = (value: string): string => [...value.replace(/\s+/g, ' ').trim()].slice(0, NICKNAME_MAX_LENGTH).join('').trim();

const LEGACY_SPECIES_MAP: Record<string, { speciesId: string; name: string }> = {
  blob_vert: { speciesId: 'pokemon_0001', name: 'Bulbizarre' },
  renard_pixel: { speciesId: 'pokemon_0133', name: 'Évoli' },
  lapin_nuage: { speciesId: 'pokemon_0039', name: 'Rondoudou' },
  chouette_prune: { speciesId: 'pokemon_0163', name: 'Hoothoot' },
  poussin_soleil: { speciesId: 'pokemon_0025', name: 'Pikachu' },
  axolotl_rose: { speciesId: 'pokemon_0194', name: 'Axoloto' },
};

function readRecord(entry: JsonObject): CreatureRecord | null {
  if (typeof entry.speciesId !== 'string' || entry.speciesId === '') return null;
  const legacy = LEGACY_SPECIES_MAP[entry.speciesId];
  const speciesId = legacy ? legacy.speciesId : entry.speciesId;
  const rawName = typeof entry.nickname === 'string' && cleanNickname(entry.nickname);
  return {
    uid: typeof entry.uid === 'string' && entry.uid !== '' ? entry.uid : createUid('c'),
    speciesId,
    nickname: legacy ? legacy.name : rawName || speciesId,
    variant: entry.shiny === true || entry.variant === true,
    friendship: number(entry.friendship, 0, 0, 100),
    hunger: number(entry.hunger, 0.3, 0, 1),
    energy: number(entry.energy, 0.8, 0, 1),
    location: entry.location === 'reserve' ? 'reserve' : 'active',
    position: readPoint(entry.position),
    adoptedAt: number(entry.adoptedAt, Date.now(), 0, 8.64e15),
  };
}

function readPoint(value: unknown): Point | null {
  if (!isObject(value) || typeof value.x !== 'number' || typeof value.y !== 'number') return null;
  return Number.isFinite(value.x) && Number.isFinite(value.y) ? { x: value.x, y: value.y } : null;
}

function number(value: unknown, fallback: number, min: number, max: number): number {
  return typeof value === 'number' && Number.isFinite(value) ? clamp(value, min, max) : fallback;
}
