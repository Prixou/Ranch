// Ombres portées : un seul soleil pour tout le jeu, en haut à gauche et presque de côté.
import { Raster, valueNoise } from './kit.mjs';

/** De combien l'ombre s'écarte, à droite et vers nous, pour chaque pixel de hauteur. */
export const SUN = { x: 0.45, y: 0.14 };
/** Un cercle posé au sol, vu d'en haut et de biais. */
export const FLAT = 0.52;
/** Pénombre du bord, ombre, et contact : là où l'objet touche le sol. */
export const EDGE = 1;
export const CAST = 2;
export const TOUCH = 3;
const INK = [29, 20, 51];
const DENSITY = [0, 112, 190, 232];

/** Cercle horizontal : centre, rayon, hauteur ; `flat` l'aplatit en profondeur. */
export const ring = (x, d, r, h, flat = FLAT, count = 24) =>
  Array.from({ length: count }, (_, i) => {
    const a = (i / count) * Math.PI * 2;
    return [x + Math.cos(a) * r, d + Math.sin(a) * r * flat, h];
  });

/**
 * Ombre d'un décor, bâtie à partir de volumes repérés depuis son pied : `x` vers la droite, `d` vers le fond, `h` vers le haut,
 * en pixels. Deux volumes qui se couvrent ne s'assombrissent pas l'un l'autre : le ton le plus fort l'emporte.
 */
export class Shade {
  constructor(reach = 260) {
    this.reach = reach;
    this.size = reach * 2;
    this.tone = new Uint8Array(this.size * this.size);
  }

  project([x, d = 0, h = 0]) {
    return [x + h * SUN.x, -d + h * SUN.y];
  }

  at(x, y) {
    const [i, j] = [Math.floor(x) + this.reach, Math.floor(y) + this.reach];
    return i < 0 || j < 0 || i >= this.size || j >= this.size ? -1 : j * this.size + i;
  }

  put(x, y, tone = CAST) {
    const k = this.at(x, y);
    if (k >= 0 && this.tone[k] < tone) this.tone[k] = tone;
    return this;
  }

  /** Enveloppe d'un volume convexe et de son ombre. */
  solid(points, tone = CAST) {
    const flat = points.map((p) => this.project(p)).sort((a, b) => a[0] - b[0] || a[1] - b[1]);
    const cross = (o, a, b) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
    const half = (list) => {
      const out = [];
      for (const p of list) {
        while (out.length > 1 && cross(out.at(-2), out.at(-1), p) <= 0) out.pop();
        out.push(p);
      }
      out.pop();
      return out;
    };
    return this.polygon([...half(flat), ...half([...flat].reverse())], tone);
  }

  /** Forme déjà tracée au sol, pleine. */
  polygon(points, tone = CAST) {
    const [top, bottom] = [Math.min(...points.map((p) => p[1])), Math.max(...points.map((p) => p[1]))];
    for (let y = Math.floor(top); y <= bottom; y++) {
      const middle = y + 0.5;
      const cuts = points
        .flatMap(([x0, y0], i) => {
          const [x1, y1] = points[(i + 1) % points.length];
          return y0 > middle !== y1 > middle ? [x0 + ((middle - y0) / (y1 - y0)) * (x1 - x0)] : [];
        })
        .sort((a, b) => a - b);
      for (let i = 0; i + 1 < cuts.length; i += 2) for (let x = Math.round(cuts[i]); x < Math.round(cuts[i + 1]); x++) this.put(x, y, tone);
    }
    return this;
  }

  box([x0, x1], [d0, d1], [h0, h1], tone = CAST) {
    return this.solid(
      [x0, x1].flatMap((x) => [d0, d1].flatMap((d) => [h0, h1].map((h) => [x, d, h]))),
      tone,
    );
  }

  /** Cylindre, cône ou tronc de cône debout. */
  drum(x, d, r, h0, h1, r1 = r, flat = FLAT) {
    return this.solid([...ring(x, d, r, h0, flat), ...ring(x, d, r1, h1, flat)]);
  }

  /** Boule, ou bouquet de feuilles, au-dessus du sol. */
  ball(x, d, h, r, rh = r, flat = FLAT) {
    return this.solid([-0.94, -0.6, -0.2, 0.2, 0.6, 0.94].flatMap((v) => ring(x, d, Math.sqrt(1 - v * v) * r, Math.max(0, h + v * rh), flat, 16)));
  }

  /** Barre ronde d'un point à l'autre. */
  bar(from, to, r = 1.5, r1 = r) {
    const end = ([x, d, h], own) =>
      Array.from({ length: 10 }, (_, i) => {
        const a = (i / 10) * Math.PI * 2;
        return [x + Math.cos(a) * own, d + Math.sin(a) * own * 0.7, Math.max(0, h + Math.sin(a) * own * 0.7)];
      });
    return this.solid([...end(from, r), ...end(to, r1)]);
  }

  /** Rondin couché, vu de bout : du bord de devant `d0` au fond `d1`. */
  roll(x, h, r, d0, d1) {
    return this.solid(
      [d0, d1].flatMap((d) =>
        Array.from({ length: 14 }, (_, i) => {
          const a = (i / 14) * Math.PI * 2;
          return [x + Math.cos(a) * r, d, Math.max(0, h + Math.sin(a) * r)];
        }),
      ),
    );
  }

  /** Bloc aux bords arrondis, plus étroit en haut : rocher, souche, seau. */
  mound(x, d, [rx, ry], [tx, ty], h, h0 = 0) {
    return this.solid([...ring(x, d, rx, h0, ry / rx), ...ring(x, d, tx, h, ty / tx)]);
  }

  /** Touffe de brins : chaque point du dessin se couche selon sa hauteur, d'un pied un peu différent d'un brin à l'autre. */
  blades(image, foot, depth = 6, { tone = CAST, seed = 1, wide = 1 } = {}) {
    for (let y = 0; y < image.height; y++)
      for (let x = 0; x < image.width; x++) {
        if (!image.opaque(x, y)) continue;
        const h = Math.max(0, foot[1] - 1 - y);
        const d = image.height - foot[1] + (valueNoise((x - h * 0.1) / 2.2, 0.5, seed) * 0.5 + 0.5) * depth;
        const [px, py] = this.project([x + 0.5 - image.width / 2, d, h]);
        for (let k = 0; k < wide; k++) this.put(px, py - k, tone);
      }
    return this;
  }

  /** Objet presque plat : son contour, décalé d'autant qu'il est épais ; `lift` le décolle du sol. */
  slab(image, thick = 1, { lift = 0, foot = [image.width / 2, image.height], tone = CAST } = {}) {
    for (let k = 0; k <= thick; k++) {
      const h = lift + k;
      for (let y = 0; y < image.height; y++)
        for (let x = 0; x < image.width; x++) if (image.opaque(x, y)) this.put(x + 0.5 - foot[0] + Math.ceil(h * SUN.x * 2) / 1.6, y - foot[1] + lift + k * 0.6, tone);
    }
    return this;
  }

  /** Bord feuillu : le contour se creuse et déborde, et quelques taches de lumière passent entre les feuilles. */
  leafy(seed = 1, { ragged = 0.42, flecks = 0.1 } = {}) {
    const { size, tone } = this;
    const before = tone.slice();
    const near = (k, wanted) =>
      [
        [1, 0],
        [-1, 0],
        [0, 1],
        [0, -1],
        [2, 0],
        [-2, 0],
      ].some(([a, b]) => before[k + b * size + a] >= CAST === wanted);
    for (let j = 3; j < size - 3; j++)
      for (let i = 3; i < size - 3; i++) {
        const k = j * size + i;
        const n = valueNoise(i / 3.1, j / 2.1, seed);
        if (before[k] >= CAST) {
          if (near(k, false) && n > 1 - ragged * 1.6) tone[k] = 0;
          else if (flecks && valueNoise(i / 3.6, j / 2.3, seed + 9) > 1 - flecks * 2.4) tone[k] = EDGE;
        } else if (near(k, true) && n < -1 + ragged * 1.7) tone[k] = CAST;
      }
    return this;
  }

  /** Bouche les trous d'un seul pixel. */
  close() {
    const { size, tone } = this;
    for (let k = size; k < tone.length - size; k++) if (tone[k] < CAST && [1, -1, size, -size].filter((step) => tone[k + step] >= CAST).length > 2) tone[k] = CAST;
    return this;
  }

  /** Le bord s'adoucit : un liseré de pénombre, plus large du côté où l'ombre s'éloigne de l'objet. */
  soften(width = 1) {
    const { size, tone } = this;
    const before = tone.slice();
    for (let j = 3; j < size - 3; j++)
      for (let i = 3; i < size - 3; i++) {
        const k = j * size + i;
        if (before[k]) continue;
        for (let w = 1; w <= width && !tone[k]; w++)
          if (
            [
              [-w, 0],
              [0, -w],
              [0, w],
              [w === 1 ? 1 : 0, 0],
            ].some(([a, b]) => before[k + b * size + a] >= CAST)
          )
            tone[k] = EDGE;
      }
    return this;
  }

  /** Assombrit le contact avec le sol. */
  touch(draw) {
    const own = new Shade(this.reach);
    draw(own);
    for (let k = 0; k < own.tone.length; k++) if (own.tone[k]) this.tone[k] = Math.max(this.tone[k], TOUCH);
    return this;
  }

  merge(other) {
    for (let k = 0; k < this.tone.length; k++) if (other.tone[k] > this.tone[k]) this.tone[k] = other.tone[k];
    return this;
  }

  /** Un objet posé à plat, dessiné avant les ombres, ne s'assombrit pas lui-même. */
  without(image, foot = [image.width / 2, image.height]) {
    for (let y = 0; y < image.height; y++)
      for (let x = 0; x < image.width; x++)
        if (image.opaque(x, y)) {
          const k = this.at(x - foot[0], y - foot[1]);
          if (k >= 0) this.tone[k] = 0;
        }
    return this;
  }

  /** Même ombre, à d'autres distances : `keep(x, y)` dit quels points garder. */
  only(keep) {
    for (let j = 0; j < this.size; j++)
      for (let i = 0; i < this.size; i++) if (this.tone[j * this.size + i] && !keep(i - this.reach, j - this.reach)) this.tone[j * this.size + i] = 0;
    return this;
  }

  /** Demi-largeur et demi-hauteur de l'image, une fois centrée sur le pied. */
  get extent() {
    let [w, h] = [1, 1];
    for (let j = 0; j < this.size; j++)
      for (let i = 0; i < this.size; i++)
        if (this.tone[j * this.size + i]) {
          w = Math.max(w, i < this.reach ? this.reach - i : i - this.reach + 1);
          h = Math.max(h, j < this.reach ? this.reach - j : j - this.reach + 1);
        }
    return [w, h];
  }

  /** Image dont le centre exact est le pied du décor. */
  image([w, h] = this.extent) {
    const image = new Raster(w * 2, h * 2);
    for (let j = 0; j < h * 2; j++)
      for (let i = 0; i < w * 2; i++) {
        const t = this.tone[(j + this.reach - h) * this.size + i + this.reach - w];
        if (t) image.set(i, j, [...INK, DENSITY[t]]);
      }
    return image;
  }
}

/** Planche d'ombres, une par variante du dessin, toutes de la même taille. */
export function shadeSheet(shades) {
  const extents = shades.map((shade) => shade.extent);
  const [w, h] = [0, 1].map((k) => Math.max(...extents.map((e) => e[k])));
  const sheet = new Raster(w * 2 * shades.length, h * 2);
  shades.forEach((shade, i) => sheet.blit(shade.image([w, h]), i * w * 2, 0));
  return sheet;
}
