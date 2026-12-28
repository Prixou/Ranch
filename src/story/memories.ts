import type { Actor } from '../world/actor';
import type { Walker } from '../world/partings';
import type { Point } from '../core/types';
import { at, type Action } from './acting';
import { FRIENDS, ROWS } from './cast';
import type { Scene } from './scene';
import type { Stage } from './stage';

const TROUPE = Object.values(FRIENDS).map((id) => [id, false] as const);
const DOOR = at(9.35, 10.6);

/** Un souvenir de papi après chaque étape des travaux : l'auberge raconte ce qu'elle a été. */
export const MEMORIES: readonly Scene[] = [
  { label: 'Un souvenir : le tout premier pensionnaire de l’auberge', cast: TROUPE, isMemory: true, play: firstNight },
  { label: 'Un souvenir : un soir d’été, autour du feu', cast: TROUPE, isMemory: true, play: summerEvening },
  { label: 'Un souvenir : la photo de papi et de ses Pokémon', cast: TROUPE, isMemory: true, play: thePhoto },
];

/** Un soir de pluie, l'auberge vient d'ouvrir et personne ne vient. Puis un petit Pikachu trempé s'arrête devant la porte. */
function* firstNight(stage: Stage): Action {
  const { world } = stage;
  stage.cut('autumn', 19.6, at(10.2, 9.8), 'rain');
  stage.swap('inn', 'inn_dark');
  stage.remove('bowl');
  const elder = stage.person(ROWS.elder, at(9.3, 10.9));
  const evoli = stage.friend(FRIENDS.evoli, at(8.3, 11.1), at(9, 14));
  const stray = stage.friend(FRIENDS.pikachu, at(16.4, 12.5), elder);
  yield* stage.curtain(false, 1.3);
  yield* stage.wait(0.5);
  // Il attend, un pas à gauche, un regard à droite.
  yield* stage.turn(elder, 7, 0.4);
  for (elder.dots = 0; elder.dots < 3; elder.dots++) yield* stage.wait(0.4);
  yield* stage.wait(0.5);
  elder.dots = undefined;
  yield* stage.walk(stray, 38, [at(13.2, 12.3), at(12.2, 12)], true);
  stage.look(stray, elder);
  stray.jolt(4);
  world.emote(evoli, 'surprise');
  stage.look(evoli, stray);
  evoli.hop(110);
  yield* stage.wait(0.35);
  world.emoteAt(elder, 46, 'surprise');
  yield* stage.turn(elder, 1, 0.3);
  stray.jolt(4);
  yield* stage.wait(0.5);
  yield* stage.together(stage.walk(elder, 74, [at(11.35, 11.8)], true), stage.walk(evoli, 80, [at(11.5, 12.9)], true));
  stage.look(elder, stray);
  stage.look(evoli, stray);
  yield* stage.wait(0.4);
  world.playSound('pet');
  world.emoteAt(elder, 46, 'heart');
  stray.mood = 'happy';
  stray.hop(100);
  world.emote(stray, 'heart', 2);
  yield* stage.wait(0.9);
  // La lumière revient dans la maison, et l'on rentre se mettre à l'abri.
  stage.fade(1.2, () => stage.swap('inn_dark', 'inn'));
  world.playSound('pickup', 0.8, 0.6);
  const home = (who: Walker | Actor, speed: number, delay: number, spot: Point): Action =>
    (function* () {
      yield* stage.wait(delay);
      yield* stage.walk(who, speed, [spot], true);
    })();
  yield* stage.together(home(elder, 52, 0, DOOR), home(stray, 52, 0.4, at(10.6, 10.9)), home(evoli, 66, 0, at(8.1, 10.9)));
  elder.direction8 = 0;
  for (const friend of [stray, evoli]) stage.look(friend, { x: friend.x, y: friend.y + 50 });
  world.emoteAt(elder, 46, 'heart', 2);
  stray.hop(110);
  yield* stage.wait(1.4);
  yield* stage.curtain(true, 1.4);
}

/** L'auberge est pleine, il fait doux : on mange dehors, puis on danse autour du feu. */
function* summerEvening(stage: Stage): Action {
  const { world } = stage;
  const fire = at(12.6, 13);
  stage.cut('summer', 20.4, at(12.6, 12));
  // Ce soir-là, ce sont les lampions qui éclairent.
  for (const item of ['bowl', 'lantern']) stage.remove(item);
  stage.grow('campfire', [fire]);
  stage.grow('picnic_table', [at(8.6, 13.4), at(16.6, 13.4)]);
  stage.grow('lampion_red', [at(9.7, 11.4)]);
  stage.grow('lampion_gold', [at(15.5, 11.4)]);
  const elder = stage.person(ROWS.elder, at(12.6, 11.15));
  const all = Object.values(FRIENDS).map((id) => stage.friend(id, fire));
  /** Une ronde : chacun sur son rayon, de plus en plus vite. */
  const ring = (turn: number): void => {
    for (const [i, friend] of all.entries()) {
      const angle = (i / all.length) * Math.PI * 2 + turn;
      const spot = { x: fire.x + Math.cos(angle) * 84, y: fire.y + 10 + Math.sin(angle) * 50 };
      Object.assign(friend, { vx: (spot.x - friend.x) / Math.max(stage.dt, 0.001), vy: (spot.y - friend.y) / Math.max(stage.dt, 0.001), ...spot });
    }
  };
  ring(0.3);
  for (const friend of all) Object.assign(friend, { vx: 0, vy: 0 }), stage.look(friend, fire);
  yield* stage.curtain(false, 1.3);
  yield* stage.together(
    ...all.slice(0, 4).map(function* (friend, i) {
      yield* stage.wait(i * 0.35);
      stage.look(elder, friend);
      yield* stage.feed(friend, elder, i);
    }),
  );
  elder.direction8 = 0;
  world.emoteAt(elder, 46, 'music', 2);
  let isDancing = true;
  stage.aside(stage.frolic(all, () => isDancing));
  stage.aside(
    (function* () {
      while (isDancing) yield* stage.jump(elder, 1);
    })(),
  );
  yield* stage.during(5, (t) => {
    ring(0.3 + t * Math.PI * 2);
    for (const friend of all) friend.faceMovement();
    if (Math.random() < stage.dt * 2.2) world.emote(all[Math.floor(Math.random() * all.length)]!, 'music');
  });
  isDancing = false;
  for (const friend of all) {
    Object.assign(friend, { vx: 0, vy: 0, mood: 'happy' });
    stage.look(friend, elder);
    friend.hop(120);
    world.emote(friend, 'heart');
  }
  world.playSound('pet');
  yield* stage.wait(1);
  yield* stage.curtain(true, 1.4);
}

/** Le retardateur est lancé, il court rejoindre les autres : c'est la photo de sa lettre, « Nos beaux jours ». */
function* thePhoto(stage: Stage): Action {
  const { world } = stage;
  stage.cut('spring', 11, at(9.4, 10.7));
  const camera = stage.prop('photo_tripod', at(9.4, 13.9));
  const elder = stage.person(ROWS.elder, at(10.35, 13.8), 4);
  const place = (id: string, x: number, y: number): Actor => stage.friend(id, at(x, y), at(x, y + 3));
  const troupe = [place(FRIENDS.evoli, 10.2, 11.25), place(FRIENDS.pikachu, 8.55, 11.3), place(FRIENDS.marill, 11.05, 10.95), place(FRIENDS.bulbizarre, 7.7, 10.95), place(FRIENDS.roucool, 9.4, 11.75)];
  yield* stage.curtain(false, 1.3);
  yield* stage.wait(0.4);
  // Il règle l'appareil ; les petits ont du mal à tenir en place.
  stage.look(elder, camera);
  let isWaiting = true;
  stage.aside(stage.frolic(troupe, () => isWaiting));
  yield* stage.turn(elder, 5, 0.2);
  for (let i = 0; i < 2; i++) {
    world.playSound('drop', 1.8, 0.4);
    yield* stage.jump(elder, 1);
    yield* stage.wait(0.25);
  }
  yield* stage.turn(elder, 4, 0.2);
  world.emoteAt(elder, 46, 'music');
  // Vite, à sa place !
  stage.aside(
    (function* () {
      for (let i = 0; isWaiting; i++) {
        world.playSound('drop', 2.2, 0.22);
        yield* stage.wait(i < 5 ? 0.42 : 0.2);
      }
    })(),
  );
  yield* stage.walk(elder, 92, [at(10.6, 12.6), at(9.75, 12.3), at(9.4, 10.95)], true);
  elder.direction8 = 0;
  yield* stage.wait(0.5);
  isWaiting = false;
  for (const friend of troupe) stage.look(friend, { x: friend.x, y: friend.y + 60 });
  yield* stage.wait(0.55);
  stage.drop(camera);
  stage.show(at(9.4, 9.3));
  world.playSound('pickup', 1.8, 0.9);
  stage.theatre.flash(true);
  yield* stage.wait(3.2);
  yield* stage.curtain(true, 1.4);
}
