import { ANIM_KEYS, RARITIES, type AnimKey, type SpeciesDef, type SpriteDef } from '../core/types';
import type { Diagnostics } from './diagnostics';
import { Reader, isObject, type JsonObject } from './reader';
import { readSprite } from './sprites';
import { suggestion } from './suggest';

export const CREATURES_FILE = 'data/creatures.json';
export const DEFAULT_SHINY_CHANCE = 1 / 8192;

const POKE_SPRITE_BASE = 'https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon';
const PMD_SPRITE_BASE = 'https://raw.githubusercontent.com/PMDCollab/SpriteCollab/master/sprite';

/** URL officielle du sprite Pokémon pixel-art (96×96, normal ou shiny, face ou dos). */
export function pokemonSpriteUrl(dex: number, shiny: boolean, back = false): string {
  const folder = back ? (shiny ? 'back/shiny/' : 'back/') : shiny ? 'shiny/' : '';
  return `${POKE_SPRITE_BASE}/${folder}${dex}.png`;
}

/** Dossier des planches animées 8 directions PMDCollab (normal ou shiny). */
export function pmdSpriteBaseUrl(dex: number, shiny: boolean): string {
  const padded = String(dex).padStart(4, '0');
  return shiny ? `${PMD_SPRITE_BASE}/${padded}/0000/0001` : `${PMD_SPRITE_BASE}/${padded}`;
}

/** Dossier des images d'une espèce, relatif à public/assets/. */
export const speciesFolder = (id: string): string => `creatures/${id}/`;

/** Refuse un registre sans liste d'espèces : le ranch s'ouvrirait vide, sans explication. */
export function requireSpeciesList(json: unknown): void {
  if (Array.isArray(json) || (isObject(json) && Array.isArray(json.creatures))) return;
  const near = isObject(json) && json.creatures === undefined ? Object.keys(json).find((key) => suggestion(key, ['creatures'])) : undefined;
  throw new Error(`la liste « creatures » est absente${near ? ` : renommez « ${near} »` : ''}`);
}

/**
 * Lit creatures.json. Accepte `{ "creatures": [ … ] }` ou directement une liste ; une entrée
 * inutilisable est ignorée avec un avertissement, sans gêner les autres.
 */
export function readSpeciesRegistry(json: unknown, diagnostics: Diagnostics): Map<string, SpeciesDef> {
  const registry = new Map<string, SpeciesDef>();
  const root = new Reader(Array.isArray(json) ? { creatures: json } : json, CREATURES_FILE, diagnostics);
  root.list('creatures').forEach((entry, index) => {
    if (!isObject(entry) || typeof entry.id !== 'string' || !/^[^/\\]+$/.test(entry.id.trim())) {
      diagnostics.error(CREATURES_FILE, `creatures[${index}] : « id » manquant ou invalide, espèce ignorée`);
      return;
    }
    const species = readSpecies(entry, diagnostics);
    if (registry.has(species.id)) diagnostics.warn(CREATURES_FILE, `${species.id} est défini deux fois : la dernière définition l'emporte`);
    registry.set(species.id, species);
  });
  root.reportUnknownKeys();
  return registry;
}

/** Valide un bloc d'espèce ; sert aussi à l'inspecteur après une modification en direct. */
export function readSpecies(raw: JsonObject, diagnostics: Diagnostics): SpeciesDef {
  const id = String(raw.id).trim();
  const reader = new Reader(raw, CREATURES_FILE, diagnostics, id);
  const dex = typeof raw.dex === 'number' && Number.isInteger(raw.dex) && raw.dex > 0 ? raw.dex : null;
  const gen = typeof raw.gen === 'number' && Number.isInteger(raw.gen) && raw.gen > 0 ? raw.gen : null;
  const types = Array.isArray(raw.types) ? raw.types.filter((t): t is string => typeof t === 'string') : [];
  // Déclare ces clés comme reconnues pour ne pas spammer les diagnostics de l'inspecteur.
  if (reader.has('dex')) reader.raw('dex');
  if (reader.has('gen')) reader.raw('gen');
  if (reader.has('types')) reader.raw('types');
  if (reader.has('autoOffsetY')) reader.raw('autoOffsetY');

  const isPokemon = dex !== null;
  const species: SpeciesDef = {
    id: reader.text('id', id),
    dex,
    gen,
    types,
    rarity: reader.choice('rarity', RARITIES, 'common'),
    evolvesFrom: reader.optionalText('evolvesFrom'),
    name: reader.text('name', id),
    category: reader.text('category', types[0] ?? 'Sans catégorie'),
    // Vide, elle est simplement masquée : rien à signaler.
    description: reader.raw('description') === '' ? '' : reader.text('description', ''),
    speed: reader.number('speed', 40, { min: 0, max: 1000 }),
    favoriteFood: reader.optionalText('favoriteFood'),
    variantChance: reader.number('variantChance', isPokemon ? DEFAULT_SHINY_CHANCE : 0.05, { min: 0, max: 1 }),
    scale: reader.number('scale', isPokemon ? 0.7 : 1, { min: 0.01, max: 50 }),
    offsetY: reader.number('offsetY', 0, { min: -4096, max: 4096 }),
    autoOffsetY: raw.autoOffsetY === true || isPokemon,
    hitboxRadius: reader.number('hitboxRadius', 14, { min: 1, max: 1000 }),
    shadowRadius: reader.number('shadowRadius', 12, { min: 0, max: 1000 }),
    facing: reader.choice('facing', ['right', 'left'], isPokemon ? 'left' : 'right'),
    icon: reader.optionalText('icon'),
    animations: isPokemon
      ? {
          idle: { file: 'idle.png', mode: 'single_png', frameWidth: null, frameHeight: null, frameCount: 1, fps: 0, rowOrder: ['down', 'left', 'right', 'up'] },
          variant: { file: 'variant.png', mode: 'single_png', frameWidth: null, frameHeight: null, frameCount: 1, fps: 0, rowOrder: ['down', 'left', 'right', 'up'] },
        }
      : readAnimations(reader, diagnostics),
    raw,
  };
  reader.reportUnknownKeys();
  return species;
}

function readAnimations(species: Reader, diagnostics: Diagnostics): Partial<Record<AnimKey, SpriteDef>> {
  const block = species.child('animations');
  const animations: Partial<Record<AnimKey, SpriteDef>> = {};
  for (const key of ANIM_KEYS) {
    if (!block.has(key)) continue;
    const value = block.raw(key);
    // Raccourci accepté : "idle": "idle.png" équivaut à { "file": "idle.png" }.
    animations[key] = readSprite(block.child(key, typeof value === 'string' ? { file: value } : value), `${key}.png`);
  }
  // idle.png est obligatoire : sans déclaration, on suppose une image fixe.
  animations.idle ??= readSprite(new Reader({}, CREATURES_FILE, diagnostics), 'idle.png');
  return animations;
}

/** Espèce de secours pour une créature sauvegardée dont l'espèce a disparu de creatures.json. */
export function unknownSpecies(id: string): SpeciesDef {
  return {
    id,
    dex: null,
    gen: null,
    rarity: 'common',
    evolvesFrom: null,
    types: [],
    name: id,
    category: 'Espèce absente',
    description: `« ${id} » n'existe plus dans creatures.json. Rétablissez son bloc pour la retrouver intacte.`,
    speed: 40,
    favoriteFood: null,
    variantChance: 0,
    scale: 1,
    offsetY: 0,
    autoOffsetY: false,
    hitboxRadius: 16,
    shadowRadius: 14,
    facing: 'right',
    icon: null,
    animations: { idle: { file: 'idle.png', mode: 'single_png', frameWidth: null, frameHeight: null, frameCount: 1, fps: 0, rowOrder: ['down', 'left', 'right', 'up'] } },
    raw: { id },
  };
}
