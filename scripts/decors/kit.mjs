import zlib from 'node:zlib';

// ═════════════════════════════════════════════════════════════════════════════
// 1. Encodeur PNG (RGBA 8 bits)
// ═════════════════════════════════════════════════════════════════════════════

const CRC_TABLE = Array.from({ length: 256 }, (_, n) => {
  let c = n;
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  return c >>> 0;
});

function crc32(buffer) {
  let c = 0xffffffff;
  for (const byte of buffer) c = CRC_TABLE[(c ^ byte) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}

function pngChunk(type, data) {
  const body = Buffer.concat([Buffer.from(type, 'ascii'), data]);
  const length = Buffer.alloc(4);
  length.writeUInt32BE(data.length);
  const checksum = Buffer.alloc(4);
  checksum.writeUInt32BE(crc32(body));
  return Buffer.concat([length, body, checksum]);
}

function encodePng({ width, height, data }) {
  const pixels = new DataView(data.buffer, data.byteOffset, data.byteLength);
  const colorAt = (i) => pixels.getUint32(i * 4);
  // Une palette de 256 couleurs au plus suffit à presque tous nos dessins ; les transparentes d'abord, seules à occuper le bloc tRNS.
  const colors = [...new Set(Array.from({ length: width * height }, (_, i) => colorAt(i)))].sort((a, b) => (a & 255) - (b & 255) || a - b);
  const hasPalette = colors.length <= 256;
  const bits = !hasPalette || colors.length > 16 ? 8 : colors.length > 4 ? 4 : colors.length > 2 ? 2 : 1;
  const rank = new Map(colors.map((color, k) => [color, k]));

  const header = Buffer.alloc(13);
  header.writeUInt32BE(width, 0);
  header.writeUInt32BE(height, 4);
  header[8] = bits;
  header[9] = hasPalette ? 3 : 6; // palette, ou couleur + transparence (RGBA)

  // Chaque ligne est précédée d'un octet de filtre (0 = aucun).
  const stride = hasPalette ? Math.ceil((width * bits) / 8) : width * 4;
  const raw = Buffer.alloc((stride + 1) * height);
  for (let y = 0; y < height; y++)
    for (let x = 0; x < width; x++) {
      const [color, row] = [colorAt(y * width + x), y * (stride + 1) + 1];
      if (hasPalette) raw[row + ((x * bits) >> 3)] |= rank.get(color) << (8 - bits - ((x * bits) & 7));
      else raw.writeUInt32BE(color, row + x * 4);
    }

  const chunks = [pngChunk('IHDR', header)];
  if (hasPalette) {
    chunks.push(pngChunk('PLTE', Buffer.from(colors.flatMap((color) => [color >>> 24, (color >>> 16) & 255, (color >>> 8) & 255]))));
    const alphas = colors.map((color) => color & 255).filter((alpha) => alpha < 255);
    if (alphas.length) chunks.push(pngChunk('tRNS', Buffer.from(alphas)));
  }
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    ...chunks,
    pngChunk('IDAT', zlib.deflateSync(raw, { level: 9, memLevel: 9 })),
    pngChunk('IEND', Buffer.alloc(0)),
  ]);
}

// ═════════════════════════════════════════════════════════════════════════════
// 2. Boîte à outils pixel art
// ═════════════════════════════════════════════════════════════════════════════

const clamp = (value, min, max) => Math.min(max, Math.max(min, value));
const lerp = (a, b, t) => a + (b - a) * t;
const TAU = Math.PI * 2;

/** Générateur pseudo-aléatoire déterministe : même graine, mêmes images à chaque exécution. */
function random(seed) {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const colorCache = new Map();
/** '#rrggbb' ou '#rrggbbaa' (ou tableau déjà converti) → [r, g, b, a]. */
function rgba(color) {
  if (Array.isArray(color)) return color.length === 4 ? color : [...color, 255];
  let parsed = colorCache.get(color);
  if (!parsed) {
    const value = color.slice(1);
    parsed = [0, 2, 4, 6].map((i) => (i < value.length ? parseInt(value.slice(i, i + 2), 16) : 255));
    colorCache.set(color, parsed);
  }
  return parsed;
}

/** Mélange linéaire de deux couleurs. */
const mix = (a, b, t) => {
  const ca = rgba(a);
  const cb = rgba(b);
  return ca.map((channel, i) => Math.round(lerp(channel, cb[i], t)));
};

/**
 * Peintre « volume » : éclaire une forme comme une bille, lumière en haut à gauche.
 * `ramp` va du plus sombre au plus clair. À passer comme couleur à ellipse(), polygon()…
 */
const lit =
  (ramp, { light = [-0.5, -0.75], depth = 0.55, offset = 0 } = {}) =>
  (x, y, u, v) => {
    const nz = Math.sqrt(Math.max(0, 1 - u * u - v * v));
    const intensity = (u * light[0] + v * light[1] + nz * depth + 1) / 2 + offset;
    return ramp[Math.floor(clamp(intensity, 0, 0.9999) * ramp.length)];
  };

/**
 * Petite image RGBA avec des primitives sans anticrénelage.
 * Toutes les formes acceptent soit une couleur, soit un peintre `(x, y, u, v) => couleur | null`
 * où (u, v) ∈ [-1, 1] repère le pixel dans la forme.
 */
class Raster {
  constructor(width, height) {
    this.width = width;
    this.height = height;
    this.data = new Uint8ClampedArray(width * height * 4);
  }

  /** Pose un pixel ; une couleur semi-transparente se mélange avec le dessous. */
  set(x, y, color) {
    x = Math.floor(x);
    y = Math.floor(y);
    if (color == null || x < 0 || y < 0 || x >= this.width || y >= this.height) return this;
    const [r, g, b, a] = rgba(color);
    const i = (y * this.width + x) * 4;
    const under = this.data[i + 3] / 255;
    const over = a / 255;
    const alpha = over + under * (1 - over);
    if (alpha === 0) return this;
    const blend = (top, bottom) => (top * over + bottom * under * (1 - over)) / alpha;
    this.data[i] = blend(r, this.data[i]);
    this.data[i + 1] = blend(g, this.data[i + 1]);
    this.data[i + 2] = blend(b, this.data[i + 2]);
    this.data[i + 3] = alpha * 255;
    return this;
  }

  get(x, y) {
    if (x < 0 || y < 0 || x >= this.width || y >= this.height) return [0, 0, 0, 0];
    const i = (y * this.width + x) * 4;
    return [...this.data.slice(i, i + 4)];
  }

  opaque(x, y) {
    return x >= 0 && y >= 0 && x < this.width && y < this.height && this.data[(y * this.width + x) * 4 + 3] > 0;
  }

  /** Remplit tous les pixels dont le centre vérifie `inside(px, py)` dans la boîte donnée. */
  fill(x0, y0, x1, y1, inside, paint) {
    const cx = (x0 + x1) / 2;
    const cy = (y0 + y1) / 2;
    const rx = Math.max(0.5, (x1 - x0) / 2);
    const ry = Math.max(0.5, (y1 - y0) / 2);
    for (let y = Math.floor(y0); y <= Math.ceil(y1); y++) {
      for (let x = Math.floor(x0); x <= Math.ceil(x1); x++) {
        const px = x + 0.5;
        const py = y + 0.5;
        if (!inside(px, py)) continue;
        this.set(x, y, typeof paint === 'function' ? paint(x, y, (px - cx) / rx, (py - cy) / ry) : paint);
      }
    }
    return this;
  }

  rect(x, y, width, height, paint) {
    return this.fill(x, y, x + width, y + height, (px, py) => px > x && px < x + width && py > y && py < y + height, paint);
  }

  ellipse(cx, cy, rx, ry, paint) {
    return this.fill(cx - rx, cy - ry, cx + rx, cy + ry, (px, py) => ((px - cx) / rx) ** 2 + ((py - cy) / ry) ** 2 <= 1, paint);
  }

  polygon(points, paint) {
    const xs = points.map((p) => p[0]);
    const ys = points.map((p) => p[1]);
    const inside = (px, py) => {
      let hit = false;
      for (let i = 0, j = points.length - 1; i < points.length; j = i++) {
        const [xi, yi] = points[i];
        const [xj, yj] = points[j];
        if (yi > py !== yj > py && px < ((xj - xi) * (py - yi)) / (yj - yi) + xi) hit = !hit;
      }
      return hit;
    };
    return this.fill(Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys), inside, paint);
  }

  line(x0, y0, x1, y1, color) {
    const steps = Math.max(1, Math.ceil(Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0))));
    for (let i = 0; i <= steps; i++) this.set(Math.round(lerp(x0, x1, i / steps)), Math.round(lerp(y0, y1, i / steps)), color);
    return this;
  }

  /**
   * Trait épais le long d'une courbe de Bézier quadratique, rayon interpolé de r0 à r1 :
   * idéal pour queues, oreilles, pattes et branches.
   */
  stroke([x0, y0], [cx, cy], [x1, y1], r0, r1, paint) {
    const steps = 24;
    const dots = Array.from({ length: steps + 1 }, (_, i) => {
      const t = i / steps;
      const k = 1 - t;
      return [k * k * x0 + 2 * k * t * cx + t * t * x1, k * k * y0 + 2 * k * t * cy + t * t * y1, lerp(r0, r1, t)];
    });
    const minX = Math.min(...dots.map((d) => d[0] - d[2]));
    const maxX = Math.max(...dots.map((d) => d[0] + d[2]));
    const minY = Math.min(...dots.map((d) => d[1] - d[2]));
    const maxY = Math.max(...dots.map((d) => d[1] + d[2]));
    return this.fill(minX, minY, maxX, maxY, (px, py) => dots.some(([dx, dy, r]) => (px - dx) ** 2 + (py - dy) ** 2 <= r * r), paint);
  }

  /** Recopie une autre image (transparence respectée), éventuellement en miroir. */
  blit(source, dx = 0, dy = 0, { flipX = false } = {}) {
    for (let y = 0; y < source.height; y++) {
      for (let x = 0; x < source.width; x++) {
        if (source.opaque(x, y)) this.set(dx + (flipX ? source.width - 1 - x : x), dy + y, source.get(x, y));
      }
    }
    return this;
  }

  /**
   * Contour extérieur d'un pixel. Par défaut chaque pixel de contour est une version
   * très assombrie de la couleur voisine : plus doux qu'un liseré noir uniforme.
   */
  outline(color = (neighbour) => mix(neighbour, '#2a1b3d', 0.68)) {
    const added = [];
    for (let y = 0; y < this.height; y++) {
      for (let x = 0; x < this.width; x++) {
        if (this.opaque(x, y)) continue;
        const from = [
          [0, -1],
          [-1, 0],
          [1, 0],
          [0, 1],
        ].find(([ox, oy]) => this.opaque(x + ox, y + oy));
        if (from) added.push([x, y, typeof color === 'function' ? color(this.get(x + from[0], y + from[1])) : color]);
      }
    }
    for (const [x, y, c] of added) this.set(x, y, c);
    return this;
  }
}

/** Assemble une planche : `draw(frame, colonne, ligne)` remplit chaque case. */
function sheet(frameWidth, frameHeight, columns, rows, draw) {
  const result = new Raster(frameWidth * columns, frameHeight * rows);
  for (let row = 0; row < rows; row++) {
    for (let column = 0; column < columns; column++) {
      const frame = new Raster(frameWidth, frameHeight);
      draw(frame, column, row);
      result.blit(frame, column * frameWidth, row * frameHeight);
    }
  }
  return result;
}

/** Encre des contours. */
const INK = '#3a1d26';

/** Peint pixel par pixel : `paint(x, y)` rend une couleur, ou rien. */
function cover(image, x0, y0, x1, y1, paint) {
  for (let y = Math.floor(y0); y < y1; y++) {
    for (let x = Math.floor(x0); x < x1; x++) {
      const color = paint(x, y);
      if (color) image.set(x, y, color);
    }
  }
  return image;
}

export { encodePng, clamp, lerp, TAU, random, rgba, mix, lit, Raster, sheet, cover, INK };

/** Bruit de valeur lissé, de -1 à 1. */
export function valueNoise(x, y, seed = 0) {
  const hash = (i, j) => {
    let h = Math.imul(i, 374761393) ^ Math.imul(j, 668265263) ^ Math.imul(seed + 11, 2147483647);
    h = Math.imul(h ^ (h >>> 13), 1274126177);
    return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
  };
  const [i, j] = [Math.floor(x), Math.floor(y)];
  const ease = (t) => t * t * (3 - 2 * t);
  const [u, v] = [ease(x - i), ease(y - j)];
  return lerp(lerp(hash(i, j), hash(i + 1, j), u), lerp(hash(i, j + 1), hash(i + 1, j + 1), u), v) * 2 - 1;
}
