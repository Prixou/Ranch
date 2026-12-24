import type { SpriteBank } from '../assets/bank';
import { createCanvas } from '../assets/pixels';
import type { SpriteSheet } from '../assets/sheet';
import type { EmoteKind, ItemDef, Point, Rect } from '../core/types';
import { FOOD_BITES, type DecorInstance } from '../world/things';
import type { World } from '../world/world';
import { drawActor, drawMissingLabel, placeActor } from './actorSprite';
import { Camera } from './camera';
import { drawPrints, drawTracks } from './prints';
import { drawTarget } from './target';
import { DebugOverlay, type InspectorView } from './debugOverlay';
import { GroundLayer } from './ground';
import { ShadowPainter } from './shadows';
import { drawParticles, drawSplashes } from './weather';

/** Rotation des jouets par crans : les pixels restent lisibles pendant qu'ils roulent. */
const SPIN_STEP = Math.PI / 8;
const BELL_SWING_DURATION = 2.4;
/** Durée du fondu d'une saison à l'autre. */
const SEASON_FADE = 1.8;
const FLASH_OPACITY = 0.2;
/** Maturité à partir de laquelle une baie se voit sur l'arbre. */
const SPROUT = 0.12;
/** Hauteurs dans le ranch, en pixels du monde, quelle que soit la taille du PNG. */
const EMOTE_HEIGHT = 16;
const WISH_HEIGHT = 20;
const BELL_HEIGHT = 32;
/** Remplace une émote dont le PNG manque. */
const EMOTE_TEXT: Record<EmoteKind, string> = { heart: '♥', zzz: 'Zzz', music: '♪', surprise: '!' };

/** Aperçu de l'objet que l'outil courant s'apprête à lancer. */
export interface ToolPreview {
  image: SpriteSheet;
  item: Pick<ItemDef, 'scale' | 'offsetY' | 'shadowRadius'>;
  ground: Point;
  /** Hauteur à laquelle l'objet flotte sous le curseur, en pixels du monde. */
  lift?: number;
  /** On ne peut pas le poser ici : l'aperçu s'estompe. */
  isBlocked?: boolean;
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
/** Ce qui s'allume la nuit sur un bâtiment, en pixels depuis son pied : carreaux (coin, taille), puis appliques. */
const LIT: Record<string, { panes: readonly (readonly [number, number, number, number])[]; lamps: readonly (readonly [number, number])[] }> = {
  inn: { panes: [[-61, -92, 15, 17], [46, -92, 15, 17]], lamps: [[-23, -70], [22, -70]] },
  centre: { panes: [[-61, -92, 15, 17], [46, -92, 15, 17]], lamps: [[-23, -70], [22, -70]] },
  house: { panes: [[-47, -90, 12, 17], [35, -90, 12, 17]], lamps: [[-23, -70], [22, -70]] },
};

export class Renderer {
  readonly camera = new Camera();
  private readonly context: CanvasRenderingContext2D;
  private readonly shadows = new ShadowPainter();
  private readonly overlay = new DebugOverlay();
  private ground: GroundLayer;
  /** Dernière image de la saison passée, qui s'efface peu à peu. */
  private veil: { image: HTMLCanvasElement; since: number } | null = null;
  private readonly calm = window.matchMedia('(prefers-reduced-motion: reduce)');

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

  /** Repeint le sol aux couleurs de la nouvelle saison, en fondu. */
  changeSeason(): void {
    const { canvas } = this;
    const [image, context] = createCanvas(canvas.width, canvas.height);
    context.drawImage(canvas, 0, 0);
    this.veil = { image, since: this.world.time };
    this.ground = new GroundLayer(this.world.terrain, this.bank);
  }

  /** Taille en pixels physiques : un pixel du canvas correspond toujours à un pixel de l'écran. */
  resize(width: number, height: number): void {
    // Le canvas est partagé entre le ranch et les biomes, mais chacun a sa caméra. Le retailler l'efface : jamais sans raison.
    if (this.canvas.width !== width) this.canvas.width = width;
    if (this.canvas.height !== height) this.canvas.height = height;
    if (this.camera.width === width && this.camera.height === height) return;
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
    const { layers } = world.sky;
    this.drawFlatDecor();
    drawSplashes(context, camera, this.bank, world.time, layers);
    // Pendant un cache-cache, seules comptent les empreintes de celui que l'on cherche.
    if (world.prints.length > 0) drawPrints(context, camera, world.prints, world.terrain);
    else drawTracks(context, camera, world.tracks, world.time);
    const { hider } = world;
    const placements = [...world.actors, ...world.hosts, ...(hider ? [hider] : [])].map((actor) => ({ actor, sprite: placeActor(actor, this.bank, camera, world.terrain.depthAt(actor.x, actor.y)) }));
    this.drawShadows(view, placements);
    for (const drawable of this.sortedDrawables(placements)) drawable.draw();
    drawParticles(context, camera, this.bank, world.time, layers, false);
    this.drawAmbience();
    drawParticles(context, camera, this.bank, world.time, layers, true);
    this.drawFlash();
    this.drawVeil();
    this.drawBell();
    this.drawEmotes();
    this.drawWishes();
    const target = world.isHunted && placements.find(({ actor }) => actor === hider);
    if (target) drawTarget(context, camera, target.sprite, world.time);
    if (view.preview) this.drawPreview(view.preview);
    if (view.inspector) this.overlay.draw(context, camera, world, this.bank, view.inspector);
  }

  /** Ce qui est étalé sur le sol, sous les ombres et sous les pas. */
  private drawFlatDecor(): void {
    for (const { def, x, y } of this.world.decor) {
      if (!def.isFlat) continue;
      const sheet = this.bank.item(def);
      const box = this.itemBox(sheet, def, x, y);
      if (this.isOnScreen(box)) this.drawItem(sheet, box, this.world.time, 0, pickOf(sheet, x, y));
    }
  }

  private drawShadows(view: ViewState, placements: readonly { actor: World['actors'][number]; sprite: ReturnType<typeof placeActor> }[]): void {
    const { context, camera, shadows, world } = this;
    shadows.cast(context, camera, world.decor.map(({ def, x, y }) => ({ id: def.id, x, y, radius: def.shadowRadius * def.scale })));
    for (const { def, x, y, z } of [...world.foods, ...world.toys, ...world.nursery.eggs, ...world.gifts.parcels.filter(({ carrierUid }) => !carrierUid)]) shadows.draw(context, camera, x, y, def.shadowRadius * def.scale, z);
    for (const { actor, sprite } of placements) {
      const shadowRadius = sprite.sheet.isPmd ? Math.max(8, Math.round(sprite.sheet.visibleArea.width * 0.44)) : actor.species.shadowRadius;
      if (actor.uid === view.selectedUid) shadows.drawRing(context, camera, actor.x, actor.y, shadowRadius + 5);
      if (sprite.sunk > 0) {
        // En mouvement, les ronds se succèdent plus vite.
        const pace = actor.speed > 5 ? 1.5 : 0.6;
        for (const delay of [0, 0.5]) shadows.drawRipple(context, camera, actor.x, actor.y + 1, shadowRadius, (world.time * pace + actor.phase + delay) % 1);
        continue;
      }
      shadows.draw(context, camera, actor.x, actor.y, shadowRadius, actor.z + sprite.deformation.lift);
    }
  }

  /** Tout ce qui se dresse sur le sol, trié du fond vers l'avant selon la position des pieds. */
  private sortedDrawables(placements: readonly { actor: World['actors'][number]; sprite: ReturnType<typeof placeActor> }[]): Drawable[] {
    const { context, world, bank } = this;
    const drawables: Drawable[] = [];

    for (const decor of world.decor) {
      const { def, x, y } = decor;
      if (def.isFlat) continue;
      const sheet = bank.item(def);
      const box = this.itemBox(sheet, def, x, y);
      if (!this.isOnScreen(box)) continue;
      drawables.push({
        depth: y,
        draw: () => {
          const shaken = decor.rustle ? { ...box, x: box.x + Math.round(Math.sin(world.time * 46) * 1.8 * this.camera.zoom) } : box;
          this.drawItem(sheet, shaken, world.time, 0, pickOf(sheet, x, y));
          this.drawFruits(decor, shaken);
        },
      });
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
    for (const { def, x, y, z, carrierUid } of world.gifts.parcels) {
      const sheet = bank.item(def);
      const box = this.itemBox(sheet, def, x, y - z);
      // Porté sur la tête, il passe juste devant sa créature.
      drawables.push({ depth: carrierUid ? y + 0.5 : y, draw: () => this.drawItem(sheet, box, world.time) });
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

  private drawItem(sheet: SpriteSheet, box: Rect, time: number, angle = 0, pick: number | null = null): void {
    const { context } = this;
    const source = sheet.frameRect(pick ?? sheet.frameAt(time), 'down');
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

  /** Baies d'un arbre : elles grossissent sur place jusqu'à maturité. */
  private drawFruits({ def, growth }: DecorInstance, box: Rect): void {
    const fruit = def.harvest && this.world.foodDef(def.harvest.item);
    if (!fruit || !def.harvest || !growth) return;
    const sheet = this.bank.item(fruit);
    const scale = def.scale * this.camera.zoom;
    def.harvest.spots.forEach((spot, i) => {
      const ripeness = growth[i] ?? 0;
      if (ripeness < SPROUT) return;
      const size = ripeness < 1 ? 0.2 + 0.55 * ripeness : 1;
      const width = Math.max(1, Math.round(sheet.frameWidth * fruit.scale * size * this.camera.zoom));
      const height = Math.max(1, Math.round(sheet.frameHeight * fruit.scale * size * this.camera.zoom));
      this.drawItem(sheet, { x: Math.round(box.x + spot.x * scale - width / 2), y: Math.round(box.y + spot.y * scale - height / 2), width, height }, 0);
    });
  }

  private isOnScreen(box: Rect): boolean {
    return box.x < this.camera.width && box.y < this.camera.height && box.x + box.width > 0 && box.y + box.height > 0;
  }

  /** Éclair : une lueur douce qui retombe, sans clignotement. */
  private drawFlash(): void {
    const { flash } = this.world.sky;
    if (flash <= 0 || this.calm.matches) return;
    this.context.fillStyle = `rgb(236 240 255 / ${flash * flash * FLASH_OPACITY})`;
    this.context.fillRect(0, 0, this.camera.width, this.camera.height);
  }

  private drawVeil(): void {
    if (!this.veil) return;
    const { image, since } = this.veil;
    const opacity = 1 - (this.world.time - since) / SEASON_FADE;
    if (opacity <= 0 || image.width !== this.canvas.width || image.height !== this.canvas.height) {
      this.veil = null;
      return;
    }
    this.context.globalAlpha = opacity;
    this.context.drawImage(image, 0, 0);
    this.context.globalAlpha = 1;
  }

  /** Teinte du moment (heure et temps qu'il fait), multipliée sur toute l'image. */
  private drawAmbience(): void {
    const { sky, clock, ambience } = this.world;
    const light = ambience ? clock.tint(sky.season?.tints) : [255, 255, 255];
    const [r, g, b] = sky.tint.map((channel, i) => Math.round((channel * light[i]!) / 255)) as [number, number, number];
    if (r + g + b >= 765) return;
    const { context } = this;
    context.globalCompositeOperation = 'multiply';
    context.fillStyle = `rgb(${r}, ${g}, ${b})`;
    context.fillRect(0, 0, this.camera.width, this.camera.height);
    this.drawGlow(1 - (r + g + b) / 765);
    context.globalCompositeOperation = 'source-over';
  }

  /** Halo des lanternes, d'autant plus marqué que la nuit est sombre. */
  private drawGlow(darkness: number): void {
    const { context, camera } = this;
    context.globalCompositeOperation = 'lighter';
    context.globalAlpha = Math.min(1, darkness * 2.6);
    for (const { def, x, y } of this.world.decor) {
      const lit = LIT[def.id];
      if (lit) this.drawLitWindows(lit, x, y);
      if (def.glow === 0) continue;
      const { height } = this.itemBox(this.bank.item(def), def, x, y);
      const at = camera.toScreen({ x: def.id === 'lantern' ? x + 11 : x, y });
      const radius = def.glow * camera.zoom;
      const center = { x: at.x, y: at.y - height * 0.6 };
      const halo = context.createRadialGradient(center.x, center.y, 0, center.x, center.y, radius);
      halo.addColorStop(0, 'rgb(255 206 120 / 85%)');
      halo.addColorStop(0.3, 'rgb(255 176 84 / 36%)');
      halo.addColorStop(1, 'rgb(255 150 60 / 0%)');
      context.fillStyle = halo;
      context.fillRect(center.x - radius, center.y - radius, radius * 2, radius * 2);
    }
    context.globalAlpha = 1;
  }

  /** Fenêtres et appliques d'un bâtiment, la nuit : le carreau s'allume et éclaire un peu autour. */
  private drawLitWindows({ panes, lamps }: (typeof LIT)[string], x: number, y: number): void {
    const { context, camera } = this;
    const halo = (dx: number, dy: number, reach: number, strength: number): void => {
      const at = camera.toScreen({ x: x + dx, y: y + dy });
      const radius = reach * camera.zoom;
      const light = context.createRadialGradient(at.x, at.y, 0, at.x, at.y, radius);
      light.addColorStop(0, `rgb(255 190 96 / ${strength}%)`);
      light.addColorStop(1, 'rgb(255 150 60 / 0%)');
      context.fillStyle = light;
      context.fillRect(at.x - radius, at.y - radius, radius * 2, radius * 2);
    };
    for (const [dx, dy, width, height] of panes) {
      const at = camera.toScreen({ x: x + dx, y: y + dy });
      context.fillStyle = 'rgb(255 176 72 / 60%)';
      context.fillRect(Math.round(at.x), Math.round(at.y), width * camera.zoom, height * camera.zoom);
      halo(dx + width / 2, dy + height / 2 + 6, 40, 46);
    }
    for (const [dx, dy] of lamps) halo(dx, dy, 34, 70);
  }

  private drawEmotes(): void {
    const { context, camera, world } = this;
    for (const emote of world.emotes) {
      if (emote.age < 0) continue;
      const growth = Math.min(1, emote.age / 0.12);
      const at = camera.toScreen({ x: emote.x + Math.sin(emote.age * 5 + emote.phase) * 2, y: emote.y - emote.z });
      context.globalAlpha = Math.min(1, (emote.life - emote.age) / 0.35);
      const image = this.bank.emote(emote.kind);
      if (emote.text) {
        this.drawEmoteText(emote.text, at);
      } else if (emote.item) {
        const sheet = this.bank.item(emote.item);
        const [width, height] = [sheet.frameWidth, sheet.frameHeight].map((side) => Math.round(side * emote.item!.scale * camera.zoom)) as [number, number];
        this.drawItem(sheet, { x: Math.round(at.x - width / 2), y: Math.round(at.y - height / 2), width, height }, 0);
      } else if (image) {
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

  /** Un point d'exclamation qui sautille au-dessus de ceux qui ont envie d'une attraction, ou qui en tiennent une. */
  private drawWishes(): void {
    const { context, camera, world } = this;
    const image = this.bank.emote('surprise');
    for (const actor of [...world.actors, ...world.hosts]) {
      if (!actor.wish) continue;
      const hop = this.calm.matches ? 0 : Math.abs(Math.sin(world.time * 3.4)) * 4;
      const at = camera.toScreen({ x: actor.x, y: actor.y - actor.z - world.headHeight(actor) - 1 - hop });
      if (!image) {
        this.drawEmoteText(EMOTE_TEXT.surprise, at);
        continue;
      }
      const scale = scaleToHeight(image, WISH_HEIGHT * camera.zoom);
      const [width, height] = [Math.round(image.width * scale), Math.round(image.height * scale)];
      context.drawImage(image.bitmap, Math.round(at.x - width / 2), Math.round(at.y - height), width, height);
    }
  }

  private drawEmoteText(text: string, at: Point): void {
    const { context, camera } = this;
    context.font = `400 ${16 * camera.zoom}px "Jersey 10", system-ui, sans-serif`;
    context.textAlign = 'center';
    context.textBaseline = 'bottom';
    context.lineWidth = 3 * camera.zoom;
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

  private drawPreview({ image, item, ground, lift = 7, isBlocked = false }: ToolPreview): void {
    const { context, camera, shadows } = this;
    shadows.draw(context, camera, ground.x, ground.y, Math.max(5, item.shadowRadius));
    context.globalAlpha = isBlocked ? 0.3 : 0.75;
    this.drawItem(image, this.itemBox(image, item, ground.x, ground.y - lift), 0);
    context.globalAlpha = 1;
  }
}

/** Une planche sans vitesse est un choix de dessins : chacun garde le sien, selon l'endroit où il est posé. */
function pickOf(sheet: SpriteSheet, x: number, y: number): number | null {
  if (sheet.frameCount < 2 || sheet.def.fps > 0) return null;
  let h = Math.imul(Math.round(x) + 17, 374761393) ^ Math.imul(Math.round(y) + 71, 668265263);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) % sheet.frameCount;
}

/** Agrandissement qui donne cette hauteur, arrondi à des pixels entiers tant que l'écart de taille reste discret. */
function scaleToHeight(image: { height: number }, height: number): number {
  const scale = height / image.height;
  const whole = Math.round(scale);
  return Math.abs(whole / scale - 1) < 0.15 ? whole : scale;
}
