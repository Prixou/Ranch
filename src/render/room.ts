import { createCanvas, repeatTile, type ImageSource } from '../assets/pixels';
import type { Rect } from '../core/types';
import type { Camera } from './camera';

/** Épaisseur des murs que l'on voit par la tranche, autour de la pièce. */
const EDGE = 10;
const PLINTH = 9;
/** Au-delà, ce qui sépare deux pièces n'est plus un mur. */
const THICKEST = 40;
/** De quoi rejoindre le mur de la pièce d'après, une case plus loin. */
const JOINT = 30;
/** Hauteur de mur visible au-dessus d'une ouverture de côté. */
const JAMB = 34;
const OUTSIDE = '#1b1220';

interface Plan {
  rooms: readonly Rect[];
  passages: readonly Rect[];
  /** Hauteur du mur du fond de chaque pièce. */
  wall: number;
}

/** Sol de la maison, peint une seule fois : murs du fond et plinthes, planchers, tranche des autres murs, et ouvertures d'une pièce à l'autre. */
export class RoomLayer {
  private readonly surface: HTMLCanvasElement;
  private readonly context: CanvasRenderingContext2D;

  constructor(
    { rooms, passages, wall }: Plan,
    private readonly paper: ImageSource | null,
    private readonly floor: ImageSource | null,
  ) {
    const [right, bottom] = [Math.max(...rooms.map(({ x, width }) => x + width)), Math.max(...rooms.map(({ y, height }) => y + height))];
    [this.surface, this.context] = createCanvas(right + EDGE * 2, bottom + EDGE * 2);
    this.context.translate(EDGE, EDGE);
    for (const room of rooms) this.paintFrame(room);
    for (const room of rooms) this.paintRoom(room, wall);
    this.fillWalls(rooms);
    for (const passage of passages) {
      if (passage.height > passage.width && passage.height > wall) this.paintArch(passage, wall);
      else this.paintDoorway(passage);
    }
  }

  private band(color: string, x: number, y: number, width: number, height: number): void {
    this.context.fillStyle = color;
    this.context.fillRect(x, y, width, height);
  }

  private tile(image: ImageSource | null, plain: string, area: Rect): void {
    const { context } = this;
    context.save();
    context.beginPath();
    context.rect(area.x, area.y, area.width, area.height);
    context.clip();
    // Partout le même quadrillage : les lames du plancher se suivent d'une pièce à l'autre.
    const [dx, dy] = image ? [area.x % image.width, area.y % image.height] : [0, 0];
    if (image) repeatTile(context, image, { x: area.x - dx, y: area.y - dy, width: area.width + dx, height: area.height + dy });
    else this.band(plain, area.x, area.y, area.width, area.height);
    context.restore();
  }

  /** Entre deux pièces voisines, le mur est plein. */
  private fillWalls(rooms: readonly Rect[]): void {
    // Un mur s'arrête au bord de la maison, ou rejoint celui de la pièce d'après.
    const reach = (sides: readonly Rect[], x: number, y: number): number => (rooms.some((room) => !sides.includes(room) && x > room.x - THICKEST && x < room.x + room.width + THICKEST && y > room.y && y < room.y + room.height) ? JOINT : EDGE - 2);
    for (const a of rooms) {
      for (const b of rooms) {
        const [left, right] = [a.x + a.width + 2, b.x - 2];
        const [high, low] = [Math.max(a.y, b.y), Math.min(a.y + a.height, b.y + b.height)];
        const [top, bottom] = [high - reach([a, b], left, high - THICKEST), low + reach([a, b], left, low + THICKEST)];
        if (right > left && right - left <= THICKEST && bottom > top) this.paintWallTop(left, top, right - left, bottom - top);
        const [head, foot] = [a.y + a.height + 2, b.y - 2];
        const [from, to] = [Math.max(a.x, b.x) - EDGE + 2, Math.min(a.x + a.width, b.x + b.width) + EDGE - 2];
        if (foot > head && foot - head <= THICKEST && to > from) this.paintWallTop(from, head, to - from, foot - head);
      }
    }
  }

  private paintWallTop(x: number, y: number, width: number, height: number): void {
    this.band('#8a5636', x, y, width, height);
    if (width > height) {
      this.band('#c98a52', x, y, width, 3);
      this.band('#5d3627', x, y + height - 2, width, 2);
    } else {
      this.band('#a96c40', x, y, 3, height);
      this.band('#5d3627', x + width - 2, y, 2, height);
    }
  }

  /** La tranche des murs : du bois clair, éclairé d'en haut à gauche. */
  private paintFrame({ x, y, width, height }: Rect): void {
    const [left, top, across, down] = [x - EDGE, y - EDGE, width + EDGE * 2, height + EDGE * 2];
    this.band('#3b2436', left, top, across, down);
    this.band('#8a5636', left + 2, top + 2, across - 4, down - 4);
    this.band('#c98a52', left + 2, top + 2, across - 4, 3);
    this.band('#a96c40', left + 2, top + 5, 3, down - 7);
    this.band('#5d3627', x - 2, y - 2, width + 4, height + 4);
  }

  private paintRoom({ x, y, width, height }: Rect, wall: number): void {
    this.tile(this.paper, '#f3e0b8', { x, y, width, height: wall });
    this.tile(this.floor, '#c5955c', { x, y: y + wall, width, height: height - wall });
    // Corniche, plinthe, puis l'ombre du mur sur le plancher.
    this.band('rgb(60 30 40 / 28%)', x, y, width, 10);
    this.band('#8a5636', x, y, width, 5);
    this.band('#c98a52', x, y, width, 2);
    this.paintPlinth(x, y + wall, width);
    this.band('rgb(50 25 50 / 30%)', x, y + wall, width, 5);
    this.band('rgb(50 25 50 / 16%)', x, y + wall + 5, width, 5);
    this.band('rgb(50 25 50 / 22%)', x, y, 4, height);
  }

  private paintPlinth(x: number, foot: number, width: number): void {
    this.band('#5d3627', x, foot - PLINTH - 1, width, PLINTH + 1);
    this.band('#c98a52', x, foot - PLINTH, width, 2);
    this.band('#a96c40', x, foot - PLINTH + 2, width, PLINTH - 4);
  }

  /** Ouverture dans le mur d'à côté : son épaisseur se voit au-dessus du passage, face à nous. */
  private paintDoorway({ x, y, width, height }: Rect): void {
    const [left, across] = [x - 2, width + 4];
    this.tile(this.floor, '#c5955c', { x: left, y, width: across, height });
    this.band('#3b2436', left, y - JAMB - 1, across, JAMB + 1);
    this.tile(this.paper, '#f3e0b8', { x: left + 2, y: y - JAMB, width: across - 4, height: JAMB });
    this.band('rgb(60 30 40 / 14%)', left + 2, y - JAMB, across - 4, JAMB);
    this.band('rgb(60 30 40 / 28%)', left + 2, y - JAMB, across - 4, 4);
    this.paintPlinth(left + 2, y, across - 4);
    this.band('rgb(50 25 50 / 32%)', left, y, across, 6);
    this.band('rgb(50 25 50 / 16%)', left, y + 6, across, 5);
    // Le mur reprend au ras du sol, de l'autre côté du passage.
    this.band('#3b2436', left, y + height - 1, across, 2);
    this.band('#c98a52', left, y + height + 1, across, 3);
  }

  /** Ouverture dans le mur du fond : deux montants, un linteau tout en haut, et le plancher qui passe dessous. */
  private paintArch({ x, y, width, height }: Rect, wall: number): void {
    const foot = y + height;
    const head = foot - wall;
    this.tile(this.floor, '#c5955c', { x, y: y - 2, width, height: height + 2 });
    // Dans l'épaisseur du mur, puis sous le linteau.
    this.band('#3b2436', x - 2, y, 2, head - y);
    this.band('#3b2436', x + width, y, 2, head - y);
    this.band('rgb(50 25 50 / 22%)', x, y, 5, height);
    this.band('rgb(50 25 50 / 34%)', x, head + 5, width, 8);
    this.band('rgb(50 25 50 / 18%)', x, head + 13, width, 9);
    this.paintPost(x - 7, head, wall);
    this.paintPost(x + width, head, wall);
    this.band('#3b2436', x - 10, head - 4, width + 20, 12);
    this.band('#c98a52', x - 9, head - 3, width + 18, 2);
    this.band('#a96c40', x - 9, head - 1, width + 18, 6);
    this.band('#7a4a30', x - 9, head + 5, width + 18, 2);
  }

  private paintPost(x: number, y: number, height: number): void {
    this.band('#3b2436', x - 1, y, 9, height);
    this.band('#a96c40', x, y, 7, height - 1);
    this.band('#c98a52', x, y, 2, height - 1);
    this.band('#7a4a30', x + 5, y, 2, height - 1);
  }

  draw(context: CanvasRenderingContext2D, camera: Camera): void {
    const { surface } = this;
    const { zoom, originX, originY } = camera;
    context.fillStyle = OUTSIDE;
    context.fillRect(0, 0, camera.width, camera.height);
    context.drawImage(surface, originX - EDGE * zoom, originY - EDGE * zoom, surface.width * zoom, surface.height * zoom);
  }
}
