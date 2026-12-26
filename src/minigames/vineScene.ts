import type { ItemDef, Point } from '../core/types';
import { decorOf, type MinigameSetup } from './minigame';
import type { Prop, Stage } from './stage';
import { ZONES, type VineKind, type Zone } from './vineCourse';

/** Durée du fondu d'un lieu à l'autre. */
const FADE_TIME = 1.2;
/** Largeur des touffes du plafond, et des buissons au sol. */
const TUFT = 96;
const BUSH = 46;

interface Look {
  edge: string;
  body: readonly [string, string];
  leaf: string | null;
}

/** On reconnaît chaque liane à sa couleur autant qu'à sa longueur. */
const LOOKS: Record<VineKind, Look> = {
  plain: { edge: '#2f6b52', body: ['#5fae62', '#79c06a'], leaf: '#a5dc86' },
  long: { edge: '#23506b', body: ['#3d8c94', '#58a9a4'], leaf: '#9be0cd' },
  short: { edge: '#4d7430', body: ['#9ac94f', '#bade6a'], leaf: '#e3f39a' },
  worn: { edge: '#66432f', body: ['#b98d58', '#d2ae70'], leaf: null },
  flower: { edge: '#2f6b52', body: ['#5fae62', '#79c06a'], leaf: null },
};

/** Le décor de la liane : fonds qui se succèdent, plafond de feuilles, tapis de feuilles, et les lianes elles-mêmes. */
export class VineScene {
  private zone = 0;
  private before = 0;
  private fade = FADE_TIME;
  private readonly stage: Stage;

  constructor(private readonly setup: MinigameSetup) {
    this.stage = setup.stage;
  }

  enter(zone: number): void {
    Object.assign(this, { before: this.zone, zone, fade: 0 });
  }

  update(dt: number): void {
    this.fade = Math.min(FADE_TIME, this.fade + dt);
  }

  /** Lieu affiché, précédé pendant le fondu de celui que l'on quitte. */
  private get layers(): { zone: Zone; alpha: number }[] {
    const alpha = this.fade / FADE_TIME;
    const current = { zone: ZONES[this.zone]!, alpha };
    return alpha < 1 ? [{ zone: ZONES[this.before]!, alpha: 1 }, current] : [current];
  }

  /** Tout ce qui se trouve derrière les lianes. `canopyFrom` : à partir de là, le sol n'est plus que cimes. */
  drawBack(left: number, top: number, floor: number, time: number, canopyFrom: number): void {
    const { stage } = this;
    const props = this.floorProps(left, floor, canopyFrom);
    stage.ground(left);
    stage.cast(props);
    stage.fill('#a0d1a8', { x: 0, y: 0, width: stage.width + 1, height: floor });
    // Le fond défile plus lentement que les lianes.
    for (const { zone, alpha } of this.layers) this.repeat(zone.backdrop, zone.loop, left * 0.3, floor, alpha);
    if (this.fade > FADE_TIME / 2) this.drawAmbience(left, top, floor, time);
    stage.fringe(floor, left);
    for (const { def, x, y, cell } of props) stage.item(def, x, y, { cell });
    this.drawTreetops(left, floor, canopyFrom);
  }

  /** Teinte du lieu, posée sur toute la scène. */
  drawTint(): void {
    const [first, second] = this.layers;
    const { stage } = this;
    const tint = (second ?? first)!.zone.tint;
    if (tint && this.fade > FADE_TIME / 2) stage.fill(tint);
  }

  /** Ce qui bouge au loin : lucioles, eau qui tombe, feuilles emportées par le vent. */
  private drawAmbience(left: number, top: number, floor: number, time: number): void {
    const { stage } = this;
    const wrap = (x: number, span: number): number => ((x % span) + span) % span;
    const span = stage.width + 40;
    if (this.zone === 1) {
      for (let i = 0; i < 16; i++) {
        if (Math.sin(time * 2.2 + i * 1.9) < -0.35) continue;
        const x = wrap(i * 61 + Math.sin(time * 0.7 + i) * 14 - left * 0.5, span) - 20;
        const y = top + 34 + ((i * 37) % 116) + Math.sin(time * 1.1 + i * 2) * 8;
        stage.speck('rgb(255 240 150 / 28%)', x, y, 7);
        stage.speck('#fff6bf', x, y, 2);
      }
    } else if (this.zone === 2) {
      for (let turn = Math.floor((left * 0.3) / 240); turn * 240 < left * 0.3 + stage.width; turn++) {
        for (const [middle, half] of [[62, 24], [176, 32]] as const) {
          for (let i = 0; i < 12; i++) stage.fill('rgb(255 255 255 / 75%)', { x: Math.round(turn * 240 + middle - 120 - half + ((i * 29) % (half * 2)) - left * 0.3), y: floor - 172 + ((time * 130 + i * 47) % 158), width: 2, height: 7 });
        }
      }
    } else if (this.zone === 3) {
      for (let i = 0; i < 12; i++) {
        const x = span - wrap(time * (120 + (i % 4) * 30) + i * 83 + left * 0.6, span) - 20;
        const y = top + 26 + ((i * 53) % 128) + Math.sin(time * 3 + i) * 5;
        if (i % 3 === 0) stage.fill('rgb(255 244 224 / 40%)', { x: Math.round(x), y: Math.round(y), width: 26, height: 1 });
        else stage.speck(i % 2 ? '#ffd9c2' : '#ff9d8a', x, y, 3);
      }
    }
  }

  /** Buissons au pied des troncs, du fond vers l'avant. */
  private floorProps(left: number, floor: number, canopyFrom: number): Prop[] {
    const { stage, setup } = this;
    const [bush, mushrooms, log, stone, flower] = ['bush', 'mushrooms', 'log', 'stone', 'decor_flower'].map((id) => decorOf(setup.content, id));
    const kinds = [bush, this.zone === 2 ? stone : mushrooms, bush, this.zone === 1 ? mushrooms : log];
    // Sur un écran haut, le pré continue devant, plus clairsemé.
    const meadow = [flower, this.zone === 1 ? mushrooms : this.zone === 2 ? stone : flower, stone, flower, bush];
    const pick = <Item>(list: readonly Item[], i: number): Item => list[((i % list.length) + list.length) % list.length]!;
    const props: Prop[] = [];
    for (let i = Math.floor(left / BUSH) - 1; i * BUSH < Math.min(canopyFrom, left + stage.width + BUSH); i++) {
      const x = i * BUSH - left;
      const def = pick(kinds, i * 7);
      props.push({ def, x: x + ((i * 13) % 11), y: floor + 9, cell: def === bush ? ((i * 5) & 7) : 0 });
      for (let row = 1; floor + row * 34 < stage.height + 50; row++) if ((i * 5 + row * 3) % 2 === 0) props.push({ def: pick(meadow, i * 3 + row * 2), x: x + ((i * 17 + row * 23) % 24), y: floor + 12 + row * 34 });
    }
    return props.sort((a, b) => a.y - b.y);
  }

  /** Dans la canopée, on ne voit plus que des cimes, jusqu'en bas. */
  private drawTreetops(left: number, floor: number, canopyFrom: number): void {
    const { stage, setup } = this;
    if (canopyFrom > left + stage.width + TUFT) return;
    const tuft = decorOf(setup.content, 'vine_canopy');
    for (let row = 0; floor + row * 24 < stage.height + 40; row++) {
      for (let i = Math.floor(left / TUFT) - 1; i * TUFT < left + stage.width + TUFT * 2; i++) if (i * TUFT >= canopyFrom) stage.item(tuft, i * TUFT - left + (row % 2) * 48, floor + 34 + row * 24);
    }
  }

  /** Le plafond de feuilles d'où pendent les lianes : les rangées du haut se perdent dans l'ombre. */
  drawCanopy(left: number, top: number): void {
    const { stage } = this;
    stage.fill(ZONES[this.zone]!.sky, { x: 0, y: 0, width: stage.width + 1, height: Math.max(0, top - 22) });
    const rows = Math.ceil((top + 14) / 26);
    for (let row = rows; row > 0; row--) {
      this.repeat('vine_canopy', TUFT, left * (1 - row * 0.06) + (row % 2) * 48, top + 14 - row * 26);
      stage.fill('rgb(31 74 84 / 26%)', { x: 0, y: 0, width: stage.width + 1, height: top + 14 - row * 26 });
    }
    this.repeat('vine_canopy', TUFT, left, top + 14);
  }

  /** Pose la même image côte à côte sur toute la largeur, décalée de `scroll`. */
  private repeat(id: string, gap: number, scroll: number, y: number, alpha = 1): void {
    const { stage, setup } = this;
    const image = decorOf(setup.content, id);
    for (let i = Math.floor(scroll / gap); i * gap < scroll + stage.width + gap; i++) stage.item(image, Math.round(i * gap - scroll), y, { alpha });
  }

  /** Une liane tendue de la branche jusqu'à la main, puis ce qui pend encore dessous. `strain` : de 0 à 1, elle est près de casser. */
  drawVine(kind: VineKind, from: Point, to: Point, { rest = 0, isLit = false, strain = 0, time = 0 } = {}): void {
    const { stage } = this;
    const { edge, body, leaf } = LOOKS[kind];
    const bits = Math.ceil(Math.hypot(to.x - from.x, to.y - from.y) / 2);
    const total = bits + Math.ceil(rest / 2);
    const place = (i: number): Point => {
      const shake = strain > 0 ? Math.sin(time * 46 + i * 0.5) * strain * 1.6 : 0;
      return i <= bits ? { x: from.x + ((to.x - from.x) * i) / bits + shake, y: from.y + ((to.y - from.y) * i) / bits } : { x: to.x, y: to.y + (i - bits) * 2 };
    };
    const thickness = kind === 'worn' ? 4 : kind === 'short' ? 6 : 5;
    if (isLit) for (let i = 0; i <= total; i++) stage.speck('#ffe873', place(i).x, place(i).y, thickness + 3);
    for (let i = 0; i <= total; i++) stage.speck(edge, place(i).x, place(i).y, thickness);
    const [light, dark] = strain > 0.5 && Math.sin(time * 18) > 0 ? ['#e08a5c', '#f0a86c'] : body;
    for (let i = 0; i <= total; i++) stage.speck(i % 6 < 3 ? light : dark, place(i).x, place(i).y, thickness - 2);
    if (kind === 'worn') this.drawFibres(place, total, edge);
    const flower: ItemDef | undefined = kind === 'flower' ? decorOf(this.setup.content, 'vine_flower') : undefined;
    for (let i = 6; flower && i < total; i += 9) stage.item(flower, place(i).x + (i % 2 ? 3 : -3), place(i).y + 7);
    for (let i = 5; leaf && i < total; i += kind === 'long' ? 11 : 9) {
      const { x, y } = place(i);
      const side = i % 2 === 0 ? 1 : -1;
      // Une feuille bombée, sa pointe vers le bas : le dessous à l'ombre, la nervure au soleil.
      const [left, up] = [Math.round(x + side * 6), Math.round(y)];
      const slab = (color: string, dx: number, dy: number, width: number, height: number): void => stage.fill(color, { x: side > 0 ? left + dx : left - dx - width, y: up + dy, width, height });
      slab(edge, -4, -2, 7, 5);
      slab(edge, -3, -3, 5, 7);
      slab(edge, 2, 0, 3, 4);
      slab(body[1], -3, -1, 6, 3);
      slab(body[1], 0, 1, 4, 2);
      slab(leaf, -3, -2, 5, 2);
      slab(leaf, 1, -1, 2, 2);
    }
  }

  /** Brins décollés d'une liane usée. */
  private drawFibres(place: (i: number) => Point, total: number, edge: string): void {
    for (let i = 4; i < total; i += 7) {
      const { x, y } = place(i);
      const side = i % 2 === 0 ? 1 : -1;
      for (const [reach, drop] of [[3, 0], [5, 1], [6, 3]] as const) this.stage.speck(edge, x + side * reach, y + drop, 2);
    }
  }
}
