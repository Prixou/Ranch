import { widthOf } from '../ai/leisure';
import { clamp, distance } from '../core/math';
import type { Point } from '../core/types';
import type { Action } from '../story/acting';
import { ROWS } from '../story/cast';
import type { Actor } from '../world/actor';
import type { Happening } from './agenda';
import type { Live } from './live';

/** Il attend sa balle ce temps-là, en secondes : ensuite, un Pokémon du ranch la lui renvoie. */
const PATIENCE = 80;
/** Il revient jouer trop près de la clôture au bout d'autant de jours. */
const COMES_BACK = 3;
/** Il se tient à cette distance de la clôture : on voit son visage et ses épaules. */
const BACK = 22;
/** Il jouait derrière les bottes de paille, et il y retourne : de là, on ne le voit pas. Plus sa balle est loin, plus il court. */
const HIDEOUT = { item: 'hay_bale', x: -14, y: -14 } as const;
const PACE = { walk: 84, run: 112, most: 150 } as const;
/** La balle vole à cette vitesse, sans jamais aller trop vite pour qu'on la suive des yeux. */
const THROW = { speed: 430, least: 0.8, most: 2.6 } as const;
/** Un Pokémon du ranch va la chercher jusqu'à cette distance. */
const ERRAND = 700;
/** Hauteur de ses mains : la clôture ne cache pas sa balle. */
const HANDS = 8;
/** Son Pokémon l'accompagne à cet écart ; un trop gros resterait à la maison. */
export const ELBOWS = 25;
const LARGEST = { width: 40, height: 44 } as const;
/** Angle permis, de chaque côté, pour que la balle lancée soit bien pour lui. */
const AIM = Math.PI / 2.4;

/** La balle de l'enfant d'à côté passe par-dessus la clôture : à nous de la lui renvoyer. */
const lostBall: Omit<Happening, 'hours' | 'canHappen'> = { id: 'lostBall', slot: 'midday', pastime: 'va chercher la balle', play };

/** La toute première fois, il n'attend pas midi : quelqu'un entre en scène dès le premier ami. */
export const firstBall: Happening = { ...lostBall, hours: [6.5, 19], canHappen: ({ agenda, roster }) => agenda.timesOf('lostBall') === 0 && roster.in('active').length > 0 };
export const nextBall: Happening = { ...lostBall, hours: [11.5, 18], every: COMES_BACK, canHappen: ({ agenda }) => agenda.timesOf('lostBall') > 0 };

function* play(live: Live): Action {
  const { world, game } = live;
  const place = spotBehindFence(live);
  if (!place) return;
  const { isFirst } = live;
  const home = hideout(live, place);
  const friend = yield* friendOf(live, { x: home.x - 6, y: home.y - 2 });
  const landing = world.terrain.nearestWalkable({ x: place.x - 26, y: place.y + 106 });
  const ball = live.lose({ x: place.x + 40, y: place.y - 40 });
  if (isFirst) live.point({ x: place.x, y: place.y + 90 });
  yield* live.toss(ball, landing, 74, 1);
  yield* live.bounce(ball);
  let isBack = false;
  // Un simple toucher suffit ; lancée, il faut au moins qu'elle parte de son côté.
  ball.giveBack = ({ x, y }) => {
    const isTap = Math.hypot(x, y) < 40;
    const angle = Math.atan2(place.y - ball.y, place.x - ball.x) - Math.atan2(y, x);
    if (!isTap && Math.abs(Math.atan2(Math.sin(angle), Math.cos(angle))) > AIM) return false;
    return (isBack = true);
  };
  const child = live.person(ROWS.neighbour, home, 6);
  // Son Pokémon, s'il en a un, ne le quitte pas, et saute avec lui pour voir par-dessus la clôture.
  let isOut = true;
  const side = Math.sign(place.x - home.x) || 1;
  if (friend) live.aside(live.follow(friend, child, 2, PACE.most * 1.3, () => isOut, side * ELBOWS));
  const corner = { x: home.x + side * 46, y: home.y + 2 };
  const jump = (count: number): Action => {
    if (friend) live.aside(peek(live, friend, count));
    return live.jump(child, count);
  };
  yield* live.walk(child, clamp(distance(home, place) / 4, PACE.run, PACE.most), [corner, place], true);
  child.direction8 = 0;
  if (friend) live.look(friend, { x: friend.x, y: friend.y + 40 });
  world.emoteAt(child, 42, 'surprise');
  yield* jump(2);
  if (!live.teach('lostBall') && isFirst) game.toast('La balle de l’enfant d’à côté ! Touchez-la pour la lui renvoyer.', 'rare');
  for (let waited = 0, next = 2; !isBack; ) {
    world.hint = { x: ball.x, y: ball.y - ball.z - 18 };
    waited += live.dt;
    if ((next -= live.dt) < 0) {
      yield* jump(1);
      next = 2.6;
    }
    // Personne ne l'a vue : un Pokémon du ranch court la chercher.
    const helper = waited > PATIENCE && ball.isResting && !ball.isHeld ? live.around(ball, ERRAND).find((actor) => live.borrow(actor)) : undefined;
    if (helper) {
      const side = Math.sign(helper.x - ball.x) || 1;
      world.emoteAt(child, 42, 'surprise');
      live.aside(jump(1));
      next = 2.4;
      for (const steps = live.send(helper, { x: ball.x + side * 15, y: ball.y + 2 }, 1.5); !isBack && !steps.next().done; ) {
        live.look(child, helper);
        if ((next -= live.dt) < 0) {
          live.aside(jump(1));
          next = 2.4;
        }
        yield;
      }
      if (!isBack && live.has(helper) && !ball.isHeld && distance(helper, ball) < 34) {
        helper.face(ball);
        helper.hop(120);
        world.emote(helper, 'music');
        yield* live.wait(0.22);
        isBack = true;
      }
      live.free(helper);
    }
    yield;
  }
  world.hint = null;
  Object.assign(ball, { isHeld: true, giveBack: null, vx: 0, vy: 0, vz: 0 });
  const hands: Point = { x: place.x - 10, y: place.y + 0.5 };
  live.look(child, ball);
  const far = distance(ball, hands);
  yield* live.toss(ball, hands, 58 + far * 0.08, clamp(far / THROW.speed, THROW.least, THROW.most));
  ball.z = HANDS;
  child.direction8 = 0;
  world.playSound('pet');
  world.emoteAt(child, 44, 'heart', 3);
  live.greet(landing);
  let isHolding = true;
  live.aside(live.hold(child, ball, HANDS, () => isHolding, -1));
  if (friend) world.emote(friend, 'heart', 3);
  yield* jump(3);
  yield* live.wait(0.6);
  // Il repart comme il est venu, sa balle sous le bras.
  isOut = false;
  const pace = clamp(distance(home, place) / 6, PACE.walk, PACE.run);
  yield* live.together(live.walk(child, pace, [corner, home], true), ...(friend ? [live.walk(friend, pace * 1.1, [corner, { x: home.x + side * 5, y: home.y - 2 }], true)] : []));
  isHolding = false;
  world.removeToy(ball);
}

/** Celui que l'on a confié à l'enfant d'à côté : il vient jouer avec lui, s'il n'est pas trop gros. */
export function* friendOf(live: Live, spot: Point): Action<Actor | null> {
  const { world, game } = live;
  const entry = game.centre.album.find(({ who }) => who === 'neighbour');
  const species = entry && (yield* live.summon(entry));
  if (!entry || !species || species.speed === 0) return null;
  const friend = live.friend(entry.speciesId, spot, undefined, entry.variant);
  if (widthOf(world, friend) <= LARGEST.width && world.headHeight(friend) <= LARGEST.height) return friend;
  live.dismiss(friend);
  return null;
}

/** Il saute un rien après lui. */
function* peek(live: Live, friend: Actor, count: number): Action {
  yield* live.wait(0.12);
  for (let i = 0; i < count; i++) {
    friend.hop(150);
    yield* live.wait(0.55);
  }
}

/** D'où il vient : derrière les bottes de paille du fond. */
function hideout({ world }: Live, place: Point): Point {
  const [bale] = world.decor.filter(({ def, y }) => def.id === HIDEOUT.item && y < place.y + BACK).sort((a, b) => b.y - a.y);
  return bale ? { x: bale.x + HIDEOUT.x, y: bale.y + HIDEOUT.y } : { x: place.x + 100, y: place.y };
}

/** Derrière la clôture du fond, d'où l'on voit son visage : le plus près possible de ce que le joueur regarde, loin des bâtiments et de la mare. */
function spotBehindFence({ world, game }: Live): Point | null {
  const row = game.content.ranch.fences.filter(({ item, from, to }) => item.startsWith('fence') && from.y === to.y).sort((a, b) => a.from.y - b.from.y)[0];
  if (!row) return null;
  const { x: wanted } = game.renderer.camera;
  const [y, isBehind] = [row.from.y - BACK, (foot: number) => foot < row.from.y - 1];
  const free: Point[] = [];
  for (let x = row.from.x + 120; x < row.to.x - 120; x += 16) {
    // Rien où il se tient, rien de haut devant lui, et de l'herbe où la balle peut tomber.
    const isTaken = world.decor.some(({ def, x: at, y: foot }) => {
      const box = world.boundsOf(def, { x: at, y: foot });
      if (Math.abs(foot - row.from.y) < 2 || box.x > x + 20 || box.x + box.width < x - 20) return false;
      return isBehind(foot) ? foot > y - 12 : box.y < y - 8;
    });
    if (!isTaken && !world.terrain.relief?.isBlocked(x, y - 8) && [0, 40, 80].every((dy) => world.terrain.isWalkable(x - 26, row.from.y + 60 + dy))) free.push({ x, y });
  }
  return free.sort((a, b) => Math.abs(a.x - wanted) - Math.abs(b.x - wanted))[0] ?? null;
}
