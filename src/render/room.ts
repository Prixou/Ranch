import { createCanvas, repeatTile, type ImageSource } from '../assets/pixels';
import type { Camera } from './camera';

/** Épaisseur des murs que l'on voit par la tranche, autour de la pièce. */
const EDGE = 10;
const PLINTH = 9;
const OUTSIDE = '#1b1220';

/** Sol d'une pièce, peint une seule fois : le mur du fond et sa plinthe, le plancher, et la tranche des autres murs. */
export class RoomLayer {
  private readonly surface: HTMLCanvasElement;

  constructor({ width, height, wall }: { width: number; height: number; wall: number }, paper: ImageSource | null, floor: ImageSource | null) {
    const [canvas, context] = createCanvas(width + EDGE * 2, height + EDGE * 2);
    this.surface = canvas;
    const band = (color: string, x: number, y: number, w: number, h: number): void => {
      context.fillStyle = color;
      context.fillRect(x, y, w, h);
    };
    band('#3b2436', 0, 0, canvas.width, canvas.height);
    // La tranche des murs : du bois clair, éclairé d'en haut à gauche.
    band('#8a5636', 2, 2, canvas.width - 4, canvas.height - 4);
    band('#c98a52', 2, 2, canvas.width - 4, 3);
    band('#a96c40', 2, 5, 3, canvas.height - 7);
    band('#5d3627', EDGE - 2, EDGE - 2, width + 4, height + 4);
    context.save();
    context.translate(EDGE, EDGE);
    context.beginPath();
    context.rect(0, 0, width, height);
    context.clip();
    const tile = (image: ImageSource | null, plain: string, y: number, h: number): void => {
      context.save();
      context.beginPath();
      context.rect(0, y, width, h);
      context.clip();
      if (image) repeatTile(context, image, { x: 0, y, width, height: h });
      else band(plain, 0, y, width, h);
      context.restore();
    };
    tile(paper, '#f3e0b8', 0, wall);
    tile(floor, '#c5955c', wall, height - wall);
    // Corniche, plinthe, puis l'ombre du mur sur le plancher.
    band('rgb(60 30 40 / 28%)', 0, 0, width, 10);
    band('#8a5636', 0, 0, width, 5);
    band('#c98a52', 0, 0, width, 2);
    band('#5d3627', 0, wall - PLINTH - 1, width, PLINTH + 1);
    band('#c98a52', 0, wall - PLINTH, width, 2);
    band('#a96c40', 0, wall - PLINTH + 2, width, PLINTH - 4);
    band('rgb(50 25 50 / 30%)', 0, wall, width, 5);
    band('rgb(50 25 50 / 16%)', 0, wall + 5, width, 5);
    band('rgb(50 25 50 / 22%)', 0, 0, 4, height);
    context.restore();
  }

  draw(context: CanvasRenderingContext2D, camera: Camera): void {
    const { surface } = this;
    const { zoom, originX, originY } = camera;
    context.fillStyle = OUTSIDE;
    context.fillRect(0, 0, camera.width, camera.height);
    context.drawImage(surface, originX - EDGE * zoom, originY - EDGE * zoom, surface.width * zoom, surface.height * zoom);
  }
}
