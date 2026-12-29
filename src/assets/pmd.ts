import type { Direction } from '../core/types';

export type PmdAnimName = 'Idle' | 'Walk' | 'Sleep' | 'Hop' | 'EventSleep';

export interface PmdAnimEntry {
  name: string;
  fileName: string;
  frameWidth: number;
  frameHeight: number;
  /** Durée de chaque frame en secondes (convertie depuis les ticks à 60 FPS de PMD). */
  durationsSec: number[];
}

export interface PmdAnimData {
  shadowSize: number;
  anims: Map<string, PmdAnimEntry>;
}

/**
 * Correspondance entre l'octant trigonométrique (0=E, 1=SE, 2=S, 3=SO, 4=O, 5=NO, 6=N, 7=NE)
 * et l'ordre des lignes des planches 8 directions PMDCollab :
 * 0=Bas, 1=Bas-Droite, 2=Droite, 3=Haut-Droite, 4=Haut, 5=Haut-Gauche, 6=Gauche, 7=Bas-Gauche.
 */
const OCTANT_TO_PMD_ROW = [2, 1, 0, 7, 6, 5, 4, 3] as const;

const CARDINAL_TO_PMD_ROW: Record<Direction, number> = {
  down: 0,
  right: 2,
  up: 4,
  left: 6,
};

/** Ligne 8 directions (0..7) la plus proche d'un vecteur de mouvement. */
export function pmdDirectionFromVector(dx: number, dy: number): number {
  const octant = (Math.round(Math.atan2(dy, dx) / (Math.PI / 4)) + 8) % 8;
  return OCTANT_TO_PMD_ROW[octant]!;
}

/** Cosinus de l'écart sous lequel on garde sa direction : un peu plus que le demi-secteur, pour ne pas hésiter entre deux. */
const SAME_WAY = Math.cos((Math.PI / 180) * 31);

/** Le même, pour qui suit un chemin sinueux : il ne tourne pas la tête à chaque petit coude. */
export const WINDING = Math.cos((Math.PI / 180) * 42);

/** La direction de qui va par là ; à peu de chose près, il garde la sienne. */
export function steer(direction8: number, dx: number, dy: number, sameWay = SAME_WAY): number {
  const angle = (direction8 * Math.PI) / 4;
  return dx * Math.sin(angle) + dy * Math.cos(angle) > Math.hypot(dx, dy) * sameWay ? direction8 : pmdDirectionFromVector(dx, dy);
}

/** Un huitième de tour vers cette orientation, par le plus court. */
export const twist = (from: number, to: number): number => (from + Math.sign(((to - from + 12) % 8) - 4) + 8) % 8;

/** Secondes entre deux huitièmes de tour, pour qui se retourne sans se presser. */
export const TWIST = 0.09;

/** Ligne PMD correspondant à une direction cardinale. */
export function pmdDirectionFromCardinal(direction: Direction): number {
  return CARDINAL_TO_PMD_ROW[direction];
}

interface RawPmdAnim {
  name: string;
  copyOf: string | null;
  frameWidth: number;
  frameHeight: number;
  durations: number[];
}

/** Parse un fichier AnimData.xml de PMDCollab/SpriteCollab en résolvant les chaînes <CopyOf>. */
export function parsePmdAnimData(xmlText: string): PmdAnimData {
  const doc = new DOMParser().parseFromString(xmlText, 'application/xml');
  const parserError = doc.querySelector('parsererror');
  if (parserError) throw new Error('AnimData.xml invalide');

  const shadowText = doc.querySelector('AnimData > ShadowSize')?.textContent?.trim();
  const shadowSize = shadowText ? Math.max(0, Number.parseInt(shadowText, 10) || 0) : 1;

  const rawByName = new Map<string, RawPmdAnim>();
  for (const node of doc.querySelectorAll('AnimData > Anims > Anim')) {
    const name = node.querySelector(':scope > Name')?.textContent?.trim();
    if (!name) continue;
    const copyOf = node.querySelector(':scope > CopyOf')?.textContent?.trim() || null;
    const frameWidth = Number.parseInt(node.querySelector(':scope > FrameWidth')?.textContent?.trim() ?? '', 10) || 0;
    const frameHeight = Number.parseInt(node.querySelector(':scope > FrameHeight')?.textContent?.trim() ?? '', 10) || 0;
    const durations: number[] = [];
    for (const durNode of node.querySelectorAll(':scope > Durations > Duration')) {
      const ticks = Number.parseInt(durNode.textContent?.trim() ?? '', 10);
      if (Number.isFinite(ticks) && ticks > 0) durations.push(ticks);
    }
    rawByName.set(name, { name, copyOf, frameWidth, frameHeight, durations });
  }

  const anims = new Map<string, PmdAnimEntry>();
  const resolveTarget = (startName: string): RawPmdAnim | null => {
    const visited = new Set<string>();
    let current = rawByName.get(startName);
    while (current) {
      if (visited.has(current.name)) return null;
      visited.add(current.name);
      if (!current.copyOf) return current;
      current = rawByName.get(current.copyOf);
    }
    return null;
  };

  for (const name of rawByName.keys()) {
    const resolved = resolveTarget(name);
    if (!resolved || resolved.frameWidth <= 0 || resolved.frameHeight <= 0 || resolved.durations.length === 0) continue;
    anims.set(name, {
      name,
      fileName: `${resolved.name}-Anim.png`,
      frameWidth: resolved.frameWidth,
      frameHeight: resolved.frameHeight,
      durationsSec: resolved.durations.map((ticks) => Math.max(1 / 60, ticks / 60)),
    });
  }

  return { shadowSize, anims };
}
