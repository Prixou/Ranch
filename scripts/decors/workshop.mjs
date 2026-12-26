// L'établi des décorations en vente : chaque objet est décrit en volumes, son image se cadre toute seule, son ombre et ses côtés s'en déduisent.
import { Raster, sheet } from './kit.mjs';
import { snowOn } from './plants.mjs';
import { carve, castOf, facing } from './solid.mjs';

const FIELD = { width: 240, height: 250, foot: 176, cx: 120 };
const YAW = { right: -Math.PI / 2, back: Math.PI, left: Math.PI / 2 };

/** Cadre commun à toutes les images d'un objet : resserré sur ce qui est peint, le pied au milieu. */
function frame(images) {
  let [half, top, bottom] = [0, FIELD.height, 0];
  for (const image of images)
    for (let y = 0; y < image.height; y++)
      for (let x = 0; x < image.width; x++)
        if (image.opaque(x, y)) [half, top, bottom] = [Math.max(half, Math.abs(x + 0.5 - FIELD.cx) + 0.5), Math.min(top, y), Math.max(bottom, y + 1)];
  return { half: Math.ceil(half), top, bottom };
}
const crop = (image, { half, top, bottom }) => new Raster(half * 2, bottom - top).blit(image, half - FIELD.cx, -top);

const once = (make) => {
  let made;
  return () => (made ??= make());
};

/** `parts(frame)` : l'objet ; `frames` : le nombre d'images s'il bouge ; `turns` : il se tourne ; `snow` : l'épaisseur de neige, l'hiver. */
export function build({ parts, frames = 1, turns = false, snow = 0, flat = false }) {
  const views = Object.entries({ '': 0, ...(turns ? YAW : {}) }).map(([side, yaw]) => {
    const scene = (i) => (yaw ? facing(parts(i), yaw) : parts(i));
    const view = once(() => {
      const images = Array.from({ length: frames }, (_, i) => carve(FIELD.width, FIELD.height, scene(i), { cx: FIELD.cx, foot: FIELD.foot }));
      const box = frame(images);
      return { box, images: images.map((image) => crop(image, box)) };
    });
    const strip = (images) => (images.length === 1 ? images[0] : sheet(images[0].width, images[0].height, images.length, 1, (image, i) => image.blit(images[i], 0, 0)));
    return {
      side: side && `_${side}`,
      image: () => strip(view().images),
      winter: () => strip(view().images.map((image) => snowOn(new Raster(image.width, image.height).blit(image), snow))),
      shadow: () => {
        const { half, top, bottom } = view().box;
        return castOf(scene(0), { foot: bottom - FIELD.foot, wide: half + 2, tall: (FIELD.foot - top) * 1.15 + 6, deep: 46 }).soften(1).image();
      },
    };
  });
  const pick = (key, when = true) => (id) => (when ? Object.fromEntries(views.map((view) => [`${id}${view.side}`, view[key]])) : {});
  return { images: pick('image'), winters: (id) => Object.fromEntries(Object.entries(pick('winter', snow > 0)(id)).map(([name, draw]) => [`${name}_winter`, draw])), shadows: pick('shadow', !flat) };
}
