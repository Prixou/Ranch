import { clamp, distance, lerp } from '../core/math';
import type { GardenRecord } from '../core/types';
import type { Game } from '../game';
import type { Actor } from '../world/actor';
import type { Prop } from '../world/partings';
import type { DecorInstance } from '../world/things';
import { at, type Action } from './acting';
import { atFeet, crewOf, hand, LAID, mow, nameOf, paint, rejoice, sideOf, swing } from './crafts';
import type { Role, Scene } from './scene';
import type { Stage } from './stage';

/** Au pied de l'auberge, et là où l'on regarde pendant les travaux. */
const INN = at(9.3, 9.6);
const VIEW = at(9.4, 8.5);
/** Où chacun travaille, devant l'auberge : personne ne cache personne. */
const SPOTS = [[8.1, 11.15], [10.6, 11.15], [6.8, 10.65], [11.6, 10.6], [9.35, 11.7]].map(([x, y]) => at(x!, y!));
/** Ils arrivent par le chemin, à la file. */
const LINE = 11.7;
/** La taille du bâtiment, en pixels : le nuage de poussière doit tout couvrir. */
const HOUSE = { width: 200, height: 214 };
/** La bâche, sur l'image du bâtiment : son milieu et son bas. */
const TARP = { x: -52, up: 108 };
/** Sur le toit, à côté de la bâche. */
const ROOF = { x: INN.x - 78, y: INN.y + 3, up: 118 };

/** Ce que montre chaque étape : on rebouche, on refait le toit, on repeint et on fête ça. */
const STEPS = [
  { label: 'Vos animaux commencent à réparer l’auberge', play: patchUp },
  { label: 'Vos animaux refont le toit de l’auberge', play: raiseRoof },
  { label: 'L’auberge est réparée : la fête commence', play: celebrate },
] as const;

/** Une étape des travaux, jouée par les animaux du joueur, dans son propre ranch et à sa saison. */
export function worksScene(game: Game, step: number): Scene {
  const { label, play } = STEPS[step]!;
  const cast = crewOf(game, SPOTS.length);
  const season = game.world.sky.season?.id ?? 'spring';
  const after = game.ranchAt(step + 1);
  return {
    label,
    cast,
    ranch: game.ranchAt(step),
    garden: clearYard(game.world.garden.snapshot()),
    *play(stage) {
      stage.cut(season, 10, VIEW);
      yield* play(stage, cast, stage.furnish(after));
      yield* stage.wait(1.1);
      yield* stage.curtain(true, 0.9);
    },
  };
}

/** Les décorations posées juste devant l'auberge cacheraient tout. */
const clearYard = (garden: GardenRecord): GardenRecord => ({ ...garden, decor: garden.decor.filter(({ x, y }) => !(Math.abs(x - INN.x) < 190 && y > INN.y - 60 && y < INN.y + 160)) });

// ── Les trois étapes ─────────────────────────────────────────────────────────

/** Un matin, à la file, des planches sur la tête ; quelques coups de marteau, beaucoup de poussière, et la porte s'ouvre à nouveau. */
function* patchUp(stage: Stage, cast: readonly Role[], next: DecorInstance[]): Action {
  const crew = cast.map(([id, isChroma], i) => stage.friend(id, at(14.6 + i * 1.5, LINE), INN, isChroma));
  let isCarrying = true;
  // Un sur deux porte aussi une planche, son marteau posé dessus.
  const planks = crew.filter((_, i) => i % 2 === 0).map((friend) => {
    const plank = stage.prop('plank', friend);
    stage.aside(stage.carry(friend, plank, () => isCarrying));
    return plank;
  });
  const tools = crew.map((friend, i) => {
    const isOnTop = i % 2 === 0;
    const tool = stage.prop('hammer', friend, { angle: isOnTop ? LAID : 0 });
    stage.aside(stage.carry(friend, tool, () => isCarrying, isOnTop ? 6 : 0));
    return tool;
  });
  stage.aside(stage.curtain(false, 0.9));
  yield* stage.together(
    ...crew.map(function* (friend, i) {
      yield* stage.walk(friend, 104, [{ x: SPOTS[i]!.x + 20, y: at(0, LINE).y }, SPOTS[i]!], true);
      stage.look(friend, INN);
    }),
  );
  isCarrying = false;
  // Les planches filent vers le mur ; les marteaux, eux, vont servir.
  for (const [i, plank] of planks.entries()) stage.aside(hand(stage, plank, { x: INN.x + (i - (planks.length - 1) / 2) * 52, y: INN.y - 4 }, 60));
  yield* build(stage, crew, tools, next, 2.6, () => null);
  yield* rejoice(stage, crew);
}

/** En fin de journée, un petit sur le toit et les autres en bas ; la bâche s'envole, puis les fenêtres s'allument. */
function* raiseRoof(stage: Stage, cast: readonly Role[], next: DecorInstance[]): Action {
  const { world } = stage;
  stage.hour = 17.2;
  const crew = place(stage, cast);
  // Le plus petit grimpe : il pèse moins lourd.
  const climber = [...crew].sort((a, b) => world.headHeight(a) - world.headHeight(b))[0];
  const spot = climber && { x: climber.x, y: climber.y };
  if (climber) Object.assign(climber, { x: ROOF.x, y: ROOF.y, z: ROOF.up, perch: ROOF.up });
  const ground = crew.filter((friend) => friend !== climber);
  let isWorking = true;
  if (climber) stage.aside(swing(stage, climber, stage.prop('hammer', climber, { z: ROOF.up }), 1, () => isWorking));
  // Chacun a son marteau à ses pieds, et trois d'entre eux une planche sur la tête.
  const tools = ground.map((friend) => stage.prop('hammer', atFeet(friend, sideOf(friend, INN)), { angle: LAID * sideOf(friend, INN) }));
  let isCarrying = true;
  const loads = ground.slice(0, 3).map((friend) => {
    const plank = stage.prop('plank', friend);
    let isHeld = true;
    stage.aside(stage.carry(friend, plank, () => isHeld && isCarrying));
    return { friend, plank, letGo: () => (isHeld = false) };
  });
  yield* stage.curtain(false, 0.9);
  // Une planche après l'autre, d'en bas jusqu'au toit.
  for (const { friend, plank, letGo } of loads) {
    letGo();
    friend.hop(120);
    world.playSound('pickup', 1.1, 0.5);
    yield* hand(stage, plank, { x: ROOF.x + 26, y: ROOF.y + 1 }, 40, ROOF.up);
    yield* stage.wait(0.1);
  }
  isCarrying = false;
  // Tout est réparé, mais la bâche cache encore le toit neuf.
  const tarp = yield* build(stage, ground, tools, next, 1.5, () => stage.prop('works_tarp', { x: INN.x + TARP.x, y: INN.y + 1, z: TARP.up }));
  isWorking = false;
  // On tire : elle glisse, et s'envole.
  if (climber) climber.hop(150);
  world.playSound('pickup', 0.7, 0.8);
  yield* stage.during(1.1, (t) => Object.assign(tarp, { x: INN.x + TARP.x - 70 * t * t, z: TARP.up + 40 * t - 130 * t * t, angle: -0.9 * t, opacity: clamp(2.4 - t * 2.4, 0, 1) }));
  stage.drop(tarp);
  if (climber && spot) {
    // Il saute du toit et rejoint les autres.
    const from = { x: climber.x, y: climber.y };
    const to = spot;
    climber.perch = null;
    climber.face(to);
    yield* stage.during(0.6, (t) => Object.assign(climber, { x: lerp(from.x, to.x, t), y: lerp(from.y, to.y, t), z: ROOF.up * (1 - t) + 40 * 4 * t * (1 - t), vz: 0 }));
    Object.assign(climber, { z: 0, vz: 0 });
    world.playSound('drop', 1.1, 0.5);
  }
  for (const friend of crew) stage.look(friend, INN);
  yield* stage.time(20.4, 3);
  yield* rejoice(stage, crew);
}

/** Le soir, un dernier coup de pinceau : puis les lampions s'allument, et tout le monde danse devant la porte. */
function* celebrate(stage: Stage, cast: readonly Role[], next: DecorInstance[]): Action {
  const { world } = stage;
  stage.hour = 18.4;
  const crew = place(stage, cast);
  let isPainting = true;
  for (const [i, friend] of crew.entries()) stage.aside(paint(stage, friend, sideOf(friend, INN), i, () => isPainting));
  yield* stage.curtain(false, 0.9);
  yield* stage.wait(1.4);
  stage.fade(2.2, () => (world.decor = next));
  yield* stage.wait(2.4);
  isPainting = false;
  for (const friend of crew) stage.look(friend, INN);
  stage.aside(stage.time(20.7, 3.4));
  yield* stage.wait(0.7);
  for (const [item, x, y] of [['lampion_red', 5.9, 11.7], ['lampion_gold', 14, 11.7], ['yard_flags', 9.35, 10.35]] as const) {
    const spot = at(x, y);
    const { width, height } = world.boundsOf(world.decorDef(item)!, spot);
    // La poussière le cache tout entier : on le découvre quand elle retombe.
    for (let up = -8, row = 0; up < height - 26; up += 18, row++)
      for (let x = (row % 2) * 13 - width / 2 + 8; x <= width / 2 - 4; x += 26) stage.puff({ x: spot.x + x + (Math.random() - 0.5) * 8, y: spot.y + 2, z: up + (Math.random() - 0.5) * 6 }, 0.65 + Math.random() * 0.15);
    yield* stage.wait(0.2);
    stage.grow(item, [spot]);
    world.playSound('pickup', 1 + x / 30, 0.6);
    yield* stage.wait(0.4);
  }
  yield* stage.wait(0.5);
  yield* rejoice(stage, crew);
  // Une ronde de petits bonds.
  let isDancing = true;
  stage.aside(stage.frolic(crew, () => isDancing));
  for (const [i, friend] of crew.entries()) if (i % 2 === 0) world.emote(friend, 'music', 2);
  yield* stage.wait(2);
  isDancing = false;
}

// ── De quoi travailler ───────────────────────────────────────────────────────

/** Chacun à sa place : les plus grands derrière, les plus petits devant. */
function place(stage: Stage, cast: readonly Role[]): Actor[] {
  const crew = cast.map(([id, isChroma]) => stage.friend(id, INN, undefined, isChroma));
  const spots = SPOTS.slice(0, crew.length).sort((a, b) => a.y - b.y);
  const byHeight = [...crew].sort((a, b) => stage.world.headHeight(b) - stage.world.headHeight(a));
  for (const [i, friend] of byHeight.entries()) {
    Object.assign(friend, spots[i]);
    stage.look(friend, INN);
  }
  return crew;
}

/** On tape de plus en plus fort, puis un nuage de poussière cache tout : quand il retombe, l'auberge a changé. */
function* build<T>(stage: Stage, crew: readonly Actor[], tools: readonly Prop[], next: DecorInstance[], seconds: number, reveal: () => T): Action<T> {
  const { world } = stage;
  let isWorking = true;
  for (const [i, friend] of crew.entries()) stage.aside(swing(stage, friend, tools[i]!, sideOf(friend, INN), () => isWorking));
  // Ce qui n'est pas à la même place avant et après.
  const [before, after] = [world.decor, next].map((list) => new Set(list.map(nameOf))) as [Set<string>, Set<string>];
  const changes = [...world.decor.filter((decor) => !after.has(nameOf(decor))), ...next.filter((decor) => !before.has(nameOf(decor)))];
  const weeds = changes.filter(({ def }) => def.id === 'tall_grass').sort((a, b) => distance(a, INN) - distance(b, INN));
  stage.aside(mow(stage, weeds, seconds));
  for (let left = seconds; left > 0; left -= 0.34) {
    stage.puff({ x: INN.x + (Math.random() - 0.5) * HOUSE.width * 0.8, y: INN.y + 1, z: Math.random() * 70 }, 0.6);
    yield* stage.wait(0.34);
  }
  // En quinconce, du milieu vers les bords : on ne voit plus rien du bâtiment.
  for (let up = -10, row = 0; up <= HOUSE.height; up += 23, row++)
    for (let x = -HOUSE.width / 2 + (row % 2) * 16; x <= HOUSE.width / 2; x += 32) stage.puff({ x: INN.x + x + (Math.random() - 0.5) * 16, y: INN.y + 1, z: up + (Math.random() - 0.5) * 12 }, 1.5 + Math.random() * 0.4, distance({ x, y: up }, { x: 0, y: 60 }) / 520);
  // Un petit nuage aussi pour ce qui change plus loin, hors de portée du grand.
  for (const { def, x, y } of changes) if (def.id !== 'tall_grass' && Math.abs(x - INN.x) > HOUSE.width / 2) for (const side of [-14, 14]) stage.puff({ x: x + side, y: y + 2, z: 4 }, 1.5, 0.22);
  world.playSound('drop', 0.5, 0.9);
  yield* stage.wait(0.8);
  world.decor = next;
  isWorking = false;
  const shown = reveal();
  yield* stage.wait(1);
  return shown;
}
