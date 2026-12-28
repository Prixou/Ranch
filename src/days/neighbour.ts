import { clamp, distance } from '../core/math';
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
/** Il jouait derrière les bottes de paille, et il y retourne : de là, on ne le voit pas. Plus sa balle est loin, plus il court. */
const HIDEOUT = { item: 'hay_bale', x: -14, y: -14 } as const;
const PACE = { walk: 84, run: 112, most: 150 } as const;
/** La balle vole à cette vitesse, sans jamais aller trop vite pour qu'on la suive des yeux. */
const THROW = { speed: 430, least: 0.8, most: 2.6 } as const;
/** Un Pokémon du ranch va la chercher jusqu'à cette distance. */
const ERRAND = 700;
/** Hauteur de ses mains : la clôture ne cache pas sa balle. */
const HANDS = 8;
/** Angle permis, de chaque côté, pour que la balle lancée soit bien pour lui. */
const AIM = Math.PI / 2.4;

/** La balle de l'enfant d'à côté passe par-dessus la clôture : à nous de la lui renvoyer. */
const lostBall: Omit<Happening, 'hours' | 'canHappen'> = { id: 'lostBall', slot: 'midday', play };

/** La toute première fois, il n'attend pas midi : quelqu'un entre en scène dès le premier ami. */
export const firstBall: Happening = { ...lostBall, hours: [6.5, 19], canHappen: ({ agenda, roster }) => agenda.timesOf('lostBall') === 0 && roster.in('active').length > 0 };
export const nextBall: Happening = { ...lostBall, hours: [11.5, 18], every: COMES_BACK, canHappen: ({ agenda }) => agenda.timesOf('lostBall') > 0 };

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
  const home = hideout(live, place);
  const child = live.person(ROWS.neighbour, home, 6);
  yield* live.walk(child, clamp(distance(home, place) / 4, PACE.run, PACE.most), [{ x: home.x + Math.sign(place.x - home.x) * 46, y: home.y + 2 }, place], true);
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
    // Personne ne l'a vue : un Pokémon du ranch court la chercher.
    const helper = waited > PATIENCE && ball.isResting && !ball.isHeld ? live.around(ball, ERRAND).find((actor) => live.borrow(actor)) : undefined;
    if (helper) {
      const side = Math.sign(helper.x - ball.x) || 1;
      world.emoteAt(child, 42, 'surprise');
      live.aside(live.jump(child, 1));
      next = 2.4;
      for (const steps = live.send(helper, { x: ball.x + side * 15, y: ball.y + 2 }, 1.5); !isBack && !steps.next().done; ) {
        live.look(child, helper);
        if ((next -= live.dt) < 0) {
          live.aside(live.jump(child, 1));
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
  yield* live.jump(child, 3);
  yield* live.wait(0.6);
  // Il repart comme il est venu, sa balle sous le bras.
  yield* live.walk(child, clamp(distance(home, place) / 6, PACE.walk, PACE.run), [{ x: home.x + Math.sign(place.x - home.x) * 46, y: home.y + 2 }, home], true);
  isHolding = false;
  world.removeToy(ball);
}

/** D'où il vient : derrière les bottes de paille du fond. */
function hideout({ world }: Live, place: Point): Point {
  const [bale] = world.decor.filter(({ def, y }) => def.id === HIDEOUT.item && y < place.y + BACK).sort((a, b) => b.y - a.y);
  return bale ? { x: bale.x + HIDEOUT.x, y: bale.y + HIDEOUT.y } : { x: place.x + 100, y: place.y };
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
