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
