import { clamp, distance } from '../core/math';
import type { DecorDef, LeisureAction, Point, UseSpot } from '../core/types';
import type { Actor } from '../world/actor';
import type { DecorInstance } from '../world/things';
import type { World } from '../world/world';

/** Une décoration attire les créatures jusqu'à cette distance ; pour dormir, on va volontiers plus loin. */
const REACH = 380;
const BED_REACH = 520;
/** Au-delà de cette carrure, on ne tient plus sur un banc ni derrière un buisson. */
const SMALL_ENOUGH = 16;
/** Écart toléré entre une place et le point praticable le plus proche. */
const GROUND_SLACK = 24;
const JUMP_LENGTH = 42;
const FAVORITE_TYPE = 3;

/** Une place sur une décoration, réservée par une créature. */
export interface Leisure {
  def: DecorDef;
  action: LeisureAction;
  /** Pied de la décoration. */
  decor: Point;
  index: number;
  /** Où la créature marche, puis où elle s'installe : d'un bond si les deux diffèrent. */
  approach: Point;
  seat: Point;
  height: number;
  /** Quelqu'un a besoin d'elle (une baie à manger) : elle s'arrête là. */
  isOver: boolean;
}

/** Ce que fait une créature selon l'usage de la décoration. */
export const ACTIONS: Record<LeisureAction, { label: string; duration: [number, number] }> = {
  nap: { label: 'fait la sieste', duration: [18, 32] },
  sit: { label: 'prend ses aises', duration: [9, 17] },
  warm: { label: 'se réchauffe', duration: [12, 22] },
  dance: { label: 'danse', duration: [6, 10] },
  admire: { label: 'admire le décor', duration: [6, 11] },
  sniff: { label: 'renifle, l’air curieux', duration: [4, 7] },
  snack: { label: 'se régale', duration: [5, 8] },
  eat: { label: 'mange à la gamelle', duration: [6, 9] },
  hide: { label: 'joue à cache-cache', duration: [8, 13] },
};

/** Choisit une décoration dont profiter ; `forSleep` ne garde que les endroits où dormir. */
export function findLeisure(world: World, self: Actor, forSleep = false): Leisure | null {
  const reach = forSleep ? BED_REACH : REACH;
  // De chaque sorte, seule la plus proche compte : un pré fleuri n'éclipse pas l'unique banc.
  const nearest = new Map<string, { leisure: Leisure; weight: number }>();
  // Ce qui pousse derrière la clôture reste hors d'atteinte.
  const byDistance = world.decor.filter((decor) => decor.def.use && distance(decor, self) < reach && world.terrain.isLand(decor.x, decor.y)).sort((a, b) => distance(a, self) - distance(b, self));
  for (const decor of byDistance) {
    const { def } = decor;
    // On va à la gamelle quand on a faim, pas pour passer le temps.
    if (def.use?.action === 'eat' || nearest.has(def.id) || (forSleep && !isBed(world, def))) continue;
    const leisure = reserve(world, self, decor);
    if (leisure) nearest.set(def.id, { leisure, weight: appeal(world, self, def) / (1 + distance(decor, self) / 200) });
  }
  const options = [...nearest.values()];
  let draw = Math.random() * options.reduce((sum, { weight }) => sum + weight, 0);
  return options.find(({ weight }) => (draw -= weight) <= 0)?.leisure ?? null;
}

/** Une place à la gamelle la plus proche, où qu'elle soit dans le ranch. */
export function findMeal(world: World, self: Actor): Leisure | null {
  const bowls = world.decor.filter(isBowl).sort((a, b) => distance(a, self) - distance(b, self));
  for (const bowl of bowls) {
    const place = reserve(world, self, bowl);
    if (place) return place;
  }
  return null;
}

export const isBowl = ({ def }: DecorInstance): boolean => def.use?.action === 'eat';

/** On dort sur un lit à toute heure, et près d'un feu la nuit. */
const isBed = (world: World, { use }: DecorDef): boolean => use?.action === 'nap' || (use?.action === 'warm' && world.isNightTime);

/** Une place libre et accessible, au hasard, de cette décoration. */
export function reserve(world: World, self: Actor, decor: DecorInstance): Leisure | null {
  const { def } = decor;
  if (!def.use) return null;
  const { action } = def.use;
  const { hitboxRadius } = self.species;
  const isSmall = hitboxRadius <= SMALL_ENOUGH;
  if (action === 'hide' && !isSmall) return null;
  // Trop grande pour s'installer dessus, elle se met devant.
  const spots = isSmall || def.use.spots.every(({ z }) => z === 0) ? def.use.spots : around(def);
  const start = Math.floor(Math.random() * spots.length);
  for (let turn = 0; turn < spots.length; turn++) {
    const index = (start + turn) % spots.length;
    const spot = spots[index]!;
    if (world.actors.some(({ leisure }) => leisure?.index === index && isAt(leisure, decor))) continue;
    const place = settle(world, decor, spot, Math.max(0, hitboxRadius - 10), action === 'hide');
    if (place) return { def, action, decor: { x: decor.x, y: decor.y }, index, ...place, isOver: false };
  }
  return null;
}

/** Vrai tant que la décoration réservée se trouve toujours là. */
export const isStanding = (world: World, leisure: Leisure): boolean => world.decor.some((decor) => decor.def.id === leisure.def.id && isAt(leisure, decor));

/** Places par défaut : à gauche, à droite et devant. */
export function around({ collider }: Pick<DecorDef, 'collider'>): UseSpot[] {
  const side = (collider?.width ?? 12) / 2 + 15;
  return [
    { x: -side, y: 3, z: 0 },
    { x: side, y: 3, z: 0 },
    { x: 0, y: 17, z: 0 },
  ];
}

const isAt = ({ decor }: Leisure, { x, y }: Point): boolean => decor.x === x && decor.y === y;

function settle(world: World, decor: DecorInstance, spot: UseSpot, girth: number, isInside: boolean): Pick<Leisure, 'approach' | 'seat' | 'height'> | null {
  const { terrain } = world;
  if (spot.z > 0 || isInside) {
    const seat = { x: decor.x + spot.x, y: decor.y + spot.y };
    const approach = terrain.nearestWalkable({ x: seat.x, y: decor.y + 12 });
    return distance(approach, seat) < JUMP_LENGTH ? { approach, seat, height: spot.z } : null;
  }
  const wanted = { x: decor.x + spot.x + Math.sign(spot.x) * girth, y: decor.y + spot.y + (spot.x === 0 ? girth : 0) };
  const seat = terrain.nearestWalkable(wanted);
  return distance(seat, wanted) < GROUND_SLACK ? { approach: seat, seat, height: 0 } : null;
}

/** Envie qu'a cette créature d'une décoration, selon ses types, ses besoins et l'heure. */
function appeal(world: World, { species, record }: Actor, { use, glow }: DecorDef): number {
  const { action, types } = use!;
  const { hour } = world.clock;
  const isDark = world.ambience && (hour >= 17 || hour < 7);
  const taste = use!.appeal * (types.some((type) => species.types.includes(type)) ? FAVORITE_TYPE : 1);
  switch (action) {
    case 'nap':
      return taste * clamp(2.2 - record.energy * 2.2, 0.15, 2);
    case 'warm':
      return taste * (isDark ? 2.5 : 0.6);
    case 'snack':
      return taste * (record.hunger > 0.3 ? 1.6 : 0.3);
    case 'admire':
      return taste * (glow > 0 && isDark ? 2 : 1);
    default:
      return taste;
  }
}
