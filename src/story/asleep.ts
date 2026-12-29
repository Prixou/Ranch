import type { Point } from '../core/types';
import type { DecorInstance } from '../world/things';
import { at, type Action } from './acting';
import type { Stage } from './stage';

/** Ce que l'on regarde : le portail et sa lanterne, la route devant le hameau, la mare, puis l'auberge. */
const GATE = at(18.4, 21.6);
const HAMLET = at(27.6, 34.6);
const POND = at(29.3, 9.2);
const INN = at(9.8, 9);
/** Au pied de l'auberge, et la taille de ce que le nuage de poussière doit cacher. */
const FOOT: Point = at(9.3, 9.6);
const ROOF = { width: 190, from: 70, to: 200 };
/** Les coins des alentours, dans l'ordre où l'on viendra les réparer. */
const [ROAD, FENCE, PATH, NEIGHBOURS, WATER, GARDEN] = [0, 1, 2, 3, 4, 5] as const;
/** Là où l'arbre tombera. */
const FALL = { x: 28.2, y: 36.4, width: 5 } as const;
/** Une saison s'efface sur la suivante en autant de secondes, et l'on a le temps de la regarder. */
const FADE = 1.5;
const LINGER = 2.5;

/** Des années sans personne : l'herbe gagne, la lanterne s'éteint, la clôture casse, le hameau se vide, un arbre barre la route, la mare se couvre, et une nuit d'orage troue le toit. Le joueur trouvera l'auberge ainsi. */
export function* asleep(stage: Stage): Action {
  yield* atTheGate(stage);
  yield* onTheRoad(stage);
  yield* atThePond(stage);
  yield* atTheInn(stage);
}

/** Le temps passe d'un coup : une autre saison, une autre heure, et ce que l'on a perdu entre-temps. */
function* pass(stage: Stage, season: string, hour: number, decor: DecorInstance[], weather = 'clear'): Action {
  stage.season(season, weather, FADE);
  stage.hour = hour;
  stage.world.decor = decor;
  yield* stage.wait(LINGER);
}

/** Le vent referme le portail resté ouvert ; la lanterne grésille, et s'éteint. */
function* atTheGate(stage: Stage): Action {
  const { world } = stage;
  stage.cut('autumn', 20, GATE);
  const weeds = world.decor.filter(({ def }) => def.id === 'tall_grass');
  yield* stage.wait(0.6);
  yield* stage.curtain(false, 2);
  yield* stage.wait(1);
  stage.gate(false);
  yield* stage.wait(1.3);
  for (const [isLit, seconds] of [[false, 0.09], [true, 0.4], [false, 0.12], [true, 0.16], [false, 1.5]] as const) {
    light(stage, isLit);
    if (!isLit) world.playSound('drop', 2.4, 0.16);
    yield* stage.wait(seconds);
  }
  yield* pass(stage, 'winter', 15, [...stage.forsake([GARDEN]), ...weeds].map(unlit), 'snow');
  yield* pass(stage, 'spring', 10, [...stage.forsake([GARDEN, PATH]), ...weeds]);
  yield* pass(stage, 'autumn', 17.6, stage.forsake([GARDEN, PATH, FENCE]), 'rain');
  yield* stage.curtain(true, 1.4);
}

/** Devant le ranch, la dernière cheminée s'éteint et les volets se ferment. L'arbre tombe une nuit de tempête : par ici, plus personne ne passe. */
function* onTheRoad(stage: Stage): Action {
  const { world } = stage;
  const worn = [GARDEN, PATH, FENCE] as const;
  stage.cut('winter', 16.4, HAMLET, 'snow');
  world.decor = stage.forsake(worn);
  yield* stage.curtain(false, 1.4);
  yield* stage.wait(1.6);
  stage.fade(1.2, () => stage.remove('hearth_smoke'));
  yield* stage.wait(1.6);
  yield* pass(stage, 'spring', 10, stage.forsake([...worn, NEIGHBOURS]));
  yield* pass(stage, 'autumn', 21, stage.forsake([...worn, NEIGHBOURS]), 'storm');
  yield* strike(stage);
  for (let dx = -FALL.width / 2; dx <= FALL.width / 2; dx += 0.8)
    for (let up = 0; up < 3; up++) stage.puff({ ...at(FALL.x + dx + (up % 2) * 0.4, FALL.y), z: up * 24 - 4 }, 1.4, Math.random() * 0.2);
  yield* stage.wait(0.6);
  world.decor = stage.forsake([...worn, NEIGHBOURS, ROAD]);
  yield* stage.wait(2.4);
  yield* stage.curtain(true, 1.4);
}

/** Un éclair, le tonnerre, puis un second qui tombe tout près. */
function* strike(stage: Stage): Action {
  const { world } = stage;
  world.sky.flash = 1;
  yield* stage.wait(0.35);
  world.thunder();
  yield* stage.wait(1.3);
  world.sky.flash = 1;
  world.thunder();
  world.playSound('drop', 0.4, 1);
}

/** Plus personne au bout du ponton : ses planches s'en vont, et l'on ne voit presque plus l'eau. */
function* atThePond(stage: Stage): Action {
  const worn = [GARDEN, PATH, FENCE, NEIGHBOURS, ROAD] as const;
  stage.cut('spring', 10, POND);
  stage.world.decor = stage.forsake(worn);
  yield* stage.curtain(false, 1.4);
  yield* stage.wait(1.2);
  yield* pass(stage, 'summer', 14, stage.forsake([...worn, WATER]));
  yield* pass(stage, 'autumn', 17.4, stage.forsake([...worn, WATER]));
  yield* stage.curtain(true, 1.4);
}

/** Une nuit d'orage, la foudre tombe tout près et le toit cède. La neige passe, puis un matin de printemps se lève sur ce qu'il en reste. */
function* atTheInn(stage: Stage): Action {
  const { world } = stage;
  const worn = [GARDEN, PATH, FENCE, NEIGHBOURS, ROAD, WATER] as const;
  const ruins = stage.forsake(worn, true);
  stage.cut('autumn', 21, INN, 'storm');
  world.decor = stage.forsake(worn);
  stage.swap('inn', 'inn_tired');
  yield* stage.curtain(false, 1.4);
  yield* stage.wait(1.4);
  yield* strike(stage);
  for (let up = ROOF.from, row = 0; up < ROOF.to; up += 22, row++)
    for (let dx = (row % 2) * 15 - ROOF.width / 2; dx <= ROOF.width / 2; dx += 30) stage.puff({ x: FOOT.x + dx, y: FOOT.y + 4, z: up }, 1.5, Math.random() * 0.25);
  yield* stage.wait(0.75);
  world.decor = ruins;
  yield* stage.wait(2.6);
  yield* pass(stage, 'winter', 15, ruins, 'snow');
  yield* pass(stage, 'spring', 6.2, ruins);
  yield* stage.time(9, 5);
}

/** Allume ou éteint les lanternes. */
function light({ world }: Stage, isLit: boolean): void {
  const def = world.decorDef('lantern');
  if (def) world.decor = world.decor.map((decor) => (decor.def.id === def.id ? (isLit ? { ...decor, def } : unlit(decor)) : decor));
}

const unlit = (decor: DecorInstance): DecorInstance => (decor.def.id === 'lantern' ? { ...decor, def: { ...decor.def, glow: 0, lamps: [] } } : decor);
