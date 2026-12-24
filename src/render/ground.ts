import type { SpriteBank } from '../assets/bank';
import { createCanvas } from '../assets/pixels';
import { lerp, valueNoise } from '../core/math';
import type { RanchConfig, TileKind } from '../core/types';
import type { Terrain } from '../world/terrain';
import type { Camera } from './camera';
import { seabedAt, Surf } from './surf';
import { lookOf, paintLand } from './land';
import { highGround, streamOf } from '../world/cliffs';

/** Teintes unies placées sous les tuiles : on ne les voit que si l'une manque ou laisse passer le jour. */
const PLAIN_COLORS: Record<TileKind, [number, number, number]> = { ground: [143, 190, 108], path: [217, 189, 134], water: [111, 179, 212] };

/** Au bord de la mer, le sable reste humide jusqu'à cette distance de l'eau, en pixels. */
const DAMP = 17;
/** Côté minimal du fond répété autour de la carte : même une tuile minuscule se pose en peu de fois. */
const BACKDROP_SIZE = 192;

/**
 * Sol du ranch, assemblé une seule fois à partir des trois tuiles PNG, un peu plus grand que la carte. Les contours arrondis,
 * la berge et les nuances d'herbe sont calculés en échantillonnant ces tuiles : changer un
 * fichier change donc aussi les raccords. L'eau est dessinée dessous, à travers des trous,
 * pour pouvoir onduler sans rien recalculer.
 */
export class GroundLayer {
  private readonly surface: HTMLCanvasElement;
  private readonly backdrop: HTMLCanvasElement;
  private readonly water: HTMLCanvasElement;
  /** Vagues du bord de mer ; une mare n'en a pas. */
  private readonly surf: Surf | null;
  /** Taille de la tuile d'eau : après ce décalage, le motif retombe sur lui-même. */
  private readonly waterPeriod: { width: number; height: number };
  private wetLeft = Infinity;
  private wetTop = Infinity;
  private wetRight = -Infinity;
  private wetBottom = -Infinity;

  constructor(
    private readonly terrain: Terrain,
    bank: SpriteBank,
  ) {
    const ground = bank.tile('ground', terrain.tileFiles) ?? { width: 1, height: 1 };
    this.backdrop = tiled(bank, terrain.tileFiles, 'ground', repeated(ground.width), repeated(ground.height));
    // Le fond répété est opaque : c'est lui qui sert de modèle d'herbe à la carte.
    const look = lookOf(terrain.tileFiles.ground, bank.season);
    this.surface = paintLand(terrain, look, highGround(terrain), (x, y) => this.noteWater(x, y), streamOf(terrain));
    if (terrain.shore) this.paintShore(this.surface, look.dirt);
    this.waterPeriod = bank.tile('water', terrain.tileFiles) ?? { width: 1, height: 1 };
    this.water = tiled(bank, terrain.tileFiles, 'water', Math.max(1, this.wetRight - this.wetLeft + 1) + this.waterPeriod.width, Math.max(1, this.wetBottom - this.wetTop + 1) + this.waterPeriod.height);
    this.surf = terrain.shore && new Surf(terrain, terrain.shore);
  }

  draw(context: CanvasRenderingContext2D, camera: Camera, time: number): void {
    const { zoom, originX, originY } = camera;
    this.drawBackdrop(context, camera);
    if (this.wetRight >= this.wetLeft) {
      // Dérive lente, par pixels entiers, d'un bout de texture plus grand que la mare.
      const driftX = Math.floor(time * 5) % this.waterPeriod.width;
      const driftY = Math.floor((Math.sin(time * 0.6) + 1) * 2) % this.waterPeriod.height;
      const width = this.wetRight - this.wetLeft + 1;
      const height = this.wetBottom - this.wetTop + 1;
      context.drawImage(this.water, driftX, driftY, width, height, originX + this.wetLeft * zoom, originY + this.wetTop * zoom, width * zoom, height * zoom);
    }
    const { margin } = this.terrain;
    context.drawImage(this.surface, originX - margin * zoom, originY - margin * zoom, this.surface.width * zoom, this.surface.height * zoom);
    this.surf?.draw(context, camera, time);
  }

  /** Prolonge l'herbe autour de la carte quand la fenêtre est plus grande qu'elle. */
  private drawBackdrop(context: CanvasRenderingContext2D, camera: Camera): void {
    const view = camera.visibleArea();
    const isCovered = view.x >= 0 && view.y >= 0 && view.x + view.width <= this.terrain.width && view.y + view.height <= this.terrain.height;
    if (isCovered) return;
    const { width, height } = this.backdrop;
    for (let y = Math.floor(view.y / height) * height; y < view.y + view.height; y += height) {
      for (let x = Math.floor(view.x / width) * width; x < view.x + view.width; x += width) {
        context.drawImage(this.backdrop, camera.originX + x * camera.zoom, camera.originY + y * camera.zoom, width * camera.zoom, height * camera.zoom);
      }
    }
  }

  /** Le bord de mer, par-dessus le sable : la frange humide, puis le fond qui s'éloigne sous l'eau claire. */
  private paintShore(canvas: HTMLCanvasElement, sand: readonly (readonly [number, number, number])[]): void {
    const { margin, shore } = this.terrain;
    const context = canvas.getContext('2d')!;
    const image = context.getImageData(0, 0, canvas.width, canvas.height);
    const { data } = image;
    const clear = [96, 204, 214] as const;
    const damp = sand[2]!.map((channel, k) => Math.round(channel * [0.93, 0.9, 0.98][k]!));
    for (let row = 0, index = 0; row < canvas.height; row++) {
      for (let column = 0; column < canvas.width; column++, index += 4) {
        const [x, y] = [column - margin, row - margin];
        const offshore = shore!.at(x + 0.5, y + 0.5);
        if (offshore >= 0) {
          this.noteWater(x, y);
          const seabed = seabedAt(offshore, x, y);
          if (!seabed) { data[index + 3] = 0; continue; }
          const ripple = valueNoise(x / 11, y / 3.2) > 0.42 ? 4 : 3;
          for (let channel = 0; channel < 3; channel++) data[index + channel] = lerp(sand[ripple]![channel]!, clear[channel]!, seabed.tint);
          data[index + 3] = seabed.alpha * 255;
          continue;
        }
        const limit = valueNoise(x / 21, y / 13) * 4 + valueNoise(x / 6, 3) * 1.6 - DAMP;
        if (offshore <= limit) continue;
        const color = offshore < limit + 1.2 ? sand[1]! : valueNoise(x / 9, y / 3) > 0.5 ? sand[2]! : damp;
        for (let channel = 0; channel < 3; channel++) data[index + channel] = color[channel]!;
      }
    }
    context.putImageData(image, 0, 0);
  }

  private noteWater(x: number, y: number): void {
    this.wetLeft = Math.min(this.wetLeft, x);
    this.wetRight = Math.max(this.wetRight, x);
    this.wetTop = Math.min(this.wetTop, y);
    this.wetBottom = Math.max(this.wetBottom, y);
  }
}

/** Plus petit multiple de la taille d'une tuile qui atteint BACKDROP_SIZE. */
const repeated = (size: number): number => Math.ceil(BACKDROP_SIZE / size) * size;

/** Canvas opaque où une tuile se répète, posée sur sa teinte unie. */
function tiled(bank: SpriteBank, files: RanchConfig['tileFiles'], kind: TileKind, width: number, height: number): HTMLCanvasElement {
  const [canvas, context] = createCanvas(width, height);
  context.fillStyle = `rgb(${PLAIN_COLORS[kind].join(', ')})`;
  context.fillRect(0, 0, canvas.width, canvas.height);
  const tile = bank.tile(kind, files);
  const pattern = tile && context.createPattern(tile.bitmap, 'repeat');
  if (pattern) {
    context.fillStyle = pattern;
    context.fillRect(0, 0, canvas.width, canvas.height);
  }
  return canvas;
}
