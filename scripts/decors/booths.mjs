// Les stands de la fête : des pavillons ronds ou à pans coupés, bâtis étage par étage. On voit le dessus des comptoirs, le creux et le toit.
import { Raster, clamp, cover, INK, lerp, mix, random, TAU, valueNoise } from './kit.mjs';
import { LEAF, WOOD, pixels, ramp } from './art.mjs';
import { balloon, ball, bulbs, CREAM, medallion, PAINT, SIGNS } from './fair.mjs';
import { layer } from './objects.mjs';
import { snowOn } from './plants.mjs';
import { Shade } from './shade.mjs';
import { lathe, OAK, orb, round, tone, turned } from './yard.mjs';

const { coral, blue, green, yellow, violet, pink, teal, orange, navy, gold } = PAINT;
const IRON = ramp('#241f33 #45425c #6d6c88 #9d9fb4 #cdd2da #f1f3f6');
const FUR = ramp('#43201a #6d3821 #97552d #c07d42 #dda25f #f0c68c');
const GLASS = ramp('#2f4f86 #4b7db8 #7fb2dc #b7dbef #e2f4fb #ffffff');

/** Deux plans possibles : rond, ou à huit pans. `edge` est la distance au centre, `rim` le bord de devant. */
const ROUND = { edge: (u, v) => Math.hypot(u, v), rim: (u) => Math.sqrt(Math.max(0, 1 - u * u)), face: (u, v) => Math.atan2(v, u) };
const OCTO = {
  edge: (u, v) => Math.max(Math.abs(u), Math.abs(v), (Math.abs(u) + Math.abs(v)) * Math.SQRT1_2),
  rim: (u) => Math.min(1, Math.SQRT2 - Math.abs(u)),
  face: (u, v) => (Math.round((Math.atan2(v, u) / TAU) * 8) / 8) * TAU,
};
/** Clarté d'une paroi tournée vers l'angle `face` : le soleil vient de la gauche. */
const lightOf = (face) => -Math.cos(face) * 0.8 - Math.sin(face) * 0.12;
const turnOf = (u, v) => (Math.atan2(v, u) / TAU + 1) % 1;

/** Un plateau vu d'en haut. */
const plate = (image, plan, cx, cy, rx, ry, paint) =>
  cover(image, Math.floor(cx - rx) - 1, Math.floor(cy - ry) - 1, Math.ceil(cx + rx) + 1, Math.ceil(cy + ry) + 1, (x, y) => {
    const [u, v] = [(x + 0.5 - cx) / rx, (y + 0.5 - cy) / ry];
    const d = plan.edge(u, v);
    return d < 1 ? paint(d, u, v, x, y) : null;
  });

/** La paroi de devant, sous un plateau : `turn` en fait le tour (0,5 à gauche, 0,25 au milieu, 0 à droite), `k` descend. */
const skirt = (image, plan, cx, cy, rx, ry, height, paint) => {
  for (let x = Math.ceil(cx - rx); x < cx + rx; x++) {
    const u = (x + 0.5 - cx) / rx;
    if (Math.abs(u) >= 1) continue;
    const v = plan.rim(u);
    const top = Math.round(cy + v * ry);
    for (let k = 0; k < height; k++) {
      const color = paint(turnOf(u, v), k, lightOf(plan.face(u, v)), x, top + k, u);
      if (color) image.set(x, top + k, color);
    }
  }
};

/** Toile de tente : `profile` donne sa largeur selon la hauteur. Elle retombe en festons, frangés d'or. */
function canopy(image, plan, cx, cy, rx, ry, profile, { tint, other = CREAM, stripes = 24, drop = 10, lights = 9 }) {
  const height = profile.at(-1)[0];
  const scale = (h) => {
    const i = Math.max(1, profile.findIndex(([at]) => at >= h));
    const [[h0, s0], [h1, s1]] = [profile[i - 1], profile[i]];
    return lerp(s0, s1, (h - h0) / (h1 - h0));
  };
  const cloth = (turn) => {
    const at = turn * stripes;
    return [Math.floor(at) % 2 ? other : tint, at % 1];
  };
  layer(image, (one) => {
    skirt(one, plan, cx, cy, rx, ry, drop, (turn, k, light) => {
      const [colors, f] = cloth(turn);
      const low = drop - 5 + 4.4 * Math.sqrt(1 - (f * 2 - 1) ** 2);
      if (k > low) return null;
      return k > low - 1.3 ? tone(gold, 3 + light) : tone(colors, (k < 2 ? 1.6 : 2.6) + light * 1.1 + (f < 0.12 ? -0.5 : 0));
    });
    for (let h = 0; h <= height; h++) {
      const s = scale(h);
      const lean = (s - scale(Math.min(height, h + 1))) * rx;
      plate(one, plan, cx, cy - h, rx * s, ry * s, (d, u, v) => {
        const [colors, f] = cloth(turnOf(u, v));
        const crease = f < 0.07 || f > 0.95 ? -0.8 : f < 0.3 ? 0.35 : 0;
        return tone(colors, 3 + lightOf(plan.face(u, v)) * 1.5 + clamp(lean - 1, -0.6, 0.8) * 0.7 + crease + (h === 0 ? 0.8 : 0) - (v < 0 ? 0.4 : 0));
      });
    }
  });
  if (lights)
    bulbs(image, Array.from({ length: lights }, (_, i) => {
      const u = Math.sin(((i + 0.5) / lights - 0.5) * Math.PI * 0.96);
      return [cx + u * (rx - 1), cy + plan.rim(u) * ry + 1];
    }));
  return cy - height;
}
/** Boule dorée au sommet, et son fanion. */
const finial = (image, cx, y, tint = null) => {
  if (tint) {
    cover(image, cx, y - 11, cx + 1, y, () => INK);
    layer(image, (one) => cover(one, cx + 1, y - 12, cx + 12, y - 4, (x, py) => (Math.abs(py + 0.5 - (y - 8)) < 4 - (x - cx) * 0.3 + Math.sin(x * 0.9) * 0.3 ? tone(tint, 3.6 - (x - cx) * 0.12) : null)), tint[0]);
  }
  layer(image, (one) => one.ellipse(cx + 0.5, y, 3.6, 3.6, ball(gold, 3.2)));
};

/** Lambris verticaux peints, avec plinthe et moulure dorées. */
const panelled = (tint, height, boardsAround = 44) => (turn, k, light) => {
  if (k < 3) return tone(OAK, 4.6 + light - k * 0.9);
  if (k < 5) return tone(gold, 3 + light - (k - 3));
  if (k > height - 4) return tone(tint, 0.9 + light * 0.6);
  const at = turn * boardsAround;
  const f = at % 1;
  return tone(tint, 2.7 + light * 1.2 + (f < 0.16 ? -1.1 : f < 0.34 ? 0.5 : 0) - (k < 8 ? 0.6 : 0));
};
/** Fanions pendus le long d'un comptoir arrondi. */
const pennants = (tints, count = 26, { from = 5, length = 9 } = {}) => (turn, k, light) => {
  const at = turn * count;
  const f = Math.abs((at % 1) - 0.5) * 2;
  const down = k - from;
  return down < 0 || down > length * (1 - f) + 0.4 ? null : tone(tints[Math.floor(at) % tints.length], 3.4 + light - (at % 1 > 0.5 ? 0.5 : 0));
};

const FOOT = 160;
const CX = 74;
const FLOOR = { cy: 138, rx: 56, ry: 22, top: 110 };
/** Un pavillon : le mur du fond en creux, le comptoir qui fait le tour, ce que l'on y joue, les mâts et le toit. */
function pavilion({ plan = ROUND, tint, other = CREAM, wall, felt = null, sign, seal = null, roof, stripes = 24, flag = null, fill, extra = null }) {
  const image = new Raster(148, 164);
  const { rx, ry, top } = FLOOR;
  const eave = 48;
  // Le fond, creux : la gauche est dans l'ombre, la droite prend le soleil.
  layer(image, (one) => {
    for (let x = CX - rx + 3; x < CX + rx - 3; x++) {
      const u = (x + 0.5 - CX) / (rx - 3);
      const base = Math.round(top - plan.rim(u) * (ry - 4));
      for (let y = eave; y <= base + 4; y++) {
        const seam = Math.abs(((Math.asin(clamp(u, -1, 1)) * 7 + 40) % 1) - 0.5) > 0.42;
        one.set(x, y, tone(wall, 2 + u * 0.7 - (seam ? 0.9 : 0) + valueNoise(x / 4, y / 16, 3) * 0.5 - (y > base - 3 ? 0.8 : 0)));
      }
    }
  });
  for (const u of [-0.62, 0.62]) lathe(image, CX + u * rx, Math.round(top - plan.rim(u) * (ry - 6)) + 2, [[0, 2], [50, 2]], turned(OAK, { base: 2 }));
  // Le comptoir vu d'en haut : un anneau de planches autour du tapis de jeu.
  layer(image, (one) => {
    skirt(one, plan, CX, top, rx, ry, FOOT - top - ry, panelled(tint, FOOT - top - ry));
    plate(one, plan, CX, top, rx, ry, (d, u, v, x, y) => {
      if (d > 0.79) {
        const joint = (turnOf(u, v) * 26) % 1 < 0.08;
        return tone(OAK, (d > 0.96 ? 5.4 : d < 0.83 ? 2.6 : 4.4) - u * 0.5 + (joint ? -1.3 : 0) + valueNoise(x / 5, y / 2, 4) * 0.7);
      }
      const colors = felt ?? wall;
      return tone(colors, 2.4 + u * 0.4 + v * 0.9 - (d > 0.74 ? 1 : 0) + ((x + y) % 4 === 0 ? 0.3 : 0));
    });
  });
  skirt(image, plan, CX, top, rx, ry, FOOT - top - ry, pennants([other === CREAM ? CREAM : other, gold, tint === teal ? coral : teal]));
  fill(image);
  // L'ombre du toit descend sur tout ce qui est au fond.
  cover(image, CX - rx, eave, CX + rx, 96, (x, y) => (image.opaque(x, y) ? mix(image.get(x, y), '#1d1433', clamp(0.55 - (y - 62) / 60, 0, 0.5)) : null));
  for (const s of [-1, 1]) lathe(image, CX + s * (rx - 5), top + 10, [[0, 4], [2, 4], [4, 2.6], [22, 3.2], [24, 4], [26, 2.6], [62, 2.6]], ({ u, h, slope }) => tone(h > 21 && h < 27 ? gold : CREAM, 3 + round(u) * 2.4 + clamp(slope, -1, 1) + (h > 27 && (h + u * 3) % 10 < 4 ? -1 : 0)));
  const peak = roof(image, { plan, tint, other, stripes, eave });
  finial(image, CX, peak, flag);
  medallion(image, CX, 56, seal ?? (tint === coral ? navy : coral), SIGNS[sign] ?? sign, 13);
  extra?.(image);
  return image;
}

const CONE = [[0, 1], [3, 0.94], [15, 0.55], [27, 0.2], [34, 0.05]];
const DOME = [[0, 1], [6, 0.97], [14, 0.86], [22, 0.66], [28, 0.42], [32, 0.16], [33, 0.05]];
const BELL = [[0, 1], [3, 0.88], [9, 0.68], [16, 0.52], [22, 0.4], [28, 0.22], [35, 0.05]];
const tent = (profile) => (image, { plan, tint, other, stripes, eave }) => canopy(image, plan, CX, eave, 64, 25, profile, { tint, other, stripes });
/** Toit à deux étages, avec un lanterneau vitré entre les deux. */
const pagoda = (image, { plan, tint, other, stripes, eave }) => {
  canopy(image, plan, CX, eave, 64, 25, [[0, 1], [3, 0.92], [14, 0.5], [18, 0.42]], { tint, other, stripes });
  layer(image, (one) => skirt(one, plan, CX, 24, 22, 8, 10, (turn, k, light) => ((turn * 32) % 1 < 0.25 || k > 8 ? tone(OAK, 3 + light) : tone(gold, 4.4 + light))));
  return canopy(image, plan, CX, 25, 29, 11, [[0, 1], [3, 0.82], [8, 0.4], [12, 0.06]], { tint, other, stripes: stripes - 8, drop: 7, lights: 5 });
};

// ── Ce que l'on pose sur les comptoirs ───────────────────────────────────────

/** Boîte de conserve ; `y` est son pied. */
const can = (image, x, y, tint) =>
  lathe(image, x, y, [[0, 5], [11, 5]], ({ u, h }) => (h < 1 || h > 9 ? tone(IRON, 3 + round(u) * 2.4) : h > 2 && h < 8 && Math.abs(u + 0.1) < 0.4 ? tone(CREAM, 3.6 + round(u)) : tone(tint, 2.7 + round(u) * 2.4)), { cap: (u, v) => tone(IRON, Math.hypot(u, v) > 0.7 ? 4.6 : 3.6 - u), flat: 0.42 });
/** Gobelet renversé. */
const goblet = (image, x, y) =>
  lathe(image, x, y, [[0, 11], [2, 11], [3, 10.2], [25, 7]], ({ u, h }) => tone(h < 3 || (h > 6 && h < 10) ? gold : coral, 2.7 + round(u) * 2.6), { cap: (u, v) => tone(coral, 4 - u * 0.6 - v * 0.6 - (Math.hypot(u, v) < 0.6 ? 0.9 : 0)), ink: coral[0] });
const basketball = (image, x, y, r) =>
  layer(image, (one) => one.ellipse(x, y, r, r, (px, py, u, v) => (Math.abs(u + v * 0.2) < 0.12 || Math.abs(v - 0.1 + u * u * 0.3) < 0.12 || Math.abs(Math.abs(u) - 0.66 + v * v * 0.3) < 0.1 ? orange[0] : orb(orange, 3)(px, py, u, v))), orange[0]);
/** Peluche ronde : ses oreilles, son museau clair, ses yeux. */
const toy = (image, x, y, colors, ears = 'round', r = 6) => {
  layer(image, (one) => {
    for (const s of [-1, 1]) {
      if (ears === 'round') one.ellipse(x + s * r * 0.72, y - r * 0.8, r * 0.42, r * 0.42, ball(colors, 2.8));
      if (ears === 'long') one.stroke([x + s * r * 0.4, y - r * 0.5], [x + s * r * 0.55, y - r * 1.3], [x + s * r * 0.9, y - r * 1.8], 1.8, 1, colors[3]);
      if (ears === 'point') one.polygon([[x + s * r * 0.2, y - r * 0.7], [x + s * r * 0.9, y - r * 1.5], [x + s * r * 0.95, y - r * 0.2]], colors[2]);
    }
    one.ellipse(x, y, r, r * 0.94, orb(colors, 3.1));
  }, colors[0]);
  image.set(x - 3, y - 1, INK).set(x + 2, y - 1, INK).set(x - 1, y + 1, colors[0]).set(x, y + 1, colors[0]);
};
const mole = (image, x, y) => {
  image.ellipse(x, y, 11, 5, (px, py, u, v) => (Math.hypot(u, v) > 0.8 ? '#7a5230' : v < 0 ? '#1f1210' : '#3a241a'));
  lathe(image, x, y + 3, [[0, 7.4], [8, 7.4], [12, 6], [15, 3], [16, 1.4]], ({ u, h, slope }) => tone(FUR, 2.6 + round(u) * 2.4 + clamp(slope, 0, 1.4)), { ink: FUR[0] });
  pixels(image, x - 4, y - 8, ['k......k', 'k..pp..k', '..pppp..', '...pp...'], { k: '#2a1520', p: '#f58f9c' });
};

// ── Les pavillons ────────────────────────────────────────────────────────────

const theatre = () =>
  pavilion({
    tint: pink, sign: 'quiz', wall: coral, felt: ramp('#4b2333 #6d3345 #8d4a57 #a9626a #c58484'), roof: tent(BELL), stripes: 24, flag: yellow,
    fill: (image) => {
      // L'écran, légèrement cintré, et son faisceau.
      layer(image, (one) => cover(one, CX - 29, 72, CX + 29, 118, (x, y) => {
        const u = (x + 0.5 - CX) / 29;
        if (y > 114 + (1 - u * u) * -5 + 4) return null;
        return Math.hypot(u / 0.9, (y - 97) / 19) < 1 ? CREAM[5] : tone(CREAM, 2.6 - u * 0.7);
      }));
      pixels(image, CX - 12, 86, EARS, { k: '#3b2742' });
      for (const s of [-1, 1])
        layer(image, (one) => cover(one, CX - 52, 66, CX + 52, 124, (x, y) => {
          const far = (x + 0.5 - CX) * s;
          const tie = Math.abs(y - 100) < 3;
          const inner = 26 + (y < 100 ? ((y - 66) / 34) ** 2 * 9 : 9 - ((y - 100) / 20) * 6);
          const outer = 47 - (y > 112 ? (y - 112) * 0.5 : 0);
          if (far < inner || far > outer || y > 121 - (far - 26) * 0.5) return null;
          return tie ? tone(gold, 3.4 - (far - inner) * 0.08) : tone(coral, 2.7 + Math.sin(((far - inner) / (outer - inner)) * 16) * 1.3 - s * 0.4);
        }), coral[0]);
      for (const x of [-26, -13, 0, 13, 26]) lathe(image, CX + x, 129 - Math.round((x / 13) ** 2 * 0.8), [[0, 3], [2, 3.4], [4, 2]], ({ u }) => tone(gold, 3 + round(u) * 2), { cap: () => '#fffbe0' });
    },
  });

const cans = () =>
  pavilion({
    plan: OCTO, tint: coral, sign: 'can', wall: teal, felt: WOOD, roof: tent(CONE), stripes: 24, flag: blue,
    fill: (image) => {
      lathe(image, CX, 126, [[0, 32], [4, 32]], turned(OAK, { base: 3 }), { flat: 0.3, cap: (u, v, x, y) => tone(OAK, 4.4 - u * 0.6 + valueNoise(x / 6, y / 2, 3)) });
      const tints = [coral, yellow, blue, green, violet];
      for (const [n, count] of [[0, 4], [1, 3], [2, 2], [3, 1]]) for (let i = 0; i < count; i++) can(image, CX - (count - 1) * 5.6 + i * 11.2, 117 - n * 10.5, tints[(i * 2 + n) % 5]);
      // Les balles, prêtes à lancer.
      for (const [x, y] of [[-39, 119], [-33, 123], [36, 121]]) layer(image, (one) => one.ellipse(CX + x, y, 4, 4, orb(CREAM, 3.4)));
    },
  });

const balloons = () =>
  pavilion({
    tint: teal, sign: 'balloon', wall: violet, roof: tent(DOME), stripes: 20, flag: pink, felt: navy,
    fill: (image) => {
      const tints = [coral, yellow, blue, green, pink, orange];
      // Accrochés au mur du fond : le rang se rapproche de nous sur les côtés.
      for (let j = 0; j < 3; j++)
        for (let i = 0; i < 7; i++) {
          const u = (i - 3 + (j % 2 ? 0.5 : 0)) / 3.6;
          if (Math.abs(u) > 0.9) continue;
          balloon(image, CX + u * 49, 82 + j * 12 + u * u * 9, tints[(i * 2 + j * 3) % 6], 6.4);
        }
      for (const [x, c] of [[-16, coral], [-2, yellow], [12, blue]]) {
        for (let k = 0; k < 9; k++) image.set(CX + x + k, 126 - (k >> 2), IRON[k < 3 ? 5 : 4]).set(CX + x + k, 127 - (k >> 2), IRON[2]);
        layer(image, (one) => one.polygon([[CX + x + 9, 120], [CX + x + 14, 118], [CX + x + 14, 127], [CX + x + 9, 126]], (px, py) => c[py < 123 ? 4 : 2]), c[0]);
      }
    },
  });

const cups = () =>
  pavilion({
    tint: violet, other: gold, sign: 'cup', wall: navy, roof: tent(BELL), stripes: 16, flag: coral, felt: ramp('#1f4a3a #2b6b4c #3b8a5b #54a86c #7dc787'),
    fill: (image) => {
      const next = random(8);
      for (let i = 0; i < 40; i++) {
        const [x, y] = [CX - 46 + next() * 92, 64 + next() * 30];
        if (i % 5) image.set(x, y, i % 2 ? '#ffe48d' : '#c0cdf2');
        else pixels(image, Math.round(x), Math.round(y), ['.a.', 'aaa', '.a.'], { a: '#ffe48d' });
      }
      goblet(image, CX - 29, 118);
      goblet(image, CX + 29, 118);
      goblet(image, CX, 123);
      layer(image, (one) => one.ellipse(CX + 17, 124, 4, 4, orb(blue, 3)));
      pixels(image, CX + 15, 118, ['.g.g', 'ggg.'], { g: LEAF.summer[3] });
    },
  });

const hoops = () =>
  pavilion({
    plan: OCTO, tint: orange, sign: 'basket', wall: navy, roof: tent(DOME), stripes: 24, flag: green, felt: OAK,
    fill: (image) => {
      for (const s of [-1, 1]) {
        const x = CX + s * 26;
        lathe(image, x, 119, [[0, 5], [2, 5], [3, 1.8], [22, 1.8]], ({ u }) => tone(IRON, 2.6 + round(u) * 2.4));
        // Le panneau a une épaisseur : on en voit la tranche du dessus.
        layer(image, (one) => cover(one, x - 14, 80, x + 14, 104, (px, y) => {
          if (y < 83) return tone(coral, 4.4);
          const [dx, dy] = [Math.abs(px + 0.5 - x), y - 83];
          if (dx > 12 || dy > 18) return tone(coral, 2.8 - (px - x) * 0.03);
          return dx < 6 && dy > 5 && dy < 15 && (dx > 4.4 || dy < 7) ? coral[2] : tone(CREAM, 4.6 - (px - x + 14) * 0.03);
        }));
        for (let k = 0; k < 11; k++) for (let i = -7; i <= 7; i++) if (Math.abs(i) < 7 - k * 0.32 && ((i + k) % 4 === 0 || (i - k) % 4 === 0)) image.set(x + i, 103 + k, CREAM[k % 3 ? 4 : 3]);
        layer(image, (one) => one.fill(x - 9, 97, x + 9, 107, (px, y) => Math.abs(Math.hypot((px - x) / 7.4, (y - 102) / 3.6) - 1) < 0.24, (px, y) => orange[y > 102 ? 4 : 2]), orange[0]);
      }
      for (const [x, y] of [[-7, 118], [7, 118], [-14, 125], [0, 125], [14, 125]]) basketball(image, CX + x, y, 6.6);
    },
  });

/** La boutique : un présentoir rond à deux étages, chargé de décorations. */
const shop = () =>
  pavilion({
    plan: OCTO, tint: teal, wall: ramp('#3a1f28 #63352a #8d522d #b4753a #d39a4d'), felt: ramp('#5a2436 #7d3447 #a04a58 #bd666c #d98e8b'), roof: pagoda, stripes: 24, flag: coral,
    sign: (one, cx, cy) => {
      one.polygon([[cx - 8, cy], [cx - 1, cy - 7], [cx + 8, cy - 7], [cx + 8, cy + 2], [cx + 1, cy + 8]], (x, y) => tone(gold, 3.6 - (x + y - cx - cy) * 0.1));
      one.ellipse(cx + 4.4, cy - 3.4, 1.8, 1.8, coral[1]);
      one.rect(cx - 3, cy, 5, 1.4, coral[2]);
    },
    fill: (image) => {
      const y = (n) => 104 + n;
      lathe(image, CX, 113, [[0, 36], [8, 36]], turned(OAK, { base: 3 }), { flat: 0.28, cap: (u, v, x, py) => tone(OAK, 4.3 - u * 0.6 + valueNoise(x / 6, py / 2, 3)) });
      // En haut : vase fleuri, boule à neige, peluche, lampe.
      lathe(image, CX - 28, y(-1), [[0, 3], [5, 5], [9, 4.4], [12, 2.6], [13, 3.4]], ({ u, h }) => tone(h === 6 ? CREAM : blue, 2.8 + round(u) * 2.6));
      for (const [dx, dy, c] of [[-4, -17, pink], [0, -20, yellow], [4, -17, coral]]) layer(image, (one) => one.ellipse(CX - 28 + dx, y(dy), 3, 3, ball(c, 3.2)), c[0]);
      lathe(image, CX - 9, y(1), [[0, 6.4], [4, 5]], turned(OAK, { base: 3 }));
      layer(image, (one) => one.ellipse(CX - 9, y(-11), 7.4, 7.4, (x, py, u, v) => (v > 0.45 ? '#ffffff' : Math.abs(u) < 0.34 && v > -0.1 ? coral[3] : Math.hypot(u, v) > 0.86 ? GLASS[2] : u + v < -0.7 ? GLASS[5] : GLASS[3])), GLASS[0]);
      toy(image, CX + 11, y(-6), pink, 'point', 7.6);
      lathe(image, CX + 29, y(-1), [[0, 4], [1, 4], [2, 1.4], [9, 1.4]], ({ u }) => tone(gold, 3 + round(u) * 2));
      lathe(image, CX + 29, y(-6), [[0, 7], [10, 4]], ({ u }) => tone(yellow, 3.8 + round(u) * 1.6), { cap: () => yellow[5] });
      // Devant : coussin, paquets, peluches.
      for (const [x, w, h, c, r] of [[-33, 14, 10, violet, yellow], [16, 16, 9, green, CREAM]])
        layer(image, (one) => {
          cover(one, CX + x, 121 - h, CX + x + w, 125, (px, py) => (Math.abs(px + 0.5 - CX - x - w / 2) < 1.6 ? r[py < 125 - h ? 5 : 3] : py < 125 - h ? tone(c, 4.4) : tone(c, 3 - (px - CX - x) * 0.07)));
          for (const s of [-1, 1]) one.ellipse(CX + x + w / 2 + s * 3, 120 - h, 3, 2, r[4]);
        }, c[0]);
      toy(image, CX - 8, 121, yellow, 'long', 6.4);
      toy(image, CX + 6, 123, blue, 'round', 5.4);
    },
  });

/** Le tape-taupe : une pelouse ronde en façade, sous un petit toit à l'arrière. */
const whack = () => {
  const image = new Raster(148, 164);
  const [top, rx, ry] = [111, 62, 28];
  const height = FOOT - top - ry;
  for (const s of [-1, 1]) lathe(image, CX + s * 41, top - 13, [[0, 3.6], [2, 3.6], [3, 2.6], [64, 2.6]], ({ u, h }) => tone(CREAM, 3 + round(u) * 2.4 + ((h + u * 3) % 10 < 4 ? -1 : 0)));
  // Un tableau de score entre les mâts.
  layer(image, (one) => cover(one, CX - 37, 62, CX + 37, 92, (x, y) => {
    if (y < 65) return tone(OAK, 5);
    const edge = x < CX - 34 || x > CX + 33 || y > 88;
    return edge ? tone(OAK, 3.4 - (x - CX) * 0.02) : tone(navy, 1.6 + valueNoise(x / 6, y / 6, 2) * 0.6);
  }));
  for (const [i, c] of [coral, yellow, teal, pink, yellow].entries()) {
    const x = CX - 24 + i * 12;
    layer(image, (one) => one.ellipse(x, 78, 4.4, 4.4, orb(c, 3.2)), c[0]);
  }
  layer(image, (one) => {
    skirt(one, ROUND, CX, top, rx, ry, height, panelled(orange, height));
    plate(one, ROUND, CX, top, rx, ry, (d, u, v, x, y) => {
      if (d > 0.9) return tone(OAK, (d > 0.97 ? 5.4 : 4) - u * 0.6 + ((turnOf(u, v) * 30) % 1 < 0.08 ? -1.2 : 0));
      const blade = valueNoise(x / 2, y / 1.4, 6) * 0.8 + ((x * 7 + y * 13) % 19 === 0 ? 1 : 0);
      return tone(LEAF.summer, (Math.floor((x - CX + 200) / 13) % 2 ? 3.7 : 3) - u * 0.4 + blade - (d > 0.84 ? 1.2 : 0));
    });
  });
  skirt(image, ROUND, CX, top, rx, ry, height, pennants([CREAM, green, gold], 28));
  for (const [x, y, up] of [[-27, 98, 1], [4, 95, 0], [31, 100, 1], [-38, 114, 0], [-6, 116, 1], [34, 118, 0], [15, 130, 0], [-21, 129, 0]]) up ? mole(image, CX + x, y) : image.ellipse(CX + x, y, 11, 5, (px, py, u, v) => (Math.hypot(u, v) > 0.8 ? '#7a5230' : v < 0 ? '#1f1210' : '#3a241a'));
  const peak = canopy(image, ROUND, CX, 42, 52, 18, [[0, 1], [3, 0.92], [14, 0.55], [24, 0.2], [30, 0.05]], { tint: green, other: gold, stripes: 24, drop: 9, lights: 7 });
  finial(image, CX, peak, coral);
  medallion(image, CX, 48, coral, SIGNS.mole, 13);
  // Le maillet, debout sur sa grosse tête.
  const [mx, my] = [CX + 57, FOOT];
  lathe(image, mx, my - 6, [[0, 1.6], [36, 1.6], [37, 2.4], [40, 2]], turned(OAK, { base: 3.6 }));
  lathe(image, mx, my, [[0, 9], [1, 9.6], [4, 9.6], [5, 9], [11, 9], [12, 9.6], [15, 9.6], [16, 9]], ({ u, h }) => tone(h < 5 || h > 11 ? CREAM : yellow, 2.7 + round(u) * 2.6), { cap: (u, v) => (Math.hypot(u, v) < 0.24 ? OAK[1] : tone(yellow, 4 - u * 0.7 - v * 0.7)) });
  return image;
};

// ── Les machines : un coffre, une cloche de verre, un chapeau lumineux ────────

function machine({ plan, tint, second, inside, sign, seal, front }) {
  const image = new Raster(96, 146);
  const [cx, foot] = [48, 142];
  const [rx, ry, desk, lid] = [37, 14, 94, 38];
  const height = foot - desk - ry;
  layer(image, (one) => {
    skirt(one, plan, cx, desk + 4, rx - 2, ry - 1, height - 3, (turn, k, light, x, y, u) => {
      if (k > height - 8) return tone(tint, 0.8 + light);
      const at = (turn * 24) % 1;
      return tone(k > height - 11 ? gold : tint, 2.7 + light * 1.4 + (plan === OCTO ? 0 : at < 0.08 ? -0.8 : at < 0.2 ? 0.5 : 0) - (k < 4 ? 0.9 : 0));
    });
    // La tablette en débord.
    skirt(one, plan, cx, desk, rx + 3, ry + 2, 5, (turn, k, light) => tone(second, 3.4 + light * 1.3 - k * 0.45));
    plate(one, plan, cx, desk, rx + 3, ry + 2, (d, u) => tone(second, (d > 0.95 ? 4.8 : 3.8) - u * 0.7));
  });
  // La vitrine : le fond, ce qu'elle contient, puis le verre.
  const glass = new Raster(image.width, image.height);
  const [gx, gy] = [rx - 3, ry - 2];
  for (let x = cx - gx; x < cx + gx; x++) {
    const u = (x + 0.5 - cx) / gx;
    const [a, b] = [Math.round(lid - plan.rim(u) * gy), Math.round(desk + plan.rim(u) * gy)];
    for (let y = a; y < b; y++) glass.set(x, y, '#000000');
  }
  const room = new Raster(image.width, image.height);
  inside(room, { cx, desk, lid, gx, gy, plan });
  cover(image, 0, 0, image.width, image.height, (x, y) => (glass.opaque(x, y) ? room.get(x, y) : null));
  cover(image, cx - gx, lid, cx + gx, desk + gy, (x, y) => {
    if (!glass.opaque(x, y)) return null;
    const u = (x + 0.5 - cx) / gx;
    const border = !glass.opaque(x - 1, y) || !glass.opaque(x + 1, y) || !glass.opaque(x, y + 1);
    if (border) return GLASS[0];
    const shine = (u > -0.88 && u < -0.76) || (u > -0.7 && u < -0.66) ? 0.5 : u > 0.8 ? 0.22 : plan === OCTO && Math.abs(Math.abs(u) - 0.414) < 0.03 ? 0.4 : 0;
    return mix(image.get(x, y), shine ? '#ffffff' : '#1d1433', shine || Math.max(0, Math.abs(u) - 0.6) * 0.5);
  });
  // Le chapeau : un bandeau d'ampoules sous une coupole.
  canopy(image, plan, cx, lid - 7, rx + 2, ry + 1, [[0, 1], [2, 0.97], [7, 0.78], [11, 0.5], [14, 0.2], [15, 0.08]], { tint, other: second, stripes: 16, drop: 3, lights: 0 });
  layer(image, (one) => {
    skirt(one, plan, cx, lid - 6, rx + 3, ry + 1, 13, (turn, k, light) => (k < 2 || k > 10 ? tone(gold, 3.4 + light - (k > 10 ? 1 : 0)) : tone(second, 2.5 + light * 1.4)));
  });
  bulbs(image, [-0.92, -0.76, -0.56, 0.56, 0.76, 0.92].map((u) => [cx + u * (rx + 2), lid + 1 + plan.rim(u) * (ry + 1)]));
  finial(image, cx, 16);
  medallion(image, cx, lid + 11, seal, sign, 11);
  front(image, { cx, desk, foot, rx, ry });
  return image;
}

const claw = () =>
  machine({
    plan: ROUND, tint: pink, second: teal, seal: navy,
    sign: (one, cx, cy) => pixels(one, cx - 5, cy - 5, ['....aa....', '....aa....', '..aaaaaa..', '.aa.aa.aa.', 'aa..aa..aa', 'a...aa...a', 'a...aa...a', '.a......a.'], { a: '#ffffff' }),
    inside: (image, { cx, desk, lid, gx }) => {
      cover(image, cx - gx, 0, cx + gx, desk + 14, (x, y) => tone(blue, 1.8 + (y - lid) / 26 + (x - cx) / 60 + ((x - cx + 60) % 12 === 0 ? -0.5 : 0)));
      const [tx, ty] = [cx + 9, 62];
      cover(image, tx - 1, 0, tx + 1, ty, (x) => IRON[x === tx ? 2 : 5]);
      lathe(image, tx, ty + 6, [[0, 5], [3, 5], [6, 2]], ({ u }) => tone(IRON, 2.8 + round(u) * 2.6));
      layer(image, (one) => {
        for (const s of [-1, 0, 1]) one.stroke([tx + s * 3, ty + 5], [tx + s * 9, ty + 9], [tx + s * 5, ty + 15], 1.4, 1, IRON[s < 0 ? 5 : s ? 2 : 4]);
      });
      const tints = [yellow, coral, green, violet, CREAM, pink, orange, teal];
      const kinds = ['long', 'round', 'point'];
      for (let j = 0; j < 4; j++) for (let i = 0; i < 6; i++) toy(image, Math.round(cx - 28 + i * 11 + (j % 2) * 5), Math.round(82 + j * 6 - Math.cos((i - 2.5) / 2) * 2), tints[(i * 3 + j * 5) % 8], kinds[(i + j) % 3], 5.6);
    },
    front: (image, { cx, desk }) => {
      lathe(image, cx - 18, desk + 13, [[0, 3.4], [2, 3], [3, 1.2], [9, 1.2]], ({ u }) => tone(IRON, 2.8 + round(u) * 2));
      layer(image, (one) => one.ellipse(cx - 18, desk + 1, 3.8, 3.8, orb(coral, 3.2)), coral[0]);
      lathe(image, cx + 17, desk + 14, [[0, 4.6], [2, 4.6]], ({ u }) => tone(gold, 2.4 + round(u) * 2), { cap: (u, v) => tone(yellow, 4 - u - v) });
      // La trappe : un tiroir arrondi où tombe la peluche.
      layer(image, (one) => one.fill(cx - 13, desk + 24, cx + 13, desk + 43, (x, y) => y > desk + 34 || Math.hypot((x - cx) / 12.4, (y - desk - 35) / 10) < 1, (x, y) => (Math.hypot((x - cx) / 10, (y - desk - 36) / 9) < 1 || (Math.abs(x + 0.5 - cx) < 10 && y > desk + 35 && y < desk + 41) ? mix(pink[0], '#160a1c', 0.6) : tone(gold, 3.4 - (x - cx) * 0.08))));
      toy(image, cx + 2, desk + 37, yellow, 'round', 4.6);
    },
  });

const pusher = () =>
  machine({
    plan: OCTO, tint: navy, second: gold, seal: violet,
    sign: (one, cx, cy) => one.ellipse(cx, cy, 7, 7, (x, y, u, v) => (Math.hypot(u, v) > 0.74 ? gold[5] : Math.abs(u) < 0.16 && Math.abs(v) < 0.5 ? gold[5] : tone(gold, 2.6 - u - v))),
    inside: (image, { cx, desk, gx, gy, plan }) => {
      cover(image, cx - gx, 0, cx + gx, desk + 14, (x, y) => tone(violet, 1.4 + (y - 40) / 40 + (x - cx) / 70));
      const next = random(4);
      const coins = (cy, rx, ry, count) =>
        Array.from({ length: count }, () => [next() * TAU, Math.sqrt(next()) * 0.92])
          .map(([a, r]) => [cx + Math.cos(a) * r * rx, cy + Math.sin(a) * r * ry])
          .sort((a, b) => a[1] - b[1])
          .forEach(([x, y]) => {
            image.ellipse(x, y + 1, 3.6, 2.2, gold[1]);
            image.ellipse(x, y, 3.6, 2.2, (px, py, u, v) => tone(gold, 3.6 - u - v));
          });
      // Le grand plateau, puis celui qui avance, deux marches plus haut.
      plate(image, plan, cx, desk, gx, gy, (d, u) => tone(IRON, 3 - u));
      coins(desk - 1, gx, gy, 90);
      for (const [cy, r, h] of [[desk - 13, 25, 9], [desk - 26, 14, 9]]) {
        layer(image, (one) => {
          skirt(one, plan, cx, cy, r, r * 0.38, h, (turn, k, light) => tone(k < 2 ? gold : IRON, (k < 2 ? 4 : 2.8) + light * 1.5));
          plate(one, plan, cx, cy, r, r * 0.38, (d, u) => tone(IRON, 3.8 - u));
        });
        coins(cy - 1, r - 2, r * 0.32, r > 20 ? 34 : 14);
      }
    },
    front: (image, { cx, desk }) => {
      lathe(image, cx, desk + 16, [[0, 5], [3, 5]], ({ u }) => tone(IRON, 2.6 + round(u) * 2.4), { cap: (u) => (Math.abs(u) < 0.2 ? INK : IRON[4]) });
      // Le bac où tombent les pièces gagnées.
      layer(image, (one) => cover(one, cx - 14, desk + 25, cx + 14, desk + 42, (x, y) => (y < desk + 28 || x < cx - 11 || x > cx + 10 || y > desk + 39 ? tone(gold, (y < desk + 28 ? 4.4 : 3) - (x - cx) * 0.05) : '#1b1230')));
      for (let i = 0; i < 11; i++) {
        const [x, y] = [cx - 8 + (i % 6) * 3.3 + (i > 5 ? 1.6 : 0), desk + 37 - (i > 5 ? 3 : 0)];
        image.ellipse(x, y + 1, 3, 2, gold[1]);
        image.ellipse(x, y, 3, 2, (px, py, u, v) => tone(gold, 3.6 - u - v));
      }
    },
  });

// ── Flipper, piste, cloche ───────────────────────────────────────────────────

// ── L'arche, les mâts et la charrette ────────────────────────────────────────

/** La silhouette du drap : un petit Pokémon à grandes oreilles. */
const EARS = ['.kk..............kk.....', '.kkk............kkk.....', '.kkkk..........kkkk..kkk', '..kkk..........kkk..kkkk', '..kkkk........kkkk.kkkkk', '...kkkkkkkkkkkkkk..kkkkk', '....kkkkkkkkkkkk....kkkk', '...kkkkkkkkkkkkkk..kkkk.', '..kkkkkkkkkkkkkkkk.kkk..', '..kkkkkkkkkkkkkkkk.kkkk.', '..kkkkkkkkkkkkkkkk..kkkk', '..kkkkkkkkkkkkkkkk.kkkk.', '...kkkkkkkkkkkkkk.kkkk..', '....kkkkkkkkkkkk..kkk...', '...kkkkkkkkkkkkkkkkk....', '..kkkkkkkkkkkkkkkkk.....', '..kkkkkkkkkkkkkkkkk.....', '.kk.kkkkkkkkkkkk.kk.....', '....kkkkkkkkkkkk........', '....kkkkkkkkkkkk........', '...kkkkk....kkkkk.......'];

/** Identifiant → dessin, dans environment/. */
export const BOOTHS = {
  fair_shop: shop,
  fair_theatre: theatre,
  fair_claw: claw,
  fair_whack: whack,
  fair_cans: cans,
  fair_balloons: balloons,
  fair_cups: cups,
  fair_pusher: pusher,
  fair_hoops: hoops,
};
export const BOOTHS_SNOW = Object.fromEntries(Object.entries(BOOTHS).map(([id, draw]) => [`${id}_winter`, () => snowOn(draw(), 4)]));


// ── Les ombres ───────────────────────────────────────────────────────────────

const stallShade = () => {
  const s = new Shade().drum(0, 22, 56, 0, 28, 56, 0.39).drum(0, 22, 64, 80, 92, 58, 0.39).drum(0, 22, 58, 92, 126, 6, 0.39);
  for (const x of [-51, 51]) s.box([x - 3, x + 3], [12, 18], [28, 84]);
  return s.soften(1).touch((t) => t.drum(0, 22, 56, 0, 1, 56, 0.39));
};
const whackShade = () => {
  const s = new Shade().drum(0, 28, 62, 0, 21, 62, 0.45).drum(0, 44, 52, 74, 86, 46, 0.35).drum(0, 44, 46, 86, 106, 6, 0.35).box([-37, 37], [44, 48], [40, 74]);
  for (const x of [-41, 41]) s.box([x - 3, x + 3], [40, 46], [20, 78]);
  return s.drum(57, 5, 9, 0, 16).bar([57, 5, 12], [57, 5, 46], 2).soften(1).touch((t) => t.drum(0, 28, 62, 0, 1, 62, 0.45));
};
const cabinetShade = () => new Shade().drum(0, 14, 37, 0, 38, 40, 0.38).drum(0, 14, 34, 36, 96, 40, 0.38).drum(0, 14, 40, 92, 114, 10, 0.38).soften(1).touch((t) => t.drum(0, 14, 36, 0, 1, 36, 0.38));

export const BOOTHS_SHADOWS = Object.fromEntries(
  Object.entries({ fair_stall: stallShade, fair_whack: whackShade, fair_cabinet: cabinetShade }).map(([id, draw]) => [id, () => draw().image()]),
);
