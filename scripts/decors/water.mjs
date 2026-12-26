import { Raster, random } from './kit.mjs';
import { ramp } from './art.mjs';
/** Eau à petites rides, qui se répète sans couture. */
export function water(colors = ramp('#3b8cca #4094d1 #469cd8 #7cc6ec #c4ebf8'), seed = 4) {
  const size = 128;
  const image = new Raster(size, size);
  const next = random(seed);
  const waves = Array.from({ length: 6 }, () => [1 + Math.floor(next() * 3), 1 + Math.floor(next() * 3), next() * 6.28]);
  for (let y = 0; y < size; y++)
    for (let x = 0; x < size; x++) {
      const n = waves.reduce((sum, [a, b, p], i) => sum + Math.sin(((x * a * (i % 2 ? 1 : -1) + y * b) / size) * Math.PI * 2 + p), 0) / 6;
      image.set(x, y, colors[n > 0.3 ? 2 : n < -0.34 ? 0 : 1]);
    }
  const glyphs = [
    ['..aaaaa...', 'aab...aaa.'],
    ['.aaaa..', 'a...baa'],
    ['..aaa.', 'ab..aa'],
    ['aaa', '...'],
    ['.aaaaaaa..', 'a......baa'],
  ];
  for (let row = 0; row < 11; row++)
    for (let i = 0; i < 6; i++) {
      if (next() < 0.28) continue;
      const [x0, y0] = [Math.floor((i + (row % 2) * 0.5 + next() * 0.5) * (size / 6)), Math.floor((row + next() * 0.6) * (size / 11))];
      const glyph = glyphs[Math.floor(next() * glyphs.length)];
      const bright = next() < 0.3;
      glyph.forEach((line, dy) =>
        [...line].forEach((m, dx) => {
          if (m !== '.') image.set((x0 + dx) % size, (y0 + dy) % size, colors[bright && m === 'a' ? 4 : 3]);
        }),
      );
    }
  return image;
}

/** Glace de lac, vue de dessus : de larges plaques lisses, des reflets en biais, des fêlures blanches et des bulles prises dedans. */
export function lakeIce(colors = ramp('#8ebfe6 #a4cfee #b8dcf4 #d2ebfa #f2fbff')) {
  const size = 128;
  const image = new Raster(size, size);
  const next = random(23);
  const waves = Array.from({ length: 6 }, () => [1 + Math.floor(next() * 2), 1 + Math.floor(next() * 2), next() * 6.28]);
  const wrap = (v) => ((Math.round(v) % size) + size) % size;
  for (let y = 0; y < size; y++)
    for (let x = 0; x < size; x++) {
      const n = waves.reduce((sum, [a, b, p], i) => sum + Math.sin(((x * a * (i % 2 ? 1 : -1) + y * b) / size) * Math.PI * 2 + p), 0) / 6;
      const sheen = (((x + y * 2) % 64) + 64) % 64;
      image.set(x, y, colors[sheen > 50 && sheen < 57 && n > -0.1 ? 3 : n > 0.26 ? 2 : n < -0.3 ? 0 : 1]);
    }
  for (let k = 0; k < 7; k++) {
    let [x, y, a] = [next() * size, next() * size, next() * 6.28];
    for (let i = 0; i < 34; i++) {
      image.set(wrap(x), wrap(y), colors[i % 9 === 8 ? 3 : 4]);
      if (i % 11 === 6) for (let j = 1, b = a + (next() < 0.5 ? 1 : -1); j < 9; j++) image.set(wrap(x + Math.cos(b) * j), wrap(y + Math.sin(b) * j * 0.6), colors[3]);
      a += (next() - 0.5) * 0.7;
      x += Math.cos(a);
      y += Math.sin(a) * 0.6;
    }
  }
  for (let k = 0; k < 16; k++) { const [x, y] = [next() * size, next() * size]; image.set(wrap(x), wrap(y), colors[4]); if (k % 2) image.set(wrap(x + 1), wrap(y + 2), colors[4]); }
  return image;
}
