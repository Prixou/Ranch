import type { Direction, Rect, SpriteDef, SpriteMode, SpeciesDef } from '../core/types';
import { wholeImage } from '../data/sprites';
import { createCanvas, opaqueBounds, readPixels, type ImageSource } from './pixels';

import { pmdDirectionFromCardinal } from './pmd';

const MISSING_WIDTH = 72;
const MISSING_HEIGHT = 48;
const CHECKER = 8;

/** Une image découpée en frames selon son mode : single_png, strip, grid_4dir ou planche PMD 8 directions. */
export class SpriteSheet {
  readonly frameWidth: number;
  readonly frameHeight: number;
  readonly frameCount: number;
  readonly frameDurations: readonly number[] | null;
  readonly isPmd: boolean;
  private readonly totalDuration: number;
  private readonly rows: number;
  /** Mesure de la frame de face, avec la ligne où elle a été prise : rowOrder peut changer à chaud. */
  private trimmed: { row: number; area: Rect } | null = null;
  /** Pixels de la première frame de face, lus à la première question. */
  private front: ImageData | null = null;

  constructor(
    /** Chemin du fichier, relatif à public/assets/. */
    readonly path: string,
    readonly image: ImageSource,
    /** Réglages partagés avec l'espèce : l'inspecteur peut y changer fps et rowOrder à chaud. */
    readonly def: SpriteDef,
    readonly isMissing = false,
    report: (message: string) => void = () => {},
    options: { frameDurations?: readonly number[] | null; isPmd?: boolean } = {},
  ) {
    this.isPmd = options.isPmd === true;
    const layout = computeLayout(def, image.width, image.height, report, this.isPmd);
    this.frameWidth = layout.frameWidth;
    this.frameHeight = layout.frameHeight;
    this.frameCount = layout.frameCount;
    this.rows = layout.rows;
    this.frameDurations = options.frameDurations && options.frameDurations.length > 0 ? options.frameDurations : null;
    this.totalDuration = this.frameDurations
      ? this.frameDurations.slice(0, this.frameCount).reduce((sum, duration) => sum + duration, 0)
      : 0;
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
    return new SpriteSheet(path, canvas, wholeImage(path), true);
  }

  /** Petite Poké Ball dessinée en attendant qu'un sprite Pokémon finisse de charger. */
  static pokeball(path: string): SpriteSheet {
    const size = 32;
    const [canvas, ctx] = createCanvas(size, size);
    const cx = 16;
    const cy = 20;
    const r = 10;
    ctx.fillStyle = '#3b2742';
    ctx.beginPath();
    ctx.arc(cx, cy, r + 1.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#e5423e';
    ctx.beginPath();
    ctx.arc(cx, cy, r, Math.PI, 0);
    ctx.fill();
    ctx.fillStyle = '#fffdf5';
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI);
    ctx.fill();
    ctx.fillStyle = '#3b2742';
    ctx.fillRect(cx - r, cy - 1.5, r * 2, 3);
    ctx.beginPath();
    ctx.arc(cx, cy, 4, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#fffdf5';
    ctx.beginPath();
    ctx.arc(cx, cy, 2.2, 0, Math.PI * 2);
    ctx.fill();
    return new SpriteSheet(path, canvas, wholeImage(path), false);
  }

  /** Vrai si la première frame de face a un pixel visible en (x, y), et non du vide autour du dessin. */
  isVisibleAt(x: number, y: number): boolean {
    this.front ??= readPixels(this.image, this.frameRect(0, 'down'));
    const { data, width, height } = this.front;
    const [column, line] = [Math.floor(x), Math.floor(y)];
    return column >= 0 && line >= 0 && column < width && line < height && data[(line * width + column) * 4 + 3]! >= 16;
  }

  get mode(): SpriteMode {
    return this.def.mode;
  }

  /** Même découpage, autre image (variante recolorée). */
  withImage(image: ImageSource): SpriteSheet {
    return new SpriteSheet(this.path, image, this.def, this.isMissing, () => {}, {
      frameDurations: this.frameDurations,
      isPmd: this.isPmd,
    });
  }

  /** Numéro de frame à l'instant `time` (secondes écoulées depuis le début de l'animation). */
  frameAt(time: number): number {
    if (this.frameCount <= 1) return 0;
    const elapsed = Math.max(0, time);
    if (this.frameDurations && this.totalDuration > 0) {
      let cursor = elapsed % this.totalDuration;
      for (let i = 0; i < this.frameCount; i++) {
        const duration = this.frameDurations[i] ?? 1 / 60;
        if (cursor < duration) return i;
        cursor -= duration;
      }
      return this.frameCount - 1;
    }
    return this.def.fps > 0 ? Math.floor(elapsed * this.def.fps) % this.frameCount : 0;
  }

  /** Une planche sans vitesse est un choix de dessins : chaque décor a le sien selon sa place. Ceux que l'on déplace gardent le premier. */
  variantOf({ x, y, own }: { x: number; y: number; own?: unknown }): number {
    if (own || this.frameCount < 2 || this.def.fps > 0) return 0;
    let h = Math.imul(Math.round(x) + 17, 374761393) ^ Math.imul(Math.round(y) + 71, 668265263);
    h = Math.imul(h ^ (h >>> 13), 1274126177);
    return ((h ^ (h >>> 16)) >>> 0) % this.frameCount;
  }

  /** Zone source d'une frame à partir d'un numéro de ligne explicite (0..7 pour PMD). */
  frameRectAtRow(frame: number, row: number): Rect {
    const safeFrame = Math.min(Math.max(0, frame), this.frameCount - 1);
    const safeRow = Math.min(Math.max(0, row), this.rows - 1);
    return {
      x: safeFrame * this.frameWidth,
      y: safeRow * this.frameHeight,
      width: this.frameWidth,
      height: this.frameHeight,
    };
  }

  /** Zone source d'une frame ; en grid_4dir/PMD, la ligne dépend de la direction. */
  frameRect(frame: number, direction: Direction): Rect {
    if (this.isPmd) return this.frameRectAtRow(frame, pmdDirectionFromCardinal(direction));
    const row = this.mode === 'grid_4dir' ? Math.max(0, this.def.rowOrder.indexOf(direction)) : 0;
    return this.frameRectAtRow(frame, row);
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
function computeLayout(def: SpriteDef, width: number, height: number, report: (message: string) => void, isPmd: boolean): Layout {
  const expectedRows = isPmd ? 1 : def.mode === 'grid_4dir' ? 4 : 1;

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
  if (!isPmd && fits && (usedWidth < width || usedHeight < height)) report(`l’image fait ${width}×${height} px, mais ${usage(def, frameWidth, frameHeight, frameCount, height)}`);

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

/** Échelle d'une créature sur la carte. Les sprites PMDCollab sont déjà en pixel-art natif (24–48 px) : seule compte alors la carrure de l'espèce. */
export const mapScale = ({ scale, size }: SpeciesDef, { isPmd }: SpriteSheet): number => (isPmd ? 1 : scale) * size;
