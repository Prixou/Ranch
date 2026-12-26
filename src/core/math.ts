import type { Point } from './types';

export const TAU = Math.PI * 2;

export const clamp = (value: number, min: number, max: number): number => Math.min(max, Math.max(min, value));

export const lerp = (from: number, to: number, t: number): number => from + (to - from) * t;

export const distance = (a: Point, b: Point): number => Math.hypot(a.x - b.x, a.y - b.y);

/** Rapproche `value` de `target` à un rythme indépendant du nombre d'images par seconde. */
export const damp = (value: number, target: number, rate: number, dt: number): number =>
  lerp(value, target, 1 - Math.exp(-rate * dt));

export const randomBetween = (min: number, max: number): number => min + Math.random() * (max - min);

export const chance = (probability: number): boolean => Math.random() < probability;

export function pick<T>(list: readonly T[]): T | undefined {
  return list[Math.floor(Math.random() * list.length)];
}

/** Tire un élément au hasard, à proportion de son poids. */
export function weighted<Item>(items: readonly Item[], weigh: (item: Item) => number): Item | undefined {
  const weights = items.map(weigh);
  let draw = Math.random() * weights.reduce((sum, weight) => sum + weight, 0);
  for (const [index, weight] of weights.entries()) {
    draw -= weight;
    if (draw < 0) return items[index];
  }
  return undefined;
}

/** Générateur pseudo-aléatoire à graine : le décor semé est identique à chaque lancement. */
export function seededRandom(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Bruit de valeur 2D lissé, dans [-1, 1], sans table à stocker. */
export function valueNoise(x: number, y: number): number {
  const x0 = Math.floor(x);
  const y0 = Math.floor(y);
  const fx = x - x0;
  const fy = y - y0;
  const sx = fx * fx * (3 - 2 * fx);
  const sy = fy * fy * (3 - 2 * fy);
  const top = lerp(hash(x0, y0), hash(x0 + 1, y0), sx);
  const bottom = lerp(hash(x0, y0 + 1), hash(x0 + 1, y0 + 1), sx);
  return lerp(top, bottom, sy) * 2 - 1;
}

/** Ajoute à `into`, point après point, `valueNoise(x / size + shift, y) * gain` pour x = `start`, `start` + 1… : dix fois plus vite qu'un par un. */
export function addNoise(into: Float64Array, start: number, size: number, y: number, gain = 1, shift = 0): Float64Array {
  const y0 = Math.floor(y);
  const fy = y - y0;
  const sy = fy * fy * (3 - 2 * fy);
  let [cell, left, right] = [NaN, 0, 0];
  for (let k = 0; k < into.length; k++) {
    const x = (start + k) / size + shift;
    const x0 = Math.floor(x);
    if (x0 !== cell) {
      cell = x0;
      left = lerp(hash(x0, y0), hash(x0, y0 + 1), sy);
      right = lerp(hash(x0 + 1, y0), hash(x0 + 1, y0 + 1), sy);
    }
    const fx = x - x0;
    into[k]! += (lerp(left, right, fx * fx * (3 - 2 * fx)) * 2 - 1) * gain;
  }
  return into;
}

function hash(x: number, y: number): number {
  let h = Math.imul(x, 374761393) + Math.imul(y, 668265263);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

let uidCounter = 0;

/** Identifiant unique sans dépendre de crypto.randomUUID, absent hors contexte sécurisé. */
export function createUid(prefix: string): string {
  uidCounter = (uidCounter + 1) % 46656;
  return `${prefix}_${Date.now().toString(36)}${uidCounter.toString(36)}${Math.floor(Math.random() * 46656).toString(36)}`;
}

/** La même liste, dans le désordre. */
export function shuffled<T>(list: readonly T[]): T[] {
  return list.map((item) => ({ item, rank: Math.random() })).sort((a, b) => a.rank - b.rank).map(({ item }) => item);
}
