import { ANIM_STATES, HOMES, RARITIES, type AnimState, type FramesDef, type SpeciesDef, type ViewDef } from '../core/types';
import { clamp } from '../core/math';
import type { Diagnostics } from './diagnostics';
import { Reader, isObject, type JsonObject } from './reader';
import { suggestion } from './suggest';

export const CREATURES_FILE = 'data/creatures.json';
const DEFAULT_CHROMA_CHANCE = 1 / 8192;

/** Les portraits, dans l'ordre de creatures.json (voir scripts/animals/build.py). */
export const PORTRAIT_SIZE = 96;
export const PORTRAITS_PER_ROW = 14;
export const portraitsFile = (isChroma: boolean): string => `animals/portraits${isChroma ? '_chroma' : ''}.webp`;

/** L'image d'un animal, relative à public/assets/ : ses quatre planches, l'une sous l'autre. */
export const animalFile = (id: string, isChroma: boolean): string => `animals/${id}${isChroma ? '_chroma' : ''}.webp`;

/** Durée de chaque image, en soixantièmes de seconde : tous les animaux bougent sur le même rythme. */
type Rhythm = Readonly<Record<AnimState, readonly number[]>>;
const TICKS_PER_SECOND = 60;
/** À cette hauteur, en pixels, ceux qui volent ouvrent leurs ailes. */
export const WINGSPREAD = 9;
const STILL: Rhythm = { idle: [60], walk: [60], sleep: [60], happy: [60], fly: [60] };

/** Refuse un registre sans liste d'espèces : le ranch s'ouvrirait vide, sans explication. */
export function requireSpeciesList(json: unknown): void {
  if (isObject(json) && Array.isArray(json.creatures)) return;
  const near = isObject(json) && json.creatures === undefined ? Object.keys(json).find((key) => suggestion(key, ['creatures'])) : undefined;
  throw new Error(`la liste « creatures » est absente${near ? ` : renommez « ${near} »` : ''}`);
}

/** Lit creatures.json ; une entrée inutilisable est ignorée avec un avertissement, sans gêner les autres. */
export function readSpeciesRegistry(json: unknown, diagnostics: Diagnostics): Map<string, SpeciesDef> {
  const registry = new Map<string, SpeciesDef>();
  const root = new Reader(json, CREATURES_FILE, diagnostics);
  const rhythm = readRhythm(root);
  root.list('creatures').forEach((entry, index) => {
    if (!isObject(entry) || typeof entry.id !== 'string' || !/^[a-z0-9_]+$/.test(entry.id.trim())) {
      diagnostics.error(CREATURES_FILE, `creatures[${index}] : « id » manquant ou invalide, espèce ignorée`);
      return;
    }
    const species = readSpecies(entry, index + 1, rhythm, diagnostics);
    if (registry.has(species.id)) diagnostics.warn(CREATURES_FILE, `${species.id} est défini deux fois : la dernière définition l'emporte`);
    registry.set(species.id, species);
  });
  root.reportUnknownKeys();
  return registry;
}

function readRhythm(root: Reader): Rhythm {
  const block = root.child('rhythm');
  const read = (state: AnimState): number[] => block.list(state).filter((ticks): ticks is number => typeof ticks === 'number' && ticks > 0);
  return Object.fromEntries(ANIM_STATES.map((state) => [state, block.has(state) ? read(state) : STILL[state]])) as Record<AnimState, number[]>;
}

/** La même fiche, relue avec d'autres valeurs : l'inspecteur s'en sert après une modification en direct. */
export function reread(species: SpeciesDef, raw: JsonObject, diagnostics: Diagnostics): SpeciesDef {
  const rhythm = Object.fromEntries(ANIM_STATES.map((state) => [state, species.frames[state].durations.map((seconds) => seconds * TICKS_PER_SECOND)])) as Record<AnimState, number[]>;
  return readSpecies(raw, species.number, rhythm, diagnostics);
}

function readSpecies(raw: JsonObject, number: number, rhythm: Rhythm, diagnostics: Diagnostics): SpeciesDef {
  const id = String(raw.id).trim();
  const reader = new Reader(raw, CREATURES_FILE, diagnostics, id);
  const body = readBody(reader);
  const species: SpeciesDef = {
    id: reader.text('id', id),
    number,
    home: reader.choice('home', HOMES, 'forest'),
    rarity: reader.choice('rarity', RARITIES, 'common'),
    traits: reader.texts('traits'),
    name: reader.text('name', id),
    category: reader.text('category', 'Animal'),
    description: reader.text('description', ''),
    speed: reader.number('speed', 40, { min: 0, max: 1000 }),
    favoriteFood: reader.optionalText('favoriteFood'),
    weathers: reader.texts('weathers'),
    seasons: reader.texts('seasons'),
    canSwim: reader.flag('swims', false),
    canFly: reader.flag('flies', false),
    isNocturnal: reader.flag('nocturnal', false),
    variantChance: reader.number('variantChance', DEFAULT_CHROMA_CHANCE, { min: 0, max: 1 }),
    size: reader.number('size', 1, { min: 0.5, max: 2 }),
    hitboxRadius: reader.number('hitboxRadius', girthOf(body), { min: 1, max: 100 }),
    frames: readFrames(reader, rhythm),
    body,
    raw,
  };
  reader.reportUnknownKeys();
  return species;
}

/** Place qu'il prend au sol, d'après ce que l'on voit de lui de face et de profil. */
const girthOf = ({ front, side }: SpeciesDef['body']): number => Math.round(clamp(((front.width + side.width) / 4) * 0.95, 9, 17));

function readBody(species: Reader): SpeciesDef['body'] {
  const block = species.child('body');
  const view = (key: string): ViewDef => {
    const [width = 32, height = 32, below = 0] = numbers(block.list(key));
    return { width, height, below };
  };
  return { front: view('front'), side: view('side'), back: view('back') };
}

function readFrames(species: Reader, rhythm: Rhythm): SpeciesDef['frames'] {
  const block = species.child('frames');
  const read = (state: AnimState): FramesDef => {
    const [width = 32, height = 32, ground = 0] = numbers(block.list(state));
    return { width, height, ground, durations: rhythm[state].map((ticks) => ticks / TICKS_PER_SECOND) };
  };
  const frames = Object.fromEntries(ANIM_STATES.filter((state) => state !== 'fly').map((state) => [state, read(state)])) as Record<AnimState, FramesDef>;
  // Qui ne vole pas n'a pas de planche de vol : en l'air, il garde celle de la marche.
  return { ...frames, fly: block.has('fly') ? read('fly') : frames.walk };
}

const numbers = (list: readonly unknown[]): number[] => list.map(Number).filter(Number.isFinite);

/** Au plus bas, ses pattes descendent d'autant de lignes sous le milieu de son corps ; un animal qui flotte garde un peu d'air sous lui. */
const HOVER = 3;
export const reachOf = ({ body }: SpeciesDef): number => (body.side.below > 0 ? body.side.below : HOVER);

export const isUnknown = ({ number }: SpeciesDef): boolean => number === 0;

/** Espèce de secours pour un animal sauvegardé dont l'espèce a disparu de creatures.json. */
export function unknownSpecies(id: string): SpeciesDef {
  const frames: FramesDef = { width: 32, height: 32, ground: 0, durations: [1] };
  const view: ViewDef = { width: 32, height: 32, below: 0 };
  return {
    id,
    number: 0,
    home: 'forest',
    rarity: 'common',
    traits: [],
    name: id,
    category: 'Espèce absente',
    description: `« ${id} » n'existe plus dans creatures.json. Rétablissez son bloc pour le retrouver intact.`,
    speed: 40,
    favoriteFood: null,
    weathers: [],
    seasons: [],
    canSwim: false,
    canFly: false,
    isNocturnal: false,
    variantChance: 0,
    size: 1,
    hitboxRadius: 14,
    frames: { idle: frames, walk: frames, sleep: frames, happy: frames, fly: frames },
    body: { front: view, side: view, back: view },
    raw: { id },
  };
}
