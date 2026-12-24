import type { SpriteBank } from '../assets/bank';
import { createCanvas, readPixels } from '../assets/pixels';
import { lerp, valueNoise } from '../core/math';
import type { RanchConfig, Rect, TileKind } from '../core/types';
import type { Terrain } from '../world/terrain';
import type { Camera } from './camera';
import { seabedAt, Surf } from './surf';

/** Teintes unies placées sous les tuiles : on ne les voit que si l'une manque ou laisse passer le jour. */
const PLAIN_COLORS: Record<TileKind, [number, number, number]> = { ground: [143, 190, 108], path: [217, 189, 134], water: [111, 179, 212] };

/** Le sable de la berge (texture du chemin) commence à cette couverture d'eau. */
const SAND_FROM = 0.36;
/** Hauteur visible du talus qui borde le haut de la mare, en pixels du monde. */
const BANK_HEIGHT = 5;
const BANK_SHADOW = 3;
/** Au bord de la mer, le sable reste humide jusqu'à cette distance de l'eau, en pixels. */
const DAMP = 17;
/** Côté minimal du fond répété autour de la carte : même une tuile minuscule se pose en peu de fois. */
const BACKDROP_SIZE = 192;

interface Texture {
  width: number;
  height: number;
  data: Uint8ClampedArray;
}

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
    this.surface = this.paintSurface(readPixels(this.backdrop, usefulPart(this.backdrop, terrain)), pathTexture(bank, terrain), clearWater(bank, terrain));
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

  /** `clear` : couleur de l'eau peu profonde, au bord de la mer. */
  private paintSurface(ground: Texture, path: Texture, clear: readonly number[]): HTMLCanvasElement {
    const { terrain } = this;
    const { margin, shore } = terrain;
    const [canvas, context] = createCanvas(terrain.width + margin * 2, terrain.height + margin * 2);
    const image = context.createImageData(canvas.width, canvas.height);
    const { data, width, height } = image;

    const put = (index: number, texture: Texture, x: number, y: number, shade: number): void => {
      const source = (wrap(y, texture.height) * texture.width + wrap(x, texture.width)) * 4;
      const cover = texture.data[source + 3]! / 255;
      for (let channel = 0; channel < 3; channel++) {
        const below = data[index + channel]!;
        data[index + channel] = below + (texture.data[source + channel]! * shade - below) * cover;
      }
      data[index + 3] = 255;
    };
    // Entre des dalles dessinées sur fond transparent, l'herbe reste visible.
    const putPath = (index: number, x: number, y: number, shade: number): void => {
      put(index, ground, x, y, shade);
      put(index, path, x, y, shade);
    };

    for (let row = 0; row < height; row++) {
      for (let column = 0; column < width; column++) {
        const index = (row * width + column) * 4;
        const x = column - margin;
        const y = row - margin;
        const offshore = shore?.at(x + 0.5, y + 0.5) ?? -Infinity;
        if (offshore >= 0) {
          this.noteWater(x, y);
          const seabed = seabedAt(offshore, x, y);
          if (!seabed) continue;
          put(index, ground, x, y, 0.96);
          for (let channel = 0; channel < 3; channel++) data[index + channel] = lerp(data[index + channel]!, clear[channel]!, seabed.tint);
          data[index + 3] = seabed.alpha * 255;
          continue;
        }
        if (offshore > valueNoise(x / 21, y / 13) * 4 - DAMP) {
          put(index, ground, x, y, 0.93);
          continue;
        }
        const wet = shore ? 0 : terrain.coverage('water', x + 0.5, y + 0.5);
        if (wet >= 0.5) {
          this.noteWater(x, y);
          if (terrain.coverage('water', x + 0.5, y + 0.5 - BANK_HEIGHT) < 0.5) putPath(index, x, y, 0.6);
          else if (terrain.coverage('water', x + 0.5, y + 0.5 - BANK_HEIGHT - BANK_SHADOW) < 0.5) data.set([20, 40, 90, 70], index);
          continue;
        }
        if (wet >= SAND_FROM) {
          putPath(index, x, y, wet > 0.46 ? 0.86 : 1);
          continue;
        }
        const trail = terrain.coverage('path', x + 0.5, y + 0.5);
        if (trail >= 0.5) putPath(index, x, y, trail < 0.55 ? 0.9 : 1);
        else if (trail > 0.43 || wet > SAND_FROM - 0.06) put(index, ground, x, y, 0.88);
        // Hors de la carte, le reste demeure transparent : le fond répété y montre son herbe.
        else if (x >= 0 && y >= 0 && x < terrain.width && y < terrain.height) put(index, ground, x, y, meadowShade(x, y));
      }
    }
    context.putImageData(image, 0, 0);
    return canvas;
  }

  private noteWater(x: number, y: number): void {
    this.wetLeft = Math.min(this.wetLeft, x);
    this.wetRight = Math.max(this.wetRight, x);
    this.wetTop = Math.min(this.wetTop, y);
    this.wetBottom = Math.max(this.wetBottom, y);
  }
}

/** Grandes plages d'herbe à peine plus claires ou plus sombres, qui cassent la répétition de la tuile. */
function meadowShade(x: number, y: number): number {
  const patch = valueNoise(x / 95 + 40, y / 70 + 40) + valueNoise(x / 7, y / 7) * 0.12;
  return patch > 0.3 ? 1.035 : patch < -0.3 ? 0.965 : 1;
}

/** Reste toujours positif : le motif d'une tuile continue sans rupture à gauche et au-dessus de l'origine. */
const wrap = (value: number, size: number): number => ((value % size) + size) % size;

/** Plus petit multiple de la taille d'une tuile qui atteint BACKDROP_SIZE. */
const repeated = (size: number): number => Math.ceil(BACKDROP_SIZE / size) * size;

/** D'une image plus grande que la carte, seul le coin que la carte montre est utile. */
const usefulPart = ({ width, height }: { width: number; height: number }, terrain: Terrain): Rect => ({ x: 0, y: 0, width: Math.min(width, terrain.width), height: Math.min(height, terrain.height) });

/** Pixels du chemin, transparence comprise. */
function pathTexture(bank: SpriteBank, terrain: Terrain): Texture {
  const tile = bank.tile('path', terrain.tileFiles);
  return tile ? readPixels(tile.bitmap, usefulPart(tile, terrain)) : { width: 1, height: 1, data: new Uint8ClampedArray([...PLAIN_COLORS.path, 255]) };
}

/** Teinte moyenne de la tuile d'eau, éclaircie : celle de la mer quand on en voit le fond. */
function clearWater(bank: SpriteBank, terrain: Terrain): number[] {
  const tile = bank.tile('water', terrain.tileFiles);
  if (!tile) return PLAIN_COLORS.water;
  const { data } = readPixels(tile.bitmap, usefulPart(tile, terrain));
  return [0, 1, 2].map((channel) => {
    let sum = 0;
    for (let index = channel; index < data.length; index += 4) sum += data[index]!;
    return lerp(sum / (data.length / 4), 255, 0.36);
  });
}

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
