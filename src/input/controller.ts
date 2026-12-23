import type { Point } from '../core/types';
import type { Game, ToolId } from '../game';
import { BellTool } from './tools/bellTool';
import { FoodTool } from './tools/foodTool';
import { HandTool } from './tools/handTool';
import type { PointerPoint, Tool } from './tools/tool';
import { ToyTool } from './tools/toyTool';

/** Distance, en pixels CSS, à partir de laquelle un appui devient un glissement. */
const DRAG_THRESHOLD = { mouse: 5, touch: 11 };
const KEYBOARD_PAN_SPEED = 900;
const EDGE_SIZE = 56;
const EDGE_PAN_SPEED = 700;
/** Défilement de molette nécessaire pour un cran de zoom, et délai minimal entre deux crans. */
const WHEEL_STEP = 60;
const WHEEL_PAUSE_MS = 110;

interface Gesture {
  pointerId: number;
  start: Point;
  last: Point;
  threshold: number;
  hasMoved: boolean;
  /** Outil qui a saisi quelque chose ; `null` si le geste déplace la vue. */
  tool: Tool | null;
  /** Appui du bouton principal, donc susceptible de finir en clic. */
  isPrimary: boolean;
}

/** Traduit souris, doigt, molette et touches de déplacement en actions d'outils et de caméra. */
export class InputController {
  /** Créature sous le curseur, pour l'étiquette de l'interface. */
  hoveredUid: string | null = null;
  private readonly tools: Record<ToolId, Tool>;
  private readonly canvas: HTMLCanvasElement;
  private gesture: Gesture | null = null;
  private pointer: Point | null = null;
  private wheel = 0;
  private lastZoomAt = 0;
  private readonly pressedKeys = new Set<string>();

  constructor(private readonly game: Game) {
    this.canvas = game.renderer.canvas;
    this.tools = { hand: new HandTool(game), food: new FoodTool(game), toy: new ToyTool(game), bell: new BellTool(game) };

    const { canvas } = this;
    canvas.addEventListener('pointerdown', this.onPointerDown);
    canvas.addEventListener('pointermove', this.onPointerMove);
    canvas.addEventListener('pointerup', this.onPointerUp);
    canvas.addEventListener('pointercancel', this.onPointerCancel);
    canvas.addEventListener('lostpointercapture', this.onPointerCancel);
    canvas.addEventListener('pointerleave', () => { if (!this.gesture) this.pointer = null; });
    canvas.addEventListener('wheel', this.onWheel, { passive: false });
    canvas.addEventListener('contextmenu', (event) => event.preventDefault());
    window.addEventListener('blur', () => this.pressedKeys.clear());
    // Changer d'outil au clavier en plein geste ne doit rien laisser en suspens.
    game.events.on('toolChanged', () => this.abortGesture());
  }

  private get tool(): Tool {
    return this.tools[this.game.tool];
  }

  /** Dernier point visé dans le monde, ou le centre de la vue si le curseur est ailleurs. */
  get aim(): Point {
    const { camera } = this.game.renderer;
    return this.pointer ? this.worldAt(this.pointer) : { x: camera.x, y: camera.y };
  }

  /** Point du monde sous une position de la page (`clientX`, `clientY`). */
  worldAt(client: Point): Point {
    return this.locate(client).world;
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
      if (gesture.tool.isCarrying) this.panFromEdges(gesture.last, dt);
      gesture.tool.move?.(this.locate(gesture.last), gesture.hasMoved);
    }

    const point = this.pointer ? this.locate(this.pointer) : null;
    const isFree = !gesture || !gesture.hasMoved;
    this.hoveredUid = point && isFree ? (this.game.world.actorAt(point.world, 3)?.uid ?? null) : null;
    this.game.view.preview = point && isFree ? (tool.preview?.(point) ?? null) : null;
    this.canvas.style.cursor = gesture && !gesture.tool && gesture.hasMoved ? 'grabbing' : tool.cursor(point);
  }

  private readonly onPointerDown = (event: PointerEvent): void => {
    if (this.gesture) return;
    event.preventDefault();
    // Retire le focus d'un champ de saisie éventuel : son contenu est validé avant l'action.
    if (document.activeElement instanceof HTMLElement) document.activeElement.blur();
    this.canvas.setPointerCapture(event.pointerId);
    const client = { x: event.clientX, y: event.clientY };
    this.pointer = event.pointerType === 'touch' ? null : client;
    const isPrimary = event.button === 0;
    const isGrabbed = isPrimary && (this.tool.grab?.(this.locate(client)) ?? false);
    this.gesture = {
      pointerId: event.pointerId,
      start: client,
      last: client,
      threshold: event.pointerType === 'touch' ? DRAG_THRESHOLD.touch : DRAG_THRESHOLD.mouse,
      hasMoved: false,
      tool: isGrabbed ? this.tool : null,
      isPrimary,
    };
  };

  private readonly onPointerMove = (event: PointerEvent): void => {
    const client = { x: event.clientX, y: event.clientY };
    if (event.pointerType !== 'touch') this.pointer = client;
    const { gesture } = this;
    if (!gesture || gesture.pointerId !== event.pointerId) return;
    if (!gesture.hasMoved && Math.hypot(client.x - gesture.start.x, client.y - gesture.start.y) > gesture.threshold) {
      gesture.hasMoved = true;
    }
    if (gesture.tool) {
      gesture.tool.move?.(this.locate(client), gesture.hasMoved);
    } else if (gesture.hasMoved) {
      const ratio = this.pixelRatio;
      this.game.renderer.camera.pan((gesture.last.x - client.x) * ratio, (gesture.last.y - client.y) * ratio);
    }
    gesture.last = client;
  };

  private readonly onPointerUp = (event: PointerEvent): void => {
    const { gesture } = this;
    if (!gesture || gesture.pointerId !== event.pointerId) return;
    this.gesture = null;
    const point = this.locate({ x: event.clientX, y: event.clientY });
    if (gesture.tool) gesture.tool.drop?.(point, gesture.hasMoved);
    else if (!gesture.hasMoved && gesture.isPrimary) this.tool.click?.(point);
  };

  private readonly onPointerCancel = (event: PointerEvent): void => {
    if (this.gesture?.pointerId === event.pointerId) this.abortGesture();
  };

  private readonly onWheel = (event: WheelEvent): void => {
    event.preventDefault();
    // Pincer sur un pavé tactile envoie de petits deltas avec Ctrl ; les lignes valent ~30 px.
    this.wheel += event.deltaY * (event.deltaMode === WheelEvent.DOM_DELTA_LINE ? 30 : 1) * (event.ctrlKey ? 5 : 1);
    if (Math.abs(this.wheel) < WHEEL_STEP || event.timeStamp - this.lastZoomAt < WHEEL_PAUSE_MS) return;
    this.game.renderer.camera.zoomBy(this.wheel < 0 ? 1 : -1, this.locate({ x: event.clientX, y: event.clientY }).screen);
    this.wheel = 0;
    this.lastZoomAt = event.timeStamp;
  };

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
    return { screen, client, world: this.game.renderer.camera.toWorld(screen), time: performance.now() };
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
    this.game.renderer.camera.pan(Math.sign(x) * distance, Math.sign(y) * distance);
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
    this.game.renderer.camera.pan(x * distance, y * distance);
  }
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
