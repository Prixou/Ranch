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

/** Places à occuper autour de `center`, en ronde(s) concentrique(s) ou en file(s). */
export function formationSlots(formation: Formation, center: Point, count: number, terrain: Terrain): Point[] {
  const slots = formation === 'circle' ? circleSlots(center, count) : lineSlots(center, count);
  return slots.map((slot) => terrain.nearestReachable(slot));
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
