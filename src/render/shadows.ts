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

/** La place d'un corps au sol : une ellipse, `up` pixels au-dessus de ses pieds. */
export interface Footprint {
  rx: number;
  ry: number;
  up: number;
}

/** Celle d'un marcheur, ou de ce qui est aussi large que profond. */
export const round = (radius: number): Footprint => ({ rx: radius, ry: radius * FLATTENING, up: radius * FLATTENING * 0.3 });

/** La même, plus large d'autant tout autour. */
export const wider = ({ rx, ry, up }: Footprint, by: number): Footprint => ({ rx: rx + by, ry: ry + by * 0.6, up });

/** Ombres elliptiques semi-transparentes, dessinées pixel par pixel pour rester nettes. */
export class ShadowPainter {
  private readonly shadows = new Map<string, HTMLCanvasElement>();
  private readonly rings = new Map<string, HTMLCanvasElement>();
  private readonly ripples = new Map<string, HTMLCanvasElement>();

  /** `height` : altitude de l'objet. L'ombre, elle, reste au sol en (x, y). */
  draw(context: CanvasRenderingContext2D, camera: Camera, x: number, y: number, radius: number, height = 0): void {
    this.drawUnder(context, camera, x, y, round(radius), height);
  }

  /** L'ombre d'un animal, qui n'est pas aussi large que long. */
  drawUnder(context: CanvasRenderingContext2D, camera: Camera, x: number, y: number, { rx, ry, up }: Footprint, height = 0): void {
    if (rx < 1) return;
    const lift = clamp(height / FADE_HEIGHT, 0, 1);
    const [across, down] = [Math.max(1, Math.round(rx * (1 - lift * 0.35))), Math.max(1, Math.round(ry * (1 - lift * 0.35)))];
    context.globalAlpha = OPACITY * (1 - lift * 0.45);
    this.stamp(context, camera, x + across * LEAN, y - up, cached(this.shadows, across, down, () => ellipse(across, down, false)));
    context.globalAlpha = 1;
  }

  /** Anneau discret sous l'animal sélectionné. */
  drawRing(context: CanvasRenderingContext2D, camera: Camera, x: number, y: number, { rx, ry, up }: Footprint): void {
    const [across, down] = [Math.max(4, Math.round(rx)), Math.max(2, Math.round(ry))];
    this.stamp(context, camera, x, y - up, cached(this.rings, across, down, () => ellipse(across, down, true)));
  }

  /** Ronds dans l'eau autour d'un corps ; `age` : de 0 (naissance) à 1 (effacé). */
  drawRipple(context: CanvasRenderingContext2D, camera: Camera, x: number, y: number, { rx, ry, up }: Footprint, age: number): void {
    const [across, down] = [Math.max(4, Math.round(rx + age * 7)), Math.max(2, Math.round(ry + age * 3))];
    context.globalAlpha = (1 - age) * 0.75;
    this.stamp(context, camera, x, y - up, cached(this.ripples, across, down, () => ellipse(across, down, true, '#ffffff')));
    context.globalAlpha = 1;
  }

  private stamp(context: CanvasRenderingContext2D, camera: Camera, x: number, y: number, image: HTMLCanvasElement): void {
    const width = image.width * camera.zoom;
    const height = image.height * camera.zoom;
    const ground = camera.toScreen({ x, y });
    context.drawImage(image, Math.round(ground.x - width / 2), Math.round(ground.y - height / 2), width, height);
  }
}

function cached(store: Map<string, HTMLCanvasElement>, rx: number, ry: number, create: () => HTMLCanvasElement): HTMLCanvasElement {
  const key = `${rx}/${ry}`;
  let image = store.get(key);
  if (!image) {
    image = create();
    store.set(key, image);
  }
  return image;
}

function ellipse(radius: number, half: number, hollow: boolean, color = hollow ? '#fff6d8' : COLOR): HTMLCanvasElement {
  const width = radius * 2;
  const height = Math.max(2, half * 2);
  const [canvas, context] = createCanvas(width, height);
  const span = (inset: number, row: number): number => {
    const rx = radius - inset;
    const ry = height / 2 - inset;
    const v = (row + 0.5 - height / 2) / ry;
    return ry > 0 && Math.abs(v) < 1 ? Math.round(rx * Math.sqrt(1 - v * v)) : 0;
  };
  context.fillStyle = color;
  for (let row = 0; row < height; row++) {
    const outer = span(0, row);
    context.fillRect(radius - outer, row, outer * 2, 1);
    if (!hollow) continue;
    const inner = span(1.5, row);
    context.clearRect(radius - inner, row, inner * 2, 1);
  }
  return canvas;
}
