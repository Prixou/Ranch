// Au large de la plage : le long ponton, les îlots et leurs trouvailles, puis le récif que la marée découvre.
import { Raster, cover, random, sheet, valueNoise } from './kit.mjs';
import { LEAF, pixels, ramp } from './art.mjs';
import { layer, rock, ROCKS } from './objects.mjs';
import { Shade } from './shade.mjs';
import { BLEACH, pier, TINTS } from './shore.mjs';
import { shade, STONE } from './build.mjs';
import { crown } from './trees.mjs';
import { lathe, round, tone } from './yard.mjs';

const { coral, blue, yellow, violet, green } = TINTS;
const ROPE = ramp('#5c3b2c #96693f #cfa161 #f2d597');
const SNOW_ROCK = ramp('#2d3a5e #51638f #7c8fb8 #a7b8d6 #d9e6f4 #f4f9fd #ffffff');

/** Le ponton du large, à la suite de la jetée : [longueur, largeur]. */
const PONTOON = [372, 104];
const pontoon = () => pier(...PONTOON, 7);

// ── La passerelle de corde ───────────────────────────────────────────────────
const BRIDGE = [352, 66];
/** Elle relie deux îlots, d'ouest en est : des planches de bout, deux mains courantes de corde, des pieux dans l'eau. */
const bridge = () => {
  const [w, h] = BRIDGE;
  const image = new Raster(w, h);
  const [top, bottom] = [16, 46];
  const sag = (x) => Math.round(Math.sin((x / w) * Math.PI) * 3);
  const posts = Array.from({ length: 6 }, (_, i) => Math.round(6 + (i * (w - 18)) / 5));
  const pole = (one, x, y, tall) => cover(one, x, y - tall, x + 7, y, (px, py) => (py < y - tall + 3 ? BLEACH[6] : tone(BLEACH, 4.4 - (px - x) * 0.45 + valueNoise(px, py / 5, 3) * 0.5)));
  const rope = (y) => {
    for (let i = 0; i + 1 < posts.length; i++)
      for (let x = posts[i] + 3; x <= posts[i + 1] + 3; x++) {
        const t = (x - posts[i] - 3) / (posts[i + 1] - posts[i]);
        const at = y + sag(x) + Math.round(Math.sin(t * Math.PI) * 5);
        image.set(x, at, ROPE[x % 4 < 2 ? 3 : 2]).set(x, at + 1, ROPE[1]).set(x, at + 2, ROPE[0]);
      }
  };
  layer(image, (one) => { for (const x of posts) pole(one, x, top + 6 + sag(x), 19); });
  rope(3);
  layer(image, (one) => {
    cover(one, 0, 0, w, h, (x, y) => {
      const [from, to] = [top + sag(x), bottom + sag(x)];
      if (y < from || y > to + 5) return null;
      const plank = Math.floor(x / 9);
      const own = (((plank * 7919) % 13) / 13 - 0.5) * 1.5;
      const short = plank % 7 === 3 ? 2 : plank % 5 === 1 ? 1 : 0;
      if (y < from + short || y > to + 5 - short) return null;
      if (x % 9 === 8) return y > to ? BLEACH[0] : BLEACH[1];
      if (y > to - short) return tone(BLEACH, 2.3 + own * 0.4);
      return tone(BLEACH, 4.1 + own + (x % 9 === 0 ? 0.8 : 0) + valueNoise(x / 1.6, y / 7, 2) * 0.6);
    });
  });
  // Des pieux descendent dans l'eau, cernés d'écume.
  for (const x of posts.slice(1, -1)) {
    layer(image, (one) => cover(one, x + 1, bottom + 5 + sag(x), x + 6, h - 3, (px) => tone(BLEACH, 2.6 - (px - x) * 0.3)));
    cover(image, x - 2, h - 3, x + 9, h - 1, (px, y) => (valueNoise(px / 2, y, 4) > -0.4 ? '#ffffff' : '#bfe8f4'));
  }
  layer(image, (one) => { for (const x of posts) pole(one, x, bottom + 4 + sag(x), 17); });
  rope(bottom - 11);
  return image;
};

// ── Le portique des anneaux, et la piste de danse ────────────────────────────
/** Un anneau de face. */
const hoop = (image, cx, cy, r, colors, { thick = 4, stripe = null } = {}) =>
  layer(image, (one) => cover(one, cx - r - 3, cy - r - 3, cx + r + 4, cy + r + 5, (x, y) => {
    const [dx, dy] = [x + 0.5 - cx, y + 0.5 - cy];
    // Deux cercles décalés : on voit la tranche de l'anneau, par en dessous en haut, par-dessus en bas.
    const front = Math.abs(Math.hypot(dx, dy) - r + thick / 2) <= thick / 2;
    const back = Math.abs(Math.hypot(dx, dy + 2.5) - r + thick / 2) <= thick / 2;
    if (!front && !back) return null;
    const a = Math.atan2(dy, dx);
    const own = stripe && Math.floor(((a + Math.PI) / (Math.PI * 2)) * 8) % 2 ? stripe : colors;
    return tone(own, front ? 3.3 - (dx + dy) / r + (Math.abs(Math.hypot(dx, dy) - r + 1.4) < 0.8 ? 0.8 : 0) : 1.6 - dy / r);
  }));

const CREAM = ramp('#8b6a63 #c5a691 #e6d0b4 #f7e9cf #fff8e8 #ffffff');

/** Le sable de la piste, puis la neige : bord, bourrelet, clair, tassé, ombre des pas. */
const RING_SAND = ['#cfa468', '#e3bd7c', '#fbe6b4', '#f6da9f', '#f0cf92', '#d9b173'];
const RING_SNOW = ['#9fb6d8', '#c3d4ea', '#ffffff', '#eaf2fa', '#dbe7f4', '#b7c8e0'];
const danceRing = ([edge, rim, light, packed, worn, step] = RING_SAND) => {
  const image = new Raster(150, 88);
  image.ellipse(75, 44, 72, 40, (x, y, u, v) => {
    const d = Math.hypot(u, v);
    if (d > 0.97) return edge;
    return d > 0.82 ? (d > 0.9 ? rim : light) : valueNoise(x / 6, y / 3.4, 4) > 0.42 ? worn : packed;
  });
  // Des pas de danse dans le sable, et un collier de coquillages tout autour.
  for (let i = 0; i < 22; i++) {
    const a = i * 2.4;
    const r = 0.2 + ((i * 37) % 50) / 100;
    pixels(image, Math.round(75 + Math.cos(a) * 66 * r), Math.round(44 + Math.sin(a) * 36 * r), ['ab', 'aa'], { a: step, b: rim });
  }
  for (let i = 0; i < 26; i++) {
    const a = (i / 26) * Math.PI * 2;
    const tint = [coral, CREAM, blue, CREAM, yellow, CREAM][i % 6];
    pixels(image, Math.round(75 + Math.cos(a) * 68) - 3, Math.round(44 + Math.sin(a) * 37) - 2, ['.abba.', 'abcbca', 'bcbcbd', '.dddd.'], { a: tint[5], b: tint[4], c: tint[3], d: tint[1] });
  }
  return image;
};


// ── Le récif ─────────────────────────────────────────────────────────────────
/** L'arche : une roche que la mer a percée. */
const arch = (isSnowy) => {
  const image = new Raster(148, 124);
  const colors = isSnowy ? SNOW_ROCK : ROCKS;
  layer(image, (one) => cover(one, 4, 4, 144, 118, (x, y) => {
    const warp = valueNoise(x / 9, y / 9, 3) * 4;
    const outer = Math.hypot((x - 74 + warp * 0.5) / 66, (y - 118) / (108 + warp));
    const inner = Math.hypot((x - 80 + warp) / 34, (y - 122) / (70 + warp));
    if (outer > 1 || inner < 1) return null;
    // Le dessus de l'arche, plat et clair ; le dessous de la voûte, dans l'ombre.
    const top = Math.hypot((x - 74 + warp * 0.5) / 60, (y - 133) / (108 + warp));
    if (top > 1 && y < 62) return tone(colors, 5.3 + valueNoise(x / 4, y / 3, 5) * 0.7 - (x - 74) / 120);
    if (inner < 1.16 && x > 60) return tone(colors, 1.2 + valueNoise(x / 3, y / 5, 2) * 0.5);
    const facet = valueNoise(Math.floor((x + y * 0.3) / 11), Math.floor((y - x * 0.2) / 13), 6);
    return tone(colors, 2.9 - ((x - 74) / 66) * 1.1 + facet * 1.3 + valueNoise(x / 3, y / 4, 8) * 0.5 - (y > 104 ? 1 : 0));
  }), colors[0]);
  for (const spec of [[18, 112, 14, 7, 9], [132, 113, 13, 7, 7]]) rock(image, spec, colors, spec[0]);
  const next = random(9);
  for (let i = 0; i < 40; i++) {
    const [x, y] = [6 + Math.floor(next() * 134), 60 + Math.floor(next() * 58)];
    if (!image.opaque(x, y) || !image.opaque(x + 2, y + 2)) continue;
    const kind = next();
    if (kind < 0.5) pixels(image, x, y, ['.a.', 'aba', '.bb', '.c.'], { a: LEAF.summer[4], b: LEAF.summer[3], c: LEAF.summer[2] });
    else if (kind < 0.8) pixels(image, x, y, ['ab', 'bc'], { a: '#fff7ea', b: '#d8c5b2', c: '#9d8579' });
    else pixels(image, x, y, ['.a.a.', 'abbba', '.bcb.', 'ac.ca'], { a: coral[4], b: coral[3], c: coral[2] });
  }
  return image;
};
const archShade = () => {
  const s = new Shade();
  for (let i = 0; i < 12; i++) {
    const [a, b] = [(i / 12) * Math.PI, ((i + 1) / 12) * Math.PI];
    s.bar([Math.cos(a) * -50, 10, Math.sin(a) * 88], [Math.cos(b) * -50, 10, Math.sin(b) * 88], 14);
  }
  return s.soften(1).touch((t) => t.mound(-52, 10, [20, 9], [16, 6], 1).mound(54, 10, [20, 9], [16, 6], 1));
};
/** Anémone vue d'au-dessus : un pied court, et des tentacules tout autour d'une bouche. */
const anemone = (colors) => {
  const image = new Raster(40, 34);
  lathe(image, 20, 31, [[0, 10], [3, 8], [9, 9]], ({ u, a, h }) => tone(colors, 2.4 + round(u) * 2.2 + ((a * 10) % 1 < 0.3 ? -0.8 : 0) + (h < 2 ? -0.8 : 0)), { flat: 0.5, ink: colors[0], cap: () => colors[2] });
  const [cx, cy] = [20, 17];
  const arms = [];
  for (const [count, r, lift] of [[14, 16, 3], [10, 10.5, 6]]) for (let i = 0; i < count; i++) arms.push([((i + (r < 12 ? 0.5 : 0)) / count) * Math.PI * 2, r, lift]);
  for (const [a, r, lift] of arms.sort(([a, r], [b, q]) => Math.sin(a) * r - Math.sin(b) * q)) {
    const [ex, ey] = [cx + Math.cos(a) * r, cy + Math.sin(a) * r * 0.62 - lift];
    layer(image, (one) => {
      one.stroke([cx + Math.cos(a) * 4, cy + Math.sin(a) * 2.4], [cx + Math.cos(a) * r * 0.7, cy + Math.sin(a) * r * 0.45 - lift - 2], [ex, ey], 1.8, 1.5, (x, y, u) => tone(colors, 3.4 - u - Math.sin(a) * 0.4));
      one.ellipse(ex, ey, 2, 2, (x, y, u, v) => (u + v < 0 ? colors[5] : colors[4]));
    }, colors[1]);
  }
  return image;
};

// ── Pour les jeux : Anneaux et Danse ─────────────────────────────────────────
/** Les anneaux à traverser, du plus large au plus étroit ; le dernier porte des étoiles. */
const HOOPS = [[25, coral, CREAM, 6], [20, blue, null, 6], [15, yellow, null, 5], [18, violet, ramp('#5a1c4a #a03a78 #d766a0 #f398bd #ffc6d4 #fff0ec'), 5]];
const HOOP = 60;
/** On passe entre les deux moitiés : celle du fond (haut), puis celle de devant (bas), sans trait à la coupe. */
const hoops = (isFront) => sheet(HOOP, HOOP, HOOPS.length, 1, (half, kind) => {
  const image = new Raster(HOOP, HOOP);
  const [r, colors, stripe, thick] = HOOPS[kind];
  hoop(image, 30, 30, r, colors, { thick, stripe });
  if (kind === 3) for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2 + 0.3;
    pixels(image, Math.round(30 + Math.cos(a) * 16) - 2, Math.round(28 + Math.sin(a) * 16), ['..a..', 'aabaa', '.aba.', '.a.a.'], { a: '#fff3b8', b: '#ffffff' });
  }
  cover(half, 0, isFront ? 30 : 0, HOOP, isFront ? HOOP : 30, (x, y) => (image.opaque(x, y) ? image.get(x, y) : null));
});
/** Aiguille de roche plantée dans la mer. */
const spire = () => {
  const image = new Raster(52, 92);
  image.ellipse(26, 82, 25, 9, (x, y) => (valueNoise(x / 3, y / 2.4, 4) > -0.3 ? '#ffffff' : '#bfe8f4'));
  layer(image, (one) => cover(one, 4, 2, 48, 86, (x, y) => {
    const t = (y - 4) / 80;
    const half = 5 + t ** 1.3 * 16 + valueNoise(3, y / 7, 5) * 2.4;
    const u = (x + 0.5 - 27 + (1 - t) * 4) / half;
    if (t < 0 || Math.abs(u) > 1 || y > 80 + Math.sqrt(1 - u * u) * 5) return null;
    const facet = valueNoise(Math.floor((x + y * 0.4) / 8), Math.floor((y - x * 0.3) / 10), 6);
    return tone(ROCKS, (y < 12 ? 5.4 : 3) - u * 1.3 + facet * 1.2 - (t > 0.9 ? 1.1 : 0));
  }), ROCKS[0]);
  for (const [x, y] of [[14, 70], [34, 74], [24, 78], [38, 66]]) pixels(image, x, y, ['.a.', 'aba', '.bb', '.c.'], { a: LEAF.summer[4], b: LEAF.summer[3], c: LEAF.summer[2] });
  return image;
};
/** Îlot que l'on survole : le haut-fond, le sable, et un coin d'herbe. */
const islet = () => {
  const image = new Raster(168, 100);
  // Le haut-fond, l'écume, puis la plage : son talus prend l'ombre en bas, et le bois s'élève au milieu.
  const reach = (x, y) => Math.hypot((x - 84) / 80, (y - 52) / 46) + (valueNoise(x / 17, y / 12, 3) - 0.5) * 0.2;
  const SHORE = ramp('#a8743f #cf9f5f #e6c07f #f3d79a #fbe8b8');
  cover(image, 0, 0, 168, 100, (x, y) => {
    const d = reach(x, y);
    if (d > 0.98) return null;
    if (d > 0.88) return (x + y) % 2 ? '#5fc1d8' : null;
    if (d > 0.76) return valueNoise(x / 6, y / 2, 8) > 0.7 ? '#a9e6ea' : '#6fcfdd';
    if (d > 0.72) return '#ffffff';
    if (reach(x, y + 4) > 0.72 && y > 52) return SHORE[0];
    if (d > 0.68) return SHORE[1];
    return tone(SHORE, 2.9 + (valueNoise(x / 7, y / 3, 5) - 0.5) * 1.7 - (y - 52) * 0.008);
  });
  // L'ombre du bois sur le sable, puis ses cimes, bouquet par bouquet.
  const WOOD = [[62, 40, 17, 12], [90, 34, 20, 13], [112, 44, 15, 11], [76, 48, 18, 12], [98, 52, 17, 11], [58, 52, 11, 8]];
  for (const [x, y, rx, ry] of WOOD) image.ellipse(x + 7, y + 9, rx, ry, '#b98a58');
  crown(image, WOOD, LEAF.summer, 9, { gap: 3 });
  [[42, 62], [120, 62], [104, 70]].forEach(([x, y], i) => image.ellipse(x + 2, y + 2, 5 - i, 2.4, '#b98a58').ellipse(x, y, 5 - i, 3, (px, py, u, v) => tone(STONE, 3.6 - u - v * 1.4)));
  return image;
};
const ARROW = ['.......a.......', '......aaa......', '.....aaaaa.....', '....aaaaaaa....', '...aaaaaaaaa...', '.....aaaaa.....', '.....aaaaa.....', '.....aaaaa.....', '.....aaaaa.....'];
/** Un quart de tour vers la droite. */
const turned = (rows) => Array.from({ length: rows[0].length }, (_, x) => [...rows].reverse().map((row) => row[x]).join(''));
/** Les quatre dalles en coquille de la piste, éteintes puis allumées : haut, gauche, droite, bas. */
const PADS = [coral, blue, yellow, green];
const pads = () => sheet(62, 42, 8, 1, (image, cell) => {
  const [side, isLit] = [cell % 4, cell > 3];
  const colors = PADS[side];
  const [cx, cy] = [31, isLit ? 21 : 18];
  layer(image, (one) => {
    for (let d = isLit ? 2 : 6; d >= 0; d--) one.ellipse(cx, cy + d, 28, 15, (x, y, u, v) => {
      if (d > 0) return colors[1];
      const r = Math.hypot(u, v);
      const rib = Math.cos(Math.atan2(v, u) * 12);
      return tone(colors, (isLit ? 4.4 : 3.1) + (r > 0.86 ? 0.9 : r > 0.62 ? rib * 0.6 : 0) - (u + v) * 0.4);
    });
  }, colors[0]);
  const up = turned(turned(ARROW));
  const rows = [ARROW, turned(up), turned(ARROW), up][side];
  pixels(image, Math.round(cx - rows[0].length / 2), Math.round(cy - rows.length / 2), rows, { a: isLit ? '#ffffff' : '#fff6dc' });
});
const PLAY = { hoops_back: () => hoops(false), hoops_front: () => hoops(true), sea_spire: spire, sea_islet: islet, dance_pads: pads };

const REEF = { anemone: () => anemone(ramp('#5a1c4a #a03a78 #d766a0 #f398bd #ffc6d4 #fff0ec')), anemone_blue: () => anemone(blue) };

export const ISLES = {
  pontoon,
  rope_bridge: bridge,
  dance_ring: danceRing,
  ...REEF,
  ...PLAY,
  sea_arch: () => arch(false),
};
export const ISLES_SNOW = {
  dance_ring_winter: () => danceRing(RING_SNOW),
  sea_arch_winter: () => arch(true),
};

const lump = (w, h) => () => new Shade().mound(0, h * 0.24, [w * 0.4, h * 0.2], [w * 0.36, h * 0.16], h * 0.66).soften(1).image();
export const ISLES_SHADOWS = {
  pontoon: () => new Shade(420).polygon([[-44, -396], [61, -396], [61, -9], [-44, -9]]).soften(1).without(pontoon()).image(),
  rope_bridge: () => new Shade(300).polygon([[-172, -10], [178, -10], [182, 2], [-168, 2]]).soften(1).without(bridge()).image(),
  anemone: lump(30, 24),
  sea_arch: () => archShade().image(),
};
