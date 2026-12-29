import { clamp } from '../core/math';
import { CADOIZO, ROWS } from '../story/cast';
import type { Action } from '../story/acting';
import type { Happening } from './agenda';
import type { Live } from './live';

/** D'où il arrive, sous le portail. */
const ROAD = 118;
const PACE = 88;

/** Chaque matin, dès que la boîte aux lettres tient debout : le facteur dépose le courrier, son Cadoizo sur les talons. */
export const postman: Happening = {
  id: 'postman',
  slot: 'morning',
  hours: [6.5, 12],
  isRoutine: true,
  canHappen: ({ awaitsMail }) => awaitsMail,
  play: deliver,
  settle: (game) => game.receiveMail(),
};

function* deliver(live: Live): Action {
  const { world, game } = live;
  const { gate } = world.partings;
  const box = live.find('mailbox', 'mailbox_full', 'mailbox_old');
  const post = (): void => {
    if (!live.isTrial) game.receiveMail();
  };
  if (!gate || !box) return post();
  yield* live.summon({ speciesId: CADOIZO, variant: false });
  const man = live.person(ROWS.postman, { x: gate.x + 6, y: gate.y + ROAD }, 4);
  const bird = live.friend(CADOIZO, { x: man.x + 27, y: man.y + 12 }, gate);
  let isTogether = true;
  const follow = (): void => live.aside(live.follow(bird, man, 3, 130, () => isTogether, 27));
  follow();
  if (live.isFirst) live.point({ x: gate.x - 24, y: gate.y - 60 });
  // Cadoizo attend dans l'entrée ; lui fait le tour du battant ouvert, qui le cacherait.
  const inside = { x: gate.x - 4, y: gate.y - 64 };
  yield* live.walk(man, PACE, [inside], true);
  isTogether = false;
  yield* live.together(live.walk(man, PACE, [{ x: box.x + 21, y: box.y - 5 }], true), live.walk(bird, PACE, [{ x: gate.x + 6, y: gate.y - 40 }], true));
  live.look(man, { x: box.x, y: man.y });
  live.look(bird, man);
  live.greet(man);
  yield* live.wait(0.5);
  if (game.hasPost || live.isTrial) {
    const isFirstLetter = game.centre.letters.length === 0;
    const isPaper = game.hasPaper && !live.isTrial;
    // La lettre, ou le journal, sort du sac et glisse dans la fente.
    const letter = live.prop(isPaper ? 'gazette_folded' : 'envelope', { x: man.x - 6, y: man.y + 1, z: 15 }, { opacity: 0 });
    yield* live.during(0.4, (t) => Object.assign(letter, { x: man.x - 6 + (box.x - man.x + 6) * t, z: 15 + 12 * t + 34 * t * (1 - t), angle: -t * 1.2, opacity: clamp(Math.min(t * 9, (1 - t) * 7), 0, 1) }));
    live.drop(letter);
    post();
    world.emote(bird, 'heart', 2);
    bird.hop(120);
    if (isFirstLetter && !live.isTrial && !game.teach('mail')) game.toast('Le facteur a déposé une lettre : touchez la boîte aux lettres pour l’ouvrir.', 'rare');
    if (isPaper) game.toast(game.centre.pages.at(-1)?.isOurs ? 'Le journal est arrivé, avec votre photo à la une !' : 'Le journal est arrivé, avec le ranch à la une !', 'rare');
  } else {
    // Rien au fond du sac aujourd'hui.
    post();
    for (man.dots = 0; man.dots < 3; man.dots++) yield* live.wait(0.32);
    yield* live.wait(0.5);
    man.dots = undefined;
  }
  yield* live.wait(0.4);
  man.direction8 = 0;
  world.emoteAt(man, 46, 'music');
  yield* live.jump(man, 1);
  yield* live.wait(0.35);
  yield* live.walk(man, PACE, [inside], true);
  isTogether = true;
  follow();
  yield* live.walk(man, PACE, [{ x: gate.x + 4, y: gate.y + ROAD }], true);
  isTogether = false;
}
