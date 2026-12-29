import { clamp } from '../core/math';
import type { DecorDef, Point, Rect } from '../core/types';
import type { World } from './world';

/** Côté d'une case, en pixels du monde : celui des dalles et des clôtures. */
export const CELL = 32;
/** Au ranch, les cases suivent les dalles de chemin, centrées sur un multiple de 32. Dans la maison, elles partent du coin des pièces. */
const SHIFT = 16;
/** Un objet à peine plus large que sa case n'en prend pas une deuxième. */
const SLACK = 8;
/** Case par case, on peut se serrer : de tant devant un voisin, de tant contre un mur. */
export const EASE = { before: 4, wall: 10 };
/** À côté d'un voisin, un objet plus large que sa case se serre davantage : deux fauteuils se touchent. */
export const easeBeside = (width: number): number => clamp(width / 2 - 8, 4, 12);
/** Profondeur de ce qui n'a pas d'emprise au sol : fleurs, herbes, petits riens. */
const SLENDER = 14;
/** Corniche et plinthe, où rien ne s'accroche. */
export const TRIM = { top: 6, bottom: 12 };

type Room = Pick<World, 'wall' | 'rooms' | 'boundsOf'>;

/** Ce qu'un objet occupe au sol (ou au mur), et où tombe son pied dans ce rectangle. */
export function blockOf(world: Room, def: DecorDef): { width: number; depth: number; drop: number } {
  if (def.grid > 0) return { width: CELL, depth: CELL, drop: 0 };
  const { width, height, y } = world.boundsOf(def, { x: 0, y: 0 });
  if (def.mount === 'wall' || def.isFlat) return { width, depth: height, drop: y + height };
  return { width: def.collider?.width ?? width, depth: def.collider?.height ?? SLENDER, drop: 0 };
}

const count = (side: number): number => Math.max(1, Math.ceil((side - SLACK) / CELL));

/** Le milieu des `cells` cases le plus proche ; un nombre pair se centre sur un trait. */
const snap = (value: number, cells: number, shift: number): number => {
  const at = (value - shift) / CELL;
  return (cells % 2 ? Math.floor(at) + 0.5 : Math.ceil(at - 0.5)) * CELL + shift;
};

const shiftOf = ({ wall }: Pick<World, 'wall'>): number => (wall > 0 ? 0 : SHIFT);

/** Une clôture vue de côté se dresse sur le trait, entre deux cases. */
const isUpright = ({ grid, isFlat, collider }: DecorDef): boolean => grid > 0 && !isFlat && !!collider && collider.height > collider.width;

/** Le milieu de ce qu'occupe un objet dont le pied est là. */
export function middleOf(world: Room, def: DecorDef, foot: Point): Point {
  const { depth, drop } = blockOf(world, def);
  return { x: foot.x, y: foot.y + drop - depth / 2 };
}

/** Le pied d'un objet dont le milieu vise ce point, une fois rangé dans ses cases. */
export function cellSpot(world: Room, def: DecorDef, middle: Point): Point {
  const shift = shiftOf(world);
  const { width, depth, drop } = blockOf(world, def);
  const [columns, rows] = [count(width), count(depth)];
  const spot = {
    x: isUpright(def) ? snap(middle.x, 2, shift) : snap(middle.x, columns, shift),
    y: Math.round(snap(middle.y, rows, 0) + depth / 2 - drop),
  };
  const room = world.rooms?.areas.find(({ x, y, width, height }) => middle.x >= x && middle.x <= x + width && middle.y >= y && middle.y <= y + height);
  if (!room) return spot;
  // Toutes ses cases tiennent dans la pièce ; ce qui en déborde un peu se serre contre le bord.
  const floor = room.y + world.wall;
  const bottom = room.y + room.height;
  if (def.mount === 'wall') {
    const [top, base] = [room.y + TRIM.top + depth - drop, floor - TRIM.bottom];
    const hang = (at: number): number => clamp(Math.round(snap(at, rows, 0) + depth / 2 - drop), top, base);
    // Une fois serré entre corniche et plinthe, il peut tomber dans la rangée d'à côté : c'est celle-là qui compte.
    spot.y = hang(hang(middle.y) + drop - depth / 2);
  } else if (middle.y >= floor) {
    const half = (rows * CELL) / 2;
    spot.y = Math.round(clamp(snap(middle.y, rows, 0), floor + half, Math.max(floor + half, bottom - half)) + depth / 2 - drop);
    spot.y = Math.max(spot.y, Math.ceil(floor + depth - (def.isFlat ? 0 : drop)));
  }
  const side = Math.max(width, columns * CELL) / 2;
  if (!isUpright(def) && side * 2 <= room.width) spot.x = Math.round(clamp(spot.x, room.x + side, room.x + room.width - side));
  return spot;
}

/** Les cases qu'un objet posé là occupe. */
export function cellsUnder(world: Room, def: DecorDef, foot: Point): Rect {
  const { width, depth } = blockOf(world, def);
  if (isUpright(def)) return { x: foot.x - 5, y: foot.y - CELL, width: 10, height: CELL };
  const middle = middleOf(world, def, foot);
  const [columns, rows] = [count(width), count(depth)];
  const [x, y] = [snap(middle.x, columns, shiftOf(world)), snap(middle.y, rows, 0)];
  return { x: x - (columns * CELL) / 2, y: y - (rows * CELL) / 2, width: columns * CELL, height: rows * CELL };
}

/** Toutes les cases où l'on peut poser quelque chose : au sol, ou sur les murs du fond. */
export function openCells(world: World, isOnWall: boolean): Rect[] {
  const { terrain, rooms, wall } = world;
  const shift = shiftOf(world);
  const cells: Rect[] = [];
  const strip = (y: number, from: number, to: number, isOpen: (x: number, y: number) => boolean): void => {
    let start: number | null = null;
    for (let x = from; x <= to; x += CELL) {
      const isIn = x < to && isOpen(x + CELL / 2, y + CELL / 2);
      if (isIn) start ??= x;
      else if (start !== null) {
        cells.push({ x: start, y, width: x - start, height: CELL });
        start = null;
      }
    }
  };
  if (rooms) {
    for (const room of rooms.areas) {
      const [top, bottom] = isOnWall ? [room.y, room.y + wall] : [room.y + wall, room.y + room.height];
      for (let y = top; y < bottom; y += CELL) strip(y, room.x, room.x + room.width, () => true);
    }
    return cells;
  }
  const right = shift + Math.ceil((terrain.width - shift) / CELL) * CELL;
  for (let y = 0; y < terrain.height; y += CELL) strip(y, shift - CELL, right, (x, at) => terrain.isLand(x, at));
  return cells;
}
