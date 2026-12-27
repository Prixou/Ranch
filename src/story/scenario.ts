import type { Actor } from '../world/actor';
import type { Walker } from '../world/partings';
import type { Toy } from '../world/things';
import { at, type Action, type Stage } from './stage';

/** Lignes de la planche des marcheurs (scripts/families/distribution.py). */
const ROWS = { elder: 48, retired: 49, packed: 50 } as const;
/** Les familles des adieux : la première ligne de chacune. */
const FAMILIES = { summer: 30, autumn: 18, winter: 0, spring: 20 } as const;
/** Évoli est le Pokémon de cœur du grand-père : il ne le quitte jamais. */
export const FRIENDS = { evoli: 'pokemon_0133', pikachu: 'pokemon_0025', bulbizarre: 'pokemon_0001', marill: 'pokemon_0183', roucool: 'pokemon_0016' } as const;

const DOOR = at(9.4, 10.3);
const INN = at(12.7, 10.3);
/** Là où l'on mange, devant l'auberge. */
const YARD = at(13.2, 12);
/** Là où l'on joue au ballon, dans le pré du bas. */
const MEADOW = at(10.2, 18);
const GATE = at(18, 22.2);
/** Au bout du ponton. */
const DOCK = at(29.2, 8.6);
/** La course longe la mare, puis finit dans le pré. */
const RACE = [at(24, 8.6), at(23.6, 11.8), at(26, 14.8), at(30.4, 16.3)];
/** Où l'herbe folle repousse, saison après saison : au portail, puis devant l'auberge. */
const WILD = [
  [[20.6, 19.4], [15.2, 19.6], [21.3, 21.8]],
  [[14.6, 21], [16.3, 18.9], [20.9, 20.6], [21.6, 19.2]],
  [[15.9, 22.4], [20.2, 22.3], [14.4, 19.4], [16.9, 19.7], [21.5, 23]],
  [[15.6, 11.8], [7.4, 12], [16.4, 10.2], [13.1, 12.7], [8, 12.6], [14.4, 11.9], [16.1, 11.1], [15, 8.3], [6.7, 11.2], [13.6, 11.8], [15.2, 12.8], [9.2, 12.9], [16.8, 12.2], [14.6, 7.7], [7.2, 13.1], [14.9, 11], [12.6, 13.4], [15.9, 9.2], [14.2, 12.8], [8.6, 13.6], [16.9, 8.6], [6.2, 12.4], [13.9, 10.7]],
].map((spots) => spots.map(([x, y]) => at(x!, y!)));

/** L'histoire du jeu, écrite par le joueur et jouée sans un mot : les beaux jours, les adieux, l'auberge qui s'endort, et le départ. */
export function* scenario(stage: Stage): Action {
  yield* welcome(stage);
  yield* meal(stage);
  yield* playBall(stage);
  yield* race(stage);
  yield* onTheDock(stage);
  yield* theYears(stage);
  yield* aloneTogether(stage);
  yield* farewell(stage);
  stage.theatre.title();
  while (!stage.isAnswered) yield;
}

/** Au portail, un matin de printemps : un voyageur arrive, et on accourt lui faire fête. */
function* welcome(stage: Stage): Action {
  const { world } = stage;
  stage.hour = 8.6;
  stage.show(GATE);
  const marill = stage.friend(FRIENDS.marill, at(18, 26.8));
  const elder = stage.person(ROWS.elder, at(18.6, 16.4));
  const evoli = stage.friend(FRIENDS.evoli, at(19.6, 15.8), elder);
  yield* stage.wait(0.4);
  stage.aside(stage.curtain(false, 1.4));
  yield* stage.wait(0.6);
  stage.gate(true);
  yield* stage.walk(marill, 66, [at(17.6, 21.9)], true);
  stage.gate(false);
  marill.hop(110);
  world.emote(marill, 'music', 2);
  yield* stage.together(stage.walk(elder, 96, [at(18.8, 21)], true), stage.walk(evoli, 96, [at(20.1, 21.4)], true));
  stage.look(elder, marill);
  stage.look(evoli, marill);
  stage.look(marill, elder);
  world.emoteAt(elder, 46, 'surprise');
  world.playSound('pet');
  yield* stage.jump(elder, 3);
  for (const friend of [marill, evoli]) {
    world.emote(friend, 'heart', 3);
    friend.hop(130);
  }
  yield* stage.wait(0.9);
  yield* stage.curtain(true, 1.3);
}

/** Devant l'auberge, une baie pour chacun. */
function* meal(stage: Stage): Action {
  stage.cut('spring', 11, at(12.8, 11));
  const elder = stage.person(ROWS.elder, YARD, 1);
  const { evoli, pikachu, marill, bulbizarre, roucool } = gather(stage, elder, { evoli: at(11.8, 12.3), pikachu: at(14.9, 11.5), marill: at(12.4, 13.6), bulbizarre: at(15.2, 13), roucool: at(10.4, 13) });
  yield* stage.curtain(false, 1.3);
  yield* stage.together(
    ...[pikachu, marill, evoli, bulbizarre, roucool].map(function* (friend, i) {
      yield* stage.wait(i * 0.5);
      stage.look(elder, friend);
      yield* stage.feed(friend, elder, i);
    }),
  );
  elder.direction8 = 0;
  yield* stage.jump(elder, 2);
  yield* stage.wait(0.3);
  yield* stage.curtain(true, 1.3);
}

/** Dans le pré, le ballon va de l'un à l'autre ; chacun le renvoie d'un bond. */
function* playBall(stage: Stage): Action {
  stage.cut('spring', 14, MEADOW);
  const elder = stage.person(ROWS.elder, at(10.2, 17.8), 1);
  const { evoli, pikachu, marill } = gather(stage, elder, { evoli: at(8, 18.2), pikachu: at(12.6, 17.4), marill: at(12, 19.5), bulbizarre: at(8.6, 19.8), roucool: at(10.4, 20) });
  const ball = stage.ball({ x: elder.x + 9, y: elder.y + 2 });
  ball.z = 16;
  yield* stage.curtain(false, 1.3);
  for (const player of [pikachu, evoli, marill]) {
    stage.look(elder, player);
    for (const friend of stage.friends) stage.look(friend, friend === player ? elder : player);
    yield* stage.together(stage.jump(elder), stage.toss(ball, beside(player, elder)));
    player.hop(140);
    stage.world.emote(player, 'music');
    yield* stage.wait(0.15);
    yield* stage.toss(ball, beside(elder, player), 30);
  }
  dropBall(stage, ball);
  stage.world.emoteAt(elder, 46, 'music', 2);
  yield* stage.jump(elder, 2);
  yield* stage.curtain(true, 1.3);
}

/** Le long de la mare, il court devant et tous le suivent à la file, puis on reprend son souffle ensemble. */
function* race(stage: Stage): Action {
  const { world } = stage;
  stage.cut('spring', 16, at(17.4, 9.6));
  const elder = stage.person(ROWS.elder, at(18.4, 8.4), 2);
  const all = Object.values(FRIENDS).map((id) => stage.friend(id, elder, elder));
  let isRunning = true;
  stage.aside(stage.trail(all, elder, () => isRunning));
  stage.aside(stage.frolic(all, () => isRunning));
  stage.aside(stage.track(() => (isRunning ? { x: (elder.x * 2 + all[2]!.x) / 3, y: (elder.y * 2 + all[2]!.y) / 3 + 8 } : elder), () => all.length > 0));
  stage.aside(stage.curtain(false, 1.3));
  for (const [i, friend] of all.entries()) if (i % 2 === 0) world.emote(friend, 'music');
  yield* stage.walk(elder, 100, RACE, true);
  isRunning = false;
  elder.direction8 = 0;
  yield* stage.together(
    ...all.map(function* (friend, i) {
      const angle = [0.2, 0.82, 0.33, 0.67, 0.5][i]! * Math.PI * 2;
      yield* stage.walk(friend, 110, [{ x: elder.x + Math.cos(angle) * 72, y: elder.y + 6 + Math.sin(angle) * 46 }], true);
      stage.look(friend, elder);
    }),
  );
  for (const friend of all) {
    friend.mood = 'happy';
    friend.hop(130);
    world.emote(friend, 'heart', 2);
  }
  world.playSound('pet');
  world.emoteAt(elder, 46, 'heart', 3);
  yield* stage.jump(elder, 3);
  yield* stage.wait(0.5);
  yield* stage.curtain(true, 1.3);
  all.length = 0;
}

/** Le soir, au bout du ponton, rien qu'eux deux : Évoli est son Pokémon de cœur. */
function* onTheDock(stage: Stage): Action {
  const { world } = stage;
  stage.cut('spring', 18.6, at(29.6, 9.3));
  const elder = stage.person(ROWS.elder, DOCK);
  const evoli = stage.friend(FRIENDS.evoli, { x: DOCK.x + 21, y: DOCK.y + 1 }, { x: DOCK.x + 21, y: DOCK.y + 60 });
  // Posé sur les planches, pas dans l'eau.
  evoli.perch = 0;
  yield* stage.curtain(false, 1.5);
  yield* stage.wait(1.2);
  yield* stage.turn(elder, 2, 0.25);
  stage.look(evoli, elder);
  yield* stage.wait(0.5);
  evoli.mood = 'happy';
  evoli.hop(110);
  world.emote(evoli, 'heart', 2);
  world.emoteAt(elder, 46, 'heart', 2);
  world.playSound('pet');
  yield* stage.wait(1.6);
  yield* stage.curtain(true, 1.5);
}

type Troupe = Record<keyof typeof FRIENDS, Actor>;
/** Place toute la troupe autour de lui, tournée vers lui. */
function gather(stage: Stage, elder: Walker, spots: Record<keyof typeof FRIENDS, { x: number; y: number }>): Troupe {
  return Object.fromEntries(Object.entries(spots).map(([name, spot]) => [name, stage.friend(FRIENDS[name as keyof typeof FRIENDS], spot, elder)])) as Troupe;
}

/** Juste devant quelqu'un, du côté d'où vient le ballon. */
const beside = (who: Walker | Actor, from: Walker | Actor) => ({ x: who.x + Math.sign(from.x - who.x) * 13, y: who.y + 3 });

function dropBall({ world }: Stage, ball: Toy): void {
  world.toys = world.toys.filter((toy) => toy !== ball);
}

/** Au portail, les saisons défilent : chacun trouve une famille et s'en va avec elle, l'herbe gagne, et le grand-père vieillit. */
function* theYears(stage: Stage): Action {
  const { world } = stage;
  stage.cut('summer', 11, GATE);
  stage.gate(true);
  let elder = stage.person(ROWS.elder, at(16.4, 21.7), 1);
  const { pikachu, bulbizarre, roucool, marill } = gather(stage, elder, { evoli: at(15.1, 22), bulbizarre: at(18.7, 21.7), pikachu: at(19.2, 20.4), roucool: at(17.5, 20.2), marill: at(15.7, 20.3) });
  /** La famille attend derrière le portail : deux lignes de la planche des marcheurs, la seconde est la plus petite. */
  const family = (row: number): [Walker, Walker] => [stage.person(row, at(17.5, 24.7), 4), stage.person(row + 1, at(18.8, 24.9), 4)];
  /** Un adieu : il fait la joie des siens, et le grand-père les regarde s'éloigner. */
  const depart = function* (friend: Actor, [first, second]: [Walker, Walker]): Action {
    let isHere = true;
    stage.aside(
      (function* () {
        while (isHere) {
          for (const who of [elder, ...stage.friends]) if (who !== friend) stage.look(who, friend);
          yield;
        }
      })(),
    );
    stage.look(friend, elder);
    friend.hop(110);
    world.emote(friend, 'heart');
    yield* stage.wait(0.6);
    yield* stage.walk(friend, 84, [at(18.2, 22), at(18.2, 23.9)], true);
    friend.hop(130);
    world.emote(friend, 'heart', 3);
    world.emoteAt(second, 40, 'heart', 2);
    world.playSound('pet');
    yield* stage.together(stage.jump(second, 2), stage.jump(first, 1));
    yield* stage.together(stage.walk(second, 62, [at(18.9, 28.6)], true), stage.walk(first, 60, [at(17.2, 28.6)], true), stage.walk(friend, 60, [at(18.05, 28.2)], true));
    isHere = false;
    for (const who of [first, second, friend]) stage.dismiss(who);
    yield* stage.wait(0.4);
  };
  /** La saison change en fondu, et une autre famille est là. */
  const pass = function* (season: string, grass: number, row: number): Action<[Walker, Walker]> {
    stage.season(season);
    stage.grow('tall_grass', WILD[grass]!);
    const people = family(row);
    yield* stage.wait(2.6);
    return people;
  };
  const first = family(FAMILIES.summer);
  yield* stage.curtain(false, 1.5);
  yield* depart(bulbizarre, first);
  yield* depart(pikachu, yield* pass('autumn', 0, FAMILIES.autumn));
  elder = stage.recast(elder, ROWS.retired);
  yield* depart(roucool, yield* pass('winter', 1, FAMILIES.winter));
  yield* depart(marill, yield* pass('spring', 2, FAMILIES.spring));
  stage.gate(false);
  elder.direction8 = 0;
  yield* stage.wait(1.2);
  yield* stage.curtain(true, 1.5);
}

/** Un soir de pluie. L'herbe est partout, et il est seul avec Évoli. */
function* aloneTogether(stage: Stage): Action {
  const { world } = stage;
  stage.cut('autumn', 18.4, INN, 'rain');
  stage.remove('bowl');
  stage.grow('tall_grass', WILD[3]!);
  const old = stage.person(ROWS.retired, DOOR);
  const evoli = stage.friend(FRIENDS.evoli, at(8.3, 10.9), old);
  yield* stage.curtain(false, 1.5);
  let isTogether = true;
  stage.aside(stage.follow(evoli, old, 30, 60, () => isTogether));
  yield* stage.walk(old, 22, [at(11.7, 11.5)]);
  // Il regarde d'un côté, puis de l'autre : personne.
  yield* stage.turn(old, 2, 0.5);
  yield* stage.wait(1);
  yield* stage.turn(old, 7, 0.9);
  yield* stage.wait(1);
  // Il lance encore le ballon. Pas bien loin.
  isTogether = false;
  stage.look(evoli, at(13, 12));
  yield* stage.turn(old, 1, 0.5);
  const ball = stage.ball({ x: old.x + 9, y: old.y + 2 });
  ball.z = 14;
  yield* stage.wait(0.8);
  yield* stage.toss(ball, at(12.9, 12.1), 9, 0.6);
  yield* stage.walk(evoli, 80, [at(11.2, 12.4), at(12.2, 12.6), at(13.3, 12.2)], true);
  stage.look(evoli, old);
  evoli.hop(90);
  yield* stage.together(stage.toss(ball, at(12.1, 11.8), 7, 0.6), stage.walk(evoli, 60, [at(12.5, 12)], true));
  world.emote(evoli, 'heart', 2);
  world.playSound('pet', 0.9, 0.7);
  yield* stage.wait(1.3);
  // Il rentre, à petits pas ; Évoli le suit, et le ballon reste sous la pluie.
  isTogether = true;
  stage.aside(stage.follow(evoli, old, 26, 50, () => isTogether));
  yield* stage.together(
    stage.walk(old, 22, [at(9.6, 10.6)]),
    (function* () {
      yield* stage.wait(2);
      yield* stage.curtain(true, 1.8);
    })(),
  );
  isTogether = false;
}

/** Un soir d'été, ils avancent vers le portail ; il se retourne, se tait, et ils repartent pendant que tout s'éteint. */
function* farewell(stage: Stage): Action {
  const { world } = stage;
  stage.cut('summer', 18.4, at(18, 18.6));
  const elder = stage.person(ROWS.packed, at(18.5, 17));
  const evoli = stage.friend(FRIENDS.evoli, at(19.5, 16.8), elder);
  let isTogether = true;
  stage.aside(stage.follow(evoli, elder, 3, 60, () => isTogether, 31));
  stage.aside(stage.time(20, 26));
  yield* stage.wait(0.5);
  stage.aside(stage.curtain(false, 1.4));
  stage.aside(stage.pan(at(18, 21.4), 7));
  yield* stage.walk(elder, 23, [at(18.5, 18.6), at(17.9, 21.2)], true);
  stage.gate(true);
  yield* stage.walk(elder, 20, [at(17.9, 22.4)], true);
  isTogether = false;
  yield* stage.wait(1);
  // Il marche lentement, mais se retourne d'un seul mouvement.
  stage.look(evoli, at(18.7, 10));
  yield* stage.turn(elder, 4, 0.32);
  yield* stage.wait(1.3);
  elder.dots = 0;
  for (let i = 1; i <= 3; i++) {
    yield* stage.wait(0.75);
    elder.dots = i;
    world.playSound('drop', 0.6, 0.25);
  }
  stage.look(evoli, elder);
  yield* stage.wait(1.6);
  elder.dots = undefined;
  yield* stage.wait(0.6);
  yield* stage.turn(elder, 0, 0.32);
  yield* stage.wait(0.5);
  stage.aside(stage.curtain(true, 5.5));
  isTogether = true;
  stage.aside(stage.follow(evoli, elder, 3, 60, () => isTogether, 31));
  yield* stage.together(stage.walk(elder, 18, [at(17.9, 25.9)], true), stage.wait(5.8));
  isTogether = false;
}
