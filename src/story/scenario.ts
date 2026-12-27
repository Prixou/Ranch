import type { Actor } from '../world/actor';
import type { Walker } from '../world/partings';
import type { Toy } from '../world/things';
import { at, type Action, type Stage } from './stage';

/** Lignes de la planche des marcheurs (scripts/families/distribution.py). */
const ROWS = { elder: 48, retired: 49, packed: 50, parent: 12, child: 13 } as const;
export const FRIENDS = { evoli: 'pokemon_0133', pikachu: 'pokemon_0025', bulbizarre: 'pokemon_0001', chenipan: 'pokemon_0010', marill: 'pokemon_0183', roucool: 'pokemon_0016' } as const;

const DOOR = at(9.4, 10.3);
const INN = at(12.7, 10.3);
/** Là où l'on joue, devant l'auberge. */
const YARD = at(13.2, 12);
const BOWL = at(14, 9.3);
const GATE = at(18, 23.3);
/** Le chemin, du portail à l'auberge. */
const ROAD = [at(18.1, 21.4), at(19.2, 18.6), at(17.6, 16.4), at(13.6, 14.4), at(11.8, 12.9)];
/** Le grand tour que tout le monde court devant l'auberge. */
const LAP = [at(15.8, 12.6), at(16.8, 11), at(15.2, 10.6), at(12.9, 12.1), at(11.2, 13.4), at(14.2, 13.6), at(16, 12)];
/** Où l'herbe folle repousse, saison après saison. */
const WILD = [
  [[15.6, 11.8], [7.4, 12], [16.4, 10.2], [13.1, 12.7]],
  [[8, 12.6], [14.4, 11.9], [16.1, 11.1], [15, 8.3], [6.7, 11.2]],
  [[13.6, 11.8], [15.2, 12.8], [9.2, 12.9], [16.8, 12.2], [14.6, 7.7], [7.2, 13.1]],
  [[14.9, 11], [12.6, 13.4], [15.9, 9.2], [14.2, 12.8], [8.6, 13.6], [16.9, 8.6], [6.2, 12.4], [13.9, 10.7]],
].map((spots) => spots.map(([x, y]) => at(x!, y!)));

/** L'histoire du jeu, écrite par le joueur et jouée sans un mot : le grand-père, l'auberge qui s'endort, le départ, puis le rêve. */
export function* scenario(stage: Stage): Action {
  yield* happyDays(stage);
  yield* theYears(stage);
  yield* farewell(stage);
  yield* yourDream(stage);
}

/** Au printemps, un voyageur passe le portail : on lui fait fête, on mange, on joue au ballon, on court. */
function* happyDays(stage: Stage): Action {
  const { world } = stage;
  stage.hour = 8.6;
  stage.show(at(18, 21));
  const marill = stage.friend(FRIENDS.marill, at(18, 26.4));
  yield* stage.wait(0.5);
  stage.aside(stage.curtain(false, 1.6));
  yield* stage.wait(0.8);
  stage.gate(true);
  yield* stage.walk(marill, 62, [ROAD[0]!], true);
  stage.gate(false);
  marill.hop(110);
  world.emote(marill, 'music', 2);
  yield* stage.wait(0.6);

  const elder = stage.person(ROWS.elder, YARD, 1);
  const [pikachu, bulbizarre, roucool, evoli] = [stage.friend(FRIENDS.pikachu, at(15.2, 11.5), elder), stage.friend(FRIENDS.bulbizarre, at(15.9, 12.8), elder), stage.friend(FRIENDS.roucool, at(10.9, 12.9), elder), stage.friend(FRIENDS.evoli, at(11.7, 12.1), elder)];
  const chenipan = stage.friend(FRIENDS.chenipan, at(14.5, 13.3), elder);
  const all = [marill, pikachu, bulbizarre, roucool, evoli, chenipan];
  yield* stage.together(
    stage.walk(marill, 92, [...ROAD.slice(1, -1), at(12.7, 13.4)]),
    (function* () {
      yield* stage.pan(at(18, 17.6), 2);
      yield* stage.pan(INN, 2.8);
    })(),
  );

  // Il voit arriver le voyageur, et saute de joie.
  stage.look(marill, elder);
  stage.look(elder, marill);
  world.emoteAt(elder, 46, 'surprise');
  yield* stage.jump(elder, 3);
  world.emote(marill, 'heart', 4);
  marill.hop(130);
  world.playSound('pet');
  yield* stage.wait(0.7);

  // Une baie pour chacun.
  yield* stage.together(
    ...all.map(function* (friend, i) {
      yield* stage.wait(i * 0.42);
      stage.look(elder, friend);
      yield* stage.feed(friend, elder, i);
    }),
  );
  yield* stage.wait(0.5);
  yield* playBall(stage, elder, [pikachu, evoli, marill]);
  yield* race(stage, elder, all);

  // Hors d'haleine, tout le monde se retrouve autour de lui.
  elder.direction8 = 0;
  let isCheering = true;
  stage.aside(stage.frolic(all, () => isCheering));
  for (const friend of all) {
    stage.look(friend, elder);
    friend.mood = 'happy';
    world.emote(friend, 'heart', 2);
  }
  world.playSound('pet');
  world.emoteAt(elder, 46, 'heart', 4);
  yield* stage.jump(elder, 3);
  yield* stage.wait(0.8);
  yield* stage.curtain(true);
  isCheering = false;
}

/** Le ballon va de l'un à l'autre ; chacun le renvoie d'un bond. */
function* playBall(stage: Stage, elder: Walker, players: readonly Actor[]): Action {
  const ball = stage.ball({ x: elder.x + 9, y: elder.y + 2 });
  ball.z = 16;
  yield* stage.wait(0.6);
  for (const player of players) {
    stage.look(elder, player);
    for (const friend of stage.friends) stage.look(friend, player);
    yield* stage.together(stage.jump(elder), stage.toss(ball, beside(player, elder)));
    player.hop(140);
    stage.world.emote(player, 'music');
    yield* stage.wait(0.15);
    yield* stage.toss(ball, beside(elder, player), 30);
  }
  dropBall(stage, ball);
}

/** Juste devant quelqu'un, du côté d'où vient le ballon. */
const beside = (who: Walker | Actor, from: Walker | Actor) => ({ x: who.x + Math.sign(from.x - who.x) * 13, y: who.y + 3 });

function dropBall({ world }: Stage, ball: Toy): void {
  world.toys = world.toys.filter((toy) => toy !== ball);
}

/** Il part en courant, et tous le suivent à la file. */
function* race(stage: Stage, elder: Walker, all: readonly Actor[]): Action {
  yield* stage.together(
    stage.walk(elder, 104, [...LAP, YARD]),
    ...all.map(function* (friend, i) {
      yield* stage.wait(0.3 + i * 0.24);
      stage.world.emote(friend, 'music');
      const angle = (i / all.length) * Math.PI * 2;
      yield* stage.walk(friend, 108, [...LAP, { x: YARD.x + Math.cos(angle) * 48, y: YARD.y + Math.sin(angle) * 34 }]);
    }),
  );
}

/** Les saisons défilent : chacun s'en va, l'herbe gagne, et le grand-père vieillit. */
function* theYears(stage: Stage): Action {
  const { world } = stage;
  stage.cut('summer', 11, INN);
  const elder = stage.person(ROWS.elder, YARD, 1);
  const [pikachu, bulbizarre, roucool, evoli] = [stage.friend(FRIENDS.pikachu, at(14.8, 12.6), elder), stage.friend(FRIENDS.bulbizarre, at(15.4, 11.6), elder), stage.friend(FRIENDS.roucool, at(12.4, 13.3), elder), stage.friend(FRIENDS.evoli, at(11.9, 12.3), elder)];
  /** Un départ : il salue, prend le chemin, et le grand-père le suit des yeux. */
  const depart = function* (friend: Actor): Action {
    stage.look(friend, elder);
    friend.hop(110);
    world.emote(friend, 'heart');
    yield* stage.wait(0.7);
    let isGoing = true;
    stage.aside(
      (function* () {
        while (isGoing) {
          stage.look(elder, friend);
          yield;
        }
      })(),
    );
    yield* stage.walk(friend, 80, [at(13.4, 14.4), at(20, 17.4)]);
    isGoing = false;
    stage.dismiss(friend);
  };
  yield* stage.curtain(false);
  yield* depart(bulbizarre);
  stage.season('autumn');
  stage.grow('tall_grass', WILD[0]!);
  yield* stage.wait(1.4);
  yield* depart(pikachu);
  stage.season('winter');
  stage.grow('tall_grass', WILD[1]!);
  const old = stage.recast(elder, ROWS.retired);
  yield* stage.wait(1.4);
  stage.look(old, roucool);
  world.emote(roucool, 'heart');
  yield* stage.wait(0.7);
  yield* stage.walk(roucool, 80, [at(13.4, 14.4), at(20, 17.4)]);
  stage.dismiss(roucool);
  stage.season('spring');
  stage.grow('tall_grass', WILD[2]!);
  yield* stage.wait(1.8);

  // Un soir de pluie. L'herbe est partout, et il est seul avec Évoli.
  Object.assign(old, { ...DOOR, direction8: 0 });
  Object.assign(evoli, at(10.4, 11.2));
  stage.look(evoli, old);
  stage.hour = 18.4;
  stage.remove('bowl');
  stage.season('autumn', 'rain');
  stage.grow('tall_grass', WILD[3]!);
  yield* stage.wait(2);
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
  yield* stage.walk(evoli, 74, [at(13.3, 12.2)], true);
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

/** Un soir d'été, il avance vers le portail, se retourne, se tait, et repart pendant que tout s'éteint. */
function* farewell(stage: Stage): Action {
  const { world } = stage;
  stage.cut('summer', 18.4, at(18, 19.4));
  const elder = stage.person(ROWS.packed, at(18.9, 17));
  const evoli = stage.friend(FRIENDS.evoli, at(20, 16.4), elder);
  let isFollowing = true;
  stage.aside(stage.follow(evoli, elder, 6, 60, () => isFollowing, 32));
  stage.aside(stage.time(20, 26));
  yield* stage.wait(0.5);
  stage.aside(stage.curtain(false, 1.4));
  stage.aside(stage.pan(at(18, 21.4), 7));
  yield* stage.walk(elder, 23, [at(18.9, 18.6), at(18.1, 21.2)]);
  stage.gate(true);
  yield* stage.walk(elder, 20, [at(18, 22.4)], true);
  isFollowing = false;
  yield* stage.wait(1);
  yield* stage.turn(elder, 4, 1.8);
  stage.look(evoli, elder);
  yield* stage.wait(0.9);
  elder.dots = 0;
  for (let i = 1; i <= 3; i++) {
    yield* stage.wait(0.75);
    elder.dots = i;
    world.playSound('drop', 0.6, 0.25);
  }
  yield* stage.wait(1.6);
  elder.dots = undefined;
  yield* stage.wait(0.6);
  yield* stage.turn(elder, 0, 1.8);
  yield* stage.wait(0.5);
  stage.aside(stage.curtain(true, 5.5));
  stage.aside(
    (function* () {
      yield* stage.wait(1.2);
      yield* stage.walk(evoli, 30, [at(17.9, 21.9)], true);
    })(),
  );
  yield* stage.together(stage.walk(elder, 18, [at(18, 25.9)], true), stage.wait(5.8));
}

/** Au printemps, l'auberge se réveille et la première famille arrive. */
function* yourDream(stage: Stage): Action {
  const { world } = stage;
  stage.cut('spring', 6.6, INN);
  stage.gate(false);
  yield* stage.wait(1.4);
  stage.aside(stage.time(9.5, 9));
  yield* stage.curtain(false, 1.6);
  yield* stage.wait(0.5);
  yield* stage.mow(at(18, 0).x, 3.4);
  yield* stage.wait(0.4);
  stage.grow('bowl', [BOWL]);
  world.playSound('drop');
  yield* stage.wait(0.8);

  const evoli = stage.friend(FRIENDS.evoli, at(17.6, 20.4));
  evoli.mood = 'sleep';
  yield* stage.pan(at(18, 21), 3);
  world.emote(evoli, 'zzz');
  yield* stage.wait(1);
  stage.gate(true);
  evoli.mood = 'idle';
  stage.look(evoli, GATE);
  evoli.hop(120);
  world.emote(evoli, 'surprise');
  const [parent, child] = [stage.person(ROWS.parent, at(17.6, 26), 4), stage.person(ROWS.child, at(18.5, 26.2), 4)];
  yield* stage.together(stage.walk(child, 78, [at(18.8, 21.4)], true), stage.walk(parent, 58, [at(17.1, 22.1)], true));
  stage.gate(false);
  stage.look(child, evoli);
  stage.look(parent, evoli);
  world.emoteAt(child, 34, 'surprise');
  yield* stage.jump(child, 2);

  // L'enfant a un ballon, elle aussi.
  const ball = stage.ball({ x: child.x - 9, y: child.y + 2 });
  ball.z = 14;
  yield* stage.wait(0.5);
  yield* stage.toss(ball, beside(evoli, child));
  evoli.hop(140);
  world.emote(evoli, 'music');
  yield* stage.wait(0.2);
  yield* stage.toss(ball, beside(child, evoli));
  dropBall(stage, ball);
  yield* stage.walk(evoli, 90, [at(18, 21.3)], true);
  stage.look(evoli, child);
  evoli.mood = 'happy';
  evoli.hop(150);
  world.emote(evoli, 'heart', 6);
  world.emoteAt(child, 34, 'heart', 3);
  world.playSound('pet');
  yield* stage.together(stage.jump(child, 3), stage.jump(parent, 2));
  yield* stage.wait(0.6);

  let isLeaving = true;
  evoli.mood = 'idle';
  stage.gate(true);
  stage.aside(stage.follow(evoli, child, 26, 90, () => isLeaving));
  yield* stage.together(stage.walk(child, 60, [at(18.4, 23), at(18.5, 26.4)], true), stage.walk(parent, 56, [at(17.6, 23.2), at(17.4, 26.4)], true));
  yield* stage.wait(0.6);
  isLeaving = false;
  for (const who of [child, parent, evoli]) stage.dismiss(who);
  stage.gate(false);
  yield* stage.pan(at(12.4, 9.8), 4.5);
  world.playSound('evolve', 1, 0.6);
  stage.theatre.title();
  while (!stage.isAnswered) yield;
  yield* stage.curtain(true, 0.8);
}
