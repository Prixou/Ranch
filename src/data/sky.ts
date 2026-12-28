import { SOUND_IDS, TILE_KINDS, type Climate, type ParticleDef, type RanchConfig, type SeasonDef, type SoundId, type Tint, type WeatherDef } from '../core/types';
import { readBase } from './items';
import type { Reader } from './reader';

/** Lit « seasons » : sans cette rubrique, le ranch garde le même aspect toute l'année. */
export function readSeasons(reader: Reader): RanchConfig['seasons'] {
  const list = identified(reader, readSeason);
  return { enabled: reader.flag('enabled', true) && list.length > 0, days: reader.number('days', 7, { min: 1, max: 1000, integer: true }), list };
}

/** Lit « weather » : le premier temps de la liste est celui des nouvelles parties. */
export function readWeather(reader: Reader, readSpan: (reader: Reader) => [number, number]): RanchConfig['weather'] {
  const list = identified(reader, readSpell);
  return { enabled: reader.flag('enabled', true) && list.length > 0, everySeconds: readSpan(reader.child('everySeconds')), list };
}

/** Lit « climate », le ciel d'un lieu à part. */
export function readClimate(reader: Reader): Climate {
  return {
    season: reader.optionalText('season'),
    hasWeather: reader.flag('weather', true),
    tint: reader.has('tint') ? readColor(reader, 'tint') : null,
    drift: reader.has('drift') ? readParticles(reader.child('drift')) : null,
  };
}

function identified<Item>(reader: Reader, read: (reader: Reader, id: string) => Item): Item[] {
  return reader.children('list').flatMap((child) => {
    const id = child.optionalText('id');
    if (id) return read(child, id);
    child.reject('« id » manquant, ignoré');
    return [];
  });
}

function readSeason(reader: Reader, id: string): SeasonDef {
  const tiles = reader.child('tiles');
  const weather = reader.child('weather');
  const repaint = reader.child('repaint');
  return {
    id,
    name: reader.text('name', id),
    icon: reader.text('icon', `ui/season_${id}.png`),
    message: reader.optionalText('message') ?? '',
    types: reader.texts('types'),
    tileFiles: Object.fromEntries(TILE_KINDS.flatMap((kind) => (tiles.has(kind) ? [[kind, tiles.text(kind, '')]] : []))),
    repaint: Object.fromEntries(repaint.keys().map((file) => [file, repaint.text(file, file)])),
    tints: readTints(reader),
    weather: Object.fromEntries(weather.keys().map((key) => [key, weather.number(key, 0, { min: 0 })])),
    drift: reader.has('drift') ? readParticles(reader.child('drift')) : null,
    gust: reader.has('gust') ? readParticles(reader.child('gust')) : null,
  };
}

function readSpell(reader: Reader, id: string): WeatherDef {
  return {
    id,
    name: reader.text('name', id),
    icon: reader.text('icon', `ui/weather_${id}.png`),
    nightIcon: reader.optionalText('nightIcon'),
    message: reader.optionalText('message') ?? '',
    types: reader.texts('types'),
    tint: readColor(reader, 'tint'),
    growth: reader.number('growth', 1, { min: 0, max: 100 }),
    isWet: reader.flag('wet', false),
    isCold: reader.flag('cold', false),
    isWindy: reader.flag('windy', false),
    hasLightning: reader.flag('lightning', false),
    sound: reader.has('sound') ? reader.choice<SoundId>('sound', SOUND_IDS, 'rain') : null,
    particles: reader.has('particles') ? readParticles(reader.child('particles')) : null,
  };
}

function readParticles(reader: Reader): ParticleDef {
  const speed = { min: -2000, max: 2000 };
  const file = reader.text('file', 'weather/raindrop.png');
  return {
    ...readBase(reader, file),
    count: reader.number('count', 40, { min: 0, max: 900 }),
    fall: reader.number('fall', 60, speed),
    drift: reader.number('drift', 0, speed),
    sway: reader.number('sway', 0, { min: 0, max: 400 }),
    opacity: reader.number('opacity', 1, { min: 0, max: 1 }),
    when: reader.choice('when', ['any', 'day', 'night'] as const, 'any'),
    glows: reader.flag('glows', false),
    splash: reader.has('splash') ? readBase(reader.child('splash'), `${file}#splash`) : null,
  };
}

/** Teintes de la lumière, rangées par heure. */
export function readTints(reader: Reader): Tint[] {
  const tints = reader.children('tints').map((tint) => ({ hour: tint.number('hour', 0, { min: 0, max: 24 }), color: readColor(tint, 'color') }));
  return tints.sort((a, b) => a.hour - b.hour);
}

/** Couleur « #rrggbb » ; blanc si elle est absente ou mal écrite. */
function readColor(reader: Reader, key: string): [number, number, number] {
  const color = /^#([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})$/i.exec(reader.text(key, '#ffffff'));
  if (!color) reader.warn(`« ${key} » doit s’écrire "#rrggbb"`);
  const channel = (index: number): number => parseInt(color?.[index] ?? 'ff', 16);
  return [channel(1), channel(2), channel(3)];
}
