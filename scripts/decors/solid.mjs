// Petit atelier de sculpture : un objet décrit en volumes, vu de trois quarts, éclairé par le soleil du jeu, puis rendu en pixels.
import { Raster, clamp, INK } from './kit.mjs';
import { SUN, Shade } from './shade.mjs';

/** Plongée de la vue : un cercle au sol s'aplatit de moitié, une hauteur garde presque toute sa taille. */
const PLUNGE = 0.55;
const LIGHT = [-0.52, 0.72, 0.46];
const FAR = 400;

// ── Volumes : distance au bord, négative à l'intérieur ; x vers la droite, y vers le haut, z vers nous ──
export const ball = ([cx, cy, cz], r) => (x, y, z) => Math.hypot(x - cx, y - cy, z - cz) - r;
export const egg = ([cx, cy, cz], [rx, ry, rz]) => (x, y, z) => {
  const k = Math.hypot((x - cx) / rx, (y - cy) / ry, (z - cz) / rz);
  return (k - 1) * Math.min(rx, ry, rz);
};
/** Bâton rond d'un point à l'autre, dont l'épaisseur peut changer. */
export const stick = ([ax, ay, az], [bx, by, bz], r0, r1 = r0) => {
  const [dx, dy, dz] = [bx - ax, by - ay, bz - az];
  const long = dx * dx + dy * dy + dz * dz;
  return (x, y, z) => {
    const t = clamp(((x - ax) * dx + (y - ay) * dy + (z - az) * dz) / long, 0, 1);
    return Math.hypot(x - ax - dx * t, y - ay - dy * t, z - az - dz * t) - r0 - (r1 - r0) * t;
  };
};
export const box = ([cx, cy, cz], [hx, hy, hz], r = 0) => (x, y, z) => {
  const [a, b, c] = [Math.abs(x - cx) - hx + r, Math.abs(y - cy) - hy + r, Math.abs(z - cz) - hz + r];
  return Math.hypot(Math.max(a, 0), Math.max(b, 0), Math.max(c, 0)) + Math.min(Math.max(a, b, c), 0) - r;
};
/** Tronc de cône debout. */
export const cone = ([cx, cy, cz], h, r0, r1 = r0) => (x, y, z) => {
  const t = clamp((y - cy) / h, 0, 1);
  return Math.max((Math.hypot(x - cx, z - cz) - r0 - (r1 - r0) * t) * 0.92, cy - y, y - cy - h);
};
/** Anneau couché ; `squash` l'aplatit. */
export const torus = ([cx, cy, cz], R, r) => (x, y, z) => Math.hypot(Math.hypot(x - cx, z - cz) - R, y - cy) - r;
export const hoop = ([cx, cy, cz], R, r) => (x, y, z) => Math.hypot(Math.hypot(x - cx, y - cy) - R, z - cz) - r;
export const join = (...all) => (x, y, z) => Math.min(...all.map((one) => one(x, y, z)));
export const cut = (one, ...holes) => (x, y, z) => Math.max(one(x, y, z), ...holes.map((hole) => -hole(x, y, z)));
export const both = (...all) => (x, y, z) => Math.max(...all.map((one) => one(x, y, z)));
/** Tourne un volume autour d'un point, dans le plan de deux axes (0 : x, 1 : y, 2 : z). */
export const turn = (one, angle, [a, b], at = [0, 0, 0]) => {
  const [c, s] = [Math.cos(angle), Math.sin(angle)];
  return (x, y, z) => {
    const p = [x - at[0], y - at[1], z - at[2]];
    const [u, v] = [p[a] * c + p[b] * s, p[b] * c - p[a] * s];
    p[a] = u;
    p[b] = v;
    return one(p[0] + at[0], p[1] + at[1], p[2] + at[2]);
  };
};

/**
 * Un objet de face qui fuit vers le fond : ses dessus se resserrent, ses montants restent droits.
 * `away` : la distance d'où on le regarde ; plus elle est courte, plus il fuit. `front` : la profondeur qui garde sa vraie largeur.
 */
export const vanishing = ({ cx, foot, plunge, away, front = 14, reach = 260 }) => {
  const [LOW, HIGH] = [Math.sin(plunge), Math.cos(plunge)];
  return (px, py) => {
    const [sx, sy] = [px - cx, foot - py];
    const z = reach * HIGH - sy * LOW;
    const pull = (sx * HIGH) / away;
    const long = Math.hypot(pull, 1);
    return [[sx * (1 - (z - front) / away), sy * HIGH + reach * LOW, z], [pull / long, -LOW / long, -HIGH / long]];
  };
};

/** Allonge un objet vers le fond et vers nous, avec ce qui est peint dessus. */
export const deepen = (parts, k) => parts.map(({ form, paint, ...part }) => ({ ...part, form: (x, y, z) => form(x, y, z / k), paint: paint && ((x, y, z, n) => paint(x, y, z / k, n)) }));

/** Tourne un objet entier sur lui-même, avec ce qui est peint dessus. */
export const facing = (parts, yaw) => {
  const [c, s] = [Math.cos(yaw), Math.sin(yaw)];
  const spin = (x, y, z) => [x * c + z * s, y, z * c - x * s];
  return parts.map(({ form, paint, ...part }) => ({ ...part, form: (x, y, z) => form(...spin(x, y, z)), paint: paint && ((x, y, z, n) => paint(...spin(x, y, z), spin(...n))) }));
};

/**
 * Une scène : des morceaux `{ form, colors, paint?, base?, soft?, seam? }`. `paint(x, y, z, normale)` rend un écart de ton, une
 * couleur, ou `{ colors, by }` ; `soft` : ni contour ni trait, pour le sable. Tout ce qui passe sous le sol (y < 0) disparaît.
 * `lens(px, py)` : une vraie perspective, `[départ, direction]` du regard en ce point ; `keep(morceau)` : ne garde que ces morceaux, les autres cachent toujours.
 * `mellow` : la lumière glisse sur tout l'objet, du coin haut gauche jusqu'au pied droit, plus sombre près du sol.
 * `plunge` : de combien la vue plonge ; `punch` : de combien les dessus s'éclairent et les faces s'assombrissent.
 */
export function carve(width, height, parts, { cx = width / 2, foot = height - 2, reach = 140, ink = INK, spread = 1, pose = null, plunge = PLUNGE, punch = 0, lens = null, keep = null, mellow = 0 } = {}) {
  const [LOW, HIGH] = [Math.sin(plunge), Math.cos(plunge)];
  const placed = pose ? parts.map((part) => ({ ...part, form: pose(part.form) })) : parts;
  const nearest = (x, y, z) => {
    let [best, who] = [Infinity, null];
    for (const part of placed) {
      const d = part.form(x, y, z);
      if (d < best) [best, who] = [d, part];
    }
    return [best, who];
  };
  const image = new Raster(width, height);
  const depth = new Float32Array(width * height).fill(Infinity);
  const owner = new Array(width * height).fill(null);
  const tones = new Array(width * height).fill(null);
  /** 1 : un dessus, 2 : une face tournée vers nous ; et de quoi retoucher le ton d'un point. */
  const side = new Uint8Array(width * height);
  const shades = new Array(width * height).fill(null);
  const at = (x, y) => y * width + x;
  for (let py = 0; py < height; py++)
    for (let px = 0; px < width; px++) {
      const [sx, sy] = [px + 0.5 - cx, foot - py - 0.5];
      const eye = lens?.(px + 0.5, py + 0.5);
      let t = 0;
      for (let step = 0; step < 150 && t < reach * (eye ? 6 : 2); step++) {
        const s = reach - t;
        const [x, y, z] = eye ? [0, 1, 2].map((i) => eye[0][i] + eye[1][i] * t) : [sx, sy * HIGH + s * LOW, -sy * LOW + s * HIGH];
        if (y < 0) break;
        const [d, part] = nearest(x, y, z);
        if (d < 0.12) {
          const e = 0.5;
          const { form } = part;
          const n = [form(x + e, y, z) - form(x - e, y, z), form(x, y + e, z) - form(x, y - e, z), form(x, y, z + e) - form(x, y, z - e)];
          const long = Math.hypot(...n) || 1;
          for (let i = 0; i < 3; i++) n[i] /= long;
          const facing = n[0] * LIGHT[0] + n[1] * LIGHT[1] + n[2] * LIGHT[2];
          // Une ombre courte, celle que les morceaux se font entre eux, et les creux plus sombres.
          let lit = 1;
          for (let k = 2.5; k < 46; ) {
            const gap = nearest(x + n[0] + LIGHT[0] * k, y + n[1] + LIGHT[1] * k, z + n[2] + LIGHT[2] * k)[0];
            lit = Math.min(lit, clamp(gap * 1.6, 0, 1));
            if (gap < 0.1) break;
            k += Math.max(1.6, gap);
          }
          const open = clamp(nearest(x + n[0] * 5, y + n[1] * 5, z + n[2] * 5)[0] / 5, 0, 1);
          const own = part.paint?.(x, y, z, n) ?? 0;
          if (typeof own === 'string') tones[at(px, py)] = own;
          else {
            const { colors, by } = typeof own === 'object' ? { colors: part.colors, by: 0, ...own } : { colors: part.colors, by: own };
            const light = (part.base ?? 2.1) + Math.max(-0.35, facing) * 2.5 * spread * (0.35 + 0.65 * lit) - (1 - lit) * 0.5 - (1 - open) * 1.1 + mellow * (clamp((y - x) / 60, -0.7, 0.7) - Math.max(0, 1 - y / 7) * 0.9) + punch * (Math.max(0, n[1]) * 1.6 - 0.75) + by;
            tones[at(px, py)] = colors[clamp(Math.round(light), facing > 0 ? 1 : 0, colors.length - 1)];
            shades[at(px, py)] = { colors, light };
            side[at(px, py)] = n[1] > 0.8 ? 1 : n[2] > 0.8 ? 2 : 0;
          }
          depth[at(px, py)] = t;
          owner[at(px, py)] = part;
          break;
        }
        t += Math.max(0.12, Math.min(d, eye ? 60 : FAR) * 0.72);
      }
    }
  // Une face prend un filet de lumière sous l'arête du dessus, et s'assombrit sur son bord droit : c'est ce qui la détache.
  if (punch)
    for (let py = 1; py < height; py++)
      for (let px = 0; px < width - 2; px++) {
        const i = at(px, py);
        if (side[i] !== 2 || !shades[i]) continue;
        const { colors, light } = shades[i];
        const isLip = [1, 2].some((k) => py >= k && side[i - k * width] !== 2 && owner[i - k * width] === owner[i] && side[i - (k - 1) * width] === 2 && depth[i] < depth[i - k * width]) ;
        const isEdge = [1, 2].some((k) => owner[i + k] !== owner[i] && depth[i + k] > depth[i] + 3);
        if (isLip || isEdge) tones[i] = colors[clamp(Math.round(light + (isLip ? 1.7 : -1)), 1, colors.length - 1)];
      }
  const sides = [[1, 0], [-1, 0], [0, 1], [0, -1]];
  for (let py = 0; py < height; py++)
    for (let px = 0; px < width; px++) {
      const part = owner[at(px, py)];
      const near = sides.map(([dx, dy]) => [px + dx, py + dy]).filter(([x, y]) => x >= 0 && y >= 0 && x < width && y < height);
      if (keep && part && !keep(part)) {
        if (near.some(([x, y]) => owner[at(x, y)] && keep(owner[at(x, y)]) && depth[at(px, py)] > depth[at(x, y)] + 2)) image.set(px, py, ink);
        continue;
      }
      if (!part) {
        if (near.some(([x, y]) => owner[at(x, y)] && !owner[at(x, y)].soft)) image.set(px, py, ink);
        continue;
      }
      // Là où un morceau passe devant un autre, celui de derrière prend un trait sombre.
      const isBehind = !part.soft && near.some(([x, y]) => { const other = owner[at(x, y)]; return other && !other.soft && depth[at(px, py)] - depth[at(x, y)] > (other === part ? 7 : (other.seam ?? 2.2)); });
      image.set(px, py, isBehind ? part.colors[0] : tones[at(px, py)]);
    }
  return image;
}

/** L'ombre portée de la même scène, relevée point par point. */
export function castOf(parts, { cx = 0, foot = 2, wide = 70, tall = 80, deep = 40, step = 1.5, pose = null, plunge = PLUNGE } = {}) {
  const LOW = Math.sin(plunge);
  const s = new Shade();
  const forms = parts.filter(({ soft }) => !soft).map(({ form }) => (pose ? pose(form) : form));
  for (let y = 0.5; y < tall; y += step)
    for (let x = -wide; x <= wide; x += step)
      for (let z = -deep; z <= deep; z += step) {
        if (!forms.some((form) => form(x, y, z) < 0.6)) continue;
        const [px, py] = [x + cx + y * SUN.x * 1.1, z * LOW - foot + y * SUN.y * 1.1];
        for (let i = 0; i < 2; i++) for (let j = 0; j < 2; j++) s.put(px + i, py + j);
      }
  return s;
}
