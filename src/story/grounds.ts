import { distance, lerp } from '../core/math';
import type { GardenRecord, Point } from '../core/types';
import type { Game } from '../game';
import type { Actor } from '../world/actor';
import { familyRows, type Prop, type Walker } from '../world/partings';
import type { DecorInstance } from '../world/things';
import type { Action } from './acting';
import { CADOIZO, MIAOUSS, ROWS } from './cast';
import { atFeet, crewOf, hand, isSmall, LAID, mow, nameOf, pound, rejoice, sideOf, swing } from './crafts';
import type { Role, Scene } from './scene';
import type { Stage } from './stage';

/** Des gens à qui l'on a confié un Pokémon : ils reviennent aider, avec lui. */
interface Party {
  rows: number[];
  pet: Role;
}

interface Site {
  stage: Stage;
  season: string;
  /** Tout ce que l'on verra une fois le chantier fini. */
  next: DecorInstance[];
  gate: Point;
  /** Les Pokémon du joueur, assez petits pour ne cacher personne. */
  crew: readonly Role[];
  parties: readonly Party[];
}

/** Un nuage de poussière cache ceci : la largeur et la hauteur de l'objet. */
interface Screen extends Point {
  width: number;
  height: number;
}

const HEAD = 44;
/** On prépare plus de Pokémon qu'il n'en faut : les plus grands resteront au pré. */
const CHOICE = 10;
const DROPS = ['#e9fbff', '#9fe0f6', '#5bb6e6'];

/** Autour de l'auberge, un chantier après l'autre, avec de plus en plus de monde ; `families` : combien de familles reviennent aider. */
const SITES = [
  { label: 'On dégage la route et on répare le pont', families: 1, crew: 4, play: openTheRoad },
  { label: 'On répare la clôture et le portail', families: 1, crew: 4, play: mendFence },
  { label: 'On dégage le chemin et on rallume les lanternes', families: 1, crew: 3, play: lightThePath },
  { label: 'Le hameau se réveille', families: 2, crew: 3, play: wakeTheHamlet },
  { label: 'On nettoie la mare et on refait le ponton', families: 2, crew: 3, play: rebuildDock },
  { label: 'On remet le jardin en fleurs, tous ensemble', families: 3, crew: 3, play: bringBackGarden },
] as const;

/** Un chantier autour de l'auberge, dans le ranch du joueur et à sa saison ; `step` compte aussi les étapes de l'auberge. */
export function groundsScene(game: Game, step: number, rank: number): Scene {
  const { label, families, crew, play } = SITES[rank]!;
  const season = game.world.sky.season?.id ?? 'spring';
  const after = game.ranchAt(step + 1);
  const candidates = crewOf(game, CHOICE);
  const parties = partiesOf(game, families);
  const { gate } = game.world.partings;
  return {
    label,
    cast: [...candidates, ...parties.map(({ pet }) => pet), [CADOIZO, false], [MIAOUSS, false]],
    ranch: game.ranchAt(step),
    garden: clearSites(game.world.garden.snapshot(), gate),
    *play(stage) {
      const next = stage.furnish(after);
      const spot = stage.world.partings.gate ?? { x: 580, y: 746 };
      const known = new Set(parties.map(({ pet }) => pet[0]));
      yield* play({ stage, season, next, gate: { x: spot.x, y: spot.y }, crew: candidates.filter((role) => !known.has(role[0]) && isSmall(game, role)).slice(0, crew), parties: parties.filter(({ pet }) => isSmall(game, pet)) });
      yield* stage.wait(1.1);
      yield* stage.curtain(true, 0.9);
    },
  };
}

/** Les dernières familles à avoir adopté, une seule fois chacune. */
function partiesOf({ centre, content }: Game, count: number): Party[] {
  const taken = new Set<number>();
  const parties: Party[] = [];
  for (const entry of [...centre.album].reverse()) {
    const rows = familyRows(entry);
    if (parties.length === count) break;
    if (entry.who || rows.some((row) => taken.has(row)) || !content.species.has(entry.speciesId)) continue;
    for (const row of rows) taken.add(row);
    parties.push({ rows, pet: [entry.speciesId, entry.variant] });
  }
  return parties;
}

/** Ce que le joueur a posé là où l'on travaille cacherait tout : au portail, le long du chemin, à la mare et près du tonneau. */
const clearSites = (garden: GardenRecord, gate: Point | undefined): GardenRecord => ({
  ...garden,
  decor: garden.decor.filter(({ x, y }) => !(x < 420 && y > 250 && y < 480) && !(x > 330 && x < 760 && y > 320 && y < 720) && !(x > 760 && x < 1140 && y < 480) && !(gate && Math.abs(y - gate.y) < 150 && Math.abs(x - gate.x) < 260)),
});

// ── Les chantiers ────────────────────────────────────────────────────────────

/** Un arbre barre la route, le pont s'effondre : l'arbre devient des planches, chacun en porte une, et le pont tient debout. */
function* openTheRoad({ stage, season, next, crew, parties }: Site): Action {
  const { world } = stage;
  const [tree, ruin] = ['tree_fallen', 'road_bridge_old'].map((id) => world.decor.find(({ def }) => def.id === id));
  if (!tree || !ruin) return;
  const spot = (dx: number, dy: number): Point => ({ x: tree.x + dx, y: tree.y + dy });
  /** Depuis l'entrée du pont, de notre côté de la rivière. */
  const bank = (dx: number, dy: number): Point => ({ x: ruin.x + dx, y: ruin.y - 4 + dy });
  stage.cut(season, 9.5, spot(-14, -26));
  const child = stage.person(ROWS.neighbour, spot(-78, -36), 1);
  const postman = stage.person(ROWS.postman, spot(30, 8), 5);
  const bird = stage.friend(CADOIZO, spot(70, 14), tree);
  const own = crew.map(([id, isShiny], i) => stage.friend(id, spot([-52, -104, -4, 62][i]!, [12, -6, 20, -14][i]!), tree, isShiny));
  const porters = [...own, bird];
  let isWorking = true;
  stage.aside(pound(stage, child, stage.prop('hammer', child, { z: 12 }), 1, () => isWorking));
  stage.aside(pound(stage, postman, stage.prop('hammer', postman, { z: 12 }), -1, () => isWorking));
  for (const friend of own.slice(0, 2)) stage.aside(swing(stage, friend, stage.prop('hammer', atFeet(friend, 1), { angle: LAID }), 1, () => isWorking));
  const weeds = changesOf(world.decor, next).filter(({ def }) => def.id === 'tall_grass').sort((a, b) => distance(a, tree) - distance(b, tree));
  stage.aside(mow(stage, weeds, 7));
  yield* stage.curtain(false, 0.9);
  stage.aside(stage.frolic(porters.slice(2), () => isWorking));
  yield* stage.wait(2.2);

  // L'arbre et les ronces de la route s'en vont dans le même nuage : il en reste de belles planches.
  const thorns = changesOf(world.decor, next).filter(({ def }) => def.id === 'brambles');
  yield* veil(stage, [{ ...spot(-4, 4), width: 172, height: 104 }, ...thorns.map(({ x, y }) => ({ x, y: y + 2, width: 76, height: 40 }))], 0.7);
  world.decor = world.decor.filter((decor) => decor !== tree && !thorns.includes(decor));
  const loads = porters.map((_, i) => stage.prop('plank', spot(-52 + i * 24, -22 + (i % 2) * 9), { angle: (i % 3) * 0.12 - 0.1 }));
  isWorking = false;
  yield* stage.wait(1.5);

  // Chacun la sienne, et en route.
  let isCarrying = true;
  yield* stage.together(...porters.map((friend, i) => shoulder(stage, friend, loads[i]!, i * 0.1, () => isCarrying)));
  world.emoteAt(child, HEAD - 6, 'music');
  const seats = [[-44, 34], [44, 30], [-22, 58], [26, 60], [66, 50]] as const;
  const road = tree.y - 44;
  stage.aside(stage.pan(bank(0, -22), 4.6));
  yield* stage.together(
    stage.walk(child, 96, [spot(-120, -44), { x: ruin.x + 26, y: road }, bank(-34, 40), bank(-36, 8)], true),
    stage.walk(postman, 92, [spot(-10, 26), spot(-104, 10), { x: ruin.x + 40, y: road + 12 }, bank(40, 36), bank(36, 8)], true),
    ...porters.map(function* (friend, i): Action {
      yield* stage.wait(0.35 + i * 0.22);
      const [dx, dy] = seats[i]!;
      yield* stage.walk(friend, 98, [{ x: Math.min(friend.x, tree.x - 60), y: road + (i % 2) * 12 }, { x: ruin.x + dx * 0.4 + 14, y: road + (i % 2) * 10 }, bank(dx, dy)], true);
      stage.look(friend, ruin);
    }),
  );
  child.direction8 = 1;
  postman.direction8 = 7;
  isCarrying = false;
  yield;
  for (const [i, load] of loads.entries()) {
    stage.aside(hand(stage, load, { x: ruin.x + (i % 2 ? 9 : -9), y: ruin.y - 12 - i * 13 }, 44, 8));
    yield* stage.wait(0.24);
  }
  isWorking = true;
  stage.aside(pound(stage, child, stage.prop('hammer', child, { z: 12 }), 1, () => isWorking));
  stage.aside(pound(stage, postman, stage.prop('hammer', postman, { z: 12 }), -1, () => isWorking));
  yield* stage.wait(1.3);
  yield* veil(stage, [{ x: ruin.x, y: ruin.y + 4, width: 108, height: 132 }], 0.8);
  world.decor = next.concat(changesOf(world.decor, next).filter(({ def }) => def.id === 'tall_grass'));
  isWorking = false;
  world.playSound('evolve', 1, 0.6);
  yield* stage.wait(1.3);

  // Il est solide ? On court jusqu'au milieu, et l'on saute dessus.
  yield* stage.walk(child, 110, [bank(-14, 6), bank(-2, -42)], true);
  child.direction8 = 0;
  yield* stage.jump(child, 3);
  // Et voilà déjà de la visite, par la route.
  const [party] = parties;
  const people = party ? party.rows.map((row, i) => stage.person(row, bank(i ? 13 : -13, 196 + i * 5), 4)) : [];
  const pet = party && stage.friend(party.pet[0], bank(2, 166), ruin, party.pet[1]);
  if (people.length > 0) {
    world.emoteAt(child, HEAD - 6, 'surprise');
    for (const friend of porters) stage.look(friend, bank(0, 160));
    yield* stage.together(
      ...people.map((person, i) => stage.walk(person, 84, [bank(i ? 13 : -13, 14 + i * 3)], true)),
      ...(pet ? [stage.walk(pet, 84, [bank(2, -16)], true)] : []),
    );
  }
  for (const person of [postman, ...people]) stage.aside(stage.turn(person, 0, 0.3));
  yield* stage.wait(0.35);
  yield* celebrate(stage, [child, postman, ...people], [...porters, ...(pet ? [pet] : [])]);
}

/** Un matin, l'enfant d'à côté est déjà là ; une première famille revient, son Pokémon chargé d'une planche. */
function* mendFence({ stage, season, next, gate, crew, parties }: Site): Action {
  const { world } = stage;
  const spot = (dx: number, dy: number): Point => ({ x: gate.x + dx, y: gate.y + dy });
  stage.cut(season, 10, spot(0, -30));
  // Les Pokémon dehors, autour du panneau et au bord du chemin ; les gens dedans : on voit leur visage au-dessus des planches.
  const own = crew.map(([id, isShiny], i) => stage.friend(id, spot([42, -58, 106, -92][i]!, [48, 54, 46, 52][i]!), spot(i % 2 ? -60 : 73, 0), isShiny));
  const [carpenters, porters] = [own.filter((_, i) => i % 2 === 0), own.filter((_, i) => i % 2 === 1)];
  const loads = porters.map((friend) => loaded(stage, friend));
  const child = stage.person(ROWS.neighbour, spot(22, -44), 0);
  const [party] = parties;
  const people = party ? party.rows.map((row, i) => stage.person(row, spot(i ? 13 : -13, 150 + i * 5), 4)) : [];
  const pet = party && stage.friend(party.pet[0], spot(2, 184), spot(0, 0), party.pet[1]);
  if (pet) loads.push(loaded(stage, pet));
  const tools = [child, ...people].map((person, i) => inHand(stage, person, i === 2 ? -1 : 1));
  yield* stage.curtain(false, 0.9);
  // Par où commencer ?
  for (child.dots = 0; child.dots < 3; child.dots++) yield* stage.wait(0.3);
  if (people.length > 0) {
    child.dots = undefined;
    world.emoteAt(child, HEAD - 6, 'surprise');
    stage.aside(stage.jump(child, 2));
    for (const friend of own) stage.look(friend, spot(0, 70));
    yield* stage.together(
      ...people.map((person, i) => stage.walk(person, 74, i ? [spot(13, -8), spot(52, -34), spot(84, -17)] : [spot(-13, -8), spot(-19, -66), spot(-84, -58), spot(-84, -17)], true)),
      ...(pet ? [stage.walk(pet, 74, [spot(2, 4), spot(-4, -56)], true)] : []),
    );
    world.emoteAt(people[0]!, HEAD, 'heart');
  }
  child.dots = undefined;
  let isWorking = true;
  for (const [i, person] of [child, ...people].entries()) {
    const side = person === child ? 1 : sideOf(person, gate);
    person.direction8 = side > 0 ? 1 : 7;
    tools[i]!.letGo();
    stage.aside(pound(stage, person, tools[i]!.tool, side, () => isWorking));
  }
  // Le panneau aussi a besoin d'un coup de marteau, de chaque côté.
  for (const friend of carpenters) {
    const side = sideOf(friend, spot(73, 0));
    stage.look(friend, { x: friend.x + side * 40, y: friend.y - 12 });
    stage.aside(swing(stage, friend, stage.prop('hammer', atFeet(friend, side), { angle: LAID * side }), side, () => isWorking));
  }
  const weeds = changesOf(world.decor, next).filter(({ def }) => def.id === 'tall_grass').sort((a, b) => distance(a, gate) - distance(b, gate));
  stage.aside(mow(stage, weeds, 2.8));
  for (const [i, { load, letGo }] of loads.entries()) {
    yield* stage.wait(0.45);
    letGo();
    stage.aside(hand(stage, load, spot([-60, -104, 60][i]!, 3), 46, 18));
  }
  yield* stage.wait(1.1);
  yield* veil(stage, [{ ...spot(0, 6), width: 660, height: 52 }], 0.8);
  world.decor = next;
  isWorking = false;
  yield* stage.wait(1.2);

  // Est-ce qu'il s'ouvre ? Il s'ouvre !
  yield* stage.walk(child, 60, [spot(0, -32)], true);
  child.direction8 = 0;
  yield* stage.wait(0.3);
  stage.gate(true);
  yield* stage.wait(0.6);
  stage.gate(false);
  yield* stage.wait(0.45);
  stage.gate(true);
  for (const person of people) stage.look(person, child);
  yield* stage.wait(0.3);
  yield* celebrate(stage, [child, ...people], [...own, ...(pet ? [pet] : [])]);
}

/** Au crépuscule, on remonte le chemin : une lanterne après l'autre se rallume, du portail jusqu'à la porte de l'auberge. */
function* lightThePath({ stage, season, next, crew, parties }: Site): Action {
  const { world } = stage;
  const lamps = world.decor.filter(({ def }) => def.id === 'lantern_old').sort((a, b) => b.y - a.y);
  const [[far, middle], near] = [lamps, lamps.at(-1)];
  if (!far || !middle || !near || lamps.length < 3) return;
  const beside = (lamp: Point, dx: number, dy: number): Point => ({ x: lamp.x + dx, y: lamp.y + dy });
  stage.cut(season, 18.6, beside(far, -14, -34));

  const postman = stage.person(ROWS.postman, beside(far, -21, 5), 2);
  const bird = stage.friend(CADOIZO, beside(far, 34, 12), far);
  const child = stage.person(ROWS.neighbour, beside(middle, -21, 5), 2);
  const own = crew.map(([id, isShiny], i) => stage.friend(id, beside(i === 2 ? far : middle, [38, -56, -62][i]!, [14, 22, 26][i]!), i === 2 ? far : middle, isShiny));
  const [party] = parties;
  const people = party ? party.rows.map((row, i) => stage.person(row, beside(near, i ? 26 : -21, i ? 12 : 5), i ? 6 : 2)) : [];
  const pet = party && stage.friend(party.pet[0], beside(near, -58, 20), near, party.pet[1]);
  const teams = [{ lamp: far, people: [postman], friends: [bird, ...own.slice(2)] }, { lamp: middle, people: [child], friends: own.slice(0, 2) }, { lamp: near, people, friends: pet ? [pet] : [] }];
  // Chacun est déjà au travail, et l'herbe du chemin tombe devant nous.
  const going = teams.map(({ people: hands }) => {
    let isWorking = true;
    for (const person of hands) {
      const side = person.direction8 === 6 ? -1 : 1;
      stage.aside(pound(stage, person, stage.prop('hammer', person, { z: 12 }), side, () => isWorking));
    }
    return () => (isWorking = false);
  });
  // D'abord les touffes qui les cachent.
  const isInTheWay = (tuft: Point): boolean => teams.some(({ people: hands, friends }) => [...hands, ...friends].some((who) => tuft.y >= who.y && tuft.y < who.y + 34 && Math.abs(tuft.x - who.x) < 22));
  const weeds = changesOf(world.decor, next)
    .filter(({ def }) => def.id === 'tall_grass')
    .sort((a, b) => Number(isInTheWay(b)) - Number(isInTheWay(a)) || b.y - a.y);
  stage.aside(mow(stage, weeds, 11));
  stage.aside(stage.time(21, 13));
  yield* stage.curtain(false, 0.9);
  for (const [i, { lamp, people: hands, friends }] of teams.entries()) {
    yield* stage.wait(i === 0 ? 1.5 : 0.9);
    // Les ronces d'à côté s'en vont dans le même nuage.
    const thorns = world.decor.filter((decor) => decor.def.id === 'brambles' && distance(decor, lamp) < 260 && !next.some((other) => nameOf(other) === nameOf(decor)));
    yield* veil(stage, [{ ...beside(lamp, 4, 4), width: 66, height: 76 }, ...thorns.map(({ x, y }) => ({ x, y: y + 2, width: 76, height: 40 }))], 0.6);
    world.decor = renewed(world.decor, next, (place) => distance(place, lamp) < 10 || thorns.some(({ x, y }) => x === place.x && y === place.y));
    going[i]!();
    world.playSound('evolve', 1.1 + i * 0.12, 0.6);
    yield* stage.wait(0.8);
    for (const person of hands) {
      stage.aside(stage.turn(person, 0, 0.2));
      world.emoteAt(person, HEAD, 'music');
    }
    for (const friend of friends) friend.hop(130);
    if (i === teams.length - 1) break;
    yield* stage.wait(0.5);
    if (i === 0) {
      yield* stage.pan(beside(middle, 0, -26), 3);
      continue;
    }
    // En remontant, celles que l'on croise se rallument aussi.
    for (const lit of lamps.slice(2, -1))
      stage.aside(
        (function* (): Action {
          yield* stage.wait(0.5);
          yield* veil(stage, [{ ...beside(lit, 4, 4), width: 66, height: 76 }], 0.6);
          world.decor = renewed(world.decor, next, (place) => distance(place, lit) < 10);
          world.playSound('evolve', 1.18, 0.4);
        })(),
      );
    yield* stage.pan({ x: near.x - 48, y: near.y - 26 }, 3);
  }
  world.decor = next;
  // Les autres remontent le chemin éclairé pour voir l'auberge ; le facteur, parti de plus loin, l'a déjà presque fini.
  Object.assign(postman, beside(middle, 40, 40));
  yield* stage.together(
    stage.walk(child, 88, [beside(near, 40, 62), beside(near, -34, 42)], true),
    stage.walk(postman, 120, [beside(near, 60, 74), beside(near, -72, 48)], true),
    ...own.slice(0, 2).map((friend, i) => stage.walk(friend, 92, [beside(near, 52, 72), beside(near, i ? -110 : 6, 62)], true)),
  );
  for (const person of [child, postman]) person.direction8 = 0;
  yield* celebrate(stage, [child, postman, ...people], [...own.slice(0, 2), ...(pet ? [pet] : [])]);
}

/** Deux maisons sont fermées depuis longtemps : on décloue les volets, des gens s'y installent, et les cheminées fument de nouveau. */
function* wakeTheHamlet({ stage, season, next, crew, parties }: Site): Action {
  const { world } = stage;
  const [thatch, tower] = ['hamlet_thatch_old', 'hamlet_tower_old'].map((id) => world.decor.find(({ def }) => def.id === id));
  const [stall, house] = ['market_stall', 'hamlet_child'].map((id) => next.find(({ def }) => def.id === id));
  if (!thatch || !tower || !stall || !house) return;
  const from = ({ x, y }: Point, dx: number, dy: number): Point => ({ x: x + dx, y: y + dy });
  stage.cut(season, 9.5, from(thatch, -20, -34));

  // Devant la chaumière : qui va y vivre, sa valise à ses pieds, et des gens venus aider.
  const [first, second] = parties;
  const launderer = stage.person(ROWS.launderer, from(thatch, 40, 22), 5);
  stage.prop('guest_bag', from(thatch, 57, 25));
  const helpers = first ? first.rows.map((row, i) => stage.person(row, from(thatch, i ? -8 : -50, i ? 14 : 12), i ? 5 : 1)) : [];
  const own = crew.map(([id, isShiny], i) => stage.friend(id, from(thatch, [-28, 14, -84][i]!, [38, 44, 30][i]!), thatch, isShiny));
  const pet = first && stage.friend(first.pet[0], from(thatch, 80, 40), thatch, first.pet[1]);
  const merchant = stage.person(ROWS.merchant, from(stall, -62, 12), 2);
  const cat = stage.friend(MIAOUSS, from(stall, -84, 20), stall);
  const gardener = stage.person(ROWS.gardener, from(tower, -40, 16), 1);
  stage.prop('guest_bag', from(tower, -56, 20));
  const others = second ? second.rows.map((row, i) => stage.person(row, from(tower, i ? 62 : 22, i ? 16 : 14), 7)) : [];
  const postman = stage.person(ROWS.postman, from(tower, -14, 26), 3);
  const bird = stage.friend(CADOIZO, from(tower, -84, 34), tower);
  const mate = second && stage.friend(second.pet[0], from(tower, 92, 32), tower, second.pet[1]);
  let isWorking = true;
  for (const person of helpers) stage.aside(pound(stage, person, stage.prop('hammer', person, { z: 12 }), sideOf(person, from(thatch, -30, 0)), () => isWorking));
  let isBusy = true;
  for (const person of [...others, postman]) stage.aside(pound(stage, person, stage.prop('hammer', person, { z: 12 }), sideOf(person, from(tower, 8, 0)), () => isBusy));
  yield* stage.curtain(false, 0.9);
  stage.aside(stage.frolic(own, () => isWorking));
  yield* stage.wait(2.1);
  yield* reopen(stage, thatch, next);
  isWorking = false;
  stage.aside(stage.turn(launderer, 0, 0.3));
  yield* stage.wait(0.5);
  world.emoteAt(launderer, HEAD, 'heart', 3);
  stage.aside(stage.jump(launderer, 2));
  for (const friend of [...own, ...(pet ? [pet] : [])]) friend.hop(120);
  yield* stage.wait(1.3);

  // À côté, un marchand déballe son étal.
  stage.aside(stage.pan(from(stall, -10, -30), 1.7));
  yield* stage.wait(1.5);
  yield* veil(stage, [{ ...from(stall, 0, 4), width: 112, height: 108 }], 0.65);
  const open = world.decorDef('market_stall_open');
  const shown = next.map((decor) => (decor === stall && open ? { ...decor, def: open } : decor));
  world.decor = renewed(world.decor, shown, (place) => distance(place, stall) < 46);
  world.playSound('evolve', 1.1, 0.5);
  yield* stage.wait(0.9);
  world.emoteAt(merchant, HEAD, 'music');
  yield* stage.turn(merchant, 0, 0.3);
  cat.hop(140);
  world.emote(cat, 'heart', 2);
  yield* stage.wait(0.9);

  // L'enfant d'à côté a enfin des voisins : il court voir qui s'installe au bout de la route.
  const door = from(house, -30, 0);
  const child = stage.person(ROWS.neighbour, from(door, 0, -4), 0);
  yield* stage.together(
    stage.pan(from(tower, 22, -36), 3.8),
    (function* (): Action {
      yield* stage.wait(1.5);
      yield* stage.walk(child, 112, [from(door, 0, 28), from(tower, 104, 44), from(tower, 34, 42)], true);
      child.direction8 = 4;
    })(),
  );
  yield* stage.wait(0.5);
  yield* reopen(stage, tower, next);
  isBusy = false;
  stage.aside(stage.turn(gardener, 0, 0.3));
  yield* stage.wait(0.5);
  world.emoteAt(gardener, HEAD, 'heart', 3);
  // Et tout autour, les arbres et le potager reprennent vie.
  stage.fade(1.8, () => (world.decor = shown));
  yield* stage.wait(1);
  const all = [child, gardener, postman, ...others];
  yield* stage.together(...all.map((person) => stage.turn(person, 0, 0.3)));
  yield* celebrate(stage, all, [bird, ...(mate ? [mate] : [])]);
}

/** Une maison sort de la poussière, comme neuve, et sa cheminée fume ; puis, tout autour, les feuilles reviennent. */
function* reopen(stage: Stage, ruin: DecorInstance, next: readonly DecorInstance[]): Action {
  const { world } = stage;
  const near = ({ x, y }: Point): boolean => Math.abs(x - ruin.x) < 70 && y > ruin.y - 150 && y < ruin.y + 12;
  const thorns = changesOf(world.decor, next).filter((decor) => decor.def.id === 'brambles' && Math.abs(decor.x - ruin.x) < 230);
  yield* veil(stage, [{ x: ruin.x, y: ruin.y + 4, width: 148, height: 148 }, ...thorns.map(({ x, y }) => ({ x, y: y + 2, width: 76, height: 40 }))], 0.8);
  world.decor = renewed(world.decor.filter((decor) => !thorns.includes(decor)), next, near);
  world.playSound('evolve', 1, 0.6);
  yield* stage.wait(0.9);
  stage.fade(1.4, () => (world.decor = renewed(world.decor, next, ({ x, y }) => y > ruin.y - 200 && Math.abs(x - ruin.x) < 270 && next.every(({ def, ...at }) => def.id !== 'market_stall' || distance(at, { x, y }) > 10))));
}

/** L'après-midi, à la mare : on tire les herbes vers la rive, on cloue des planches neuves, et l'on court au bout du ponton. */
function* rebuildDock({ stage, season, next, crew, parties }: Site): Action {
  const { world } = stage;
  const dock = world.decor.find(({ def }) => def.id === 'dock_old');
  if (!dock) return;
  /** Depuis le bord du ponton, côté herbe. */
  const spot = (dx: number, dy: number): Point => ({ x: dock.x + dx, y: dock.y - 100 + dy });
  stage.cut(season, 15, spot(0, 66));
  const people = parties.flatMap(({ rows }, k) => rows.map((row, i) => stage.person(row, spot((k ? 1 : -1) * (41 + i * 26), i * 4 - 4), k ? 7 : 1)));
  const pets = parties.map(({ pet }, k) => stage.friend(pet[0], spot(k ? 96 : -96, 12), dock, pet[1]));
  const child = stage.person(ROWS.neighbour, spot(0, -10), 0);
  const own = crew.map(([id, isShiny], i) => stage.friend(id, spot([-116, 118, -126][i]!, [34, 40, 4][i]!), dock, isShiny));
  const helpers = [...own, ...pets];
  let isWorking = true;
  for (const [i, person] of people.entries()) stage.aside(pound(stage, person, stage.prop('hammer', person, { z: 12 }), i < 2 && person.x < dock.x ? 1 : -1, () => isWorking));
  const loads = pets.map((pet) => loaded(stage, pet));
  yield* stage.curtain(false, 0.9);
  yield* stage.wait(0.6);

  // Chaque tapis d'herbe glisse vers celui qui le tire, et disparaît dans les roseaux.
  const weeds = world.decor.filter(({ def }) => def.id === 'pond_weed').sort((a, b) => distance(a, dock) - distance(b, dock));
  yield* stage.together(
    ...weeds.map(function* (weed, i): Action {
      yield* stage.wait(i * 0.28);
      const puller = helpers.length > 0 ? [...helpers].sort((a, b) => distance(a, weed) - distance(b, weed))[0]! : child;
      const raft = stage.prop('pond_weed', weed, { frame: world.variantOf(weed), depth: weed.y - 40 });
      world.decor = world.decor.filter((decor) => decor !== weed);
      const from = { x: weed.x, y: weed.y };
      const bank = weed.y > dock.y + 40 ? { x: weed.x, y: weed.y + 40 } : { x: lerp(weed.x, puller.x, 0.62), y: lerp(weed.y, puller.y + 14, 0.7) };
      if (puller !== child) (puller as Actor).hop(90);
      yield* stage.during(1, (t) => {
        Object.assign(raft, { x: lerp(from.x, bank.x, t), y: lerp(from.y, bank.y, t) });
        if (Math.random() < stage.dt * 7) world.spray({ x: raft.x, y: raft.y }, 1, DROPS, { count: 2, power: 46, spread: 18 });
      });
      stage.puff({ x: bank.x, y: bank.y + 4 }, 0.6);
      world.playSound('drop', 1.2 + Math.random() * 0.3, 0.3);
      yield* stage.wait(0.12);
      stage.drop(raft);
    }),
  );
  for (const { load, letGo } of loads) {
    letGo();
    stage.aside(hand(stage, load, { x: dock.x, y: dock.y - 40 }, 44, 8));
    yield* stage.wait(0.3);
  }
  yield* stage.wait(0.7);
  const thorns = changesOf(world.decor, next).filter(({ def }) => def.id === 'brambles');
  yield* veil(stage, [{ x: dock.x, y: dock.y + 2, width: 78, height: 112 }, ...thorns.map(({ x, y }) => ({ x, y: y + 2, width: 76, height: 40 }))], 0.7);
  const grass = changesOf(world.decor, next).filter(({ def }) => def.id === 'tall_grass');
  world.decor = next.concat(grass.filter((tuft) => world.decor.includes(tuft)));
  stage.aside(mow(stage, grass, 0.8));
  isWorking = false;
  yield* stage.wait(1.1);

  // Le plus vif file jusqu'au bout du ponton.
  const runner = helpers[0];
  if (runner) {
    runner.perch = 0;
    yield* stage.walk(runner, 120, [spot(-14, 4), spot(-6, 20), { x: dock.x - 4, y: dock.y - 26 }], true);
    stage.look(runner, { x: runner.x, y: runner.y + 60 });
    world.emote(runner, 'heart', 3);
    runner.hop(150);
  }
  yield* stage.walk(child, 70, [spot(16, 6), { x: dock.x + 15, y: dock.y - 40 }], true);
  child.direction8 = 0;
  yield* celebrate(stage, [child, ...people], helpers);
}

/** Tout le monde est là : on arrose, les feuilles et les fleurs reviennent, et la photographe garde un souvenir de ceux qui ont aidé. */
function* bringBackGarden({ stage, season, next, crew, parties }: Site): Action {
  const { world } = stage;
  const barrel = world.decor.find(({ def }) => def.id === 'planter_old');
  if (!barrel) return;
  const spot = (dx: number, dy: number): Point => ({ x: barrel.x + dx, y: barrel.y + dy });
  const view = spot(4, 8);
  stage.cut(season, 11, view);
  /** La place de chacun : c'est aussi celle de la photo. */
  const seats = [[-76, -14], [-52, -18], [-64, 24], [-40, 28], [42, 28], [66, 24]] as const;
  const people = parties.flatMap(({ rows }) => rows).map((row, i) => stage.person(row, spot(seats[i]![0], seats[i]![1]), seats[i]![0] < 0 ? 1 : 7));
  const postman = stage.person(ROWS.postman, spot(36, -6), 7);
  const child = stage.person(ROWS.neighbour, spot(2, 32), 4);
  const pets = parties.map(({ pet }, i) => stage.friend(pet[0], spot([-78, 70, 26][i]!, [54, 54, 60][i]!), barrel, pet[1]));
  const bird = stage.friend(CADOIZO, spot(98, 34), barrel);
  const own = crew.map(([id, isShiny], i) => stage.friend(id, spot([-46, -8, 52][i]!, [66, 70, 76][i]!), barrel, isShiny));
  const friends = [...pets, bird, ...own];
  let isWatering = true;
  for (const person of people.filter((_, i) => i % 2 === 1)) stage.aside(water(stage, person, sideOf(person, barrel), () => isWatering));
  let isAtIt = true;
  stage.aside(pound(stage, postman, stage.prop('hammer', postman, { z: 12 }), -1, () => isAtIt));
  yield* stage.curtain(false, 0.9);
  const grass = changesOf(world.decor, next).filter(({ def }) => def.id === 'tall_grass').sort((a, b) => distance(a, barrel) - distance(b, barrel));
  const near = grass.filter((tuft) => distance(tuft, barrel) < 330);
  stage.aside(mow(stage, near, 2));
  stage.aside(stage.frolic(friends, () => isAtIt));
  yield* stage.wait(1.9);

  // Le tonneau se redresse, les ronces s'en vont.
  const thorns = changesOf(world.decor, next).filter(({ def }) => def.id === 'brambles');
  yield* veil(stage, [{ ...spot(0, 4), width: 54, height: 46 }, ...thorns.map(({ x, y }) => ({ x, y: y + 2, width: 76, height: 40 }))], 0.6);
  world.decor = renewed(world.decor, next, (place) => distance(place, barrel) < 4 || thorns.some(({ x, y }) => x === place.x && y === place.y));
  isAtIt = false;
  world.playSound('evolve', 1, 0.6);
  yield* stage.wait(1.7);
  // Et l'arrosage fait son effet : les feuilles poussent, les fleurs s'ouvrent.
  stage.fade(2.4, () => (world.decor = next));
  for (const [i, friend] of friends.entries()) if (i % 2 === 0) world.emote(friend, 'music', 2);
  yield* stage.wait(2.2);
  isWatering = false;
  yield* stage.wait(0.5);

  // Une photo, avec tous ceux qui ont aidé.
  const reporter = stage.person(ROWS.reporter, spot(300, 128), 6);
  yield* stage.walk(reporter, 92, [spot(28, 132)], true);
  yield* stage.turn(reporter, 4, 0.2);
  const tripod = stage.prop('photo_tripod', spot(6, 134));
  stage.puff(spot(6, 136), 0.6);
  world.playSound('drop', 1.2, 0.5);
  const all = [...people, postman, child];
  yield* stage.together(...all.map((person) => stage.turn(person, 0, 0.3)));
  for (const friend of friends) stage.look(friend, { x: friend.x, y: friend.y + 60 });
  world.emoteAt(reporter, HEAD, 'music');
  yield* celebrate(stage, all, friends);
  yield* stage.wait(0.5);
  stage.drop(tripod);
  stage.dismiss(reporter);
  world.playSound('pickup', 1.8, 0.9);
  stage.theatre.flash(true);
  yield* stage.wait(2.6);
}

// ── De quoi travailler ───────────────────────────────────────────────────────

/** Il ramasse une planche, la fait sauter sur sa tête, et la porte. */
function* shoulder(stage: Stage, friend: Actor, load: Prop, delay: number, isGoing: () => boolean): Action {
  yield* stage.wait(delay);
  yield* stage.walk(friend, 80, [{ x: load.x, y: load.y + 9 }], true);
  const { x, y, angle } = load;
  friend.hop(80);
  yield* stage.during(0.3, (t) => Object.assign(load, { x: lerp(x, friend.x, t), y: lerp(y, friend.y + 0.5, t), z: lerp(0, stage.world.headHeight(friend) - 3, t) + 30 * t * (1 - t), angle: angle * (1 - t) }));
  stage.aside(stage.carry(friend, load, isGoing));
}

/** Une planche sur la tête ; `letGo` : elle est à quelqu'un d'autre. */
function loaded(stage: Stage, friend: Actor): { load: Prop; letGo: () => void } {
  const load = stage.prop('plank', friend);
  let isHeld = true;
  stage.aside(stage.carry(friend, load, () => isHeld));
  return { load, letGo: () => (isHeld = false) };
}

/** Un marteau à la main. */
function inHand(stage: Stage, person: Walker, side: number): { tool: Prop; letGo: () => void } {
  const tool = stage.prop('hammer', person, { z: 12 });
  let isHeld = true;
  stage.aside(stage.hold(person, tool, 12, () => isHeld, side));
  return { tool, letGo: () => (isHeld = false) };
}

/** L'arrosage fini, l'arrosoir est posé dans l'herbe. */
function* water(stage: Stage, person: Walker, side: number, isGoing: () => boolean): Action {
  const can = yield* stage.water(person, side, isGoing);
  const { z, angle } = can;
  yield* stage.during(0.3, (t) => Object.assign(can, { z: z * (1 - t * t), angle: angle * (1 - t) }));
  stage.world.playSound('drop', 1.5, 0.3);
}

/** Ce qui n'est pas pareil avant et après. */
function changesOf(before: readonly DecorInstance[], after: readonly DecorInstance[]): DecorInstance[] {
  const known = new Set(after.map(nameOf));
  return before.filter((decor) => !known.has(nameOf(decor)));
}

/** Le même décor, remis à neuf ici seulement. */
function renewed(before: readonly DecorInstance[], after: readonly DecorInstance[], isHere: (place: Point) => boolean): DecorInstance[] {
  const old = new Set(before.map(nameOf));
  const known = new Set(after.map(nameOf));
  return [...before.filter((decor) => known.has(nameOf(decor)) || !isHere(decor)), ...after.filter((decor) => !old.has(nameOf(decor)) && isHere(decor))];
}

/** De la poussière partout où quelque chose va changer, du milieu vers les bords ; rend la main quand on ne voit plus rien. */
function* veil(stage: Stage, screens: readonly Screen[], seconds: number): Action {
  for (const { x, y, width, height } of screens)
    for (let up = -6, row = 0; up <= height - 14; up += 20, row++)
      for (let dx = (row % 2) * 14 - width / 2 + 10; dx <= width / 2 - 4; dx += 28) stage.puff({ x: x + dx + (Math.random() - 0.5) * 10, y: y + 1, z: up + (Math.random() - 0.5) * 8 }, 1.3 + Math.random() * 0.4, Math.min(0.3, Math.abs(dx) / 900));
  stage.world.playSound('drop', 0.5, 0.9);
  yield* stage.wait(seconds);
}

/** On saute de joie, les gens comme les Pokémon. */
function* celebrate(stage: Stage, people: readonly Walker[], friends: readonly Actor[]): Action {
  yield* stage.together(
    rejoice(stage, friends),
    ...people.map(function* (person, i): Action {
      yield* stage.wait(0.1 + i * 0.09);
      if (i % 2 === 0) stage.world.emoteAt(person, HEAD, i % 4 === 0 ? 'heart' : 'music');
      yield* stage.jump(person, 2);
    }),
  );
}
