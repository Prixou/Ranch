import type { BiomeDef } from '../core/types';
import type { Game } from '../game';
import { at, type Action } from './acting';
import { FRIENDS, ROWS } from './cast';
import type { Role, Scene } from './scene';

/** Le chamboule-tout, et la hauteur de ses boîtes. */
const STAND = at(14.2, 20.8);
const CANS = 46;
/** Et celle de ses mains. */
const HANDS = 5;
/** Il tient le stand ; les autres se promènent. */
const HOST = 'pokemon_0424';
const GUESTS = ['pokemon_0311', 'pokemon_0312'] as const;

/** L'enfant d'à côté gagne un ballon tout neuf à la fête. L'ancien sera pour l'un de nos Pokémon, qui n'a rien perdu du spectacle. */
export function wonBallScene(game: Game, fair: BiomeDef): Scene {
  const closest = [...game.roster.in('active'), ...game.roster.in('reserve')].sort((a, b) => b.happiness - a.happiness)[0];
  const own: Role = closest ? [closest.speciesId, closest.variant] : [FRIENDS.pikachu, false];
  return {
    label: 'À la fête foraine, l’enfant d’à côté gagne un ballon et nous donne le sien',
    cast: [own, ...[HOST, ...GUESTS].map((id) => [id, false] as const)],
    ranch: game.mapOf(fair),
    *play(stage): Action {
      const { world } = stage;
      stage.cut(game.world.sky.season?.id ?? 'spring', 15, at(14.6, 21.4));
      const child = stage.person(ROWS.neighbour, at(14.3, 22.7), 4);
      const host = stage.friend(HOST, at(17.1, 21.7), child);
      const friend = stage.friend(own[0], at(11.4, 23), child, own[1]);
      const stroll = GUESTS.map((id, i) => stage.friend(id, at(20.5 + i * 0.9, 24.2)));
      const old = stage.ball({ x: child.x + 10, y: child.y - 1 });
      old.z = HANDS;
      for (const guest of stroll) stage.aside(stage.walk(guest, 26, [at(8, 24.2)], true));
      yield* stage.curtain(false, 1);
      yield* stage.wait(0.7);

      // Il vise, il lance : tout s'écroule.
      yield* stage.jump(child, 1);
      const from = { x: old.x, y: old.y };
      world.playSound('pickup', 1.2, 0.7);
      yield* stage.during(0.5, (t) => {
        Object.assign(old, { x: from.x + (STAND.x - from.x) * t, y: from.y + (STAND.y + 1 - from.y) * t, z: HANDS + (CANS - HANDS) * t + 70 * t * (1 - t) });
        old.angle -= 9 * stage.dt;
      });
      world.playSound('drop', 0.6, 0.9);
      for (const x of [-22, 0, 22]) stage.puff({ x: STAND.x + x, y: STAND.y + 2, z: CANS - 12 }, 0.6);
      stage.swap('fair_cans', 'fair_cans_down');
      world.emote(host, 'surprise');
      host.hop(130);
      const landing = at(12.75, 22.6);
      yield* stage.during(0.7, (t) => {
        Object.assign(old, { x: STAND.x + (landing.x - STAND.x) * t, y: STAND.y + 1 + (landing.y - STAND.y - 1) * t, z: CANS * (1 - t) + 50 * t * (1 - t) });
        old.angle -= 6 * stage.dt;
      });
      old.z = 0;
      world.playSound('drop', 1.4, 0.5);
      world.emoteAt(child, 42, 'music', 2);
      yield* stage.jump(child, 2);

      // Le lot : un ballon tout neuf.
      stage.look(child, host);
      const prize = stage.ball({ x: host.x - 4, y: host.y }, true);
      host.hop(120);
      yield* stage.toss(prize, { x: child.x + 10, y: child.y + 1 }, 60, 0.8);
      let isHeld = true;
      stage.aside(
        (function* () {
          while (isHeld) {
            Object.assign(prize, { x: child.x + 10, y: child.y + 1, z: HANDS + (child.z ?? 0) });
            yield;
          }
        })(),
      );
      child.direction8 = 0;
      world.playSound('evolve', 1.1, 0.7);
      world.emoteAt(child, 42, 'heart', 2);
      yield* stage.jump(child, 3);

      // Notre Pokémon lui rapporte l'ancien, du bout du museau.
      stage.aside(
        (function* () {
          yield* stage.wait(0.5);
          stage.look(child, friend);
        })(),
      );
      yield* stage.walk(friend, 84, [{ x: old.x - 16, y: old.y + 1 }], true);
      stage.look(friend, child);
      friend.jolt(5);
      yield* stage.during(0.45, (t) => Object.assign(old, { x: landing.x + 24 * t, angle: old.angle + 5 * stage.dt }));
      world.emote(friend, 'music');
      friend.hop(100);
      stage.look(child, friend);
      yield* stage.wait(0.6);
      // Il regarde l'un, puis l'autre… et il a une idée.
      for (child.dots = 0; child.dots < 3; child.dots++) yield* stage.wait(0.34);
      yield* stage.wait(0.35);
      child.dots = undefined;
      world.emoteAt(child, 42, 'heart');
      yield* stage.jump(child, 1);
      const catchAt = { x: friend.x + 13, y: friend.y + 2 };
      yield* stage.toss(old, { x: child.x - 10, y: child.y + 1 }, 22, 0.4);
      yield* stage.toss(old, catchAt, 58, 0.75);
      friend.mood = 'happy';
      friend.hop(150);
      world.playSound('pet');
      world.emote(friend, 'heart', 4);
      yield* stage.wait(0.7);
      // Et déjà une première partie, tous les deux.
      for (let pass = 0; pass < 2; pass++) {
        friend.jolt(4);
        yield* stage.toss(old, { x: child.x - 11, y: child.y + 1 }, 54, 0.62);
        stage.aside(stage.jump(child, 1));
        yield* stage.toss(old, catchAt, 54, 0.62);
        friend.hop(110);
      }
      world.emote(friend, 'heart', 3);
      world.emoteAt(child, 42, 'music');
      yield* stage.jump(child, 2);
      yield* stage.wait(0.5);
      yield* stage.curtain(true, 0.9);
      isHeld = false;
    },
  };
}
