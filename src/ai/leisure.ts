import { clamp, distance, weighted } from '../core/math';
import { GAME_ACTIONS, type DecorDef, type GameAction, type LeisureAction, type Point, type UseSpot } from '../core/types';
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
/** Par-dessus un accoudoir ou un bord de lit. */
const CLIMB_LENGTH = 64;
const FAVORITE_HOME = 3;
/** Reposée devant ce qui se regarde ou se sent, une créature nous tournerait le dos et le cacherait : à moins de tant de pixels près, elle se met à côté. */
const SIDEWAYS = 26;
/** Sous la pluie, un abri passe avant presque tout le reste. */
const SHELTER_APPEAL = 9;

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
  /** Où elle retombe quand le joueur la pose dessus : elle n'a pas à s'y rendre. */
  landing: UseSpot | null;
  /** Une caresse pendant le jeu l'encourage. */
  isCheered: boolean;
  /** Mémoire d'un jeu : son étape et le temps qu'elle a duré, les tours déjà faits, et ce que chaque étape veut retenir. */
  phase: string;
  since: number;
  rounds: number;
  count: number;
  span: number;
  from: Point;
}

/** Largeur au-delà de laquelle un animal ne tient pas sur ce jeu, en pixels du monde. */
const WIDEST: Record<GameAction, number> = { slide: 38, bounce: 50, splash: 42, dive: 50, dig: 50, swing: 36, seesaw: 38 };

export const isGame = (action: LeisureAction | undefined): action is GameAction => (GAME_ACTIONS as readonly string[]).includes(action ?? '');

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
  shelter: { label: 's’abrite de la pluie', duration: [16, 30] },
  slide: { label: 'fait du toboggan', duration: [18, 32] },
  bounce: { label: 'saute, saute, saute', duration: [9, 16] },
  splash: { label: 'barbote', duration: [14, 24] },
  dive: { label: 'plonge et replonge', duration: [12, 20] },
  dig: { label: 'creuse dans le sable', duration: [10, 17] },
  swing: { label: 'se balance', duration: [12, 22] },
  seesaw: { label: 'fait de la bascule', duration: [16, 28] },
};

/** Choisit une décoration dont profiter ; `forSleep` ne garde que les endroits où dormir. */
export function findLeisure(world: World, self: Actor, forSleep = false): Leisure | null {
  const reach = forSleep || wantsShelter(world, self) ? BED_REACH : REACH;
  // De chaque sorte, seule la plus proche compte : un pré fleuri n'éclipse pas l'unique banc.
  const nearest = new Map<string, { leisure: Leisure; weight: number }>();
  // Ce qui pousse derrière la clôture reste hors d'atteinte ; à la plage, un poisson ne va pas s'installer sur une serviette.
  const byDistance = world.decor.filter((decor) => decor.def.use && distance(decor, self) < reach && world.terrain.isLand(decor.x, decor.y) && world.isAtEase(self.species, decor)).sort((a, b) => distance(a, self) - distance(b, self));
  for (const decor of byDistance) {
    const { def } = decor;
    if (nearest.has(def.id) || (forSleep && !isBed(world, def)) || world.guests.isLongingFor(self, def.id)) continue;
    const leisure = reserve(world, self, decor);
    if (leisure) nearest.set(def.id, { leisure, weight: (leisure.action === 'shelter' ? SHELTER_APPEAL : appeal(world, self, def)) / (1 + distance(decor, self) / 200) });
  }
  return weighted([...nearest.values()], ({ weight }) => weight)?.leisure ?? null;
}

/** Il pleut, et elle n'est pas de celles qui adorent ça. */
export const wantsShelter = (world: World, { species }: Actor): boolean => world.sky.isWet && !world.sky.suits(species);

/** On dort sur un lit à toute heure, et près d'un feu la nuit. */
const isBed = (world: World, { use }: DecorDef): boolean => use?.action === 'nap' || (use?.action === 'warm' && world.isNightTime);

/** Une place libre et accessible de cette décoration : au hasard, ou la plus proche de `near`. */
export function reserve(world: World, self: Actor, decor: DecorInstance, near?: Point): Leisure | null {
  const { def } = decor;
  if (!def.use) return null;
  const action = def.use.isShelter && wantsShelter(world, self) ? 'shelter' : def.use.action;
  if (action === 'shelter' && !wantsShelter(world, self)) return null;
  const { hitboxRadius, body, size } = self.species;
  const isSmall = hitboxRadius <= SMALL_ENOUGH;
  if (action === 'hide' && !isSmall) return null;
  if (isGame(action) && (!isSmall || widthOf(self) > WIDEST[action])) return null;
  // Trop grande pour s'installer dessus, elle se met devant.
  const spots = isSmall || def.use.spots.every(({ z }) => z === 0) ? def.use.spots : around(def);
  const start = Math.floor(Math.random() * spots.length);
  const order = spots.map((_, turn) => (start + turn) % spots.length);
  const isSight = action === 'admire' || action === 'sniff';
  const gap = (index: number): number => (near ? Math.abs(decor.x + spots[index]!.x - near.x) + (isSight && spots[index]!.x === 0 ? SIDEWAYS : 0) : 0);
  for (const index of order.sort((a, b) => gap(a) - gap(b))) {
    const spot = spots[index]!;
    if (world.actors.some(({ leisure }) => leisure?.index === index && isAt(leisure, decor))) continue;
    const place = settle(world, decor, spot, Math.max(0, hitboxRadius - 10), action === 'hide' ? body.front.below * size : null);
    if (place) return { def, action, decor: { x: decor.x, y: decor.y }, index, ...place, isOver: false, landing: null, isCheered: false, phase: '', since: 0, rounds: 0, count: -1, span: 0, from: { x: 0, y: 0 } };
  }
  return null;
}

/** Place que prend un animal en largeur, entre sa vue de face et sa vue de profil, en pixels du monde. */
export const widthOf = ({ species: { body, size } }: Actor): number => ((body.front.width + body.side.width) / 2) * size;

/** La décoration réservée, tant qu'elle se trouve toujours là. */
export const pieceOf = (world: World, leisure: Leisure): DecorInstance | undefined => world.decor.find((decor) => decor.def === leisure.def && isAt(leisure, decor));
export const isStanding = (world: World, leisure: Leisure): boolean => pieceOf(world, leisure) !== undefined;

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

/** `tuck` : de combien reculer, caché derrière un buisson, pour que les pattes ne dépassent pas dessous. */
function settle(world: World, decor: DecorInstance, spot: UseSpot, girth: number, tuck: number | null): Pick<Leisure, 'approach' | 'seat' | 'height'> | null {
  const { terrain } = world;
  if (spot.z > 0 || tuck !== null) {
    const seat = { x: decor.x + spot.x, y: decor.y + spot.y - (spot.y < 0 ? (tuck ?? 0) : 0) };
    const { width, height } = decor.def.collider ?? { width: 0, height: 0 };
    // Vu de dos, un siège s'aborde par derrière lui, ou par le côté.
    const doors = spot.z > 0 && spot.y < 0 ? [{ x: seat.x, y: decor.y - height - 10 }, { x: decor.x - width / 2 - 12, y: seat.y }, { x: decor.x + width / 2 + 12, y: seat.y }] : [{ x: seat.x, y: decor.y + 12 }];
    const approach = doors.map((door) => terrain.nearestWalkable(door)).sort((a, b) => distance(a, seat) - distance(b, seat))[0]!;
    return distance(approach, seat) < (spot.y < 0 ? CLIMB_LENGTH : JUMP_LENGTH) ? { approach, seat, height: spot.z } : null;
  }
  const wanted = { x: decor.x + spot.x + Math.sign(spot.x) * girth, y: decor.y + spot.y + (spot.x === 0 ? girth : 0) };
  const seat = terrain.nearestWalkable(wanted);
  return distance(seat, wanted) < GROUND_SLACK ? { approach: seat, seat, height: 0 } : null;
}

/** Envie qu'a cette créature d'une décoration, selon le lieu d'où elle vient, ses besoins et l'heure. */
function appeal(world: World, { species, record }: Actor, { use, glow }: DecorDef): number {
  const { action, homes } = use!;
  const { hour } = world.clock;
  const isDark = world.ambience && (hour >= 17 || hour < 7);
  const taste = use!.appeal * (homes.includes(species.home) ? FAVORITE_HOME : 1);
  switch (action) {
    case 'nap':
      return taste * clamp(2.2 - record.energy * 2.2, 0.15, 2);
    case 'warm':
      return taste * (world.sky.isCold ? 3 : isDark ? 2.5 : 0.6);
    case 'admire':
      return taste * (glow > 0 && isDark ? 2 : 1);
    case 'splash':
      // L'hiver, seuls les plus vaillants se baignent encore.
      return taste * (world.sky.season?.id === 'winter' ? 0.2 : 1);
    default:
      return taste;
  }
}
