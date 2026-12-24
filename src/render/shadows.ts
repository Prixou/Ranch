import { createCanvas } from '../assets/pixels';
import { clamp } from '../core/math';
import type { Camera } from './camera';

/** Rapport hauteur / largeur de l'ellipse, cohérent avec la vue inclinée. */
const FLATTENING = 0.42;
const OPACITY = 0.27;
const COLOR = '#1d1433';
/** Hauteur à laquelle l'ombre a fini de rétrécir. */
const FADE_HEIGHT = 80;
/** Du côté opposé au soleil, l'ombre dépasse un peu de l'objet, en part de rayon. */
const LEAN = 0.22;

/** Ombres elliptiques semi-transparentes, dessinées pixel par pixel pour rester nettes. */
export class ShadowPainter {
  private readonly shadows = new Map<number, HTMLCanvasElement>();
  private readonly rings = new Map<number, HTMLCanvasElement>();
  private readonly ripples = new Map<number, HTMLCanvasElement>();

  /** `height` : altitude de l'objet. L'ombre, elle, reste au sol en (x, y). */
  draw(context: CanvasRenderingContext2D, camera: Camera, x: number, y: number, radius: number, height = 0): void {
    if (radius < 1) return;
    const lift = clamp(height / FADE_HEIGHT, 0, 1);
    const size = Math.max(1, Math.round(radius * (1 - lift * 0.35)));
    context.globalAlpha = OPACITY * (1 - lift * 0.45);
    this.stamp(context, camera, x + size * LEAN, y, size, cached(this.shadows, size, () => ellipse(size, false)));
    context.globalAlpha = 1;
  }

  /** Anneau discret sous la créature sélectionnée. */
  drawRing(context: CanvasRenderingContext2D, camera: Camera, x: number, y: number, radius: number): void {
    const size = Math.max(4, Math.round(radius));
    this.stamp(context, camera, x, y, size, cached(this.rings, size, () => ellipse(size, true)));
  }

  /** Ronds dans l'eau autour d'un corps ; `age` : de 0 (naissance) à 1 (effacé). */
  drawRipple(context: CanvasRenderingContext2D, camera: Camera, x: number, y: number, radius: number, age: number): void {
    const size = Math.max(4, Math.round(radius + age * 7));
    context.globalAlpha = (1 - age) * 0.75;
    this.stamp(context, camera, x, y, size, cached(this.ripples, size, () => ellipse(size, true, '#ffffff')));
    context.globalAlpha = 1;
  }

  private stamp(context: CanvasRenderingContext2D, camera: Camera, x: number, y: number, radius: number, image: HTMLCanvasElement): void {
    const width = image.width * camera.zoom;
    const height = image.height * camera.zoom;
    const ground = camera.toScreen({ x, y });
    context.drawImage(image, Math.round(ground.x - width / 2), Math.round(ground.y - height / 2 - radius * FLATTENING * 0.3 * camera.zoom), width, height);
  }
}

function cached(store: Map<number, HTMLCanvasElement>, key: number, create: () => HTMLCanvasElement): HTMLCanvasElement {
  let image = store.get(key);
  if (!image) {
    image = create();
    store.set(key, image);
  }
  return image;
}

function ellipse(radius: number, hollow: boolean, color = hollow ? '#fff6d8' : COLOR): HTMLCanvasElement {
  const width = radius * 2;
  const height = Math.max(2, Math.round(width * FLATTENING));
  const [canvas, context] = createCanvas(width, height);
  const span = (inset: number, row: number): number => {
    const rx = radius - inset;
    const ry = height / 2 - inset;
    const v = (row + 0.5 - height / 2) / ry;
    return ry > 0 && Math.abs(v) < 1 ? Math.round(rx * Math.sqrt(1 - v * v)) : 0;
  };
  context.fillStyle = color;
  for (let row = 0; row < height; row++) {
    const half = span(0, row);
    context.fillRect(radius - half, row, half * 2, 1);
    if (!hollow) continue;
    const inner = span(1.5, row);
    context.clearRect(radius - inner, row, inner * 2, 1);
  }
  return canvas;
}
