// L'établi des décorations en vente : chaque objet est décrit en volumes, son image se cadre toute seule, son ombre et ses côtés s'en déduisent.
import { DRY, LEAF, ramp, TURF } from './art.mjs';
import { Raster, rgba, sheet, valueNoise } from './kit.mjs';
import { Shade, shadeSheet } from './shade.mjs';
import { snowOn } from './plants.mjs';
import { carve, castOf, deepen, facing } from './solid.mjs';

const ROOM = { width: 272, height: 294, foot: 220 };
/** Une décoration se voit d'assez haut pour que son dessus compte autant que sa face, et le soleil les distingue nettement. */
const VIEW = { plunge: 0.8, punch: 0.9 };
/** Ce qui est haut, mince ou tout rond se regarde de plus bas : sa face y compte davantage. */
const VIEWS = [
  [/^snowman/, { plunge: 0.36, punch: 0.6 }],
  [/^marble_/, { plunge: 0.5, punch: 0.6 }],
  [/^(streetlamp|lamp_stone|lampion|firefly|scarecrow|weather_vane|windmill|candelabra|coat_rack|vase|bedlamp|rose_arch|pot_|topiary|umbrella|milk_can|watering|easel|guitar|telescope|gramophone|kennel|alp_(spire|cairn|bell|windsock|chalet))/, { plunge: 0.62, punch: 0.7 }],
  [/^(picnic_(red|blue|green)|hammock|cushion)/, { plunge: 0.76, punch: 0.4 }],
];
const viewOf = (id) => VIEWS.find(([names]) => names.test(id))?.[1] ?? VIEW;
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
/** L'herbe au pied de l'objet, dans les tons de la saison. */
const grown = (image, tones) => {
  const own = new Raster(image.width, image.height).blit(image);
  const to = new Map(TURF.map((tone, i) => [rgba(tone).slice(0, 3).join(), rgba(tones[i])]));
  for (let i = 0; i < own.data.length; i += 4) {
    const tone = to.get(own.data.slice(i, i + 3).join());
    if (tone) own.data.set(tone.slice(0, 3), i);
  }
  return own;
};

const SNOW = ramp('#8fa9d4 #aec4e4 #c9daef #dfeaf6 #eef5fc #ffffff #ffffff');
/** Le même, sous la neige : elle tient sur ce qui regarde le ciel, et s'effiloche au bord. `bare` : rien n'y tient ; `drift` : elle s'y amasse. */
const snowed = (parts) => parts.map((part) => (part.bare ? part : { ...part, paint: (x, y, z, n) => {
  const cover = n[1] - 0.62 + (part.drift ?? 0) + (valueNoise(x / 6 + 40, z / 5 + y / 4, 11) - 0.5) * 0.5;
  const own = part.paint?.(x, y, z, n) ?? 0;
  if (cover < 0) return own;
  return { colors: SNOW, by: 3.5 - (part.base ?? 3) + Math.min(0, cover * 5 - 0.8) + (valueNoise(x / 9, z / 6, 5) - 0.5) * 1.1 + Math.min(0, typeof own === 'number' ? own * 0.6 : 0) };
} }));

/** `parts(frame)` : l'objet ; `frames` : le nombre d'images s'il bouge ; `turns` : il se tourne ; `snow` : l'épaisseur de neige, l'hiver ; `blanket` : large et plat, il en est aussi couvert (tout ce qui regarde le ciel) ; `deep` : ce qui l'allonge vers le fond ; `girth` : sa demi-profondeur, s'il est très large ; `laid` : l'épaisseur d'une petite chose posée à plat, dont l'ombre ne fait que déborder ; `hung` : il est accroché au mur ; `room` : la place à lui laisser, s'il est immense ; `turf` : l'herbe à ses pieds (`TURF`) suit les saisons ; `stages` : ses images sont des étapes, chacune a son ombre ; `trodden` : on marche dessus, son ombre ne tombe qu'à côté. */
export function build({ id = '', parts, frames = 1, turns = false, snow = 0, flat = false, laid = 0, deep = 1, girth = 0, room = ROOM, hung = false, turf = false, stages = false, cell = null, trodden = false, blanket = false, view = viewOf(id) }) {
  const place = room.width ? room : ROOM;
  const FIELD = { ...place, cx: place.width / 2 };
  const views = Object.entries({ '': 0, ...(turns ? YAW : {}) }).map(([side, yaw]) => {
    const scene = (i) => { const own = deep === 1 ? parts(i) : deepen(parts(i), deep); return yaw ? facing(own, yaw) : own; };
    const drawn = (dress = (all) => all) => Array.from({ length: frames }, (_, i) => carve(FIELD.width, FIELD.height, dress(scene(i)), { cx: FIELD.cx, foot: FIELD.foot, ...view }));
    const shot = once(() => {
      const images = drawn();
      const box = cell ? { half: cell.width / 2, top: FIELD.foot - cell.foot, bottom: FIELD.foot - cell.foot + cell.height } : frame(images, FIELD);
      const own = images.map((image) => crop(image, FIELD, box));
      return { box, images: hung ? own.map(onWall) : own };
    });
    const strip = (images) => (images.length === 1 ? images[0] : sheet(images[0].width, images[0].height, images.length, 1, (image, i) => image.blit(images[i], 0, 0)));
    return {
      side: side && `_${side}`,
      image: () => strip(shot().images),
      autumn: () => strip(shot().images.map((image) => grown(image, DRY))),
      winter: () => strip((blanket ? drawn(snowed).map((image) => crop(image, FIELD, shot().box)) : shot().images).map((image) => (snow ? snowOn(grown(image, LEAF.snow), snow) : grown(image, LEAF.snow)))),
      shadow: () => {
        if (laid) return new Shade(200).slab(shot().images[0], laid).without(shot().images[0]).image();
        const { half, top, bottom } = shot().box;
        const cast = (i) => castOf(scene(i), { foot: bottom - FIELD.foot, wide: half + 2, tall: (FIELD.foot - top) * 1.15 + 6, deep: girth || 46 * deep, step: girth ? 2 : 1.5, plunge: view.plunge }).soften(1);
        return stages ? shadeSheet(Array.from({ length: frames }, (_, i) => cast(i))) : (trodden ? cast(0).without(shot().images[0]) : cast(0)).image();
      },
    };
  });
  const pick = (key, when = true) => (id) => (when ? Object.fromEntries(views.map((one) => [`${id}${one.side}`, one[key]])) : {});
  const season = (key, when) => (id) => Object.fromEntries(Object.entries(pick(key, when)(id)).map(([name, draw]) => [`${name}_${key}`, draw]));
  return { images: pick('image'), autumns: season('autumn', turf), winters: season('winter', snow > 0 || turf), shadows: pick('shadow', !flat) };
}
