import type { SpriteBank } from '../assets/bank';
import type { SpriteSheet } from '../assets/sheet';
import type { EmoteKind, ItemDef, Point, Rect } from '../core/types';
import { FOOD_BITES } from '../world/things';
import type { World } from '../world/world';
import { drawActor, drawMissingLabel, placeActor } from './actorSprite';
import { Camera } from './camera';
import { DebugOverlay, type InspectorView } from './debugOverlay';
import { GroundLayer } from './ground';
import { ShadowPainter } from './shadows';

/** Rotation des jouets par crans : les pixels restent lisibles pendant qu'ils roulent. */
const SPIN_STEP = Math.PI / 8;
const BELL_SWING_DURATION = 2.4;
/** Hauteurs dans le ranch, en pixels du monde, quelle que soit la taille du PNG. */
const EMOTE_HEIGHT = 16;
const BELL_HEIGHT = 32;
/** Remplace une émote dont le PNG manque. */
const EMOTE_TEXT: Record<EmoteKind, string> = { heart: '♥', zzz: 'Zzz', music: '♪', hungry: '…', surprise: '!' };

/** Aperçu de l'objet que l'outil courant s'apprête à lancer. */
export interface ToolPreview {
  image: SpriteSheet;
  item: Pick<ItemDef, 'scale' | 'offsetY' | 'shadowRadius'>;
  ground: Point;
}

export interface ViewState {
  selectedUid: string | null;
  preview: ToolPreview | null;
  /** `null` quand l'inspecteur est fermé. */
  inspector: InspectorView | null;
}

/** Rien que le ranch : sans sélection, ni aperçu, ni repères (photos). */
export const CLEAN_VIEW: ViewState = { selectedUid: null, preview: null, inspector: null };

interface Drawable {
  /** Ordonnée au sol : plus elle est grande, plus l'objet est proche de l'écran. */
  depth: number;
  draw(): void;
}

/** Dessine le ranch dans son canvas. Aucune forme de décor ici : seulement des PNG, des ombres et des repères. */
export class Renderer {
  readonly camera = new Camera();
  private readonly context: CanvasRenderingContext2D;
  private readonly shadows = new ShadowPainter();
  private readonly overlay = new DebugOverlay();
  private ground: GroundLayer;

  constructor(
    readonly canvas: HTMLCanvasElement,
    private readonly world: World,
    private bank: SpriteBank,
  ) {
    const context = canvas.getContext('2d', { alpha: false });
    if (!context) throw new Error('Canvas 2D indisponible dans ce navigateur');
    this.context = context;
    this.ground = new GroundLayer(world.terrain, bank);
    this.camera.setWorld(world.terrain.width, world.terrain.height);
  }

  /** À appeler quand les images ou la carte ont été relues. */
  refresh(bank: SpriteBank): void {
    this.bank = bank;
    this.ground = new GroundLayer(this.world.terrain, bank);
    this.camera.setWorld(this.world.terrain.width, this.world.terrain.height);
  }

  /** Taille en pixels physiques : un pixel du canvas correspond toujours à un pixel de l'écran. */
  resize(width: number, height: number): void {
    if (this.canvas.width === width && this.canvas.height === height) return;
    this.canvas.width = width;
    this.canvas.height = height;
    this.camera.resize(width, height);
  }

  draw(view: ViewState): void {
    const { context, camera, world } = this;
    context.setTransform(1, 0, 0, 1, 0, 0);
    context.globalAlpha = 1;
    context.globalCompositeOperation = 'source-over';
    // Redimensionner un canvas réinitialise son contexte : on réaffirme le rendu net à chaque image.
    context.imageSmoothingEnabled = false;

    this.ground.draw(context, camera, world.time);
    const placements = this.world.actors.map((actor) => ({ actor, sprite: placeActor(actor, this.bank, camera) }));
    this.drawShadows(view, placements);
    for (const drawable of this.sortedDrawables(placements)) drawable.draw();
    this.drawAmbience();
    this.drawBell();
    this.drawEmotes();
    if (view.preview) this.drawPreview(view.preview);
    if (view.inspector) this.overlay.draw(context, camera, world, this.bank, view.inspector);
  }

  private drawShadows(view: ViewState, placements: readonly { actor: World['actors'][number]; sprite: ReturnType<typeof placeActor> }[]): void {
    const { context, camera, shadows, world } = this;
    for (const { def, x, y } of world.decor) shadows.draw(context, camera, x, y, def.shadowRadius * def.scale);
    for (const { def, x, y, z } of [...world.foods, ...world.toys, ...world.nursery.eggs]) shadows.draw(context, camera, x, y, def.shadowRadius * def.scale, z);
    for (const { actor, sprite } of placements) {
      const shadowRadius = sprite.sheet.isPmd ? Math.max(8, Math.round(sprite.sheet.visibleArea.width * 0.44)) : actor.species.shadowRadius;
      if (actor.uid === view.selectedUid) shadows.drawRing(context, camera, actor.x, actor.y, shadowRadius + 5);
      shadows.draw(context, camera, actor.x, actor.y, shadowRadius, actor.z + sprite.deformation.lift);
    }
  }

  /** Tout ce qui se dresse sur le sol, trié du fond vers l'avant selon la position des pieds. */
  private sortedDrawables(placements: readonly { actor: World['actors'][number]; sprite: ReturnType<typeof placeActor> }[]): Drawable[] {
    const { context, world, bank } = this;
    const drawables: Drawable[] = [];

    for (const { def, x, y } of world.decor) {
      const sheet = bank.item(def);
      const box = this.itemBox(sheet, def, x, y);
      if (this.isOnScreen(box)) drawables.push({ depth: y, draw: () => this.drawItem(sheet, box, world.time) });
    }
    for (const food of world.foods) {
      const sheet = bank.item(food.def);
      const size = 0.55 + 0.45 * (food.bitesLeft / FOOD_BITES);
      const box = this.itemBox(sheet, { ...food.def, scale: food.def.scale * size }, food.x, food.y - food.z);
      drawables.push({ depth: food.y, draw: () => this.drawItem(sheet, box, world.time) });
    }
    for (const toy of world.toys) {
      const sheet = bank.item(toy.def);
      const box = this.itemBox(sheet, toy.def, toy.x, toy.y - toy.z);
      drawables.push({ depth: toy.isHeld ? Infinity : toy.y, draw: () => this.drawItem(sheet, box, world.time, Math.round(toy.angle / SPIN_STEP) * SPIN_STEP) });
    }
    for (const egg of world.nursery.eggs) {
      const sheet = bank.item(egg.def);
      const box = this.itemBox(sheet, egg.def, egg.x, egg.y - egg.z);
      drawables.push({ depth: egg.y, draw: () => this.drawItem(sheet, box, world.time, egg.angle) });
    }
    for (const { actor, sprite } of placements) drawables.push({ depth: actor.depth, draw: () => drawActor(context, actor, sprite, world.time) });
    return drawables.sort((a, b) => a.depth - b.depth);
  }

  /** Cadre à l'écran d'un objet ancré en bas au centre sur le point du monde (x, y). */
  private itemBox(sheet: SpriteSheet, item: Pick<ItemDef, 'scale' | 'offsetY'>, x: number, y: number): Rect {
    const scale = item.scale * this.camera.zoom;
    const width = Math.max(1, Math.round(sheet.frameWidth * scale));
    const height = Math.max(1, Math.round(sheet.frameHeight * scale));
    const foot = this.camera.toScreen({ x, y });
    return { x: Math.round(foot.x - width / 2), y: Math.round(foot.y) - height + Math.round(item.offsetY * scale), width, height };
  }

  private drawItem(sheet: SpriteSheet, box: Rect, time: number, angle = 0): void {
    const { context } = this;
    const source = sheet.frameRect(sheet.frameAt(time), 'down');
    if (angle === 0) {
      context.drawImage(sheet.image, source.x, source.y, source.width, source.height, box.x, box.y, box.width, box.height);
    } else {
      context.save();
      context.translate(box.x + box.width / 2, box.y + box.height / 2);
      context.rotate(angle);
      context.drawImage(sheet.image, source.x, source.y, source.width, source.height, -box.width / 2, -box.height / 2, box.width, box.height);
      context.restore();
    }
    if (sheet.isMissing) drawMissingLabel(context, sheet.path, box);
  }

  private isOnScreen(box: Rect): boolean {
    return box.x < this.camera.width && box.y < this.camera.height && box.x + box.width > 0 && box.y + box.height > 0;
  }

  /** Teinte dorée ou bleutée du moment, multipliée sur toute l'image. */
  private drawAmbience(): void {
    if (!this.world.ambience) return;
    const [r, g, b] = this.world.clock.tint;
    if (r + g + b >= 765) return;
    const { context } = this;
    context.globalCompositeOperation = 'multiply';
    context.fillStyle = `rgb(${r}, ${g}, ${b})`;
    context.fillRect(0, 0, this.camera.width, this.camera.height);
    context.globalCompositeOperation = 'source-over';
  }

  private drawEmotes(): void {
    const { context, camera, world } = this;
    for (const emote of world.emotes) {
      if (emote.age < 0) continue;
      const growth = Math.min(1, emote.age / 0.12);
      const at = camera.toScreen({ x: emote.x + Math.sin(emote.age * 5 + emote.phase) * 2, y: emote.y - emote.z });
      context.globalAlpha = Math.min(1, (emote.life - emote.age) / 0.35);
      const image = this.bank.emote(emote.kind);
      if (image) {
        const scale = scaleToHeight(image, EMOTE_HEIGHT * camera.zoom) * growth;
        const width = Math.round(image.width * scale);
        const height = Math.round(image.height * scale);
        context.drawImage(image.bitmap, Math.round(at.x - width / 2), Math.round(at.y - height), width, height);
      } else {
        this.drawEmoteText(EMOTE_TEXT[emote.kind], at);
      }
    }
    context.globalAlpha = 1;
  }

  private drawEmoteText(text: string, at: Point): void {
    const { context, camera } = this;
    context.font = `700 ${12 * camera.zoom}px system-ui, sans-serif`;
    context.textAlign = 'center';
    context.textBaseline = 'bottom';
    context.lineWidth = 2 * camera.zoom;
    context.lineJoin = 'round';
    context.strokeStyle = '#fff6e3';
    context.strokeText(text, at.x, at.y);
    context.fillStyle = '#b8405e';
    context.fillText(text, at.x, at.y);
  }

  /** Clochette qui se balance là où le joueur vient de sonner. */
  private drawBell(): void {
    const { context, camera, world } = this;
    const call = world.bellCall;
    const image = this.bank.icon('bell');
    if (!call || !image) return;
    const age = world.time - call.startedAt;
    if (age > BELL_SWING_DURATION) return;
    const fade = 1 - age / BELL_SWING_DURATION;
    const scale = scaleToHeight(image, BELL_HEIGHT * camera.zoom);
    const at = camera.toScreen({ x: call.x, y: call.y - 34 });
    context.save();
    context.globalAlpha = Math.min(1, fade * 3);
    context.translate(Math.round(at.x), Math.round(at.y - image.height * scale * 0.5));
    context.rotate(Math.sin(age * 17) * 0.5 * fade);
    context.drawImage(image.bitmap, (-image.width * scale) / 2, 0, image.width * scale, image.height * scale);
    context.restore();
  }

  private drawPreview({ image, item, ground }: ToolPreview): void {
    const { context, camera, shadows } = this;
    shadows.draw(context, camera, ground.x, ground.y, Math.max(5, item.shadowRadius));
    context.globalAlpha = 0.75;
    this.drawItem(image, this.itemBox(image, item, ground.x, ground.y - 7), 0);
    context.globalAlpha = 1;
  }
}

/** Agrandissement qui donne cette hauteur, arrondi à des pixels entiers tant que l'écart de taille reste discret. */
function scaleToHeight(image: { height: number }, height: number): number {
  const scale = height / image.height;
  const whole = Math.round(scale);
  return Math.abs(whole / scale - 1) < 0.15 ? whole : scale;
}
