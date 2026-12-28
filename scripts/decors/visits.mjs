// Ce que posent ou oublient les gens de passage au ranch, et ce qui cause les petits soucis des Pokémon.
import { valueNoise } from './kit.mjs';
import { ramp } from './art.mjs';
import { BLUE, CREAM, GOLD, IRON, RED, flip } from './gifts.mjs';
import { ball, box, cone, egg, join, stick, torus } from './solid.mjs';

const LEATHER = ramp('#3c1c18 #6b3324 #984f2e #bd7040 #da955a #f0bd82 #ffe2b4');
const PINE = ramp('#5b3326 #96592f #c4853f #e0aa5a #f0c778 #fbdf9d #fff3cc');
const TIN = ramp('#2b2f4a #4a5678 #7588a6 #9fb3c8 #c6d6e2 #e6f0f5 #ffffff');

/** Les affaires d'un Pokémon en pension : une petite valise de toile aux coins de cuir, sa couverture roulée dessus. Elle se porte à la main. */
const bagParts = () => [
  { form: box([0, 5.2, 0], [8, 4.8, 3.4], 1.5), colors: BLUE, base: 2.6, paint: (x, y, z) => (Math.abs(y - 6.6) < 0.5 ? -1.6 : valueNoise(x / 2.4, y / 2.4, 5) * 0.6 - 0.2) },
  { form: flip(join(ball([7.4, 1.3, 2.6], 1.7), ball([7.4, 9.2, 2.6], 1.7))), colors: LEATHER, base: 2.9, seam: 0.7 },
  { form: stick([-7, 12.3, 0], [7, 12.3, 0], 3), colors: RED, base: 2.8, seam: 1, paint: (x, y, z, n) => (Math.abs(n[0]) > 0.7 ? { colors: CREAM, by: Math.hypot(y - 12.3, z) < 1.4 ? -1.4 : 0.6 } : Math.floor((x + 40.5) / 3) % 2 ? { colors: CREAM, by: 0.4 } : 0) },
  { form: flip(join(box([4, 5.2, 0], [0.9, 5.4, 3.9], 0.5), box([4, 12.3, 0], [0.9, 3.5, 3.5], 1.6))), colors: LEATHER, base: 2.6, seam: 0.8, paint: (x, y, z, n) => (n[2] > 0.5 && Math.abs(y - 6.6) < 1 ? { colors: GOLD, by: 1 } : 0) },
];

/** Un petit seau de fer retourné, à porter sur la tête : l'anse est rabattue devant. */
const pailParts = () => [
  { form: cone([0, 0, 0], 15, 9.6, 7), colors: TIN, base: 2.2, paint: (x, y, z, n) => { const turn = Math.atan2(z, x); return n[1] > 0.7 ? (Math.hypot(x, z) > 5.2 ? 0.9 : -0.5 - (z > 1 ? 0.5 : 0)) : 0.9 * Math.cos((turn - 2) * 3) + (Math.hypot(x - 3.4, y - 7) < 2.2 ? -1 : 0) + (Math.abs(y - 9.4) < 0.6 ? -1.2 : 0); } },
  { form: torus([0, 0.9, 0], 9.5, 1.1), colors: TIN, base: 2.9, seam: 1 },
  { form: flip(egg([9.6, 2.8, 1.4], [1.6, 2, 1.6])), colors: IRON, base: 2.4, seam: 0.8 },
  { form: join(...Array.from({ length: 10 }, (_, i) => { const at = (k) => { const a = (k / 10) * Math.PI; return [-Math.cos(a) * 10.4, 2.6 + Math.sin(a) * 10.4, 1.4 + Math.sin(a) * 7.4]; }; return stick(at(i), at(i + 1), 0.8); })), colors: IRON, base: 2.8, seam: 0.8, paint: (x) => (Math.abs(x) < 2.6 ? { colors: PINE, by: 0.4 } : 0) },
];

export const VISITS = [
  { id: 'guest_bag', parts: bagParts, view: { plunge: 0.6, punch: 0.6 } },
  { id: 'worry_pail', parts: pailParts, view: { plunge: 0.6, punch: 0.6 } },
];
