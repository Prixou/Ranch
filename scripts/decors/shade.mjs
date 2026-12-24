// Ombres portées : un seul soleil pour tout le jeu, en haut à gauche, un peu derrière les choses.
import { Raster, clamp, lerp, random, valueNoise } from './kit.mjs';

/** De combien l'ombre s'écarte, à droite et vers nous, pour chaque pixel de hauteur. */
export const SUN = { x: 0.42, y: 0.2 };
/** Un cercle posé au sol, vu d'en haut et de biais. */
export const FLAT = 0.52;

/**
 * Ombre d'un décor, bâtie à partir de volumes repérés depuis son pied : `x` vers la droite, `d` vers le fond, `h` vers le haut,
 * en pixels. Trois tons : la pénombre au bord, l'ombre, et le contact, juste là où l'objet touche le sol.
 */
export class Shade {
  constructor(reach = 220) { this.reach = reach; this.size = reach * 2; this.tone = new Uint8Array(this.size * this.size); }
  project([x, d = 0, h = 0]) { return [x + h * SUN.x, -d + h * SUN.y]; }
  put(x, y, tone) { const [i, j] = [Math.floor(x) + this.reach, Math.floor(y) + this.reach]; if (i < 0 || j < 0 || i >= this.size || j >= this.size) return; const k = j * this.size + i; if (this.tone[k] < tone) this.tone[k] = tone; }
  /** Enveloppe d'un volume convexe, ombre comprise. */
  solid(points, tone = 2) {
    const flat = points.map((p) => this.project(p)).sort((a, b) => a[0] - b[0] || a[1] - b[1]);
    const cross = (o, a, b) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
    const half = (list) => { const out = []; for (const p of list) { while (out.length > 1 && cross(out.at(-2), out.at(-1), p) <= 0) out.pop(); out.push(p); } out.pop(); return out; };
    return this.polygon([...half(flat), ...half([...flat].reverse())], tone);
  }
  polygon(points, tone = 2) {
    const [top, bottom] = [Math.min(...points.map((p) => p[1])), Math.max(...points.map((p) => p[1]))];
    for (let y = Math.floor(top); y <= bottom; y++) {
      const middle = y + 0.5;
      const cuts = points.flatMap(([x0, y0], i) => { const [x1, y1] = points[(i + 1) % points.length]; return y0 > middle !== y1 > middle ? [x0 + ((middle - y0) / (y1 - y0)) * (x1 - x0)] : []; }).sort((a, b) => a - b);
      for (let i = 0; i + 1 < cuts.length; i += 2) for (let x = Math.round(cuts[i]); x < Math.round(cuts[i + 1]); x++) this.put(x, y, tone);
    }
    return this;
  }
  box([x0, x1], [d0, d1], [h0, h1], tone = 2) { return this.solid([x0, x1].flatMap((x) => [d0, d1].flatMap((d) => [h0, h1].map((h) => [x, d, h]))), tone); }
  /** Cylindre ou cône debout. */
  drum(x, d, r, h0, h1, r1 = r, tone = 2) { const ring = (radius, h) => Array.from({ length: 20 }, (_, i) => { const a = (i / 20) * Math.PI * 2; return [x + Math.cos(a) * radius, d + Math.sin(a) * radius * FLAT, h]; }); return this.solid([...ring(r, h0), ...ring(r1, h1)], tone); }
  /** Boule ou bouquet de feuilles, au-dessus du sol. */
  ball(x, d, h, r, rh = r, tone = 2) { const points = []; for (const v of [-0.92, -0.6, -0.2, 0.2, 0.6, 0.92]) { const w = Math.sqrt(1 - v * v) * r; for (let i = 0; i < 16; i++) { const a = (i / 16) * Math.PI * 2; points.push([x + Math.cos(a) * w, d + Math.sin(a) * w * FLAT, Math.max(0, h + v * rh)]); } } return this.solid(points, tone); }
  /** Couché tel quel sur le sol : chaque point d'un dessin mince tombe selon sa hauteur. */
  card(image, foot = [image.width / 2, image.height], { from = 0, to = image.height, d = 0, thick = 1, tone = 2 } = {}) {
    for (let y = from; y < to; y++) for (let x = 0; x < image.width; x++) if (image.opaque(x, y)) { const h = foot[1] - 1 - y; for (let k = 0; k < thick; k++) { const [px, py] = this.project([x - foot[0], d + k, Math.max(0, h)]); this.put(px, py, tone); } }
    return this;
  }
  /** Le bord s'adoucit d'autant plus que l'objet est loin du sol. */
  soften(width = 1, seed = 1, rough = 0) {
    const { size, tone } = this; const before = tone.slice();
    for (let j = width; j < size - width; j++) for (let i = width; i < size - width; i++) { const k = j * size + i; if (before[k]) continue; let near = false; for (let b = -width; b <= width && !near; b++) for (let a = -width; a <= width && !near; a++) if (Math.abs(a) + Math.abs(b) <= width && before[k + b * size + a] >= 2) near = true; if (near && (rough === 0 || valueNoise(i / 2.4, j / 1.8, seed) > -rough)) tone[k] = 1; }
    return this;
  }
  /** Image centrée sur le pied. */
  image(tones = [0, 118, 190, 255]) {
    let [w, h] = [1, 1];
    for (let j = 0; j < this.size; j++) for (let i = 0; i < this.size; i++) if (this.tone[j * this.size + i]) { w = Math.max(w, Math.abs(i - this.reach) + 1); h = Math.max(h, Math.abs(j - this.reach) + 1); }
    const image = new Raster(w * 2, h * 2);
    for (let j = 0; j < h * 2; j++) for (let i = 0; i < w * 2; i++) { const t = this.tone[(j + this.reach - h) * this.size + i + this.reach - w]; if (t) image.set(i, j, [29, 20, 51, tones[t]]); }
    return image;
  }
}
