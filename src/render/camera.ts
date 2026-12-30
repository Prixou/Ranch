import { clamp, damp, distance } from '../core/math';
import type { Point, Rect } from '../core/types';

const MIN_ZOOM = 1;
const MAX_ZOOM = 10;
/** Hauteur de monde visible visée par défaut, en pixels du monde. */
const COMFORTABLE_HEIGHT = 600;
const GLIDE = 6;

/**
 * Fenêtre sur le ranch. Le zoom est un nombre ENTIER de pixels d'écran par pixel du monde :
 * c'est ce qui garde le pixel art parfaitement net, y compris sur les écrans haute densité.
 */
export class Camera {
  /** Point du monde au centre de la vue. */
  x = 0;
  y = 0;
  zoom = 2;
  /** Taille du canvas, en pixels physiques. */
  width = 1;
  height = 1;
  /** Débord permis tout autour, en pixels du monde : une pièce pleine jusqu'aux bords doit pouvoir sortir de sous l'interface. */
  overscroll = 0;
  /** Débord toujours permis sous la carte, en pixels d'écran : au téléphone, jauges et outils en cachent le bas. */
  floor = 0;
  /** De même au-dessus de la carte : le menu en cache le haut, d'autant plus que la vue est éloignée. */
  ceiling = 0;
  private worldWidth = 1;
  private worldHeight = 1;
  private destination: Point | null = null;
  /** Allure du déplacement en cours : plus elle est basse, plus il est doux. */
  private pace = GLIDE;
  private zoomChosen = false;
  /** Bandes de l'écran cachées par l'interface, en pixels : la vue peut dépasser d'autant ces bords de la carte. */
  private hidden = { left: 0, below: 0 };
  private wantedHidden = { left: 0, below: 0 };

  setWorld(width: number, height: number): void {
    this.worldWidth = width;
    this.worldHeight = height;
    this.constrain();
  }

  resize(width: number, height: number): void {
    this.width = width;
    this.height = height;
    // Tant que le joueur n'a pas choisi son zoom, on l'adapte à la taille de la fenêtre.
    if (!this.zoomChosen) this.zoom = clamp(Math.ceil(height / COMFORTABLE_HEIGHT), MIN_ZOOM, MAX_ZOOM);
    this.constrain();
  }

  centerOn(point: Point): void {
    this.destination = null;
    this.x = point.x;
    this.y = point.y;
    this.constrain();
  }

  /** Déplacement progressif, jusqu'à montrer ce point au milieu de ce que l'interface laisse voir. */
  glideTo(point: Point, pace = GLIDE): void {
    this.destination = { x: point.x, y: point.y };
    this.pace = pace;
  }

  /** Regarde ailleurs le temps de `act`, puis revient où elle en était, déplacement en cours compris. */
  glimpse(point: Point, zoom: number, act: () => void): void {
    const { x, y, zoom: usual, destination } = this;
    this.zoom = zoom;
    this.centerOn(point);
    act();
    Object.assign(this, { x, y, zoom: usual, destination });
  }

  /** Signale que l'interface recouvre la gauche ou le bas de l'écran sur cette épaisseur. */
  cover(left: number, below: number): void {
    this.wantedHidden = { left, below };
    this.hidden = { left: Math.max(this.hidden.left, left), below: Math.max(this.hidden.below, below) };
  }

  /** Décale la vue d'une distance exprimée en pixels d'écran. */
  pan(dx: number, dy: number): void {
    this.destination = null;
    this.x += dx / this.zoom;
    this.y += dy / this.zoom;
    this.constrain();
  }

  /** Règle le zoom, au cran entier le plus proche, en gardant immobile le point du monde sous `anchor`. */
  zoomTo(wanted: number, anchor: Point = { x: this.width / 2, y: this.height / 2 }): void {
    const zoom = clamp(Math.round(wanted), MIN_ZOOM, MAX_ZOOM);
    if (zoom === this.zoom) return;
    const before = this.toWorld(anchor);
    this.zoom = zoom;
    this.zoomChosen = true;
    this.destination = null;
    const after = this.toWorld(anchor);
    this.x += before.x - after.x;
    this.y += before.y - after.y;
    this.constrain();
  }

  get canZoomIn(): boolean {
    return this.zoom < MAX_ZOOM;
  }

  get canZoomOut(): boolean {
    return this.zoom > MIN_ZOOM;
  }

  update(dt: number): void {
    const { hidden, wantedHidden } = this;
    if (hidden.left > wantedHidden.left || hidden.below > wantedHidden.below) {
      // La place rendue par l'interface se referme en douceur : la vue ne saute pas.
      const step = this.height * 2 * dt;
      hidden.left = Math.max(wantedHidden.left, hidden.left - step);
      hidden.below = Math.max(wantedHidden.below, hidden.below - step);
      this.constrain();
    }
    if (!this.destination) return;
    // Le but est d'abord ramené dans la carte : près d'un bord, la vue s'en approche autant que possible.
    const goal = this.withinWorld({ x: this.destination.x - hidden.left / this.zoom / 2, y: this.destination.y + (Math.max(hidden.below, this.floor) - this.ceiling) / this.zoom / 2 });
    this.x = damp(this.x, goal.x, this.pace, dt);
    this.y = damp(this.y, goal.y, this.pace, dt);
    if (distance(this, goal) < 0.5) this.destination = null;
  }

  /** Position à l'écran de l'origine du monde, alignée sur la grille de pixels. */
  get originX(): number {
    return Math.round(this.width / 2 - this.x * this.zoom);
  }

  get originY(): number {
    return Math.round(this.height / 2 - this.y * this.zoom);
  }

  toWorld(point: Point): Point {
    return { x: (point.x - this.originX) / this.zoom, y: (point.y - this.originY) / this.zoom };
  }

  toScreen(point: Point): Point {
    return { x: this.originX + point.x * this.zoom, y: this.originY + point.y * this.zoom };
  }

  /** Portion du monde visible. */
  visibleArea(): Rect {
    return { ...this.toWorld({ x: 0, y: 0 }), width: this.width / this.zoom, height: this.height / this.zoom };
  }

  private constrain(): void {
    Object.assign(this, this.withinWorld(this));
  }

  private withinWorld({ x, y }: Point): Point {
    return {
      x: constrainAxis(x, this.width / this.zoom / 2, this.worldWidth, this.overscroll + this.hidden.left / this.zoom, this.overscroll),
      y: constrainAxis(y, this.height / this.zoom / 2, this.worldHeight, Math.max(this.overscroll, this.ceiling / this.zoom), this.overscroll + Math.max(this.floor, this.hidden.below) / this.zoom),
    };
  }
}

/** Garde la vue dans la carte, ou centre la carte si elle est plus petite que la vue ; `before` et `after` : débords permis. */
function constrainAxis(value: number, halfView: number, worldSize: number, before: number, after: number): number {
  const margin = Math.min(halfView, worldSize / 2);
  return clamp(value, margin - before, worldSize - margin + after);
}
