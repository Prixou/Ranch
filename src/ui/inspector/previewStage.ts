import { repeatTile } from '../../assets/pixels';
import { newCreature } from '../../centre/nature';
import { clamp } from '../../core/math';
import type { AnimState, Direction, SpeciesDef } from '../../core/types';
import type { Game } from '../../game';
import { drawActor, footprintOf, placeActor, type PlacedSprite } from '../../render/actorSprite';
import { Camera } from '../../render/camera';
import { drawGuides } from '../../render/debugOverlay';
import { ShadowPainter } from '../../render/shadows';
import { Actor } from '../../world/actor';
import { h } from '../dom';

const MAX_ZOOM = 5;
/** Marge laissée autour de l'animal. */
const HEADROOM = 1.2;
const GROUND_COLOR = '#ff2d2d';

/** Aperçu animé d'une espèce, sur place, avec les mêmes repères que dans le ranch. */
export class PreviewStage {
  readonly canvas = h('canvas', { class: 'stage', attrs: { role: 'img', 'aria-label': 'Aperçu animé de l’espèce' } });
  state: AnimState = 'idle';
  direction: Direction = 'down';
  private readonly camera = new Camera();
  private readonly shadows = new ShadowPainter();
  private actor: Actor | null = null;

  constructor(private readonly game: Game) {}

  show(species: SpeciesDef, variant: boolean): void {
    this.actor = new Actor(newCreature({ uid: 'apercu', speciesId: species.id, nickname: '', variant }), species);
  }

  /** Avance l'animation et redessine ; renvoie ce qui est affiché. */
  update(dt: number): PlacedSprite | null {
    const { actor, camera, canvas, game } = this;
    const context = canvas.getContext('2d');
    if (!actor || !context || canvas.clientWidth === 0) return null;

    actor.mood = this.state;
    actor.vx = this.state === 'walk' ? Math.max(6, actor.species.speed) : 0;
    actor.direction = this.direction;
    if (this.direction === 'left' || this.direction === 'right') actor.facing = this.direction === 'right' ? 1 : -1;
    actor.animate(dt, 0);

    const width = Math.round(canvas.clientWidth * window.devicePixelRatio);
    const height = Math.round(canvas.clientHeight * window.devicePixelRatio);
    if (canvas.width !== width || canvas.height !== height) Object.assign(canvas, { width, height });
    context.imageSmoothingEnabled = false;
    this.frameCamera(actor, width, height);
    this.drawGround(context, width, height);

    const sprite = placeActor(actor, game.sprites, camera);
    this.shadows.drawUnder(context, camera, 0, 0, footprintOf(actor, sprite.sheet));
    drawActor(context, actor, sprite);
    const line = Math.max(1, Math.round(window.devicePixelRatio));
    context.fillStyle = GROUND_COLOR;
    context.fillRect(0, Math.round(camera.toScreen(actor).y), width, line);
    drawGuides(context, camera, actor, sprite, line);
    return sprite;
  }

  /** Pose les pieds au centre, vers le bas de l'aperçu, au plus grand zoom entier possible. */
  private frameCamera({ species, record }: Actor, width: number, height: number): void {
    const { frameWidth, frameHeight } = this.game.sprites.animation(species, this.state, record.variant);
    const fit = Math.min(width / frameWidth, (height * 0.8) / frameHeight) / (species.size * HEADROOM);
    const zoom = clamp(Math.floor(fit), 1, Math.round(MAX_ZOOM * window.devicePixelRatio));
    Object.assign(this.camera, { width, height, zoom, x: 0 });
    this.camera.y = -(height * 0.3) / this.camera.zoom;
  }

  private drawGround(context: CanvasRenderingContext2D, width: number, height: number): void {
    const { camera, game } = this;
    const tile = game.sprites.tile('ground');
    if (!tile) {
      context.fillStyle = '#8fbf6a';
      context.fillRect(0, 0, width, height);
      return;
    }
    const { x, y, width: wide, height: tall } = camera.visibleArea();
    const [left, top] = [Math.floor(x / tile.width) * tile.width, Math.floor(y / tile.height) * tile.height];
    context.setTransform(camera.zoom, 0, 0, camera.zoom, camera.originX, camera.originY);
    repeatTile(context, tile.bitmap, { x: left, y: top, width: x + wide - left, height: y + tall - top });
    context.setTransform(1, 0, 0, 1, 0, 0);
  }
}
