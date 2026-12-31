import type { Game } from '../game';
import type { Action } from '../story/acting';
import { ROWS } from '../story/cast';
import type { Walker } from '../world/partings';
import type { Backstage } from './backstage';
import { FAVOURS, starPlays } from './favours';
import { FOLK } from './folk';
import { askerOf, helpsOf, localOf, type LocalId } from './locals';
import { rareAround, wishOfTheDay } from './news';

/** Comment quelqu'un réagit quand on le touche. */
export interface Habit {
  /** Ce que l'on remarque chez lui en ce moment, ou rien. */
  notices?: (stage: Backstage, who: Walker) => string | null;
  /** Ce qu'il fait ensuite, tourné vers nous ; sinon, un petit signe. `isBusy` : il ne s'est pas arrêté. */
  greet?: (stage: Backstage, who: Walker, isBusy: boolean) => Action;
}

type Moment = (stage: Backstage, who: Walker) => boolean;

/** Son histoire avance dans l'ordre : seule la prochaine chose à remarquer compte, et à son moment. */
export const story = (id: string, moments: Readonly<Record<string, Moment>>): Habit['notices'] => (stage, who) => {
  const next = stage.carnet.nextOf(id);
  return next !== null && (moments[next.slice(id.length + 1)]?.(stage, who) ?? false) ? next : null;
};

const always: Moment = () => true;
/** Un autre jour que celui où l'on a remarqué ceci. */
const after = (id: string, days = 1): Moment => ({ carnet }) => carnet.since(id) >= days;

/** Il nous apprend quelque chose, une fois par jour ; ensuite, un petit signe. */
function* tell(stage: Backstage, who: Walker, isBusy: boolean, key: string, news: () => string | null): Action {
  const text = stage.carnet.isStarted && !stage.carnet.isDone(key) ? news() : null;
  if (text !== null) {
    stage.carnet.tick(key);
    stage.game.events.emit('told', { by: key, text });
  }
  yield* stage.nod(who, isBusy);
}

/** On l'a déjà aidé tant de fois. */
const helped = (id: LocalId, times = 1): Moment => ({ game }) => helpsOf(game, id) >= times;

const isKnown = ({ carnet }: Game, id: string): boolean => carnet.isComplete(FOLK.find((chapter) => chapter.id === id)!);

/** Quelqu'un qui vit dans un lieu : le jour où il a besoin de nous, il le demande ; son histoire connue, c'est lui qui nous rend service. */
const dweller = (id: LocalId, moments: Readonly<Record<string, Moment>>, isAlwaysHelpful = false): Habit => ({
  notices: story(id, moments),
  *greet(stage, who, isBusy) {
    const { game, local, world } = stage;
    const asker = askerOf(game);
    if (local?.who === who && asker && asker === localOf(who.row)) {
      world.emoteAt(who, 46, 'surprise');
      world.playSound('pet', 1.15, 0.6);
      yield* stage.wait(0.4);
      game.events.emit('errandOffered', { local: asker, mate: local.mate });
      return yield* stage.wait(0.6);
    }
    yield* isAlwaysHelpful || isKnown(game, id) ? FAVOURS[id](stage, who, isBusy) : stage.nod(who, isBusy);
  },
});

export const HABITS: ReadonlyMap<number, Habit> = new Map<number, Habit>([
  [ROWS.postman, { notices: story('postman', { salute: always, bag: after('postman.salute') }) }],
  [
    ROWS.merchant,
    {
      notices: story('merchant', { key: always, window: ({ world }) => world.clock.hour >= 16.5, bill: ({ carnet }) => carnet.count('bought') > 0 }),
      *greet(stage, who, isBusy) {
        // En chemin, il a les bras pleins : il ne vend que derrière son étal.
        if (isBusy || !stage.decor('market_stall_open')) return yield* stage.nod(who, isBusy);
        stage.world.emoteAt(who, 46, 'music');
        yield* stage.wait(0.35);
        stage.game.events.emit('stallOpened', undefined);
        yield* stage.wait(0.6);
      },
    },
  ],
  [ROWS.granny, { notices: story('granny', { talk: always }) }],
  [ROWS.reporter, { notices: story('reporter', { absent: always, smile: after('reporter.absent') }) }],
  [
    ROWS.walker,
    { notices: story('walker', { left: always, right: after('walker.left', 2) }), greet: (stage, who, isBusy) => tell(stage, who, isBusy, 'walker', () => rareAround(stage.game)) },
  ],
  [
    ROWS.reader,
    {
      notices: story('reader', { road: always, page: after('reader.road'), tower: ({ carnet }) => carnet.has('reader.vane') }),
      greet: (stage, who, isBusy) => tell(stage, who, isBusy, 'reader', () => wishOfTheDay(stage.game)),
    },
  ],
  [ROWS.dancer, { notices: story('dancer', { beat: always, tune: after('dancer.beat') }) }],
  [ROWS.bulbizarreHome, { notices: story('captain', { horizon: always }) }],
  // ── Un habitant par lieu ──
  [ROWS.ranger, dweller('ranger', { count: always, extra: helped('ranger') })],
  [ROWS.lifeguard, dweller('lifeguard', { dry: always, swim: (_, who) => (who.dip?.depth ?? 0) > 4 })],
  [ROWS.showman, dweller('showman', { wheel: always, ticket: ({ game }) => starPlays(game) >= 3 }, true)],
  [ROWS.shepherd, dweller('shepherd', { twelve: always, thirteen: helped('shepherd') })],
  [ROWS.miner, dweller('miner', { arrows: always, chalk: helped('miner'), exit: (stage, who) => who.y > stage.spot(30, 52).y })],
  [ROWS.cook, dweller('cook', { soup: always, ladle: helped('cook') })],
  [ROWS.smith, dweller('smith', { keys: always, stamp: helped('smith') })],
]);
