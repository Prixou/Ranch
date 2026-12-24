import { createCanvas } from '../assets/pixels';
import { clamp } from '../core/math';
import type { Camera } from './camera';

/** Rapport hauteur / largeur de l'ellipse, cohérent avec la vue inclinée. */
const FLATTENING = 0.42;
const OPACITY = 0.27;
const COLOR = '#1d1433';
/** Hauteur à laquelle l'ombre a fini de rétrécir. */
const FADE_HEIGHT = 80;

/** Ombres elliptiques semi-transparentes, dessinées pixel par pixel pour rester nettes. */
export class ShadowPainter {
  /** Toutes les ombres d'une image se fondent en une seule couche : elles ne s'additionnent pas. */
  private readonly layer = createCanvas(1, 1);

  /** Ombres portées, vers la droite et vers nous, puis pose de la couche entière sur le sol. */
  cast(target: CanvasRenderingContext2D, camera: Camera, items: readonly { id: string; x: number; y: number; radius: number }[]): void {
    const [canvas, context] = this.layer;
    canvas.width = target.canvas.width;
    canvas.height = target.canvas.height;
    context.fillStyle = COLOR;
    const { zoom } = camera;
    const oval = (x: number, y: number, rx: number, ry: number): void => {
      for (let row = -Math.round(ry); row < Math.round(ry); row++) {
        const half = Math.round(rx * Math.sqrt(Math.max(0, 1 - ((row + 0.5) / ry) ** 2)));
        const at = camera.toScreen({ x: Math.round(x) - half, y: Math.round(y) + row });
        context.fillRect(Math.round(at.x), Math.round(at.y), half * 2 * zoom, zoom);
      }
    };
    const block = (x: number, y: number, width: number, height: number, slant = 0): void => {
      for (let row = 0; row < height; row++) {
        const at = camera.toScreen({ x: Math.round(x + (row * slant)), y: Math.round(y) + row });
        context.fillRect(Math.round(at.x), Math.round(at.y), Math.round(width) * zoom, zoom);
      }
    };
    // Forme pleine, ligne par ligne, aux pixels du monde : son bord reste net et sans marche isolée.
    const shape = (points: readonly (readonly [number, number])[]): void => {
      const [top, bottom] = [Math.min(...points.map(([, y]) => y)), Math.max(...points.map(([, y]) => y))];
      for (let row = Math.round(top); row < bottom; row++) {
        const cuts = points.flatMap(([x0, y0], i) => {
          const [x1, y1] = points[(i + 1) % points.length]!;
          const middle = row + 0.5;
          return y0 > middle !== y1 > middle ? [x0 + ((middle - y0) / (y1 - y0)) * (x1 - x0)] : [];
        }).sort((a, b) => a - b);
        for (let i = 0; i + 1 < cuts.length; i += 2) {
          const [left, right] = [Math.round(cuts[i]!), Math.round(cuts[i + 1]!)];
          const at = camera.toScreen({ x: left, y: row });
          context.fillRect(Math.round(at.x), Math.round(at.y), (right - left) * zoom, zoom);
        }
      }
    };
    for (const { id, x, y, radius } of items) {
      if (id === 'tree' || id.startsWith('berry_tree')) { oval(x + 9, y - 3, 38, 15); oval(x + 26, y + 3, 20, 8); }
      else if (id === 'pine') { oval(x + 7, y - 3, 31, 12); oval(x + 24, y + 2, 16, 6); }
      else if (id === 'great_tree') { oval(x + 16, y - 6, 92, 30); }
      else if (id === 'inn' || id === 'centre' || id === 'house') {
        // Le pied de la terrasse est à 19 pixels au-dessus du bas de l'image ; le soleil vient d'en haut à gauche.
        const w = id === 'house' ? 67 : 83;
        const at = (dx: number, dy: number): [number, number] => [x + dx, y + dy];
        shape([at(-w, -26), at(-w + 9, -11), at(w + 20, -11), at(w + 24, -15), at(w + 24, -82), at(w - 14, -114), at(w - 14, -26)]);
        shape([at(-17, -14), at(-12, -3), at(24, -3), at(24, -14)]);
      }
      else if (id === 'palm' || id === 'palm_left') {
        // La couronne du palmier, étoile couchée loin du pied, et le trait du tronc.
        const side = id === 'palm' ? 1 : -1;
        const [cx, cy] = [x + 24 + side * 14, y + 4];
        shape([[x - side * 10 - 6, y - 7], [cx, cy - 4], [cx, cy + 2], [x - side * 10 - 6, y - 1]]);
        for (let i = 0; i < 11; i++) {
          const a = (i / 11) * Math.PI * 2 + 0.2;
          const [dx, dy] = [Math.cos(a), Math.sin(a)];
          shape([[cx, cy], [cx + dx * 22 - dy * 9, cy + dy * 9 + dx * 3.4], [cx + dx * 42, cy + dy * 16], [cx + dx * 22 + dy * 9, cy + dy * 9 - dx * 3.4]]);
        }
        oval(cx, cy, 15, 6);
      }
      else if (id.startsWith('parasol')) { oval(x + 20, y - 1, 38, 15); }
      else if (id.startsWith('beach_cabin')) { shape([[x - 27, y - 8], [x - 20, y + 1], [x + 46, y + 1], [x + 49, y - 3], [x + 49, y - 46], [x + 26, y - 66], [x + 26, y - 8]]); }
      else if (id === 'lifeguard_chair') { shape([[x - 24, y - 6], [x - 18, y], [x + 40, y], [x + 56, y - 10], [x + 44, y - 18], [x + 22, y - 12]]); }
      else if (id === 'rowboat') { oval(x + 8, y - 8, 50, 13); }
      else if (id === 'fence') block(x - 13, y - 4, 32, 7, 0.4);
      else if (id === 'fence_side') block(x + 5, y - 34, 8, 36);
      else if (id === 'fence_post') block(x - 2, y - 5, 14, 7, 0.5);
      else if (id === 'gate') block(x - 44, y - 5, 100, 8, 0.4);
      else if (id === 'lantern') { oval(x - 7, y - 7, 12, 6); shape([[x - 6, y - 10], [x + 24, y - 1], [x + 25, y + 2], [x - 8, y - 5]]); oval(x + 27, y + 1, 7, 4); }
      else if (radius > 0) { oval(x + radius * 0.22, y - radius * 0.12, radius * 1.22, Math.max(3, radius * 0.5)); }
    }
    target.globalAlpha = 0.3;
    target.drawImage(canvas, 0, 0);
    target.globalAlpha = 1;
  }

  private readonly shadows = new Map<number, HTMLCanvasElement>();
  private readonly rings = new Map<number, HTMLCanvasElement>();
  private readonly ripples = new Map<number, HTMLCanvasElement>();

  /** `height` : altitude de l'objet. L'ombre, elle, reste au sol en (x, y). */
  draw(context: CanvasRenderingContext2D, camera: Camera, x: number, y: number, radius: number, height = 0): void {
    if (radius < 1) return;
    const lift = clamp(height / FADE_HEIGHT, 0, 1);
    const size = Math.max(1, Math.round(radius * (1 - lift * 0.35)));
    context.globalAlpha = OPACITY * (1 - lift * 0.45);
    this.stamp(context, camera, x, y, size, cached(this.shadows, size, () => ellipse(size, false)));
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
