import { isGame, reserve, widthOf } from '../../ai/leisure';
import type { Scoop } from '../../centre/gazette';
import { distance, pick, randomBetween, weighted } from '../../core/math';
import type { Fancy, LeisureAction, Point, Rect } from '../../core/types';
import type { Actor } from '../../world/actor';
import type { World } from '../../world/world';
import type { Live } from '../live';
import { awake } from '../worries/worry';

/** Ce que la photographe voudrait voir sur sa photo. */
export interface Idea {
  /** Pour le gros titre. */
  readonly scoop: Scoop['kind'];
  /** Dans sa bulle. */
  readonly picture: readonly Fancy[];
  readonly label: string;
  /** Ce qu'il reste à faire, quand la photo arrive trop tôt. */
  readonly advice: string;
  /** Ceux que l'on y verra ; personne, tant que rien n'a commencé. */
  cast(): readonly Actor[];
  /** L'endroit à regarder en attendant. */
  spot(): Rect;
  /** Avec quoi ils jouent, qu'il serait dommage de couper sur la photo. */
  props?(): readonly Rect[];
  /** Elle vient de la demander : le modèle prend la pose, tourné vers elle. */
  begin?(author: Point): void;
  isReady(): boolean;
  /** L'un d'eux n'est plus au ranch, ou l'objet a été rangé : il faudra autre chose. */
  isLost(): boolean;
  petted?(actor: Actor): void;
  dropped?(actor: Actor): void;
}

/** Après une caresse, il rayonne pendant autant de secondes : le temps d'une photo. */
const GLOW = 6;
/** Trois copains sont ensemble quand ils tiennent dans ce cadre, en pixels. */
const TOGETHER = { width: 188, height: 120 } as const;
/** Elle les choisit parmi les plus proches de ce que regarde le joueur. */
const NEAREST = 6;
/** Celui qui joue n'est jamais bien loin de la balle. */
const PLAYING = 90;
/** Hors des jeux, les endroits où l'on s'installe pour de bon ; et ce qu'elle préfère. */
const COSY: ReadonlySet<LeisureAction> = new Set(['nap', 'sit', 'dance', 'eat']);
const TASTE = { game: 5, cosy: 1 } as const;
const POSES: Partial<Record<LeisureAction, string>> = {
  slide: 'Un Pokémon qui glisse', bounce: 'Un Pokémon qui saute', splash: 'Un Pokémon qui barbote', dive: 'Un Pokémon qui plonge', dig: 'Un Pokémon qui creuse',
  swing: 'Un Pokémon qui se balance', seesaw: 'Un Pokémon sur la bascule', nap: 'Un Pokémon qui fait la sieste', sit: 'Un Pokémon bien installé', dance: 'Un Pokémon qui danse', eat: 'Un Pokémon à la gamelle',
};

/** Ce que l'on voit d'un Pokémon, des pattes à la tête. */
function boxOf(world: World, actor: Actor): Rect {
  const [width, height] = [widthOf(world, actor), world.headHeight(actor)];
  return { x: actor.x - width / 2, y: actor.y - actor.z - height, width, height: height + 3 };
}

/** Ce que l'on voit d'eux tous, et de `props`. */
export function frameAround(world: World, actors: readonly Actor[], props: readonly Rect[] = []): Rect {
  const boxes = [...actors.map((actor) => boxOf(world, actor)), ...props];
  const [x, y] = [Math.min(...boxes.map((box) => box.x)), Math.min(...boxes.map((box) => box.y))];
  return { x, y, width: Math.max(...boxes.map((box) => box.x + box.width)) - x, height: Math.max(...boxes.map((box) => box.y + box.height)) - y };
}

/** Un Pokémon tout content, juste après une caresse. */
function joy(live: Live): Idea | null {
  const { world, game } = live;
  const actor = pick(awake(game).slice(0, NEAREST));
  if (!actor) return null;
  const { uid, nickname } = actor.record;
  const picture: readonly Fancy[] = [{ kind: 'friend', uid }, { kind: 'pet' }];
  let until = 0;
  return {
    scoop: 'joy',
    picture,
    label: `${nickname}, juste après une caresse`,
    advice: `Une caresse à ${nickname} d’abord, puis la photo.`,
    cast: () => [actor],
    spot: () => frameAround(world, [actor]),
    isReady: () => world.time < until && !actor.isAloft,
    isLost: () => !live.has(actor),
    begin: (author) => live.aside(posing(live, picture, actor, [author])),
    petted: (other) => {
      if (other === actor) until = world.time + GLOW;
    },
  };
}

/** Quelqu'un sur un jeu, ou bien installé quelque part, là où il n'y a personne pour l'instant. */
function place(live: Live): Idea | null {
  const { world, game } = live;
  const usersOf = (item: string): Actor[] => world.actors.filter(({ visit, leisure, mind }) => !visit && leisure?.def.id === item && mind.state === 'enjoy' && mind.isSettled);
  const people = awake(game);
  const free = world.decor.filter((decor) => {
    const action = decor.def.use?.action;
    return action && POSES[action] && (isGame(action) || COSY.has(action)) && world.terrain.isLand(decor.x, decor.y) && usersOf(decor.def.id).length === 0 && people.some((actor) => reserve(world, actor, decor));
  });
  const decor = weighted(free, ({ def }) => (isGame(def.use?.action) ? TASTE.game : TASTE.cosy));
  const action = decor?.def.use?.action;
  if (!decor || !action) return null;
  const { id, name } = decor.def;
  return {
    scoop: action,
    picture: [{ kind: 'place', item: id }],
    label: POSES[action]!,
    advice: `Portez d’abord un Pokémon jusque-là : ${name.toLocaleLowerCase('fr')}.`,
    cast: () => usersOf(id).slice(0, 1),
    spot: () => world.boundsOf(decor.def, decor),
    props: () => world.decor.filter(({ def, x, y }) => def.id === id && usersOf(id).slice(0, 1).some(({ leisure }) => leisure?.decor.x === x && leisure.decor.y === y)).map((one) => world.boundsOf(one.def, one)),
    isReady: () => usersOf(id).length > 0,
    isLost: () => !world.decor.includes(decor),
  };
}

/** Trois copains côte à côte. */
function group(live: Live): Idea | null {
  const { world, game } = live;
  const people = awake(game);
  const first = pick(people.slice(0, NEAREST));
  const trio = first ? [...people].sort((a, b) => distance(a, first) - distance(b, first)).slice(0, 3) : [];
  if (trio.length < 3) return null;
  const [a, b, c] = trio.map(({ record }) => record.nickname);
  const picture: readonly Fancy[] = trio.map(({ record: { uid } }) => ({ kind: 'friend', uid }));
  const posed = new Set<Actor>();
  // Une fois en place, il attend les autres : on n'a pas à courir après lui.
  const settle = (actor: Actor): void => {
    if (posed.has(actor)) return;
    posed.add(actor);
    live.aside(posing(live, picture, actor, trio.filter((other) => other !== actor)));
  };
  return {
    scoop: 'group',
    picture,
    label: `${a}, ${b} et ${c} ensemble`,
    advice: `Portez-les l’un près de l’autre${world.unlocked.has('company') ? ', ou sonnez la cloche' : ''}, puis prenez la photo.`,
    cast: () => trio,
    spot: () => frameAround(world, trio),
    isReady: () => {
      const { width, height } = frameAround(world, trio);
      return width <= TOGETHER.width && height <= TOGETHER.height && !trio.some(({ isAloft }) => isAloft);
    },
    isLost: () => !trio.every((actor) => live.has(actor)),
    begin: () => settle(first!),
    dropped: (actor) => {
      if (trio.includes(actor)) settle(actor);
    },
  };
}

/** Il ne bouge plus de là tant qu'on demande cette photo, et regarde tour à tour ce qui l'intéresse. */
function* posing(live: Live, picture: readonly Fancy[], actor: Actor, sights: readonly Point[]): Generator<void, void, void> {
  let turn = 0;
  while (live.world.brief?.picture === picture && live.has(actor)) {
    if (live.pose(actor) && (turn -= live.dt) < 0) {
      turn = randomBetween(1, 3);
      actor.face(pick(sights)!);
    }
    yield;
  }
  live.free(actor);
}

/** Quelqu'un qui joue avec la balle. */
function ball(live: Live): Idea | null {
  const { world, game } = live;
  const [first] = awake(game);
  if (!first || !world.unlocked.has('toy')) return null;
  const start = frameAround(world, [first]);
  const ballBox = (): Rect | null => {
    const toy = world.toys.at(-1);
    return toy ? { x: toy.x - 10, y: toy.y - toy.z - 20, width: 20, height: 22 } : null;
  };
  const player = (): Actor | undefined => world.actors.find(({ visit, mind, x, y }) => !visit && mind.state === 'play' && world.toys.some((toy) => toy.id === mind.targetId && !toy.isHeld && distance(toy, { x, y }) < PLAYING));
  return {
    scoop: 'ball',
    picture: [{ kind: 'ball' }],
    label: 'Un Pokémon qui joue à la balle',
    advice: 'Lancez la balle, puis prenez la photo quand quelqu’un joue avec.',
    cast: () => [player()].filter((one) => one !== undefined),
    spot: () => ballBox() ?? start,
    props: () => [ballBox()].filter((box) => box !== null),
    isReady: () => player() !== undefined,
    isLost: () => false,
  };
}

const IDEAS = { joy, place, group, ball } as const;
/** Ce qu'elle a déjà demandé se retient comme une visite. */
const keyOf = (kind: string): string => `press:${kind}`;

/** Ce qu'elle n'a pas demandé depuis le plus longtemps, parmi ce qui est possible au ranch maintenant. */
export function chooseIdea(live: Live): Idea | null {
  const { agenda, world } = live.game;
  const { day } = world.clock;
  const kinds = (Object.keys(IDEAS) as (keyof typeof IDEAS)[]).sort((a, b) => agenda.timesOf(keyOf(a)) - agenda.timesOf(keyOf(b)));
  for (const kind of kinds) {
    const idea = IDEAS[kind](live);
    if (!idea) continue;
    if (!live.isTrial) agenda.note(keyOf(kind), day);
    return idea;
  }
  return null;
}
