import type { Print } from '../outing/trail';
import type { Terrain } from '../world/terrain';
import type { Track } from '../world/world';
import type { Camera } from './camera';

const COLOR = '#2a1a3e';
const OPACITY = 0.7;
/** Une patte vue de dessus : le coussinet, puis trois doigts devant. Avance, écart et rayon, en pixels. */
const PAW: readonly [number, number, number][] = [[-1, 0, 1.7], [2, -2.2, 0.8], [3, 0, 0.8], [2, 2.2, 0.8]];
/** Secondes que met le vent à effacer une trace. */
const TRACK_FADE = 4;
const TURNS = 16;
const HALF = 5;

/** Pixels d'une patte tournée vers chaque direction, calculés une fois. */
const SHAPES: readonly [number, number][][] = Array.from({ length: TURNS }, (_, turn) => {
  const angle = (turn * 2 * Math.PI) / TURNS;
  const [cos, sin] = [Math.cos(angle), Math.sin(angle)];
  const pixels: [number, number][] = [];
  for (let y = -HALF; y <= HALF; y++) {
    for (let x = -HALF; x <= HALF; x++) {
      const [ahead, aside] = [x * cos + y * sin, y * cos - x * sin];
      if (PAW.some(([a, b, radius]) => Math.hypot(ahead - a, aside - b) <= radius)) pixels.push([x, y]);
    }
  }
  return pixels;
});

/** Empreintes au sol, dessinées pixel par pixel sur la grille du décor. Dans l'eau, un rond d'écume les remplace. */
export function drawPrints(context: CanvasRenderingContext2D, camera: Camera, prints: readonly Print[], terrain: Terrain): void {
  const view = camera.visibleArea();
  const { zoom } = camera;
  for (const { x, y, angle, opacity } of prints) {
    if (opacity <= 0 || x < view.x - HALF || y < view.y - HALF || x > view.x + view.width + HALF || y > view.y + view.height + HALF) continue;
    context.globalAlpha = OPACITY * opacity;
    const origin = camera.toScreen({ x: Math.round(x), y: Math.round(y) });
    if (terrain.depthAt(x, y) > 0) {
      context.fillStyle = '#ffffff';
      for (const [dx, dy, width] of [[-2, -2, 5], [-4, -1, 2], [3, -1, 2], [-4, 0, 1], [4, 0, 1], [-3, 1, 2], [2, 1, 2]] as const) context.fillRect(origin.x + dx * zoom, origin.y + dy * zoom, width * zoom, zoom);
      continue;
    }
    context.fillStyle = COLOR;
    const turn = ((Math.round((angle * TURNS) / (2 * Math.PI)) % TURNS) + TURNS) % TURNS;
    for (const [px, py] of SHAPES[turn]!) context.fillRect(origin.x + px * zoom, origin.y + py * zoom, zoom, zoom);
  }
  context.globalAlpha = 1;
}

/** Petits creux laissés dans le sable par ceux qui passent : une ombre, et le bourrelet clair qu'elle soulève. */
export function drawTracks(context: CanvasRenderingContext2D, camera: Camera, tracks: readonly Track[], time: number): void {
  const view = camera.visibleArea();
  const { zoom } = camera;
  for (const { x, y, fadesAt } of tracks) {
    const opacity = Math.min(1, (fadesAt - time) / TRACK_FADE);
    if (opacity <= 0 || x < view.x - 3 || y < view.y - 3 || x > view.x + view.width + 3 || y > view.y + view.height + 3) continue;
    const at = camera.toScreen({ x: Math.round(x), y: Math.round(y) });
    context.fillStyle = '#7a5236';
    context.globalAlpha = opacity * 0.34;
    context.fillRect(at.x - zoom, at.y, zoom * 3, zoom);
    context.fillRect(at.x, at.y - zoom, zoom * 2, zoom);
    context.fillStyle = '#fff8e0';
    context.globalAlpha = opacity * 0.55;
    context.fillRect(at.x - zoom, at.y + zoom, zoom * 3, zoom);
  }
  context.globalAlpha = 1;
}
