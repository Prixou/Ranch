import { distance } from '../core/math';
import type { DecorDef, Point } from '../core/types';
import type { DecorInstance } from '../world/things';
import type { World } from '../world/world';

/** Largeur d'ombre à partir de laquelle un décor peut cacher quelqu'un. */
const MIN_SHADOW = 13;
/** Au-dessus de cette hauteur, on se cache dans le feuillage et non derrière le pied : à cette part de l'image. */
const TALL = 60;
const PERCH = 0.27;
/** Part de l'image qui doit être pleine là où il se tient : le tronc d'un cocotier ou le pied d'un parasol ne cachent personne. */
const MIN_COVER = 0.55;
/** Taille du corps qui sert à le mesurer, en pixels. */
const BODY = 24;
const FINGER = 6;
/** Part d'un décor qui doit rester visible pour que l'on s'y cache : derrière un sapin, un buisson serait introuvable. */
const MIN_VISIBLE = 0.4;
/** Finesse de ces mesures, en pixels. */
const GRAIN = 4;
/** Le rideau d'arbres qui ferme la carte, en pixels : rien à y fouiller. */
const BORDER = 48;
/** Et l'on ne se cache pas juste à côté : les cimes du bord couvriraient la cachette. */
const HIDEOUT_BORDER = 96;

/** Hauteur où l'on se cache dans un décor de cette taille. */
export const perchOf = (height: number): number => (height > TALL ? height * PERCH : 0);

/** Ce que l'on peut fouiller pendant un cache-cache, et parmi ces décors ceux qui cachent vraiment quelqu'un. */
export class Hideouts {
  /** Du premier plan vers le fond. */
  readonly spots: readonly DecorInstance[];
  private readonly inner: readonly DecorInstance[];

  constructor(private readonly world: World) {
    const screens = world.decor.filter((decor) => decor.def.shadowRadius >= MIN_SHADOW && this.isReachable(decor)).sort((a, b) => b.y - a.y);
    const kinds = [...new Set(screens.map(({ def }) => def))].filter((def) => this.canHide(def));
    this.spots = screens.filter(({ def }) => kinds.includes(def));
    this.inner = this.spots.filter((spot) => world.terrain.isInside(spot, HIDEOUT_BORDER) && this.visibleShare(spot, screens) >= MIN_VISIBLE);
  }

  /** Celles qui sont assez grandes pour quelqu'un de cette taille. */
  fitFor(height: number): readonly DecorInstance[] {
    const fitting = this.inner.filter((spot) => {
      const bounds = this.boundsOf(spot);
      return bounds.height > TALL || height <= bounds.height + 2;
    });
    return fitting.length > 3 ? fitting : this.inner.length > 3 ? this.inner : this.spots;
  }

  boundsOf({ def, x, y }: DecorInstance): { x: number; y: number; width: number; height: number } {
    return this.world.boundsOf(def, { x, y });
  }

  /** Ce que montre l'image à cet endroit, ou tout près. Le vide autour d'un sapin ne cache pas le buisson d'à côté. */
  spotAt(point: Point): DecorInstance | null {
    const touched = this.drawnAt(point);
    if (touched) return touched;
    for (let i = 0; i < 8; i++) {
      const angle = (i * Math.PI) / 4;
      const near = this.drawnAt({ x: point.x + Math.cos(angle) * FINGER, y: point.y + Math.sin(angle) * FINGER });
      if (near) return near;
    }
    return null;
  }

  private drawnAt(point: Point): DecorInstance | null {
    return this.spots.find((spot) => this.world.isDrawnAt(spot.def, spot, point)) ?? null;
  }

  /** Seulement dans la partie où l'on se promène : les arbres du bord ne cachent personne. */
  private isReachable({ x, y }: Point): boolean {
    const { terrain } = this.world;
    return terrain.isInside({ x, y }, BORDER) && distance(terrain.nearestWalkable({ x, y: y + 6 }), { x, y }) < 24;
  }

  /** L'image est-elle assez pleine, à l'endroit où il se tiendrait, pour le masquer ? */
  private canHide(def: DecorDef): boolean {
    const { world } = this;
    const { height } = world.boundsOf(def, { x: 0, y: 0 });
    let [points, drawn] = [0, 0];
    for (let dx = (GRAIN - BODY) / 2; dx < BODY / 2; dx += GRAIN) {
      for (let dy = GRAIN / 2; dy < Math.min(BODY, height); dy += GRAIN) {
        points++;
        if (world.isDrawnAt(def, { x: 0, y: 0 }, { x: dx, y: -perchOf(height) - dy })) drawn++;
      }
    }
    return drawn >= points * MIN_COVER;
  }

  /** Part de son image, de 0 à 1, que les décors placés devant ne recouvrent pas. `screens` : tous ces décors, du premier plan vers le fond. */
  private visibleShare(spot: DecorInstance, screens: readonly DecorInstance[]): number {
    const { world } = this;
    const { x, y, width, height } = this.boundsOf(spot);
    const covers = screens.slice(0, screens.indexOf(spot)).filter((other) => {
      const box = this.boundsOf(other);
      return box.x < x + width && box.x + box.width > x && box.y < y + height && box.y + box.height > y;
    });
    if (covers.length === 0) return 1;
    let [drawn, visible] = [0, 0];
    for (let dx = GRAIN / 2; dx < width; dx += GRAIN) {
      for (let dy = GRAIN / 2; dy < height; dy += GRAIN) {
        const point = { x: x + dx, y: y + dy };
        if (!world.isDrawnAt(spot.def, spot, point)) continue;
        drawn++;
        if (!covers.some((other) => world.isDrawnAt(other.def, other, point))) visible++;
      }
    }
    return visible / Math.max(1, drawn);
  }
}
