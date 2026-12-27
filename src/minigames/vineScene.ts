import type { ItemDef, Point } from '../core/types';
import { decorOf, type MinigameSetup } from './minigame';
import type { Prop, Stage } from './stage';
import { ZONES, type VineKind, type Zone } from './vineCourse';

/** Durée du fondu d'un lieu à l'autre. */
const FADE_TIME = 1.2;
/** Largeur des touffes du plafond, et des buissons au sol. */
const TUFT = 96;
const BUSH = 46;

/** Rang de chaque liane sur sa planche : on la reconnaît à sa couleur autant qu'à sa longueur. */
const CORDS: Record<VineKind, number> = { plain: 0, long: 1, short: 2, worn: 3, flower: 4 };
/** Hauteur d'un tronçon de liane, qui se raccorde à lui-même ; chacune a deux aspects : au repos, près de casser. */
const LINK = 36;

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
  drawVine(kind: VineKind, from: Point, to: Point, { rest = 0, strain = 0, time = 0 } = {}): void {
    const { stage, setup } = this;
    const cord = decorOf(setup.content, 'vine_cord');
    const cell = CORDS[kind] * 2 + (strain > 0.5 && Math.sin(time * 18) > 0 ? 1 : 0);
    const shake = strain > 0 ? Math.sin(time * 46) * strain * 1.6 : 0;
    const long = Math.max(1, Math.hypot(to.x - from.x, to.y - from.y));
    const [ux, uy] = [(to.x - from.x) / long, (to.y - from.y) / long];
    // Ce qui pend sous la main se pose d'abord : la partie tendue passe devant.
    const flower: ItemDef | undefined = kind === 'flower' ? decorOf(setup.content, 'vine_flower') : undefined;
    for (let down = LINK; down - LINK < rest - 8; down += LINK) stage.item(cord, to.x + shake, to.y + down, { cell });
    // On remonte de la main vers la branche ; le dernier tronçon se perd dans les feuilles.
    for (let up = 0; up < long; up += LINK) stage.item(cord, to.x - ux * up + shake, to.y - uy * up, { cell, angle: Math.atan2(-ux, uy) });
    for (let i = 14; flower && i < long; i += 24) stage.item(flower, from.x + ux * i + (i % 48 < 24 ? 4 : -4), from.y + uy * i + 9);
  }
}
