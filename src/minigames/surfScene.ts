import { clamp, lerp, valueNoise } from '../core/math';
import type { GameContent, SpeciesDef } from '../core/types';
import { decorOf } from './minigame';
import { FACING, type Stage } from './stage';
import { FRAMES, HEADROOM, paintFaces, paintFront, paintPuff, paintSea, paintTube, skyTone, TILE } from './waveArt';

const SPRAY = ['#ffffff', '#dff4fa', '#b3dfee'];
/** Un oiseau de mer, s'il est au catalogue. */
const GULL = 'pokemon_0278';
/** Images par seconde de l'eau qui remonte la vague. */
const FLOW = 9;

/** Point du sillage : `level`, sa hauteur sur la vague. */
export interface Ripple {
  d: number;
  level: number;
}

/** La vague vue de face : le large et son île, le mur d'eau que l'on dévale, et le rouleau qui se referme derrière. */
export class SurfScene {
  private art: { key: string; faces: HTMLCanvasElement[]; sea: HTMLCanvasElement; front: HTMLCanvasElement; tube: HTMLCanvasElement } | null = null;
  private readonly puffs = [4, 6, 8, 11].map(paintPuff);
  private readonly gull: SpeciesDef | undefined;

  constructor(
    private readonly stage: Stage,
    private readonly content: GameContent,
  ) {
    this.gull = content.species.get(GULL);
  }

  /** Bas de la vague. */
  get trough(): number {
    return Math.round(this.stage.height * 0.8);
  }

  private get horizon(): number {
    return Math.round(this.stage.height * 0.29);
  }

  /** Hauteur de la crête à l'aplomb de `x` ; `swell`, de 0 à 1, la dresse davantage. */
  crestAt(x: number, distance: number, swell: number): number {
    const along = x + distance;
    const roll = Math.sin(along / 74) * 5 + Math.sin(along / 31) * 2;
    return this.stage.height * lerp(0.46, 0.4, swell) + roll;
  }

  /** Les motifs de l'eau, repeints seulement quand la fenêtre change de taille. */
  private get water(): NonNullable<SurfScene['art']> {
    const { stage, trough, horizon } = this;
    const [width, height] = [Math.round(stage.width), Math.round(stage.height)];
    const key = `${width}x${height}`;
    if (this.art?.key !== key) {
      const top = Math.round(height * 0.4) - 8;
      this.art = {
        key,
        faces: paintFaces(trough + 14 - top + HEADROOM),
        sea: paintSea(Math.round(height * 0.46) + 10 - horizon),
        front: paintFront(height - trough + 2),
        tube: paintTube(Math.round(clamp(width * 0.16, 34, 74)), Math.round((trough - height * 0.44) * 0.86)),
      };
    }
    return this.art;
  }

  /** Répète un motif sur toute la largeur, décalé de `left` pixels ; `from` et `tall` n'en prennent que quelques lignes. */
  private scroll(image: HTMLCanvasElement, left: number, y: number, from = 0, tall = image.height): void {
    for (let x = -(((left % TILE) + TILE) % TILE); x < this.stage.width; x += TILE) this.stage.slice(image, { x: 0, y: from, width: TILE, height: tall }, x, y);
  }

  /** Le ciel, l'île dont on approche (`progress`, de 0 à 1), et la mer. */
  drawBack(distance: number, progress: number, time: number): void {
    const { stage, content, horizon } = this;
    const dusk = clamp(progress * 1.25 - 0.2, 0, 1);
    for (let band = 0; band < 5; band++) {
      const y = Math.round(horizon * [0, 0.34, 0.58, 0.76, 0.9][band]!);
      stage.fill(skyTone(band, dusk), { x: 0, y, width: stage.width + 1, height: horizon - y + 1 });
    }
    // Le soleil descend vers la mer.
    const sun = { x: Math.round(stage.width * 0.8), y: Math.round(lerp(horizon * 0.42, horizon * 0.86, dusk)) };
    for (const [radius, color] of [[23, 'rgb(255 246 200 / 25%)'], [17, 'rgb(255 246 200 / 40%)'], [12, '#fff3b8'], [9, '#fffdf0']] as const) stage.fill(color, disc(sun.x, sun.y, radius));
    const clouds = decorOf(content, 'surf_clouds');
    for (let i = 0; i < 4; i++) {
      const span = stage.width + 130;
      const x = ((((i * 173 + 40 - time * (2 + i) - distance * 0.02) % span) + span) % span) - 60;
      stage.item(clouds, x, horizon * [0.62, 0.95, 0.78, 1][i]! - 2, { cell: i % 3 });
    }
    if (this.gull) for (let i = 0; i < 2; i++) {
      const span = stage.width + 160;
      const x = ((time * (17 + i * 5) + i * 190) % span) - 60;
      stage.creature({ species: this.gull, variant: false, x, y: horizon * (0.72 + i * 0.16) + Math.sin(time * 1.7 + i * 2) * 5, state: 'walk', facing: FACING.right, time: time + i * 0.3 });
    }
    // L'île monte sur l'horizon à mesure que l'on s'en approche.
    stage.item(decorOf(content, 'surf_island'), Math.round(lerp(stage.width * 0.66, stage.width * 0.56, progress)), horizon + Math.round(lerp(27, 4, progress)));
    const { sea } = this.water;
    // Plus l'eau est proche, plus elle défile.
    for (let y = 0; y < sea.height; y += 3) this.scroll(sea, distance * lerp(0.03, 0.55, y / sea.height), horizon + y, y, Math.min(3, sea.height - y));
    stage.fill('rgb(255 255 255 / 45%)', { x: 0, y: horizon, width: stage.width + 1, height: 1 });
    // La traînée du soleil sur l'eau.
    for (let i = 0; i < 16; i++) {
      const y = horizon + 2 + i * 3;
      const width = 5 + i * 1.2 + Math.sin(time * 4 + i * 2.3) * 4;
      if (Math.sin(time * 5 + i * 1.9) > -0.3) stage.fill(dusk > 0.4 ? 'rgb(255 226 150 / 75%)' : 'rgb(255 250 220 / 65%)', { x: Math.round(sun.x - width / 2 + Math.sin(i * 5) * 4), y, width: Math.round(width), height: 1 });
    }
  }

  drawFace(distance: number, swell: number, time: number): void {
    const { stage, trough } = this;
    const { faces, front } = this.water;
    const image = faces[Math.floor(time * FLOW) % FRAMES]!;
    const shift = Math.floor(distance);
    // Entre deux pixels du jeu, la vague glisse au pixel d'écran.
    const slip = distance - shift;
    const crestOf = (x: number): number => Math.round(this.crestAt(x, shift, swell));
    const { width } = stage;
    // Des colonnes de même hauteur se posent d'un bloc.
    for (let x = 0; x < width + 1; ) {
      const crest = crestOf(x);
      const from = (((x + shift) % TILE) + TILE) % TILE;
      let end = x + 1;
      while (end < width + 1 && end - x < TILE - from && crestOf(end) === crest) end++;
      stage.slice(image, { x: from, y: 0, width: end - x, height: image.height }, x - slip, crest - HEADROOM);
      x = end;
    }
    // Embruns arrachés à la crête par le vent.
    for (let i = 0; i < width / 9; i++) {
      const run = (time * 1.1 + i * 0.37) % 1;
      const x = ((((i * 53 - distance * 1.1) % (width + 40)) + width + 40) % (width + 40)) - 20;
      if (valueNoise(i * 1.7, Math.floor(time * 1.1 + i * 0.37)) > 0) stage.speck(SPRAY[i % 2]!, x - run * 16, this.crestAt(x, distance, swell) - 6 - Math.sin(run * Math.PI * 0.8) * 13, run > 0.6 ? 1 : 2);
    }
    this.scroll(front, distance * 1.12, trough + 4);
  }

  /** La trace blanche qu'il laisse sur la vague : fine et vive près de la planche, large et pâle au loin. */
  drawWake(ripples: readonly Ripple[], place: (ripple: Ripple) => { x: number; y: number }): void {
    const { stage } = this;
    ripples.forEach((ripple, i) => {
      const next = ripples[i + 1];
      if (!next) return;
      const age = 1 - i / ripples.length;
      const [a, b] = [place(ripple), place(next)];
      const steps = Math.max(1, Math.ceil(Math.hypot(b.x - a.x, b.y - a.y) / 2));
      const spread = 1 + age * 5;
      for (let k = 0; k < steps; k++) {
        const [x, y] = [lerp(a.x, b.x, k / steps), lerp(a.y, b.y, k / steps)];
        // Deux filets d'écume qui s'écartent et se déchirent, et des bulles entre eux.
        for (const side of [-1, 1]) if (valueNoise((ripple.d + k * 2) / 6, side * 4) > age * 1.5 - 1) stage.fill(SPRAY[age < 0.45 ? 0 : 1]!, { x: Math.round(x), y: Math.round(y + side * spread), width: 2, height: age < 0.4 ? 2 : 1 });
        if (valueNoise((ripple.d + k * 2) / 2.5, 9) > 0.35 + age * 0.35) stage.fill(SPRAY[2]!, { x: Math.round(x), y: Math.round(y + valueNoise(ripple.d / 3, 1) * spread), width: 2, height: 1 });
      }
    });
  }

  /** L'écume que fend un rocher planté dans la vague. */
  drawSplash(x: number, y: number, width: number, time: number): void {
    const { stage, puffs } = this;
    for (let i = 0; i < 6; i++) {
      const run = (time * 1.6 + i / 6) % 1;
      stage.image(puffs[i % 2]!, x + width * 0.42 - run * width * 1.05, y + 5 + Math.sin(run * 5 + i) * 1.5, { alpha: Math.min(1, (1 - run) * 2.4) });
    }
  }

  /** Le rouleau, au bord gauche : le tube sombre, et la mousse qui s'effondre autour. */
  drawFoam(distance: number, swell: number, time: number): void {
    const { stage, trough, puffs } = this;
    const { tube } = this.water;
    const top = this.crestAt(0, distance, swell) + 4;
    const tall = trough + 4 - top;
    stage.slice(tube, { x: 0, y: 0, width: tube.width, height: tube.height }, 0, Math.round(top + (tall - tube.height) / 2));
    const reach = tube.width;
    // La lèvre retombe en arc par-dessus le tube, et bouillonne en bas.
    const count = Math.round(tall / 5.5);
    const bulk = tall > 190 ? 1 : 0;
    for (let i = 0; i < count; i++) {
      const run = (i / count + time * 0.16) % 1;
      const angle = lerp(-1.75, 1.35, run);
      const swirl = Math.sin(time * 7 + i * 1.9) * 1.5;
      const isLow = run > 0.62;
      const size = Math.min(3, (isLow ? 2 + (i % 2) : run > 0.3 ? 1 : 2) + bulk);
      stage.image(puffs[size]!, Math.cos(angle) * reach + swirl - (isLow ? 6 : 0), top + tall / 2 + Math.sin(angle) * tall * 0.5 + swirl + puffs[size]!.height / 2);
    }
    for (let i = 0; i < 15; i++) {
      const run = (time * 0.55 + i * 0.29) % 1;
      stage.image(puffs[(i % 3) + 1]!, ((i * 23) % Math.round(reach * 0.95)) - 4 - run * 9, trough + 12 - Math.sin(run * Math.PI) * (9 + (i % 4) * 5), { alpha: Math.min(1, (1 - run) * 3) });
    }
    for (let i = 0; i < 12; i++) {
      const run = (time * 1.1 + i * 0.23) % 1;
      stage.speck(SPRAY[i % 3]!, reach * 0.7 + (i % 5) * 5 + run * 16, trough - 4 - Math.sin(run * Math.PI) * (12 + (i % 4) * 8), 2 + (i % 2));
    }
  }
}

function disc(cx: number, cy: number, radius: number): Path2D {
  const shape = new Path2D();
  for (let row = -radius; row < radius; row++) {
    const half = Math.round(Math.sqrt(radius ** 2 - (row + 0.5) ** 2));
    shape.rect(cx - half, cy + row, half * 2, 1);
  }
  return shape;
}
