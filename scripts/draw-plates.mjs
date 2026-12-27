/**
 * Dessine les plaques de l'interface : panneaux, cartes, boutons, rubans et sceaux, dans le parchemin de la carte d'Explorer.
 * Une plaque est une petite image découpée en neuf, que `border-image` étire : ses coins ornés ne s'étirent jamais,
 * et les bords gradués d'un panneau se répètent. Les images vont dans src/styles/plates/, et plates.css les nomme.
 *   node scripts/draw-plates.mjs
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { Raster, encodePng, mix, rgba } from './decors/kit.mjs';

const OUTPUT = 'src/styles/plates/';
/** Une unité du dessin vaut un pixel d'écran, dessiné trois fois plus grand : net sur un téléphone. */
const DENSITY = 3;
/** Points de mesure par côté de pixel, pour lisser les courbes. */
const SMOOTH = 3;

const INK = '#4a2c16';
const SEPIA = '#7d5830';
const GOLD = ['#6b4014', '#b87a24', '#e6b04a', '#fbe39a'];

const clamp = (value, low = 0, high = 1) => Math.min(high, Math.max(low, value));
const fade = (color, alpha) => [...rgba(color).slice(0, 3), alpha * 255];
/** Un métal ou une cire, du plus sombre au plus clair. */
const tone = (colors, light) => {
  const at = clamp(light) * (colors.length - 1);
  const low = Math.min(Math.floor(at), colors.length - 2);
  return mix(colors[low], colors[low + 1], at - low);
};
/** Distance d'un point à une ligne brisée. */
const toPath = (points) => (x, y) => {
  let best = Infinity;
  for (let i = 0; i + 1 < points.length; i++) {
    const [[ax, ay], [bx, by]] = [points[i], points[i + 1]];
    const [dx, dy] = [bx - ax, by - ay];
    const t = clamp(((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy || 1));
    best = Math.min(best, Math.hypot(x - ax - dx * t, y - ay - dy * t));
  }
  return best;
};
/** Une volute : elle part de `from`, s'enroule autour de `heart`. */
const scroll = ([hx, hy], radius, start, turns, tail = []) => [...tail, ...Array.from({ length: 41 }, (_, i) => {
  const [angle, r] = [start + (turns * Math.PI * 2 * i) / 40, radius * (1 - (0.8 * i) / 40)];
  return [hx + Math.cos(angle) * r, hy + Math.sin(angle) * r];
})];

/** Flou gaussien d'un masque, une direction après l'autre. */
function blur(mask, width, height, sigma) {
  const reach = Math.ceil(sigma * 3);
  const weights = Array.from({ length: reach * 2 + 1 }, (_, i) => Math.exp(-((i - reach) ** 2) / (2 * sigma ** 2)));
  const total = weights.reduce((sum, weight) => sum + weight, 0);
  const pass = (from, dx, dy) => from.map((_, i) => {
    const [x, y] = [i % width, Math.floor(i / width)];
    let sum = 0;
    weights.forEach((weight, k) => {
      const [px, py] = [x + dx * (k - reach), y + dy * (k - reach)];
      if (px >= 0 && py >= 0 && px < width && py < height) sum += weight * from[py * width + px];
    });
    return sum / total;
  });
  return pass(pass(mask, 1, 0), 0, 1);
}

/** Peint une image de `width` × `height` unités. `ink(x, y)` rend la couleur d'un point, ou rien ; l'ombre portée suit la forme. */
function draw(width, height, ink, shadow) {
  const [w, h] = [width * DENSITY, height * DENSITY];
  const cells = Array.from({ length: w * h }, (_, i) => {
    let [r, g, b, a] = [0, 0, 0, 0];
    for (let j = 0; j < SMOOTH; j++) for (let k = 0; k < SMOOTH; k++) {
      const color = ink(((i % w) + (j + 0.5) / SMOOTH) / DENSITY, (Math.floor(i / w) + (k + 0.5) / SMOOTH) / DENSITY);
      if (!color) continue;
      const [cr, cg, cb, ca = 255] = rgba(color);
      r += cr * ca; g += cg * ca; b += cb * ca; a += ca;
    }
    return a ? [r / a, g / a, b / a, a / SMOOTH ** 2] : [0, 0, 0, 0];
  });
  const image = new Raster(w, h);
  if (shadow) {
    const { drop, soft, force } = shadow;
    const lower = w * Math.round(drop * DENSITY);
    const mask = cells.map((_, i) => (i >= lower ? cells[i - lower][3] / 255 : 0));
    blur(mask, w, h, soft * DENSITY).forEach((value, i) => image.set(i % w, Math.floor(i / w), [30, 16, 4, value * force * 255]));
  }
  cells.forEach((color, i) => color[3] > 0 && image.set(i % w, Math.floor(i / w), color));
  return image;
}

/** Tout ce qu'il faut savoir d'un point pour orner un cadre aux coins mordus : `d`, sa distance au bord ; `u` et `v`, aux deux côtés les plus proches. */
const place = (side, room, bite) => (x, y) => {
  const [px, py] = [x - room, y - room];
  const outer = side - room * 2;
  const [u, v] = [Math.min(px, outer - px), Math.min(py, outer - py)];
  const arc = Math.hypot(u, v) - bite;
  return { u, v, d: Math.min(u, v, arc), onArc: arc < Math.min(u, v), isTop: py < outer / 2, isLeft: px < outer / 2, fall: clamp(py / outer) };
};
/** Un clou ou une rosace vus de face, éclairés d'en haut à gauche. */
const stud = (u, v, at, radius, { isLeft, isTop }, petals = 0) => {
  const [dx, dy] = [u - at, v - at];
  const reach = radius * (petals ? 0.82 + 0.18 * Math.cos(Math.atan2(dy, dx) * petals) : 1);
  const r = Math.hypot(dx, dy);
  if (r > reach + 1) return undefined;
  if (r > reach) return INK;
  const light = ((isLeft ? -dx : dx) + (isTop ? -dy : dy)) / radius;
  if (petals && r < radius * 0.36) return tone(GOLD, r > radius * 0.27 ? 0 : 0.75 + light * 0.6);
  return tone(GOLD, 0.55 + light * 0.42 - (petals ? 0.16 * Math.cos(Math.atan2(dy, dx) * petals + Math.PI) : 0));
};

/** Un bouton : un trait d'encre, un biseau clair en haut et sombre en bas, un filet, et un point dans chaque coin. */
const button = ({ colors: [dark, low, high, light], line, rim = INK, pip = line }) => ({
  corner: 12, middle: 8, room: 6, bite: 6, shadow: { drop: 1.5, soft: 1.2, force: 0.45 },
  ink: ({ u, v, d, fall, isTop }) => {
    if (d < 0) return undefined;
    if (d < 1.5) return rim;
    if (d < 2.7) return isTop && v < u + 2 ? light : fall > 0.6 && v < u + 2 ? dark : mix(light, dark, fall);
    if (Math.abs(u - 8.6) + Math.abs(v - 8.6) < 1.7) return pip;
    if (d > 3.8 && d < 4.8) return line;
    return mix(high, low, fall);
  },
});
/** Une carte posée sur le panneau : deux filets et des coins de cuir. */
const card = (face, line, corner, foot = face) => ({
  corner: 15, middle: 8, room: 6, bite: 5, shadow: { drop: 1.5, soft: 1.5, force: 0.32 },
  ink: ({ u, v, d, fall }) => {
    if (d < 0) return undefined;
    if (d < 1.2) return line;
    if (u + v < 16.5) return u + v > 15.4 ? INK : d > 2.2 && d < 3 ? GOLD[3] : Math.abs(u - 6.4) + Math.abs(v - 6.4) < 1.5 ? GOLD[3] : corner;
    if (d > 3 && d < 3.8) return mix(line, face, 0.45);
    return mix(face, foot, fall);
  },
});
/** Un creux dans le papier : ombré en haut, clair en bas. */
const hollow = (alpha) => ({
  corner: 9, middle: 6, room: 0, bite: 5,
  ink: ({ d, isTop, v, u }) => (d < 0 ? undefined : d < 1.4 ? fade(isTop ? '#4a2c16' : '#fff3d2', isTop ? alpha * 1.9 : 0.55) : d < 2.8 && isTop && v < u + 2 ? fade('#4a2c16', alpha * 1.4) : fade('#6e4b23', alpha)),
});

const CURL = [
  toPath(scroll([36.5, 21.4], 5.4, -Math.PI / 2, 1.15, [[25, 19.5], [29, 16.6], [33, 15.8]])),
  toPath([[28, 21], [31, 23.6], [32.4, 27.4]]),
];
const curls = (u, v) => Math.min(...CURL.flatMap((path) => [path(u, v), path(v, u)]));

const PLATES = {
  /** La bordure graduée des vieilles cartes, tenue par quatre coins de bronze. */
  panel: {
    corner: 46, middle: 24, room: 12, bite: 15, repeat: 'round', shadow: { drop: 3, soft: 3.4, force: 0.5 },
    ink: (at, x, y) => {
      const { u, v, d, onArc, isTop, isLeft } = at;
      if (d < 0) return undefined;
      const rose = stud(u, v, 19.5, 6.4, at, 8);
      if (rose) return rose;
      if (d < 2) return INK;
      if (d < 11.6) {
        const near = Math.min(u, v);
        const isCap = onArc || Math.max(u, v) < 30;
        if (isCap) {
          const lit = (u < v ? (isLeft ? 1 : -1) : (isTop ? 1 : -1)) * 0.12;
          if (Math.max(u, v) > 28.9) return INK;
          return d < 3.1 ? tone(GOLD, 0.95) : d > 10.4 ? INK : d > 9.2 ? tone(GOLD, 0.25) : d > 5 && d < 5.9 ? tone(GOLD, 0.12) : tone(GOLD, 0.52 + lit + 0.1 * Math.sin((u + v) * 0.5));
        }
        if (near < 3.2) return '#f6e4b4';
        if (near < 4) return SEPIA;
        if (near < 8) {
          const along = (v < u ? x : y) - 58;
          return (((along % 24) + 24) % 24) < 12 ? (near < 6 ? '#6b4425' : '#5a371c') : near < 6 ? '#fbeec6' : '#efdcab';
        }
        if (near < 8.8) return SEPIA;
        return near < 10.4 ? '#cfae6d' : INK;
      }
      if (d < 12.6) return fade(INK, 0.22);
      return curls(u, v) < 0.62 ? fade('#6b4425', 0.62) : undefined;
    },
  },
  card: card('#fbf1d2', '#8f6d3d', '#a9713a', '#f3e2b4'),
  chosen: card('#f9e3a0', '#8e2f22', '#9c3626', '#f0c868'),
  dim: hollow(0.2),
  well: hollow(0.25),
  field: {
    corner: 10, middle: 6, room: 0, bite: 5,
    ink: ({ d, isTop, v, u }) => (d < 0 ? undefined : d < 1.4 ? '#6b4a28' : d < 2.8 && isTop && v < u + 2 ? '#dcc38c' : '#fff6da'),
  },
  button: button({ colors: ['#b58f52', '#dcc083', '#f8ebc4', '#fffbe6'], line: '#a57f46' }),
  berry: button({ colors: ['#4f150e', '#7e2419', '#b2402f', '#e0826a'], line: '#f0c874', rim: '#3a120c' }),
  honey: button({ colors: ['#9a6416', '#d99a2b', '#f6cd70', '#fff0b8'], line: '#8a5a1c' }),
  leaf: button({ colors: ['#28391b', '#43592d', '#6b8a4a', '#a9c37e'], line: '#f0c874', rim: '#22300f' }),
  /** Enseignes et barre d'outils : un filet d'or, un trait, un clou de bronze dans chaque coin. */
  hud: {
    corner: 20, middle: 8, room: 12, bite: 8, shadow: { drop: 3, soft: 3, force: 0.45 },
    ink: (at) => {
      const { u, v, d, fall } = at;
      if (d < 0) return undefined;
      const nail = stud(u, v, 9.6, 2.5, at);
      if (nail) return nail;
      if (d < 1.8) return INK;
      if (d < 3.4) return tone(GOLD, 0.95 - fall * 0.5);
      if (d < 4.2) return SEPIA;
      return d < 5.6 ? '#d3b779' : mix('#f1e2b8', '#dcc48e', fall);
    },
  },
  /** L'étiquette d'un sceau : un ruban aux bouts fendus. */
  ribbon: {
    corner: 12, middle: 4, room: 2, bite: 0, shadow: { drop: 1, soft: 0.9, force: 0.5 },
    ink: (_, x, y) => {
      const [u, v] = [Math.min(x, 28 - x) - 2, Math.min(y, 28 - y) - 2];
      const fromTop = y - 2;
      if (u >= 5.5 && fromTop >= 0 && fromTop <= 21) return u < 6.8 || v < 1.3 || fromTop > 19.7 ? INK : fromTop < 3 ? '#fff6d8' : fromTop > 17.6 ? '#cdb074' : Math.abs(fromTop - 4.4) < 0.4 || Math.abs(fromTop - 16.2) < 0.4 ? '#c9a45c' : mix('#f6e9c2', '#e6d09a', fromTop / 21);
      const bite = 4.5 - Math.abs(fromTop - 13.5) * 0.55;
      if (u < 0 || u > 9 || fromTop < 3 || fromTop > 24 || u < bite) return undefined;
      return u < bite + 1.3 || fromTop < 4.3 || fromTop > 22.7 ? INK : u > 4 ? '#9c7a44' : '#c4a260';
    },
  },
};

/** Images posées telles quelles, en fond. */
const PICTURES = {
  /** Un sceau de bronze gradué comme un cadran de boussole. */
  seal: [76, 76, (x, y) => {
    const [dx, dy] = [x - 38, y - 38];
    const [r, angle] = [Math.hypot(dx, dy), Math.atan2(dy, dx)];
    if (r > 36) return undefined;
    const light = -(dx + dy) / (r || 1) / 1.42;
    if (r > 34.6) return INK;
    const beat = (count) => Math.abs(((angle / (Math.PI * 2)) * count + count) % 1 - 0.5) * ((Math.PI * 2 * r) / count);
    const quarter = Math.abs((((angle / (Math.PI / 2)) + 4.5) % 1) - 0.5) * (Math.PI / 2) * r;
    if (r > 27.6) {
      if (quarter < (r - 27) * 0.62 && r < 33.6) return quarter > (r - 28.6) * 0.62 || r > 32.8 ? INK : '#a83b2b';
      if (r > 33.4) return tone(GOLD, 0.7 + light * 0.5);
      if (r > 29.6 && r < 32.4 && beat(48) > (Math.PI * 2 * r) / 96 - 0.42) return GOLD[0];
      return r < 28.8 ? tone(GOLD, 0.35 - light * 0.4) : tone(GOLD, 0.5 + light * 0.28);
    }
    if (r > 26.4) return INK;
    if (r > 24.6 && light > -0.1) return '#c9a968';
    if (Math.abs(r - 23) < 0.4) return '#c7a562';
    const star = Math.abs(Math.sin(angle * 4)) * r;
    if (r > 6 && r < 22 && star < (22 - r) * 0.16) return '#dcc38a';
    return mix('#fbf0cc', '#dfc68d', clamp(r / 26 - light * 0.25));
  }],
  /** Le trait sous un titre : une losange entre deux volutes. */
  flourish: [240, 16, (() => {
    const arm = toPath(scroll([93, 6.4], 4.4, Math.PI / 2, -1.1, [[4, 8], [60, 8], [80, 10]]));
    const leaf = toPath([[70, 9], [78, 5.4], [84, 4.6]]);
    return (x, y) => {
      const u = Math.min(x, 240 - x);
      const gem = Math.abs(u - 120) / 1.25 + Math.abs(y - 8);
      if (gem < 6.4) return gem > 5.1 ? INK : gem > 3.9 ? GOLD[3] : tone(['#5f170f', '#a83b2b', '#e58a72'], 0.55 - (x - 120 + y - 8) * 0.07);
      if (Math.hypot(u - 107.5, y - 8) < 1.9) return Math.hypot(u - 107.5, y - 8) < 1.1 ? GOLD[2] : INK;
      return arm(u, y) < 0.35 + clamp(u / 90) * 0.55 || leaf(u, y) < 0.7 ? fade(SEPIA, clamp(u / 34)) : undefined;
    };
  })()],
  /** Une rose des vents en filigrane, à l'encre très pâle. */
  watermark: [170, 170, (x, y) => {
    const [dx, dy] = [x - 85, y - 85];
    const [r, angle] = [Math.hypot(dx, dy), Math.atan2(dy, dx)];
    const faint = (alpha) => fade('#6b4425', alpha);
    const ray = (count, long, wide, turn = 0) => {
      const step = (Math.PI * 2) / count;
      const off = ((((angle + turn) / step + 0.5) % 1) + 1) % 1 - 0.5;
      const across = Math.sin(off * step) * r;
      const along = Math.cos(off * step) * r;
      const width = along < wide * 1.4 ? along * 0.72 : ((long - along) / (long - wide * 1.4)) * wide;
      return along < long && Math.abs(across) < width ? (across > 0 ? 0.13 : 0.045) : 0;
    };
    const star = ray(4, 80, 11) || ray(4, 56, 9, Math.PI / 4) || ray(8, 44, 5, Math.PI / 8);
    if (star) return faint(star);
    if (Math.abs(r - 62) < 0.5 || Math.abs(r - 66) < 0.8 || Math.abs(r - 34) < 0.45) return faint(0.13);
    return r > 62 && r < 66 && Math.floor(((angle + Math.PI) / (Math.PI * 2)) * 64) % 2 ? faint(0.1) : undefined;
  }],
};

/** Le grain du parchemin : un carreau de taches douces et de fibres, qui se répète sans raccord visible. */
function grain(side) {
  let seed = 7;
  const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const wrap = (value) => value - side * Math.round(value / side);
  const stains = Array.from({ length: 26 }, () => [random() * side, random() * side, 10 + random() * 26, (random() - 0.5) * 0.9]);
  const fibres = Array.from({ length: 70 }, () => {
    const angle = random() * Math.PI;
    return [random() * side, random() * side, Math.cos(angle), Math.sin(angle), 3 + random() * 6, random() < 0.6 ? 1 : -1];
  });
  const image = new Raster(side, side);
  for (let y = 0; y < side; y++) for (let x = 0; x < side; x++) {
    let tint = 0;
    for (const [sx, sy, size, force] of stains) tint += force * Math.exp(-(wrap(x - sx) ** 2 + wrap(y - sy) ** 2) / (2 * size * size));
    let ink = Math.round(clamp(Math.abs(tint) * 5, 0, 5)) * 0.011 * Math.sign(tint);
    for (const [fx, fy, cx, cy, long, sign] of fibres) {
      const [dx, dy] = [wrap(x - fx), wrap(y - fy)];
      if (Math.abs(dx * cx + dy * cy) < long && Math.abs(dy * cx - dx * cy) < 0.5) ink = 0.085 * sign;
    }
    if (ink) image.set(x, y, fade(ink > 0 ? '#7a5222' : '#fff8dc', Math.abs(ink)));
  }
  return image;
}

mkdirSync(OUTPUT, { recursive: true });
const save = (name, image) => writeFileSync(`${OUTPUT}${name}.png`, encodePng(image));
const lines = Object.entries(PLATES).map(([name, { corner, middle, room, bite, ink, shadow, repeat }]) => {
  const slice = corner + room;
  const side = slice * 2 + middle;
  const at = place(side, room, bite);
  save(name, draw(side, side, (x, y) => ink(at(x, y), x, y), shadow));
  return `  --plate-${name}: url('./${name}.png?inline') ${slice * DENSITY}${repeat ? '' : ' fill'} / ${slice}px${room ? ` / ${room}px` : ''}${repeat ? ` ${repeat}` : ''};`;
});
for (const [name, parts] of Object.entries(PICTURES)) save(name, draw(...parts));
save('grain', grain(180));
for (const name of [...Object.keys(PICTURES), 'grain']) lines.push(`  --art-${name}: url('./${name}.png?inline');`);
writeFileSync(`${OUTPUT}plates.css`, `/* Écrit par scripts/draw-plates.mjs : ne pas modifier à la main. */\n:root {\n${lines.join('\n')}\n}\n`);
console.log([...Object.keys(PLATES), ...Object.keys(PICTURES), 'grain'].join(', '));
