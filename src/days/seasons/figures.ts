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

const TOES: Figure = [{ x: -0.8, y: 0.2 }, { x: -0.3, y: 0.74 }, { x: 0.3, y: 0.74 }, { x: 0.8, y: 0.2 }];
/** Une empreinte de patte : le coussinet, plus étroit en haut, et quatre doigts. */
export const PAW: Figure = [
  ...Array.from({ length: 14 }, (_, i) => {
    const { x, y } = polar(1, (i / 14) * TAU);
    return { x: x * (0.54 - 0.12 * y), y: y * 0.42 - 0.46 };
  }),
  ...TOES.flatMap((toe) => [0, 1, 2, 3].map((side) => ({ x: toe.x + Math.cos((side / 4) * TAU) * 0.16, y: toe.y + Math.sin((side / 4) * TAU) * 0.2 }))),
];
