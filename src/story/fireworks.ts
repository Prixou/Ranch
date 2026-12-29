import { distance, lerp, randomBetween, TAU } from '../core/math';
import type { Point } from '../core/types';
import type { Glimmer, Tone } from '../world/glimmers';
import type { Acting, Action } from './acting';

/** Les couleurs des fusées ; la traînée est toujours dorée. */
const TONES = {
  gold: { halo: ['255 214 120', '240 170 60', '200 110 30'], spark: ['#fffbe0', '#ffd45e', '#d98a2e'] },
  rose: { halo: ['255 170 190', '240 90 130', '190 40 90'], spark: ['#fff0f4', '#ff86a8', '#c93f6d'] },
  sky: { halo: ['170 220 255', '80 150 240', '40 80 200'], spark: ['#f0faff', '#7cc6ff', '#3f74cc'] },
  leaf: { halo: ['200 255 170', '100 210 110', '40 140 70'], spark: ['#f6ffe8', '#9be86a', '#4c9a48'] },
} as const satisfies Record<string, Tone>;
export type Color = keyof typeof TONES;
export type Bloom = 'flower' | 'ring' | 'heart';

/** La fusée monte, s'ouvre, puis ses braises retombent : durées en secondes. Un cœur reste un peu plus longtemps. */
const CLIMB = 0.75;
const LIFE: Record<Bloom, number> = { flower: 1.9, ring: 1.9, heart: 3 };
/** Chaque braise laisse derrière elle deux points plus pâles, en retard d'autant de secondes. */
const TAIL = [0, 0.05, 0.1] as const;
const SAG = 26;

/** Le tour d'un cœur, en points aussi loin les uns des autres. */
const HEART: readonly Point[] = (() => {
  const count = 40;
  const curve = Array.from({ length: 721 }, (_, i): Point => {
    const a = (i / 720) * TAU;
    return { x: Math.sin(a) ** 3, y: -(13 * Math.cos(a) - 5 * Math.cos(2 * a) - 2 * Math.cos(3 * a) - Math.cos(4 * a)) / 16 };
  });
  const lengths = curve.map((_, i) => (i === 0 ? 0 : distance(curve[i]!, curve[i - 1]!)));
  const step = lengths.reduce((sum, one) => sum + one, 0) / count;
  let walked = step;
  return curve.filter((_, i) => {
    walked += lengths[i]!;
    if (walked < step || i === curve.length - 1) return false;
    walked -= step;
    return true;
  });
})();

/** Où vont les braises, pour un rayon de 1 ; un cœur reste droit, le reste s'ouvre comme il veut. */
function petals(bloom: Bloom): readonly Point[] {
  if (bloom === 'heart') return HEART;
  const rings = bloom === 'ring' ? [[22, 1], [10, 0.45]] : [[18, 1], [14, 0.68], [8, 0.34]];
  const spin = randomBetween(0, 1);
  return rings.flatMap(([count, reach], k) =>
    Array.from({ length: count! }, (_, i) => {
      const a = ((i + spin + (k % 2) / 2) / count!) * TAU;
      const far = reach! * (bloom === 'flower' ? randomBetween(0.86, 1.08) : 1);
      return { x: Math.cos(a) * far, y: Math.sin(a) * far };
    }),
  );
}

/** Une fusée part du sol, s'ouvre au-dessus de ce point, à la hauteur `z`, puis retombe en étincelles. */
export function* firework(acting: Acting, from: Point, sky: Point & { z: number }, color: Color, bloom: Bloom = 'flower', radius = 46): Action {
  const life = LIFE[bloom];
  const { glimmers } = acting.world;
  const light = (tone: Tone, reach = 0): Glimmer => ({ ...sky, glow: 0, reach, phase: 0, tone });
  const own = (lights: Glimmer[]): Glimmer[] => ((glimmers.scene = [...glimmers.scene, ...lights]), lights);
  const lose = (lights: Glimmer[]): void => void (glimmers.scene = glimmers.scene.filter((one) => !lights.includes(one)));

  // Elle grimpe en zigzaguant un peu, de moins en moins vite.
  const rocket = own(Array.from({ length: 6 }, () => light(TONES.gold)));
  acting.world.playSound('pickup', 0.7, 0.25);
  for (let time = 0; time < CLIMB; time += acting.dt) {
    for (const [i, spark] of rocket.entries()) {
      const t = Math.max(0, time / CLIMB - i * 0.045);
      const rise = 1 - (1 - t) ** 2;
      Object.assign(spark, { x: lerp(from.x, sky.x, t) + Math.sin(t * 13) * 1.6, y: lerp(from.y, sky.y, rise), z: sky.z * rise, glow: t > 0 ? 0.95 - i * 0.15 : 0 });
    }
    yield;
  }
  lose(rocket);

  // Elle s'ouvre, et éclaire toute la cour.
  acting.world.playSound('firework', randomBetween(0.9, 1.15), 0.55);
  const tone = TONES[color];
  const flash = own([light(tone, radius * 3)]);
  const goals = petals(bloom);
  const embers = own(goals.flatMap(() => TAIL.map(() => light(tone))));
  const phases = goals.map(() => Math.random() * TAU);
  for (let time = 0; time < life; time += acting.dt) {
    flash[0]!.glow = Math.max(0, 1 - time / 0.9) ** 1.6;
    for (const [i, goal] of goals.entries()) {
      for (const [k, late] of TAIL.entries()) {
        const t = Math.max(0, time - late);
        const [far, fall] = [radius * (1 - Math.exp(-t * 4.2)), SAG * (t / life) ** 2];
        // À la fin, elles scintillent, puis s'éteignent une à une.
        const fade = Math.min(1, Math.max(0, (life - 0.25 * (i % 3) - time) / 0.7));
        const flicker = time < life - 1 ? 1 : 0.62 + 0.38 * Math.sin(time * 26 + phases[i]!);
        Object.assign(embers[i * TAIL.length + k]!, { x: sky.x + goal.x * far, z: sky.z - goal.y * far - fall, glow: fade * flicker * [1, 0.5, 0.3][k]! });
      }
    }
    yield;
  }
  lose([...flash, ...embers]);
}
