import type { Glimmer } from '../world/glimmers';
import type { Terrain } from '../world/terrain';
import type { Camera } from './camera';

/** Un reflet s'étire vers nous, plus court que la hauteur de ce qu'il reflète, et la houle le fait trembler. */
const MIRROR = { squash: 0.62, light: 0.34, sway: 1.6 } as const;
/** Sa lueur, du cœur au bord ; puis ses pixels : le bord, le corps, le cœur. */
const HALO = ['255 226 120', '232 196 70', '190 160 40'] as const;
const SPARK = ['rgb(240 184 58 / 80%)', '#ffe780', '#fffdee'] as const;
/** En deçà de cet éclat, elle n'a plus que son cœur. */
const FAINT = 0.42;

/** De petites lumières dans la nuit, et leur reflet dans l'eau. */
export function drawGlimmers(context: CanvasRenderingContext2D, camera: Camera, terrain: Terrain, lights: readonly Glimmer[], time: number): void {
  context.globalCompositeOperation = 'lighter';
  for (const { x, y, z, glow, reach, phase } of lights) {
    if (glow <= 0.02) continue;
    const under = { x: x + Math.sin(time * 2.4 + phase * 4) * MIRROR.sway, y: y + z * MIRROR.squash };
    if (terrain.coverage('water', x, y) > 0.5 && terrain.coverage('water', under.x, under.y) > 0.5) {
      halo(context, camera, under, reach * 0.8, glow * MIRROR.light);
      // Une petite raie claire, coupée par une ride.
      const at = camera.toScreen({ x: Math.round(under.x), y: Math.round(under.y) });
      context.fillStyle = `rgb(255 248 170 / ${Math.round(glow * MIRROR.light * 160)}%)`;
      context.fillRect(Math.round(at.x - 1.5 * camera.zoom), Math.round(at.y), 3 * camera.zoom, camera.zoom);
      context.fillRect(Math.round(at.x - 0.5 * camera.zoom), Math.round(at.y + 2 * camera.zoom), 2 * camera.zoom, camera.zoom);
    }
    halo(context, camera, { x, y: y - z }, reach, glow);
  }
  context.globalCompositeOperation = 'source-over';
  for (const { x, y, z, glow } of lights) {
    if (glow <= 0.02) continue;
    const { x: left, y: top } = camera.toScreen({ x: Math.round(x), y: Math.round(y - z) });
    const dot = (color: string, dx: number, dy: number, width: number, height: number): void => {
      context.fillStyle = color;
      context.fillRect(Math.round(left + dx * camera.zoom), Math.round(top + dy * camera.zoom), width * camera.zoom, height * camera.zoom);
    };
    context.globalAlpha = Math.min(1, glow * 1.6);
    if (glow > FAINT) {
      dot(SPARK[0], -1, -2, 3, 5);
      dot(SPARK[0], -2, -1, 1, 3);
      dot(SPARK[0], 2, -1, 1, 3);
      dot(SPARK[1], -1, -1, 3, 3);
      dot(SPARK[2], 0, 0, 1, 1);
    } else {
      dot(SPARK[1], -1, 0, 3, 1);
      dot(SPARK[1], 0, -1, 1, 3);
    }
  }
  context.globalAlpha = 1;
}

function halo(context: CanvasRenderingContext2D, camera: Camera, center: { x: number; y: number }, reach: number, strength: number): void {
  const { x, y } = camera.toScreen(center);
  const radius = reach * camera.zoom;
  if (x < -radius || y < -radius || x > camera.width + radius || y > camera.height + radius) return;
  const glow = context.createRadialGradient(x, y, 0, x, y, radius);
  glow.addColorStop(0, `rgb(${HALO[0]} / ${Math.round(46 * strength)}%)`);
  glow.addColorStop(0.4, `rgb(${HALO[1]} / ${Math.round(20 * strength)}%)`);
  glow.addColorStop(1, `rgb(${HALO[2]} / 0%)`);
  context.fillStyle = glow;
  context.fillRect(x - radius, y - radius, radius * 2, radius * 2);
}
