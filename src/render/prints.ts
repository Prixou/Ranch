import type { Print } from '../outing/trail';
import type { Terrain } from '../world/terrain';
import type { Point } from '../core/types';
import type { Lair, Track } from '../world/world';
import type { Camera } from './camera';

const COLOR = '#2a1a3e';
const OPACITY = 0.78;
/** Le bourrelet clair autour de chaque patte : elle se lit sur l'herbe sombre comme sur la neige. */
const RIM = '#fff6d8';
/** Une patte vue de dessus : le coussinet, puis trois doigts devant. Avance, écart et rayon, en pixels. */
const PAW: readonly [number, number, number][] = [[-1.4, 0, 2.5], [2.6, -3, 1.1], [4.2, 0, 1.2], [2.6, 3, 1.1]];
/** Secondes que met le vent à effacer une trace. */
const TRACK_FADE = 4;
const TURNS = 16;
const HALF = 7;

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
    const turn = ((Math.round((angle * TURNS) / (2 * Math.PI)) % TURNS) + TURNS) % TURNS;
    context.fillStyle = RIM;
    context.globalAlpha = OPACITY * opacity * 0.6;
    for (const [px, py] of SHAPES[turn]!) context.fillRect(origin.x + px * zoom, origin.y + (py + 1) * zoom, zoom, zoom);
    context.fillStyle = COLOR;
    context.globalAlpha = OPACITY * opacity;
    for (const [px, py] of SHAPES[turn]!) context.fillRect(origin.x + px * zoom, origin.y + py * zoom, zoom, zoom);
  }
  context.globalAlpha = 1;
}

/** La zone où il se cache : un cercle tracé à la craie, qui respire doucement. */
export function drawLair(context: CanvasRenderingContext2D, camera: Camera, { x, y, radius, age }: Lair): void {
  const { zoom } = camera;
  const grown = radius * (1 + Math.sin(age * 2.6) * 0.015) * Math.min(1, 0.4 + age * 1.6);
  const at = camera.toScreen({ x, y });
  const step = Math.max(1, zoom);
  context.fillStyle = '#ffe873';
  context.globalAlpha = 0.09;
  context.beginPath();
  context.ellipse(at.x, at.y, grown * zoom, grown * 0.8 * zoom, 0, 0, Math.PI * 2);
  context.fill();
  const dots = Math.round(grown * 2.2);
  for (let i = 0; i < dots; i++) {
    // Un trait, un blanc : la craie tourne lentement.
    if (Math.floor(i / 7 + age * 0.8) % 2) continue;
    const angle = (i / dots) * Math.PI * 2;
    const [px, py] = [Math.round(x + Math.cos(angle) * grown), Math.round(y + Math.sin(angle) * grown * 0.8)];
    const dot = camera.toScreen({ x: px, y: py });
    context.fillStyle = '#3b2742';
    context.globalAlpha = 0.34;
    context.fillRect(dot.x, dot.y + step, step * 3, step * 2);
    context.fillStyle = '#fff6d8';
    context.globalAlpha = 0.92;
    context.fillRect(dot.x, dot.y, step * 3, step * 2);
  }
  context.globalAlpha = 1;
}

/** Une flèche au bord de l'écran, vers la suite de la piste. */
export function drawGuide(context: CanvasRenderingContext2D, camera: Camera, to: Point, time: number): void {
  const view = camera.visibleArea();
  const { zoom } = camera;
  const middle = { x: view.x + view.width / 2, y: view.y + view.height / 2 };
  const [dx, dy] = [to.x - middle.x, to.y - middle.y];
  const reach = Math.min((view.width / 2 - 20) / Math.max(1, Math.abs(dx)), (view.height / 2 - 46) / Math.max(1, Math.abs(dy)));
  const angle = Math.atan2(dy, dx);
  const push = Math.sin(time * 7) * 3;
  const tip = { x: middle.x + dx * reach + Math.cos(angle) * push, y: middle.y + dy * reach + Math.sin(angle) * push };
  const [cos, sin] = [Math.cos(angle), Math.sin(angle)];
  // Une pointe pleine et sa queue, au trait sombre, sur la grille du décor.
  const isIn = (px: number, py: number, grow: number): boolean => {
    const [u, v] = [px * cos + py * sin, Math.abs(py * cos - px * sin)];
    return (u <= 9 + grow && u >= -1 - grow && v <= (9 - u) * 0.95 + grow * 1.4) || (u < 0 && u >= -9 - grow && v <= 3.4 + grow);
  };
  for (const [color, grow] of [['#3b2742', 1.6], ['#ffe873', 0]] as const) {
    context.fillStyle = color;
    for (let py = -13; py <= 13; py++) for (let px = -13; px <= 13; px++) {
      if (!isIn(px, py, grow)) continue;
      const at = camera.toScreen({ x: Math.round(tip.x) + px, y: Math.round(tip.y) + py });
      context.fillStyle = grow === 0 && isIn(px, py + 2, 0) ? '#f7b53c' : grow === 0 ? '#fff3b0' : color;
      context.fillRect(at.x, at.y, zoom, zoom);
    }
  }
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
