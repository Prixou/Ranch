import { clamp, cover, sheet } from './kit.mjs';
import { layer } from './objects.mjs';
import { ramp } from './art.mjs';

const GOLD = ramp('#6d3a1c #a8621f #dc9527 #f7c23c #ffe27a #fff8cf');
const PEARL = ramp('#6a5a8c #9d8dbd #cdbfe0 #ece4f5 #ffffff');
const TEAL = ramp('#0f4f63 #17808c #2fb6b3 #7fe6d6 #e2fff6');
const RUBY = ramp('#5f1030 #a01c45 #dd3358 #ff6f7f #ffc9c4');
const ROSE = ramp('#7c3056 #b85380 #e487a6 #f9b9c4 #ffe4dc');
const WOOD = ramp('#3f2022 #6b3729 #965132 #be7440 #dd9c5b #f2c586');
const PAPER = ramp('#a77c4d #d9b57c #f3dda9 #fff4d2');
const SHELL = ramp('#3b3a4c #5d5a70 #878299 #b4adbb #dcd5d6');

const at = (colors, value) => colors[clamp(Math.round(value), 0, colors.length - 1)];
/** Bille éclairée du haut à gauche. */
const ball = (colors, base = 2.6, force = 1.9) => (x, y, u, v) => at(colors, base - (u * 0.62 + v * 0.8) * force);
/** Petit éclat en croix. */
const glint = (image, x, y) => image.set(x, y, '#ffffff').set(x - 1, y, '#ffffff').set(x + 1, y, '#ffffff').set(x, y - 1, '#ffffff').set(x, y + 1, '#ffffff');
/** Pierre taillée : une table claire, une couronne, un éclat par facette. */
function gem(image, cx, cy, r, colors, ink = colors[0]) {
  layer(image, (one) => one.ellipse(cx, cy, r, r * 0.86, (x, y, u, v) => {
    if (Math.max(Math.abs(u), Math.abs(v)) < 0.42) return u + v < 0 ? colors[4] : colors[3];
    return at(colors, 2.1 - Math.sign(Math.round(u * 1.4)) * 0.7 - Math.sign(Math.round(v * 1.4)) * 0.9);
  }), ink);
}

const FINDS = [
  // Coquillage nacré : un éventail côtelé, irisé vers le bord.
  (image) => {
    layer(image, (one) => cover(one, 2, 3, 30, 29, (x, y) => {
      const [dx, dy] = [x + 0.5 - 16, 25.5 - y];
      const [angle, radius] = [Math.atan2(dx, dy), Math.hypot(dx, dy)];
      if (dy < 0 || Math.abs(angle) > 1.22) return null;
      const rib = Math.cos(angle * 11.5);
      if (radius > 19.6 + rib * 1.4 - Math.abs(angle) * 2.6) return null;
      const band = Math.abs(radius - 10) < 0.8 || Math.abs(radius - 15) < 0.8 ? 0.8 : 0;
      return radius > 17.2 - Math.abs(angle) * 2.2 && rib > -0.3 ? '#fff1dd' : at(ROSE, 2.1 + rib * 1.3 - angle * 0.75 + (radius - 9) * 0.05 - band);
    }));
    layer(image, (one) => one.ellipse(16, 26.5, 5.4, 2.6, ball(ROSE)));
    glint(image, 10, 12);
  },
  // Étoile dorée : dix facettes, une claire et une sombre par branche.
  (image) => {
    layer(image, (one) => cover(one, 1, 1, 31, 31, (x, y) => {
      const [dx, dy] = [x + 0.5 - 16, y + 0.5 - 17];
      const turn = ((Math.atan2(dx, -dy) / (Math.PI * 2)) * 5 + 5) % 1;
      const fold = Math.min(turn, 1 - turn) * 2;
      const reach = 14.6 / (Math.cos((fold * Math.PI) / 5) + Math.sin((fold * Math.PI) / 5) * 1.55);
      const radius = Math.hypot(dx, dy);
      if (radius > reach) return null;
      const side = turn < 0.5 ? -0.9 : 0.9;
      return at(GOLD, 3.1 + side - (dx * 0.03 + dy * 0.075) - (radius > reach - 1.3 ? 0.6 : 0));
    }));
    glint(image, 13, 11);
  },
  // Perle : l'huître bâille sur sa nacre.
  (image) => {
    layer(image, (one) => one.ellipse(16, 11.6, 13, 9.6, (x, y, u, v) => (Math.hypot(u, v) > 0.8 ? at(SHELL, 2.4 - v * 1.6 + (Math.floor(Math.atan2(u, v) * 7) % 2) * 0.7) : at(PEARL, 2 + v * 1.2 - Math.abs(u) * 0.6 + (Math.round(Math.hypot(u, v + 0.8) * 7) % 2) * 0.5))));
    layer(image, (one) => cover(one, 2, 15, 30, 30, (x, y) => {
      const [u, v] = [(x + 0.5 - 16) / 13.4, (y + 0.5 - 18) / 10.6];
      if (v < -0.16 + Math.sin(x * 1.1) * 0.05 || u * u + v * v > 1) return null;
      return v < 0.02 ? PEARL[3] : at(SHELL, 3.1 - v * 2.1 - u * 0.8 + (Math.floor(v * 7 + Math.abs(u) * 1.6) % 2) * 0.9);
    }));
    layer(image, (one) => one.ellipse(16, 14.6, 5.2, 5.2, ball(ramp('#a99bc9 #d3c8e6 #efe8f7 #ffffff #ffffff'), 2.3, 2)));
    image.set(18, 18, '#ffd9e6').set(19, 17, '#ffd9e6').set(14, 12, '#ffffff').set(13, 13, '#ffffff');
  },
  // Bague : un anneau épais et une grosse pierre sertie.
  (image) => {
    layer(image, (one) => cover(one, 4, 10, 28, 31, (x, y) => {
      const [u, v] = [(x + 0.5 - 16) / 10, (y + 0.5 - 20.6) / 9.2];
      const [p, q] = [(x + 0.5 - 16) / 6.8, (y + 0.5 - 19.8) / 6];
      if (u * u + v * v > 1 || p * p + q * q < 1) return null;
      return at(GOLD, 2.6 - u * 1.6 + (v < 0 ? 0.3 : 0) + (Math.hypot(u, v) < 0.84 ? 1.1 : 0) - (v > 0.75 ? 0.8 : 0));
    }));
    layer(image, (one) => one.polygon([[9, 9], [23, 9], [19, 14], [13, 14]], (x) => at(GOLD, 4.4 - (x - 9) * 0.2)));
    layer(image, (one) => one.polygon([[8, 6], [12, 1], [20, 1], [24, 6], [16, 13]], (x, y) => (y < 6 ? (x < 12 ? TEAL[3] : x < 20 ? (y < 3 ? TEAL[4] : TEAL[3]) : TEAL[1]) : x + (y - 6) * 0.9 < 14 ? TEAL[3] : x - (y - 6) * 0.9 < 18 ? TEAL[2] : TEAL[1])), TEAL[0]);
    glint(image, 13, 4);
  },
  // Pièce ancienne : bien épaisse, frappée d'une Poké Ball.
  (image) => {
    layer(image, (one) => {
      one.ellipse(17, 18, 12.4, 12.4, (x, y) => (Math.floor(x + y) % 3 === 0 ? GOLD[1] : GOLD[2]));
      one.ellipse(15, 15.6, 12.4, 12.4, (x, y, u, v) => {
        const d = Math.hypot(u, v);
        if (d > 0.84) return at(GOLD, 3.7 - (u + v) * 1.1);
        const isLine = Math.abs(d - 0.58) < 0.06 || (d < 0.56 && d > 0.26 && Math.abs(v) < 0.06) || (d > 0.16 && d < 0.27);
        return isLine ? GOLD[1] : d < 0.17 ? GOLD[5] : d < 0.56 ? (v < 0 ? GOLD[4] : GOLD[3]) : at(GOLD, 3 - (u + v) * 0.6);
      });
    });
    glint(image, 8, 9);
  },
  // Bouteille à la mer : son message roulé se devine dans le verre.
  (image) => {
    const [ux, uy] = [0.68, -0.73];
    const along = (x, y) => [(x + 0.5 - 12) * ux + (y + 0.5 - 20) * uy, -(x + 0.5 - 12) * uy + (y + 0.5 - 20) * ux];
    layer(image, (one) => cover(one, 0, 0, 32, 32, (x, y) => {
      const [t, s] = along(x, y);
      const half = t < -8 ? Math.sqrt(Math.max(0, 1 - ((t + 8) / 3) ** 2)) * 7 : t < 5 ? 7 : t < 10 ? 7 - (t - 5) * 0.86 : t < 15 ? 2.7 : t < 16.6 ? 3.5 : 0;
      if (Math.abs(s) > half || half === 0) return null;
      if (t > -6.5 && t < 5.5 && Math.abs(s) < 3.7) return Math.abs(t + 0.5) < 1.3 ? (s < 0 ? RUBY[3] : RUBY[2]) : at(PAPER, 2.4 - s * 0.45 - (Math.abs(t + 0.5) > 5 ? 0.9 : 0));
      return at(TEAL, 2 - s * 0.24 + (Math.abs(s) > half - 1.2 ? (s < 0 ? 0.6 : -0.7) : 0));
    }), TEAL[0]);
    layer(image, (one) => cover(one, 16, 0, 32, 14, (x, y) => {
      const [t, s] = along(x, y);
      return t > 16.4 && t < 20 && Math.abs(s) < 2.5 ? at(WOOD, 3.6 - s * 0.6) : null;
    }));
    for (let i = 0; i < 7; i++) image.set(5 + i, 16 - i, '#f4fffb');
    image.set(14, 8, '#f4fffb').set(15, 7, '#f4fffb');
  },
  // Boussole : boîtier de laiton, cadran ivoire et aiguille.
  (image) => {
    layer(image, (one) => one.ellipse(16, 4.4, 3.6, 3.4, (x, y, u, v) => (Math.hypot(u, v) < 0.42 ? null : at(GOLD, 3 - u - v))));
    layer(image, (one) => one.rect(14, 6, 4, 3, GOLD[2]));
    layer(image, (one) => one.ellipse(16, 18.6, 12.2, 12, (x, y, u, v) => {
      const d = Math.hypot(u, v);
      if (d > 0.76) return at(GOLD, 3.1 - (u + v) * 1.4 * (d > 0.9 ? 1 : -0.6));
      if (d > 0.7) return GOLD[0];
      const mark = d > 0.54 && Math.min(Math.abs(u), Math.abs(v)) < 0.06;
      return mark ? '#7a4a34' : u + v < -0.55 ? '#d8c7a4' : '#fff6dc';
    }));
    image.polygon([[21.6, 12], [17.8, 20], [14.4, 16.8]], (x, y) => (x + y < 34 ? RUBY[3] : RUBY[1])).polygon([[10.4, 25], [17.8, 20], [14.4, 16.8]], (x, y) => (x + y < 34 ? '#7f97c4' : '#47598c'));
    image.rect(15, 18, 2, 2, GOLD[4]);
    glint(image, 9, 12);
  },
  // Clé dorée : un anneau en trèfle, une pierre, un panneton ouvragé.
  (image) => {
    const [ux, uy] = [0.707, 0.707];
    layer(image, (one) => cover(one, 8, 8, 32, 32, (x, y) => {
      const [t, s] = [(x + 0.5 - 9) * ux + (y + 0.5 - 9) * uy, (x + 0.5 - 9) * uy - (y + 0.5 - 9) * ux];
      const isShaft = t > 5 && t < 28 && Math.abs(s) < 1.7;
      const isRing = Math.abs(t - 11) < 1.3 && Math.abs(s) < 3.2;
      const isTooth = s < 0 && s > -7 && ((t > 19 && t < 22) || (t > 23.6 && t < 27.4)) && !(s < -4.8 && t > 25.6);
      return isShaft || isRing || isTooth ? at(GOLD, isTooth && !isShaft ? 2.6 : 3.2 + s * 0.8) : null;
    }));
    for (const [x, y] of [[13.4, 5.6], [5.6, 13.4], [6, 6]]) layer(image, (one) => one.ellipse(x, y, 4.8, 4.8, (px, py, u, v) => (Math.hypot(u, v) < 0.4 ? null : at(GOLD, 3.1 - (u + v) * 1.3))));
    gem(image, 9.6, 9.6, 3.4, RUBY);
  },
  // Couronne : vue de trois quarts, avec le velours au fond.
  (image) => {
    layer(image, (one) => one.ellipse(16, 14, 11, 5.4, (x, y, u, v) => at(RUBY, 1.4 + v * 1.2)));
    const points = [[4, 8], [10, 5], [16, 3], [22, 5], [28, 8]];
    layer(image, (one) => one.polygon([[4, 9], [8.6, 15.6], [10, 7], [13.4, 14.6], [16, 5], [18.6, 14.6], [22, 7], [23.4, 15.6], [28, 9], [26, 24], [21, 27], [16, 28], [11, 27], [6, 24]], (x, y) => at(GOLD, 3.9 - (x - 6) * 0.075 - (y > 23 + Math.abs(x - 16) * -0.2 ? 0.5 : 0))));
    for (let x = 6; x < 27; x++) {
      const sag = Math.round(4 - ((x - 16) / 10) ** 2 * 3.4);
      image.set(x, 17 + sag, GOLD[5]).set(x, 18 + sag, GOLD[1]).set(x, 23 + Math.round(sag * 0.9), GOLD[1]);
    }
    points.forEach(([x, y], i) => layer(image, (one) => one.ellipse(x, y, 2.3, 2.3, ball(i % 2 ? TEAL : RUBY, 2.7, 2.2))));
    gem(image, 16, 23.6, 2.8, TEAL);
    gem(image, 9.4, 22, 2, RUBY);
    gem(image, 22.6, 22, 2, RUBY);
  },
  // Rubis : taille brillant, chaque facette a son ton.
  (image) => {
    layer(image, (one) => one.polygon([[2, 12], [8.4, 4], [23.6, 4], [30, 12], [16, 30]], (x, y) => {
      if (y < 12) {
        const left = 8.4 - (y - 4) * 0.2;
        const slant = (y - 4) * 0.55;
        if (x < left + slant * 0.55 + 1.4) return RUBY[3];
        if (x > 23.6 - slant * 0.55 - 1.4) return RUBY[1];
        return Math.abs(x - 16) < 6.6 - slant * 0.8 ? RUBY[4] : Math.abs(x - 16) < 8.4 && x < 16 ? '#ff9a9c' : RUBY[2];
      }
      const t = (y - 12) / 18;
      const [a, b] = [9.6 + t * 6.4, 22.4 - t * 6.4];
      return x < a ? (y < 16 && x > 6 ? RUBY[3] : RUBY[2]) : x < 16 ? RUBY[3] : x < b ? RUBY[2] : RUBY[1];
    }), RUBY[0]);
    image.line(3, 12, 28, 12, '#ffd9d3');
    glint(image, 10, 8);
  },
];
export const FIND_SIZE = 32;
export const FIND_COUNT = FINDS.length;
export const digFinds = () => sheet(FIND_SIZE, FIND_SIZE, FINDS.length, 1, (image, column) => FINDS[column](image));

/** Coffre fermé, entrouvert, puis béant sur son or : on en voit la façade et le dessus du couvercle. */
export const digChest = () => sheet(68, 64, 3, 1, (image, column) => {
  const [left, right, foot] = [8, 60, 61];
  const isOpen = column === 2;
  const lift = [0, 5, 0][column];
  const band = (x) => (x >= left && x < left + 6) || (x >= 31 && x < 37) || (x >= right - 6 && x < right);
  const metal = (x, y, top) => at(GOLD, (band(x) ? 3.6 - ((x - left) % 23) * 0.3 : 2.7) + (y - top < 1 ? 1.2 : 0));
  const rivet = (x, y) => image.set(x, y, GOLD[5]).set(x + 1, y, GOLD[4]).set(x, y + 1, GOLD[2]).set(x + 1, y + 1, GOLD[0]);
  const plank = (x, y, base) => at(WOOD, base - (y % 5 === 4 ? 1.6 : y % 5 === 0 ? -0.7 : 0) + ((x * 5 + Math.floor(y / 5) * 17 + (y % 5)) % 29 < 3 && y % 5 === 2 ? -0.7 : 0));
  // Couvercle rabattu en arrière : on en voit la doublure.
  if (isOpen) {
    layer(image, (one) => cover(one, left - 2, 4, right + 2, 34, (x, y) => {
      const u = (x + 0.5 - 34) / 28;
      const top = 7 + u * u * 5;
      if (y < top) return null;
      if (y < top + 4 || x < left + 1 || x >= right - 1) return band(x) ? metal(x, y, top) : plank(x, y, 3.4);
      return at(RUBY, 1.6 - (y - 12) * 0.05 + (Math.floor((x + y) / 4) % 2 === 0 && Math.floor((x - y + 60) / 4) % 2 === 0 ? 0.7 : 0));
    }));
    layer(image, (one) => one.rect(left, 30, right - left, 8, WOOD[0]));
    // L'or déborde.
    layer(image, (one) => cover(one, left + 1, 14, right - 1, 40, (x, y) => (y > 33 - 12 * Math.cos((x - 34) / 18) ** 2 - Math.sin(x * 1.3) * 1.2 ? at(GOLD, 3 - (y - 26) * 0.08 + Math.sin(x * 2.1 + y * 1.7) * 1.1) : null)));
    for (const [x, y] of [[17, 31], [24, 25], [33, 22], [42, 26], [50, 31], [29, 31], [40, 33]]) layer(image, (one) => one.ellipse(x, y, 4, 2.8, (px, py, u, v) => (Math.hypot(u, v) > 0.62 ? at(GOLD, 3.4 - v * 1.4) : GOLD[4])), GOLD[0]);
    layer(image, (one) => one.ellipse(20, 23, 3.4, 3.4, ball(ramp('#a99bc9 #d3c8e6 #efe8f7 #ffffff #ffffff'), 2.3, 2)));
    gem(image, 34, 28, 4, RUBY);
    gem(image, 46, 23, 3.6, TEAL);
    glint(image, 27, 20);
    glint(image, 49, 21);
  }
  const top = 37;
  layer(image, (one) => cover(one, left, top, right, foot, (x, y) => (band(x) || y < top + 3 || y >= foot - 4 ? metal(x, y, y < top + 3 ? top : y >= foot - 4 ? foot - 4 : top) : plank(x, y, 3 - (x - 34) * 0.012 - (y < top + 5 ? 1.2 : 0)))));
  for (const x of [left + 2, 33, right - 4]) for (const y of [top + 8, foot - 9]) if (x !== 33 || y > top + 10) rivet(x, y);
  if (!isOpen) {
    if (column === 1) layer(image, (one) => cover(one, left + 1, top - lift - 2, right - 1, top + 1, (x, y) => (y > top - 3 ? at(GOLD, 3.4 + Math.sin(x * 1.7)) : WOOD[0])));
    // Dessus bombé, puis le bandeau qui le borde.
    layer(image, (one) => cover(one, left - 2, 8, right + 2, top + 2 - lift, (x, y) => {
      const [u, base] = [(x + 0.5 - 34) / 28, top + 1 - lift];
      const roof = base - 24 + Math.abs(u) ** 5 * 5;
      if (y < roof) return null;
      if (y >= base - 5) return metal(x, y, base - 5);
      const slope = (y - roof) / 20;
      if (band(x) || (x < left && x >= left - 2) || (x >= right && x < right + 2)) return at(GOLD, 4.6 - slope * 2.8 - ((x - left) % 23 > 3 ? 0.6 : 0));
      return at(WOOD, 4.7 - slope * 2.6 - ((y - Math.round(base - 24)) % 6 === 5 ? 1.4 : 0));
    }));
    for (const x of [left + 2, 33, right - 4]) rivet(x, top - 14 - lift);
    layer(image, (one) => {
      const y0 = top - 6 - lift * 0.6;
      cover(one, 28, y0, 40, y0 + 14, (x, y) => (y > y0 + 10 && Math.abs(x + 0.5 - 34) > 4 ? null : at(GOLD, 4.3 - (x - 28) * 0.18 - (y - y0) * 0.1)));
    });
    const hole = Math.round(top - 6 - lift * 0.6) + 4;
    image.rect(33, hole, 2, 5, WOOD[0]).rect(32, hole, 4, 2, WOOD[0]);
    glint(image, 20, 19 - lift);
  }
});
