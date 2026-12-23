import type { SpriteBank } from '../assets/bank';
import { createCanvas, readPixels } from '../assets/pixels';
import { valueNoise } from '../core/math';
import type { TileKind } from '../core/types';
import type { Terrain } from '../world/terrain';
import type { Camera } from './camera';

/** Teintes neutres utilisées seulement si une tuile est introuvable. */
const PLAIN_COLORS: Record<TileKind, [number, number, number]> = { ground: [143, 190, 108], path: [217, 189, 134], water: [111, 179, 212] };

/** Le sable de la berge (texture du chemin) commence à cette couverture d'eau. */
const SAND_FROM = 0.36;
/** Hauteur visible du talus qui borde le haut de la mare, en pixels du monde. */
const BANK_HEIGHT = 5;
const BANK_SHADOW = 3;
const BACKDROP_REPEAT = 6;

interface Texture {
  width: number;
  height: number;
  data: Uint8ClampedArray;
}

/**
 * Sol du ranch, assemblé une seule fois à partir des trois tuiles PNG. Les contours arrondis,
 * la berge et les nuances d'herbe sont calculés en échantillonnant ces tuiles : changer un
 * fichier change donc aussi les raccords. L'eau est dessinée dessous, à travers des trous,
 * pour pouvoir onduler sans rien recalculer.
 */
export class GroundLayer {
  private readonly surface: HTMLCanvasElement;
  private readonly backdrop: HTMLCanvasElement;
  private readonly water: HTMLCanvasElement;
  private readonly waterTile: Texture;
  private wetLeft = Infinity;
  private wetTop = Infinity;
  private wetRight = -Infinity;
  private wetBottom = -Infinity;

  constructor(
    private readonly terrain: Terrain,
    bank: SpriteBank,
  ) {
    const ground = textureOf(bank, 'ground');
    this.waterTile = textureOf(bank, 'water');
    this.surface = this.paintSurface(ground, textureOf(bank, 'path'));
    this.backdrop = tiled(ground, ground.width * BACKDROP_REPEAT, ground.height * BACKDROP_REPEAT);
    this.water = tiled(this.waterTile, Math.max(1, this.wetRight - this.wetLeft + 1) + this.waterTile.width, Math.max(1, this.wetBottom - this.wetTop + 1) + this.waterTile.height);
  }

  draw(context: CanvasRenderingContext2D, camera: Camera, time: number): void {
    const { zoom, originX, originY } = camera;
    this.drawBackdrop(context, camera);
    if (this.wetRight >= this.wetLeft) {
      // Dérive lente, par pixels entiers, d'un bout de texture plus grand que la mare.
      const driftX = Math.floor(time * 5) % this.waterTile.width;
      const driftY = Math.floor((Math.sin(time * 0.6) + 1) * 2) % this.waterTile.height;
      const width = this.wetRight - this.wetLeft + 1;
      const height = this.wetBottom - this.wetTop + 1;
      context.drawImage(this.water, driftX, driftY, width, height, originX + this.wetLeft * zoom, originY + this.wetTop * zoom, width * zoom, height * zoom);
    }
    context.drawImage(this.surface, originX, originY, this.surface.width * zoom, this.surface.height * zoom);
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

  private paintSurface(ground: Texture, path: Texture): HTMLCanvasElement {
    const { terrain } = this;
    const [canvas, context] = createCanvas(terrain.width, terrain.height);
    const image = context.createImageData(canvas.width, canvas.height);
    const { data, width, height } = image;

    const put = (index: number, texture: Texture, x: number, y: number, shade: number): void => {
      const source = ((y % texture.height) * texture.width + (x % texture.width)) * 4;
      data[index] = texture.data[source]! * shade;
      data[index + 1] = texture.data[source + 1]! * shade;
      data[index + 2] = texture.data[source + 2]! * shade;
      data[index + 3] = 255;
    };

    for (let y = 0; y < height; y++) {
      for (let x = 0; x < width; x++) {
        const index = (y * width + x) * 4;
        const wet = terrain.coverage('water', x + 0.5, y + 0.5);
        if (wet >= 0.5) {
          this.noteWater(x, y);
          if (terrain.coverage('water', x + 0.5, y + 0.5 - BANK_HEIGHT) < 0.5) put(index, path, x, y, 0.6);
          else if (terrain.coverage('water', x + 0.5, y + 0.5 - BANK_HEIGHT - BANK_SHADOW) < 0.5) data.set([20, 40, 90, 70], index);
          continue;
        }
        if (wet >= SAND_FROM) {
          put(index, path, x, y, wet > 0.46 ? 0.86 : 1);
          continue;
        }
        const trail = terrain.coverage('path', x + 0.5, y + 0.5);
        if (trail >= 0.5) put(index, path, x, y, trail < 0.55 ? 0.9 : 1);
        else put(index, ground, x, y, trail > 0.43 || wet > SAND_FROM - 0.06 ? 0.88 : meadowShade(x, y));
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

function textureOf(bank: SpriteBank, kind: TileKind): Texture {
  const tile = bank.tile(kind);
  if (tile) return readPixels(tile.bitmap);
  return { width: 1, height: 1, data: new Uint8ClampedArray([...PLAIN_COLORS[kind], 255]) };
}

function tiled(texture: Texture, width: number, height: number): HTMLCanvasElement {
  const [canvas, context] = createCanvas(width, height);
  const image = context.createImageData(canvas.width, canvas.height);
  for (let y = 0; y < image.height; y++) {
    for (let x = 0; x < image.width; x++) {
      const source = ((y % texture.height) * texture.width + (x % texture.width)) * 4;
      image.data.set(texture.data.subarray(source, source + 4), (y * image.width + x) * 4);
    }
  }
  context.putImageData(image, 0, 0);
  return canvas;
}
