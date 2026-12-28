import type { Point } from '../core/types';
import type { Action } from '../story/acting';
import { ROWS } from '../story/cast';
import type { Happening } from './agenda';
import type { Live } from './live';

/** Il attend sa balle ce temps-là, en secondes : ensuite, un Pokémon du ranch la lui renvoie. */
const PATIENCE = 80;
/** Il revient jouer trop près de la clôture au bout d'autant de jours. */
const COMES_BACK = 3;
/** Il se tient à cette distance de la clôture : on voit son visage et ses épaules. */
const BACK = 22;
/** Hauteur de ses mains : la clôture ne cache pas sa balle. */
const HANDS = 8;
/** Angle permis, de chaque côté, pour que la balle lancée soit bien pour lui. */
const AIM = Math.PI / 2.4;

/** La balle de l'enfant d'à côté passe par-dessus la clôture : à nous de la lui renvoyer. */
const lostBall: Omit<Happening, 'hours' | 'canHappen'> = { id: 'lostBall', slot: 'midday', play };

/** La toute première fois, il n'attend pas midi : quelqu'un entre en scène dès le premier ami. */
export const firstBall: Happening = { ...lostBall, hours: [6.5, 19], canHappen: ({ agenda, roster }) => agenda.timesOf('lostBall') === 0 && roster.in('active').length > 0 };
export const nextBall: Happening = { ...lostBall, hours: [11.5, 18], canHappen: ({ agenda, world }) => agenda.timesOf('lostBall') > 0 && agenda.since('lostBall', world.clock.day) >= COMES_BACK };

function* play(live: Live): Action {
  const { world, game } = live;
  const place = spotBehindFence(live);
  if (!place) return;
  const { isFirst } = live;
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
  const child = live.person(ROWS.neighbour, { x: place.x + 96, y: place.y }, 6);
  child.opacity = 0;
  live.aside(live.during(0.5, (t) => (child.opacity = t)));
  yield* live.walk(child, 96, [place], true);
  child.direction8 = 0;
  world.emoteAt(child, 42, 'surprise');
  yield* live.jump(child, 2);
  if (isFirst) game.toast('La balle de l’enfant d’à côté ! Touchez-la pour la lui renvoyer.', 'rare');
  for (let waited = 0, next = 2; !isBack; ) {
    world.hint = { x: ball.x, y: ball.y - ball.z - 18 };
    waited += live.dt;
    if ((next -= live.dt) < 0) {
      yield* live.jump(child, 1);
      next = 2.6;
    }
    // Personne ne l'a vue : un Pokémon du ranch s'en charge.
    const helper = waited > PATIENCE && !ball.isHeld ? live.around(ball, 400)[0] : undefined;
    if (helper) {
      helper.face(ball);
      helper.hop(120);
      world.emote(helper, 'music');
      isBack = true;
    }
    yield;
  }
  world.hint = null;
  Object.assign(ball, { isHeld: true, giveBack: null, vx: 0, vy: 0, vz: 0 });
  const hands: Point = { x: place.x - 10, y: place.y + 0.5 };
  live.look(child, ball);
  yield* live.toss(ball, hands, 66, 0.8);
  ball.z = HANDS;
  child.direction8 = 0;
  world.playSound('pet');
  world.emoteAt(child, 44, 'heart', 3);
  live.greet(landing);
  let isHolding = true;
  live.aside(
    (function* () {
      while (isHolding) {
        Object.assign(ball, { x: child.x - 10, y: child.y + 0.5, z: HANDS + (child.z ?? 0) });
        yield;
      }
    })(),
  );
  yield* live.jump(child, 3);
  yield* live.wait(0.6);
  // Il repart comme il est venu, sa balle sous le bras.
  live.aside(
    (function* () {
      yield* live.wait(0.9);
      yield* live.during(0.5, (t) => (child.opacity = 1 - t));
    })(),
  );
  yield* live.walk(child, 70, [{ x: place.x + 100, y: place.y }], true);
  isHolding = false;
  world.removeToy(ball);
}

/** Derrière la clôture du fond, d'où l'on voit son visage : le plus près possible de ce que le joueur regarde, loin des bâtiments et de la mare. */
function spotBehindFence({ world, game }: Live): Point | null {
  const row = game.content.ranch.fences.filter(({ item, from, to }) => item === 'fence' && from.y === to.y).sort((a, b) => a.from.y - b.from.y)[0];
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
