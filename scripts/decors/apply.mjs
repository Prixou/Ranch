// Écrit toutes les images de la maquette dans la copie du jeu.
import fs from 'node:fs';
import { save } from './kit.mjs';
import { LEAF, NEEDLE, ramp } from './art.mjs';
import { BRICK, SLATE, THATCH } from './build.mjs';
import * as B from './lodge.mjs';
import * as P from './props3.mjs';
import { ferns, flowers, lilyPads, reeds, snowOn, tallGrass } from './props.mjs';
import * as T from './trees3.mjs';
import { water } from './water.mjs';
import * as M from './shore.mjs';
const out = new URL('../public/assets/environment/', import.meta.url).pathname;
const put = (name, image) => save(`${out}${name}.png`, image);
const DRY = ramp('#5a2f2c #84502c #a56d2f #bd8b37 #d0a344 #e2bb58 #f7dc7f');
const SNOW = ramp('#6f8dbd #a3bfe0 #c4d7ee #dce9f6 #eef5fc #ffffff #ffffff');
const rose = { rows: ['.a.', 'abc', '.c.'], colors: { a: '#ffc1d6', b: '#ffe58a', c: '#f0729c' } };
const trees = (a, b, extra) => T.treeSheet([T.oak3(a, { extra }), T.maple3(b, { extra: null }), T.oak3(a, { seed: 21, extra }), T.maple3(b, { seed: 15 })]);

put('inn', B.lodge({ roof: SLATE, emblem: B.moonSign }));
put('centre', B.lodge({ roof: BRICK, emblem: B.heartSign }));
put('house', B.lodge({ roof: THATCH, emblem: B.roundWindow, big: false }));
for (const [name, options] of [['inn', { emblem: B.moonSign }], ['centre', { emblem: B.heartSign }], ['house', { emblem: B.roundWindow, big: false }]]) { put(`seasons/${name}_winter`, snowOn(B.lodge({ ...options, roof: SNOW, leaf: LEAF.snow, bloom: '#ffffff' }), 3)); put(`seasons/${name}_autumn`, B.lodge({ ...options, roof: { inn: SLATE, centre: BRICK, house: THATCH }[name], leaf: LEAF.autumn, bloom: '#ffe58a' })); }

for (const [name, draw] of [['fence', P.fence], ['fence_post', P.fencePost], ['fence_side', P.fenceSide], ['gate', P.gate], ['sign', P.sign], ['woodpile', P.woodpile], ['hay_bale', P.hayBale], ['log', P.log], ['stone', P.stone], ['mushrooms', P.mushrooms], ['planter', P.planter], ['lantern', P.lantern], ['stump', P.stump]]) { put(name, draw()); put(`seasons/${name}_winter`, snowOn(draw({ grass: LEAF.snow, moss: null }), name === 'fence_side' ? 0 : name === 'lantern' ? 1 : 3)); put(`seasons/${name}_autumn`, draw({ grass: DRY })); }
put('bowl', P.bowl()); put('dock', P.dock()); put('lily_pad', lilyPads()); put('reeds', reeds());
put('seasons/lily_pad_autumn', lilyPads(ramp('#40221f #734020 #a96420 #d38d26 #ebb236 #f8d254'), false)); put('seasons/lily_pad_winter', lilyPads(ramp('#6f9cc8 #9cc4e2 #bfdcf0 #d9ecf8 #eef7fd #ffffff'), false));
put('seasons/reeds_autumn', reeds(ramp('#40221f #6d4426 #94652f #b98a3d #d9ad53 #efcd76 #fff0a8'))); put('seasons/reeds_winter', reeds(ramp('#6b5a63 #8d7b7c #ab9a92 #c8b9aa #e0d5c8 #f3ece2 #ffffff')));
put('bush', P.bush(LEAF.summer, { berries: rose })); put('seasons/bush_autumn', P.bush(LEAF.autumn, { seed: 5 })); put('seasons/bush_winter', P.bush(LEAF.snow));
put('tree', trees(LEAF.summer, LEAF.summer)); put('seasons/tree_spring', trees(LEAF.spring, LEAF.blossom, T.BLOSSOM)); put('seasons/tree_autumn', trees(LEAF.autumn, LEAF.gold)); put('seasons/tree_winter', trees(LEAF.snow, LEAF.snow));
put('pine', T.pine3(NEEDLE.summer)); put('seasons/pine_winter', T.pine3(NEEDLE.snow, { snow: true }));
put('decor_flower', flowers()); put('seasons/flower_autumn', flowers({ dry: true })); put('seasons/flower_winter', tallGrass(ramp('#7391bf #8fa9cf #a99a93 #bfb0a4 #d8cdc2 #efe9e2 #ffffff'), { frames: 5, width: 18, height: 19 }));
put('tall_grass', tallGrass(LEAF.summer)); put('seasons/tall_grass_autumn', tallGrass(LEAF.autumn)); put('seasons/tall_grass_winter', tallGrass(ramp('#7391bf #8fa9cf #b3a49c #c9bbae #dfd5cb #f3eee8 #ffffff')));
put('seasons/tall_grass_spring', tallGrass(LEAF.spring));
put('fern', ferns(LEAF.summer)); put('seasons/fern_spring', ferns(LEAF.spring)); put('seasons/fern_autumn', ferns(LEAF.gold)); put('seasons/fern_winter', ferns(LEAF.snow));
put('great_tree', T.greatTree3(LEAF.summer)); put('seasons/great_tree_autumn', T.greatTree3(LEAF.autumn, LEAF.gold)); put('seasons/great_tree_winter', T.greatTree3(LEAF.snow, LEAF.snow, { snow: true }));
put('water_tile', water()); put('seasons/water_tile_winter', water(ramp('#5b93c4 #6fa6d2 #86b9de #b7dbef #eaf7fd')));

for (const [name, image] of Object.entries({ palm: M.palm(), palm_left: M.palm(undefined, { flip: true }), beach_rock_big: M.beachRock('big'), beach_rock_flat: M.beachRock('flat'), beach_rock_small: M.beachRock('small'), sea_rock_big: M.beachRock('big', { foam: true }), sea_rock_flat: M.beachRock('flat', { foam: true }), sea_rock_small: M.beachRock('small', { foam: true }), driftwood: M.driftwood(), oyat: M.dune(), tide_pool: M.tidePool(), starfish: M.starfish(), starfish_violet: M.starfish(M.TINTS.violet), seashells: M.shells(), seaweed: M.seaweed(), towel: M.towel(), towel_blue: M.towel(M.TINTS.blue), towel_green: M.towel(M.TINTS.green), parasol: M.parasol(), parasol_blue: M.parasol(M.TINTS.blue), parasol_yellow: M.parasol(M.TINTS.yellow), sandcastle: M.sandcastle(), beach_cabin: M.cabin(), beach_cabin_blue: M.cabin(M.TINTS.blue), beach_cabin_green: M.cabin(M.TINTS.green), rowboat: M.rowboat(), lifeguard_chair: M.chair(), buoy: M.buoy(), swim_ring: M.ring(), swim_ring_blue: M.ring(M.TINTS.blue), bucket: M.bucket(), boardwalk: M.boardwalk(), pier: M.pier() })) put(name, image);
put('beach_sea_tile', water(ramp('#2478bd #2f8bcb #45a2d8 #6cbde6 #d3f1fa')));

// Descriptions : planches de variantes, et ce que la maquette ajoute au décor.
const file = new URL('../public/assets/data/items.json', import.meta.url).pathname;
const items = JSON.parse(fs.readFileSync(file, 'utf8'));
const by = new Map(items.decorations.map((d) => [d.id, d]));
const strip = (id, width, height) => Object.assign(by.get(id), { mode: 'strip', frameWidth: width, frameHeight: height, fps: 0 });
for (const id of ['tree', 'berry_tree', 'berry_tree_blue', 'berry_tree_gold']) strip(id, 92, 122);
strip('decor_flower', 18, 19);
by.get('lantern').shadowRadius = 7;
for (const id of ['inn', 'centre', 'house', 'fence', 'fence_post', 'fence_side', 'gate', 'sign', 'woodpile', 'hay_bale', 'log', 'stone', 'mushrooms', 'planter', 'lantern']) by.get(id).seasonal = { ...by.get(id).seasonal, autumn: `environment/seasons/${id}_autumn.png` };
const add = (def) => { if (!by.has(def.id)) { items.decorations.push(def); by.set(def.id, def); } else Object.assign(by.get(def.id), def); };
add({ id: 'tall_grass', name: 'Hautes herbes', file: 'environment/tall_grass.png', seasonal: { spring: 'environment/seasons/tall_grass_spring.png', autumn: 'environment/seasons/tall_grass_autumn.png', winter: 'environment/seasons/tall_grass_winter.png' }, scale: 1, offsetY: 0, shadowRadius: 0, mode: 'strip', frameWidth: 22, frameHeight: 24, fps: 0 });
add({ id: 'reeds', name: 'Roseaux', file: 'environment/reeds.png', seasonal: { autumn: 'environment/seasons/reeds_autumn.png', winter: 'environment/seasons/reeds_winter.png' }, scale: 1, offsetY: 0, shadowRadius: 0, mode: 'strip', frameWidth: 28, frameHeight: 44, fps: 0 });
add({ id: 'lily_pad', name: 'Nénuphars', file: 'environment/lily_pad.png', seasonal: { autumn: 'environment/seasons/lily_pad_autumn.png', winter: 'environment/seasons/lily_pad_winter.png' }, flat: true, scale: 1, offsetY: 0, shadowRadius: 0, mode: 'strip', frameWidth: 30, frameHeight: 18, fps: 0 });
add({ id: 'dock', name: 'Ponton', file: 'environment/dock.png', flat: true, scale: 1, offsetY: 0, shadowRadius: 0 });
add({ id: 'stump', name: 'Souche', file: 'environment/stump.png', seasonal: { autumn: 'environment/seasons/stump_autumn.png', winter: 'environment/seasons/stump_winter.png' }, scale: 1, offsetY: 0, shadowRadius: 15 });
add({ id: 'fern', name: 'Fougères', file: 'environment/fern.png', seasonal: { spring: 'environment/seasons/fern_spring.png', autumn: 'environment/seasons/fern_autumn.png', winter: 'environment/seasons/fern_winter.png' }, scale: 1, offsetY: 0, shadowRadius: 13, mode: 'strip', frameWidth: 38, frameHeight: 30, fps: 0 });
for (const id of ['towel_blue', 'towel_green', 'parasol_blue', 'parasol_yellow', 'beach_cabin_blue', 'beach_cabin_green', 'swim_ring_blue', 'starfish_violet']) { const def = by.get(id); def.file = `environment/${id}.png`; delete def.hueShift; }
strip('oyat', 40, 40);
add({ id: 'pier', name: 'Jetée', file: 'environment/pier.png', flat: true, scale: 1, offsetY: 0, shadowRadius: 0 });
fs.writeFileSync(file, JSON.stringify(items));

const config = new URL('../public/assets/data/ranch_config.json', import.meta.url).pathname;
const ranch = JSON.parse(fs.readFileSync(config, 'utf8'));
if (!ranch.decor.some(({ item }) => item === 'dock')) {
  ranch.decor.push({ item: 'dock', x: 29.6, y: 9.35 }, { item: 'stump', x: 21.6, y: 4.9 }, { item: 'stump', x: 33.2, y: 24.6 },
    { item: 'lily_pad', x: 27.4, y: 9.9 }, { item: 'lily_pad', x: 31.6, y: 10.8 }, { item: 'lily_pad', x: 32.6, y: 9.1 }, { item: 'lily_pad', x: 30.6, y: 12 },
    { item: 'reeds', x: 33.1, y: 12.3 }, { item: 'reeds', x: 29.8, y: 13.6 }, { item: 'reeds', x: 34.1, y: 9.6 }, { item: 'reeds', x: 26.2, y: 8.3 },
    { item: 'lantern', x: 12.6, y: 11.2 }, { item: 'lantern', x: 16.4, y: 15.0 }, { item: 'lantern', x: 21.2, y: 20.4 }, { item: 'planter', x: 5.4, y: 10.4 });
  const patch = (x, y, width, height, seed, density = 0.72, spacing = 0.5) => ranch.scatter.push({ item: 'tall_grass', x, y, width, height, spacing, jitter: 0.9, density, seed });
  patch(2.9, 6, 3.2, 1.2, 91); patch(19.6, 6, 4.4, 0.9, 92); patch(34, 6, 3.2, 2.4, 93); patch(3, 17.6, 4.2, 4.6, 94); patch(29.6, 18.6, 6.8, 3.4, 95); patch(22.4, 21.6, 5, 1, 96); patch(9.6, 21.4, 3.4, 1.2, 97);
  patch(0, 3, 40, 2.6, 98, 0.4, 1); patch(0, 23.8, 40, 1.2, 99, 0.42, 0.9); patch(0, 6, 2, 17, 100, 0.4, 0.9); patch(38, 6, 2, 17, 101, 0.4, 0.9);
}
fs.writeFileSync(config, JSON.stringify(ranch));
const wood = new URL('../public/assets/data/biome_forest.json', import.meta.url).pathname;
const forest = JSON.parse(fs.readFileSync(wood, 'utf8'));
{
  const { place } = forest;
  const sow = (list, item, x, y, width, height, seed, density, spacing) => list.push({ item, x, y, width, height, spacing, jitter: 0.9, density, seed });
  sow(place.scatter, 'fern', 3, 7, 58, 35, 201, 0.34, 2.6); sow(place.scatter, 'fern', 3, 14, 20, 27, 202, 0.4, 2.2); sow(place.scatter, 'stump', 5, 9, 54, 32, 203, 0.3, 10);
  for (const [i, [x, y, w, h]] of [[4, 25.6, 6, 3.4], [20, 13, 5, 2.6], [31, 12.4, 6, 3], [33, 24, 5, 3.4], [47, 21.8, 6, 3.2], [9, 15.4, 6, 2], [14, 30, 6, 4], [38, 13.6, 5, 2.2], [27.6, 14, 4, 1.8]].entries()) sow(place.scatter, 'tall_grass', x, y, w, h, 210 + i, 0.7, 0.5);
  sow(place.scatter, 'tall_grass', 2, 5, 60, 37, 230, 0.2, 2);
  place.decor.push({ item: 'reeds', x: 9.3, y: 11 }, { item: 'reeds', x: 17.2, y: 12.6 }, { item: 'reeds', x: 11.6, y: 13.6 }, { item: 'lily_pad', x: 11.4, y: 10.6 }, { item: 'lily_pad', x: 15.8, y: 11.8 }, { item: 'lily_pad', x: 13.2, y: 12.4 }, { item: 'stone', x: 18.4, y: 10.2 }, { item: 'stone', x: 8.4, y: 13.4 }, { item: 'lily_pad', x: 46, y: 31 }, { item: 'lily_pad', x: 49.6, y: 32.6 }, { item: 'reeds', x: 42.4, y: 33 });
  const [east] = place.expansions;
  sow(east.scatter, 'fern', 62, 7, 23, 34, 240, 0.4, 2.4); sow(east.scatter, 'tall_grass', 62, 7, 23, 34, 241, 0.3, 1.6);
}
fs.writeFileSync(wood, JSON.stringify(forest));
const coast = new URL('../public/assets/data/biome_beach.json', import.meta.url).pathname;
const beach = JSON.parse(fs.readFileSync(coast, 'utf8'));
beach.place.decor.push({ item: 'pier', x: 39.3, y: 33.4 });
fs.writeFileSync(coast, JSON.stringify(beach));
console.log('ok');
