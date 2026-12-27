import { createCanvas } from '../assets/pixels';
import { clamp, lerp, valueNoise } from '../core/math';
import type { Fall } from '../core/types';
import type { Terrain } from '../world/terrain';
import type { Camera } from './camera';
import type { Liquid } from './land';

/** Images de la boucle, leur cadence, et de combien l'eau descend de l'une à l'autre. */
const FRAMES = 10;
const FPS = 14;
const DROP = 4;
const LOOP = FRAMES * DROP;
/** Ce qui bouge au-delà du rideau : l'écume et la brume, à son pied et sur ses côtés. */
const [SPRAY, MIST] = [26, 8];

/** Un bruit qui se répète tous les `LOOP` pixels de haut : la chute boucle sans à-coup. */
function looped(x: number, y: number, tall: number): number {
  const v = ((y % LOOP) + LOOP) % LOOP;
  return lerp(valueNoise(x, v / tall), valueNoise(x, (v - LOOP) / tall), v / LOOP);
}

/** L'eau des cascades : quelques images peintes une fois pour toutes, une seule posée par chute et par rafraîchissement. */
export class FallsLayer {
  private readonly sheets: { fall: Fall; top: number; width: number; height: number; image: HTMLCanvasElement }[];

  constructor(terrain: Terrain, private readonly liquid: Liquid) {
    this.sheets = terrain.falls.flatMap((fall) => terrain.relief!.wallsOf(fall).map((wall) => this.paint(terrain, fall, wall)));
  }

  private paint(terrain: Terrain, fall: Fall, wall: number): FallsLayer['sheets'][number] {
    const { curtain, foam: [white, pale] } = this.liquid;
    const relief = terrain.relief!;
    const cliff = relief.heightOf(wall, (fall.left + fall.right) / 2);
    const top = relief.edgeAt((fall.left + fall.right) / 2, wall) - 6;
    const width = Math.round(fall.right - fall.left) + MIST * 2;
    const height = cliff + SPRAY + 12;
    const [image, context] = createCanvas(width * FRAMES, height);
    const data = context.createImageData(width * FRAMES, height);
    for (let frame = 0; frame < FRAMES; frame++)
      for (let column = 0; column < width; column++) {
        const x = Math.round(fall.left) - MIST + column;
        const edge = relief.edgeAt(x, wall);
        for (let row = 0; row < height; row++) {
          const y = top + row;
          const below = y - edge;
          const down = y - frame * DROP;
          let [color, alpha]: [readonly number[] | null, number] = [null, 255];
          if (below >= 0 && below < cliff) {
            if (!relief.isStream(x - 2, y) || !relief.isStream(x + 3, y)) continue;
            // Les filets d'eau glissent vers le bas ; ils blanchissent en approchant du pied.
            const strand = looped(x / 1.7, down, 13) + looped(x / 4.5 + 9, down, 20) * 0.6;
            const foam = below > cliff - 11 + valueNoise(x / 3, frame) * 4;
            color = foam ? (looped(x / 2, down, 3) > -0.25 ? white : pale) : curtain[strand > 0.46 ? 0 : strand > 0.1 ? 1 : strand > -0.4 ? 2 : 3];
          } else if (below >= cliff) {
            // L'écume bouillonne et s'éloigne, puis la brume s'éclaircit sur les côtés.
            const far = (below - cliff) / SPRAY;
            const side = Math.max(0, fall.left - x, x - fall.right) / MIST;
            if (far >= 1 || !(terrain.coverage('water', x, y) > 0.6 || relief.isStream(x, y))) continue;
            const churn = lerp(looped(x / 3.2, down, 2.6), valueNoise(x / 3.2, y / 2.4 + Math.sin((frame / FRAMES) * Math.PI * 2) * 0.9), 0.55);
            if (churn > -0.55 + far * 1.1 + side) [color, alpha] = [white, Math.round(235 * (1 - far) * (1 - side * 0.7))];
          }
          if (!color) continue;
          const i = (row * width * FRAMES + frame * width + column) * 4;
          for (let channel = 0; channel < 3; channel++) data.data[i + channel] = color[channel]!;
          data.data[i + 3] = clamp(alpha, 0, 255);
        }
      }
    context.putImageData(data, 0, 0);
    return { fall, top, width, height, image };
  }

  draw(context: CanvasRenderingContext2D, camera: Camera, time: number): void {
    const frame = Math.floor(time * FPS) % FRAMES;
    for (const { fall, top, width, height, image } of this.sheets) {
      const at = camera.toScreen({ x: Math.round(fall.left) - MIST, y: top });
      const [x, y, w, h] = [Math.round(at.x), Math.round(at.y), Math.round(width * camera.zoom), Math.round(height * camera.zoom)];
      if (x < camera.width && y < camera.height && x + w > 0 && y + h > 0) context.drawImage(image, frame * width, 0, width, height, x, y, w, h);
    }
  }
}
