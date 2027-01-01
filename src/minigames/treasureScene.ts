import { clamp, valueNoise } from '../core/math';
import type { ItemDef, Rect } from '../core/types';
import { decorOf, type MinigameSetup } from './minigame';
import type { Prop } from './stage';

/** Largeur des colonnes dont l'eau est faite, en pixels. */
const COLUMN = 2;
/** Sable mouillé, hauts-fonds, sable vu à travers l'eau, et dentelle d'écume. */
const DAMP = 'rgb(146 104 74 / 30%)';
const SHALLOW = 'rgb(168 230 223 / 26%)';
const VEIL = 'rgb(244 226 180 / 34%)';
const LACE = 'rgb(255 255 255 / 62%)';
/** Écart entre deux arbres de la lisière. */
const TREE_GAP = 46;
/** Ce que l'on trouve entre deux parcelles, du fond vers l'avant. */
const AROUND = ['tree', 'log', 'bush', 'pine', 'mushrooms', 'hay_bale'] as const;

/** On attend à l'entrée de la parcelle, de l'autre côté de la corde. */
export const DOORSTEP = -26;

/** Range un dessin selon sa distance : le plus bas à l'écran passe devant. */
export type Stand = (y: number, paint: () => void) => void;

/** Le lieu où l'on creuse : la mer et ses vagues, ou la lisière d'un bois. */
export class TreasureScene {
  private readonly clearings = new Map<string, HTMLCanvasElement>();

  constructor(private readonly setup: MinigameSetup) {}

  /** Le sol commence ici, en pixels depuis le haut : au-dessus, c'est la mer ou les arbres. */
  get horizon(): number {
    return clamp(this.setup.stage.height * 0.18, 48, 92);
  }

  /** `left` : chemin parcouru le long de la plage. */
  drawGround(left: number, plots: readonly Rect[]): void {
    const { stage, scenery } = this.setup;
    stage.ground(left);
    if (scenery.isSeaside) return;
    // Dans un bois, on creuse dans une clairière de terre.
    for (const { x, y, width, height } of plots) {
      const size = [Math.round(width) + 32, Math.round(height) + 36] as const;
      const key = size.join('x');
      let clearing = this.clearings.get(key);
      if (!clearing) this.clearings.set(key, (clearing = stage.clearing(...size)));
      stage.image(clearing, x + width / 2, y + height + 16);
    }
  }

  /** Menues choses au-dessus et au-dessous d'une parcelle : coquillages, étoiles de mer, fleurs… */
  strewn({ rank, x, y, width, height }: Rect & { rank: number }): Prop[] {
    const { stage, content } = this.setup;
    const kinds = ['decor_flower', 'mushrooms', 'decor_flower'].map((id) => decorOf(content, id));
    const props: Prop[] = [];
    const strips = [[this.horizon + 26, y - 14], [y + height + 26, stage.height - 48]] as const;
    strips.forEach(([top, bottom], strip) => {
      // Il faut un peu de place entre la corde et le bord.
      for (let i = 0; i < 5 && bottom - top > 8; i++) {
        const seed = Math.abs((rank * 53 + strip * 31 + i * 47) % 97);
        props.push({ def: kinds[seed % kinds.length], x: x + ((i + 0.2 + (seed % 60) / 100) / 5) * width, y: top + (((seed * 7) % 90) / 90) * (bottom - top) });
      }
    });
    return props;
  }

  /** `front` : jusqu'où descend l'eau en ce moment. */
  drawSea(left: number, front: number, time: number): void {
    const { stage } = this.setup;
    const swell = Math.sin(time * 1.1) * 4;
    const edges: number[] = [];
    for (let x = 0; x < stage.width; x += COLUMN) {
      const along = Math.floor(left) + x;
      const ripple = Math.sin(along * 0.036 + time * 0.8) * 3 + valueNoise(along / 13, 2.5) * 2.4;
      edges.push(Math.round(front + swell + ripple));
    }
    stage.carpet('water', edges.map((height, i) => ({ x: i * COLUMN, y: 0, width: COLUMN, height })), left);
    edges.forEach((edge, column) => {
      const x = column * COLUMN;
      const along = Math.floor(left) + x;
      const paint = (color: string, y: number, height: number): void => stage.fill(color, { x, y, width: COLUMN, height });
      const [near, far] = [12 + valueNoise(along / 17, 7) * 4, 30 + valueNoise(along / 23, 3) * 7].map(Math.round) as [number, number];
      paint(DAMP, edge, Math.round(9 - swell + valueNoise(along / 9, 5) * 2.5));
      paint(SHALLOW, edge - far, far);
      paint(VEIL, edge - near, near);
      // Dentelle d'écume derrière la vague, et deux crêtes qui arrivent du large.
      if (valueNoise(along / 6, Math.floor(time * 3) * 0.7) > 0.1) paint(LACE, edge - 6 - Math.round(valueNoise(along / 4, 9) * 2), 1);
      for (const rank of [0, 1]) {
        const run = time * 0.16 + rank * 0.5;
        if (valueNoise(along / 21, rank * 5 + Math.floor(run)) > -0.25) paint(LACE, Math.round(edge - 58 + (run % 1) * 46 + Math.sin(along * 0.05 + rank * 2) * 2), 1);
      }
      paint('#ffffff', edge - 2, 3);
    });
  }

  /** Les arbres du fond, puis ce qui sépare les parcelles. `gap` : place entre le milieu d'une parcelle et celui de la suivante ; `door` : hauteur où l'on attend, à leur bord. */
  around(left: number, gap: number, plots: readonly { rank: number; width: number; door: number }[]): Prop[] {
    const { stage, content, scenery } = this.setup;
    const props: Prop[] = [];
    const put = (def: ItemDef | undefined, x: number, y: number, cell = 0): void => {
      if (x > -90 && x < stage.width + 90) props.push({ def, x, y, cell });
    };
    const [pine, ...kinds] = ['pine', ...AROUND].map((id) => decorOf(content, id));
    if (!scenery.isSeaside) {
      for (let row = 0; row < 2; row++) for (let i = Math.floor(left / TREE_GAP) - 1; i * TREE_GAP < left + stage.width + TREE_GAP; i++) {
        put(pine, i * TREE_GAP + row * 23 + (Math.abs(i * 29) % 13) - left, this.horizon - 26 + row * 14 + (Math.abs(i * 17) % 7));
      }
    }
    for (const { rank, width, door } of plots) {
      for (const side of [-1, 1]) for (let i = 0; i < 4; i++) {
        const seed = Math.abs((rank * 41 + i * 29 + side * 13 + 97) % 89);
        const reach = width / 2 + 34 + i * 38 + (seed % 14);
        // Chaque parcelle garnit son côté du passage, jusqu'à mi-chemin de la suivante.
        if (reach > gap / 2 + 8) continue;
        const def = kinds[(seed + i) % kinds.length];
        const free = this.horizon + 44 + ((seed * 37 + i * 61) % Math.max(1, Math.round(stage.height - this.horizon - 100)));
        // Rien ne pousse devant l'animal qui attend.
        const hides = reach - width / 2 + DOORSTEP < stage.widthOf(def) / 2 + 12;
        const y = hides ? Math.min(free, door - 10 - (seed % 24)) : free;
        put(def, rank * gap + stage.width / 2 + side * reach - left, y, def?.id === 'bush' ? seed % 8 : def?.id === 'tree' ? seed % 4 : 0);
      }
    }
    return props;
  }
}
