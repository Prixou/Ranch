import { clamp, damp } from '../core/math';
import type { Point, Rect } from '../core/types';

const MIN_ZOOM = 1;
const MAX_ZOOM = 10;
/** Hauteur de monde visible visée par défaut, en pixels du monde. */
const COMFORTABLE_HEIGHT = 600;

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
  private worldWidth = 1;
  private worldHeight = 1;
  private destination: Point | null = null;
  private zoomChosen = false;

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

  /** Déplacement progressif vers un point. */
  glideTo(point: Point): void {
    this.destination = { x: point.x, y: point.y };
  }

  /** Décale la vue d'une distance exprimée en pixels d'écran. */
  pan(dx: number, dy: number): void {
    this.destination = null;
    this.x += dx / this.zoom;
    this.y += dy / this.zoom;
    this.constrain();
  }

  /** Change de cran de zoom en gardant immobile le point du monde sous `anchor`. */
  zoomBy(steps: number, anchor: Point = { x: this.width / 2, y: this.height / 2 }): void {
    const zoom = clamp(this.zoom + steps, MIN_ZOOM, MAX_ZOOM);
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
    if (!this.destination) return;
    this.x = damp(this.x, this.destination.x, 6, dt);
    this.y = damp(this.y, this.destination.y, 6, dt);
    const { x, y } = this;
    this.constrain();
    const arrived = Math.abs(this.destination.x - this.x) + Math.abs(this.destination.y - this.y) < 0.5;
    if (arrived || this.x !== x || this.y !== y) this.destination = null;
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

  /** Portion du monde visible, élargie de `margin` pixels du monde. */
  visibleArea(margin = 0): Rect {
    const corner = this.toWorld({ x: 0, y: 0 });
    return {
      x: corner.x - margin,
      y: corner.y - margin,
      width: this.width / this.zoom + margin * 2,
      height: this.height / this.zoom + margin * 2,
    };
  }

  private constrain(): void {
    this.x = constrainAxis(this.x, this.width / this.zoom / 2, this.worldWidth);
    this.y = constrainAxis(this.y, this.height / this.zoom / 2, this.worldHeight);
  }
}

/** Garde la vue dans la carte, ou centre la carte si elle est plus petite que la vue. */
function constrainAxis(value: number, halfView: number, worldSize: number): number {
  return halfView * 2 >= worldSize ? worldSize / 2 : clamp(value, halfView, worldSize - halfView);
}
