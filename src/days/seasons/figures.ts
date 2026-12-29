import { distance, lerp, TAU } from '../../core/math';
import type { Point } from '../../core/types';

/** Un dessin fait de lucioles : ses points, entre -1 et 1, y vers le haut. */
export type Figure = readonly Point[];

/** Chaque dessin a autant de points qu'il y a de lucioles. */
export const COUNT = 30;

const polar = (r: number, angle: number): Point => ({ x: Math.cos(angle) * r, y: Math.sin(angle) * r });

/** Des points à égale distance le long d'un contour, parcouru de 0 à 1. */
function along(contour: (t: number) => Point): Figure {
  const fine = Array.from({ length: 721 }, (_, i) => contour(i / 720));
  const lengths = [0];
  for (let i = 1; i < fine.length; i++) lengths.push(lengths[i - 1]! + distance(fine[i - 1]!, fine[i]!));
  return Array.from({ length: COUNT }, (_, i) => fine[lengths.findIndex((length) => length >= (i / COUNT) * lengths.at(-1)!)]!);
}

/** Il part de sa pointe et tourne par la gauche ; le creux du haut est à mi-chemin. */
export const HEART = along((t) => {
  const a = Math.PI + t * TAU;
  return { x: Math.sin(a) ** 3, y: (13 * Math.cos(a) - 5 * Math.cos(2 * a) - 2 * Math.cos(3 * a) - Math.cos(4 * a) + 2.5) / 16 };
});

const TIPS = Array.from({ length: 10 }, (_, i) => polar(i % 2 === 0 ? 1.06 : 0.46, TAU / 4 + (i / 10) * TAU));
/** Cinq branches : trois points par côté. */
export const STAR: Figure = TIPS.flatMap((tip, i) => {
  const next = TIPS[(i + 1) % TIPS.length]!;
  return [0, 1, 2].map((step) => ({ x: lerp(tip.x, next.x, step / 3), y: lerp(tip.y, next.y, step / 3) }));
});

/** Une Poké Ball : son contour, sa ceinture, son bouton. */
export const BALL: Figure = [...Array.from({ length: 18 }, (_, i) => polar(0.96, (i / 18) * TAU)), ...[-0.76, -0.56, -0.36, 0.36, 0.56, 0.76].map((x) => ({ x, y: 0 })), ...Array.from({ length: 6 }, (_, i) => polar(0.18, (i / 6) * TAU))];
