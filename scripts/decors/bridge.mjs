// Le Pont de corde : ses planches qui penchent, ses cordages, les pitons où il s'accroche, et la vallée tout en bas.
import { clamp, mix, random, rgba, sheet, valueNoise } from './kit.mjs';
import { LEAF, NEEDLE, pixels, ramp } from './art.mjs';
import { crag } from './alps.mjs';
import { CREAM, GREEN, grain, OAK, RED, STONE } from './gifts.mjs';
import { ball, both, box, carve, cone, egg, join, stick, torus } from './solid.mjs';

const SNOW = ramp('#6f86bd #93aad4 #b9cde8 #d6e4f4 #ecf4fb #ffffff #ffffff');
const ROPE = ramp('#3b2230 #6e4632 #9a6b40 #c2935a #dfb97c #f3dca6 #fff3d0');
/** Un vieux bois grisé par la pluie. */
const GREY = ramp('#2e2430 #54464e #7b6a68 #a08f84 #c0b09c #dccfb8 #f3ebd6');
const VEIL = '#8fb9cf';

// ── Les planches ─────────────────────────────────────────────────────────────
const [PLANK_W, PLANK_H] = [100, 28];
/** De combien une planche penche, d'un bout à l'autre de la planche de dessins. */
const LEANS = [-3, -2, -1, 0, 1, 2, 3];
const HALF = 44;
const strands = (seed) => (x, y, z, n) => {
  const vein = Math.abs(valueNoise(x / 17, z / 1.9 + seed * 7, seed)) < 0.09 ? -1.1 : 0;
  return vein + valueNoise(x / 9, z / 1.6, seed + 3) * 0.75 + (n[1] < 0.5 ? -0.5 : 0);
};
const lashing = (x) => [-3.4, 0, 3.4].map((d) => ({ form: box([x + d * 0.72, 3, 0], [1.15, 3.4, 8.4], 1), colors: ROPE, base: 2.9, seam: 0.7 }));
const nail = (x) => ({ form: ball([x, 5.3, 1], 1.1), colors: STONE, base: 2.2, seam: 0.4 });
/** Un morceau de planche, de `from` à `to`, avec des bouts nets ou arrachés. */
const board = (seed, from, to, base, wood = OAK) => {
  const torn = (edge, way) => (x, y, z) => (way * (x - edge) + valueNoise(z / 1.3, y / 2, seed + edge) * 4.5) * 0.6;
  const next = random(seed);
  const flat = box([next() * 2 - 1, 3, next() - 0.5], [HALF - 1 + next() * 4, 3, 5.7 + next() * 0.7], 1.4);
  return { form: both(flat, ...(from > -HALF ? [torn(from, -1)] : []), ...(to < HALF ? [torn(to, 1)] : [])), colors: wood, base, paint: strands(seed) };
};
/** De la mousse dans les veines, par plaques. */
const mossy = (one, from = 0.22, seed = 61) => ({ ...one, paint: (x, y, z, n) => (n[1] > 0.4 && valueNoise(x / 7, z / 4, seed) > from ? { colors: GREEN, by: 0.6 + valueNoise(x / 1.6, z / 1.6, 12) } : one.paint(x, y, z, n)) });
const crack = (side) => (x, y, z) => Math.abs(x - side * 9 - Math.sin(z * 0.9) * 2.6) < 0.9 || (side * x > 9 && Math.abs(z - 1 - Math.sin(x * 0.35) * 2.4) < 0.7);
const cracked = (seed, side) => {
  const one = board(seed, -HALF, HALF, 2.1);
  return [{ ...one, paint: (x, y, z, n) => (crack(side)(x, y, z) ? -3 : one.paint(x, y, z, n) - (side * x > 6 ? 0.5 : 0)) }, ...lashing(-39), ...lashing(39)];
};
const PLANKS = [
  () => [board(3, -HALF, HALF, 2.5), ...lashing(-39), ...lashing(39), nail(-30), nail(30)],
  () => [mossy(board(8, -HALF, HALF, 1.9, GREY)), ...lashing(-39), ...lashing(39), nail(-31), nail(29)],
  () => [mossy(board(14, -HALF, HALF, 2.7), 0.35, 74), ...lashing(-39), ...lashing(39), nail(-29), nail(31)],
  () => cracked(21, -1),
  () => cracked(26, 1),
  // Ce qui reste quand l'autre moitié est partie : la gauche, puis la droite.
  () => [board(31, -HALF, -3, 2.4), ...lashing(-39), nail(-30)],
  () => [board(37, 3, HALF, 2.4), ...lashing(39), nail(30)],
];
const planks = () => sheet(PLANK_W, PLANK_H, PLANKS.length * LEANS.length, 1, (image, cell) => {
  const drawn = (planks.made ??= PLANKS.map((parts) => carve(PLANK_W, PLANK_H, parts(), { cx: 50, foot: 18, plunge: 0.68 })))[Math.floor(cell / LEANS.length)];
  const lean = LEANS[cell % LEANS.length];
  // Elle penche colonne par colonne : ses pixels restent francs.
  for (let x = 0; x < PLANK_W; x++) {
    const drop = Math.round(((x - 50) / 50) * lean * 2);
    for (let y = 0; y < PLANK_H; y++) if (drawn.opaque(x, y)) image.set(x, y + drop, drawn.get(x, y));
  }
});

// ── Les cordages ─────────────────────────────────────────────────────────────
/** Un bout de main courante qui se répète tous les 14 pixels, puis la cordelette qui la relie à une planche. */
const ropes = () => sheet(14, 30, 3, 1, (image, cell) => {
  // La troisième court sous les planches, dans leur ombre : on la voit par les trous.
  if (cell === 2) {
    for (let y = 0; y < 30; y++) for (let x = -3; x <= 3; x++) image.set(7 + x, y, Math.abs(x) === 3 ? ROPE[0] : ROPE[clamp(Math.round(2.2 - x * 0.5 - ((((y + x) % 6) + 6) % 6 < 1.6 ? 1 : 0)), 1, 6)]);
    return;
  }
  const isCord = cell === 1;
  if (!isCord) {
    for (let y = 16; y < 30; y++) for (let x = -3; x <= 3; x++) {
      const twist = (((y + x * 1.1) % 7) + 7) % 7;
      image.set(7 + x, y, Math.abs(x) === 3 ? ROPE[0] : ROPE[clamp(Math.round(3.6 - x * 0.75 - (twist < 1.4 ? 2 : twist < 3 ? 0 : -0.6)), 1, 6)]);
    }
    return;
  }
  for (let y = 0; y < 27; y++) for (let x = -2; x <= 2; x++) image.set(7 + x, y, Math.abs(x) === 2 ? ROPE[0] : ROPE[clamp(3 - x + ((y + x) % 4 === 0 ? -1 : 0), 1, 6)]);
  for (const y of [2, 24]) for (let dy = -4; dy <= 4; dy++) for (let x = -5; x <= 5; x++) {
    const r = Math.hypot(x / 5, dy / 3.8);
    if (r <= 1 && y + dy >= 0) image.set(7 + x, y + dy, r > 0.76 ? ROPE[0] : ROPE[clamp(Math.round(3.8 - x * 0.35 - dy * 0.5 - ((x + dy) % 3 === 0 ? 1 : 0)), 1, 6)]);
  }
});

/** Les fanions du col, pendus à la main courante : quatre couleurs, deux temps du vent. */
const CLOTHS = [RED, ramp('#1d2b5e #2f4f96 #4279c4 #63a2e2 #94c8f3 #c8e6fb #f3fbff'), ramp('#4a2413 #8a4f1d #c47f26 #e8ac38 #f9d264 #ffec9e #fffbe0'), GREEN];
const flags = () => sheet(16, 22, 8, 1, (image, cell) => {
  const [colors, sway] = [CLOTHS[cell % 4], cell > 3 ? 1.6 : -0.6];
  const cloth = (x, y, z) => box([0, 8, 0], [4.6 - (y < 5 ? Math.max(0, 1.6 - Math.abs(x) * 0.5) : 0), 6.4, 0.9], 0.6)(x - (13 - y) * sway * 0.12, y + (y < 6 ? (1 - Math.abs(x) / 4.6) * -2.4 : 0), z - Math.sin(y * 0.5 + sway) * 1.3);
  image.blit(carve(16, 22, [
    { form: cloth, colors, base: 2, paint: (x, y, z) => (Math.abs(y - 11.6) < 0.7 ? { colors: CREAM, by: 0.4 } : Math.sin(y * 0.5 + sway) * 0.7) },
    { form: stick([-5, 15, 0.6], [5, 15, 0.6], 1.2), colors: ROPE, base: 2.8, seam: 0.8 },
  ], { cx: 8, foot: 19, plunge: 0.4 }));
});

/** Le gros poteau qui tient les cordes, seul puis coiffé de neige. */
const posts = () => sheet(34, 62, 2, 1, (image, isSnowy) => {
  const trunk = join(cone([0, 0, 0], 46, 7, 6), egg([0, 46, 0], [6.2, 2.6, 6.2]));
  image.blit(carve(34, 62, [
    { form: trunk, colors: OAK, base: 2.3, paint: (x, y, z) => (Math.abs(valueNoise(x / 2, y / 13, 5)) < 0.1 ? -1.2 : valueNoise(x / 1.6, y / 9, 6) * 0.8) },
    ...[24, 28, 32, 36].map((y) => ({ form: torus([0, y, 0], 7.2, 2.1), colors: ROPE, base: 3, seam: 0.8, paint: (x, _, z) => (Math.floor((Math.atan2(z, x) * 7 + y) * 0.9) % 3 === 0 ? -1.2 : 0) })),
    { form: join(crag([-7, 3, 5], [7, 6, 6], 4), crag([7, 2.5, 6], [6.5, 5, 6], 9)), colors: STONE, base: 2.6, paint: (x, y, z) => grain(x, y, z, 3, 7) * 0.8 },
    ...(isSnowy ? [{ form: egg([0, 47.5, 0], [7.4, 4, 7.4]), colors: SNOW, base: 2.8, seam: 1 }] : []),
  ], { cx: 17, foot: 54 }));
});

// ── Les pitons ───────────────────────────────────────────────────────────────
const [PEAK_W, PEAK_H] = [236, 212];
const GRANITE = ramp('#2a2446 #3f3a62 #56537c #6f6f96 #898bac #a5a9c1 #c4c9d6 #e4e8ea');
/** Une colonne de roche qui sort de la brume, coiffée d'herbe ou de neige. */
const pillars = () => sheet(PEAK_W, PEAK_H, 2, 1, (image, isSnowy) => {
  const [cx, cy, rx, ry] = [118, 52, 108, 44];
  const next = random(41);
  const turf = isSnowy ? SNOW : GREEN;
  // De grands pans de roche dressés côte à côte, chacun son arête, sa hauteur et sa cassure.
  const slabs = Array.from({ length: 10 }, (_, i) => ({ at: -1.45 + (i + 0.25 + next() * 0.5) * 0.29, wide: 0.17 + next() * 0.07, edge: (next() - 0.5) * 0.9, tone: next() * 1.2 - 0.6, broken: [[14 + next() * 26], [], [46 + next() * 20, 84]][Math.floor(next() * 3)], low: next() * 8 }));
  const [round, fine, rough] = [(x, y) => valueNoise(x / 17, y / 12, 5), (x, y) => valueNoise(x / 2.2, y / 2.2, 6), (x, y) => valueNoise(x / 5, y / 7, 8)];
  const rim = (u) => 1 + valueNoise(u * 6 + 9, 2, 3) * 0.035;
  for (let x = 0; x < PEAK_W; x++) {
    const u = (x + 0.5 - cx) / rx;
    if (Math.abs(u) >= 1) continue;
    const arc = Math.sqrt(1 - u * u) * ry * rim(u);
    const [back, lip] = [cy - arc, cy + arc];
    const angle = Math.asin(u);
    const near = slabs.map((slab) => ({ slab, d: (angle - slab.at) / slab.wide })).sort((a, b) => Math.abs(a.d) - Math.abs(b.d));
    const [{ slab, d }, other] = near;
    const seam = Math.abs(other.d) - Math.abs(d);
    const hem = lip + 3 + Math.abs(fine(x * 1.3, 40)) * 7 + Math.abs(rough(x, 3)) * 3;
    for (let y = Math.floor(back); y < PEAK_H; y++) {
      let color;
      if (y < lip) {
        const k = (y - back) / (lip - back + 1);
        color = turf[clamp(Math.round(3.7 + k * 0.7 + round(x, y) * 0.7 + fine(x, y) * 0.6 - (k < 0.05 ? 1 : 0)), 1, 5)];
      } else if (y < hem) color = turf[clamp(Math.round(4.4 - (y - lip) * 0.36 + fine(x, y) * 0.6), 0, 5)];
      else {
        const v = y - lip - slab.low;
        // Le pan se casse en marches ; sous chacune, une ombre, et sur son dessus un peu de verdure.
        const steps = slab.broken.map((at) => v - at - d * slab.edge * 14 - rough(x, 60) * 5);
        const under = steps.some((s) => s > 0 && s < 5) ? -1.6 : 0;
        const over = steps.some((s) => s <= 0 && s > -3.2);
        if (over && Math.abs(d) < 0.8) color = turf[clamp(Math.round(3 + fine(x, y)), 1, 5)];
        else {
          const lit = 4.3 - Math.max(0, u) * 2 - Math.max(0, -u - 0.75) * 3;
          color = GRANITE[clamp(Math.round(lit + slab.tone + (d > slab.edge ? -1.1 : 0.7) - (seam < 0.16 ? 2.4 : seam < 0.34 ? 0.8 : 0) + under + rough(x, y) * 0.7 + fine(x, y) * 0.45 - (y < hem + 5 ? 1.5 : 0)), 0, 7)];
        }
      }
      // Sa base se perd dans la brume, par bandes, puis par un tramage plutôt qu'un dégradé flou.
      const veil = Math.floor(clamp((y - 112) / 76, 0, 1) * 7) / 7;
      if (clamp((y - 158) / 50, 0, 1) > [0.12, 0.62, 0.87, 0.37][(x % 2) + (y % 2) * 2]) continue;
      image.set(x, y, veil > 0 ? mix(rgba(color), rgba(VEIL), veil * 0.75) : color);
    }
  }
  // Un trait sombre autour de l'herbe et le long de la roche, jusqu'à la brume.
  const line = (x, y) => !image.opaque(x, y) && y < 150 && [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([a, b]) => image.opaque(x + a, y + b));
  const rims = [];
  for (let y = 0; y < PEAK_H; y++) for (let x = 0; x < PEAK_W; x++) if (line(x, y)) rims.push([x, y]);
  for (const [x, y] of rims) image.set(x, y, y > 112 ? '#5d6a92' : '#2b1c3c');
  for (let i = 0; i < 46; i++) {
    const [a, r] = [next() * Math.PI * 2, Math.sqrt(next()) * 0.9];
    const [x, y] = [Math.round(cx + Math.cos(a) * r * rx), Math.round(cy + Math.sin(a) * r * ry)];
    if (isSnowy) { if (i % 3 === 0) pixels(image, x, y, ['.a.', 'a.a'], { a: '#a9bfe0' }); }
    else pixels(image, x, y, i % 4 === 3 ? ['.p.', 'pyp', '.p.'] : ['.a.', 'ab.', '.b.'], { a: '#a5d65f', b: '#3f9144', p: ['#ffffff', '#f9a8c8', '#8fb4ff'][i % 3], y: '#ffd84a' });
  }
});

// ── La vallée ────────────────────────────────────────────────────────────────
const [VALE_W, VALE_H] = [384, 512];
/** La forêt vue de très haut, sa rivière et ses clairières, dans l'air bleu ; elle se répète dans les deux sens. */
const vale = () => sheet(VALE_W, VALE_H, 2, 1, (image, isSnowy) => {
  const next = random(23);
  const far = (color, share = 0.34) => mix(rgba(color), rgba(VEIL), share);
  const turn2 = (y) => (y / VALE_H) * Math.PI * 2;
  const river = (y) => 214 + Math.sin(turn2(y)) * 92 + Math.sin(turn2(y) * 2 + 1) * 26;
  const wide = (y) => 21 + Math.sin(turn2(y) * 3) * 4;
  const field = (x, y) => Math.sin((x / VALE_W) * Math.PI * 4 + Math.sin(turn2(y) * 2) * 1.4) + Math.cos(turn2(y) * 3 + Math.sin((x / VALE_W) * Math.PI * 2) * 2);
  const [turf, water] = [isSnowy ? SNOW : GREEN, isSnowy ? ramp('#3b7bab #4a8cba #609fc9 #93c3df #e2f2f9') : ramp('#2f6db4 #3d83c8 #56a0dc #8fcbee #e6f8ff')];
  for (let y = 0; y < VALE_H; y++) for (let x = 0; x < VALE_W; x++) {
    const d = Math.abs(x - river(y)) - wide(y) + valueNoise(x / 4, y / 5, 4) * 1.4;
    if (d < 0) {
      const flow = valueNoise((x - river(y)) / 4, y / 13, 6) + valueNoise(x / 2, y / 6, 7) * 0.4;
      image.set(x, y, far(water[d > -2.5 ? 0 : flow > 0.62 ? 4 : flow > 0.34 ? 3 : flow > -0.2 ? 2 : 1], 0.22));
    } else if (d < 4) image.set(x, y, far(isSnowy ? SNOW[3] : ['#e8d3a0', '#cfae78', '#b98f5e'][d < 1.4 ? 2 : (x + y) % 5 === 0 ? 1 : 0], 0.26));
    else image.set(x, y, far(turf[clamp(Math.round(3 + valueNoise(x / 9, y / 7, 2) * 0.9 - (d < 6 ? 1 : 0)), 1, 5)]));
  }
  const spots = [];
  for (let row = 0; row < 58; row++) for (let i = 0; i < 40; i++) {
    const [x, y] = [((i + (row % 2) * 0.5 + (next() - 0.5) * 0.7) / 40) * VALE_W, ((row + (next() - 0.5) * 0.6) / 58) * VALE_H];
    const d = Math.abs(x - river(y)) - wide(y);
    const luck = next();
    if (d < 9 || (field(x, y) > 0.95 && luck > 0.06)) continue;
    spots.push({ x, y, r: 5 + next() * 2.6, isPine: next() < 0.62, tone: next() * 1.2 - 0.6 });
  }
  const put = (x, y, color) => image.set(((x % VALE_W) + VALE_W) % VALE_W, ((y % VALE_H) + VALE_H) % VALE_H, color);
  const over = (x, y) => { const [a, b] = [((x % VALE_W) + VALE_W) % VALE_W, ((y % VALE_H) + VALE_H) % VALE_H]; put(a, b, mix(image.get(a, b), rgba('#2b3f78'), 0.36)); };
  for (const { x, y, r } of spots) for (let dy = -3; dy <= 3; dy++) for (let dx = -5; dx <= 5; dx++) if ((dx / 5.5) ** 2 + (dy / 3.4) ** 2 < 1) over(Math.round(x + dx + r * 0.7), Math.round(y + dy + 1));
  for (const { x, y, r, isPine, tone } of spots) {
    const colors = isPine ? (isSnowy ? NEEDLE.snow : NEEDLE.summer) : isSnowy ? LEAF.snow : LEAF.summer;
    const last = colors.length - 1;
    if (isPine) {
      const tall = Math.round(r * 2.5);
      for (let dy = 0; dy < tall; dy++) {
        const tier = dy / tall;
        const half = Math.round(r * 0.95 * tier + ((dy % 4) - 1.5) * 0.55);
        for (let dx = -half; dx <= half; dx++) put(Math.round(x + dx), Math.round(y - tall + dy), far(colors[Math.abs(dx) === half || dy === tall - 1 ? 0 : clamp(Math.round(last * 0.58 + tone - (dx / r) * 1.7 - ((dy % 4) === 3 ? 1.2 : 0)), 1, last)]));
      }
      continue;
    }
    for (let dy = -Math.ceil(r); dy <= r; dy++) for (let dx = -Math.ceil(r); dx <= r; dx++) {
      const q = Math.hypot(dx, dy * 1.1) + valueNoise((x + dx) / 2, (y + dy) / 2, 9) * 0.9;
      if (q > r) continue;
      put(Math.round(x + dx), Math.round(y - r * 0.7 + dy), far(colors[q > r - 1 ? 0 : clamp(Math.round(last * 0.55 + tone - (dx + dy * 1.2) / r * 1.5 + valueNoise((x + dx) / 1.6, (y + dy) / 1.6, 3) * 0.9), 1, last)]));
    }
  }
});

export const BRIDGE = { bridge_planks: planks, bridge_ropes: ropes, bridge_flags: flags, bridge_posts: posts, bridge_pillars: pillars, bridge_vale: vale };
