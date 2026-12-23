import { BEHAVIOURS } from '../ai/brain';
import type { SpriteBank } from '../assets/bank';
import { createCanvas } from '../assets/pixels';
import type { Point, Rect } from '../core/types';
import type { Actor } from '../world/actor';
import type { Terrain } from '../world/terrain';
import type { World } from '../world/world';
import { placeActor, type PlacedSprite } from './actorSprite';
import type { Camera } from './camera';

const BOX_COLOR = '#35e4ff';
const ANCHOR_COLOR = '#ff2d2d';
const HITBOX_COLOR = '#ffe04a';
const COLLIDER_COLOR = '#ff9d3c';
/** Pas d'échantillonnage du calque des zones interdites, en pixels du monde. */
const ZONE_STEP = 4;

/** Ce que l'inspecteur demande d'afficher par-dessus le ranch. */
export interface InspectorView {
  /** Espèce en cours de réglage : l'étiquette de ses créatures est mise en avant. */
  speciesId: string | null;
  showZones: boolean;
}

/** Repères de calibrage : cadre de la frame, point d'ancrage, hitbox et fichier affiché. */
export class DebugOverlay {
  private zones: { terrain: Terrain; image: HTMLCanvasElement } | null = null;

  draw(context: CanvasRenderingContext2D, camera: Camera, world: World, bank: SpriteBank, view: InspectorView): void {
    const line = Math.max(1, Math.round(camera.zoom / 2));
    context.save();
    if (view.showZones) this.drawZones(context, camera, world, line);

    for (const actor of [...world.actors].sort((a, b) => a.y - b.y)) {
      const sprite = placeActor(actor, bank, camera);
      drawGuides(context, camera, actor, sprite, line);

      const file = sprite.sheet.path.split('/').slice(2).join('/') || sprite.sheet.path;
      const details = [
        sprite.sheet.isMissing ? `${file} introuvable` : sprite.fallback ? `${file} (repli : ${actor.pose})` : file,
        sprite.sheet.frameCount > 1 ? `${sprite.frame + 1}/${sprite.sheet.frameCount}` : null,
        BEHAVIOURS[actor.mind.state].label,
      ];
      drawLabel(context, details.filter(Boolean).join(' · '), { x: sprite.box.x + sprite.box.width / 2, y: sprite.box.y }, camera, actor.species.id === view.speciesId);
    }
    context.restore();
  }

  private drawZones(context: CanvasRenderingContext2D, camera: Camera, world: World, line: number): void {
    const { terrain } = world;
    if (this.zones?.terrain !== terrain) this.zones = { terrain, image: paintZones(terrain) };
    context.globalAlpha = 0.34;
    context.drawImage(this.zones.image, camera.originX, camera.originY, terrain.width * camera.zoom, terrain.height * camera.zoom);
    context.globalAlpha = 1;
    for (const { def, x, y } of world.decor) {
      if (def.collider) {
        const corner = camera.toScreen({ x: x - def.collider.width / 2, y: y - def.collider.height });
        strokeBox(context, { ...corner, width: def.collider.width * camera.zoom, height: def.collider.height * camera.zoom }, COLLIDER_COLOR, line);
      }
      drawAnchor(context, camera.toScreen({ x, y }), line);
    }
  }
}

/** Cadre de la frame, cercle de hitbox et point d'ancrage des pieds d'une créature. */
export function drawGuides(context: CanvasRenderingContext2D, camera: Camera, actor: Actor, sprite: PlacedSprite, line: number): void {
  strokeBox(context, sprite.box, BOX_COLOR, line);
  const radius = actor.species.hitboxRadius;
  const center = camera.toScreen({ x: actor.x, y: actor.y - actor.z - radius });
  context.strokeStyle = HITBOX_COLOR;
  context.lineWidth = line;
  context.beginPath();
  context.arc(center.x, center.y, radius * camera.zoom, 0, Math.PI * 2);
  context.stroke();
  drawAnchor(context, camera.toScreen(actor), line);
}

function paintZones(terrain: Terrain): HTMLCanvasElement {
  const [canvas, context] = createCanvas(terrain.width / ZONE_STEP, terrain.height / ZONE_STEP);
  context.fillStyle = '#ff3355';
  for (let y = 0; y < canvas.height; y++) {
    for (let x = 0; x < canvas.width; x++) {
      if (!terrain.isWalkable((x + 0.5) * ZONE_STEP, (y + 0.5) * ZONE_STEP)) context.fillRect(x, y, 1, 1);
    }
  }
  return canvas;
}

function strokeBox(context: CanvasRenderingContext2D, box: Rect, color: string, line: number): void {
  context.strokeStyle = color;
  context.lineWidth = line;
  context.strokeRect(Math.round(box.x) + line / 2, Math.round(box.y) + line / 2, Math.round(box.width) - line, Math.round(box.height) - line);
}

/** Point rouge : l'endroit exact où les pieds touchent le sol. */
function drawAnchor(context: CanvasRenderingContext2D, { x, y }: Point, line: number): void {
  context.fillStyle = '#ffffff';
  context.beginPath();
  context.arc(x, y, line * 2.4, 0, Math.PI * 2);
  context.fill();
  context.fillStyle = ANCHOR_COLOR;
  context.beginPath();
  context.arc(x, y, line * 1.7, 0, Math.PI * 2);
  context.fill();
}

function drawLabel(context: CanvasRenderingContext2D, text: string, at: Point, camera: Camera, isFocused: boolean): void {
  const size = Math.max(11, Math.round(5.5 * camera.zoom));
  context.font = `600 ${size}px ui-monospace, Menlo, Consolas, monospace`;
  context.textAlign = 'center';
  context.textBaseline = 'middle';
  const width = context.measureText(text).width + size;
  const height = Math.round(size * 1.5);
  const y = Math.round(at.y - height - camera.zoom);
  context.fillStyle = isFocused ? '#35336a' : 'rgba(24, 18, 38, 0.8)';
  context.fillRect(Math.round(at.x - width / 2), y, Math.round(width), height);
  context.fillStyle = isFocused ? '#f7c456' : '#ffffff';
  context.fillText(text, at.x, y + height / 2 + 1);
}
