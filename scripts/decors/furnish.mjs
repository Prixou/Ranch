// Ce que l'on gagne et achète à la fête foraine : décorations du jardin, meubles de la maison, papiers peints et sols.
import { Raster, clamp, cover, INK, lerp, mix, sheet, TAU, valueNoise } from './kit.mjs';
import { LEAF, WOOD, foliage, pixels, ramp } from './art.mjs';
import { boards, hash, STONE, stones, windowPane } from './build.mjs';
import { ball, bulbs, CREAM, PAINT } from './fair.mjs';
import { layer } from './objects.mjs';
import { snowOn } from './plants.mjs';
import { Shade } from './shade.mjs';

const { coral, blue, green, yellow, violet, pink, teal, orange, navy, gold } = PAINT;
const IRON = ramp('#241f33 #45425c #6d6c88 #9d9fb4 #cdd2da #f1f3f6');
const DARK = ramp('#2a161f #452428 #6a3830 #8d4f3a #b06c48 #cf925f #ebbd86');
const GLASS = ramp('#5b8fc0 #86b9de #b7dbef #dff3fa #ffffff');
const tone = (colors, value) => colors[clamp(Math.round(value), 0, colors.length - 1)];

/** Un volume droit : son dessus, puis sa face ; `y` est son pied. */
function block(image, x, y, w, depth, height, top, face, ink = INK) {
  return layer(image, (one) => {
    cover(one, x, y - height - depth, x + w, y - height, (px, py) => top(px - x, py - (y - height - depth), px, py));
    cover(one, x, y - height, x + w, y, (px, py) => face(px - x, py - (y - height), px, py));
  }, ink);
}
/** Bois ciré : clair au bord de lumière, sombre à droite et en bas. */
const wood = (colors, w, h, { base = 3, step = 0, seed = 1 } = {}) => (x, y) => {
  const seam = step && y % step === step - 1 ? -1.2 : 0;
  return tone(colors, base + (y === 0 ? 1.2 : y >= h - 1 ? -1.2 : 0) + (x === 0 ? 0.6 : x >= w - 2 ? -1 : 0) + seam + (valueNoise(x / 7 + seed * 3, y / 1.6, seed) - 0.1) * 0.7);
};
const cloth = (colors, w, h, base = 3.2) => (x, y) => tone(colors, base + (y < 2 ? 0.9 : 0) - (y > h - 3 ? 1 : 0) - (x / w) * 0.9 + (valueNoise(x / 3, y / 3, 6) - 0.2) * 0.4);
const leg = (image, x, y, h, colors = DARK, w = 4) => layer(image, (one) => cover(one, x, y - h, x + w, y, (px) => tone(colors, px === x ? 4 : px === x + w - 1 ? 2 : 3)));
const disc = (image, cx, cy, rx, ry, paint) => layer(image, (one) => one.ellipse(cx, cy, rx, ry, paint));

// ── Le jardin ────────────────────────────────────────────────────────────────

/** Une Poké Ball de pierre sur son socle. */
const statue = () => {
  const image = new Raster(52, 72);
  block(image, 8, 70, 36, 9, 9, (x, y) => tone(STONE, 4.4 - (x > 32 ? 1 : 0) - (y > 7 ? 0.5 : 0) + hash(x >> 2, y >> 2) * 0.6), (x, y) => (y < 2 ? STONE[4] : tone(STONE, 2.8 - x / 24 - (y > 7 ? 1 : 0) + hash(x >> 2, y >> 1) * 0.6)));
  block(image, 14, 57, 24, 6, 12, (x) => tone(STONE, 4.6 - (x > 20 ? 1 : 0)), (x, y) => tone(STONE, 3.2 - x / 14 + (y === 0 ? 1 : 0) + hash(x >> 2, y >> 2, 3) * 0.5));
  for (const [x, y] of [[20, 50], [21, 49], [22, 50], [21, 51]]) image.set(x + 5, y, gold[3]);
  disc(image, 26, 24, 18, 18, (x, y, u, v) => {
    const r = Math.hypot(u, v);
    const belt = Math.abs(v - 0.12 + u * u * -0.16);
    if (Math.hypot(u, v - 0.1) < 0.17) return STONE[5];
    if (belt < 0.09 || Math.hypot(u, v - 0.1) < 0.29) return STONE[1];
    return tone(STONE, 4.4 - (u * 0.7 + v * 0.8) * 1.9 - (r > 0.9 ? 0.6 : 0) + (hash(x >> 1, y >> 1, 5) - 0.5) * 0.7);
  });
  for (const [x, y] of [[16, 13], [17, 12], [18, 11], [16, 14]]) image.set(x, y, '#ffffff');
  for (const [x, y] of [[9, 63], [10, 62], [11, 63], [38, 66], [39, 65], [40, 66], [41, 67], [15, 47], [16, 46]]) image.set(x, y, LEAF.summer[4]).set(x + 1, y + 1, LEAF.summer[3]);
  return image;
};

/** Fanions tendus entre deux piquets. */
const flags = () => {
  const image = new Raster(104, 62);
  for (const x of [5, 95]) {
    layer(image, (one) => cover(one, x, 8, x + 5, 60, (px, y) => tone(WOOD, (px === x ? 5 : px === x + 4 ? 2 : 4) - (y > 54 ? 1 : 0))));
    disc(image, x + 2.5, 6, 4, 4, ball(gold, 3.2));
  }
  const at = (t) => [lerp(9, 95, t), 13 + Math.sin(t * Math.PI) * 13];
  for (let i = 0; i < 80; i++) { const [x, y] = at(i / 80); image.set(Math.round(x), Math.round(y), INK); }
  const tints = [coral, yellow, teal, pink, blue, green, orange];
  for (let i = 0; i < 7; i++) {
    const [x, y] = at((i + 0.5) / 7);
    layer(image, (one) => one.polygon([[x - 5.5, y], [x + 5.5, y], [x + 0.5, y + 14]], (px, py) => tone(tints[i], 3.6 - (px - x + 5) * 0.12 + (py < y + 2 ? 0.8 : 0))));
  }
  return image;
};

/** Trampoline rond : une toile bleue tendue par des ressorts, un boudin de couleur. */
const trampoline = () => {
  const image = new Raster(80, 50);
  for (const [x, y] of [[13, 41], [63, 41], [28, 47], [48, 47]]) leg(image, x, y, 14, IRON);
  layer(image, (one) => {
    for (let k = 5; k >= 0; k--) one.ellipse(40, 21 + k, 37, 18, (x, y, u) => (k > 0 ? tone(coral, 1.6 - u * 0.7) : (Math.floor((Math.atan2(y - 21, (x - 40) / 2) / TAU) * 16 + 16) % 2 ? tone(coral, 3.4 - u) : tone(CREAM, 4 - u))));
    one.ellipse(40, 21, 29, 13, IRON[1]);
    one.ellipse(40, 21.6, 26.5, 11.4, (x, y, u, v) => tone(navy, 2.6 + (u * u + v * v) * 0.9 - u * 0.5 + ((x + y) % 4 === 0 ? 0.5 : 0)));
  });
  for (let i = 0; i < 28; i++) image.set(Math.round(40 + Math.cos((i / 28) * TAU) * 28), Math.round(21 + Math.sin((i / 28) * TAU) * 12.4), IRON[5]);
  return image;
};

/** Fontaine à deux vasques ; quatre images d'eau qui retombe. */
const FOUNTAIN = [108, 106];
const fountain = () =>
  sheet(...FOUNTAIN, 4, 1, (image, frame) => {
    const cx = 54;
    const basin = (cy, rx, ry, wall, seed) => {
      layer(image, (one) => {
        for (let k = wall; k >= 0; k--) one.ellipse(cx, cy + k, rx, ry, (x, y, u) => (k > 0 ? tone(STONE, 2.9 - u * 1.3 + (hash(Math.floor((x + (y >> 3 & 1) * 6) / 12), y >> 3, seed) - 0.4) * 1.1 - ((y - cy) % 8 === 0 ? 0.8 : 0)) : tone(STONE, 4.5 - u * 0.6)));
      });
      image.ellipse(cx, cy + 0.6, rx - 5, ry - 3, STONE[1]);
      image.ellipse(cx, cy + 1.6, rx - 5.6, ry - 3.6, (x, y, u, v) => {
        const wave = Math.sin(Math.hypot(u * 1.2, v) * 15 - (frame / 4) * TAU) + valueNoise(x / 5, y / 3 + frame, seed) * 0.8;
        return wave > 1.1 ? '#eaf9fd' : wave > 0.5 ? '#8fd0ee' : u + v < -0.3 ? '#5db4e2' : '#3f97cd';
      });
    };
    basin(70, 49, 19, 15, 2);
    const fall = (x0, y0, x1, y1, n) => {
      for (let k = 0; k < n; k++) {
        const t = (k + frame / 4) / n;
        const x = lerp(x0, x1, t);
        const y = lerp(y0, y1, t * t) - Math.sin(t * Math.PI) * 5;
        image.rect(Math.round(x), Math.round(y), 2, 3, t < 0.3 ? '#ffffff' : '#c8ecf8');
      }
    };
    layer(image, (one) => cover(one, cx - 6, 34, cx + 6, 70, (x, y) => tone(STONE, 3.8 - (x - cx + 6) * 0.2 + (y % 9 === 0 ? -1 : 0))));
    basin(36, 24, 9, 6, 7);
    for (const s of [-1, 1]) {
      fall(cx + s * 22, 40, cx + s * 30, 72, 9);
      fall(cx + s * 13, 43, cx + s * 17, 78, 9);
    }
    layer(image, (one) => cover(one, cx - 3, 18, cx + 3, 36, (x) => tone(STONE, 4 - (x - cx + 3) * 0.35)));
    for (const s of [-1, 0.2, 1]) fall(cx, 14, cx + s * 12, 36, 6);
    disc(image, cx, 14, 4, 4, ball(gold, 3.4));
    for (let i = 0; i < 7; i++) { const a = (i / 7) * TAU + frame * 0.5; image.set(Math.round(cx + Math.cos(a) * 31), Math.round(76 + Math.sin(a) * 6), '#ffffff'); }
    return image;
  });

// ── La maison : au sol ───────────────────────────────────────────────────────

const rug = () => {
  const image = new Raster(112, 62);
  layer(image, (one) =>
    one.ellipse(56, 31, 54, 29, (x, y, u, v) => {
      const d = Math.hypot(u, v);
      const petal = Math.cos(Math.atan2(v, u) * 8);
      const weave = (x + y) % 3 === 0 ? -0.4 : 0;
      if (d > 0.93) return tone(coral, 2.2 + weave);
      if (d > 0.84) return tone(CREAM, 4 + weave);
      if (d > 0.62) return tone(coral, 3.2 + weave);
      if (d > 0.57) return gold[3];
      if (d > 0.2) return petal > 0.1 + d ? tone(CREAM, 3.6 + weave) : tone(teal, 2.6 + weave);
      return tone(gold, 3 + weave);
    }), coral[0]);
  return image;
};
const mat = () => {
  const image = new Raster(100, 58);
  layer(image, (one) => {
    for (let y = 4; y < 54; y += 3) one.rect(1, y, 98, 1, CREAM[3]);
    cover(one, 5, 2, 95, 56, (x, y) => {
      const edge = Math.min(x - 5, 94 - x, (y - 2) * 1.2, (55 - y) * 1.2);
      const weave = (x + y) % 3 === 0 ? -0.4 : 0;
      if (edge < 3) return tone(navy, 2 + weave);
      if (edge < 6) return tone(CREAM, 3.8 + weave);
      const diamond = Math.abs(((x - 5) % 22) - 11) / 11 + Math.abs(((y - 2) % 18) - 9) / 9;
      return diamond < 0.35 ? tone(yellow, 3.4 + weave) : diamond < 0.75 ? tone(blue, 3.4 + weave) : tone(blue, 2.4 + weave);
    });
  }, navy[0]);
  return image;
};
const plant = () => {
  const image = new Raster(42, 62);
  layer(image, (one) => cover(one, 12, 42, 31, 60, (x, y) => {
    const half = lerp(9, 6.4, (y - 42) / 18);
    const u = (x + 0.5 - 21) / half;
    return Math.abs(u) > 1 ? null : y < 46 ? tone(orange, 4 - u) : y > 48 && y < 52 && (x + y) % 5 < 3 ? CREAM[4] : tone(orange, 2.9 - u * 1.2);
  }));
  image.ellipse(21, 43, 7.4, 2.2, '#4a2723');
  foliage(image, [[21, 26, 13, 12], [12, 33, 9, 8], [30, 32, 10, 8], [21, 14, 9, 9]], LEAF.summer, 12, { gap: 3 });
  image.outline(() => [21, 44, 58, 255]);
  return image;
};
const stool = () => {
  const image = new Raster(38, 34);
  for (const x of [8, 26]) leg(image, x, 31, 14);
  leg(image, 17, 33, 13);
  layer(image, (one) => {
    for (let k = 6; k >= 0; k--) one.ellipse(19, 12 + k, 16, 9, (x, y, u, v) => (k > 1 ? tone(pink, 2.4 - u) : tone(pink, 3.9 - u * 0.7 - v * 0.8)));
  });
  image.ellipse(19, 12, 2, 1.4, pink[1]);
  return image;
};
const table = () => {
  const image = new Raster(76, 66);
  for (const x of [9, 62]) leg(image, x, 63, 22, DARK, 5);
  layer(image, (one) => {
    cover(one, 3, 22, 73, 46, (x, y) => boards(DARK, { board: 6, top: 22, seed: 8, base: 5 })(x, y));
    cover(one, 3, 46, 73, 51, (x) => tone(DARK, x > 66 ? 1.4 : 2.6));
  });
  // Un napperon, un vase et des tartelettes.
  layer(image, (one) => cover(one, 18, 25, 58, 43, (x, y) => ((x < 21 || x > 54) && (y + x) % 2 ? null : tone(CREAM, 4.2 - (x > 52 ? 0.6 : 0)))), CREAM[1]);
  layer(image, (one) => cover(one, 23, 25, 32, 38, (x, y) => (y < 27 && (x < 25 || x > 29) ? null : tone(blue, 3.8 - (x - 23) * 0.25))));
  for (const [x, y, c] of [[24, 17, coral], [30, 14, yellow], [34, 19, pink], [20, 21, violet]]) {
    image.line(x, y, 27, 26, LEAF.summer[3]);
    layer(image, (one) => one.ellipse(x, y, 3.6, 3.4, (px, py, u, v) => (Math.hypot(u, v) < 0.36 ? gold[4] : tone(c, 3.6 - u - v))));
  }
  for (const [x, y] of [[42, 36], [50, 39]]) {
    disc(image, x, y, 4.6, 2.8, gold[2]);
    image.ellipse(x, y - 1, 3.4, 1.9, coral[3]).set(x - 1, y - 2, '#ffffff');
  }
  return image;
};
const lamp = () => {
  const image = new Raster(36, 78);
  layer(image, (one) => { for (let k = 3; k >= 0; k--) one.ellipse(18, 71 + k, 10, 4.6, tone(DARK, k ? 2 : 4)); });
  layer(image, (one) => cover(one, 16, 28, 20, 72, (x) => tone(gold, 4 - (x - 16) * 0.8)));
  layer(image, (one) => cover(one, 2, 3, 34, 32, (x, y) => {
    const half = lerp(8, 15, (y - 3) / 29);
    const u = (x + 0.5 - 18) / half;
    if (Math.abs(u) > 1) return null;
    return y > 28 ? coral[3] : y < 6 ? coral[2] : mix('#fff3b0', '#ffc861', clamp(Math.abs(u) * 0.8 + (y < 14 ? 0.3 : 0), 0, 1));
  }));
  image.set(25, 33, INK).set(25, 34, INK).set(25, 35, gold[4]).set(25, 36, gold[3]);
  return image;
};
const shelf = () => {
  const image = new Raster(72, 88);
  block(image, 4, 86, 64, 10, 68, wood(DARK, 64, 10, { base: 4.4 }), wood(DARK, 64, 68, { base: 3 }));
  const tints = [coral, blue, green, yellow, violet, teal, orange];
  for (const [row, y] of [21, 43, 65].entries()) {
    cover(image, 9, y, 63, y + 18, (x, py) => tone(DARK, py < y + 3 ? 0 : 1));
    let x = 10;
    for (let i = 0; x < 58; i++) {
      const luck = hash(i, row, 7);
      if ((row === 0 && i === 5) || (row === 1 && i === 2) || (row === 2 && i === 6)) {
        // Entre les livres : une plante, une Poké Ball, un coquillage doré.
        if (row === 0) { image.rect(x + 2, y + 12, 7, 6, orange[3]); image.ellipse(x + 5, y + 8, 5, 5, LEAF.summer[4]); image.ellipse(x + 4, y + 6, 2.4, 2.4, LEAF.summer[5]); }
        else if (row === 1) image.ellipse(x + 5.5, y + 12.5, 5, 5, (px, py, u, v) => (Math.abs(v) < 0.16 ? INK : v < 0 ? coral[3] : CREAM[4])).set(x + 5, y + 12, '#ffffff');
        else image.ellipse(x + 5, y + 13, 5, 4, (px, py, u, v) => tone(gold, 3.6 - u - v));
        x += 12;
        continue;
      }
      const w = 4 + Math.floor(luck * 3);
      const h = 11 + Math.floor(hash(i, row, 9) * 5);
      const c = tints[Math.floor(hash(i, row, 3) * tints.length)];
      cover(image, x, y + 18 - h, x + w, y + 18, (px, py) => (px === x + w - 1 ? c[1] : py === y + 21 - h || py === y + 14 ? c[4] : c[px === x ? 4 : 3]));
      x += w;
    }
    cover(image, 7, y + 18, 65, y + 21, (px, py) => tone(DARK, py === y + 18 ? 5 : 3));
  }
  return image;
};
const basket = () => {
  const image = new Raster(60, 40);
  layer(image, (one) => {
    for (let k = 11; k >= 0; k--) one.ellipse(30, 17 + k, 28, 13.5, (x, y, u) => tone(WOOD, 3.4 - u * 1.2 + ((Math.floor(x / 4) + Math.floor(y / 3)) % 2 ? 0.7 : -0.5)));
    one.ellipse(30, 17, 28, 13.5, (x, y, u, v) => tone(WOOD, 4.8 - u * 0.6 + ((x + y) % 4 < 2 ? 0.4 : -0.6)));
  });
  layer(image, (one) => one.ellipse(30, 19, 22.5, 9.6, (x, y, u, v) => tone(violet, 3.7 - u * 0.7 - v * 0.9 + (hash(x >> 2, y >> 2, 4) > 0.86 ? 1 : 0))), violet[0]);
  // Le bord d'osier passe devant le coussin.
  cover(image, 4, 24, 56, 33, (x, y) => (((x + 0.5 - 30) / 25) ** 2 + ((y + 0.5 - 17) / 11.5) ** 2 > 1 && ((x + 0.5 - 30) / 28) ** 2 + ((y + 0.5 - 17) / 13.5) ** 2 < 1 ? tone(WOOD, 4.6 + ((x + y) % 4 < 2 ? 0.6 : -0.6)) : null));
  return image;
};
const sofa = () => {
  const image = new Raster(96, 60);
  for (const x of [8, 83]) leg(image, x, 58, 6, DARK, 5);
  layer(image, (one) => cover(one, 7, 4, 89, 34, (x, y) => ((x < 10 || x > 85) && y < 7 ? null : y < 9 ? tone(teal, 4.2) : tone(teal, 3 - (x - 7) / 60 + (x === 47 || x === 48 ? -1 : 0)))));
  for (const x of [15, 48]) layer(image, (one) => { cover(one, x, 27, x + 33, 39, cloth2(teal, x, 27, 33, 12, 4)); cover(one, x, 39, x + 33, 50, cloth2(teal, x, 39, 33, 11, 2.6)); }, teal[0]);
  for (const x of [3, 80]) layer(image, (one) => { cover(one, x, 18, x + 13, 28, (px, y) => ((px === x || px === x + 12) && y === 18 ? null : tone(teal, 4.2 - (px - x) * 0.08))); cover(one, x, 28, x + 13, 53, (px, y) => tone(teal, 2.8 - (px - x) * 0.08 - (y > 49 ? 0.8 : 0))); }, teal[0]);
  for (const [x, c] of [[19, yellow], [64, coral]]) layer(image, (one) => one.polygon([[x, 17], [x + 14, 15], [x + 16, 30], [x + 1, 31]], (px, y) => tone(c, 3.8 - (px - x) * 0.09 - (y - 15) * 0.04)), c[0]);
  return image;
};
function cloth2(colors, x0, y0, w, h, base) {
  const paint = cloth(colors, w, h, base);
  return (x, y) => paint(x - x0, y - y0);
}
const bed = () => {
  const image = new Raster(72, 100);
  block(image, 5, 34, 62, 5, 26, wood(DARK, 62, 5, { base: 5 }), wood(DARK, 62, 26, { base: 3.4, step: 9 }));
  for (const x of [4, 61]) { leg(image, x, 97, 16, DARK, 7); disc(image, x + 3.5, 5, 4.6, 4.6, ball(gold, 3)); }
  layer(image, (one) => cover(one, 7, 26, 65, 84, (x, y) => tone(CREAM, 4.2 - (x - 7) / 40)), CREAM[1]);
  layer(image, (one) => cover(one, 14, 25, 58, 41, (x, y) => ((x < 16 || x > 55) && (y < 27 || y > 38) ? null : tone(CREAM, 5 - (y - 25) * 0.09 - (x - 14) * 0.02))), CREAM[1]);
  // Édredon à carreaux, rabattu en haut.
  layer(image, (one) => {
    cover(one, 5, 44, 67, 82, (x, y) => {
      if (y < 51) return tone(CREAM, 4.6 - (y - 44) * 0.2);
      const [i, j] = [Math.floor((x - 5) / 12.4), Math.floor((y - 51) / 10)];
      const c = [blue, yellow, pink, teal][(i + j * 3) % 4];
      const [k, l] = [((x - 5) % 12.4) / 12.4 - 0.5, ((y - 51) % 10) / 10 - 0.5];
      return Math.abs(k) > 0.44 || Math.abs(l) > 0.43 ? tone(c, 1.8) : tone(c, 3.9 - (k + l) * 1.6 - (x - 5) / 70);
    });
    cover(one, 5, 82, 67, 92, (x, y) => tone([blue, yellow, pink, teal][(Math.floor((x - 5) / 12.4) + 9) % 4], 2.3 - (y - 82) * 0.1));
  }, navy[0]);
  layer(image, (one) => cover(one, 8, 88, 64, 95, wood(DARK, 90, 95, { base: 3 })));
  return image;
};
const HEARTH = [88, 96];
const fireplace = () =>
  sheet(...HEARTH, 4, 1, (image, frame) => {
    block(image, 6, 93, 76, 8, 62, (x) => tone(STONE, 4.4 - (x > 70 ? 1 : 0)), (x, y, px, py) => stones(STONE, { top: 31, row: 8, seed: 5 })(px, py));
    layer(image, (one) => cover(one, 14, 4, 74, 26, (x, y) => stones(STONE, { top: 4, row: 8, seed: 8 })(x, y)));
    // Le manteau : une grosse poutre.
    layer(image, (one) => { cover(one, 1, 24, 87, 32, (x, y) => tone(WOOD, 5 - (y > 29 ? 1 : 0) - (x > 80 ? 1 : 0))); cover(one, 1, 32, 87, 39, (x, y) => tone(WOOD, 3 - (x > 80 ? 1 : 0) + (valueNoise(x / 8, y, 4) - 0.2) * 0.8)); });
    layer(image, (one) => cover(one, 23, 48, 65, 90, (x, y) => (y < 58 && ((x + 0.5 - 44) / 21) ** 2 + ((y - 60) / 12) ** 2 > 1 ? null : mix('#160b14', '#5a2618', clamp((y - 56) / 60, 0, 1)))));
    const glow = 0.9 + Math.sin((frame / 4) * TAU) * 0.1;
    for (const [dx, h, w, seed] of [[-9, 15, 5.4, 1], [8, 17, 5.6, 5], [0, 25, 7.4, 3]]) {
      const sway = Math.sin((frame / 4) * TAU + seed) * 2;
      for (const [share, color] of [[1, '#e8552d'], [0.72, '#ff9a34'], [0.42, '#ffe37a']])
        image.fill(20, 40, 68, 88, (x, y) => {
          const t = (86 - y) / (h * share * glow);
          if (t < 0 || t > 1) return false;
          return Math.abs(x + 0.5 - (44 + dx + sway * t * t)) < w * share * Math.sqrt(1 - t) * (0.75 + t * 0.5);
        }, color);
    }
    for (const [x, y] of [[32, 87], [46, 88]]) layer(image, (one) => cover(one, x, y - 4, x + 13, y, (px) => tone(DARK, px < x + 3 ? 5 : 2)));
    // Sur le manteau : un vase et une horloge dorée.
    disc(image, 20, 19, 4.4, 5, ball(blue, 3.2));
    disc(image, 66, 18, 5.6, 5.6, (x, y, u, v) => (Math.hypot(u, v) > 0.66 ? gold[3] : CREAM[5]));
    image.set(66, 17, INK).set(66, 16, INK).set(67, 18, INK);
    return image;
  });

// ── La maison : au mur ───────────────────────────────────────────────────────

const picture = () => {
  const image = new Raster(44, 36);
  layer(image, (one) => cover(one, 2, 2, 42, 34, (x, y) => tone(gold, x < 4 || y < 4 ? 4.4 : x > 39 || y > 31 ? 1.6 : 3)));
  cover(image, 6, 6, 38, 30, (x, y) => {
    if ((x - 30) ** 2 + (y - 12) ** 2 < 11) return '#ffe873';
    const hill = 21 + Math.sin(x / 5.5) * 2.4;
    return y > hill + 4 ? LEAF.summer[4] : y > hill ? LEAF.summer[3] : y > 17 - Math.abs(x - 16) * 0.55 ? '#7f8fc4' : y < 12 ? '#8fd0f0' : '#bfe6f6';
  });
  image.set(15, 9, '#ffffff').set(16, 8, '#ffffff').set(16, 9, '#ffffff').set(17, 9, '#ffffff');
  return image;
};
const clock = () => {
  const image = new Raster(32, 46);
  layer(image, (one) => cover(one, 5, 12, 27, 32, wood(DARK, 60, 60, { base: 3.2 })));
  layer(image, (one) => one.polygon([[16, 1], [31, 14], [1, 14]], (x, y) => tone(coral, 3.6 - (x > 16 ? 1.2 : 0) + (y % 4 === 0 ? -1 : 0))));
  disc(image, 16, 22, 7.6, 7.6, (x, y, u, v) => (Math.hypot(u, v) > 0.8 ? gold[3] : CREAM[5]));
  for (const [x, y] of [[16, 17], [16, 18], [16, 19], [16, 20], [16, 21], [17, 22], [18, 22], [19, 22]]) image.set(x, y, INK);
  for (const [x, h] of [[11, 10], [20, 7]]) {
    for (let k = 0; k < h; k++) image.set(x, 33 + k, gold[k % 2 ? 2 : 4]);
    disc(image, x + 0.5, 34 + h, 2.6, 2.6, ball(gold, 3));
  }
  return image;
};
const pane = () => {
  const image = new Raster(56, 54);
  windowPane(image, 10, 6, 36, 34, { lit: false, box: null });
  // Un ciel de jour derrière les carreaux, et deux rideaux.
  cover(image, 13, 9, 43, 37, (x, y) => (Math.abs(x - 27.5) < 1.6 || Math.abs(y - 22) < 1.4 ? null : y > 31 ? LEAF.summer[y > 33 ? 3 : 4] : mix('#79c4ec', '#d9f2fb', (y - 9) / 24)));
  for (const s of [-1, 1])
    layer(image, (one) => cover(one, s < 0 ? 4 : 39, 4, s < 0 ? 17 : 52, 46, (x, y) => {
      const u = s < 0 ? x - 4 : 51 - x;
      return u > 12 - Math.max(0, y - 14) * 0.18 ? null : tone(coral, 3.4 + (u % 4 === 1 ? 0.9 : u % 4 === 3 ? -0.9 : 0) - (y > 42 ? 0.7 : 0));
    }), coral[0]);
  layer(image, (one) => cover(one, 1, 1, 55, 5, (x, y) => tone(WOOD, y < 3 ? 5 : 3)));
  return image;
};
const lights = () => {
  const image = new Raster(96, 34);
  const at = (t) => [lerp(3, 93, t), 5 + Math.abs(Math.sin(t * Math.PI * 2)) * 15];
  for (let i = 0; i <= 120; i++) { const [x, y] = at(i / 120); image.set(Math.round(x), Math.round(y), '#3a4a3a'); }
  const tints = [coral, yellow, teal, pink, blue];
  for (let i = 0; i < 11; i++) {
    const [x, y] = at((i + 0.5) / 11);
    const c = tints[i % 5];
    image.ellipse(x, y + 6, 6.4, 6.6, `${c[4]}44`);
    layer(image, (one) => one.ellipse(x, y + 5.4, 3.2, 4.2, (px, py, u, v) => tone(c, 4.4 - u * 0.7 - v)), c[1]);
    image.rect(Math.round(x) - 1, Math.round(y) + 0, 3, 2, IRON[2]).set(Math.round(x) - 1, Math.round(y) + 4, '#ffffff');
  }
  return image;
};

// ── Dans les capsules ────────────────────────────────────────────────────────

const globe = () => {
  const image = new Raster(42, 48);
  layer(image, (one) => cover(one, 6, 35, 36, 46, (x, y) => { const half = lerp(12, 15, (y - 35) / 11); return Math.abs(x + 0.5 - 21) > half ? null : tone(DARK, (y < 38 ? 5 : 3.2) - (x - 6) / 18); }));
  pixels(image, 15, 40, ['a.a.a.a.a.a', '.a.a.a.a.a.'], { a: gold[4] });
  disc(image, 21, 20, 17, 17, (x, y, u, v) => mix('#4b72b8', '#a9d6f2', clamp(0.5 - v * 0.5, 0, 1)));
  const inside = (x, y) => Math.hypot(x + 0.5 - 21, y + 0.5 - 20) < 15.6;
  cover(image, 4, 26, 38, 37, (x, y) => (inside(x, y) && y > 28 + Math.sin(x / 6) * 1.4 ? (y > 31 ? '#dbe9f8' : '#ffffff') : null));
  // Une petite auberge et un sapin sous la neige.
  layer(image, (one) => { one.rect(15, 21, 11, 9, PAINT.orange[4]); one.polygon([[12, 22], [20.5, 13], [29, 22]], coral[3]); });
  image.rect(19, 25, 3, 5, DARK[2]).rect(16, 23, 2, 2, '#ffe88f').polygon([[17, 17], [20.5, 13], [24, 17]], '#ffffff');
  for (const [dy, r] of [[17, 2.5], [21, 3.6], [25, 4.6]]) image.polygon([[31 - r, dy + 4], [31, dy - 1], [31 + r, dy + 4]], LEAF.summer[3]);
  for (const [x, y] of [[10, 14], [14, 9], [25, 8], [31, 13], [11, 22], [27, 16], [18, 11], [9, 18], [33, 20]]) image.set(x, y, '#ffffff');
  image.ellipse(13, 11, 3.4, 5, '#ffffff88');
  return image;
};
const gumball = () => {
  const image = new Raster(42, 72);
  layer(image, (one) => { for (let k = 4; k >= 0; k--) one.ellipse(21, 64 + k, 13, 5.4, tone(coral, k ? 1.8 : 3.4)); });
  layer(image, (one) => cover(one, 17, 52, 25, 65, (x) => tone(IRON, 4.4 - (x - 17) * 0.35)));
  layer(image, (one) => cover(one, 9, 38, 33, 54, (x, y) => { const half = lerp(12, 9, (y - 38) / 16); return Math.abs(x + 0.5 - 21) > half ? null : tone(coral, 3.8 - (x - 9) * 0.09 - (y < 40 ? -0.6 : 0)); }));
  disc(image, 21, 45, 4, 4, (x, y, u, v) => (Math.abs(u) < 0.25 ? IRON[5] : IRON[3]));
  disc(image, 21, 23, 16.4, 16.4, GLASS[2]);
  const tints = [coral, yellow, blue, green, pink, orange, violet];
  for (let i = 0; i < 40; i++) {
    const [x, y] = [21 + (hash(i, 1) - 0.5) * 26, 35 - hash(i, 2) ** 1.3 * 17];
    if (Math.hypot(x - 21, y - 23) > 13) continue;
    image.ellipse(x, y, 3.4, 3.4, tints[i % 7][1]).ellipse(x, y, 2.6, 2.6, tints[i % 7][3]).set(x - 1, y - 1, tints[i % 7][5]);
  }
  for (const [x, y] of [[11, 15], [12, 13], [13, 12], [15, 11], [11, 16], [12, 14]]) image.set(x, y, '#ffffff');
  layer(image, (one) => cover(one, 11, 4, 31, 9, (x, y) => (y < 6 && (x < 15 || x > 26) ? null : tone(coral, 4 - (x - 11) * 0.1))));
  return image;
};
const JUKE = [60, 80];
const jukebox = () =>
  sheet(...JUKE, 4, 1, (image, frame) => {
    const arch = (x, y, half, top) => Math.abs(x + 0.5 - 30) < half && (y > top + half || Math.hypot(x + 0.5 - 30, y + 0.5 - top - half) < half);
    layer(image, (one) => cover(one, 3, 3, 57, 77, (x, y) => (arch(x, y, 26, 4) ? tone(DARK, 3.6 - (x - 3) / 26) : null)));
    // Le néon court autour de l'arche.
    const neon = [pink, yellow, teal, violet];
    cover(image, 6, 6, 54, 74, (x, y) => {
      if (!arch(x, y, 23, 7) || arch(x, y, 18.4, 11.6)) return null;
      const c = neon[(Math.floor(y / 9) + frame) % 4];
      return arch(x, y, 21.6, 8.4) && !arch(x, y, 19.8, 10.2) ? c[5] : c[3];
    });
    cover(image, 11, 11, 49, 74, (x, y) => (arch(x, y, 18.4, 11.6) ? (y < 36 ? mix('#3a2b6e', '#ff9ac0', (y - 11) / 40) : tone(DARK, 2.4)) : null));
    disc(image, 30, 26, 9, 5, (x, y, u, v) => (Math.hypot(u, v) < 0.3 ? coral[3] : Math.hypot(u, v) > 0.6 && (Math.atan2(v, u) + frame * 0.8 + 9) % 1.6 < 0.4 ? '#6d6c88' : '#1c1628'));
    layer(image, (one) => cover(one, 14, 38, 46, 46, (x, y) => (y > 42 && x % 4 === 1 ? coral[3] : x % 8 === 7 ? DARK[2] : CREAM[4])));
    layer(image, (one) => cover(one, 15, 51, 45, 72, (x, y) => ((x + y) % 4 === 0 || (x - y + 80) % 4 === 0 ? gold[4] : gold[1])));
    const [nx, ny] = [[7, 14], [51, 8], [8, 6], [50, 16]][frame];
    pixels(image, nx, ny - 5, ['.aa', '.a.', 'aa.', 'aa.'], { a: '#ffffff' });
    return image;
  });
/** Miaouss porte-bonheur : une patte qui salue, une pièce dans l'autre. */
const luckycat = () =>
  sheet(44, 54, 2, 1, (image, wave) => {
    layer(image, (one) => { for (let k = 5; k >= 0; k--) one.ellipse(22, 45 + k, 17, 5.6, tone(coral, k ? 2 : 3.6)); });
    layer(image, (one) => one.ellipse(22, 36, 12, 11, ball(CREAM, 4.2, 0.9)));
    layer(image, (one) => {
      for (const s of [-1, 1]) one.polygon([[22 + s * 14, 3], [22 + s * 14, 16], [22 + s * 4, 10]], (x, y) => (Math.abs(x - 22 - s * 11) < 2 && y > 7 ? pink[3] : '#3b2742'));
      one.ellipse(22, 18, 15, 11.6, ball(CREAM, 4.2, 0.9));
    });
    layer(image, (one) => one.ellipse(22, 8, 4, 5.4, ball(gold, 3.6)));
    for (const x of [15, 26]) pixels(image, x, 17, ['.kk', 'k..'], { k: INK });
    pixels(image, 19, 22, ['k..k..k', '.kk.kk.'], { k: INK });
    for (const s of [-1, 1]) for (const dy of [0, 4]) image.line(22 + s * 9, 22 + dy, 22 + s * 17, 20 + dy * 1.6, '#8b6a63');
    layer(image, (one) => cover(one, 13, 28, 31, 32, (x, y) => tone(coral, 3.4 - (x - 13) * 0.07)));
    disc(image, 22, 33, 2.6, 2.6, ball(gold, 3.4));
    const [px, py] = wave ? [37, 21] : [36, 26];
    layer(image, (one) => { one.stroke([31, 36], [38, 34], [px, py + 3], 4, 4, CREAM[4]); one.ellipse(px, py, 5, 5, ball(CREAM, 4.4, 0.8)); });
    layer(image, (one) => one.ellipse(12, 39, 6, 7, (x, y, u, v) => (Math.hypot(u, v) > 0.74 ? gold[2] : Math.abs(u) < 0.2 ? gold[2] : gold[4])));
    return image;
  });
const musicbox = () => {
  const image = new Raster(48, 52);
  block(image, 5, 50, 38, 10, 13, (x, y) => (x < 2 || x > 35 || y < 2 || y > 7 ? tone(violet, 3.6) : '#5c1d4a'), (x, y) => (y > 3 && y < 10 && (x + y) % 7 === 0 ? gold[4] : tone(violet, 3 - x / 24 + (y === 0 ? 1 : 0))));
  layer(image, (one) => cover(one, 5, 11, 43, 28, (x, y) => (x < 8 || x > 39 || y < 14 ? tone(violet, 3.8 - (x - 5) / 30) : mix('#ffd8ea', '#f7a8cc', (y - 14) / 14))), violet[0]);
  // Une petite Mélofée qui tourne sur son ressort.
  image.rect(23, 25, 2, 8, IRON[4]);
  layer(image, (one) => { one.ellipse(24, 20, 6.4, 6, ball(pink, 4, 0.9)); one.ellipse(18, 15, 2.4, 3, pink[3]).ellipse(30, 15, 2.4, 3, pink[3]); }, pink[0]);
  image.set(22, 20, INK).set(26, 20, INK).set(24, 22, coral[3]);
  image.line(43, 41, 46, 41, gold[3]).set(46, 39, gold[4]).set(46, 40, gold[4]);
  pixels(image, 37, 2, ['.aaa', '.a.a', 'aa.a', 'aaaa', '..aa'], { a: gold[3] });
  pixels(image, 8, 4, ['.aa', '.a.', 'aa.', 'aa.'], { a: pink[3] });
  return image;
};

// ── Murs et sols : des carreaux à répéter ────────────────────────────────────

const tile = (paint, w = 32, h = 32) => () => cover(new Raster(w, h), 0, 0, w, h, paint);
const papered = (paper, motif) => tile((x, y) => motif(x % 16, y % 16, (x >> 4) + (y >> 4)) ?? paper[(x >> 3) % 2]);
const WALLS = {
  wall_plain: papered(['#f3e0b8', '#efd8aa'], (x, y, k) => (k % 2 === 0 && Math.abs(x - 8) + Math.abs(y - 8) < 2 ? '#dcb67c' : null)),
  wall_sky: papered(['#a9d8f0', '#a9d8f0'], (x, y, k) => (k % 2 === 0 ? (Math.hypot(x - 5, y - 8) < 3.2 || Math.hypot(x - 9.5, y - 7) < 4 || Math.hypot(x - 13, y - 9) < 2.6) && y < 11 ? (y > 8 ? '#dceff8' : '#ffffff') : null : x === 8 && y === 8 ? '#fff3b0' : null)),
  wall_leaf: papered(['#cfe3b4', '#c6dcaa'], (x, y, k) => {
    const [dx, dy] = k % 2 ? [x - 8, y - 8] : [8 - x, y - 8];
    const leaf = Math.abs(dx - dy) < 5 - Math.abs(dx + dy) * 0.45 && Math.abs(dx + dy) < 11;
    return leaf ? (Math.abs(dx - dy) < 1 ? '#6d9f4a' : '#8fbc62') : null;
  }),
  wall_rose: papered(['#f8d3da', '#f4c6d0'], (x, y, k) => {
    if (k % 2) return x === 8 && y === 8 ? '#e79bb0' : null;
    const [dx, dy] = [x - 8, y - 8];
    const d = Math.hypot(dx, dy);
    if (d < 1.4) return '#ffe48d';
    if (d < 4.6 + Math.cos(Math.atan2(dy, dx) * 5) * 1.2) return d > 3 ? '#d9607f' : '#ee8ba2';
    return Math.abs(dx - dy) < 1.5 && d < 8 && dy > 0 ? '#7fae5c' : null;
  }),
};
const plank = (colors, base) => tile(boards(colors, { board: 8, top: 0, seed: 9, base }), 64, 32);
const FLOORS = {
  floor_wood: plank(WOOD, 4),
  floor_light: plank(ramp('#8a6a4c #a98762 #c5a47a #d9bd93 #e8d1ab #f3e2c3 #fbf1dc'), 4),
  floor_tiles: tile((x, y) => {
    const [i, j] = [x >> 4, y >> 4];
    const [k, l] = [x % 16, y % 16];
    const isDark = (i + j) % 2;
    if (k === 15 || l === 15) return '#8a7f9a';
    return isDark ? (k === 0 || l === 0 ? '#8fc4c9' : '#6fa9b3') : k === 0 || l === 0 ? '#ffffff' : '#ece5dc';
  }),
  floor_carpet: tile((x, y) => {
    const n = hash(x, y, 3);
    const dot = Math.hypot((x % 16) - 8, (y % 16) - 8) < 1.6 && ((x >> 4) + (y >> 4)) % 2 === 0;
    return dot ? '#f3b7cd' : n > 0.8 ? '#b06a92' : n < 0.2 ? '#985679' : '#a45f86';
  }),
};

/** Une capsule : une moitié de couleur, l'autre transparente ; la dernière est toute en or. */
export const capsule = () => sheet(34, 31, 5, 1, (image, cell) => {
  const [color, dome] = [[violet, GLASS], [coral, GLASS], [teal, GLASS], [orange, GLASS], [gold, gold]][cell];
  disc(image, 17, 15.5, 14.6, 14.2, (x, y, u, v) => {
    const slant = v + u * 0.25;
    if (Math.abs(slant) < 0.09) return CREAM[4];
    if (slant > 0) return tone(color, 3.4 - u - v * 0.8);
    return tone(dome, 3 - u * 0.8 - v);
  });
  image.ellipse(16, 10, 5, 4, gold[1]).ellipse(16, 10, 4, 3, gold[4]).rect(15, 7, 2, 7, coral[3]);
  image.set(8, 9, '#ffffff').set(9, 8, '#ffffff').set(10, 7, '#ffffff').set(8, 10, '#ffffff');
  return image;
});

/** Le même objet, coulé dans l'or ; l'eau et les contours restent. */
const gilded = (draw) => () => {
  const image = draw();
  for (let y = 0; y < image.height; y++)
    for (let x = 0; x < image.width; x++) {
      const [r, g, b, a] = image.get(x, y);
      const light = (r * 0.3 + g * 0.59 + b * 0.11) / 255;
      if (a === 255 && light > 0.17 && !(b > r + 45)) image.set(x, y, light > 0.975 ? '#fff6c8' : tone(gold, light * 5.2 - 0.8));
    }
  return image;
};

/** Un festidollar : un petit billet rose, plié d'un clin d'œil. */
export const bill = () => {
  const image = new Raster(16, 16);
  layer(image, (one) => {
    cover(one, 3, 2, 15, 9, (x) => tone(pink, 2.4));
    cover(one, 1, 5, 14, 13, (x, y) => (x === 1 || x === 13 || y === 5 || y === 12 ? pink[4] : tone(pink, 3.2)));
  });
  image.ellipse(7.5, 9, 2.8, 2.8, CREAM[4]);
  pixels(image, 6, 7, ['.a.', 'aaa', 'aaa', 'a.a'], { a: pink[1] });
  return image;
};

/** Sous la neige. */
export const FURNISH_SNOW = { yard_statue_winter: () => snowOn(statue()), yard_flags_winter: () => snowOn(flags(), 1), yard_trampoline_winter: () => snowOn(trampoline(), 1) };

/** Le PC : un écran sur son meuble, une Poké Ball au repos. */
const PC = [52, 74];
const pc = () =>
  sheet(...PC, 4, 1, (image, frame) => {
    block(image, 5, 72, 42, 12, 20, (x) => tone(IRON, 4.6 - (x > 38 ? 1 : 0)), (x, y) => (y > 5 && y < 16 && x > 5 && x < 36 ? (y === 6 || x === 6 ? IRON[1] : tone(coral, 3 - x / 40)) : tone(IRON, 3.6 - x / 30 - (y > 17 ? 1 : 0))));
    image.rect(24, 62, 4, 2, gold[4]);
    // Clavier, puis l'écran allumé.
    layer(image, (one) => cover(one, 11, 43, 41, 50, (x, y) => ((x + y) % 3 === 0 ? IRON[2] : IRON[5])));
    layer(image, (one) => cover(one, 6, 4, 46, 40, (x, y) => (y < 7 ? tone(coral, 4) : tone(coral, 3.4 - (x - 6) / 24))));
    cover(image, 10, 9, 42, 34, (x, y) => (x === 10 || y === 9 ? INK : (y + frame * 2) % 8 === 0 ? '#5fb8d8' : mix('#2d6f9e', '#57b3d6', (x + y - 19) / 57)));
    image.ellipse(26, 21, 8, 8, (x, y, u, v) => (Math.hypot(u, v) > 0.86 ? '#eafaff' : Math.hypot(u, v) < 0.3 ? (frame % 4 === 3 ? '#ffe873' : '#eafaff') : Math.abs(v) < 0.14 ? '#eafaff' : v < 0 ? '#ff9a9a' : '#bfe9f6'));
    image.rect(39, 36, 3, 2, frame % 2 ? '#8dffa5' : '#3f8f58').rect(12, 36, 8, 1, coral[1]);
    return image;
  });
/** La sortie : un paillasson, au bas de la pièce. */
const door = () => {
  const image = new Raster(56, 26);
  layer(image, (one) => cover(one, 2, 2, 54, 26, (x, y) => (x < 5 || x > 50 || y < 5 ? tone(green, 2 + ((x + y) % 2) * 0.6) : tone(green, 3 + ((x * 3 + y) % 4 === 0 ? 0.8 : 0)))), green[0]);
  pixels(image, 20, 9, ['.......aa.......', '.......aa.......', '.......aa.......', '.......aa.......', '....a..aa..a....', '....aaaaaaaa....', '.....aaaaaa.....', '......aaaa......', '.......aa.......'], { a: CREAM[4] });
  return image;
};

/** Identifiant → dessin, dans environment/. */
export const FURNISH = {
  yard_statue: statue,
  gold_statue: gilded(statue),
  gold_fountain: gilded(fountain),
  gold_luckycat: gilded(luckycat),
  yard_flags: flags,
  yard_trampoline: trampoline,
  yard_fountain: fountain,
  home_pc: pc,
  home_door: door,
  home_rug: rug,
  home_mat: mat,
  home_plant: plant,
  home_stool: stool,
  home_table: table,
  home_lamp: lamp,
  home_shelf: shelf,
  home_basket: basket,
  home_sofa: sofa,
  home_bed: bed,
  home_fireplace: fireplace,
  home_picture: picture,
  home_clock: clock,
  home_window: pane,
  home_lights: lights,
  home_globe: globe,
  home_gumball: gumball,
  home_jukebox: jukebox,
  home_luckycat: luckycat,
  home_musicbox: musicbox,
  ...WALLS,
  ...FLOORS,
};

const cast = (draw, half, back) => () => draw(new Shade()).soften(1).touch((t) => t.box([-half, half], [1, back], [0, 1])).image();
export const FURNISH_SHADOWS = {
  yard_statue: cast((s) => s.box([-18, 18], [2, 14], [0, 9]).box([-12, 12], [4, 11], [9, 21]).ball(0, 8, 40, 17, 17), 18, 12),
  yard_flags: cast((s) => {
    const at = (t) => [lerp(-43, 43, t), 4, 47 - Math.sin(t * Math.PI) * 13];
    for (let i = 0; i < 7; i++) { const [x, d, h] = at((i + 0.5) / 7); s.solid([[x - 5, d, h], [x + 5, d, h], [x, d, h - 13]]); }
    for (let i = 0; i < 14; i++) s.bar(at(i / 14), at((i + 1) / 14), 0.8);
    return s.box([-47, -42], [2, 6], [0, 52]).box([43, 48], [2, 6], [0, 52]);
  }, 46, 5),
  yard_trampoline: () => new Shade().drum(0, 16, 36, 12, 18).box([-27, -23], [4, 8], [0, 14]).box([23, 27], [4, 8], [0, 14]).soften(1).touch((t) => t.box([-27, -23], [4, 8], [0, 1]).box([23, 27], [4, 8], [0, 1]).box([-12, -8], [1, 4], [0, 1]).box([8, 12], [1, 4], [0, 1])).image(),
  yard_fountain: () => new Shade().drum(0, 22, 49, 0, 15, 49, 0.4).drum(0, 22, 24, 44, 50, 24, 0.4).drum(0, 22, 6, 0, 80).soften(1).touch((t) => t.drum(0, 22, 49, 0, 1, 49, 0.4)).image(),
  home_pc: cast((s) => s.box([-21, 21], [2, 16], [0, 22]).box([-19, 19], [8, 18], [22, 62]), 20, 14),
  home_plant: cast((s) => s.drum(0, 5, 8, 0, 18).ball(0, 6, 32, 15, 15), 7, 8),
  home_stool: cast((s) => s.drum(0, 8, 15, 10, 18), 12, 12),
  home_table: cast((s) => s.box([-35, 35], [2, 22], [14, 20]).box([-28, -23], [2, 6], [0, 16]).box([24, 29], [2, 6], [0, 16]), 30, 18),
  home_lamp: cast((s) => s.drum(0, 5, 10, 0, 3).bar([0, 5, 0], [0, 5, 48], 2).drum(0, 5, 15, 46, 72, 8), 9, 9),
  home_shelf: cast((s) => s.box([-32, 32], [2, 14], [0, 74]), 32, 12),
  home_basket: cast((s) => s.drum(0, 13, 27, 0, 11), 22, 22),
  home_sofa: cast((s) => s.box([-44, 44], [2, 26], [4, 28]).box([-41, 41], [22, 30], [4, 50]), 42, 24),
  home_bed: cast((s) => s.box([-31, 31], [4, 62], [4, 14]).box([-31, 31], [62, 68], [0, 34]), 30, 60),
  home_fireplace: cast((s) => s.box([-38, 38], [2, 14], [0, 62]), 38, 12),
  home_globe: cast((s) => s.drum(0, 6, 14, 0, 10).ball(0, 6, 26, 16, 16), 13, 11),
  home_gumball: cast((s) => s.drum(0, 6, 13, 0, 5).bar([0, 6, 0], [0, 6, 16], 4).drum(0, 6, 11, 16, 32).ball(0, 6, 46, 16, 16), 11, 10),
  home_jukebox: cast((s) => s.box([-26, 26], [2, 16], [0, 48]).ball(0, 9, 48, 25, 25), 26, 14),
  home_luckycat: cast((s) => s.drum(0, 6, 16, 0, 6).ball(0, 6, 15, 12, 11).ball(0, 6, 33, 14, 11), 14, 11),
  home_musicbox: cast((s) => s.box([-19, 19], [2, 14], [0, 13]).box([-19, 19], [12, 14], [13, 36]), 19, 12),
};
