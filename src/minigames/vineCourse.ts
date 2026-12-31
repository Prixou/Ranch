import { chance, randomBetween, weighted } from '../core/math';
import type { Point } from '../core/types';

/** Une liane normale, une longue (lente, grand vol), une courte (rapide), une usée qui casse, une fleurie qui propulse. */
export type VineKind = 'plain' | 'long' | 'short' | 'worn' | 'flower';

/** Longueur de chaque liane, et hauteur d'où elle pend : une courte descend d'une branche plus basse. */
export const ROPE: Record<VineKind, number> = { plain: 88, long: 122, short: 60, worn: 88, flower: 88 };
const HANG: Record<VineKind, number> = { plain: 0, long: -14, short: 14, worn: 0, flower: 0 };
/** Écart que l'on franchit en s'élançant de chacune, et ce qu'ajoute celle que l'on vise. */
const SPAN: Record<VineKind, number> = { plain: 100, long: 132, short: 67, worn: 100, flower: 100 };
const AIM: Record<VineKind, number> = { plain: 0, long: 9, short: -9, worn: 0, flower: 0 };
/** Les lianes s'écartent peu à peu, jusqu'à cette limite. */
const SPREAD = 1;
const SPREAD_MAX = 20;
const BERRY_CHANCE = 0.16;
/** Trajet de la main où une toile gêne : les lâchers tardifs en haut, les lâchers trop pressés en bas. */
const [HIGH_WEB, LOW_WEB] = [34, 102];
/** Le papillon ne passe pas plus souvent. */
const BUTTERFLY_EVERY = 9;

export interface Zone {
  name: string;
  /** Première liane du lieu. */
  start: number;
  backdrop: string;
  /** Largeur au bout de laquelle le fond se répète. */
  loop: number;
  /** Teinte posée sur toute la scène. */
  tint: string | null;
  /** Couleur des lointains, derrière le feuillage. */
  sky: string;
  kinds: Partial<Record<VineKind, number>>;
  /** Sa première liane montre ce qu'il a de nouveau. */
  first: VineKind;
  webs: number;
  /** Balancement donné par le vent, en radians. */
  wind: number;
}

/** Les lieux traversés : on en change à chaque médaille. */
export const ZONES: readonly Zone[] = [
  { name: 'La clairière', start: 0, backdrop: 'vine_backdrop', loop: 240, tint: null, sky: '#2f7470', kinds: { plain: 1 }, first: 'plain', webs: 0, wind: 0 },
  { name: 'Le sous-bois', start: 9, backdrop: 'vine_underwood', loop: 240, tint: 'rgb(24 44 96 / 20%)', sky: '#1f4d5c', kinds: { plain: 4, long: 3, short: 3 }, first: 'long', webs: 0.24, wind: 0 },
  { name: 'La cascade', start: 19, backdrop: 'vine_falls', loop: 240, tint: 'rgb(150 215 255 / 9%)', sky: '#3f8790', kinds: { plain: 3, long: 2, short: 2, worn: 3, flower: 2 }, first: 'flower', webs: 0.24, wind: 0 },
  { name: 'La canopée', start: 33, backdrop: 'vine_sunset', loop: 480, tint: 'rgb(255 122 82 / 17%)', sky: '#6b4a80', kinds: { plain: 2, long: 3, short: 3, worn: 3, flower: 2 }, first: 'plain', webs: 0.3, wind: 0.09 },
];

export const zoneOf = (index: number): number => ZONES.filter(({ start }) => index >= start).length - 1;

export interface Vine extends Point {
  kind: VineKind;
  /** Balancement de la liane quand personne n'y est accroché. */
  angle: number;
  spin: number;
  /** Une liane usée s'est rompue : il n'en reste qu'un bout, jusqu'à ce qu'il remonte. */
  isBroken: boolean;
  /** En l'air, juste après elle : une baie, une toile d'araignée, un papillon. */
  berry: Point | null;
  web: Point | null;
  butterfly: Point | null;
}

/** En difficile, on part directement du sous-bois. */
export const HARD_START = ZONES[1]!.start;

/** Fait pousser la liane suivante. `skip` : ce que l'on a sauté du parcours. `body` : de la main au milieu du corps, car c'est lui qui touche ce qui flotte ; petits et grands ont ainsi les mêmes chances. */
export function nextVine(vines: readonly Vine[], body: number, skip: number): Vine {
  const last = vines.at(-1);
  const index = vines.length + skip;
  const kind = last ? chooseKind(index, last.kind) : 'plain';
  const jitter = vines.length < 3 ? 0 : randomBetween(-5, 5);
  const vine: Vine = { x: 0, y: HANG[kind] + jitter, kind, angle: 0, spin: 0, isBroken: false, berry: null, web: null, butterfly: null };
  if (!last) return vine;
  vine.x = last.x + SPAN[last.kind] + AIM[kind] + Math.min(SPREAD_MAX, index * SPREAD) + randomBetween(-4, 4);
  const middle = (last.x + vine.x) / 2;
  const { webs } = ZONES[zoneOf(index)]!;
  // Une seule surprise entre deux lianes, et jamais de toile au départ d'une liane déjà particulière.
  if (index > 7 && !vines.slice(-BUTTERFLY_EVERY).some(({ butterfly }) => butterfly) && chance(0.35)) last.butterfly = { x: middle, y: 60 + body };
  else if (index > 8 && last.kind !== 'worn' && last.kind !== 'flower' && !vines.at(-2)?.web && chance(webs)) last.web = { x: middle + 4, y: (last.y + vine.y) / 2 + body + webHeight(last.kind, kind) };
  else if (index > 2 && chance(BERRY_CHANCE)) last.berry = { x: middle + 12, y: (last.y + vine.y) / 2 + body + 56 };
  return vine;
}

/** Là où il reste toujours de quoi passer : sous la toile d'une liane courte, on ne passerait pas ; au-dessus, d'une longue, à peine. */
function webHeight(from: VineKind, to: VineKind): number {
  if (from === 'short' || to === 'short') return LOW_WEB;
  return from === 'long' || chance(0.5) ? HIGH_WEB : LOW_WEB;
}

/** Selon le lieu, et jamais deux fois de suite la même particularité. */
function chooseKind(index: number, last: VineKind): VineKind {
  const zone = ZONES[zoneOf(index)]!;
  if (index === zone.start) return zone.first;
  const choices = (Object.entries(zone.kinds) as [VineKind, number][]).filter(([kind]) => kind === 'plain' || kind !== last);
  return weighted(choices, ([, weight]) => weight)?.[0] ?? 'plain';
}
