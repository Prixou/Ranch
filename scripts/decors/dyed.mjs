// Les parois, le pont et la vallée de la montagne, reteints aux couleurs des lieux où l'on y joue aussi : la grotte et le volcan.
import { clamp, mix, Raster, rgba } from './kit.mjs';
import { ramp } from './art.mjs';
import { FLOOR } from './ground.mjs';
import { BRIDGE } from './bridge.mjs';
import { CLIMB } from './climb.mjs';

const DYES = {
  cave: {
    turf: ramp('#241a48 #3a2c6c #4f4090 #6a57ae #8672c6 #a998dd'),
    rock: ramp('#1a1434 #2a2150 #3f3370 #574a8e #7263a8 #9284c4 #b6aadd #d8d0f2'),
    water: ramp('#1c2f86 #274e9e #2f7dc0 #4fc0dc #a6f4ee'),
  },
  volcano: {
    turf: ramp('#241a22 #3a2a30 #524046 #6b555a #857072 #a38e8c'),
    rock: ramp('#1a121c #2c1f28 #45333b #604a50 #7d6463 #9a807c #b89f98 #d8c6bc'),
    water: ramp('#a82a1a #d8481c #f0752a #ffb340 #fff0a0'),
  },
};
const hsl = ([r, g, b]) => {
  const [hi, lo] = [Math.max(r, g, b) / 255, Math.min(r, g, b) / 255];
  const d = hi - lo;
  const light = (hi + lo) / 2;
  const hue = d === 0 ? 0 : hi * 255 === r ? ((g - b) / 255 / d + 6) % 6 : hi * 255 === g ? (b - r) / 255 / d + 2 : (r - g) / 255 / d + 4;
  return [hue * 60, d === 0 ? 0 : d / (1 - Math.abs(2 * light - 1)), light];
};
/** Un ton de la gamme selon la clarté, à un demi-ton près pour garder des aplats francs. */
const tone = (colors, t) => {
  const at = Math.round(clamp(t, 0, 1) * (colors.length - 1) * 2) / 2;
  const i = Math.floor(at);
  return at === i ? rgba(colors[i]) : mix(rgba(colors[i]), rgba(colors[i + 1]), 0.5);
};
const dye = (draw, { turf, rock, water }, { from = 0.12, to = 0.86, wet = false } = {}) => () => {
  const source = draw();
  const image = new Raster(source.width, source.height);
  for (let y = 0; y < source.height; y++)
    for (let x = 0; x < source.width; x++) {
      const color = source.get(x, y);
      if (!color[3]) continue;
      const [hue, rich, light] = hsl(color);
      const t = (light - from) / (to - from);
      const isWater = wet && hue > 194 && hue < 226 && rich > 0.34;
      const isTurf = !isWater && hue > 62 && hue < 196 && rich > 0.1;
      const isRock = !isWater && !isTurf && ((hue >= 196 && hue < 290) || rich < 0.12);
      image.set(x, y, isWater ? tone(water, t * 1.15) : isTurf ? tone(turf, t * 1.1) : isRock ? tone(rock, t) : color);
    }
  return image;
};

/** Ce qu'il faut reteindre : son dessin, et s'il y coule de l'eau. */
const SCENES = {
  alp_wall: [FLOOR.alp_wall_tile],
  climb_wall: [CLIMB.climb_wall],
  climb_ledge: [CLIMB.climb_ledge],
  climb_plants: [CLIMB.climb_plants],
  climb_fall: [CLIMB.climb_fall, { wet: true, from: 0.3, to: 1 }],
  bridge_vale: [BRIDGE.bridge_vale, { wet: true, from: 0.2, to: 0.85 }],
  bridge_pillars: [BRIDGE.bridge_pillars],
};
export const DYED = Object.fromEntries(Object.entries(DYES).flatMap(([land, colors]) => Object.entries(SCENES).map(([id, [draw, options]]) => [`${id}_${land}`, dye(draw, colors, options)])));
