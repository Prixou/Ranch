import { lerp, valueNoise } from '../core/math';
import type { Stage } from './stage';

/** Largeur des colonnes dont la vague est faite, en pixels. */
const COLUMN = 2;
/** Du haut de la vague vers le creux : la lèvre translucide, puis des bleus de plus en plus profonds. */
const BANDS = ['#8fe3e6', '#5fcfe0', '#3fb4d8', '#2f9bce', '#2784bf'];
const LACE = ['#ffffff', '#dff6fa', '#a9e3ee'];

/** La vague : la mer derrière, le mur d'eau que l'on dévale, et l'écume qui le poursuit. */
export class SurfScene {
  constructor(private readonly stage: Stage) {}

  /** Bas de la vague. */
  get trough(): number {
    return Math.round(this.stage.height * 0.8);
  }

  /** Hauteur de la crête à l'aplomb de `x` ; `swell`, de 0 à 1, la dresse davantage. */
  crestAt(x: number, distance: number, swell: number): number {
    const along = x + distance;
    const roll = Math.sin(along / 74) * 5 + Math.sin(along / 31) * 2;
    return Math.round(this.stage.height * lerp(0.46, 0.4, swell) + roll);
  }

  /** Le large, qui défile plus lentement, puis le ciel clair au ras de l'horizon. */
  drawBack(distance: number, swell: number, time: number): void {
    const { stage } = this;
    const sea = new Path2D();
    sea.rect(0, 0, stage.width + 1, stage.height + 1);
    stage.carpet('water', sea, distance * 0.35);
    // Des moutons au loin.
    for (let i = 0; i < 9; i++) {
      const x = ((((i * 97 - distance * 0.35) % (stage.width + 60)) + stage.width + 60) % (stage.width + 60)) - 30;
      const y = 44 + ((i * 37) % Math.max(20, this.crestAt(x, distance, swell) - 66));
      const width = 12 + ((i * 7) % 12);
      stage.fill('rgb(255 255 255 / 70%)', { x: Math.round(x), y: Math.round(y + Math.sin(time * 2 + i) * 1.5), width, height: 2 });
      stage.fill('rgb(255 255 255 / 40%)', { x: Math.round(x) + 3, y: Math.round(y + Math.sin(time * 2 + i) * 1.5) + 3, width: width - 5, height: 1 });
    }
  }

  drawFace(distance: number, swell: number, time: number): void {
    const { stage, trough } = this;
    const shift = Math.floor(distance / COLUMN) * COLUMN;
    const slip = Math.floor(distance) - shift;
    for (let column = 0; column * COLUMN < stage.width + COLUMN; column++) {
      const x = Math.round(column * COLUMN - slip);
      const along = column * COLUMN + shift;
      const crest = this.crestAt(x, distance, swell);
      const height = trough + 10 - crest;
      const paint = (color: string, y: number, tall: number): void => stage.fill(color, { x, y: Math.round(y), width: COLUMN, height: Math.round(tall) });
      // Chaque bande ondule un peu : l'eau est tirée vers la crête.
      BANDS.forEach((color, i) => {
        const wobble = i === 0 ? 0 : valueNoise(along / 26 + i * 9, i * 3.1) * 5;
        paint(color, crest + (height * i) / BANDS.length + wobble, height * (1 - i / BANDS.length) - wobble);
      });
      // Stries claires qui remontent la vague.
      for (let i = 0; i < 3; i++) {
        const streak = valueNoise(along / 19 + i * 13, i * 7.7 + 0.5);
        if (streak < 0.12) continue;
        const run = (time * 0.35 + i / 3) % 1;
        paint(i === 1 ? 'rgb(255 255 255 / 42%)' : 'rgb(190 240 245 / 45%)', trough - run * (height - 16) + valueNoise(along / 40, i) * 8, 1 + (streak > 0.45 ? 1 : 0));
      }
      // La lèvre d'écume, plus épaisse par endroits, et ses gouttes.
      const curl = 4 + Math.round((valueNoise(along / 11, 2.5) + 1) * 2.5);
      paint(LACE[1]!, crest - 2, curl + 3);
      paint(LACE[0]!, crest - 3, curl);
      if (valueNoise(along / 3, Math.floor(time * 8) * 0.9) > 0.62) paint(LACE[0]!, crest - 7 - (along % 5), 2);
      // Le bord du creux, frangé.
      const hem = trough + 9 + valueNoise(along / 15, 8) * 3;
      paint(LACE[2]!, hem, 3);
      if (valueNoise(along / 7, 4) > 0) paint(LACE[0]!, hem, 2);
    }
  }

  /** L'eau bouillonne derrière lui, au bord gauche. */
  drawFoam(distance: number, time: number): void {
    const { stage, trough } = this;
    const top = this.crestAt(0, distance, 0) - 14;
    for (let y = top; y < trough + 14; y += 4) {
      const depth = (y - top) / (trough + 14 - top);
      const reach = 12 + Math.sin(depth * Math.PI) * 9 + valueNoise(y / 9, time * 3) * 7 + Math.sin(time * 5 + y / 13) * 3;
      stage.fill(LACE[2]!, { x: 0, y, width: Math.round(reach + 7), height: 4 });
      stage.fill(LACE[1]!, { x: 0, y, width: Math.round(reach + 3), height: 4 });
      stage.fill(LACE[0]!, { x: 0, y, width: Math.round(reach - 2), height: 4 });
    }
    // Des remous dans la mousse, et des gerbes au-dessus.
    for (let i = 0; i < 12; i++) {
      const run = (time * 0.9 + i * 0.29) % 1;
      const y = lerp(trough + 6, top + 8, run);
      stage.fill(LACE[i % 2 ? 2 : 1]!, { x: Math.round((i * 11) % 15), y: Math.round(y), width: 5 + (i % 3) * 2, height: 2 });
      stage.speck(LACE[i % 2]!, 4 + ((i * 17) % 34) * run, top + 6 - Math.sin(run * Math.PI) * (10 + (i % 4) * 5), 2 + (i % 2));
    }
  }
}
