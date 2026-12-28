// Ce qui meuble les photos des lettres : les maisons des familles, et tout ce que l'on ne voit que là.
import { Raster, valueNoise, cover, INK } from './kit.mjs';
import { LEAF, WOOD, outline, ramp } from './art.mjs';
import { BLOOMS, PLANK, PLASTER, STONE, archDoor, boards, shade, stones, windowPane } from './build.mjs';
import { chimneyTop, hedge, ledge, plane } from './lodge.mjs';
import { snowOn } from './plants.mjs';
import { Shade } from './shade.mjs';
import { SNAPSHOTS, SNAPSHOT_SHADOWS } from './snapshots.mjs';

const ROSE = ramp('#5a1433 #8d2347 #bb3a5e #dd5876 #f0808f #faabaa #ffd6cb');
const PLUM = ramp('#2b1740 #46285f #60397e #7d529c #9b71b8 #bd96d4 #dfbfec');
const SKY = ramp('#2f4a7c #5585b6 #7cb2d8 #a3d2eb #c3e6f5 #e6f7fc');
const SNOW = ramp('#6f8dbd #a3bfe0 #c4d7ee #dce9f6 #eef5fc #ffffff #ffffff');
const FROST = [['#ffffff', '#ebf5fc', '#cfe2f3']];
/** Maison d'une famille, vue d'un peu plus haut : on voit ses deux pans de toit, sa façade, et le pas de sa porte. */
function cottage(wall, roof, leaf = LEAF.summer) {
  const image = new Raster(96, 82);
  const [L, R, back, ridge, eave, base] = [12, 84, 6, 13, 43, 74];
  plane(
    image,
    [
      [L + 6, back],
      [R - 6, back],
      [R + 1, ridge],
      [L - 1, ridge],
    ],
    roof,
    (x, y) => [(ridge - y) * 1.6, x],
    { row: 5, wide: 8, seed: 8, base: 2 },
  );
  plane(
    image,
    [
      [L - 1, ridge],
      [R + 1, ridge],
      [R + 9, eave],
      [L - 9, eave],
    ],
    roof,
    (x, y) => [y - ridge, x + ((x - 48) * (eave - y)) / 300, y > eave - 8 ? -0.4 : y < ridge + 10 ? 0.6 : 0],
    { row: 6, wide: 8, seed: 5 },
  );
  cover(image, L - 2, ridge - 2, R + 2, ridge + 3, (x, y) => (y === ridge - 2 || y === ridge + 2 ? roof[0] : (x - L) % 9 === 0 ? roof[1] : roof[[6, 5, 3][y - ridge + 1]]));
  for (const side of [-1, 1]) ledge(image, [side < 0 ? L - 1 : R + 1, ridge], [side < 0 ? L - 8 : R + 8, eave + 1], 4, WOOD, { light: side < 0 ? 6 : 3 });
  chimneyTop(image, R - 21, 10, 8, 18);
  shade(image, R - 11, 24, R - 3, 36, 0.3, (x, y) => x - (R - 11) < (y - 22) * 0.6);
  cover(image, L, eave, R, base, (x, y) =>
    x === L || x === R - 1 ? INK : y >= base - 6 ? stones(STONE, { top: base - 6, row: 6, seed: 8 })(x, y) : boards(wall, { top: eave, board: 6, seed: 4 })(x, y),
  );
  cover(image, L - 9, eave, R + 9, eave + 5, (x, y) => (x === L - 9 || x === R + 8 || y === eave + 4 ? INK : WOOD[[6, 5, 4, 2][y - eave]]));
  shade(image, L + 1, eave + 5, R - 1, eave + 11, 0.4);
  for (const x of [L + 6, R - 22]) windowPane(image, x, eave + 7, 16, 16, { lit: false, box: leaf === LEAF.snow ? FROST : BLOOMS, leaf });
  archDoor(image, 41, base - 24, 14, 24, PLANK, { lit: false });
  cover(image, 38, base, 58, base + 6, (x, y) => (x === 38 || x === 57 || y === base + 5 ? STONE[0] : y < base + 3 ? STONE[valueNoise(x / 4, y, 2) > 0.2 ? 5 : 4] : STONE[2]));
  outline(image, INK);
  hedge(
    image,
    [
      [L + 1, base + 1, 9, 7, 3],
      [R - 2, base + 1, 9, 7, 6],
    ],
    leaf,
  );
  return image;
}

const COTTAGES = Object.fromEntries(
  [
    ['maison', PLASTER, ROSE],
    ['maison_bleue', SKY, PLUM],
  ].flatMap(([name, wall, roof]) => [
    [name, () => cottage(wall, roof)],
    [`${name}_autumn`, () => cottage(wall, roof, LEAF.autumn)],
    [`${name}_winter`, () => snowOn(cottage(wall, SNOW, LEAF.snow), 2)],
  ]),
);
export const PHOTOS = { ...SNAPSHOTS, ...COTTAGES };

const house = () =>
  new Shade(160)
    .box([-36, 36], [8, 44], [0, 31])
    .solid([
      [-45, 6, 35],
      [45, 6, 35],
      [-45, 46, 35],
      [45, 46, 35],
      [-37, 26, 66],
      [37, 26, 66],
    ])
    .box([-10, 10], [2, 8], [0, 3])
    .mound(-35, 6, [9, 4], [7, 3], 12)
    .mound(34, 6, [9, 4], [7, 3], 12);

/** Ombre de ce qui se pose dans une photo, repérée depuis le milieu de sa base. */
export const PHOTO_SHADOWS = { ...SNAPSHOT_SHADOWS, ...Object.fromEntries(['maison', 'maison_bleue'].map((name) => [name, () => house().soften(1).image()])) };
