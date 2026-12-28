import type { SpriteBank } from '../assets/bank';
import type { SpriteSheet } from '../assets/sheet';
import { seededRandom, TAU } from '../core/math';
import type { ParticleDef, Rect } from '../core/types';
import type { SkyLayer } from '../world/sky';
import type { Camera } from './camera';

/** Surface, en pixels du monde, à laquelle se rapporte le nombre de particules des fichiers JSON. */
const REFERENCE_AREA = 640 * 400;
/** Plafond par couche : même un ranch entier photographié d'un coup reste léger. */
const MAX_PARTICLES = 900;
/** Débord autour de la vue, pour que rien n'apparaisse ou ne disparaisse à l'écran. */
const OVERSCAN = 24;
const SPLASH_LIFE = 0.36;
const SPLASHES_PER_DROP = 0.35;

const random = seededRandom(2026);
/** Traits propres à chaque particule : place de départ, allure et rythme. */
const SEEDS = Array.from({ length: MAX_PARTICLES }, () => ({ x: random(), y: random(), pace: 0.75 + random() * 0.5, phase: random() * TAU }));

/**
 * Pluie, neige, feuilles et lucioles. Aucune particule n'est mémorisée : sa position se déduit de l'heure et
 * reboucle sur la vue, si bien qu'elle reste accrochée au ranch quand la caméra bouge.
 */
export function drawParticles(context: CanvasRenderingContext2D, camera: Camera, bank: SpriteBank, time: number, layers: readonly SkyLayer[], glows: boolean, isHidden?: (x: number, y: number) => boolean): void {
  for (const { particles, strength } of layers) {
    if (particles.glows !== glows) continue;
    const sheet = bank.item(particles);
    if (sheet.isMissing) continue;
    const { fall, drift, sway } = particles;
    const field = fieldOf(camera, sheet.frameWidth * particles.scale);
    context.globalAlpha = particles.opacity * strength;
    for (const [i, seed] of crowd(particles.count, field, strength)) {
      const x = field.x + wrap(seed.x * field.width + drift * seed.pace * time + Math.sin(time * seed.pace * 1.6 + seed.phase) * sway - field.x, field.width);
      const y = field.y + wrap(seed.y * field.height + fall * seed.pace * time + Math.cos(time * seed.pace * 1.1 + seed.phase) * sway * 0.4 - field.y, field.height);
      if (isHidden?.(x, y)) continue;
      stamp(context, camera, sheet, particles.scale, particles.sprite.fps > 0 ? sheet.frameAt(time * seed.pace + seed.phase) : i % sheet.frameCount, x, y);
    }
  }
  context.globalAlpha = 1;
}

/** Impacts de la pluie, à même le sol. */
export function drawSplashes(context: CanvasRenderingContext2D, camera: Camera, bank: SpriteBank, time: number, layers: readonly SkyLayer[]): void {
  for (const { particles, strength } of layers) {
    const { splash } = particles;
    const sheet = splash && bank.item(splash);
    if (!splash || !sheet || sheet.isMissing) continue;
    const field = fieldOf(camera, sheet.frameWidth);
    context.globalAlpha = strength;
    for (const [, seed] of crowd(particles.count * SPLASHES_PER_DROP, field, strength)) {
      const age = time / SPLASH_LIFE + seed.phase;
      const round = Math.floor(age);
      // À chaque impact, un nouvel endroit.
      const x = field.x + wrap((seed.x + round * 0.618) * field.width - field.x, field.width);
      const y = field.y + wrap((seed.y + round * 0.414) * field.height - field.y, field.height);
      stamp(context, camera, sheet, splash.scale, Math.floor((age - round) * sheet.frameCount), x, y);
    }
  }
  context.globalAlpha = 1;
}

/** Surface du sol, en pixels du monde, pour chaque nappe d'une brume qui ne se lève jamais. */
const PATCH_AREA = 21000;
/** Ce qu'il faut à une nappe pour s'épaissir en entrant dans son coin, ou s'effacer en le quittant. */
const PATCH_FADE = 90;

/** Brume qui traîne toujours au même endroit : ses nappes dérivent et s'estompent au bord. */
export function drawMist(context: CanvasRenderingContext2D, camera: Camera, bank: SpriteBank, time: number, particles: ParticleDef, zones: readonly Rect[]): void {
  const sheet = zones.length > 0 ? bank.item(particles) : null;
  if (!sheet || sheet.isMissing) return;
  const view = camera.visibleArea();
  const [halfWidth, halfHeight] = [(sheet.frameWidth * particles.scale) / 2, (sheet.frameHeight * particles.scale) / 2];
  for (const zone of zones) {
    const count = Math.min(MAX_PARTICLES, Math.round((zone.width * zone.height) / PATCH_AREA));
    for (let i = 0; i < count; i++) {
      const seed = SEEDS[i]!;
      const x = zone.x + wrap(seed.x * zone.width + particles.drift * seed.pace * time, zone.width);
      const y = zone.y + ((i + seed.y) / count) * zone.height + Math.sin(time * 0.2 + seed.phase) * 10;
      if (x + halfWidth < view.x || x - halfWidth > view.x + view.width || y + halfHeight < view.y || y - halfHeight > view.y + view.height) continue;
      const inside = Math.min(x - zone.x, zone.x + zone.width - x, y - zone.y, zone.y + zone.height - y);
      const alpha = Math.min(1, Math.max(0, inside / PATCH_FADE)) * (0.78 + Math.sin(time * 0.3 + seed.phase) * 0.22);
      if (alpha <= 0.02) continue;
      context.globalAlpha = alpha;
      stamp(context, camera, sheet, particles.scale, 0, x, y);
    }
  }
  context.globalAlpha = 1;
}

function fieldOf(camera: Camera, size: number): { x: number; y: number; width: number; height: number } {
  const { x, y, width, height } = camera.visibleArea();
  const margin = OVERSCAN + size;
  return { x: x - margin, y: y - margin, width: width + margin * 2, height: height + margin * 2 };
}

function* crowd(count: number, { width, height }: { width: number; height: number }, strength: number): Generator<[number, (typeof SEEDS)[number]]> {
  const total = Math.min(MAX_PARTICLES, Math.round(((count * width * height) / REFERENCE_AREA) * Math.sqrt(strength)));
  for (let i = 0; i < total; i++) yield [i, SEEDS[i]!];
}

function stamp(context: CanvasRenderingContext2D, camera: Camera, sheet: SpriteSheet, scale: number, frame: number, x: number, y: number): void {
  const source = sheet.frameRect(frame, 'down');
  const width = Math.round(source.width * scale * camera.zoom);
  const height = Math.round(source.height * scale * camera.zoom);
  const at = camera.toScreen({ x: Math.round(x), y: Math.round(y) });
  context.drawImage(sheet.image, source.x, source.y, source.width, source.height, Math.round(at.x - width / 2), Math.round(at.y - height / 2), width, height);
}

const wrap = (value: number, size: number): number => ((value % size) + size) % size;
