import { pmdDirectionFromVector } from '../assets/pmd';
import { lerp, valueNoise } from '../core/math';
import type { ItemDef, Point, SpeciesDef } from '../core/types';
import { decorOf, type MinigameSetup } from './minigame';
import type { Prop } from './stage';

/** Largeur des colonnes dont le bord de l'eau est fait. */
const COLUMN = 3;
const LACE = '#e9fbfd';
/** Ce qui pousse au fond, près du bord : place en largeur, distance au sable. */
const GARDEN = [[0.1, 52, 'coral_red'], [0.24, 92, 'seaweed'], [0.79, 74, 'coral_violet'], [0.9, 46, 'seaweed'], [0.67, 112, 'coral_brain'], [0.34, 58, 'anemone']] as const;
const SHADES = { calm: '#123f6e', restless: '#7a3b4a', wild: '#b3202c' } as const;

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
    stage.carpet('water', [{ x: 0, y: 0, width: stage.width + 1, height: stage.height + 1 }]);
    // Le large est plus sombre ; près du bord, on devine le sable.
    for (let i = 0; i < 3; i++) {
      const deep = new Path2D();
      for (let x = 0; x < stage.width; x += COLUMN) deep.rect(x, 0, COLUMN, Math.round(this.shore * (0.46 - i * 0.14) + Math.sin(x * 0.03 + i * 2 + time * 0.3) * 6 + valueNoise(x / 24, i * 5 + 1.5) * 12));
      stage.fill('rgb(20 74 132 / 14%)', deep);
    }
    // Vers le bord, le sable du fond affleure ; coraux et algues se devinent sous l'eau.
    const shallows = new Path2D();
    for (let x = 0; x < stage.width; x += COLUMN) {
      const top = Math.round(this.shore - 62 + Math.sin(x * 0.026 + 1) * 9 + valueNoise(x / 21, 7.5) * 14);
      shallows.rect(x, top, COLUMN, this.shore - top + 12);
    }
    stage.fill('rgb(120 214 214 / 24%)', shallows);
    for (const [share, out, id] of GARDEN) stage.item(decorOf(this.setup.content, id), stage.width * share + Math.sin(time * 1.4 + out) * 1.2, this.shore - out, { alpha: 0.42 });
    for (let i = 0; i < 16; i++) {
      const life = (time * 0.22 + i * 0.37) % 1;
      const seed = i * 61 + Math.floor(time * 0.22 + i * 0.37) * 97;
      const x = (seed * 13) % stage.width;
      const y = 40 + ((seed * 7) % Math.max(1, this.shore - 70));
      const width = 8 + (seed % 10);
      stage.fill(`rgb(255 255 255 / ${Math.round(Math.sin(life * Math.PI) * 45)}%)`, { x: Math.round(x), y: Math.round(y), width, height: 1 });
    }
  }

  /** Un poisson sous la surface : sa vraie silhouette, noyée dans l'eau ; en attendant son image, un corps en fuseau et une queue qui bat. */
  drawShade({ x, y }: Point, size: number, heading: number, time: number, alpha: number, mood: keyof typeof SHADES, species?: SpeciesDef): void {
    const { stage } = this.setup;
    if (species && stage.sprites.animation(species, 'walk', false).sheet.isPmd) {
      const [scale, tall] = [Math.max(1, size / 11), stage.sizeOf(species, false).height];
      const place = { species, variant: false, x, scale, facing: pmdDirectionFromVector(Math.cos(heading), Math.sin(heading)), state: 'walk' as const, time: time * (mood === 'wild' ? 3 : mood === 'restless' ? 2 : 1) };
      stage.creature({ ...place, y: y + (tall * scale) / 2 + 5, alpha: alpha * 0.22, tint: '#0c2f5c' });
      stage.creature({ ...place, y: y + (tall * scale) / 2, alpha: alpha * 0.9 });
      return stage.creature({ ...place, y: y + (tall * scale) / 2, alpha: alpha * (mood === 'calm' ? 0.72 : 0.62), tint: mood === 'calm' ? '#1c5c9c' : SHADES[mood] });
    }
    const [cos, sin] = [Math.cos(heading), Math.sin(heading) * 0.75];
    const isWild = mood === 'wild';
    const beat = Math.sin(time * (isWild ? 24 : mood === 'restless' ? 15 : 6) + size) * size * (isWild ? 0.4 : 0.2);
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
    stage.fill(`${SHADES[mood]}${Math.round(alpha * (isWild ? 215 : 185)).toString(16).padStart(2, '0')}`, body);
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
    const edges: number[] = [];
    for (let x = 0; x < stage.width; x += COLUMN) edges.push(Math.round(shore + tide + Math.sin(x * 0.034 + time * 0.7) * 3 + valueNoise(x / 13, 2.5) * 4));
    edges.forEach((edge, i) => {
      const x = i * COLUMN;
      stage.fill('rgb(150 226 232 / 38%)', { x, y: edge - 24 - Math.round(valueNoise(x / 19, 6) * 6), width: COLUMN, height: 26 + Math.round(valueNoise(x / 19, 6) * 6) });
    });
    stage.carpet('ground', edges.map((y, i) => ({ x: i * COLUMN, y, width: COLUMN, height: stage.height - y + 1 })));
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
      { def: decorOf(content, 'seashells'), x: middle - 62, y: shore + 40 },
    ];
    stage.dress(props);
    // Sur un petit écran, le grand récif prendrait la place des poissons.
    const reefs = [[28, 86, 'sea_rock_small'], [stage.width - 34, 128, 'sea_rock_flat']] as const;
    if (stage.width > 380) stage.item(decorOf(content, 'rowboat'), middle + 118, shore + 4 + Math.round(Math.sin(time * 1.3) * 1.5));
    for (const [x, y, id] of stage.width > 260 ? reefs : reefs.slice(0, 1)) stage.item(decorOf(content, id), x, y);
  }

  /** La canne plie quand la ligne tire : poignée de liège, moulinet de laiton, un brin de bambou à bagues qui s'affine. */
  drawRod(hand: Point, tip: Point): void {
    const { stage, content } = this.setup;
    const steps = 34;
    const control = { x: hand.x + 12, y: Math.min(hand.y - 34, tip.y - 4) };
    const at = (t: number): Point => ({ x: (1 - t) ** 2 * hand.x + 2 * (1 - t) * t * control.x + t * t * tip.x, y: (1 - t) ** 2 * hand.y + 2 * (1 - t) * t * control.y + t * t * tip.y });
    const size = (i: number): number => (i < 10 ? 5 : i < 22 ? 3 : 2);
    for (let i = 0; i <= steps; i++) stage.speck('#3a1f28', at(i / steps).x, at(i / steps).y, size(i) + 2);
    for (let i = 0; i <= steps; i++) {
      const { x, y } = at(i / steps);
      const [dark, light] = i < 10 ? (i % 3 === 0 ? ['#a8703c', '#cf9a5c'] : ['#c78f52', '#f0c98c']) : i % 6 === 0 ? ['#b23a40', '#f0766a'] : ['#b9792f', '#f6cf74'];
      stage.speck(dark!, x, y, size(i));
      if (i < 22) stage.speck(light!, x - 1, y - 0.5, Math.max(1, size(i) - 3));
    }
    const spool = at(11 / steps);
    stage.item(decorOf(content, 'fish_reel'), spool.x + 4, spool.y + 9);
  }

  /** Le viseur : un cercle en tirets qui tourne, et une mire au milieu. */
  drawTarget({ x, y }: Point, radius: number, color: string, time: number): void {
    const { stage } = this.setup;
    const steps = Math.round(radius * 2.4);
    for (let i = 0; i < steps; i++) {
      if (i % 9 > 5) continue;
      const angle = (i / steps) * Math.PI * 2 + time * 0.25;
      stage.speck('rgb(18 63 110 / 45%)', x + Math.cos(angle) * radius, y + Math.sin(angle) * radius + 2, 2);
      stage.speck(color, x + Math.cos(angle) * radius, y + Math.sin(angle) * radius, 2);
    }
    for (const [dx, dy] of [[-1, 0], [1, 0], [0, -1], [0, 1]] as const) {
      const gap = 6 + Math.sin(time * 5) * 1.5;
      for (const [tint, size] of [['#123f6e', 5], [color, 3]] as const) for (let k = 0; k < 3; k++) stage.speck(tint, x + dx * (gap + k * 3), y + dy * (gap + k * 3), size);
    }
    stage.speck(color, x, y, 3);
  }

  /** Le vol du bouchon, en pointillé, de la canne à la mire. */
  drawThrow(from: Point, to: Point, color: string, time: number): void {
    const { stage } = this.setup;
    const steps = Math.max(6, Math.round(Math.hypot(to.x - from.x, to.y - from.y) / 11));
    for (let i = 0; i < steps; i++) {
      const t = (i + ((time * 2) % 1)) / steps;
      stage.speck(color, lerp(from.x, to.x, t), lerp(from.y, to.y, t) - Math.sin(t * Math.PI) * 38, 2);
    }
  }

  /** Chevrons le long de la ligne : vers le ponton quand on peut tirer, vers le large quand il faut lâcher. */
  drawPull(fish: Point, tip: Point, isAway: boolean, time: number): void {
    const { stage } = this.setup;
    const length = Math.hypot(tip.x - fish.x, tip.y - fish.y);
    const [ux, uy] = [(tip.x - fish.x) / Math.max(1, length), (tip.y - fish.y) / Math.max(1, length)];
    const way = isAway ? -1 : 1;
    for (let d = 34 + ((((time * 46 * way) % 20) + 20) % 20); d < length - 8; d += 20) {
      const [x, y] = [fish.x + ux * d, fish.y + uy * d];
      for (const [color, size] of [['#3b2742', 5], [isAway ? '#ff7a6e' : '#b9f7a4', 3]] as const) for (let k = 0; k < 4; k++) for (const side of [-1, 1]) stage.speck(color, x - ux * k * 1.8 * way - uy * side * k * 2, y - uy * k * 1.8 * way + ux * side * k * 2, size);
    }
  }

  /** L'effort de la ligne, en anneau autour de la prise : plein, elle casse. */
  drawTension({ x, y }: Point, radius: number, tension: number, color: string): void {
    const { stage } = this.setup;
    const steps = Math.round(radius * 3.4);
    const dot = (i: number, tint: string, size: number): void => {
      const angle = (i / steps) * Math.PI * 2 - Math.PI / 2;
      stage.speck(tint, x + Math.cos(angle) * radius, y + Math.sin(angle) * radius, size);
    };
    for (let i = 0; i < steps; i++) dot(i, '#3b2742', 7);
    for (let i = 0; i < steps; i++) dot(i, i / steps < tension ? color : '#6f8fb0', 4);
  }

  /** Fil qui pend un peu entre la canne et le bouchon ; plus épais, il a une prise au bout. */
  drawLine(from: Point, to: Point, hang: number, color?: string): void {
    const { stage } = this.setup;
    const steps = Math.max(8, Math.round(Math.hypot(to.x - from.x, to.y - from.y) / 2));
    for (let i = 0; i <= steps; i++) {
      const t = i / steps;
      stage.speck(color ?? '#fffdf5', lerp(from.x, to.x, t), lerp(from.y, to.y, t) + Math.sin(t * Math.PI) * hang, color ? 2 : 1);
    }
  }
}
