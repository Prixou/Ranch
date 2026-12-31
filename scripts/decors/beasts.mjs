// Les animaux du jeu sculptés dans les objets : statue, buis taillés, bouées, enseignes, médailles. x : vers la droite, y : vers le haut, z : vers nous.
import { cut, egg, join, stick } from './solid.mjs';

/** La même forme de chaque côté. */
export const pair = (make) => join(make(1), make(-1));
/** Pose une figure ailleurs, à une autre taille, avec ce qui est peint dessus. */
export const placed = (parts, [x0, y0, z0], k = 1) =>
  parts.map(({ form, paint, ...part }) => ({
    ...part,
    form: (x, y, z) => form((x - x0) / k, (y - y0) / k, (z - z0) / k) * k,
    paint: paint && ((x, y, z, n) => paint((x - x0) / k, (y - y0) / k, (z - z0) / k, n)),
  }));

const oval = (u, v, a, b) => (Math.hypot(u / a, v / b) - 1) * Math.min(a, b);
/** Une empreinte de patte dans un cercle de rayon 1 : négatif dedans ; `v` vers le haut. */
export const paw = (u, v) => {
  const side = Math.abs(u);
  return Math.min(oval(u, v + 0.3, 0.42, 0.36), oval(side - 0.24, v + 0.46, 0.26, 0.22), oval(side - 0.68, v - 0.08, 0.18, 0.25), oval(side - 0.26, v - 0.5, 0.19, 0.28));
};

/** La tête de Pépite, frappée sur ses pièces : la moitié gauche, l'autre est son reflet. 1 : le pelage ; 2 : le museau et le creux des oreilles ; 3 : les yeux, le nez, la bouche. */
const HAMSTER = ['..111.....', '.11211....', '.112211111', '.111111111', '..11111111', '.111111111', '.111133111', '1111133111', '1111133111', '1111111133', '1211112223', '1221122332', '.121112222', '..11111111', '...1111111', '.....11111'];
/** Ce qui se trouve à `x`, `y` pixels du milieu de sa tête (`y` vers le haut). */
export const hamster = (x, y) => Number(HAMSTER[Math.round(7.5 - y)]?.[9 - Math.round(Math.abs(x))] ?? 0) || 0;

/** Nuance, le lérot de papi : assis, une noisette entre les pattes, la queue en panache. `dress` : ses couleurs, une par morceau. */
export const dormouse = () => {
  const ear = (s) => egg([s * 12.4, 41, -1], [7.6, 8.4, 3.4]);
  return {
    tail: join(stick([7, 5, -8], [17, 8, -9], 3.4, 5.4), stick([17, 8, -9], [21, 19, -9], 5.4, 7.8), stick([21, 19, -9], [20.6, 31, -8], 7.8, 6.4), stick([20.6, 31, -8], [24.4, 40, -7], 6.4, 1.2)),
    body: join(egg([0, 13, 0], [10.6, 14, 9.6]), pair((s) => egg([s * 8, 6.6, 3.6], [5.6, 7, 7]))),
    feet: pair((s) => egg([s * 6.4, 1.8, 10], [3.8, 2, 4.8])),
    head: join(egg([0, 30, 2], [13, 11, 10.6]), egg([0, 26.4, 9.6], [6.4, 4.8, 5])),
    ears: cut(pair(ear), pair((s) => egg([s * 12.6, 40.4, 3.2], [5, 6, 3.2]))),
    nose: egg([0, 28.8, 14.2], [1.8, 1.2, 1.2]),
    arms: pair((s) => stick([s * 8.6, 17.4, 6], [s * 2.8, 13, 12], 2.6, 2.2)),
    nut: egg([0, 12.6, 12.6], [3.9, 4.4, 3.6]),
  };
};
