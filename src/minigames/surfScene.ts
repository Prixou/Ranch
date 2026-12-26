import { clamp, lerp, valueNoise } from '../core/math';
import type { GameContent } from '../core/types';
import { Breaker } from './breaker';
import { decorOf } from './minigame';
import type { Stage } from './stage';
import { type FaceTones, faceTones, FRAMES, HEADROOM, paintFaces, paintFront, paintPuff, paintSea, skyTone, TILE } from './waveArt';

const SPRAY = ['#ffffff', '#dff4fa', '#b3dfee'];
/** Images par seconde de l'eau qui remonte la vague. */
const FLOW = 9;

/** Point du sillage : `level`, sa hauteur sur la vague. */
export interface Ripple {
  d: number;
  level: number;
}

/** La vague vue de face : le large et son île, le mur d'eau que l'on dévale, et le rouleau qui se referme derrière. */
export class SurfScene {
  private art: { key: string; faces: HTMLCanvasElement[]; tones: FaceTones[]; sea: HTMLCanvasElement; front: HTMLCanvasElement; breaker: Breaker } | null = null;
  private readonly puffs = [4, 6, 8, 11].map(paintPuff);

  constructor(
    private readonly stage: Stage,
    private readonly content: GameContent,
  ) {}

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
      const faces = paintFaces(trough + 14 - top + HEADROOM);
      this.art = {
        key,
        faces,
        tones: faces.map(faceTones),
        sea: paintSea(Math.round(height * 0.46) + 10 - horizon),
        front: paintFront(height - trough + 2),
        breaker: new Breaker(
          { curtain: Math.round(clamp(width * 0.72, 130, 300)), boil: Math.round(clamp(width * 0.27, 58, 138)) },
          { curtain: trough + 6 - top + HEADROOM, boil: Math.round((trough - height * 0.4) * 0.86) + 20 },
        ),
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

  /** Derrière lui, la vague se met à tomber et cache le bout du sillage. */
  drawCurtain(distance: number, swell: number, time: number): void {
    const { stage, trough } = this;
    const crestOf = (x: number): number => Math.round(this.crestAt(x, Math.floor(distance), swell));
    // Le rideau suit la crête, colonne par colonne, et s'arrête au creux.
    const { breaker, tones } = this.water;
    const curtain = breaker.paintCurtain(tones[Math.floor(time * FLOW) % FRAMES]!, distance, time, (x) => trough + 5 - crestOf(x) + HEADROOM);
    // Il glisse avec la vague, au pixel d'écran près.
    const slip = distance - Math.floor(distance);
    for (let x = 0; x < curtain.width; ) {
      const crest = crestOf(x);
      let end = x + 1;
      while (end < curtain.width && crestOf(end) === crest) end++;
      stage.slice(curtain, { x, y: 0, width: end - x, height: Math.min(curtain.height, trough + 5 - crest + HEADROOM) }, x - slip, crest - HEADROOM);
      x = end;
    }
  }

  /** L'écume que fend un rocher planté dans la vague. */
  drawSplash(x: number, y: number, width: number, time: number): void {
    const { stage, puffs } = this;
    for (let i = 0; i < 6; i++) {
      const run = (time * 1.6 + i / 6) % 1;
      stage.image(puffs[i % 2]!, x + width * 0.42 - run * width * 1.05, y + 5 + Math.sin(run * 5 + i) * 1.5, { alpha: Math.min(1, (1 - run) * 2.4) });
    }
  }

  /** Le pied du rouleau, au bord gauche : la mousse où le rideau s'écrase, et ce qu'elle projette. */
  drawFoam(distance: number, time: number): void {
    const { stage, trough } = this;
    const { breaker } = this.water;
    const image = breaker.paintBoil(distance, time);
    stage.slice(image, { x: 0, y: 0, width: image.width, height: image.height }, 0, trough + 16 - image.height);
    for (const { x, y, size, tone } of breaker.drops(distance, time)) stage.speck(SPRAY[tone]!, x, trough + 10 - y, size);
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
