// Les autos tamponneuses, sculptées en volume : boudin de caoutchouc, coque laquée, pare-brise, siège capitonné et perche à fanion.
import { Raster, sheet, TAU } from './kit.mjs';
import { ramp } from './art.mjs';
import { VIOLET } from './garden.mjs';
import { BLUE, CREAM, GOLD, GREEN, IRON, OAK, RED } from './gifts.mjs';
import { ball, both, box, carve, cut, egg, join, stick } from './solid.mjs';

const ORANGE = ramp('#5e2414 #a3441a #d86a1e #f58b2c #ffb04e #ffd488 #fff0c4');
const RUBBER = ramp('#14101f #26213a #3a3454 #544d72 #7a739a #a9a4c2 #dcd9ea');
const GLASS = ramp('#2f5a96 #4a86c8 #78b2e8 #a4d2f8 #c8e6fd #e6f5ff #ffffff');
const COATS = [RED, BLUE, GREEN, VIOLET, ORANGE, GOLD];
/** Taille d'une case, où se pose le milieu de l'auto, et nombre de caps. */
const CELL = { width: 64, height: 72, foot: 53 };
const TURNS = 16;
/** Où s'assied le pilote, vers l'arrière. */
const SEAT = -3;

/** Bord arrondi d'un rectangle, vu de dessus. */
const slab = (u, v, a, b, r) => { const [p, q] = [Math.max(0, Math.abs(u) - a + r), Math.max(0, Math.abs(v) - b + r)]; return Math.hypot(p, q) - r; };
const hollow = egg([SEAT, 21, 0], [11.6, 12.6, 10.4]);

/** `u` : vers l'avant ; `y` : la hauteur ; `v` : vers la droite. */
const parts = (coat) => {
  const trim = coat === GOLD ? RED : GOLD;
  return [
    // Le boudin, son filet clair, et ses rivets.
    { form: (u, y, v) => Math.hypot(Math.max(0, slab(u, v, 24, 20, 17) + 4.6), y - 6.4) - 4.6, colors: RUBBER, base: 2.2, seam: 1.2, paint: (u, y, v) => (Math.abs(y - 7) < 0.9 ? { colors: CREAM, by: 0.4 } : 0) },
    // La coque : un nez bombé, deux bandes sur le capot, un filet à la ceinture.
    { form: cut(both(join(egg([1, 8, 0], [21, 11.4, 16]), egg([-9, 12, 0], [11, 9, 13])), (u, y) => 7 - y), hollow), colors: coat, base: 1.7, seam: 1.2, paint: (u, y, v) => {
      if (Math.abs(hollow(u, y, v)) < 0.8) return { colors: RUBBER, by: -1 };
      if (u > 5 && Math.abs(v) > 1.2 && Math.abs(v) < 4) return { colors: CREAM, by: 0.8 };
      return y < 10.4 ? { colors: trim, by: 0.6 } : 0;
    } },
    // Une calandre et deux gros phares.
    { form: box([20.4, 11.6, 0], [1.6, 2.6, 4], 1), colors: IRON, base: 3.6, seam: 0.8, paint: (u, y, v) => (Math.abs(v % 2.6) < 0.8 ? -2 : 0.6) },
    { form: join(ball([17.4, 13, 8.4], 3.2), ball([17.4, 13, -8.4], 3.2)), colors: GOLD, base: 4.4, seam: 0.8 },
    // Le pare-brise, dans son cadre.
    { form: (u, y, v) => Math.max(Math.abs(Math.hypot(u + 10, v) - 18.4) - 0.8, 4 - u, 15 - y, y - 22 + v * v * 0.05), colors: GLASS, base: 3, seam: 0.8, paint: (u, y, v) => (y > 20.4 - v * v * 0.05 ? { colors: IRON, by: 2 } : v > 1 && v < 4 ? 1.6 : 0) },
    // Le volant.
    { form: (u, y, v) => { const [a, b] = [(u - 3.6) * 0.8 + (y - 17.6) * 0.6, (y - 17.6) * 0.8 - (u - 3.6) * 0.6]; return Math.hypot(Math.hypot(b, v) - 3.4, a) - 0.9; }, colors: CREAM, base: 2.8, seam: 0.8 },
    // Le dossier, capitonné, bordé de doré.
    { form: egg([-15, 19.4, 0], [3.6, 9.4, 10]), colors: OAK, base: 2.6, seam: 1.2, paint: (u, y, v) => ((v / 10) ** 2 + ((y - 19.4) / 9.4) ** 2 > 0.8 ? { colors: trim, by: 0.8 } : Math.abs((v + 20) % 5 - 2.5) < 0.5 || Math.abs(y - 21) < 0.5 ? -1.2 : 0.4) },
    // La perche, sa boule et son fanion.
    { form: join(stick([-19.4, 11, 0], [-20.6, 40, 0], 0.8), ball([-20.6, 41, 0], 2)), at: -20, colors: IRON, base: 3.8, seam: 0.8 },
    { form: (u, y, v) => Math.max(Math.abs(v - Math.sin((u + 20) / 3) * 0.8) - 0.7, Math.abs(y - 34.6) - 4.4 - (u + 20.6) * 0.34, u + 20.6, -33 - u) * 0.8, at: -20, colors: coat, base: 2.8, seam: 0.8, paint: (u) => (u < -29 ? { colors: CREAM, by: 0 } : 0) },
  ];
};

const cast = (coat, a) => {
  const [c, s] = [Math.sin(a), Math.cos(a)];
  const own = (x, z) => [x * c + z * s, z * c - x * s];
  return parts(coat).map(({ form, paint, ...part }) => ({ ...part, form: (x, y, z) => { const [u, v] = own(x, z); return form(u, y, v); }, ...(paint && { paint: (x, y, z) => { const [u, v] = own(x, z); return paint(u, y, v); } }) }));
};
const made = new Map();
/** Une auto entière, et ce qui passe devant son pilote. */
const car = (cell) => {
  if (made.has(cell)) return made.get(cell);
  const a = ((cell % TURNS) / TURNS) * TAU;
  const whole = cast(COATS[Math.floor(cell / TURNS)], a);
  const shot = (scene) => carve(CELL.width, CELL.height, scene, { cx: CELL.width / 2, foot: CELL.foot, plunge: 0.74, punch: 0.75, reach: 90 });
  const back = shot(whole);
  const line = SEAT * Math.cos(a) + 1.5;
  // La perche est d'une pièce : devant ou derrière, jamais coupée en deux.
  const near = shot(whole.filter(({ at }) => at === undefined || at * Math.cos(a) > line).map((part) => (part.at !== undefined ? part : ({ ...part, form: (x, y, z) => Math.max(part.form(x, y, z), line - z) }))));
  const front = new Raster(CELL.width, CELL.height);
  for (let y = 0; y < CELL.height; y++) for (let x = 0; x < CELL.width; x++) if (near.opaque(x, y) && back.opaque(x, y)) front.set(x, y, back.get(x, y));
  made.set(cell, { back, front });
  return made.get(cell);
};
const cars = (side) => () => sheet(CELL.width, CELL.height, TURNS * COATS.length, 1, (image, cell) => image.blit(car(cell)[side], 0, 0));

/** Seize caps par couleur : 0 vers nous, 4 à droite, 8 vers le fond. */
export const DODGEM = { play_car: cars('back'), play_car_front: cars('front') };
