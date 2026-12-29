import { createCanvas } from '../assets/pixels';
import type { Rect } from '../core/types';
import { CELL, openCells } from '../world/cells';
import type { World } from '../world/world';
import type { Camera } from './camera';

const [CHALK, SHADE] = ['#fff6dc', '#2a1a2c'];
/** Un trait en pointillés, qui se croise franchement aux coins. */
const isDrawn = (i: number): boolean => i < 4 || i > CELL - 4 || (i + 2) % 8 < 4;
const OPACITY = 0.62;

/** Le quadrillage tracé au sol quand on décore case par case, peint une seule fois. */
export class CellLayer {
  private readonly surface: HTMLCanvasElement;
  readonly terrain: World['terrain'];

  constructor(
    world: World,
    readonly isOnWall: boolean,
  ) {
    const { terrain } = world;
    this.terrain = terrain;
    const [surface, context] = createCanvas(terrain.width + 2, terrain.height + 2);
    this.surface = surface;
    const strips = openCells(world, isOnWall);
    // Le même trait deux fois : en sombre juste à côté, il se lit aussi sur la neige et les tapis clairs.
    for (const [color, shift] of [[SHADE, 1], [CHALK, 0]] as const) {
      context.fillStyle = color;
      for (const { x, y, width, height } of strips) {
        for (let i = 0; i <= width; i++) if (isDrawn(i % CELL)) for (const edge of [y, y + height]) context.fillRect(x + i + shift, edge + shift, 1, 1);
        for (let column = 0; column <= width; column += CELL) for (let i = 0; i < height; i++) if (isDrawn(i)) context.fillRect(x + column + shift, y + i + shift, 1, 1);
      }
    }
  }

  draw(context: CanvasRenderingContext2D, camera: Camera): void {
    const { surface } = this;
    const corner = camera.toScreen({ x: 0, y: 0 });
    context.globalAlpha = OPACITY;
    context.drawImage(surface, Math.round(corner.x), Math.round(corner.y), surface.width * camera.zoom, surface.height * camera.zoom);
    context.globalAlpha = 1;
  }
}

/** Les cases que l'objet en main va occuper : dorées s'il y a la place, rouges sinon. */
export function drawCells(context: CanvasRenderingContext2D, camera: Camera, { x, y, width, height }: Rect, isBlocked: boolean): void {
  const at = camera.toScreen({ x, y });
  const [left, top, pixel] = [Math.round(at.x), Math.round(at.y), camera.zoom];
  const [wide, high] = [width * pixel, height * pixel];
  context.fillStyle = isBlocked ? '#e0455f' : '#ffd25a';
  context.globalAlpha = 0.34;
  context.fillRect(left, top, wide, high);
  context.globalAlpha = 0.95;
  for (const [dx, dy, w, h] of [[0, 0, wide, pixel], [0, high - pixel, wide, pixel], [0, pixel, pixel, high - pixel * 2], [wide - pixel, pixel, pixel, high - pixel * 2]] as const) context.fillRect(left + dx, top + dy, w, h);
  context.globalAlpha = 1;
}
