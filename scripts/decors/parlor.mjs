// Les meubles et bibelots les plus travaillés de la maison : tissu capitonné, osier, bois tourné.
import { Raster, clamp, cover, INK, mix, TAU, valueNoise } from './kit.mjs';
import { LEAF, foliage, pixels, ramp } from './art.mjs';
import { hash } from './build.mjs';
import { CREAM, PAINT } from './fair.mjs';
import { layer } from './objects.mjs';
import { lathe, OAK, orb, round, tone, turned } from './yard.mjs';

const { coral, blue, yellow, violet, pink, teal, orange, navy, gold } = PAINT;
const BRASS = ramp('#4a2413 #8a4f1d #c47f26 #e8ac38 #f9d264 #ffec9e #fffbe0');
const WICKER = ramp('#4a2618 #7d4a26 #aa7036 #cd9549 #e6b96b #f6d999 #fff0cb');

/** Tissu rembourré : bombé, avec quelques plis. `x0…x1`, `y0…y1` : l'étendue du coussin. */
const padded =
  (colors, x0, y0, x1, y1, base = 3, seed = 1) =>
  (x, y) => {
    const [u, v] = [((x + 0.5 - x0) / (x1 - x0)) * 2 - 1, ((y + 0.5 - y0) / (y1 - y0)) * 2 - 1];
    if (u ** 6 + v ** 6 > 1.25) return null;
    const edge = Math.max(Math.abs(u) ** 5, Math.abs(v) ** 5);
    return tone(colors, base - u * 0.45 - v * 0.75 - edge * 1.1 + (v < -0.55 && v > -0.9 ? 0.6 : 0) + valueNoise(x / 5, y / 3.4, seed) * 0.55);
  };

/** Un pouf à côtes, son bouton, ses pieds tournés. */
const stool = () => {
  const image = new Raster(44, 38);
  for (const [x, foot] of [[9, 32], [35, 32], [22, 37]]) lathe(image, x, foot, [[0, 1.6], [2, 2.6], [5, 2], [12, 2.8]], turned(OAK, { base: 3.2 }));
  lathe(image, 22, 30, [[0, 17], [3, 19], [8, 20], [12, 18.6], [15, 15], [17, 10], [18, 3]], ({ u, v, a, h, slope }) => {
    if (h < 3) return tone(gold, 3 + round(u) * 2.4 + (Math.round(a * 34) % 2 ? -1.2 : 0));
    const turn = (Math.atan2(v, u) / TAU) * 14 + 14;
    const f = Math.abs((turn % 1) - 0.5) * 2;
    return tone(pink, 2.7 + round(u) * 1.8 + clamp(slope, 0, 1) * 0.9 - (h > 12 ? v * 0.5 : 0) + (f > 0.86 ? -1.3 : f < 0.4 ? 0.3 : 0));
  }, { flat: 0.42, ink: pink[0] });
  layer(image, (one) => one.ellipse(22, 7.4, 2.6, 1.9, orb(BRASS, 4, 1, 0)), BRASS[1]);
  return image;
};

/** Une table de ferme : pieds tournés, plateau épais, nappe brodée, bouquet et tartelettes. */
const table = () => {
  const image = new Raster(84, 74);
  const post = [[0, 2], [2, 3], [4, 2.2], [12, 3.4], [15, 2.4], [22, 3.6]];
  for (const x of [15, 69]) lathe(image, x, 62, post, turned(OAK, { base: 2.4 }));
  for (const x of [9, 75]) lathe(image, x, 73, post, turned(OAK, { base: 3.4, seed: x }));
  layer(image, (one) => cover(one, 6, 53, 78, 59, (x, y) => tone(OAK, 2.2 - (x - 6) / 70 - (y > 57 ? 0.8 : 0) + valueNoise(x / 6, y, 3) * 0.6)));
  // Le plateau : cinq planches vues de dessus, puis leur chant.
  layer(image, (one) => {
    cover(one, 2, 26, 82, 50, (x, y) => {
      if ((x < 4 || x > 79) && (y < 28 || y > 47)) return null;
      const k = (y - 26) % 5;
      return tone(OAK, (k === 4 ? 2 : k === 0 ? 5.2 : 4.4) - (x - 2) / 80 + valueNoise(x / 8, y / 1.4, 5) * 0.9 - (hash(Math.floor(y / 5), Math.floor((x + (y - 26 > 9 ? 30 : 0)) / 46)) > 0.6 ? 0.5 : 0));
    });
    cover(one, 2, 50, 82, 55, (x, y) => tone(OAK, (y === 50 ? 4.8 : y === 54 ? 1.4 : 3) - (x - 2) / 70 + valueNoise(x / 7, y, 8) * 0.6));
  });
  // La nappe retombe devant en pointe dentelée.
  layer(image, (one) => cover(one, 23, 26, 61, 66, (x, y) => {
    const u = Math.abs(x + 0.5 - 42) / 19;
    const lower = 63 - u * 9 + (x % 4 < 2 ? 0 : -1.4);
    if (y > lower) return null;
    if (y > lower - 3) return tone(coral, y < 51 ? 3.4 : 2.6);
    const [k, l] = [Math.abs(((x - 23) % 12) - 6), Math.abs(((y - 26) % 9) - 4)];
    return k + l < 2 ? tone(coral, 3.6) : k + l === 3 && k > 0 ? tone(pink, 4) : tone(CREAM, (y < 50 ? 4.4 : y < 52 ? 5 : 3) - (x - 23) / 60 + (y > 52 ? Math.sin(x / 2.6) * 0.5 : 0));
  }), CREAM[0]);
  // Le bouquet, dans un vase de faïence bleue.
  image.ellipse(38, 42, 8, 2.6, '#2a163655');
  lathe(image, 33, 44, [[0, 4], [4, 6], [8, 5.6], [12, 3], [14, 4]], ({ u, h }) => (h === 7 ? tone(CREAM, 4 + round(u)) : tone(blue, 2.8 + round(u) * 2.6)));
  layer(image, (one) => foliage(one, [[27, 24, 5, 4], [39, 24, 5, 4], [33, 22, 6, 5]], LEAF.summer, 3, { gap: 2.6 }), LEAF.summer[0]);
  for (const [x, y, c] of [[25, 18, coral], [33, 11, yellow], [41, 17, pink], [29, 23, violet], [37, 23, orange]])
    layer(image, (one) => one.fill(x - 6, y - 6, x + 6, y + 6, (px, py) => Math.hypot(px - x, py - y) < 4 + Math.cos(Math.atan2(py - y, px - x) * 5) * 0.9, (px, py, u, v) => (Math.hypot(u, v) < 0.27 ? BRASS[4] : tone(c, 3.7 - u - v + (Math.hypot(u, v) > 0.5 ? 0.4 : -0.6)))), c[0]);
  // Deux tartelettes sur leur assiette.
  layer(image, (one) => one.ellipse(55, 42, 9, 4.6, (x, y, u, v) => tone(CREAM, Math.hypot(u, v) > 0.82 ? 5 : 3.6 - u * 0.4)), CREAM[0]);
  for (const [x, y] of [[52, 39], [58, 41]]) {
    lathe(image, x, y + 3, [[0, 3.2], [3, 4.2]], ({ u, a }) => tone(BRASS, 3 + round(u) * 2 + (Math.round(a * 14) % 2 ? -0.8 : 0)), { cap: (u, v) => tone(coral, 3.4 - u - v) });
    image.set(x - 1, y - 2, '#ffffff').set(x + 1, y - 1, LEAF.summer[4]);
  }
  return image;
};

/** Un lampadaire de salon : pied de bois tourné, abat-jour plissé, frange et tirette. */
const lamp = () => {
  const image = new Raster(42, 84);
  lathe(image, 21, 82, [[0, 11], [2, 11], [4, 8], [5, 3.4], [8, 2.4], [12, 3.6], [16, 2.2], [30, 1.8], [34, 3.2], [37, 1.8], [50, 1.6]], turned(OAK, { base: 3.6, seed: 4 }));
  image.line(29, 36, 29, 45, BRASS[2]);
  layer(image, (one) => one.ellipse(29.5, 46.5, 1.8, 2, orb(BRASS, 4, 1, 0)));
  const SHADE = ramp('#a35a2a #d98a3c #f3b557 #fdd67e #ffedae #fffbe3');
  lathe(image, 21, 42, [[0, 18.5], [30, 9.5]], ({ u, a, h }) => {
    if (h < 3) return tone(coral, 2.8 + round(u) * 2.2 + (Math.round(a * 40) % 2 ? -1 : 0.4));
    if (h > 27) return tone(coral, 3 + round(u) * 2);
    const f = (a * 13) % 1;
    return tone(SHADE, 3.5 + round(u) * 1.6 + (f < 0.16 ? -1.1 : f < 0.45 ? 0.5 : 0) - Math.abs(h - 13) / 14);
  }, { flat: 0.24, cap: (u, v) => (Math.hypot(u, v) > 0.8 ? coral[3] : '#fff7cf') });
  layer(image, (one) => one.ellipse(21, 5, 2, 2.4, orb(BRASS, 4, 1, 0)));
  return image;
};

/** Un panier d'osier tressé, un gros coussin et une couverture. */
const basket = () => {
  const image = new Raster(68, 46);
  const cx = 34;
  const weave = ({ u, a, h }) => {
    const turn = a * 17 + (Math.floor(h / 3) % 2) * 0.5;
    const f = turn % 1;
    return tone(WICKER, 3 + round(u) * 2.4 + (h % 3 === 0 ? -1.4 : h % 3 === 2 ? 0.7 : 0) + (f < 0.14 ? -1.2 : f < 0.5 ? 0.6 : 0));
  };
  const braid = (u, v, x, y) => tone(WICKER, 4.3 - u * 0.7 + (((Math.atan2(v, u) / TAU) * 34 + 34) % 1 < 0.35 ? -1.5 : 0.3) + valueNoise(x, y, 2) * 0.3);
  const { top } = lathe(image, cx, 44, [[0, 25], [3, 28], [13, 32]], weave, { flat: 0.45, cap: braid });
  // L'intérieur : la paroi du fond, puis le coussin.
  layer(image, (one) => one.ellipse(cx, top, 27, 11.4, (x, y, u, v) => tone(WICKER, 1.2 + u * 0.8 + ((x + (y >> 1)) % 4 === 0 ? -0.8 : 0))), WICKER[0]);
  layer(image, (one) => one.ellipse(cx, top + 2.4, 25.6, 10, (x, y, u, v) => {
    const d = Math.hypot(u, v);
    const fold = Math.sin(Math.atan2(v, u) * 9 + 1) * (d > 0.45 ? 0.6 : 0);
    return tone(violet, 3.6 - u * 0.7 - v * 0.5 - (d < 0.5 ? 0.7 - d : 0) - (d > 0.9 ? 0.9 : 0) + fold);
  }), violet[0]);
  layer(image, (one) => one.ellipse(cx, top + 2, 1.8, 1.2, violet[1]), null);
  // La couverture à carreaux, qui déborde devant.
  layer(image, (one) => cover(one, 41, top - 2, 60, top + 20, (x, y) => {
    const k = x - 41;
    const start = top + 1 - (k - 9) ** 2 / 50;
    const end = top + 15 + Math.sin(k / 2.4) * 1.2 - k * 0.35;
    if (y < start || y > end) return null;
    if (y > end - 2) return x % 2 ? CREAM[4] : null;
    const check = (Math.floor(k / 4) + Math.floor((y - Math.floor(top)) / 4)) % 2;
    return tone(check ? coral : CREAM, 3.5 - k / 14 + Math.sin(k / 1.9) * 0.6 - (y > top + 7 ? 0.5 : 0));
  }), coral[0]);
  // Le bord tressé passe devant le coussin.
  cover(image, 0, top + 1, 41, top + 16, (x, y) => {
    const [u, v] = [(x + 0.5 - cx) / 32, (y + 0.5 - top) / 14.4];
    return Math.hypot(u, v) < 1 && Math.hypot((x + 0.5 - cx) / 27, (y + 0.5 - top) / 11.4) > 1 ? braid(u, v, x, y) : null;
  });
  return image;
};

/** Un canapé capitonné : dossier arrondi, assise profonde, accoudoirs roulés, pieds et socle de bois. */
const sofa = () => {
  const image = new Raster(104, 66);
  for (const x of [11, 92]) lathe(image, x, 65, [[0, 1.8], [2, 2.8], [7, 3]], turned(OAK, { base: 3.4 }));
  // Le dossier, bombé en haut, et ses boutons.
  layer(image, (one) => cover(one, 8, 1, 96, 42, (x, y) => {
    const u = (x + 0.5 - 52) / 44;
    const crest = 5 + Math.abs(u) ** 2.4 * 6 - 2 * Math.cos(u * 3);
    if (y < crest) return null;
    const k = y - crest;
    if (k < 5) return tone(teal, [2.6, 4.4, 4, 3.4, 1.4][Math.floor(k)] - u * 0.6);
    const [p, q] = [(x - 52) / 13 + (k - 10) / 13 + 20, (x - 52) / 13 - (k - 10) / 13 + 20];
    const [f, g] = [Math.abs((p % 1) - 0.5) * 2, Math.abs((q % 1) - 0.5) * 2];
    const deep = Math.max(f, g);
    return tone(teal, 3 - u * 0.6 + (deep > 0.88 ? -1.2 : deep < 0.5 ? 0.4 : 0) + (((p % 1) + (q % 1)) / 2 < 0.4 ? 0.5 : 0) - (y > 33 ? 1 : 0));
  }), teal[0]);
  for (const x of [26, 39, 52, 65, 78]) image.rect(x - 1, 16, 2, 2, teal[0]).set(x - 1, 16, teal[5]);
  // Deux gros coussins d'assise : le dessus, puis la tranche passepoilée.
  for (const [x0, x1, seed] of [[15, 52, 3], [52, 89, 7]])
    layer(image, (one) => {
      cover(one, x0, 30, x1, 45, padded(teal, x0 - 1, 29, x1 + 1, 47, 4, seed));
      cover(one, x0, 45, x1, 55, (x, y) => tone(teal, y === 45 ? 4.8 : y === 46 ? 1.4 : 2.7 - (x - x0) / 60 - (y - 46) * 0.12 + valueNoise(x / 4, y / 3, seed) * 0.4));
    }, teal[0]);
  layer(image, (one) => cover(one, 8, 55, 96, 60, (x, y) => tone(OAK, (y === 55 ? 5 : y === 59 ? 1.6 : 3.4) - (x - 8) / 60 + valueNoise(x / 7, y, 5) * 0.7)));
  // Les accoudoirs, roulés vers nous.
  for (const [x0, dim] of [[2, 0], [86, 0.7]])
    layer(image, (one) => {
      cover(one, x0, 21, x0 + 16, 58, (x, y) => {
        const k = (x + 0.5 - x0 - 8) / 8;
        if (y < 28) return Math.hypot(k, (y - 28) / 7) > 1 ? null : tone(teal, 4.5 - k * 0.7 - dim);
        if (y < 34) return tone(teal, 4.1 - k * 0.9 - dim);
        return Math.abs(k) > 0.86 ? null : tone(teal, 2.8 - k * 0.9 - dim - (y > 53 ? 0.8 : 0) + valueNoise(x / 3, y / 5, 4) * 0.4);
      });
      one.ellipse(x0 + 8, 34, 8, 7, (x, y, u, v) => {
        const d = Math.hypot(u, v);
        return tone(teal, (d > 0.8 ? 4.4 : d > 0.62 ? 1.6 : 3.4) - u * 0.7 - v * 0.6 - dim);
      });
      one.set(x0 + 8, 34, BRASS[4]).set(x0 + 7, 33, BRASS[6]).set(x0 + 8, 33, BRASS[4]).set(x0 + 7, 34, BRASS[3]);
    }, teal[0]);
  const pillow = (cx, cy, lean, c, trim) => layer(image, (one) => cover(one, cx - 13, cy - 12, cx + 13, cy + 12, (x, y) => {
    const [dx, dy] = [x + 0.5 - cx, y + 0.5 - cy];
    const [u, v] = [(dx + dy * lean) / 9.4, (dy - dx * lean) / 9];
    const pinch = 1 + 0.16 * (Math.abs(u * v));
    if (Math.max(Math.abs(u), Math.abs(v)) > pinch * (0.88 + 0.14 * Math.abs(u * v))) return null;
    if (Math.max(Math.abs(u), Math.abs(v)) > 0.82) return tone(trim, 3.8 - (u + v) * 0.6);
    return Math.abs(v) < 0.16 || Math.abs(u) < 0.16 ? tone(trim, 3.6 - (u + v) * 0.7) : tone(c, 3.6 - (u + v) * 0.9);
  }), c[0]);
  pillow(27, 26, 0.18, yellow, CREAM);
  pillow(76, 26, -0.2, coral, CREAM);
  return image;
};

/** Un lit de bois sculpté : tête cintrée, deux oreillers, un édredon en patchwork bien gonflé. */
const bed = () => {
  const image = new Raster(80, 110);
  // La tête de lit, ses lattes et sa corniche.
  layer(image, (one) => cover(one, 8, 2, 72, 46, (x, y) => {
    const u = (x + 0.5 - 40) / 32;
    const crest = 4 + u * u * 9;
    if (y < crest) return null;
    const k = y - crest;
    if (k < 5) return tone(OAK, [5.4, 4.8, 4.2, 3.4, 1.4][Math.floor(k)] - u * 0.5);
    const slat = (x - 8) % 8;
    return tone(OAK, 3.2 - u * 0.5 + (slat === 0 ? -1.9 : slat === 1 ? 0.8 : 0) - (k < 7 ? 0.8 : 0) + valueNoise(x * 1.2, y / 7, 6) * 0.9);
  }));
  layer(image, (one) => cover(one, 32, 13, 48, 27, (x, y) => { const [u, v] = [(x + 0.5 - 40) / 6.4, (20 - y - 0.5) / 5.6]; return (u * u + v * v - 0.72) ** 3 - u * u * v * v * v > 0 ? null : tone(coral, 3.4 - u + v * 0.6); }), OAK[0]);
  // Le matelas et les oreillers.
  layer(image, (one) => cover(one, 9, 34, 71, 94, (x) => tone(CREAM, 4 - (x - 9) / 45)), CREAM[1]);
  for (const [x0, x1, seed] of [[11, 40, 2], [40, 69, 5]]) layer(image, (one) => cover(one, x0, 32, x1, 50, padded(CREAM, x0, 32, x1, 50, 4.2, seed)), CREAM[0]);
  // L'édredon : chaque carré est bombé et surpiqué ; il retombe sur les côtés et au pied.
  const quilt = [blue, yellow, pink, teal, orange, violet];
  const motif = [['..a..', '.aaa.', 'aaaaa', '.aaa.', '..a..'], ['.a.a.', 'aaaaa', 'aaaaa', '.aaa.', '..a..'], ['a.a.a', '.aaa.', 'aaaaa', '.aaa.', 'a.a.a']];
  layer(image, (one) => cover(one, 4, 49, 76, 104, (x, y) => {
    const u = (x + 0.5 - 40) / 36;
    const lower = 100 + Math.sin(x / 3.4) * 1.4;
    if (y > lower || (Math.abs(u) > 0.93 && y < 53)) return null;
    const drape = Math.abs(u) > 0.87 ? -1.1 : 0;
    if (y < 57) return tone(CREAM, (y < 51 ? 5 : y > 55 ? 2.6 : 4.2) - u * 0.4 + drape + ((x + 1) % 6 === 0 && y > 53 ? -1.2 : 0));
    const hang = y > 91 ? -1 - (y - 91) * 0.06 : 0;
    const [i, j] = [Math.floor((x - 4) / 14.4), Math.floor((y - 57) / 11.4)];
    const [k, l] = [((x - 4) % 14.4) / 14.4, ((y - 57) % 11.4) / 11.4];
    const c = quilt[(i * 2 + j * 3) % 6];
    const edge = Math.min(k, 1 - k, l * 0.8, (1 - l) * 0.8);
    if (edge < 0.05) return tone(c, 1.2 + drape);
    if (edge > 0.1 && edge < 0.17 && (x + y) % 3 === 0) return tone(CREAM, 4 + drape + hang);
    if (motif[(i + j) % 3][Math.floor(l * 11.4) - 3]?.[Math.floor(k * 14.4) - 5] === 'a') return tone(CREAM, 4 - u * 0.4 + hang + drape);
    return tone(c, 3.5 - (k - 0.5) * 1.1 - (l - 0.5) * 1.5 - u * 0.3 + drape + hang + valueNoise(x / 4, y / 3, 9) * 0.4);
  }), navy[0]);
  // Le pied de lit, bas, laisse voir l'édredon.
  layer(image, (one) => cover(one, 8, 98, 72, 107, (x, y) => tone(OAK, (y < 100 ? 5.2 : y === 106 ? 1.4 : 3.3) - (x - 8) / 60 + valueNoise(x / 7, y, 3) * 0.8)));
  for (const x of [6, 74]) {
    lathe(image, x, 108, [[0, 3.4], [4, 4], [13, 4], [15, 3], [17, 4]], turned(OAK, { base: 3.6 }));
    layer(image, (one) => one.ellipse(x, 88, 3.8, 3.8, orb(BRASS, 3.9, x, 0.2)));
    layer(image, (one) => cover(one, x - 3, 14, x + 3, 50, (px, y) => tone(OAK, 4.8 - (px - x + 3) * 0.6 + valueNoise(px, y / 6, x) * 0.7)));
    layer(image, (one) => one.ellipse(x, 11, 4.6, 4.6, orb(BRASS, 3.9, x + 1, 0.2)));
  }
  return image;
};

/** Une boule à neige : l'auberge et ses sapins, sur un socle de bois et de laiton. */
const globe = () => {
  const image = new Raster(48, 56);
  lathe(image, 24, 55, [[0, 17], [3, 17], [4, 15], [9, 14], [10, 15.4], [12, 15.4]], (at) => (at.h > 3 && at.h < 10 ? (at.h > 5 && at.h < 8 && Math.round(at.a * 20) % 2 ? BRASS[4] : turned(OAK, { base: 3 })(at)) : tone(BRASS, 3.4 + round(at.u) * 2.8)), { flat: 0.26 });
  const [cx, cy, r] = [24, 22, 20];
  const inside = (x, y, grow = 0) => Math.hypot(x + 0.5 - cx, y + 0.5 - cy) < r - 1.4 + grow;
  layer(image, (one) => one.ellipse(cx, cy, r, r, (x, y, u, v) => mix('#35589f', '#a7daf4', clamp(0.55 - v * 0.45 - (Math.hypot(u, v) > 0.88 ? 0.35 : 0), 0, 1))));
  cover(image, 4, 0, 44, 44, (x, y) => (inside(x, y) && y > 21 + Math.sin(x / 4.4) * 2.4 ? '#6f97c8' : null));
  const SNOW = ramp('#8fb3da #b9d3ec #dbeaf8 #f3f9fe #ffffff');
  cover(image, 4, 24, 44, 44, (x, y) => (inside(x, y) && y > 29 + Math.sin(x / 5) * 1.3 ? tone(SNOW, 3.6 - (y - 29) * 0.16 - (x - 24) * 0.04 + valueNoise(x / 2, y / 2, 4) * 0.5) : null));
  for (const [x, y, s] of [[12, 32, 1], [36, 33, 1.15], [31, 29, 0.75]])
    layer(image, (one) => { one.rect(x - 1, y, 2, 2, OAK[2]); for (const [dy, w] of [[0, 4.6], [-4, 3.6], [-8, 2.5]]) one.polygon([[x - w * s, y + dy * s], [x, y + (dy - 5.4) * s], [x + w * s, y + dy * s]], (px, py) => (py < y + (dy - 3.4) * s ? '#ffffff' : LEAF.summer[px < x ? 4 : 2])); }, LEAF.summer[0]);
  layer(image, (one) => { cover(one, 17, 24, 29, 35, (x, y) => tone(orange, 4.6 - (x - 17) * 0.13 - ((y - 24) % 4 === 3 ? 1 : 0))); one.polygon([[14, 25], [23, 14], [32, 25]], (x, y) => (y < 17 + Math.abs(x - 23) * 0.9 ? '#ffffff' : tone(coral, x < 23 ? 3.6 : 2.6))); });
  image.rect(21, 29, 4, 6, OAK[1]).set(24, 32, BRASS[5]).rect(18, 27, 2, 3, '#ffe88f').rect(26, 27, 2, 3, '#ffe88f').rect(27, 12, 2, 5, OAK[3]);
  for (let i = 0; i < 26; i++) { const [x, y] = [6 + Math.floor(hash(i, 3) * 36), 4 + Math.floor(hash(i, 8) * 26)]; if (inside(x, y, -1)) image.set(x, y, '#ffffff'); }
  for (let i = 0; i < 40; i++) { const a = 2.6 + (i / 40) * 1.6; for (const w of [15.4, 16.4]) image.set(Math.round(cx + Math.cos(a) * w), Math.round(cy + Math.sin(a) * w), i > 8 && i < 32 ? '#ffffffd0' : '#ffffff70'); }
  return image;
};

/** Une boîte à musique ouverte : velours, miroir, et une petite Mélofée sur son ressort. */
const musicbox = () => {
  const image = new Raster(56, 62);
  // Le couvercle, renversé en arrière, et son miroir.
  layer(image, (one) => cover(one, 6, 9, 50, 40, (x, y) => {
    const u = (x + 0.5 - 28) / 22;
    if (y < 10 + u ** 4 * 5) return null;
    const rim = Math.min(x - 6, 49 - x, y - 10 - u ** 4 * 5);
    return rim < 1 ? tone(violet, 4.6) : rim < 4 ? tone(violet, 3 - u * 0.6) : rim < 5 ? BRASS[4 - (x > 28 ? 1 : 0)] : mix('#f9c9e2', '#a98bd8', clamp((y - 14) / 24 + (Math.abs(x + y - 44) < 4 ? -0.5 : 0) + (Math.abs(x + y - 52) < 1.4 ? -0.4 : 0), 0, 1));
  }), violet[0]);
  // La boîte : velours au fond, devant marqueté.
  layer(image, (one) => {
    cover(one, 4, 34, 52, 45, (x, y) => (x < 6 || x > 49 || y > 43 ? tone(violet, 4.7 - (x - 4) / 60) : tone(ramp('#3b0f33 #5c1d4a #7f2a60 #a33c7c'), 1 + (y - 34) / 5 + valueNoise(x / 3, y / 2, 2) * 0.6)));
    cover(one, 4, 45, 52, 60, (x, y) => {
      const [k, l] = [x - 4, y - 45];
      if (l === 0) return BRASS[5];
      if (l === 14 || l === 1) return BRASS[l === 1 ? 2 : 1];
      if (k < 3 || k > 44) return tone(BRASS, 3.6 - k / 40);
      const d = Math.abs(((k - 0) % 12) - 6) / 6 + Math.abs(l - 7.5) / 5;
      return d < 0.42 ? tone(CREAM, 4) : d < 0.72 ? tone(pink, 3.2) : tone(violet, 2.8 - k / 40 + valueNoise(x / 4, y / 3, 6) * 0.5);
    });
  }, violet[0]);
  layer(image, (one) => one.ellipse(28, 53, 3.4, 3.4, orb(BRASS, 4, 2, 0)));
  image.rect(28, 52, 1, 3, INK);
  // Le ressort, puis la danseuse.
  for (let k = 0; k < 6; k++) image.set(26 + (k % 2 ? 0 : 3), 40 - k, BRASS[5]).set(27, 40 - k, BRASS[3]).set(28, 40 - k, BRASS[4]);
  layer(image, (one) => {
    for (const s of [-1, 1]) {
      one.polygon([[28 + s * 3, 18], [28 + s * 9, 13], [28 + s * 8, 21]], (x, y) => (y < 16 ? OAK[2] : tone(pink, 3.6)));
      one.ellipse(28 + s * 8.4, 28, 2.6, 2, pink[4]);
      one.ellipse(28 + s * 3.4, 34, 2.8, 2, tone(pink, 2.8));
    }
    one.ellipse(28, 26, 8, 8.4, orb(pink, 3.9, 3, 0));
  }, pink[0]);
  image.ellipse(28, 30, 4.4, 3.6, pink[5]);
  pixels(image, 25, 23, ['kk..kk', 'kw..kw', 'kk..kk', '......', '..rr..'], { k: '#2f1722', r: coral[2], w: '#ffffff' });
  image.rect(23, 28, 2, 1, coral[4]).rect(31, 28, 2, 1, coral[4]);
  pixels(image, 26, 16, ['..pp', '.pdp', '..p.', '.p..'], { p: pink[4], d: pink[2] });
  // La manivelle et deux notes.
  layer(image, (one) => one.rect(52, 50, 2, 2, BRASS[4]).rect(53, 46, 1, 5, BRASS[3]));
  image.ellipse(54, 45.5, 1.4, 1.4, coral[3]);
  pixels(image, 44, 1, ['.aaaa', '.a..a', '.a..a', 'aa.aa', 'aa.aa'], { a: gold[3] });
  pixels(image, 6, 2, ['.aa', '.a.', '.a.', 'aa.', 'aa.'], { a: pink[3] });
  return image;
};

export const PARLOR = { home_stool: stool, home_table: table, home_lamp: lamp, home_basket: basket, home_sofa: sofa, home_bed: bed, home_globe: globe, home_musicbox: musicbox };
