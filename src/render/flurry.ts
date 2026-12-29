import type { SpriteBank } from '../assets/bank';
import { createCanvas } from '../assets/pixels';
import type { SpriteSheet } from '../assets/sheet';
import { turnOf, type Flurry, type Mark } from '../world/flurry';
import type { Camera } from './camera';

/** Un sillon dans la neige : ses bords repoussés, puis son creux. */
const RIDGE = '#f7fbff';
const HOLLOW = ['#c3d8ec', '#b4cce6'] as const;

/** Une planche range ses sortes l'une après l'autre, quatre images chacune. */
const imageOf = (sheet: SpriteSheet, kind: number, turn: number): number => Math.floor((kind * sheet.frameCount) / 4) * 4 + turn;

/** Le sol d'une scène : ce qui tombe s'y imprime une fois pour toutes, au pixel près. */
export class LitterLayer {
  private canvas: HTMLCanvasElement | null = null;
  private context!: CanvasRenderingContext2D;
  private marks: readonly Mark[] | null = null;
  private stamped = 0;

  draw(context: CanvasRenderingContext2D, camera: Camera, bank: SpriteBank, { marks, opacity }: Flurry, width: number, height: number): void {
    if (marks.length === 0 || opacity <= 0) {
      if (marks.length === 0) this.canvas = null;
      return;
    }
    if (!this.canvas || this.marks !== marks || this.canvas.width !== width || this.canvas.height !== height) {
      [this.canvas, this.context] = createCanvas(width, height);
      this.marks = marks;
      this.stamped = 0;
    }
    this.stamp(bank, marks.slice(this.stamped));
    this.stamped = marks.length;
    const view = camera.visibleArea();
    const [x, y] = [Math.max(0, Math.floor(view.x)), Math.max(0, Math.floor(view.y))];
    const [w, h] = [Math.min(width - x, Math.ceil(view.width) + 2), Math.min(height - y, Math.ceil(view.height) + 2)];
    if (w <= 0 || h <= 0) return;
    const at = camera.toScreen({ x, y });
    context.globalAlpha = opacity;
    context.drawImage(this.canvas, x, y, w, h, Math.round(at.x), Math.round(at.y), w * camera.zoom, h * camera.zoom);
    context.globalAlpha = 1;
  }

  private stamp(bank: SpriteBank, marks: readonly Mark[]): void {
    const { context } = this;
    // Les bords d'abord, puis les creux : le sillon reste d'un seul tenant.
    for (const mark of marks) if ('groove' in mark) this.ellipse(mark.x, mark.y, mark.groove + 2, RIDGE, true);
    for (const mark of marks) {
      if ('groove' in mark) {
        this.ellipse(mark.x, mark.y, mark.groove, HOLLOW[1]);
        this.ellipse(mark.x, mark.y + 1, mark.groove - 1.4, HOLLOW[0]);
        continue;
      }
      const sheet = bank.item(mark.item);
      if (sheet.isMissing) continue;
      const source = sheet.frameRect(imageOf(sheet, mark.kind, mark.turn), 'down');
      context.drawImage(sheet.image, source.x, source.y, source.width, source.height, Math.round(mark.x - source.width / 2), Math.round(mark.y - source.height / 2), source.width, source.height);
    }
  }

  /** Un rond vu de biais, ligne par ligne : jamais de bord flou. `isUnder` : sans recouvrir ce qui est déjà creusé. */
  private ellipse(cx: number, cy: number, r: number, color: string, isUnder = false): void {
    const { context } = this;
    context.globalCompositeOperation = isUnder ? 'destination-over' : 'source-over';
    context.fillStyle = color;
    const tall = r * 0.52;
    for (let y = Math.ceil(-tall); y <= tall; y++) {
      const half = Math.round(r * Math.sqrt(Math.max(0, 1 - (y / tall) ** 2)));
      if (half > 0) context.fillRect(Math.round(cx) - half, Math.round(cy) + y, half * 2, 1);
    }
    context.globalCompositeOperation = 'source-over';
  }
}

/** Ce qui vole encore : par-dessus tout le monde. */
export function drawFlakes(context: CanvasRenderingContext2D, camera: Camera, bank: SpriteBank, { flakes }: Flurry): void {
  for (const flake of flakes) {
    const { item, x, y, z, t, kind } = flake;
    if (t < 0) continue;
    const sheet = bank.item(item);
    if (sheet.isMissing) continue;
    const source = sheet.frameRect(imageOf(sheet, kind, turnOf(flake)), 'down');
    const at = camera.toScreen({ x: Math.round(x), y: Math.round(y - z) });
    const [width, height] = [source.width * camera.zoom, source.height * camera.zoom];
    if (at.x < -width || at.y < -height || at.x > camera.width + width || at.y > camera.height + height) continue;
    context.drawImage(sheet.image, source.x, source.y, source.width, source.height, Math.round(at.x - width / 2), Math.round(at.y - height / 2), width, height);
  }
}
