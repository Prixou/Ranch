import type { SpriteBank } from '../assets/bank';
import type { LoadedImage } from '../assets/loader';
import { createCanvas } from '../assets/pixels';
import { lerp, valueNoise } from '../core/math';
import type { Terrain } from '../world/terrain';
import type { Camera } from './camera';
import { paintLand, type Look } from './land';
import { drawMirrored } from './mirror';
import { seabedAt, Surf } from './surf';

/** Teinte unie sous la tuile d'eau : on ne la voit que si elle manque ou laisse passer le jour. */
const PLAIN_WATER = 'rgb(111 179 212)';

/** Au bord de la mer, le sable reste humide jusqu'à cette distance de l'eau, en pixels. */
const DAMP = 17;
/** Plus loin que cela du bord, d'un côté comme de l'autre, il n'y a plus rien à peindre. */
const DRY = 24;
const OPEN_SEA = 145;

/**
 * Sol d'une carte, peint une seule fois, un peu plus grand qu'elle : herbe, chemins, falaise et berges.
 * L'eau est dessinée dessous, à travers des trous, pour pouvoir onduler sans rien recalculer.
 */
export class GroundLayer {
  private readonly surface: HTMLCanvasElement;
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
    look: Look,
  ) {
    this.surface = paintLand(terrain, look, (x, y) => this.noteWater(x, y));
    if (terrain.shore) this.paintShore(this.surface, look.dirt);
    this.waterPeriod = bank.tile('water', terrain.tileFiles) ?? { width: 1, height: 1 };
    this.water = sheetOfWater(bank.tile('water', terrain.tileFiles), Math.max(1, this.wetRight - this.wetLeft + 1) + this.waterPeriod.width, Math.max(1, this.wetBottom - this.wetTop + 1) + this.waterPeriod.height);
    this.surf = terrain.shore && new Surf(terrain, terrain.shore);
  }

  draw(context: CanvasRenderingContext2D, camera: Camera, time: number): void {
    const { margin } = this.terrain;
    if (this.wetRight >= this.wetLeft) this.drawWater(context, camera, time);
    drawMirrored(context, camera, this.surface, -margin, -margin);
    this.surf?.draw(context, camera, time);
  }

  /** L'eau dérive lentement, par pixels entiers ; celle qui atteint le bord de la carte continue au-delà. */
  private drawWater(context: CanvasRenderingContext2D, camera: Camera, time: number): void {
    const { terrain, waterPeriod, water } = this;
    const { zoom, originX, originY } = camera;
    const { margin } = terrain;
    const view = camera.visibleArea();
    const [driftX, driftY] = [Math.floor(time * 5) % waterPeriod.width, Math.floor((Math.sin(time * 0.6) + 1) * 2) % waterPeriod.height];
    const [width, height] = [water.width - waterPeriod.width, water.height - waterPeriod.height];
    // Un pas entier de motif : d'un morceau à l'autre, on ne voit pas de couture.
    const reach = (from: number, to: number, size: number, period: number, start: number, end: number, limit: number): number[] => {
      const step = Math.max(period, Math.floor(size / period) * period);
      const places = [from];
      if (from <= -margin) for (let at = from - step; at + step > start; at -= step) places.push(at);
      if (to >= limit + margin - 1) for (let at = from + step; at < end; at += step) places.push(at);
      return places;
    };
    for (const y of reach(this.wetTop, this.wetBottom, height, waterPeriod.height, view.y, view.y + view.height, terrain.height)) {
      for (const x of reach(this.wetLeft, this.wetRight, width, waterPeriod.width, view.x, view.x + view.width, terrain.width)) {
        context.drawImage(water, driftX, driftY, width, height, originX + x * zoom, originY + y * zoom, width * zoom, height * zoom);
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
        // La distance au bord varie à peine d'un pixel à l'autre : au sec comme au large, on avance par bonds.
        const leap = Math.min(canvas.width - column, Math.floor(Math.max(-offshore - DRY, offshore - OPEN_SEA) / 1.5));
        if (leap > 1) {
          if (offshore > 0) {
            this.noteWater(x, y);
            this.noteWater(x + leap - 1, y);
            data.fill(0, index, index + leap * 4);
          }
          column += leap - 1;
          index += (leap - 1) * 4;
          continue;
        }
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

/** Nappe opaque où la tuile d'eau se répète. */
function sheetOfWater(tile: LoadedImage | null, width: number, height: number): HTMLCanvasElement {
  const [canvas, context] = createCanvas(width, height);
  context.fillStyle = PLAIN_WATER;
  context.fillRect(0, 0, canvas.width, canvas.height);
  const pattern = tile && context.createPattern(tile.bitmap, 'repeat');
  if (pattern) {
    context.fillStyle = pattern;
    context.fillRect(0, 0, canvas.width, canvas.height);
  }
  return canvas;
}
