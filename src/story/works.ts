import { clamp, distance, lerp } from '../core/math';
import type { GardenRecord, Point } from '../core/types';
import type { Game } from '../game';
import type { Actor } from '../world/actor';
import type { DecorInstance } from '../world/things';
import { at, type Action } from './acting';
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
  { label: 'Vos Pokémon commencent à réparer l’auberge', play: patchUp },
  { label: 'Vos Pokémon refont le toit de l’auberge', play: raiseRoof },
  { label: 'L’auberge est réparée : la fête commence', play: celebrate },
] as const;

/** Une étape des travaux, jouée par les Pokémon du joueur, dans son propre ranch et à sa saison. */
export function worksScene(game: Game, step: number): Scene {
  const { label, play } = STEPS[step]!;
  const cast = crewOf(game);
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

/** Les pensionnaires d'abord, les derniers arrivés en tête, puis ceux que l'on a confiés : ils reviennent donner un coup de patte. */
function crewOf({ roster, centre }: Game): Role[] {
  return [...[...roster.in('active')].reverse(), ...roster.in('reserve'), ...[...centre.album].reverse()].slice(0, SPOTS.length).map(({ speciesId, variant }) => [speciesId, variant]);
}

/** Les décorations posées juste devant l'auberge cacheraient tout. */
const clearYard = (garden: GardenRecord): GardenRecord => ({ ...garden, decor: garden.decor.filter(({ x, y }) => !(Math.abs(x - INN.x) < 190 && y > INN.y - 60 && y < INN.y + 160)) });

// ── Les trois étapes ─────────────────────────────────────────────────────────

/** Un matin, à la file, des planches sur la tête ; quelques coups de marteau, beaucoup de poussière, et la porte s'ouvre à nouveau. */
function* patchUp(stage: Stage, cast: readonly Role[], next: DecorInstance[]): Action {
  const crew = cast.map(([id, isShiny], i) => stage.friend(id, at(14.6 + i * 1.5, LINE), INN, isShiny));
  let isCarrying = true;
  const loads = crew.map((friend, i) => {
    const load = stage.prop(i % 2 === 0 ? 'plank' : 'hammer', friend);
    stage.aside(stage.carry(friend, load, () => isCarrying));
    return load;
  });
  stage.aside(stage.curtain(false, 0.9));
  yield* stage.together(
    ...crew.map(function* (friend, i) {
      yield* stage.walk(friend, 104, [{ x: SPOTS[i]!.x + 20, y: at(0, LINE).y }, SPOTS[i]!], true);
      stage.look(friend, INN);
    }),
  );
  isCarrying = false;
  yield* stage.wait(0.1);
  // Les planches filent vers le mur ; les marteaux, eux, vont servir.
  yield* stage.together(...loads.map((load, i) => (load.def.id === 'plank' ? hand(stage, load, { x: INN.x + (i - 1) * 46, y: INN.y - 4 }, 60) : stage.wait(0))));
  for (const load of loads) stage.drop(load);
  yield* build(stage, crew, next, 2, () => null);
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
  if (climber) stage.aside(swing(stage, climber, () => isWorking, 1));
  yield* stage.curtain(false, 0.9);
  // Une planche après l'autre, d'en bas jusqu'au toit.
  for (const friend of (ground.length > 0 ? ground : crew).slice(0, 3)) {
    const load = stage.prop('plank', friend, { z: world.headHeight(friend) });
    friend.hop(120);
    world.playSound('pickup', 1.1, 0.5);
    yield* hand(stage, load, { x: ROOF.x + 26, y: ROOF.y + 1 }, 40, ROOF.up);
    stage.drop(load);
    yield* stage.wait(0.1);
  }
  // Tout est réparé, mais la bâche cache encore le toit neuf.
  const tarp = yield* build(stage, ground, next, 1.3, () => stage.prop('works_tarp', { x: INN.x + TARP.x, y: INN.y + 1, z: TARP.up }));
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
  for (const [i, friend] of crew.entries()) stage.aside(paint(stage, friend, i, () => isPainting));
  yield* stage.curtain(false, 0.9);
  yield* stage.wait(1.4);
  stage.fade(2.2, () => (world.decor = next));
  yield* stage.wait(2.4);
  isPainting = false;
  for (const friend of crew) stage.look(friend, INN);
  stage.aside(stage.time(20.7, 3.4));
  yield* stage.wait(0.7);
  for (const [item, x, y] of [['lampion_red', 5.9, 11.7], ['lampion_gold', 14, 11.7], ['yard_flags', 9.35, 10.35]] as const) {
    stage.puff({ x: at(x, y).x, y: at(x, y).y + 2 });
    yield* stage.wait(0.18);
    stage.grow(item, [at(x, y)]);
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
  const crew = cast.map(([id, isShiny]) => stage.friend(id, INN, undefined, isShiny));
  const spots = SPOTS.slice(0, crew.length).sort((a, b) => a.y - b.y);
  const byHeight = [...crew].sort((a, b) => stage.world.headHeight(b) - stage.world.headHeight(a));
  for (const [i, friend] of byHeight.entries()) {
    Object.assign(friend, spots[i]);
    stage.look(friend, INN);
  }
  return crew;
}

/** Une planche passe de main en main, en cloche. */
function* hand(stage: Stage, load: Point & { z: number; angle: number }, to: Point, height: number, up = 20): Action {
  const from = { x: load.x, y: load.y, z: load.z };
  yield* stage.during(0.5, (t) => Object.assign(load, { x: lerp(from.x, to.x, t), y: lerp(from.y, to.y, t), z: lerp(from.z, up, t) + height * 4 * t * (1 - t), angle: Math.sin(t * Math.PI) * 0.7 }));
  stage.world.playSound('drop', 1.3, 0.5);
}

/** Le marteau se lève, puis frappe. */
function* swing(stage: Stage, friend: Actor, isGoing: () => boolean, side = Math.sign(INN.x - friend.x) || 1): Action {
  const tool = stage.prop('hammer', friend);
  const pace = 0.4 + Math.random() * 0.1;
  let [beat, isDown] = [Math.random(), false];
  while (isGoing()) {
    beat = (beat + stage.dt / pace) % 1;
    const lift = beat < 0.66 ? beat / 0.66 : 1 - (beat - 0.66) / 0.34;
    Object.assign(tool, { x: friend.x + side * 10, y: friend.y + 2, z: friend.z + stage.world.headHeight(friend) * 0.25 + lift * 6, angle: side * (0.9 - lift * 1.6) });
    if (beat > 0.95 !== isDown) {
      isDown = !isDown;
      if (isDown) {
        friend.jolt(3);
        stage.world.playSound('drop', 1.9 + Math.random() * 0.3, 0.28);
      }
    }
    yield;
  }
  stage.drop(tool);
}

/** Le pinceau monte et descend le long du mur. */
function* paint(stage: Stage, friend: Actor, rank: number, isGoing: () => boolean): Action {
  const brush = stage.prop('paintbrush', friend);
  const side = Math.sign(INN.x - friend.x) || 1;
  for (let time = rank * 0.3; isGoing(); time += stage.dt) {
    const stroke = Math.sin(time * 7);
    Object.assign(brush, { x: friend.x + side * 10, y: friend.y - 2, z: friend.z + stage.world.headHeight(friend) * 0.4 + stroke * 5, angle: side * (0.5 + stroke * 0.25) });
    if (stroke > 0.99) friend.jolt(2);
    yield;
  }
  stage.drop(brush);
}

/** On tape de plus en plus fort, puis un nuage de poussière cache tout : quand il retombe, l'auberge a changé. */
function* build<T>(stage: Stage, crew: readonly Actor[], next: DecorInstance[], seconds: number, reveal: () => T): Action<T> {
  const { world } = stage;
  let isWorking = true;
  for (const friend of crew) stage.aside(swing(stage, friend, () => isWorking));
  for (let left = seconds; left > 0; left -= 0.34) {
    stage.puff({ x: INN.x + (Math.random() - 0.5) * HOUSE.width * 0.8, y: INN.y + 1, z: Math.random() * 70 }, 0.6);
    yield* stage.wait(0.34);
  }
  // En quinconce, du milieu vers les bords : on ne voit plus rien du bâtiment.
  for (let up = -10, row = 0; up <= HOUSE.height; up += 23, row++)
    for (let x = -HOUSE.width / 2 + (row % 2) * 16; x <= HOUSE.width / 2; x += 32) stage.puff({ x: INN.x + x + (Math.random() - 0.5) * 16, y: INN.y + 1, z: up + (Math.random() - 0.5) * 12 }, 1.5 + Math.random() * 0.4, distance({ x, y: up }, { x: 0, y: 60 }) / 520);
  world.playSound('drop', 0.5, 0.9);
  yield* stage.wait(0.8);
  world.decor = next;
  isWorking = false;
  const shown = reveal();
  yield* stage.wait(1);
  return shown;
}

/** Tous regardent le résultat, se retournent vers nous, et sautent de joie. */
function* rejoice(stage: Stage, crew: readonly Actor[]): Action {
  const { world } = stage;
  world.playSound('evolve', 1, 0.8);
  for (const friend of crew) {
    stage.look(friend, { x: friend.x, y: friend.y + 60 });
    friend.mood = 'happy';
    friend.hop(130);
    world.emote(friend, 'heart', 2);
    yield* stage.wait(0.14);
  }
}
