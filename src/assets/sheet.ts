import type { Direction, FramesDef, Rect, SpriteDef } from '../core/types';
import { wholeImage } from '../data/sprites';
import { rowOf } from './directions';
import { createCanvas, opaqueBounds, readPixels, type ImageSource } from './pixels';

const MISSING_WIDTH = 72;
const MISSING_HEIGHT = 48;
const CHECKER = 8;
/** Sur la planche d'un animal, une ligne par direction. */
const TURNS = 8;

/** Une image découpée en cases : une seule, ou plusieurs côte à côte ; et pour un animal, une ligne par direction. */
export class SpriteSheet {
  readonly frameWidth: number;
  readonly frameHeight: number;
  readonly frameCount: number;
  /** Où commence la planche dans l'image : celles d'un animal y sont l'une sous l'autre. */
  private readonly top: number;
  /** Durée d'un tour complet, en secondes. */
  private readonly length: number;
  /** Partie visible de la première image de face. */
  private trimmed: Rect | null = null;
  /** Pixels de la première image de face, lus à la première question. */
  private front: ImageData | null = null;
  /** Pour chaque direction, les colonnes que l'animal occupe d'un bout à l'autre du mouvement. */
  private readonly spans: { x: number; width: number }[] = [];

  constructor(
    /** Chemin du fichier, relatif à public/assets/. */
    readonly path: string,
    readonly image: ImageSource,
    readonly def: SpriteDef,
    readonly isMissing = false,
    report: (message: string) => void = () => {},
    /** Une planche d'un animal ; `reach` : de combien ses pattes descendent sous le milieu de son corps. */
    private readonly beast: { frames: FramesDef; top: number; reach: number } | null = null,
  ) {
    const { frameWidth, frameHeight, frameCount } = beast ? { frameWidth: beast.frames.width, frameHeight: beast.frames.height, frameCount: beast.frames.durations.length } : computeLayout(def, image.width, image.height, report);
    this.frameWidth = frameWidth;
    this.frameHeight = frameHeight;
    this.frameCount = frameCount;
    this.top = beast?.top ?? 0;
    this.length = beast ? beast.frames.durations.reduce((sum, duration) => sum + duration, 0) : 0;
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

  /** Une empreinte de patte, en attendant les images d'un animal. */
  static paw(path: string): SpriteSheet {
    const [canvas, context] = createCanvas(PAW[0]!.length, PAW.length);
    PAW.forEach((line, y) =>
      [...line].forEach((mark, x) => {
        if (mark === ' ') return;
        context.fillStyle = PAW_COLORS[mark]!;
        context.fillRect(x, y, 1, 1);
      }),
    );
    return new SpriteSheet(path, canvas, wholeImage(path));
  }

  /** Un animal, avec une vue par direction : ses images sont là. */
  get isAnimal(): boolean {
    return this.beast !== null;
  }

  /** Hauteur de la planche dans son image. */
  get height(): number {
    return this.frameHeight * (this.beast ? TURNS : 1);
  }

  /** Vrai si la première image de face a un pixel visible en (x, y), et non du vide autour du dessin. */
  isVisibleAt(x: number, y: number): boolean {
    this.front ??= readPixels(this.image, this.frameRect(0, 'down'));
    const { data, width, height } = this.front;
    const [column, line] = [Math.floor(x), Math.floor(y)];
    return column >= 0 && line >= 0 && column < width && line < height && data[(line * width + column) * 4 + 3]! >= 16;
  }

  /** Même découpage, autre image. */
  withImage(image: ImageSource): SpriteSheet {
    return new SpriteSheet(this.path, image, this.def, this.isMissing, () => {}, this.beast);
  }

  /** Numéro de l'image à l'instant `time` (secondes écoulées depuis le début de l'animation). */
  frameAt(time: number): number {
    if (this.frameCount <= 1) return 0;
    const elapsed = Math.max(0, time);
    if (!this.beast) return this.def.fps > 0 ? Math.floor(elapsed * this.def.fps) % this.frameCount : 0;
    let cursor = elapsed % this.length;
    for (let i = 0; i < this.frameCount; i++) {
      const duration = this.beast.frames.durations[i]!;
      if (cursor < duration) return i;
      cursor -= duration;
    }
    return this.frameCount - 1;
  }

  /** Une planche sans vitesse est un choix de dessins : chaque décor a le sien selon sa place. Ceux que l'on déplace gardent le premier. */
  variantOf({ x, y, own }: { x: number; y: number; own?: unknown }): number {
    if (own || this.frameCount < 2 || this.def.fps > 0) return 0;
    let h = Math.imul(Math.round(x) + 17, 374761393) ^ Math.imul(Math.round(y) + 71, 668265263);
    h = Math.imul(h ^ (h >>> 13), 1274126177);
    return ((h ^ (h >>> 16)) >>> 0) % this.frameCount;
  }

  /** La case d'une image, vue sous cette direction (de 0 à 7) ; un objet n'en a qu'une. */
  frameAtTurn(frame: number, direction8: number): Rect {
    const column = Math.min(Math.max(0, frame), this.frameCount - 1);
    const row = this.beast ? Math.min(Math.max(0, direction8), TURNS - 1) : 0;
    return { x: column * this.frameWidth, y: this.top + row * this.frameHeight, width: this.frameWidth, height: this.frameHeight };
  }

  frameRect(frame: number, direction: Direction): Rect {
    return this.frameAtTurn(frame, rowOf(direction));
  }

  /** Partie réellement visible de la première image de face, relative à sa case. */
  get visibleArea(): Rect {
    return (this.trimmed ??= opaqueBounds(this.image, this.frameRect(0, 'down')));
  }

  /** Les colonnes qu'il occupe sous cette direction, d'un bout à l'autre du mouvement : sa queue y est comprise. */
  spanAt(direction8: number): { x: number; width: number } {
    if (!this.beast) return this.visibleArea;
    let span = this.spans[direction8];
    if (!span) {
      const areas = this.beast.frames.durations.map((_, frame) => opaqueBounds(this.image, this.frameAtTurn(frame, direction8)));
      const left = Math.min(...areas.map(({ x }) => x));
      span = { x: left, width: Math.max(...areas.map(({ x, width }) => x + width)) - left };
      this.spans[direction8] = span;
    }
    return span;
  }

  /** Lignes du dessin sous le point de contact avec le sol : l'image descend d'autant. */
  get bottomMargin(): number {
    if (this.beast) return this.beast.frames.ground - this.beast.reach;
    return this.frameHeight - (this.visibleArea.y + this.visibleArea.height);
  }
}

interface Layout {
  frameWidth: number;
  frameHeight: number;
  frameCount: number;
}

/** Complète les dimensions omises et corrige celles qui dépassent de l'image. */
function computeLayout(def: SpriteDef, width: number, height: number, report: (message: string) => void): Layout {
  let frameHeight = def.frameHeight ?? height;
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
  // Si l'image est au contraire trop petite, la remarque ci-dessus a déjà tout dit.
  else if (frameWidth * frameCount < width || frameHeight < height) report(`l’image fait ${width}×${height} px, mais ${usage(def, frameWidth, frameHeight, frameCount)}`);

  return { frameWidth, frameHeight, frameCount: Math.min(frameCount, available) };
}

/** Explique ce que le découpage déclaré laisse de côté, et comment le corriger. */
function usage({ mode }: SpriteDef, frameWidth: number, frameHeight: number, frameCount: number): string {
  const frame = `${frameWidth}×${frameHeight}`;
  if (mode === 'single_png') return `« frameWidth » et « frameHeight » n’en montrent que ${frame} : retirez-les pour l’afficher en entier`;
  return `${frameCount} ${frameCount > 1 ? 'frames' : 'frame'} de ${frame} n’en ${frameCount > 1 ? 'couvrent' : 'couvre'} que ${frameWidth * frameCount}×${frameHeight}`;
}

/** L'empreinte, sculptée dans la terre : un bord sombre en haut à gauche, un bord éclairé en bas à droite. */
const PAW_COLORS: Readonly<Record<string, string>> = { o: '#6b4632', a: '#8a5c40', b: '#a9764f', c: '#e6c79a' };
const PAW: readonly string[] = [
  '      ooo    ooo      ',
  '     oaabo  oaabo     ',
  '     oabbo  oabbo     ',
  ' ooo oabbo  oabbo ooo ',
  'oaaboabbbc  oabbcoaabo',
  'oabbooabbc  oabbcoabbo',
  'oabbbooccc  occcooabbo',
  'oabbbc  oooooo  oabbbc',
  ' oabbc ooaaabbo oabbc ',
  '  occcooaabbbbbo occc ',
  '     ooaabbbbbbbo     ',
  '    ooaabbbbbbbbbo    ',
  '    oaabbbbbbbbbbbc   ',
  '    oabbbbbbbbbbbbc   ',
  '    oabbbbbbbbbbbcc   ',
  '     oabbbbbbbbbcc    ',
  '      ooccccccccc     ',
];
