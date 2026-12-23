import type { Direction, Rect, SpriteDef, SpriteMode } from '../core/types';
import { createCanvas, opaqueBounds, type ImageSource } from './pixels';

const MISSING_WIDTH = 72;
const MISSING_HEIGHT = 48;
const CHECKER = 8;

/** Une image découpée en frames selon son mode : single_png, strip ou grid_4dir. */
export class SpriteSheet {
  readonly frameWidth: number;
  readonly frameHeight: number;
  readonly frameCount: number;
  private readonly rows: number;
  /** Mesure de la frame de face, avec la ligne où elle a été prise : rowOrder peut changer à chaud. */
  private trimmed: { row: number; area: Rect } | null = null;

  constructor(
    /** Chemin du fichier, relatif à public/assets/. */
    readonly path: string,
    readonly image: ImageSource,
    /** Réglages partagés avec l'espèce : l'inspecteur peut y changer fps et rowOrder à chaud. */
    readonly def: SpriteDef,
    readonly isMissing = false,
    report: (message: string) => void = () => {},
  ) {
    const layout = computeLayout(def, image.width, image.height, report);
    this.frameWidth = layout.frameWidth;
    this.frameHeight = layout.frameHeight;
    this.frameCount = layout.frameCount;
    this.rows = layout.rows;
  }

  /** Damier magenta et blanc utilisé quand une image obligatoire est introuvable. */
  static missing(path: string): SpriteSheet {
    const [canvas, context] = createCanvas(MISSING_WIDTH, MISSING_HEIGHT);
    for (let y = 0; y < MISSING_HEIGHT; y += CHECKER) {
      for (let x = 0; x < MISSING_WIDTH; x += CHECKER) {
        context.fillStyle = (x + y) % (CHECKER * 2) === 0 ? '#ff00ff' : '#ffffff';
        context.fillRect(x, y, CHECKER, CHECKER);
      }
    }
    const def: SpriteDef = { file: path, mode: 'single_png', frameWidth: null, frameHeight: null, frameCount: 1, fps: 0, rowOrder: ['down', 'left', 'right', 'up'] };
    return new SpriteSheet(path, canvas, def, true);
  }

  get mode(): SpriteMode {
    return this.def.mode;
  }

  /** Même découpage, autre image (variante recolorée). */
  withImage(image: ImageSource): SpriteSheet {
    return new SpriteSheet(this.path, image, this.def, this.isMissing);
  }

  /** Numéro de frame à l'instant `time` (secondes écoulées depuis le début de l'animation). */
  frameAt(time: number): number {
    return this.frameCount > 1 && this.def.fps > 0 ? Math.floor(Math.max(0, time) * this.def.fps) % this.frameCount : 0;
  }

  /** Zone source d'une frame ; en grid_4dir, la ligne dépend de la direction et de rowOrder. */
  frameRect(frame: number, direction: Direction): Rect {
    const row = this.mode === 'grid_4dir' ? Math.max(0, this.def.rowOrder.indexOf(direction)) : 0;
    return {
      x: frame * this.frameWidth,
      y: Math.min(row, this.rows - 1) * this.frameHeight,
      width: this.frameWidth,
      height: this.frameHeight,
    };
  }

  /** Partie réellement visible de la première frame de face, relative à cette frame. */
  get visibleArea(): Rect {
    const front = this.frameRect(0, 'down');
    if (this.trimmed?.row !== front.y) this.trimmed = { row: front.y, area: opaqueBounds(this.image, front) };
    return this.trimmed.area;
  }

  /** Lignes transparentes sous le dessin : la valeur naturelle de `offsetY`. */
  get bottomMargin(): number {
    return this.frameHeight - (this.visibleArea.y + this.visibleArea.height);
  }
}

interface Layout {
  frameWidth: number;
  frameHeight: number;
  frameCount: number;
  rows: number;
}

/** Complète les dimensions omises et corrige celles qui dépassent de l'image. */
function computeLayout(def: SpriteDef, width: number, height: number, report: (message: string) => void): Layout {
  const expectedRows = def.mode === 'grid_4dir' ? 4 : 1;

  let frameHeight = def.frameHeight ?? Math.max(1, Math.floor(height / expectedRows));
  let frameWidth = def.frameWidth;
  if (frameWidth === null) {
    if (def.mode === 'single_png') frameWidth = width;
    else frameWidth = def.frameCount ? Math.max(1, Math.floor(width / def.frameCount)) : Math.min(frameHeight, width);
  }
  if (frameWidth > width || frameHeight > height) {
    report(`frame de ${frameWidth}×${frameHeight} demandée dans une image de ${width}×${height}`);
    frameWidth = Math.min(frameWidth, width);
    frameHeight = Math.min(frameHeight, height);
  }

  const available = Math.max(1, Math.floor(width / frameWidth));
  const frameCount = def.frameCount ?? available;
  if (frameCount > available) report(`${frameCount} frames de ${frameWidth} px demandées, l’image de ${width} px n’en contient que ${available}`);

  const rows = Math.max(1, Math.floor(height / frameHeight));
  if (rows < expectedRows) report(`grid_4dir attend 4 lignes de ${frameHeight} px, l’image de ${height} px n’en contient que ${rows}`);

  const usedWidth = frameWidth * Math.min(frameCount, available);
  const usedHeight = frameHeight * Math.min(rows, expectedRows);
  // Si l'image est au contraire trop petite, la remarque ci-dessus a déjà tout dit.
  const fits = frameCount <= available && rows >= expectedRows;
  if (fits && (usedWidth < width || usedHeight < height)) report(`l’image fait ${width}×${height} px, mais ${usage(def, frameWidth, frameHeight, frameCount, height)}`);

  return { frameWidth, frameHeight, frameCount: Math.min(frameCount, available), rows };
}

/** Explique ce que le découpage déclaré laisse de côté, et comment le corriger. */
function usage({ mode }: SpriteDef, frameWidth: number, frameHeight: number, frameCount: number, height: number): string {
  const frame = `${frameWidth}×${frameHeight}`;
  if (mode === 'single_png') return `« frameWidth » et « frameHeight » n’en montrent que ${frame} : retirez-les pour l’afficher en entier`;
  if (mode === 'grid_4dir') return `4 lignes de ${frameCount} frames de ${frame} n’en couvrent que ${frameWidth * frameCount}×${frameHeight * 4}`;
  const advice = height === frameHeight * 4 ? '. Ces quatre lignes sont peut-être quatre directions : essayez « grid_4dir »' : '';
  return `${frameCount} ${frameCount > 1 ? 'frames' : 'frame'} de ${frame} n’en ${frameCount > 1 ? 'couvrent' : 'couvre'} que ${frameWidth * frameCount}×${frameHeight}${advice}`;
}
