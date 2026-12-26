import { distance } from '../core/math';
import type { Point } from '../core/types';
import type { Game, ToolId } from '../game';
import { isOverReserve } from './dropZone';
import { ApproachTool } from './tools/approachTool';
import { DecorTool } from './tools/decorTool';
import { BellTool } from './tools/bellTool';
import { FoodTool } from './tools/foodTool';
import { HandTool } from './tools/handTool';
import type { PointerPoint, Tool } from './tools/tool';
import { ToyTool } from './tools/toyTool';

/** Distance, en pixels CSS, à partir de laquelle un appui devient un glissement. */
const DRAG_THRESHOLD = { mouse: 5, touch: 11 };
/** Au doigt, un appui prolongé soulève sans glisser. À la souris, un clic, même long, reste une caresse. */
const LONG_PRESS_MS = 450;
const TOUCH_MEMORY_MS = 10_000;
const KEYBOARD_PAN_SPEED = 900;
const EDGE_SIZE = 56;
const EDGE_PAN_SPEED = 700;
/** Défilement de molette nécessaire pour un cran de zoom, et délai minimal entre deux crans. */
const WHEEL_STEP = 60;
const WHEEL_PAUSE_MS = 110;

interface Gesture {
  pointerId: number;
  start: Point;
  startedAt: number;
  last: Point;
  threshold: number;
  hasMoved: boolean;
  /** Outil qui a saisi quelque chose ; `null` si le geste déplace la vue. */
  tool: Tool | null;
  /** Appui du bouton principal, donc susceptible de finir en clic. */
  isPrimary: boolean;
  isTouch: boolean;
}

/** Deux doigts posés : leur écart règle le zoom, leur milieu entraîne la vue. */
interface Pinch {
  fingers: Map<number, Point>;
  gap: number;
  zoom: number;
}

/** Traduit souris, doigt, molette et touches de déplacement en actions d'outils et de caméra. */
export class InputController {
  /** Créature sous le curseur, pour l'étiquette de l'interface. */
  hoveredUid: string | null = null;
  private readonly tools: Record<ToolId, Tool>;
  private readonly decorTool: DecorTool;
  /** Dans un biome, un seul outil : s'approcher d'un Pokémon. */
  private readonly approach: Tool;
  private readonly canvas: HTMLCanvasElement;
  private gesture: Gesture | null = null;
  private pinch: Pinch | null = null;
  private pointer: Point | null = null;
  /** Dernier endroit touché du doigt : il compte comme un regard pendant quelques secondes. */
  private touched: { world: Point; at: number } | null = null;
  private wheel = 0;
  private lastZoomAt = 0;
  private readonly pressedKeys = new Set<string>();

  constructor(private readonly game: Game) {
    this.canvas = game.renderer.canvas;
    this.tools = { hand: new HandTool(game), food: new FoodTool(game), toy: new ToyTool(game), bell: new BellTool(game), decor: this.decorTool = new DecorTool(game) };

    this.approach = new ApproachTool(game);

    const { canvas } = this;
    canvas.addEventListener('pointerdown', this.onPointerDown);
    canvas.addEventListener('pointermove', this.onPointerMove);
    canvas.addEventListener('pointerup', this.onPointerUp);
    canvas.addEventListener('pointercancel', this.onPointerCancel);
    canvas.addEventListener('lostpointercapture', this.onPointerCancel);
    canvas.addEventListener('pointerleave', () => { if (!this.gesture) this.pointer = null; });
    canvas.addEventListener('wheel', this.onWheel, { passive: false });
    canvas.addEventListener('contextmenu', (event) => event.preventDefault());
    // Après un toucher, le navigateur simule un clic de souris : il tomberait sur la fiche qui vient de s'ouvrir sous le doigt.
    canvas.addEventListener('touchend', (event) => { if (event.cancelable) event.preventDefault(); });
    window.addEventListener('blur', () => this.pressedKeys.clear());
    // Changer d'outil au clavier en plein geste ne doit rien laisser en suspens.
    for (const event of ['toolChanged', 'sceneChanged'] as const) game.events.on(event, () => this.abortGesture());
  }

  private get tool(): Tool {
    return this.game.outing ? this.approach : this.tools[this.game.tool];
  }

  /** Dernier point visé dans le monde, ou le centre de la vue si le curseur est ailleurs. */
  get aim(): Point {
    const { camera } = this.game.scene.renderer;
    return this.pointer ? this.worldAt(this.pointer) : { x: camera.x, y: camera.y };
  }

  /** Point du monde sous une position de la page (`clientX`, `clientY`). */
  worldAt(client: Point): Point {
    return this.locate(client).world;
  }

  /** Tourne d'un quart de tour la décoration visée ou en main. */
  turnDecor(): void {
    this.decorTool.turn();
  }

  /** Touches de déplacement de la vue ; renvoie `false` si `code` n'en fait pas partie. */
  setKey(code: string, isDown: boolean): boolean {
    if (!(code in PAN_KEYS)) return false;
    if (isDown) this.pressedKeys.add(code);
    else this.pressedKeys.delete(code);
    return true;
  }

  /** À appeler à chaque image : le monde bouge même quand la souris est immobile. */
  update(dt: number): void {
    this.panFromKeyboard(dt);
    const { gesture, tool } = this;
    if (gesture?.tool) {
      if (gesture.isTouch && performance.now() - gesture.startedAt > LONG_PRESS_MS) gesture.hasMoved = true;
      // Viser le bouton « Créatures », tout en haut de l'écran, ne doit pas faire filer la vue.
      if (gesture.tool.isCarrying && (this.game.house || !isOverReserve(gesture.last))) this.panFromEdges(gesture.last, dt);
      gesture.tool.move?.(this.locate(gesture.last), gesture.hasMoved);
    }

    const point = this.pointer ? this.locate(this.pointer) : null;
    const isFree = !gesture || !gesture.hasMoved;
    if (this.touched && performance.now() - this.touched.at > TOUCH_MEMORY_MS) this.touched = null;
    this.game.scene.world.attention = point?.world ?? this.touched?.world ?? null;
    this.hoveredUid = point && isFree ? (this.game.scene.world.actorAt(point.world, 3)?.uid ?? null) : null;
    // Un objet porté garde son aperçu, au doigt comme à la souris ; le rond de la faucille aussi.
    const aim = gesture?.tool?.isCarrying || gesture?.tool?.isPainting ? this.locate(gesture.last) : isFree ? point : null;
    this.game.view.preview = (aim && tool.preview?.(aim)) ?? null;
    this.canvas.style.cursor = gesture && !gesture.tool && gesture.hasMoved ? 'grabbing' : tool.cursor(point);
  }

  /** Utilise l'outil en main au point visé, sans passer par un geste. */
  useTool(): void {
    this.tool.use?.(this.aim);
  }

  private readonly onPointerDown = (event: PointerEvent): void => {
    if (this.pinch) return;
    if (this.gesture) {
      if (this.gesture.isTouch && event.pointerType === 'touch') this.startPinch(this.gesture, event);
      return;
    }
    event.preventDefault();
    // Retire le focus d'un champ de saisie éventuel : son contenu est validé avant l'action.
    if (document.activeElement instanceof HTMLElement) document.activeElement.blur();
    this.canvas.setPointerCapture(event.pointerId);
    const client = { x: event.clientX, y: event.clientY };
    const isTouch = event.pointerType === 'touch';
    this.pointer = isTouch ? null : client;
    this.touched = isTouch ? { world: this.worldAt(client), at: performance.now() } : null;
    const isPrimary = event.button === 0;
    const isGrabbed = isPrimary && (this.tool.grab?.(this.locate(client)) ?? false);
    this.gesture = {
      pointerId: event.pointerId,
      start: client,
      startedAt: performance.now(),
      last: client,
      threshold: isTouch ? DRAG_THRESHOLD.touch : DRAG_THRESHOLD.mouse,
      hasMoved: false,
      tool: isGrabbed ? this.tool : null,
      isPrimary,
      isTouch,
    };
  };

  private readonly onPointerMove = (event: PointerEvent): void => {
    const client = { x: event.clientX, y: event.clientY };
    if (event.pointerType !== 'touch') this.pointer = client;
    if (this.pinch?.fingers.has(event.pointerId)) {
      this.followPinch(this.pinch, event.pointerId, client);
      return;
    }
    const { gesture } = this;
    if (!gesture || gesture.pointerId !== event.pointerId) return;
    if (!gesture.hasMoved && Math.hypot(client.x - gesture.start.x, client.y - gesture.start.y) > gesture.threshold) {
      gesture.hasMoved = true;
    }
    if (gesture.tool) {
      gesture.tool.move?.(this.locate(client), gesture.hasMoved);
    } else if (gesture.hasMoved) {
      this.drag(gesture.last, client);
    }
    gesture.last = client;
  };

  private readonly onPointerUp = (event: PointerEvent): void => {
    this.endPinch(event.pointerId);
    const { gesture } = this;
    if (!gesture || gesture.pointerId !== event.pointerId) return;
    this.gesture = null;
    const point = this.locate({ x: event.clientX, y: event.clientY });
    if (gesture.tool) gesture.tool.drop?.(point, gesture.hasMoved);
    else if (!gesture.hasMoved && gesture.isPrimary) this.tool.click?.(point);
  };

  private readonly onPointerCancel = (event: PointerEvent): void => {
    this.endPinch(event.pointerId);
    if (this.gesture?.pointerId === event.pointerId) this.abortGesture();
  };

  private readonly onWheel = (event: WheelEvent): void => {
    event.preventDefault();
    // Pincer sur un pavé tactile envoie de petits deltas avec Ctrl ; les lignes valent ~30 px.
    this.wheel += event.deltaY * (event.deltaMode === WheelEvent.DOM_DELTA_LINE ? 30 : 1) * (event.ctrlKey ? 5 : 1);
    if (Math.abs(this.wheel) < WHEEL_STEP || event.timeStamp - this.lastZoomAt < WHEEL_PAUSE_MS) return;
    const { camera } = this.game.scene.renderer;
    camera.zoomTo(camera.zoom - Math.sign(this.wheel), this.locate({ x: event.clientX, y: event.clientY }).screen);
    this.wheel = 0;
    this.lastZoomAt = event.timeStamp;
  };

  /** Un second doigt se pose : ce que le premier tenait est reposé, et le geste devient un zoom. */
  private startPinch(gesture: Gesture, event: PointerEvent): void {
    this.abortGesture();
    this.canvas.setPointerCapture(event.pointerId);
    const second = { x: event.clientX, y: event.clientY };
    this.pinch = {
      fingers: new Map([[gesture.pointerId, gesture.last], [event.pointerId, second]]),
      gap: Math.max(1, distance(gesture.last, second)),
      zoom: this.game.scene.renderer.camera.zoom,
    };
  }

  private followPinch({ fingers, gap, zoom }: Pinch, pointerId: number, client: Point): void {
    const before = middle(fingers);
    fingers.set(pointerId, client);
    const after = middle(fingers);
    this.drag(before, after);
    const [first, second] = [...fingers.values()] as [Point, Point];
    this.game.scene.renderer.camera.zoomTo((zoom * distance(first, second)) / gap, this.locate(after).screen);
  }

  /** Un doigt se lève : l'autre continue de déplacer la vue, sans jamais valoir un clic. */
  private endPinch(pointerId: number): void {
    const { pinch } = this;
    if (!pinch?.fingers.delete(pointerId)) return;
    this.pinch = null;
    for (const [remaining, last] of pinch.fingers) {
      this.gesture = { pointerId: remaining, start: last, startedAt: 0, last, threshold: 0, hasMoved: true, tool: null, isPrimary: false, isTouch: true };
    }
  }

  /** La vue suit le doigt ou le curseur, au pixel près. */
  private drag(from: Point, to: Point): void {
    const ratio = this.pixelRatio;
    this.game.scene.renderer.camera.pan((from.x - to.x) * ratio, (from.y - to.y) * ratio);
  }

  private abortGesture(): void {
    const { gesture } = this;
    this.gesture = null;
    gesture?.tool?.cancel?.();
  }

  private get pixelRatio(): number {
    return this.canvas.width / Math.max(1, this.canvas.getBoundingClientRect().width);
  }

  private locate(client: Point): PointerPoint {
    const bounds = this.canvas.getBoundingClientRect();
    const ratio = this.canvas.width / Math.max(1, bounds.width);
    const screen = { x: (client.x - bounds.left) * ratio, y: (client.y - bounds.top) * ratio };
    return { screen, client, world: this.game.scene.renderer.camera.toWorld(screen), time: performance.now() };
  }

  private panFromKeyboard(dt: number): void {
    let x = 0;
    let y = 0;
    for (const code of this.pressedKeys) {
      x += PAN_KEYS[code]![0];
      y += PAN_KEYS[code]![1];
    }
    if (x === 0 && y === 0) return;
    const distance = KEYBOARD_PAN_SPEED * this.pixelRatio * dt;
    this.game.scene.renderer.camera.pan(Math.sign(x) * distance, Math.sign(y) * distance);
  }

  /** Quand on porte quelque chose vers le bord de l'écran, la vue suit. */
  private panFromEdges(client: Point, dt: number): void {
    const bounds = this.canvas.getBoundingClientRect();
    const pull = (position: number, size: number): number => {
      if (position < EDGE_SIZE) return -Math.min(1, (EDGE_SIZE - position) / EDGE_SIZE);
      if (position > size - EDGE_SIZE) return Math.min(1, (position - size + EDGE_SIZE) / EDGE_SIZE);
      return 0;
    };
    const x = pull(client.x - bounds.left, bounds.width);
    const y = pull(client.y - bounds.top, bounds.height);
    if (x === 0 && y === 0) return;
    const distance = EDGE_PAN_SPEED * this.pixelRatio * dt;
    this.game.scene.renderer.camera.pan(x * distance, y * distance);
  }
}

function middle(fingers: ReadonlyMap<number, Point>): Point {
  const [first, second] = [...fingers.values()] as [Point, Point];
  return { x: (first.x + second.x) / 2, y: (first.y + second.y) / 2 };
}

/** Flèches et ZQSD (touches repérées par leur position, donc aussi WASD). */
const PAN_KEYS: Record<string, readonly [number, number]> = {
  ArrowLeft: [-1, 0],
  ArrowRight: [1, 0],
  ArrowUp: [0, -1],
  ArrowDown: [0, 1],
  KeyA: [-1, 0],
  KeyD: [1, 0],
  KeyW: [0, -1],
  KeyS: [0, 1],
};
