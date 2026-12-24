import type { Print } from '../outing/trail';
import type { Camera } from './camera';

const COLOR = '#2a1a3e';
const OPACITY = 0.7;
/** Une patte vue de dessus : le coussinet, puis trois doigts devant. Avance, écart et rayon, en pixels. */
const PAW: readonly [number, number, number][] = [[-1, 0, 1.7], [2, -2.2, 0.8], [3, 0, 0.8], [2, 2.2, 0.8]];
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

/** Empreintes au sol, dessinées pixel par pixel sur la grille du décor. */
export function drawPrints(context: CanvasRenderingContext2D, camera: Camera, prints: readonly Print[]): void {
  const view = camera.visibleArea();
  const { zoom } = camera;
  context.fillStyle = COLOR;
  for (const { x, y, angle, opacity } of prints) {
    if (opacity <= 0 || x < view.x - HALF || y < view.y - HALF || x > view.x + view.width + HALF || y > view.y + view.height + HALF) continue;
    context.globalAlpha = OPACITY * opacity;
    const origin = camera.toScreen({ x: Math.round(x), y: Math.round(y) });
    const turn = ((Math.round((angle * TURNS) / (2 * Math.PI)) % TURNS) + TURNS) % TURNS;
    for (const [px, py] of SHAPES[turn]!) context.fillRect(origin.x + px * zoom, origin.y + py * zoom, zoom, zoom);
  }
  context.globalAlpha = 1;
}
