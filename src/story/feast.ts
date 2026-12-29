import { widthOf } from '../ai/leisure';
import { steer, twist, TWIST } from '../assets/pmd';
import { newCreature } from '../centre/nature';
import { clamp, lerp, pick } from '../core/math';
import type { CreatureRecord, GardenRecord, Point, Rect } from '../core/types';
import type { Game } from '../game';
import { snap } from '../render/snap';
import { Actor } from '../world/actor';
import type { Prop, Walker } from '../world/partings';
import type { Action } from './acting';
import { CADOIZO, FRIENDS, ROWS } from './cast';
import { firework, type Bloom, type Color } from './fireworks';
import type { Role, Scene } from './scene';
import type { Stage } from './stage';

/** Devant l'auberge, en pixels : la grande table, le fauteuil d'honneur derrière elle, et le feu dans l'herbe. */
const TABLE = { x: 301, y: 380 };
const SEAT = { x: TABLE.x, y: 340 };
const FIRE = { x: TABLE.x, y: 520 };
const VIEW = { yard: { x: TABLE.x, y: 392 }, photo: { x: TABLE.x, y: 360 }, fire: { x: TABLE.x, y: 500 }, sky: { x: TABLE.x, y: 384 } };
const HOURS = { arrivals: 19.2, supper: 20.3, homecoming: 21, photo: 21.4, dance: 22, embers: 23.8 };
/** Ce que montre la photo de la soirée : tout ce que l'on voit aussi sur un téléphone. */
const PHOTO: Rect = { x: 184, y: 284, width: 234, height: 153 };
/** Les pieds de ceux qui sont à table, le passage derrière eux, et la hauteur de ce qui est posé sur la nappe. */
const BENCH = 357;
const AISLE = 347;
const BOARD = 20;
/** Quand papi arrive, la caméra le regarde venir d'un peu plus à droite. */
const ASIDE = 70;
/** Ceux qui apportent un plat passent par là. */
const LANE = 424;
/** Au-dessus d'une tête. */
const HEAD = 44;
/** Une ronde autour du feu, comme autrefois. */
const RING = { x: 78, y: 50 };
/** Un Pokémon plus grand que cela cacherait tout le monde. */
const LARGEST = { width: 46, height: 42 };

const at = (dx: number, y: number): Point => ({ x: TABLE.x + dx, y });
/** À table, de part et d'autre du fauteuil ; personne derrière la soupe ni derrière le gâteau. */
const DINERS = [[ROWS.marillHome + 1, -104], [ROWS.bulbizarreHome, -78], [ROWS.lucette, -26], [ROWS.postman, 26], [ROWS.pikachuHome, 78], [ROWS.roucoolHome, 104]] as const;
/** Les plus jeunes, devant, et la place de la photographe à côté d'eux. */
const YOUNG = [[ROWS.bulbizarreHome + 1, -97], [ROWS.neighbour, -66], [ROWS.marillHome, -34], [ROWS.pikachuHome + 1, 34], [ROWS.roucoolHome + 1, 66]] as const;
const KIDS = 402;
const LAST = at(98, KIDS);
/** Les amis de papi sur la photo, et près du feu avant qu'il n'arrive. */
const TROUPE = ['marill', 'pikachu', 'bulbizarre', 'roucool'] as const;
const POSES = [-44, -15, 15, 44].map((dx) => at(dx, 418));
const HEARTH = [[-58, 494], [58, 494], [-76, 466], [76, 466]].map(([dx, y]) => at(dx!, y!));
/** Ceux du joueur, tout devant, à cet écart ; on en prépare davantage, au cas où il y aurait des géants. */
const CREW = { most: 5, choice: 12, gap: 48, y: 435 };
const frontOf = (crew: readonly unknown[]): Point[] => crew.map((_, i) => at((i - (crew.length - 1) / 2) * CREW.gap, CREW.y));
/** Les plats, sur la table : leur dessin, et leur place. La tarte est juste devant papi. Puis ce qu'il en reste. */
const DISHES = [[0, -52], [1, 0], [3, 52]] as const;
const LEFTOVERS = [[4, -52], [5, 0], [6, 52]] as const;

interface Evening {
  stage: Stage;
  season: string;
  gate: Point;
  crew: readonly Role[];
  /** Le Pokémon de l'enfant d'à côté, s'il en a un. */
  pet: Role | null;
}

/** Une soirée avec tout le monde. La première scène finit sur une photo, donnée à `keep` dès le début : on peut passer sans la perdre. */
export const feastScenes = (game: Game, keep?: (photo: string) => void): (() => Scene)[] => [
  () =>
    sceneOf(game, 'Tout le monde est invité à l’auberge, et une place reste vide', function* (evening) {
      if (keep) yield* print(evening, keep);
      yield* arrivals(evening);
      yield* supper(evening);
      yield* homecoming(evening);
      yield* together(evening);
    }),
  () =>
    sceneOf(game, 'Une ronde autour du feu, un feu d’artifice, puis la nuit', function* (evening) {
      yield* dance(evening);
      yield* embers(evening);
    }),
];

function sceneOf(game: Game, label: string, play: (evening: Evening) => Action): Scene {
  const season = game.world.sky.season?.id ?? 'spring';
  const child = game.centre.album.find(({ who }) => who === 'neighbour');
  const pet: Role | null = child ? [child.speciesId, child.variant] : null;
  const candidates = candidatesOf(game, pet);
  return {
    label,
    cast: [...Object.values(FRIENDS), CADOIZO].map((id): Role => [id, false]).concat(candidates, pet ? [pet] : []),
    ranch: game.ownRanch,
    garden: clearYard(game.world.garden.snapshot(), game.world.partings.gate),
    *play(stage) {
      // Leur taille ne se connaît qu'une fois leurs images là.
      const crew = candidates.filter((role) => isSmall(game, role)).slice(0, CREW.most);
      yield* play({ stage, season, crew, pet, gate: dress(stage) });
    },
  };
}

/** Les Pokémon du joueur, les plus heureux d'abord, puis ceux qu'il a confiés ; un deuxième Évoli ou un deuxième Pikachu se confondrait avec ceux de papi. */
function candidatesOf({ roster, centre, world, content }: Game, pet: Role | null): Role[] {
  const known: readonly string[] = [...Object.values(FRIENDS), CADOIZO, ...(pet ? [pet[0]] : [])];
  const own = [...roster.in('active'), ...roster.in('reserve')].sort((a, b) => b.friendship + b.happiness - a.friendship - a.happiness);
  const party: Pick<CreatureRecord, 'speciesId' | 'variant'>[] = own.length > 0 ? own : [...centre.album].reverse();
  return party
    .filter(({ speciesId }, i) => !known.includes(speciesId) && content.species.has(speciesId) && !world.marine.has(speciesId) && party.findIndex((other) => other.speciesId === speciesId) === i)
    .slice(0, CREW.choice)
    .map(({ speciesId, variant }) => [speciesId, variant]);
}

/** Un géant cacherait tout le monde. */
function isSmall({ world, content }: Game, [id, variant]: Role): boolean {
  const species = content.species.get(id);
  if (!species) return false;
  const actor = new Actor(newCreature({ uid: id, speciesId: id, nickname: '', variant }), species);
  return !world.poseOf(actor).sheet.isMissing && widthOf(world, actor) <= LARGEST.width && world.headHeight(actor) <= LARGEST.height;
}

/** Ce que le joueur a posé là où tout se passe cacherait la fête. */
const clearYard = (garden: GardenRecord, gate: Point | null | undefined): GardenRecord => ({
  ...garden,
  decor: garden.decor.filter(({ x, y }) => !(Math.abs(x - TABLE.x) < 230 && y > 270 && y < 660) && !(gate && Math.abs(x - gate.x) < 130 && Math.abs(y - gate.y + 60) < 220)),
});

/** Dresse la table, allume les lampions et ouvre le portail ; rend sa place. */
function dress(stage: Stage): Point {
  const { world } = stage;
  // Ce soir, ce sont les lampions qui éclairent ; et l'on a coupé l'herbe là où l'on danse.
  world.decor = world.decor.filter(({ def, x, y }) => def.id !== 'lantern' && !(['decor_flower', 'tall_grass'].includes(def.id) && Math.abs(x - TABLE.x) < 150 && y > 320 && y < 650));
  stage.swap('gate', 'gate_open');
  const gate = world.decor.find(({ def }) => def.id === 'gate_open') ?? { x: 580, y: 746 };
  stage.grow('feast_table', [TABLE]);
  stage.grow('feast_seat', [SEAT]);
  stage.grow('campfire', [FIRE]);
  stage.grow('yard_flags', [at(0, 331)]);
  stage.grow('lampion_red', [at(-184, 372), at(136, 476), { x: gate.x - 64, y: gate.y - 92 }]);
  stage.grow('lampion_gold', [at(156, 372), at(-164, 476), { x: gate.x + 66, y: gate.y - 92 }]);
  return { x: gate.x, y: gate.y };
}

// ── La photo ─────────────────────────────────────────────────────────────────

/** Tout le monde à sa place, dans le noir : la photo est prise avant même que la soirée commence. */
function* print({ stage, season, crew }: Evening, keep: (photo: string) => void): Action {
  stage.cut(season, HOURS.photo, VIEW.photo);
  company({ stage, crew });
  const { papi } = FAMILY;
  stage.person(ROWS.retired, papi);
  stage.person(ROWS.reporter, LAST);
  const evoli = facing(stage, [FRIENDS.evoli, false], FAMILY.evoli);
  Object.assign(evoli, { z: BOARD, perch: BOARD });
  for (const [i, name] of TROUPE.entries()) facing(stage, [FRIENDS[name], false], POSES[i]!);
  serve(stage, DISHES);
  yield* stage.wait(0.1);
  keep(snap(stage.renderer, PHOTO, 1).toDataURL('image/webp', 1));
}

/** Papi à sa place, et Évoli devant lui. */
const FAMILY = { papi: { x: SEAT.x, y: BENCH }, evoli: { x: TABLE.x + 7, y: TABLE.y + 0.8 } };

const facing = (stage: Stage, [id, isShiny]: Role, spot: Point): Actor => stage.friend(id, spot, { x: spot.x, y: spot.y + 60 }, isShiny);

interface Company {
  diners: Walker[];
  children: Walker[];
  people: Walker[];
  bird: Actor;
  crew: Actor[];
}

/** Ceux qui sont déjà là : à table, les enfants devant, et tout devant les Pokémon du joueur. */
function company({ stage, crew }: Pick<Evening, 'stage' | 'crew'>): Company {
  const diners = DINERS.map(([row, dx]) => stage.person(row, at(dx, BENCH)));
  const children = YOUNG.map(([row, dx]) => stage.person(row, at(dx, KIDS)));
  const bird = facing(stage, [CADOIZO, false], at(-80, 419));
  const front = frontOf(crew);
  return { diners, children, people: [...diners, ...children], bird, crew: crew.map((role, i) => facing(stage, role, front[i]!)) };
}

/** Des plats sur la table. */
const serve = (stage: Stage, dishes: readonly (readonly [frame: number, dx: number])[]): Prop[] => dishes.map(([frame, dx]) => stage.prop('feast_dish', { ...at(dx, TABLE.y + 0.5), z: BOARD }, { frame }));

// ── Chacun a quelque chose à faire ───────────────────────────────────────────

/** On bavarde, à droite et à gauche ; dès qu'il y a quelque chose à voir (`focus`), on ne le quitte plus des yeux. */
function* mingle(stage: Stage, person: Walker, focus: () => Point | null, isGoing: () => boolean): Action {
  for (let rest = Math.random() * 1.6; isGoing(); rest -= stage.dt) {
    const point = focus();
    if (point) {
      const next = twist(person.direction8, steer(person.direction8, point.x - person.x, point.y - person.y));
      if (rest > TWIST) rest = Math.random() * 0.25;
      if (rest <= 0 && !person.isWalking && next !== person.direction8) {
        person.direction8 = next;
        rest = TWIST;
      }
    } else if (rest <= 0 && !person.isWalking) {
      yield* stage.turn(person, pick([0, 0, 1, 7, 2, 6].filter((side) => side !== person.direction8))!, 0.22);
      rest = 0.9 + Math.random() * 2;
    }
    yield;
  }
}

/** De temps en temps, quelqu'un rit, chante ou saute de joie. */
function* laughter(stage: Stage, people: readonly Walker[], isGoing: () => boolean): Action {
  while (isGoing()) {
    yield* stage.wait(0.35 + Math.random() * 0.6);
    const person = pick(people)!;
    if (!isGoing() || person.isWalking || person.z) continue;
    if (Math.random() < 0.45) stage.world.emoteAt(person, HEAD, Math.random() < 0.6 ? 'music' : 'heart');
    stage.aside(stage.jump(person, 1));
  }
}

/** Tout le monde saute de joie, un par un, du plus près au plus loin. */
function* cheer(stage: Stage, people: readonly Walker[], count = 1): Action {
  yield* stage.together(
    ...people.map(function* (person, i) {
      yield* stage.wait(i * 0.07);
      if (i % 2 === 0) stage.world.emoteAt(person, HEAD, i % 4 === 0 ? 'heart' : 'music');
      yield* stage.jump(person, count);
    }),
  );
}

// ── Les scènes ───────────────────────────────────────────────────────────────

/** Au crépuscule, les invités remontent la route : le facteur, les familles des quatre amis, Lucette et la photographe. */
function* arrivals({ stage, season, gate, crew, pet }: Evening): Action {
  const { world } = stage;
  const spot = (dx: number, dy: number): Point => ({ x: gate.x + dx, y: gate.y + dy });
  stage.cut(season, HOURS.arrivals, spot(-4, -40));
  /** Une personne ou deux, et leur Pokémon derrière. */
  const groups: [rows: number[], pet: string | null][] = [
    [[ROWS.postman], CADOIZO],
    [[ROWS.marillHome, ROWS.marillHome + 1], FRIENDS.marill],
    [[ROWS.bulbizarreHome, ROWS.bulbizarreHome + 1], FRIENDS.bulbizarre],
    [[ROWS.pikachuHome, ROWS.pikachuHome + 1], FRIENDS.pikachu],
    [[ROWS.roucoolHome, ROWS.roucoolHome + 1], FRIENDS.roucool],
    [[ROWS.lucette, ROWS.reporter], null],
  ];
  const guests: Walker[] = [];
  let isOver = false;
  for (const [k, [rows, friend]] of groups.entries()) {
    const back = 6 + k * 84;
    const route = (dx: number): Point[] => [spot(dx, -6), spot(6 + dx, -44), spot(26 + dx, -112), spot(26 + dx, -330)];
    for (const [i, row] of rows.entries()) {
      const dx = rows.length === 1 ? 0 : i ? 13 : -13;
      const person = stage.person(row, spot(dx, back + i * 5), 4);
      guests.push(person);
      stage.aside(stage.walk(person, 58, route(dx), true));
    }
    if (friend) stage.aside(stage.walk(stage.friend(friend, spot(2, back + 32), gate), 58, route(2), true));
  }
  // L'enfant d'à côté les accueille, avec les Pokémon de la maison, à l'écart de la boîte aux lettres et au-dessus de la clôture.
  const child = stage.person(ROWS.neighbour, spot(66, -36), 7);
  const corners = [spot(-105, -40), spot(91, -75), spot(-102, -76)];
  const hosts = [...crew.slice(0, 3).map(([id, isShiny], i) => stage.friend(id, corners[i]!, gate, isShiny)), ...(pet ? [stage.friend(pet[0], spot(97, -40), gate, pet[1])] : [])];
  const nearest = (): Point => [...guests].sort((a, b) => Math.abs(a.y - gate.y + 24) - Math.abs(b.y - gate.y + 24))[0]!;
  stage.aside(stage.gaze(child, nearest, () => !isOver));
  stage.aside(stage.frolic(hosts, () => !isOver));
  stage.aside(stage.time(HOURS.arrivals + 0.5, 11));
  yield* stage.curtain(false, 1.4);
  for (let i = 0; i < 5; i++) {
    yield* stage.jump(child, 1);
    world.emoteAt(child, HEAD - 6, i % 2 ? 'heart' : 'music');
    for (const host of hosts) stage.look(host, nearest());
    world.emote(pick(hosts) ?? stage.friends[0]!, 'music');
    yield* stage.wait(1.2);
  }
  yield* stage.curtain(true, 1.2);
  isOver = true;
}

/** À table, les plats arrivent et l'on rit. Mais une place reste vide, et les amis de papi la regardent. */
function* supper({ stage, season, crew }: Evening): Action {
  const { world } = stage;
  stage.cut(season, HOURS.supper, VIEW.yard);
  const { people, diners, crew: own, bird } = company({ stage, crew });
  const troupe = TROUPE.map((name, i) => stage.friend(FRIENDS[name], HEARTH[i]!, FIRE));
  let focus: Point | null = null;
  let [isMerry, isHere] = [true, true];
  for (const person of people) stage.aside(mingle(stage, person, () => focus, () => isHere));
  stage.aside(laughter(stage, people, () => isMerry));
  stage.aside(stage.frolic([...troupe, bird], () => isMerry));
  // Trois Pokémon apportent les plats ; à moins de trois, ce qui manque est déjà servi.
  const porters = own.slice(0, DISHES.length);
  const front = frontOf(own);
  serve(stage, DISHES.slice(porters.length));
  const trays = porters.map((porter, i) => {
    Object.assign(porter, { x: TABLE.x + 172 + i * 46, y: LANE });
    stage.look(porter, { x: TABLE.x, y: LANE });
    const tray = stage.prop('feast_dish', porter, { frame: DISHES[i]![0] });
    let isHeld = true;
    stage.aside(stage.carry(porter, tray, () => isHeld));
    return { tray, letGo: () => (isHeld = false) };
  });
  stage.aside(stage.curtain(false, 1.4));
  yield* stage.wait(0.5);
  yield* stage.together(
    ...porters.map(function* (porter, i) {
      const [, dx] = DISHES[i]!;
      yield* stage.walk(porter, 74, [at(dx, LANE)], true);
      stage.look(porter, at(dx, TABLE.y));
      yield* stage.wait(0.15);
      const { tray, letGo } = trays[i]!;
      letGo();
      porter.hop(135);
      world.playSound('pickup', 1.1, 0.6);
      const from = { x: tray.x, y: tray.y, z: tray.z };
      yield* stage.during(0.55, (t) => Object.assign(tray, { x: lerp(from.x, TABLE.x + dx, t), y: lerp(from.y, TABLE.y + 0.5, t), z: lerp(from.z, BOARD, t) + 34 * 4 * t * (1 - t) }));
      world.playSound('drop', 1.3, 0.5);
      world.emote(porter, 'heart');
      yield* stage.walk(porter, 60, [front[i]!], true);
      stage.look(porter, FIRE);
    }),
  );
  yield* stage.wait(1.4);

  // On se tait : il manque quelqu'un.
  isMerry = false;
  focus = SEAT;
  for (const friend of [...troupe, ...own, bird]) stage.look(friend, SEAT);
  yield* stage.wait(1.3);
  world.emote(troupe[0]!, 'tear');
  const lucette = diners[2]!;
  for (lucette.dots = 0; lucette.dots < 3; lucette.dots++) yield* stage.wait(0.45);
  yield* stage.wait(0.9);
  lucette.dots = undefined;

  // Pikachu a entendu quelque chose.
  const road = { x: TABLE.x + 260, y: 470 };
  const [marill, pikachu, bulbizarre, roucool] = troupe as [Actor, Actor, Actor, Actor];
  stage.look(pikachu, road);
  pikachu.hop(150);
  world.emote(pikachu, 'surprise');
  yield* stage.wait(0.6);
  focus = road;
  for (const friend of [marill, bulbizarre, roucool, ...own, bird]) {
    stage.look(friend, road);
    if (!own.includes(friend)) world.emote(friend, 'surprise');
    friend.hop(110);
    yield* stage.wait(0.07);
  }
  yield* stage.wait(0.35);
  for (const [i, friend] of [pikachu, roucool, marill, bulbizarre].entries())
    stage.aside(
      (function* () {
        yield* stage.wait(i * 0.16);
        yield* stage.walk(friend, 150, [{ x: TABLE.x + 96, y: 482 + (i % 2) * 14 }, { x: TABLE.x + 300, y: 500 + (i % 2) * 14 }], true);
      })(),
    );
  stage.aside(cheer(stage, diners));
  yield* stage.wait(0.9);
  yield* stage.curtain(true, 0.9);
  isHere = false;
}

/** Sur la route, dans la nuit : papi et Évoli. Il s'arrête où il s'était retourné le jour du départ, il hésite… et l'on accourt. */
function* homecoming({ stage, season, gate }: Evening): Action {
  const { world } = stage;
  const spot = (dx: number, dy: number): Point => ({ x: gate.x + dx, y: gate.y + dy });
  stage.cut(season, HOURS.homecoming, spot(-4, -36));
  const papi = stage.person(ROWS.retired, spot(-7, 172), 4);
  const evoli = stage.friend(FRIENDS.evoli, { x: papi.x + 29, y: papi.y - 1 }, gate);
  let isTogether = true;
  stage.aside(stage.follow(evoli, papi, 3, 70, () => isTogether, 29));
  stage.aside(stage.curtain(false, 1.6));
  yield* stage.walk(papi, 36, [spot(-7, -29)], true);
  isTogether = false;
  yield* stage.wait(0.6);
  // Il regarde l'allée, puis les lampions. Il hésite.
  yield* stage.turn(papi, 5, 0.2);
  for (papi.dots = 0; papi.dots < 3; papi.dots++) {
    yield* stage.wait(0.55);
    world.playSound('drop', 0.6, 0.25);
  }
  stage.look(evoli, papi);
  yield* stage.wait(0.9);
  papi.dots = undefined;

  // Tous les quatre, au grand galop. Évoli file à leur rencontre, et papi passe enfin le portail.
  const places = [spot(-37, -84), spot(28, -112), spot(-14, -120), spot(48, -84)];
  const troupe = TROUPE.map((name, i) => stage.friend(FRIENDS[name], spot(10 + (i % 2) * 26, -318 - i * 34), papi));
  stage.look(evoli, spot(26, -200));
  evoli.hop(130);
  world.emote(evoli, 'surprise');
  yield* stage.turn(papi, 4, 0.12);
  yield* stage.wait(0.35);
  yield* stage.together(
    stage.walk(papi, 34, [spot(2, -76)], true),
    stage.walk(evoli, 120, [spot(28, -66)], true),
    ...troupe.map(function* (friend, i) {
      yield* stage.walk(friend, 168, [spot(24 + (i % 2 ? 8 : -8), -170), places[i]!], true);
      stage.look(friend, papi);
      friend.hop(140);
      world.emote(friend, 'heart', 2);
    }),
  );
  stage.look(evoli, papi);
  world.playSound('pet');
  world.emoteAt(papi, HEAD + 2, 'heart', 3);
  yield* stage.jump(papi, 2);
  let isGlad = true;
  stage.aside(stage.frolic([...troupe, evoli], () => isGlad));
  for (const friend of troupe) friend.mood = 'happy';
  // Il les reconnaît un par un.
  for (const i of [0, 2, 1, 3]) {
    const friend = troupe[i]!;
    yield* stage.turn(papi, steer(papi.direction8, friend.x - papi.x, friend.y - papi.y), 0.12);
    world.emote(friend, 'heart');
    yield* stage.wait(0.42);
  }
  isGlad = false;
  for (const friend of troupe) friend.mood = 'idle';

  // Et ils l'emmènent.
  isTogether = true;
  stage.aside(stage.follow(evoli, papi, 3, 80, () => isTogether, 29));
  // Dans l'ordre où ils sont, de gauche à droite : personne ne coupe la route à personne.
  for (const [k, i] of [0, 2, 1, 3].entries()) stage.aside(stage.walk(troupe[i]!, 66, [spot(14 + (k - 1.5) * 21, -156 - (k % 2) * 20), spot(30 + (k - 1.5) * 21, -380)], true));
  stage.aside(stage.pan(spot(8, -110), 3.4));
  stage.aside(stage.walk(papi, 42, [spot(10, -120), spot(24, -360)], true));
  yield* stage.wait(2);
  yield* stage.curtain(true, 1.4);
  isTogether = false;
}

/** Il traverse la cour au milieu des bravos, et prend la place qu'on lui gardait. Puis plus personne ne bouge : c'est pour la photo. */
function* together({ stage, season, crew }: Evening): Action {
  const { world } = stage;
  stage.cut(season, HOURS.photo, { x: TABLE.x + ASIDE, y: VIEW.yard.y });
  const { people, crew: own, bird } = company({ stage, crew });
  serve(stage, DISHES);
  const papi = stage.person(ROWS.retired, at(174, 402), 6);
  const evoli = stage.friend(FRIENDS.evoli, at(200, 405), TABLE);
  // Ses quatre amis lui ouvrent la route, chacun vers sa place.
  const troupe = TROUPE.map((name, i) => stage.friend(FRIENDS[name], at(72 + i * 24, POSES[i]!.y + (i % 2)), TABLE));
  const camera = stage.prop('photo_tripod', at(40, 480));
  const reporter = stage.person(ROWS.reporter, at(59, 482), 3);
  let focus: Point = papi;
  let [isMerry, isHere, isComing] = [true, true, true];
  const crowd = [...own, bird];
  for (const person of people) stage.aside(mingle(stage, person, () => focus, () => isHere));
  stage.aside(stage.gaze(reporter, () => papi, () => isMerry));
  stage.aside(laughter(stage, people, () => isMerry));
  stage.aside(stage.frolic(crowd, () => isMerry));
  stage.aside(
    (function* () {
      while (isMerry) {
        for (const friend of crowd) stage.look(friend, papi);
        yield;
      }
    })(),
  );
  // La caméra l'accompagne : il fait le tour de la table.
  stage.aside(stage.track(() => ({ x: TABLE.x + clamp(papi.x - TABLE.x - 52, 0, ASIDE), y: VIEW.yard.y }), () => isComing));
  for (const [i, friend] of troupe.entries())
    stage.aside(
      (function* () {
        yield* stage.walk(friend, 62, [POSES[i]!], true);
        stage.look(friend, papi);
        friend.hop(110);
      })(),
    );
  let isAtTable = false;
  stage.aside(
    (function* () {
      yield* stage.walk(evoli, 48, [at(126, 394)], true);
      stage.look(evoli, papi);
      yield* stage.wait(0.7);
      // Faire le tour ? Par la table, c'est plus court.
      yield* leap(stage, evoli, at(88, FAMILY.evoli.y), BOARD, 26);
      yield* stage.walk(evoli, 44, [at(24, FAMILY.evoli.y)], true);
      stage.look(evoli, papi);
      isAtTable = true;
    })(),
  );
  stage.aside(stage.curtain(false, 1.4));
  yield* stage.walk(papi, 46, [at(132, 396), at(130, AISLE), at(0, AISLE)], true);
  // Sa place. Il la regarde encore un peu.
  yield* stage.turn(papi, 4, 0.3);
  yield* stage.wait(0.8);
  yield* stage.turn(papi, 0, 0.4);
  yield* stage.walk(papi, 26, [FAMILY.papi], true);
  papi.direction8 = 0;
  isComing = false;
  stage.aside(stage.pan(VIEW.yard, 0.8));
  world.playSound('bell', 1, 0.7);
  world.emoteAt(papi, HEAD, 'heart', 3);
  yield* cheer(stage, people, 2);
  while (!isAtTable) yield;
  yield* leap(stage, evoli, FAMILY.evoli, BOARD, 30);
  splash(stage, evoli);
  yield* stage.wait(0.9);

  // La photographe règle l'appareil ; vite, à sa place !
  isMerry = false;
  focus = camera;
  for (const friend of [...troupe, ...crowd, evoli]) stage.look(friend, { x: friend.x, y: friend.y + 60 });
  yield* stage.turn(reporter, 6, 0.2);
  for (let i = 0; i < 2; i++) {
    world.playSound('drop', 1.8, 0.4);
    yield* stage.jump(reporter, 1);
    yield* stage.wait(0.2);
  }
  let isTicking = true;
  stage.aside(
    (function* () {
      for (let i = 0; isTicking; i++) {
        world.playSound('drop', 2.2, 0.22);
        yield* stage.wait(i < 4 ? 0.4 : 0.2);
      }
    })(),
  );
  yield* stage.walk(reporter, 120, [at(114, 454), at(114, 410), LAST], true);
  yield* stage.turn(reporter, 0, 0.16);
  isHere = false;
  for (const person of [...people, papi]) person.direction8 = 0;
  yield* stage.wait(0.5);
  isTicking = false;
  stage.drop(camera);
  stage.show(VIEW.photo);
  world.playSound('shutter', 1, 0.9);
  stage.theatre.flash(true);
  yield* stage.wait(3.6);
  yield* stage.curtain(true, 1.4);
}

/** D'un bond, jusque-là, à cette hauteur au-dessus du sol. */
function* leap(stage: Stage, friend: Actor, to: Point, height: number, arc: number): Action {
  const from = { x: friend.x, y: friend.y, z: friend.z };
  friend.face(to);
  stage.world.playSound('pickup', 1.3, 0.6);
  yield* stage.during(0.5, (t) => Object.assign(friend, { x: lerp(from.x, to.x, t), y: lerp(from.y, to.y, t), z: lerp(from.z, height, t) + arc * 4 * t * (1 - t), vz: 0 }));
  Object.assign(friend, { z: height, perch: height, vz: 0, vx: 0, vy: 0 });
  friend.jolt(4);
}

/** Les quatre pattes dans la tarte. */
function splash(stage: Stage, evoli: Actor): void {
  evoli.face({ x: evoli.x, y: evoli.y + 60 });
  stage.world.playSound('eat', 1, 0.7);
  stage.world.spray({ x: evoli.x - 4, y: evoli.y + 1 }, BOARD + 4, ['#dfa24c', '#f3c674', '#e3564a'], { count: 12, power: 90, spread: 12 });
  stage.world.emote(evoli, 'heart', 2);
}

/** Autour du feu, tout le monde danse, comme un soir d'été d'autrefois ; puis chacun lève la tête. */
function* dance({ stage, season, crew, pet }: Evening): Action {
  const { world } = stage;
  stage.cut(season, HOURS.dance, VIEW.fire);
  serve(stage, LEFTOVERS);
  // Les grands en demi-cercle derrière le feu, les autres sur les côtés : personne ne cache les danseurs.
  const row = [ROWS.marillHome + 1, ROWS.bulbizarreHome, ROWS.marillHome, ROWS.neighbour, ROWS.retired, ROWS.lucette, ROWS.postman, ROWS.roucoolHome, ROWS.pikachuHome];
  const behind = row.map((one, i) => stage.person(one, at((i - 4) * 26, 440 + ((i - 4) / 4) ** 2 * 34)));
  const papi = behind[4]!;
  const beside = ([[ROWS.bulbizarreHome + 1, -106, 530, 2], [ROWS.roucoolHome + 1, 106, 530, 6], [ROWS.pikachuHome + 1, 98, 584, 5], [ROWS.reporter, -100, 584, 3]] as const).map(([one, dx, y, side]) => stage.person(one, at(dx, y), side));
  const people = [...behind, ...beside];
  const dancers = [...Object.values(FRIENDS).map((id): Role => [id, false]), ...(pet ? [pet] : []), ...crew].slice(0, 9).map(([id, isShiny]) => stage.friend(id, FIRE, undefined, isShiny));
  /** Une ronde : chacun sur son rayon. */
  const ring = (turn: number): void => {
    for (const [i, friend] of dancers.entries()) {
      const angle = (i / dancers.length) * Math.PI * 2 + turn;
      const spot = { x: FIRE.x + Math.cos(angle) * RING.x, y: FIRE.y + 8 + Math.sin(angle) * RING.y };
      Object.assign(friend, { vx: (spot.x - friend.x) / Math.max(stage.dt, 0.001), vy: (spot.y - friend.y) / Math.max(stage.dt, 0.001), ...spot });
    }
  };
  const start = -Math.PI / 2;
  ring(start);
  for (const friend of dancers) {
    Object.assign(friend, { vx: 0, vy: 0 });
    stage.look(friend, FIRE);
  }
  let [isDancing, isMerry] = [true, true];
  stage.aside(laughter(stage, people.filter((one) => one !== papi), () => isMerry));
  stage.aside(laughter(stage, beside, () => isMerry));
  stage.aside(stage.frolic(dancers, () => isMerry));
  stage.aside(stage.curtain(false, 1.4));
  yield* stage.wait(1);
  yield* stage.during(8.5, (t) => {
    ring(start + t * Math.PI * 3);
    for (const friend of dancers) friend.faceMovement();
    if (isDancing && Math.random() < stage.dt * 2.6) world.emote(pick(dancers)!, 'music');
  });
  isDancing = false;
  for (const friend of dancers) {
    Object.assign(friend, { vx: 0, vy: 0 });
    stage.look(friend, papi);
    world.emote(friend, 'heart');
  }
  world.playSound('pet');
  world.emoteAt(papi, HEAD, 'heart', 3);
  yield* stage.jump(papi, 2);

  // Les lampions s'éteignent un à un. Que se passe-t-il ?
  stage.aside(stage.pan(VIEW.sky, 2.6));
  stage.aside(stage.during(1.8, (t) => (world.glimmers.hush = t)));
  for (const lamp of world.decor.filter(({ def, y }) => def.id.startsWith('lampion') && y < 500).sort((a, b) => b.y - a.y || b.x - a.x)) {
    yield* stage.wait(0.34);
    world.playSound('drop', 2, 0.2);
    world.decor = world.decor.map((decor) => (decor === lamp ? { ...decor, isDark: true } : decor));
  }
  for (const friend of dancers) world.emote(friend, 'surprise');
  yield* stage.wait(0.5);
  // Une fusée siffle : tous les regards montent au-dessus de l'auberge.
  stage.aside(rocket(stage, 0));
  yield* stage.wait(0.35);
  for (const person of people) {
    const side = person.x < TABLE.x - 60 ? 3 : person.x > TABLE.x + 60 ? 5 : 4;
    stage.aside(
      (function* () {
        yield* stage.wait(Math.random() * 0.4);
        yield* stage.turn(person, side, 0.35);
      })(),
    );
  }
  for (const friend of dancers) stage.look(friend, { x: TABLE.x, y: friend.y - 160 });
  for (let i = 1; i < ROCKETS.length; i++) {
    yield* stage.wait(ROCKETS[i]!.after);
    stage.aside(rocket(stage, i));
  }
  // La dernière est un cœur.
  yield* stage.wait(1.3);
  yield* cheer(stage, people, 2);
  yield* stage.wait(0.5);
  isMerry = false;
  yield* stage.curtain(true, 1.4);
}

/** Une à une, de chaque côté de la cour, elles s'ouvrent au-dessus de la table : `after` est l'attente depuis la précédente. */
const ROCKETS: readonly { after: number; dx: number; y: number; color: Color; bloom?: Bloom; radius?: number }[] = [
  { after: 0, dx: -58, y: 314, color: 'gold' },
  { after: 1.1, dx: 62, y: 302, color: 'sky', bloom: 'ring' },
  { after: 1.1, dx: -18, y: 296, color: 'leaf' },
  { after: 1, dx: -74, y: 322, color: 'rose', bloom: 'ring', radius: 38 },
  { after: 0.25, dx: 74, y: 318, color: 'gold', radius: 38 },
  { after: 1.6, dx: 0, y: 310, color: 'rose', bloom: 'heart', radius: 56 },
];
function rocket(stage: Stage, rank: number): Action {
  const { dx, y, color, bloom, radius } = ROCKETS[rank]!;
  return firework(stage, at(rank % 2 === 0 ? -126 : 126, 474), { ...at(dx, BENCH), z: BENCH - y }, color, bloom, radius);
}

/** Tard dans la nuit, on dort autour des braises. Papi regarde l'auberge : il y a du monde à toutes les fenêtres. */
function* embers({ stage, season, crew }: Evening): Action {
  const { world } = stage;
  stage.cut(season, HOURS.embers, VIEW.fire);
  world.glimmers.hush = 0.5;
  // Les bougies ont fondu : il ne reste que le feu, et les fenêtres.
  world.decor = world.decor.map((decor) => (decor.def.id === 'feast_table' ? { ...decor, isDark: true } : decor));
  serve(stage, LEFTOVERS);
  const papi = stage.person(ROWS.retired, at(-36, 498), 1);
  const asleep = ([id, isShiny]: Role, [dx, y]: readonly [number, number]): Actor => Object.assign(stage.friend(id, at(dx, y), FIRE, isShiny), { mood: 'sleep' });
  const evoli = asleep([FRIENDS.evoli, false], [-42, 526]);
  const beds = [[-14, 556], [26, 560], [56, 540], [62, 512], [-84, 520], [100, 548], [-72, 566], [84, 582], [-28, 590]] as const;
  const sleepers = [...TROUPE.map((name): Role => [FRIENDS[name], false]), ...crew].map((role, i) => asleep(role, beds[i]!));
  let isNight = true;
  stage.aside(
    (function* () {
      while (isNight) {
        world.emote(pick([evoli, ...sleepers])!, 'zzz');
        yield* stage.wait(0.8 + Math.random() * 0.6);
      }
    })(),
  );
  stage.aside(chatter(stage, () => isNight));
  yield* stage.curtain(false, 2);
  yield* stage.wait(0.8);
  // Il les regarde dormir, puis se tourne vers l'auberge.
  yield* stage.turn(papi, 0, 0.3);
  yield* stage.wait(0.9);
  yield* stage.turn(papi, 4, 0.5);
  yield* stage.wait(0.5);
  yield* stage.pan({ x: TABLE.x, y: 262 }, 4.5);
  yield* stage.wait(0.6);
  yield* stage.curtain(true, 4);
  isNight = false;
}

/** Les invités dorment à l'auberge : on devine leurs ombres derrière chaque fenêtre, qui bavardent encore. */
function* chatter(stage: Stage, isGoing: () => boolean): Action {
  const inn = stage.world.decor.find(({ def }) => def.windows.length > 0);
  if (!inn) return;
  const shades = inn.def.windows.map(({ x, y, width, height }, i) => stage.prop('feast_guests', { x: inn.x + x + width / 2, y: inn.y + 0.5, z: 0.5 - y - height }, { frame: (i % 2) * 2 }));
  while (isGoing()) {
    yield* stage.wait(0.5 + Math.random() * 0.7);
    const i = Math.floor(Math.random() * shades.length);
    const shade = shades[i]!;
    shade.frame = (i % 2) * 2 + (((shade.frame ?? 0) + 1) % 2);
  }
}
