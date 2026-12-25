import { lerp, valueNoise } from '../core/math';
import type { ItemDef, Point } from '../core/types';
import { decorOf, type MinigameSetup } from './minigame';
import type { Prop } from './stage';

/** Largeur des colonnes dont le bord de l'eau est fait. */
const COLUMN = 3;
const LACE = '#e9fbfd';
const SHADE = '#123f6e';

/** La crique vue de haut : la mer et ses ombres, puis le sable et le ponton. */
export class FishingScene {
  private readonly dock: ItemDef | undefined;

  constructor(private readonly setup: MinigameSetup) {
    this.dock = decorOf(setup.content, 'dock');
  }

  /** Où commence le sable. */
  get shore(): number {
    return Math.round(this.setup.stage.height * 0.85);
  }

  drawSea(time: number): void {
    const { stage } = this.setup;
    const sea = new Path2D();
    sea.rect(0, 0, stage.width + 1, stage.height + 1);
    stage.carpet('water', sea, 0);
    // Le large est plus sombre ; près du bord, on devine le sable.
    for (let i = 0; i < 3; i++) {
      const deep = new Path2D();
      for (let x = 0; x < stage.width; x += COLUMN) deep.rect(x, 0, COLUMN, Math.round(this.shore * (0.46 - i * 0.14) + Math.sin(x * 0.03 + i * 2 + time * 0.3) * 6 + valueNoise(x / 24, i * 5 + 1.5) * 12));
      stage.fill('rgb(20 74 132 / 14%)', deep);
    }
    for (let i = 0; i < 16; i++) {
      const life = (time * 0.22 + i * 0.37) % 1;
      const seed = i * 61 + Math.floor(time * 0.22 + i * 0.37) * 97;
      const x = (seed * 13) % stage.width;
      const y = 40 + ((seed * 7) % Math.max(1, this.shore - 70));
      const width = 8 + (seed % 10);
      stage.fill(`rgb(255 255 255 / ${Math.round(Math.sin(life * Math.PI) * 45)}%)`, { x: Math.round(x), y: Math.round(y), width, height: 1 });
    }
  }

  /** Ombre d'un poisson : un corps en fuseau et une queue qui bat. */
  drawShade({ x, y }: Point, size: number, heading: number, time: number, alpha: number, isWild: boolean): void {
    const { stage } = this.setup;
    const [cos, sin] = [Math.cos(heading), Math.sin(heading) * 0.75];
    const beat = Math.sin(time * (isWild ? 24 : 6) + size) * size * (isWild ? 0.4 : 0.2);
    const paint = (along: number, aside: number, radius: number): void => {
      const [cx, cy] = [x + cos * along - sin * aside, y + sin * along + cos * aside];
      const r = Math.max(1, Math.round(radius));
      const tall = Math.max(1, Math.round(r * 0.8));
      for (let row = -tall; row <= tall; row++) {
        const half = Math.round(r * Math.sqrt(1 - (row / (tall + 0.5)) ** 2));
        body.rect(Math.round(cx) - half, Math.round(cy) + row, half * 2 + 1, 1);
      }
    };
    const body = new Path2D();
    for (let i = 0; i <= 6; i++) {
      const t = i / 6;
      paint(lerp(size, -size * 0.75, t), t > 0.5 ? beat * (t - 0.5) : 0, size * 0.42 * Math.sin(Math.PI * lerp(0.22, 0.92, t)) + 1);
    }
    for (const side of [-1, 1]) for (const step of [0, 1]) paint(-size * (0.95 + step * 0.22), beat * 0.8 + side * size * (0.1 + step * 0.16), size * 0.15);
    stage.fill(`${SHADE}${Math.round(alpha * 185).toString(16).padStart(2, '0')}`, body);
  }

  /** Rond dans l'eau, en pointillé quand il s'efface. */
  drawRing(x: number, y: number, radius: number, alpha: number): void {
    const { stage } = this.setup;
    const steps = Math.max(8, Math.round(radius * 2.2));
    for (let i = 0; i < steps; i++) {
      const angle = (i / steps) * Math.PI * 2;
      stage.speck(`rgb(255 255 255 / ${Math.round(Math.max(0, alpha) * 80)}%)`, x + Math.cos(angle) * radius, y + Math.sin(angle) * radius * 0.6, 2);
    }
  }

  drawShore(time: number): void {
    const { stage, content } = this.setup;
    const { shore } = this;
    const tide = Math.sin(time * 1.1) * 3;
    const land = new Path2D();
    const edges: number[] = [];
    for (let x = 0; x < stage.width; x += COLUMN) {
      const edge = Math.round(shore + tide + Math.sin(x * 0.034 + time * 0.7) * 3 + valueNoise(x / 13, 2.5) * 4);
      edges.push(edge);
      land.rect(x, edge, COLUMN, stage.height - edge + 1);
    }
    edges.forEach((edge, i) => {
      const x = i * COLUMN;
      stage.fill('rgb(150 226 232 / 38%)', { x, y: edge - 24 - Math.round(valueNoise(x / 19, 6) * 6), width: COLUMN, height: 26 + Math.round(valueNoise(x / 19, 6) * 6) });
    });
    stage.carpet('ground', land, 0);
    edges.forEach((edge, i) => {
      const x = i * COLUMN;
      stage.fill('rgb(176 122 72 / 34%)', { x, y: edge, width: COLUMN, height: Math.round(9 - tide) });
      stage.fill(LACE, { x, y: edge - 2, width: COLUMN, height: 3 });
      if (valueNoise(x / 6, Math.floor(time * 3) * 0.7) > 0) stage.fill('rgb(255 255 255 / 75%)', { x, y: edge - 9, width: COLUMN, height: 1 });
    });
    const middle = Math.round(stage.width / 2);
    stage.item(this.dock, middle, shore + 50);
    const props: Prop[] = [
      { def: decorOf(content, 'palm_dwarf'), x: middle - 118, y: shore + 46 },
      { def: decorOf(content, 'bucket'), x: middle + 62, y: shore + 34 },
      { def: decorOf(content, 'beach_rock_small'), x: middle + 122, y: shore + 44 },
      { def: decorOf(content, 'palm'), x: middle + 205, y: shore + 52 },
      { def: decorOf(content, 'barrel'), x: middle - 210, y: shore + 46 },
    ];
    stage.cast(props);
    stage.dress(props);
    // Sur un petit écran, le grand récif prendrait la place des poissons.
    const reefs = [[28, 86, 'sea_rock_small'], [stage.width - 34, 128, 'sea_rock_flat']] as const;
    for (const [x, y, id] of stage.width > 260 ? reefs : reefs.slice(0, 1)) stage.item(decorOf(content, id), x, y);
  }

  /** La canne plie quand la ligne tire. */
  drawRod(hand: Point, tip: Point): void {
    const { stage } = this.setup;
    const steps = 26;
    const control = { x: hand.x + 12, y: Math.min(hand.y - 34, tip.y - 4) };
    const at = (t: number): Point => ({ x: (1 - t) ** 2 * hand.x + 2 * (1 - t) * t * control.x + t * t * tip.x, y: (1 - t) ** 2 * hand.y + 2 * (1 - t) * t * control.y + t * t * tip.y });
    for (let i = 0; i <= steps; i++) stage.speck('#4f2c28', at(i / steps).x, at(i / steps).y, i < 8 ? 5 : i < 17 ? 4 : 3);
    for (let i = 0; i <= steps; i++) stage.speck(i < 7 ? '#d8574f' : i % 6 === 0 ? '#fff4dc' : '#d39a4d', at(i / steps).x, at(i / steps).y, i < 8 ? 3 : i < 17 ? 2 : 1);
  }

  /** Fil qui pend un peu entre la canne et le bouchon ; rouge quand il va casser. */
  drawLine(from: Point, to: Point, hang: number, isHot = false): void {
    const { stage } = this.setup;
    const steps = Math.max(8, Math.round(Math.hypot(to.x - from.x, to.y - from.y) / 2));
    for (let i = 0; i <= steps; i++) {
      const t = i / steps;
      stage.speck(isHot ? '#ffb3a6' : '#fffdf5', lerp(from.x, to.x, t), lerp(from.y, to.y, t) + Math.sin(t * Math.PI) * hang, 1);
    }
  }
}
