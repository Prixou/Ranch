// Toutes les images de décor : fichier → dessin. Lancé par scripts/generate-placeholders.mjs.
import { ALPS, ALPS_PLAY, ALPS_SEASONS } from './alps.mjs';
import { bill, FURNISH, FURNISH_SHADOWS } from './furnish.mjs';
import { PARLOR } from './parlor.mjs';
import { ISLES, ISLES_SHADOWS, ISLES_SNOW } from './isles.mjs';
import { WILDS, WILDS_SEASONS, WILDS_SHADOWS } from './wilds.mjs';
import { YARD, YARD_SHADOWS, YARD_SNOW } from './yard.mjs';
import { DRY, LEAF, NEEDLE, ramp } from './art.mjs';
import { BRICK, SLATE } from './build.mjs';
import { BOOTHS, BOOTHS_SHADOWS, BOOTHS_SNOW } from './booths.mjs';
import { FAIR } from './fair.mjs';
import { DODGEM } from './dodgem.mjs';
import { STANDS } from './stands.mjs';
import { PRIZES } from './prizes.mjs';
import { PUSHER } from './pusher.mjs';
import { RARITY } from './rarity.mjs';
import { TOYS } from './toys.mjs';
import { FLOOR, MUD, planks, puddle, SEASONED_FLOOR, SEAWATER } from './ground.mjs';
import { GARDEN } from './garden.mjs';
import { PAVING, PAVING_SNOW } from './paving.mjs';
import { HOME } from './home.mjs';
import { doorway, heartSign, lodge, moonSign } from './lodge.mjs';
import * as P from './objects.mjs';
import { ferns, flowers, lilyPads, reeds, snowOn, tallGrass } from './plants.mjs';
import { cartParts, chairParts, GIFTS, GIFTS_SHADOWS, GIFTS_SNOW } from './gifts.mjs';
import { ORCHARD, ORCHARD_SEASONS } from './orchard.mjs';
import { PHOTOS, PHOTO_SHADOWS } from './photos.mjs';
import { SHADOWS } from './shadows.mjs';
import { CLASSICS } from './classics.mjs';
import { SALON } from './salon.mjs';
import { SEASONS } from './seasons.mjs';
import { BUSHES, BUSHES_SEASONS, BUSHES_SHADOWS } from './bushes.mjs';
import { CHAMPIONS } from './champions.mjs';
import { CHARMS } from './charms.mjs';
import { FEAST } from './feast.mjs';
import { GAZETTE } from './gazette.mjs';
import { KEEPSAKES } from './keepsakes.mjs';
import { REUNION } from './reunion.mjs';
import { CLIMB } from './climb.mjs';
import { BRIDGE } from './bridge.mjs';
import { PARTY } from './party.mjs';
import { DIGS } from './digs.mjs';
import { dish, FRUITS } from './fruits.mjs';
import { SLIDE } from './slide.mjs';
import { CART } from './cart.mjs';
import { FIGHT, FIGHT_WARES } from './fight.mjs';
import { PASTURE } from './pasture.mjs';
import { SKATE, SKATE_WARES } from './skate.mjs';
import { LAMP, LAMP_WARES } from './lamp.mjs';
import { EMBERS } from './embers.mjs';
import { DYED } from './dyed.mjs';
import { PASS } from './pass.mjs';
import { SUMMIT } from './summit.mjs';
import { CAVERNS } from './cave.mjs';
import { FROST } from './frost.mjs';
import { VOLCANO } from './volcano.mjs';
import { RIDES } from './rides.mjs';
import { ROCKERY } from './rocks.mjs';
import { SEASIDE, SEASIDE_SHADOWS, SEASIDE_SNOW } from './seaside.mjs';
import * as B from './shore.mjs';
import { bedParts, sofaParts, TURNS, TURNS_SEASONS, TURNS_SHADOWS } from './turns.mjs';
import * as T from './trees.mjs';
import { VINES } from './vines.mjs';
import { lakeIce, water } from './water.mjs';
import { FURNITURE, HANGINGS, thick } from './interior.mjs';
import { STRAND } from './strand.mjs';
import { ALMOST, RUIN, STARTED, TIRED } from './renovation.mjs';
import { WORKS, WORKS_SEASONS, WORKS_SHADOWS } from './works.mjs';
import { PLAYGROUND } from './playground.mjs';
import { LOCALS } from './locals.mjs';
import { SECRETS } from './secrets.mjs';
import { VISITS } from './visits.mjs';
import { HAMLET } from './hamlet.mjs';
import { OVERGROWN, OVERGROWN_SEASONS, OVERGROWN_SHADOWS, RUINS } from './ruins.mjs';
import { build } from './workshop.mjs';

const { blue, green, violet } = B.TINTS;
/** La neige des toits. */
const SNOW = ramp('#6f8dbd #a3bfe0 #c4d7ee #dce9f6 #eef5fc #ffffff #ffffff');

/** Le même arbre, penché de l'autre côté. */
const mirror = (puffs) => puffs.map(([x, y, rx, ry]) => [92 - x + (y % 3), y + (x % 3), rx, ry]);
const woods = (oak, maple, blossom = null) => T.treeSheet([T.oak(oak, { extra: blossom }), T.maple(maple), T.oak(oak, { seed: 21, extra: blossom, puffs: mirror(T.OAK) }), T.maple(maple, { seed: 15, puffs: mirror(T.MAPLE) })]);
const inn = { roof: SLATE, emblem: moonSign };
/** L'auberge, avant les travaux, à chaque étape, puis finie ; et le centre d'adoption qui la remplace. */
const lodges = { inn, inn_tired: { ...inn, works: TIRED }, inn_old: { ...inn, works: RUIN }, inn_started: { ...inn, works: STARTED }, inn_almost: { ...inn, works: ALMOST }, centre: { roof: BRICK, emblem: heartSign } };
/** Objets de bois et de pierre, une touffe d'herbe à leur pied : elle jaunit en automne, et l'hiver les couvre de neige (pixels). */
const props = {
  fence: [P.fence, 3],
  fence_post: [P.fencePost, 3],
  fence_side: [P.fenceSide, 0],
  gate: [P.gate, 3],
  gate_open: [P.gateOpen, 3],
  woodpile: [P.woodpile, 3],
  log: [P.log, 3],
  stone: [P.stone, 3],
  planter: [P.planter, 3],
  lantern: [P.lantern, 1],
  stump: [P.stump, 3],
  bench: [P.bench, 2],
};

/** Décors de plage que l'hiver couvre de neige. */
const beach = {
  barrel: [(snow) => B.barrel({ snow }), 3],
};

const rocks = ['big', 'flat', 'small'];

const year = {
  ...Object.fromEntries(Object.entries(lodges).map(([id, options]) => [id, () => lodge(options)])),
  ...Object.fromEntries(Object.entries(props).map(([id, [draw]]) => [id, () => draw()])),
  ...Object.fromEntries(Object.entries(beach).map(([id, [draw]]) => [id, () => draw(false)])),
  ...Object.fromEntries(
    rocks.flatMap((kind) => [
      [`beach_rock_${kind}`, () => B.beachRock(kind)],
      [`sea_rock_${kind}`, () => B.beachRock(kind, { foam: true })],
    ]),
  ),
  bowl: dish,
  dock: () => P.dock(),
  lily_pad: () => lilyPads(),
  reeds: () => reeds(),
  tree: () => woods(LEAF.summer, LEAF.summer),
  pine: () => T.pine(NEEDLE.summer),
  great_tree: () => T.greatTree(LEAF.summer),
  decor_flower: () => flowers(),
  tall_grass: () => tallGrass(LEAF.summer),
  fern: () => ferns(LEAF.summer),
  palm: () => B.palm(),
  palm_left: () => B.palm(undefined, { flip: true }),
  palm_dwarf: () => B.palm(undefined, { shape: B.DWARF_SHAPE }),
  oyat: () => B.dune(),
  tide_pool: () => B.tidePool(),
  seaweed: B.seaweed,
  towel: thick(() => B.towel(), 2),
  towel_blue: thick(() => B.towel(blue), 2),
  towel_green: thick(() => B.towel(green), 2),
  boardwalk: B.boardwalk,
  pier: () => B.seaPier(),
  ...FLOOR,
  beach_track_tile: () => planks(B.BLEACH),
  puddle: () => puddle(MUD),
  beach_puddle: () => puddle(SEAWATER),
  water_tile: () => water(),
  cave_water_tile: () => water(ramp('#1f3f8e #274e9e #2f5dae #4f8fd2 #9fe6f2')),
  ice_tile: () => lakeIce(),
  lava_tile: () => water(ramp('#93261a #b9391a #cf5120 #f0902e #ffdc88'), 9),
  beach_sea_tile: () => water(ramp('#2478bd #2f8bcb #45a2d8 #6cbde6 #d3f1fa')),
};

const seasons = {
  ...Object.fromEntries(
    Object.entries(lodges).flatMap(([id, options]) => [
      [`${id}_autumn`, () => lodge({ ...options, leaf: LEAF.autumn, bloom: '#ffe58a' })],
      [`${id}_winter`, () => snowOn(lodge({ ...options, roof: SNOW, leaf: LEAF.snow, bloom: '#ffffff' }), 3)],
    ]),
  ),
  ...Object.fromEntries(
    Object.entries(props).flatMap(([id, [draw, snow]]) => [
      [`${id}_autumn`, () => draw({ grass: DRY })],
      [`${id}_winter`, () => snowOn(draw({ grass: LEAF.snow, moss: null }), snow)],
    ]),
  ),
  ...Object.fromEntries(Object.entries(beach).map(([id, [draw, snow]]) => [`${id}_winter`, () => (snow ? snowOn(draw(true), snow) : draw(true))])),
  ...Object.fromEntries(
    rocks.flatMap((kind) => [
      [`beach_rock_${kind}_winter`, () => B.beachRock(kind, { snow: true })],
      [`sea_rock_${kind}_winter`, () => B.beachRock(kind, { foam: true, snow: true })],
    ]),
  ),
  snowman: () => waresOf('images').snowman(),
  lily_pad_autumn: () => lilyPads(ramp('#40221f #734020 #a96420 #d38d26 #ebb236 #f8d254'), false),
  lily_pad_winter: () => lilyPads(ramp('#6f9cc8 #9cc4e2 #bfdcf0 #d9ecf8 #eef7fd #ffffff'), false),
  reeds_autumn: () => reeds(ramp('#40221f #6d4426 #94652f #b98a3d #d9ad53 #efcd76 #fff0a8')),
  reeds_winter: () => reeds(ramp('#6b5a63 #8d7b7c #ab9a92 #c8b9aa #e0d5c8 #f3ece2 #ffffff')),
  tree_spring: () => woods(LEAF.spring, LEAF.blossom, T.BLOSSOM),
  tree_autumn: () => woods(LEAF.autumn, LEAF.gold),
  tree_winter: () => woods(LEAF.snow, LEAF.snow),
  pine_winter: () => T.pine(NEEDLE.snow, { snow: true }),
  great_tree_autumn: () => T.greatTree(LEAF.autumn, LEAF.gold),
  great_tree_winter: () => T.greatTree(LEAF.snow, LEAF.snow, { snow: true }),
  flower_autumn: () => flowers({ dry: true }),
  flower_winter: () => tallGrass(ramp('#7391bf #8fa9cf #a99a93 #bfb0a4 #d8cdc2 #efe9e2 #ffffff'), { frames: 5, width: 18, height: 19 }),
  tall_grass_spring: () => tallGrass(LEAF.spring),
  tall_grass_autumn: () => tallGrass(LEAF.autumn),
  tall_grass_winter: () => tallGrass(ramp('#7391bf #8fa9cf #b3a49c #c9bbae #dfd5cb #f3eee8 #ffffff')),
  fern_spring: () => ferns(LEAF.spring),
  fern_autumn: () => ferns(LEAF.gold),
  fern_winter: () => ferns(LEAF.snow),
  pier_winter: () => B.seaPier(true),
  palm_winter: () => snowOn(B.palm(B.PALM_SNOW), 1),
  palm_left_winter: () => snowOn(B.palm(B.PALM_SNOW, { flip: true }), 1),
  palm_dwarf_winter: () => snowOn(B.palm(B.PALM_SNOW, { shape: B.DWARF_SHAPE }), 1),
  oyat_autumn: () => B.dune(ramp('#4a2f2a #7a5430 #a57a3a #c99f4b #e2c066 #f3dc91 #fff5cf')),
  oyat_winter: () => B.dune(ramp('#4d6a8c #7f9dba #a9c0d3 #cbdbe6 #e2edf3 #f4f9fb #ffffff')),
  ...SEASONED_FLOOR,
  water_tile_winter: () => water(ramp('#5b93c4 #6fa6d2 #86b9de #b7dbef #eaf7fd')),
  beach_sea_winter: () => water(ramp('#3b7bab #4a8cba #609fc9 #93c3df #e2f2f9')),
};

/** La face des meubles qui se tournent, tirée des mêmes volumes que leurs côtés. */
const FRONTS = Object.entries({ home_sofa: sofaParts, home_bed: bedParts, gift_armchair: chairParts, gift_cart: cartParts }).map(([id, parts]) => ({ id, parts: () => parts(), view: {}, snow: id === 'gift_cart' ? 2 : 0 }));
/** Les décorations de la boutique, chacune avec ses côtés, ses hivers et ses ombres. */
const wares = [...STRAND, ...HANGINGS, ...GARDEN, ...PLAYGROUND, ...VISITS, ...SECRETS, ...LOCALS, ...RUINS, ...HAMLET, ...SEASONS, ...HOME, ...SALON, ...CLASSICS, ...FURNITURE, ...FRONTS, ...RIDES, ...CHARMS, ...KEEPSAKES, ...REUNION, ...FEAST, ...GAZETTE, ...ROCKERY, ...ALPS, ...PASS, ...PASTURE, ...SUMMIT, ...CAVERNS, ...FROST, ...FIGHT_WARES, ...SKATE_WARES, ...LAMP_WARES, ...VOLCANO, ...CHAMPIONS, ...PRIZES].map((ware) => ({ ware, views: ware.draw ? null : build(ware) }));
const waresOf = (key) => Object.assign({}, ...wares.map(({ ware, views }) => (views ? views[key](ware.id) : key === 'images' ? { [ware.id]: ware.draw } : {})));

const within = (folder, drawings) => Object.fromEntries(Object.entries(drawings).map(([id, draw]) => [`${folder}${id}.png`, draw]));

/** Chemin dans public/assets/ → dessin. */
export const DECORS = {
  ...within('environment/', { ...year, ...OVERGROWN, ...BUSHES, ...FAIR, ...BOOTHS, ...FURNISH, ...PARLOR, ...YARD, ...WILDS, ...ISLES, ...PARTY, ...SEASIDE, ...GIFTS, ...TURNS, ...ORCHARD, ...ALPS_PLAY, ...CLIMB, ...BRIDGE, ...SLIDE, ...CART, ...FIGHT, ...SKATE, ...LAMP, ...EMBERS, ...DYED, ...VINES, ...PAVING, ...WORKS, inn_doorway: doorway, ...waresOf('images') }),
  ...within('environment/seasons/', { ...seasons, ...OVERGROWN_SEASONS, ...BUSHES_SEASONS, ...BOOTHS_SNOW, ...YARD_SNOW, ...WILDS_SEASONS, ...ISLES_SNOW, ...SEASIDE_SNOW, ...GIFTS_SNOW, ...TURNS_SEASONS, ...ORCHARD_SEASONS, ...ALPS_SEASONS, ...PAVING_SNOW, ...WORKS_SEASONS, ...waresOf('autumns'), ...waresOf('winters') }),
  ...within('environment/shadows/', { ...SHADOWS, ...OVERGROWN_SHADOWS, ...BUSHES_SHADOWS, ...BOOTHS_SHADOWS, ...FURNISH_SHADOWS, ...YARD_SHADOWS, ...WILDS_SHADOWS, ...ISLES_SHADOWS, ...SEASIDE_SHADOWS, ...GIFTS_SHADOWS, ...TURNS_SHADOWS, ...WORKS_SHADOWS, ...waresOf('shadows') }),
  ...within('items/', { ...STANDS, ...DODGEM, ...TOYS, ...PUSHER, ...RARITY, ...DIGS, ...FRUITS }),
  'ui/bill.png': bill,
  ...within('photos/', PHOTOS),
  ...within('photos/ombres/', PHOTO_SHADOWS),
};
