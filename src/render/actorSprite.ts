import type { SpriteBank } from '../assets/bank';
import type { SpriteSheet } from '../assets/sheet';
import type { Point, Rect } from '../core/types';
import type { Actor } from '../world/actor';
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
}

export function placeActor(actor: Actor, bank: SpriteBank, camera: Camera): PlacedSprite {
  const { species } = actor;
  const { sheet, motion, fallback } = bank.animation(species, actor.pose, actor.record.variant);
  const frame = sheet.frameAt(actor.poseTime);
  const source = sheet.frameRect(frame, actor.direction);
  const deformation = proceduralDeformation(motion, actor);
  const scale = species.scale * camera.zoom;
  const width = Math.max(1, Math.round(source.width * scale));
  const height = Math.max(1, Math.round(source.height * scale));
  const ground = camera.toScreen({ x: actor.x, y: actor.y - actor.z - deformation.lift });
  const foot = { x: Math.round(ground.x), y: Math.round(ground.y) };
  return {
    sheet,
    fallback,
    frame,
    source,
    foot,
    // Ancrage en bas au centre ; offsetY rattrape les lignes transparentes sous les pieds.
    box: { x: foot.x - Math.round(width / 2), y: foot.y - height + Math.round(species.offsetY * scale), width, height },
    // En grid_4dir chaque direction a sa ligne ; les autres modes se retournent.
    flip: sheet.mode !== 'grid_4dir' && !sheet.isMissing && (actor.facing === 1) !== (species.facing === 'right'),
    deformation,
  };
}

export function drawActor(context: CanvasRenderingContext2D, actor: Actor, sprite: PlacedSprite): void {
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
  if (deformation.lean !== 0) context.rotate(deformation.lean * actor.facing);
  context.scale(flip ? -scaleX : scaleX, scaleY);
  context.drawImage(sheet.image, source.x, source.y, source.width, source.height, box.x - foot.x, box.y - foot.y, box.width, box.height);
  context.restore();

  if (sheet.isMissing) drawMissingLabel(context, sheet.path, box);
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
