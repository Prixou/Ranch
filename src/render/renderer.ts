import type { SpriteBank } from '../assets/bank';
import { createCanvas } from '../assets/pixels';
import type { SpriteSheet } from '../assets/sheet';
import { clamp, lerp } from '../core/math';
import type { DecorDef, EmoteKind, ItemDef, LightKind, Point, Rect } from '../core/types';
import { FOOD_BITES, poseFrame, type DecorInstance } from '../world/things';
import type { World } from '../world/world';
import { drawActor, drawMissingLabel, placeActor } from './actorSprite';
import { Camera } from './camera';
import { CellLayer, drawCells } from './cells';
import { drawFancies } from './fancy';
import { drawFlakes, LitterLayer } from './flurry';
import { drawGlimmers } from './glimmers';
import { drawGuide, drawLair, drawPrints, drawTracks } from './prints';
import { drawTarget, drawViewfinder } from './target';
import { FallsLayer } from './falls';
import { DebugOverlay, type InspectorView } from './debugOverlay';
import { GroundLayer } from './ground';
import type { Terrain } from '../world/terrain';
import { lookOf } from './land';
import type { RoomLayer } from './room';
import { Paths } from './paths';
import { ShadeLayer } from './shade';
import { ShadowPainter } from './shadows';
import { drawThought, drawWalker } from './walkers';
import { drawMist, drawParticles, drawSplashes } from './weather';

/** Rotation des jouets par crans : les pixels restent lisibles pendant qu'ils roulent. */
const SPIN_STEP = Math.PI / 8;
const BELL_SWING_DURATION = 2.4;
/** Durée du fondu d'une saison à l'autre. */
const SEASON_FADE = 1.8;
/** Le feuillage qui passe devant celui que l'on suit : ce qu'il en reste, et sa vitesse pour s'éclaircir. Une touffe plus basse que `tall` ne compte que si elle lui couvre la tête. */
const THIN = { alpha: 0.4, pace: 7, tall: 60 } as const;
const FLASH_OPACITY = 0.2;
/** Maturité à partir de laquelle une baie se voit sur l'arbre. */
const SPROUT = 0.12;
/** Hauteurs dans le ranch, en pixels du monde, quelle que soit la taille du PNG. */
const EMOTE_HEIGHT = 16;
const WISH_HEIGHT = 20;
const BELL_HEIGHT = 32;
const WALKER_SHADOW = 9;
/** Ombres portées à la nuit noire, par rapport au plein soleil ; elles pâlissent dès que le ciel se couvre. */
const NIGHT_SHADE = 0.5;
const FULL_SUN = 0.6;
/** Planche des autos tamponneuses : ses caps par couleur, et ce qui dépasse sous le milieu de l'auto. */
const CAR = { turns: 16, foot: 19 } as const;
/** Lueur d'une fenêtre autour d'elle, en pixels. */
const WINDOW_GLOW = 40;
/** Couleurs d'une lueur, du cœur au bord : une lanterne, ou ce qui luit tout seul. */
type Halo = readonly [string, string, string];
const WARM: Halo = ['255 206 120', '255 176 84', '255 150 60'];
const FIERY: Halo = ['255 150 60', '240 90 30', '200 40 20'];
const LAVA_GLOW = 62;
const HALOS: Record<LightKind, Halo> = { warm: WARM, cool: ['130 250 232', '70 190 220', '40 120 220'], violet: ['214 160 255', '160 100 240', '110 60 210'] };
/** Remplace une émote dont le PNG manque. */
const EMOTE_TEXT: Record<EmoteKind, string> = { heart: '♥', zzz: 'Zzz', music: '♪', surprise: '!', sulk: '#', tear: '…' };

/** Aperçu de l'objet que l'outil courant s'apprête à lancer. */
export interface ToolPreview {
  image: SpriteSheet;
  item: ItemDef;
  ground: Point;
  /** Hauteur à laquelle l'objet flotte sous le curseur, en pixels du monde. */
  lift?: number;
  /** On ne peut pas le poser ici : l'aperçu s'estompe. */
  isBlocked?: boolean;
  /** Rayon du rond qui remplace l'objet, pour un outil qui agit autour de lui. */
  ring?: number;
  /** Les cases qu'il va occuper, quand on pose case par case. */
  cells?: Rect;
}

export interface ViewState {
  selectedUid: string | null;
  preview: ToolPreview | null;
  /** `null` quand l'inspecteur est fermé. */
  inspector: InspectorView | null;
  /** Le quadrillage à montrer, quand on décore case par case. */
  cells?: 'floor' | 'wall' | null;
  /** Une photo : ni bulle, ni « ! », ni repère. */
  isPhoto?: boolean;
}

/** Rien que le ranch : sans sélection ni aperçu. */
export const CLEAN_VIEW: ViewState = { selectedUid: null, preview: null, inspector: null };
export const PHOTO_VIEW: ViewState = { ...CLEAN_VIEW, isPhoto: true };

interface Drawable {
  /** Ordonnée au sol : plus elle est grande, plus l'objet est proche de l'écran. */
  depth: number;
  draw(): void;
}

/** Hauteur d'une petite plante que l'on piétine, et ce dont elle recule alors derrière les créatures, en pixels du monde. */
const LOW = 20;
const UNDERFOOT = 12;
/** La vague de balles descend d'autant sous la surface : elle cache la coupe de celui qui s'y enfonce. */
const COVER_DROP = 8;
/** Rayon de l'ombre d'une créature, d'après ce qu'on voit d'elle. */
const shadowRadiusOf = ({ species }: World['actors'][number], { sheet }: ReturnType<typeof placeActor>): number => (sheet.isPmd ? Math.max(8, Math.round(sheet.visibleArea.width * species.size * 0.44)) : species.shadowRadius * species.size);

/** Dessine le ranch dans son canvas. Aucune forme de décor ici : seulement des PNG, des ombres et des repères. */
/** Étalé au sol ou accroché au mur : rien ne passe jamais derrière. */
const isBackground = ({ isFlat, mount }: DecorDef): boolean => isFlat || mount === 'wall';

export class Renderer {
  readonly camera = new Camera();
  private readonly context: CanvasRenderingContext2D;
  private readonly shadows = new ShadowPainter();
  private readonly overlay = new DebugOverlay();
  private ground!: GroundLayer | RoomLayer;
  private shade!: ShadeLayer;
  private falls!: FallsLayer;
  /** Le quadrillage de Décorer, tant qu'il est affiché. */
  private grid: CellLayer | null = null;
  /** D'où la lave éclaire les alentours. */
  private embers: Point[] = [];
  private readonly litter = new LitterLayer();
  /** Dernière image de la saison passée, qui s'efface peu à peu. */
  private veil: { image: HTMLCanvasElement; since: number; seconds: number } | null = null;
  private readonly calm = window.matchMedia('(prefers-reduced-motion: reduce)');

  /** Les décors éclaircis, et ce qu'il en reste. */
  private readonly thinned = new Map<DecorInstance, number>();
  private thinnedAt = 0;

  constructor(
    readonly canvas: HTMLCanvasElement,
    private readonly world: World,
    private bank: SpriteBank,
    /** Dans une maison, ce qui remplace l'herbe et les chemins. */
    private readonly paintRoom: ((bank: SpriteBank) => RoomLayer) | null = null,
  ) {
    const context = canvas.getContext('2d', { alpha: false });
    if (!context) throw new Error('Canvas 2D indisponible dans ce navigateur');
    this.context = context;
    this.paintGround();
    this.camera.setWorld(world.terrain.width, world.terrain.height);
  }

  /** À appeler quand les images ou la carte ont été relues. */
  refresh(bank: SpriteBank): void {
    this.bank = bank;
    this.paintGround();
    this.camera.setWorld(this.world.terrain.width, this.world.terrain.height);
  }

  /** Repeint le sol aux couleurs de la nouvelle saison, en fondu. */
  changeSeason(seconds = SEASON_FADE): void {
    this.dissolve(seconds);
    this.paintGround();
  }

  /** La dernière image s'efface peu à peu sur la suivante : une autre scène commence. */
  dissolve(seconds: number): void {
    const { canvas } = this;
    const [image, context] = createCanvas(canvas.width, canvas.height);
    context.drawImage(canvas, 0, 0);
    this.veil = { image, since: this.world.time, seconds };
  }

  private paintGround(): void {
    const { bank, world } = this;
    const look = lookOf(world.terrain.land, bank.season);
    this.ground = this.paintRoom?.(bank) ?? new GroundLayer(world.terrain, bank, look);
    this.shade = new ShadeLayer(world.terrain, bank, look.shade);
    this.falls = new FallsLayer(world.terrain, look.liquid);
    this.embers = look.liquid.isGlowing ? glowSpots(world.terrain) : [];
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
    this.falls.draw(context, camera, this.calm.matches || world.terrain.isFrozen ? 0 : world.time);
    const { layers } = world.sky;
    this.drawFlatDecor();
    if (view.cells) this.drawGrid(view.cells === 'wall');
    else this.grid = null;
    this.litter.draw(context, camera, this.bank, world.flurry, world.terrain.width, world.terrain.height);
    drawSplashes(context, camera, this.bank, world.time, layers);
    // Pendant un cache-cache, seules comptent les empreintes de ceux que l'on cherche.
    for (const lair of world.lairs) drawLair(context, camera, lair);
    if (world.prints.length > 0) drawPrints(context, camera, world.prints, world.terrain);
    else drawTracks(context, camera, world.tracks, world.time);
    const placements = [...world.actors, ...world.hosts, ...world.extras, ...world.hiders].map((actor) => ({ actor, sprite: placeActor(actor, this.bank, camera, world.terrain.depthAt(actor.x, actor.y)) }));
    this.drawShadows(view, placements);
    for (const drawable of this.sortedDrawables(placements)) drawable.draw();
    if (world.sky.mist) drawMist(context, camera, this.bank, this.calm.matches ? 0 : world.time, world.sky.mist, world.terrain.mist);
    drawParticles(context, camera, this.bank, world.time, layers, false);
    drawFlakes(context, camera, this.bank, world.flurry);
    this.drawAmbience();
    // Les spores flottent dans les salles, jamais devant la roche ni au grand jour.
    const { terrain } = world;
    drawParticles(context, camera, this.bank, world.time, layers, true, terrain.rock ? (x, y) => terrain.isRock(x, y) || (terrain.daylight !== null && y > terrain.daylight.from) : undefined);
    drawGlimmers(context, camera, terrain, world.glimmers, this.calm.matches ? 0 : world.time);
    this.drawFlash();
    this.drawVeil();
    this.drawBell();
    this.drawClippings();
    this.drawEmotes();
    for (const walker of world.people) drawThought(context, camera, this.bank.icon('thought'), walker, view.isPhoto ? null : world.time);
    if (view.isPhoto) return;
    const { brief } = world;
    for (const frame of brief?.frames ?? []) drawViewfinder(context, camera, frame, brief!.isReady, this.calm.matches ? 0 : world.time);
    drawFancies(context, camera, this.bank, world, this.calm.matches);
    this.drawWishes();
    if (world.guide) drawGuide(context, camera, world.guide, world.time);
    for (const { actor, sprite } of placements) if (world.hunted.includes(actor)) drawTarget(context, camera, sprite, world.time);
    if (view.preview) this.drawPreview(view.preview);
    if (view.inspector) this.overlay.draw(context, camera, world, this.bank, view.inspector);
  }

  /** Ce qui est étalé sur le sol, sous les ombres et sous les pas. */
  private drawFlatDecor(): void {
    const paths = new Paths(this.world.decor);
    for (const decor of this.world.decor) {
      const { def, x, y } = decor;
      if (!isBackground(def)) continue;
      const sheet = this.bank.item(def);
      const box = this.itemBox(sheet, def, x, y);
      if (!this.isOnScreen(box)) continue;
      this.context.globalAlpha = decor.opacity ?? 1;
      for (const frame of def.isJoined ? paths.framesOf(decor) : [this.frameOf(sheet, decor)]) this.drawFrame(sheet, box, frame);
      this.context.globalAlpha = 1;
    }
  }

  private drawShadows(view: ViewState, placements: readonly { actor: World['actors'][number]; sprite: ReturnType<typeof placeActor> }[]): void {
    const { context, camera, shadows, world } = this;
    const brightness = this.light().reduce((sum, channel) => sum + channel, 0) / 765;
    this.shade.draw(context, camera, world.decor, lerp(NIGHT_SHADE, 1, clamp((brightness - FULL_SUN) / (1 - FULL_SUN), 0, 1)));
    for (const { def, x, y, z } of [...world.foods, ...world.toys, ...world.nursery.eggs, ...world.gifts.parcels.filter(({ carrierUid }) => !carrierUid)]) shadows.draw(context, camera, x, y, def.shadowRadius * def.scale, z);
    for (const { x, y, z, shadow } of world.props) if (shadow) shadows.draw(context, camera, x, y, shadow, z);
    for (const { actor, sprite } of placements) {
      const shadowRadius = shadowRadiusOf(actor, sprite);
      if (actor.uid === view.selectedUid) shadows.drawRing(context, camera, actor.x, actor.y, shadowRadius + 5);
      if (sprite.sunk > 0 && !actor.dip) {
        // En mouvement, les ronds se succèdent plus vite.
        const pace = actor.speed > 5 ? 1.5 : 0.6;
        for (const delay of [0, 0.5]) shadows.drawRipple(context, camera, actor.x, actor.y + 1, shadowRadius, (world.time * pace + actor.phase + delay) % 1);
        continue;
      }
      if (!actor.perch && world.partings.opacityAt(actor) > 0.5) shadows.draw(context, camera, actor.x, actor.y, shadowRadius, actor.z + sprite.deformation.lift);
    }
    for (const walker of world.people) {
      if (world.partings.opacityAt(walker) <= 0.5) continue;
      if (walker.dip?.into === 'water') for (const delay of [0, 0.5]) shadows.drawRipple(context, camera, walker.x, walker.y + 1, WALKER_SHADOW + 5, (world.time * (walker.isWalking ? 1.5 : 0.6) + delay) % 1);
      // Assis dans une nacelle, il n'a pas d'ombre à lui.
      else if (!walker.dip) shadows.draw(context, camera, walker.x, walker.y, WALKER_SHADOW);
    }
  }

  /** Tout ce qui se dresse sur le sol, trié du fond vers l'avant selon la position des pieds. */
  private sortedDrawables(placements: readonly { actor: World['actors'][number]; sprite: ReturnType<typeof placeActor> }[]): Drawable[] {
    const { context, camera, shadows, world, bank } = this;
    const drawables: Drawable[] = [];

    this.thinOut();
    for (const decor of world.decor) {
      const { def, x, y } = decor;
      if (isBackground(def)) continue;
      const sheet = bank.item(def);
      const box = this.itemBox(sheet, def, x, y);
      if (!this.isOnScreen(box)) continue;
      drawables.push({
        // Une fleur au ras du sol ne cache jamais les pieds de qui se tient dessus.
        depth: !def.collider && sheet.frameHeight * def.scale < LOW ? y - UNDERFOOT : y,
        draw: () => {
          const shaken = decor.rustle ? { ...box, x: box.x + Math.round(Math.sin(world.time * 46) * 1.8 * this.camera.zoom) } : box;
          context.globalAlpha = (this.thinned.get(decor) ?? 1) * (decor.opacity ?? 1);
          this.drawFrame(sheet, shaken, this.frameOf(sheet, decor));
          this.drawFruits(decor, shaken);
          context.globalAlpha = 1;
        },
      });
    }
    this.addRink(drawables);
    for (const food of world.foods) {
      const sheet = bank.item(food.def);
      const size = 0.55 + 0.45 * (food.bitesLeft / FOOD_BITES);
      const box = this.itemBox(sheet, { ...food.def, scale: food.def.scale * size }, food.x, food.y - food.z);
      drawables.push({ depth: food.y, draw: () => this.drawItem(sheet, box, world.time) });
    }
    for (const toy of world.toys) {
      const sheet = bank.item(toy.def);
      const box = this.itemBox(sheet, toy.def, toy.x, toy.y - toy.z);
      drawables.push({ depth: toy.isHeld ? (toy.depth ?? Infinity) : toy.y, draw: () => this.drawItem(sheet, box, world.time, Math.round(toy.angle / SPIN_STEP) * SPIN_STEP) });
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
    const leaving = new Set(world.extras);
    for (const { actor, sprite } of placements) {
      drawables.push({
        depth: actor.depth,
        draw: () => {
          const opacity = leaving.has(actor) ? world.partings.opacityAt(actor) : (actor.opacity ?? 1);
          // Perchée, son ombre tombe sur ce qui la porte ; dans un baquet, l'eau s'écarte autour d'elle.
          if (actor.dip?.into === 'water') for (const delay of [0, 0.5]) shadows.drawRipple(context, camera, actor.x, actor.y - (actor.perch ?? 0) + 1, shadowRadiusOf(actor, sprite) * 0.8, (world.time * 0.7 + actor.phase + delay) % 1);
          else if (actor.perch && !actor.dip && opacity > 0.5) shadows.draw(context, camera, actor.x, actor.y - actor.perch, shadowRadiusOf(actor, sprite) * 0.9, actor.z - actor.perch + sprite.deformation.lift);
          context.globalAlpha = opacity;
          drawActor(context, actor, sprite, world.time);
          context.globalAlpha = 1;
          const cover = actor.dip?.into === 'balls' && actor.dip.depth < sprite.sheet.visibleArea.height ? world.decorDef('ball_wave') : undefined;
          if (cover) this.drawFrame(bank.item(cover), this.itemBox(bank.item(cover), cover, actor.x, actor.y - (actor.perch ?? 0) + COVER_DROP), 0);
        },
      });
    }
    for (const prop of world.props) {
      const sheet = bank.item(prop.def);
      const box = this.itemBox(sheet, prop.def, prop.x, prop.y - prop.z);
      drawables.push({
        depth: prop.depth ?? prop.y,
        draw: () => {
          context.globalAlpha = prop.opacity ?? 1;
          this.drawFrame(sheet, box, prop.frame ?? sheet.frameAt(world.time), prop.angle);
          context.globalAlpha = 1;
        },
      });
    }
    const walkers = bank.icon('walkers');
    for (const walker of world.people) drawables.push({ depth: walker.y, draw: () => drawWalker(context, camera, walkers, walker, world.partings.opacityAt(walker)) });
    return drawables.sort((a, b) => a.depth - b.depth);
  }

  /** Pendant leur course, ils passent vraiment derrière les arbres : ceux qui les cachent s'éclaircissent, le temps de les laisser voir. */
  private thinOut(): void {
    const { world, thinned } = this;
    const step = clamp(world.time - this.thinnedAt, 0, 0.1) * THIN.pace;
    this.thinnedAt = world.time;
    const covers = new Set<DecorInstance>();
    for (const hider of world.hiders) {
      if (!hider.isSought) continue;
      const height = world.headHeight(hider);
      const marks = [0.15, 0.5, 0.85].flatMap((up) => [-7, 0, 7].map((side) => ({ x: hider.x + side, y: hider.y - hider.z - height * up })));
      const head = { x: hider.x, y: hider.y - hider.z - height * 0.8 };
      for (const decor of world.decor) if (decor.y > hider.y && Math.abs(decor.x - hider.x) < 160 && (world.isDrawnAt(decor.def, decor, head) || (world.boundsOf(decor.def, decor).height > THIN.tall && marks.some((mark) => world.isDrawnAt(decor.def, decor, mark))))) covers.add(decor);
    }
    for (const decor of covers) if (!thinned.has(decor)) thinned.set(decor, 1);
    for (const [decor, alpha] of thinned) {
      const next = covers.has(decor) ? Math.max(THIN.alpha, alpha - step) : alpha + step;
      if (next >= 1) thinned.delete(decor);
      else thinned.set(decor, next);
    }
  }

  /** Les autos de la piste : elles passent devant elle, et derrière qui se promène au bord. */
  private addRink(drawables: Drawable[]): void {
    const { context, camera, shadows, world, bank } = this;
    const { rink } = world;
    const [back, front] = ['play_car', 'play_car_front'].map((id) => world.decorDef(id));
    if (!rink.at || !back || !front) return;
    for (const car of rink.cars) {
      const { x, y } = rink.placeOf(car);
      const cell = car.color * CAR.turns + ((Math.round(((Math.PI / 2 - car.angle) / (Math.PI * 2)) * CAR.turns) % CAR.turns) + CAR.turns) % CAR.turns;
      const box = this.itemBox(bank.item(back), back, x, y + CAR.foot - rink.liftOf(car));
      if (!this.isOnScreen(box)) continue;
      drawables.push({
        // Toujours juste devant la piste, même tout au fond ; entre elles, la plus proche passe devant.
        depth: rink.at.y + 0.5 + (y - rink.at.y) / 1000,
        draw: () => {
          shadows.draw(context, camera, x, y + 7, 25);
          this.drawFrame(bank.item(back), box, cell);
          drawActor(context, car.driver, placeActor(car.driver, bank, camera), world.time);
          this.drawFrame(bank.item(front), box, cell);
        },
      });
    }
  }

  /** Cadre à l'écran d'un objet ancré en bas au centre sur le point du monde (x, y). */
  private itemBox(sheet: SpriteSheet, item: Pick<ItemDef, 'scale' | 'offsetY'>, x: number, y: number): Rect {
    const scale = item.scale * this.camera.zoom;
    const width = Math.max(1, Math.round(sheet.frameWidth * scale));
    const height = Math.max(1, Math.round(sheet.frameHeight * scale));
    const foot = this.camera.toScreen({ x, y });
    return { x: Math.round(foot.x - width / 2), y: Math.round(foot.y) - height + Math.round(item.offsetY * scale), width, height };
  }

  /** Un décor animé (grande roue, manège) tourne ; les autres gardent leur dessin. */
  private frameOf(sheet: SpriteSheet, decor: DecorInstance): number {
    if (decor.frame !== undefined) return decor.frame;
    if (decor.def.use?.sway) return poseFrame(decor, sheet.frameCount);
    return sheet.def.fps > 0 && !this.calm.matches ? sheet.frameAt(this.world.time + (decor.def.isLoose ? ((decor.x * 7 + decor.y * 3) % 97) / 11 : 0)) : sheet.variantOf(decor);
  }

  private drawItem(sheet: SpriteSheet, box: Rect, time: number, angle = 0): void {
    this.drawFrame(sheet, box, sheet.frameAt(time), angle);
  }

  private drawFrame(sheet: SpriteSheet, box: Rect, frame: number, angle = 0): void {
    const { context } = this;
    const source = sheet.frameRect(frame, 'down');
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
    const { image, since, seconds } = this.veil;
    const opacity = 1 - (this.world.time - since) / seconds;
    if (opacity <= 0 || image.width !== this.canvas.width || image.height !== this.canvas.height) {
      this.veil = null;
      return;
    }
    this.context.globalAlpha = opacity;
    this.context.drawImage(image, 0, 0);
    this.context.globalAlpha = 1;
  }

  /** Teinte du moment, selon l'heure et le temps qu'il fait. */
  private light(): [number, number, number] {
    const { sky, clock, ambience } = this.world;
    if (sky.still) return sky.still;
    const light = ambience || clock.shown ? clock.tint(sky.season?.tints) : [255, 255, 255];
    // Dans la maison, la nuit reste douce.
    const dim = this.world.wall > 0 ? 0.45 : 1;
    return sky.tint.map((channel, i) => Math.round((channel * lerp(255, light[i]!, dim)) / 255)) as [number, number, number];
  }

  private drawAmbience(): void {
    const [r, g, b] = this.light();
    if (r + g + b >= 765) return;
    const { context } = this;
    context.globalCompositeOperation = 'multiply';
    context.fillStyle = this.gloom(r, g, b);
    context.fillRect(0, 0, this.camera.width, this.camera.height);
    this.drawGlow(1 - (r + g + b) / 765);
    context.globalCompositeOperation = 'source-over';
  }

  /** Le ciel de l'heure, dehors. */
  private get outdoors(): readonly number[] {
    const { clock, ambience } = this.world;
    return ambience ? clock.tint([]) : [255, 255, 255];
  }

  /** La pénombre d'une grotte s'efface devant son entrée, où l'on retrouve le jour ou la nuit du dehors. */
  private gloom(r: number, g: number, b: number): string | CanvasGradient {
    const { daylight } = this.world.terrain;
    if (!daylight) return `rgb(${r}, ${g}, ${b})`;
    const [from, to] = [daylight.from, daylight.to].map((y) => this.camera.toScreen({ x: 0, y }).y) as [number, number];
    const fade = this.context.createLinearGradient(0, from, 0, to);
    fade.addColorStop(0, `rgb(${r}, ${g}, ${b})`);
    fade.addColorStop(1, `rgb(${this.outdoors.map(Math.round).join(', ')})`);
    return fade;
  }

  /** Un rai de soleil descend de la voûte, en biais, et s'étale sur le sol. */
  private drawShaft({ x, y }: Point, light: readonly number[]): void {
    const { context, camera, world } = this;
    const [foot, top] = [camera.toScreen({ x, y }), camera.toScreen({ x: x - 118, y: y - 290 })];
    const { zoom } = camera;
    if (foot.x < -220 * zoom || foot.x > camera.width + 220 * zoom || foot.y < -60 * zoom || top.y > camera.height) return;
    const breath = this.calm.matches ? 1 : 1 + Math.sin(world.time * 0.5) * 0.08;
    const tint = light.map((channel, k) => Math.round(channel * [1, 0.93, 0.74][k]!)).join(' ');
    [[62, 0.2], [40, 0.16], [17, 0.14]].forEach(([wide, strength], k) => {
      const slide = [0, -10, 22][k]! * zoom;
      const ray = context.createLinearGradient(top.x, top.y, foot.x, foot.y);
      ray.addColorStop(0, `rgb(${tint} / 0%)`);
      ray.addColorStop(0.3, `rgb(${tint} / ${strength! * breath * 100}%)`);
      ray.addColorStop(1, `rgb(${tint} / ${strength! * breath * 55}%)`);
      context.fillStyle = ray;
      context.beginPath();
      context.moveTo(top.x + slide - wide! * 0.4 * zoom, top.y);
      context.lineTo(top.x + slide + wide! * 0.4 * zoom, top.y);
      context.lineTo(foot.x + slide + wide! * zoom, foot.y);
      context.ellipse(foot.x + slide, foot.y, wide! * zoom, wide! * 0.42 * zoom, 0, 0, Math.PI);
      context.closePath();
      context.fill();
    });
    this.drawHalo({ x, y }, 120, 0.42, [tint, tint, tint]);
  }

  /** Lanternes et fenêtres, d'autant plus vives que la nuit est sombre. */
  private drawGlow(darkness: number): void {
    const { context, camera } = this;
    context.globalCompositeOperation = 'lighter';
    // Sous la roche, tout luit à la fois : des lueurs plus discrètes laissent voir les choses.
    context.globalAlpha = Math.min(this.world.sky.still ? 0.5 : 1, darkness * 2.6);
    for (const { def, x, y, isDark } of this.world.decor) {
      if (isDark) continue;
      for (const pane of def.windows) {
        const at = camera.toScreen({ x: x + pane.x, y: y + pane.y });
        context.fillStyle = 'rgb(255 176 72 / 60%)';
        context.fillRect(Math.round(at.x), Math.round(at.y), pane.width * camera.zoom, pane.height * camera.zoom);
        this.drawHalo({ x: x + pane.x + pane.width / 2, y: y + pane.y + pane.height }, WINDOW_GLOW, 0.5);
      }
      if (def.glow === 0) continue;
      const lamps = def.lamps.length > 0 ? def.lamps : [{ x: 0, y: -this.bank.item(def).frameHeight * def.scale * 0.6 }];
      for (const lamp of lamps) this.drawHalo({ x: x + lamp.x, y: y + lamp.y }, def.glow, 1, HALOS[def.light]);
    }
    for (const spot of this.world.terrain.shafts) this.drawShaft(spot, this.outdoors);
    for (const spot of this.embers) this.drawHalo(spot, LAVA_GLOW, 0.5, FIERY);
    context.globalAlpha = 1;
  }

  private drawHalo(center: Point, reach: number, strength: number, [core, middle, edge]: Halo = WARM): void {
    const { context, camera } = this;
    const { x, y } = camera.toScreen(center);
    const radius = reach * camera.zoom;
    if (!this.isOnScreen({ x: x - radius, y: y - radius, width: radius * 2, height: radius * 2 })) return;
    const halo = context.createRadialGradient(x, y, 0, x, y, radius);
    halo.addColorStop(0, `rgb(${core} / ${85 * strength}%)`);
    halo.addColorStop(0.3, `rgb(${middle} / ${36 * strength}%)`);
    halo.addColorStop(1, `rgb(${edge} / 0%)`);
    context.fillStyle = halo;
    context.fillRect(x - radius, y - radius, radius * 2, radius * 2);
  }

  private drawClippings(): void {
    const { context, camera, world } = this;
    const size = Math.max(1, Math.round(camera.zoom));
    const tints = world.sky.season?.id === 'winter' ? ['#dfeef0', '#a9c4c4', '#7fa39a'] : world.sky.season?.id === 'autumn' ? ['#d9b04a', '#b3812f', '#8a9a3a'] : ['#8fd05a', '#5fae45', '#3f8a3c'];
    for (const { x, y, z, vx, tint, age, life, color } of world.clippings) {
      const at = camera.toScreen({ x, y: y - z });
      context.globalAlpha = Math.min(1, (life - age) / 0.2);
      if (color) {
        // Une goutte, un grain ou un brin : un ou deux pixels, dans un sens ou dans l'autre.
        context.fillStyle = color;
        context.fillRect(Math.round(at.x), Math.round(at.y), size * (tint % 3 === 0 ? 2 : 1), size * (tint % 3 === 1 ? 2 : 1));
        continue;
      }
      context.fillStyle = tints[tint % tints.length]!;
      const isLying = z === 0 || Math.floor(age * 12 + tint) % 2 === 0;
      context.fillRect(Math.round(at.x), Math.round(at.y), size * (isLying ? 3 : 1), size * (isLying ? 1 : 3));
      if (isLying && z > 0) context.fillRect(Math.round(at.x) + (vx > 0 ? size * 3 : -size), Math.round(at.y) - size, size, size);
    }
    context.globalAlpha = 1;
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

  /** Un point d'exclamation qui sautille au-dessus de ceux qui ont envie d'une attraction, ou qui en tiennent une ; et de la boîte aux lettres pleine. Celui qu'un souci occupe n'en a qu'un, celui du souci. */
  private drawWishes(): void {
    const { context, camera, world } = this;
    const image = this.bank.emote('surprise');
    const spots: (Point & { size?: number })[] = [...world.actors, ...world.hosts].flatMap((actor) => (actor.wish && !actor.isTaken && !world.care?.actors.includes(actor) ? [{ x: actor.x, y: actor.y - actor.z - world.headHeight(actor) - 1 }] : []));
    spots.push(...world.notices);
    for (const goal of [world.hint, ...world.guests.goals]) if (goal) spots.push(this.withinView(goal));
    const hop = this.calm.matches ? 0 : Math.abs(Math.sin(world.time * 3.4)) * 4;
    for (const { x, y, size = 1 } of spots) {
      const at = camera.toScreen({ x, y: y - hop });
      if (!image) {
        this.drawEmoteText(EMOTE_TEXT.surprise, at);
        continue;
      }
      const scale = scaleToHeight(image, WISH_HEIGHT * size * camera.zoom);
      const [width, height] = [Math.round(image.width * scale), Math.round(image.height * scale)];
      context.drawImage(image.bitmap, Math.round(at.x - width / 2), Math.round(at.y - height), width, height);
    }
  }

  /** Le même endroit, ou le bord de l'écran le plus proche quand il est hors de vue : on sait de quel côté chercher. */
  private withinView({ x, y }: Point): Point {
    const view = this.camera.visibleArea();
    const [side, above, below] = [view.width * 0.06, view.height * 0.2, view.height * 0.22];
    return { x: clamp(x, view.x + side, view.x + view.width - side), y: clamp(y, view.y + above, view.y + view.height - below) };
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
    // Une flûte ou un sifflet appelle aussi : pas de clochette, alors.
    if (!call || call.stay !== undefined || !image) return;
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

  private drawGrid(isOnWall: boolean): void {
    if (this.grid?.isOnWall !== isOnWall || this.grid.terrain !== this.world.terrain) this.grid = new CellLayer(this.world, isOnWall);
    this.grid.draw(this.context, this.camera);
  }

  private drawPreview({ image, item, ground, lift = 7, isBlocked = false, ring, cells }: ToolPreview): void {
    const { context, camera, shadows } = this;
    if (cells) drawCells(context, camera, cells, isBlocked);
    if (ring) {
      shadows.drawRing(context, camera, ground.x, ground.y, ring);
      return;
    }
    const shadow = this.bank.shadow(item);
    if (shadow) {
      const single = shadow.width / this.bank.shadowCount(item);
      const [width, height] = [single * item.scale, shadow.height * item.scale];
      const corner = camera.toScreen({ x: Math.round(ground.x - width / 2), y: Math.round(ground.y + item.offsetY * item.scale - height / 2) });
      context.globalAlpha = 0.5;
      context.drawImage(shadow.bitmap, 0, 0, single, shadow.height, Math.round(corner.x), Math.round(corner.y), width * camera.zoom, height * camera.zoom);
    } else {
      shadows.draw(context, camera, ground.x, ground.y, Math.max(5, item.shadowRadius));
    }
    context.globalAlpha = isBlocked ? 0.3 : 0.75;
    this.drawItem(image, this.itemBox(image, item, ground.x, ground.y - lift), 0);
    context.globalAlpha = 1;
  }
}

/** Des points semés dans la lave, assez serrés pour que leurs halos se fondent. */
function glowSpots(terrain: Terrain): Point[] {
  const spots: Point[] = [];
  const step = LAVA_GLOW * 0.8;
  for (let y = step / 2; y < terrain.height; y += step) for (let x = step / 2; x < terrain.width; x += step) if (terrain.coverage('water', x, y) > 0.5) spots.push({ x, y });
  return spots;
}

/** Agrandissement qui donne cette hauteur, arrondi à des pixels entiers tant que l'écart de taille reste discret. */
function scaleToHeight(image: { height: number }, height: number): number {
  const scale = height / image.height;
  const whole = Math.round(scale);
  return Math.abs(whole / scale - 1) < 0.15 ? whole : scale;
}
