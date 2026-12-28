// L'établi des décorations en vente : chaque objet est décrit en volumes, son image se cadre toute seule, son ombre et ses côtés s'en déduisent.
import { Raster, sheet } from './kit.mjs';
import { Shade } from './shade.mjs';
import { snowOn } from './plants.mjs';
import { carve, castOf, deepen, facing, vanishing } from './solid.mjs';

const ROOM = { width: 272, height: 294, foot: 220 };
/** Une décoration se voit d'assez haut pour que son dessus compte autant que sa face, et le soleil les distingue nettement. */
const VIEW = { plunge: 0.8, punch: 0.9 };
/** Ce qui est haut, mince ou tout rond se regarde de plus bas : sa face y compte davantage. Un pavé de chemin garde la taille d'une case. */
const VIEWS = [
  [/^path_/, { plunge: 0.55, punch: 0.4 }],
  [/^snowman/, { plunge: 0.36, punch: 0.6 }],
  [/^giant_/, { plunge: 0.5, punch: 0.6 }],
  [/^(streetlamp|lamp_stone|lampion|firefly|scarecrow|weather_vane|windmill|candelabra|coat_rack|vase|bedlamp|rose_arch|pot_|topiary|umbrella|milk_can|watering|easel|guitar|telescope|gramophone|kennel|alp_(spire|cairn|bell|windsock|chalet))/, { plunge: 0.62, punch: 0.7 }],
  [/^(picnic_(red|blue|green)|hammock|cushion)/, { plunge: 0.76, punch: 0.4 }],
];
const viewOf = (id) => VIEWS.find(([names]) => names.test(id))?.[1] ?? VIEW;
/** Un objet de la boutique fuit vers le fond et prend la lumière en biais ; ce qui se pose bord à bord ou s'étale au sol reste droit. */
const LEVEL = /^(path_|hedge)/;
const nearer = (id, view, away) => ({ ...view, plunge: Math.min(view.plunge, 0.72), mellow: 0.6, ...(LEVEL.test(id) ? {} : away) });
const YAW = { right: -Math.PI / 2, back: Math.PI, left: Math.PI / 2 };

/** Cadre commun à toutes les images d'un objet : resserré sur ce qui est peint, le pied au milieu. */
function frame(images, FIELD) {
  let [half, top, bottom] = [0, FIELD.height, 0];
  for (const image of images)
    for (let y = 0; y < image.height; y++)
      for (let x = 0; x < image.width; x++)
        if (image.opaque(x, y)) [half, top, bottom] = [Math.max(half, Math.abs(x + 0.5 - FIELD.cx) + 0.5), Math.min(top, y), Math.max(bottom, y + 1)];
  return { half: Math.ceil(half), top, bottom };
}
const crop = (image, FIELD, { half, top, bottom }) => new Raster(half * 2, bottom - top).blit(image, half - FIELD.cx, -top);

/** L'ombre d'un objet accroché, sur le mur derrière lui. */
const onWall = (image) => {
  const [dx, dy] = [2, 3];
  const wall = new Raster(image.width + dx * 2, image.height + dy);
  for (let y = 0; y < image.height; y++) for (let x = 0; x < image.width; x++) if (image.opaque(x, y)) for (let k = 1; k <= dy; k++) wall.set(x + dx + Math.min(k, dx), y + k, '#3b274255');
  return wall.blit(image, dx, 0);
};

const once = (make) => {
  let made;
  return () => (made ??= make());
};

/** `parts(frame)` : l'objet ; `frames` : le nombre d'images s'il bouge ; `turns` : il se tourne ; `snow` : l'épaisseur de neige, l'hiver ; `deep` : ce qui l'allonge vers le fond ; `girth` : sa demi-profondeur, s'il est très large ; `laid` : l'épaisseur d'une petite chose posée à plat, dont l'ombre ne fait que déborder ; `hung` : il est accroché au mur ; `near` : vu de près, il fuit vers le fond ; `room` : la place à lui laisser, s'il est immense. */
export function build({ id = '', parts, frames = 1, turns = false, snow = 0, flat = false, laid = 0, deep = 1, girth = 0, room = ROOM, near = false, hung = false, view: seen = viewOf(id) }) {
  const view = near ? nearer(id, seen, { away: 125, ...(near === true ? {} : near) }) : seen;
  const place = room.width ? room : ROOM;
  const FIELD = { ...place, cx: place.width / 2 };
  const views = Object.entries({ '': 0, ...(turns ? YAW : {}) }).map(([side, yaw]) => {
    const scene = (i) => { const own = deep === 1 ? parts(i) : deepen(parts(i), deep); return yaw ? facing(own, yaw) : own; };
    const shot = once(() => {
      const images = Array.from({ length: frames }, (_, i) => carve(FIELD.width, FIELD.height, scene(i), { cx: FIELD.cx, foot: FIELD.foot, ...view, ...(view.away ? { lens: vanishing({ cx: FIELD.cx, foot: FIELD.foot, plunge: view.plunge, away: view.away, front: view.front }) } : {}) }));
      const box = frame(images, FIELD);
      const own = images.map((image) => crop(image, FIELD, box));
      return { box, images: hung ? own.map(onWall) : own };
    });
    const strip = (images) => (images.length === 1 ? images[0] : sheet(images[0].width, images[0].height, images.length, 1, (image, i) => image.blit(images[i], 0, 0)));
    return {
      side: side && `_${side}`,
      image: () => strip(shot().images),
      winter: () => strip(shot().images.map((image) => snowOn(new Raster(image.width, image.height).blit(image), snow))),
      shadow: () => {
        if (laid) return new Shade(200).slab(shot().images[0], laid).without(shot().images[0]).image();
        const { half, top, bottom } = shot().box;
        return castOf(scene(0), { foot: bottom - FIELD.foot, wide: half + 2, tall: (FIELD.foot - top) * 1.15 + 6, deep: girth || 46 * deep, step: girth ? 2 : 1.5, plunge: view.plunge }).soften(1).image();
      },
    };
  });
  const pick = (key, when = true) => (id) => (when ? Object.fromEntries(views.map((one) => [`${id}${one.side}`, one[key]])) : {});
  return { images: pick('image'), winters: (id) => Object.fromEntries(Object.entries(pick('winter', snow > 0)(id)).map(([name, draw]) => [`${name}_winter`, draw])), shadows: pick('shadow', !flat) };
}
