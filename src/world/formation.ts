import { distance, TAU } from '../core/math';
import type { Point } from '../core/types';
import type { Actor } from './actor';
import type { Terrain } from './terrain';

export const FORMATIONS = ['circle', 'line'] as const;
export type Formation = (typeof FORMATIONS)[number];

const SPACING = 44;
const MIN_RADIUS = 48;
const MAX_RADIUS = 104;
const ROW_LENGTH = 9;
/** La vue est inclinée : un cercle au sol paraît aplati à l'écran. */
const FLATTENING = 0.68;
const MAX_SHIFTS = 5;
/** Écart minimal entre deux places : plus près, une créature en cacherait une autre. */
const MIN_GAP = 26;
const SPIRAL_STEPS = 1200;
const GOLDEN_ANGLE = Math.PI * (3 - Math.sqrt(5));

/**
 * Places à occuper autour de `target`, en ronde(s) concentrique(s) ou en file(s). Trop près d'un bord,
 * toute la formation se décale, puis chaque place encore gênée se cherche un coin libre.
 */
export function arrangeFormation(formation: Formation, target: Point, count: number, terrain: Terrain): { center: Point; slots: Point[] } {
  const arrange = formation === 'circle' ? circleSlots : lineSlots;
  let center = target;
  for (let attempt = 0; ; attempt++) {
    const wanted = arrange(center, count);
    const reachable = wanted.map((slot) => terrain.nearestWalkable(slot));
    const shift = {
      x: widest(reachable.map((slot, i) => slot.x - wanted[i]!.x)),
      y: widest(reachable.map((slot, i) => slot.y - wanted[i]!.y)),
    };
    if (attempt === MAX_SHIFTS || Math.hypot(shift.x, shift.y) < 4) return { center: terrain.nearestWalkable(center), slots: spreadOut(reachable, terrain) };
    center = { x: center.x + shift.x, y: center.y + shift.y };
  }
}

/** Plus grand écart en valeur absolue, avec son signe. */
const widest = (gaps: readonly number[]): number => gaps.reduce((best, gap) => (Math.abs(gap) > Math.abs(best) ? gap : best), 0);

/** Écarte les places que le relief a rassemblées au même endroit, en cherchant en spirale autour de chacune. */
function spreadOut(places: readonly Point[], terrain: Terrain): Point[] {
  const taken: Point[] = [];
  for (const place of places) {
    let free = place;
    for (let step = 0; step < SPIRAL_STEPS; step++) {
      const radius = 8 * Math.sqrt(step);
      const spot = { x: place.x + Math.cos(step * GOLDEN_ANGLE) * radius, y: place.y + Math.sin(step * GOLDEN_ANGLE) * radius };
      if (!terrain.isWalkable(spot.x, spot.y) || taken.some((other) => distance(spot, other) < MIN_GAP)) continue;
      free = spot;
      break;
    }
    taken.push(free);
  }
  return taken;
}

function circleSlots(center: Point, count: number): Point[] {
  const slots: Point[] = [];
  let radius = Math.min(MAX_RADIUS, Math.max(MIN_RADIUS, (count * SPACING) / TAU));
  while (slots.length < count) {
    const capacity = Math.max(1, Math.floor((TAU * radius) / SPACING));
    const here = Math.min(capacity, count - slots.length);
    for (let i = 0; i < here; i++) {
      const angle = Math.PI / 2 + (i / here) * TAU;
      slots.push({ x: center.x + Math.cos(angle) * radius, y: center.y + Math.sin(angle) * radius * FLATTENING });
    }
    radius += SPACING;
  }
  return slots;
}

function lineSlots(center: Point, count: number): Point[] {
  const rows = Math.ceil(count / ROW_LENGTH);
  return Array.from({ length: count }, (_, i) => {
    const row = Math.floor(i / ROW_LENGTH);
    const inRow = row === rows - 1 ? count - row * ROW_LENGTH : ROW_LENGTH;
    return {
      x: center.x + ((i % ROW_LENGTH) - (inRow - 1) / 2) * SPACING,
      y: center.y - row * SPACING * 0.8,
    };
  });
}

/** Attribue à chaque créature la place libre la plus proche, les plus proches choisissant d'abord. */
export function assignSlots(actors: readonly Actor[], slots: readonly Point[], center: Point): Map<Actor, Point> {
  const free = [...slots];
  const assignment = new Map<Actor, Point>();
  for (const actor of [...actors].sort((a, b) => distance(a, center) - distance(b, center))) {
    let best = 0;
    for (let i = 1; i < free.length; i++) if (distance(actor, free[i]!) < distance(actor, free[best]!)) best = i;
    const [slot] = free.splice(best, 1);
    if (slot) assignment.set(actor, slot);
  }
  return assignment;
}
