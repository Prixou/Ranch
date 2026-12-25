import { repeatTile } from '../../assets/pixels';
import { newCreature } from '../../centre/nature';
import type { AnimState, Direction, SpeciesDef } from '../../core/types';
import type { Game } from '../../game';
import { drawActor, placeActor, type PlacedSprite } from '../../render/actorSprite';
import { Camera } from '../../render/camera';
import { drawGuides } from '../../render/debugOverlay';
import { ShadowPainter } from '../../render/shadows';
import { Actor } from '../../world/actor';
import { h } from '../dom';

const MAX_ZOOM = 5;
/** Marge laissée pour agrandir la créature sans que l'aperçu change d'échelle. */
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
  private initialScale = 1;

  constructor(private readonly game: Game) {}

  show(species: SpeciesDef, variant: boolean): void {
    if (this.actor?.species !== species) this.initialScale = species.scale;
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
    this.shadows.draw(context, camera, 0, 0, actor.species.shadowRadius);
    drawActor(context, actor, sprite);
    const line = Math.max(1, Math.round(window.devicePixelRatio));
    context.fillStyle = GROUND_COLOR;
    context.fillRect(0, Math.round(camera.toScreen(actor).y), width, line);
    drawGuides(context, camera, actor, sprite, line);
    return sprite;
  }

  /** Pose les pieds au centre, vers le bas de l'aperçu, au plus grand zoom entier possible ; un dessin immense est réduit pour tenir. */
  private frameCamera({ species, record }: Actor, width: number, height: number): void {
    const { sheet } = this.game.sprites.animation(species, this.state, record.variant);
    const fit = (scale: number): number => Math.min(width / (sheet.frameWidth * scale), (height * 0.8) / (sheet.frameHeight * scale));
    const roomy = fit(Math.max(species.scale, this.initialScale * HEADROOM));
    const tight = fit(species.scale);
    const wanted = roomy >= 1 ? roomy : tight >= 1 ? tight : tight / HEADROOM;
    const zoom = wanted >= 1 ? Math.min(Math.floor(wanted), Math.round(MAX_ZOOM * window.devicePixelRatio)) : wanted;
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
