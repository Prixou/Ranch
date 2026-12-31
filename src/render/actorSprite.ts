import type { SpriteBank } from '../assets/bank';
import { clamp } from '../core/math';
import { mapScale, type SpriteSheet } from '../assets/sheet';
import type { Point, Rect } from '../core/types';
import type { Actor } from '../world/actor';
import { CRUMBS, type Filling } from '../world/things';
import type { Camera } from './camera';
import { proceduralDeformation, type Deformation } from './motion';

/** Où et comment dessiner une créature : partagé par le rendu et par les repères de l'inspecteur. */
export interface PlacedSprite {
  sheet: SpriteSheet;
  fallback: boolean;
  frame: number;
  source: Rect;
  /** Point de contact avec le sol à l'écran, hauteur de saut comprise. */
  foot: Point;
  /** Cadre de la frame à l'écran, avant déformation. */
  box: Rect;
  flip: boolean;
  deformation: Deformation;
  /** Ce qui trempe dans l'eau, en pixels à l'écran ; 0 au sec. */
  sunk: number;
}

/** Part du corps sous l'eau, là où l'on perd presque pied. */
const MAX_SUNK = 0.42;
/** Ce que l'on devine du corps sous la surface. */
const UNDERWATER = 0.3;
/** Creux de la ligne d'eau devant le corps, et largeur des bandes qui la dessinent, en pixels de l'image. */
const WATERLINE_BULGE = 3;
const STRIP = 2;
/** Dans la paille, le bord monte et descend brin par brin. */
const BITES = [0, -2, 1, -1, 2, -3, 0, 1, -2, 0, 2, -1];

/** `depth` : profondeur de l'eau à ses pieds, de 0 à 1 (voir Terrain.depthAt). */
export function placeActor(actor: Actor, bank: SpriteBank, camera: Camera, depth = 0): PlacedSprite {
  const { species } = actor;
  const { sheet, motion, fallback } = bank.animation(species, actor.pose, actor.record.variant, actor.direction);
  const frame = sheet.frameAt(actor.poseTime);
  const isPmd = sheet.isPmd;
  const source = isPmd ? sheet.frameRectAtRow(frame, actor.direction8) : sheet.frameRect(frame, actor.direction);
  const deformation = proceduralDeformation(motion, actor);
  const scale = mapScale(species, sheet) * camera.zoom;
  const width = Math.max(1, Math.round(source.width * scale));
  const height = Math.max(1, Math.round(source.height * scale));
  const ground = camera.toScreen({ x: actor.x, y: actor.y - actor.z - deformation.lift });
  const foot = { x: Math.round(ground.x), y: Math.round(ground.y) };
  const offsetY = isPmd || (species.autoOffsetY && !sheet.isMissing) ? sheet.bottomMargin : species.offsetY;
  const body = sheet.visibleArea.height * mapScale(species, sheet);
  const sunk = actor.dip ? Math.round(actor.dip.depth) * camera.zoom : depth === 0 || actor.perch !== null ? 0 : Math.max(0, Math.round(depth * MAX_SUNK * body - actor.z - deformation.lift)) * camera.zoom;
  const isBackSprite = !isPmd && species.dex !== null && actor.direction === 'up' && !fallback;
  return {
    sheet,
    fallback,
    frame,
    source,
    foot,
    // Ancrage en bas au centre ; offsetY rattrape les lignes transparentes sous les pieds.
    box: { x: foot.x - Math.round(width / 2), y: foot.y - height + Math.round(offsetY * scale), width, height },
    // Les planches PMD (8 dir) et grid_4dir ont déjà chaque direction dessinée : jamais de miroir horizontal.
    flip: !isPmd && !isBackSprite && sheet.mode !== 'grid_4dir' && !sheet.isMissing && (actor.facing === 1) !== (species.facing === 'right'),
    deformation,
    sunk,
  };
}

export function drawActor(context: CanvasRenderingContext2D, actor: Actor, sprite: PlacedSprite, time = 0): void {
  const { sheet, source, foot, box, flip, deformation } = sprite;
  const scaleX = deformation.scaleX * (1 + actor.squash * 0.7);
  const scaleY = deformation.scaleY * (1 - actor.squash);

  context.save();
  context.translate(foot.x, foot.y);
  if (Math.abs(actor.tilt) > 0.005) {
    // Une créature portée se balance autour du haut de sa tête, pas de ses pieds.
    const grip = foot.y - box.y - sheet.visibleArea.y * (box.height / sheet.frameHeight);
    context.translate(0, -grip);
    context.rotate(actor.tilt);
    context.translate(0, grip);
  }
  if (deformation.lean !== 0 || actor.lean !== 0) context.rotate(deformation.lean * actor.facing + actor.lean);
  context.scale(flip ? -scaleX : scaleX, scaleY);
  if (sprite.sunk > 0) drawWading(context, sprite, actor.dip?.into ?? 'water');
  else context.drawImage(sheet.image, source.x, source.y, source.width, source.height, box.x - foot.x, box.y - foot.y, box.width, box.height);
  if (actor.glow > 0 && !sheet.isMissing) {
    context.globalAlpha = actor.glow;
    context.drawImage(silhouette(sprite), 0, 0, source.width, source.height, box.x - foot.x, box.y - foot.y, box.width, box.height);
  }
  context.restore();

  if (actor.record.variant && !sheet.isMissing) {
    drawShinySparkles(context, actor, sprite, time);
  }
  if (sheet.isMissing) drawMissingLabel(context, sheet.path, box);
}

/** Dans l'eau : le bas du corps se devine sous la surface, qui épouse sa rondeur ; dans la paille ou le sable, il disparaît. L'origine du contexte est au point de contact. */
function drawWading(context: CanvasRenderingContext2D, { sheet, source, foot, box, sunk }: PlacedSprite, into: Filling): void {
  const scale = box.height / source.height;
  const [left, top] = [box.x - foot.x, box.y - foot.y + sunk];
  const { x, width } = sheet.visibleArea;
  for (let column = x; column < x + width; column += STRIP) {
    const u = (column + STRIP / 2 - x - width / 2) / (width / 2);
    // Le dessin commence parfois sur une colonne impaire.
    const strip = Math.floor(column / STRIP);
    // Ligne de l'image où affleure la surface.
    const [bite, crumb] = into === 'straw' || into === 'leaves' || into === 'sand' ? [BITES[strip % BITES.length]! * (into === 'sand' ? 0.5 : 1), CRUMBS[into][(column * 7) % 4]!] : [0, null];
    const line = clamp(Math.round(-top / scale + WATERLINE_BULGE * Math.sqrt(Math.max(0, 1 - u * u)) - 1 + bite), 0, source.height);
    const piece = (from: number, to: number): void => {
      // Des bords entiers : à une échelle à virgule, les bandes laisseraient voir leurs raccords.
      const [x0, x1] = [Math.round(left + column * scale), Math.round(left + (column + STRIP) * scale)];
      const [y0, y1] = [Math.round(top + from * scale), Math.round(top + to * scale)];
      if (to > from) context.drawImage(sheet.image, source.x + column, source.y + from, STRIP, to - from, x0, y0, x1 - x0, y1 - y0);
    };
    piece(0, line);
    if (crumb && line > 2 && line < source.height && Math.abs(u) < 1.05) {
      // Un brin sur deux remonte devant lui.
      context.fillStyle = crumb;
      const high = into === 'straw' ? 3 + ((column * 5) % 3) : into === 'leaves' ? 2 : 1;
      context.fillRect(Math.round(left + (column + (strip % 2)) * scale), Math.round(top + (line - high + 1) * scale), Math.max(1, Math.round(scale)), Math.round(high * scale));
    }
    if (into !== 'water') continue;
    context.globalAlpha = UNDERWATER;
    piece(line, source.height);
    context.globalAlpha = 0.8;
    context.fillStyle = '#ffffff';
    if (Math.abs(u) < 0.9) context.fillRect(Math.round(left + column * scale), Math.round(top + line * scale), Math.ceil(STRIP * scale), Math.max(1, Math.round(scale)));
    context.globalAlpha = 1;
  }
}

const GLOW_COLOR = '#fffbe8';
let scratch: CanvasRenderingContext2D | null = null;

/** Contour plein de l'image courante, dessiné dans un canvas réutilisé : l'éclat d'une évolution. */
function silhouette({ sheet, source }: PlacedSprite): HTMLCanvasElement {
  scratch ??= document.createElement('canvas').getContext('2d')!;
  const { canvas } = scratch;
  // Changer les dimensions efface aussi l'image précédente.
  canvas.width = source.width;
  canvas.height = source.height;
  scratch.drawImage(sheet.image, source.x, source.y, source.width, source.height, 0, 0, source.width, source.height);
  scratch.globalCompositeOperation = 'source-in';
  scratch.fillStyle = GLOW_COLOR;
  scratch.fillRect(0, 0, source.width, source.height);
  return canvas;
}

/** Étoiles scintillantes dorées autour des Pokémon shiny directement dans le ranch. */
function drawShinySparkles(context: CanvasRenderingContext2D, actor: Actor, sprite: PlacedSprite, time: number): void {
  const { box, sheet } = sprite;
  const vis = sheet.visibleArea;
  const rx = Math.max(12, (vis.width * (box.width / Math.max(1, sheet.frameWidth))) * 0.52);
  const ry = Math.max(12, (vis.height * (box.height / Math.max(1, sheet.frameHeight))) * 0.52);
  const cx = box.x + box.width / 2;
  const cy = box.y + (vis.y + vis.height * 0.45) * (box.height / Math.max(1, sheet.frameHeight));
  // Graine stable par créature pour désynchroniser le scintillement entre shiny.
  let seed = 0;
  for (let i = 0; i < actor.uid.length; i++) seed = (seed * 31 + actor.uid.charCodeAt(i)) | 0;

  context.save();
  for (let i = 0; i < 3; i++) {
    const cycle = (time * 1.15 + i * 0.37 + Math.abs(seed % 100) * 0.01) % 1;
    // Apparition brève en étoile 4 branches puis disparition douce.
    if (cycle > 0.65) continue;
    const t = cycle / 0.65;
    const pulse = Math.sin(t * Math.PI);
    const angle = (seed + i * 2.1 + Math.floor(time * 1.15 + i * 0.37) * 1.7) % (Math.PI * 2);
    const px = Math.round(cx + Math.cos(angle) * rx * (0.75 + 0.3 * pulse));
    const py = Math.round(cy + Math.sin(angle) * ry * 0.85 - t * 6);
    const arm = Math.max(2, Math.round(pulse * 5.5));
    const thin = Math.max(1, Math.round(arm * 0.34));
    context.globalAlpha = 0.95 * pulse;
    context.fillStyle = i % 2 === 0 ? '#ffe873' : '#fffdf0';
    context.fillRect(px - arm, py - Math.floor(thin / 2), arm * 2 + 1, thin);
    context.fillRect(px - Math.floor(thin / 2), py - arm, thin, arm * 2 + 1);
  }
  context.restore();
}

/** Écrit en clair le chemin du fichier manquant sur le damier magenta. */
export function drawMissingLabel(context: CanvasRenderingContext2D, path: string, box: Rect): void {
  const lines = path.split(/(?<=\/)/);
  const longest = Math.max(...lines.map((line) => line.length));
  // L'étiquette laisse toujours voir le damier autour d'elle.
  const size = Math.max(10, Math.floor(Math.min((box.width * 0.85) / (longest * 0.62), (box.height * 0.6) / (lines.length * 1.35))));
  context.save();
  context.font = `600 ${size}px ui-monospace, Menlo, Consolas, monospace`;
  context.textAlign = 'center';
  context.textBaseline = 'middle';
  const lineHeight = Math.round(size * 1.25);
  const width = Math.max(...lines.map((line) => context.measureText(line).width)) + size;
  const height = lineHeight * lines.length + size * 0.4;
  const centerX = box.x + box.width / 2;
  const top = box.y + (box.height - height) / 2;
  context.fillStyle = 'rgba(60, 0, 60, 0.88)';
  context.fillRect(Math.round(centerX - width / 2), Math.round(top), Math.round(width), Math.round(height));
  context.fillStyle = '#ffffff';
  lines.forEach((line, i) => context.fillText(line, centerX, top + size * 0.2 + lineHeight * (i + 0.5)));
  context.restore();
}
